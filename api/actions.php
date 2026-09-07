<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';
require_once __DIR__ . '/../config/notifications.php';
$user = require_login();
$pdo = db();
function send_task_email_to_role(
    PDO $pdo,
    array $idea,
    string $role,
    string $subject,
    string $message,
    string $status
): void {
    $stmt = $pdo->prepare("
        SELECT name, email
        FROM users
        WHERE LOWER(TRIM(role)) = LOWER(TRIM(?))
          AND LOWER(TRIM(account_status)) = 'approved'
          AND LOWER(TRIM(plant)) = LOWER(TRIM(?))
          AND email IS NOT NULL
          AND TRIM(email) <> ''
    ");

    $stmt->execute([
        $role,
        $idea['plant'] ?? ''
    ]);

    $users = $stmt->fetchAll();

    foreach ($users as $targetUser) {
        send_platform_notification(
            $targetUser['email'],
            $targetUser['name'],
            $subject,
            'Dear ' . $targetUser['name'] . ',',
            $message,
            [
                'CIP Number' => $idea['cip_idm_number'] ?? '-',
                'CIP Title' => $idea['title'] ?? '-',
                'Plant' => $idea['plant'] ?? '-',
                'Current Status' => $status,
            ],
            true
        );
    }
}
if (str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/form-data')) {
    $input = $_POST;
} else {
    $input = read_json();
}
$action = clean_string($input['action'] ?? '');
if ($action === 'opex_confirm_split') {
    if (!in_array($user['role'], ['opex', 'admin'], true)) {
        json_response([
            'success' => false,
            'message' => 'Only OpEx can confirm participant split.'
        ], 403);
    }

    $ideaId = (int)($input['idea_id'] ?? 0);
    $names = $input['leader_name'] ?? [];
    $matricules = $input['leader_matricule'] ?? [];
    $emails = $input['leader_email'] ?? [];
    $percents = $input['leader_percent'] ?? [];
    $departments = $input['leader_department'] ?? [];

    if ($ideaId <= 0) {
        json_response([
            'success' => false,
            'message' => 'Invalid idea.'
        ], 422);
    }

    if (!is_array($names)) $names = [$names];
    if (!is_array($matricules)) $matricules = [$matricules];
    if (!is_array($emails)) $emails = [$emails];
    if (!is_array($percents)) $percents = [$percents];
    if (!is_array($departments)) $departments = [$departments];

    $leaders = [];
    $totalPercent = 0;

    foreach ($names as $index => $name) {
        $name = clean_string($name);
        $matricule = clean_string($matricules[$index] ?? '');
        $email = clean_string($emails[$index] ?? '');
        $percent = (float)($percents[$index] ?? 0);
        $department = clean_string($departments[$index] ?? '');

        if ($name === '' || $percent <= 0) {
            continue;
        }

        $leaders[] = [
            'name' => $name,
            'matricule' => $matricule,
            'email' => $email,
            'department' => $department,
            'percent' => $percent
        ];

        $totalPercent += $percent;
    }

    if (count($leaders) === 0) {
        json_response([
            'success' => false,
            'message' => 'At least one participant is required.'
        ], 422);
    }

    if (abs($totalPercent - 100) > 0.01) {
        json_response([
            'success' => false,
            'message' => 'Participant percentages must total exactly 100%.'
        ], 422);
    }

    $stmt = $pdo->prepare("
    SELECT *
    FROM ideas
    WHERE id = ?
    LIMIT 1
    ");
    $stmt->execute([$ideaId]);
    $idea = $stmt->fetch();
    

    if (!$idea) {
        json_response([
            'success' => false,
            'message' => 'Idea not found.'
        ], 404);
    }

    $currentStatus = trim((string)$idea['status']);
    if ($currentStatus === 'Closed') {
        json_response([
            'success' => true,
            'message' => 'This CIP is already closed and already added to CIP Bank.'
        ]);
    }
    if ($currentStatus !== 'Participant Split Confirmation') {
    json_response([
        'success' => false,
        'message' => 'Only ideas waiting for participant split can be closed and added to CIP Bank. Current status: ' . $currentStatus
    ], 422);
   }
   $isInnovation =
    strtolower(trim((string)($idea['idea_type'] ?? 'cip'))) ===
    'innovation';

   $savingEuro = (float)($idea['final_saving_amount'] ?? 0);
    $savingTnd = (float)($idea['final_saving_amount_tnd'] ?? 0);

   if ($savingEuro <= 0 || $savingTnd <= 0) {
    json_response([
        'success' => false,
        'message' =>
            'Saving amounts in EUR and TND are required before confirming the split.'
    ], 422);
  }

  if ($isInnovation) {
    
    $totalPrimeCapped = (float)(
        $idea['innovation_prime_tnd'] ?? 0
    );

    if (
        $totalPrimeCapped <= 0 ||
        $totalPrimeCapped > 4000
    ) {
        json_response([
            'success' => false,
            'message' =>
                'Innovation prime must be greater than 0 and cannot exceed 4,000 TND.'
        ], 422);
    }
  } else {
    
    $totalRate = (float)(
        $idea['total_note_percent'] ?? 0
    );

    if ($totalRate <= 0) {
        json_response([
            'success' => false,
            'message' =>
                'The CIP total evaluation rate is required before confirming the split.'
        ], 422);
    }
   $totalPrimeRaw = $savingTnd * ($totalRate / 100);
   $totalPrimeCapped = min(2000, $totalPrimeRaw);
    
  }
    try {
    $pdo->beginTransaction();

    $pdo->prepare("DELETE FROM idea_leaders WHERE idea_id = ?")->execute([$ideaId]);
    $pdo->prepare("DELETE FROM idea_saving_allocations WHERE idea_id = ?")->execute([$ideaId]);
    
    $emailsToSend = [];

    $leaderStmt = $pdo->prepare("
        INSERT INTO idea_leaders
        (idea_id, leader_name,  leader_matricule,leader_email, leader_department, share_percent, prime_amount_tnd, points_earned)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ");
    foreach ($leaders as $leader) {
        $leaderName = clean_string($leader['name'] ?? '');
        $leaderMatricule = clean_string($leader['matricule'] ?? '');
        $leaderEmail = strtolower(clean_string($leader['email'] ?? ''));
        $sharePercent = (float)($leader['percent'] ?? 0);
        $leaderDepartment = clean_string($leader['department'] ?? '');

        if ($leaderDepartment === '') {
            $leaderDepartment = clean_string($idea['department'] ?? '');
        }

        $participantPrime = $totalPrimeCapped * ($sharePercent / 100);
        $participantPoints = $participantPrime * 100 / 30;
        
        $participantPrime = round($participantPrime, 2);
        $participantPoints = round($participantPoints, 2);

        $leaderStmt->execute([
            $ideaId,
            $leaderName,
            $leaderMatricule,
            $leaderEmail,
            $leaderDepartment,
            $sharePercent,
            $participantPrime,
            $participantPoints
        ]);
        
        /*
          CIP Bank account:
          - If employee exists, add points
          - If not, create account
        */
        if ($leaderMatricule !== '') {
           $stmt = $pdo->prepare("
             SELECT id
             FROM cip_bank_accounts
             WHERE employee_matricule = ?
             LIMIT 1
          ");
          $stmt->execute([$leaderMatricule]); 
        
        } elseif ($leaderEmail !== '') {
            $stmt = $pdo->prepare("
                SELECT id
                FROM cip_bank_accounts
                WHERE employee_email = ?
                LIMIT 1
            ");
            $stmt->execute([$leaderEmail]);
        } else {
            $stmt = $pdo->prepare("
                SELECT id
                FROM cip_bank_accounts
                WHERE employee_name = ?
                  AND plant = ?
                LIMIT 1
            ");
            $stmt->execute([$leaderName, $idea['plant']]);
        }
        $accountId = $stmt->fetchColumn();
        
        if (!$accountId && $leaderEmail !== '') {
          $stmt = $pdo->prepare("
              SELECT id, employee_name, employee_matricule, employee_email
              FROM cip_bank_accounts
              WHERE employee_email = ?
              LIMIT 1
           ");

           $stmt->execute([
           $leaderEmail
           ]);

           $existingEmailAccount = $stmt->fetch();

           if ($existingEmailAccount) {
              if ($pdo->inTransaction()) {
                  $pdo->rollBack();
               }

              json_response([
                  'success' => false,
                  'message' =>
                  'Email and matricule do not match. The email ' . $leaderEmail .
                  ' already exists for matricule ' . ($existingEmailAccount['employee_matricule'] ?? '-') .
                  '. Please correct the matricule or contact Admin.'
               ], 422);
           }
        }


        if (!$accountId) {
            $stmt = $pdo->prepare("
                INSERT INTO cip_bank_accounts
                (employee_name, employee_matricule, employee_email, plant, points_balance)
                VALUES (?, ?, ?, ?, 0)
            ");

            $stmt->execute([
                $leaderName,
                $leaderMatricule !== '' ? $leaderMatricule : null,
                $leaderEmail !== '' ? $leaderEmail : null,
                $idea['plant']
            ]);

            $accountId = $pdo->lastInsertId();
        }
        $stmtBalance = $pdo->prepare("
          SELECT points_balance
          FROM cip_bank_accounts
          WHERE id = ?
          LIMIT 1
        ");

        $stmtBalance->execute([$accountId]);
        $currentBalance = (float)$stmtBalance->fetchColumn();

        $newBalance = $currentBalance + $participantPoints;
        $validUntil = date('Y-m-d', strtotime('+2 years'));

        $stmt = $pdo->prepare("
            UPDATE cip_bank_accounts
            SET points_balance = points_balance + ?
            WHERE id = ?
        ");
        $stmt->execute([
            $participantPoints,
            $accountId
        ]);
        $emailsToSend[] = [
          'name' => $leaderName,
         'email' => $leaderEmail,
         'share' => $sharePercent,
         'prime' => $participantPrime,
         'points' => $participantPoints,
         'new_balance' => $newBalance,
         'valid_until' => $validUntil,
       ];
        $stmt = $pdo->prepare("
          INSERT INTO cip_bank_transactions(account_id,idea_id,transaction_type,innovation_number,innovation_gain_tnd,prime_amount_tnd,share_percent,points_amount,purchase_details, created_by)
           VALUES (?, ?, 'earned', ?, ?, ?, ?, ?, ?, ?)
        ");

        $stmt->execute([
          $accountId,
          $ideaId,

         $isInnovation
             ? ($idea['innovation_number'] ?? $idea['cip_idm_number'] ?? null)
             : null,

         $isInnovation
             ? $savingTnd
             : null,

         $participantPrime,
         $sharePercent,
         $participantPoints,

         $isInnovation
             ? 'Points earned from Innovation participant split.'
              : 'Points earned from CIP participant split.',

         (int)$user['id']
        ]);
        }
        $allocationStmt = $pdo->prepare("
        INSERT INTO idea_saving_allocations
        (
        idea_id,
        allocation_type,
        plant,
        department,
        allocation_percent,
        saving_amount_euro
       )
       VALUES (?, ?, ?, ?, ?, ?)
      ");

 
      $plantSavingEuro = round($savingEuro * 0.50, 2);

     $allocationStmt->execute([
         $ideaId,
         'plant',
         $idea['plant'],
         null,
          50,
         $plantSavingEuro
       ]);


        $uniqueDepartments = [];
    
       foreach ($leaders as $leader) {
         $departmentName = clean_string(
          $leader['department'] ?? ''
       );

        if ($departmentName === '') {
           $departmentName = clean_string(
            $idea['department'] ?? ''
          );
        }

       if ($departmentName !== '') {
          $uniqueDepartments[$departmentName] = true;
        }
    }

        $departmentNames = array_keys($uniqueDepartments);

     if (count($departmentNames) === 0) {
        throw new RuntimeException(
        'At least one participant department is required.'
    );
    } 


    $departmentCount = count($departmentNames);
    $departmentPercent = 50 / $departmentCount;
   $departmentSavingEuro = round(
    ($savingEuro * 0.50) / $departmentCount,
    2
  );

   foreach ($departmentNames as $departmentName) { 
    $allocationStmt->execute([
        $ideaId,
        'department',
        $idea['plant'],
        $departmentName,
        $departmentPercent,
        $departmentSavingEuro
    ]);
  }

    
    
    $stmt = $pdo->prepare("
        UPDATE ideas
        SET status = 'Closed'
        WHERE id = ?
    ");
    $stmt->execute([$ideaId]);

    write_history(
        $pdo,
        $ideaId,
        'Participant Split Confirmation',
        'Closed',
        (int)$user['id'],
        'OpEx confirmed participant split. Prime and points were added automatically to CIP Bank.'
    );

     $pdo->commit();
     
     $stmtPayroll = $pdo->prepare("
        SELECT name, email
        FROM users
        WHERE role = 'pai'
         AND account_status = 'approved'
         AND email IS NOT NULL
         AND TRIM(email) <> ''
    ");
    $stmtPayroll->execute();
    $payrollCcList = $stmtPayroll->fetchAll();
    foreach ($emailsToSend as $emailData) {
    if (trim($emailData['email']) === '') {
        continue;
    }
     send_platform_notification(
        $emailData['email'],
        $emailData['name'],
        'M2 Platform - CIP Closed: Points Added to Your CIP Bank',
        'Dear ' . $emailData['name'] . ',',
        'Your CIP has been closed and your CIP Bank points have been added.',
        [
            'CIP Number' => $idea['cip_idm_number'] ?? '-',
            'CIP Title' => $idea['title'] ?? '-',
            'Plant' => $idea['plant'] ?? '-',
            'Your Share' => number_format($emailData['share'], 2) . '%',
            'Prime Amount' => number_format($emailData['prime'], 2) . ' TND',
            'Points Added' => number_format($emailData['points'], 2) . ' pts',
            'New Balance' => number_format($emailData['new_balance'], 2) . ' pts',
            'Valid Until' => $emailData['valid_until'],
        ],
        false,
        $payrollCcList
    );
    }
    json_response([
        'success' => true,
        'message' => 'Participant split confirmed. Points added to CIP Bank and CIP closed.'
    ]);
   } catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    json_response([
        'success' => false,
        'message' => 'Could not confirm participant split: ' . $e->getMessage()
    ], 500);
   }
   
}

    
if ($action === 'opex_submit_package') {
    if (!in_array($user['role'], ['opex', 'admin'], true)) {
        json_response([
            'success' => false,
            'message' => 'Only OpEx can submit the package.'
        ], 403);
    }

    $ideaId = (int)($input['idea_id'] ?? 0);

    if ($ideaId <= 0) {
        json_response([
            'success' => false,
            'message' => 'Invalid idea.'
        ], 422);
    }

    $stmt = $pdo->prepare("
        SELECT 
            id,
            cip_idm_number,
            title,
            plant,
            status,
            kaizen_card_path,
            presentation_path,
            saving_sheet_path,
            idm_sheet_path
        FROM ideas
        WHERE id = ?
    ");
    $stmt->execute([$ideaId]);
    $idea = $stmt->fetch();

    if (!$idea) {
        json_response([
            'success' => false,
            'message' => 'Idea not found.'
        ], 404);
    }

    $currentStatus = trim((string)$idea['status']);

    if ($currentStatus === 'Saving Calculation') {
    send_task_email_to_role(
        $pdo,
        array_merge($idea, ['status' => 'Saving Calculation']),
        'controlling',
        'M2 Platform - New Task: Saving Calculation',
        'A CIP package has been submitted and is waiting for Controlling review.',
        'Saving Calculation'
    );

    json_response([
        'success' => true,
        'message' => 'Package is already submitted to Controlling. '
    ]);
    }

    if ($currentStatus !== 'Validated') {
    json_response([
        'success' => false,
        'message' => 'Only validated ideas can be submitted to Controlling. Current status: ' . $currentStatus
    ], 422);
    }

    if (
        empty($idea['kaizen_card_path']) ||
        empty($idea['presentation_path']) ||
        empty($idea['saving_sheet_path']) ||
        empty($idea['idm_sheet_path'])
    ) {
        json_response([
            'success' => false,
            'message' => 'Please upload Kaizen Card, Presentation, Saving Sheet, and IDM Sheet before submitting.'
        ], 422);
    }

    $stmt = $pdo->prepare("
        UPDATE ideas
        SET status = 'Saving Calculation'
        WHERE id = ?
    ");
    $stmt->execute([$ideaId]);

    write_history(
        $pdo,
        $ideaId,
        $currentStatus,
        'Saving Calculation',
        (int)$user['id'],
        'OpEx submitted the complete saving package to Controlling.'
    );
    
    json_response([
        'success' => true,
        'message' => 'Package submitted to Controlling successfully.'
    ]);
}
if ($action === 'ci_decision') {
    if (!in_array($user['role'], ['ci_coordinator', 'admin'], true)) {
        json_response([
            'success' => false,
            'message' => 'Only CI Coordinator can validate ideas.'
        ], 403);
    }

    $ideaId = (int)($input['idea_id'] ?? 0);
    $decision = clean_string($input['decision'] ?? '');
    $comment = trim((string)($input['comment'] ?? ''));

    if ($ideaId <= 0 || !in_array($decision, ['validated', 'pending', 'rejected'], true)) {
        json_response([
            'success' => false,
            'message' => 'Invalid CI decision.'
        ], 422);
    }

    if ($decision === 'pending' && $comment === '') {
        json_response([
            'success' => false,
            'message' => 'Pending comment is required.'
        ], 422);
    }

    $stmt = $pdo->prepare("
     SELECT *
     FROM ideas
     WHERE id = ?
     LIMIT 1
   ");
    $stmt->execute([$ideaId]);
    $idea = $stmt->fetch();

    if (!$idea) {
        json_response([
            'success' => false,
            'message' => 'Idea not found.'
        ], 404);
    }

    $oldStatus = $idea['status'];

    if (
    $decision === 'validated' &&
    strtolower(trim((string)($idea['idea_type'] ?? 'cip'))) === 'innovation'
 ) {
    $newStatus = 'Participant Split Confirmation';

    $stmt = $pdo->prepare("
        UPDATE ideas
        SET
            status = ?,
            ci_pending_comment = NULL,
            updated_at = NOW()
        WHERE id = ?
    ");

    $stmt->execute([
        $newStatus,
        $ideaId
    ]);

    write_history(
        $pdo,
        $ideaId,
        $oldStatus,
        $newStatus,
        (int)$user['id'],
        'CI Coordinator validated the Innovation. OpEx must confirm the participant prime split.'
    );

    send_task_email_to_role(
        $pdo,
        array_merge($idea, ['status' => $newStatus]),
        'opex',
        'M2 Platform - New Task: Confirm Innovation Prime Split',
        'An Innovation has been validated and is waiting for OpEx to confirm the participant prime split.',
        'Participant Split Confirmation'
    );

    json_response([
        'success' => true,
        'message' =>
            'Innovation validated and sent to OpEx for participant split confirmation.'
    ]);
 
    }
    if ($decision === 'validated') {
        $newStatus = 'Validated';
        $historyNote = 'CI Coordinator validated the idea.';

        $stmt = $pdo->prepare("
            UPDATE ideas
            SET status = ?, ci_pending_comment = NULL
            WHERE id = ?
        ");
        $stmt->execute([$newStatus, $ideaId]);
    }

    if ($decision === 'rejected') {
        $newStatus = 'Rejected';
        $historyNote = 'CI Coordinator rejected the idea.';

        $stmt = $pdo->prepare("
            UPDATE ideas
            SET status = ?, ci_pending_comment = NULL
            WHERE id = ?
        ");
        $stmt->execute([$newStatus, $ideaId]);
    }

    if ($decision === 'pending') {
        $newStatus = 'Pending';
        $historyNote = 'CI Coordinator set the idea as pending. Reason: ' . $comment;

        $stmt = $pdo->prepare("
            UPDATE ideas
            SET status = ?, ci_pending_comment = ?
            WHERE id = ?
        ");
        $stmt->execute([$newStatus, $comment, $ideaId]);
    }

    write_history(
        $pdo,
        $ideaId,
        $oldStatus,
        $newStatus,
        (int)$user['id'],
        $historyNote
    );
    if ($decision === 'validated') {
     send_task_email_to_role(
          $pdo,
          array_merge($idea, ['status' => 'Validated']),
          'opex',
          'M2 Platform - New Task: Upload CIP Package',
          'A CIP has been validated and is waiting for OpEx to upload the required package.',
          'Validated'
       );
    }
    json_response([
        'success' => true,
        'message' => $historyNote
    ]);
    }
 if ($action === 'controlling_submit' || $action === 'controlling_validate') {
    if (!in_array($user['role'], ['controlling', 'admin'], true)) {
        json_response([
            'success' => false,
            'message' => 'Only Controlling can submit saving calculation.'
        ], 403);
    }

    $ideaId = (int)($input['idea_id'] ?? 0);

    $finalSavingAmount = (float)($input['final_saving_amount'] ?? 0);

    $finalSavingAmountTnd = (float)(
        $input['final_saving_amount_tnd']
        ?? $input['saving_amount_tnd']
        ?? $input['final_saving_tnd']
        ?? 0
    );

    $savingType = clean_string($input['saving_type'] ?? 'saving');

    if ($ideaId <= 0) {
        json_response([
            'success' => false,
            'message' => 'Invalid idea.'
        ], 422);
    }

    if ($finalSavingAmount <= 0 || $finalSavingAmountTnd <= 0) {
        json_response([
            'success' => false,
            'message' => 'Saving amount in EUR and saving amount in TND are required.'
        ], 422);
    }

    if (!in_array($savingType, ['gain', 'saving'], true)) {
        json_response([
            'success' => false,
            'message' => 'Saving type must be gain or saving.'
        ], 422);
    }

    $controllingPercent = $savingType === 'gain' ? 3.0 : 1.5;

    $stmt = $pdo->prepare("
        SELECT *
        FROM ideas
        WHERE id = ?
        LIMIT 1
    ");
    $stmt->execute([$ideaId]);
    $idea = $stmt->fetch();

    if (!$idea) {
        json_response([
            'success' => false,
            'message' => 'Idea not found.'
        ], 404);
    }

    if (trim((string)$idea['status']) !== 'Saving Calculation') {
        json_response([
            'success' => false,
            'message' => 'Only ideas in Saving Calculation can be submitted by Controlling. Current status: ' . $idea['status']
        ], 422);
    }

    $stmt = $pdo->prepare("
        UPDATE ideas
        SET
            final_saving_amount = ?,
            final_saving_amount_tnd = ?,
            saving_type = ?,
            controlling_percent = ?,
            status = 'CIP Validation',
            updated_at = NOW()
        WHERE id = ?
    ");

    $stmt->execute([
        $finalSavingAmount,
        $finalSavingAmountTnd,
        $savingType,
        $controllingPercent,
        $ideaId
    ]);

    write_history(
        $pdo,
        $ideaId,
        'Saving Calculation',
        'CIP Validation',
        (int)$user['id'],
        'Controlling submitted saving calculation. Saving EUR: ' . $finalSavingAmount . ', Saving TND: ' . $finalSavingAmountTnd . '.'
    );

    json_response([
        'success' => true,
        'message' => 'Saving calculation submitted to Plant Manager successfully.'
    ]);
}
$ideaId = (int)($input['idea_id'] ?? 0);

if ($ideaId <= 0) {
    json_response(['success' => false, 'message' => 'Valid idea_id is required.'], 422);
}

$stmt = $pdo->prepare('SELECT * FROM ideas WHERE id = ? LIMIT 1');
$stmt->execute([$ideaId]);
$idea = $stmt->fetch();
if (!$idea) {
    json_response(['success' => false, 'message' => 'Idea not found.'], 404);
}

function update_status(PDO $pdo, array $idea, string $newStatus, array $user, ?string $note = null, ?string $reason = null): void
{
    $stmt = $pdo->prepare('UPDATE ideas SET status = ?, rejection_reason = ?, updated_at = NOW() WHERE id = ?');
    $stmt->execute([$newStatus, $reason, $idea['id']]);
    write_history($pdo, (int)$idea['id'], $idea['status'], $newStatus, (int)$user['id'], $note);
}

switch ($action) {
    case 'ci_validate':
        allow_roles(['ci_coordinator', 'admin']);
        if ($decision === 'validated') {
            update_status($pdo, $idea, 'Validated', $user, 'Idea approved by CI Coordinator.');
            send_task_email_to_role(
              $pdo,
             array_merge($idea, ['status' => 'Validated']),
             'opex',
             'M2 Platform - New Task: Upload CIP Package',
             'A CIP has been validated and is waiting for OpEx to upload the required package.',
              'Validated'
            );
            json_response(['success' => true, 'message' => 'Idea validated.']);
        }
        if ($decision === 'rejected') {
            $reason = clean_string($input['reason'] ?? 'Rejected by CI Coordinator.');
            update_status($pdo, $idea, 'Rejected', $user, 'Idea rejected by CI Coordinator. Employee notification is simulated.', $reason);
            json_response(['success' => true, 'message' => 'Idea rejected and employee notification marked.']);
        }
        if ($decision === 'pending') {
            update_status($pdo, $idea, 'Pending', $user, 'Idea set back to pending by CI Coordinator.');
            json_response(['success' => true, 'message' => 'Idea set to pending.']);
        }
        json_response(['success' => false, 'message' => 'Decision must be validated, rejected, or pending.'], 422);
        break;

     case 'plant_validate':
      allow_roles(['plant_manager', 'admin']);

      $decision = clean_string($input['decision'] ?? '');

      if ($idea['status'] !== 'CIP Validation') {
        json_response([
            'success' => false,
            'message' => 'Only ideas in CIP Validation can be validated by Plant Manager.'
        ], 422);
      }

      if ($decision !== 'approved') {
        json_response([
            'success' => false,
            'message' => 'Plant Manager can only approve the CIP validation.'
        ], 422);
      }

      update_status(
         $pdo,
         $idea,
         'Participant Split Confirmation',
         $user,
         'CIP approved by Plant Manager and sent to OpEx for participant split.'
       );

      notify_role_for_idea(
         $pdo,
         array_merge($idea, ['status' => 'Participant Split Confirmation']),
         'opex',
         'M2 Platform - New Task: Participant Split Confirmation',
         'A CIP has been validated by Plant Manager and is waiting for OpEx to confirm the participant split.'
       );

      json_response([
         'success' => true,
         'message' => 'CIP approved and sent to OpEx for participant split.'
      ]);

     break;
        case 'controlling_reject':
        case 'controlling_reject_package':
        allow_roles(['controlling', 'admin']);

        if ($idea['status'] !== 'Saving Calculation') {
        json_response([
            'success' => false,
            'message' => 'Only ideas waiting for Controlling validation can be rejected.'
        ], 422);
       }

       $reason = clean_string($input['reason'] ?? '');

        if ($reason === '') {
        json_response([
            'success' => false,
            'message' => 'Please enter a rejection reason.'
        ], 422);
       }

      update_status(
        $pdo,
        $idea,
        'Validated',
        $user,
        'Controlling rejected the package and returned it to OpEx.',
        $reason
      );

      json_response([
        'success' => true,
        'message' => 'Package returned to OpEx for correction.'
      ]);
      break;
    
    
    default:
    if ($action === 'plant_criteria_validate') {
    if (!in_array($user['role'], ['plant_manager', 'admin'], true)) {
        json_response([
            'success' => false,
            'message' => 'Only Plant Manager can validate CIP criteria.'
        ], 403);
    }

    $ideaId = (int)($input['idea_id'] ?? 0);
    $q1 = clean_string($input['q1_domain'] ?? '');
    $q3 = clean_string($input['q3_generalization'] ?? '');
    $q4 = clean_string($input['q4_new_idea'] ?? '');

    if (
        $ideaId <= 0 ||
        !in_array($q1, ['yes', 'no'], true) ||
        !in_array($q3, ['yes', 'no'], true) ||
        !in_array($q4, ['yes', 'no'], true)
    ) {
        json_response([
            'success' => false,
            'message' => 'Please answer all Plant Manager criteria.'
        ], 422);
    }

    $stmt = $pdo->prepare("
        SELECT id, cip_idm_number, title, plant, status, final_saving_amount, saving_type, controlling_percent
        FROM ideas
        WHERE id = ?
    ");
    $stmt->execute([$ideaId]);
    $idea = $stmt->fetch();

    if (!$idea) {
        json_response([
            'success' => false,
            'message' => 'Idea not found.'
        ], 404);
    }

    $currentStatus = trim((string)$idea['status']);

    if ($currentStatus === 'PAI Conversion') {
    json_response([
        'success' => true,
        'message' => 'CIP is already sent to Payroll.'
    ]);
   }

    if ($currentStatus !== 'CIP Validation') {
    json_response([
        'success' => false,
        'message' => 'Only ideas in CIP Validation can be sent to Payroll. Current status: ' . $currentStatus
    ], 422);
   }

    $finalSavingAmount = (float)($idea['final_saving_amount'] ?? 0);

    if ($finalSavingAmount <= 0) {
        json_response([
            'success' => false,
            'message' => 'Final saving amount is missing.'
        ], 422);
    }

    // Q1: La CIP fait partie de son domaine travail ?
    // No = 3%, Yes = 0.5%
    $q1Percent = $q1 === 'no' ? 3.0 : 0.5;

    // Q2: already selected by Controlling
    // Gain = 3%, Saving = 1.5%
    $q2Percent = (float)($idea['controlling_percent'] ?? 0);
    if ($q2Percent <= 0) {
        $q2Percent = ($idea['saving_type'] ?? '') === 'gain' ? 3.0 : 1.5;
    }

    // Q3: Généralisation CIP?
    // Yes = 2%, No = 0%
    $q3Percent = $q3 === 'yes' ? 2.0 : 0.0;

    // Q4: Nouvelle Idée?
    // Yes = 2%, No = 0%
    $q4Percent = $q4 === 'yes' ? 2.0 : 0.0;

    $totalNotePercent = $q1Percent + $q2Percent + $q3Percent + $q4Percent;

    $rewardAmount = $finalSavingAmount * ($totalNotePercent / 100);

    if ($rewardAmount > 2000) {
        $rewardAmount = 2000;
    }

    $stmt = $pdo->prepare("
    UPDATE ideas
    SET
        plant_q1_domain_choice = ?,
        plant_q1_percent = ?,
        plant_q3_generalization_choice = ?,
        plant_q3_percent = ?,
        plant_q4_new_idea_choice = ?,
        plant_q4_percent = ?,
        total_note_percent = ?,
        reward_amount_dt = ?,
        reward_cap_dt = 2000,
        plant_validator_name = ?,
        status = 'Participant Split Confirmation'
    WHERE id = ?
 ");

    $stmt->execute([
    $q1,
    $q1Percent,
    $q3,
    $q3Percent,
    $q4,
    $q4Percent,
    $totalNotePercent,
    $rewardAmount,
    $user['name'] ?? '',
    $ideaId
    ]);

   write_history(
    $pdo,
    $ideaId,
    'CIP Validation',
    'Participant Split Confirmation',
    (int)$user['id'],
    'Plant Manager validated CIP criteria. Total note: ' . $totalNotePercent . '%. Reward: ' . $rewardAmount . ' DT.'
  );
   send_task_email_to_role(
      $pdo,
      array_merge($idea, ['status' => 'Participant Split Confirmation']),
      'opex',
      'M2 Platform - New Task: Participant Split Confirmation',
      'A CIP has been validated by Plant Manager and is waiting for OpEx to confirm the participant split.',
      'Participant Split Confirmation'
    );
    json_response([
    'success' => true,
    'message' => 'Plant Manager validated CIP criteria and sent the CIP to OpEx for participant split confirmation.',
    'total_note_percent' => $totalNotePercent,
    'reward_amount_dt' => $rewardAmount
  ]);
  }
    json_response(['success' => false, 'message' => 'Unknown action.'], 400);
}
