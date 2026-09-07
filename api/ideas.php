<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';

$user = require_login();
$pdo = db();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $status = clean_string($_GET['status'] ?? '');
    $year = clean_string($_GET['year'] ?? '');
    $plant = clean_string($_GET['plant'] ?? '');

    $sql = "SELECT * FROM ideas WHERE 1=1";
    $params = [];

    if ($status !== '') {
        $sql .= " AND status = ?";
        $params[] = $status;
    }

    if ($year !== '' && $year !== 'all') {
        $sql .= " AND idea_year = ?";
        $params[] = (int)$year;
    }

    if ($plant !== '' && $plant !== 'all') {
        $sql .= " AND plant = ?";
        $params[] = $plant;
    }

    $sql .= " ORDER BY created_at DESC, id DESC";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $ideas = $stmt->fetchAll();

    foreach ($ideas as &$idea) {
    $idea['internal_cip_number'] = $idea['cip_number'] ?? null;
    $idea['cip_number'] = !empty($idea['cip_idm_number'])
        ? $idea['cip_idm_number']
        : '-';

    $stmtFiles = $pdo->prepare("
        SELECT file_path
        FROM idea_supporting_files
        WHERE idea_id = ?
        ORDER BY id ASC
    ");
    $stmtFiles->execute([(int)$idea['id']]);

    $supportingFiles = $stmtFiles->fetchAll(PDO::FETCH_COLUMN);

    $idea['supporting_files'] = $supportingFiles;

    if (
        empty($idea['supporting_evidence_path'])
        && !empty($supportingFiles)
    ) {
        $idea['supporting_evidence_path'] = $supportingFiles[0];
    }
    $stmtDepartments = $pdo->prepare("
    SELECT DISTINCT department
    FROM idea_saving_allocations
    WHERE idea_id = ?
      AND allocation_type = 'department'
      AND department IS NOT NULL
      AND TRIM(department) <> ''
    ORDER BY department ASC
   ");

    $stmtDepartments->execute([(int)$idea['id']]);

    $savingDepartments = $stmtDepartments->fetchAll(PDO::FETCH_COLUMN);

    $idea['saving_departments'] = $savingDepartments;
    $idea['saving_departments_display'] = !empty($savingDepartments)
    ? implode(' / ', $savingDepartments)
    : ($idea['department'] ?? '-');
   }
   unset($idea);

    json_response([
        'success' => true,
        'ideas' => $ideas
    ]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    allow_roles(['opex', 'admin']);

    if (str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/form-data')) {
        $input = $_POST;
    } else {
        $input = read_json();
    }

    $title = clean_string($input['title'] ?? '');
    $plant = clean_string($input['plant'] ?? '');
    $ideaType = strtolower(clean_string($input['idea_type'] ?? 'cip'));

    if (!in_array($ideaType, ['cip', 'innovation'], true)) {
      $ideaType = 'cip';
    }

   $innovationNumber = clean_string($input['cip_idm_number'] ?? '');
   $innovationSavingEuro = (float)str_replace(',', '.', (string)($input['innovation_saving_euro'] ?? 0));
   $innovationSavingTnd = (float)str_replace(',', '.', (string)($input['innovation_saving_tnd'] ?? 0));
   $innovationPrimeTnd = (float)str_replace(',', '.', (string)($input['innovation_prime_tnd'] ?? 0));
   

   $innovationPoints = null;

    /* Normal single-leader fields */
    $leaderName = clean_string($input['cip_leader_name'] ?? '');
    $leaderMatricule = clean_string($input['cip_leader_matricule'] ?? '');
    $leaderEmail = strtolower(clean_string($input['cip_leader_email'] ?? ''));

    
    if (
        $title === '' ||
        $leaderName === '' ||
        $leaderMatricule === '' ||
        $leaderEmail === '' ||
        $plant === ''
    ) {
        json_response([
            'success' => false,
            'message' => 'Idea title, Idea Owner name, Idea Owner matricule, Idea Owner email, and plant are required.'
        ], 422);
    }
    if (
    $ideaType === 'innovation' &&
    (
        
        $innovationSavingEuro <= 0 ||
        $innovationSavingTnd <= 0 ||
        $innovationPrimeTnd <= 0 ||
        $innovationPrimeTnd > 4000 
        
    )
   ) {
    json_response([
        'success' => false,
        'message' => 'Innovation saving amounts in EUR and TND are required. ' .
            'The Innovation prime cannot exceed 4,000 TND.'
    ], 422);
    }

    $cipNumber = 'CIP-' . date('Ymd-His') . '-' . random_int(100, 999);

    try {
        $ideaYear = (int)date('Y');

        $stmt = $pdo->prepare("
            INSERT INTO ideas
            (
                cip_number,
                idea_type,
                innovation_number,
                final_saving_amount,
                final_saving_amount_tnd,
                innovation_prime_tnd,
                innovation_points,
                title,
                cip_leader_name,
                cip_leader_matricule,
                cip_leader_email,
                cip_idm_number,
                plant,
                department,
                segment,
                month,
                idea_year,
                status,
                created_by
            )
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");

        $stmt->execute([
            $cipNumber,
            $ideaType,
            $ideaType === 'innovation' ? $innovationNumber : null,
            $ideaType === 'innovation' ? $innovationSavingEuro : null,
            $ideaType === 'innovation' ? $innovationSavingTnd : null,
            $ideaType === 'innovation' ? $innovationPrimeTnd : null,
            null,
            $title,
            $leaderName,
            $leaderMatricule,
            $leaderEmail,
            clean_string($input['cip_idm_number'] ?? ''),
            $plant,
            clean_string($input['department'] ?? ''),
            clean_string($input['segment'] ?? ''),
            clean_string($input['month'] ?? date('F')),
            $ideaYear,
            'Pending',
            $user['id'],
        ]);

        $ideaId = (int)$pdo->lastInsertId();

       

        if (isset($_FILES['kaizen_card']) && $_FILES['kaizen_card']['error'] === UPLOAD_ERR_OK) {
            $originalName = $_FILES['kaizen_card']['name'];
            $extension = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));

            

            $safeName = 'kaizen_card_' . $ideaId . '_' . time() . '.' . $extension;
            $targetPath = __DIR__ . '/../uploads/' . $safeName;
            $dbPath = 'uploads/' . $safeName;

            if (!move_uploaded_file($_FILES['kaizen_card']['tmp_name'], $targetPath)) {
                json_response([
                    'success' => false,
                    'message' => 'Could not upload Kaizen Card / Idea Document.'
                ], 500);
            }

            $stmt = $pdo->prepare("
                UPDATE ideas
                SET kaizen_card_path = ?
                WHERE id = ?
            ");

            $stmt->execute([
                $dbPath,
                $ideaId
            ]);
        }

        write_history(
            $pdo,
            $ideaId,
            null,
            'Pending',
            (int)$user['id'],
            'Idea submitted by OpEx.'
        );

        json_response([
            'success' => true,
            'message' => 'Idea submitted successfully.',
            'id' => $ideaId
        ]);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            json_response([
                'success' => false,
                'message' => 'This idea reference already exists.'
            ], 409);
        }

        throw $e;
    }
}

json_response([
    'success' => false,
    'message' => 'Method not allowed.'
], 405);