/* 作戦表メーカー：階層のお試し結果（人ごと・Lvごとに「何秒残しで倒せたか」）を取り込む */

const TRIALKEY = 'sakusen-trial';
const loadTrial = () => {
  try {
    return JSON.parse(localStorage.getItem(TRIALKEY) || '{}') || {};
  } catch (e) {
    return {};
  }
};
const saveTrial = v => {
  try {
    localStorage.setItem(TRIALKEY, JSON.stringify(v));
  } catch (e) {}
};
// 貼り付けた表を読む。見出しの行に「Lv1 Lv2 …」、下の行に「名前 59秒残し 51秒残し …」（「59」だけでもよい）。
// 空欄や「7％」は倒せなかったとして扱う。戦闘の時間 ＝ 60 − 残り秒 ＋ ロード時間
function parseTrial(text, load) {
  const z = v =>
    String(v || '')
      .replace(/[０-９％]/g, c => (c === '％' ? '%' : String.fromCharCode(c.charCodeAt(0) - 65248)))
      .trim();
  const rows = String(text || '')
    .replace(/\r/g, '')
    .split('\n')
    .map(r => r.split('\t').map(z));
  const people = [],
    pred = { all: {}, s: {}, n: {}, o: {} };
  let lvCols = null,
    sec = 's';
  rows.forEach(r => {
    const lvs = r.map(c => (/^Lv\.?\s*(\d{1,2})$/i.test(c) ? +c.replace(/\D/g, '') : 0));
    if (lvs.filter(Boolean).length >= 2) {
      lvCols = lvs;
      // 見出しの行の左に「流し」「ワンパン（無制限）」とあれば、その表として読む。ほかは素殴り（最速）
      sec = trialSec(r[0]) || sec;
      return;
    }
    // 見出しの上の行（タイトルなど）に種類が書いてあるときも拾う
    if (r.filter(Boolean).length === 1 && trialSec(r[0])) {
      sec = trialSec(r[0]);
      return;
    }
    if (!lvCols) return;
    const name = r[0];
    // 「予測時間」の行（Lvごとの戦闘の時間・秒）があれば、階層のタイマーに使う
    if (name === '予測時間') {
      lvCols.forEach((lv, i) => {
        const v = parseInt(r[i]);
        if (lv && v > 0) {
          pred.all[lv] = v;
          if (sec !== 'o') pred[sec][lv] = v; // 予測時間は開ける側（素殴り・流し）の時間
        }
      });
      return;
    }
    if (!name || /^(設計値|平均値|最大値|最小値|敵HP|敵奥義)$/.test(name)) return;
    const t = {};
    lvCols.forEach((lv, i) => {
      if (!lv) return;
      const m = (r[i] || '').match(/^(\d{1,2})\s*(?:秒残し|秒|残し)?$/);
      if (m) t[lv] = Math.max(1, 60 - +m[1] + (+load || 0));
    });
    let p = people.find(x => x.name === name);
    if (!p) people.push((p = { name, t: {}, sec: { s: {}, n: {}, o: {} } }));
    Object.assign(p.sec[sec], t);
    Object.keys(t).forEach(lv => (p.t[lv] = p.t[lv] == null ? t[lv] : Math.min(p.t[lv], t[lv])));
  });
  // 種類ごとに、結果がある中でいちばん高いLv（それより上は、そのLvと同じと見なす）
  const topOf = k => Math.max(0, ...people.flatMap(p => Object.keys(p.sec[k]).map(Number)));
  const top = { s: topOf('s'), n: topOf('n'), o: topOf('o') };
  const count = k => people.filter(p => Object.keys(p.sec[k]).length).length;
  return { people, pred, top, count: { s: count('s'), n: count('n'), o: count('o') }, lvs: lvCols ? lvCols.filter(Boolean) : [] };
}
// 表の種類：s＝素殴り（最速）、n＝流し、o＝ワンパン（無制限）
function trialSec(v) {
  const x = String(v || '');
  if (/流し/.test(x)) return 'n';
  if (/ワンパン|無制限/.test(x)) return 'o';
  if (/素殴り|最速/.test(x)) return 's';
  return '';
}
// 役わりごとに使う表（Lvには関係なし）
//   open＝そのLvで最初に階層に入って次のLvを開ける班 → 流し（なければ素殴り）
//   farm＝同じLvでほかに階層に入ってスコアを稼ぐ班 → 無制限（なければ開ける側と同じ表）
function trialSecFor(TR, role) {
  const open = TR.top.n ? 'n' : 's';
  if (role === 'farm') return TR.top.o ? 'o' : open;
  return open;
}
// 名簿の番号 → { s/n/o: { Lv: 秒 } }（名前が一致した人だけ）
function trialMap(parsed) {
  const out = {};
  if (!parsed.people.length) return null;
  (parsed.people || []).forEach(p => {
    const r = state.roster.find(r => String(r.name).trim() === p.name);
    if (r) out[r.no] = { all: p.t, ...p.sec };
  });
  return { by: out, top: parsed.top, pred: parsed.pred };
}
const trialMaxLv = t => Math.max(0, ...Object.keys(t || {}).map(Number));
// 強さの順（倒せる最高Lvが高い → 平均の時間が短い）。結果のない人は最後
// ワンパン（無制限）の結果がある人を先にまとめ、その中で倒せる最高Lvが高い → 平均の時間が短い順
function orderByTrial(nos, TRx) {
  const TR = TRx.by || {};
  const g = (no, k) => (TR[no] || {})[k] || {};
  const avg = no => {
    const v = Object.values(g(no, 'all'));
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 1e9;
  };
  const one = no => Object.keys(g(no, 'o')).length;
  return [...nos].sort(
    (a, b) =>
      (one(b) > 0) - (one(a) > 0) ||
      trialMaxLv(g(b, 'all')) - trialMaxLv(g(a, 'all')) ||
      one(b) - one(a) ||
      avg(a) - avg(b) ||
      a - b,
  );
}
