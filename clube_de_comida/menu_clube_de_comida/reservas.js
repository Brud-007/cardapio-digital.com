/* Envia a reserva para o backend (/api/reservas). Resolve sempre, nunca rejeita.
   Devolve {ok, id} em sucesso, {ok:false, error} se o servidor recusou,
   ou {ok:false, network:true} se o backend não estiver disponível. */
window.enviarReserva = function (form, origem) {
  if (window.pedirNotificacoes) window.pedirNotificacoes();
  const fd = new FormData(form);
  const body = {
    nome: fd.get('nome') || '',
    telefone: (function () {
      const ti = form.elements['telefone'] || form.elements['tel'];
      const v = ti ? window.telefoneValido(ti) : { ok: false };
      return v.ok ? v.e164 : (ti ? ti.value : '');
    })(),
    data: fd.get('data') || '',
    hora: fd.get('hora') || '',
    pessoas: fd.get('pessoas') || '',
    mensagem: fd.get('msg') || '',
    origem: origem
  };
  return fetch('../api/reservas.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  }).then(function (res) {
    return res.text().then(function (texto) {
      let j;
      try { j = JSON.parse(texto); } catch (e) {
        console.error('Resposta inválida de api/reservas.php', res.status, texto);
        return { ok: false, error: 'Não foi possível enviar o pedido (erro ' + res.status + ' no servidor). Liga para +244 924 381 534.' };
      }
      j.ok = res.ok && j.ok !== false;
      if (j.ok && window.guardarPedido) window.guardarPedido(j.token);
      return j;
    });
  }).catch(function (e) {
    console.error(e);
    return { ok: false, error: 'Sem ligação ao servidor. Confirma que o Apache está ligado e abre o site por http://localhost/clube_de_comida/.' };
  });
};

/* ---- Telefone internacional: país + indicativo + validação por país ---- */
/* [código, nome, indicativo, mín. dígitos, máx. dígitos, remove 0 inicial?, exemplo, 1.º dígito permitido] */
window.PAISES = [
  ['AO', 'Angola', '244', 9, 9, false, '923 456 789', /^[29]/],
  ['PT', 'Portugal', '351', 9, 9, false, '912 345 678'],
  ['BR', 'Brasil', '55', 10, 11, true, '11 91234 5678'],
  ['MZ', 'Moçambique', '258', 8, 9, false, '84 123 4567'],
  ['CV', 'Cabo Verde', '238', 7, 7, false, '991 23 45'],
  ['ST', 'São Tomé e Príncipe', '239', 7, 7, false, '981 2345'],
  ['GW', 'Guiné-Bissau', '245', 7, 9, false, '955 123 456'],
  ['TL', 'Timor-Leste', '670', 7, 8, false, '7721 2345'],
  ['ZA', 'África do Sul', '27', 9, 9, true, '71 123 4567'],
  ['DE', 'Alemanha', '49', 10, 11, true, '151 2345 6789'],
  ['AU', 'Austrália', '61', 9, 9, true, '412 345 678'],
  ['BE', 'Bélgica', '32', 8, 9, true, '470 12 34 56'],
  ['BW', 'Botsuana', '267', 7, 8, false, '71 123 456'],
  ['CN', 'China', '86', 11, 11, false, '131 2345 6789'],
  ['CG', 'Congo', '242', 9, 9, false, '06 123 4567'],
  ['CD', 'Congo (RDC)', '243', 9, 9, true, '991 234 567'],
  ['AE', 'Emirados Árabes Unidos', '971', 9, 9, true, '50 123 4567'],
  ['ES', 'Espanha', '34', 9, 9, false, '612 345 678'],
  ['US', 'EUA / Canadá', '1', 10, 10, false, '415 555 2671'],
  ['FR', 'França', '33', 9, 9, true, '6 12 34 56 78'],
  ['GH', 'Gana', '233', 9, 9, true, '24 123 4567'],
  ['IN', 'Índia', '91', 10, 10, true, '98765 43210'],
  ['IE', 'Irlanda', '353', 8, 9, true, '85 123 4567'],
  ['IT', 'Itália', '39', 9, 10, false, '312 345 6789'],
  ['JP', 'Japão', '81', 10, 10, true, '90 1234 5678'],
  ['KE', 'Quénia', '254', 9, 9, true, '712 345 678'],
  ['LU', 'Luxemburgo', '352', 8, 9, false, '628 123 456'],
  ['MA', 'Marrocos', '212', 9, 9, true, '612 345 678'],
  ['NG', 'Nigéria', '234', 10, 10, true, '802 123 4567'],
  ['NL', 'Países Baixos', '31', 9, 9, true, '6 12345678'],
  ['GB', 'Reino Unido', '44', 10, 10, true, '7400 123456'],
  ['RU', 'Rússia', '7', 10, 10, false, '912 345 67 89'],
  ['SN', 'Senegal', '221', 9, 9, false, '77 123 45 67'],
  ['CH', 'Suíça', '41', 9, 9, true, '78 123 45 67'],
  ['TZ', 'Tanzânia', '255', 9, 9, true, '621 234 567'],
  ['TR', 'Turquia', '90', 10, 10, true, '501 234 56 78'],
  ['ZM', 'Zâmbia', '260', 9, 9, true, '95 123 4567'],
  ['ZW', 'Zimbabué', '263', 9, 10, true, '71 234 5678'],
  ['XX', 'Outro país (escreve +indicativo)', '', 8, 15, false, '+49 151 2345 6789']
];

