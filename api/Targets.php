<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';

$user = require_login();
$pdo = db();

allow_roles(['admin']);

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $year = (int)($_GET['year'] ?? date('Y'));

    $stmt = $pdo->prepare("
        SELECT *
        FROM dashboard_targets
        WHERE target_year = ?
        ORDER BY plant ASC, target_type ASC, target_name ASC
    ");
    $stmt->execute([$year]);

    json_response([
        'success' => true,
        'targets' => $stmt->fetchAll()
    ]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = read_json();

    $year = (int)($input['target_year'] ?? date('Y'));
    $type = clean_string($input['target_type'] ?? '');
    $plant = clean_string($input['plant'] ?? '');
    $targetName = clean_string($input['target_name'] ?? '');
    $targetYearValue = (float)($input['target_year_value'] ?? 0);
    $stretchYearValue = (float)($input['stretch_year_value'] ?? 0);

    if (
        $year <= 0 ||
        !in_array($type, ['segment', 'department'], true) ||
        $plant === '' ||
        $targetName === ''
    ) {
        json_response([
            'success' => false,
            'message' => 'Year, type, plant, and target name are required.'
        ], 422);
    }

    $stmt = $pdo->prepare("
        INSERT INTO dashboard_targets
        (
            target_year,
            target_type,
            plant,
            target_name,
            target_year_value,
            stretch_year_value
        )
        VALUES (?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            target_year_value = VALUES(target_year_value),
            stretch_year_value = VALUES(stretch_year_value),
            updated_at = CURRENT_TIMESTAMP
    ");

    $stmt->execute([
        $year,
        $type,
        $plant,
        $targetName,
        $targetYearValue,
        $stretchYearValue
    ]);

    json_response([
        'success' => true,
        'message' => 'Target saved successfully.'
    ]);
}

json_response([
    'success' => false,
    'message' => 'Method not allowed.'
], 405);