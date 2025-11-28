<?php
error_reporting(E_ALL);
ini_set('display_errors', 1);

header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Credentials: true");
header('Content-Type: application/json');

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once 'db.php';

// Get authorization token from headers
$headers = getallheaders();
$token = isset($headers['Authorization']) ? str_replace('Bearer ', '', $headers['Authorization']) : null;

if (!$token) {
    echo json_encode(['success' => false, 'error' => 'Unauthorized']);
    exit();
}

// Decode token (assuming base64 JSON)
$decoded = json_decode(base64_decode($token), true);
if (!$decoded || !isset($decoded['id'])) {
    echo json_encode(['success' => false, 'error' => 'Invalid token']);
    exit();
}

$user_id = (int)$decoded['id'];

// Get optional query params
$limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 50;
$unread_only = isset($_GET['unread_only']) && $_GET['unread_only'] === 'true';

try {
    // Build query
    $query = "SELECT id, type, title, message, is_read, created_at 
              FROM notifications 
              WHERE user_id = ?";
    $params = [$user_id];
    
    if ($unread_only) {
        $query .= " AND is_read = 0";
    }
    
    $query .= " ORDER BY created_at DESC LIMIT " . $limit; // use direct limit to avoid binding issues

    $stmt = $conn->prepare($query);
    if (!$stmt) {
        throw new Exception("Prepare failed: " . $conn->error);
    }

    $stmt->bind_param("i", ...$params);
    $stmt->execute();
    $result = $stmt->get_result();
    
    $notifications = [];
    while ($row = $result->fetch_assoc()) {
        $notifications[] = $row;
    }
    $stmt->close();

    // Get unread count
    $countStmt = $conn->prepare("SELECT COUNT(*) as unread_count FROM notifications WHERE user_id = ? AND is_read = 0");
    $countStmt->bind_param("i", $user_id);
    $countStmt->execute();
    $countResult = $countStmt->get_result();
    $countData = $countResult->fetch_assoc();
    $unread_count = $countData['unread_count'] ?? 0;
    $countStmt->close();

    echo json_encode([
        'success' => true,
        'data' => $notifications,
        'unread_count' => $unread_count
    ]);

} catch (Exception $e) {
    error_log("Get notifications error: " . $e->getMessage());
    echo json_encode(['success' => false, 'error' => 'Failed to fetch notifications: ' . $e->getMessage()]);
}

$conn->close();
?>
