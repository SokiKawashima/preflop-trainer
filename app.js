const RANK = 'AKQJT98765432';
const NAMES = [];
for (let r = 0; r < 13; r++) for (let c = 0; c < 13; c++) NAMES.push(r === c ? RANK[r] + RANK[r] : c > r ? RANK[r] + RANK[c] + 's' : RANK[c] + RANK[r] + 'o');

/* 記号 → とってよい行動（先頭が一番多い行動） */
const CODE = { R: 'R', S: 'RC', T: 'RF', U: 'RCF', C: 'C', D: 'CR', E: 'CF', G: 'CRF', F: 'F', H: 'FR', J: 'FC', K: 'FRC' };
const actsOf = (key, i) => CODE[DATA[key][i]] || '';
const hasCall = (key) => /[CDEGJKSU]/.test(DATA[key]);
const groupOf = (key) => GROUPS.find(g => g.id === SITS[key].g);
const raiseName = (key) => SITS[key].raise || groupOf(key).raise;
const actName = (key, a) => a === 'R' ? raiseName(key) : a === 'C' ? 'コール' : 'フォールド';
const KEYS = Object.keys(DATA);
/* 手ごとの頻度 { R, C, F }（%、5%単位） */
const FREQ = Object.fromEntries(KEYS.map(key => {
  let p = 0;
  return [key, NAMES.map((_, i) => {
    const a = actsOf(key, i), f = { R: 0, C: 0, F: 0 }; let rest = 100;
    for (const x of a.slice(1)) { f[x] = parseInt(MIX[key][p++], 16) * 5; rest -= f[x]; }
    if (a) f[a[0]] = rest;
    return f;
  })];
}));
/* その行動を選んだときの判定。一番多い行動との差が10ポイントまで（45/55くらい）なら正解、それより少ない行動は「惜しい」 */
const CLOSE = 10;
const grade = (key, i, x) => { const f = FREQ[key][i]; return !f[x] ? 'ng' : Math.max(f.R, f.C, f.F) - f[x] <= CLOSE ? 'ok' : 'near'; };
const OPEN = ['open_UTG', 'open_HJ', 'open_CO', 'open_BTN'];
const firstSeat = (i) => OPEN.findIndex(k => actsOf(k, i)[0] === 'R');

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const main = $('#main'), side = $('#side'), menu = $('#menu');
const S = { mode: 'table', key: 'open_ALL', sel: -1, step: 0, trace: {}, quiz: { view: 'play', range: 'all', cur: 'all', set: [], n: 0, log: [] } };
let acts = {}, auto = 0, byKey = false; /* 画面ごとのボタンの動き / 自動で進む予約 / キーボードで操作中か */

/* ---------- 共通の部品 ---------- */
const btn = (a, t, cls = '') => `<button class="btn ${cls}" data-a="${a}">${t}</button>`;
const bar = html => `<div class="bar">${html}</div>`;
const BACK = '<button class="btn back" data-a="table" aria-label="早見表に戻る"><i></i>表</button>';
function seats(key) {
  const s = SITS[key]; if (s.overlay) return `<h2 class="sit">${s.title}</h2>`;
  return `<h2 class="sr">${s.title}</h2><ul class="seats" aria-label="ポジションとアクション">${SEATS.map(p => {
    const a = s.acts[p], hero = p === s.hero;
    return `<li class="${hero ? 'hero' : a ? 'act' : ''}"><b>${p}</b>${a || (hero ? 'Hero' : '')}</li>`;
  }).join('')}</ul>`;
}
function gridHTML(cls = '') {
  return `<div class="grid ${cls}" role="group" aria-label="ハンドの表。矢印キーで移動できます">${NAMES.map((n, i) =>
    `<div class="c" role="button" tabindex="${i ? -1 : 0}" data-i="${i}" style="--d:${Math.floor(i / 13) + i % 13}">${n}</div>`).join('')}</div>`;
}
/* 見るだけの表は、1マスずつ読み上げ・移動の対象にしない */
const still = cells => cells.forEach(el => { el.removeAttribute('role'); el.removeAttribute('tabindex'); });
function paintCell(el, key, i) {
  if (key === 'open_ALL') { const f = firstSeat(i); el.className = 'c ' + (f < 0 ? 'F' : 'p' + (f + 1)); return; }
  const a = actsOf(key, i);
  if (!a) { el.className = 'c out'; el.textContent = NAMES[i]; return; }
  el.className = 'c ' + a[0]; el.textContent = NAMES[i];
  if (a.length > 1) tri(el, a.slice(1), FREQ[key][i]);
}
/* 混ざる行動を、頻度と同じ面積の三角で角に出す。1つ目は右下、2つ目は左上 */
function tri(el, acts, f) {
  el.classList.add('mix');
  [...acts].forEach((x, n) => { el.style.setProperty(n ? '--mix2' : '--mix1', `var(--${x})`); el.style.setProperty(n ? '--leg2' : '--leg1', Math.sqrt(f[x] / 50) * 50 + '%'); });
  if (acts.length < 2) { el.style.removeProperty('--mix2'); el.style.removeProperty('--leg2'); }
}
/* 'オープン 60%・フォールド 40%' */
const mixText = (key, i, a = actsOf(key, i)) => [...a].map(x => `${actName(key, x)} ${FREQ[key][i][x]}%`).join('・');
/* その手の答え。[大きく出す答え, 補足] */
function answerOf(key, i) {
  if (key === 'open_ALL') { const f = firstSeat(i); return f < 0 ? ['フォールド', '全ポジション'] : f === 0 ? ['オープン', '全ポジション'] : [`${SEATS[f]}からオープン`, f === 3 ? 'SBもほぼ同じ' : `${SEATS[f - 1]}まではフォールド`]; }
  const a = actsOf(key, i);
  if (!a) return ['レンジ外', 'ここまでのアクションで持っていないハンド'];
  return a.length > 1 ? [mixText(key, i, a[0]), mixText(key, i, a.slice(1))] : [actName(key, a), 'ほぼピュア'];
}
const tipsHTML = key => { const t = [...SITS[key].tips, ...(SITS[key].overlay ? groupOf(key).tips.slice(0, 1) : [])]; return `<ul class="tips">${t.map(x => `<li>${x}</li>`).join('')}</ul>`; };
const chip = (cls, t, corner = '') => `<span><i class="k ${cls}${corner && ' mix'}"${corner && ` style="--mix1:var(--${corner})"`}></i>${t}</span>`;
function arrows(grid, onPress) {
  grid.addEventListener('keydown', e => {
    const i = +e.target.dataset.i, m = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 13, ArrowUp: -13 }[e.key];
    if (m) { const n = grid.children[i + m]; e.preventDefault(); if (n) { e.target.tabIndex = -1; n.tabIndex = 0; n.focus(); } }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onPress(i); }
  });
}

