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
$email = isset($data['email']) ? trim($data['email']) : '';

// Validation
if (empty($email)) {
    echo json_encode(['success' => false, 'error' => 'Email is required']);
    exit();
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    echo json_encode(['success' => false, 'error' => 'Invalid email address']);
    exit();
}

try {
    // Check if user exists
    $stmt = $conn->prepare("SELECT id, name, email FROM users WHERE email = ?");
    $stmt->bind_param("s", $email);
    $stmt->execute();
    $result = $stmt->get_result();
    $user = $result->fetch_assoc();
    $stmt->close();
    
    // Always return success (security - don't reveal if email exists)
    // But only generate token if user actually exists
    if ($user) {
        // Generate secure reset token
        $token = bin2hex(random_bytes(32));
        $expires_at = date('Y-m-d H:i:s', strtotime('+1 hour'));
        
        // Update user with reset token
        $updateStmt = $conn->prepare("
            UPDATE users 
            SET reset_token = ?, reset_token_expiry = ? 
            WHERE id = ?
        ");
        $updateStmt->bind_param("ssi", $token, $expires_at, $user['id']);
        $updateStmt->execute();
        $updateStmt->close();
        
        // Create reset link
        $reset_link = "http://localhost:5173/reset-password?token=" . $token;
        
        // Email content
        $to = $user['email'];
        $subject = "Password Reset Request - TaskManager";
        $message = "
            <html>
            <head>
                <style>
                    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                    .header { background: #3b82f6; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
                    .content { background: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; }
                    .button { 
                        display: inline-block; 
                        padding: 12px 24px; 
                        background: #3b82f6; 
                        color: white; 
                        text-decoration: none; 
                        border-radius: 5px; 
                        margin: 20px 0;
                    }
                    .footer { text-align: center; padding: 20px; color: #6b7280; font-size: 12px; }
                </style>
            </head>
            <body>
                <div class='container'>
                    <div class='header'>
                        <h1>Password Reset Request</h1>
                    </div>
                    <div class='content'>
                        <p>Hi " . htmlspecialchars($user['name']) . ",</p>
                        <p>We received a request to reset your password for your TaskManager account.</p>
                        <p>Click the button below to reset your password:</p>
                        <p style='text-align: center;'>
                            <a href='" . $reset_link . "' class='button'>Reset Password</a>
                        </p>
                        <p>Or copy and paste this link into your browser:</p>
                        <p style='word-break: break-all; color: #3b82f6;'>" . $reset_link . "</p>
                        <p><strong>This link will expire in 1 hour.</strong></p>
                        <p>If you didn't request this password reset, please ignore this email. Your password will remain unchanged.</p>
                    </div>
                    <div class='footer'>
                        <p>&copy; " . date('Y') . " TaskManager. All rights reserved.</p>
                    </div>
                </div>
            </body>
            </html>
        ";
        
        // Email headers
        $headers = "MIME-Version: 1.0" . "\r\n";
        $headers .= "Content-type:text/html;charset=UTF-8" . "\r\n";
        $headers .= "From: TaskManager <noreply@taskmanager.com>" . "\r\n";
        
        // Send email
        $mail_sent = mail($to, $subject, $message, $headers);
        
        if ($mail_sent) {
            error_log("Password reset email sent to: " . $email);
        } else {
            error_log("Failed to send password reset email to: " . $email);
        }
    }
    
    // Always return success for security
    echo json_encode([
        'success' => true,
        'message' => 'If an account exists with that email, a password reset link has been sent.'
    ]);
    
} catch (Exception $e) {
    error_log('Forgot password error: ' . $e->getMessage());
    echo json_encode(['success' => false, 'error' => 'An error occurred. Please try again later.']);
}

$conn->close();
?>