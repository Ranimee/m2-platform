<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';
require_login();
$ideaId = (int)($_GET['idea_id'] ?? 0);
if ($ideaId <= 0) {
    json_response(['success' => false, 'message' => 'idea_id is required.'], 422);
}
$stmt = db()->prepare('SELECT h.*, u.name AS action_by_name FROM status_history h LEFT JOIN users u ON u.id = h.action_by WHERE h.idea_id = ? ORDER BY h.created_at DESC');
$stmt->execute([$ideaId]);
json_response(['success' => true, 'history' => $stmt->fetchAll()]);
