<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';

$pdo = db();

$stmt = $pdo->query("
    SELECT DISTINCT plant_code
    FROM plants
    WHERE is_active = 1
      AND plant_code IS NOT NULL
      AND TRIM(plant_code) <> ''
    ORDER BY plant_code ASC
");

$plants = $stmt->fetchAll(PDO::FETCH_COLUMN);

json_response([
    'success' => true,
    'plants' => $plants
]);