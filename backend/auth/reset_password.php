<?php
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
header("Access-Control-Allow-Credentials: true");
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once '../db.php';

// Get POST data
$data = json_decode(file_get_contents('php://input'), true);
$token = isset($data['token']) ? trim($data['token']) : '';
$new_password = isset($data['password']) ? trim($data['password']) : '';

// Validation
if (empty($token)) {
    echo json_encode(['success' => false, 'error' => 'Reset token is required']);
    exit();
}

if (empty($new_password)) {
    echo json_encode(['success' => false, 'error' => 'New password is required']);
    exit();
}

if (strlen($new_password) < 6) {
    echo json_encode(['success' => false, 'error' => 'Password must be at least 6 characters']);
    exit();
}

try {
    // Find user with valid reset token
    $stmt = $conn->prepare("
        SELECT id, name, email 
        FROM users 
        WHERE reset_token = ? 
        AND reset_token_expiry > NOW()
    ");
    $stmt->bind_param("s", $token);
    $stmt->execute();
    $result = $stmt->get_result();
    $user = $result->fetch_assoc();
    $stmt->close();
    
    if (!$user) {
        echo json_encode([
            'success' => false, 
            'error' => 'Invalid or expired reset token. Please request a new password reset.'
        ]);
        exit();
    }
    
    // Hash new password
    $hashed_password = password_hash($new_password, PASSWORD_DEFAULT);
    
    // Update user password and clear reset token
    $updateStmt = $conn->prepare("
        UPDATE users 
        SET password = ?, 
            reset_token = NULL, 
            reset_token_expiry = NULL,
            updated_at = NOW() 
        WHERE id = ?
    ");
    $updateStmt->bind_param("si", $hashed_password, $user['id']);
    $updateStmt->execute();
    $updateStmt->close();
    
    // Optional: Send confirmation email
    $to = $user['email'];
    $subject = "Password Successfully Reset - TaskManager";
    $message = "
        <html>
        <head>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: #10b981; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
                .content { background: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; }
                .footer { text-align: center; padding: 20px; color: #6b7280; font-size: 12px; }
            </style>
        </head>
        <body>
            <div class='container'>
                <div class='header'>
                    <h1>✓ Password Reset Successful</h1>
                </div>
                <div class='content'>
                    <p>Hi " . htmlspecialchars($user['name']) . ",</p>
                    <p>Your password has been successfully reset.</p>
                    <p>You can now log in to your TaskManager account with your new password.</p>
                    <p>If you did not make this change, please contact support immediately.</p>
                </div>
                <div class='footer'>
                    <p>&copy; " . date('Y') . " TaskManager. All rights reserved.</p>
                </div>
            </div>
        </body>
        </html>
    ";
    
    $headers = "MIME-Version: 1.0" . "\r\n";
    $headers .= "Content-type:text/html;charset=UTF-8" . "\r\n";
    $headers .= "From: TaskManager <noreply@taskmanager.com>" . "\r\n";
    
    mail($to, $subject, $message, $headers);
    
    echo json_encode([
        'success' => true,
        'message' => 'Password reset successfully. You can now log in with your new password.'
    ]);
    
} catch (Exception $e) {
    error_log('Reset password error: ' . $e->getMessage());
    echo json_encode(['success' => false, 'error' => 'An error occurred. Please try again later.']);
}

$conn->close();
?>