<?php
/* me.php — Dice si hay una sesión activa y devuelve los datos guardados del usuario. */
declare(strict_types=1);
require __DIR__ . '/config.php';

$u = current_user();
out(['ok' => true, 'user' => $u, 'data' => $u ? user_data((int) $u['id']) : new stdClass()]);
