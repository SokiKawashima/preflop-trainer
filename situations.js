/* 局面の定義。acts は、それまでに起きた行動（席: 表示）。raise はその局面でのレイズの呼び名 */
const SEATS = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'];

const GROUPS = [
  { id: 'open', name: 'オープン', raise: 'オープン',
    tips: ['ポジションが後ろになるほど広がるだけで、抜けるハンドはない。前のポジションのレンジに「足すハンド」だけ覚える。',
           '基準のポケットは「後ろの人数＋5」。UTGはTT、HJは99、COは88、BTNは77、SBは66。',
           '基準のポケットの1列右までのスーテッドが入り、左側のオフスートは山の形に残る。'] },
  { id: 'vo', name: 'vs オープン', raise: '3bet', tips: [] },
  { id: 'bb', name: 'BBディフェンス', short: 'BB', raise: '3bet',
    tips: ['3betはポラライズ。バリューとブラフに分け、その間をコールにする。'] },
  { id: 'v3', name: 'vs 3bet', raise: '4bet',
    tips: ['バリュー4betはQQ+・AK。ブラフはATs・AJs・KTs・KJsあたり。',
           'オフスートのコールはほぼない。'] },
  { id: 'v4', name: 'vs 4bet', raise: 'オールイン',
    tips: ['オールインはQQ+・AKが中心。ブラフはA5s・A4s。', '4betはサイズが小さくオッズが良いので、コールは広い。'] },
  { id: 'mid', name: '3way', raise: '4bet', tips: [] }
];

