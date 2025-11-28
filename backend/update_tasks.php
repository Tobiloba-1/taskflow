<?php
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: POST, PUT, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Credentials: true");
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once 'db.php'; // Fixed path for tasks folder

// Get the authorization token
$headers = getallheaders();
if (!$headers) {
    $headers = [];
    foreach ($_SERVER as $key => $value) {
        if (substr($key, 0, 5) == 'HTTP_') {
            $header = str_replace(' ', '-', ucwords(str_replace('_', ' ', strtolower(substr($key, 5)))));
            $headers[$header] = $value;
        }
    }
}

$token = isset($headers['Authorization']) ? str_replace('Bearer ', '', $headers['Authorization']) : null;

if (!$token) {
    echo json_encode(['success' => false, 'error' => 'Unauthorized']);
    exit();
}

// Decode and verify token
$decoded = json_decode(base64_decode($token), true);
if (!$decoded || !isset($decoded['id'])) {
    echo json_encode(['success' => false, 'error' => 'Invalid token']);
    exit();
}

$user_id = (int)$decoded['id'];

// Get POST data
$data = json_decode(file_get_contents('php://input'), true);

$task_id = isset($data['id']) ? (int)$data['id'] : 0;

if (!$task_id) {
    echo json_encode(['success' => false, 'error' => 'Task ID is required']);
    exit();
}

