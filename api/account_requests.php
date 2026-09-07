<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';

$user = require_login();
allow_roles(['admin']);

$pdo = db();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $stmt = $pdo->query("
        SELECT
            id,
            name,
            email,
            role,
            plant,
            department,
            account_status,
            created_at
        FROM users
        WHERE account_status = 'pending'
        ORDER BY created_at ASC, id ASC
    ");

    json_response([
        'success' => true,
        'requests' => $stmt->fetchAll()
    ]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = read_json();

    $action = clean_string($input['action'] ?? '');
    $userId = (int)($input['user_id'] ?? 0);

    if ($userId <= 0) {
        json_response([
            'success' => false,
            'message' => 'Invalid user.'
        ], 422);
    }

    if (!in_array($action, ['approve', 'reject'], true)) {
        json_response([
            'success' => false,
            'message' => 'Invalid action.'
        ], 422);
    }

    $stmt = $pdo->prepare("
        SELECT id, name, email, account_status
        FROM users
        WHERE id = ?
        LIMIT 1
    ");
    $stmt->execute([$userId]);
    $requestUser = $stmt->fetch();

    if (!$requestUser) {
        json_response([
            'success' => false,
            'message' => 'User request not found.'
        ], 404);
    }

    if ($requestUser['account_status'] !== 'pending') {
        json_response([
            'success' => false,
            'message' => 'This account request is no longer pending.'
        ], 422);
    }

    $newStatus = $action === 'approve' ? 'approved' : 'rejected';

    $stmt = $pdo->prepare("
        UPDATE users
        SET account_status = ?
        WHERE id = ?
    ");
    $stmt->execute([$newStatus, $userId]);

    json_response([
        'success' => true,
        'message' => $action === 'approve'
            ? 'Account approved successfully.'
            : 'Account request rejected.'
    ]);
}

json_response([
    'success' => false,
    'message' => 'Method not allowed.'
], 405);