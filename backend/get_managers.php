<?php
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: GET, OPTIONS");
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

try {
    // Get all managers and admins (people employees can chat with)
    $query = "
        SELECT 
            id,
            name,
            email,
            role,
            company
        FROM users
        WHERE role IN ('manager', 'admin')
        ORDER BY name ASC
    ";
    
    $result = $conn->query($query);
    
    if (!$result) {
        throw new Exception('Query failed: ' . $conn->error);
    }
    
    $managers = [];
    while ($row = $result->fetch_assoc()) {
        $managers[] = $row;
    }
    
    echo json_encode([
        'success' => true,
        'data' => $managers
    ]);
    
} catch (Exception $e) {
    error_log('Get managers error: ' . $e->getMessage());
    echo json_encode(['success' => false, 'error' => 'Failed to fetch managers']);
}

$conn->close();
?>