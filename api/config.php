<?php
/* config.php — Conexión a MySQL, sesión y funciones comunes de la API.
   En XAMPP el usuario es "root" y la contraseña está vacía (cámbiala aquí si tú le pusiste una). */
declare(strict_types=1);

const DB_HOST = 'localhost';
const DB_NAME = 'world_time';
const DB_USER = 'root';
const DB_PASS = '';

// Claves que el navegador puede guardar en MySQL (cualquier otra se ignora)
const ALLOWED_KEYS = ['settings', 'favs', 'alarms', 'countdowns', 'ach', 'quiz-best', 'music-vol', 'stats', 'passport', 'trips', 'focus', 'progress'];

// Cookie de sesión: no accesible desde JavaScript y no se envía desde otros sitios
session_name('WTSESSID');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax']);
session_start();
header('Content-Type: application/json; charset=utf-8');

// Responde en JSON y termina
function out(array $data, int $code = 200)
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

// Si algo falla (por ejemplo, no importaste la base de datos) se responde un mensaje claro, sin mostrar detalles internos
set_exception_handler(function ($e) {
    error_log('WORLD_TIME: ' . $e->getMessage());
    out(['ok' => false, 'error' => 'Error del servidor. Revisa que MySQL esté encendido y que importaste database/world_time.sql.'], 500);
});

// Conexión PDO (con consultas preparadas para evitar inyección SQL)
function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO(
            'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
            DB_USER,
            DB_PASS,
            [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]
        );
    }
    return $pdo;
}

// Lee el cuerpo JSON de una petición POST
function body(): array
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        out(['ok' => false, 'error' => 'Método no permitido.'], 405);
    }
    // Exigir JSON evita que otro sitio web envíe formularios en nombre del usuario (CSRF)
    if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') === false) {
        out(['ok' => false, 'error' => 'Se esperaba JSON.'], 415);
    }
    $data = json_decode((string) file_get_contents('php://input'), true);
    if (!is_array($data)) {
        out(['ok' => false, 'error' => 'JSON no válido.'], 400);
    }
    return $data;
}

function current_user(): ?array
{
    if (empty($_SESSION['uid'])) {
        return null;
    }
    $st = db()->prepare('SELECT id, name, email, created_at FROM users WHERE id = ?');
    $st->execute([$_SESSION['uid']]);
    $u = $st->fetch();
    return $u ? $u : null;
}

function require_login(): array
{
    $u = current_user();
    if (!$u) {
        out(['ok' => false, 'error' => 'No has iniciado sesión.'], 401);
    }
    return $u;
}

// Todos los datos guardados de un usuario: ['favs' => [...], 'ach' => {...}, ...]
function user_data(int $uid): array
{
    $st = db()->prepare('SELECT k, v FROM user_data WHERE user_id = ?');
    $st->execute([$uid]);
    $result = [];
    foreach ($st->fetchAll() as $row) {
        $result[$row['k']] = json_decode($row['v'], true);
    }
    return $result;
}
