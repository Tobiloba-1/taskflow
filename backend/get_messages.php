<?php
error_reporting(E_ALL);
ini_set('display_errors', 1);

// ----------------- CORS HEADERS -----------------
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Credentials: true");
header("Content-Type: application/json");

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once 'db.php';

// ----------------- AUTHENTICATION -----------------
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

$user_id = (int)$decoded['id'];

// ----------------- QUERY PARAMETERS -----------------
$chat_with = isset($_GET['chat_with']) ? (int)$_GET['chat_with'] : null; // optional, conversation with specific user
$task_id = isset($_GET['task_id']) ? (int)$_GET['task_id'] : null;       // optional task filter
$limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 100;

// ----------------- FETCH MESSAGES -----------------
try {
    if ($chat_with) {
        // Fetch messages between employee and manager
        $query = "
            SELECT m.*, 
                   sender.name AS sender_name,
                   receiver.name AS receiver_name,
                   t.title AS task_title
            FROM messages m
            JOIN users sender ON m.sender_id = sender.id
            JOIN users receiver ON m.receiver_id = receiver.id
            LEFT JOIN tasks t ON m.task_id = t.id
            WHERE (m.sender_id = ? AND m.receiver_id = ?)
               OR (m.sender_id = ? AND m.receiver_id = ?)
        ";

        $params = [$user_id, $chat_with, $chat_with, $user_id];

        if ($task_id) {
            $query .= " AND m.task_id = ?";
            $params[] = $task_id;
        }

        $query .= " ORDER BY m.created_at ASC LIMIT ?";
        $params[] = $limit;

        $types = str_repeat("i", count($params));

        $stmt = $conn->prepare($query);
        $stmt->bind_param($types, ...$params);
    } else {
        // Fetch all conversations for employee
        $query = "
            SELECT m.*, 
                   sender.name AS sender_name,
                   receiver.name AS receiver_name,
                   t.title AS task_title
            FROM messages m
            JOIN users sender ON m.sender_id = sender.id
            JOIN users receiver ON m.receiver_id = receiver.id
            LEFT JOIN tasks t ON m.task_id = t.id
            WHERE m.sender_id = ? OR m.receiver_id = ?
            ORDER BY m.created_at ASC
            LIMIT ?
        ";
        $stmt = $conn->prepare($query);
        $stmt->bind_param("iii", $user_id, $user_id, $limit);
    }

    if (!$stmt->execute()) {
        throw new Exception($stmt->error);
    }

    $result = $stmt->get_result();
    $messages = [];
    while ($row = $result->fetch_assoc()) {
        $messages[] = $row;
    }
    $stmt->close();

    // ----------------- MARK AS READ -----------------
    if ($chat_with) {
        $markStmt = $conn->prepare("
            UPDATE messages
            SET is_read = 1
            WHERE sender_id = ? AND receiver_id = ? AND is_read = 0
        ");
        $markStmt->bind_param("ii", $chat_with, $user_id);
        $markStmt->execute();
        $markStmt->close();
    }

    echo json_encode([
        'success' => true,
        'data' => $messages
    ]);

} catch (Exception $e) {
    error_log("Get messages error: " . $e->getMessage());
    echo json_encode([
        'success' => false,
        'error' => 'Failed to fetch messages: ' . $e->getMessage()
    ]);
}

$conn->close();
?>
