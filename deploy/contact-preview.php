<?php
use PHPMailer\PHPMailer\PHPMailer;

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function respond(int $status): void {
    http_response_code($status);
    echo json_encode(['success' => $status === 200]);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    respond(405);
}
if (($_SERVER['HTTP_HOST'] ?? '') !== 'preview.habitontoit.fr'
    || ($_SERVER['HTTP_ORIGIN'] ?? '') !== 'https://preview.habitontoit.fr') {
    respond(403);
}

function field(string $key, int $limit): string {
    $value = $_POST[$key] ?? null;
    if (!is_string($value) || strlen($value) > $limit || !preg_match('//u', $value)) {
        respond(422);
    }
    return trim($value);
}

$name = field('name', 480);
$email = field('email', 254);
$message = field('message', 14000);
if (field('honeypot', 0) !== '' || $name === '' || preg_match('/[\r\n]/', $name)
    || !filter_var($email, FILTER_VALIDATE_EMAIL) || !preg_match('/\R\R\s*\S/u', $message)) {
    respond(422);
}

$private = dirname(__DIR__, 2) . '/.habitontoit-preview';
try {
    $config = json_decode(file_get_contents($private . '/smtp.json'), true, 8, JSON_THROW_ON_ERROR);
    require $private . '/vendor/autoload.php';

    // Limiter les envois par IP sans conserver le contenu du formulaire.
    $key = hash_hmac('sha256', $_SERVER['REMOTE_ADDR'], $config['limitKey'] ?? $config['password']);
    $file = fopen($private . '/limits/' . $key, 'c+');
    if (!$file || !flock($file, LOCK_EX)) {
        respond(503);
    }
    $times = array_filter(json_decode(stream_get_contents($file), true) ?: [],
        static function ($time) { return $time > time() - 600; });
    if (count($times) >= 5) {
        respond(429);
    }
    $times[] = time();
    rewind($file);
    ftruncate($file, 0);
    fwrite($file, json_encode(array_values($times)));
    fclose($file);

    $mail = new PHPMailer(true);
    if ($config['host'] === 'local') {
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
    $mail->addBCC($config['copy']);
    $mail->addReplyTo($email, $name);
    $mail->Subject = '[Préproduction] Demande de contact Habitontoit';
    $mail->Body = "Nom : $name\nE-mail : $email\n$message";
    respond($mail->send() ? 200 : 502);
} catch (Throwable $error) {
    respond(502);
}
