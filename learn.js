/* 「覚え方」の中身。考え方は Amu さんの記事に沿い、文章は自分の言葉で書いたもの。
   1ステップ = { h: 見出し, p: 説明, add: [[色, 手の一覧]], ring: 枠で囲む手, line: 表の上に引く線 }
   色：R=レイズ / C=コール / F=フォールド。2文字は「メイン＋混ぜる行動」（CR=コールがメインでレイズも混ぜる） / p2=混ぜてもよいレイズ
   線の座標は、表の左上を 0,0、1マスを 1 とする */

/* 'AXs'（Aのスーテッド全部） '88+' 'ATs+' 'K6s-K2s' '66-22' 'T9s-54s' を手の番号の一覧にする */
function H(text) {
  const at = (hi, lo, t) => t === 's' ? hi * 13 + lo : t === 'o' ? lo * 13 + hi : hi * 14;
  const p = n => [RANK.indexOf(n[0]), RANK.indexOf(n[1]), n[2] || ''];
  return text.split(' ').filter(Boolean).flatMap(w => {
    const out = [];
    if (w[1] === 'X') { const h = RANK.indexOf(w[0]); for (let l = h + 1; l < 13; l++) out.push(at(h, l, w[2])); return out; }
    const [a, b] = w.split('-'), up = a.endsWith('+'), [h, l, t] = p(up ? a.slice(0, -1) : a);
    if (up) { if (!t) for (let k = 0; k <= h; k++) out.push(at(k, k, '')); else for (let k = h + 1; k <= l; k++) out.push(at(h, k, t)); return out; }
    if (!b) return [at(h, l, t)];
    const [h2, l2] = p(b);
    if (h === h2) for (let k = l; k <= l2; k++) out.push(at(h, k, t)); else for (let k = 0; h + k <= h2; k++) out.push(at(h + k, l + k, t));
    return out;
  });
}
const names = list => list.map(i => NAMES[i]).join('・');

/* 相手がオープンする手の下限を、階段の線にする（スーテッドの側だけ） */
function openEdge(seat) {
  const last = []; for (let r = 0; r < 6; r++) { let c = r; while (c + 1 < 13 && actsOf('open_' + seat, r * 13 + c + 1)[0] === 'R') c++; last.push(c + 1); }
  return `M${last[0]} 0V1` + last.slice(1).map((x, k) => `H${x}V${k + 2}`).join('');
}

const OPEN_KEY = {
  UTG: { k: 4, behind: 5, add: 'K8s', mix: '', say: 'K8sを足す。K7s〜K5sは低頻度。' },
  HJ: { k: 5, behind: 4, add: 'K7s-K5s', say: 'KxsをK5s+まで伸ばす。' },
  CO: { k: 6, behind: 3, add: 'K6s-K2s Q6s Q5s A5o', say: 'Kxsは全部。QxsはQ5s+。A5oも低頻度で入る。' },
  BTN: { k: 7, behind: 2, add: 'K5s-K2s Q5s-Q2s J5s J4s A6o-A3o 65s 54s', say: 'Kxs・Qxsは全部。JxsはJ4s+、AxoはA3o+。65s・54sも足す。' },
  SB: { k: 8, behind: 1, add: 'K4s-K2s Q4s-Q2s J4s J3s A5o-A3o 74s 64s 54s 53s', say: 'Kxs・Qxsは全部。JxsはJ3s+、AxoはA3o+。BTNとほぼ同じ。' }
};
/* 基準のポケットの左にできる山。山の中はフォールド */
const inHill = (k, r, c) => { const t = (k + .5 - r) / 2; return t >= 0 && t <= 1 && Math.abs(c + .5 - (1 + k) / 2) <= (k - 1) / 2 * (1 - t) + 1e-9; };

