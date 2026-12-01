// =====================================================================
//  SERVICE WORKER do "Controle de Gastos - Administrador".
//  Busca os arquivos sempre na internet (guardando uma cópia para abrir sem internet).
//  v10: se a internet demorar mais de 3 segundos, abre a cópia guardada (a nova fica guardada quando chegar).
//  Ao publicar uma versão nova, aumente o número abaixo.
//  Só mexe nos caches que começam com "admin-" (os do app das pessoas ficam).
// =====================================================================
const VERSAO = 'admin-v10';
// v5: o pedido do 🐞 vai mesmo com o app fechado (quando a internet voltar) e os avisos no celular
try { importScripts('./config.js', './admin-fundo.js'); } catch (e) { /* sem o segundo plano */ }
const ARQUIVOS = [
  './',
  './index.html',
  './estilo.css',
  './admin.js',
  './config.js',
  './trava.js',
  './gravador.js',
  './admin-fundo.js',
  './rel-ponte.js', // v6: relatório do veículo (as telas do app)
  './rel/relatorio.js',
  './rel/pneus.js',
  './rel/exportar.js',
  './rel/rel-app.css',
  './vendor/html2canvas.min.js',
  './vendor/qrcode.js', // v10: QR Code do convite (qrcode-generator, MIT)
  './manifest.webmanifest',
  './icones/icone-192.png',
  './icones/badge-72.png',
  './icones/icone-512.png',
  './icones/icone-maskable-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then(chaves => Promise.all(chaves.filter(k => k.startsWith('admin-') && k !== VERSAO).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('sync', (e) => {
  if (typeof AdminFundo === 'undefined' || e.tag !== AdminFundo.ETIQUETA) return;
  e.waitUntil(AdminFundo.enviarTodos().then(async (r) => {
    if (r.enviados) for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage({ tipo: 'pedidosEnviados', enviados: r.enviados });
    if (r.semRede) throw new Error('sem internet: o Android tenta de novo mais tarde');
  }));
});

// v5: chegou um aviso (sem conteúdo): busca o texto no servidor e mostra a notificação
// v7: avisa a página (o teste passo a passo) quando o aviso chega e quando a notificação aparece
async function contarParaPagina(msg, chave) {
  try { if (typeof AdminFundo !== 'undefined') await AdminFundo.gravarConfig(chave, chave === 'ultimoPush' ? msg.em : msg); } catch (x) { /* sem banco */ }
  try { for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage(msg); } catch (x) { /* sem página aberta */ }
}
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    await contarParaPagina({ tipo: 'aviso-chegou', em: Date.now() }, 'ultimoPush');
    let avisos = [];
    try { avisos = (await AdminFundo.buscarAvisos()).avisos || []; } catch (x) { avisos = []; }
    const base = { icon: './icones/icone-192.png', badge: './icones/badge-72.png', vibrate: [120, 60, 120] };
    let titulo = '';
    try {
      if (!avisos.length) {
        // o Chrome sempre mostra alguma notificação para cada aviso recebido
        titulo = '🔔 Controle de Gastos';
        await self.registration.showNotification(titulo, Object.assign({ body: 'Você tem um aviso novo. Toque para abrir.', tag: 'aviso', data: { abrir: '' } }, base));
      } else {
        for (const a of avisos.slice(-5)) {
          titulo = a.titulo || '🔔 Controle de Gastos';
          await self.registration.showNotification(titulo, Object.assign({ body: a.texto || '', tag: (a.tipo || 'aviso') + ':' + (a.em || ''), data: { abrir: a.abrir || '' } }, base));
        }
      }
      await contarParaPagina({ tipo: 'aviso-mostrado', ok: true, titulo, em: Date.now() }, 'ultimaNotificacao');
    } catch (x) {
      await contarParaPagina({ tipo: 'aviso-mostrado', ok: false, erro: String((x && x.message) || x).slice(0, 120), em: Date.now() }, 'ultimaNotificacao');
    }
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const abrir = (e.notification.data && e.notification.data.abrir) || '';
  e.waitUntil((async () => {
    const lista = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of lista) {
      if (c.url.indexOf(self.registration.scope) === 0) { c.postMessage({ tipo: 'abrir', abrir }); return c.focus(); }
    }
    return self.clients.openWindow('./' + (abrir ? '?abrir=' + encodeURIComponent(abrir) : ''));
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'atualizar') self.skipWaiting();
});

let lentaAte = 0; // v10: até quando os arquivos vêm direto da cópia (a internet demorou há pouco)
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // o servidor (Apps Script) nunca passa pelo cache
  // o app do administrador só funciona com internet (os dados vêm do servidor): primeiro da internet,
  // guardando uma cópia; sem internet, abre a cópia (e avisa que está sem conexão).
  // v10: internet lenta (mais de 3 segundos sem resposta): abre a cópia guardada; a nova é guardada quando chegar.
  // Depois disso, por 30 segundos, os outros arquivos já vêm direto da cópia (sem esperar de novo os 3 segundos cada um).
  const rede = fetch(req).then((resp) => {
    if (resp && resp.ok) { const copia = resp.clone(); e.waitUntil(caches.open(VERSAO).then(c => c.put(req, copia)).catch(() => { /* sem espaço */ })); }
    return resp;
  });
  const guardada = () => caches.open(VERSAO).then(c => c.match(req, { ignoreSearch: true }))
    .then(r => r || (req.mode === 'navigate' ? caches.open(VERSAO).then(c => c.match('./index.html')) : null))
    .catch(() => null);
  e.respondWith(new Promise((ok) => {
    let respondeu = false;
    const usar = (r) => { if (respondeu || !r) return false; respondeu = true; ok(r); return true; };
    if (Date.now() < lentaAte) {
      // a internet está lenta agora: a cópia guardada na hora (a da internet atualiza a cópia quando chegar)
      e.waitUntil(rede.catch(() => { /* sem internet */ }));
      guardada().then((r) => { if (!usar(r)) rede.then(usar).catch(() => usar(Response.error())); });
      return;
    }
    const relogio = setTimeout(() => { lentaAte = Date.now() + 30000; guardada().then(usar); }, 3000);
    rede.then((r) => { clearTimeout(relogio); usar(r); })
      .catch(() => { clearTimeout(relogio); guardada().then(r => { if (!usar(r)) usar(Response.error()); }); });
  }));
});
