<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Methods: POST");
header("Content-Type: application/json");

require "../db.php";

// Read JSON
$input = json_decode(file_get_contents("php://input"), true);

$currentPassword = isset($input["currentPassword"]) ? trim($input["currentPassword"]) : "";
$newPassword = isset($input["newPassword"]) ? trim($input["newPassword"]) : "";

// Validate
if (empty($currentPassword) || empty($newPassword)) {
    echo json_encode(["success" => false, "error" => "All fields are required"]);
    exit();
}

// Validate token (THIS MATCHES YOUR login.php format)
$headers = getallheaders();
if (!isset($headers["Authorization"])) {
    echo json_encode(["success" => false, "error" => "Missing authorization"]);
    exit();
}

$token = $headers["Authorization"];
$decoded = json_decode(base64_decode($token), true);

if (!$decoded || !isset($decoded["id"])) {
    echo json_encode(["success" => false, "error" => "Invalid token"]);
    exit();
}

$userId = $decoded["id"];

// Fetch user from DB
$stmt = $conn->prepare("SELECT password FROM users WHERE id = ?");
$stmt->bind_param("i", $userId);
$stmt->execute();
$stmt->store_result();

if ($stmt->num_rows === 0) {
    echo json_encode(["success" => false, "error" => "User not found"]);
    exit();
}

$stmt->bind_result($existingHash);
$stmt->fetch();

// Check password
if (!password_verify($currentPassword, $existingHash)) {
    echo json_encode(["success" => false, "error" => "Current password is incorrect"]);
    exit();
}

// Hash new password
$newHash = password_hash($newPassword, PASSWORD_DEFAULT);

// Update password
$update = $conn->prepare("UPDATE users SET password = ? WHERE id = ?");
$update->bind_param("si", $newHash, $userId);

if ($update->execute()) {
    echo json_encode(["success" => true, "message" => "Password updated successfully"]);
} else {
    echo json_encode(["success" => false, "error" => "Failed to update password"]);
}
?>
