// =====================================================================
//  CONTROLE DE GASTOS - ADMINISTRADOR (v2)
//  App só do organizador: faz tudo o que o painel do script.google faz.
//  Entra com a senha do painel; o servidor devolve uma chave (token) que
//  fica neste aparelho. Os dados vêm sempre do servidor (precisa de internet).
//  v2: endereço próprio no GitHub (repositório "gastos-admin"), com o
//  config.js dele (o mesmo endereço do servidor do app das pessoas);
//  o 🐞 de pedido de correção ou melhoria; a bolinha branca em cima de
//  "Filtros" saiu; com uma janela aberta, a tela de trás não rola.
// =====================================================================
const VERSAO_ADMIN = '17';

// v17: os erros do próprio Administrador ficam anotados neste aparelho (só os 10 últimos) e vão junto com o próximo pedido do 🐞
const ErrosApp = (() => {
  const CHAVE = 'adm_erros';
  function lista() { try { const l = JSON.parse(localStorage.getItem(CHAVE) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function limpar() { try { localStorage.removeItem(CHAVE); } catch (e) { /* segue */ } }
  function anotar(onde, msg) {
    try {
      msg = String(msg || '').replace(/\s+/g, ' ').trim().slice(0, 400);
      if (!msg || /ResizeObserver|^Script error/.test(msg)) return; // avisos do navegador, sem importância
      const l = lista();
      const igual = l.find(x => x.msg === msg && x.onde === onde);
      if (igual) { igual.em = Date.now(); igual.n = (igual.n || 1) + 1; } else l.push({ em: Date.now(), onde: String(onde || '').slice(0, 120), msg, v: 'admin ' + VERSAO_ADMIN });
      localStorage.setItem(CHAVE, JSON.stringify(l.slice(-10)));
    } catch (e) { /* nunca atrapalha */ }
  }
  const lugar = (u, l, c) => String(u || '').split('/').pop().split('?')[0] + (l ? ':' + l + (c ? ':' + c : '') : '');
  window.addEventListener('error', (e) => { if (e && e.message) anotar(lugar(e.filename, e.lineno, e.colno), e.message); });
  window.addEventListener('unhandledrejection', (e) => {
    const r = e && e.reason;
    if (!r || r.name === 'AbortError' || /internet|servidor/i.test(r.message || '')) return; // sem internet não é erro do app
    const m = /([\w.-]+\.js)(?:\?[^:)]*)?:(\d+):(\d+)/.exec(String(r.stack || ''));
    anotar(m ? m[1] + ':' + m[2] + ':' + m[3] : 'promessa', r.message || r);
  });
  document.addEventListener('securitypolicyviolation', (e) => { // algo que a proteção da página (index.html) barrou
    if (!/^(chrome|moz|safari)?-?extension|^about/i.test(e.blockedURI || '')) anotar('protecao', (e.violatedDirective || '') + ' ' + String(e.blockedURI || '').slice(0, 120));
  });
  return { lista, limpar, anotar };
})();

// v24/v15: campos de valor e quantidade só aceitam números e uma vírgula ("." vira vírgula).
// Vale para todo <input data-num="N"> (N = casas depois da vírgula; 0 = só números).
(function () {
  function limpar(txt, casas, colado, podeNeg) {
    let s = String(txt == null ? '' : txt);
    const neg = podeNeg && /^\s*-/.test(s);
    if (colado) {
      s = s.replace(/[R$\s]/g, '');
      if (s.includes(',')) s = s.replace(/\./g, '');
      else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // "1.500" colado = mil e quinhentos
    }
    s = s.replace(/\./g, ',').replace(/[^\d,]/g, '');
    if (casas <= 0) s = s.replace(/,/g, '');
    const i = s.indexOf(',');
    if (i >= 0) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/,/g, '').slice(0, casas);
    return (neg ? '-' : '') + s;
  }
  function aplicar(el, colado) {
    const casas = Number(el.dataset.num || 0);
    const antes = el.value;
    // v17: o "–" num item do lançamento vira (ou desvira) desconto: o campo fica só com os números e avisa a linha
    const sinal = !!el.dataset.sinal && /[-\u2010-\u2015\u2212]/.test(antes);
    const podeNeg = !el.dataset.sinal && /^\s*-/.test(el.dataset.numAntes || ''); // um valor negativo que já existia (ex.: desconto) não perde o sinal
    const novo = limpar(antes, casas, colado, podeNeg);
    if (novo !== antes) {
      let pos = el.selectionStart == null ? antes.length : el.selectionStart;
      const vale = limpar(antes.slice(0, pos), casas, colado, podeNeg).length; // o cursor fica depois do mesmo número
      el.value = novo;
      try { pos = Math.min(vale, novo.length); el.setSelectionRange(pos, pos); } catch (e) { /* alguns tipos de campo */ }
    }
    el.dataset.numAntes = el.value;
    if (sinal) el.dispatchEvent(new CustomEvent('sinal', { bubbles: true, detail: { colado: !!colado } }));
  }
  document.addEventListener('focusin', (e) => { const el = e.target; if (el && el.matches && el.matches('input[data-num]')) el.dataset.numAntes = el.value; }, true);
  document.addEventListener('beforeinput', (e) => {
    const el = e.target;
    if (!el || !el.matches || !el.matches('input[data-num]')) return;
    if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop') el.dataset.numColado = '1';
  }, true);
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!el || !el.matches || !el.matches('input[data-num]')) return;
    const colado = el.dataset.numColado === '1' || e.inputType === 'insertFromPaste';
    delete el.dataset.numColado;
    aplicar(el, colado);
  }, true);
  window.SoNumeros = { limpar };
})();

