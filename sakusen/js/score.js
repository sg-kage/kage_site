/* 作戦表メーカー：理論値スコア・殴り回数 */

// Lv22以降はスコアが変わらない（Lv22以上はLv21と同じ）
const PREV_SCORES =
  '[[1,50000,60000],[2,50000,60000],[3,50000,60000],[4,50000,60000],[5,50000,60000],[6,100000,120000],[7,100000,120000],[8,100000,120000],[9,100000,120000],[10,100000,120000],[11,150000,180000],[12,150000,180000],[13,150000,180000],[14,150000,180000],[15,150000,180000],[16,200000,240000],[17,200000,240000],[18,200000,240000],[19,200000,240000],[20,200000,240000]]';
const OLD_SCORES =
  '[[1,50000,60000],[2,50000,60000],[3,50000,60000],[4,50000,60000],[5,50000,60000],[6,100000,120000],[7,100000,120000],[8,100000,120000],[9,100000,120000],[10,100000,120000],[11,150000,180000],[12,150000,180000],[13,150000,180000],[14,150000,180000],[15,150000,180000],[16,200000,240000],[17,200000,240000],[18,200000,240000],[19,200000,240000],[20,200000,240000],[21,250000,300000],[22,250000,300000],[23,250000,300000],[24,250000,300000],[25,250000,300000],[26,300000,360000],[27,300000,360000],[28,300000,360000],[29,300000,360000],[30,300000,360000],[31,350000,420000],[32,350000,420000],[33,350000,420000],[34,350000,420000],[35,350000,420000]]';
const scoreTable = () =>
  state &&
  Array.isArray(state.scores) &&
  state.scores.length &&
  ![OLD_SCORES, PREV_SCORES].includes(JSON.stringify(state.scores))
    ? state.scores
    : DEF_SCORES;
const lvNum = nm => {
  const m = String(nm || '').match(/\d+/);
  return m ? +m[0] : 0;
};
// 1人あたりのスコア（表にないLvは、それより下でいちばん近いLvの値）
function perHead(lv, kind) {
  const t = scoreTable()
    .filter(r => r[0] <= lv)
    .sort((a, b) => b[0] - a[0])[0];
  if (!t) return 0;
  return kind === 'c' ? +t[1] || 0 : kind === 'k' ? +t[2] || 0 : 0;
}
// マス1つのスコア＝そのLvのスコア×人数（シートのF・G列：マルチボス3、階層5）。入っている人に関係なく、置いたマスで数える
const mult = kind => {
  const m = state.mult || {};
  const v = kind === 'c' ? m.c : m.k;
  return v > 0 ? v : kind === 'c' ? 3 : 5;
};
// 1マスのスコア＝1回のスコア×殴る人数（予備凸は数えない）。人が入っていないマスは設定の人数で見込む
const heads = (kind, c) => {
  const m = c.m || [];
  return m.length ? m.filter(v => !memBk(v)).length : mult(kind);
};
const cellScore = (lv, kind, c) => perHead(lv, kind) * heads(kind, c);
// 殴れる回数：参加人数 ×（60分 ÷ クールタイム）
const partN = () => Math.min(20, Math.max(1, +state.part || 20));
const hitMax = () => partN() * Math.floor(3600 / Math.max(60, ctSec()));
const hitUsed = () =>
  cards()
    .filter(x => x.l <= state.teams && x.kind !== 'p')
    .reduce((t, x) => t + heads(x.kind, x.cell), 0);
