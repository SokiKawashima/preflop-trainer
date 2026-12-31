// オフラインでも開けるようにしつつ、公開ページの更新を自動で取り込む。
// 開くたび・裏から戻るたびに全ファイルを確かめ、つながらないか遅いときは前回の分で開く。
// 同じ github.io のほかのページとキャッシュの置き場が共通なので、名前の頭に preflop- を付けて区別する。
const APP = 'preflop-app-1', FONT = 'preflop-font-1', WAIT = 1000;
// ページで使うファイルを足したら、ここにも足す
const FILES = ['./', 'style.css', 'data.js', 'situations.js', 'fx.js', 'learn.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png'];

// 保存してある版。中身から作った印を <html data-v> に入れてある
async function version() {
  const r = await (await caches.open(APP)).match('./');
  return r && (await r.text()).match(/ data-v="(\w+)"/)?.[1];
}

// 全ファイルを取り直し、変わっていたら入れ替える。1つでも取れなければ何もしない
async function load() {
  const got = await Promise.all(FILES.map(async f => {
    const r = await fetch(f, { cache: 'no-cache' });
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return { f, type: r.headers.get('Content-Type'), body: await r.arrayBuffer() };
  }));
  const sum = await crypto.subtle.digest('SHA-256', await new Blob(got.map(g => g.body)).arrayBuffer());
  const v = [...new Uint8Array(sum)].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
  if (v === await version()) return;
  got[0].body = new TextDecoder().decode(got[0].body).replace('<html ', `<html data-v="${v}" `);
  const c = await caches.open(APP), put = g => c.put(g.f, new Response(g.body, { headers: { 'Content-Type': g.type } }));
  await Promise.all(got.slice(1).map(put));
  await put(got[0]); // 印の付いたページは最後。途中で止まっても古い版のままと分かる
}
let running = null;
const pull = () => running ||= load().finally(() => { running = null; });

async function own(req, fresh) {
  if (fresh) await Promise.race([fresh, new Promise(ok => setTimeout(ok, WAIT))]);
  const c = await caches.open(APP);
  const key = new URL(req.url).pathname.endsWith('/index.html') ? './' : req;
  return await c.match(key, { ignoreSearch: true }) || fetch(req);
}

async function saveFont(url) {
  const r = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (r.ok) await (await caches.open(FONT)).put(url, r.clone());
  return r;
}
const font = async req => await (await caches.open(FONT)).match(req.url) || saveFont(req.url);

self.addEventListener('install', e => e.waitUntil(pull().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('preflop-') && k !== APP && k !== FONT) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const { request: req } = e, u = new URL(req.url);
  if (req.method !== 'GET') return;
  if (u.origin === location.origin) {
    const fresh = req.mode === 'navigate' && pull().catch(() => {});
    if (fresh) e.waitUntil(fresh);
    e.respondWith(own(req, fresh));
  } else if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(font(req));
});
self.addEventListener('message', e => {
  // 初回はこのファイルが動く前にフォントを読み終えているので、ページから一覧をもらって保存する
  if (e.data.fonts) e.waitUntil((async () => {
    const c = await caches.open(FONT);
    await Promise.allSettled(e.data.fonts.map(async f => await c.match(f) || saveFont(f)));
  })());
  // ページからの「新しい版はある？」に、いまの版を返す。pull が無ければ、開いたときの確認が終わるのを待つだけ
  if (e.data.check) e.waitUntil((async () => {
    await (e.data.pull ? pull() : running)?.catch(() => {});
    e.ports[0].postMessage(await version());
  })());
});