const BB = {
  UTG: { top: 'QQ+ AKs AKo', topSay: 'UTGはレンジが強い。バリューはQQ+・AKだけ。',
    more: '95s 74s 63s 52s 42s 32s', moreSay: '2bbでオッズが良いので、弱いスーテッドまでコールできる。',
    low: 'K7s K5s-K3s Q8s', off: 'KQo KJo KTo', offSay: 'オフスートはKTo+。', ace: 'A4s-A2s' },
  HJ: { top: 'QQ+ AQs+ AKo', topSay: 'QQ+・AKに、AQsも入る。',
    more: '95s 74s 63s 52s 42s 32s A8o K9o', moreSay: 'HJも2bb。弱いスーテッドまで広くコールする。',
    low: 'K6s-K2s Q9s Q8s', off: 'KQo KJo A8o A7o A5o', offSay: 'オフスートはKQo・KJoと、A8o・A7o・A5o。', ace: 'A5s A4s' },
  CO: { top: 'JJ+ AQs+ AKo', topSay: 'JJ+・AQs・AKまで広がる。',
    more: '74s A8o K9o', moreSay: 'オープンが2.3bbに上がるので、ほとんど足さない。A8o・K9oが入るくらい。',
    low: 'K3s K2s Q6s-Q2s J7s J6s', conn: 'JTs T9s 87s-54s', off: 'AQo AJo A9o KQo KJo KTo QJo QTo JTo', offSay: 'CO・BTN相手なら、コールできるオフスートも3betしてよい。', ace: 'A5s A4s' },
  BTN: { top: 'TT+ AJs+ KQs AQo+', topSay: 'BTNは一番広い。TT+・AJs+・KQs・AQo+まで3bet。',
    more: 'A8o A7o A5o K9o', moreSay: 'スーテッドは足さない。かわりにA8o・A7o・A5o・K9oを足す。',
    low: 'K7s K6s K3s K2s Q8s Q7s Q4s-Q2s J7s-J4s T6s', off: 'AJo A9o A8o A5o KQo KJo KTo K9o QJo QTo JTo T9o', offSay: 'CO・BTN相手なら、コールできるオフスートも3betしてよい。', ace: 'A5s A4s' }
};

const V3 = {
  v3_UTG_HJ: { bl: 'ATs AJs KTs KJs AQo', blSay: 'ATs・AJs・KTs・KJsの4つが代表。AQoは4bet or フォールド。', call: 'AQs KQs JJ TT 99', small: '88-22 98s-54s' },
  v3_UTG_SB: { bl: 'ATs AJs KTs KJs', blSay: 'ATs・AJs・KTs・KJsの4つが代表。このスポットのAQoはフォールド。', call: 'AQs KQs JJ TT 99', small: '88-22 98s-65s' },
  v3_HJ_BTN: { bl: 'ATs AJs KTs KJs AQo', blSay: 'ATs・AJs・KTs・KJsの4つが代表。AQoは4bet or フォールド。', call: 'AQs KQs JJ TT 99', small: '88-22 98s-65s' },
  v3_CO_BTN: { bl: 'ATs KTs KJs AQo A5s', blSay: 'ATs・KTs・KJsとAQo。AJsは強いのでコールに回る。', call: 'AQs AJs KQs TT 99', small: '88-22 T9s-54s', top: 'JJ+ AKs AKo' },
  v3_CO_BB: { bl: 'ATs KTs AQo', blSay: 'IPなので4betは少なめ。ATs・KTs・AQoくらい。', call: 'AQs AJs KQs KJs JJ TT', small: '99-66 76s-54s' },
  v3_BTN_SB: { bl: 'A9s A8s Q9s QTs A5s AQo KQo', blSay: 'レンジが広いので、ブラフを1段下げる。A9s・A8s・Q9sあたり。', call: 'AJs ATs KQs KJs KTs QJs', small: '99-33 T9s 98s 76s 54s', top: 'TT+ AQs+ AKo' }
};

const V4 = {
  v4_BTN_HJ: { top: 'QQ+ AKs AKo', call: 'AQs AJs ATs KQs KJs KTs JTs JJ-22', say: '4betはサイズが小さくオッズが良い。vs 3betと同じくらい広くコールできる。ポケットは全部コール。' },
  v4_SB_CO: { top: 'JJ+ AKs AKo', call: 'AQs AJs ATs KQs KJs KTs JTs TT-66', say: '4betはサイズが小さくオッズが良い。スーテッドブロードウェイと、TT〜66をコール。' },
  v4_BB_HJ: { top: 'QQ+ AKs AKo', call: 'AQs AJs ATs JTs', soft: 'T9s-54s', say: '4betはサイズが小さくオッズが良い。強いスーテッドはコール。スーコネも低頻度でコール。' }
};

