/* 청주 미니어처 서비스 워커: 한 번 받은 지도 자료를 기기에 붙잡아 두어 다음부터는 받지 않게 한다.
   - 지문이 붙은 자료(?v=...)·3D 라이브러리: 저장해 둔 것을 먼저 쓴다 (내용이 바뀌면 지문이 바뀌어 새로 받는다)
   - 화면 파일(html)·ver.js 등: 인터넷이 되면 새 것을 받고, 안 되면 저장해 둔 것
   - 실시간 자료(위치·버스·교통·제보·날씨)는 건드리지 않는다 */
const CACHE = 'cj-v7';   // 이름을 바꾸면 옛 저장분이 지워진다 (v1은 조각 일꾼 파일까지 영구 저장하는 잘못이 있었다)
const BASE = new URL('./', self.location).pathname.replace(/\/$/, '');   // 깃허브 페이지는 /dioramamap-app/ 아래에 있다
const LIVE = /^\/(loc|bus|arrive|traffic|report|__stamp|api)(\/|$|\?)/;
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k); await self.clients.claim(); })()); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return; const u = new URL(r.url); if (u.origin !== location.origin || !u.pathname.startsWith(BASE + '/')) return; const path = u.pathname.slice(BASE.length); if (LIVE.test(path) || path === '/ver.js') return;
  const fixed = u.searchParams.has('v') || /\/(three\.module\.min|OrbitControls)\.js$/.test(path) || path.startsWith('/icons/');
  if (fixed) { e.respondWith(caches.open(CACHE).then(async c => { const hit = await c.match(r, { ignoreVary: true }); if (hit) return hit; const res = await fetch(r); if (res.ok) c.put(r, res.clone()).catch(() => {}); return res; })); return; }
  e.respondWith((async () => { try { const res = await fetch(r); if (res.ok && (r.mode === 'navigate' || /\.(html|js|css|webmanifest)$/.test(u.pathname))) { const c = await caches.open(CACHE); c.put(r, res.clone()).catch(() => {}); } return res; } catch (err) { const hit = await caches.match(r, { ignoreSearch: false }); if (hit) return hit; throw err; } })());
});
