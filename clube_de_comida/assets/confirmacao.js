/* Vigia os pedidos deste navegador e, quando o admin confirma, avisa o cliente e mostra o código QR. */
(function () {
  const CHAVE = 'clube_pedidos';
  const INTERVALO = 10000;
  let memoria = [];          // usado se o navegador bloquear o localStorage
  let caixa = null;
  let aVerificar = false;
  const fechados = {};

  function ler() {
    try { return JSON.parse(localStorage.getItem(CHAVE)) || []; } catch (e) { return memoria; }
  }
  function gravar(l) {
    memoria = l;
    try { localStorage.setItem(CHAVE, JSON.stringify(l)); } catch (e) {}
  }

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').catch(function () {});

  /* Tem de ser chamado durante o clique em "enviar". */
  window.pedirNotificacoes = function () {
    if ('Notification' in window && Notification.permission === 'default') {
      try { Notification.requestPermission(); } catch (e) {}
    }
  };

  window.guardarPedido = function (token) {
    if (!token) return;
    gravar(ler().concat([{ token: token, avisado: '' }]));
    verificar();
  };

  function notificar(titulo, texto, tag) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const op = { body: texto, tag: tag, requireInteraction: true };
    function simples() { try { new Notification(titulo, op); } catch (e) {} }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration('../').then(function (reg) {
        if (reg && reg.active) reg.showNotification(titulo, op).catch(simples); else simples();
      }).catch(simples);
    } else simples();
  }

  function desenharQR(p) {
    const qr = qrcode(0, 'M');
    qr.addData(String(p.codigo));
    qr.make();
    const c = document.createElement('canvas');
    c.width = 480; c.height = 640;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#1f3d2b'; x.textAlign = 'center';
    x.font = 'bold 30px system-ui, sans-serif';
    x.fillText('clube de comida', 240, 55);
    const n = qr.getModuleCount();
    const m = Math.floor(360 / n);
    const ini = (480 - n * m) / 2;
    x.fillStyle = '#000';
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++)
      if (qr.isDark(i, j)) x.fillRect(ini + j * m, 100 + i * m, m, m);
    x.font = 'bold 40px ui-monospace, monospace';
    x.fillText(p.codigo, 240, 515);
    x.font = '22px system-ui, sans-serif';
    x.fillText('Pedido n.º ' + p.id + ' — ' + p.nome, 240, 560, 440);
    x.fillText(p.data + ' às ' + p.hora + ' · ' + p.pessoas + ' pessoa(s)', 240, 595, 440);
    return c;
  }

  function botao(texto, cheio, acao) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = texto;
    b.style.cssText = 'font:600 14px system-ui,sans-serif;padding:9px 16px;border-radius:99px;cursor:pointer;border:1px solid #1f3d2b;'
      + (cheio ? 'background:#1f3d2b;color:#fff' : 'background:#fff;color:#1f3d2b');
    b.addEventListener('click', acao);
    return b;
  }

  function mostrar(confirmados) {
    const assinatura = confirmados.map(function (p) { return p.token + p.codigo + p.data + p.hora + (fechados[p.token] ? 'f' : ''); }).join();
    if (caixa && caixa.dataset.assinatura === assinatura) return;
    if (caixa) caixa.remove();
    caixa = null;
    if (!confirmados.length) return;
    caixa = document.createElement('div');
    caixa.dataset.assinatura = assinatura;
    caixa.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2147483000;max-height:90vh;overflow:auto;display:flex;flex-direction:column;gap:8px;align-items:flex-end';
    confirmados.forEach(function (p) {
      if (fechados[p.token]) {
        caixa.appendChild(botao('Ver o meu código QR (pedido n.º ' + p.id + ')', true, function () {
          delete fechados[p.token]; mostrar(confirmados);
        }));
        return;
      }
      const cartao = document.createElement('div');
      cartao.setAttribute('role', 'status');
      cartao.style.cssText = 'background:#fff;color:#1d2a1f;border:2px solid #1f3d2b;border-radius:14px;padding:12px;width:min(280px,85vw);box-shadow:0 6px 24px #0004;text-align:center;font:600 15px system-ui,sans-serif';
      cartao.textContent = 'Pedido confirmado! Mostra este QR à chegada.';
      const canvas = desenharQR(p);
      canvas.style.cssText = 'width:100%;height:auto;margin:8px 0';
      const acoes = document.createElement('div');
      acoes.style.cssText = 'display:flex;gap:8px;justify-content:center';
      acoes.appendChild(botao('Guardar código', true, function () {
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = 'confirmacao-pedido-' + p.id + '.png';
        document.body.appendChild(a); a.click(); a.remove();
      }));
      acoes.appendChild(botao('Fechar', false, function () { fechados[p.token] = true; mostrar(confirmados); }));
      cartao.appendChild(canvas);
      cartao.appendChild(acoes);
      caixa.appendChild(cartao);
    });
    document.body.appendChild(caixa);
  }

  function verificar() {
    const lista = ler();
    if (!lista.length) { mostrar([]); return; }
    if (aVerificar) return;
    aVerificar = true;
    fetch('../api/estado.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tokens: lista.slice(-20).map(function (x) { return x.token; }) })
    }).then(function (res) { return res.json(); }).then(function (j) {
      if (!j.ok) return;
      let atual = ler();                       // relê: outro separador pode ter alterado
      const confirmados = [];
      j.pedidos.forEach(function (p) {
        const meu = atual.find(function (x) { return x.token === p.token; });
        if (!meu) return;
        if (p.estado === 'removida') { atual = atual.filter(function (x) { return x !== meu; }); return; }
        const marca = p.estado === 'confirmada' ? p.codigo : p.estado;
        if (p.estado === 'confirmada') {
          confirmados.push(p);
          if (meu.avisado !== marca) notificar('Pedido confirmado', 'Pedido n.º ' + p.id + ' para ' + p.data + ' às ' + p.hora + '. Toca para ver o código QR.', p.token);
        } else if (p.estado === 'cancelada' && meu.avisado !== marca) {
          notificar('Pedido cancelado', 'O pedido n.º ' + p.id + ' para ' + p.data + ' às ' + p.hora + ' foi cancelado.', p.token);
        }
        meu.avisado = marca;
      });
      gravar(atual);
      mostrar(confirmados);
    }).catch(function () {}).then(function () { aVerificar = false; });
  }

  setInterval(verificar, INTERVALO);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) verificar(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', verificar); else verificar();
})();
