<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';
require_once __DIR__ . '/../config/notifications.php';
$user = require_login();
$pdo = db();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_response(['success' => false, 'message' => 'Method not allowed.'], 405);
}

$ideaId = (int)($_POST['idea_id'] ?? 0);
$fileType = clean_string($_POST['file_type'] ?? '');
$allowed = [
    'idm_sheet' => ['opex', 'admin'],
    'presentation' => ['opex', 'admin'],
    'kaizen_card' => ['opex', 'admin'],
    'saving_sheet' => ['opex', 'admin'],
    'supporting_evidence' => ['opex', 'admin'],
    'final_saving_sheet' => ['controlling', 'admin'],
];
$columns = [
    'idm_sheet' => 'idm_sheet_path',
    'presentation' => 'presentation_path',
    'kaizen_card' => 'kaizen_card_path',
    'saving_sheet' => 'saving_sheet_path',
    'supporting_evidence' => 'supporting_evidence_path',
    'final_saving_sheet' => 'final_saving_sheet_path',
];

if ($ideaId <= 0 || !isset($allowed[$fileType])) {
    json_response(['success' => false, 'message' => 'Valid idea_id and file_type are required.'], 422);
}
allow_roles($allowed[$fileType]);

$stmt = $pdo->prepare('SELECT * FROM ideas WHERE id = ? LIMIT 1');
$stmt->execute([$ideaId]);
$idea = $stmt->fetch();
if (!$idea) {
    json_response(['success' => false, 'message' => 'Idea not found.'], 404);
}
if ($fileType === 'supporting_evidence' && isset($_FILES['files'])) {
    $uploadedPaths = [];

    foreach ($_FILES['files']['name'] as $index => $originalName) {
        if ($_FILES['files']['error'][$index] !== UPLOAD_ERR_OK) {
            continue;
        }

        $tmpName = $_FILES['files']['tmp_name'][$index];
        $extension = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));

        $allowedExtensions = [
            'pdf', 'pptx', 'xlsx', 'xls', 'xlsm',
            'docx', 'doc', 'png', 'jpg', 'jpeg',
            'zip', 'rar'
        ];

        if (!in_array($extension, $allowedExtensions, true)) {
            json_response([
                'success' => false,
                'message' => 'Supporting Evidence must be a common document, image, or archive file.'
            ], 422);
        }

        $safeName = 'supporting_' . $ideaId . '_' . time() . '_' . $index . '.' . $extension;
        $targetPath = __DIR__ . '/../uploads/' . $safeName;
        $dbPath = 'uploads/' . $safeName;

        if (!move_uploaded_file($tmpName, $targetPath)) {
            json_response([
                'success' => false,
                'message' => 'Could not upload supporting evidence file.'
            ], 500);
        }

        $stmt = $pdo->prepare("
            INSERT INTO idea_supporting_files
            (idea_id, file_path, original_name, uploaded_by)
            VALUES (?, ?, ?, ?)
        ");

        $stmt->execute([
            $ideaId,
            $dbPath,
            $originalName,
            $user['id']
        ]);

        $uploadedPaths[] = $dbPath;
    }

    if (empty($uploadedPaths)) {
        json_response([
            'success' => false,
            'message' => 'Please choose at least one valid supporting evidence file.'
        ], 422);
    }
    
    json_response([
        'success' => true,
        'message' => 'Supporting evidence files uploaded successfully.'
    ]);
    $stmt = $pdo->prepare("
        UPDATE ideas
        SET supporting_evidence_path = ?
        WHERE id = ?
    ");
    $stmt->execute([
        implode(',', $uploadedPaths),
        $ideaId
    ]);

    write_history(
        $pdo,
        $ideaId,
        null,
        null,
        (int)$user['id'],
        'Supporting evidence uploaded by OpEx.'
    );

    json_response([
        'success' => true,
        'message' => 'Supporting evidence files uploaded successfully.'
    ]);
}