const SITS = {
  open_ALL: { g: 'open', nav: '全ポジション', title: 'ポジション別オープンレンジ', overlay: true, acts: {}, tips: ['色は、オープンに入る一番前のポジション。'] },
  open_UTG: { g: 'open', nav: 'UTG', title: 'UTGオープン', hero: 'UTG', acts: {},
    tips: ['基準のポケットはTT。', 'Axsはほぼ全部。KxsはK8s+で、K7s〜K5sはミックス。', '55以下は低頻度。'] },
  open_HJ: { g: 'open', nav: 'HJ', title: 'HJオープン', hero: 'HJ', acts: {},
    tips: ['基準のポケットは99。', 'KxsはK5s+。AxoはATo+で、A9oはミックス。'] },
  open_CO: { g: 'open', nav: 'CO', title: 'COオープン', hero: 'CO', acts: {},
    tips: ['基準のポケットは88。', 'AxoはA8o+。例外でA5oも入る。', 'QxsはQ5s+。'] },
  open_BTN: { g: 'open', nav: 'BTN', title: 'BTNオープン', hero: 'BTN', acts: {},
    tips: ['基準のポケットは77。', 'AxoはA3o+。KxsとQxsは全部。'] },
  open_SB: { g: 'open', nav: 'SB', title: 'SBオープン', hero: 'SB', acts: {},
    tips: ['BTNとほぼ同じ。', 'リンプは使わず、オープンにまとめてある。'] },

  vo_HJ_UTG: { g: 'vo', nav: 'HJ vs UTG', title: 'HJ vs UTGオープン', hero: 'HJ', acts: { UTG: '2bb' },
    tips: ['コールなし。3bet or フォールド。', '一番タイトな3bet。A5s・A4sは入り、A9s〜A6sは抜けやすい。'] },
  vo_BTN_UTG: { g: 'vo', nav: 'BTN vs UTG', title: 'BTN vs UTGオープン', hero: 'BTN', acts: { UTG: '2bb' },
    tips: ['コールは、AJs・ATsの列を下へ、そこからポケットとスーコネへ斜めに降りる線。',
           '3betできる強さのハンドをコールに回す。レンジを広げるためのコールではない。', 'オフスートのコールはAKo・AQoだけ。'] },
  vo_BTN_HJ: { g: 'vo', nav: 'BTN vs HJ', title: 'BTN vs HJオープン', hero: 'BTN', acts: { HJ: '2bb' },
    tips: ['vs UTGより3betが増えて、コールが減る。', 'スーコネはほとんどフォールド。'] },
  vo_BTN_CO: { g: 'vo', nav: 'BTN vs CO', title: 'BTN vs COオープン', hero: 'BTN', acts: { CO: '2.3bb' },
    tips: ['3betがメイン。コールはAJs・ATs・QJs・JTsとミドルポケット。'] },
  vo_SB_BTN: { g: 'vo', nav: 'SB vs BTN', title: 'SB vs BTNオープン', hero: 'SB', acts: { BTN: '2.5bb' },
    tips: ['一番広い3bet。コールなし。', 'ローポケットは入らない。K8s・K7sは抜けて、K6sがぽつんとミックス。'] },

  bb_UTG: { g: 'bb', nav: 'BB vs UTG', title: 'BB vs UTGオープン', hero: 'BB', acts: { UTG: '2bb' },
    tips: ['バリュー3betはQQ+・AKだけ。', '2bbでオッズが良いので、コールはかなり広い。'] },
  bb_HJ: { g: 'bb', nav: 'BB vs HJ', title: 'BB vs HJオープン', hero: 'BB', acts: { HJ: '2bb' },
    tips: ['ブラフ3betは、HJのオープンレンジの下限にあるスーテッドから選ぶ。'] },
  bb_CO: { g: 'bb', nav: 'BB vs CO', title: 'BB vs COオープン', hero: 'BB', acts: { CO: '2.3bb' },
    tips: ['コールできるオフスートは、3betに回してもよい。'] },
  bb_BTN: { g: 'bb', nav: 'BB vs BTN', title: 'BB vs BTNオープン', hero: 'BB', acts: { BTN: '2.5bb' },
    tips: ['バリュー3betはTT+・AJs+・AQo+まで広がる。', 'ディフェンスの1/3くらいが3bet。'] },

  v3_UTG_HJ: { g: 'v3', nav: 'UTG vs HJ', title: 'UTG vs HJ 3bet', hero: 'UTG', acts: { UTG: '2bb', HJ: '3bet' },
    tips: ['4betがコールより多いくらい。AQsはコールがメイン。'] },
  v3_UTG_SB: { g: 'v3', nav: 'UTG vs SB', title: 'UTG vs SB 3bet', hero: 'UTG', acts: { UTG: '2bb', SB: '3bet' },
    tips: ['IPなのでコールが増える。QQ・JJもコールがメイン。'] },
  v3_HJ_BTN: { g: 'v3', nav: 'HJ vs BTN', title: 'HJ vs BTN 3bet', hero: 'HJ', acts: { HJ: '2bb', BTN: '3bet' },
    tips: ['AQoは4bet or フォールド。', 'QJs・QTsはフォールドでよい。',
           'ローポケットは、オープン頻度が低い分だけコール頻度が上がる。'] },
  v3_CO_BTN: { g: 'v3', nav: 'CO vs BTN', title: 'CO vs BTN 3bet', hero: 'CO', acts: { CO: '2.3bb', BTN: '3bet' },
    tips: ['AQs・AJs・KQsはコール、ATs・KJs・KTsは4betがメイン。'] },
  v3_CO_BB: { g: 'v3', nav: 'CO vs BB', title: 'CO vs BB 3bet', hero: 'CO', acts: { CO: '2.3bb', BB: '3bet' },
    tips: ['IPなのでコールがメイン。4betはバリューとAQoが中心。'] },
  v3_BTN_SB: { g: 'v3', nav: 'BTN vs SB', title: 'BTN vs SB 3bet', hero: 'BTN', acts: { BTN: '2.5bb', SB: '3bet' },
    tips: ['ブラフ4betは、A9s・A8s・Q9sあたりまで下がる。', 'KQs・KJsはコール。'] },

  v4_BTN_HJ: { g: 'v4', nav: 'BTN vs HJ', title: 'BTN vs HJ 4bet', hero: 'BTN', acts: { HJ: '4bet', BTN: '3bet' },
    tips: ['ポケットは全部コールできる。'] },
  v4_SB_CO: { g: 'v4', nav: 'SB vs CO', title: 'SB vs CO 4bet', hero: 'SB', acts: { CO: '4bet', SB: '3bet' },
    tips: ['COのレンジが広い分、JJもオールイン。'] },
  v4_BB_HJ: { g: 'v4', nav: 'BB vs HJ', title: 'BB vs HJ 4bet', hero: 'BB', acts: { HJ: '4bet', BB: '3bet' },
    tips: ['QQはオールインよりコールが多い。'] },

  c4_SB: { g: 'mid', nav: 'SB コールド4bet', title: 'SB vs HJオープン・BTN 3bet', hero: 'SB', acts: { HJ: '2bb', BTN: '3bet' }, raise: '4bet',
    tips: ['プレミアムだけ。QQ+・AK・AQs・KQsが中心。', 'AQoはフォールド。'] },
  c4_BB: { g: 'mid', nav: 'BB コールド4bet', title: 'BB vs BTNオープン・SB 3bet', hero: 'BB', acts: { BTN: '2.5bb', SB: '3bet' }, raise: '4bet',
    tips: ['一番広いスポットでも、TT+・AJs+・KJs+・AQo+くらい。'] },
  sq_SB: { g: 'mid', nav: 'SB スクイーズ', title: 'SB vs UTGオープン・COコール', hero: 'SB', acts: { UTG: '2bb', CO: 'コール' }, raise: 'スクイーズ',
    tips: ['ブロードウェイが中心。思ったよりタイト。', 'SBのコールはポケットだけ。'] },
  sq_BB: { g: 'mid', nav: 'BB スクイーズ', title: 'BB vs COオープン・BTNコール', hero: 'BB', acts: { CO: '2.3bb', BTN: 'コール' }, raise: 'スクイーズ',
    tips: ['ブロードウェイが中心。', 'BBはスーコネも広くコールする。'] }
};