window.paisPorCodigo = function (c) { return window.PAISES.find(function (p) { return p[0] === c; }); };

window.paisPorIndicativo = function (digitos) {
  let melhor = null;
  window.PAISES.forEach(function (p) {
    if (p[2] && digitos.indexOf(p[2]) === 0 && (!melhor || p[2].length > melhor[2].length)) melhor = p;
  });
  return melhor;
};

/* Lê o campo de telefone e o país escolhido. Devolve {ok, e164, erro}. */
window.telefoneValido = function (input) {
  const sel = input._paisSel;
  let raw = String(input.value || '').trim();
  let d = raw.replace(/[^\d+]/g, '');
  let pais = sel ? window.paisPorCodigo(sel.value) : window.paisPorCodigo('AO');
  let nacional;
  const internacional = d.charAt(0) === '+' || d.indexOf('00') === 0;
  if (internacional) {
    const todos = d.replace(/^\+|^00/, '').replace(/\D/g, '');
    const achado = window.paisPorIndicativo(todos);
    if (!achado) return { ok: false, erro: 'Indicativo do país não reconhecido. Escolhe o país na lista.' };
    pais = achado;
    if (sel) sel.value = achado[0];
    nacional = todos.slice(achado[2].length);
  } else {
    nacional = d.replace(/\D/g, '');
  }
  if (!pais[2]) {   // "Outro país": tem de vir com +indicativo
    const total = nacional.length;
    if (!internacional) return { ok: false, erro: 'Para "Outro país", escreve o número completo começando por + e o indicativo (ex.: +49 151 2345 6789).' };
    return total >= 8 && total <= 15
      ? { ok: true, e164: '+' + d.replace(/^\+|^00/, '').replace(/\D/g, '') }
      : { ok: false, erro: 'Número internacional inválido (entre 8 e 15 dígitos com o indicativo).' };
  }
  if (pais[5] && nacional.charAt(0) === '0') nacional = nacional.slice(1);
  const len = pais[3] === pais[4] ? pais[3] + ' dígitos' : pais[3] + ' a ' + pais[4] + ' dígitos';
  if (nacional.length < pais[3] || nacional.length > pais[4] || (pais[7] && !pais[7].test(nacional)))
    return { ok: false, erro: 'Número de ' + pais[1] + ' inválido: deve ter ' + len + ' (sem o indicativo +' + pais[2] + '). Exemplo: ' + pais[6] + '.' };
  return { ok: true, e164: '+' + pais[2] + nacional, nacional: nacional, pais: pais };
};

/* Junta ao campo de telefone uma lista de países e acerta o exemplo/placeholder. */
window.iniciarTelefone = function (input) {
  if (input._paisSel) return;
  const sel = document.createElement('select');
  sel.setAttribute('aria-label', 'País do telefone');
  sel.className = 'rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface px-gutter-sm py-2.5 font-body text-body-md focus:border-light-primary focus:ring-light-primary w-32 sm:w-44 shrink-0';
  window.PAISES.forEach(function (p) {
    const o = document.createElement('option');
    o.value = p[0];
    o.textContent = p[2] ? p[1] + ' (+' + p[2] + ')' : p[1];
    sel.appendChild(o);
  });
  sel.value = 'AO';
  const wrap = document.createElement('div');
  wrap.className = 'flex gap-gutter-xs';
  input.parentNode.insertBefore(wrap, input);
  wrap.appendChild(sel);
  wrap.appendChild(input);
  // o telefone precisa de uma linha inteira: nome e telefone ficam um por baixo do outro
  const grelha = wrap.parentNode.parentNode;
  if (grelha && grelha.classList.contains('grid')) grelha.style.gridTemplateColumns = 'minmax(0, 1fr)';
  input.classList.add('flex-1', 'min-w-0');
  input.setAttribute('inputmode', 'tel');
  input._paisSel = sel;
  function exemplo() { input.placeholder = window.paisPorCodigo(sel.value)[6]; }
  function normalizar() {   // ao sair do campo: tira o +indicativo e agrupa os dígitos
    const v = window.telefoneValido(input);
    if (v.ok && v.nacional) {
      const g = v.nacional.replace(/(\d{3})(?=\d)/g, '$1 ');
      input.value = g;
    }
  }
  sel.addEventListener('change', exemplo);
  input.addEventListener('blur', normalizar);
  exemplo();
};

(function () {
  function init() { document.querySelectorAll('input[type="tel"]').forEach(window.iniciarTelefone); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
