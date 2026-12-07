<?php
/* register.php — Crea una cuenta nueva. */
declare(strict_types=1);
require __DIR__ . '/config.php';

$in    = body();
$name  = trim((string) ($in['name'] ?? ''));
$email = strtolower(trim((string) ($in['email'] ?? '')));
$pass  = (string) ($in['password'] ?? '');

// Validación en el servidor (la del navegador se puede saltar, esta no)
if (mb_strlen($name) < 2 || mb_strlen($name) > 40) {
    out(['ok' => false, 'error' => 'El nombre debe tener entre 2 y 40 caracteres.'], 422);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 120) {
    out(['ok' => false, 'error' => 'El correo no es válido.'], 422);
}
if (strlen($pass) < 6 || strlen($pass) > 72) {
    out(['ok' => false, 'error' => 'La contraseña debe tener entre 6 y 72 caracteres.'], 422);
}

$st = db()->prepare('SELECT id FROM users WHERE email = ?');
$st->execute([$email]);
if ($st->fetch()) {
    out(['ok' => false, 'error' => 'Ese correo ya tiene una cuenta. Inicia sesión.'], 409);
}

// password_hash crea un hash seguro con "sal" incluida; nunca se guarda la contraseña real
$ins = db()->prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)');
$ins->execute([$name, $email, password_hash($pass, PASSWORD_DEFAULT)]);
$id = (int) db()->lastInsertId();

session_regenerate_id(true);   // nueva sesión al entrar (evita fijación de sesión)
$_SESSION['uid'] = $id;
out(['ok' => true, 'user' => ['id' => $id, 'name' => $name, 'email' => $email, 'created_at' => date('Y-m-d H:i:s')]]);
