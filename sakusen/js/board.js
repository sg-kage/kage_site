/* 作戦表メーカー：表の描画（0〜60分の時間軸）とクリック */

const lab = { c: 'マ', k: '階', p: 'PVP' };
function cellHTML(kind, cell) {
  if (!cell) return '';
  let m = cell.m || [];
  if (kind === 'c')
    m = m
      .map((x, i) => [x, i])
      .sort((a, b) => ORD[a[0].col || ''] - ORD[b[0].col || ''] || a[1] - b[1])
      .map(a => a[0]);
  const nums = m.map(x => (String(x.n).match(/\d+/g) || []).join(',')).join(',');
  return `<div class="c ${kind}">${cell.st ? `<div class="st">${esc(cell.st)}〜</div>` : ''}<div class="t"><i>${lab[kind]}</i><span>${esc(cell.t)}</span></div>${m.length ? `<div class="m">${m.map(x => `<span class="${kind === 'c' ? esc(x.col || '') : ''}">${esc(x.n).replace(/（(.+?)）/g, '<em>（$1）</em>')}</span>`).join('')}</div>` : ''}${cell.notes && cell.notes.length ? `<ul class="n">${cell.notes.map(s => `<li${s[0] === '★' ? ' class="r"' : ''}>${esc(s)}</li>`).join('')}</ul>` : ''}</div>`;
}
const lanes = () => Array.from({ length: state.teams }, (_, i) => i + 1);
const sec = v => {
  const m = String(v || '').match(/(\d+):(\d+)/);
  return m ? +m[1] * 60 + +m[2] : 1e9;
};
const mmss = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
const shiftT = (st, d) => {
  const t = sec(st);
  return t >= 1e9 || !d ? st : mmss(Math.max(0, t + d));
};
const parseShift = v => {
  const m = String(v || '')
    .trim()
    .match(/^([+\-−]?)(\d+):(\d{1,2})$/);
  if (!m) return 0;
  return (m[1] === '-' || m[1] === '−' ? -1 : 1) * (+m[2] * 60 + +m[3]);
};
const clone = o => JSON.parse(JSON.stringify(o));
const K = 0.35,
  GAP = 4;
function cards() {
  const out = [];
  state.items.forEach((it, ix) => {
    if (it.type === 'lv')
      ['c', 'k'].forEach(k =>
        Object.entries(it[k]).forEach(([l, c]) => out.push({ ix, kind: k, l: +l, cell: c, nm: it.lv })),
      );
    else if (it.type === 'pvp')
      Object.entries(it.cells).forEach(([l, c]) => out.push({ ix, kind: 'p', l: +l, cell: c, nm: 'PVP' }));
  });
  return out;
}
function cardHTML(x, mt) {
  const c = x.cell;
  let m = c.m || [];
  if (x.kind === 'c')
    m = m
      .map((v, i) => [v, i])
      .sort((a, b) => ORD[a[0].col || ''] - ORD[b[0].col || ''] || a[1] - b[1])
      .map(a => a[0]);
  return `<div class="cd ${x.kind}${kcCls(x.kind)}" draggable="true" style="margin-top:${mt || 0}px" data-a="cell" data-i="${x.ix}" data-k="${x.kind}" data-l="${x.l}" data-t="${sec(c.st)}"><div class="hd"><span class="st">${c.st ? esc(c.st) : '--:--'}</span><span class="tm">${esc(c.t)}</span></div>${x.kind === 'p' ? '' : `<div class="lb">${kindName[x.kind]}</div>`}${
    m.length
      ? `<div class="m">${m
          .map(v => {
            const w = CTW.has(`${x.ix}|${x.kind}|${x.l}|${memKey(v)}`);
            return `<span class="${x.kind === 'c' ? esc(v.col || '') : ''}${memBk(v) ? ' bk' : ''}${w ? ' ctw' : ''}"${w ? ' title="クールタイムが明けていません"' : ''}>${w ? '⚠' : ''}${esc(memText(v))}</span>`;
          })
          .join('')}</div>`
      : ''
  }${c.notes && c.notes.length ? `<ul class="n">${c.notes.map(t => `<li${t[0] === '★' ? ' class="r"' : ''}>${esc(t)}</li>`).join('')}</ul>` : ''}</div>`;
}
// 表全体を時間軸にする：一番左に0〜60分の目盛り。カードは開始時間の高さに置く
const PX = 0.75,
  TMAX = 3600;
