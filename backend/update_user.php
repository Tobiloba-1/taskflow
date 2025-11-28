<?php
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: POST, PUT, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Credentials: true");
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require 'db.php';

// Get the authorization token
$headers = getallheaders();
if (!$headers) {
    $headers = [];
    foreach ($_SERVER as $key => $value) {
        if (substr($key, 0, 5) == 'HTTP_') {
            $header = str_replace(' ', '-', ucwords(str_replace('_', ' ', strtolower(substr($key, 5)))));
            $headers[$header] = $value;
        }
    }
}

$token = isset($headers['Authorization']) ? str_replace('Bearer ', '', $headers['Authorization']) : null;

if (!$token) {
    echo json_encode(['success' => false, 'error' => 'Unauthorized']);
    exit();
}

// Decode and verify token
$decoded = json_decode(base64_decode($token), true);
if (!$decoded || !isset($decoded['id'])) {
    echo json_encode(['success' => false, 'error' => 'Invalid token']);
    exit();
}

$current_user_id = (int)$decoded['id'];

// Get POST data
$data = json_decode(file_get_contents('php://input'), true);
$user_id_to_update = isset($data['userId']) ? (int)$data['userId'] : 0;

if (!$user_id_to_update) {
    echo json_encode(['success' => false, 'error' => 'User ID is required']);
    exit();
}

try {
    // Get current user's role and company
    $roleStmt = $conn->prepare("SELECT role, company FROM users WHERE id = ?");
    $roleStmt->bind_param("i", $current_user_id);
    $roleStmt->execute();
    $roleResult = $roleStmt->get_result();
    $currentUser = $roleResult->fetch_assoc();
    $roleStmt->close();
    
    if (!$currentUser) {
        echo json_encode(['success' => false, 'error' => 'Current user not found']);
        exit();
    }
    
    // Only managers and admins can update users
    if ($currentUser['role'] !== 'manager' && $currentUser['role'] !== 'admin') {
        echo json_encode(['success' => false, 'error' => 'You do not have permission to update users']);
        exit();
    }
    
    // Get user to be updated
    $userStmt = $conn->prepare("SELECT id, name, email, role, company FROM users WHERE id = ?");
    $userStmt->bind_param("i", $user_id_to_update);
    $userStmt->execute();
    $userResult = $userStmt->get_result();
    $userToUpdate = $userResult->fetch_assoc();
    $userStmt->close();
    
    if (!$userToUpdate) {
        echo json_encode(['success' => false, 'error' => 'User not found']);
        exit();
    }
    
    // Managers can only update users from their own company
    if ($currentUser['role'] === 'manager') {
        $currentCompany = trim(strtolower($currentUser['company']));
        $updateCompany = trim(strtolower($userToUpdate['company']));
        
        if ($currentCompany !== $updateCompany) {
            echo json_encode(['success' => false, 'error' => 'You can only update users from your company']);
            exit();
        }
        
        // Prevent managers from editing other managers/admins
        if ($userToUpdate['role'] === 'manager' || $userToUpdate['role'] === 'admin') {
            echo json_encode(['success' => false, 'error' => 'You cannot edit other managers or admins']);
            exit();
        }
    }
    
    // Build update query based on provided fields
    $updates = [];
    $types = '';
    $values = [];
    
    // Name update
    if (isset($data['name'])) {
        $name = trim($data['name']);
        if (empty($name)) {
            echo json_encode(['success' => false, 'error' => 'Name cannot be empty']);
            exit();
        }
        $updates[] = 'name = ?';
        $types .= 's';
        $values[] = $name;
    }
    
    // Email update
    if (isset($data['email'])) {
        $email = trim($data['email']);
        if (empty($email) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            echo json_encode(['success' => false, 'error' => 'Invalid email address']);
            exit();
        }
        
        // Check if email already exists for another user
        $emailCheckStmt = $conn->prepare("SELECT id FROM users WHERE email = ? AND id != ?");
        $emailCheckStmt->bind_param("si", $email, $user_id_to_update);
        $emailCheckStmt->execute();
        $emailCheckResult = $emailCheckStmt->get_result();
        
        if ($emailCheckResult->num_rows > 0) {
            echo json_encode(['success' => false, 'error' => 'Email already exists']);
            exit();
        }
        $emailCheckStmt->close();
        
        $updates[] = 'email = ?';
        $types .= 's';
        $values[] = $email;
    }
    
    // Role update (admins only, or managers for non-manager roles)
    if (isset($data['role'])) {
        $role = trim($data['role']);
        
        // Managers can only assign non-manager roles
        if ($currentUser['role'] === 'manager' && ($role === 'manager' || $role === 'admin')) {
            echo json_encode(['success' => false, 'error' => 'You cannot assign manager or admin roles']);
            exit();
        }
        
        $updates[] = 'role = ?';
        $types .= 's';
        $values[] = $role;
    }
    
    // Company update (admins only)
    if (isset($data['company']) && $currentUser['role'] === 'admin') {
        $company = trim($data['company']);
        if (empty($company)) {
            echo json_encode(['success' => false, 'error' => 'Company cannot be empty']);
            exit();
        }
        $updates[] = 'company = ?';
        $types .= 's';
        $values[] = $company;
    }
    
    // Password update (optional)
    if (isset($data['password']) && !empty($data['password'])) {
        $password = trim($data['password']);
        if (strlen($password) < 6) {
            echo json_encode(['success' => false, 'error' => 'Password must be at least 6 characters']);
            exit();
        }
        $hashed_password = password_hash($password, PASSWORD_DEFAULT);
        $updates[] = 'password = ?';
        $types .= 's';
        $values[] = $hashed_password;
    }
    
    if (empty($updates)) {
        echo json_encode(['success' => false, 'error' => 'No valid fields to update']);
        exit();
    }
    
    // Add updated_at timestamp
    $updates[] = 'updated_at = NOW()';
    
    // Build and execute update query
    $sql = "UPDATE users SET " . implode(', ', $updates) . " WHERE id = ?";
    $types .= 'i';
    $values[] = $user_id_to_update;
    
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        throw new Exception('Prepare failed: ' . $conn->error);
    }
    
    // Bind parameters dynamically
    $stmt->bind_param($types, ...$values);
    
    if (!$stmt->execute()) {
        throw new Exception('Execute failed: ' . $stmt->error);
    }
    
    $affected_rows = $stmt->affected_rows;
    $stmt->close();
    
    // Get updated user
    $getStmt = $conn->prepare("SELECT id, name, email, role, company, created_at FROM users WHERE id = ?");
    $getStmt->bind_param("i", $user_id_to_update);
    $getStmt->execute();
    $result = $getStmt->get_result();
    $updatedUser = $result->fetch_assoc();
    $getStmt->close();
    
    echo json_encode([
        'success' => true,
        'message' => 'User updated successfully',
        'data' => $updatedUser,
        'affected_rows' => $affected_rows
    ]);
    
} catch (Exception $e) {
    error_log('Update user error: ' . $e->getMessage());
    echo json_encode(['success' => false, 'error' => 'Failed to update user: ' . $e->getMessage()]);
}

$conn->close();
?>