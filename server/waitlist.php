<?php
// ClearCuddle launch waitlist endpoint (POST /api/waitlist).
// Saves each signup to /var/lib/clearcuddle/waitlist.csv (outside the web root).
// If /etc/clearcuddle/postmark.env exists with POSTMARK_TOKEN=..., also emails info@clearcuddle.ca.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function out($code, $arr) { http_response_code($code); echo json_encode($arr); exit; }

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') out(405, ['ok' => false, 'error' => 'Use POST.']);

// Honeypot: bots fill hidden "website" field. Pretend success.
if (trim($_POST['website'] ?? '') !== '') out(200, ['ok' => true]);

$clean = function ($v, $max) {
  $v = trim(preg_replace('/[\x00-\x1F\x7F]/u', ' ', (string)$v));
  $v = mb_substr($v, 0, $max);
  // Stop spreadsheet formula injection when the CSV is opened in Excel/Sheets.
  if ($v !== '' && strpos('=+-@', $v[0]) !== false) $v = "'" . $v;
  return $v;
};

$email = trim((string)($_POST['email'] ?? ''));
if ($email === '' || strlen($email) > 200 || !filter_var($email, FILTER_VALIDATE_EMAIL)) out(422, ['ok' => false, 'error' => 'Enter a valid email address.']);
if (($_POST['consent'] ?? '') !== 'yes') out(422, ['ok' => false, 'error' => 'Tick the box so we can email you at launch.']);

$role = $_POST['role'] ?? 'client';
if (!in_array($role, ['client', 'peer', 'pro'], true)) $role = 'client';
$name = $clean($_POST['name'] ?? '', 80);
$city = $clean($_POST['city'] ?? '', 80);
$ip   = $_SERVER['HTTP_CF_CONNECTING_IP'] ?? ($_SERVER['REMOTE_ADDR'] ?? '');
$when = gmdate('Y-m-d\TH:i:s\Z');

$dir = '/var/lib/clearcuddle';
$file = $dir . '/waitlist.csv';
$fh = @fopen($file, 'c+');
if (!$fh) out(500, ['ok' => false, 'error' => 'Could not save right now. Please email info@clearcuddle.ca and we\'ll add you.']);
flock($fh, LOCK_EX);

// Simple limits: same email once; max 20 signups per IP per hour.
$dupe = false; $recent = 0; $hourAgo = time() - 3600; $isEmpty = true;
rewind($fh);
while (($row = fgetcsv($fh)) !== false) {
  if ($row[0] === 'submitted_utc') continue;
  $isEmpty = false;
  if (isset($row[2]) && strcasecmp($row[2], $email) === 0) $dupe = true;
  if (isset($row[6]) && $row[6] === $ip && strtotime($row[0]) >= $hourAgo) $recent++;
}
if ($recent >= 20) { flock($fh, LOCK_UN); fclose($fh); out(429, ['ok' => false, 'error' => 'Too many signups from this connection. Try again later.']); }
if ($dupe) { flock($fh, LOCK_UN); fclose($fh); out(200, ['ok' => true]); }

fseek($fh, 0, SEEK_END);
if (ftell($fh) === 0) fputcsv($fh, ['submitted_utc', 'name', 'email', 'city', 'role', 'consent', 'ip']);
fputcsv($fh, [$when, $name, $email, $city, $role, 'yes', $ip]);
fflush($fh); flock($fh, LOCK_UN); fclose($fh);

// Optional: notify info@clearcuddle.ca through Postmark (only once a token is installed).
$env = @parse_ini_file('/etc/clearcuddle/postmark.env');
if (!empty($env['POSTMARK_TOKEN'])) {
  $payload = json_encode([
    'From' => $env['POSTMARK_FROM'] ?? 'waitlist@clearcuddle.ca',
    'To' => 'info@clearcuddle.ca',
    'ReplyTo' => $email,
    'Subject' => "Waitlist: $role" . ($city !== '' ? " in $city" : ''),
    'TextBody' => "New ClearCuddle waitlist signup\n\nName: $name\nEmail: $email\nCity: $city\nInterested as: $role\nWhen (UTC): $when\n",
    'MessageStream' => 'outbound',
  ]);
  $ch = curl_init('https://api.postmarkapp.com/email');
  curl_setopt_array($ch, [
    CURLOPT_POST => true, CURLOPT_POSTFIELDS => $payload, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8,
    CURLOPT_HTTPHEADER => ['Accept: application/json', 'Content-Type: application/json', 'X-Postmark-Server-Token: ' . $env['POSTMARK_TOKEN']],
  ]);
  curl_exec($ch); curl_close($ch); // Signup is already saved; email failure doesn't fail the request.
}

out(200, ['ok' => true]);
