<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json");
header("Access-Control-Allow-Headers: Content-Type");

// Connect DB
require_once "../db.php"; 

$input = json_decode(file_get_contents("php://input"), true);

if (!$input) {
    echo json_encode(["success" => false, "error" => "Invalid request"]);
    exit;
}

$name = trim($input["name"] ?? "");
$email = trim($input["email"] ?? "");
$password = trim($input["password"] ?? "");
$role = trim($input["role"] ?? "employee");
$company = trim($input["company"] ?? "");

// ========== VALIDATION ==========
if ($name === "" || $email === "" || $password === "" || $company === "") {
    echo json_encode(["success" => false, "error" => "All fields are required"]);
    exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    echo json_encode(["success" => false, "error" => "Invalid email"]);
    exit;
}

// Check if email exists
$check = $conn->prepare("SELECT id FROM users WHERE email = ?");
$check->bind_param("s", $email);
$check->execute();
$check->store_result();

if ($check->num_rows > 0) {
    echo json_encode(["success" => false, "error" => "Email already exists"]);
    exit;
}

// Hash password
$hashed = password_hash($password, PASSWORD_DEFAULT);

// Insert user
$stmt = $conn->prepare("
    INSERT INTO users (name, email, password, role, company, created_at) 
    VALUES (?, ?, ?, ?, ?, NOW())
");

$stmt->bind_param("sssss", $name, $email, $hashed, $role, $company);

if ($stmt->execute()) {

    $user_id = $stmt->insert_id;

    // Generate token (simplest JWT-like)
    $token = base64_encode(json_encode([
        "id" => $user_id,
        "email" => $email,
        "time" => time()
    ]));

    echo json_encode([
        "success" => true,
        "token" => $token,
        "user" => [
            "id" => $user_id,
            "name" => $name,
            "email" => $email,
            "role" => $role,
            "company" => $company
        ]
    ]);
    exit;

} else {
    echo json_encode(["success" => false, "error" => "Failed to create account"]);
    exit;
}
