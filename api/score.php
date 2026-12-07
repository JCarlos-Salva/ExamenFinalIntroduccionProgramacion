<?php
/* score.php — Ranking del Desafío horario.
   GET  -> los 10 mejores puntajes.   POST -> guarda un puntaje (requiere sesión) y devuelve el ranking. */
declare(strict_types=1);
require __DIR__ . '/config.php';

function top10(): array
{
    return db()->query(
        'SELECT u.name, MAX(s.points) AS points, MAX(s.correct) AS correct
         FROM scores s JOIN users u ON u.id = s.user_id
         GROUP BY u.id, u.name
         ORDER BY points DESC, u.name ASC
         LIMIT 10'
    )->fetchAll();
}

// Puesto del usuario en el ranking: 1 + cuántos usuarios tienen un mejor puntaje que el suyo
function my_rank(int $uid): ?array
{
    $st = db()->prepare('SELECT MAX(points) AS best FROM scores WHERE user_id = ?');
    $st->execute([$uid]);
    $best = $st->fetch()['best'] ?? null;
    if ($best === null) {
        return null;
    }
    $st = db()->prepare('SELECT COUNT(*) + 1 AS pos FROM (SELECT user_id FROM scores GROUP BY user_id HAVING MAX(points) > ?) t');
    $st->execute([(int) $best]);
    return ['rank' => (int) $st->fetch()['pos'], 'points' => (int) $best];
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    $u       = require_login();
    $in      = body();
    $points  = (int) ($in['points'] ?? -1);
    $correct = (int) ($in['correct'] ?? -1);
    // Máximo posible por respuesta: 100 base + 50 por rapidez + 90 de racha = 240
    if ($points < 0 || $points > 2000 || $correct < 0 || $correct > 10 || $points > $correct * 240) {
        out(['ok' => false, 'error' => 'Puntaje no válido.'], 422);
    }
    db()->prepare('INSERT INTO scores (user_id, points, correct) VALUES (?, ?, ?)')->execute([$u['id'], $points, $correct]);
}
$cu = current_user();
out(['ok' => true, 'top' => top10(), 'me' => $cu ? my_rank((int) $cu['id']) : null]);