/* ---------- 局面の選択 ---------- */
/* 早見表だけにあるもの：全部重ねた表と、サイズの目安 */
function menuGroups() {
  const gs = GROUPS.map(g => ({ id: g.id, name: g.name, short: g.short, items: Object.keys(SITS).filter(k => SITS[k].g === g.id && !(S.mode !== 'table' && SITS[k].overlay)).map(k => ({ v: k, t: SITS[k].nav, on: k === S.key })) }));
  if (S.mode === 'table') gs.push({ id: 'etc', name: 'その他', items: [{ v: 'sizes', t: 'ベットサイズ', on: S.key === 'sizes' }] });
  return gs;
}
const drawSide = () => { side.innerHTML = menuGroups().map(g => `<h3>${g.name}</h3>${g.items.map(i => `<button data-key="${i.v}" aria-current="${i.on}">${i.t}</button>`).join('')}`).join(''); };
function headHTML() {
  const g = menuGroups().find(x => x.items.some(i => i.on)), it = g.items.find(i => i.on);
  return `<div class="head"><button class="arw" data-a="prev" aria-label="前の局面"></button><button class="picker" id="pick" data-a="menu" aria-haspopup="dialog" aria-label="局面を選ぶ。今は、${g.name}の${it.t}"><span>${g.name}</span><b>${it.t}</b><i></i></button><button class="arw nx" data-a="nextkey" aria-label="次の局面"></button></div>`;
}
function openSheet(title, body, onPick) {
  menu.setAttribute('aria-label', title);
  menu.innerHTML = `<div class="sheet"><div class="mhead"><h2 aria-label="${title}">${FX.cut(title)}</h2><button class="btn" data-close>とじる</button></div><div class="mbody">${body}</div></div>`;
  menu.onclick = e => {
    const v = e.target.closest('[data-v]')?.dataset.v; if (!v && !e.target.closest('[data-close]')) return;
    menu.close(); if (v) onPick(v);
  };
  menu.showModal();
  $('[aria-current]', menu)?.scrollIntoView({ block: 'nearest' });
}
function openMenu() {
  const short = i => i.v === 'open_ALL' ? '全部' : i.v.startsWith('bb_') ? i.t.slice(3) : i.t;
  openSheet('局面を選ぶ', menuGroups().map((g, n) => `<section class="m-${g.id}" style="--k:${n}"><h3>${(g.short || g.name).replace('vs ', 'vs<br>')}</h3><div class="mrow">${g.items.map(i =>
    `<button data-v="${i.v}" aria-label="${i.t}" ${i.on ? 'aria-current="true" autofocus' : ''}>${short(i)}</button>`).join('')}</div></section>`).join(''), choose);
}
/* 覚え方から来たなぞりでは、別の局面に移ったらその局面の覚え方から始める */
function choose(key) {
  if (S.mode === 'trace' && S.fromLearn && key !== S.key) S.mode = 'learn';
  S.key = key; S.sel = -1; S.step = 0; if (S.mode === 'trace') freshTrace(); render();
}
function move(d) { const ks = menuGroups().flatMap(g => g.items.map(i => i.v)); choose(ks[(ks.indexOf(S.key) + d + ks.length) % ks.length]); }