let SC = { per: {} },
  NEWST = '';
const estH = x => {
  const c = x.cell;
  return (
    24 +
    (x.kind === 'p' ? 0 : 13) +
    ((c.m || []).length ? c.m.length * 19 + 2 : 0) +
    (c.notes || []).length * 15 +
    6
  );
};
// Lvの開始＝そのLvのいちばん早いマス。マスがないLvは前のLv＋1:06
// Lvの開始＝そのLvのいちばん早いマス。マスがないLvは、前のLvの最後のマスのすぐ後ろ
function lvSpans() {
  const out = [];
  let prevEnd = -1;
  state.items.forEach((it, ix) => {
    if (it.type !== 'lv') return;
    const ts = ['c', 'k']
      .flatMap(k =>
        Object.entries(it[k])
          .filter(([l]) => +l <= state.teams)
          .map(([, c]) => sec(c.st)),
      )
      .filter(t => t < 1e9);
    const empty = !ts.length,
      t = empty ? prevEnd + 1 : Math.min(...ts),
      end = empty ? t : Math.max(...ts);
    out.push({ ix, t, end, empty });
    prevEnd = Math.max(prevEnd, end);
  });
  return out;
}
function lvStarts() {
  return lvSpans().map(({ ix, t }) => ({ ix, t }));
}
// 時間tに置くマスのLv。own（動かしているマスのLv）の範囲の中なら、そのまま
function lvAt(t, own) {
  const L = lvSpans();
  if (!L.length) return -1;
  const k = L.findIndex(x => x.ix === own);
  if (k >= 0) {
    const nx = L.slice(k + 1).find(x => !x.empty),
      ne = L[k + 1] && L[k + 1].empty;
    const lim = ne ? L[k].end + 60 : nx ? nx.t : 1e9;
    if (t >= L[k].t && t < lim) return own;
  }
  // マスのあるLvの中から、始まりがt以下でいちばん遅いLv。その最後のマスより後ろなら、すぐ後ろの空いているLv
  let r = null;
  L.forEach((x, i) => {
    if (!x.empty && x.t <= t) r = i;
  });
  if (r == null) {
    const e = L.find(x => !x.empty);
    return (e || L[0]).ix;
  }
  if (t > L[r].end && L[r + 1] && L[r + 1].empty) return L[r + 1].ix;
  return L[r].ix;
}
// 分の幅は固定しない：マスやLvが重ならない分だけ間をあけ、目盛りは時間の比で間に入れる
const PXS = 0.2;
let CROSS = new Set();
let MAP = [
  [0, 0],
  [TMAX, TMAX * PXS],
];
function buildMap() {
  const all = cards().filter(x => x.l <= state.teams),
    ev = new Map(),
    add = t => {
      t = Math.max(0, Math.min(TMAX, t));
      if (!ev.has(t)) ev.set(t, { cs: [], lv: false });
      return ev.get(t);
    };
  add(0);
  add(TMAX);
  all.forEach(x => {
    const t = sec(x.cell.st);
    add(t >= 1e9 ? 0 : t).cs.push(x);
  });
  lvStarts().forEach(s => {
    const e = add(s.t);
    e.lv = true;
    (e.lvs = e.lvs || []).push(s.ix);
  });
  const ts = [...ev.keys()].sort((a, b) => a - b),
    bot = {},
    lvBot = {};
  let py = 0,
    pt = 0,
    lb = -1e9;
  const m = [];
  ts.forEach(t => {
    const e = ev.get(t);
    let y = py + (t - pt) * PXS;
    e.cs.forEach(x => {
      if (bot[x.l] != null) y = Math.max(y, bot[x.l] + 4);
    });
    if (e.lv) {
      y = Math.max(y, lb);
      (e.lvs || []).forEach(L =>
        Object.entries(lvBot).forEach(([ix, b]) => {
          if (+ix < L) y = Math.max(y, b + 6);
        }),
      );
    }
    y = Math.round(y);
    m.push([t, y]);
    e.cs.forEach(x => {
      bot[x.l] = Math.max(bot[x.l] ?? -1e9, y) + estH(x);
      lvBot[x.ix] = Math.max(lvBot[x.ix] ?? -1e9, bot[x.l]);
    });
    if (e.lv) lb = y + 44;
    py = y;
    pt = t;
  });
  MAP = m;
  return m;
}
const Yabs = t => {
  t = Math.max(0, Math.min(TMAX, t));
  const m = MAP;
  for (let i = 1; i < m.length; i++)
    if (t <= m[i][0]) {
      const [a, ya] = m[i - 1],
        [b, yb] = m[i];
      return b === a ? yb : ya + ((yb - ya) * (t - a)) / (b - a);
    }
  return m[m.length - 1][1];
};
const Tabs = y => {
  const m = MAP;
  if (y <= m[0][1]) return m[0][0];
  for (let i = 1; i < m.length; i++)
    if (y <= m[i][1]) {
      const [a, ya] = m[i - 1],
        [b, yb] = m[i];
      return yb === ya ? b : Math.round(a + ((b - a) * (y - ya)) / (yb - ya));
    }
  return m[m.length - 1][0];
};
const yOf = (t, t0) => Math.round(Yabs(t) - Yabs(t0));
function boardHTML(t0, t1) {
  t0 = t0 || 0;
  t1 = t1 == null ? TMAX : t1;
  const L = lanes(),
    all = cards().filter(x => x.l <= state.teams && (x.kind === 'p' || true)),
    starts = lvStarts().filter(x => x.t >= t0 && x.t < t1);
  const inR = x => {
    const t = sec(x.cell.st);
    const tt = t >= 1e9 ? 0 : Math.min(t, TMAX);
    return tt >= t0 && (tt < t1 || (t1 >= TMAX && tt >= TMAX));
  };
  CROSS = crossSet();
  buildMap();
  let H = Math.round(Yabs(t1) - Yabs(t0));
  const laneHTML = L.map(l => {
    const mine = all.filter(x => x.l === l && inR(x)).sort((a, b) => sec(a.cell.st) - sec(b.cell.st));
    let bottom = -1e9;
    const cs = mine
      .map(x => {
        const t = sec(x.cell.st);
        let y = yOf(t >= 1e9 ? 0 : t, t0);
        if (y < bottom + 2) y = bottom + 2;
        const h = estH(x);
        bottom = y + h;
        if (bottom > H) H = bottom;
        const over = (t < 1e9 && t > TMAX) || CROSS.has(x.ix + '|' + x.kind + '|' + x.l);
        return `<div class="tpos${over ? ' over' : ''}" style="top:${y}px">${cardHTML(x, 0)}</div>`;
      })
      .join('');
    const lines = starts.map(s => `<i class="lvln" style="top:${yOf(s.t, t0)}px"></i>`).join('');
    return { l, html: lines + cs };
  });
  H += 8;
  // 目盛り：1分ごとに短い線、5分ごとに数字
  let rul = '',
    ly = -1e9;
  for (let m = Math.ceil(t0 / 60); m * 60 <= t1; m++) {
    const y = yOf(m * 60, t0);
    rul += `<i class="tk${m % 5 ? '' : ' big'}" style="top:${y}px"></i>`;
    const show = m % 5 === 0 || (y - ly >= 34 && m !== 60);
    if (show && y - ly >= 14) {
      rul += `<b class="${m % 5 ? 'sm' : ''}" style="top:${y}px">${m}分</b>`;
      ly = y;
    }
  }
  // Lvの名前（重なるときは少し下へ）
  let lb = -1e9;
  const lvs = starts
    .map(s => {
      const it = state.items[s.ix],
        sp = SC.per[s.ix];
      let y = yOf(s.t, t0);
      if (y < lb) y = lb;
      lb = y + 44;
      return `<div class="lvlb" style="top:${y}px"><b>${esc(it.lv)}</b>${sp ? `<small title="このLv：${yen(sp.t)}／累計：${yen(sp.cum)}">+${man(sp.t)}<br>計${man(sp.cum)}</small>` : ''}</div>`;
    })
    .join('');
  const fivebg = '';
  let grid = '';
  for (let m = Math.ceil(t0 / 300) * 5; m * 60 <= t1; m += 5)
    grid += `<i class="g5" style="top:${yOf(m * 60, t0)}px"></i>`;
  return `<tbody class="g tl"><tr><td class="rul" style="height:${H}px">${rul}</td><th class="lv lvcol" style="height:${H}px">${lvs}</th>${laneHTML.map(x => `<td class="e tl" data-a="slot" data-l="${x.l}" data-t0="${t0}" style="height:${H}px">${grid}${x.html}</td>`).join('')}</tr></tbody>`;
}
const tableHTML = (ids, t0, t1) =>
  ((SC = scores()), '') +
  `<div class="scroll"><table><colgroup><col style="width:44px"><col style="width:58px"><col span="${state.teams}"></colgroup><thead><tr><th class="rul">分</th><th class="lv">Lv</th>${lanes()
    .map(l => `<th>${l}班</th>`)
    .join('')}</tr></thead>${boardHTML(t0, t1)}</table></div>`;
