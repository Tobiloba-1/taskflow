<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Methods: POST");
header("Content-Type: application/json");

// Database connection
require "../db.php";

// Accept JSON input
$input = json_decode(file_get_contents("php://input"), true);

$email = isset($input["email"]) ? trim($input["email"]) : "";
$password = isset($input["password"]) ? trim($input["password"]) : "";

// Validate
if (empty($email) || empty($password)) {
    echo json_encode(["success" => false, "error" => "Email and password are required"]);
    exit();
}

// Check if user exists
$stmt = $conn->prepare("SELECT id, name, email, password, role, company FROM users WHERE email = ?");
$stmt->bind_param("s", $email);
$stmt->execute();
$result = $stmt->get_result();

if ($result->num_rows == 0) {
    echo json_encode(["success" => false, "error" => "Invalid email or password"]);
    exit();
}

$user = $result->fetch_assoc();

// Verify password
if (!password_verify($password, $user["password"])) {
    echo json_encode(["success" => false, "error" => "Invalid email or password"]);
    exit();
}

// Generate token (UPDATED - matches register.php)
$token = base64_encode(json_encode([
    "id" => $user["id"],
    "email" => $user["email"],
    "time" => time()
]));

echo json_encode([
    "success" => true,
    "token" => $token,
    "user" => [
        "id" => $user["id"],
        "name" => $user["name"],
        "email" => $user["email"],
        "role" => $user["role"],
        "company" => $user["company"]
    ]
]);
exit();