/* サイズ。o は選択肢、a は正解の番号 */
const SIZES = [
  { t: 'オープン', rows: [['UTG・HJ', '2bb'], ['CO', '2.3bb'], ['BTN', '2.5bb'], ['SB', '3bb']] },
  { t: '3bet', rows: [['IP', '約3倍'], ['SB', '4〜5倍'], ['BB', '5〜6倍']] },
  { t: '4bet', rows: [['IP', '2〜2.2倍'], ['OOP', '2.5〜2.8倍']] },
  { t: 'その他', rows: [['5bet', 'オールイン'], ['スクイーズ', '3bet＋コール額']] }
];
const SIZE_Q = [
  { q: 'UTG・HJの|オープンサイズは？', o: ['2bb', '2.3bb', '2.5bb', '3bb'], a: 0 },
  { q: 'COの|オープンサイズは？', o: ['2bb', '2.3bb', '2.5bb', '3bb'], a: 1 },
  { q: 'BTNの|オープンサイズは？', o: ['2bb', '2.3bb', '2.5bb', '3bb'], a: 2 },
  { q: 'SBの|オープンサイズは？', o: ['2bb', '2.3bb', '2.5bb', '3bb'], a: 3 },
  { q: 'IPの3betは、オープンの何倍？', o: ['約2倍', '約3倍', '4〜5倍', '5〜6倍'], a: 1 },
  { q: 'SBの3betは、オープンの何倍？', o: ['約2倍', '約3倍', '4〜5倍', '7〜8倍'], a: 2 },
  { q: 'BBの3betは、オープンの何倍？', o: ['約2倍', '約3倍', '3〜4倍', '5〜6倍'], a: 3 },
  { q: 'IPの4betは、3betの何倍？', o: ['1.5倍', '2〜2.2倍', '2.5〜2.8倍', '3.5倍'], a: 1 },
  { q: '5betの|サイズは？', o: ['2倍', '2.5倍', 'オールイン'], a: 2 },
  { q: 'OOPの4betは、3betの何倍？', o: ['1.5倍', '2〜2.2倍', '2.5〜2.8倍', '3.5倍'], a: 2 }
];