// 次のLvが始まった後に始まるマス（Lvをまたいでいる）
function crossSet() {
  const L = lvStarts(),
    st = new Set();
  L.forEach((x, i) => {
    const nx = L[i + 1];
    if (!nx) return;
    const it = state.items[x.ix];
    ['c', 'k'].forEach(k =>
      Object.entries(it[k]).forEach(([l, c]) => {
        if (+l <= state.teams && sec(c.st) < 1e9 && sec(c.st) >= nx.t) st.add(x.ix + '|' + k + '|' + l);
      }),
    );
  });
  return st;
}
const overCount = () =>
  cards().filter(
    x =>
      x.l <= state.teams &&
      sec(x.cell.st) < 1e9 &&
      sec(x.cell.st) + (sec(x.cell.t) < 1e9 ? sec(x.cell.t) : 0) > TMAX,
  ).length;
const hiddenCount = () => cards().filter(x => x.l > state.teams).length;
const headHTML = () =>
  `<div class="ph"><h2>${esc(state.title)}</h2><p>${esc(state.sub)}</p></div>${scoreBar()}<div class="nt">${state.notes
    .filter(Boolean)
    .map(s => (s[0] === '!' ? `<p class="w">${esc(s.slice(1))}</p>` : `<p>${esc(s)}</p>`))
    .join('')}</div>`;
