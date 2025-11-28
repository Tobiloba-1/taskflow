<?php
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: POST, DELETE, OPTIONS");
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

$current_user_id = (int)$decoded['id'];

// Get POST data
$data = json_decode(file_get_contents('php://input'), true);
$user_id_to_delete = isset($data['userId']) ? (int)$data['userId'] : 0;

if (!$user_id_to_delete) {
    echo json_encode(['success' => false, 'error' => 'User ID is required']);
    exit();
}

// Prevent self-deletion
if ($current_user_id === $user_id_to_delete) {
    echo json_encode(['success' => false, 'error' => 'You cannot delete your own account']);
    exit();
}

try {
    // Get current user's role
    $roleStmt = $conn->prepare("SELECT role, company FROM users WHERE id = ?");
    $roleStmt->bind_param("i", $current_user_id);
    $roleStmt->execute();
    $roleResult = $roleStmt->get_result();
    $currentUser = $roleResult->fetch_assoc();
    $roleStmt->close();
    
    if (!$currentUser) {
        echo json_encode(['success' => false, 'error' => 'Current user not found']);
        exit();
    }
    
    // Only managers and admins can delete users
    if ($currentUser['role'] !== 'manager' && $currentUser['role'] !== 'admin') {
        echo json_encode(['success' => false, 'error' => 'You do not have permission to delete users']);
        exit();
    }
    
    // Get user to be deleted
    $userStmt = $conn->prepare("SELECT id, name, role, company FROM users WHERE id = ?");
    $userStmt->bind_param("i", $user_id_to_delete);
    $userStmt->execute();
    $userResult = $userStmt->get_result();
    $userToDelete = $userResult->fetch_assoc();
    $userStmt->close();
    
    if (!$userToDelete) {
        echo json_encode(['success' => false, 'error' => 'User not found']);
        exit();
    }
    
    // Managers can only delete users from their own company
   // Managers can only delete users from their own company (with flexible comparison)
if ($currentUser['role'] === 'manager') {
    $currentCompany = trim(strtolower($currentUser['company']));
    $deleteCompany = trim(strtolower($userToDelete['company']));
    
    if ($currentCompany !== $deleteCompany) {
        echo json_encode([
            'success' => false, 
            'error' => 'You can only delete users from your company',
            'debug' => [
                'your_company' => $currentUser['company'],
                'their_company' => $userToDelete['company']
            ]
        ]);
        exit();
    }
}
    // Prevent managers from deleting other managers/admins
    if ($currentUser['role'] === 'manager' && ($userToDelete['role'] === 'manager' || $userToDelete['role'] === 'admin')) {
        echo json_encode(['success' => false, 'error' => 'You cannot delete other managers or admins']);
        exit();
    }
    
    // Start transaction
    $conn->begin_transaction();
    
    try {
        // Option 1: Reassign or delete tasks assigned to this user
        // Delete tasks assigned to the user (you can also choose to reassign them)
        $deleteTasksStmt = $conn->prepare("DELETE FROM tasks WHERE assigned_to = ?");
        $deleteTasksStmt->bind_param("i", $user_id_to_delete);
        $deleteTasksStmt->execute();
        $tasks_deleted = $deleteTasksStmt->affected_rows;
        $deleteTasksStmt->close();
        
        // Delete messages where user is sender or receiver
        $deleteMessagesStmt = $conn->prepare("DELETE FROM messages WHERE sender_id = ? OR receiver_id = ?");
        $deleteMessagesStmt->bind_param("ii", $user_id_to_delete, $user_id_to_delete);
        $deleteMessagesStmt->execute();
        $messages_deleted = $deleteMessagesStmt->affected_rows;
        $deleteMessagesStmt->close();
        
        // Delete notifications for this user
        $deleteNotifsStmt = $conn->prepare("DELETE FROM notifications WHERE user_id = ?");
        $deleteNotifsStmt->bind_param("i", $user_id_to_delete);
        $deleteNotifsStmt->execute();
        $notifications_deleted = $deleteNotifsStmt->affected_rows;
        $deleteNotifsStmt->close();
        
        // Finally, delete the user
        $deleteUserStmt = $conn->prepare("DELETE FROM users WHERE id = ?");
        $deleteUserStmt->bind_param("i", $user_id_to_delete);
        $deleteUserStmt->execute();
        $deleteUserStmt->close();
        
        // Commit transaction
        $conn->commit();
        
        echo json_encode([
            'success' => true,
            'message' => 'User deleted successfully',
            'data' => [
                'user_name' => $userToDelete['name'],
                'tasks_deleted' => $tasks_deleted,
                'messages_deleted' => $messages_deleted,
                'notifications_deleted' => $notifications_deleted
            ]
        ]);
        
    } catch (Exception $e) {
        // Rollback on error
        $conn->rollback();
        throw $e;
    }
    
} catch (Exception $e) {
    error_log('Delete user error: ' . $e->getMessage());
    echo json_encode(['success' => false, 'error' => 'Failed to delete user: ' . $e->getMessage()]);
}

$conn->close();
?>