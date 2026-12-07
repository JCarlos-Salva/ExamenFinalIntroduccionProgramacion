<?php
/* login.php — Inicia sesión con correo y contraseña. */
declare(strict_types=1);
require __DIR__ . '/config.php';

$in    = body();
$email = strtolower(trim((string) ($in['email'] ?? '')));
$pass  = (string) ($in['password'] ?? '');

// Límite simple de intentos fallidos por sesión
$_SESSION['fails'] = $_SESSION['fails'] ?? 0;
if ($_SESSION['fails'] >= 5) {
    out(['ok' => false, 'error' => 'Demasiados intentos. Cierra el navegador y vuelve a intentarlo.'], 429);
}

$st = db()->prepare('SELECT id, name, email, created_at, password_hash FROM users WHERE email = ?');
$st->execute([$email]);
$u = $st->fetch();

// El mensaje es el mismo si falla el correo o la contraseña (no revela qué cuentas existen)
if (!$u || !password_verify($pass, $u['password_hash'])) {
    $_SESSION['fails']++;
    out(['ok' => false, 'error' => 'Correo o contraseña incorrectos.'], 401);
}

$_SESSION['fails'] = 0;
session_regenerate_id(true);
$_SESSION['uid'] = (int) $u['id'];
db()->prepare('UPDATE users SET last_login = NOW() WHERE id = ?')->execute([$u['id']]);
out(['ok' => true, 'user' => ['id' => (int) $u['id'], 'name' => $u['name'], 'email' => $u['email'], 'created_at' => $u['created_at']]]);
