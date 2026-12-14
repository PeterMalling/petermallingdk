<?php
/*
 * Kontaktformular for petermalling.dk
 * Modtager beskeden fra /kontakt/ og sender den som e-mail til Peter.
 * Modtager- og afsenderadresse indsættes fra src/config.json, når build.py køres.
 */

declare(strict_types=1);

date_default_timezone_set('Europe/Copenhagen');

const TO_ADDRESS   = '%%TO%%';
const FROM_ADDRESS = '%%FROM%%';
const THANKS_URL   = '/kontakt/tak/';
const FORM_URL     = '/kontakt/';

function back(string $reason): void {
    header('Location: ' . FORM_URL . '?fejl=' . urlencode($reason) . '#besked', true, 303);
    exit;
}

function clean_line(string $s, int $max): string {
    $s = trim(str_replace(["\r", "\n", "\0"], ' ', $s));
    return mb_substr($s, 0, $max);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Location: ' . FORM_URL, true, 303);
    exit;
}

// Spam-fælder: skjult felt skal være tomt, og formularen må ikke være udfyldt på under 3 sekunder.
if (!empty($_POST['website'])) {
    header('Location: ' . THANKS_URL, true, 303);
    exit;
}
$t = (int)($_POST['t'] ?? 0);
if ($t > 0 && (time() - intdiv($t, 1000)) < 3) {
    header('Location: ' . THANKS_URL, true, 303);
    exit;
}

$topics = [
    'afklaring'  => 'Gratis forsamtale',
    'sporgsmaal' => 'Spørgsmål før booking',
    'andet'      => 'Andet',
];
$topicKey = (string)($_POST['emne'] ?? 'andet');
$topic    = $topics[$topicKey] ?? 'Andet';
$name     = clean_line((string)($_POST['navn'] ?? ''), 100);
$email    = clean_line((string)($_POST['email'] ?? ''), 150);
$phone    = clean_line((string)($_POST['telefon'] ?? ''), 30);
$message  = trim(mb_substr((string)($_POST['besked'] ?? ''), 0, 3000));

if ($name === '' || $message === '') {
    back('mangler');
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    back('email');
}

$subject = '=?UTF-8?B?' . base64_encode("Besked fra hjemmesiden: $topic – $name") . '?=';
$body  = "Emne: $topic\n";
$body .= "Navn: $name\n";
$body .= "E-mail: $email\n";
if ($phone !== '') {
    $body .= "Telefon: $phone\n";
}
$body .= "Sendt: " . date('d-m-Y H:i') . "\n\n";
$body .= $message . "\n";

$headers = [
    'From: petermalling.dk <' . FROM_ADDRESS . '>',
    'Reply-To: ' . $email,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
];

$ok = mail(TO_ADDRESS, $subject, $body, implode("\r\n", $headers), '-f' . FROM_ADDRESS);

if (!$ok) {
    back('send');
}
header('Location: ' . THANKS_URL, true, 303);
exit;