/* ---------- 早見表 ---------- */
const sizesHTML = () => SIZES.map(t => `<table><caption>${t.t}</caption>${t.rows.map(r => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td></tr>`).join('')}</table>`).join('');
function viewTable() {
  const key = S.key;
  if (key === 'sizes') {
    main.innerHTML = headHTML() + `<section class="panel sizes">${sizesHTML()}</section>` + bar(btn('sizequiz', 'サイズの問題', 'main'));
    return;
  }
  const d = DATA[key] || '', ov = SITS[key].overlay;
  main.innerHTML = headHTML() + `<section class="panel enter">${seats(key)}<div class="line legend">${ov
    ? chip('p1', 'UTG') + chip('p2', 'HJ') + chip('p3', 'CO') + chip('p4', 'BTN・SB') + chip('F', 'フォールド')
    : chip('R', raiseName(key)) + (hasCall(key) ? chip('C', 'コール') : '') + chip('F', 'フォールド') + (/[STUDEGHJK]/.test(d) ? chip('F', 'ミックス', 'R') : '')}</div>
    <div class="gridbox">${gridHTML('deal')}</div><div class="info" aria-live="polite"></div></section>` + bar(btn('learn', '覚え方') + btn('trace', 'なぞる', 'main') + btn('quiz', '問題'));
  const grid = $('.grid', main), cells = [...grid.children], info = $('.info', main);
  cells.forEach((el, i) => paintCell(el, key, i));
  const show = i => {
    S.sel = i; cells.forEach((c, n) => c.classList.toggle('sel', n === i));
    if (i < 0) { info.innerHTML = tipsHTML(key); return; }
    const [a, b] = answerOf(key, i);
    info.innerHTML = `<div class="ans"><b>${NAMES[i]}</b><p><strong>${a}</strong>${b}</p></div>`;
  };
  const press = i => show(i === S.sel ? -1 : i);
  grid.addEventListener('click', e => { const c = e.target.closest('.c'); if (c) press(+c.dataset.i); });
  arrows(grid, press);
  show(S.sel);
}

/* ---------- 覚え方：早見表と同じ表の上に、線と手を順に足していく ---------- */
const planOf = key => { const L = lessonOf(key), steps = L ? L.steps(key) : []; return steps.map((s, n) => ({ L, steps, n, s })); };
function viewLearn() {
  if (!planOf(S.key).length) S.key = 'open_UTG';
  const key = S.key, plan = planOf(key), end = plan.length - 1, raise = raiseName(key);
  S.step = Math.min(S.step, end);
  main.innerHTML = headHTML() + `<section class="panel">${seats(key)}<div class="line"></div><div class="gridbox">${gridHTML('learn')}<svg class="lines" viewBox="0 0 13 13" preserveAspectRatio="none" aria-hidden="true"></svg></div><div class="info" aria-live="polite"></div></section>` + bar('');
  const cells = [...$('.grid', main).children], info = $('.info', main), foot = $('.bar', main);
  $('.grid', main).setAttribute('aria-label', 'ハンドの表。説明中のハンドに色が付きます'); still(cells);
  const upto = (steps, n) => { const t = {}; steps.slice(0, n + 1).forEach(s => (s.add || []).forEach(([c, list]) => list.forEach(i => { t[i] = c; }))); return t; };
  const text = ({ L, s, steps, n }) => {
    if (s.real) {
      const { held, diff, near } = lessonDiff(L, key), d = diff.length;
      return `<p>${L.full ? `この型で${held}ハンド中${held - d - near}が正解${near ? `、${near}が惜しい` : ''}。${d ? `例外は★の${d}ハンド。` : ''}` : d ? `例外は★の${d}ハンド。` : '例外なし。'}${s.p || ''}</p>`;
    }
    const used = new Set(Object.values(upto(steps, n)));
    const mix = [...used].filter(c => /^[RCF]{2}$/.test(c));
    const k = mix.length > 1 ? chip('R', raise) + chip('C', 'コール') + chip('F', 'フォールド') + chip('F', 'ミックス', 'R')
      : (used.has('p2') ? chip('p2', `${raise}（ミックス）`) : '') + (used.has('CR') ? chip('C', `コール＋${raise}`, 'R') : '') + (used.has('CF') ? chip('C', 'コール＋フォールド', 'F') : '') + (used.has('RF') ? chip('R', `${raise}＋フォールド`, 'F') : '');
    return `<p>${s.p}</p>${k ? `<div class="legend">${k}</div>` : ''}`;
  };
  /* 説明の長さが変わっても表の大きさが動かないよう、一番長い説明の高さを先に取っておく */
  const fit = () => { info.style.minHeight = ''; let h = 0; plan.forEach(p => { if (!p.s.real) { info.innerHTML = text(p); h = Math.max(h, info.scrollHeight); } }); info.style.minHeight = h + 'px'; };
  function draw() {
    const p = plan[S.step], { L, s, steps, n } = p, now = upto(steps, n), old = upto(steps, n - 1), ring = new Set(s.ring || []), diff = s.real ? new Set(lessonDiff(L, key).diff) : null;
    let k = 0;
    cells.forEach((el, i) => {
      if (s.real || !actsOf(key, i)) { paintCell(el, key, i); if (diff?.has(i)) el.classList.add('any'); return; }
      const c = now[i], fresh = c && c !== old[i], base = !c ? 'F' : c === 'p2' ? c : c[0];
      el.className = `c ${base}${fresh ? ' pop' : c && !ring.has(i) ? ' old' : ''}${ring.has(i) ? ' sel' : ''}`;
      el.textContent = NAMES[i];
      if (c && c !== 'p2' && c[1]) tri(el, c[1], { [c[1]]: 25 });
      if (fresh) el.style.setProperty('--k', k++);
    });
    $('.lines', main).classList.toggle('dim', !!s.real);
    $('.lines', main).innerHTML = steps.slice(0, n + 1).flatMap((x, m) => (x.line || []).map(d => `<g class="${m === n ? 'now' : ''}"><path d="${d}" pathLength="1"/><path d="${d}" pathLength="1"/></g>`)).join('');
    $('.line', main).innerHTML = `<span class="step">${S.step + 1}/${end + 1}</span><h3>${s.real ? '実際の表と比べる' : s.h}</h3>`;
    info.innerHTML = text(p);
    const had = foot.contains(document.activeElement);
    foot.innerHTML = BACK + `<button class="btn" data-a="back" ${S.step ? '' : 'disabled'}>戻る</button>` + (S.step < end ? btn('fwd', '次へ', 'main') : btn('trace', 'なぞる', 'main'));
    if (had && byKey) $('.main', foot).focus({ preventScroll: true });
  }
  const step = d => { const n = Math.max(0, Math.min(end, S.step + d)); if (n !== S.step) { S.step = n; draw(); } };
  acts = { fwd: () => step(1), back: () => step(-1), swipe: step, resize: () => { fit(); info.innerHTML = text(plan[S.step]); } };
  $('.panel', main).onclick = () => step(1);
  main.onkeydown = e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); };
  fit(); draw();
}

/* ---------- なぞり ---------- */
/* must=塗らないとまちがい / lean=塗らないと惜しい / any=どちらでも正解 / light=塗ると惜しい / no=塗るとまちがい / out=対象外 */
function judge(key, step, i) {
  const a = actsOf(key, i), f = FREQ[key][i]; if (!a) return 'out';
  /* 2つ目では、1つ目で降りてよい手は塗っても塗らなくても正解 */
  if (step === 2 && a[0] === 'F') return f.R ? 'any' : 'no';
  const [x, y] = step === 1 ? [f.R + f.C, f.F] : [f.R, f.C];
  return !y ? 'must' : !x ? 'no' : Math.abs(x - y) <= CLOSE ? 'any' : x > y ? 'lean' : 'light';
}
/* 終わった局面を開き直したら、まっさらから始める */
function freshTrace() { const st = S.trace[S.key]; if (st && st.done[hasCall(S.key) ? 2 : 1]) delete S.trace[S.key]; }
function viewTrace() {
  if (S.key === 'sizes' || SITS[S.key].overlay) S.key = 'open_UTG';
  const key = S.key, two = hasCall(key);
  const st = S.trace[key] ||= { step: 1, paint: { 1: new Set(), 2: new Set() }, done: { 1: false, 2: false }, undo: [] };
  main.innerHTML = headHTML() + `<section class="panel enter">${seats(key)}<div class="line" aria-live="polite"></div><div class="gridbox draw">${gridHTML('paint deal')}<canvas></canvas><div class="bubble" aria-hidden="true" hidden></div></div><div class="info"></div></section>` + bar('');
  const grid = $('.grid', main), cells = [...grid.children], line = $('.line', main), info = $('.info', main), foot = $('.bar', main), box = $('.gridbox', main), bub = $('.bubble', main), tr = FX.trail($('canvas', main));
  let brush = null, last = -1, from = null, pid = null, tips = false;
  const paint = () => st.paint[st.step];
  const color = () => two && st.step === 1 ? 'C' : 'R';
  const markOf = (j, h) => j === 'any' ? 'any' : h ? { no: 'extra', light: 'near' }[j] : { must: 'miss', lean: 'near' }[j];
  const wrong = () => { const w = { miss: 0, extra: 0, near: 0 }; cells.forEach((_, i) => { const m = markOf(judge(key, st.step, i), paint().has(i)); if (m in w) w[m]++; }); return { ...w, n: w.miss + w.extra }; };

  function cell(i) {
    const el = cells[i], j = judge(key, st.step, i), h = paint().has(i), locked = st.step === 2 && judge(key, 1, i) === 'no';
    const base = st.step === 2 && !locked && j !== 'out' ? 'C' : 'F', m = st.done[st.step] && markOf(j, h);
    let cls = h ? color() : base, mix = '';
    if (j === 'out') cls = 'out';
    else if (m === 'miss' || m === 'extra') cls = m;
    /* 答え合わせのあと、混ざる手は実際の頻度で見せる */
    else if (st.done[st.step] && (j === 'lean' || j === 'light')) { [cls, mix] = j === 'lean' ? [color(), base] : [base, color()]; if (m) cls += ' near'; }
    else if (m) cls += ' any';
    if (locked) cls += ' lock';
    el.className = 'c ' + cls; el.setAttribute('aria-pressed', h);
    if (mix) { const f = FREQ[key][i], [x, y] = st.step === 1 ? [f.R + f.C, f.F] : [f.R, f.C]; tri(el, mix, { [mix]: Math.min(x, y) / (x + y) * 100 }); }
  }
  function chrome(note) {
    const d = st.done[st.step], w = wrong(), n = w.n, more = two && st.step === 1;
    line.innerHTML = (d ? (n ? `<b class="bad">ミス ${n}</b><small>忘れ${w.miss}・塗りすぎ${w.extra}${w.near ? `・惜しい${w.near}` : ''}</small>` : w.near ? `<b class="bad">惜しい ${w.near}</b><small>ミスなし</small>` : '<b class="ok">全部正解！</b>')
      : (two ? `<span class="step">${st.step}/2</span>` : '') + (more ? '<em class="ec">継続レンジ</em>を塗る' : `<em class="er">${raiseName(key)}レンジ</em>を塗る`))
      + `<button class="hint" data-a="tips" aria-expanded="${tips}">コツ</button>`;
    info.innerHTML = tips ? tipsHTML(key) : note ? `<p class="bad">${note}</p>`
      : d && (n || w.near) ? `<div class="legend">${(n ? chip('miss', '塗り忘れ') + chip('extra', '塗りすぎ') : '') + (w.near ? chip('F near', '惜しい') : '') + chip(color() + ' any', 'どちらでも正解')}</div>` : d ? '<p></p>' : '<p>もう一度なぞると消える</p>';
    foot.innerHTML = BACK + (d ? (st.step === 2 ? btn('reset', '<small>やり直す</small>継続から', 'redo') + btn('redo2', `<small>やり直す</small>${raiseName(key)}だけ`, 'redo') : btn('reset', 'やり直す')) + (more ? btn('go2', `次へ：${raiseName(key)}`, 'main') : btn('nextkey', '次の局面', 'main'))
      : btn('undo', '1つ戻す') + btn('clear', '消す') + btn('check', '答え合わせ', 'main'));
  }
  const all = () => { cells.forEach((_, i) => cell(i)); chrome(); };
  /* 1つ目が全部正解なら、見直す所がないので自動で2つ目へ */
  const perfect = () => { FX.splash('ok', '全部正解!'); if (two && st.step === 1) auto = setTimeout(acts.go2, 1100); };
  function put(i) {
    const j = judge(key, st.step, i); if (i === last || j === 'out' || (st.step === 2 && judge(key, 1, i) === 'no')) return; last = i;
    const s = paint(); if (brush === null) { brush = !s.has(i); st.undo.push(new Set(s)); }
    if (brush === s.has(i)) return;
    brush ? s.add(i) : s.delete(i); cell(i);
    cells[i].classList.add('pop');
    if (st.done[st.step]) { chrome(); const w = wrong(); if (!(w.n + w.near)) perfect(); }
  }
  const end = () => { brush = null; last = -1; from = null; };
  const at = e => { const c = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.c'); return c && c.parentNode === grid ? +c.dataset.i : -1; };
  /* 指で隠れるマスの名前を、指の少し上に出す */
  function bubble(e) {
    const i = at(e); if (e.pointerType === 'mouse' || i < 0) { bub.hidden = true; return; }
    const b = box.getBoundingClientRect(); bub.hidden = false; bub.textContent = NAMES[i]; bub.className = 'bubble ' + (paint().has(i) ? color() : 'F');
    bub.style.left = Math.min(b.width - 44, Math.max(44, e.clientX - b.left)) + 'px'; bub.style.top = e.clientY - b.top - 36 + 'px';
  }
  /* 表の上では、画面のスクロール・拡大・「戻る」のスワイプを止める */
  ['touchstart', 'touchmove'].forEach(t => box.addEventListener(t, e => { if (e.cancelable) e.preventDefault(); }, { passive: false }));
  box.addEventListener('pointerdown', e => {
    if (e.button || !e.isPrimary) return;
    grid.classList.remove('deal'); end(); clearTimeout(auto); pid = e.pointerId; box.setPointerCapture(pid);
    const i = at(e); if (i >= 0) put(i);
    from = { clientX: e.clientX, clientY: e.clientY }; tr.add(e, '#fff'); bubble(e);
  });
  box.addEventListener('pointermove', e => {
    if (e.pointerId !== pid) return;
    /* 速く動かしてもマスが飛ばないよう、前の点との間を6pxごとに埋める */
    (e.getCoalescedEvents?.() || []).concat(e).forEach(p => {
      const dx = p.clientX - from.clientX, dy = p.clientY - from.clientY, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 6));
      for (let k = 1; k <= n; k++) { const i = at({ clientX: from.clientX + dx * k / n, clientY: from.clientY + dy * k / n }); if (i >= 0) put(i); }
      from = { clientX: p.clientX, clientY: p.clientY };
    });
    tr.add(e, '#fff'); bubble(e);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => box.addEventListener(t, e => { if (e.pointerId === pid) { pid = null; bub.hidden = true; end(); } }));
  arrows(grid, i => { grid.classList.remove('deal'); end(); put(i); end(); });
  acts = {
    check() {
      if (!paint().size) { chrome('まだ塗っていない'); return; }
      grid.classList.remove('deal'); st.done[st.step] = true; all(); const w = wrong();
      w.n ? FX.splash('ng', `ミス${w.n}`) : w.near ? FX.splash('near', `惜しい${w.near}`) : perfect();
    },
    undo() { grid.classList.remove('deal'); const p = st.undo.pop(); if (p) st.paint[st.step] = p; all(); },
    clear() { grid.classList.remove('deal'); if (paint().size) st.undo.push(new Set(paint())); paint().clear(); all(); },
    reset() { delete S.trace[key]; render(); },
    redo2() { st.paint[2] = new Set(); st.done[2] = false; st.undo = []; grid.classList.add('deal'); all(); },
    go2() { clearTimeout(auto); if (st.step === 2) return; st.step = 2; st.undo = []; grid.classList.add('deal'); all(); },
    tips() { tips = !tips; chrome(); }
  };
  all();
}

/* ---------- 問題を作る ---------- */
const pickOne = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };
/* 同じ種類（ペア・スーテッド・オフスート）で、数字が1つ違いの手 */
function near(i) {
  const r = Math.floor(i / 13), c = i % 13, t = Math.sign(c - r);
  return (t ? [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1]] : [[1, 1], [-1, -1]]).map(([a, b]) => [r + a, c + b])
    .filter(([a, b]) => a >= 0 && b >= 0 && a < 13 && b < 13 && Math.sign(b - a) === t).map(([a, b]) => a * 13 + b);
}
/* 当たり前の手は出さない：答えが変わる境目にある手だけ。どれを選んでも正解になる手も外す */
function askable(key) {
  const n = hasCall(key) ? 3 : 2;
  return NAMES.map((_, i) => i).filter(i => { const a = actsOf(key, i); return a && [...a].filter(x => grade(key, i, x) === 'ok').length < n && near(i).some(j => { const b = actsOf(key, j); return b && b[0] !== a[0]; }); });
}
const ASK = Object.fromEntries(KEYS.map(k => [k, askable(k)]));

function qHand(keys) {
  const key = pickOne(keys), pool = ASK[key], want = pickOne([...new Set(pool.map(i => actsOf(key, i)[0]))]);
  const i = pickOne(pool.filter(x => actsOf(key, x)[0] === want)), a = actsOf(key, i), o = hasCall(key) ? ['R', 'C', 'F'] : ['R', 'F'];
  const at = g => o.map((x, n) => grade(key, i, x) === g ? n : -1).filter(n => n >= 0);
  return { id: key + i, key, hand: i, q: 'アクションは？', o: o.map(x => actName(key, x)), cls: o, ok: at('ok'), near: at('near'), best: o.indexOf(a[0]),
    label: `${SITS[key].title}、${NAMES[i]}`, ans: `${NAMES[i]}は${a.length > 1 ? mixText(key, i) : actName(key, a)}`, tip: pickOne(SITS[key].tips) };
}
/* 「Kxsはどこまでオープン？」 上から見て、はっきり切れる所だけを問題にする */
const EDGES = [];
KEYS.filter(k => /^(open|bb)_/.test(k)).forEach(key => {
  for (const t of ['s', 'o']) for (let h = 0; h < 9; h++) {
    const seq = []; for (let k = h + 1; k < 13; k++) seq.push(t === 's' ? h * 13 + k : k * 13 + h);
    let e = -1; while (e + 1 < seq.length && actsOf(key, seq[e + 1])[0] !== 'F') e++;
    if (e < 0 || e + 1 >= seq.length || actsOf(key, seq[e]).includes('F') || actsOf(key, seq[e + 1]) !== 'F') continue;
    EDGES.push({ key, seq, e, h, t, rest: seq.slice(e + 2).filter(i => actsOf(key, i)[0] !== 'F') });
  }
});
function qEdge(keys) {
  const pool = EDGES.filter(x => keys.includes(x.key)); if (!pool.length) return null;
  const x = pickOne(pool), lo = Math.max(0, Math.min(x.seq.length - 4, x.e - Math.floor(Math.random() * 3)));
  const from = Math.min(lo, x.e), o = x.seq.slice(from, from + 4), kind = RANK[x.h] + 'x' + x.t, verb = x.key.startsWith('bb') ? 'ディフェンス' : 'オープン';
  if (o.length < 3) return null;
  return { id: 'e' + x.key + x.h + x.t, key: x.key, hand: x.seq[x.e], q: `${kind}は|どこまで${verb}？`, o: o.map(i => NAMES[i] + '+'), ok: [o.indexOf(x.seq[x.e])], best: o.indexOf(x.seq[x.e]),
    label: `${SITS[x.key].title}、${kind}の下限`, ans: `${NAMES[x.seq[x.e]]}+${x.rest.length ? `。ほかに${x.rest.map(i => NAMES[i]).join('・')}も入る` : ''}`, tip: pickOne(SITS[x.key].tips) };
}
const SEATQ = NAMES.map((_, i) => i).filter(i => {
  const f = firstSeat(i), k = f < 0 ? 4 : f;
  if (k < 4 && actsOf(OPEN[k], i) !== 'R') return false; if (k > 0 && actsOf(OPEN[k - 1], i) !== 'F') return false;
  return near(i).some(j => firstSeat(j) !== f);
});
function qSeat() {
  const by = {}; SEATQ.forEach(i => (by[firstSeat(i)] ||= []).push(i));
  const i = pickOne(by[pickOne(Object.keys(by))]), f = firstSeat(i), o = ['UTG', 'HJ', 'CO', 'BTN', 'フォールド'];
  return { id: 's' + i, key: 'open_ALL', hand: i, q: 'どのポジションから|オープン？', o, ok: [f < 0 ? 4 : f], best: f < 0 ? 4 : f, label: `${NAMES[i]}のオープン`, ans: f < 0 ? `${NAMES[i]}はBTNでもフォールド` : f === 0 ? `${NAMES[i]}は全ポジションでオープン` : `${NAMES[i]}は${o[f]}からオープン`, tip: pickOne(groupOf('open_ALL').tips) };
}
function qSize() { const n = Math.floor(Math.random() * SIZE_Q.length), x = SIZE_Q[n]; return { id: 'z' + n, q: x.q, o: x.o, ok: [x.a], best: x.a, label: x.q.replace('|', ''), ans: x.o[x.a] }; }

/* range：'all'＝全部 / 局面のまとまり / 局面1つ / 'size'＝サイズだけ */
function makeSet(range = 'all') {
  const keys = range === 'all' ? KEYS : KEYS.filter(k => k === range || SITS[k].g === range), has = g => keys.some(k => SITS[k].g === g), bag = [];
  if (keys.length) bag.push(...Array(6).fill(() => qHand(keys)));
  if (has('open') || has('bb')) bag.push(...Array(2).fill(() => qEdge(keys)));
  if (range === 'all' || range === 'open') bag.push(...Array(2).fill(qSeat));
  if (range === 'all' || range === 'size') bag.push(qSize);
  const out = [], seen = new Set();
  for (let t = 0; bag.length && out.length < 10 && t < 400; t++) { const q = pickOne(bag)(); if (q && !seen.has(q.id)) { seen.add(q.id); out.push(q); } }
  return shuffle(out);
}

/* ---------- 問題の画面 ---------- */
const rangeName = r => r === 'all' ? '全部' : r === 'size' ? 'サイズ' : SITS[r] ? SITS[r].nav : GROUPS.find(g => g.id === r).name;
/* 押したらすぐ1問目。途中で表を見に行ったときは、続きから */
function startQuiz(range) {
  const Q = S.quiz;
  if (range || Q.view !== 'play' || !Q.log.length) begin(makeSet(range || Q.range), range || Q.range);
  else go('quiz');
}
function begin(set, range) { Object.assign(S.quiz, { view: 'play', cur: range, set, n: 0, log: [] }); go('quiz', true); }
/* 範囲は1つ押すだけ。押すとその範囲で始まる */
function openRange() {
  const Q = S.quiz, key = DATA[S.key] ? S.key : null, one = (v, t) => `<button data-v="${v}" ${v === Q.cur ? 'aria-current="true" autofocus' : ''}>${t}</button>`;
  const sec = (n, name, rows) => `<section class="m-range" style="--k:${n}"><h3>${name}</h3><div class="mrow">${rows}</div></section>`;
  openSheet('出題範囲', sec(0, 'まとめて', one('all', '全部')) + sec(1, 'しぼる', GROUPS.map(g => one(g.id, g.name)).join('') + one('size', 'サイズ')) + (key ? sec(2, '見ていた表', one(key, `${groupOf(key).name}<br>${SITS[key].nav}`)) : ''),
    v => { S.quiz.range = v; begin(makeSet(v), v); });
}
function viewQuiz() { S.quiz.view === 'end' ? quizEnd() : quizPlay(); }
const quizHead = () => { const Q = S.quiz; return `<div class="head">${BACK}<div class="prog"><p><b>${Math.min(Q.n + 1, Q.set.length)}</b>/${Q.set.length}</p><div class="dots" aria-hidden="true">${Q.set.map((_, i) => `<i class="${i < Q.log.length ? Q.log[i] : i === Q.n ? 'now' : ''}"></i>`).join('')}</div></div><button class="btn rng" data-a="range" aria-haspopup="dialog" aria-label="出題範囲を変える。今は${rangeName(Q.cur)}"><span>${rangeName(Q.cur).replace(/^(SB|BB) (?=[コス])/, '$1<br>')}</span><i></i></button></div>`; };
function cardsHTML(i) {
  const n = NAMES[i], suited = n[2] === 's', su = shuffle(['♠', '♥', '♣', '♦']), a = su[0], b = suited ? a : su[1];
  const one = (r, s) => `<div class="card ${'♥♦'.includes(s) ? 'red' : ''}">${r}<span>${s}&#xFE0E;</span></div>`;
  return `<div class="cards" role="img" aria-label="手札 ${n}">${one(n[0], a)}${one(n[1], b)}<div class="hand">${n}<small>${suited ? 'スーテッド' : n[2] ? 'オフスート' : 'ポケット'}</small></div></div>`;
}
function quizPlay() {
  const Q = S.quiz, q = Q.set[Q.n], sit = q.key && !SITS[q.key].overlay;
  /* 答えたあとに表を見に行って戻ったときは、次の問題から */
  if (Q.log.length > Q.n) { if (Q.n + 1 < Q.set.length) Q.n++; else Q.view = 'end'; return viewQuiz(); }
  main.innerHTML = quizHead() + `<section class="panel ask-p enter">${sit ? seats(q.key) : ''}<div class="qbody ${q.cls || q.id[0] === 's' ? '' : 'big'}">${sit ? `<p class="sit" aria-hidden="true">${SITS[q.key].title}</p>` : ''}${q.cls || q.id[0] === 's' ? cardsHTML(q.hand) : ''}<h2 class="q">${q.q.split(/(?<=、)|\|/).map(x => `<span>${x}</span>`).join('')}</h2></div></section>`
    + `<div class="bar opts ${q.o.length > 3 ? 'many' : ''}">${q.o.map((t, i) => `<button data-n="${i}" data-k="${i + 1}" class="btn ${q.cls ? q.cls[i] : ''}">${t}</button>`).join('')}</div>`;
  $('.opts', main).onclick = e => { const b = e.target.closest('[data-n]'); if (b) answer(+b.dataset.n); };
}
function answer(n) {
  const Q = S.quiz, q = Q.set[Q.n]; if (Q.log.length > Q.n) return;
  const res = q.ok.includes(n) ? 'ok' : q.near?.includes(n) ? 'near' : 'ng', ok = res === 'ok', last = Q.n + 1 === Q.set.length, t0 = performance.now(); Q.log.push(res);
  /* 迷いなく正解なら読むことがないので、自動で次へ。まちがいと、混ざる手のときは止まる */
  const quick = ok && q.ok.length === 1 && !q.near?.length;
  $$('.dots i', main)[Q.n].className = res;
  const p = $('.panel', main), body = $('.qbody', main);
  p.classList.remove('enter', 'ask-p'); p.classList.add('told');
  body.outerHTML = `<div class="info" aria-live="polite"><p class="res ${res}">${{ ok: '正解！', near: '惜しい！', ng: 'ちがう！' }[res]}</p><p>${q.ans}。${ok ? '' : `<small>（選んだのは「${q.o[n]}」）</small>`}</p>${q.tip ? `<p class="t">${q.tip}</p>` : ''}</div>${q.key ? `<div class="gridbox">${gridHTML('focus')}</div>` : `<div class="sizes">${sizesHTML()}</div>`}`;
  if (q.key) { const cells = $$('.c', main); cells.forEach((el, i) => { paintCell(el, q.key, i); if (i === q.hand) el.classList.add('sel'); }); still(cells); }
  $('.opts', main).outerHTML = bar(btn('q-next', last ? '結果を見る' : '次へ', 'main' + (quick ? ' auto' : '')));
  FX.splash(res, { ok: '正解!', near: '惜しい!', ng: 'ちがう!' }[res]);
  const next = () => { clearTimeout(auto); if (last) { Q.view = 'end'; FX.wipe(render); } else { Q.n++; render(); } };
  /* 答えの連打で、説明を飛ばしてしまわないようにする */
  acts = { 'q-next': () => { if (performance.now() - t0 > 350) next(); } };
  if (quick) {
    auto = setTimeout(next, 3000);
    p.onclick = () => { clearTimeout(auto); $('.auto', main)?.classList.remove('auto'); };
  }
  if (byKey) $('.main', main).focus({ preventScroll: true });
}
function quizEnd() {
  const Q = S.quiz, count = r => Q.log.filter(x => x === r).length, good = count('ok'), near = count('near'), miss = Q.set.filter((_, i) => Q.log[i] !== 'ok');
  main.innerHTML = quizHead() + `<section class="panel end enter"><p class="score" role="img" aria-label="${Q.set.length}問中${good}問正解${near ? `、惜しい${near}問` : ''}">${FX.cut(String(good))}<small>/${Q.set.length}問 正解${near ? `・惜しい${near}` : ''}</small></p>
  ${miss.length ? `<ul class="list">${miss.map((q, i) => `<li><${q.key ? `button data-m="${i}"` : 'div'}><span>${q.label}</span><b>${q.ans}</b></${q.key ? 'button' : 'div'}></li>`).join('')}</ul>` : '<p class="none">ノーミス</p>'}</section>`
    + bar(miss.length ? btn('new', '新しい10問') + btn('again', near ? `正解以外の${miss.length}問` : `まちがえた${miss.length}問`, 'main') : btn('new', '新しい10問', 'main'));
  acts = { new: () => begin(makeSet(Q.cur), Q.cur), again: () => begin(shuffle([...miss]), Q.cur) };
  /* まちがえた手を押すと、その手を選んだ状態で早見表を開く */
  $('.list', main)?.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { const q = miss[+b.dataset.m]; S.key = q.key; go('table', false, q.hand); } });
}
addEventListener('keydown', e => {
  byKey = true;
  if (S.mode !== 'quiz' || S.quiz.view !== 'play' || menu.open || e.metaKey || e.ctrlKey || e.altKey) return;
  const b = $$('.opts [data-n]', main)[+e.key - 1]; if (b) answer(+b.dataset.n);
});
addEventListener('pointerdown', () => { byKey = false; }, true);

