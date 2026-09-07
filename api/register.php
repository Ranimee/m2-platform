<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';

$input = read_json();

$name = clean_string($input['name'] ?? '');
$email = strtolower(clean_string($input['email'] ?? ''));
$password = (string)($input['password'] ?? '');
$role = clean_string($input['role'] ?? '');
$plant = clean_string($input['plant'] ?? '');

$allowedRoles = ['opex', 'ci_coordinator', 'controlling', 'plant_manager', 'pai'];

if ($name === '' || $email === '' || $password === '' || $role === '') {
    json_response([
        'success' => false,
        'message' => 'Name, email, password, and function are required.'
    ], 422);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    json_response([
        'success' => false,
        'message' => 'Please enter a valid email address.'
    ], 422);
}

if (strlen($password) < 6) {
    json_response([
        'success' => false,
        'message' => 'Password must be at least 6 characters.'
    ], 422);
}

if (!in_array($role, $allowedRoles, true)) {
    json_response([
        'success' => false,
        'message' => 'Invalid function selected.'
    ], 422);
}

if ($role !== 'ci_coordinator' && $plant === '') {
    json_response([
        'success' => false,
        'message' => 'Plant is required for this function.'
    ], 422);
}

if ($role === 'ci_coordinator' && $plant === '') {
    $plant = null;
}

$pdo = db();

$stmt = $pdo->prepare("SELECT id FROM users WHERE email = ? LIMIT 1");
$stmt->execute([$email]);

if ($stmt->fetch()) {
    json_response([
        'success' => false,
        'message' => 'An account with this email already exists.'
    ], 409);
}

$passwordHash = password_hash($password, PASSWORD_DEFAULT);

$stmt = $pdo->prepare("
    INSERT INTO users
    (name, email, password_hash, role, plant, account_status)
    VALUES (?, ?, ?, ?, ?, 'pending')
");

$stmt->execute([
    $name,
    $email,
    $passwordHash,
    $role,
    $plant
]);

json_response([
    'success' => true,
    'message' => 'Account request submitted. Please wait for admin approval.'
]);