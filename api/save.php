<?php
/* save.php — Guarda en MySQL los datos del usuario (favoritas, alarmas, logros, ajustes…). */
declare(strict_types=1);
require __DIR__ . '/config.php';

$u    = require_login();
$in   = body();
$data = $in['data'] ?? null;
if (!is_array($data)) {
    out(['ok' => false, 'error' => 'Faltan los datos a guardar.'], 400);
}

// INSERT ... ON DUPLICATE KEY UPDATE: crea el dato o lo actualiza si ya existía
$st = db()->prepare('INSERT INTO user_data (user_id, k, v) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v)');
$saved = 0;
foreach ($data as $key => $value) {
    if (!in_array($key, ALLOWED_KEYS, true)) {
        continue;                                  // solo claves permitidas
    }
    $json = json_encode($value, JSON_UNESCAPED_UNICODE);
    if ($json === false || strlen($json) > 200000) {
        continue;                                  // límite de tamaño
    }
    $st->execute([$u['id'], $key, $json]);
    $saved++;
}
out(['ok' => true, 'saved' => $saved]);
