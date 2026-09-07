<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';

$user = require_login();
$pdo = db();



if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $stmt = $pdo->query("
        SELECT
            p.id AS plant_id,
            p.plant_code,
            p.plant_name,
            s.id AS segment_id,
            s.segment_name
        FROM plants p
        LEFT JOIN plant_segments s
            ON s.plant_id = p.id
            AND s.is_active = 1
        WHERE p.is_active = 1
        ORDER BY p.plant_code ASC, s.segment_name ASC
    ");

    $rows = $stmt->fetchAll();

    $plants = [];

    foreach ($rows as $row) {
        $plantId = (int)$row['plant_id'];

        if (!isset($plants[$plantId])) {
            $plants[$plantId] = [
                'id' => $plantId,
                'plant_code' => $row['plant_code'],
                'plant_name' => $row['plant_name'],
                'segments' => []
            ];
        }

        if (!empty($row['segment_id'])) {
            $plants[$plantId]['segments'][] = [
                'id' => (int)$row['segment_id'],
                'segment_name' => $row['segment_name']
            ];
        }
    }

    json_response([
        'success' => true,
        'plants' => array_values($plants)
    ]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    allow_roles(['admin']);
    $input = read_json();
    $action = clean_string($input['action'] ?? '');

    if ($action === 'add_plant') {
        $plantCode = strtoupper(clean_string($input['plant_code'] ?? ''));
        $plantName = clean_string($input['plant_name'] ?? $plantCode);

        if ($plantCode === '') {
            json_response([
                'success' => false,
                'message' => 'Plant code is required.'
            ], 422);
        }

        $stmt = $pdo->prepare("
            INSERT INTO plants (plant_code, plant_name)
            VALUES (?, ?)
            ON DUPLICATE KEY UPDATE
                plant_name = VALUES(plant_name),
                is_active = 1
        ");

        $stmt->execute([$plantCode, $plantName]);

        json_response([
            'success' => true,
            'message' => 'Plant saved successfully.'
        ]);
    }

    if ($action === 'add_segment') {
        $plantCode = strtoupper(clean_string($input['plant_code'] ?? ''));
        $segmentName = clean_string($input['segment_name'] ?? '');

        if ($plantCode === '' || $segmentName === '') {
            json_response([
                'success' => false,
                'message' => 'Plant and segment name are required.'
            ], 422);
        }

        $stmt = $pdo->prepare("
            SELECT id
            FROM plants
            WHERE plant_code = ?
              AND is_active = 1
            LIMIT 1
        ");
        $stmt->execute([$plantCode]);
        $plantId = $stmt->fetchColumn();

        if (!$plantId) {
            json_response([
                'success' => false,
                'message' => 'Plant not found.'
            ], 404);
        }

        $stmt = $pdo->prepare("
            INSERT INTO plant_segments (plant_id, segment_name)
            VALUES (?, ?)
            ON DUPLICATE KEY UPDATE
                is_active = 1
        ");

        $stmt->execute([(int)$plantId, $segmentName]);

        json_response([
            'success' => true,
            'message' => 'Segment saved successfully.'
        ]);
    }

    json_response([
        'success' => false,
        'message' => 'Invalid action.'
    ], 422);
}

json_response([
    'success' => false,
    'message' => 'Method not allowed.'
], 405);