const legendHTML = () =>
  `<div class="legend"><span>マルチボス（人ごと）：</span>${COL.filter(c => c[0])
    .map(
      ([c, n]) =>
        `<span><b style="background:${{ red: '#e53935', green: '#2e7d32', yellow: '#fdd835', blue: '#1e88e5' }[c]}"></b>${n}</span>`,
    )
    .join(
      '',
    )}<span>（赤→緑→黄→青の順に並びます）</span><span>階層：${esc(KCOL.find(c => c[0] === kcolOf())[1])}（タイトル・注意書きで変えられます）</span><span>⚠＝クールタイムが明けていない人</span></div>`;
/* スマホ＝見る専用 */
// 指で操作する小さい画面（スマホ）だけを見る専用にする。パソコンの狭い画面は編集用のまま
const PHONE = matchMedia('(max-width:760px) and (pointer:coarse)');
const pref = (k, v) => {
  try {
    if (v === undefined) return localStorage.getItem(k);
    localStorage.setItem(k, v);
  } catch (e) {
    return null;
  }
};
const viewMode = () => PHONE.matches && pref('sakusen-phone-edit') !== '1';
let vStyle = pref('sakusen-view-style') || 'list';
function chipsHTML(x, q) {
  const c = x.cell;
  let m = c.m || [];
  if (x.kind === 'c')
    m = m
      .map((v, i) => [v, i])
      .sort((a, b) => ORD[a[0].col || ''] - ORD[b[0].col || ''] || a[1] - b[1])
      .map(a => a[0]);
  return m.length
    ? `<div class="m">${m
        .map(v => {
          const w = CTW.has(`${x.ix}|${x.kind}|${x.l}|${memKey(v)}`);
          const tx = memText(v);
          const hl = q && tx.toLowerCase().includes(q);
          return `<span class="${x.kind === 'c' ? esc(v.col || '') : ''}${memBk(v) ? ' bk' : ''}${w ? ' ctw' : ''}${hl ? ' me' : ''}">${w ? '⚠' : ''}${esc(tx)}</span>`;
        })
        .join('')}</div>`
    : '';
}
function listCardInner(x, q) {
  const c = x.cell;
  return `<div class="vt"><b>${c.st ? esc(c.st) : '--:--'}</b><span>${x.l}班</span><i>${x.kind === 'p' ? 'PVP' : kindName[x.kind]}</i><em>${esc(c.t)}</em></div>${chipsHTML(x, q)}${c.notes && c.notes.length ? `<ul class="n">${c.notes.map(t => `<li${t[0] === '★' ? ' class="r"' : ''}>${esc(t)}</li>`).join('')}</ul>` : ''}`;
}
function listHTML() {
  const q = ($('q').value || '').trim().toLowerCase();
  let hit = 0;
  const body = state.items
    .map((it, ix) => {
      if (it.type === 'div') return '';
      let cs = [];
      if (it.type === 'pvp')
        Object.entries(it.cells).forEach(
          ([l, c]) => +l <= state.teams && cs.push({ ix, kind: 'p', l: +l, cell: c, nm: 'PVP' }),
        );
      else
        ['c', 'k'].forEach(k =>
          Object.entries(it[k]).forEach(
            ([l, c]) => +l <= state.teams && cs.push({ ix, kind: k, l: +l, cell: c, nm: it.lv }),
          ),
        );
      cs.sort((a, b) => sec(a.cell.st) - sec(b.cell.st) || a.l - b.l);
      if (q)
        cs = cs.filter(x =>
          [x.l + '班', ...(x.cell.m || []).map(memText), ...(x.cell.notes || [])]
            .join(' ')
            .toLowerCase()
            .includes(q),
        );
      hit += cs.length;
      if (!cs.length) return '';
      const lsp = it.type === 'lv' ? scores().per[ix] : null;
      return `<section class="vl"><h3>${esc(it.type === 'pvp' ? 'PVP' : it.lv)}${lsp ? `<small>+${man(lsp.t)}（計${man(lsp.cum)}）</small>` : ''}</h3>${cs.map(x => `<div class="vc ${x.kind}${kcCls(x.kind)}">${listCardInner(x, q)}</div>`).join('')}</section>`;
    })
    .join('');
  return (
    (q ? `<p class="vq">「${esc($('q').value.trim())}」が入っている担当：${hit}件</p>` : '') +
    (body || '<p class="vq">見つかりませんでした。</p>')
  );
}
function drawFloat() {
  const el = $('sfloat');
  if (!el) return;
  const S = scores();
  el.innerHTML = `<span>理論値スコア</span><b>${yen(S.t)}</b><small>マルチボス ${yen(S.c)}／階層 ${yen(S.k)}</small>`;
  const bar = document.querySelector('#sheet .sbar');
  if (window.__sfo) window.__sfo.disconnect();
  if (!bar) {
    el.hidden = true;
    return;
  }
  if ('IntersectionObserver' in window) {
    window.__sfo = new IntersectionObserver(es => {
      el.hidden = es[0].isIntersecting;
    });
    window.__sfo.observe(bar);
  } else el.hidden = false;
}
function draw() {
  try {
    draw0();
  } finally {
    drawFloat();
  }
}
function draw0() {
  if (Array.isArray(state.notes))
    state.notes = state.notes
      .map(n =>
        n === '!Lvが上がるとワンパンできず、スコアが理論値を下回ることがあります。Lvの上げすぎに注意。'
          ? '!Lv22以降はスコアが増えないのに、ボスは強くなります。Lvの上げすぎに注意。'
          : n,
      )
      .map(n =>
        n === '!Lv20以降はスコアが増えないのに、ボスは強くなります。Lvの上げすぎに注意。'
          ? '!Lv22以降はスコアが増えないのに、ボスは強くなります。Lvの上げすぎに注意。'
          : n,
      );
  document.body.classList.toggle('view', viewMode());
  if (viewMode()) {
    people();
    const ctn = CTW.size;
    const nts = state.notes.filter(Boolean);
    $('sheet').innerHTML =
      `<div class="ph sm"><h2>${esc(state.title)}</h2><p>${esc(state.sub)}</p></div>${scoreBar()}${nts.length ? `<details class="vn"><summary>注意書き（${nts.length}件）</summary><div class="nt">${nts.map(t => (t[0] === '!' ? `<p class="w">${esc(t.slice(1))}</p>` : `<p>${esc(t)}</p>`)).join('')}</div></details>` : ''}<div class="vs" role="group" aria-label="表示のしかた"><button type="button" data-a="vs" data-v="list" aria-pressed="${vStyle === 'list'}">時間順リスト</button><button type="button" data-a="vs" data-v="table" aria-pressed="${vStyle === 'table'}">表（横にスクロール）</button></div>` +
      (ctn
        ? `<p class="warnline"><button type="button" class="lk" data-a="ppl">⚠ クールタイムが明けないうちに入る配置が ${ctn}件</button></p>`
        : '') +
      (vStyle === 'list'
        ? listHTML()
        : legendHTML() + tableHTML(state.items.map((_, i) => i).filter(i => state.items[i].type !== 'div'))) +
      `<p class="foot2"><button type="button" class="lk" data-a="pedit">スマホで編集する（パソコン向けの画面）</button></p>`;
    if (vStyle !== 'list') hlite();
    return;
  }
  people();
  const ctn = CTW.size;
  const hc = hiddenCount(),
    ids = state.items.map((_, i) => i).filter(i => state.items[i].type !== 'div');
  $('sheet').innerHTML =
    `<div class="hdw">${headHTML()}</div>` +
    legendHTML() +
    (ctn
      ? `<p class="warnline"><button type="button" class="lk" data-a="ppl">⚠ クールタイム（入ってから${esc(mmss(ctSec()))}）が明けないうちに入る配置が ${ctn}件 あります。タップで確認</button> <button type="button" class="fixct" data-a="fixct">CT開けの時間にそろえる（前に入った時間＋${esc(mmss(ctSec()))}）</button></p>`
      : '') +
    (crossSet().size
      ? `<p class="warnline">⚠ 次のLvが始まった後に始まるマスが ${crossSet().size}件 あります（赤い枠）。 <button type="button" class="fixct" data-a="fixcross">Lvの区切りを直す</button></p>`
      : '') +
    (overCount()
      ? `<p class="warnline">⚠ 60分を超えるマスが ${overCount()}件 あります（60分は固定です）。</p>`
      : '') +
    (hc
      ? `<p class="warnline">班の数を減らしたため、${state.teams + 1}班以降の${hc}マスは表示していません（班の数を戻すとまた出ます）。</p>`
      : '') +
    tableHTML(ids) +
    `<div class="add"><button type="button" data-a="addend" data-t="lv">＋ Lvを追加</button><button type="button" data-a="addend" data-t="pvp">＋ PVPを追加</button></div>`;
  $('tms').value = String(state.teams);
  if (PHONE.matches)
    $('sheet').insertAdjacentHTML(
      'beforeend',
      `<p class="foot2"><button type="button" class="lk" data-a="pview">見る用の画面に戻す</button></p>`,
    );
  $('undo').disabled = !hist.length;
  $('redo').disabled = !fut.length;
  hlite();
}
const newItem = t => {
  if (t === 'pvp') return { type: 'pvp', cells: {} };
  const lvs = state.items
    .filter(x => x.type === 'lv')
    .map(x => parseInt(String(x.lv).replace(/\D/g, '')) || 0);
  return { type: 'lv', lv: 'Lv' + (Math.max(0, ...lvs) + 1), c: {}, k: {} };
};
$('sheet').addEventListener('click', e => {
  let el = e.target.closest('[data-a]');
  if (!el) return;
  if (el.dataset.a === 'fixcross') {
    let n = 0;
    commit(() => {
      n = fixCross();
    });
    msg(
      n
        ? `${n}マスを、前のLvに戻しました（元に戻すで戻せます）`
        : '自動では直せませんでした。赤い枠のマスの開始時間を直してください',
    );
    return;
  }
  if (el.dataset.a === 'fixct') {
    let n = 0;
    commit(() => {
      n = fixCT();
    });
    msg(
      n
        ? `${n}マスの開始時間を、同じ人が前に入った時間＋${mmss(ctSec())} まで遅らせました（元に戻すで戻せます）`
        : 'そろえる必要のあるマスはありませんでした',
    );
    return;
  }
  if (el.dataset.a === 'slot') {
    if (viewMode()) return;
    const r = el.getBoundingClientRect(),
      t = Tabs(Yabs(+el.dataset.t0) + (e.clientY - r.top));
    const ix = lvAt(t);
    if (ix < 0) {
      msg('先にテンプレ作成でLvを作ってください');
      return;
    }
    if (clip) {
      pasteTo(ix, '?', +el.dataset.l);
      return;
    }
    NEWST = mmss(t);
    try {
      editCell(ix, '?', +el.dataset.l);
    } finally {
      NEWST = '';
    }
    return;
  }
  const a = el.dataset.a;
  if (a === 'vs') {
    vStyle = el.dataset.v;
    pref('sakusen-view-style', vStyle);
    draw();
    return;
  }
  if (a === 'pedit') {
    pref('sakusen-phone-edit', '1');
    draw();
    msg('編集用の画面にしました');
    return;
  }
  if (a === 'pview') {
    pref('sakusen-phone-edit', '0');
    draw();
    return;
  }
  if (a === 'ppl') {
    $('ppl').click();
    return;
  }
  if (viewMode()) {
    if (a === 'cell' && el.classList.contains('cd')) showCard(+el.dataset.i, el.dataset.k, +el.dataset.l);
    return;
  }
  if (a === 'cell' && clip) {
    pasteTo(+el.dataset.i, el.dataset.k, +el.dataset.l);
    return;
  }
  if (a === 'cell') editCell(+el.dataset.i, el.dataset.k, +el.dataset.l);
  else if (a === 'ppl') $('ppl').click();
  else if (a === 'add') addDialog(+el.dataset.l);
  else if (a === 'addend') commit(() => state.items.push(newItem(el.dataset.t)));
});

