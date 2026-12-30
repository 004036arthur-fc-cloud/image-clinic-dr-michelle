// Guarda só as telas do app (nunca dados nem receitas) para ele abrir rápido e com internet ruim.
// Sempre tenta a versão nova primeiro.
const SITE = 'ic-receitas-clinica-', CAIXA = SITE + '3', BASE = ["./", "estilo.css", "supabase.js", "config.js", "comum.js", "servidor.js", "instalar.js", "clinica.js", "copia.js", "inicio.js", "font/belleza.woff2", "font/figtree.woff2", "img/abertura.jpg"];
self.addEventListener('install', e => e.waitUntil(caches.open(CAIXA).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => (n.startsWith(SITE) && n !== CAIXA) || n.startsWith('ic-doutora-')).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || !r.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(r).then(x => { if (x.ok && x.type === 'basic') { const y = x.clone(); e.waitUntil(caches.open(CAIXA).then(c => c.put(r, y))); } return x; })
    .catch(async () => (await caches.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' ? await caches.match(new URL('./', self.registration.scope)) : null) || Response.error()));
});
