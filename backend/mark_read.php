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

$user_id = (int)$decoded['id'];

// Get POST data
$data = json_decode(file_get_contents('php://input'), true);
$notification_id = isset($data['id']) ? (int)$data['id'] : 0;
$mark_all = isset($data['mark_all']) && $data['mark_all'] === true;

try {
    if ($mark_all) {
        // Mark all notifications as read for this user
        $stmt = $conn->prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0");
        $stmt->bind_param("i", $user_id);
    } else {
        // Mark specific notification as read
        if (!$notification_id) {
            echo json_encode(['success' => false, 'error' => 'Notification ID is required']);
            exit();
        }
        
        $stmt = $conn->prepare("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?");
        $stmt->bind_param("ii", $notification_id, $user_id);
    }
    
    if (!$stmt) {
        throw new Exception('Prepare failed: ' . $conn->error);
    }
    
    if (!$stmt->execute()) {
        throw new Exception('Execute failed: ' . $stmt->error);
    }
    
    $affected_rows = $stmt->affected_rows;
    
    echo json_encode([
        'success' => true,
        'message' => $mark_all ? 'All notifications marked as read' : 'Notification marked as read',
        'affected_rows' => $affected_rows
    ]);
    
    $stmt->close();
    
} catch (Exception $e) {
    error_log('Mark notification read error: ' . $e->getMessage());
    echo json_encode(['success' => false, 'error' => 'Failed to mark notification as read: ' . $e->getMessage()]);
}

$conn->close();
?>