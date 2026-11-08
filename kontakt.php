<?php
/**
 * Kontaktformular for petermalling.dk
 *
 * Modtager formularen fra /kontakt/ og forsiden og sender den som e-mail
 * til info@petermalling.dk via webhotellets egen mailserver (PHP mail()).
 *
 * - Med JavaScript: svarer med JSON ({ok, message}).
 * - Uden JavaScript: viser en simpel kvitteringsside med link tilbage.
 *
 * Spam-beskyttelse: skjult honeypot-felt + simpel begrænsning pr. IP.
 */
declare(strict_types=1);

const MAIL_TO   = 'info@petermalling.dk';
const MAIL_FROM = 'info@petermalling.dk'; // Afsender skal være på eget domæne, så mailen ikke afvises som spam.
const SITE_NAME = 'petermalling.dk';
const RATE_LIMIT = 5;        // maks. antal beskeder ...
const RATE_WINDOW = 3600;    // ... pr. IP pr. time

header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store');

$wantsJson = stripos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;

function field(string $name, int $max): string
{
    $v = $_POST[$name] ?? '';
    if (!is_string($v)) {
        return '';
    }
    $v = trim(str_replace("\0", '', $v));
    return mb_substr($v, 0, $max, 'UTF-8');
}

function one_line(string $v): string
{
    return trim(preg_replace('/[\r\n\t]+/', ' ', $v) ?? '');
}

function safe_return_path(string $p): string
{
    // Kun stier på egen side, fx "/" eller "/kontakt/"
    return preg_match('#^/[a-z0-9\-/]*$#', $p) && strpos($p, '//') === false ? $p : '/kontakt/';
}

function respond(bool $ok, string $message, int $status, bool $json, string $back): void
{
    http_response_code($status);
    if ($json) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok' => $ok, 'message' => $message], JSON_UNESCAPED_UNICODE);
        exit;
    }
    header('Content-Type: text/html; charset=utf-8');
    $title = $ok ? 'Tak for din besked' : 'Beskeden blev ikke sendt';
    $msg = htmlspecialchars($message, ENT_QUOTES, 'UTF-8');
    $href = htmlspecialchars($back, ENT_QUOTES, 'UTF-8');
    echo <<<HTML
<!DOCTYPE html>
<html lang="da">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>{$title} | Peter Malling</title>
<link rel="stylesheet" href="/assets/site.css">
</head>
<body>
<main class="section"><div class="wrap narrow">
<p class="eyebrow">Kontakt</p>
<h1>{$title}</h1>
<p class="lead">{$msg}</p>
<p><a class="btn btn--primary" href="{$href}">Tilbage til siden</a></p>
</div></main>
</body>
</html>
HTML;
    exit;
}

$back = safe_return_path(field('retur', 100));

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Location: /kontakt/', true, 303);
    exit;
}

// Honeypot: udfyldt af bots, usynligt for mennesker. Lad som om alt gik godt.
if (field('website', 200) !== '') {
    respond(true, 'Tak for din besked. Jeg vender tilbage hurtigst muligt.', 200, $wantsJson, $back);
}

$navn      = one_line(field('navn', 100));
$email     = one_line(field('email', 200));
$telefon   = one_line(field('telefon', 30));
$foretrukket = field('foretrukket', 30);
$besked    = field('besked', 3000);
$samtykke  = field('samtykke', 5) === 'ja';

if (!in_array($foretrukket, ['Gl. Holte', 'Online', 'Ved ikke endnu'], true)) {
    $foretrukket = 'Ikke angivet';
}

$fejl = [];
if ($navn === '') {
    $fejl[] = 'Skriv dit navn.';
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $fejl[] = 'Skriv en gyldig e-mailadresse, så jeg kan svare dig.';
}
if ($besked === '') {
    $fejl[] = 'Skriv en kort besked.';
}
if (!$samtykke) {
    $fejl[] = 'Sæt kryds for at give samtykke, før du sender.';
}
if ($fejl) {
    respond(false, implode(' ', $fejl), 422, $wantsJson, $back);
}

// Simpel begrænsning pr. IP (gemmer kun et hash af IP-adressen, midlertidigt).
$ipHash = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? 'ukendt') . '|' . __FILE__);
$rateFile = sys_get_temp_dir() . '/pm-kontakt-' . substr($ipHash, 0, 24);
$now = time();
$hits = [];
if (is_readable($rateFile)) {
    $hits = array_filter(
        array_map('intval', explode(',', (string) file_get_contents($rateFile))),
        static fn (int $t): bool => $t > $now - RATE_WINDOW
    );
}
if (count($hits) >= RATE_LIMIT) {
    respond(false, 'Du har sendt flere beskeder på kort tid. Prøv igen senere, eller ring/send en SMS på 42 44 44 50.', 429, $wantsJson, $back);
}

$subject = 'Ny besked fra ' . SITE_NAME . ': ' . $navn;
$body = "Ny besked via kontaktformularen på " . SITE_NAME . "\n"
      . "------------------------------------------------\n\n"
      . "Navn:        {$navn}\n"
      . "E-mail:      {$email}\n"
      . "Telefon:     " . ($telefon !== '' ? $telefon : '-') . "\n"
      . "Foretrækker: {$foretrukket}\n\n"
      . "Besked:\n{$besked}\n\n"
      . "------------------------------------------------\n"
      . "Samtykke til behandling af oplysninger: ja\n"
      . "Sendt: " . date('d-m-Y H:i') . "\n"
      . "Svar direkte på denne mail for at svare afsenderen.\n";

$headers = [
    'From: ' . mb_encode_mimeheader('Kontaktformular ' . SITE_NAME, 'UTF-8') . ' <' . MAIL_FROM . '>',
    'Reply-To: ' . mb_encode_mimeheader($navn, 'UTF-8') . ' <' . $email . '>',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    'X-Mailer: petermalling.dk',
];

$sent = mail(
    MAIL_TO,
    mb_encode_mimeheader($subject, 'UTF-8'),
    $body,
    implode("\r\n", $headers),
    '-f' . MAIL_FROM
);

if (!$sent) {
    respond(false, 'Beskeden kunne ikke sendes lige nu. Prøv igen, eller ring/send en SMS på 42 44 44 50.', 500, $wantsJson, $back);
}

$hits[] = $now;
@file_put_contents($rateFile, implode(',', $hits), LOCK_EX);

respond(true, 'Tak for din besked. Jeg vender tilbage hurtigst muligt.', 200, $wantsJson, $back);
