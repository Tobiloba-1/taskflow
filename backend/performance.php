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
$token = isset($headers['Authorization']) ? str_replace('Bearer ', '', $headers['Authorization']) : null;

if (!$token) {
    echo json_encode(['success' => false, 'error' => 'Unauthorized']);
    exit();
}

// Decode token to verify
$decoded = json_decode(base64_decode($token), true);
if (!$decoded || !isset($decoded['id'])) {
    echo json_encode(['success' => false, 'error' => 'Invalid token']);
    exit();
}

try {
    // Get overall team performance metrics using MySQLi
    $query = "
        SELECT 
            COUNT(DISTINCT CASE WHEN status = 'completed' THEN id END) as completed_tasks,
            COUNT(DISTINCT CASE WHEN status = 'in_progress' THEN id END) as in_progress_tasks,
            COUNT(DISTINCT CASE WHEN status = 'pending' AND due_date < NOW() THEN id END) as overdue_tasks,
            COUNT(DISTINCT id) as total_tasks
        FROM tasks
    ";
    
    $result = $conn->query($query);
    
    if (!$result) {
        throw new Exception('Query failed: ' . $conn->error);
    }
    
    $metrics = $result->fetch_assoc();
    
    // Calculate completion rate
    $completionRate = $metrics['total_tasks'] > 0 
        ? round(($metrics['completed_tasks'] / $metrics['total_tasks']) * 100, 1)
        : 0;
    
    echo json_encode([
        'success' => true,
        'data' => [
            'completed_tasks' => (int)$metrics['completed_tasks'],
            'in_progress_tasks' => (int)$metrics['in_progress_tasks'],
            'overdue_tasks' => (int)$metrics['overdue_tasks'],
            'total_tasks' => (int)$metrics['total_tasks'],
            'completion_rate' => $completionRate,
            'weekly_productivity' => null // You can add weekly calculations if needed
        ]
    ]);
    
} catch (Exception $e) {
    error_log('Get performance error: ' . $e->getMessage());
    echo json_encode(['success' => false, 'error' => 'Failed to fetch performance data']);
}

$conn->close();
?>