/* BTNは3局面とも同じ形。相手で変わる所だけを持つ */
const BTN = {
  vo_BTN_UTG: { h: 'vs UTGは、コール寄り', say: '線のハンドは、コールがメイン。QQ・AKo・AQsもコールをミックス。55以下とスーコネも低頻度でコール。AJo・KJoはほぼフォールド。',
    add: [['CR', 'KQs AQo'], ['RC', 'QQ AKo AQs'], ['CF', 'T9s 54s'], ['FC', '55-22 98s-65s'], ['FR', 'AJo KJo']] },
  vo_BTN_HJ: { h: 'vs HJは、3betが増える', say: 'UTGのときより3betが増えて、コールが減る。AJoも3bet。スーコネと55以下は、ほとんどフォールド。',
    add: [['CR', 'KQs'], ['RC', 'KJs QTs AJo'], ['FR', '55-22 KJo']] },
  vo_BTN_CO: { h: 'vs COは、3betがメイン', say: 'Kのスーテッド、QTs、JJ・TT、AJo・KJoも3betがメイン。コールがメインなのは、AJs・ATs・QJs・JTsとミドルポケット。44以下はフォールド。',
    add: [['RC', 'KQs KJs KTs K9s QTs TT'], ['R', 'JJ AJo KJo'], ['FC', '55'], ['F', '44-22']] }
};

