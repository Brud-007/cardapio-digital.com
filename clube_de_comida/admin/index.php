<?php
declare(strict_types=1);
require __DIR__ . '/../api/lib.php';

session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'path' => '/']);
session_start();
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

$c = cfg();
$ESTADOS = ['pendente', 'confirmada', 'cancelada'];
if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));

function csrf_ok(): bool {
    return isset($_POST['csrf']) && hash_equals($_SESSION['csrf'], (string)$_POST['csrf']);
}

// ---- login / logout
$erroLogin = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['acao'] ?? '') === 'login') {
    if (csrf_ok() && hash_equals((string)$c['admin_password'], (string)($_POST['password'] ?? ''))) {
        session_regenerate_id(true);
        $_SESSION['admin'] = true;
        header('Location: index.php'); exit;
    }
    sleep(1);
    $erroLogin = 'Palavra-passe incorreta.';
}
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['acao'] ?? '') === 'logout' && csrf_ok()) {
    $_SESSION = []; session_destroy();
    header('Location: index.php'); exit;
}

if (empty($_SESSION['admin'])): ?>
<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Entrar — clube de comida</title>
<style>body{font:16px system-ui,sans-serif;background:#f7f3e8;display:grid;place-items:center;min-height:100vh;margin:0}
form{background:#fff;padding:28px;border-radius:12px;box-shadow:0 2px 12px #0002;display:flex;flex-direction:column;gap:12px;width:min(320px,90vw)}
h1{font-size:20px;margin:0;color:#1f3d2b}input,button{font:inherit;padding:10px;border-radius:8px;border:1px solid #9aa89d}
button{background:#1f3d2b;color:#fff;border:0;cursor:pointer}.e{color:#b3261e;margin:0}</style></head><body>
<form method="post"><h1>Reservas — clube de comida</h1>
<?php if ($erroLogin): ?><p class="e"><?= h($erroLogin) ?></p><?php endif; ?>
<input type="hidden" name="acao" value="login"><input type="hidden" name="csrf" value="<?= h($_SESSION['csrf']) ?>">
<input type="password" name="password" placeholder="Palavra-passe" autofocus required><button>Entrar</button></form></body></html>
<?php exit; endif;

$pdo = db();
remover_expiradas($pdo);
$aviso = $_SESSION['aviso'] ?? '';
unset($_SESSION['aviso']);

// ---- o cliente apresentou o código: confirma a chegada e remove o pedido
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['acao'] ?? '') === 'validar') {
    if (!csrf_ok()) { http_response_code(400); exit('Pedido inválido.'); }
    $q = $pdo->prepare("DELETE FROM reservas WHERE id = ? AND codigo = ? AND estado = 'confirmada'");
    $q->execute([(int)($_POST['id'] ?? 0), (string)($_POST['codigo'] ?? '')]);
    $_SESSION['aviso'] = $q->rowCount() ? 'Chegada confirmada. O pedido foi removido.' : 'Esse pedido já não existe.';
    header('Location: index.php'); exit;
}

// ---- mudar estado
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['acao'] ?? '') === 'estado') {
    $estado = (string)($_POST['estado'] ?? '');
    $id = (int)($_POST['id'] ?? 0);
    if (!csrf_ok() || !in_array($estado, $ESTADOS, true)) { http_response_code(400); exit('Pedido inválido.'); }
    $filtros = array_filter(['estado' => $_POST['f_estado'] ?? '', 'data' => $_POST['f_data'] ?? '']);
    if ($estado === 'confirmada') {
        // ao confirmar gera o código de 6 dígitos (mantém o mesmo se já existir)
        $q = $pdo->prepare('SELECT codigo, `data`, hora FROM reservas WHERE id = ?');
        $q->execute([$id]);
        $linha = $q->fetch();
        if (!$linha) { http_response_code(404); exit('Reserva não encontrada.'); }
        if (expirada($linha)) {
            $_SESSION['aviso'] = 'Não é possível confirmar: a hora deste pedido já passou há mais de ' . $c['minutos_tolerancia'] . ' minutos.';
            header('Location: index.php'); exit;
        }
        $codigo = $linha['codigo'] ?: gerar_codigo($pdo);
        $pdo->prepare('UPDATE reservas SET estado = ?, codigo = ? WHERE id = ?')->execute([$estado, $codigo, $id]);
        $_SESSION['aviso'] = 'Pedido confirmado. O cliente recebe a notificação com o código QR no navegador.';
    } else {
        $pdo->prepare('UPDATE reservas SET estado = ?, codigo = NULL WHERE id = ?')->execute([$estado, $id]);
    }
    header('Location: index.php' . ($filtros ? '?' . http_build_query($filtros) : '')); exit;
}