try {
    // Get current task and verify permissions
    $checkStmt = $conn->prepare("
        SELECT t.*, u.role, u.name as user_name
        FROM tasks t
        JOIN users u ON u.id = ?
        WHERE t.id = ?
    ");
    $checkStmt->bind_param("ii", $user_id, $task_id);
    $checkStmt->execute();
    $result = $checkStmt->get_result();
    $taskData = $result->fetch_assoc();
    $checkStmt->close();
    
    if (!$taskData) {
        echo json_encode(['success' => false, 'error' => 'Task not found']);
        exit();
    }
    
    // Check permissions
    $user_role = $taskData['role'];
    $user_name = $taskData['user_name'];
    $is_assigned = ($taskData['assigned_to'] == $user_id);
    $is_creator = ($taskData['created_by'] == $user_id);
    $is_manager = ($user_role === 'manager' || $user_role === 'admin');
    
    // Non-managers can only update their own tasks
    if ($user_role !== 'manager' && $user_role !== 'admin' && !$is_assigned) {
        echo json_encode(['success' => false, 'error' => 'You can only update tasks assigned to you']);
        exit();
    }
    
    // Build update query based on what fields are provided
    $updates = [];
    $types = '';
    $values = [];
    
    // Track if status is being changed to completed
    $status_changed_to_completed = false;
    
    // Status update
    if (isset($data['status'])) {
        $status = trim($data['status']);
        $valid_statuses = ['pending', 'in_progress', 'completed', 'overdue'];
        
        if (!in_array($status, $valid_statuses)) {
            echo json_encode(['success' => false, 'error' => 'Invalid status']);
            exit();
        }
        
        $updates[] = 'status = ?';
        $types .= 's';
        $values[] = $status;
        
        // If marking as completed, set completed_at timestamp
        if ($status === 'completed') {
            $updates[] = 'completed_at = NOW()';
            $status_changed_to_completed = true;
        }
    }
    
    // Title update (managers only)
    if (isset($data['title']) && $is_manager) {
        $title = trim($data['title']);
        if (empty($title)) {
            echo json_encode(['success' => false, 'error' => 'Title cannot be empty']);
            exit();
        }
        $updates[] = 'title = ?';
        $types .= 's';
        $values[] = $title;
    }
    
    // Description update (managers only)
    if (isset($data['description']) && $is_manager) {
        $description = trim($data['description']);
        $updates[] = 'description = ?';
        $types .= 's';
        $values[] = $description;
    }
    
    // Priority update (managers only)
    if (isset($data['priority']) && $is_manager) {
        $priority = trim($data['priority']);
        $valid_priorities = ['low', 'medium', 'high'];
        
        if (!in_array($priority, $valid_priorities)) {
            echo json_encode(['success' => false, 'error' => 'Invalid priority']);
            exit();
        }
        
        $updates[] = 'priority = ?';
        $types .= 's';
        $values[] = $priority;
    }
    
    // Due date update (managers only)
    if (isset($data['due_date']) && $is_manager) {
        $due_date = trim($data['due_date']);
        $updates[] = 'due_date = ?';
        $types .= 's';
        $values[] = $due_date ?: null;
    }
    
    // Assigned to update (managers only)
    if (isset($data['assigned_to']) && $is_manager) {
        $assigned_to = (int)$data['assigned_to'];
        $updates[] = 'assigned_to = ?';
        $types .= 'i';
        $values[] = $assigned_to;
    }
    
    if (empty($updates)) {
        echo json_encode(['success' => false, 'error' => 'No valid fields to update']);
        exit();
    }
    
    // Add updated_at timestamp
    $updates[] = 'updated_at = NOW()';
    
    // Build and execute update query
    $sql = "UPDATE tasks SET " . implode(', ', $updates) . " WHERE id = ?";
    $types .= 'i';
    $values[] = $task_id;
    
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        throw new Exception('Prepare failed: ' . $conn->error);
    }
    
    // Bind parameters dynamically
    $stmt->bind_param($types, ...$values);
    
    if (!$stmt->execute()) {
        throw new Exception('Execute failed: ' . $stmt->error);
    }
    
    $affected_rows = $stmt->affected_rows;
    $stmt->close();
    
    // CREATE NOTIFICATION IF STATUS CHANGED TO COMPLETED (BEFORE RESPONSE!)
    if ($status_changed_to_completed) {
        try {
            // Get task creator (manager) and task title
            $taskInfoStmt = $conn->prepare("
                SELECT created_by, title 
                FROM tasks 
                WHERE id = ?
            ");
            $taskInfoStmt->bind_param("i", $task_id);
            $taskInfoStmt->execute();
            $taskInfo = $taskInfoStmt->get_result()->fetch_assoc();
            $taskInfoStmt->close();

            if ($taskInfo && $taskInfo['created_by']) {
                $notifStmt = $conn->prepare("
                    INSERT INTO notifications (user_id, title, message, type, related_id, created_at)
                    VALUES (?, ?, ?, 'task_completed', ?, NOW())
                ");

                $notif_title = "Task Completed";
                $notif_message = "Task '" . $taskInfo['title'] . "' has been marked as completed by " . $user_name;

                $notifStmt->bind_param(
                    "issi",
                    $taskInfo['created_by'],
                    $notif_title,
                    $notif_message,
                    $task_id
                );

                if ($notifStmt->execute()) {
                    error_log('✅ Notification created successfully for task ' . $task_id);
                } else {
                    error_log('❌ Failed to create notification: ' . $notifStmt->error);
                }
                
                $notifStmt->close();
            }
        } catch (Exception $e) {
            error_log('Failed to create notification: ' . $e->getMessage());
        }
    }
    
    // Get updated task (AFTER notification is created)
    $getStmt = $conn->prepare("
        SELECT t.*, u.name as assigned_to_name 
        FROM tasks t
        LEFT JOIN users u ON t.assigned_to = u.id
        WHERE t.id = ?
    ");
    $getStmt->bind_param("i", $task_id);
    $getStmt->execute();
    $result = $getStmt->get_result();
    $updatedTask = $result->fetch_assoc();
    $getStmt->close();
    
    // Send success response
    echo json_encode([
        'success' => true,
        'message' => 'Task updated successfully',
        'data' => $updatedTask,
        'affected_rows' => $affected_rows
    ]);
    
} catch (Exception $e) {
    error_log('Update task error: ' . $e->getMessage());
    echo json_encode(['success' => false, 'error' => 'Failed to update task: ' . $e->getMessage()]);
}

$conn->close();
?>