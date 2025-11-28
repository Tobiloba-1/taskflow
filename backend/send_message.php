<?php
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Credentials: true");
header("Content-Type: application/json");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once 'db.php';

// Get authorization token
$headers = getallheaders();
$token = isset($headers['Authorization']) ? str_replace('Bearer ', '', $headers['Authorization']) : null;

if (!$token) {
    echo json_encode(['success' => false, 'error' => 'Unauthorized']);
    exit();
}

// Decode token
$decoded = json_decode(base64_decode($token), true);
if (!$decoded || !isset($decoded['id'])) {
    echo json_encode(['success' => false, 'error' => 'Invalid token']);
    exit();
}

$sender_id = (int)$decoded['id'];

// Get POST data
$data = json_decode(file_get_contents('php://input'), true);
$receiver_id = isset($data['receiver_id']) ? (int)$data['receiver_id'] : 0;
$message = isset($data['message']) ? trim($data['message']) : '';
$task_id = isset($data['task_id']) ? (int)$data['task_id'] : null;

// Validation
if (!$receiver_id || empty($message)) {
    echo json_encode(['success' => false, 'error' => 'Receiver ID and message are required']);
    exit();
}

try {
    // Insert message
    $stmt = $conn->prepare("
        INSERT INTO messages (sender_id, receiver_id, message, task_id, created_at)
        VALUES (?, ?, ?, ?, NOW())
    ");
    
    $stmt->bind_param("iisi", $sender_id, $receiver_id, $message, $task_id);
    
    if (!$stmt->execute()) {
        throw new Exception('Failed to send message: ' . $stmt->error);
    }
    
    $message_id = $stmt->insert_id;
    $stmt->close();
    
    // Get the inserted message with sender name
    $getStmt = $conn->prepare("
        SELECT m.*, 
               sender.name AS sender_name,
               receiver.name AS receiver_name
        FROM messages m
        JOIN users sender ON m.sender_id = sender.id
        JOIN users receiver ON m.receiver_id = receiver.id
        WHERE m.id = ?
    ");
    
    $getStmt->bind_param("i", $message_id);
    $getStmt->execute();
    $result = $getStmt->get_result();
    $messageData = $result->fetch_assoc();
    $getStmt->close();
    
    echo json_encode([
        'success' => true,
        'message' => 'Message sent successfully',
        'data' => $messageData
    ]);
    
} catch (Exception $e) {
    error_log('Send message error: ' . $e->getMessage());
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}

$conn->close();
?>