/* 作戦表メーカー：人ごとの予定・クールタイム（CT開けにそろえる／Lvの区切りを直す） */

/* 人ごとの予定 */
const ctSec = () => {
  const t = sec(state.ct || '5:00');
  return t < 1e9 ? t : 300;
};
function normName(v) {
  let raw = String(v).trim();
  const pos = (raw.match(/（(左|中|右)）/) || [])[1] || '';
  raw = raw.replace(/（(左|中|右)）/g, '').trim();
  const bk = /^[（(].*[）)]$/.test(raw);
  raw = raw.replace(/[（）()]/g, '').trim();
  const num = (raw.match(/\d+/g) || []).join('/');
  const name = raw.replace(/\d+/g, '').trim() || raw;
  return { name, num, bk, pos };
}
let CTW = new Set();
// クールタイム開けにそろえる：同じ人が前に入った時間＋クールタイム より早いマスを、その時間まで遅らせる
// Lvの区切りを直す：次のLvのマスで、前のLvの最後のマスより前に始まるものを、前のLvに戻す（同じ班・種類が空いているとき）
function fixCross() {
  let n = 0,
    again = true,
    guard = 0;
  while (again && guard++ < 50) {
    again = false;
    const L = lvSpans().filter(x => !x.empty);
    for (let i = 0; i + 1 < L.length; i++) {
      const A = state.items[L[i].ix],
        B = state.items[L[i + 1].ix];
      ['c', 'k'].forEach(k =>
        Object.entries(B[k]).forEach(([l, c]) => {
          if (+l <= state.teams && sec(c.st) < 1e9 && sec(c.st) <= L[i].end && !A[k][l]) {
            A[k][l] = c;
            delete B[k][l];
            n++;
            again = true;
          }
        }),
      );
      if (again) break;
    }
  }
  return n;
}
function fixCT() {
  // Lvの順番は変えない：Lvごとに、前のLvでずれた分だけ後ろのLvもずらしてから、同じ人が前に入った時間＋クールタイムにそろえる
  const ct = ctSec(),
    last = new Map();
  let carry = 0,
    prevMax = -1,
    moved = 0;
  state.items.forEach(it => {
    if (it.type !== 'lv') return;
    const cs = [];
    ['c', 'k'].forEach(k =>
      Object.entries(it[k]).forEach(([l, c]) => {
        if (+l <= state.teams && sec(c.st) < 1e9) cs.push({ k, c, s0: sec(c.st) });
      }),
    );
    if (!cs.length) return;
    const start0 = Math.min(...cs.map(x => x.s0));
    // 前のLvのマスより前に始まらないようにする
    if (start0 + carry <= prevMax) carry += prevMax + 1 - (start0 + carry);
    cs.forEach(x => (x.t = x.s0 + carry));
    const done = new Set();
    while (done.size < cs.length) {
      let x = null;
      cs.forEach(t => {
        if (done.has(t)) return;
        if (!x || t.t < x.t || (t.t === x.t && t.k === 'c' && x.k !== 'c')) x = t;
      });
      const ms = (x.c.m || []).filter(v => state.ctBackup || !memBk(v));
      const need = ms.reduce((m, v) => (last.has(memKey(v)) ? Math.max(m, last.get(memKey(v)) + ct) : m), -1);
      if (need > x.t) {
        x.t = need;
        continue;
      }
      done.add(x);
      ms.forEach(v => last.set(memKey(v), x.t));
    }
    cs.forEach(x => {
      if (x.t !== x.s0) {
        x.c.st = mmss(x.t);
        moved++;
      }
    });
    carry += Math.min(...cs.map(x => x.t)) - (start0 + carry);
    prevMax = Math.max(...cs.map(x => x.t));
  });
  return moved;
}
function people() {
  const P = new Map();
  state.items.forEach(it => {
    if (it.type !== 'lv') return;
    ['c', 'k'].forEach(k =>
      Object.entries(it[k]).forEach(([ln, c]) =>
        (c.m || []).forEach(x => {
          const name = memName(x),
            key = memKey(x),
            bk = memBk(x),
            pos = x.p ? x.pos || '' : normName(x.n || '').pos,
            num = x.p ? String(x.p) : normName(x.n || '').num;
          if (!P.has(key)) P.set(key, { name, nums: new Set(), list: [] });
          const p = P.get(key);
          num && p.nums.add(num);
          const dm = String(c.t || '').match(/^(\d+):(\d{2})/);
          p.list.push({
            ix: state.items.indexOf(it),
            name,
            key,
            lv: it.lv,
            k,
            ln: +ln,
            st: c.st,
            t: c.t,
            s: sec(c.st),
            d: dm ? +dm[1] * 60 + +dm[2] : null,
            bk,
            pos,
            col: x.col || '',
          });
        }),
      ),
    );
  });
  const arr = [...P.values()];
  // クールタイム：入った瞬間から ct 秒は次に入れない（予備凸を数えるかは設定）
  const ct = ctSec();
  CTW = new Set();
  const cb = !!state.ctBackup;
  arr.forEach(p => {
    p.list.sort((a, b) => a.s - b.s);
    let last = null;
    p.list.forEach(e => {
      e.warn = false;
      e.ok = e.s < 1e9 && (cb || !e.bk) ? e.s + ct : null;
      if (e.s >= 1e9 || (!cb && e.bk)) return;
      if (last && e.s < last.s + ct) {
        e.warn = true;
        e.why = `前に入った ${last.st} から${mmss(ct)}たっていません（CT明け ${mmss(last.s + ct)}）`;
        CTW.add(`${e.ix}|${e.k}|${e.ln}|${e.key}`);
      }
      last = e;
    });
  });
  arr.sort((a, b) => {
    const na = parseInt([...a.nums][0]) || 999,
      nb = parseInt([...b.nums][0]) || 999;
    return na - nb || a.name.localeCompare(b.name, 'ja');
  });
  return arr;
}
const colName = { red: '赤', green: '緑', yellow: '黄', blue: '青' };
const line = e =>
  `${e.s < 1e9 ? e.st + '〜' : '時間未定'} ${e.lv} ${kindName[e.k]} ${e.ln}班${e.t ? `（${e.t}）` : ''}${e.pos ? ` ${e.pos}` : ''}${e.k === 'c' && e.col ? ` ${colName[e.col]}` : ''}${e.bk ? ' ※予備凸' : ''}${e.ok != null ? ` → CT明け ${mmss(e.ok)}` : ''}`;
function issues() {
  const out = [];
  state.items.forEach(it => {
    if (it.type !== 'lv') return;
    ['c', 'k'].forEach(k =>
      Object.entries(it[k]).forEach(([ln, c]) => {
        if (!c.st) out.push(`${it.lv} ${kindName[k]}・${ln}班：開始時間が空です`);
        if (!(c.m || []).length) out.push(`${it.lv} ${kindName[k]}・${ln}班：メンバーが空です`);
      }),
    );
  });
  return out;
}