(() => {
  'use strict';

  /** v12: áudio gravado sem a duração (webm do Chrome): o navegador descobre a duração e volta ao começo. */
  function consertarDuracao(el) {
    if (!el || el.dataset.dur) return;
    el.dataset.dur = '1';
    el.preload = 'metadata';
    const arrumar = () => {
      if (el.duration !== Infinity && !isNaN(el.duration)) return;
      const tocava = !el.paused;
      const volta = () => { el.removeEventListener('timeupdate', volta); el.currentTime = 0; if (tocava) el.play().catch(() => {}); };
      el.addEventListener('timeupdate', volta);
      try { el.currentTime = 1e101; } catch (e) { el.removeEventListener('timeupdate', volta); }
    };
    if (el.readyState >= 1) arrumar(); else el.addEventListener('loadedmetadata', arrumar, { once: true });
  }
  // qualquer <audio> que aparecer na tela passa pelo conserto
  new MutationObserver((ms) => ms.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType !== 1) return;
    if (n.tagName === 'AUDIO') consertarDuracao(n);
    else n.querySelectorAll && n.querySelectorAll('audio').forEach(consertarDuracao);
  }))).observe(document.documentElement, { childList: true, subtree: true });
  const $ = (id) => document.getElementById(id);

  // ------------------------------------------------------------------
  //  Utilidades
  // ------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function brl(v) {
    if (v == null || v === '' || !isFinite(Number(v))) return '—';
    return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  function brlUnit(v) {
    const n = Number(v);
    const tres = Math.abs(Math.round(n * 100) - n * 100) > 1e-6;
    return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: tres ? 3 : 2, maximumFractionDigits: tres ? 3 : 2 });
  }
  function hora(ms) { return new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function dataHora(ms) { return ms ? new Date(ms).toLocaleDateString('pt-BR') + ' ' + hora(ms) : '—'; }
  function dataDia(s) { if (!s) return '—'; const p = String(s).split('-'); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : esc(s); }
  function km(n) { return n == null || n === '' ? '' : Number(n).toLocaleString('pt-BR') + ' km'; }
  function chaveDia(ms) { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  const DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  function rotuloDia(ms) {
    const k = chaveDia(ms);
    if (k === chaveDia(Date.now())) return 'Hoje';
    if (k === chaveDia(Date.now() - 86400000)) return 'Ontem';
    const d = new Date(ms);
    return `${DIAS[d.getDay()]}, ${d.toLocaleDateString('pt-BR')}`;
  }
  function quandoCurto(ms) {
    if (!ms) return '—';
    const k = chaveDia(ms);
    if (k === chaveDia(Date.now())) return 'hoje, ' + hora(ms);
    if (k === chaveDia(Date.now() - 86400000)) return 'ontem, ' + hora(ms);
    return new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ', ' + hora(ms);
  }
  function zapTexto(n) {
    let d = String(n || '').replace(/\D/g, '');
    if (d.indexOf('55') === 0 && d.length >= 12) d = d.slice(2);
    return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : d;
  }
  function linkZap(numero, texto) { return 'https://wa.me/' + String(numero || '').replace(/\D/g, '') + (texto ? '?text=' + encodeURIComponent(texto) : ''); }
  function primeiroNome(n) { return String(n || '').trim().split(/\s+/)[0] || ''; }
  function iniciais(n) { const p = String(n || '').trim().split(/\s+/); return ((p[0] || '')[0] || '') + (p.length > 1 ? (p[p.length - 1][0] || '') : ''); }
  function semAcento(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function chaveNome(s) { return semAcento(String(s || '').replace(/\s+/g, ' ').trim()).toLowerCase(); }
  function chavePlaca(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function lerValor(t) {
    if (t == null) return null;
    let s = String(t).trim().replace(/[R$\s]/g, '');
    if (!s) return null;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // v10: "1.500" é mil e quinhentos, não 1,50
    const n = Number(s);
    return isFinite(n) ? Math.round(n * 100) / 100 : null;
  }
  function lerNumero(t) {
    let s = String(t == null ? '' : t).trim().replace(/[R$\s]/g, '');
    if (!s) return null;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    const n = Number(s);
    return isFinite(n) ? n : null;
  }
  function valorTexto(v) { return v == null ? '' : String(v).replace('.', ','); }
  function paraInputLocal(ms) { if (!ms) return ''; const d = new Date(ms); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); }
  function ehDinheiro(meio) { return /^(dinheiro|especie|espécie|em espécie)$/i.test(String(meio || '').trim()); }
  function plural(n, um, varios) { return n === 1 ? um : varios.replace('#', n); }
  function mapa(lat, lng) { return 'https://www.google.com/maps?q=' + lat + ',' + lng; }

  let toastRelogio = null;
  function aviso(msg, ms = 3500) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.remove('oculto');
    clearTimeout(toastRelogio);
    toastRelogio = setTimeout(() => t.classList.add('oculto'), ms);
  }

  // ------------------------------------------------------------------
  //  Servidor
  // ------------------------------------------------------------------
  function urlServidor() {
    const u = (typeof CONFIG !== 'undefined' && CONFIG.URL_SERVIDOR) || '';
    return (/^https:\/\//.test(u) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(u)) ? u : '';
  }
  let TOKEN = '';
  try { TOKEN = localStorage.getItem('adm_token') || ''; } catch (e) { TOKEN = ''; }
  // v17: um código sorteado deste aparelho: as tentativas erradas são contadas por aparelho (as de outro não travam este)
  let ID_APARELHO = '';
  try {
    ID_APARELHO = localStorage.getItem('adm_aparelho') || '';
    if (!ID_APARELHO) { ID_APARELHO = 'adm-' + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)); localStorage.setItem('adm_aparelho', ID_APARELHO); }
  } catch (e) { ID_APARELHO = ''; }
  let INFO = {};
  try { INFO = JSON.parse(localStorage.getItem('adm_info') || '{}') || {}; } catch (e) { INFO = {}; }
  // ---- v7: o botão Salvar fica apagado até alguma coisa mudar (e apaga de novo se voltar ao que era) ----
  function estadoCampos(caixa) {
    return JSON.stringify([...caixa.querySelectorAll('input, select, textarea, button.campo-data')]
      .filter(e => e.type !== 'file' && !e.readOnly)
      .map(e => (e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value)));
  }
  function conferirSalvar(caixa) {
    const v = caixa && caixa._vigia;
    if (!v || !document.body.contains(v.botao)) return;
    v.botao.disabled = estadoCampos(caixa) === v.inicial;
  }
  function vigiarSalvar(caixa, botao) {
    if (!caixa || !botao) return;
    caixa._vigia = { botao, inicial: estadoCampos(caixa) };
    botao.disabled = true;
    if (caixa._vigiando) return;
    caixa._vigiando = true;
    caixa.addEventListener('input', () => conferirSalvar(caixa));
    caixa.addEventListener('change', () => conferirSalvar(caixa));
    try { new MutationObserver(() => conferirSalvar(caixa)).observe(caixa, { childList: true, subtree: true }); } catch (e) { /* sem observador */ }
  }
  function guardar(chave, valor) {
    try { if (valor == null) localStorage.removeItem(chave); else localStorage.setItem(chave, valor); } catch (e) { /* sem armazenamento */ }
    // v5: o service worker usa a chave do aparelho para mandar os pedidos do 🐞 com o app fechado
    if (chave === 'adm_token' && typeof AdminFundo !== 'undefined') AdminFundo.gravarConfig('token', valor || null).catch(() => { /* opcional */ });
  }
  if (TOKEN && typeof AdminFundo !== 'undefined') AdminFundo.gravarConfig('token', TOKEN).catch(() => { /* opcional */ });

  let nCarregando = 0;
  function carregando(liga) {
    nCarregando = Math.max(0, nCarregando + (liga ? 1 : -1));
    $('carregando').classList.toggle('oculto', nCarregando === 0);
    document.querySelectorAll('[data-atualizar]').forEach(b => b.classList.toggle('girando', nCarregando > 0));
  }
  class ErroSessao extends Error {}

  async function api(acao, dados = {}, { tempoMs = 120000, fundo = false } = {}) { // v4: fundo = sem a tela de "carregando"
    const url = urlServidor();
    if (!url) throw new Error('O app não encontrou o endereço do servidor (arquivo config.js).');
    const corpo = Object.assign({ admin: true, acao, token: TOKEN || undefined, aparelhoId: ID_APARELHO || undefined }, dados);
    const ctl = new AbortController();
    const relogio = setTimeout(() => ctl.abort(), tempoMs);
    if (!fundo) carregando(true);
    let r;
    let texto;
    try {
      const resp = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo), signal: ctl.signal, redirect: 'follow' });
      texto = await resp.text();
    } catch (e) {
      throw new Error(navigator.onLine === false ? 'Sem internet no momento.'
        : e && e.name === 'AbortError' ? 'O servidor demorou demais para responder. Tente de novo.' : 'Sem conexão com o servidor. Confira a internet e tente de novo.');
    } finally {
      clearTimeout(relogio);
      if (!fundo) carregando(false);
    }
    try {
      r = JSON.parse(texto);
    } catch (e) {
      // v10: a página de entrar do Google = implantação sem acesso para "Qualquer pessoa"; outra página = o Google está ocupado
      if (/accounts\.google\.com|ServiceLogin|ServiceSignin/i.test(String(texto || ''))) {
        throw new Error('O servidor não respondeu corretamente. Confira o endereço em config.js e se a implantação está com acesso para "Qualquer pessoa".');
      }
      throw new Error('O servidor do Google está ocupado agora. Tente de novo daqui a pouco.');
    }
    if (r && r.erro) {
      if (r.erro === 'sessao_invalida' && acao !== 'entrar') {
        sairLocal(r.mensagem || 'Entre de novo com a senha do painel.');
        throw new ErroSessao(r.mensagem);
      }
      // servidor de antes da V8 (não conhece o app do administrador): ele pede o código do grupo e o aparelho
      const antigo = r.erro === 'aparelho_invalido' || r.erro === 'codigo_invalido';
      const e = new Error(antigo ? 'O servidor está numa versão antiga, sem o app do administrador. Cole o código da V8 no Apps Script (Nova versão).' : (r.mensagem || r.erro));
      e.codigo = antigo ? 'servidor_antigo' : r.erro;
      throw e;
    }
    if (r && r.versaoServidor) INFO.versaoServidor = r.versaoServidor;
    if (r && r.dataServidor) INFO.dataServidor = r.dataServidor; // v3: "servidor v10 · 21/11"
    return r;
  }
  async function chamar(fn, ...args) {
    const r = await api('chamar', { fn, args });
    return r.resultado;
  }
  /** v4: chamada em segundo plano (a tela continua livre). */
  async function chamarFundo(fn, ...args) {
    const r = await api('chamar', { fn, args }, { fundo: true });
    return r.resultado;
  }
  function erroMsg(e) { return (e && e.message) || String(e); }
  /** Faz a ação e mostra o erro (se houver). Devolve o resultado ou undefined. */
  async function tentar(promessa, sucesso) {
    try {
      const r = await promessa;
      if (sucesso) aviso(sucesso);
      return r === undefined ? true : r;
    } catch (e) {
      if (!(e instanceof ErroSessao)) aviso('Erro: ' + erroMsg(e), 5000);
      return undefined;
    }
  }

  // ------------------------------------------------------------------
  //  Dados (os mesmos do painel)
  // ------------------------------------------------------------------
  let D = null;
  let carregadoEm = 0;
  // v17: o que já foi baixado fica guardado neste aparelho. Ao abrir, aparece na hora; do servidor vem só o que mudou.
  // Uma vez por dia (ou se alguma coisa não bater) baixa tudo de novo. Ao sair do app, o guardado é apagado.
  const UM_DIA = 86400000;
  let sessaoDados = 0; // muda ao sair: uma resposta atrasada não volta para a tela
  /** Junta o que veio (só o que mudou) com o que já tinha. null = não bateu: precisa baixar tudo. */
  function juntarDados(base, r) {
    const novo = Object.assign({}, r);
    for (const nome of ['lancamentos', 'veiculos', 'registros']) {
      const m = new Map((base[nome] || []).map(x => [x.id, x]));
      (r[nome] || []).forEach(x => m.set(x.id, x));
      const lista = ((r.ids || {})[nome] || []).map(id => m.get(id));
      if (lista.some(x => !x)) return null;
      novo[nome] = lista;
    }
    const existe = new Set([].concat(...['lancamentos', 'veiculos', 'registros'].map(n => r.ids[n])));
    const arq = {};
    const mudaram = new Set(r.mudaram || []);
    Object.keys(base.arquivos || {}).forEach((id) => { if (existe.has(id) && !mudaram.has(id)) arq[id] = base.arquivos[id]; });
    novo.arquivos = Object.assign(arq, r.arquivos);
    novo.inteiroEm = base.inteiroEm;
    delete novo.parcial; delete novo.ids; delete novo.mudaram;
    return novo;
  }
  function usarDados(dados) {
    D = dados;
    aplicarFilaMelh(); // v4: pedidos salvos que ainda estão indo para o servidor
    D.carregadoEm = Date.now();
    D.lancamentos.sort((a, b) => (b.dataHora || 0) - (a.dataHora || 0));
    if (D.info && D.info.urlPlanilha && D.info.urlPlanilha !== INFO.urlPlanilha) { INFO.urlPlanilha = D.info.urlPlanilha; guardar('adm_info', JSON.stringify(INFO)); } // depois de restaurar uma cópia, a planilha é outra
    atualizarContadores();
    redesenhar();
  }
  let relogioGuardar = null;
  function guardarDados() {
    clearTimeout(relogioGuardar);
    if (!D || !D.agora || D.epoca === undefined) return; // servidor de antes: não tem o "só o que mudou"
    const vez = sessaoDados;
    relogioGuardar = setTimeout(() => {
      if (!D || vez !== sessaoDados) return;
      const c = Object.assign({}, D, { pedidosSenha: [], srv: INFO.versaoServidor || '', guardadoEm: Date.now() }); // os códigos de senha não ficam guardados
      AdminFundo.gravarConfig('dados', c).catch(() => { /* opcional */ });
    }, 400);
  }
  /** Ao abrir o app: mostra na hora o que estava guardado. */
  async function mostrarGuardado() {
    if (D || !TOKEN) return;
    const vez = sessaoDados;
    const g = await AdminFundo.lerConfig('dados', null).catch(() => null);
    if (D || vez !== sessaoDados || !g || g.epoca === undefined || !Array.isArray(g.lancamentos) || !g.listas || !g.ia) return;
    usarDados(Object.assign({}, g, { deAntes: true }));
  }
  function esquecerDados() { sessaoDados++; clearTimeout(relogioGuardar); AdminFundo.gravarConfig('dados', null).catch(() => { /* opcional */ }); }
  async function carregar({ silencioso = false, tudo = false } = {}) {
    const vez = sessaoDados;
    try {
      const base = !tudo && D && D.agora && D.epoca !== undefined && D.srv !== undefined && D.srv === (INFO.versaoServidor || '') && Date.now() - (D.inteiroEm || 0) < UM_DIA ? D : null;
      let dados = base ? await chamar('admCarregar', { desde: base.agora, epoca: base.epoca }) : await chamar('admCarregar');
      if (dados.parcial) dados = juntarDados(base, dados) || await chamar('admCarregar');
      if (vez !== sessaoDados) return false;
      if (!dados.inteiroEm) dados.inteiroEm = Date.now();
      dados.srv = INFO.versaoServidor || '';
      if (D && D.agora && dados.agora && D.epoca === dados.epoca && dados.agora < D.agora) return true; // uma resposta mais nova já chegou
      usarDados(dados);
      guardarDados();
      if (FILA_MELH.length) rodarFilaMelh(); // (se a sessão tinha caído, retoma)
      carregadoEm = Date.now();
      religarAvisosSeCaiu(); // v7
      return true;
    } catch (e) {
      if (vez !== sessaoDados) return false;
      if (!(e instanceof ErroSessao) && !silencioso) aviso('Não foi possível carregar: ' + erroMsg(e) + (D && D.deAntes && D.guardadoEm ? ' Mostrando o que estava guardado (' + quandoCurto(D.guardadoEm) + ').' : ''), 5000);
      return false;
    }
  }
  const TIPO_REG = {
    abastecimento: ['⛽', 'Abastecimento'], manutencao: ['🔧', 'Manutenção'], seguro: ['🛡️', 'Seguro'], ipva: ['🏛️', 'IPVA'],
    licenciamento: ['📄', 'Licenciamento'], multa: ['🚨', 'Multa'], outros: ['📦', 'Outros'], galeria: ['📷', 'Galeria']
  };
  const DESPESAS = ['seguro', 'ipva', 'licenciamento', 'multa', 'outros'];
  const COMBUSTIVEIS = ['Gasolina Comum', 'Gasolina Aditivada', 'Gasolina Premium', 'Etanol Comum', 'Etanol Aditivado', 'Diesel S10', 'Diesel S500', 'GNV'];
  const ROTULO = { confirmado: 'Confirmado', revisar: 'Para revisar', aguardando_ia: 'Aguardando IA', erro_ia: 'Erro na IA', excluido: 'Excluído' };
  const FONTE = { sefaz: 'Site da SEFAZ (pelo QR Code)', ia: 'IA (foto da nota)', 'sefaz+ia': 'IA (site da SEFAZ + foto da nota)', xml: 'XML da nota fiscal' };
  const SELO_FONTE = { sefaz: ['sefaz', 'QR Code · SEFAZ'], ia: ['ia', 'IA · foto'], 'sefaz+ia': ['ia', 'SEFAZ + IA'], xml: ['sefaz', 'XML da nota'], pendente: ['aguardando', 'não lida'] };
  const ehNota = (l) => l.origem === 'foto' || l.origem === 'arquivo'; // v11: o "Lançar por arquivo" do app v18
  function situacao(l) { return l.excluido ? 'excluido' : (l.status || 'confirmado'); }
  function fonteNota(l) { return FONTE[l.fonteDados] ? l.fonteDados : 'pendente'; }
  function seloSit(l) {
    const s = situacao(l);
    const cls = { revisar: 'revisar', aguardando_ia: 'aguardando', erro_ia: 'erro', excluido: 'exc', confirmado: 'ok' }[s] || '';
    return `<span class="selo ${cls}">${ROTULO[s] || s}</span>`;
  }
  function seloFonte(l) {
    if (!ehNota(l)) return '';
    const f = SELO_FONTE[fonteNota(l)];
    return `<span class="selo ${f[0]}">${f[1]}</span>`;
  }
  function veiculoPorId(id) { return (D.veiculos || []).find(v => v.id === id); }
  function registroPorId(id) { return (D.registros || []).find(r => r.id === id); }
  function contaPorId(id) { return (D.contas || []).find(c => c.id === id); }
  function lancPorId(id) { return D.lancamentos.find(l => l.id === id); }
  function nomeVeic(v) { return v ? `${v.modelo} (${v.placa})` : 'veículo'; }
  function detalheRegistro(r) {
    const p = [];
    if (r.tipo === 'abastecimento') {
      if (r.combustivel) p.push(r.combustivel);
      if (r.litros != null) p.push(String(r.litros).replace('.', ',') + (r.combustivel === 'GNV' ? ' m³' : ' L'));
      if (r.precoLitro != null) p.push(brlUnit(r.precoLitro) + (r.combustivel === 'GNV' ? '/m³' : '/L'));
      if (r.tanqueCheio) p.push('tanque cheio');
    }
    if (r.tipo === 'seguro') {
      if (r.seguradora) p.push(r.seguradora);
      if (r.apolice) p.push('apólice ' + r.apolice);
      if (r.validade) p.push('válido até ' + dataDia(r.validade));
    }
    if (r.descricao) p.push(String(r.descricao).split('\n')[0]);
    return p.join(' · ');
  }
  /** Os gastos dos veículos entram na lista e no resumo dos lançamentos (como no painel). */
  function gastosDeVeiculos() {
    const veics = {};
    (D.veiculos || []).forEach(v => { veics[v.id] = v; });
    return (D.registros || []).filter(r => {
      const v = veics[r.veiculoId];
      return r.tipo !== 'galeria' && r.valor != null && !r.excluido && v && !v.excluido;
    }).map(r => {
      const v = veics[r.veiculoId];
      const t = TIPO_REG[r.tipo] || ['', r.tipo];
      let quando = r.data ? new Date(r.data + 'T12:00:00').getTime() : r.criadoEm;
      if (r.criadoEm && r.data && chaveDia(r.criadoEm) === r.data) quando = r.criadoEm;
      return {
        id: 'veic:' + r.id, veiculo: true, registro: r, dataHora: quando, participante: r.participante, aparelhoId: r.aparelhoId || '',
        descricao: `${t[0]} ${t[1]} · ${v.modelo}`, categoria: r.tipo === 'abastecimento' ? 'Combustível' : 'Veículo',
        meioPagamento: r.formaPagamento, valorTotal: r.valor, status: r.status || 'confirmado', excluido: false, endereco: r.local,
        origem: 'veiculo', itens: []
      };
    });
  }
  function todosLancamentos() { return D.lancamentos.concat(gastosDeVeiculos()); }
  function unicos(lista) { const v = {}; lista.forEach(x => { if (x) v[x] = 1; }); return Object.keys(v).sort((a, b) => a.localeCompare(b, 'pt-BR')); }

  // ---- lixeira (30 dias) ----
  const DIA_MS = 86400000;
  function agoraServidor() { return D && D.lixeira && D.lixeira.agora ? D.lixeira.agora + (Date.now() - D.carregadoEm) : Date.now(); }
  function diasRestantes(excluidoEm) {
    const dias = (D.lixeira && D.lixeira.dias) || 30;
    if (!excluidoEm) return dias;
    return Math.max(0, Math.ceil((excluidoEm + dias * DIA_MS - agoraServidor()) / DIA_MS));
  }
  function prazoHtml(excluidoEm) {
    const d = diasRestantes(excluidoEm);
    return d <= 0 ? '<span class="prazo hoje">⏳ Apaga de vez hoje</span>' : `<span class="prazo${d <= 3 ? ' hoje' : ''}">⏳ Apaga de vez em ${d} dia${d > 1 ? 's' : ''}</span>`;
  }
  function itensLixeira() {
    if (!D) return [];
    const itens = [];
    const contasEx = {}; (D.contas || []).forEach(c => { if (c.excluido) contasEx[c.id] = c; });
    const veicEx = {}; (D.veiculos || []).forEach(v => { if (v.excluido) veicEx[v.id] = v; });
    function junto(com) {
      if (!com) return '';
      const [tipo, id] = String(com).split(':');
      if (tipo === 'conta' && contasEx[id]) return 'foi junto com a conta de ' + contasEx[id].nome;
      if (tipo === 'veiculo' && veicEx[id]) return 'foi junto com o veículo ' + nomeVeic(veicEx[id]);
      return '';
    }
    (D.contas || []).forEach(c => {
      if (c.excluido) itens.push({ grupo: 'pessoas', tipo: 'conta', id: c.id, em: c.excluidoEm, titulo: '👤 ' + c.nome, detalhe: [c.whatsapp ? zapTexto(c.whatsapp) : '', c.email].filter(Boolean).join(' · ') });
    });
    (D.veiculos || []).forEach(v => {
      if (v.excluido) itens.push({ grupo: 'veiculos', tipo: 'veiculo', id: v.id, em: v.excluidoEm, titulo: '🚗 ' + nomeVeic(v), detalhe: 'de ' + v.participante, junto: junto(v.excluidoCom) });
    });
    D.lancamentos.forEach(l => {
      if (l.excluido) itens.push({ grupo: 'lancamentos', tipo: 'lancamento', id: l.id, em: l.excluidoEm, titulo: '🧾 ' + (l.descricao || '(sem descrição)') + ' · ' + brl(l.valorTotal), detalhe: l.participante + ' · ' + dataHora(l.dataHora), junto: junto(l.excluidoCom) });
    });
    (D.registros || []).forEach(r => {
      if (!r.excluido) return;
      const t = TIPO_REG[r.tipo] || ['', r.tipo];
      itens.push({ grupo: 'gastos', tipo: 'registro', id: r.id, em: r.excluidoEm, titulo: `${t[0]} ${t[1]}${r.tipo === 'galeria' ? '' : ' · ' + brl(r.valor)}`, detalhe: `${nomeVeic(veiculoPorId(r.veiculoId))} · ${dataDia(r.data)} · por ${r.participante}`, junto: junto(r.excluidoCom) });
    });
    (D.melhorias || []).forEach(m => {
      if (m.excluido) itens.push({ grupo: 'melhorias', tipo: 'melhoria', id: m.id, em: m.excluidoEm, titulo: '🐞 Pedido nº ' + m.numero + (m.nomeTela ? ' · ' + m.nomeTela : ''), detalhe: m.participante + ' · ' + dataHora(m.criadoEm) });
    });
    return itens.sort((a, b) => (a.em || 0) - (b.em || 0));
  }
  function pedidosCadastroPendentes() { return (D.pedidosCadastro || []).filter(p => p.situacao === 'Pendente'); }
  function melhoriaConcluida(m) { return m.situacao === 'Resolvido' || m.situacao === 'Descartado'; }
  function melhoriasNovas() { return (D.melhorias || []).filter(m => m.situacao === 'Novo' && !m.excluido).length; }
  function filaIA() { return D.lancamentos.filter(l => !l.excluido && (l.status === 'aguardando_ia' || l.status === 'erro_ia')); }

  function atualizarContadores() {
    if (!D) return;
    const ped = (D.pedidosSenha || []).length + pedidosCadastroPendentes().length;
    const lixo = itensLixeira().length;
    const melh = melhoriasNovas();
    const ia = filaIA().length;
    const pon = (id, n) => { const el = $(id); if (el) { el.textContent = n ? String(n) : ''; el.classList.toggle('zero', !n); } };
    pon('nb-pessoas', ped);
    pon('nb-mais', melh + (D.ia.erros || 0)); // v3: Excluídos, Melhorias e IA ficam só dentro de Mais
    void lixo; void ia;
  }

  // ------------------------------------------------------------------
  //  Navegação (o "voltar" do celular volta uma tela)
  // ------------------------------------------------------------------
  const RAIZES = ['inicio', 'lanc', 'pessoas', 'veiculos', 'mais'];
  const ABA_DE = {
    'lanc-ver': 'lanc', 'lanc-editar': 'lanc', pessoa: 'pessoas', veiculo: 'veiculos', gasto: 'veiculos', 'gasto-editar': 'veiculos',
    'veiculo-editar': 'veiculos', rel: 'veiculos', 'rel-gastos': 'veiculos', 'rel-desempenho': 'veiculos', 'rel-pneus': 'veiculos', lixo: 'mais', melh: 'mais', ia: 'mais', listas: 'mais', convite: 'mais', aparelhos: 'mais'
  };
  let TELA = 'entrar';
  let DADOS = {};
  let profundidade = 0;
  let abaPendente = null;
  let irDepois = null; // tela para abrir depois de voltar para a aba (menu lateral do computador)
  let ignorarPop = 0;
  let depoisDoPop = []; // v6: o que fazer depois que o "voltar" de uma janela fechada terminar
  function quandoVoltou(fn) { if (ignorarPop > 0) depoisDoPop.push(fn); else fn(); }
  const rolagem = {};

  function mostrar(tela, dados = {}, { manterRolagem = false } = {}) {
    if (TELA && TELA !== 'entrar') rolagem[TELA + '|' + JSON.stringify(DADOS || {})] = window.scrollY;
    document.querySelectorAll('.tela').forEach(t => t.classList.add('oculto'));
    $('tela-' + tela).classList.remove('oculto');
    TELA = tela;
    DADOS = dados || {};
    const comNav = tela !== 'entrar';
    $('nav').classList.toggle('oculto', !comNav);
    document.body.classList.toggle('com-nav', comNav);
    const aba = RAIZES.includes(tela) ? tela : (ABA_DE[tela] || '');
    const naLateral = false; // v3: a lateral não tem mais atalhos próprios (Excluídos, Melhorias e IA ficam em Mais)
    document.querySelectorAll('#nav [data-aba]').forEach(b => b.classList.toggle('ativa', b.dataset.aba === aba && !naLateral));
    document.querySelectorAll('#nav [data-ir]').forEach(b => b.classList.toggle('ativa', b.dataset.ir === tela));
    if (!desenhar()) return;
    const y = rolagem[tela + '|' + JSON.stringify(DADOS)];
    if (manterRolagem && y && tela === 'lanc') lancAte(y); // v10: a lista vai aparecendo aos poucos
    window.scrollTo(0, manterRolagem && y ? y : 0);
  }
  function ir(tela, dados = {}) {
    profundidade++;
    history.pushState({ tela, dados, d: profundidade }, '');
    mostrar(tela, dados);
  }
  function irAba(aba) {
    fecharJanela(true);
    if (visorAberto()) fecharVisor(true);
    // a tela inicial fica na base do histórico: o "voltar" de outra aba vai para ela (e só dela sai do app)
    if (profundidade > 0) {
      abaPendente = aba;
      history.go(-profundidade);
    } else if (aba === 'inicio') {
      mostrar('inicio');
    } else {
      ir(aba);
    }
  }
  function voltar() { history.back(); }
  // v10: no computador, Esc = "voltar" do celular: fecha a foto, o menu ou a janela; sem nada aberto, volta uma tela
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || TELA === 'entrar') return;
    const alvo = e.target;
    if (alvo && alvo.matches && alvo.matches('input[type="search"]') && alvo.value) return; // na busca, o Esc apaga o que foi digitado
    const st = history.state || {};
    if (st.janela || st.visor || profundidade > 0) { e.preventDefault(); voltar(); }
  });
  window.addEventListener('popstate', (e) => {
    if (ignorarPop) { ignorarPop--; if (!ignorarPop && depoisDoPop.length) { const l = depoisDoPop; depoisDoPop = []; l.forEach(f => f()); } return; }
    if (visorAberto()) { fecharVisor(false); return; } // v3: a foto pode estar por cima de uma janela (ℹ️ do veículo)
    if (typeof RelAdm !== 'undefined' && RelAdm.aoVoltarCelular()) return; // v6: janela do relatório (exportar)
    if (janelaAberta) { fecharJanela(true, true); return; }
    if (TELA === 'entrar') return;
    const st = e.state || { tela: 'inicio', d: 0 };
    if (abaPendente && (st.d || 0) === 0) {
      const aba = abaPendente;
      abaPendente = null;
      profundidade = 0;
      history.replaceState({ tela: 'inicio', d: 0 }, '');
      if (aba === 'inicio') mostrar('inicio');
      else ir(aba);
      if (irDepois) { const t = irDepois; irDepois = null; ir(t); }
      return;
    }
    if (st.janela || st.visor) { history.back(); return; } // sobrou de uma janela ou foto fechada
    profundidade = st.d || 0;
    mostrar(st.tela || 'inicio', st.dados || {}, { manterRolagem: true });
  });

  /** Desenha a tela atual com os dados atuais. Devolve false se o item não existe mais (volta uma tela). */
  function desenhar() {
    const f = RENDER[TELA];
    if (!f) return true;
    if (TELA !== 'entrar' && !D) {
      const corpo = $(TELA + '-corpo');
      if (corpo) corpo.innerHTML = '<div class="vazio-adm">Carregando…</div>';
      return true;
    }
    const ok = f(DADOS);
    if (ok === false) {
      // o item sumiu (excluído aqui, em outro aparelho ou no painel): volta uma tela, uma vez só
      if (!desenhar.voltando) {
        desenhar.voltando = true;
        aviso('Este item não existe mais.');
        setTimeout(() => { voltar(); setTimeout(() => { desenhar.voltando = false; }, 600); }, 50);
      }
      return false;
    }
    return true;
  }
  /** v17: editando, com algo já mudado: a atualização dos dados não pode apagar o que está sendo digitado. */
  function mexendo() { const c = $(TELA + '-corpo'); return !!(c && c._vigia && document.body.contains(c._vigia.botao) && !c._vigia.botao.disabled); }
  const camposEd = () => [...$('veiculo-editar-corpo').querySelectorAll('input, select, textarea')].filter(e => e.type !== 'file' && chaveCampo(e));
  const chaveCampo = (e) => e.id || Object.keys(e.dataset).filter(k => /^pn/.test(k)).map(k => k + ':' + e.dataset[k]).join('');
  function redesenhar() {
    if (TELA === 'entrar') return;
    if ((TELA === 'lanc-editar' || TELA === 'gasto-editar') && mexendo()) return; // ao salvar, vai só o que mudou
    let digitado = null;
    if (TELA === 'veiculo-editar' && mexendo()) { // (a foto nova tem de aparecer: desenha de novo e põe de volta só o que a pessoa mudou)
      const eram = $('veiculo-editar-corpo')._eram || new Map();
      digitado = camposEd().map(e => [chaveCampo(e), e.value]).filter(([k, v]) => eram.get(k) !== v);
    }
    const y = window.scrollY;
    desenhar();
    if (digitado) {
      digitado.forEach(([k, v]) => { const e = camposEd().find(x => chaveCampo(x) === k); if (e && e.value !== v) { e.value = v; e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); } });
    }
    if (TELA === 'lanc') lancAte(y); // v10
    window.scrollTo(0, y);
  }

  // ------------------------------------------------------------------
  //  v6: segurar o dedo num item (meio segundo) abre um menu colado nele
  // ------------------------------------------------------------------
  let segurouEm = 0;
  let pontoMenu = null; // v10: onde estava a setinha do mouse (o menu abre ali, no computador)
  function aoSegurar(el, seletor, fn) {
    let relogio = null; let x0 = 0; let y0 = 0;
    const parar = () => { if (relogio) clearTimeout(relogio); relogio = null; };
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      const c = e.target.closest(seletor);
      if (!c || !el.contains(c)) return;
      x0 = e.clientX; y0 = e.clientY;
      parar();
      relogio = setTimeout(() => {
        relogio = null;
        segurouEm = Date.now();
        try { if (navigator.vibrate) navigator.vibrate(25); } catch (er) { /* sem vibração */ }
        pontoMenu = { x: x0 };
        fn(c);
        pontoMenu = null;
      }, 500);
    });
    el.addEventListener('pointermove', (e) => { if (relogio && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) parar(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.addEventListener(n, parar));
    window.addEventListener('scroll', parar, { passive: true });
    el.addEventListener('contextmenu', (e) => {
      const c = e.target.closest(seletor);
      if (!c || !el.contains(c)) return;
      e.preventDefault();
      // v10: no computador, o botão direito abre o menu (logo abaixo do item, na setinha do mouse)
      if (ehPC() && e.button === 2) { parar(); segurouEm = Date.now(); pontoMenu = { x: e.clientX }; fn(c); pontoMenu = null; }
    });
    el.addEventListener('click', (e) => { if (Date.now() - segurouEm < 800) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  }
  /** opcoes: [{ ic, texto, sub, perigo, acao }]. v10: no = { x } (setinha do mouse, no computador) */
  function menuSegurar(cartao, opcoes, no) {
    fecharJanela(true);
    const raiz = $('janela');
    raiz.innerHTML = '<div class="fundo-adm seg-fundo"><div class="seg-menu" role="menu">' +
      opcoes.map((o, i) => `<button type="button" role="menuitem" data-i="${i}" class="${o.perigo ? 'perigo' : ''}"><span class="ic" aria-hidden="true">${o.ic}</span>` +
        `<span>${esc(o.texto)}${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span></button>`).join('') + '</div></div>';
    const fundo = raiz.firstChild;
    const m = fundo.firstChild;
    const limpar = () => cartao.classList.remove('seg-alto');
    cartao.classList.add('seg-alto');
    janelaAberta = { aoFechar: limpar };
    history.pushState({ janela: true, tela: TELA, dados: DADOS, d: profundidade }, '');
    fundo.addEventListener('click', (e) => { if (e.target === fundo) fecharJanela(); });
    // v10: com o "Tamanho de tudo", as medidas da tela vêm aumentadas e as do menu são aumentadas de novo: divide pelo zoom
    const z = zoomAtual();
    const r = cartao.getBoundingClientRect();
    const altura = m.offsetHeight * z;
    const altJanela = window.innerHeight;
    const baixo = r.bottom + 10 + altura < altJanela - (ehPC() ? 10 : 80);
    m.style.top = Math.max(10, (baixo ? r.bottom + 8 : r.top - 8 - altura)) / z + 'px';
    if (ehPC()) {
      // no computador, o menu fica perto do item: embaixo (ou em cima), começando na setinha do mouse
      const largura = m.offsetWidth * z;
      const p = no || pontoMenu;
      const x = p && p.x != null ? p.x - 24 : r.left + 16;
      m.style.right = 'auto';
      m.style.left = Math.max(10, Math.min(x, window.innerWidth - largura - 10)) / z + 'px';
    }
    m.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-i]');
      if (!b) return;
      const o = opcoes[Number(b.dataset.i)];
      limpar();
      janelaAberta.aoFechar = null;
      fecharJanela();
      quandoVoltou(o.acao);
    });
  }

  // ------------------------------------------------------------------
  //  Janelas (perguntas, formulários curtos, filtros)
  // ------------------------------------------------------------------
  let janelaAberta = null;
  function abrirJanela(html, { deBaixo = false, aoFechar = null, fecharFora = true } = {}) {
    fecharJanela(true);
    const raiz = $('janela');
    raiz.innerHTML = `<div class="fundo-adm${deBaixo ? ' de-baixo' : ''}"><div class="janela${deBaixo ? ' folha' : ''}" role="dialog">${deBaixo ? '<div class="puxador-adm" aria-hidden="true"></div>' : ''}${html}</div></div>`;
    const fundo = raiz.firstChild;
    janelaAberta = { aoFechar };
    history.pushState({ janela: true, tela: TELA, dados: DADOS, d: profundidade }, '');
    if (fecharFora) fundo.addEventListener('click', (e) => { if (e.target === fundo) fecharJanela(); });
    return fundo.firstChild;
  }
  /** Fecha a janela aberta. pelaHistoria: já voltou no histórico (o "voltar" do celular). */
  function fecharJanela(semAviso = false, pelaHistoria = false) {
    if (!janelaAberta) return;
    const j = janelaAberta;
    janelaAberta = null;
    $('janela').innerHTML = '';
    if (!pelaHistoria) { ignorarPop++; history.back(); }
    // "voltar" do celular ou tocar fora: a pergunta fica sem resposta (vale como Cancelar)
    if (j.aoFechar && (pelaHistoria || !semAviso)) j.aoFechar();
  }
  function confirmar(msg, textoSim = 'Confirmar', { perigo = false, titulo = '' } = {}) {
    return new Promise((ok) => {
      const j = abrirJanela((titulo ? `<h3>${esc(titulo)}</h3>` : '') + `<p>${esc(msg)}</p><div class="botoes-j"><button class="botao" data-nao type="button">Cancelar</button>` +
        `<button class="botao ${perigo ? 'perigo' : 'primario'}" data-sim type="button">${esc(textoSim)}</button></div>`, { aoFechar: () => ok(false) });
      j.querySelector('[data-nao]').onclick = () => { janelaAberta.aoFechar = null; fecharJanela(); ok(false); };
      j.querySelector('[data-sim]').onclick = () => { janelaAberta.aoFechar = null; fecharJanela(); ok(true); };
    });
  }
  /** Duas confirmações: 1) o que vai junto; 2) digitar o nome (ou a placa) para liberar o botão. */
  function confirmarDuasVezes(titulo, resumoHtml, pedido, conferir, textoBotao) {
    return new Promise((ok) => {
      const j = abrirJanela(`<h3>${esc(titulo)}</h3><div class="confirmar-resumo">${resumoHtml}</div>` +
        `<div class="botoes-j"><button class="botao" data-nao type="button">Cancelar</button><button class="botao perigo" data-sim type="button">Continuar</button></div>`,
      { aoFechar: () => ok(null) });
      j.querySelector('[data-nao]').onclick = () => { janelaAberta.aoFechar = null; fecharJanela(); ok(null); };
      j.querySelector('[data-sim]').onclick = () => {
        // 2ª confirmação na mesma janela
        j.innerHTML = `<h3>Confirmação final</h3><p>${pedido}</p><input id="c2-texto" autocomplete="off" spellcheck="false" autocapitalize="off">` +
          `<div class="botoes-j"><button class="botao" data-nao type="button">Cancelar</button><button class="botao perigo" id="c2-sim" type="button" disabled>${esc(textoBotao)}</button></div>`;
        const inp = j.querySelector('#c2-texto');
        const sim = j.querySelector('#c2-sim');
        inp.addEventListener('input', () => { sim.disabled = !conferir(inp.value); });
        j.querySelector('[data-nao]').onclick = () => { janelaAberta.aoFechar = null; fecharJanela(); ok(null); };
        sim.onclick = () => { if (!conferir(inp.value)) return; const v = inp.value; janelaAberta.aoFechar = null; fecharJanela(); ok(v); };
        setTimeout(() => inp.focus(), 50);
      };
    });
  }
  function pedirTexto(titulo, texto, { valor = '', tipo = 'text', botao = 'Salvar', dica = '' } = {}) {
    return new Promise((ok) => {
      const j = abrirJanela(`<h3>${esc(titulo)}</h3>${texto ? `<p class="dica-txt">${texto}</p>` : ''}<input id="pt-valor" type="${tipo}" value="${esc(valor)}" autocomplete="off">` +
        (dica ? `<p class="dica-txt">${dica}</p>` : '') +
        `<div class="botoes-j"><button class="botao" data-nao type="button">Cancelar</button><button class="botao primario" data-sim type="button">${esc(botao)}</button></div>`,
      { aoFechar: () => ok(null) });
      const inp = j.querySelector('#pt-valor');
      const enviar = () => { const v = inp.value; janelaAberta.aoFechar = null; fecharJanela(); ok(v); };
      j.querySelector('[data-nao]').onclick = () => { janelaAberta.aoFechar = null; fecharJanela(); ok(null); };
      j.querySelector('[data-sim]').onclick = enviar;
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') enviar(); });
      setTimeout(() => inp.focus(), 50);
    });
  }

  // ---- v3: nome comercial do celular (o servidor procura na lista do Google Play) ----
  /** "Samsung Galaxy S24+ <small>SM-S926B</small>" (sem o nome: só o código). */
  function celularHtml(nome, codigo, padrao = 'Celular') {
    if (nome) return esc(nome) + (codigo ? ` <small class="cod-cel">${esc(String(codigo).split(' · ')[0])}</small>` + (String(codigo).indexOf(' · ') > 0 ? esc(String(codigo).slice(String(codigo).indexOf(' · '))) : '') : '');
    return esc(codigo || padrao);
  }
  function celularTexto(a) { return a ? (a.modeloNome ? `${a.modeloNome} (${a.modelo})` : (a.modelo || '')) : ''; }

  // ---- fotos e áudios (vêm do Drive pelo servidor) ----
  const cacheArq = {};
  async function baixarArquivo(driveId, melhoria) {
    const chave = melhoria ? 'm:' + melhoria.id + ':' + melhoria.qual : driveId;
    if (cacheArq[chave]) return cacheArq[chave];
    const a = melhoria ? await chamar('admArquivoMelhoria', melhoria.id, melhoria.qual) : await chamar('admArquivo', driveId);
    cacheArq[chave] = 'data:' + a.mime + ';base64,' + a.base64;
    return cacheArq[chave];
  }
  function abrirVisor(src) {
    const v = document.createElement('div');
    v.className = 'visor-adm';
    v.id = 'visor-adm';
    v.innerHTML = `<img src="${src}" alt="Foto"><button type="button" aria-label="Fechar">✕</button>`;
    v.querySelector('button').onclick = () => { fecharVisor(true); };
    v.addEventListener('click', (e) => { if (e.target === v) fecharVisor(true); });
    document.body.appendChild(v);
    history.pushState({ visor: true, tela: TELA, dados: DADOS, d: profundidade }, '');
  }
  function visorAberto() { return !!$('visor-adm'); }
  /** Fecha a foto; peloBotao: tira também a entrada do histórico (o "voltar" do celular já tirou). */
  function fecharVisor(peloBotao) {
    const v = $('visor-adm');
    if (!v) return;
    v.remove();
    if (peloBotao) { ignorarPop++; history.back(); }
  }
  /** Miniaturas das fotos e dos áudios de um lançamento ou gasto (tocar abre). */
  function anexosHtml(arqs) {
    if (!arqs.length) return '<div class="dica-txt" style="margin:6px 16px">Sem fotos nem áudio.</div>';
    // v11: PDF e XML (o "Lançar por arquivo" e a nota da oficina do app v18)
    const rot = (a) => a.tipo === 'documento' ? (/xml/.test(a.mime || '') ? 'XML' : 'PDF') : '';
    return '<div class="anexos">' + arqs.map(a => `<button class="anexo${a.tipo === 'documento' ? ' doc' : ''}" type="button" data-arq="${esc(a.driveId)}" data-tipo="${a.tipo}" data-nome="${esc(a.original || '')}">` +
      (a.tipo === 'foto' ? '📷<small>ver</small>' : a.tipo === 'documento' ? `📄<small>${rot(a)}</small>` : '🎤<small>ouvir</small>') + '</button>').join('') + '</div>' +
      '<div class="audio-caixa" data-audio></div>' +
      `<div class="dica-txt" style="margin:0 16px 8px">${arqs.map((a, i) => `<a href="${esc(a.url)}" target="_blank" rel="noopener">${a.tipo === 'foto' ? 'foto' : a.tipo === 'documento' ? esc(a.original || rot(a).toLowerCase()) : 'áudio'} ${a.tipo === 'documento' && a.original ? '' : i + 1} no Drive</a>`).join(' · ')}</div>`;
  }
  async function aoTocarAnexo(e) {
    const b = e.target.closest('[data-arq]');
    if (!b) return false;
    const tipo = b.dataset.tipo;
    b.disabled = true;
    try {
      const src = await baixarArquivo(b.dataset.arq);
      if (tipo === 'foto') {
        b.innerHTML = `<img src="${src}" alt="foto">`;
        abrirVisor(src);
      } else if (tipo === 'documento') {
        // v11: o PDF abre numa aba nova (o navegador mostra); o XML é baixado
        const blob = await (await fetch(src)).blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url; link.target = '_blank'; link.rel = 'noopener';
        if (/xml/.test(blob.type)) link.download = b.dataset.nome || 'nota.xml';
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 120000);
      } else {
        const caixa = b.closest('.tela').querySelector('[data-audio]');
        if (caixa) caixa.innerHTML = `<audio controls autoplay src="${src}"></audio>`;
      }
    } catch (err) {
      if (!(err instanceof ErroSessao)) aviso('Não foi possível abrir: ' + erroMsg(err), 5000);
    } finally { b.disabled = false; }
    return true;
  }
  document.addEventListener('click', (e) => { aoTocarAnexo(e); });

  // ------------------------------------------------------------------
  //  Telas
  // ------------------------------------------------------------------
  const RENDER = {};
  const F = { de: '', ate: '', part: '', apar: '', cat: '', meio: '', sit: '', fonte: '', busca: '' };
  let LANC_ABA = 'lista';
  const VF = { part: '', tipo: '' };
  let MF = 'pendentes';
  let LF = '';
  let LISTA_ABA = 'categorias';
  let LISTAS_EDIT = null;
  let VG = '';

  function cartaoLanc(l) {
    if (l.veiculo) {
      const r = l.registro;
      const det = [hora(l.dataHora), l.categoria, r.formaPagamento, detalheRegistro(r)].filter(Boolean).join(' · ');
      return `<div class="cartao" data-gasto="${esc(r.id)}"><div class="corpo"><div class="desc">🚗 ${esc(l.descricao)}</div>` +
        `<div class="meta"><span class="quem">${esc(primeiroNome(l.participante))}</span>${esc(det)}</div></div>` +
        `<div class="direita"><span class="valor">${brl(r.valor)}</span>${r.status && r.status !== 'confirmado' ? seloSit(r) : ''}</div></div>`;
    }
    const arqs = D.arquivos[l.id] || [];
    const fotos = arqs.filter(a => a.tipo === 'foto').length;
    const audio = arqs.some(a => a.tipo === 'audio');
    let desc = l.descricao || ((l.itens || []).map(i => i.nome).filter(Boolean).join(', '));
    if (!desc) desc = l.status === 'aguardando_ia' ? (l.origem === 'arquivo' ? 'Arquivo aguardando leitura' : l.origem === 'foto' ? 'Nota aguardando leitura' : 'Áudio aguardando interpretação')
      : l.status === 'erro_ia' ? (l.origem === 'arquivo' ? 'Arquivo não lido' : l.origem === 'foto' ? 'Nota não lida' : 'Áudio não interpretado') : (l.categoria || 'Lançamento');
    const icones = (l.origem === 'arquivo' ? '📄' : l.origem === 'foto' ? '🧾' : fotos ? '📷' : '') + (audio ? '🎤' : '') + (l.lat != null ? '📍' : '');
    const meta = [hora(l.dataHora), l.categoria, l.meioPagamento].filter(Boolean).join(' · ');
    const selos = [];
    if (situacao(l) !== 'confirmado') selos.push(seloSit(l));
    else if (ehNota(l)) selos.push(seloFonte(l));
    return `<div class="cartao${l.excluido ? ' excluido' : ''}" data-lanc="${esc(l.id)}"><div class="corpo"><div class="desc">${esc(desc)}</div>` +
      `<div class="meta"><span class="quem">${esc(primeiroNome(l.participante))}</span>${esc(meta)} ${icones}</div></div>` +
      `<div class="direita"><span class="valor">${l.valorTotal != null ? brl(l.valorTotal) : '—'}</span>${selos.join('')}</div></div>`;
  }

  // ---------------- Início ----------------
  // v12: o espaço do Google Drive (amarelo a partir de 80%, vermelho a partir de 95%)
  function gb(bytes) { return (bytes / 1073741824).toFixed(1).replace('.', ',').replace(/,0$/, '') + ' GB'; }
  function htmlDrive() {
    const d = D && D.drive;
    if (!d || !d.limite) return '';
    const pct = Number(d.pct) || 0;
    const cls = pct >= 95 ? ' vm' : pct >= 80 ? ' am' : '';
    const pctTxt = String(Math.round(pct)) + '%';
    return `<button type="button" class="drv${cls}" data-drive><span class="ic">${cls ? '⚠️' : '☁️'}</span><span class="tx"><b>Google Drive: ${gb(d.usado)} de ${gb(d.limite)}</b>${cls ? '' : ' · fotos, áudios e arquivos de todos'}` +
      `<span class="br"><i style="width:${Math.min(100, Math.max(1, pct))}%"></i></span></span><span class="pc">${pctTxt}</span>` +
      (cls ? `<span class="av">${pct >= 95 ? 'Quase cheio! Quando encher, as fotos e os áudios param de subir.' : 'Está ficando cheio. Quando encher, as fotos e os áudios param de subir.'} Toque para ver o que fazer.</span>` : '') + '</button>';
  }
  // v16: "📦 O que o app usa" (só dentro da janela do Google Drive). O servidor mede de madrugada, uma vez por dia.
  function tam(b) {
    b = Number(b) || 0;
    if (b >= 1073741824) return (b / 1073741824).toFixed(2).replace('.', ',').replace(/0$/, '') + ' GB';
    if (b >= 1048576) return Math.round(b / 1048576) + ' MB';
    if (b >= 1024) return Math.round(b / 1024) + ' KB';
    return b ? b + ' bytes' : '0';
  }
  let medindoUso = false;
  function htmlUsoApp() {
    const u = D && D.driveUso;
    const d = D && D.drive;
    let h = '<div class="drv-app" id="drv-app"><h4><span>📦 O que o app usa</span><span>' + (u ? tam(u.total) : '') + '</span></h4>';
    if (!u) {
      h += `<p class="dica-txt">${medindoUso ? 'Medindo… (pode levar um ou dois minutos)' : 'Ainda não foi medido. O servidor mede sozinho de madrugada, uma vez por dia.'}</p>`;
    } else {
      const partes = [['fotos', '🟦', 'Fotos (notas, veículos, galeria)', '#3b82f6'], ['audios', '🟧', 'Áudios', '#f59e0b'],
        ['arquivos', '🟩', 'Arquivos (PDF) e relatórios', '#10b981'], ['copias', '🟪', 'Cópias de segurança da planilha', '#8b5cf6'],
        ['melhorias', '⬜', 'Melhorias (áudios e prints)', '#9ca3af'], ['outros', '▫️', 'Outros', '#d1d5db']];
      const tot = Math.max(1, Number(u.total) || 0);
      h += '<div class="br2">' + partes.filter(([k]) => u[k] > 0).map(([k, , , c]) => `<i style="width:${Math.max(0.8, u[k] / tot * 100)}%;background:${c}"></i>`).join('') + '</div>';
      h += partes.filter(([k]) => k !== 'outros' || u[k] > 0).map(([k, ic, t]) => `<div class="lin"><span>${ic} ${t}</span><b>${tam(u[k])}</b></div>`).join('');
      if (u.celulas != null) {
        const pc = Math.round(u.celulas / (u.limiteCelulas || 10000000) * 1000) / 10;
        const mil = (n) => (n >= 1000000 ? (n / 1000000).toFixed(1).replace('.', ',').replace(',0', '') + ' milhões' : n >= 1000 ? Math.round(n / 1000) + ' mil' : String(n));
        h += `<div class="lin"><span>📊 Planilha</span><b>${mil(u.celulas)} de 10 milhões de células (${String(pc).replace('.', ',')}%)</b></div>`;
      }
      const dt = new Date(u.em);
      const hoje = dt.toDateString() === new Date().toDateString();
      const hora = String(dt.getHours()).padStart(2, '0') + ':' + String(dt.getMinutes()).padStart(2, '0');
      const quando = hoje ? 'hoje às ' + hora : String(dt.getDate()).padStart(2, '0') + '/' + String(dt.getMonth() + 1).padStart(2, '0') + ' às ' + hora;
      const pd = d && d.usado ? Math.round(u.total / d.usado * 100) : null;
      h += `<small>${pd != null ? '= ' + Math.min(100, pd) + '% do que está usado no Drive · ' : ''}medido ${quando}${u.parcial ? ' (parte: muitos arquivos)' : ''}</small>`;
    }
    h += `<button type="button" class="link-medir" data-medir-uso${medindoUso ? ' disabled' : ''}>${medindoUso ? 'Medindo…' : '🔄 Medir agora'}</button></div>`;
    return h;
  }
  async function medirUsoAgora(j) {
    if (medindoUso) return;
    medindoUso = true;
    const troca = () => { const el = j.querySelector('#drv-app'); if (el) el.outerHTML = htmlUsoApp(); };
    troca();
    try {
      const r = await chamar('admMedirUso');
      if (r && r.uso && D) D.driveUso = r.uso;
    } catch (e) { aviso('Não foi possível medir agora: ' + erroMsg(e), 5000); }
    medindoUso = false;
    troca();
  }
  function explicarDrive() {
    const d = D && D.drive;
    if (!d || !d.limite) return;
    const j = abrirJanela(`<h3>☁️ Espaço do Google Drive</h3><p>Usado: <b>${gb(d.usado)}</b> de <b>${gb(d.limite)}</b> (${Math.round(d.pct)}%). ` +
      'O espaço é o da conta do Google do organizador (o Gmail, o Drive e o Google Fotos dividem o mesmo espaço).</p>' + htmlUsoApp() +
      '<p>O app avisa neste celular quando passar de <b>80%</b> e de <b>95%</b>. Quando encher, as fotos, os áudios e os arquivos param de subir (os lançamentos continuam).</p>' +
      '<p><b>Para liberar espaço:</b> apague arquivos grandes que não são do app no Drive (e esvazie a lixeira do Drive), apague e-mails com anexos grandes no Gmail, ou aumente o espaço no Google One.</p>' +
      '<div class="botoes-j"><a class="botao" target="_blank" rel="noopener" href="https://drive.google.com/drive/quota">Ver no Google</a><button class="botao primario" data-ok type="button">Entendi</button></div>');
    j.querySelector('[data-ok]').onclick = () => fecharJanela();
    j.addEventListener('click', (e) => { if (e.target.closest('[data-medir-uso]')) medirUsoAgora(j); });
  }
  RENDER.inicio = () => {
    $('ini-versao').textContent = 'v' + VERSAO_ADMIN;
    $('ini-sub').textContent = 'Controle de Gastos · atualizado ' + (carregadoEm ? quandoCurto(carregadoEm).replace(/^hoje, /, 'às ') : '');
    const lixo = itensLixeira();
    const proxLixo = lixo.length ? Math.min(...lixo.map(x => diasRestantes(x.em))) : null;
    const pedCad = pedidosCadastroPendentes().length;
    const pedSenha = (D.pedidosSenha || []).length;
    const melh = melhoriasNovas();
    const fila = filaIA();
    const erros = fila.filter(l => l.status === 'erro_ia').length;
    const revisar = D.lancamentos.filter(l => !l.excluido && l.status === 'revisar').length + (D.registros || []).filter(r => !r.excluido && r.status === 'revisar').length;
    const caixa = (acao, n, texto, extra) => `<button type="button" class="${n ? 'tem' : ''}" data-pend="${acao}"><b>${n}</b><span>${texto}</span>${extra ? `<small>${extra}</small>` : ''}</button>`;
    let html = htmlDrive(); // v12
    if (swEsperando) html += '<div class="alerta-caixa azul"><span>Há uma nova versão do app do administrador.</span><button class="botao pequeno" data-acao="atualizar-app" type="button">Atualizar</button></div>';
    html += '<div class="secao">Esperando você</div><div class="pend">' +
      caixa('pessoas', pedCad, plural(pedCad, 'Pedido de cadastro', 'Pedidos de cadastro')) +
      caixa('pessoas', pedSenha, plural(pedSenha, 'Pedido de senha', 'Pedidos de senha')) +
      caixa('melh', melh, plural(melh, 'Melhoria nova', 'Melhorias novas')) +
      `<button type="button" class="${erros ? 'tem' : ''}" data-pend="ia"><b>${fila.length}</b><span>Na fila da IA</span>${erros ? `<small>${plural(erros, 'erro em 1 item', 'erro em # itens')}</small>` : ''}</button>` +
      `<button type="button" data-pend="lixo"><b>${lixo.length}</b><span>Nos Excluídos</span>${proxLixo != null ? `<small>⏳ ${proxLixo <= 0 ? 'um apaga de vez hoje' : 'o próximo apaga em ' + plural(proxLixo, '1 dia', '# dias')}</small>` : ''}</button>` +
      `<button type="button" data-pend="revisar"><b>${revisar}</b><span>Para revisar</span><small>nos celulares</small></button></div>`;
    const todos = todosLancamentos().filter(l => !l.excluido);
    const hoje = chaveDia(Date.now());
    const totalHoje = todos.filter(l => chaveDia(l.dataHora || 0) === hoje).reduce((s, l) => s + (Number(l.valorTotal) || 0), 0);
    const total = todos.reduce((s, l) => s + (Number(l.valorTotal) || 0), 0);
    html += `<div class="secao">Gastos</div><div class="numeros" style="margin-top:0"><div><small>Hoje</small><b>${brl(totalHoje)}</b></div><div><small>Total</small><b>${brl(total)}</b></div></div>`;
    const g = {};
    todos.forEach(l => { const k = l.participante || '(sem nome)'; g[k] = (g[k] || 0) + (Number(l.valorTotal) || 0); });
    const ks = Object.keys(g).sort((a, b) => g[b] - g[a]);
    const max = ks.length ? Math.max(...ks.map(k => g[k])) : 0;
    html += '<div class="caixa" style="margin-top:10px"><h4>Por pessoa</h4>' + (ks.length ? ks.map(k =>
      `<div class="lin res" data-por-pessoa="${esc(k)}" style="cursor:pointer"><div><span>${esc(k)}</span><b>${brl(g[k])}</b></div><div class="barrinha"><div style="width:${max ? g[k] / max * 100 : 0}%"></div></div></div>`).join('')
      : '<p class="dica-txt">Nenhum gasto lançado ainda.</p>') + '</div>';
    html += '<div class="caixa"><h4>Atalhos</h4><div class="acoes" style="margin:6px 0 0">' +
      `<a class="botao pequeno" target="_blank" rel="noopener" href="${esc(INFO.urlPlanilha || '#')}">📊 Abrir planilha</a>` +
      `<a class="botao pequeno" target="_blank" rel="noopener" href="${esc(INFO.urlPasta || '#')}">📁 Pasta no Drive</a></div></div>`;
    $('inicio-corpo').innerHTML = html;
  };
  $('inicio-corpo').addEventListener('click', (e) => {
    if (e.target.closest('[data-drive]')) { explicarDrive(); return; } // v12
    const p = e.target.closest('[data-pend]');
    if (p) {
      const a = p.dataset.pend;
      if (a === 'pessoas') irAba('pessoas');
      else if (a === 'revisar') { Object.keys(F).forEach(k => { F[k] = ''; }); F.sit = 'revisar'; LANC_ABA = 'lista'; irAba('lanc'); }
      else ir(a);
      return;
    }
    const pp = e.target.closest('[data-por-pessoa]');
    if (pp) { Object.keys(F).forEach(k => { F[k] = ''; }); F.part = pp.dataset.porPessoa; LANC_ABA = 'lista'; irAba('lanc'); return; }
    if (e.target.closest('[data-acao="atualizar-app"]') && swEsperando) { pedimosAtualizacao = true; swEsperando.postMessage('atualizar'); }
  });

  // ---------------- Lançamentos (lista e resumo) ----------------
  function filtrados(resumo) {
    const de = F.de ? new Date(F.de + 'T00:00:00').getTime() : null;
    const ate = F.ate ? new Date(F.ate + 'T23:59:59.999').getTime() : null;
    const busca = F.busca.trim().toLowerCase();
    return todosLancamentos().filter(l => {
      const s = situacao(l);
      if (!resumo) {
        if (F.sit) { if (s !== F.sit) return false; } else if (s === 'excluido') return false;
      } else {
        if (s === 'excluido') return false;
        if (F.sit && F.sit !== 'excluido' && s !== F.sit) return false;
      }
      if (de && (l.dataHora || 0) < de) return false;
      if (ate && (l.dataHora || 0) > ate) return false;
      if (F.part && l.participante !== F.part) return false;
      if (F.apar && l.aparelhoId !== F.apar) return false;
      if (F.cat && l.categoria !== F.cat) return false;
      if (F.meio && l.meioPagamento !== F.meio) return false;
      if (F.fonte) {
        if (!ehNota(l)) return false;
        if (F.fonte !== 'nota' && fonteNota(l) !== F.fonte) return false;
      }
      if (busca) {
        const t = [l.descricao, l.estabelecimento, l.endereco, l.banco, l.titular, l.transcricao, (l.itens || []).map(i => i.nome).join(' '),
          l.registro ? detalheRegistro(l.registro) : '', l.participante].join(' ').toLowerCase();
        if (t.indexOf(busca) < 0) return false;
      }
      return true;
    }).sort((a, b) => (b.dataHora || 0) - (a.dataHora || 0));
  }
  const ROT_FILTRO = {
    de: (v) => 'desde ' + dataDia(v), ate: (v) => 'até ' + dataDia(v), part: (v) => v, cat: (v) => v, meio: (v) => v,
    apar: (v) => { const a = D.aparelhos.find(x => x.aparelhoId === v); return a ? (a.modeloNome || a.modelo || a.nomeInformado || 'aparelho') : 'aparelho'; },
    sit: (v) => ({ confirmado: 'Confirmados', revisar: 'Para revisar', aguardando_ia: 'Aguardando IA', erro_ia: 'Erro na IA', excluido: 'Excluídos' }[v] || v),
    fonte: (v) => ({ nota: 'Só notas fiscais', sefaz: 'QR Code (SEFAZ)', ia: 'IA (foto)', 'sefaz+ia': 'SEFAZ + IA', pendente: 'Notas não lidas' }[v] || v)
  };
  RENDER.lanc = () => {
    const resumo = LANC_ABA === 'resumo';
    const lista = filtrados(resumo);
    const nFiltros = Object.keys(ROT_FILTRO).filter(k => F[k]).length;
    const total = lista.filter(l => !l.excluido).reduce((s, l) => s + (Number(l.valorTotal) || 0), 0);
    const todosAtivos = todosLancamentos().filter(l => !l.excluido);
    $('lanc-sub').textContent = `${todosAtivos.length} lançamentos · ${brl(todosAtivos.reduce((s, l) => s + (Number(l.valorTotal) || 0), 0))}`;
    let html = `<div class="abas2"><button type="button" data-lanc-aba="lista" class="${resumo ? '' : 'ativa'}">Lista</button><button type="button" data-lanc-aba="resumo" class="${resumo ? 'ativa' : ''}">Resumo</button></div>`;
    html += `<div class="busca"><input type="search" id="lanc-busca" placeholder="Buscar descrição, itens, local…" value="${esc(F.busca)}"></div>`;
    html += `<div class="chips"><button type="button" class="chip${nFiltros ? ' on' : ''}" data-filtros>⚙️ Filtros${nFiltros ? ' (' + nFiltros + ')' : ''}</button>` +
      Object.keys(ROT_FILTRO).filter(k => F[k]).map(k => `<button type="button" class="chip on" data-tirar-filtro="${k}">${esc(ROT_FILTRO[k](F[k]))} ✕</button>`).join('') +
      (nFiltros ? '' : '<button type="button" class="chip" data-filtro-rapido="revisar">Para revisar</button><button type="button" class="chip" data-filtro-rapido="hoje">Hoje</button><button type="button" class="chip" data-filtro-rapido="excluido">Excluídos</button>') + '</div>';
    html += `<div id="lanc-lista">${corpoLanc(resumo, lista, total)}</div>`;
    const corpo = $('lanc-corpo');
    const foco = document.activeElement && document.activeElement.id === 'lanc-busca' ? document.activeElement.selectionStart : null;
    corpo.innerHTML = html;
    if (foco != null) { const b = $('lanc-busca'); b.focus(); try { b.setSelectionRange(foco, foco); } catch (e) { /* */ } }
    observarFimLanc();
  };
  // ---- v10: a lista vai aparecendo aos poucos (as primeiras 80; o resto ao rolar) e a busca só redesenha a lista ----
  const LOTE_LANC = 80;
  const LL = { lista: [], pos: 0, dia: '', obs: null };
  function loteLanc() {
    let h = '';
    const fim = Math.min(LL.lista.length, LL.pos + LOTE_LANC);
    for (; LL.pos < fim; LL.pos++) {
      const x = LL.lista[LL.pos];
      const k = chaveDia(x.dataHora || 0);
      if (k !== LL.dia) { LL.dia = k; h += `<div class="dia">${esc(rotuloDia(x.dataHora || 0))}</div>`; }
      h += cartaoLanc(x);
    }
    return h;
  }
  function maisLanc() {
    const fimEl = $('lanc-fim');
    if (!fimEl) return false;
    if (LL.pos < LL.lista.length) fimEl.insertAdjacentHTML('beforebegin', loteLanc());
    if (LL.pos >= LL.lista.length) { fimEl.remove(); if (LL.obs) { LL.obs.disconnect(); LL.obs = null; } return false; }
    return true;
  }
  function observarFimLanc() {
    if (LL.obs) { LL.obs.disconnect(); LL.obs = null; }
    const fimEl = $('lanc-fim');
    if (!fimEl) return;
    if (!('IntersectionObserver' in window)) { while (maisLanc()) { /* tudo de uma vez */ } return; }
    LL.obs = new IntersectionObserver((ents) => { if (ents.some(x => x.isIntersecting)) maisLanc(); }, { rootMargin: '1200px 0px' });
    LL.obs.observe(fimEl);
  }
  /** Ao voltar para a lista: desenha os lotes até a posição em que a pessoa estava. */
  function lancAte(y) {
    let n = 0;
    while (TELA === 'lanc' && $('lanc-fim') && document.documentElement.scrollHeight < y + window.innerHeight + 400 && n++ < 200) maisLanc();
  }
  function redesenharListaLanc() {
    const el = $('lanc-lista');
    if (TELA !== 'lanc' || !el) return;
    const resumo = LANC_ABA === 'resumo';
    const lista = filtrados(resumo);
    const total = lista.filter(l => !l.excluido).reduce((s, l) => s + (Number(l.valorTotal) || 0), 0);
    el.innerHTML = corpoLanc(resumo, lista, total);
    observarFimLanc();
  }
  function corpoLanc(resumo, lista, total) {
    let html = '';
    if (!resumo) {
      html += `<div class="resumo-f"><b>${lista.length}</b> ${plural(lista.length, 'lançamento', 'lançamentos')} · <b>${brl(total)}</b></div>`;
      if (!lista.length) return html + '<div class="vazio-adm">Nenhum lançamento com esses filtros.</div>';
      Object.assign(LL, { lista, pos: 0, dia: '' });
      return html + loteLanc() + (LL.pos < LL.lista.length ? '<div id="lanc-fim" class="lanc-fim"></div>' : '');
    } else {
      const incompletos = lista.filter(l => l.status !== 'confirmado').length;
      html += `<div class="numeros"><div><small>Total do período</small><b>${brl(total)}</b></div><div><small>Lançamentos</small><b>${lista.length}</b></div></div>`;
      if (incompletos) html += `<div class="alerta-caixa laranja" style="margin-top:10px"><span>${plural(incompletos, '1 ainda não confirmado', '# ainda não confirmados')}: os valores podem mudar.</span></div>`;
      const bloco = (titulo, chave) => {
        const g = {};
        lista.forEach(l => { const k = chave(l) || '(sem informação)'; g[k] = g[k] || { v: 0, n: 0 }; g[k].v += Number(l.valorTotal) || 0; g[k].n++; });
        const ks = Object.keys(g).sort((a, b) => g[b].v - g[a].v);
        const max = ks.length ? Math.max(...ks.map(k => g[k].v)) : 0;
        return `<div class="caixa" style="margin-top:10px"><h4>${titulo}</h4>` + (ks.length ? ks.map(k => {
          const pct = total ? Math.round(g[k].v / total * 100) : 0;
          return `<div class="lin res"><div><span>${esc(k)} <small>(${g[k].n})</small></span><b>${brl(g[k].v)}</b></div><div class="barrinha"><div style="width:${max ? g[k].v / max * 100 : 0}%"></div></div><small>${pct}% do total</small></div>`;
        }).join('') : '<p class="dica-txt">Sem dados.</p>') + '</div>';
      };
      const g = {};
      lista.forEach(l => { if (!l.dataHora) return; const k = chaveDia(l.dataHora); g[k] = g[k] || { v: 0, n: 0 }; g[k].v += Number(l.valorTotal) || 0; g[k].n++; });
      const dias = Object.keys(g).sort().reverse();
      const maxD = dias.length ? Math.max(...dias.map(k => g[k].v)) : 0;
      html += bloco('Por participante', l => l.participante) + bloco('Por categoria', l => l.categoria) + bloco('Por meio de pagamento', l => l.meioPagamento) +
        '<div class="caixa" style="margin-top:10px"><h4>Por dia</h4>' + (dias.length ? dias.map(k =>
          `<div class="lin res"><div><span>${dataDia(k)} <small>(${g[k].n})</small></span><b>${brl(g[k].v)}</b></div><div class="barrinha"><div style="width:${maxD ? g[k].v / maxD * 100 : 0}%"></div></div></div>`).join('')
          : '<p class="dica-txt">Sem dados.</p>') + '</div>';
      html += '<p class="dica-txt" style="margin:8px 16px 20px">Os excluídos ficam de fora. Os gastos dos veículos entram para quem lançou: o abastecimento em Combustível e o resto em Veículo.</p>';
    }
    return html;
  }
  // v10: a busca espera a pessoa parar de digitar (¼ de segundo) e só redesenha a lista (a caixa de busca fica como está)
  let relogioBusca = null;
  $('lanc-corpo').addEventListener('input', (e) => {
    if (e.target.id !== 'lanc-busca') return;
    F.busca = e.target.value;
    clearTimeout(relogioBusca);
    relogioBusca = setTimeout(redesenharListaLanc, 250);
  });
  $('lanc-corpo').addEventListener('click', (e) => {
    const t = e.target;
    const aba = t.closest('[data-lanc-aba]');
    if (aba) { LANC_ABA = aba.dataset.lancAba; RENDER.lanc(); return; }
    if (t.closest('[data-filtros]')) { abrirFiltros(); return; }
    const tf = t.closest('[data-tirar-filtro]');
    if (tf) { F[tf.dataset.tirarFiltro] = ''; RENDER.lanc(); return; }
    const fr = t.closest('[data-filtro-rapido]');
    if (fr) {
      const v = fr.dataset.filtroRapido;
      if (v === 'hoje') { F.de = F.ate = chaveDia(Date.now()); } else F.sit = v;
      RENDER.lanc();
      return;
    }
    const g = t.closest('[data-gasto]');
    if (g) { ir('gasto', { id: g.dataset.gasto }); return; }
    const c = t.closest('[data-lanc]');
    if (c) ir('lanc-ver', { id: c.dataset.lanc });
  });
  // v6: segurar um lançamento (ou um gasto 🚗 da lista): Editar / Excluir (ou Ver / Restaurar, se já foi excluído)
  aoSegurar($('lanc-corpo'), '[data-lanc], [data-gasto]', (c) => {
    if (c.dataset.gasto) {
      const r = registroPorId(c.dataset.gasto);
      if (!r) return;
      if (r.excluido) { menuSegurar(c, [{ ic: '👁️', texto: 'Ver', acao: () => ir('gasto', { id: r.id }) }]); return; }
      menuSegurar(c, [{ ic: '✏️', texto: 'Editar', acao: () => ir('gasto-editar', { id: r.id }) },
        { ic: '🗑️', texto: 'Excluir', perigo: true, acao: () => excluirGasto(r.id) }]);
      return;
    }
    const l = lancPorId(c.dataset.lanc);
    if (!l) return;
    if (l.excluido) {
      menuSegurar(c, [{ ic: '👁️', texto: 'Ver', acao: () => ir('lanc-ver', { id: l.id }) },
        { ic: '♻️', texto: 'Restaurar', acao: async () => { if (await tentar(chamar('admRestaurar', l.id), 'Lançamento restaurado.')) await carregar(); } }]);
      return;
    }
    menuSegurar(c, [{ ic: '✏️', texto: 'Editar', acao: () => ir('lanc-editar', { id: l.id }) },
      { ic: '🗑️', texto: 'Excluir', perigo: true, acao: () => excluirLanc(l.id) }]);
  });
  function opcoesHtml(valores, atual, rotuloTodos) {
    return `<option value="">${rotuloTodos}</option>` + valores.map(v => `<option value="${esc(v.valor)}"${v.valor === atual ? ' selected' : ''}>${esc(v.rotulo)}</option>`).join('');
  }
  function abrirFiltros() {
    const L = todosLancamentos();
    const vs = (lista) => lista.map(v => ({ valor: v, rotulo: v }));
    const html = '<h3>Filtros</h3>' +
      `<div class="grade2"><div><label for="ff-de">De</label><input type="date" id="ff-de" value="${esc(F.de)}"></div><div><label for="ff-ate">Até</label><input type="date" id="ff-ate" value="${esc(F.ate)}"></div></div>` +
      `<label for="ff-part">Participante</label><select id="ff-part">${opcoesHtml(vs(unicos(L.map(l => l.participante))), F.part, 'Todos')}</select>` +
      `<div class="grade2"><div><label for="ff-apar">Aparelho</label><select id="ff-apar">${opcoesHtml(D.aparelhos.map(a => ({ valor: a.aparelhoId, rotulo: (a.nomeInformado || '—') + ' · ' + (celularTexto(a) || a.aparelhoId.slice(0, 8)) })), F.apar, 'Todos')}</select></div>` +
      `<div><label for="ff-cat">Categoria</label><select id="ff-cat">${opcoesHtml(vs(unicos(D.listas.categorias.concat(L.map(l => l.categoria)))), F.cat, 'Todas')}</select></div></div>` +
      `<div class="grade2"><div><label for="ff-meio">Pagamento</label><select id="ff-meio">${opcoesHtml(vs(unicos(D.listas.meios.concat(L.map(l => l.meioPagamento)))), F.meio, 'Todos')}</select></div>` +
      `<div><label for="ff-sit">Situação</label><select id="ff-sit">${opcoesHtml([['confirmado', 'Confirmados'], ['revisar', 'Para revisar'], ['aguardando_ia', 'Aguardando IA'], ['erro_ia', 'Erro na IA'], ['excluido', 'Excluídos']].map(x => ({ valor: x[0], rotulo: x[1] })), F.sit, 'Todas (menos excluídos)')}</select></div></div>` +
      `<label for="ff-fonte">Leitura da nota fiscal</label><select id="ff-fonte">${opcoesHtml([['nota', 'Só notas fiscais'], ['sefaz', 'QR Code (SEFAZ)'], ['ia', 'IA (foto)'], ['sefaz+ia', 'SEFAZ + IA'], ['pendente', 'Ainda não lidas']].map(x => ({ valor: x[0], rotulo: x[1] })), F.fonte, 'Todos')}</select>` +
      '<div class="botoes-j"><button class="botao" type="button" id="ff-limpar">Limpar filtros</button><button class="botao primario" type="button" id="ff-ver">Ver</button></div>';
    const j = abrirJanela(html, { deBaixo: true });
    const ids = { de: 'ff-de', ate: 'ff-ate', part: 'ff-part', apar: 'ff-apar', cat: 'ff-cat', meio: 'ff-meio', sit: 'ff-sit', fonte: 'ff-fonte' };
    const contar = () => {
      const salvo = Object.assign({}, F);
      Object.keys(ids).forEach(k => { F[k] = j.querySelector('#' + ids[k]).value; });
      const n = filtrados(LANC_ABA === 'resumo').length;
      Object.assign(F, salvo);
      j.querySelector('#ff-ver').textContent = `Ver ${n} ${plural(n, 'lançamento', 'lançamentos')}`;
    };
    j.addEventListener('change', contar);
    contar();
    j.querySelector('#ff-limpar').onclick = () => { Object.keys(ids).forEach(k => { j.querySelector('#' + ids[k]).value = ''; }); contar(); };
    j.querySelector('#ff-ver').onclick = () => {
      Object.keys(ids).forEach(k => { F[k] = j.querySelector('#' + ids[k]).value; });
      fecharJanela();
      RENDER.lanc();
    };
  }

  /** v14: quem vendeu, do jeito que veio na nota (o app aprende o estabelecimento com isso). O CPF aparece com parte escondida. */
  function naNotaHtml(l) {
    if (!l.notaNome && !l.notaDoc) return '';
    const d = String(l.notaDoc || '');
    const doc = d.length === 11 ? `CPF ***.${d.slice(3, 6)}.${d.slice(6, 9)}-**` : d.length === 14 ? `CNPJ ${d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')}` : '';
    const partes = [l.notaNome ? `<b>${esc(l.notaNome)}</b>` : '', doc].filter(Boolean).join(' · ');
    return `<span class="na-nota">🧾 Na nota: ${partes}${l.fichaEsquecida ? ' <small>(esquecido)</small>' : ''}</span>`;
  }

  // ---------------- Lançamento (ver) ----------------
  RENDER['lanc-ver'] = ({ id }) => {
    const l = lancPorId(id);
    if (!l) return false;
    const arqs = D.arquivos[id] || [];
    $('lanc-ver-sub').textContent = l.participante + (l.aparelhoId ? ' · ' + (celularTexto(D.aparelhos.find(a => a.aparelhoId === l.aparelhoId)) || 'celular') : '');
    const lin = (a, b) => b ? `<div class="lin"><span>${a}</span><span>${b}</span></div>` : '';
    let html = `<div class="vtopo"><div class="linha1"><div class="n">${esc(l.descricao || '(sem descrição)')}</div><b>${brl(l.valorTotal)}</b></div>` +
      `<div class="s">${dataHora(l.dataHora)} · ${seloSit(l)} ${seloFonte(l)}</div>${l.excluido ? `<div style="margin-top:6px">${prazoHtml(l.excluidoEm)}</div>` : ''}</div>`;
    html += '<div class="det">' +
      lin('Participante', esc(l.participante)) + lin('Categoria', (esc(l.categoria) || '—') + (l.catAprendida ? ' ✨' : '')) + lin('Pagamento', esc([l.meioPagamento, l.banco].filter(Boolean).join(' · ')) || '—') +
      lin('Titular', esc(l.titular)) + lin('Estabelecimento', l.estabelecimento ? esc(l.estabelecimento) + (l.estabAprendido ? ' ✨' : '') + naNotaHtml(l) : (l.notaNome ? naNotaHtml(l) : '')) + lin('Endereço', esc(l.endereco)) +
      lin('Localização', l.lat != null ? `<a target="_blank" rel="noopener" href="${mapa(l.lat, l.lng)}">🗺️ ver no mapa</a>${l.precisao ? ' (±' + l.precisao + ' m)' : ''}` : '') +
      lin('Lançado por', l.origem === 'voz' ? 'voz' : l.origem === 'foto' ? 'foto da nota' : l.origem === 'arquivo' ? 'arquivo (PDF, foto ou XML)' : 'texto');
    if (ehNota(l)) {
      html += lin('Dados lidos de', esc(FONTE[l.fonteDados] || (l.status === 'aguardando_ia' ? 'ainda não lida' : '—'))) +
        lin('Chave da nota', l.chaveNota ? `<small>${esc(l.chaveNota.replace(/(\d{4})(?=\d)/g, '$1 '))}</small>` : '') +
        lin('Leitura na SEFAZ', esc(l.motivoSefaz || '')) + // v3: por que veio (ou não) do site da SEFAZ
        lin('QR Code', l.qrNota ? (/^https?:\/\/[^\/?#]*\.gov\.br(\/|$)/i.test(l.qrNota) ? `<a target="_blank" rel="noopener" href="${esc(l.qrNota)}">abrir a nota na SEFAZ</a>` : '<small>' + esc(l.qrNota.slice(0, 80)) + '</small>') : 'não encontrado');
    }
    html += lin('Transcrição', esc(l.transcricao)) + lin('Observação da IA', esc(l.observacaoIA)) +
      lin('Ajuste automático', l.ajusteAuto ? '🤖 ' + esc(l.ajusteAuto) : '') + lin('Criado em', dataHora(l.criadoEm)) +
      lin('Alterado em', dataHora(l.alteradoEm) + (l.alteradoPor ? ' por ' + esc(l.alteradoPor) : '')) + '</div>';
    if ((l.itens || []).length) {
      html += '<div class="caixa"><h4>Itens</h4>' + l.itens.map(i => {
        if (ehDesconto(i)) return `<div class="lin desc"><span>${esc(i.nome || 'Desconto')}</span><b>– ${brl(Math.abs(i.valor))}</b></div>`; // v17
        // v3: por peso: "0,194 kg × R$ 35,99 o kg"
        const peso = i.unidade && i.unidade !== 'un' && i.qtd != null;
        const qt = i.qtd != null ? String(Math.round(i.qtd * 1000) / 1000).replace('.', ',') : '';
        const q = peso ? '' : (i.qtd != null && i.qtd !== 1 ? qt + ' × ' : '');
        const u = peso ? ` <small class="dica-txt">(${qt} ${esc(i.unidade)}${i.unitario != null ? ' × ' + brlUnit(i.unitario) + ' o ' + esc(i.unidade) : ''})</small>`
          : (i.qtd != null && i.qtd !== 1 && i.unitario != null ? ` <small class="dica-txt">(${brlUnit(i.unitario)} cada)</small>` : '');
        return `<div class="lin"><span>${q}${esc(i.nome || '(sem nome)')}${u}${i.auto ? ' <small class="dica-txt">🤖 incluído pelo app</small>' : ''}${Number(i.desconto) > 0 ? ` <small class="com-desc">🏷️ já com o desconto de ${brl(i.desconto)}</small>` : ''}</span><b>${i.valor != null ? brl(i.valor) : ''}</b></div>`;
      }).join('') + '</div>';
    }
    html += `<div class="secao">${l.origem === 'arquivo' ? 'Arquivos' : 'Fotos e áudio'}</div>` + anexosHtml(arqs);
    const podeLer = (l.status === 'aguardando_ia' || l.status === 'erro_ia') && !l.excluido &&
      arqs.some(a => (ehNota(l) ? (a.tipo === 'foto' || a.tipo === 'documento') : a.tipo === 'audio'));
    // v6: só para ver (o ✏️ no alto edita; o Excluir fica no menu de segurar e no fim da edição)
    if (l.excluido) html += '<div class="acoes um"><button class="botao primario" type="button" data-restaurar>Restaurar</button></div>';
    else if (podeLer) html += '<div class="acoes um"><button class="botao" type="button" data-ler>🤖 Ler agora</button></div>';
    else html += '<p class="ver-dica-adm">Para mudar, toque no ✏️ lá em cima.</p>';
    $('lanc-ver-editar').classList.toggle('oculto', !!l.excluido);
    $('lanc-ver-corpo').innerHTML = html;
    return true;
  };
  $('lanc-ver-editar').onclick = () => { if (TELA === 'lanc-ver') ir('lanc-editar', { id: DADOS.id, deVer: true }); };
  /** v6: excluir um lançamento (menu de segurar e fim da edição). Devolve true se excluiu. */
  async function excluirLanc(id) {
    const l = lancPorId(id);
    if (!l) return false;
    const txt = `Excluir o lançamento “${l.descricao || '(sem descrição)'}”${l.valorTotal != null ? ' (' + brl(l.valorTotal) + ')' : ''}${l.participante ? ' de ' + l.participante : ''}? ` +
      'Ele vai para os Excluídos (30 dias para restaurar).';
    if (!(await confirmar(txt, 'Excluir', { perigo: true }))) return false;
    if (!(await tentar(chamar('admExcluir', id), 'Lançamento excluído.'))) return false;
    await carregar();
    return true;
  }
  /** v6: excluir um gasto do veículo. */
  async function excluirGasto(id) {
    const r = registroPorId(id);
    if (!r) return false;
    const t = TIPO_REG[r.tipo] || ['', r.tipo];
    if (!(await confirmar(`Excluir ${t[1].toLowerCase()} de ${dataDia(r.data)}${r.tipo === 'galeria' ? '' : ' (' + brl(r.valor) + ')'}, lançado por ${r.participante}? Vai para os Excluídos (30 dias para restaurar).`, 'Excluir', { perigo: true }))) return false;
    if (!(await tentar(chamar('admExcluirRegistro', r.id), 'Gasto excluído.'))) return false;
    await carregar();
    return true;
  }
  $('lanc-ver-corpo').addEventListener('click', async (e) => {
    const id = DADOS.id;
    if (e.target.closest('[data-restaurar]')) {
      if (await tentar(chamar('admRestaurar', id), 'Lançamento restaurado.')) await carregar();
      return;
    }
    const b = e.target.closest('[data-ler]');
    if (b) { await lerAgora(id, b); }
  });
  async function lerAgora(id, b) {
    b.disabled = true;
    const txt = b.textContent;
    b.textContent = 'Lendo…';
    const r = await tentar(chamar('admReprocessarIA', id));
    b.disabled = false;
    b.textContent = txt;
    if (!r) return;
    const msgs = { ok: 'Pronto. O participante vai revisar no celular.', limite: 'Limite gratuito da IA atingido. A fila tenta de novo sozinha.', config: 'IA indisponível: ' + (r.mensagem || ''),
      temporario: 'A IA falhou agora; a fila tenta de novo.', erro: 'Não foi possível ler: ' + (r.mensagem || ''), sem_fotos: 'Ainda faltam fotos da nota chegarem do celular.' };
    aviso(msgs[r.aviso] || ('Situação: ' + ((r.lancamento && r.lancamento.status) || '')), 5000);
    await carregar();
  }

  // ---------------- Lançamento (editar) ----------------
  function selectHtml(id, lista, atual, vazio = '—') {
    const v = lista.slice();
    if (atual && v.indexOf(atual) < 0) v.unshift(atual);
    return `<select id="${id}"><option value="">${vazio}</option>` + v.map(x => `<option${x === atual ? ' selected' : ''}>${esc(x)}</option>`).join('') + '</select>';
  }
  // v17: ao salvar, vai só o que mudou (antes ia a tela inteira, e apagava o que a pessoa tinha mudado no celular enquanto isso)
  let EDIT = { id: '', orig: null, inicial: {} };
  const igualEd = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
  function soMudou(antes, agora) {
    const d = {};
    Object.keys(agora).forEach((k) => { if (!igualEd(antes[k], agora[k])) d[k] = agora[k]; });
    return d;
  }
  // desconto = item com o valor negativo (linha vermelha, sempre 1). O "–" na quantidade ou no valor liga e desliga, como no app.
  const ehDesconto = (i) => !!i && i.valor != null && Number(i.valor) < 0;
  function itemEdHtml(i = {}, k = -1) {
    const menos = ehDesconto(i);
    const valor = menos ? Math.abs(Number(i.valor)) : i.valor;
    return `<div class="item-ed${menos ? ' desc' : ''}" data-i="${k}"><input placeholder="Item" value="${esc(i.nome || '')}">` +
      `<input placeholder="Qtd." inputmode="decimal" data-num="3" data-sinal="1"${menos ? ' readonly' : ''} value="${menos ? '1' : i.qtd != null ? String(i.qtd).replace('.', ',') : ''}">` +
      `<input placeholder="Valor" inputmode="decimal" data-num="2" data-sinal="1" value="${valorTexto(valor)}"><button type="button" data-tirar-item aria-label="Tirar o item">✕</button></div>`;
  }
  function trocarDesconto(d, liga) {
    const [nome, q, v] = d.querySelectorAll('input');
    if (liga === d.classList.contains('desc')) return;
    d.classList.toggle('desc', liga);
    if (liga) {
      d.dataset.qtd = q.value;
      if (document.activeElement === q) v.focus();
      q.value = '1';
      if (!nome.value.trim()) { nome.value = 'Desconto'; d.dataset.nomeAuto = '1'; }
    } else {
      q.value = d.dataset.qtd != null ? d.dataset.qtd : '1';
      if (d.dataset.nomeAuto && nome.value.trim() === 'Desconto') nome.value = '';
      delete d.dataset.nomeAuto;
    }
    q.readOnly = liga;
    somaItens();
    conferirSalvar($('lanc-editar-corpo'));
  }
  RENDER['lanc-editar'] = ({ id }) => {
    const l = lancPorId(id);
    if (!l) return false;
    $('lanc-editar-sub').textContent = l.participante;
    const html = '<div class="conteudo-adm">' + (l.transcricao ? `<div class="alerta-caixa azul" style="margin:12px 0 0"><span><b>Transcrição:</b> ${esc(l.transcricao)}</span></div>` : '') +
      `<label for="le-part">Participante</label><input id="le-part" value="${esc(l.participante)}">` +
      `<label for="le-desc">Descrição</label><input id="le-desc" value="${esc(l.descricao)}">` +
      `<div class="grade2"><div><label for="le-data">Data e hora</label><input type="datetime-local" id="le-data" value="${paraInputLocal(l.dataHora)}"></div>` +
      `<div><label for="le-valor">Valor total (R$)</label><input id="le-valor" inputmode="decimal" data-num="2" value="${valorTexto(l.valorTotal)}"></div></div>` +
      `<div class="grade2"><div><label for="le-cat">Categoria</label>${selectHtml('le-cat', D.listas.categorias, l.categoria)}</div>` +
      `<div><label for="le-meio">Pagamento</label>${selectHtml('le-meio', D.listas.meios, l.meioPagamento)}</div></div>` +
      `<div class="grade2"><div><label for="le-banco">Banco/conta</label><input id="le-banco" value="${esc(l.banco)}"></div>` +
      `<div><label for="le-titular">Titular</label><input id="le-titular" value="${esc(l.titular)}"></div></div>` +
      `<label for="le-estab">Estabelecimento</label><input id="le-estab" value="${esc(l.estabelecimento)}">` +
      `<label for="le-sit">Situação</label><select id="le-sit">${['confirmado', 'revisar', 'aguardando_ia', 'erro_ia'].map(s => `<option value="${s}"${s === (l.status || 'confirmado') ? ' selected' : ''}>${ROTULO[s]}</option>`).join('')}</select>` +
      '<label>Itens <small>· o “–” vira desconto</small></label><div class="item-cab"><span>Item</span><span>Qtd.</span><span>Valor</span><span></span></div>' +
      `<div id="le-itens">${(l.itens || []).map(itemEdHtml).join('')}</div><button class="mini-btn" type="button" id="le-add">+ Adicionar item</button>` +
      '<p class="dica-txt" id="le-soma"></p>' +
      '<div class="acoes" style="margin:18px 0 10px"><button class="botao" type="button" data-voltar-form>Cancelar</button><button class="botao primario" type="button" id="le-salvar">Salvar</button></div>' +
      '<button class="botao perigo largo-adm" type="button" id="le-excluir">Excluir lançamento</button></div>';
    $('lanc-editar-corpo').innerHTML = html;
    EDIT = { id: l.id, orig: JSON.parse(JSON.stringify(l)), inicial: {} };
    travarBanco();
    somaItens();
    EDIT.inicial = lerLancEd();
    vigiarSalvar($('lanc-editar-corpo'), $('le-salvar')); // v7
    return true;
  };
  function travarBanco() {
    const m = $('le-meio');
    if (!m) return;
    const d = ehDinheiro(m.value);
    $('le-banco').disabled = d;
    if (d) $('le-banco').value = '';
  }
function lerItensEd() {
    const orig = (EDIT.orig && EDIT.orig.itens) || [];
    const num = (x) => (x == null ? null : Number(x));
    return [...$('le-itens').querySelectorAll('.item-ed')].map(d => {
      const ins = d.querySelectorAll('input');
      const o = orig[Number(d.dataset.i)] || null; // o item como veio: a unidade, a nota e o preço com 3 casas não se perdem
      const nome = ins[0].value.trim();
      const valor = lerValor(ins[2].value);
      if (d.classList.contains('desc')) {
        if (!valor) return { nome: nome === 'Desconto' ? '' : nome, qtd: null, unitario: null, valor: null };
        if (o && ehDesconto(o) && num(o.valor) === -valor && (o.nome || '') === nome) return o;
        return Object.assign({}, ehDesconto(o) ? o : (o && o.nota ? { nota: o.nota } : {}), { nome: nome || 'Desconto', qtd: 1, unitario: -valor, valor: -valor });
      }
      let qtd = lerNumero(ins[1].value);
      if (!(qtd > 0)) qtd = null;
      const conta = (q, v) => (q && v != null ? Math.round(v / q * 1000) / 1000 : null);
      if (!o || ehDesconto(o)) return Object.assign(o && o.nota ? { nota: o.nota } : {}, { nome, qtd, unitario: conta(qtd, valor), valor });
      const mesma = num(o.qtd) === qtd && num(o.valor) === valor;
      if (mesma && (o.nome || '') === nome) return o;
      const x = Object.assign({}, o, { nome });
      if (!mesma) { Object.assign(x, { qtd, valor, unitario: conta(qtd, valor) }); delete x.desconto; }
      return x;
    }).filter(i => i.nome || i.valor != null);
  }
  function lerLancEd() {
    return {
      dataHora: $('le-data').value && $('le-data').value !== paraInputLocal(EDIT.orig.dataHora) ? new Date($('le-data').value).getTime() : EDIT.orig.dataHora, // (sem mexer, os segundos ficam)
      participante: $('le-part').value.trim(), descricao: $('le-desc').value.trim(), itens: lerItensEd(),
      valorTotal: lerValor($('le-valor').value), categoria: $('le-cat').value, meioPagamento: $('le-meio').value,
      banco: ehDinheiro($('le-meio').value) ? '' : $('le-banco').value.trim(), titular: $('le-titular').value.trim(),
      estabelecimento: $('le-estab').value.trim(), status: $('le-sit').value
    };
  }
  function somaItens() {
    const it = lerItensEd();
    const s = it.reduce((t, i) => t + (i.valor || 0), 0);
    $('le-soma').textContent = it.length ? `Soma dos itens: ${brl(s)} (se o total ficar em branco, vale a soma).` : '';
  }
  $('lanc-editar-corpo').addEventListener('change', (e) => { if (e.target.id === 'le-meio') travarBanco(); });
  $('lanc-editar-corpo').addEventListener('input', (e) => { if (e.target.closest('#le-itens')) somaItens(); });
  $('lanc-editar-corpo').addEventListener('sinal', (e) => { const d = e.target.closest('.item-ed'); if (d) trocarDesconto(d, e.detail && e.detail.colado ? true : !d.classList.contains('desc')); });
  $('lanc-editar-corpo').addEventListener('click', async (e) => {
    if (e.target.closest('[data-voltar-form]')) { voltar(); return; }
    if (e.target.id === 'le-add') { $('le-itens').insertAdjacentHTML('beforeend', itemEdHtml()); return; }
    const ti = e.target.closest('[data-tirar-item]');
    if (ti) { ti.closest('.item-ed').remove(); somaItens(); return; }
    if (e.target.id === 'le-excluir') { // v6: o Excluir fica no fim da edição
      if (await excluirLanc(DADOS.id)) history.go(DADOS.deVer ? -2 : -1); // volta para a lista
      return;
    }
    if (e.target.id !== 'le-salvar') return;
    const dados = soMudou(EDIT.inicial, lerLancEd()); // v17
    if (!Object.keys(dados).length) { voltar(); return; }
    dados.id = EDIT.id;
    e.target.disabled = true;
    const ok = await tentar(chamar('admSalvarLancamento', dados), 'Lançamento salvo.');
    if (ok) { await carregar(); voltar(); } else e.target.disabled = false;
  });

  // ---------------- Pessoas ----------------
  function textoCodigo(p) {
    const v = new Date(p.validoAte);
    return `Olá, ${primeiroNome(p.nome)}! Aqui é do Controle de Gastos. Seu código para criar uma senha nova é *${p.codigo}*.\n` +
      `Digite no app, na tela "Esqueci minha senha". O código vale até ${v.toLocaleDateString('pt-BR')} às ${hora(v.getTime())}.`;
  }
  function linkConvite() { const c = D.convite || {}; return c.urlApp && c.codigo ? c.urlApp + '?codigo=' + encodeURIComponent(c.codigo) : ''; }
  // v10: a mensagem explica como instalar no Android e no iPhone
  function msgConvite() {
    return 'Oi! Este é o link do app Controle de Gastos:\n' + linkConvite() + '\n\nComo instalar:\n' +
      '• Android: abra o link no Google Chrome e toque em "Instalar o app".\n' +
      '• iPhone: abra o link no Safari e siga o passo a passo que aparece.\n\n' +
      'Depois, abra pelo ícone Gastos na tela do celular e crie sua conta.';
  }
  // v10: QR Code do convite (para quem está perto: a pessoa aponta a câmera do celular). Biblioteca qrcode-generator (MIT).
  let qrCarregando = null;
  function carregarQr() {
    if (window.qrcode) return Promise.resolve();
    if (!qrCarregando) {
      qrCarregando = new Promise((ok, falhou) => {
        const sc = document.createElement('script');
        sc.src = 'vendor/qrcode.js';
        sc.onload = () => ok();
        sc.onerror = () => { qrCarregando = null; falhou(new Error('não carregou')); };
        document.head.appendChild(sc);
      });
    }
    return qrCarregando;
  }
  async function mostrarQrConvite() {
    const link = linkConvite();
    if (!link) return;
    let svg = '';
    try {
      await carregarQr();
      window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'] || window.qrcode.stringToBytes;
      const qr = window.qrcode(0, 'M');
      qr.addData(link);
      qr.make();
      svg = qr.createSvgTag({ cellSize: 8, margin: 16, scalable: true, alt: 'QR Code do convite' }).replace('fill="black"', 'fill="#1d3a5c"');
    } catch (e) {
      aviso('Não foi possível montar o QR Code agora. Use o Copiar link.', 4000);
      return;
    }
    const j = abrirJanela('<div class="qr-caixa"><h3>🔳 QR Code do convite</h3><p class="dica-txt">Peça para a pessoa apontar a <b>câmera do celular</b> para este código e tocar no link que aparecer.</p>' +
      `<div class="qr-img">${svg}</div><p class="dica-txt">O código do grupo já vai junto.</p>` +
      '<div class="botoes-j"><button class="botao primario" type="button" data-qr-fechar>Fechar</button></div></div>');
    j.querySelector('[data-qr-fechar]').onclick = () => fecharJanela();
  }
  /**
   * v6: quantos lançamentos a pessoa fez: os gastos + os do veículo (abastecimento, manutenção e despesas; a galeria não conta).
   * Cada manutenção conta 1, com quantos itens tiver.
   */
  function contagemDe(c) {
    const regs = (D.registros || []).filter(r => r.contaId === c.id && !r.excluido && r.tipo !== 'galeria');
    const ab = regs.filter(r => r.tipo === 'abastecimento').length;
    const man = regs.filter(r => r.tipo === 'manutencao').length;
    const desp = regs.length - ab - man;
    const g = Number(c.lancamentos) || 0;
    const partes = [];
    if (g) partes.push('🧾 ' + plural(g, '1 gasto', '# gastos'));
    if (ab) partes.push('⛽ ' + plural(ab, '1 abastecimento', '# abastecimentos'));
    if (man) partes.push('🔧 ' + plural(man, '1 manutenção', '# manutenções'));
    if (desp) partes.push('📄 ' + plural(desp, '1 despesa do veículo', '# despesas do veículo'));
    return { total: g + regs.length, gastos: g, ab, man, desp, regs, partes: (ab || man || desp) ? partes.join(' · ') : '' };
  }
  RENDER.pessoas = () => {
    const contas = (D.contas || []).filter(c => !c.excluido).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    $('pessoas-sub').textContent = plural(contas.length, '1 conta', '# contas');
    let html = '';
    const ped = pedidosCadastroPendentes();
    const pedS = D.pedidosSenha || [];
    if (ped.length || pedS.length) html += '<div class="secao">Pedidos</div>';
    ped.forEach(p => {
      const antiga = p.contaExcluidaId ? contaPorId(p.contaExcluidaId) : null;
      html += `<div class="pedido"><div class="t">🆕 ${esc(p.nome)} quer se cadastrar de novo</div><div class="s">Pedido de cadastro · ${esc(p.motivo)} · ${quandoCurto(p.criadoEm)}` +
        `${p.whatsapp ? '<br>WhatsApp ' + esc(zapTexto(p.whatsapp)) : ''}${p.email ? ' · ' + esc(p.email) : ''}</div><div class="bts">` +
        `<button class="botao pequeno primario" type="button" data-cadastro="${esc(p.id)}" data-acao="nova">Aceitar como conta nova</button>` +
        (antiga && antiga.excluido ? `<button class="botao pequeno" type="button" data-cadastro="${esc(p.id)}" data-acao="restaurar">Aceitar e trazer os dados</button>` : '') +
        `<button class="botao pequeno perigo" type="button" data-cadastro="${esc(p.id)}" data-acao="recusar">Recusar</button></div></div>`;
    });
    pedS.forEach(p => {
      html += `<div class="pedido senha"><div class="t">🔑 ${esc(p.nome)} esqueceu a senha</div><div class="s">Código: <span class="codigo">${esc(p.codigo)}</span> · pediu ${quandoCurto(p.pedidoEm)}</div>` +
        `<div class="bts"><a class="botao pequeno zap" target="_blank" rel="noopener" href="${esc(linkZap(p.whatsapp, textoCodigo(p)))}">Enviar pelo WhatsApp</a>` +
        `<button class="botao pequeno" type="button" data-cancelar-pedido="${esc(p.contaId)}">Cancelar pedido</button></div></div>`;
    });
    const org = contas.find(c => c.organizador);
    if (contas.length && !org) html += '<div class="alerta-caixa laranja coluna" style="margin-top:12px"><span><b>Escolha a conta do organizador</b> (a sua): abra a conta e toque em <b>Tornar organizador</b>. O organizador recebe no app os pedidos de senha, e o WhatsApp dele aparece para quem esqueceu a senha.</span></div>';
    else if (org && !org.whatsapp) html += `<div class="alerta-caixa laranja" style="margin-top:12px"><span>A conta do organizador (${esc(org.nome)}) ainda não tem WhatsApp.</span></div>`;
    html += '<div class="secao">Contas</div>';
    html += contas.length ? contas.map((c) => {
      const q = contagemDe(c); // v6: com os lançamentos dos veículos
      return `<div class="pessoa" data-pessoa="${esc(c.id)}"><div class="av">${esc(iniciais(c.nome).toUpperCase())}</div>` +
        `<div style="min-width:0"><div class="n">${esc(c.nome)}${c.organizador ? '<span class="org">★ Organizador</span>' : ''}</div>` +
        `<div class="s">${c.whatsapp ? esc(zapTexto(c.whatsapp)) : '<span style="color:var(--vermelho)">sem WhatsApp</span>'} · ${plural(c.aparelhos.filter(a => a.conectado).length, '1 celular', '# celulares')}</div>` +
        (q.partes ? `<div class="s conta">${q.partes}</div>` : '') + '</div>' +
        `<div class="d"><b>${q.total}</b>${q.total === 1 ? 'lançamento' : 'lançamentos'}</div></div>`;
    }).join('') : '<div class="vazio-adm">Nenhuma conta criada ainda.</div>';
    const link = linkConvite();
    html += '<div class="caixa"><h4>🔗 Link de convite</h4>' + (link
      ? `<p class="dica-txt">A pessoa só cria a conta, sem digitar o código.</p><div class="acoes" style="margin:6px 0 0"><button class="botao pequeno" type="button" data-copiar-convite>Copiar link</button>` +
        `<a class="botao pequeno zap" target="_blank" rel="noopener" href="${esc('https://wa.me/?text=' + encodeURIComponent(msgConvite()))}">Enviar pelo WhatsApp</a>` +
        '<button class="botao pequeno" type="button" data-qr-convite>🔳 Mostrar QR Code</button></div>'
      : '<p class="dica-txt">O endereço do app ainda não é conhecido.</p>') +
      '<button class="mini-btn" type="button" data-ir-convite>Endereço do app ›</button></div>';
    const antigos = D.aparelhosSemConta || [];
    if (antigos.length) {
      html += '<div class="caixa"><h4>Celulares da versão anterior (sem conta)</h4><p class="dica-txt">Quando a pessoa criar a conta (ou entrar) nesse celular, os lançamentos passam para a conta sozinhos.</p>' +
        antigos.map(a => `<div class="lin"><span>${esc(a.nomeInformado || '—')} · ${esc(a.modelo || 'celular')}<div class="sub">${a.lancamentos} lançamento(s) · último contato ${dataHora(a.ultimoUso)}</div></span></div>`).join('') + '</div>';
    }
    $('pessoas-corpo').innerHTML = html;
  };
  async function copiar(texto) {
    try { await navigator.clipboard.writeText(texto); } catch (e) {
      const t = document.createElement('textarea'); t.value = texto; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    }
    aviso('Link copiado.');
  }
  $('pessoas-corpo').addEventListener('click', async (e) => {
    const t = e.target;
    const p = t.closest('[data-pessoa]');
    if (p) { ir('pessoa', { id: p.dataset.pessoa }); return; }
    if (t.closest('[data-copiar-convite]')) { copiar(linkConvite()); return; }
    if (t.closest('[data-qr-convite]')) { mostrarQrConvite(); return; } // v10
    if (t.closest('[data-ir-convite]')) { ir('convite'); return; }
    const cp = t.closest('[data-cancelar-pedido]');
    if (cp) {
      if (!(await confirmar('Cancelar este pedido de senha? O código deixa de valer.', 'Cancelar pedido'))) return;
      if (await tentar(chamar('admCancelarPedidoSenha', cp.dataset.cancelarPedido), 'Pedido cancelado.')) await carregar();
      return;
    }
    const cad = t.closest('[data-cadastro]');
    if (cad) {
      const ped = (D.pedidosCadastro || []).find(x => x.id === cad.dataset.cadastro);
      if (!ped) return;
      const acao = cad.dataset.acao;
      const textos = {
        nova: [`Aceitar o cadastro de ${ped.nome} como uma conta nova? Ela começa do zero. Os dados antigos (se ainda estiverem nos Excluídos) continuam lá até o prazo acabar.`, 'Aceitar como conta nova'],
        restaurar: [`Aceitar e trazer de volta os dados de ${ped.contaExcluidaNome} (lançamentos e veículos)? A pessoa entra com o nome e a senha que escolheu agora.`, 'Aceitar e trazer de volta'],
        recusar: [`Recusar o cadastro de ${ped.nome}?`, 'Recusar']
      };
      if (!(await confirmar(textos[acao][0], textos[acao][1], { perigo: acao === 'recusar' }))) return;
      const r = await tentar(chamar('admResolverPedidoCadastro', ped.id, acao));
      if (r) {
        aviso(acao === 'recusar' ? 'Pedido recusado.' : `Aceito. Avise ${primeiroNome(ped.nome)} para tocar em "Já tenho conta" e entrar.`, 6000);
        await carregar();
      }
    }
  });

  // ---------------- Pessoa ----------------
  RENDER.pessoa = ({ id }) => {
    const c = contaPorId(id);
    if (!c || c.excluido) return false;
    $('pessoa-titulo').textContent = c.nome;
    $('pessoa-sub').textContent = 'conta criada em ' + (c.criadaEm ? new Date(c.criadaEm).toLocaleDateString('pt-BR') : '—');
    const veics = (D.veiculos || []).filter(v => v.contaId === id && !v.excluido);
    const total = D.lancamentos.filter(l => l.contaId === id && !l.excluido).reduce((s, l) => s + (Number(l.valorTotal) || 0), 0);
    let html = '<div class="conteudo-adm">' +
      `<label for="pe-nome">Nome e sobrenome <small>(usado para entrar no app)</small></label><div class="edit-lin"><input id="pe-nome" value="${esc(c.nome)}"><button type="button" data-salvar="nome">Salvar</button></div>` +
      `<label for="pe-zap">WhatsApp</label><div class="edit-lin"><input id="pe-zap" inputmode="tel" placeholder="(83) 99999-8888" value="${esc(zapTexto(c.whatsapp))}"><button type="button" data-salvar="zap">Salvar</button></div>` +
      (c.whatsapp ? `<a class="dica-txt" target="_blank" rel="noopener" href="${esc(linkZap(c.whatsapp))}">abrir conversa no WhatsApp</a>` : '') +
      `<label for="pe-email">E-mail</label><div class="edit-lin"><input id="pe-email" type="email" placeholder="nome@gmail.com" value="${esc(c.email || '')}"><button type="button" data-salvar="email">Salvar</button></div></div>`;
    html += '<div class="caixa"><h4>Celulares</h4>' + (c.aparelhos.length ? c.aparelhos.map(a =>
      `<div class="lin"><div>${celularHtml(a.modeloNome, a.modelo)}${a.android ? ' · Android ' + esc(a.android) : ''}<div class="sub">último contato ${quandoCurto(a.ultimoUso)}${a.versaoApp ? ' · app ' + esc(a.versaoApp) : ''}</div></div>` +
      (a.conectado ? `<button class="botao pequeno" type="button" data-desconectar="${esc(a.aparelhoId)}">Desconectar</button>` : '<span class="sub">desconectado</span>') + '</div>').join('')
      : '<p class="dica-txt">Nenhum celular.</p>') + '</div>';
    html += '<div class="det">' +
      `<div class="lin"><span>Último acesso</span><span>${quandoCurto(c.ultimoAcesso)}</span></div>` +
      `<div class="lin"><span>Lançamentos</span><span><a href="#" data-ver-lanc>${c.lancamentos} · ${brl(total)} ›</a></span></div>` +
      (() => { // v6: os lançamentos dos veículos também
        const q = contagemDe(c);
        if (!q.regs.length) return '';
        const tot = q.regs.reduce((s2, r) => s2 + (Number(r.valor) || 0), 0);
        return `<div class="lin"><span>Nos veículos</span><span>${[q.ab ? '⛽ ' + q.ab : '', q.man ? '🔧 ' + q.man : '', q.desp ? '📄 ' + q.desp : ''].filter(Boolean).join(' · ')} · ${brl(tot)}</span></div>` +
          `<div class="lin"><span><b>Total de lançamentos</b></span><span><b>${q.total}</b></span></div>`;
      })() +
      `<div class="lin"><span>Veículos</span><span>${veics.length ? veics.map(v => esc(nomeVeic(v))).join('<br>') : '—'}</span></div>` +
      `<div class="lin"><span>Senha alterada</span><span>${c.senhaAlteradaEm ? dataHora(c.senhaAlteradaEm) : '—'}</span></div></div>`;
    html += '<div class="acoes"><button class="botao" type="button" data-nova-senha>🔑 Definir nova senha</button>' +
      (c.organizador ? '<button class="botao" type="button" disabled>★ É o organizador</button>' : '<button class="botao" type="button" data-organizador>★ Tornar organizador</button>') + '</div>' +
      '<div style="margin:0 14px 20px"><button class="botao perigo grande" style="min-height:48px;font-size:16px" type="button" data-excluir-pessoa>Excluir pessoa</button></div>';
    $('pessoa-corpo').innerHTML = html;
    $('pessoa-corpo').querySelectorAll('[data-salvar]').forEach(b => vigiarSalvar(b.closest('.edit-lin'), b)); // v7
    return true;
  };
  $('pessoa-corpo').addEventListener('click', async (e) => {
    const t = e.target;
    const c = contaPorId(DADOS.id);
    if (!c) return;
    const s = t.closest('[data-salvar]');
    if (s) {
      const q = s.dataset.salvar;
      if (q === 'nome') {
        const r = await tentar(chamar('admRenomearConta', c.id, $('pe-nome').value.trim()));
        if (r) { aviso('Nome salvo. Avise a pessoa: ela entra com o nome novo.', 5000); await carregar(); }
      } else if (q === 'zap') {
        const r = await tentar(chamar('admSalvarWhatsapp', c.id, $('pe-zap').value.trim()));
        if (r) { aviso(r.whatsapp ? 'WhatsApp salvo.' : 'WhatsApp removido.'); await carregar(); }
      } else {
        const r = await tentar(chamar('admSalvarEmail', c.id, $('pe-email').value.trim()));
        if (r) { aviso(r.email ? 'E-mail salvo.' : 'E-mail removido.'); await carregar(); }
      }
      return;
    }
    if (t.closest('[data-ver-lanc]')) { e.preventDefault(); Object.keys(F).forEach(k => { F[k] = ''; }); F.part = c.nome; LANC_ABA = 'lista'; irAba('lanc'); return; }
    const dc = t.closest('[data-desconectar]');
    if (dc) {
      if (!(await confirmar('Desconectar este celular? A pessoa vai precisar entrar de novo com nome e senha nele.', 'Desconectar'))) return;
      if (await tentar(chamar('admDesconectarAparelho', dc.dataset.desconectar), 'Celular desconectado.')) await carregar();
      return;
    }
    if (t.closest('[data-nova-senha]')) {
      const v = await pedirTexto('Nova senha para ' + c.nome, 'Use pelo menos 4 caracteres (pode ser só números). Depois passe a senha para a pessoa. Os celulares já conectados continuam funcionando.', { botao: 'Salvar senha' });
      if (v == null) return;
      if (await tentar(chamar('admDefinirSenha', c.id, v), 'Senha nova definida para ' + c.nome + '.')) await carregar();
      return;
    }
    if (t.closest('[data-organizador]')) {
      if (!(await confirmar(`Tornar "${c.nome}" o organizador? Essa conta passa a receber no app os pedidos de senha nova, e o WhatsApp dela aparece para quem esqueceu a senha.`, 'Tornar organizador'))) return;
      if (await tentar(chamar('admDefinirOrganizador', c.id), c.nome + ' agora é o organizador.')) await carregar();
      return;
    }
    if (t.closest('[data-excluir-pessoa]')) await excluirConta(c);
  });
  async function excluirConta(c) {
    const id = c.id;
    const lancs = D.lancamentos.filter(l => l.contaId === id && !l.excluido);
    const veics = (D.veiculos || []).filter(v => v.contaId === id && !v.excluido);
    const ids = {}; veics.forEach(v => { ids[v.id] = true; });
    const gastos = (D.registros || []).filter(r => ids[r.veiculoId] && !r.excluido);
    const emOutros = (D.registros || []).filter(r => r.contaId === id && !ids[r.veiculoId] && !r.excluido);
    const soma = (l, campo) => l.reduce((s, x) => s + (Number(x[campo]) || 0), 0);
    const resumo = `<p>Vai junto para os <b>Excluídos</b> (30 dias para restaurar):</p><ul><li><b>${lancs.length}</b> lançamento(s) · ${brl(soma(lancs, 'valorTotal'))}</li>` +
      (veics.length ? veics.map(v => { const g = gastos.filter(r => r.veiculoId === v.id); return `<li>🚗 ${esc(nomeVeic(v))} com <b>${g.length}</b> gasto(s) · ${brl(soma(g.filter(r => r.tipo !== 'galeria'), 'valor'))}</li>`; }).join('') : '<li>nenhum veículo</li>') + '</ul>' +
      (emOutros.length ? `<p class="dica-txt">Os ${emOutros.length} gasto(s) que ${esc(primeiroNome(c.nome))} lançou em veículos de outras pessoas ficam nesses veículos, como “por ${esc(primeiroNome(c.nome))} (conta excluída)”.</p>` : '') +
      '<p class="dica-txt">No celular dela, o app sai da conta e avisa que a conta foi excluída. Se ela se cadastrar de novo com os mesmos dados, chega um pedido para você aprovar.</p>';
    const texto = await confirmarDuasVezes('Excluir ' + c.nome + '?', resumo, `Para confirmar, digite o nome da pessoa: <b>${esc(c.nome)}</b>`, (v) => chaveNome(v) === chaveNome(c.nome), 'Excluir pessoa');
    if (texto == null) return;
    const r = await tentar(chamar('admExcluirConta', id, texto));
    if (r) {
      aviso(`${c.nome} foi para os Excluídos (${r.lancamentos} lançamento(s), ${r.veiculos} veículo(s)).`, 5000);
      voltar();
      await carregar();
    }
  }

  // ---------------- Veículos ----------------
  RENDER.veiculos = () => {
    const vs = (D.veiculos || []).filter(v => !v.excluido);
    const regs = (D.registros || []).filter(r => !r.excluido);
    const nomes = {};
    vs.forEach(v => { nomes[v.contaId] = v.participante; });
    const visiveis = vs.filter(v => !VF.part || v.contaId === VF.part).sort((a, b) => String(a.modelo).localeCompare(String(b.modelo), 'pt-BR'));
    const doTipo = (r) => !VF.tipo || (VF.tipo === 'despesas' ? DESPESAS.includes(r.tipo) : r.tipo === VF.tipo);
    const totalDe = (v) => regs.filter(r => r.veiculoId === v.id && r.tipo !== 'galeria' && doTipo(r)).reduce((s, r) => s + (Number(r.valor) || 0), 0);
    const total = visiveis.reduce((s, v) => s + totalDe(v), 0);
    $('veiculos-sub').textContent = `${plural(visiveis.length, '1 veículo', '# veículos')} · ${brl(total)}`;
    let html = '<div class="conteudo-adm" style="padding-bottom:0"><div class="grade2">' +
      `<div><label for="vf-part">Pessoa</label><select id="vf-part">${opcoesHtml(Object.keys(nomes).map(k => ({ valor: k, rotulo: nomes[k] })).sort((a, b) => a.rotulo.localeCompare(b.rotulo)), VF.part, 'Todas')}</select></div>` +
      `<div><label for="vf-tipo">Tipo de gasto</label><select id="vf-tipo">${opcoesHtml([['abastecimento', 'Abastecimento'], ['manutencao', 'Manutenção'], ['despesas', 'Despesas'], ...DESPESAS.map(t => [t, '· ' + TIPO_REG[t][1]])].map(x => ({ valor: x[0], rotulo: x[1] })), VF.tipo, 'Todos')}</select></div></div></div>`;
    html += visiveis.length ? '<div style="margin-top:12px">' + visiveis.map(v => {
      const comps = (D.compartilhamentos || []).filter(c => c.veiculoId === v.id);
      const n = regs.filter(r => r.veiculoId === v.id && doTipo(r)).length;
      return `<div class="cartao" data-veiculo="${esc(v.id)}"><div class="corpo"><div class="desc">${iconeVeic(v)} ${esc(v.modelo)} · ${esc(v.placa)}</div>` +
        `<div class="meta">${esc([v.cor || 'sem cor', [v.montadora, v.ano].filter(Boolean).join(' '), v.participante].filter(Boolean).join(' · '))}` +
        `${comps.length ? '<br>👥 com ' + esc(comps.map(c => c.nome).join(', ')) : ''}<br>${plural(n, '1 gasto', '# gastos')}</div></div>` +
        `<div class="direita"><span class="valor">${brl(totalDe(v))}</span></div></div>`;
    }).join('') + '</div>' : '<div class="vazio-adm">Nenhum veículo.</div>';
    $('veiculos-corpo').innerHTML = html;
  };
  $('veiculos-corpo').addEventListener('change', (e) => {
    if (e.target.id === 'vf-part') VF.part = e.target.value;
    if (e.target.id === 'vf-tipo') VF.tipo = e.target.value;
    RENDER.veiculos();
  });
  $('veiculos-corpo').addEventListener('click', (e) => {
    const c = e.target.closest('[data-veiculo]');
    if (c) { VG = VF.tipo; ir('veiculo', { id: c.dataset.veiculo }); }
  });
  // v6: segurar o veículo: Editar (tudo do cadastro) ou Relatório (as mesmas telas do app; a pessoa não fica sabendo)
  aoSegurar($('veiculos-corpo'), '[data-veiculo]', (c) => {
    const id = c.dataset.veiculo;
    menuSegurar(c, [
      { ic: '✏️', texto: 'Editar', sub: 'todas as informações do veículo', acao: () => ir('veiculo-editar', { id }) },
      { ic: '📊', texto: 'Relatório', sub: 'as mesmas telas do app', acao: () => RelAdm.abrir(id) }
    ]);
  });

  // ---------------- Veículo ----------------
  // v4: manutenção com itens (qtd × valor de cada) e o desconto do abastecimento
  function nomeManutencao(r) {
    const nome = String(r.descricao || '').split('\n')[0].trim();
    if (nome) return nome;
    const it = (r.itens || []).filter(i => i.nome);
    if (!it.length) return 'Manutenção';
    return it[0].nome + (it.length > 1 ? ` e mais ${it.length - 1} ${it.length === 2 ? 'item' : 'itens'}` : '');
  }
  function itensManHtml(r) {
    const it = r.itens || [];
    if (!it.length) return '';
    const qtd = (q) => String(Math.round((Number(q) || 1) * 1000) / 1000).replace('.', ',');
    const soma = it.reduce((t, i) => t + (Number(i.valor) || 0), 0);
    const dif = Math.round((soma - (Number(r.valor) || 0)) * 100) / 100;
    return `<div class="secao">Serviços e peças (${it.length})</div><div class="det">` +
      it.map(i => `<div class="lin"><span>${esc(i.nome || '(sem nome)')}${Number(i.qtd) !== 1 && i.qtd != null ? `<br><small class="dica-txt">${qtd(i.qtd)} × ${brlUnit(i.unitario != null ? i.unitario : (Number(i.valor) || 0) / (Number(i.qtd) || 1))}</small>` : ''}</span>` +
        `<span>${i.valor != null ? brl(i.valor) : '—'}</span></div>`).join('') +
      (Math.abs(dif) >= 0.01 ? `<div class="lin"><span>Soma dos itens</span><span>${brl(soma)}</span></div><div class="lin"><span>${dif > 0 ? 'Desconto' : 'Diferença'}</span><span>${dif > 0 ? '− ' + brl(dif) : brl(-dif)}</span></div>` : '') +
      `<div class="lin"><span><b>Total</b></span><span><b>${brl(r.valor)}</b></span></div></div>`;
  }
  function cartaoGasto(r) {
    const t = TIPO_REG[r.tipo] || ['•', r.tipo];
    let titulo = t[1];
    if (r.tipo === 'abastecimento' && r.combustivel) titulo += ' · ' + r.combustivel;
    if ((r.tipo === 'outros' || r.tipo === 'galeria') && r.descricao) titulo = String(r.descricao).split('\n')[0];
    if (r.tipo === 'manutencao') titulo = nomeManutencao(r);
    const meta = [dataDia(r.data).slice(0, 5), r.hodometro != null ? km(r.hodometro) : '', r.tipo === 'abastecimento' && r.litros ? String(r.litros).replace('.', ',') + ' L' : '',
      r.tanqueCheio ? 'tanque cheio' : '', Number(r.desconto) > 0 ? 'desconto ' + brl(r.desconto) : '',
      r.tipo === 'manutencao' && (r.itens || []).length ? (r.itens.length === 1 ? '1 item' : r.itens.length + ' itens') : '', r.formaPagamento].filter(Boolean).join(' · ');
    const fotos = (D.arquivos[r.id] || []).filter(a => a.tipo === 'foto').length;
    return `<div class="cartao" data-gasto="${esc(r.id)}"><div class="corpo"><div class="desc">${t[0]} ${esc(titulo)}</div>` +
      `<div class="meta"><span class="quem">${esc(primeiroNome(String(r.participante || '').replace(/\s*\(conta excluída\)$/, '')))}${/\(conta excluída\)$/.test(r.participante || '') ? ' (excluída)' : ''}</span>${esc(meta)}${fotos ? ' · 📷' + (fotos > 1 ? fotos : '') : ''}</div></div>` +
      `<div class="direita"><span class="valor">${r.tipo === 'galeria' ? '📷' : brl(r.valor)}</span>${r.status && r.status !== 'confirmado' ? seloSit(r) : ''}</div></div>`;
  }
  /** v3: ℹ️ do veículo (folha de baixo): o cadastro todo e as fotos. */
  function infoVeiculo(v) {
    const comps = (D.compartilhamentos || []).filter(c => c.veiculoId === v.id);
    const fotos = (D.arquivos[v.id] || []).filter(a => a.tipo === 'foto');
    const lin = (r, val) => `<div class="lin"><span>${r}</span><span>${val || '<span class="dica-txt">—</span>'}</span></div>`;
    const j = abrirJanela('<h3>ℹ️ Informações do veículo</h3><div class="det info-veic">' +
      lin('Tipo', v.tipo === 'moto' ? '🏍️ Moto' : '🚗 Carro') + // v8
      lin('Montadora', esc(v.montadora)) + lin('Modelo', esc(v.modelo)) + lin('Ano', v.ano ? esc(String(v.ano)) : '') + lin('Placa', esc(v.placa)) +
      lin('Cor', esc(v.cor)) + lin('Tanque', Number(v.tanque) > 0 ? String(v.tanque).replace('.', ',') + ' litros' : '') + // v5
      lin('Pneus (troca antiga)', v.pneusInicio ? Object.keys(v.pneusInicio).map(k => `${NOMES_PNEU[k] || k}: ${v.pneusInicio[k].data ? v.pneusInicio[k].data.split('-').reverse().join('/') : ''}${v.pneusInicio[k].km != null ? ' · ' + km(v.pneusInicio[k].km) : ''}`).map(esc).join('<br>') : '') +
      lin('Observação', v.observacao ? `<span class="info-obs">${esc(v.observacao)}</span>` : '') + lin('Dono', esc(v.participante)) +
      lin('Compartilhado com', comps.length ? comps.map(c => esc(c.nome) + (c.situacao === 'pendente' ? ' <small>(pendente)</small>' : '')).join(', ') : 'ninguém') +
      lin('Cadastrado em', v.criadoEm ? dataHora(v.criadoEm) : '') + '</div>' +
      `<div class="secao" style="margin:14px 0 6px">Fotos</div>` +
      (fotos.length ? '<div class="fotos-veic">' + fotos.map(a => `<button class="anexo" type="button" data-arq="${esc(a.driveId)}" data-tipo="foto">📷<small>carregando…</small></button>`).join('') + '</div>'
        : '<p class="dica-txt">Nenhuma foto.</p>') +
      '<div class="botoes-j"><button class="botao primario" type="button" data-fechar-info>Fechar</button></div>', { deBaixo: true });
    j.querySelector('[data-fechar-info]').onclick = () => fecharJanela();
    // as miniaturas vão aparecendo (cada foto vem do Drive)
    j.querySelectorAll('[data-arq]').forEach(async (b) => {
      try { const src = await baixarArquivo(b.dataset.arq); if (b.isConnected) b.innerHTML = `<img src="${src}" alt="foto do veículo">`; }
      catch (e) { if (b.isConnected) b.innerHTML = '📷<small>tocar para ver</small>'; }
    });
  }
  /** v15: as fotos tiradas no cadastro do veículo (o cartão "Fotos do veículo" da Galeria). */
  function fotosDoCadastro(v) {
    const fotos = (D.arquivos[v.id] || []).filter(a => a.tipo === 'foto');
    const j = abrirJanela(`<h3>🚗 Fotos do veículo</h3><p class="dica-txt">${plural(fotos.length, '1 foto tirada', '# fotos tiradas')} ao cadastrar o ${esc(nomeVeic(v))}. Toque numa foto para ver grande.</p>` +
      '<div class="fotos-veic">' + fotos.map(a => `<button class="anexo" type="button" data-arq="${esc(a.driveId)}" data-tipo="foto">📷<small>carregando…</small></button>`).join('') + '</div>' +
      '<div class="botoes-j"><button class="botao primario" type="button" data-fechar-fotos>Fechar</button></div>', { deBaixo: true });
    j.querySelector('[data-fechar-fotos]').onclick = () => fecharJanela();
    j.querySelectorAll('[data-arq]').forEach(async (b) => {
      try { const src = await baixarArquivo(b.dataset.arq); if (b.isConnected) b.innerHTML = `<img src="${src}" alt="foto do veículo">`; }
      catch (e) { if (b.isConnected) b.innerHTML = '📷<small>tocar para ver</small>'; }
    });
  }
  $('veiculo-info').onclick = () => { const v = veiculoPorId(DADOS.id); if (v) infoVeiculo(v); };

  RENDER.veiculo = ({ id }) => {
    const v = veiculoPorId(id);
    if (!v || v.excluido) return false;
    $('veiculo-titulo').textContent = `${v.modelo} · ${v.placa}`;
    $('veiculo-sub').textContent = v.participante;
    const regs = (D.registros || []).filter(r => r.veiculoId === id && !r.excluido)
      .sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')) || (b.criadoEm || 0) - (a.criadoEm || 0));
    const comps = (D.compartilhamentos || []).filter(c => c.veiculoId === id);
    const total = regs.filter(r => r.tipo !== 'galeria').reduce((s, r) => s + (Number(r.valor) || 0), 0);
    let html = `<div class="vtopo"><div class="n">${esc(v.modelo)}${v.cor ? ' · ' + esc(v.cor) : ' · <span style="color:var(--vermelho)">sem cor</span>'}</div>` +
      `<div class="s">${esc([v.montadora, v.ano].filter(Boolean).join(' '))} · ${plural(regs.length, '1 gasto', '# gastos')} · ${brl(total)}</div>` +
      (v.observacao ? `<div class="s" style="margin-top:6px;white-space:pre-wrap">📝 ${esc(v.observacao)}</div>` : '') +
      (comps.length ? '<div class="comp">👥 Compartilhado com ' + comps.map(c => `<b>${esc(c.nome)}</b>${c.situacao === 'pendente' ? ' <small>(pendente)</small>' : ''} <button class="tirar" type="button" data-tirar="${esc(c.id)}">✕ tirar</button>`).join(' ') + '</div>' : '') +
      '<div class="acoes" style="margin:12px 0 0"><button class="botao pequeno" type="button" data-editar-veic>Editar veículo</button><button class="botao pequeno perigo" type="button" data-excluir-veic>Excluir veículo</button></div></div>';
    const tipos = [['', 'Todos'], ['abastecimento', '⛽ Abastecimento'], ['manutencao', '🔧 Manutenção'], ['despesas', '🧾 Despesas'], ['galeria', '📷 Galeria']];
    html += '<div class="chips" style="padding-top:2px">' + tipos.map(([k, r]) => `<button type="button" class="chip${VG === k ? ' on' : ''}" data-vg="${k}">${r}</button>`).join('') + '</div>';
    const lista = regs.filter(r => !VG || (VG === 'despesas' ? DESPESAS.includes(r.tipo) : r.tipo === VG));
    // v15: na Galeria, as fotos tiradas no cadastro do veículo aparecem primeiro, num cartão só (como no app)
    const fotosCad = VG === 'galeria' ? (D.arquivos[v.id] || []).filter(a => a.tipo === 'foto') : [];
    if (fotosCad.length) {
      html += `<div class="cartao cartao-cadastro" data-fotos-veic="${esc(v.id)}" role="button" tabindex="0"><div class="corpo"><div class="desc">🚗 Fotos do veículo</div>` +
        `<div class="meta">${plural(fotosCad.length, '1 foto', '# fotos')} · tiradas no cadastro</div></div>` +
        `<div class="direita"><span class="valor">📷 ${fotosCad.length}</span><span class="selo cadastro">Cadastro</span></div></div>`;
    }
    // v15: a frase de "vazio" de cada aba
    const VAZIO = { '': 'Não há gastos neste veículo.', abastecimento: 'Não há abastecimentos.', manutencao: 'Não há manutenções.', despesas: 'Não há despesas.', galeria: 'Não há fotos na galeria.' };
    if (!lista.length && !fotosCad.length) html += `<div class="vazio-adm">${VAZIO[VG || ''] || 'Não há gastos aqui.'}</div>`;
    let mes = '';
    lista.forEach(r => {
      const m = String(r.data || '').slice(0, 7);
      if (m !== mes) { mes = m; const [a, mm] = m.split('-'); html += `<div class="dia">${MESES[Number(mm) - 1] || ''} de ${a || ''}</div>`; }
      html += cartaoGasto(r);
    });
    $('veiculo-corpo').innerHTML = html;
    return true;
  };
  $('veiculo-corpo').addEventListener('click', async (e) => {
    const t = e.target;
    const v = veiculoPorId(DADOS.id);
    if (!v) return;
    const vg = t.closest('[data-vg]');
    if (vg) {
      const fileira = vg.closest('.chips');
      const x = fileira ? fileira.scrollLeft : 0; // v6: a fileira de abas fica onde você deixou
      VG = vg.dataset.vg;
      RENDER.veiculo(DADOS);
      const nova = $('veiculo-corpo').querySelector('.chips');
      if (nova) nova.scrollLeft = x;
      return;
    }
    const g = t.closest('[data-gasto]');
    if (g) { ir('gasto', { id: g.dataset.gasto }); return; }
    if (t.closest('[data-fotos-veic]')) { fotosDoCadastro(v); return; } // v15
    if (t.closest('[data-editar-veic]')) { ir('veiculo-editar', { id: v.id }); return; }
    const tc = t.closest('[data-tirar]');
    if (tc) {
      const c = (D.compartilhamentos || []).find(x => x.id === tc.dataset.tirar);
      if (!c) return;
      if (!(await confirmar(`Tirar ${c.nome} do compartilhamento do ${nomeVeic(v)}? O veículo some do celular de ${primeiroNome(c.nome)}. Os gastos que ${primeiroNome(c.nome)} lançou continuam no veículo.`, 'Tirar do compartilhamento', { perigo: true }))) return;
      if (await tentar(chamar('admRemoverCompartilhamento', c.id), 'Compartilhamento removido.')) await carregar();
      return;
    }
    if (t.closest('[data-excluir-veic]')) {
      const gastos = (D.registros || []).filter(r => r.veiculoId === v.id && !r.excluido);
      const comps = (D.compartilhamentos || []).filter(c => c.veiculoId === v.id);
      const resumo = `<p>Excluir o veículo <b>${esc(nomeVeic(v))}</b> de ${esc(v.participante)}? Vai junto para os <b>Excluídos</b> (30 dias para restaurar):</p><ul>` +
        `<li><b>${gastos.length}</b> gasto(s) · ${brl(gastos.filter(r => r.tipo !== 'galeria').reduce((s, r) => s + (Number(r.valor) || 0), 0))}</li>` +
        (comps.length ? `<li>Compartilhado com ${esc(comps.map(c => c.nome).join(', '))} (deixam de ver o veículo)</li>` : '') + '</ul>';
      const texto = await confirmarDuasVezes('Excluir veículo', resumo, `Para confirmar, digite a placa: <b>${esc(v.placa)}</b>`, (x) => chavePlaca(x) === chavePlaca(v.placa), 'Excluir o veículo');
      if (texto == null) return;
      const r = await tentar(chamar('admExcluirVeiculo', v.id, texto));
      if (r) { aviso(`Veículo excluído (${r.gastos} gasto(s) foram junto).`); voltar(); await carregar(); }
    }
  });

  // ---------------- Veículo (editar) ----------------
  RENDER['veiculo-editar'] = ({ id }) => {
    const v = veiculoPorId(id);
    if (!v || v.excluido) return false;
    $('veiculo-editar-titulo').textContent = 'Editar veículo';
    $('veiculo-editar-sub').textContent = 'Dono: ' + v.participante;
    // v6: tudo do cadastro (tanque, pneus da troca antiga e fotos também)
    const ini = v.pneusInicio || {};
    const dataBr = (iso) => { const p = String(iso || '').split('-'); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : ''; };
    // v9: cada pneu com a sua marca e medida (como no app v16)
    const mmDe = (k) => (ini[k] ? [ini[k].marca, ini[k].medida].filter(Boolean).join(' ') : '');
    const pn = (k) => `<div class="pn-lin"><b>${NOMES_PNEU[k]}</b><input type="text" inputmode="numeric" placeholder="dd/mm/aaaa" data-pn-data="${k}" value="${esc(dataBr(ini[k] && ini[k].data))}">` +
      `<input inputmode="numeric" placeholder="km" data-pn-km="${k}" value="${ini[k] && ini[k].km != null ? Number(ini[k].km).toLocaleString('pt-BR') : ''}">` +
      `<input class="pn-mm" placeholder="Marca, modelo e medida" data-pn-mm="${k}" value="${esc(mmDe(k))}"></div>`;
    const fotos = (D.arquivos[v.id] || []).filter(a => a.tipo === 'foto');
    $('veiculo-editar-corpo').innerHTML = '<div class="conteudo-adm"><div class="aviso-silencio">🔕 ' + esc(primeiroNome(v.participante) || 'A pessoa') +
      ' recebe a mudança sozinha na próxima vez que o app sincronizar. Ela não é avisada.</div>' +
      `<label for="ve-tipo">Tipo</label><select id="ve-tipo"><option value="carro"${v.tipo === 'moto' ? '' : ' selected'}>🚗 Carro</option>` +
      `<option value="moto"${v.tipo === 'moto' ? ' selected' : ''}>🏍️ Moto</option></select>` + // v8
      `<div class="grade2"><div><label for="ve-montadora">Montadora</label><input id="ve-montadora" value="${esc(v.montadora)}"></div><div><label for="ve-modelo">Modelo</label><input id="ve-modelo" value="${esc(v.modelo)}"></div></div>` +
      `<div class="grade2"><div><label for="ve-ano">Ano</label><input id="ve-ano" inputmode="numeric" data-num="0" maxlength="4" value="${esc(v.ano || '')}"></div><div><label for="ve-placa">Placa</label><input id="ve-placa" value="${esc(v.placa)}"></div></div>` +
      `<div class="grade2"><div><label for="ve-cor">Cor</label><input id="ve-cor" value="${esc(v.cor || '')}"></div>` +
      `<div><label for="ve-tanque">Tanque <small>(litros)</small></label><input id="ve-tanque" inputmode="decimal" data-num="2" value="${v.tanque ? String(v.tanque).replace('.', ',') : ''}"></div></div>` +
      `<label for="ve-obs">Observação <small>(até 1000 letras)</small></label><textarea id="ve-obs" maxlength="1000" rows="3">${esc(v.observacao || '')}</textarea>` +
      '<div class="secao-ed">🛞 Pneus: troca antiga</div><p class="dica-txt" style="margin:0 0 8px">A troca de antes de usar o app (a mesma de Relatório › Pneus › Informar uma troca antiga). ' +
      'Deixe em branco o pneu que não tem.</p>' +
      '<div class="pn-ed" id="ve-pneus"><div class="pn-lin cab"><span></span><span>Data</span><span>Km</span></div>' + POS_PNEU(v.tipo).map(pn).join('') + '</div>' +
      '<div class="secao-ed">📷 Fotos do veículo <small>(mudam na hora)</small></div><div class="fotos-ed">' +
      fotos.map(a => `<div class="ft"><button class="anexo" type="button" data-arq="${esc(a.driveId)}" data-tipo="foto">📷<small>ver</small></button>` +
        `<button class="x" type="button" data-tirar-foto="${esc(a.id)}" aria-label="Tirar a foto">✕</button></div>`).join('') +
      '<label class="add" for="ve-foto"><span>＋</span>Adicionar</label><input type="file" id="ve-foto" accept="image/*" multiple hidden></div>' +
      '<p class="erro" id="ve-erro"></p>' +
      '<div class="acoes" style="margin:18px 0"><button class="botao" type="button" data-voltar-form>Cancelar</button><button class="botao primario" type="button" id="ve-salvar">Salvar</button></div></div>';
    EDIT = { id: v.id, orig: JSON.parse(JSON.stringify(v)), inicial: {} }; // v17
    $('veiculo-editar-corpo')._eram = new Map(camposEd().map(e => [chaveCampo(e), e.value]));
    vigiarSalvar($('veiculo-editar-corpo'), $('ve-salvar')); // v7
    // v8: carro ou moto: os pneus da troca antiga mudam (moto: 2, sem estepe)
    $('ve-tipo').addEventListener('change', () => {
      const caixa = $('ve-pneus');
      const guardados = {};
      caixa.querySelectorAll('[data-pn-data]').forEach((i) => { guardados[i.dataset.pnData] = { d: i.value, k: caixa.querySelector(`[data-pn-km="${i.dataset.pnData}"]`).value, m: caixa.querySelector(`[data-pn-mm="${i.dataset.pnData}"]`).value }; });
      caixa.innerHTML = '<div class="pn-lin cab"><span></span><span>Data</span><span>Km</span></div>' + POS_PNEU($('ve-tipo').value).map(pn).join('');
      caixa.querySelectorAll('[data-pn-data]').forEach((i) => { const g = guardados[i.dataset.pnData]; if (g) { i.value = g.d; caixa.querySelector(`[data-pn-km="${i.dataset.pnData}"]`).value = g.k; caixa.querySelector(`[data-pn-mm="${i.dataset.pnData}"]`).value = g.m; } });
    });
    return true;
  };
  /** v6: lê a foto, diminui (lado maior 1600 px) e manda para o veículo. */
  function fotoParaBase64(arquivo) {
    return new Promise((ok, erro) => {
      const img = new Image();
      const url = URL.createObjectURL(arquivo);
      img.onload = () => {
        const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * escala); c.height = Math.round(img.height * escala);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL('image/jpeg', 0.85).split(',')[1]);
      };
      img.onerror = () => { URL.revokeObjectURL(url); erro(new Error('Não deu para ler esta imagem.')); };
      img.src = url;
    });
  }
  $('veiculo-editar-corpo').addEventListener('change', async (e) => {
    if (e.target.id !== 've-foto' || !e.target.files.length) return;
    const id = DADOS.id;
    const arqs = [...e.target.files];
    let n = 0;
    for (const f of arqs) {
      try {
        const base64 = await fotoParaBase64(f);
        const fid = 'adm-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        if (await tentar(chamar('admFotoVeiculo', id, { id: fid, base64, mime: 'image/jpeg' }))) n++;
      } catch (err) { aviso(erroMsg(err), 5000); }
    }
    if (n) { aviso(n === 1 ? 'Foto adicionada.' : n + ' fotos adicionadas.'); await carregar(); }
  });
  $('veiculo-editar-corpo').addEventListener('click', async (e) => {
    if (e.target.closest('[data-voltar-form]')) { voltar(); return; }
    const tf = e.target.closest('[data-tirar-foto]');
    if (tf) {
      if (!(await confirmar('Tirar esta foto do veículo?', 'Tirar a foto', { perigo: true }))) return;
      if (await tentar(chamar('admExcluirFotoVeiculo', tf.dataset.tirarFoto), 'Foto tirada.')) await carregar();
      return;
    }
    if (e.target.id !== 've-salvar') return;
    $('ve-erro').textContent = '';
    // pneus da troca antiga: dd/mm/aaaa e km
    const pneus = {};
    let erroPneu = '';
    POS_PNEU($('ve-tipo').value).forEach((k) => {
      const tx = $('veiculo-editar-corpo').querySelector(`[data-pn-data="${k}"]`).value.trim();
      const kmTx = $('veiculo-editar-corpo').querySelector(`[data-pn-km="${k}"]`).value.replace(/\D/g, '');
      if (!tx && !kmTx) return;
      let data = '';
      if (tx) {
        const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(tx);
        if (!m) { erroPneu = `Data do pneu (${NOMES_PNEU[k]}) inválida: use dd/mm/aaaa.`; return; }
        data = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
      }
      pneus[k] = { data, km: kmTx ? Number(kmTx) : null };
      // v9: a marca e a medida de cada pneu (a medida vai separada, como no app)
      const { marca, medida } = Pneus._separarMarcaMedida($('veiculo-editar-corpo').querySelector(`[data-pn-mm="${k}"]`).value);
      if (marca) pneus[k].marca = marca;
      if (medida) pneus[k].medida = medida;
    });
    if (erroPneu) { $('ve-erro').textContent = erroPneu; return; }
    const tq = lerNumero($('ve-tanque').value);
    const tela = { montadora: $('ve-montadora').value, modelo: $('ve-modelo').value, ano: Number($('ve-ano').value) || '', placa: $('ve-placa').value, cor: $('ve-cor').value,
      observacao: $('ve-obs').value, tanque: tq == null ? '' : tq, pneusInicio: Object.keys(pneus).length ? pneus : null, tipo: $('ve-tipo').value }; // v8: tipo
    // v17: só o que mudou (os pneus: a troca antiga inteira, se algum mudou)
    const v0 = EDIT.orig;
    const chavePn = (p) => JSON.stringify(Object.keys(p || {}).sort().map(k => [k, p[k].data || '', p[k].km == null ? null : Number(p[k].km), p[k].marca || '', p[k].medida || '']));
    const d = {};
    Object.keys(tela).forEach((k) => {
      const igual = k === 'pneusInicio' ? chavePn(tela[k]) === chavePn(v0.pneusInicio) : k === 'tipo' ? (tela.tipo === 'moto') === (v0.tipo === 'moto') : String(tela[k] == null ? '' : tela[k]).trim() === String(v0[k] == null ? '' : v0[k]).trim();
      if (!igual) d[k] = tela[k];
    });
    if (!Object.keys(d).length) { voltar(); return; }
    e.target.disabled = true;
    const ok = await tentar(chamar('admSalvarVeiculo', DADOS.id, d), 'Veículo salvo.');
    if (ok) { await carregar(); voltar(); } else e.target.disabled = false;
  });

  // ---------------- v6: Relatório do veículo (as mesmas telas do app) ----------------
  function relatorioDe(prepararFn, idSub) {
    return (dados) => {
      const v = veiculoPorId(dados.veiculoId);
      if (!v || v.excluido) return false;
      Promise.resolve(prepararFn(dados)).then(() => {
        const sub = $(idSub);
        if (sub) sub.textContent = `${v.modelo} · ${v.placa} · de ${v.participante}`;
      }).catch((e) => aviso('Não deu para montar o relatório: ' + erroMsg(e), 5000));
      return true;
    };
  }
  RENDER.rel = relatorioDe(d => Relatorio.preparar('v-relatorio', d), 'rl-sub');
  RENDER['rel-gastos'] = relatorioDe(d => Relatorio.preparar('v-gastos', d), 'rg-sub');
  RENDER['rel-desempenho'] = relatorioDe(d => Relatorio.preparar('v-desempenho', d), 'rd-sub');
  RENDER['rel-pneus'] = relatorioDe(d => Pneus.preparar(d), 'rp-sub');

  // ---------------- Gasto do veículo (ver) ----------------
  // v5: pneus trocados e o abastecimento que não cabe no tanque
  const NOMES_PNEU = { de: 'Dianteiro esquerdo', dd: 'Dianteiro direito', te: 'Traseiro esquerdo', td: 'Traseiro direito', estepe: 'Estepe', fr: 'Dianteiro', tr: 'Traseiro' }; // v8: fr/tr = moto
  const POS_PNEU = (tipo) => (tipo === 'moto' ? ['fr', 'tr'] : ['de', 'dd', 'te', 'td', 'estepe']);
  const iconeVeic = (v) => (v && v.tipo === 'moto' ? '🏍️' : '🚗');
  function textoPneus(p) {
    const pos = (p && p.pos) || [];
    if (!pos.length) return '';
    if (p.por) return pos.map(x => (NOMES_PNEU[x] || x) + (p.por[x] ? ` (${p.por[x]})` : '')).join(', '); // v9: cada pneu com o seu
    const extra = [p.marca, p.medida].filter(Boolean).join(' ');
    return pos.map(x => NOMES_PNEU[x] || x).join(', ') + (extra ? ` (${extra})` : '');
  }
  function naoCabe(r, v) { return r.tipo === 'abastecimento' && r.combustivel !== 'GNV' && Number(v && v.tanque) > 0 && Number(r.litros) > Number(v.tanque) * 1.1; }
  RENDER.gasto = ({ id }) => {
    const r = registroPorId(id);
    if (!r) return false;
    const v = veiculoPorId(r.veiculoId) || {};
    const t = TIPO_REG[r.tipo] || ['', r.tipo];
    $('gasto-titulo').textContent = t[1];
    $('gasto-sub').textContent = `${v.modelo || ''} · lançado por ${r.participante}`;
    const lin = (a, b) => b ? `<div class="lin"><span>${a}</span><span>${b}</span></div>` : '';
    let html = `<div class="vtopo"><div class="linha1"><div class="n">${t[0]} ${esc(r.tipo === 'abastecimento' ? (r.combustivel || t[1]) : r.tipo === 'manutencao' ? nomeManutencao(r) : (String(r.descricao || '').split('\n')[0] || t[1]))}</div><b>${r.tipo === 'galeria' ? '' : brl(r.valor)}</b></div>` +
      `<div class="s">${dataDia(r.data)} · ${seloSit(r)}${r.fonte ? ' · lido por ' + esc(String(r.fonte).replace(/\+/g, ' + ').replace('sefaz', 'QR Code').replace('ia', 'IA')) : ''}</div>` +
      (r.excluido ? `<div style="margin-top:6px">${prazoHtml(r.excluidoEm)}</div>` : '') + '</div>';
    html += '<div class="det">' + lin('Veículo', esc(nomeVeic(v)) + (v.participante ? ` <small>(${esc(v.participante)})</small>` : '')) +
      (r.tipo === 'abastecimento' ? lin('Valor do litro', r.precoLitro != null ? brlUnit(r.precoLitro) : '—') + lin('Litros', r.litros != null ? String(r.litros).replace('.', ',') + (r.combustivel === 'GNV' ? ' m³' : ' L') : '—') +
        lin('Tanque cheio', r.tanqueCheio ? 'Sim' : 'Não') +
        (Number(r.desconto) > 0 ? lin('Total da bomba', brl((Number(r.valor) || 0) + Number(r.desconto))) + lin('Desconto', '− ' + brl(r.desconto)) + lin('Valor pago', '<b>' + brl(r.valor) + '</b>') : '') : '') +
      (r.tipo === 'abastecimento' || r.tipo === 'manutencao' ? lin('Hodômetro', km(r.hodometro) || '—') : '') +
      (r.tipo === 'seguro' ? lin('Seguradora', esc(r.seguradora)) + lin('Apólice', esc(r.apolice)) + lin('Validade', r.validade ? dataDia(r.validade) : '') : '') +
      lin('Descrição', r.tipo !== 'abastecimento' ? esc(r.descricao) : esc(r.descricao)) +
      lin('Pagamento', esc(r.formaPagamento)) + lin('Local', esc(r.local) + (r.lat != null ? ` · <a target="_blank" rel="noopener" href="${mapa(r.lat, r.lng)}">🗺️ mapa</a>` : '')) +
      lin('Pneus trocados', r.tipo === 'manutencao' && r.pneus ? esc(textoPneus(r.pneus)) : '') + // v5
      lin('Conferir', naoCabe(r, v) ? `🔍 ${String(r.litros).replace('.', ',')} L não cabem no tanque (${String(v.tanque).replace('.', ',')} L)` : '') +
      lin('CNPJ da loja', r.cnpj ? esc(r.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')) : '') +
      lin('Observação', esc(r.observacao)) + lin('Alterado em', dataHora(r.alteradoEm) + (r.alteradoPor ? ' por ' + esc(r.alteradoPor) : '')) + '</div>';
    if (r.tipo === 'manutencao') html += itensManHtml(r); // v4
    html += '<div class="secao">Fotos e áudios</div>' + anexosHtml(D.arquivos[r.id] || []);
    html += r.excluido ? (r.excluidoCom ? '<p class="dica-txt" style="margin:14px">Este gasto foi excluído junto com o veículo ou a conta: ele volta ao restaurar.</p>'
      : '<div class="acoes um"><button class="botao primario" type="button" data-restaurar-gasto>Restaurar</button></div>')
      : '<p class="ver-dica-adm">Para mudar, toque no ✏️ lá em cima.</p>'; // v6
    $('gasto-editar-btn').classList.toggle('oculto', !!r.excluido);
    $('gasto-corpo').innerHTML = html;
    return true;
  };
  $('gasto-corpo').addEventListener('click', async (e) => {
    const r = registroPorId(DADOS.id);
    if (!r) return;

    if (e.target.closest('[data-restaurar-gasto]')) {
      if (await tentar(chamar('admRestaurarRegistro', r.id), 'Gasto restaurado.')) await carregar();
    }
  });

  $('gasto-editar-btn').onclick = () => { if (TELA === 'gasto') ir('gasto-editar', { id: DADOS.id, deVer: true }); };

  // ---------------- Gasto do veículo (editar) ----------------
  RENDER['gasto-editar'] = ({ id }) => {
    const r = registroPorId(id);
    if (!r || r.excluido) return false;
    const v = veiculoPorId(r.veiculoId) || {};
    const t = TIPO_REG[r.tipo] || ['', r.tipo];
    const ab = r.tipo === 'abastecimento', comKm = ab || r.tipo === 'manutencao', seg = r.tipo === 'seguro', gal = r.tipo === 'galeria';
    $('gasto-editar-titulo').textContent = 'Editar ' + t[1].toLowerCase();
    $('gasto-editar-sub').textContent = `${nomeVeic(v)} · ${r.participante}`;
    const meios = D.listas.meios.slice();
    if (!meios.some(x => /boleto/i.test(x))) meios.push('Boleto');
    const num = (x) => x == null ? '' : String(x).replace('.', ',');
    let html = '<div class="conteudo-adm"><p class="dica-txt">A mudança chega aos celulares na próxima sincronização.</p>' +
      `<div class="grade2"><div><label for="ge-data">Data</label><input type="date" id="ge-data" value="${esc(r.data || '')}"></div>` +
      (gal ? '<div></div>' : `<div><label for="ge-valor">Valor (R$)</label><input id="ge-valor" inputmode="decimal" data-num="2" value="${valorTexto(r.valor)}"></div>`) + '</div>';
    if (!gal) html += `<label for="ge-pag">Forma de pagamento</label>${selectHtml('ge-pag', meios, r.formaPagamento)}`;
    if (ab) {
      html += `<label for="ge-comb">Combustível</label>${selectHtml('ge-comb', COMBUSTIVEIS, r.combustivel)}` +
        `<div class="grade2"><div><label for="ge-preco">Valor do litro</label><input id="ge-preco" inputmode="decimal" data-num="3" value="${num(r.precoLitro)}"></div>` +
        `<div><label for="ge-litros">Litros</label><input id="ge-litros" inputmode="decimal" data-num="3" value="${num(r.litros)}"></div></div>` +
        `<label class="marcar"><input type="checkbox" id="ge-cheio"${r.tanqueCheio ? ' checked' : ''}> Tanque cheio</label>`;
    }
    if (comKm) html += `<label for="ge-km">Hodômetro (km)</label><input id="ge-km" inputmode="numeric" data-num="0" value="${r.hodometro == null ? '' : r.hodometro}">`;
    if (seg) {
      html += `<div class="grade2"><div><label for="ge-seguradora">Seguradora</label><input id="ge-seguradora" value="${esc(r.seguradora || '')}"></div>` +
        `<div><label for="ge-apolice">Nº da apólice</label><input id="ge-apolice" value="${esc(r.apolice || '')}"></div></div>` +
        `<label for="ge-validade">Validade</label><input type="date" id="ge-validade" value="${esc(r.validade || '')}">`;
    }
    html += `<label for="ge-local">Local</label><input id="ge-local" value="${esc(r.local || '')}">` +
      `<label for="ge-sit">Situação</label><select id="ge-sit">${['confirmado', 'revisar', 'aguardando_ia'].map(s => `<option value="${s}"${s === (r.status || 'confirmado') ? ' selected' : ''}>${ROTULO[s]}</option>`).join('')}</select>` +
      `<label for="ge-desc">${r.tipo === 'manutencao' ? 'Nome da manutenção / descrição' : 'Descrição'}</label><textarea id="ge-desc" rows="3">${esc(r.descricao || '')}</textarea>` +
      (r.tipo === 'manutencao' && (r.itens || []).length ? `<p class="dica-txt">Os ${r.itens.length === 1 ? '1 item' : r.itens.length + ' itens'} (serviços e peças) não mudam aqui: quem lançou muda no app.</p>` : '') +
      (ab && Number(r.desconto) > 0 ? `<p class="dica-txt">O valor é o valor pago (já com o desconto de ${brl(r.desconto)}).</p>` : '') +
      '<div class="acoes" style="margin:18px 0 10px"><button class="botao" type="button" data-voltar-form>Cancelar</button><button class="botao primario" type="button" id="ge-salvar">Salvar</button></div>' +
      '<button class="botao perigo largo-adm" type="button" id="ge-excluir">Excluir ' + esc(t[1].toLowerCase()) + '</button></div>';
    $('gasto-editar-corpo').innerHTML = html;
    EDIT = { id: r.id, orig: r, inicial: lerGastoEd() }; // v17
    vigiarSalvar($('gasto-editar-corpo'), $('ge-salvar')); // v7
    return true;
  };
  function lerGastoEd() {
    const q = $;
    const d = { data: q('ge-data').value, descricao: q('ge-desc').value, local: q('ge-local').value, status: q('ge-sit').value };
    if (q('ge-valor')) { d.valor = lerValor(q('ge-valor').value); d.formaPagamento = q('ge-pag').value; }
    if (q('ge-comb')) { d.combustivel = q('ge-comb').value; d.precoLitro = lerNumero(q('ge-preco').value); d.litros = lerNumero(q('ge-litros').value); d.tanqueCheio = q('ge-cheio').checked; }
    if (q('ge-km')) d.hodometro = lerNumero(q('ge-km').value.replace(/\./g, ''));
    if (q('ge-seguradora')) { d.seguradora = q('ge-seguradora').value; d.apolice = q('ge-apolice').value; d.validade = q('ge-validade').value; }
    return d;
  }
  $('gasto-editar-corpo').addEventListener('click', async (e) => {
    if (e.target.closest('[data-voltar-form]')) { voltar(); return; }
    if (e.target.id === 'ge-excluir') { if (await excluirGasto(DADOS.id)) history.go(DADOS.deVer ? -2 : -1); return; } // v6
    if (e.target.id !== 'ge-salvar') return;
    const d = soMudou(EDIT.inicial, lerGastoEd()); // v17: só o que mudou
    if (!Object.keys(d).length) { voltar(); return; }
    d.id = EDIT.id;
    e.target.disabled = true;
    const ok = await tentar(chamar('admSalvarRegistro', d), 'Gasto salvo.');
    if (ok) { await carregar(); voltar(); } else e.target.disabled = false;
  });

  // ---------------- Mais ----------------
  RENDER.mais = () => {
    const lixo = itensLixeira();
    const prox = lixo.length ? Math.min(...lixo.map(x => diasRestantes(x.em))) : null;
    const melh = melhoriasNovas();
    const fila = filaIA().length;
    const badge = (n) => n ? `<span class="badge">${n}</span>` : '';
    $('mais-corpo').innerHTML = htmlDrive() + htmlCopias() + '<div class="secao">Cuidar</div><div class="menu-lista">' +
      `<button type="button" data-ir="lixo"><span class="ic">🗑️</span>Excluídos<span class="x">${prox != null ? '⏳ próximo em ' + plural(prox, '1 dia', '# dias') : 'vazio'} ${badge(lixo.length)}</span></button>` +
      `<button type="button" data-ir="melh"><span class="ic">🐞</span>Melhorias<span class="x">${melh ? '' : 'nada novo'} ${badge(melh)}</span></button>` +
      `<button type="button" data-ir="ia"><span class="ic">🤖</span>IA<span class="x">${fila ? plural(fila, '1 na fila', '# na fila') : 'fila vazia'}</span></button>` +
      `<button type="button" data-ir="avisos"><span class="ic">🔔</span>Avisos no celular<span class="x">${AV.ligadoAqui ? 'ligado neste celular' : 'pedidos, senhas e cadastros'}</span></button></div>` +
      '<div class="secao">Configurar</div><div class="menu-lista">' +
      '<button type="button" data-ir="listas"><span class="ic">🏷️</span>Listas<span class="x">categorias e pagamentos</span></button>' +
      '<button type="button" data-ir="convite"><span class="ic">🔗</span>Link de convite e endereço do app<span class="x">›</span></button>' +
      '<button type="button" data-ir="aparelhos"><span class="ic">📱</span>Aparelhos conectados<span class="x">deste app</span></button>' +
      // v16: a biometria deste celular fica aqui (antes era a seção "Segurança", lá em cima)
      (Digital.celular() && Digital.disponivelCache !== false ? '<button type="button" data-digital><span class="ic">🔐</span>Entrar com a biometria' +
        `<span class="x">neste celular <span class="interruptor${Digital.ligada() ? ' on' : ''}" role="switch" aria-checked="${Digital.ligada()}"></span></span></button>` : '') + '</div>' +
      // v10: "Tamanho de tudo" (só no computador)
      (ehPC() ? `<div class="secao">Neste computador</div><div class="menu-lista"><button type="button" data-tamanho><span class="ic">🔍</span>Tamanho de tudo<span class="x">${tamanhoAtual()}%</span></button></div>` : '') +
      '<div class="secao">Google</div><div class="menu-lista">' +
      `<a target="_blank" rel="noopener" href="${esc(INFO.urlPlanilha || '#')}"><span class="ic">📊</span>Abrir a planilha<span class="x">↗</span></a>` +
      `<a target="_blank" rel="noopener" href="${esc(INFO.urlPasta || '#')}"><span class="ic">📁</span>Abrir a pasta no Drive<span class="x">↗</span></a></div>` +
      '<div class="menu-lista"><button type="button" data-sair class="sair"><span class="ic">🚪</span>Sair deste aparelho</button></div>' +
      `<p class="dica-txt" style="text-align:center">Administrador v${VERSAO_ADMIN} · servidor v${esc(INFO.versaoServidor || '?')}${INFO.dataServidor ? ' · ' + esc(INFO.dataServidor) : ''}</p>`;
  };
  // v12: cópias de segurança da planilha (o servidor faz uma por dia, à meia-noite)
  let COPIAS = null; // { copias, ultima, pasta }
  let copiasTodas = false;
  let copiasBuscando = false;
  let copiaFazendo = false;
  let copiasFalhou = 0;
  const DIAS_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  function dataHoraCopia(ms) {
    const d = new Date(ms);
    const p2 = (n) => String(n).padStart(2, '0');
    return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} · ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  }
  function htmlCopias() {
    let h = '<div class="cps" id="cps"><h3>🛟 Cópias de segurança da planilha</h3>' +
      '<p>Todo dia, à meia-noite (entre 00:00 e 00:15), o servidor faz sozinho uma cópia da planilha numa pasta do seu Drive. ' +
      'Ficam as cópias dos <b>últimos 7 dias</b> e a de cada <b>domingo das últimas 4 semanas</b>.</p>';
    if (!COPIAS) {
      const tentarDeNovo = !copiasBuscando && Date.now() - copiasFalhou > 60000;
      h += `<div class="dica-txt">${copiasBuscando || tentarDeNovo ? 'Buscando as cópias…' : 'Não foi possível ver as cópias agora (o servidor está na versão 18?).'}</div>`;
      if (tentarDeNovo) setTimeout(buscarCopias, 0);
    } else {
      const lista = COPIAS.copias || [];
      const u = lista[0];
      if (u) {
        const hoje = new Date(u.em).toDateString() === new Date().toDateString();
        h += restaurada ? `<div class="ok">✓ ${esc(restaurada)}</div>` : `<div class="ok">✓ Última cópia: ${hoje ? 'hoje, ' : ''}${dataHoraCopia(u.em).replace(' · ', ' às ')}</div>`;
      } else h += '<div class="dica-txt">Nenhuma cópia ainda. A primeira sai hoje à meia-noite (ou toque em "Fazer uma cópia agora").</div>';
      const podeRestaurar = Array.isArray(COPIAS.antes); // v17 (servidor v26 em diante)
      (COPIAS.antes || []).forEach((c) => {
        h += `<div class="cp-antes"><b>↩ Planilha de antes de restaurar</b><span>Guardada em ${dataHoraCopia(c.em).replace(' · ', ', ')}. ${c.apagaEm && c.apagaEm - Date.now() < 29 * UM_DIA ? 'Fica aqui até ' + new Date(c.apagaEm).toLocaleDateString('pt-BR') : 'Fica aqui por 30 dias'}.</span>` +
          `<div class="bts"><button class="botao pequeno" type="button" data-restaurar-copia="${esc(c.id)}"${restaurando ? ' disabled' : ''}>Voltar para esta</button><a target="_blank" rel="noopener" href="${esc(c.url)}">abrir</a></div></div>`;
      });
      const mostra = copiasTodas ? lista : lista.slice(0, 3);
      h += mostra.map(c => `<div class="lin"><span>${dataHoraCopia(c.em)} <small>(${DIAS_SEMANA[new Date(c.em).getDay()]})</small></span><span class="acs"><a target="_blank" rel="noopener" href="${esc(c.url)}">abrir</a>` +
        `${podeRestaurar ? `<a href="#" data-restaurar-copia="${esc(c.id)}">restaurar</a>` : ''}</span></div>`).join('');
      if (!copiasTodas && lista.length > 3) h += `<div class="lin mais"><span>… mais ${plural(lista.length - 3, '1 cópia', '# cópias')}</span><a href="#" data-copias-todas>ver todas (${lista.length})</a></div>`;
    }
    h += '<div class="bts">' + (COPIAS && COPIAS.pasta ? `<a class="botao pequeno" target="_blank" rel="noopener" href="${esc(COPIAS.pasta)}">📂 Abrir a pasta no Drive</a>` : '') +
      `<button class="botao pequeno primario" type="button" data-copia-agora${copiaFazendo ? ' disabled' : ''}>${copiaFazendo ? 'Fazendo a cópia…' : 'Fazer uma cópia agora'}</button></div></div>`;
    return h;
  }
  // v17: restaurar uma cópia (dois avisos; a planilha de agora fica guardada por 30 dias, para poder voltar)
  let restaurando = false;
  let restaurada = '';
  function avisoRestaurar(titulo, html, botao) {
    return new Promise((ok) => {
      const j = abrirJanela(`<h3>${titulo}</h3>${html}<div class="botoes-j"><button class="botao" data-nao type="button">Cancelar</button><button class="botao perigo" data-sim type="button">${botao}</button></div>`, { aoFechar: () => ok(false), fecharFora: false });
      j.querySelector('[data-nao]').onclick = () => { janelaAberta.aoFechar = null; fecharJanela(); ok(false); };
      j.querySelector('[data-sim]').onclick = () => { janelaAberta.aoFechar = null; fecharJanela(); quandoVoltou(() => ok(true)); };
    });
  }
  async function restaurarCopia(id) {
    if (restaurando || !COPIAS) return;
    const volta = (COPIAS.antes || []).find(c => c.id === id);
    const c = volta || (COPIAS.copias || []).find(x => x.id === id);
    if (!c) return;
    const [dia, h] = dataHoraCopia(c.em).split(' · ');
    const ok1 = await avisoRestaurar(volta ? 'Voltar para a planilha de antes?' : `Restaurar a cópia de ${dia}?`,
      `<p>A planilha volta a ficar como estava ${volta ? 'em <b>' + dia + ', ' + h + '</b>, antes de você restaurar' : 'às ' + h + ' desse dia'}.</p>` +
      '<p>O que foi lançado depois continua nos celulares, e eles mandam de novo sozinhos. O que foi excluído depois pode voltar a aparecer.</p>', volta ? 'Voltar' : 'Restaurar');
    if (!ok1) return;
    const ok2 = await avisoRestaurar('⚠️ Tem certeza?', `<p>A planilha de agora vai ser trocada pela ${volta ? 'de' : 'cópia de'} <b>${dia}, ${h}</b>.</p>` +
      '<p>Antes disso, a planilha de agora fica guardada. Se você se arrepender, dá para voltar para ela.</p>', volta ? 'Sim, voltar' : 'Sim, restaurar');
    if (!ok2) return;
    restaurando = true;
    trocarCopias();
    aviso('Restaurando… pode levar alguns minutos. Não feche o app.', 300000);
    let r = null;
    try {
      r = await api('chamar', { fn: 'admRestaurarCopia', args: [id] }, { tempoMs: 360000 }).then(x => x.resultado);
    } catch (e) {
      if (!(e instanceof ErroSessao)) aviso('Não restaurou: ' + erroMsg(e), 8000);
    }
    restaurando = false;
    if (r) {
      COPIAS = r;
      restaurada = (volta ? 'Voltou para a planilha de ' : 'Restaurada a cópia de ') + dia + ', ' + h;
      aviso('Pronto. Os celulares conferem sozinhos na próxima sincronização.', 6000);
      await carregar({ tudo: true });
    }
    if (TELA === 'mais') trocarCopias();
  }
  function trocarCopias() { const c = $('cps'); if (c) c.outerHTML = htmlCopias(); }
  async function buscarCopias() {
    if (copiasBuscando) return;
    copiasBuscando = true;
    try { COPIAS = await chamarFundo('admCopias'); } catch (e) { COPIAS = null; copiasFalhou = Date.now(); }
    copiasBuscando = false;
    if (TELA === 'mais') trocarCopias();
  }
  $('mais-corpo').addEventListener('click', async (e) => {
    if (e.target.closest('[data-drive]')) { explicarDrive(); return; }
    if (e.target.closest('[data-copias-todas]')) { e.preventDefault(); copiasTodas = true; trocarCopias(); return; }
    const rc = e.target.closest('[data-restaurar-copia]');
    if (rc) { e.preventDefault(); restaurarCopia(rc.dataset.restaurarCopia); return; } // v17
    if (e.target.closest('[data-copia-agora]')) {
      if (copiaFazendo) return;
      copiaFazendo = true; trocarCopias();
      const r = await tentar(chamar('admFazerCopia'), 'Cópia feita.');
      copiaFazendo = false;
      if (r && r.copias) COPIAS = r;
      trocarCopias();
    }
  });
  $('mais-corpo').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ir]');
    if (b) { ir(b.dataset.ir); return; }
    if (e.target.closest('[data-tamanho]')) { janelaTamanho(); return; } // v10
    if (e.target.closest('[data-digital]')) {
      if (Digital.ligada()) {
        if (!(await confirmar('Desligar a biometria neste celular? Ao abrir o app, vai pedir a senha do painel.', 'Desligar'))) return;
        Digital.desligar();
        aviso('Biometria desligada neste celular.');
      } else if (await Digital.cadastrar()) aviso('Pronto! Nas próximas vezes, é só a biometria.', 3500);
      redesenhar();
      return;
    }
    if (e.target.closest('[data-sair]')) {
      if (!(await confirmar('Sair deste aparelho? Para entrar de novo, é preciso a senha do painel.', 'Sair'))) return;
      try { await api('sair'); } catch (err) { /* sai assim mesmo */ }
      sairLocal('Você saiu deste aparelho.');
    }
  });

  // ------------------------------------------------------------------
  //  v10: "Tamanho de tudo" (só no computador): aumenta letras, ícones e botões (monitores grandes, 4K).
  //  Cada computador guarda o seu. É um zoom (CSS) no app inteiro; o index.html aplica antes de desenhar.
  // ------------------------------------------------------------------
  const NIVEIS_TAMANHO = [80, 90, 100, 110, 125, 150, 175, 200, 250, 300];
  function ehPC() { try { return window.matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (e) { return false; } }
  function tamanhoAtual() {
    let z = 100;
    try { z = Number(localStorage.getItem('adm_tamanho')) || 100; } catch (e) { z = 100; }
    return NIVEIS_TAMANHO.includes(z) ? z : 100;
  }
  /** O fator do zoom agora (1 = 100%). No celular, sempre 1. */
  function zoomAtual() { return ehPC() ? tamanhoAtual() / 100 : 1; }
  /** Largura de computador: a lateral aparece quando cabe (largura da janela ÷ zoom ≥ 900). */
  function atualizarLargo() { document.documentElement.classList.toggle('largo', window.innerWidth / zoomAtual() >= 900); }
  function aplicarTamanho(z) {
    if (!NIVEIS_TAMANHO.includes(z)) z = 100;
    const y = window.scrollY / zoomAtual();
    guardar('adm_tamanho', z === 100 ? null : String(z));
    document.documentElement.style.zoom = z === 100 ? '' : String(z / 100);
    atualizarLargo();
    window.scrollTo(0, y * zoomAtual());
    const v = document.getElementById('z-valor');
    if (v) v.textContent = z + '%';
    document.querySelectorAll('#z-chips [data-z]').forEach(b => b.classList.toggle('on', Number(b.dataset.z) === z));
    const linha = document.querySelector('#mais-corpo [data-tamanho] .x');
    if (linha) linha.textContent = z + '%';
  }
  function passoTamanho(dir) {
    const i = NIVEIS_TAMANHO.indexOf(tamanhoAtual());
    aplicarTamanho(NIVEIS_TAMANHO[Math.max(0, Math.min(NIVEIS_TAMANHO.length - 1, i + dir))]);
  }
  function janelaTamanho() {
    const z = tamanhoAtual();
    const chips = [100, 125, 150, 175, 200, 250].map(v => `<button type="button" class="chip${v === z ? ' on' : ''}" data-z="${v}">${v}%</button>`).join('');
    const j = abrirJanela('<h3>🔍 Tamanho de tudo</h3><p class="dica-txt">Aumenta letras, ícones e botões <b>só neste computador</b>. Bom para monitores grandes (4K). ' +
      'Muda na hora, para você já ver como fica.</p>' +
      `<div class="zoom-ctl"><button type="button" class="botao" data-zpasso="-1" aria-label="Diminuir">A−</button><div class="zoom-v" id="z-valor">${z}%</div>` +
      '<button type="button" class="botao" data-zpasso="1" aria-label="Aumentar">A+</button></div>' +
      `<div class="chips zoom-chips" id="z-chips">${chips}</div>` +
      '<p class="dica-txt teclas">Atalhos no teclado:<br><b>Ctrl</b> <b>+</b> aumenta · <b>Ctrl</b> <b>−</b> diminui · <b>Ctrl</b> <b>0</b> volta para 100%</p>' +
      '<div class="botoes-j"><button type="button" class="botao" data-z100>Voltar para 100%</button><button type="button" class="botao primario" data-zpronto>Pronto</button></div>');
    j.addEventListener('click', (e) => {
      const p = e.target.closest('[data-zpasso]');
      if (p) { passoTamanho(Number(p.dataset.zpasso)); return; }
      const c = e.target.closest('[data-z]');
      if (c) { aplicarTamanho(Number(c.dataset.z)); return; }
      if (e.target.closest('[data-z100]')) { aplicarTamanho(100); return; }
      if (e.target.closest('[data-zpronto]')) fecharJanela();
    });
  }
  // Ctrl + (ou Ctrl =) / Ctrl − / Ctrl 0 mudam o tamanho do app (o Ctrl + rodinha continua com o zoom do próprio Chrome)
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || !ehPC()) return;
    let dir = null;
    if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') dir = 1;
    else if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') dir = -1;
    else if (e.key === '0' || e.code === 'Numpad0') dir = 0;
    if (dir == null) return;
    e.preventDefault();
    if (dir === 0) aplicarTamanho(100); else passoTamanho(dir);
    aviso('Tamanho: ' + tamanhoAtual() + '%', 1500);
  });
  window.addEventListener('resize', atualizarLargo);
  atualizarLargo();

  // ---------------- Excluídos ----------------
  RENDER.lixo = () => {
    const itens = itensLixeira();
    const grupos = [['', 'Tudo'], ['pessoas', 'Pessoas'], ['veiculos', 'Veículos'], ['lancamentos', 'Lançamentos'], ['gastos', 'Gastos dos veículos'], ['melhorias', 'Melhorias']];
    $('lixo-sub').textContent = 'apaga de vez ' + ((D.lixeira && D.lixeira.dias) || 30) + ' dias depois';
    let html = '<div class="chips">' + grupos.map(([k, r]) => {
      const n = k ? itens.filter(x => x.grupo === k).length : itens.length;
      return `<button type="button" class="chip${LF === k ? ' on' : ''}" data-lf="${k}">${r} (${n})</button>`;
    }).join('') + '</div>';
    html += '<p class="dica-txt" style="margin:6px 16px 10px">Tudo o que for excluído (aqui ou pelas pessoas no app) fica aqui. Restaurar traz de volta; depois do prazo, a rotina automática apaga de vez (as fotos e os áudios vão para a lixeira do Drive).</p>';
    const lista = itens.filter(x => !LF || x.grupo === LF);
    html += lista.length ? lista.map(x => `<div class="lixo"><div class="t">${esc(x.titulo)}</div><div class="s">${esc(x.detalhe || '')} · excluído em ${dataHora(x.em)}` +
      `${x.junto ? '<br>↪ ' + esc(x.junto) : ''}</div><div class="r">${prazoHtml(x.em)}` +
      (x.junto ? '<span class="dica-txt">volta junto</span>' : `<button class="botao pequeno" type="button" data-restaurar-tipo="${x.tipo}" data-restaurar-id="${esc(x.id)}">Restaurar</button>`) + '</div></div>').join('')
      : '<div class="vazio-adm">Nada aqui. 👍</div>';
    $('lixo-corpo').innerHTML = html;
  };
  $('lixo-corpo').addEventListener('click', async (e) => {
    const f = e.target.closest('[data-lf]');
    if (f) { LF = f.dataset.lf; RENDER.lixo(); return; }
    const b = e.target.closest('[data-restaurar-tipo]');
    if (!b) return;
    const fn = { conta: 'admRestaurarConta', veiculo: 'admRestaurarVeiculo', lancamento: 'admRestaurar', registro: 'admRestaurarRegistro', melhoria: 'admRestaurarMelhoria' }[b.dataset.restaurarTipo];
    b.disabled = true;
    b.textContent = 'Restaurando…';
    if (await tentar(chamar(fn, b.dataset.restaurarId), 'Restaurado. Os celulares recebem na próxima sincronização.')) await carregar();
    else { b.disabled = false; b.textContent = 'Restaurar'; }
  });

  // ---------------- Melhorias ----------------
  RENDER.melh = () => {
    const todos = (D.melhorias || []).filter(m => !m.excluido);
    const pend = todos.filter(m => !melhoriaConcluida(m));
    const conc = todos.filter(melhoriaConcluida);
    $('melh-sub').textContent = 'pedidos do ícone 🐞 do app';
    let html = '<div class="chips">' + [['pendentes', `Pendentes (${pend.length})`], ['concluidos', `Concluídos (${conc.length})`], ['', `Todos (${todos.length})`]]
      .map(([k, r]) => `<button type="button" class="chip${MF === k ? ' on' : ''}" data-mf="${k}">${r}</button>`).join('') + '</div>';
    const lista = MF === 'pendentes' ? pend : MF === 'concluidos' ? conc : todos;
    const cls = { Novo: 'aguardando', 'Em andamento': 'revisar', Resolvido: 'ok', Descartado: 'exc' };
    html += lista.length ? lista.map(m0 => {
      // v4: o que foi escrito e ainda não foi salvo não se perde quando a lista é desenhada de novo
      const ras = RASCUNHO_MELH[m0.id];
      const m = ras ? Object.assign({}, m0, ras) : m0;
      return `<div class="melh${melhoriaConcluida(m0) ? ' concluida' : ''}" data-melh="${esc(m.id)}">` +
      `<div class="cab">Pedido nº ${m.numero} <span class="selo ${cls[m0.situacao] || ''}">${esc(m0.situacao)}</span>${ras ? '<span class="rascunho">não salvo</span>' : ''}${htmlEstadoMelh(m0.id)}</div>` +
      `<div class="m-tela">${m.tela ? 'Tela #' + esc(m.tela) + ' ' : ''}${esc(m.nomeTela || 'tela não identificada')} · ${esc(m.participante)} · ${quandoCurto(m.criadoEm)}` +
      `${m.versaoApp ? ' · app v' + esc(m.versaoApp) : ''}${m.aparelho ? ' · ' + celularHtml(m.aparelhoNome, m.aparelho) : ''}${m.janela ? ' · janela: “' + esc(m.janela) + '”' : ''}</div>` +
      (m.texto ? `<div class="m-txt">✍️ ${esc(m.texto)}</div>` : '') +
      // v3: só a transcrição dá para selecionar (e copiar)
      (m.transcricao ? `<div class="m-txt selecionavel">🎤 “${esc(m.transcricao)}”</div>` : m.audioId ? `<div class="dica-txt">${m.iaErro ? '<span style="color:var(--vermelho)">' + esc(m.iaErro) + '</span> ' : 'Transcrição ainda não feita. '}</div>` : '') +
      // v17: os últimos erros do app no celular de quem pediu (vão junto com o pedido)
      ((m.erros || []).length ? `<details class="m-erros"><summary>🧰 ${plural(m.erros.length, '1 erro do app', '# erros do app')} neste celular</summary>` +
        m.erros.map(x => `<div class="selecionavel"><b>${esc(x.onde || '')}</b> ${esc(x.msg || '')}<small>${x.em ? quandoCurto(x.em) : ''}${x.v ? ' · v' + esc(x.v) : ''}${x.n > 1 ? ' · ' + x.n + ' vezes' : ''}</small></div>`).join('') + '</details>' : '') +
      '<div class="m-fotos oculto" data-fotos></div><div class="m-midia" data-midia></div><div class="bts">' +
      (nImagens(m) ? `<button class="botao pequeno" type="button" data-carregar="imagens">🖼️ ${nImagens(m) > 1 ? 'Ver as imagens (' + nImagens(m) + ')' : (m.imagemId ? 'Ver a tela' : 'Ver a foto')}</button>` : '') +
      (m.audioId ? '<button class="botao pequeno" type="button" data-carregar="audio">▶️ Ouvir</button>' : '') +
      (m.audioId && !m.transcricao ? '<button class="botao pequeno" type="button" data-transcrever>📝 Transcrever o áudio</button>' : '') + '</div>' +
      `<div class="grade2"><div><label>Situação</label><select data-situacao>${['Novo', 'Em andamento', 'Resolvido', 'Descartado'].map(x => `<option${x === m.situacao ? ' selected' : ''}>${x}</option>`).join('')}</select></div>` +
      `<div><label>Anotação</label><input data-anotacao placeholder="só você vê" value="${esc(m.anotacao || '')}"></div></div>` +
      // v3: quem pediu vê no app (Resolvido: mensagem opcional; Descartado: o motivo, obrigatório)
      `<div class="m-resposta${melhoriaConcluida(m) ? '' : ' oculto'}" data-resposta-caixa><label data-resposta-rotulo>${rotuloResposta(m.situacao)}</label>` +
      `<textarea data-resposta rows="2" maxlength="1000" placeholder="${m.situacao === 'Descartado' ? 'Explique por que não vai ser feito' : 'Ex.: Arrumado na versão nova!'}">${esc(m.resposta || '')}</textarea>` +
      '<p class="dica-txt">Quem pediu vê esta mensagem no app, junto com o aviso.</p></div>' +
      '<div class="acoes" style="margin:12px 0 0"><button class="botao pequeno perigo" type="button" data-excluir-melh>Excluir</button><button class="botao pequeno primario" type="button" data-salvar-melh' + (ras ? '' : ' disabled') + '>Salvar</button></div></div>';
    }).join('')
      : `<div class="vazio-adm">${MF === 'pendentes' ? 'Nenhum pedido pendente.' : 'Nenhum pedido aqui.'}</div>`;
    $('melh-corpo').innerHTML = html;
  };
  function nImagens(m) { return (m.imagemId ? 1 : 0) + (Number(m.fotos) || 0); }
  function rotuloResposta(sit) { return sit === 'Descartado' ? 'Motivo (obrigatório)' : 'Mensagem para quem pediu (opcional)'; }
  // ---- v4: rascunhos e fila de envio dos pedidos ----
  const RASCUNHO_MELH = {};
  const FILA_MELH = []; // { id, numero, dados, tentativas }
  let filaRodando = false;
  function guardarRascunho(caixa) {
    const id = caixa.dataset.melh;
    const m = (D.melhorias || []).find(x => x.id === id);
    if (!m) return;
    const r = { situacao: caixa.querySelector('[data-situacao]').value, anotacao: caixa.querySelector('[data-anotacao]').value, resposta: caixa.querySelector('[data-resposta]').value };
    const igual = r.situacao === m.situacao && r.anotacao === (m.anotacao || '') && r.resposta === (m.resposta || '');
    if (igual) delete RASCUNHO_MELH[id]; else RASCUNHO_MELH[id] = r;
    const cab = caixa.querySelector('.cab');
    const marca = cab.querySelector('.rascunho');
    if (!igual && !marca) cab.insertAdjacentHTML('beforeend', '<span class="rascunho">não salvo</span>');
    if (igual && marca) marca.remove();
    const sv = caixa.querySelector('[data-salvar-melh]'); // v7: o Salvar só acende com alguma mudança
    if (sv) sv.disabled = igual;
  }
  function aplicarFilaMelh() {
    FILA_MELH.forEach((f) => { const m = (D.melhorias || []).find(x => x.id === f.id); if (m) Object.assign(m, f.dados); });
  }
  function barraFila(texto, ok) {
    let b = $('fila-envio');
    if (!texto) { if (b) b.remove(); return; }
    if (!b) { document.body.insertAdjacentHTML('beforeend', '<div id="fila-envio" class="fila-envio"></div>'); b = $('fila-envio'); }
    b.classList.toggle('ok', !!ok);
    b.classList.toggle('erro', ok === false);
    b.innerHTML = (ok ? '' : '<span class="gira"></span>') + esc(texto);
  }
  // v12 (Opção A): o "salvando…" aparece no próprio pedido, e uma nuvenzinha no topo conta o que falta salvar.
  // Nada fica por cima da tela (antes uma faixa embaixo atrapalhava os toques no celular).
  const ESTADO_MELH = {}; // id -> { e: 'salvando' | 'ok' | 'erro', msg }
  let acordarFila = null;
  function htmlEstadoMelh(id) {
    const st = ESTADO_MELH[id];
    if (!st) return '';
    if (st.e === 'salvando') return '<span class="st-salvar salv"><span class="gira"></span>salvando…</span>';
    if (st.e === 'ok') return '<span class="st-salvar ok">✓ salvo</span>';
    return `<span class="st-salvar erro" title="${esc(st.msg || '')}">⚠️ não salvou</span><button type="button" class="st-tentar" data-tentar-melh>Tentar de novo</button>`;
  }
  function mostrarEstadoMelh() {
    document.querySelectorAll('[data-melh]').forEach((c) => {
      const cab = c.querySelector('.cab');
      if (!cab) return;
      cab.querySelectorAll('.st-salvar, .st-tentar').forEach(x => x.remove());
      const h = htmlEstadoMelh(c.dataset.melh);
      if (h) cab.insertAdjacentHTML('beforeend', h);
    });
    let n = $('nuvem-salvar');
    const falta = FILA_MELH.length;
    const erro = FILA_MELH.some(f => ESTADO_MELH[f.id] && ESTADO_MELH[f.id].e === 'erro');
    if (!falta) { if (n) n.remove(); return; }
    if (!n) { document.body.insertAdjacentHTML('beforeend', '<button type="button" id="nuvem-salvar" class="nuvem-salvar" aria-label="Pedidos sendo salvos"></button>'); n = $('nuvem-salvar'); }
    n.classList.toggle('erro', erro);
    n.innerHTML = (erro ? '⚠️' : '<span class="gira"></span>') + '☁️ ' + falta;
    n.title = erro ? 'Não deu para salvar agora. Toque para tentar de novo.' : (falta > 1 ? 'Salvando ' + falta + ' pedidos…' : 'Salvando o pedido…');
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-tentar-melh], #nuvem-salvar')) return;
    if (FILA_MELH.some(f => ESTADO_MELH[f.id] && ESTADO_MELH[f.id].e === 'erro')) {
      FILA_MELH.forEach(f => { ESTADO_MELH[f.id] = { e: 'salvando' }; });
      mostrarEstadoMelh();
      if (acordarFila) acordarFila(); else rodarFilaMelh();
    } else if (FILA_MELH.length) aviso(FILA_MELH.length > 1 ? `Salvando ${FILA_MELH.length} pedidos… pode continuar.` : 'Salvando o pedido… pode continuar.', 2500);
  });
  async function rodarFilaMelh() {
    if (filaRodando) return;
    filaRodando = true;
    while (FILA_MELH.length) {
      const f = FILA_MELH[0];
      FILA_MELH.forEach(x => { if (!ESTADO_MELH[x.id] || ESTADO_MELH[x.id].e === 'ok') ESTADO_MELH[x.id] = { e: 'salvando' }; });
      ESTADO_MELH[f.id] = { e: 'salvando' };
      mostrarEstadoMelh();
      const dados = f.dados;
      try {
        await chamarFundo('admSalvarMelhoria', f.id, dados);
        if (f.dados === dados) FILA_MELH.shift(); // (se mudou de novo enquanto salvava, salva a versão nova)
        if (!FILA_MELH.includes(f)) {
          ESTADO_MELH[f.id] = { e: 'ok' };
          setTimeout(() => { if (ESTADO_MELH[f.id] && ESTADO_MELH[f.id].e === 'ok') { delete ESTADO_MELH[f.id]; mostrarEstadoMelh(); } }, 4000);
        }
        mostrarEstadoMelh();
      } catch (e) {
        if (e instanceof ErroSessao) { filaRodando = false; return; } // volta depois de entrar de novo
        f.tentativas = (f.tentativas || 0) + 1;
        const espera = Math.min(60, 5 * f.tentativas);
        ESTADO_MELH[f.id] = { e: 'erro', msg: `${erroMsg(e)}. Tentando de novo em ${espera} s… nada foi perdido.` };
        mostrarEstadoMelh();
        await new Promise((ok) => { const r = setTimeout(ok, espera * 1000); acordarFila = () => { clearTimeout(r); ok(); }; });
        acordarFila = null;
      }
    }
    filaRodando = false;
    mostrarEstadoMelh();
  }
  window.addEventListener('online', () => { if (FILA_MELH.length) rodarFilaMelh(); });
  $('melh-corpo').addEventListener('input', (e) => {
    const caixa = e.target.closest('[data-melh]');
    if (caixa && e.target.closest('[data-anotacao], [data-resposta]')) guardarRascunho(caixa);
  });
  $('melh-corpo').addEventListener('change', (e) => {
    const sel = e.target.closest('[data-situacao]');
    if (sel) guardarRascunho(sel.closest('[data-melh]'));
    if (!sel) return;
    const caixa = sel.closest('[data-melh]');
    const conc = sel.value === 'Resolvido' || sel.value === 'Descartado';
    caixa.querySelector('[data-resposta-caixa]').classList.toggle('oculto', !conc);
    caixa.querySelector('[data-resposta-rotulo]').textContent = rotuloResposta(sel.value);
    caixa.querySelector('[data-resposta]').placeholder = sel.value === 'Descartado' ? 'Explique por que não vai ser feito' : 'Ex.: Arrumado na versão nova!';
  });
  $('melh-corpo').addEventListener('click', async (e) => {
    const f = e.target.closest('[data-mf]');
    if (f) { MF = f.dataset.mf; RENDER.melh(); return; }
    const caixa = e.target.closest('[data-melh]');
    if (!caixa) return;
    const m = (D.melhorias || []).find(x => x.id === caixa.dataset.melh);
    if (!m) return;
    const img = e.target.closest('[data-fotos] img');
    if (img) { abrirVisor(img.src); return; }
    const c = e.target.closest('[data-carregar]');
    if (c && c.dataset.carregar === 'imagens') {
      // v3: a imagem da tela e as fotos (tiradas ou da galeria)
      c.disabled = true;
      const quais = (m.imagemId ? [['imagem', 'a tela']] : []).concat(Array.from({ length: Number(m.fotos) || 0 }, (_, k) => ['foto' + (k + 1), 'foto ' + (k + 1)]));
      const grade = caixa.querySelector('[data-fotos]');
      grade.classList.remove('oculto');
      grade.innerHTML = quais.map(([q, r]) => `<div data-q="${q}"><span class="carr">…</span><small>${r}</small></div>`).join('');
      for (const [q] of quais) {
        try {
          const src = await baixarArquivo(null, { id: m.id, qual: q });
          const el = grade.querySelector(`[data-q="${q}"]`);
          if (el) el.insertAdjacentHTML('afterbegin', `<img src="${src}" alt="imagem do pedido">`);
        } catch (err) { if (!(err instanceof ErroSessao)) aviso('Erro: ' + erroMsg(err), 5000); }
        const el = grade.querySelector(`[data-q="${q}"] .carr`); if (el) el.remove();
      }
      c.remove();
      return;
    }
    if (c) {
      const qual = c.dataset.carregar;
      c.disabled = true;
      try {
        const src = await baixarArquivo(null, { id: m.id, qual });
        const midia = caixa.querySelector('[data-midia]');
        if (qual === 'audio') midia.insertAdjacentHTML('beforeend', `<audio controls autoplay src="${src}"></audio>`);
        else { midia.insertAdjacentHTML('beforeend', `<img src="${src}" alt="foto da tela">`); midia.querySelector('img:last-child').onclick = () => abrirVisor(src); }
        c.remove();
      } catch (err) { c.disabled = false; if (!(err instanceof ErroSessao)) aviso('Erro: ' + erroMsg(err), 5000); }
      return;
    }
    const tr = e.target.closest('[data-transcrever]');
    if (tr) {
      tr.disabled = true; tr.textContent = 'Transcrevendo…';
      if (await tentar(chamar('admTranscreverMelhoria', m.id))) await carregar();
      else { tr.disabled = false; tr.textContent = '📝 Transcrever o áudio'; }
      return;
    }
    if (e.target.closest('[data-excluir-melh]')) {
      if (!(await confirmar(`Excluir o pedido nº ${m.numero}? Ele vai para os Excluídos (30 dias para restaurar).`, 'Excluir', { perigo: true }))) return;
      if (await tentar(chamar('admExcluirMelhoria', m.id), 'Pedido excluído.')) await carregar();
      return;
    }
    const s = e.target.closest('[data-salvar-melh]');
    if (s) {
      const sit = caixa.querySelector('[data-situacao]').value;
      const resposta = caixa.querySelector('[data-resposta]').value.trim();
      if (sit === 'Descartado' && !resposta) {
        aviso('Escreva o motivo: quem pediu vai ver no app.', 4000);
        caixa.querySelector('[data-resposta]').focus();
        return;
      }
      // v4: o pedido muda na hora (sai dos Pendentes se foi concluído) e o envio continua sozinho
      const dados = { situacao: sit, anotacao: caixa.querySelector('[data-anotacao]').value, resposta };
      const ja = FILA_MELH.find(x => x.id === m.id);
      if (ja) ja.dados = dados; else FILA_MELH.push({ id: m.id, numero: m.numero, dados });
      ESTADO_MELH[m.id] = { e: 'salvando' };
      Object.assign(m, dados);
      delete RASCUNHO_MELH[m.id];
      atualizarContadores();
      redesenhar();
      rodarFilaMelh();
    }
  });

  // ---------------- IA ----------------
  RENDER.ia = () => {
    const ia = D.ia;
    const fila = filaIA();
    $('ia-sub').textContent = 'leitura de áudios e notas fiscais';
    let html = ia.chaveConfigurada ? '<div class="alerta-caixa azul" style="margin-top:12px"><span>✅ Chave do Gemini configurada (fica só no servidor).</span></div>'
      : '<div class="alerta-caixa vermelho" style="margin-top:12px"><span>✕ A propriedade GEMINI_API_KEY não foi criada no Apps Script.</span></div>';
    const sefaz = ia.ultimaSefaz;
    const motivo = sefaz ? (sefaz.ok ? 'dados lidos (sem usar a IA)' : ({ nao_encontrada: 'nota ainda não estava no site (a IA leu a foto)', desconhecido: 'página num formato desconhecido (a IA leu a foto e o texto)', sem_dados: 'a página não trouxe a nota (a IA leu a foto)', erro: 'site com problema: ' + (sefaz.mensagem || '') + ' (a IA leu a foto)' }[sefaz.motivo] || sefaz.motivo)) : '';
    // v5: quantos pedidos foram feitos à IA (cada pedido ao Gemini conta 1, mesmo com erro)
    if (ia.usos) {
      const u = ia.usos;
      const n = (x) => Number(x || 0).toLocaleString('pt-BR');
      html = '<div class="contadores-ia">' +
        `<div class="cont"><small>Usos da IA hoje</small><b>${n(u.hoje)}</b><span>desde 0h${u.hojeErros ? ' · ' + plural(u.hojeErros, '1 deu erro', '# deram erro') : ' · nenhum erro'}</span></div>` +
        `<div class="cont"><small>Usos da IA no total</small><b>${n(u.total)}</b><span>${u.desde ? 'desde ' + new Date(u.desde).toLocaleDateString('pt-BR') : 'desde a versão 12'}` +
        `${u.totalErros ? ' · ' + plural(u.totalErros, '1 deu erro', '# deram erro') : ''}</span></div></div>` +
        '<p class="dica-txt" style="margin:8px 4px 0">Cada pedido enviado ao Gemini conta 1, mesmo quando dá erro. O limite grátis do Google zera por volta das 5h (horário de Brasília).</p>' + html;
    }
    html += '<div class="caixa"><h4>Situação</h4>' +
      `<div class="lin"><span>Última leitura que deu certo</span><span class="sub" style="text-align:right">${ia.ultimoSucesso ? quandoCurto(ia.ultimoSucesso.quando) + '<br>' + esc(ia.ultimoSucesso.detalhe) : '—'}</span></div>` +
      `<div class="lin"><span>Último problema</span><span class="sub" style="text-align:right">${ia.ultimoErro ? quandoCurto(ia.ultimoErro.quando) + '<br>' + esc(ia.ultimoErro.detalhe) : '—'}</span></div>` +
      `<div class="lin"><span>Última consulta na SEFAZ</span><span class="sub" style="text-align:right">${sefaz ? quandoCurto(sefaz.quando) + ' · ' + esc(sefaz.site) + '<br>' + esc(motivo) : '—'}</span></div>` +
      `<p class="dica-txt">Modelos tentados, em ordem: ${esc((ia.modelos || []).join(', '))}</p></div>`;
    html += '<div class="caixa"><h4>Testar a conexão</h4><p class="dica-txt">Usa 1 pedido do limite gratuito.</p><button class="botao pequeno" type="button" id="ia-testar">Testar conexão com a IA</button><div id="ia-teste"></div></div>';
    html += '<div class="caixa"><h4>Fila da IA</h4><p class="dica-txt">Áudios e notas aguardando leitura ou com erro. A rotina tenta de novo a cada 15 minutos; aqui você força na hora.</p>' +
      (fila.length ? fila.map(l => {
        const nota = ehNota(l);
        const tem = (D.arquivos[l.id] || []).some(a => nota ? (a.tipo === 'foto' || a.tipo === 'documento') : a.tipo === 'audio');
        return `<div class="lin"><div>${l.origem === 'arquivo' ? '📄 Arquivo' : nota ? '🧾 Nota' : '🎤 Áudio'} de ${esc(l.participante)}<div class="sub">${quandoCurto(l.dataHora)} · ${ROTULO[l.status]}` +
          `${l.tentativasIA ? ' · ' + l.tentativasIA + ' tentativa(s)' : ''}${tem ? (l.observacaoIA ? '<br>' + esc(l.observacaoIA) : '') : '<br><i>' + (nota ? 'a foto' : 'o áudio') + ' ainda não chegou do celular</i>'}</div></div>` +
          (tem ? `<button class="botao pequeno" type="button" data-ler="${esc(l.id)}">Ler agora</button>` : '') + '</div>';
      }).join('') : '<p class="dica-txt">Nada na fila. 👍</p>') + '</div>';
    const c = { sefaz: 0, ia: 0, 'sefaz+ia': 0, xml: 0, pendente: 0 };
    let n = 0;
    D.lancamentos.forEach(l => { if (!l.excluido && ehNota(l)) { c[fonteNota(l)]++; n++; } });
    html += `<div class="caixa"><h4>Notas fiscais lidas (${n})</h4>` + (n ? `<div class="lin"><span>QR Code (SEFAZ)</span><b>${c.sefaz}</b></div><div class="lin"><span>IA (foto)</span><b>${c.ia}</b></div>` +
      `<div class="lin"><span>SEFAZ + IA</span><b>${c['sefaz+ia']}</b></div>${c.xml ? `<div class="lin"><span>XML da nota</span><b>${c.xml}</b></div>` : ''}<div class="lin"><span>Ainda não lidas</span><b>${c.pendente}</b></div>` : '<p class="dica-txt">Nenhuma nota fiscal lançada ainda.</p>') + '</div>';
    $('ia-corpo').innerHTML = html;
  };
  $('ia-corpo').addEventListener('click', async (e) => {
    if (e.target.id === 'ia-testar') {
      const caixa = $('ia-teste');
      caixa.innerHTML = '<p class="dica-txt">Testando…</p>';
      try {
        const r = await chamar('admTestarIA');
        caixa.innerHTML = `<p class="${r.ok ? 'ok-txt' : 'erro-txt'}">${esc(r.mensagem)}</p>` + (r.tentativas || []).map(t => `<div class="dica-txt">${esc(t.modelo)}: ${t.ok ? '✓' : '✕'} ${esc(t.mensagem)}</div>`).join('');
      } catch (err) { caixa.innerHTML = `<p class="erro-txt">${esc(erroMsg(err))}</p>`; }
      return;
    }
    const b = e.target.closest('[data-ler]');
    if (b) await lerAgora(b.dataset.ler, b);
  });

  // ---------------- Listas ----------------
  RENDER.listas = () => {
    if (!LISTAS_EDIT) LISTAS_EDIT = { categorias: D.listas.categorias.slice(), meios: D.listas.meios.slice() };
    const cat = LISTA_ABA === 'categorias';
    const lista = LISTAS_EDIT[LISTA_ABA];
    $('listas-sub').textContent = 'aparecem nos celulares na próxima sincronização';
    $('listas-corpo').innerHTML = `<div class="abas2"><button type="button" data-lista-aba="categorias" class="${cat ? 'ativa' : ''}">Categorias</button><button type="button" data-lista-aba="meios" class="${cat ? '' : 'ativa'}">Pagamentos</button></div>` +
      '<div class="conteudo-adm">' + lista.map((v, i) => `<div class="edit-lin" data-i="${i}"><button type="button" data-subir aria-label="Subir"${i ? '' : ' disabled'}>↑</button><input value="${esc(v)}" data-item>` +
        '<button type="button" class="x" data-tirar aria-label="Tirar">✕</button></div>').join('') +
      `<button class="mini-btn" type="button" data-add>+ Adicionar ${cat ? 'categoria' : 'forma de pagamento'}</button>` +
      '<button class="botao primario grande" type="button" data-salvar-listas style="margin-top:18px">Salvar listas</button>' +
      '<p class="dica-txt">Salva as categorias e as formas de pagamento juntas. Lançamentos antigos não mudam.</p></div>';
    conferirListas();
  };
  function lerListaAtual() {
    LISTAS_EDIT[LISTA_ABA] = [...$('listas-corpo').querySelectorAll('[data-item]')].map(i => i.value);
  }
  /** v7: o "Salvar listas" só acende se as listas mudaram. */
  function conferirListas() {
    const b = $('listas-corpo').querySelector('[data-salvar-listas]');
    if (!b || !LISTAS_EDIT) return;
    lerListaAtual();
    const limpar = (l) => (l || []).map(x => String(x).trim()).filter(Boolean);
    b.disabled = JSON.stringify([limpar(LISTAS_EDIT.categorias), limpar(LISTAS_EDIT.meios)]) === JSON.stringify([limpar(D.listas.categorias), limpar(D.listas.meios)]);
  }
  $('listas-corpo').addEventListener('input', conferirListas);
  $('listas-corpo').addEventListener('click', async (e) => {
    const t = e.target;
    const aba = t.closest('[data-lista-aba]');
    if (aba) { lerListaAtual(); LISTA_ABA = aba.dataset.listaAba; RENDER.listas(); return; }
    const linha = t.closest('[data-i]');
    if (t.closest('[data-subir]') && linha) {
      lerListaAtual();
      const i = Number(linha.dataset.i);
      const l = LISTAS_EDIT[LISTA_ABA];
      [l[i - 1], l[i]] = [l[i], l[i - 1]];
      RENDER.listas();
      return;
    }
    if (t.closest('[data-tirar]') && linha) { lerListaAtual(); LISTAS_EDIT[LISTA_ABA].splice(Number(linha.dataset.i), 1); RENDER.listas(); return; }
    if (t.closest('[data-add]')) {
      lerListaAtual();
      LISTAS_EDIT[LISTA_ABA].push('');
      RENDER.listas();
      const ins = $('listas-corpo').querySelectorAll('[data-item]');
      ins[ins.length - 1].focus();
      return;
    }
    if (t.closest('[data-salvar-listas]')) {
      lerListaAtual();
      const limpar = (l) => l.map(x => String(x).trim()).filter(Boolean);
      const r = await tentar(chamar('admSalvarListas', limpar(LISTAS_EDIT.categorias), limpar(LISTAS_EDIT.meios)), 'Listas salvas.');
      if (r) { D.listas = r; LISTAS_EDIT = null; RENDER.listas(); }
    }
  });

  // ---------------- Convite ----------------
  RENDER.convite = () => {
    const c = D.convite || {};
    const link = linkConvite();
    $('convite-sub').textContent = 'para quem vai usar o app de gastos';
    $('convite-corpo').innerHTML = '<div class="conteudo-adm">' +
      '<p class="dica-txt">Mande este link para quem vai usar o app. O código do grupo já vai junto: a pessoa só cria a conta (não precisa digitar o código).</p>' +
      (link ? `<label>Link de convite</label><input readonly value="${esc(link)}" id="cv-link"><div class="acoes" style="margin:10px 0 0">` +
        '<button class="botao pequeno" type="button" data-copiar-convite>Copiar link</button>' +
        `<a class="botao pequeno zap" target="_blank" rel="noopener" href="${esc('https://wa.me/?text=' + encodeURIComponent(msgConvite()))}">Enviar pelo WhatsApp</a>` +
        '<button class="botao pequeno" type="button" data-qr-convite>🔳 Mostrar QR Code</button></div>' +
        `<label style="margin-top:16px">Mensagem que vai pelo WhatsApp</label><div class="msg-zap">${esc(msgConvite())}</div>`
        : `<p class="erro-txt">${!c.codigo ? 'Falta criar a propriedade CODIGO_GRUPO no Apps Script.' : 'O endereço do app ainda não é conhecido: abra o app uma vez (ele avisa o servidor sozinho) ou informe abaixo.'}</p>`) +
      `<label for="cv-url">Endereço do app das pessoas</label><input id="cv-url" placeholder="https://seu-usuario.github.io/gastos/" value="${esc(c.urlApp || '')}">` +
      '<button class="botao primario" type="button" data-salvar-url style="margin-top:12px;width:100%">Salvar endereço</button></div>';
    vigiarSalvar($('convite-corpo'), $('convite-corpo').querySelector('[data-salvar-url]')); // v7
  };
  $('convite-corpo').addEventListener('click', async (e) => {
    if (e.target.closest('[data-copiar-convite]')) { copiar(linkConvite()); return; }
    if (e.target.closest('[data-qr-convite]')) { mostrarQrConvite(); return; } // v10
    if (e.target.closest('[data-salvar-url]')) {
      const r = await tentar(chamar('admSalvarUrlApp', $('cv-url').value.trim()), 'Endereço salvo.');
      if (r) { D.convite = r; RENDER.convite(); }
    }
  });

  // ---------------- Aparelhos conectados (deste app) ----------------
  let SESSOES = null;
  // ---------------- v5: Avisos no celular (Web Push, grátis) ----------------
  const AV = { ligadoAqui: false, abrirDepois: '' };
  try { AV.abrirDepois = new URLSearchParams(location.search).get('abrir') || ''; } catch (e) { AV.abrirDepois = ''; }
  try { AV.ligadoAqui = localStorage.getItem('adm_avisos') === '1'; } catch (e) { AV.ligadoAqui = false; }
  const TIPOS_AVISO = [
    ['melhoria', '🐞 Pedido de melhoria ou correção', ''],
    ['senha', '🔑 Pedido de código para trocar a senha', 'você manda o código pelo WhatsApp'],
    ['cadastro', '👤 Conta nova ou pessoa pedindo para voltar', 'quando alguém cria uma conta, ou um excluído pede para voltar'], // v17
    ['drive', '☁️ Google Drive ficando cheio', 'quando passar de 80% e de 95%'] // v12
  ];
  const suportaAvisos = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  function chaveB64(b64) {
    const p = (b64 + '='.repeat((4 - b64.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(p);
    return Uint8Array.from(bin, c => c.charCodeAt(0));
  }
  async function inscricaoAtual() {
    if (!suportaAvisos()) return null;
    try {
      const reg = await Promise.race([navigator.serviceWorker.ready, new Promise(ok => setTimeout(() => ok(null), 4000))]);
      return reg ? await reg.pushManager.getSubscription() : null;
    } catch (e) { return null; }
  }
  function marcarLigado(sim) { AV.ligadoAqui = !!sim; guardar('adm_avisos', sim ? '1' : null); }
  RENDER.avisos = () => {
    $('avisos-sub').textContent = 'chegam mesmo com o app fechado';
    $('avisos-corpo').innerHTML = '<p class="dica-txt" style="margin:16px 4px">Carregando…</p>';
    desenharAvisos();
    return true;
  };
  async function desenharAvisos() {
    let st;
    try { st = await chamar('admAvisos'); } catch (e) {
      $('avisos-corpo').innerHTML = `<div class="alerta-caixa vermelho" style="margin-top:12px"><span>${esc(/desconhecida/i.test(erroMsg(e)) ? 'O servidor ainda não tem os avisos no celular. Atualize o código do servidor (v12).' : erroMsg(e))}</span></div>`;
      return;
    }
    if (TELA !== 'avisos') return;
    AV.st = st;
    const meuId = await AdminFundo.lerConfig('avisosId', '');
    const sub = await inscricaoAtual();
    const meu = sub ? st.aparelhos.find(a => a.id === meuId) : null;
    marcarLigado(!!meu);
    const perm = suportaAvisos() ? Notification.permission : 'nao';
    let html = '<div class="caixa" style="margin-top:12px">';
    if (!suportaAvisos()) {
      html += '<div class="alerta-caixa vermelho"><span>Este navegador não recebe avisos. No celular, use o app instalado pelo Google Chrome.</span></div>';
    } else if (perm === 'denied') {
      html += '<div class="alerta-caixa vermelho"><span>As notificações deste app estão bloqueadas. Libere nas configurações do Chrome (Notificações) ou no cadeado ao lado do endereço, e volte aqui.</span></div>';
    } else if (meu) {
      html += `<div class="av-status">✅ Este celular recebe avisos (${esc(meu.aparelho || 'este aparelho')}).</div><h4>Avisar quando chegar</h4>` +
        TIPOS_AVISO.map(([k, t, s]) => `<button type="button" class="av-lin" data-av-tipo="${k}" role="switch" aria-checked="${meu.tipos[k]}"><span>${t}${s ? `<small>${s}</small>` : ''}</span>` +
          `<span class="chave${meu.tipos[k] ? ' on' : ''}"></span></button>`).join('') +
        '<div class="botoes-linha"><button class="botao pequeno" type="button" data-av-teste>Mandar um aviso de teste</button></div><div data-av-msg></div>';
      html += '</div><div class="caixa" id="av-diag">' + htmlDiag(); // v7: testar passo a passo
    } else {
      html += '<h4>Avisos neste celular</h4><p class="dica-txt">Receba um aviso no celular, mesmo com o app fechado, quando chegar um pedido de melhoria, um pedido de código de senha, uma conta nova ou alguém excluído pedindo para voltar.</p>' +
        '<button class="botao primario" type="button" data-av-ligar>🔔 Ligar os avisos neste celular</button><div data-av-msg></div>';
    }
    html += '</div>';
    html += '<div class="caixa"><h4>Aparelhos que recebem avisos</h4>' + (st.aparelhos.length ? st.aparelhos.map(a => `<div class="lin"><div>📱 ${esc(a.aparelho || 'Aparelho')}` +
      `<div class="sub">${a.id === (meu && meu.id) ? 'este aparelho · ' : ''}desde ${a.criadoEm ? new Date(a.criadoEm).toLocaleDateString('pt-BR') : '—'}` +
      `${a.ultimoErro ? ' · <span class="erro-txt">' + esc(a.ultimoErro) + '</span>' : ''}</div></div>` +
      `<button class="botao pequeno" type="button" data-av-desligar="${esc(a.id)}">Desligar</button></div>`).join('') : '<p class="dica-txt">Nenhum aparelho ainda.</p>') + '</div>' +
      '<p class="dica-txt" style="margin:10px 4px">Cada aparelho liga os avisos uma vez (o Chrome pergunta se pode mostrar notificações). No celular, o ícone do app fica marcado enquanto o aviso não for aberto.</p>';
    $('avisos-corpo').innerHTML = html;
  }
  /** Inscreve este celular no Google (se precisar) e avisa o servidor. */
  async function inscrever(st) {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    const chave = chaveB64(st.publica);
    if (sub && sub.options && sub.options.applicationServerKey) {
      const atual = new Uint8Array(sub.options.applicationServerKey);
      if (atual.length !== chave.length || atual.some((x, i) => x !== chave[i])) { await sub.unsubscribe(); sub = null; } // a chave do servidor mudou
    }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
    const r = await chamar('admAvisosLigar', { endpoint: sub.endpoint, aparelho: descricaoAparelho(), id: await AdminFundo.lerConfig('avisosId', '') });
    await AdminFundo.gravarConfig('chaveAvisos', r.chave);
    await AdminFundo.gravarConfig('avisosId', r.id);
    return sub;
  }
  // ---- v7: o Android/Chrome cancelou a inscrição (ex.: o outro app do mesmo endereço abriu sem permissão): liga de novo sozinho ----
  let religarFeito = false;
  async function religarAvisosSeCaiu() {
    if (religarFeito) return;
    religarFeito = true;
    try {
      const id = await AdminFundo.lerConfig('avisosId', '');
      if (!id || !suportaAvisos() || Notification.permission !== 'granted') return;
      const sub = await inscricaoAtual();
      const st = await chamar('admAvisos');
      if (sub && st.aparelhos.some(a => a.id === id)) return; // está tudo ligado
      await inscrever(st);
      marcarLigado(true);
      aviso('🔔 O Android tinha desligado os avisos deste celular. Eles foram ligados de novo.', 6000);
      if (TELA === 'avisos') desenharAvisos();
    } catch (e) { /* tenta na próxima vez que o app abrir */ }
  }

  // ---- v7: testar os avisos passo a passo ----
  const PASSOS_DIAG = ['Notificação neste celular', 'Inscrição deste celular no Google', 'Envio pelo servidor', 'Chegada no celular', 'Notificação do aviso'];
  const DIAG = { rodando: false, passos: null, resultado: '', resultadoOk: false, resposta: null, chegou: 0, mostrado: null };
  function htmlDiag() {
    let h = '<h4>🔎 Testar os avisos passo a passo</h4>';
    if (!DIAG.passos) {
      return h + '<p class="diag-intro">O app confere cada parte do caminho do aviso, do servidor até a notificação aparecer, e mostra onde ele para. Leva uns 30 segundos.</p>' +
        '<button class="botao primario" type="button" data-diag-comecar style="width:100%">🔎 Começar o teste</button>';
    }
    const ic = { ok: '✓', falhou: '✕', espera: '', pergunta: '', pulado: '–' };
    h += '<div class="diag">' + DIAG.passos.map((p, i) => `<div class="diag-passo ${p.estado}"><span class="dp-ic">${ic[p.estado] || (i + 1)}</span><div class="dp-tx"><b>${PASSOS_DIAG[i]}</b>` +
      `<small>${esc(p.texto || 'esperando…')}</small>` +
      (p.estado === 'pergunta' ? '<div class="dp-bts"><button class="botao pequeno primario" type="button" data-diag-resp="sim">Apareceu</button><button class="botao pequeno" type="button" data-diag-resp="nao">Não apareceu</button></div>' : '') +
      '</div></div>').join('') + '</div>';
    if (DIAG.resultado) h += `<div class="diag-res${DIAG.resultadoOk ? ' ok' : ''}">${DIAG.resultado}</div>`;
    if (!DIAG.rodando) h += '<button class="botao" type="button" data-diag-comecar style="width:100%;margin-top:10px">🔁 Testar de novo</button>';
    return h;
  }
  function redesenharDiag() { const el = $('av-diag'); if (el) el.innerHTML = htmlDiag(); }
  function passo(i, estado, texto) { DIAG.passos[i] = { estado, texto }; redesenharDiag(); }
  function fimDiag(i, texto, resultado, ok) {
    if (i >= 0) passo(i, ok ? 'ok' : 'falhou', texto);
    for (let k = i + 1; k < PASSOS_DIAG.length; k++) if (DIAG.passos[k].estado === 'espera') DIAG.passos[k] = { estado: 'pulado', texto: 'não deu para conferir.' };
    DIAG.rodando = false;
    DIAG.resultado = resultado;
    DIAG.resultadoOk = !!ok;
    redesenharDiag();
  }
  const esperarMs = (ms) => new Promise(ok => setTimeout(ok, ms));
  async function rodarDiagnostico() {
    if (DIAG.rodando) return;
    Object.assign(DIAG, { rodando: true, resultado: '', resultadoOk: false, resposta: null, chegou: 0, mostrado: null, passos: PASSOS_DIAG.map(() => ({ estado: 'espera', texto: '' })) });
    redesenharDiag();
    const print = ' Tire um print desta tela.';
    // 1) notificação aqui mesmo (sem internet)
    if (!suportaAvisos()) { fimDiag(0, 'Este navegador não mostra notificações.', '<b>Onde parou:</b> use o app instalado pelo Google Chrome.' + print); return; }
    if (Notification.permission !== 'granted') {
      fimDiag(0, 'As notificações deste app não estão permitidas.', '<b>Onde parou:</b> libere em Configurações › Aplicativos › Gastos Admin › Notificações (e no Chrome).' + print); return;
    }
    let reg;
    try {
      reg = await Promise.race([navigator.serviceWorker.ready, esperarMs(5000).then(() => null)]);
      if (!reg) throw new Error('o app não terminou de abrir (service worker)');
      await reg.showNotification('🔔 Teste neste celular', { body: 'Se você está vendo isto, o Android deixa este app mostrar notificações.', tag: 'teste-local',
        icon: './icones/icone-192.png', badge: './icones/badge-72.png', data: { abrir: 'avisos' } });
    } catch (e) {
      fimDiag(0, 'O Android não deixou mostrar a notificação (' + erroMsg(e) + ').', '<b>Onde parou:</b> as notificações deste app estão bloqueadas no celular.' + print); return;
    }
    passo(0, 'pergunta', 'O app acabou de mostrar a notificação “🔔 Teste neste celular”, sem usar a internet. Ela apareceu?');
    const resp = await new Promise((ok) => { DIAG.resposta = ok; });
    if (resp !== 'sim') {
      fimDiag(0, 'Não apareceu: o Android está escondendo as notificações deste app.',
        '<b>Onde parou:</b> em Configurações › Aplicativos › Gastos Admin › Notificações, ligue todas as categorias (e confira o Chrome também).' + print); return;
    }
    passo(0, 'ok', 'Apareceu: o Android deixa este app mostrar notificações.');
    // 2) inscrição (refaz sozinho se o Chrome cancelou)
    passo(1, 'espera', 'conferindo…');
    let id = await AdminFundo.lerConfig('avisosId', '');
    try {
      let sub = await inscricaoAtual();
      const st = await chamar('admAvisos');
      let refeita = false;
      if (!sub || !st.aparelhos.some(a => a.id === id)) { sub = await inscrever(st); refeita = true; id = await AdminFundo.lerConfig('avisosId', ''); marcarLigado(true); }
      const host = (() => { try { return new URL(sub.endpoint).host; } catch (e) { return '?'; } })();
      passo(1, 'ok', (refeita ? 'A inscrição tinha sido cancelada e foi feita de novo agora. ' : '') + `Inscrito (${host}) e o servidor conhece este aparelho.`);
    } catch (e) {
      fimDiag(1, 'Não foi possível inscrever: ' + erroMsg(e), '<b>Onde parou:</b> na inscrição deste celular no Google.' + print); return;
    }
    // 3) o servidor manda pelo Google
    passo(2, 'espera', 'mandando…');
    const desde = Date.now();
    DIAG.chegou = 0;
    DIAG.mostrado = null;
    let r;
    try { r = await chamar('admAvisosTeste', id); } catch (e) {
      fimDiag(2, 'O servidor deu erro: ' + erroMsg(e), '<b>Onde parou:</b> no servidor (Apps Script).' + print); return;
    }
    if (!r || !r.ok) {
      const cod = r ? r.codigo : 0;
      fimDiag(2, `O Google recusou o aviso (resposta ${cod}${r && r.mensagem ? ': ' + r.mensagem : ''}).`,
        '<b>Onde parou:</b> o servidor mandou, mas o Google recusou.' + print); return;
    }
    passo(2, 'ok', `O Google aceitou o aviso (resposta ${r.codigo}) às ${new Date().toLocaleTimeString('pt-BR')}.`);
    // 4) chegou no celular? (o service worker avisa)
    passo(3, 'espera', 'esperando o aviso chegar (até 30 segundos)…');
    for (let k = 0; k < 60 && !DIAG.chegou; k++) {
      await esperarMs(500);
      if (!DIAG.chegou) { const u = await AdminFundo.lerConfig('ultimoPush', 0); if (u >= desde) DIAG.chegou = u; }
    }
    if (!DIAG.chegou) {
      fimDiag(3, 'O aviso não chegou neste celular em 30 segundos.', '<b>Onde parou:</b> o aviso saiu do servidor e o Google aceitou, mas ele não chegou neste celular.' + print); return;
    }
    passo(3, 'ok', `Chegou em ${Math.max(1, Math.round((DIAG.chegou - desde) / 1000))} s.`);
    // 5) a notificação do aviso apareceu?
    passo(4, 'espera', 'esperando a notificação…');
    for (let k = 0; k < 60 && !DIAG.mostrado; k++) {
      await esperarMs(500);
      if (!DIAG.mostrado) { const m = await AdminFundo.lerConfig('ultimaNotificacao', null); if (m && m.em >= desde) DIAG.mostrado = m; }
    }
    if (!DIAG.mostrado) { fimDiag(4, 'O aviso chegou, mas não deu para saber se a notificação apareceu.', '<b>Onde parou:</b> na notificação do aviso.' + print); return; }
    if (!DIAG.mostrado.ok) { fimDiag(4, 'O aviso chegou, mas a notificação não apareceu (' + (DIAG.mostrado.erro || 'erro') + ').', '<b>Onde parou:</b> na notificação do aviso.' + print); return; }
    fimDiag(4, 'Apareceu: “' + (DIAG.mostrado.titulo || 'aviso') + '”.', '✅ <b>Tudo certo:</b> os avisos estão funcionando neste celular.', true);
  }
  async function ligarAvisos(b) {
    const msg = (t, erro) => { const m = $('avisos-corpo').querySelector('[data-av-msg]'); if (m) m.innerHTML = `<p class="${erro ? 'erro-txt' : 'ok-txt'}">${esc(t)}</p>`; };
    b.disabled = true;
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { msg('Sem a permissão de notificações, os avisos não aparecem.', true); return; }
      await inscrever(AV.st || await chamar('admAvisos'));
      marcarLigado(true);
      aviso('Avisos ligados neste celular 🔔');
      await desenharAvisos();
    } catch (e) {
      msg('Não foi possível ligar os avisos: ' + erroMsg(e), true);
    } finally {
      b.disabled = false;
    }
  }
  $('avisos-corpo').addEventListener('click', async (e) => {
    if (e.target.closest('[data-diag-comecar]')) { rodarDiagnostico(); return; } // v7
    const rd = e.target.closest('[data-diag-resp]');
    if (rd) { if (DIAG.resposta) { const f = DIAG.resposta; DIAG.resposta = null; f(rd.dataset.diagResp); } return; }
    const lig = e.target.closest('[data-av-ligar]');
    if (lig) { ligarAvisos(lig); return; }
    const tp = e.target.closest('[data-av-tipo]');
    if (tp) {
      const id = await AdminFundo.lerConfig('avisosId', '');
      const on = tp.getAttribute('aria-checked') !== 'true';
      if (await tentar(chamar('admAvisosTipos', id, { [tp.dataset.avTipo]: on }), on ? 'Aviso ligado.' : 'Aviso desligado.')) desenharAvisos();
      return;
    }
    if (e.target.closest('[data-av-teste]')) {
      const id = await AdminFundo.lerConfig('avisosId', '');
      const r = await tentar(chamar('admAvisosTeste', id));
      if (r && r.ok) aviso('Aviso de teste enviado. Ele aparece em alguns segundos.');
      else if (r) { aviso(r.removido ? 'O celular não recebe mais avisos. Ligue de novo.' : 'O aviso não saiu (' + (r.mensagem || 'erro ' + r.codigo) + ').', 5000); if (r.removido) desenharAvisos(); }
      return;
    }
    const d = e.target.closest('[data-av-desligar]');
    if (d) {
      const meuId = await AdminFundo.lerConfig('avisosId', '');
      if (!(await tentar(chamar('admAvisosDesligar', d.dataset.avDesligar), 'Avisos desligados.'))) return;
      if (d.dataset.avDesligar === meuId) {
        const sub = await inscricaoAtual();
        if (sub) { try { await sub.unsubscribe(); } catch (x) { /* já saiu */ } }
        await AdminFundo.gravarConfig('chaveAvisos', null);
        await AdminFundo.gravarConfig('avisosId', null);
        marcarLigado(false);
      }
      desenharAvisos();
    }
  });
  /** Tocou no aviso: abre a tela certa (pedidos de melhoria, de senha ou de cadastro). */
  function abrirPeloAviso(dest) {
    const tela = { melhorias: 'melh', senhas: 'pessoas', pessoas: 'pessoas', avisos: 'avisos' }[dest];
    if (!tela) return;
    if (PORTAO || TELA === 'entrar' || !D) { AV.abrirDepois = dest; return; }
    AV.abrirDepois = '';
    ir(tela);
  }

  RENDER.aparelhos = () => {
    $('aparelhos-sub').textContent = 'onde o app do administrador está aberto';
    if (!SESSOES) { $('aparelhos-corpo').innerHTML = '<div class="vazio-adm">Carregando…</div>'; carregarSessoes(); return; }
    $('aparelhos-corpo').innerHTML = '<p class="dica-txt" style="margin:12px 16px">Trocar a senha do painel (propriedade SENHA_ADMIN) desconecta todos de uma vez.</p><div class="caixa">' +
      (SESSOES.length ? SESSOES.map(s => `<div class="lin"><div>${s.atual ? '📍 ' : ''}${esc(s.aparelho || 'Aparelho')}${s.atual ? ' <b style="font-size:12px">(este)</b>' : ''}` +
        `<div class="sub">entrou ${quandoCurto(s.criadoEm)} · último uso ${quandoCurto(s.ultimoUso)}</div></div>` +
        (s.atual ? '<button class="botao pequeno" type="button" data-sair-este>Sair</button>' : `<button class="botao pequeno perigo" type="button" data-desconectar-sessao="${esc(s.id)}">Desconectar</button>`) + '</div>').join('')
        : '<p class="dica-txt">Nenhum aparelho.</p>') + '</div>';
  };
  async function carregarSessoes() {
    try {
      const r = await api('sessoes');
      SESSOES = r.sessoes || [];
      if (TELA === 'aparelhos') RENDER.aparelhos();
    } catch (e) { if (!(e instanceof ErroSessao)) $('aparelhos-corpo').innerHTML = `<p class="erro-txt" style="margin:16px">${esc(erroMsg(e))}</p>`; }
  }
  $('aparelhos-corpo').addEventListener('click', async (e) => {
    const d = e.target.closest('[data-desconectar-sessao]');
    if (d) {
      if (!(await confirmar('Desconectar este aparelho? Para usar o app de novo nele, será preciso a senha do painel.', 'Desconectar', { perigo: true }))) return;
      if (await tentar(api('desconectar', { id: d.dataset.desconectarSessao }), 'Aparelho desconectado.')) { SESSOES = null; RENDER.aparelhos(); }
      return;
    }
    if (e.target.closest('[data-sair-este]')) {
      if (!(await confirmar('Sair deste aparelho? Para entrar de novo, é preciso a senha do painel.', 'Sair'))) return;
      try { await api('sair'); } catch (err) { /* sai assim mesmo */ }
      sairLocal('Você saiu deste aparelho.');
    }
  });

  // ------------------------------------------------------------------
  //  Entrar e sair
  // ------------------------------------------------------------------
  function descricaoAparelho() {
    const ua = navigator.userAgent || '';
    let m = /Android ([\d.]+);\s*([^;)]+)/.exec(ua);
    if (m) return `${m[2].replace(/ Build.*$/, '').trim()} · Android ${m[1].split('.')[0]}`;
    if (/iPhone/.test(ua)) return 'iPhone';
    if (/iPad/.test(ua)) return 'iPad';
    const nav = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'navegador';
    const so = /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'computador';
    return `Computador ${so} · ${nav}`;
  }
  // ------------------------------------------------------------------
  //  v3: digital (biometria do celular) para abrir o app
  //  No celular com a digital ligada, toda vez que o app abre (não quando volta do fundo) pede a digital;
  //  "Entrar com a senha" sempre vale. No computador (ou sem a digital), pede a senha toda vez que abre.
  //  A digital fica só neste aparelho (WebAuthn: o Android confere o dedo; a senha nunca é guardada).
  // ------------------------------------------------------------------
  const Digital = {
    disponivelCache: null,
    celular() { return /Android|iPhone|iPad/i.test(navigator.userAgent || '') || !!(navigator.userAgentData && navigator.userAgentData.mobile); },
    ligada() { try { return !!localStorage.getItem('adm_digital'); } catch (e) { return false; } },
    desligar() { guardar('adm_digital', null); },
    async disponivel() {
      try {
        const ok = !!(window.PublicKeyCredential && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable &&
          await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
        this.disponivelCache = ok;
        return ok;
      } catch (e) { this.disponivelCache = false; return false; }
    },
    aleatorio(n) { const b = new Uint8Array(n); crypto.getRandomValues(b); return b; },
    paraTexto(buf) { return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
    deTexto(t) {
      const b = atob(String(t).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(t).length + 3) % 4));
      return Uint8Array.from(b, (c) => c.charCodeAt(0));
    },
    /** Cadastra a digital neste celular. Devolve true se deu certo. */
    async cadastrar() {
      if (!(await this.disponivel())) { aviso('Este celular não tem a digital (ou ela não está cadastrada nas configurações do Android).', 5000); return false; }
      try {
        const cred = await navigator.credentials.create({ publicKey: {
          challenge: this.aleatorio(32),
          rp: { name: 'Controle de Gastos - Administrador' },
          user: { id: this.aleatorio(16), name: 'administrador', displayName: 'Administrador' },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
          timeout: 60000, attestation: 'none'
        } });
        if (!cred) return false;
        guardar('adm_digital', this.paraTexto(cred.rawId));
        guardar('adm_digital_perguntado', '1');
        return true;
      } catch (e) {
        if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') aviso('Não foi possível usar a digital: ' + erroMsg(e), 5000);
        return false;
      }
    },
    /** Pede a digital. Devolve true se a pessoa confirmou. */
    async conferir() {
      const id = (() => { try { return localStorage.getItem('adm_digital'); } catch (e) { return ''; } })();
      if (!id) return false;
      try {
        const r = await navigator.credentials.get({ publicKey: {
          challenge: this.aleatorio(32), timeout: 60000, userVerification: 'required',
          allowCredentials: [{ type: 'public-key', id: this.deTexto(id), transports: ['internal'] }]
        } });
        return !!r;
      } catch (e) {
        return false;
      }
    }
  };
  // ------------------------------------------------------------------
  //  v14: senha salva no computador. A senha de verdade NÃO fica guardada: só a liberação deste computador
  //  (o aparelho já está conectado). O campo mostra só pontinhos; clicar nele esquece a senha salva.
  //  Para de valer com Sair, desconectando o aparelho pelo outro (Aparelhos conectados) ou trocando a senha do painel.
  // ------------------------------------------------------------------
  const SenhaSalva = {
    ligada() { try { return !Digital.celular() && !!localStorage.getItem('adm_senha_salva') && !!TOKEN; } catch (e) { return false; } },
    esquecer() { guardar('adm_senha_salva', null); },
    salvar() { guardar('adm_senha_salva', '1'); }
  };
  const PONTINHOS = '••••••••••';
  /** O campo da senha: salva (pontinhos, sem "Mostrar senha") ou para digitar (com "Salvar a senha neste computador" no PC). */
  function modoSenha(salva) {
    const campo = $('ent-senha');
    campo.dataset.salva = salva ? '1' : '';
    campo.readOnly = !!salva;
    campo.type = 'password';
    campo.value = salva ? PONTINHOS : '';
    $('ent-mostrar').checked = false;
    $('ent-mostrar-bloco').classList.toggle('oculto', !!salva);
    $('ent-salva').classList.toggle('oculto', !salva);
    const pc = !Digital.celular();
    $('ent-salvar-bloco').classList.toggle('oculto', !!salva || !pc);
    $('ent-salvar-dica').classList.toggle('oculto', !!salva || !pc);
    $('ent-salvar').checked = false;
  }
  /** Clicou no campo da senha salva: esquece na hora e deixa digitar. */
  function esquecerSenhaSalva() {
    if ($('ent-senha').dataset.salva !== '1') return;
    SenhaSalva.esquecer();
    modoSenha(false);
    setTimeout(() => $('ent-senha').focus(), 30);
  }

  let PORTAO = false;   // true: o aparelho já está conectado; falta só a digital ou a senha para abrir
  let DIGITAL_FALHOU = false;
  function liberarApp() {
    PORTAO = false;
    history.replaceState({ tela: 'inicio', d: 0 }, '', location.pathname);
    mostrar('inicio');
    mostrarGuardado().then(() => carregar()).then(depoisDeEntrar); // v17: o que estava guardado aparece na hora
  }
  /** v5: tocou num aviso com o app fechado (abre a tela dele) e os pedidos do 🐞 que ficaram esperando. */
  function depoisDeEntrar() {
    if (AV.abrirDepois) abrirPeloAviso(AV.abrirDepois);
    AdminFundo.pendentes().then(l => { if (l.length) enviarPedidosFundo(null); }).catch(() => { /* opcional */ });
  }
  function modoEntrar(digital) {
    $('ent-digital').classList.toggle('oculto', !digital);
    $('ent-com-senha').classList.toggle('oculto', !!digital);
  }
  /** Abrindo o app com o aparelho já conectado. */
  async function mostrarPortao() {
    PORTAO = true;
    D = null;
    profundidade = 0;
    history.replaceState({ tela: 'entrar', d: 0 }, '');
    mostrar('entrar');
    $('entrar-versao').textContent = 'v' + VERSAO_ADMIN;
    $('ent-erro').textContent = '';
    $('ent-senha').value = '';
    $('ent-texto').textContent = 'Por segurança, digite a senha do painel para abrir.';
    $('ent-rodape').classList.add('oculto');
    const comDigital = Digital.celular() && Digital.ligada() && (await Digital.disponivel());
    modoEntrar(comDigital);
    const salva = !comDigital && SenhaSalva.ligada(); // v14
    modoSenha(salva);
    if (salva) $('ent-texto').textContent = 'É só clicar em Entrar.';
    if (comDigital) setTimeout(entrarComDigital, 350);
  }
  async function entrarComDigital() {
    if (!PORTAO) return;
    $('ent-digital-msg').textContent = 'Confirme com a sua digital…';
    if (await Digital.conferir()) { liberarApp(); return; }
    DIGITAL_FALHOU = true;
    $('ent-digital-msg').textContent = 'A digital não deu certo.';
    $('ent-digital-ok').textContent = '👆 Tentar de novo';
  }
  /** Depois de entrar com a senha num celular: oferece a digital (uma vez; ou de novo, se ela deixou de funcionar). */
  async function oferecerDigital() {
    if (!Digital.celular() || !(await Digital.disponivel())) return;
    const falhou = DIGITAL_FALHOU && Digital.ligada();
    DIGITAL_FALHOU = false;
    let perguntado = false;
    try { perguntado = !!localStorage.getItem('adm_digital_perguntado'); } catch (e) { perguntado = true; }
    if (!falhou && (Digital.ligada() || perguntado)) return;
    guardar('adm_digital_perguntado', '1');
    const titulo = falhou ? '👆 A digital não funcionou' : '👆 Usar a digital para entrar?';
    const texto = falhou
      ? 'Se você trocou de celular ou mudou as digitais cadastradas, cadastre de novo. Ou continue só com a senha.'
      : 'Nas próximas vezes que abrir o app neste celular, é só encostar o dedo. Se a digital não der certo, a senha continua valendo.';
    const sim = await new Promise((ok) => {
      const j = abrirJanela(`<h3>${titulo}</h3><p>${texto}</p>` + (falhou ? '' : '<p class="dica-txt">Prefere só a senha? Toque em <b>Agora não</b>. Dá para ligar depois em <b>Mais</b>.</p>') +
        `<div class="botoes-j"><button class="botao" data-nao type="button">${falhou ? 'Só a senha' : 'Agora não'}</button>` +
        `<button class="botao primario" data-sim type="button">${falhou ? 'Cadastrar de novo' : 'Usar a digital'}</button></div>`, { aoFechar: () => ok(false), fecharFora: false });
      j.classList.add('janela-digital');
      j.querySelector('[data-nao]').onclick = () => { janelaAberta.aoFechar = null; fecharJanela(); ok(false); };
      j.querySelector('[data-sim]').onclick = () => { janelaAberta.aoFechar = null; fecharJanela(); ok(true); };
    });
    if (falhou && !sim) { Digital.desligar(); return; }
    if (sim && await Digital.cadastrar()) aviso('Pronto! Nas próximas vezes, é só a digital.', 3500);
  }
  $('ent-dedo').onclick = () => entrarComDigital();
  $('ent-digital-ok').onclick = () => entrarComDigital();
  $('ent-usar-senha').onclick = () => { modoEntrar(false); setTimeout(() => $('ent-senha').focus(), 50); };

  function mostrarEntrar(msg = '') {
    PORTAO = false;
    D = null;
    SESSOES = null;
    fecharJanela(true);
    profundidade = 0;
    abaPendente = null;
    history.replaceState({ tela: 'entrar', d: 0 }, '');
    mostrar('entrar');
    $('ent-erro').textContent = msg;
    $('ent-senha').value = '';
    $('entrar-versao').textContent = 'v' + VERSAO_ADMIN;
    $('ent-texto').textContent = 'Área só do organizador. Entre com a senha do painel.';
    $('ent-rodape').classList.remove('oculto');
    modoEntrar(false);
    SenhaSalva.esquecer(); // v14: o aparelho saiu (ou a senha do painel mudou): a senha salva deixa de valer
    modoSenha(false);
    if (!urlServidor()) $('ent-erro').textContent = 'O app não encontrou o endereço do servidor (arquivo config.js).';
  }
  function sairLocal(msg) {
    SenhaSalva.esquecer(); // v14
    esquecerDados(); // v17
    COPIAS = null;
    TOKEN = '';
    guardar('adm_token', null);
    mostrarEntrar(msg);
  }
  async function entrar() {
    // v14: senha salva neste computador: libera direto (a conexão do aparelho é conferida ao carregar; se caiu, pede a senha)
    if (PORTAO && TOKEN && $('ent-senha').dataset.salva === '1' && SenhaSalva.ligada()) { liberarApp(); return; }
    const senha = $('ent-senha').value;
    $('ent-erro').textContent = '';
    if (!senha) { $('ent-erro').textContent = 'Digite a senha do painel.'; return; }
    const querSalvar = !Digital.celular() && $('ent-salvar').checked; // v14
    const b = $('ent-entrar');
    b.disabled = true;
    b.textContent = 'Entrando…';
    try {
      if (PORTAO && TOKEN) {
        // o aparelho já está conectado: só confere a senha (sem criar outra conexão)
        let conferido = true;
        try {
          await api('conferirSenha', { senha });
        } catch (e) {
          if (e instanceof ErroSessao) return; // a conexão caiu: a tela de entrar normal já apareceu
          if (e.codigo !== 'acao_desconhecida') throw e;
          conferido = false; // servidor antigo (sem conferirSenha): entra do jeito de sempre
        }
        if (conferido) { if (querSalvar) SenhaSalva.salvar(); else SenhaSalva.esquecer(); liberarApp(); oferecerDigital(); return; }
      }
      const r = await api('entrar', { senha, aparelho: descricaoAparelho() });
      TOKEN = r.token;
      guardar('adm_token', TOKEN);
      if (querSalvar) SenhaSalva.salvar(); else SenhaSalva.esquecer(); // v14
      INFO = { urlPlanilha: r.urlPlanilha, urlPasta: r.urlPasta, versaoServidor: r.versaoServidor, dataServidor: r.dataServidor || '' };
      guardar('adm_info', JSON.stringify(INFO));
      PORTAO = false;
      history.replaceState({ tela: 'inicio', d: 0 }, '');
      mostrar('inicio');
      oferecerDigital();
      await carregar();
      depoisDeEntrar(); // v5
    } catch (e) {
      $('ent-erro').textContent = erroMsg(e);
    } finally {
      b.disabled = false;
      b.textContent = 'Entrar';
    }
  }
  $('ent-entrar').onclick = entrar;
  $('ent-senha').addEventListener('keydown', (e) => { if (e.key === 'Enter') entrar(); });
  $('ent-mostrar').addEventListener('change', (e) => { if ($('ent-senha').dataset.salva === '1') { e.target.checked = false; return; } $('ent-senha').type = e.target.checked ? 'text' : 'password'; });
  ['pointerdown', 'focus', 'keydown'].forEach((ev) => $('ent-senha').addEventListener(ev, (e) => {
    if (ev === 'keydown' && e.key === 'Enter') return; // Enter entra (com a senha salva também)
    esquecerSenhaSalva();
  }));

  // ------------------------------------------------------------------
  //  Botões gerais
  // ------------------------------------------------------------------
  document.addEventListener('click', (e) => {
    const v = e.target.closest('[data-voltar]');
    if (v) { voltar(); return; }
    const a = e.target.closest('[data-atualizar]');
    if (a) { atualizarAgora(); return; }
    const aba = e.target.closest('#nav [data-aba]');
    if (aba) { irAba(aba.dataset.aba); return; }
    const extra = e.target.closest('#nav [data-ir]');
    if (extra) {
      if (TELA === extra.dataset.ir) return;
      fecharJanela(true);
      if (profundidade > 0) { irDepois = extra.dataset.ir; abaPendente = 'mais'; history.go(-profundidade); }
      else { ir('mais'); ir(extra.dataset.ir); }
    }
  });
  async function atualizarAgora() {
    LISTAS_EDIT = null;
    SESSOES = null;
    const ok = await carregar();
    if (ok) aviso('Atualizado.', 1500);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && TOKEN && D && Date.now() - carregadoEm > 2 * 60 * 1000) carregar({ silencioso: true });
  });

  // ------------------------------------------------------------------
  //  Instalação e versão nova do app
  // ------------------------------------------------------------------
  let swEsperando = null;
  let pedimosAtualizacao = false;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (pedimosAtualizacao) { pedimosAtualizacao = false; location.reload(); } });
    window.addEventListener('load', async () => {
      try {
        const reg = await navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }); // v17: a versão nova vem inteira da internet
        const avisar = (w) => { swEsperando = w; if (TELA === 'inicio') redesenhar(); };
        if (reg.waiting && navigator.serviceWorker.controller) avisar(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const novo = reg.installing;
          if (novo) novo.addEventListener('statechange', () => { if (novo.state === 'installed' && navigator.serviceWorker.controller) avisar(novo); });
        });
      } catch (e) { /* sem service worker: funciona online */ }
    });
  }

  // ------------------------------------------------------------------
  //  Pedido de correção ou melhoria (v2): o mesmo 🐞 do app das pessoas.
  //  Vai direto para o servidor (com o áudio e uma imagem da tela) e
  //  aparece em Melhorias como pedido do "Administrador".
  // ------------------------------------------------------------------
  const TELAS_ADM = {
    inicio: ['A1', 'Início'], lanc: ['A2', 'Lançamentos'], 'lanc-ver': ['A3', 'Lançamento'], 'lanc-editar': ['A4', 'Editar lançamento'],
    pessoas: ['A5', 'Pessoas'], pessoa: ['A6', 'Pessoa'], veiculos: ['A7', 'Veículos'], veiculo: ['A8', 'Veículo'],
    'veiculo-editar': ['A9', 'Editar veículo'], gasto: ['A10', 'Gasto do veículo'], 'gasto-editar': ['A11', 'Editar gasto do veículo'],
    entrar: ['A19', 'Entrar'],
    mais: ['A12', 'Mais'], lixo: ['A13', 'Lixeira'], melh: ['A14', 'Melhorias'], ia: ['A15', 'IA (uso e chave)'], listas: ['A16', 'Listas'],
    convite: ['A17', 'Convite'], aparelhos: ['A18', 'Aparelhos conectados'], avisos: ['A20', 'Avisos no celular'],
    rel: ['A21', 'Relatório do veículo'], 'rel-gastos': ['A22', 'Relatório · Gastos'], 'rel-desempenho': ['A23', 'Relatório · Desempenho'], 'rel-pneus': ['A24', 'Relatório · Pneus']
  };
  const SVG_BUG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 8h-2.81a5.985 5.985 0 0 0-1.82-1.96L17 4.41 15.59 3l-2.17 2.17a6.002 6.002 0 0 0-2.83 0L8.41 3 7 4.41l1.62 1.63C7.88 6.55 7.26 7.22 6.81 8H4v2h2.09c-.05.33-.09.66-.09 1v1H4v2h2v1c0 .34.04.67.09 1H4v2h2.81c1.04 1.79 2.97 3 5.19 3s4.15-1.21 5.19-3H20v-2h-2.09c.05-.33.09-.66.09-1v-1h2v-2h-2v-1c0-.34-.04-.67-.09-1H20V8zm-4 7c0 2.21-1.79 4-4 4s-4-1.79-4-4v-4c0-2.21 1.79-4 4-4s4 1.79 4 4v4zm-6-1h4v2h-4v-2zm0-4h4v2h-4v-2z"/></svg>';
  function telaMelhoria() {
    const t = TELAS_ADM[TELA] || ['', TELA];
    return { num: t[0], nome: 'Administrador: ' + t[1] };
  }
  function colocarBugs() {
    document.querySelectorAll('section.tela').forEach((sec) => {
      const topo = sec.querySelector('header.topo');
      if (!topo || sec.id === 'tela-entrar' || topo.querySelector('.botao-bug')) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'botao-bug';
      b.setAttribute('aria-label', 'Avisar um problema ou dar uma ideia');
      b.title = 'Avisar um problema ou dar uma ideia';
      b.innerHTML = SVG_BUG;
      b.addEventListener('click', abrirPedido);
      const acoes = topo.querySelector('.topo-acoes');
      if (acoes) acoes.insertBefore(b, acoes.firstChild);
      else if (topo.lastElementChild && topo.lastElementChild.tagName === 'SPAN' && !topo.lastElementChild.children.length) topo.replaceChild(b, topo.lastElementChild);
      else topo.appendChild(b);
    });
  }
  let html2canvasCarregando = null;
  function carregarHtml2canvas() {
    if (window.html2canvas) return Promise.resolve();
    if (!html2canvasCarregando) {
      html2canvasCarregando = new Promise((ok, falhou) => {
        const sc = document.createElement('script');
        sc.src = 'vendor/html2canvas.min.js';
        sc.onload = () => ok();
        sc.onerror = () => { html2canvasCarregando = null; falhou(new Error('não carregou')); };
        document.head.appendChild(sc);
      });
    }
    return html2canvasCarregando;
  }
  async function imagemDaTela() {
    try {
      await carregarHtml2canvas();
      // v10: com o "Tamanho de tudo", a cópia é desenhada sem o zoom e ampliada no fim (senão o texto sai pequeno e espaçado)
      const z = zoomAtual();
      const canvas = await window.html2canvas(document.body, {
        backgroundColor: '#eef2f6', logging: false, useCORS: true, scale: z * Math.min(2, window.devicePixelRatio || 1),
        x: window.scrollX / z, y: window.scrollY / z, width: window.innerWidth / z, height: window.innerHeight / z,
        windowWidth: document.documentElement.clientWidth / z, windowHeight: window.innerHeight / z,
        scrollX: window.scrollX / z, scrollY: window.scrollY / z,
        onclone: (doc) => { if (z !== 1) doc.documentElement.style.zoom = '1'; },
        ignoreElements: (el) => el.id === 'toast' || el.id === 'carregando'
      });
      return await new Promise((ok) => canvas.toBlob((b) => ok(b), 'image/jpeg', 0.72));
    } catch (e) {
      return null; // sem a imagem, o pedido vai assim mesmo
    }
  }
  function fmtDur(seg) { return Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0'); }
  let PED = null;
  async function abrirPedido() {
    if (PED) return;
    if (Gravador.gravando()) return;
    const pedido = { id: (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)), tela: telaMelhoria(),
      imagem: null, audio: null, duracao: 0, relogio: null, url: '', urlAudio: '', fotos: [] };
    PED = pedido;
    aviso('Preparando…', 1500);
    pedido.imagem = await imagemDaTela();
    if (PED !== pedido) return;
    $('toast').classList.add('oculto');
    pedido.url = pedido.imagem ? URL.createObjectURL(pedido.imagem) : '';
    const j = abrirJanela('<div class="pedido-melhoria"><h3>🐞 Problema ou ideia</h3>' +
      '<p class="dica-txt">Conte o que está errado nesta tela ou o que pode melhorar. O pedido aparece em <b>Melhorias</b>, junto com uma imagem desta tela.</p>' +
      // v3: a imagem da tela (com × para tirar) e fotos (tirar foto ou da galeria), até 5 no total
      '<div class="pm-fotos" data-pm-fotos></div>' +
      '<div class="pm-botoes"><label class="botao arquivo" data-pm-camera-b>📷 Tirar foto<input type="file" accept="image/*" capture="environment" data-pm-camera></label>' +
      '<label class="botao arquivo" data-pm-galeria-b>🖼️ Galeria<input type="file" accept="image/*" multiple data-pm-galeria></label></div>' +
      '<div class="pm-conta" data-pm-conta></div>' +
      '<button class="botao largo" type="button" data-pm-gravar>🎤 Gravar áudio</button><div data-pm-audio></div>' +
      '<label for="pm-texto">Ou escreva (opcional)</label>' +
      '<textarea id="pm-texto" rows="3" maxlength="3000" autocapitalize="sentences" placeholder="Ex.: o botão Salvar está cobrindo o campo do valor"></textarea>' +
      '<p class="erro-txt" data-pm-erro></p>' +
      '<div class="botoes-j"><button class="botao" type="button" data-pm-cancelar>Cancelar</button><button class="botao primario" type="button" data-pm-enviar>Enviar</button></div></div>',
    { aoFechar: () => descartarPedido(), fecharFora: false });
    const q = (sel) => j.querySelector(sel);
    const erro = (m) => { const e = q('[data-pm-erro]'); if (e) e.textContent = m; };
    const cabem = () => MAX_IMAGENS_PEDIDO - (pedido.imagem ? 1 : 0) - pedido.fotos.length;
    const desenharFotos = () => {
      const itens = [];
      if (pedido.imagem && pedido.url) itens.push(`<div class="pm-foto"><img src="${pedido.url}" alt="Imagem desta tela"><button class="x" type="button" data-tirar="tela" aria-label="Tirar a imagem da tela">×</button><small>esta tela</small></div>`);
      pedido.fotos.forEach((f) => itens.push(`<div class="pm-foto"><img src="${f.url}" alt="foto"><button class="x" type="button" data-tirar="${f.id}" aria-label="Tirar esta foto">×</button><small>foto</small></div>`));
      q('[data-pm-fotos]').innerHTML = itens.join('');
      q('[data-pm-fotos]').classList.toggle('oculto', !itens.length);
      q('[data-pm-conta]').textContent = itens.length ? `${itens.length} de ${MAX_IMAGENS_PEDIDO} fotos` : `Você pode juntar até ${MAX_IMAGENS_PEDIDO} fotos.`;
      const cheio = cabem() <= 0;
      ['[data-pm-camera]', '[data-pm-galeria]'].forEach((sel) => { q(sel).disabled = cheio; });
      ['[data-pm-camera-b]', '[data-pm-galeria-b]'].forEach((sel) => q(sel).classList.toggle('desativado', cheio));
    };
    const juntar = async (input) => {
      const arqs = Array.from(input.files || []).slice(0, Math.max(0, cabem()));
      input.value = '';
      for (const a of arqs) {
        try {
          const blob = await reduzirFoto(a);
          if (PED !== pedido) return;
          pedido.fotos.push({ id: 'f' + Math.random().toString(36).slice(2), blob, url: URL.createObjectURL(blob) });
        } catch (e) { erro('Não foi possível usar uma das fotos.'); }
      }
      desenharFotos();
    };
    q('[data-pm-camera]').onchange = (e) => juntar(e.target);
    q('[data-pm-galeria]').onchange = (e) => juntar(e.target);
    q('[data-pm-fotos]').addEventListener('click', (e) => {
      const x = e.target.closest('[data-tirar]');
      if (!x) return;
      if (x.dataset.tirar === 'tela') { if (pedido.url) URL.revokeObjectURL(pedido.url); pedido.imagem = null; pedido.url = ''; }
      else pedido.fotos = pedido.fotos.filter((f) => { if (f.id === x.dataset.tirar) URL.revokeObjectURL(f.url); return f.id !== x.dataset.tirar; });
      desenharFotos();
    });
    desenharFotos();
    const parar = async () => {
      clearInterval(pedido.relogio);
      const res = await Gravador.parar();
      if (PED !== pedido) return;
      const b = q('[data-pm-gravar]');
      b.classList.remove('gravando');
      if (!res) { b.textContent = '🎤 Gravar áudio'; return; }
      pedido.audio = res.blob;
      pedido.duracao = res.duracao;
      b.textContent = '🎤 Gravar de novo';
      if (pedido.urlAudio) URL.revokeObjectURL(pedido.urlAudio);
      pedido.urlAudio = URL.createObjectURL(res.blob);
      q('[data-pm-audio]').innerHTML = `<audio controls src="${pedido.urlAudio}"></audio>`;
    };
    q('[data-pm-gravar]').onclick = async () => {
      if (Gravador.gravando()) { await parar(); return; }
      if (!Gravador.suportado()) { erro('Este navegador não permite gravar áudio. Escreva o pedido.'); return; }
      try { await Gravador.iniciar(); } catch (e) {
        erro(e && e.name === 'NotAllowedError' ? 'Permita o uso do microfone para gravar.' : 'Não foi possível usar o microfone.');
        return;
      }
      erro('');
      const b = q('[data-pm-gravar]');
      b.classList.add('gravando');
      const tique = () => { if (Gravador.gravando()) b.textContent = `⏹ Parar (${fmtDur(Gravador.segundos())})`; };
      tique();
      pedido.relogio = setInterval(tique, 500);
    };
    q('[data-pm-cancelar]').onclick = () => { fecharJanela(); };
    q('[data-pm-enviar]').onclick = async () => {
      if (Gravador.gravando()) await parar();
      const texto = (q('#pm-texto').value || '').trim();
      if (!pedido.audio && !texto) { erro('Grave um áudio ou escreva o que aconteceu.'); return; }
      // v5: a janela fecha na hora; o pedido fica guardado e vai com qualquer internet (mesmo com o app fechado)
      const registro = { id: pedido.id, criadoEm: Date.now(), tela: pedido.tela.num, nomeTela: pedido.tela.nome, texto, duracao: pedido.duracao || 0,
        versaoApp: 'admin ' + VERSAO_ADMIN, aparelho: descricaoAparelho(), audio: pedido.audio || null, imagem: pedido.imagem || null,
        fotos: pedido.fotos.map(f => f.blob), erros: ErrosApp.lista() }; // v17: os últimos erros do app neste aparelho
      try {
        await AdminFundo.enfileirar(registro);
        ErrosApp.limpar(); // vão com este pedido
      } catch (e) {
        erro('Não foi possível guardar o pedido: ' + erroMsg(e));
        return;
      }
      if (PED !== pedido) return;
      janelaAberta.aoFechar = null;
      fecharJanela();
      descartarPedido();
      enviarPedidosFundo(registro);
    };
  }
  // ---- v5: envio do pedido em segundo plano, com a barrinha embaixo ----
  function resumoDoPedido(m) {
    const partes = [];
    if (m.audio) partes.push('áudio de ' + fmtDur(Math.round(m.duracao || 0)));
    const n = (m.fotos || []).length;
    if (n) partes.push(n + (n === 1 ? ' foto' : ' fotos'));
    return partes.length ? ' (' + partes.join(' e ') + ')' : '';
  }
  let relogioPedido = null;
  async function enviarPedidosFundo(registro) {
    clearTimeout(relogioPedido);
    if (registro) barraFila(`Enviando seu pedido${resumoDoPedido(registro)}… Pode continuar usando ou fechar o app.`);
    const agendado = await AdminFundo.agendar();
    let r = { semRede: !navigator.onLine };
    if (navigator.onLine) { try { r = await AdminFundo.enviarTodos(); } catch (e) { r = { semRede: true }; } }
    const resto = await AdminFundo.pendentes();
    if (registro && !resto.some(x => x.id === registro.id)) {
      barraFila(`✓ Pedido${r.numeros && r.numeros.length ? ' nº ' + r.numeros[r.numeros.length - 1] : ''} registrado em Melhorias. Obrigado!`, true);
      relogioPedido = setTimeout(() => barraFila(''), 4000);
      if (D) carregar({ silencioso: true });
      return;
    }
    if (!registro && !resto.length) { if (r.enviados) { barraFila(`✓ ${r.enviados === 1 ? 'Pedido registrado' : r.enviados + ' pedidos registrados'} em Melhorias.`, true); relogioPedido = setTimeout(() => barraFila(''), 4000); } return; }
    if (r.semRede) {
      barraFila('📴 Sem internet agora. Seu pedido está guardado e vai sozinho quando a internet voltar' + (agendado ? ', mesmo com o app fechado.' : ' (com o app aberto).'), false);
    } else if (r.erros && r.erros.length) {
      barraFila('⚠️ Não deu para enviar o pedido agora (' + (r.erros[0].mensagem || r.erros[0].codigo) + '). Ele está guardado e o app tenta de novo.', false);
    } else return;
    relogioPedido = setTimeout(() => barraFila(''), 9000);
  }
  window.addEventListener('online', () => { AdminFundo.pendentes().then(l => { if (l.length) enviarPedidosFundo(null); }); });
  if (navigator.serviceWorker) {
    navigator.serviceWorker.addEventListener('message', (ev) => {
      const d = ev.data || {};
      if (d.tipo === 'pedidosEnviados' && d.enviados) {
        barraFila(`✓ ${d.enviados === 1 ? 'Pedido registrado' : d.enviados + ' pedidos registrados'} em Melhorias.`, true);
        clearTimeout(relogioPedido);
        relogioPedido = setTimeout(() => barraFila(''), 4000);
        if (D) carregar({ silencioso: true });
      }
      if (d.tipo === 'abrir') abrirPeloAviso(d.abrir);
      if (d.tipo === 'aviso-chegou') DIAG.chegou = d.em || Date.now(); // v7: o teste passo a passo
      if (d.tipo === 'aviso-mostrado') DIAG.mostrado = d;
    });
  }

  function descartarPedido() {
    const pedido = PED;
    if (!pedido) return;
    clearInterval(pedido.relogio);
    if (Gravador.gravando()) Gravador.cancelar();
    if (pedido.url) URL.revokeObjectURL(pedido.url);
    if (pedido.urlAudio) URL.revokeObjectURL(pedido.urlAudio);
    (pedido.fotos || []).forEach((f) => URL.revokeObjectURL(f.url));
    PED = null;
  }
  const MAX_IMAGENS_PEDIDO = 5;
  /** Foto do celular ou da galeria, reduzida (lado maior até 1600 px, JPEG) para o pedido não ficar pesado. */
  async function reduzirFoto(arquivo) {
    const url = URL.createObjectURL(arquivo);
    try {
      const img = await new Promise((ok, falhou) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => falhou(new Error('imagem inválida')); i.src = url; });
      const f = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * f);
      c.height = Math.round(img.naturalHeight * f);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return await new Promise((ok) => c.toBlob((b) => ok(b || arquivo), 'image/jpeg', 0.8));
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  colocarBugs();
  // com uma janela ou a foto aberta, a tela de trás não rola (v2)
  TravaFundo.vigiar(() => !!$('janela').firstElementChild || !!$('visor-adm'), [$('janela'), document.body]);

  // ------------------------------------------------------------------
  //  Começo
  // ------------------------------------------------------------------
  $('nav-versao').textContent = 'v' + VERSAO_ADMIN;
  if (TOKEN && urlServidor()) {
    mostrarPortao(); // v3: digital (celular) ou a senha, toda vez que o app abre
    Digital.disponivel();
  } else {
    mostrarEntrar();
  }
  // para os testes
  window.Admin = {
    tela: () => TELA, dados: () => D, carregar, ir, irAba, Digital,
    // v6: usados pela ponte do relatório (rel-ponte.js)
    dadosTela: () => DADOS, voltar, aviso, chamar, voltarSemDesenhar: () => { ignorarPop++; history.back(); }
  };
})();
