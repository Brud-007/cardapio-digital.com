<?php
// Estado dos pedidos de um cliente. Só responde a quem tem o "token" secreto de cada pedido.
declare(strict_types=1);
ini_set('display_errors', '0');   // avisos vão para o registo, nunca para a resposta
require __DIR__ . '/lib.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); exit('{"ok":false}'); }
$d = json_decode((string)file_get_contents('php://input', false, null, 0, 4096), true);
$tokens = array_slice(array_values(array_filter((array)($d['tokens'] ?? []),
    fn($t) => is_string($t) && preg_match('/^[a-f0-9]{32}$/', $t))), 0, 20);

try {
    $pdo = db();
    remover_expiradas($pdo);
    $q = $pdo->prepare('SELECT id, nome, `data`, hora, pessoas, estado, codigo FROM reservas WHERE token = ?');
    $pedidos = [];
    foreach ($tokens as $t) {
        $q->execute([$t]);
        $r = $q->fetch() ?: ['estado' => 'removida'];
        if ($r['estado'] !== 'confirmada') unset($r['codigo']);
        if (isset($r['data'])) $r['data'] = date('d/m/Y', strtotime($r['data']));
        $pedidos[] = ['token' => $t] + $r;
    }
    echo json_encode(['ok' => true, 'pedidos' => $pedidos], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    error_log('clube_de_comida: ' . $e->getMessage());
    http_response_code(500);
    echo '{"ok":false}';
}