const seatOf = key => key.split('_')[1];
const LESSONS = [
  { id: 'open', nav: 'オープン', title: 'オープンは、線を2本引く', g: 'open', full: true, keys: ['open_UTG', 'open_HJ', 'open_CO', 'open_BTN', 'open_SB'],
    steps(key) {
      const s = seatOf(key), o = OPEN_KEY[s], k = o.k, pair = RANK[k] + RANK[k], low = k + 5;
      const suited = [], off = [];
      for (let r = 1; r <= k + 1; r++) for (let c = r + 1; c <= k + 1; c++) suited.push(r * 13 + c);
      for (let r = 1; r <= k; r++) for (let c = 0; c < r; c++) if (!inHill(k, r, c)) off.push(r * 13 + c);
      return [
        { h: `基準のポケットは${pair}`, p: `後ろの人数＋5。${s}は${o.behind}＋5＝${o.behind + 5}で、${pair}が基準。`, add: [['R', H(pair)]], ring: H(pair) },
        { h: 'Axsとポケット', p: `Axsは全ポジションで全部。ポケットも全部入れてよい。${s === 'BTN' || s === 'SB' ? `${s}はローポケットも高頻度。` : 'ただしローポケットは、前のポジションほど低頻度。'}`, add: [['R', [...H('AXs'), ...H('22+')]]] },
        { h: '1列右に、縦の線', p: `${pair}の1つ右の列。その右端に縦の線を引く。線より左のスーテッドは全部オープン。`, add: [['R', suited]], line: [`M${k + 2} 0V${k + 1}`] },
        { h: '左に、山を1つ', p: `${pair}から左へ、山をかく。山より上のオフスートだけオープン。山の中はフォールド。`, add: [['R', off]], line: [`M1 ${k + 1}L${(1 + k) / 2} ${k - 1}L${k} ${k + 1}Z`] },
        { h: '線の外のハンドを足す', p: o.say, add: [['R', H(o.add)]] },
        { real: true }
      ];
    } },
  { id: 'btn', nav: 'BTN vs オープン', title: 'BTNは、ひな型に線をかぶせる', g: 'vo', full: true, keys: Object.keys(BTN),
    steps(key) {
      const v = BTN[key];
      return [
        { h: '土台は、3betのひな型', p: 'T以上2枚のスーテッド、Q以上2枚のオフスート、88+。BTNは、相手が誰でもこの形から始める。', add: [['R', H('ATs+ KTs+ QTs+ JTs AQo+ KQo 88+')]] },
        { h: 'ミックスを足す', p: '残りのAxs、K9s、AJo・KJo、77以下。', add: [['RF', H('A9s-A2s K9s AJo KJo 77-22')]] },
        { h: 'コールは、縦に落ちて斜め', p: 'AJs・ATsから真下へ、JJから右下へ。4betされると困るハンドをコールに回す。Axsもコールをミックス。オフスートのコールは、ほぼAQoだけ。',
          add: [['CR', H('AJs ATs KJs KTs QJs QTs JTs JJ-66')], ['RC', H('A9s-A2s AQo')]],
          line: ['M3 0V4', 'M5 0V4', 'M3 4' + [4, 5, 6, 7, 8].map(k => `H${k}V${k + 1}`).join('') + 'H9', 'M5 4V5' + [6, 7, 8, 9].map(k => `H${k}V${k}`).join('')] },
        { h: v.h, p: v.say, add: v.add.map(([c, t]) => [c, H(t)]) },
        { real: true, p: '相手が後ろほど、コールが3betに変わる。' }
      ];
    } },
  { id: '3bet', nav: '3betのひな型', title: '3betは、ひな型を1つ持つ', g: 'vo', keys: ['vo_HJ_UTG', 'vo_SB_BTN'], use: 'R',
    steps(key) {
      return [
        { h: '必ず3betするハンド', p: 'スーテッドブロードウェイ、AQo+・KQo、88+。この3つがひな型。', add: [['R', H('ATs+ KTs+ QTs+ JTs AQo+ KQo 88+')]] },
        { h: 'ミックスするハンド', p: '残りのAxs、K9s〜T9s、AJo・ATo・KJo、77以下。相手次第で足す。', add: [['p2', H('A9s-A2s K9s Q9s J9s T9s AJo ATo KJo 77-22')]] },
        { h: 'スーコネは入れない', p: '87sや76sの3betは、100bbではほとんど使わない。', ring: H('98s-54s') },
        { real: true, p: key === 'vo_HJ_UTG' ? 'vs UTGなので一番タイト。A5s・A4sは入り、A9s〜A6sは抜けやすい。99以下とAJoもフォールドが多い。' : 'vs BTNなので一番広い。Axsが増える。それでもローポケットは入らない。' }
      ];
    } },
  { id: 'bb', nav: 'BBディフェンス', title: 'BBは、上・下・間に分ける', g: 'bb', full: true, keys: ['bb_UTG', 'bb_HJ', 'bb_CO', 'bb_BTN'],
    steps(key) {
      const s = seatOf(key), b = BB[s];
      return [
        { h: '上：バリュー3bet', p: b.topSay + '強いハンドを全部3betすると、コールレンジが弱くなりすぎる。', add: [['R', H(b.top)]] },
        { h: '下：コールの下限を決める', p: '下限は、相手のポジションによらずほぼ同じ。Axs・Kxs・Qxsは全部。その下は斜めの帯にそう。オフスートはブロードウェイとA9o・T9o。',
          add: [['C', H('AXs KXs QXs J4s+ T6s+ 96s+ 85s+ 75s+ 64s+ 53s+ 43s 99-22 TT JJ A9o+ KTo+ QTo+ JTo T9o').filter(i => !H(b.top).includes(i))]] },
        { h: 'ポジションで下限を動かす', p: b.moreSay, add: [['C', H(b.more)]] },
        { h: '間：ブラフ3bet', p: `線は、${s}のオープンレンジの下限。その近くのスーテッドを低頻度で3betして、バリューとバランスを取る。`, add: [['CR', H(b.low)]], line: [openEdge(s)] },
        { h: 'ブラフの定番を足す', p: `ホイールAxsとスーコネ。${b.offSay}`, add: [['CR', [...H(b.ace), ...H(b.conn || 'JTs-54s'), ...H(b.off)].filter(i => !H(b.top).includes(i))]] },
        { real: true }
      ];
    } },
  { id: 'v3', nav: 'vs 3bet', title: 'vs 3bet も、上と間', g: 'v3', full: true, keys: Object.keys(V3),
    steps(key) {
      const v = V3[key], top = H(v.top || 'QQ+ AKs AKo'), no = list => list.filter(i => !top.includes(i));
      return [
        { h: `上：${key === 'v3_BTN_SB' ? 'TT+・AQs・AK' : key === 'v3_CO_BTN' ? 'JJ+・AK' : 'QQ+・AK'}は4bet`, p: 'バリュー4bet。コールより4betのほうが多いスポットもある。', add: [['R', top]] },
        { h: '間：ブラフ4bet', p: v.blSay, add: [['R', H(v.bl)]], ring: H(v.bl) },
        { h: 'その間を、コールで埋める', p: 'ブラフより強く、バリュー4betには足りないハンドをコールに回す。オフスートのコールはほぼない。', add: [['C', no(H(v.call))]] },
        { h: 'ローポケットは、逆になる', p: 'オープン頻度の低いローポケットほど、3betにはコールする。毎回オープンするミドルポケットは、フォールドが増える。スーコネも低頻度でコール。', add: [['CF', no(H(v.small))]] },
        ...(key === 'v3_BTN_SB' ? [] : [{ h: 'QJs・QTsはフォールド', p: 'きれいに見えるが、vs 3betではフォールドでよい。', ring: H('QJs QTs') }]),
        { real: true }
      ];
    } },
  { id: 'v4', nav: 'vs 4bet', title: 'vs 4bet は、オールインかコール', g: 'v4', full: true, keys: Object.keys(V4),
    steps(key) {
      const v = V4[key];
      return [
        { h: `${key === 'v4_SB_CO' ? 'JJ' : 'QQ'}+・AKはオールイン`, p: 'バリューの5betオールイン。', add: [['R', H(v.top)]] },
        { h: 'ブラフはA5s・A4s', p: 'AブロッカーでAA・AKのコンボが減る。ブラフはこの2つだけ。', add: [['R', H('A5s A4s')]], ring: H('A5s A4s') },
        { h: 'コールは広い', p: v.say, add: [['C', H(v.call)], ...(v.soft ? [['CF', H(v.soft)]] : [])] },
        { real: true }
      ];
    } },
  { id: 'c4', nav: 'コールド4bet', title: 'コールド4betは、プレミアムだけ', g: 'mid', full: true, keys: ['c4_SB', 'c4_BB'],
    steps(key) {
      const bb = key === 'c4_BB';
      return [
        { h: 'QQ+・AK', p: 'オープンと3betが入っているので、レンジはかなりタイト。', add: [['R', H('QQ+ AKs AKo')]] },
        { h: 'AQs・KQsを足す', p: 'Q以上のスーテッドブロードウェイ。', add: [['R', H('AQs KQs')]], ring: H('AQs KQs') },
        bb ? { h: 'BTN vs SBなら、1段広げる', p: '一番広いスポットでも、TT+、AJs・KJs、AQoを足すくらい。', add: [['R', H('JJ TT AJs KJs AQo')]] } : { h: 'AQoはフォールド', p: '強く見えるが、このスポットではフォールド。', ring: H('AQo') },
        { real: true }
      ];
    } },
  { id: 'sq', nav: 'スクイーズ', title: 'スクイーズは、左上の長方形', g: 'mid', full: true, keys: ['sq_SB', 'sq_BB'],
    steps(key) {
      const bb = key === 'sq_BB';
      return [
        { h: '左上の長方形', p: '上3段、左5列。オープンとコールに対して、この長方形でスクイーズする。', add: [['R', H('AKs-ATs KQs-KTs QJs QTs AKo AQo KQo QQ+')]], line: ['M0 0H5V3H0Z'] },
        bb ? { h: '長方形のすぐ下を足す', p: 'JJ・TT・JTsと、AJo。', add: [['R', H('JJ TT JTs AJo')]] } : { h: 'JJと、A5s・A4sを足す', p: 'JJは長方形のすぐ下。A5s・A4sはブラフ。', add: [['R', H('JJ A5s A4s')]] },
        bb ? { h: 'BBはスーコネもコール', p: 'BBはオッズが良い。ポケット、Axs・Kxs、スーコネをコールで足す。', add: [['C', H('A9s-A2s K9s-K5s 99-22 T9s-54s T8s-53s Q9s J9s')]] }
          : { h: 'SBはポケットをコール', p: 'SBのコールはポケットだけ。', add: [['C', H('TT-22')]] },
        { real: true }
      ];
    } }
];
const lessonOf = key => LESSONS.find(l => l.keys.includes(key));

/* 型だけで答えたとき、実際の表とちがう手（diff）と、惜しい手の数（near） */
function lessonDiff(L, key) {
  const t = {}; L.steps(key).forEach(s => (s.add || []).forEach(([c, list]) => list.forEach(i => { t[i] = c; })));
  const held = NAMES.map((_, i) => i).filter(i => actsOf(key, i));
  const res = i => {
    const a = actsOf(key, i), c = t[i];
    if (c === 'p2') return a.includes('R') ? 'ok' : 'ng';
    if (!c && !L.full) return a === L.use ? 'ng' : 'ok';
    const g = grade(key, i, (c || 'F')[0]);
    /* 「混ぜる」と教えた手は、割合が逆でも惜しい */
    return g === 'ng' && c && c[1] && a.includes(c[1]) ? 'near' : g;
  };
  return { held: held.length, diff: held.filter(i => res(i) === 'ng'), near: held.filter(i => res(i) === 'near').length };
}
