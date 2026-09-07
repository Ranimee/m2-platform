<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

function json_response($data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function read_json(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        json_response(['success' => false, 'message' => 'Invalid JSON body.'], 400);
    }
    return $data;
}

function current_user(): ?array
{
    return $_SESSION['user'] ?? null;
}

function require_login(): array
{
    $user = current_user();
    if (!$user) {
        json_response(['success' => false, 'message' => 'Not authenticated.'], 401);
    }
    return $user;
}

function allow_roles(array $roles): array
{
    $user = require_login();
    if (!in_array($user['role'], $roles, true)) {
        json_response(['success' => false, 'message' => 'You do not have permission for this action.'], 403);
    }
    return $user;
}

function clean_string(?string $value): string
{
    return trim((string)$value);
}

function upload_dir(): string
{
    $dir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads';
    if (!is_dir($dir)) {
        mkdir($dir, 0775, true);
    }
    return $dir;
}

function public_upload_path(string $filename): string
{
    return 'uploads/' . $filename;
}

function write_history(PDO $pdo, int $ideaId, ?string $oldStatus, string $newStatus, ?int $userId, ?string $note = null): void
{
    $stmt = $pdo->prepare('INSERT INTO status_history (idea_id, old_status, new_status, action_by, note) VALUES (?, ?, ?, ?, ?)');
    $stmt->execute([$ideaId, $oldStatus, $newStatus, $userId, $note]);
}
