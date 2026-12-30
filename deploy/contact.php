<?php
use PHPMailer\PHPMailer\PHPMailer;

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function respond(int $status, string $code = ''): void {
    http_response_code($status);
    echo json_encode(['success' => $status === 200, 'code' => $code]);
    exit;
}

$check = $_SERVER['REQUEST_METHOD'] === 'GET' && ($_GET['check'] ?? '') === '1';
if ($_SERVER['REQUEST_METHOD'] !== 'POST' && !$check) {
    header('Allow: POST');
    respond(405);
}
$host = strtolower($_SERVER['HTTP_HOST'] ?? '');
$preview = $host === 'preview.habitontoit.fr';
if (!$preview && $host !== 'www.habitontoit.fr') {
    respond(403, 'host');
}
if (!$check) {
    // Un en-tête personnalisé impose un précontrôle CORS aux appels d'autres sites.
    // Ce script n'autorise aucun appel CORS.
    if (($_SERVER['HTTP_X_HABITONTOIT_FORM'] ?? '') !== 'contact') {
        respond(403, 'form_header');
    }
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '' && $origin !== 'null' && $origin !== 'https://' . $host) {
        respond(403, 'origin');
    }
}

function field(string $key, int $limit): string {
    $value = $_POST[$key] ?? null;
    if (!is_string($value) || strlen($value) > $limit || !preg_match('//u', $value)) {
        respond(422);
    }
    return trim($value);
}

$name = $check ? 'Diagnostic' : field('name', 480);
$email = $check ? 'diagnostic@example.org' : field('email', 254);
$message = $check ? '' : field('message', 14000);
if (!$check && (field('honeypot', 0) !== '' || $name === '' || preg_match('/[\r\n]/', $name)
    || !filter_var($email, FILTER_VALIDATE_EMAIL) || !preg_match('/\R\R\s*\S/u', $message))) {
    respond(422);
}

$private = dirname(__DIR__, 2) . ($preview ? '/.habitontoit-preview' : '/.habitontoit');
$phase = 'configuration';
try {
    $config = json_decode(file_get_contents($private . '/smtp.json'), true, 8, JSON_THROW_ON_ERROR);
    $phase = 'mailer';
    require $private . '/vendor/autoload.php';

    // Limiter les envois par IP sans conserver le contenu du formulaire.
    $phase = 'limits';
    $key = hash_hmac('sha256', $_SERVER['REMOTE_ADDR'], $config['limitKey'] ?? $config['password']);
    $file = fopen($private . '/limits/' . $key, 'c+');
    if (!$file || !flock($file, LOCK_EX)) {
        respond(503, 'limits');
    }
    if ($check) {
        fclose($file);
    } else {
        $times = array_filter(json_decode(stream_get_contents($file), true) ?: [],
            static function ($time) { return $time > time() - 600; });
        if (count($times) >= 5) {
            respond(429, 'rate_limit');
        }
        $times[] = time();
        rewind($file);
        ftruncate($file, 0);
        fwrite($file, json_encode(array_values($times)));
        fclose($file);
    }

    $phase = 'transport';
    $mail = new PHPMailer(true);
    if ($config['host'] === 'local') {
        if (!function_exists('mail') || !trim((string) ini_get('sendmail_path'))) {
            respond(503, 'local_mail_unavailable');
        }
        $mail->isMail();
    } else {
        $mail->isSMTP();
        $mail->Host = $config['host'];
        $mail->Port = 465;
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
        $mail->SMTPAuth = true;
        $mail->Username = $config['username'];
        $mail->Password = $config['password'];
        $mail->Timeout = 10;
    }
    $mail->CharSet = 'UTF-8';
    $mail->setFrom($config['username'], 'Habitontoit');
    $mail->addAddress($config['recipient']);
    if ($preview && !empty($config['copy'])) {
        $mail->addBCC($config['copy']);
    }
    $mail->addReplyTo($email, $name);
    $mail->Subject = $preview ? '[Préproduction] Demande de contact Habitontoit' : 'formulaire de contact du site';
    $mail->Body = "Nom : $name\nE-mail : $email\n$message";
    if ($check) {
        respond(200, 'ready');
    }
    $phase = 'delivery';
    respond($mail->send() ? 200 : 502, 'delivery');
} catch (Throwable $error) {
    error_log('Habitontoit contact: ' . $phase . ' / ' . get_class($error));
    $reason = $error->getMessage();
    foreach (array_filter([$config['password'] ?? '', $config['username'] ?? '',
        $config['recipient'] ?? '', $config['copy'] ?? '', $email, $name]) as $value) {
        $reason = str_replace($value, '[masqué]', $reason);
    }
    error_log(date('c') . ' ' . $phase . ' ' . str_replace(["\r", "\n"], ' ', $reason) . "\n",
        3, $private . '/contact-errors.log');
    respond(502, $phase);
}
