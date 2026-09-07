<?php

require_once __DIR__ . '/mailer.php';

function email_escape($value): string
{
    return htmlspecialchars((string)$value, ENT_QUOTES, 'UTF-8');
}

function send_platform_notification(
    string $recipientEmail,
    string $recipientName,
    string $subject,
    string $greeting,
    string $message,
    array $rows,
    bool $showPlatformButton = true,
    array $ccList = []
): bool {
    if (trim($recipientEmail) === '') {
        return false;
    }

    $config = require __DIR__ . '/mail.php';
    $appUrl = $config['app_url'] ?? 'http://localhost/m2-platform/';

    $tableRows = '';

    foreach ($rows as $label => $value) {
        $tableRows .= '
            <tr>
                <td style="padding:10px; font-weight:bold; background:#f1f5f9; width:42%;">' . email_escape($label) . '</td>
                <td style="padding:10px; background:#f8fafc;">' . email_escape($value) . '</td>
            </tr>
        ';
    }

    $platformBlock = '';

    if ($showPlatformButton) {
        $platformBlock = '
            <p>Please log in to the platform if you need more details.</p>

            <p style="margin-top:24px;">
                <a href="' . email_escape($appUrl) . '" 
                   style="background:#003b7a; color:white; padding:12px 18px; text-decoration:none; border-radius:8px; font-weight:bold;">
                    Open M2 Platform
                </a>
            </p>
        ';
    }

    $body = '
    <div style="font-family: Arial, sans-serif; background:#f4f7fb; padding:24px;">
      <div style="max-width:650px; margin:auto; background:white; border-radius:14px; overflow:hidden; border:1px solid #dbe5f1;">
        
        <div style="background:#003b7a; color:white; padding:18px 24px;">
          <h2 style="margin:0;">M2 Platform Notification</h2>
        </div>

        <div style="padding:24px; color:#1f2937;">
          <p>' . email_escape($greeting) . '</p>

          <p>' . email_escape($message) . '</p>

          <table style="width:100%; border-collapse:collapse; margin:18px 0;">
            ' . $tableRows . '
          </table>

          ' . $platformBlock . '

          <p style="margin-top:28px; font-size:13px; color:#64748b;">
            This is an automatic notification from the M2 Platform.
          </p>
        </div>
      </div>
    </div>';

    return send_platform_email(
        $recipientEmail,
        $recipientName,
        $subject,
        $body,
        $ccList
    );
}
function notify_role_for_idea(
    PDO $pdo,
    array $idea,
    string $role,
    string $subject,
    string $message
): void {
    $allowedRoles = ['opex', 'controlling', 'plant_manager'];

    if (!in_array($role, $allowedRoles, true)) {
        return;
    }

    $stmt = $pdo->prepare("
        SELECT name, email
        FROM users
        WHERE role = ?
          AND account_status = 'approved'
          AND plant = ?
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
                'Current Status' => $idea['status'] ?? '-',
            ]
        );
    }
}