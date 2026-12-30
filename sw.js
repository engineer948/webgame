// Yeniləmədən sonra yalnız dəyişən fayllar enir. files.json hər faylın git izini saxlayır (Pages işi yaradır), eyni izli fayl brauzerdən oxunur.
const BOX = 'webgame-1', ROOT = new URL('./', self.location).href, LIST = ROOT + '.files'; let list = null, at = 0, wait = null;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function sum(buf) { const h = new TextEncoder().encode(`blob ${buf.byteLength}\0`), a = new Uint8Array(h.length + buf.byteLength); a.set(h); a.set(new Uint8Array(buf), h.length); return hex(await crypto.subtle.digest('SHA-1', a)); } // git-in blob izi
const key = (p, h) => `${ROOT}${p}?v=${h}`;
async function fresh() { // siyahı şəbəkədən, şəbəkə yoxdursa və ya 4 saniyə susursa sonuncu
  const box = await caches.open(BOX); try { const r = await fetch(`${ROOT}files.json?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(4000) }); if (!r.ok) throw r.status; const t = await r.text(); list = JSON.parse(t); await box.put(LIST, new Response(t)); } catch { const r = await box.match(LIST); list = r ? await r.json() : {}; } at = Date.now(); return list;
}
const now = (page) => (page && Date.now() - at > 2000) || (!list && !wait) ? (wait = fresh().finally(() => { wait = null; })) : wait ?? list;
async function sweep() { const box = await caches.open(BOX), L = await now(), ok = new Set([LIST, ...Object.entries(L).map(([p, h]) => new URL(key(p, h)).href)]); if (ok.size > 1) for (const r of await box.keys()) if (!ok.has(r.url)) await box.delete(r); }
async function give(req, path, page) {
  const h = (await now(page))[path]; if (!h) return fetch(req); const box = await caches.open(BOX), k = key(path, h), old = await box.match(k); if (old) return old;
  for (const [u, o] of [[ROOT + path, {}], [k, { cache: 'reload' }]]) { const r = await fetch(u, o); if (!r.ok) continue; const b = await r.arrayBuffer(); if ((await sum(b)) !== h) continue; const out = new Response(b, { headers: { 'content-type': r.headers.get('content-type') ?? 'application/octet-stream' } }); await box.put(k, out.clone()).catch(() => {}); return out; } // köhnə nüsxə gəlibsə, izli ünvandan təzəsi
  return fetch(req);
}
self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || !u.href.startsWith(ROOT) || q.headers.has('range')) return; let p = decodeURIComponent(u.pathname.slice(new URL(ROOT).pathname.length)); if (p === '' || p.endsWith('/')) p += 'index.html'; if (p === 'files.json' || p === 'sw.js') return;
  const page = q.mode === 'navigate'; e.respondWith(give(q, p, page).catch(() => fetch(q))); if (page) e.waitUntil(sweep().catch(() => {}));
});
