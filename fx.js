/* 演出。どれも操作を止めない（pointer-events なし・自動で消える） */
const FX = (() => {
  const stage = document.getElementById('stage');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let on = !calm.matches;

  const rnd = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const seedOf = (t) => [...t].reduce((h, c) => (h * 33 ^ c.charCodeAt(0)) >>> 0, 5381);

  /* 切り抜き文字。1文字ずつ紙の色・書体・傾きを変える */
  function cut(text, opt = {}) {
    const r = rnd(seedOf(text) + (opt.seed || 0));
    let last = -1;
    return [...text].map((ch, i) => {
      let k = Math.floor(r() * 4); if (k === last) k = (k + 1) % 4; last = k;
      const f = Math.floor(r() * 3), rot = (r() * 14 - 7).toFixed(1), sc = (0.9 + r() * 0.3).toFixed(2);
      const j = () => (r() * 11).toFixed(0), q = () => (100 - r() * 11).toFixed(0);
      const poly = `polygon(${j()}% ${j()}%,${q()}% ${j()}%,${q()}% ${q()}%,${j()}% ${q()}%)`;
      return `<span class="cut k${k} f${f}" aria-hidden="true" style="--r:${rot}deg;--s:${sc};--i:${i}"><span style="clip-path:${poly}"><b style="clip-path:${poly}">${ch}</b></span></span>`;
    }).join('');
  }

  function star(n, inner, seed) {
    const r = rnd(seed), p = [];
    for (let i = 0; i < n * 2; i++) {
      const a = Math.PI * i / n, d = i % 2 ? inner * (0.8 + r() * 0.4) : 50 * (0.72 + r() * 0.28);
      p.push(`${(50 + d * Math.sin(a)).toFixed(1)}% ${(50 - d * Math.cos(a)).toFixed(1)}%`);
    }
    return `polygon(${p.join(',')})`;
  }

  /* 画面の切り替え：斜めの板が3枚走り抜ける */
  let wiping = false;
  function wipe(swap) {
    if (!on || wiping) { swap(); return; }
    wiping = true;
    const el = document.createElement('div'); el.className = 'wipe';
    el.innerHTML = '<i></i><i></i><i></i>'; stage.append(el);
    const a = [...el.children].map((b, i) => b.animate(
      [{ transform: 'translateX(-135%) skewX(-18deg)' }, { transform: 'translateX(0) skewX(-18deg)', offset: .45 }, { transform: 'translateX(0) skewX(-18deg)', offset: .55 }, { transform: 'translateX(135%) skewX(-18deg)' }],
      { duration: 460, delay: i * 55, easing: 'cubic-bezier(.6,.05,.3,1)', fill: 'both' }));
    setTimeout(swap, 290);
    const done = () => { el.remove(); wiping = false; };
    a[2].finished.then(done, done); setTimeout(done, 1000); /* 裏のタブなどで動きが止まっても、板を残さない */
  }

  /* 判定の一撃 */
  function splash(kind, text) {
    if (!on) return;
    stage.querySelectorAll('.splash').forEach(e => e.remove());
    const el = document.createElement('div'); el.className = 'splash ' + kind;
    el.innerHTML = `<div class="burst" style="clip-path:${star(15, 25, 7 + text.length)}"></div><div class="burst b2" style="clip-path:${star(13, 24, 31)}"></div><div class="band"></div><div class="word">${cut(text)}</div>`;
    stage.append(el);
    setTimeout(() => el.remove(), 950);
  }

  /* なぞった跡：刃物の切り跡のような線 */
  function trail(canvas) {
    const x = canvas.getContext('2d'); let pts = [], raf = 0, color = '#fff';
    const size = () => { const b = canvas.getBoundingClientRect(), d = devicePixelRatio || 1; canvas.width = b.width * d; canvas.height = b.height * d; x.setTransform(d, 0, 0, d, 0, 0); };
    function draw(now) {
      x.clearRect(0, 0, canvas.width, canvas.height);
      pts = pts.filter(p => now - p.t < 260);
      if (pts.length > 1) {
        const L = [], Rr = [];
        for (let i = 0; i < pts.length; i++) {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
          const dx = b.x - a.x, dy = b.y - a.y, m = Math.hypot(dx, dy) || 1, w = 9 * (i / (pts.length - 1)) * (1 - (now - pts[i].t) / 260) * (i % 2 ? 1.25 : .7);
          L.push([pts[i].x - dy / m * w, pts[i].y + dx / m * w]); Rr.unshift([pts[i].x + dy / m * w, pts[i].y - dx / m * w]);
        }
        const path = [...L, ...Rr];
        x.beginPath(); path.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath();
        x.lineWidth = 3; x.strokeStyle = '#000'; x.stroke(); x.fillStyle = color; x.fill();
      }
      raf = pts.length ? requestAnimationFrame(draw) : 0;
    }
    return {
      add(e, c) { if (!on) return; if (!canvas.width || !pts.length) size(); const b = canvas.getBoundingClientRect(); color = c; pts.push({ x: e.clientX - b.left, y: e.clientY - b.top, t: performance.now() }); if (!raf) raf = requestAnimationFrame(draw); }
    };
  }

  /* 端末の「視差効果を減らす」に合わせて、動きを止める */
  const sync = () => { on = !calm.matches; document.documentElement.classList.toggle('calm', !on); };
  calm.addEventListener('change', sync); sync();
  return { cut, wipe, splash, trail, star, get on() { return on; } };
})();