// ---- consulta com filtros
$fEstado = in_array($_GET['estado'] ?? '', $ESTADOS, true) ? $_GET['estado'] : '';
$fData = preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['data'] ?? '') ? $_GET['data'] : '';
$fCodigo = preg_match('/^\d{6}$/', $_GET['codigo'] ?? '') ? $_GET['codigo'] : '';
$sql = 'SELECT * FROM reservas WHERE 1=1'; $p = [];
if ($fCodigo) { $sql .= ' AND codigo = ?'; $p[] = $fCodigo; }
if ($fEstado) { $sql .= ' AND estado = ?'; $p[] = $fEstado; }
if ($fData) { $sql .= ' AND `data` = ?'; $p[] = $fData; }
$sql .= ' ORDER BY `data`, hora, id';
$q = $pdo->prepare($sql); $q->execute($p); $rows = $q->fetchAll();

// ---- exportar CSV
if (isset($_GET['export'])) {
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename=reservas.csv');
    $out = fopen('php://output', 'w'); fwrite($out, "\xEF\xBB\xBF");   // BOM para o Excel ler os acentos
    $seguro = fn($v) => preg_match('/^[=+\-@\t\r]/', (string)$v) ? "'" . $v : $v;
    fputcsv($out, ['id', 'criado_em', 'data', 'hora', 'pessoas', 'nome', 'telefone', 'mensagem', 'origem', 'estado', 'codigo']);
    foreach ($rows as $r) fputcsv($out, [$r['id'], $r['criado_em'], $r['data'], $r['hora'], $r['pessoas'], $seguro($r['nome']), $r['telefone'], $seguro($r['mensagem']), $r['origem'], $r['estado'], $r['codigo']]);
    exit;
}
$achado = null;
if ($fCodigo) {
    $q = $pdo->prepare("SELECT * FROM reservas WHERE codigo = ? AND estado = 'confirmada'");
    $q->execute([$fCodigo]);
    $achado = $q->fetch() ?: null;
    if (!$achado) $aviso = 'Código não encontrado: inválido, já utilizado ou expirado.';
}
$acoes = ['confirmada' => 'Confirmar', 'cancelada' => 'Cancelar', 'pendente' => 'Repor'];
?>
<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Reservas — clube de comida</title>
<style>
body{font:15px/1.4 system-ui,sans-serif;margin:0;background:#f7f3e8;color:#1d2a1f}
header{background:#1f3d2b;color:#fff;padding:16px 24px;display:flex;gap:16px;align-items:center;flex-wrap:wrap}
header h1{font-size:18px;margin:0;flex:1}main{padding:24px;max-width:1200px;margin:auto;overflow-x:auto}
.f{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px}select,input,button{font:inherit;padding:6px 10px;border:1px solid #9aa89d;border-radius:6px;background:#fff}
button{cursor:pointer}a{color:inherit}.aviso{background:#fde9b8;padding:10px 24px}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:8px;overflow:hidden}
th,td{text-align:left;padding:10px 12px;border-bottom:1px solid #e3e0d3;vertical-align:top}
th{background:#ece7d6;font-size:12px;text-transform:uppercase;letter-spacing:.04em}
.b{display:inline-block;padding:2px 10px;border-radius:99px;font-size:12px}.pendente{background:#fde9b8}.confirmada{background:#cfe8d3}.cancelada{background:#f3cfcf}
td form{display:inline}.ok{background:#cfe8d3;border:1px solid #7fb98a;padding:14px 24px;display:flex;gap:16px;align-items:center;flex-wrap:wrap}.ok a.btn{background:#1f3d2b;color:#fff;text-decoration:none;padding:8px 16px;border-radius:99px}.cod{font:600 15px ui-monospace,monospace;letter-spacing:.12em}.msg{max-width:280px;white-space:pre-wrap}
@media (max-width:700px){
main{padding:12px;overflow:visible}header{padding:12px}
.f>*{flex:1 1 100%;box-sizing:border-box;text-align:center}
table,tbody,tr,td{display:block;width:auto}thead{display:none}table{background:none}
tr{background:#fff;border-radius:12px;box-shadow:0 1px 6px #0002;margin-bottom:12px;padding:6px 0}
td{display:flex;gap:12px;justify-content:space-between;text-align:right;padding:6px 14px;border:0;overflow-wrap:anywhere}
td[data-l]::before{content:attr(data-l);font-weight:600;font-size:12px;text-transform:uppercase;color:#56665a;text-align:left}
td:empty{display:none}.msg{max-width:none}
td.acoes{justify-content:stretch;border-top:1px solid #e3e0d3;padding-top:10px}
td.acoes form{flex:1}td.acoes button{width:100%;min-height:44px}
}
</style></head><body>
<?php if ($c['admin_password'] === 'admin123'): ?><div class="aviso">⚠ Ainda estás a usar a palavra-passe por defeito. Muda-a em <code>api/config.php</code>.</div><?php endif; ?>
<header><h1>Reservas — clube de comida</h1><span><?= count($rows) ?> resultado(s)</span>
<a href="?export=1&estado=<?= h($fEstado) ?>&data=<?= h($fData) ?>">Exportar CSV</a>
<form method="post" style="margin:0"><input type="hidden" name="acao" value="logout"><input type="hidden" name="csrf" value="<?= h($_SESSION['csrf']) ?>"><button>Sair</button></form></header>
<?php if ($aviso): ?><div class="aviso" role="status"><?= h($aviso) ?></div><?php endif; ?>
<?php if ($achado): ?><div class="ok"><span>Pedido n.º <?= (int)$achado['id'] ?> de <b><?= h($achado['nome']) ?></b> — <?= h(date('d/m/Y', strtotime($achado['data']))) ?> às <?= h($achado['hora']) ?>, <?= h($achado['pessoas']) ?> pessoa(s).<?php if ($achado['data'] !== date('Y-m-d')): ?> <b>Atenção: não é para hoje.</b><?php endif; ?></span>
<form method="post"><input type="hidden" name="acao" value="validar"><input type="hidden" name="csrf" value="<?= h($_SESSION['csrf']) ?>"><input type="hidden" name="id" value="<?= (int)$achado['id'] ?>"><input type="hidden" name="codigo" value="<?= h($achado['codigo']) ?>"><button>Confirmar chegada e remover</button></form></div><?php endif; ?>
<main>
<form class="f" method="get"><select name="estado"><option value="">Todos os estados</option>
<?php foreach ($ESTADOS as $e): ?><option value="<?= h($e) ?>" <?= $e === $fEstado ? 'selected' : '' ?>><?= h(ucfirst($e)) ?></option><?php endforeach; ?></select>
<input type="date" name="data" value="<?= h($fData) ?>"><input name="codigo" value="<?= h($fCodigo) ?>" placeholder="Código (6 dígitos)" inputmode="numeric" maxlength="6" pattern="\d{6}" size="14"><button>Filtrar</button><button type="button" id="ler-qr">Ler QR com a câmara</button><a href="index.php" style="align-self:center">Limpar</a></form>
<video id="camara" playsinline muted hidden style="max-width:320px;width:100%;margin-bottom:16px"></video>
<table><thead><tr><th>#</th><th>Data / hora</th><th>Pessoas</th><th>Nome</th><th>Telefone</th><th>Mensagem</th><th>Estado</th><th>Código</th><th>Ações</th></tr></thead><tbody>
<?php foreach ($rows as $r): ?><tr>
<td data-l="Pedido"><?= (int)$r['id'] ?></td><td data-l="Data / hora"><span><b><?= h($r['data']) ?></b><br><?= h($r['hora']) ?></span></td><td data-l="Pessoas"><?= h($r['pessoas']) ?></td><td data-l="Nome"><?= h($r['nome']) ?></td>
<td data-l="Telefone"><a href="tel:<?= h($r['telefone']) ?>"><?= h($r['telefone']) ?></a></td>
<td class="msg" data-l="Mensagem"><?= h($r['mensagem']) ?></td><td data-l="Estado"><span><span class="b <?= h($r['estado']) ?>"><?= h($r['estado']) ?></span><br><small><?= h($r['criado_em']) ?></small></span></td>
<td class="cod" data-l="Código"><?= h($r['codigo'] ?? '') ?></td>
<td class="acoes"><?php foreach ($acoes as $e => $rotulo): if ($e === $r['estado']) continue; ?>
<form method="post"><input type="hidden" name="acao" value="estado"><input type="hidden" name="csrf" value="<?= h($_SESSION['csrf']) ?>">
<input type="hidden" name="id" value="<?= (int)$r['id'] ?>"><input type="hidden" name="estado" value="<?= h($e) ?>">
<input type="hidden" name="f_estado" value="<?= h($fEstado) ?>"><input type="hidden" name="f_data" value="<?= h($fData) ?>"><button><?= h($rotulo) ?></button></form>
<?php endforeach; ?></td></tr>
<?php endforeach; if (!$rows): ?><tr><td colspan="9">Ainda não há reservas.</td></tr><?php endif; ?>
</tbody></table></main>
<script src="../assets/jsQR.js"></script>
<script>
(function () {
  const botao = document.getElementById('ler-qr'), video = document.getElementById('camara');
  const canvas = document.createElement('canvas'), x = canvas.getContext('2d', { willReadFrequently: true });
  let stream = null, volta = 0;
  function parar() {
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    stream = null; video.hidden = true; botao.textContent = 'Ler QR com a câmara';
  }
  function ler() {
    if (!stream) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      // alterna a resolução: o leitor falha com certos tamanhos do código na imagem
      const largura = [640, 480, 360, 240][volta++ % 4];
      canvas.width = largura; canvas.height = Math.round(largura * video.videoHeight / video.videoWidth);
      x.drawImage(video, 0, 0, canvas.width, canvas.height);
      const r = jsQR(x.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
      if (r && /^\d{6}$/.test(r.data)) { parar(); location.href = 'index.php?codigo=' + r.data; return; }
    }
    requestAnimationFrame(ler);
  }
  botao.addEventListener('click', function () {
    if (stream) return parar();
    if (!navigator.mediaDevices) return alert('A câmara só funciona em http://localhost ou com HTTPS.');
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (s) {
      stream = s; video.srcObject = s; video.hidden = false; botao.textContent = 'Parar câmara';
      video.play(); ler();
    }).catch(function () { alert('Não foi possível abrir a câmara. Escreve o código à mão.'); });
  });
})();
</script>
</body></html>
