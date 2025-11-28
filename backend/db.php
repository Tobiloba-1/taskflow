<?php
$host = "localhost";
$username = "task_user";
$password = "tasks___1234";
$dbname = "task_db";

$conn = new mysqli($host, $username, $password, $dbname);

if ($conn->connect_error) {
    // Stop execution and return JSON
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'error' => 'DB Connection failed: ' . $conn->connect_error]);
    exit;
}

else{
    // print "Connection Successful";
}
?>
