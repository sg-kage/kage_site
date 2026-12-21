/* 作戦表メーカー：表のデータ・保存・元に戻す・名前のきまり */

// 色：赤緑黄青はマルチボス・階層どちらも、白は階層だけ。「なし」は色を付けない
// 階層の色は 赤・緑・黄・青・白 のどれか（はじめは白）
const kcolOf = () =>
  ['red', 'green', 'yellow', 'blue', 'white'].includes(state.kcol) ? state.kcol : 'white';
const kcCls = kind => (kind === 'k' ? ' kc-' + kcolOf() : '');
// 名簿：1〜20番。マスのメンバーは番号（p）で名簿につながる
const pName = no => {
  const r = ((state && state.roster) || []).find(r => r.no === no);
  return r && r.name ? r.name : `${no}番`;
};
const memName = v => (v.p ? pName(v.p) : normName(v.n || '').name);
const memKey = v => (v.p ? '#' + v.p : normName(v.n || '').name);
const memBk = v => (v.p ? !!v.bk : normName(v.n || '').bk);
const memText = v => {
  if (!v.p) return String(v.n || '');
  const nm = pName(v.p);
  const t = `${/\d+$/.test(nm) ? nm : nm + ' ' + v.p}${v.pos ? `（${v.pos}）` : ''}`;
  return v.bk ? `（${t}）` : t;
};
function migrate(st) {
  const all = [];
  st.items.forEach(it => {
    const bs = it.type === 'lv' ? [it.c, it.k] : it.type === 'pvp' ? [it.cells] : [];
    bs.forEach(b => Object.values(b).forEach(c => (c.m || []).forEach(v => all.push(v))));
  });
  if (!Array.isArray(st.roster) || !st.roster.length) {
    const cnt = new Map();
    all.forEach(v => {
      if (v.p) return;
      const z = normName(v.n || '');
      if (!z.name) return;
      const m = cnt.get(z.name) || new Map();
      String(z.num || '')
        .split('/')
        .filter(Boolean)
        .forEach(n => m.set(+n, (m.get(+n) || 0) + 1));
      m.tot = (m.tot || 0) + 1;
      cnt.set(z.name, m);
    });
    const used = new Map();
    const names = [...cnt.entries()]
      .map(([name, m]) => ({
        name,
        best: [...m.entries()].filter(([n]) => n >= 1 && n <= ROSTER_N).sort((a, b) => b[1] - a[1]),
        tot: m.tot,
      }))
      .sort((a, b) => b.tot - a.tot);
    // 番号の多い組み合わせから順に決める
    const pairs = names
      .flatMap(x => x.best.map(([n, c]) => ({ name: x.name, n, c })))
      .sort((a, b) => b.c - a.c);
    const got = new Map();
    pairs.forEach(q => {
      if (got.has(q.name) || used.has(q.n)) return;
      got.set(q.name, q.n);
      used.set(q.n, q.name);
    });
    let free = 1;
    names.forEach(x => {
      if (got.has(x.name)) return;
      while (used.has(free) && free <= ROSTER_N) free++;
      if (free <= ROSTER_N) {
        got.set(x.name, free);
        used.set(free, x.name);
      }
    });
    st.roster = Array.from({ length: ROSTER_N }, (_, i) => ({ no: i + 1, name: used.get(i + 1) || '' }));
  }
  const byName = new Map(st.roster.filter(r => r.name).map(r => [r.name, r.no]));
  st.items.forEach(it => {
    const bs = it.type === 'lv' ? [it.c, it.k] : it.type === 'pvp' ? [it.cells] : [];
    bs.forEach(b =>
      Object.values(b).forEach(c => {
        c.m = (c.m || []).map(v => {
          if (v.p) return v;
          const z = normName(v.n || '');
          const no = byName.get(z.name);
          return no ? { p: no, bk: z.bk, pos: z.pos, col: v.col || '' } : v;
        });
      }),
    );
  });
  return st;
}
const esc = v =>
  String(v ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const $ = i => document.getElementById(i);
// テンプレ：Lvごとにマルチボス（3人）と階層（2人）。班は階段のように順番に使う
const defRoster = () =>
  Array.from({ length: ROSTER_N }, (_, i) => ({ no: i + 1, name: 'メンバー' + (i + 1) }));
// 「5」だけなら5秒、「0:05」も5秒
const tsec = v => (/^\s*\d+\s*$/.test(String(v || '')) ? +v : sec(v));
