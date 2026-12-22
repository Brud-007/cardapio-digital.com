<?php
declare(strict_types=1);

// Alternativas simples caso o servidor não tenha a extensão mbstring
if (!function_exists('mb_strlen')) {
    function mb_strlen(string $s): int { return preg_match_all('/./su', $s); }
}
if (!function_exists('mb_substr')) {
    function mb_substr(string $s, int $start, ?int $len = null): string {
        preg_match_all('/./su', $s, $m);
        return implode('', array_slice($m[0], $start, $len));
    }
}

function cfg(): array {
    static $c = null;
    if ($c === null) {
        // valores por defeito para um config.php de uma versão anterior
        $c = (require __DIR__ . '/config.php') + ['minutos_tolerancia' => 30];
        date_default_timezone_set($c['timezone']);
    }
    return $c;
}

function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    $c = cfg();
    $opts = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];
    try {
        $pdo = new PDO("mysql:host={$c['db_host']};dbname={$c['db_name']};charset=utf8mb4", $c['db_user'], $c['db_pass'], $opts);
    } catch (PDOException $e) {
        if ((int)$e->getCode() !== 1049) throw $e;       // 1049 = a base de dados ainda não existe
        $tmp = new PDO("mysql:host={$c['db_host']};charset=utf8mb4", $c['db_user'], $c['db_pass'], $opts);
        $tmp->exec('CREATE DATABASE IF NOT EXISTS `' . str_replace('`', '', $c['db_name']) . '` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
        $pdo = new PDO("mysql:host={$c['db_host']};dbname={$c['db_name']};charset=utf8mb4", $c['db_user'], $c['db_pass'], $opts);
    }
    $pdo->exec("CREATE TABLE IF NOT EXISTS reservas (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        criado_em DATETIME NOT NULL,
        nome VARCHAR(100) NOT NULL,
        telefone VARCHAR(30) NOT NULL,
        `data` DATE NOT NULL,
        hora VARCHAR(5) NOT NULL,
        pessoas VARCHAR(3) NOT NULL,
        mensagem TEXT NOT NULL,
        origem VARCHAR(20) NOT NULL DEFAULT '',
        estado VARCHAR(12) NOT NULL DEFAULT 'pendente',
        ip VARCHAR(45) NOT NULL DEFAULT '',
        INDEX idx_data_hora (`data`, hora),
        INDEX idx_ip (ip, criado_em)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS tentativas (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        ip VARCHAR(45) NOT NULL,
        criado_em DATETIME NOT NULL,
        INDEX idx_ip (ip, criado_em)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    // Bases de dados criadas antes: acrescenta a coluna do código de confirmação
    if (!$pdo->query("SHOW COLUMNS FROM reservas LIKE 'codigo'")->fetch()) {
        $pdo->exec('ALTER TABLE reservas ADD COLUMN codigo CHAR(6) NULL, ADD INDEX idx_codigo (codigo)');
    }
    if (!$pdo->query("SHOW COLUMNS FROM reservas LIKE 'token'")->fetch()) {
        $pdo->exec('ALTER TABLE reservas ADD COLUMN token CHAR(32) NULL, ADD INDEX idx_token (token)');
    }
    return $pdo;
}

function h(?string $s): string {
    return htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/** Valida os dados de uma reserva. Devolve [dados, erro]. */
function validar_reserva(array $d): array {
    $c = cfg();
    $nome = trim((string)($d['nome'] ?? ''));
    $tel = preg_replace('/[\s().\-]/', '', (string)($d['telefone'] ?? ''));
    $hora = trim((string)($d['hora'] ?? ''));
    $pessoas = trim((string)($d['pessoas'] ?? ''));
    $msg = trim((string)($d['mensagem'] ?? ''));
    $origem = mb_substr((string)($d['origem'] ?? ''), 0, 20);

    if (mb_strlen($nome) < 2 || mb_strlen($nome) > 100) return [null, 'Diz-nos o teu nome (mínimo 2 letras).'];
    if (!preg_match('/^\+[1-9]\d{7,14}$/', $tel))
        return [null, 'Escreve um telefone válido com o indicativo do país (ex.: +244923456789).'];

    $dia = DateTime::createFromFormat('!Y-m-d', (string)($d['data'] ?? ''));
    $errs = DateTime::getLastErrors();
    if (!$dia || ($errs && ($errs['warning_count'] || $errs['error_count']))) return [null, 'Escolhe a data da reserva.'];
    $hoje = new DateTime('today');
    if ($dia < $hoje) return [null, 'A data da reserva já passou.'];
    if ($dia > (clone $hoje)->modify('+180 days')) return [null, 'Só aceitamos reservas até 6 meses à frente.'];
    if ($c['dia_encerrado'] && (int)$dia->format('N') === $c['dia_encerrado'])
        return [null, 'Às segundas-feiras estamos encerrados. Escolhe uma data de terça a domingo.'];
    if (!in_array($hora, $c['horas'], true)) return [null, 'Escolhe uma hora válida.'];
    if (in_array($hora, $c['horas_lotadas'], true))
        return [null, "As mesas para as $hora já estão completas. Escolhe outra hora disponível (ex.: 19:00 ou 21:00)."];
    if (!in_array($pessoas, $c['pessoas'], true)) return [null, 'Escolhe o número de pessoas.'];
    if ($pessoas === '8+' && $hora === '13:30')
        return [null, 'Para grupos de 8+ pessoas, o turno das 13:30 está indisponível. Experimenta as 12:30 ou 19:00.'];
    if (mb_strlen($msg) > 1000) return [null, 'A mensagem é demasiado longa (máximo 1000 caracteres).'];

    return [['nome' => $nome, 'telefone' => $tel, 'data' => $dia->format('Y-m-d'), 'hora' => $hora,
             'pessoas' => $pessoas, 'mensagem' => $msg, 'origem' => $origem], null];
}


/** Código de 6 dígitos que ainda não está em uso. */
function gerar_codigo(PDO $pdo): string {
    for ($i = 0; $i < 50; $i++) {
        $c = (string)random_int(100000, 999999);
        $q = $pdo->prepare('SELECT 1 FROM reservas WHERE codigo = ?');
        $q->execute([$c]);
        if (!$q->fetch()) return $c;
    }
    throw new RuntimeException('Não foi possível gerar um código único.');
}

/** Remove os pedidos confirmados cuja hora já passou há mais do que o prazo definido. */
function remover_expiradas(PDO $pdo): void {
    $limite = date('Y-m-d H:i:s', time() - 60 * cfg()['minutos_tolerancia']);
    $pdo->prepare("DELETE FROM reservas WHERE estado = 'confirmada' AND TIMESTAMP(`data`, CONCAT(hora, ':00')) <= ?")
        ->execute([$limite]);
}

function expirada(array $r): bool {
    return strtotime($r['data'] . ' ' . $r['hora']) <= time() - 60 * cfg()['minutos_tolerancia'];
}
