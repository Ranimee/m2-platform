<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';
require_once __DIR__ . '/../config/notifications.php';
$user = require_login();
$pdo = db();

allow_roles(['pai', 'admin', 'ci_coordinator']);

$plantRestrictedRoles = [];
function expire_old_cip_points(PDO $pdo): void
{
    $stmt = $pdo->query("
        SELECT
            id,
            account_id,
            remaining_points
        FROM cip_bank_transactions
        WHERE transaction_type = 'earned'
          AND remaining_points > 0
          AND expires_at IS NOT NULL
          AND expires_at < CURDATE()
          AND expired_at IS NULL
    ");

    $expiredCredits = $stmt->fetchAll();

    foreach ($expiredCredits as $credit) {
        $expiredPoints = (float)$credit['remaining_points'];

        if ($expiredPoints <= 0) {
            continue;
        }

        $stmtUpdateCredit = $pdo->prepare("
            UPDATE cip_bank_transactions
            SET
                remaining_points = 0,
                expired_at = NOW()
            WHERE id = ?
        ");

        $stmtUpdateCredit->execute([
            $credit['id']
        ]);

        $stmtUpdateAccount = $pdo->prepare("
            UPDATE cip_bank_accounts
            SET points_balance = GREATEST(points_balance - ?, 0)
            WHERE id = ?
        ");

        $stmtUpdateAccount->execute([
            $expiredPoints,
            $credit['account_id']
        ]);

        $stmtHistory = $pdo->prepare("
            INSERT INTO cip_bank_transactions
            (
                account_id,
                
                idea_id,
                transaction_type,
                prime_amount_tnd,
                points_amount,
                purchase_details,
                created_by
            )
            VALUES (?, NULL, 'adjustment', NULL, ?, ?, NULL)
        ");

        $stmtHistory->execute([
            $credit['account_id'],
            -$expiredPoints,
            'Points expired after 2 years.'
        ]);
    }
}
expire_old_cip_points($pdo);
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $sql = "
        SELECT
            id,
            employee_matricule,
            employee_name,
            employee_email,
            plant,
            points_balance,
            ROUND(points_balance * 30 / 100, 2) AS available_prime_tnd,
            created_at,
            updated_at
        FROM cip_bank_accounts
        WHERE 1=1
    ";

    $params = [];

    if (
        in_array($user['role'], $plantRestrictedRoles, true)
        && !empty($user['plant'])
    ) {
        $sql .= " AND plant = ?";
        $params[] = $user['plant'];
    }

    $sql .= " ORDER BY employee_name ASC";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $accounts = $stmt->fetchAll();

    foreach ($accounts as &$account) {
        $stmt = $pdo->prepare("
            SELECT
                t.id,
                t.account_id,
                t.idea_id,
                t.transaction_type,
                t.prime_amount_tnd,
                t.points_amount,
                t.purchase_details,
                t.purchase_bc_number,
                t.purchase_price_tnd,
                t.innovation_number,
                t.innovation_gain_tnd,
                t.expires_at,
                t.created_at,
                i.cip_idm_number,
                i.final_saving_amount_tnd,
                il.share_percent
            FROM cip_bank_transactions t
            LEFT JOIN ideas i
                ON i.id = t.idea_id
            LEFT JOIN idea_leaders il
                ON il.idea_id = t.idea_id
                AND (
                    LOWER(il.leader_email) = LOWER(?)
                    OR il.leader_name = ?
                )
            WHERE t.account_id = ?
            ORDER BY t.created_at DESC, t.id DESC
        ");

        $stmt->execute([
            $account['employee_email'] ?? '',
            $account['employee_name'] ?? '',
            $account['id']
        ]);

        $account['transactions'] = $stmt->fetchAll();
    }

    json_response([
        'success' => true,
        'accounts' => $accounts
    ]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = read_json();

    $action = clean_string($input['action'] ?? '');

    if ($action === 'add_innovation_prime') {
    $accountId = (int)($input['account_id'] ?? 0);
    $innovationNumber = clean_string($input['innovation_number'] ?? '');
    $innovationGainTnd = (float)($input['innovation_gain_tnd'] ?? 0);
    $primeAmountTnd = (float)($input['prime_amount_tnd'] ?? 0);

    if (
    $accountId <= 0 ||
    $innovationNumber === '' ||
    $innovationGainTnd <= 0 ||
    $primeAmountTnd <= 0
    ) {
        json_response([
            'success' => false,
            'message' => 'Innovation number, gain amount, and prime amount are required.'
        ], 422);
    }

    $pointsAmount = round($primeAmountTnd * 100 / 30, 2);

    $stmt = $pdo->prepare("
        SELECT *
        FROM cip_bank_accounts
        WHERE id = ?
        LIMIT 1
    ");
    $stmt->execute([$accountId]);
    $account = $stmt->fetch();

    if (!$account) {
        json_response([
            'success' => false,
            'message' => 'CIP Bank account not found.'
        ], 404);
    }

    try {
        $pdo->beginTransaction();

        $stmt = $pdo->prepare("
            UPDATE cip_bank_accounts
            SET points_balance = points_balance + ?
            WHERE id = ?
        ");

        $stmt->execute([
            $pointsAmount,
            $accountId
        ]);

        $stmt = $pdo->prepare("
            INSERT INTO cip_bank_transactions
            (
                account_id,
                idea_id,
                transaction_type,
                prime_amount_tnd,
                points_amount,
                remaining_points,
                purchase_details,
                innovation_number,
                innovation_gain_tnd,
                expires_at,
                created_by
            )
            VALUES (?, NULL, 'earned', ?, ?, ?, ?, ?, ?, DATE_ADD(CURDATE(), INTERVAL 2 YEAR), ?)
        ");

        $stmt->execute([
            $accountId,
            $primeAmountTnd,
            $pointsAmount,
            $pointsAmount,
            'Innovation prime added manually by Payroll.',
            $innovationNumber,
            $innovationGainTnd,
            (int)$user['id']
        ]);

        $pdo->commit();
        $newBalance = (float)$account['points_balance'] + $pointsAmount;
        if (!empty($account['employee_email'])) {
         send_platform_notification(
          $account['employee_email'],
          $account['employee_name'],
          'M2 Platform - CIP Bank Points Added',
          'Dear ' . $account['employee_name'] . ',',
          'New points have been added to your CIP Bank account.',
         [
            'Innovation Number' => $innovationNumber,
            'Innovation Gain' => number_format($innovationGainTnd, 2) . ' TND',
            'Prime Amount' => number_format($primeAmountTnd, 2) . ' TND',
            'Points Added' => number_format($pointsAmount, 2) . ' pts',
            'New Balance' => number_format($newBalance, 2) . ' pts',
            'Valid Until' => date('Y-m-d', strtotime('+2 years')),
         ]
        );
        }
        json_response([
            'success' => true,
            'message' => 'Innovation prime added to CIP Bank successfully.'
        ]);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        json_response([
            'success' => false,
            'message' => 'Could not add innovation prime: ' . $e->getMessage()
        ], 500);
    }
   }

    if ($action !== 'subtract_points') {
        json_response([
            'success' => false,
            'message' => 'Invalid CIP Bank action.'
        ], 422);
    }

    $accountId = (int)($input['account_id'] ?? 0);
    $purchaseDetails = clean_string($input['purchase_details'] ?? '');
    $purchaseBcNumber = clean_string($input['purchase_bc_number'] ?? '');
    $purchasePriceTnd = (float)($input['purchase_price_tnd'] ?? 0);

    $pointsUsed = round($purchasePriceTnd * 100 / 30, 2);

    if ($accountId <= 0 || $pointsUsed <= 0 || $purchaseDetails === '' || $purchaseBcNumber === ''|| $purchasePriceTnd <= 0) {
        json_response([
            'success' => false,
            'message' => 'BC number, purchase details, and price in TND are required.'
        ], 422);
    }

    $stmt = $pdo->prepare("
        SELECT *
        FROM cip_bank_accounts
        WHERE id = ?
        LIMIT 1
    ");
    $stmt->execute([$accountId]);
    $account = $stmt->fetch();

    if (!$account) {
        json_response([
            'success' => false,
            'message' => 'CIP Bank account not found.'
        ], 404);
    }

    if (
        in_array($user['role'], $plantRestrictedRoles, true)
        && !empty($user['plant'])
        && trim((string)$account['plant']) !== trim((string)$user['plant'])
    ) {
        json_response([
            'success' => false,
            'message' => 'You can only manage CIP Bank accounts for your own plant.'
        ], 403);
    }

    if ((float)$account['points_balance'] < $pointsUsed) {
        json_response([
            'success' => false,
            'message' => 'Not enough points in this CIP Bank account.'
        ], 422);
    }

    try {
        $pdo->beginTransaction();

        $stmt = $pdo->prepare("
            UPDATE cip_bank_accounts
            SET points_balance = points_balance - ?
            WHERE id = ?
        ");
        $stmt->execute([
            $pointsUsed,
            $accountId
        ]);

        $stmt = $pdo->prepare("
            INSERT INTO cip_bank_transactions
            (
                account_id,
                idea_id,
                transaction_type,
                prime_amount_tnd,
                points_amount,
                purchase_details,
                purchase_bc_number,
                purchase_price_tnd,
                created_by
            )
            VALUES (?, NULL, 'purchase', NULL, ?, ?, ?, ?, ?)
        ");

        $stmt->execute([
            $accountId,
            -$pointsUsed,
            $purchaseDetails,
            $purchaseBcNumber,
            $purchasePriceTnd,
            (int)$user['id']
        ]);

        $pdo->commit();
    
        $newBalance = max(((float)$account['points_balance'] - $pointsUsed), 0);

        if (!empty($account['employee_email'])) {
           send_platform_notification(
           $account['employee_email'],
           $account['employee_name'],
         'M2 Platform - CIP Bank Points Subtracted',
         'Dear ' . $account['employee_name'] . ',',
         'Your CIP Bank points have been updated after a purchase.',
         [
            'BC Number' => $purchaseBcNumber,
            'Purchase Details' => $purchaseDetails,
            'Purchase Price' => number_format($purchasePriceTnd, 2) . ' TND',
            'Points Subtracted' => number_format($pointsUsed, 2) . ' pts',
            'New Balance' => number_format($newBalance, 2) . ' pts',
         ]
        );
       }

       json_response([
        'success' => true,
        'message' => 'Purchase saved and points subtracted successfully.'
       ]);
        
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        json_response([
            'success' => false,
            'message' => 'Could not update CIP Bank: ' . $e->getMessage()
        ], 500);
    }
}

json_response([
    'success' => false,
    'message' => 'Method not allowed.'
], 405);