function addDialog(l) {
  const opts = state.items
    .map((it, i) =>
      it.type === 'div' ? '' : `<option value="${i}">${esc(it.type === 'pvp' ? 'PVP' : it.lv)}</option>`,
    )
    .join('');
  openDlg(
    `<h3>${l}班に${clip ? '貼り付け' : 'マスを追加'}</h3>
  <label for="f-lvs">どのLv？</label><select id="f-lvs" class="sel">${opts}<option value="new">＋ 新しいLvを作る</option></select>
  <label>種類</label><div class="sw" role="group" aria-label="種類" id="kd"><button type="button" data-kd="c" aria-pressed="true" style="width:auto;padding:0 14px">マルチボス</button><button type="button" data-kd="k" aria-pressed="false" style="width:auto;padding:0 14px;background:var(--kai);color:var(--kaiInk)">階層</button></div>
  <p class="hint">すでにそのマスがある場合は、そのマスを開きます。</p>
  <div class="row"><button type="button" id="cn">やめる</button><button type="button" class="ok" id="ok">${clip ? 'ここに貼る' : '次へ'}</button></div>`,
    '#f-lvs',
  );
  let kd = 'c';
  $('kd').addEventListener('click', e => {
    const b = e.target.closest('[data-kd]');
    if (!b) return;
    $('kd')
      .querySelectorAll('button')
      .forEach(x => x.setAttribute('aria-pressed', x === b));
    kd = b.dataset.kd;
  });
  $('cn').onclick = closeDlg;
  $('ok').onclick = () => {
    let v = $('f-lvs').value;
    let ix;
    if (v === 'new') {
      commit(() => state.items.push(newItem('lv')));
      ix = state.items.length - 1;
    } else ix = +v;
    const it = state.items[ix];
    const k = it.type === 'pvp' ? 'p' : kd;
    closeDlg();
    if (clip) pasteTo(ix, k, l);
    else editCell(ix, k, l);
  };
}
function lvList() {
  openDlg(
    `<h3>Lvの一覧</h3>
  <div class="plist">${state.items
    .map((it, i) => {
      if (it.type === 'div') return '';
      const n =
        it.type === 'pvp'
          ? Object.keys(it.cells).length
          : Object.keys(it.c).length + Object.keys(it.k).length;
      return `<div class="pl"><div><b>${esc(it.type === 'pvp' ? 'PVP' : it.lv)}</b><small>${n}マス</small></div></div>`;
    })
    .join('')}</div>
  <div class="row"><button type="button" id="al">＋ Lvを追加</button><button type="button" id="ap">＋ PVPを追加</button><button type="button" class="ok" id="cn">閉じる</button></div>`,
    '#cn',
  );
  $('al').onclick = () => {
    commit(() => state.items.push(newItem('lv')));
    lvList();
    msg('Lvを追加しました。班の＋からマスを入れてください');
  };
  $('ap').onclick = () => {
    commit(() => state.items.push(newItem('pvp')));
    lvList();
  };
  $('cn').onclick = closeDlg;
}