/* ---------- 全体 ---------- */
const GLOBAL = {
  prev: () => move(-1), nextkey: () => move(1), menu: openMenu, range: openRange, table: () => go('table'), learn: () => { S.step = 0; go('learn'); },
  trace: () => { freshTrace(); go('trace'); }, quiz: () => startQuiz(), sizequiz: () => startQuiz('size')
};
function render() {
  clearTimeout(auto); acts = {}; main.onkeydown = null; main.dataset.mode = S.mode;
  ({ table: viewTable, learn: viewLearn, trace: viewTrace, quiz: viewQuiz })[S.mode]();
  document.body.classList.toggle('solo', S.mode === 'quiz'); if (S.mode !== 'quiz') drawSide();
  const st = history.state || {};
  history.replaceState({ base: S.mode === 'table', pushed: !!st.pushed }, '', '#' + S.mode + (S.mode === 'quiz' ? '' : '/' + S.key));
  try { localStorage.setItem('preflop', JSON.stringify({ key: S.key, range: S.quiz.range })); } catch (e) {}
  if (S.stale && S.mode === 'table') { S.stale = false; location.reload(); }
}
/* 早見表から先へ進むときだけ履歴を足す。スマホの「戻る」操作でも、必ず早見表に戻れる */
function go(mode, wipe = mode !== 'learn' && mode !== 'table', sel = -1) {
  const was = S.mode; S.sel = sel;
  if (mode === 'trace') S.fromLearn = was === 'learn';
  if (mode === 'table' && history.state?.pushed) { history.back(); return; }
  if (was === 'table' && mode !== 'table') history.pushState({ pushed: true }, '');
  S.mode = mode; wipe ? FX.wipe(render) : render();
}
function readHash() {
  const p = location.hash.slice(1).split('/'), k = p[p.length - 1];
  if (SITS[k] || k === 'sizes') S.key = k;
  if (['table', 'learn', 'trace', 'quiz'].includes(p[0])) S.mode = p[0];
  if (S.key === 'sizes' && S.mode !== 'quiz') S.mode = 'table';
  if (S.mode === 'quiz' && !S.quiz.set.length) Object.assign(S.quiz, { set: makeSet(S.quiz.range), cur: S.quiz.range });
}
addEventListener('popstate', e => { if (menu.open) menu.close(); if (e.state?.base) S.mode = 'table'; else { S.sel = -1; readHash(); } render(); });
main.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; e.stopPropagation(); (acts[b.dataset.a] || GLOBAL[b.dataset.a])?.(); });
side.addEventListener('click', e => { const k = e.target.dataset.key; if (k) choose(k); });
/* 横に払う：早見表では前後の局面、覚え方では前後の手順へ */
let sx = 0, sy = 0, ok1 = false;
main.addEventListener('touchstart', e => { ok1 = e.touches.length === 1 && !!e.target.closest('.panel') && (S.mode === 'table' || S.mode === 'learn'); sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
main.addEventListener('touchend', e => {
  const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; if (!ok1 || Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
  ok1 = false; (acts.swipe || move)(dx < 0 ? 1 : -1);
}, { passive: true });
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => acts.resize?.(), 120); });

