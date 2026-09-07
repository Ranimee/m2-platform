<?php

function send_platform_email(
    string $recipientEmail,
    string $recipientName,
    string $subject,
    string $body,
    array $ccList = []
): bool {
    $config = require __DIR__ . '/mail.php';

    if (($config['mode'] ?? 'smtp') === 'log') {
        $logDir = __DIR__ . '/../storage/email_logs';

        if (!is_dir($logDir)) {
            mkdir($logDir, 0777, true);
        }

        $safeSubject = preg_replace('/[^a-zA-Z0-9_-]/', '_', $subject);
        $safeEmail = preg_replace('/[^a-zA-Z0-9_-]/', '_', $recipientEmail);
        $fileName = date('Ymd_His') . '_' . $safeEmail . '_' . uniqid() . '_' . $safeSubject . '.html';
        $ccText = '';

        foreach ($ccList as $cc) {
            if (!empty($cc['email'])) {
                $ccText .= htmlspecialchars($cc['name'] ?? '') .
                    ' &lt;' . htmlspecialchars($cc['email']) . '&gt;<br>';
            }
        }

        $content = '
            <h2>Email Log</h2>
            <p><strong>To:</strong> ' . htmlspecialchars($recipientName) . ' &lt;' . htmlspecialchars($recipientEmail) . '&gt;</p>
            <p><strong>CC:</strong><br>' . ($ccText !== '' ? $ccText : '-') . '</p>
            <p><strong>Subject:</strong> ' . htmlspecialchars($subject) . '</p>
            <hr>
            ' . $body;

        $saved = file_put_contents($logDir . '/' . $fileName, $content);

        return $saved !== false;
    }

    return false;
}