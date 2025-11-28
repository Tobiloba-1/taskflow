<?php
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: POST, OPTIONS");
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

$creator_id = (int)$decoded['id'];

// Get POST data
$data = json_decode(file_get_contents('php://input'), true);

$user_id = isset($data['user_id']) ? (int)$data['user_id'] : 0;
$title = isset($data['title']) ? trim($data['title']) : '';
$message = isset($data['message']) ? trim($data['message']) : '';
$type = isset($data['type']) ? trim($data['type']) : 'general';
$related_id = isset($data['related_id']) ? (int)$data['related_id'] : null;

// Validation
if (!$user_id) {
    echo json_encode(['success' => false, 'error' => 'User ID is required']);
    exit();
}

if (empty($title) || empty($message)) {
    echo json_encode(['success' => false, 'error' => 'Title and message are required']);
    exit();
}

$valid_types = ['task_assigned', 'task_completed', 'task_updated', 'message', 'general'];
if (!in_array($type, $valid_types)) {
    $type = 'general';
}

try {
    // Insert notification
    $stmt = $conn->prepare("
        INSERT INTO notifications (user_id, title, message, type, related_id, created_at) 
        VALUES (?, ?, ?, ?, ?, NOW())
    ");
    
    if (!$stmt) {
        throw new Exception('Prepare failed: ' . $conn->error);
    }
    
    $stmt->bind_param("isssi", $user_id, $title, $message, $type, $related_id);
    
    if (!$stmt->execute()) {
        throw new Exception('Execute failed: ' . $stmt->error);
    }
    
    $notification_id = $stmt->insert_id;
    
    echo json_encode([
        'success' => true,
        'message' => 'Notification created successfully',
        'notification_id' => $notification_id
    ]);
    
    $stmt->close();
    
} catch (Exception $e) {
    error_log('Create notification error: ' . $e->getMessage());
    echo json_encode(['success' => false, 'error' => 'Failed to create notification: ' . $e->getMessage()]);
}

$conn->close();
?>