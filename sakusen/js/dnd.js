/* 作戦表メーカー：ドラッグ＆ドロップ（Ctrlでコピー）・キーボード */

/* ドラッグ＆ドロップ：そのまま＝移動（相手がいれば入れ替え）、Ctrl（⌘/option）を押しながら＝コピー */
let drag = null;
const nm0 = x => (x.type === 'pvp' ? 'PVP' : x.lv);
// その人たちがクールタイム明けで入れる時間（t以降で、前に入った時間＋クールタイム）
function ctReady(ms, t) {
  const ct = ctSec(),
    keys = new Set(ms.filter(v => state.ctBackup || !memBk(v)).map(memKey));
  if (!keys.size) return t;
  const ent = [];
  cards().forEach(x => {
    if (x.l > state.teams) return;
    const s0 = sec(x.cell.st);
    if (s0 >= 1e9) return;
    (x.cell.m || []).forEach(v => {
      if (keys.has(memKey(v)) && (state.ctBackup || !memBk(v))) ent.push(s0);
    });
  });
  for (let g = 0; g < 50; g++) {
    const bad = ent.filter(e => e <= t && t < e + ct);
    if (!bad.length) break;
    t = Math.max(...bad) + ct;
  }
  return t;
}
const isCopy = e => e.ctrlKey || e.metaKey || e.altKey;
const sh = $('sheet');
sh.addEventListener('dragstart', e => {
  if (viewMode()) {
    e.preventDefault();
    return;
  }
  const cd = e.target.closest && e.target.closest('.cd');
  if (!cd) return;
  drag = {
    i: +cd.dataset.i,
    k: cd.dataset.k,
    l: +cd.dataset.l,
    oy: e.clientY - cd.getBoundingClientRect().top,
    t: +cd.dataset.t,
  };
  e.dataTransfer.effectAllowed = 'copyMove';
  try {
    e.dataTransfer.setData('text/plain', 'card');
  } catch (_) {}
  cd.classList.add('dragging');
  document.body.classList.add('dnd');
});
sh.addEventListener('dragend', e => {
  drag = null;
  document.body.classList.remove('dnd');
  sh.querySelectorAll('.dragging,.dropok,.dropng').forEach(x =>
    x.classList.remove('dragging', 'dropok', 'dropng'),
  );
});
const dropTime = (e, td) => {
  const r = td.getBoundingClientRect();
  const yy = Yabs(+td.dataset.t0) + (e.clientY - drag.oy - r.top);
  let t = Tabs(yy);
  if (drag.t < 1e9 && Math.abs(yy - Yabs(drag.t)) < 8) t = drag.t;
  return t;
};
const dropTarget = e => {
  const td = e.target.closest && e.target.closest('td.e');
  if (!td || !drag) return null;
  if (td.classList.contains('tl')) {
    const cp = isCopy(e),
      t = dropTime(e, td),
      i = drag.k === 'p' ? drag.i : lvAt(t, cp ? undefined : drag.i),
      it = state.items[i];
    if (!it) return null;
    const l = +td.dataset.l,
      box = drag.k === 'p' ? it.cells : it[drag.k],
      same = i === drag.i && l === drag.l;
    // コピーは空いている班だけ。移動は自分の場所か空いている班
    const ok = cp ? !box[l] : same || !box[l];
    return { td, it, i, l, ok, t, cp, same, full: !!box[l] };
  }
  const it = state.items[+td.dataset.i];
  if (!it) return null;
  const ok = it.type === 'pvp' ? drag.k === 'p' : drag.k !== 'p';
  return { td, it, i: +td.dataset.i, l: +td.dataset.l, ok };
};
sh.addEventListener('dragover', e => {
  const t = dropTarget(e);
  if (!t) return;
  e.preventDefault();
  sh.querySelectorAll('.dropok,.dropng').forEach(x => x !== t.td && x.classList.remove('dropok', 'dropng'));
  t.td.classList.toggle('dropok', t.ok);
  t.td.classList.toggle('dropng', !t.ok);
  e.dataTransfer.dropEffect = t.ok ? (isCopy(e) ? 'copy' : 'move') : 'none';
});
sh.addEventListener('drop', e => {
  const t = dropTarget(e);
  if (!t) return;
  e.preventDefault();
  const d = drag;
  if (!t.ok) {
    if (t.t != null) {
      msg(
        `${nm0(t.it)}の${t.l}班には、もう${kindName[d.k] || 'PVP'}のマスがあります。${t.cp ? 'コピーは空いている班に置いてください' : '別の班か時間に置いてください'}`,
      );
      return;
    }
    msg(d.k === 'p' ? 'PVPのマスはPVPの行にだけ置けます' : 'マルチボス・階層のマスはPVPの行には置けません');
    return;
  }
  const si = state.items[d.i],
    sb = d.k === 'p' ? si.cells : si[d.k],
    db = t.it.type === 'pvp' ? t.it.cells : t.it[d.k];
  if (t.t != null) {
    const nst = mmss(t.t),
      same = sb === db && d.l === t.l;
    if (same && sec(sb[d.l].st) === t.t) return;
    if (!same && db[t.l]) {
      msg(
        `${nm0(t.it)}の${t.l}班には、もう${kindName[d.k] || 'PVP'}のマスがあります。別の班か時間に置いてください`,
      );
      return;
    }
    if (t.cp) {
      const src = sb[d.l],
        t2 = ctReady(src.m || [], Math.max(t.t, sec(src.st) < 1e9 ? sec(src.st) : 0));
      // 遅らせた時間のLvに入れる（その班が空いていれば）
      let it2 = t.it;
      if (d.k !== 'p' && t2 !== t.t) {
        const i2 = lvAt(t2),
          c2 = state.items[i2];
        if (c2 && c2.type === 'lv' && !c2[d.k][t.l]) it2 = c2;
      }
      const db2 = d.k === 'p' ? it2.cells : it2[d.k],
        st2 = mmss(t2);
      commit(() => {
        const c = clone(src);
        c.st = st2;
        db2[t.l] = c;
      });
      msg(
        `${nm0(it2)} ${t.l}班・${st2}にコピーしました${t2 !== t.t ? `（クールタイム明けに合わせて ${nst} → ${st2}）` : ''}。元のマスはそのままです`,
      );
    } else {
      commit(() => {
        const c = sb[d.l];
        c.st = nst;
        if (!same) delete sb[d.l];
        db[t.l] = c;
      });
      msg(`${nm0(t.it)} ${t.l}班・${nst}に移動しました（元に戻すで取り消せます）`);
    }
    return;
  }
  if (sb === db && d.l === t.l) return;
  const nm = x => (x.type === 'pvp' ? 'PVP' : x.lv);
  if (isCopy(e)) {
    commit(() => {
      db[t.l] = clone(sb[d.l]);
    });
    msg(`${nm(t.it)} ${t.l}班にコピーしました（開始時間はそのままです）`);
  } else {
    commit(() => {
      const tmp = db[t.l];
      db[t.l] = sb[d.l];
      if (tmp) sb[d.l] = tmp;
      else delete sb[d.l];
    });
    msg(`${nm(t.it)} ${t.l}班に移動しました${''}（元に戻すで取り消せます）`);
  }
});
/* キーボード：Ctrl+Z 元に戻す／Ctrl+Y・Ctrl+Shift+Z やり直す／Ctrl+F 名前で探す */
addEventListener('keydown', e => {
  if (ov.classList.contains('on')) return;
  const tg = e.target.tagName;
  if (/INPUT|TEXTAREA|SELECT/.test(tg) && e.target.id !== 'q') return;
  const c = e.ctrlKey || e.metaKey,
    k = e.key.toLowerCase();
  if (c && k === 'z' && !e.shiftKey && e.target.id !== 'q') {
    e.preventDefault();
    $('undo').click();
  } else if (c && (k === 'y' || (k === 'z' && e.shiftKey)) && e.target.id !== 'q') {
    e.preventDefault();
    $('redo').click();
  } else if (c && k === 'f') {
    e.preventDefault();
    $('q').focus();
    $('q').select();
  }
});

async function saveFile(filename, data) {
  if (dl) {
    await dl.save({ filename, data });
    return;
  }
  const blob = data instanceof Blob ? data : new Blob([data], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 2000);
}
