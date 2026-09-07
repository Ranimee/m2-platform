<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';

$input = read_json();
$email = strtolower(clean_string($input['email'] ?? ''));
$password = (string)($input['password'] ?? '');

if ($email === '' || $password === '') {
    json_response(['success' => false, 'message' => 'Email and password are required.'], 422);
}

$stmt = db()->prepare('SELECT id, name, email, password_hash, role, plant, department, account_status FROM users WHERE email = ? LIMIT 1');
$stmt->execute([$email]);
$user = $stmt->fetch();

if (!$user || !password_verify($password, $user['password_hash'])) {
    json_response(['success' => false, 'message' => 'Invalid email or password.'], 401);
}
if ($user['account_status'] !== 'approved') {
    json_response([
        'success' => false,
        'message' => 'Your account is waiting for admin approval.'
    ], 403);
}
unset($user['password_hash']);
$_SESSION['user'] = $user;
json_response(['success' => true, 'user' => $user]);
