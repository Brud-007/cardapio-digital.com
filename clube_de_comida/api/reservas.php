<?php
declare(strict_types=1);
ini_set('display_errors', '0');   // avisos vão para o registo, nunca para a resposta
require __DIR__ . '/lib.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function resposta(int $status, array $body): never {
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    resposta(405, ['ok' => false, 'error' => 'Método não permitido.']);
}

$raw = file_get_contents('php://input', false, null, 0, 16 * 1024 + 1);
if ($raw === false || strlen($raw) > 16 * 1024) resposta(413, ['ok' => false, 'error' => 'Pedido demasiado grande.']);
$d = json_decode($raw, true);
if (!is_array($d)) resposta(400, ['ok' => false, 'error' => 'Pedido inválido.']);
if (!empty($d['website'])) resposta(200, ['ok' => true, 'id' => 0]);   // campo-armadilha para robôs

try {
    $pdo = db();
    remover_expiradas($pdo);
    $ip = substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 45);
    $agora = date('Y-m-d H:i:s');
    $limite = date('Y-m-d H:i:s', time() - 600);

    // limites por IP (10 minutos): 30 tentativas e 5 reservas guardadas
    $pdo->prepare('DELETE FROM tentativas WHERE criado_em < ?')->execute([$limite]);
    $q = $pdo->prepare('SELECT COUNT(*) FROM tentativas WHERE ip = ? AND criado_em >= ?');
    $q->execute([$ip, $limite]);
    $tentativas = (int)$q->fetchColumn();
    $q = $pdo->prepare('SELECT COUNT(*) FROM reservas WHERE ip = ? AND criado_em >= ?');
    $q->execute([$ip, $limite]);
    $guardadas = (int)$q->fetchColumn();
    if ($tentativas >= 30 || $guardadas >= 5)
        resposta(429, ['ok' => false, 'error' => 'Muitos pedidos seguidos. Tenta novamente daqui a alguns minutos.']);
    $pdo->prepare('INSERT INTO tentativas (ip, criado_em) VALUES (?, ?)')->execute([$ip, $agora]);

    [$r, $erro] = validar_reserva($d);
    if ($erro) resposta(400, ['ok' => false, 'error' => $erro]);

    $q = $pdo->prepare("SELECT id FROM reservas WHERE telefone = ? AND `data` = ? AND hora = ? AND estado <> 'cancelada'");
    $q->execute([$r['telefone'], $r['data'], $r['hora']]);
    if ($q->fetch()) resposta(409, ['ok' => false, 'error' => 'Já tens uma reserva para esta data e hora. Vamos confirmá-la contigo.']);

    $token = bin2hex(random_bytes(16));
    $pdo->prepare('INSERT INTO reservas (criado_em, nome, telefone, `data`, hora, pessoas, mensagem, origem, ip, token) VALUES (?,?,?,?,?,?,?,?,?,?)')
        ->execute([$agora, $r['nome'], $r['telefone'], $r['data'], $r['hora'], $r['pessoas'], $r['mensagem'], $r['origem'], $ip, $token]);
    resposta(201, ['ok' => true, 'id' => (int)$pdo->lastInsertId(), 'token' => $token]);
} catch (Throwable $e) {
    error_log('clube_de_comida: ' . $e->getMessage());
    resposta(500, ['ok' => false, 'error' => 'Erro no servidor. Tenta novamente ou liga para +244 924 381 534.']);
}
