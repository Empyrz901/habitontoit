<?php
use PHPMailer\PHPMailer\PHPMailer;

if (PHP_SAPI !== 'cli') {
    exit(1);
}
$private = $argv[1];
require $private . '/vendor/autoload.php';
$config = [];
$keys = ['host', 'username', 'password', 'recipient'];
$preview = basename($private) === '.habitontoit-preview';
if ($preview) {
    $keys[] = 'copy';
}
foreach ($keys as $key) {
    $config[$key] = rtrim((string) fgets(STDIN), "\r\n");
    if ($config[$key] === '') {
        exit(1);
    }
}
if (!filter_var($config['host'], FILTER_VALIDATE_DOMAIN, FILTER_FLAG_HOSTNAME)
    || !filter_var($config['username'], FILTER_VALIDATE_EMAIL)
    || !filter_var($config['recipient'], FILTER_VALIDATE_EMAIL)
    || ($preview && (!filter_var($config['copy'], FILTER_VALIDATE_EMAIL)
        || strcasecmp($config['recipient'], $config['copy']) === 0))) {
    fwrite(STDERR, "Serveur ou adresses invalides.\n");
    exit(1);
}

if ($config['host'] === 'local') {
    if (!function_exists('mail') || !trim((string) ini_get('sendmail_path'))) {
        fwrite(STDERR, "Envoi local indisponible pour PHP.\n");
        exit(1);
    }
    $config['limitKey'] = $config['password'];
    unset($config['password']);
} else {
    $mail = new PHPMailer();
    $mail->isSMTP();
    $mail->Host = $config['host'];
    $mail->Port = 465;
    $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
    $mail->SMTPAuth = true;
    $mail->Username = $config['username'];
    $mail->Password = $config['password'];
    $mail->Timeout = 10;
    if (!$mail->smtpConnect()) {
        fwrite(STDERR, "Connexion SMTP refusée. Vérifiez le serveur et les identifiants.\n");
        exit(1);
    }
    $mail->smtpClose();
}
$tmp = tempnam($private, 'smtp-');
if (!$tmp || !file_put_contents($tmp, json_encode($config, JSON_THROW_ON_ERROR))
    || !rename($tmp, $private . '/smtp.json')) {
    exit(1);
}
echo $config['host'] === 'local' ? "Envoi local configuré.\n" : "Connexion SMTP validée.\n";