function scores() {
  const per = {};
  let c = 0,
    k = 0;
  state.items.forEach((it, ix) => {
    if (it.type !== 'lv') return;
    const n = lvNum(it.lv);
    let sc = 0,
      sk = 0;
    Object.entries(it.c).forEach(([l, x]) => {
      if (+l <= state.teams) sc += cellScore(n, 'c', x);
    });
    Object.entries(it.k).forEach(([l, x]) => {
      if (+l <= state.teams) sk += cellScore(n, 'k', x);
    });
    per[ix] = { c: sc, k: sk, t: sc + sk };
    c += sc;
    k += sk;
  });
  let cum = 0;
  state.items.forEach((it, ix) => {
    if (per[ix]) {
      cum += per[ix].t;
      per[ix].cum = cum;
    }
  });
  return { per, c, k, t: c + k };
}
const yen = n => Number(n || 0).toLocaleString('ja-JP');
const man = n => (n >= 10000 ? (Math.round(n / 1000) / 10).toLocaleString('ja-JP') + '万' : yen(n));
const scoreBar = () => {
  const S = scores();
  const maxLv = Math.max(0, ...state.items.filter(i => i.type === 'lv').map(i => lvNum(i.lv)));
  const last = Math.max(...scoreTable().map(r => r[0]));
  return `<div class="sbar"><div><span>理論値スコア</span><b>${yen(S.t)}</b></div><div><span>マルチボス</span><em>${yen(S.c)}</em></div><div><span>階層</span><em>${yen(S.k)}</em></div>${(() => {
    const u = hitUsed(),
      mx = hitMax(),
      r = mx - u;
    return `<div class="${r < 0 ? 'hw' : ''}"><span>殴り回数</span><em>${u}／${mx}</em><small>${r < 0 ? `⚠ ${-r}回 多すぎます` : `残り ${r}回`}</small></div>`;
  })()}<details class="sx"><summary>計算のしかた</summary><p>マスごとに「Lvの1回のスコア×殴る人数」を足した合計です（予備凸は数えません。人が入っていないマスは マルチボス${mult('c')}人・階層${mult('k')}人 で見込みます）。殴れる回数は 参加${partN()}人×${Math.floor(3600 / Math.max(60, ctSec()))}回。${maxLv > last ? `Lv${last + 1}以上はLv${last}と同じスコアです（Lv22以降はスコアが増えません）。` : ''}</p></details></div>`;
};
const defNotes = () => [
  '色ボス担当：上⇒1stボス／中⇒2ndボス／下⇒3rdボス',
  '（ ）の人は予備凸。問題なく開いたのを確認できたらリタイアして戻ってきてください。',
  '!Lv22以降はスコアが増えないのに、ボスは強くなります。Lvの上げすぎに注意。',
];
function seed() {
  const roster = defRoster();
  const r = makeTpl(TPL, roster, 300);
  return {
    v: 2,
    title: '作戦表',
    sub: '',
    teams: r.teams,
    ct: '5:00',
    roster,
    notes: defNotes(),
    items: r.items,
  };
}
let state,
  hist = [];
function load(d) {
  let v = null;
  try {
    v = d && d.items && d.v === 2 ? d : JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch (e) {}
  if (!v || !v.items || v.v !== 2) {
    if (v && v.items) {
      try {
        if (!localStorage.getItem(OLDKEY)) localStorage.setItem(OLDKEY, JSON.stringify(v));
      } catch (e) {}
    }
    v = seed();
  }
  v.items = v.items.filter(x => x.type !== 'div');
  v.teams = Math.min(10, Math.max(1, +v.teams || 9));
  return migrate(v);
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {}
}
let fut = [];
function commit(fn) {
  hist.push(JSON.stringify(state));
  if (hist.length > 60) hist.shift();
  fut = [];
  fn();
  save();
  draw();
}
$('undo').onclick = () => {
  if (!hist.length) {
    msg('これ以上戻せません');
    return;
  }
  fut.push(JSON.stringify(state));
  state = JSON.parse(hist.pop());
  save();
  draw();
  msg('1つ前に戻しました');
};
$('redo').onclick = () => {
  if (!fut.length) {
    msg('やり直せる操作がありません');
    return;
  }
  hist.push(JSON.stringify(state));
  state = JSON.parse(fut.pop());
  save();
  draw();
  msg('やり直しました');
};
const msg = t => {
  $('msg').textContent = t;
};