if (!isset($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
    json_response(['success' => false, 'message' => 'Please choose a valid file.'], 422);
}

$original = $_FILES['file']['name'];
$extension = strtolower(pathinfo($original, PATHINFO_EXTENSION));
$uploadRules = [
    'presentation' => [
        'allowed' => ['pptx'],
        'message' => 'Presentation must be uploaded as a PPTX file.'
    ],
    'kaizen_card' => [
        'allowed' => ['xlsx', 'xls', 'xlsm'],
        'message' => 'Kaizen Card must be uploaded as an Excel file.'
    ],
    'saving_sheet' => [
        'allowed' => ['xlsx', 'xls', 'xlsm'],
        'message' => 'Saving Sheet must be uploaded as an Excel file.'
    ],
    'supporting_evidence' => [
        'allowed' => ['pdf', 'pptx', 'xlsx', 'xls', 'xlsm', 'docx', 'doc', 'png', 'jpg', 'jpeg', 'zip', 'rar'],
        'message' => 'Supporting Evidence must be a common document, image, or archive file.'
    ],
    'idm_sheet' => [
        'allowed' => ['pdf'],
        'message' => 'IDM Sheet must be uploaded as a PDF file.'
    ],
    'final_saving_sheet' => [
        'allowed' => ['xlsx', 'xls', 'xlsm'],
        'message' => 'Final Saving Sheet must be uploaded as an Excel file.'
    ],
];

if (!isset($uploadRules[$fileType])) {
    json_response([
        'success' => false,
        'message' => 'Unknown upload type.'
    ], 422);
}

$allowedExtensions = $uploadRules[$fileType]['allowed'];

if (!in_array($extension, $allowedExtensions, true)) {
    json_response([
        'success' => false,
        'message' => $uploadRules[$fileType]['message']
    ], 422);
}

if ($fileType === 'idm_sheet') {
    $allowedExtensions = ['pdf'];
}

if (!in_array($extension, $allowedExtensions, true)) {
    if ($fileType === 'idm_sheet') {
        json_response([
            'success' => false,
            'message' => 'IDM Sheet must be uploaded as a PDF file.'
        ], 422);
    }

    json_response([
        'success' => false,
        'message' => 'Unsupported file type. Allowed: pdf, office files, images, zip.'
    ], 422);
}

$safeName = preg_replace('/[^A-Za-z0-9_.-]/', '_', pathinfo($original, PATHINFO_FILENAME));
$filename = date('Ymd_His') . '_' . $ideaId . '_' . $fileType . '_' . $safeName . '.' . $extension;
$target = upload_dir() . DIRECTORY_SEPARATOR . $filename;

if (!move_uploaded_file($_FILES['file']['tmp_name'], $target)) {
    json_response(['success' => false, 'message' => 'Could not save uploaded file. Check uploads folder permissions.'], 500);
}

$publicPath = public_upload_path($filename);
$column = $columns[$fileType];
$oldStatus = $idea['status'];
$newStatus = $oldStatus;
$note = ucfirst(str_replace('_', ' ', $fileType)) . ' uploaded.';

$extraSql = '';
$params = [$publicPath];

if ($fileType === 'idm_sheet') {
    $newStatus = 'Saving Calculation';
    $extraSql .= ', status = ?';
    $params[] = $newStatus;
    $note = 'IDM system idea sheet submitted by CI Coordinator.';
}

if (in_array($fileType, ['presentation', 'kaizen_card', 'saving_sheet', 'supporting_evidence'], true) && ($_POST['submit_to_controlling'] ?? '') === '1') {
    $newStatus = 'Saving Validation';
    $extraSql .= ', status = ?';
    $params[] = $newStatus;
    $note .= ' Saving package sent to Controlling.';
}

if ($fileType === 'final_saving_sheet') {
    $savingType = clean_string($_POST['saving_type'] ?? '');
    $amount = (float)($_POST['final_saving_amount'] ?? 0);
    $amountTnd = (float)($_POST['final_saving_amount_tnd'] ?? 0);

    $controllingQ1 = clean_string($_POST['controlling_q1_domain'] ?? '');
    $controllingQ3 = clean_string($_POST['controlling_q3_generalization'] ?? '');
    $controllingQ4 = clean_string($_POST['controlling_q4_new_idea'] ?? '');

    if (
        !in_array($savingType, ['gain', 'saving'], true) ||
        $amount <= 0 ||
        $amountTnd <= 0 ||
        !in_array($controllingQ1, ['yes', 'no'], true) ||
        !in_array($controllingQ3, ['yes', 'no'], true) ||
        !in_array($controllingQ4, ['yes', 'no'], true)
    ) {
        json_response([
            'success' => false,
            'message' => 'Final saving amount, TND amount, Q2 type, and Controlling opinions for Q1/Q3/Q4 are required.'
        ], 422);
    }

    $newStatus = 'CIP Validation';
    $controllingPercent = $savingType === 'gain' ? 3.0 : 1.5;

    $extraSql = ', saving_type = ?, final_saving_amount = ?, final_saving_amount_tnd = ?, controlling_gain_type = ?, controlling_percent = ?, controlling_validator_name = ?, controlling_q1_domain_choice = ?, controlling_q3_generalization_choice = ?, controlling_q4_new_idea_choice = ?, status = ?';

    $params[] = $savingType;
    $params[] = $amount;
    $params[] = $amountTnd;
    $params[] = $savingType;
    $params[] = $controllingPercent;
    $params[] = $user['name'] ?? '';
    $params[] = $controllingQ1;
    $params[] = $controllingQ3;
    $params[] = $controllingQ4;
    $params[] = $newStatus;

    $note = 'Final saving sheet submitted by Controlling. ' . ($savingType === 'gain' ? 'Gain 3%' : 'Saving 1.5%') . ' selected.';
}

$params[] = $ideaId;
$sql = "UPDATE ideas SET {$column} = ? {$extraSql}, updated_at = NOW() WHERE id = ?";
$stmt = $pdo->prepare($sql);
$stmt->execute($params);

if ($newStatus !== $oldStatus) {
    write_history($pdo, $ideaId, $oldStatus, $newStatus, (int)$user['id'], $note);
} else {
    write_history($pdo, $ideaId, $oldStatus, $oldStatus, (int)$user['id'], $note);
}
if (
    $fileType === 'final_saving_sheet' &&
    $oldStatus === 'Saving Calculation' &&
    $newStatus === 'CIP Validation'
) {
    notify_role_for_idea(
        $pdo,
        array_merge($idea, ['status' => 'CIP Validation']),
        'plant_manager',
        'M2 Platform - New Task: CIP Validation',
        'A CIP final saving sheet has been submitted and is waiting for Plant Manager validation.'
    );
}
json_response(['success' => true, 'message' => 'File uploaded successfully.', 'path' => $publicPath, 'status' => $newStatus]);

