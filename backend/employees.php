<?php
error_reporting(E_ALL);
ini_set('display_errors', 1);
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: POST, GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Credentials: true");
header('Content-Type: application/json');

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once 'db.php';

// Get the authorization token
$headers = getallheaders();
$token = isset($headers['Authorization']) ? str_replace('Bearer ', '', $headers['Authorization']) : null;

if (!$token) {
    echo json_encode(['success' => false, 'error' => 'Unauthorized']);
    exit();
}

// Check if $conn (mysqli connection) exists
if (!isset($conn)) {
    echo json_encode(['success' => false, 'error' => 'Database connection not found']);
    exit();
}

// Get all employees
$query = "
    SELECT 
        u.id,
        u.name,
        u.email,
        u.role,
        u.company,
        COUNT(DISTINCT t.id) as tasks_assigned,
        COUNT(DISTINCT CASE WHEN t.status = 'completed' THEN t.id END) as tasks_completed,
        COALESCE(ROUND((COUNT(DISTINCT CASE WHEN t.status = 'completed' THEN t.id END) * 100.0 / NULLIF(COUNT(DISTINCT t.id), 0)), 0), 0) as performance_score
    FROM users u
    LEFT JOIN tasks t ON t.assigned_to = u.id
    WHERE u.role != 'manager'
    GROUP BY u.id, u.name, u.email, u.role, u.company
    ORDER BY u.name ASC
";

$result = $conn->query($query);

if ($result === false) {
    error_log('Get employees error: ' . $conn->error);
    echo json_encode(['success' => false, 'error' => 'Failed to fetch employees: ' . $conn->error]);
    exit();
}

$employees = [];
while ($row = $result->fetch_assoc()) {
    $employees[] = $row;
}

echo json_encode([
    'success' => true,
    'data' => $employees
]);

$result->free();
$conn->close();
?>