try { const o = JSON.parse(localStorage.getItem('preflop') || '{}'); if (SITS[o.key] || o.key === 'sizes') S.key = o.key; if (o.range && (o.range === 'all' || o.range === 'size' || SITS[o.range] || GROUPS.some(g => g.id === o.range))) S.quiz.range = o.range; } catch (e) {}
readHash();
render();

// ホーム画面に入れたとき、オフラインでも開けて、公開ページの更新を自動で取り込む（中身は sw.js）
if (navigator.serviceWorker) {
  const sw = navigator.serviceWorker;
  let mine = document.documentElement.dataset.v, left = 0;
  const sendFonts = r => r.active?.postMessage({ fonts: performance.getEntriesByType('resource').map(x => x.name).filter(n => /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(n)) });
  // 新しい版があれば読み直す。なぞりや問題の途中なら早見表に戻るまで待つ。30分以上離れていたら待たない
  const check = async (pull, away = 0) => {
    const r = await sw.ready, ch = new MessageChannel();
    ch.port1.onmessage = e => {
      mine ||= e.data;
      if (!e.data || e.data === mine) return;
      if (S.mode === 'table' || away > 18e5) location.reload(); else S.stale = true;
    };
    r.active?.postMessage({ check: true, pull }, [ch.port2]);
  };
  sw.register('sw.js').then(() => sw.ready).then(r => { sendFonts(r); setTimeout(sendFonts, 5000, r); return check(false); }).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (document.hidden) left = Date.now(); else check(true, left && Date.now() - left); });
  addEventListener('online', () => check(true));
}
