<?php
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: POST, GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Credentials: true");
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once 'db.php';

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

$manager_id = (int)$decoded['id'];

// Get POST data
$data = json_decode(file_get_contents('php://input'), true);

$title = trim($data['title'] ?? '');
$assigned_to = trim($data['assigned_to'] ?? '');
$description = trim($data['description'] ?? '');
$due_date = trim($data['due_date'] ?? '');
$priority = trim($data['priority'] ?? 'medium');

// Validation
if (!$title || !$assigned_to) {
    echo json_encode(['success' => false, 'error' => 'Title and assigned employee are required']);
    exit();
}

// Validate priority
$valid_priorities = ['low', 'medium', 'high'];
if (!in_array($priority, $valid_priorities)) {
    $priority = 'medium';
}

try {
    // Insert task into database using MySQLi
    $stmt = $conn->prepare("
        INSERT INTO tasks (title, description, assigned_to, created_by, priority, due_date, status, created_at) 
        VALUES (?, ?, ?, ?, ?, ?, 'pending', NOW())
    ");
    
    if (!$stmt) {
        throw new Exception('Prepare failed: ' . $conn->error);
    }
    
    // Handle null due_date
    $due_date_value = $due_date ?: null;
    
    $stmt->bind_param(
        "ssiiss",
        $title,
        $description,
        $assigned_to,
        $manager_id,
        $priority,
        $due_date_value
    );
    
    if (!$stmt->execute()) {
        throw new Exception('Execute failed: ' . $stmt->error);
    }
    
    $taskId = $stmt->insert_id;
    
    echo json_encode([
        'success' => true, 
        'message' => 'Task created successfully',
        'task_id' => $taskId
    ]);
    
    $stmt->close();
    
} catch (Exception $e) {
    error_log('Task creation error: ' . $e->getMessage());
    echo json_encode(['success' => false, 'error' => 'Failed to create task: ' . $e->getMessage()]);
}

// After getting $taskId, send notification to assigned employee
try {
    $notifStmt = $conn->prepare("
        INSERT INTO notifications (user_id, title, message, type, related_id, created_at)
        VALUES (?, ?, ?, 'task_assigned', ?, NOW())
    ");
    
    $notif_title = "New Task Assigned";
    $notif_message = "You have been assigned a new task: " . $title;
    
    $notifStmt->bind_param("issi", $assigned_to, $notif_title, $notif_message, $taskId);
    $notifStmt->execute();
    $notifStmt->close();
} catch (Exception $e) {
    // Log but don't fail the task creation
    error_log('Failed to create notification: ' . $e->getMessage());
}
$conn->close();
?>