/* 作戦表メーカー：マスの編集・Lvの編集・タイトル／注意書き */

/* dialogs */
const ov = $('ov'),
  dlg = $('dlg');
let back = null;
function openDlg(html, focus) {
  back = document.activeElement;
  dlg.className = 'dlg';
  dlg.innerHTML = html;
  ov.classList.add('on');
  const f = dlg.querySelector(focus || 'input,textarea,button');
  f && f.focus();
}
function closeDlg() {
  ov.classList.remove('on');
  dlg.innerHTML = '';
  back && back.focus && back.focus();
}
ov.addEventListener('click', e => {
  if (e.target === ov) closeDlg();
});
addEventListener('keydown', e => {
  if (e.key === 'Escape' && ov.classList.contains('on')) closeDlg();
});
const kindName = { c: 'マルチボス', k: '階層', p: 'PVP' };
function knownNames() {
  return state.roster.filter(r => r.name);
}
function topTimers() {
  const m = new Map();
  cards().forEach(x => {
    const t = String(x.cell.t || '').trim();
    if (t) m.set(t, (m.get(t) || 0) + 1);
  });
  return [...m.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(a => a[0]);
}
function memRow(x, kind) {
  const opts = state.roster
    .map(
      r =>
        `<option value="${r.no}"${x.p === r.no ? ' selected' : ''}>${r.no} ${esc(r.name || '（名前なし）')}</option>`,
    )
    .join('');
  return `<div class="mem" data-free="${x.p ? '' : esc(x.n || '')}"><select class="mp sel2" aria-label="メンバー"><option value="">— 選ぶ —</option>${opts}${!x.p && x.n ? `<option value="free" selected>${esc(x.n)}（名簿外）</option>` : ''}</select><label class="ck"><input type="checkbox" class="mb"${x.bk ? ' checked' : ''}> 予備凸</label><select class="mpos sel2" aria-label="位置"><option value="">位置</option>${['左', '中', '右'].map(p => `<option${x.pos === p ? ' selected' : ''}>${p}</option>`).join('')}</select><div class="sw" role="group" aria-label="色">${COL.map(([c, n]) => `<button type="button" class="${c}" data-c="${c}" aria-pressed="${(x.col || '') === c}">${n}</button>`).join('')}</div><button type="button" class="x" data-x aria-label="この人を消す">×</button></div>`;
}
const readMem = r => {
  const v = r.querySelector('.mp').value;
  const col = (r.querySelector('[aria-pressed=true]') || { dataset: { c: '' } }).dataset.c || '';
  if (v === 'free') return { n: r.dataset.free, col };
  if (!v) return null;
  return { p: +v, bk: r.querySelector('.mb').checked, pos: r.querySelector('.mpos').value, col };
};
function showCard(ix, kind, ln) {
  const it = state.items[ix];
  const c = (kind === 'p' ? it.cells : it[kind])[ln];
  if (!c) return;
  const x = { ix, kind, l: ln, cell: c, nm: it.type === 'pvp' ? 'PVP' : it.lv };
  openDlg(
    `<h3>${esc(x.nm)}・${ln}班</h3><div class="vc ${kind}${kcCls(kind)} big">${listCardInner(x, '')}</div><div class="row"><button type="button" class="ok" id="cn">閉じる</button></div>`,
    '#cn',
  );
  $('cn').onclick = closeDlg;
}
function editCell(ix, kind, ln) {
  const it = state.items[ix];
  if (kind === '?') {
    kind = !it.c[ln] ? 'c' : !it.k[ln] ? 'k' : null;
    if (!kind) {
      msg('この班のマスはマルチボスも階層も入っています。マスをタップして編集してください');
      return;
    }
  }
  let box = kind === 'p' ? it.cells : it[kind];
  const cell = box[ln] || { st: NEWST || '', t: '', m: [], notes: [] };
  const name = it.type === 'pvp' ? 'PVP' : it.lv;
  const kindSel =
    it.type === 'lv'
      ? `<label>種類</label><div class="sw" role="group" aria-label="種類" id="kd"><button type="button" data-kd="c" aria-pressed="${kind === 'c'}" style="width:auto;padding:0 14px">マルチボス</button><button type="button" data-kd="k" aria-pressed="${kind === 'k'}" style="width:auto;padding:0 14px;background:var(--kai);color:var(--kaiInk)">階層</button></div>`
      : '';
  const kcolSel = false
    ? `<div id="kcolw"><label>階層のマスの色</label><div class="sw" role="group" aria-label="階層のマスの色" id="kcol">${KCOL.map(([c, n]) => `<button type="button" class="${c}" data-kc="${c}" aria-pressed="${(kind === 'k' ? cell.col || '' : '') === c}" style="width:auto;padding:0 12px">${n}</button>`).join('')}</div></div>`
    : '';
  openDlg(
    `<h3>${esc(name)}・${ln}班</h3>${kindSel}${kcolSel}
  <div class="two"><div><label for="f-st">開始（経過時間）</label><input type="text" id="f-st" value="${esc(cell.st)}" placeholder="例 1:18" inputmode="text"></div>
  <div><label for="f-t">タイマー</label><input type="text" id="f-t" value="${esc(cell.t)}" placeholder="例 0:24"></div></div>
  <div class="nudge" id="ndg" aria-label="開始時間の微調整"><span>開始を</span><button type="button" data-nd="-10">−10秒</button><button type="button" data-nd="-2">−2秒</button><button type="button" data-nd="2">＋2秒</button><button type="button" data-nd="10">＋10秒</button></div>
  <div class="ctbox" id="ctb" aria-live="polite"></div>
  <div class="chips" id="tch" aria-label="よく使うタイマー"><span class="cl">よく使うタイマー</span>${topTimers()
    .map(t => `<button type="button" data-tv="${esc(t)}">${esc(t)}</button>`)
    .join('')}</div>
  ${
    kind !== 'p'
      ? `<label>メンバー</label><div id="mems">${(cell.m.length ? cell.m : [{ p: 0, col: '' }]).map(x => memRow(x, kind)).join('')}</div>
  <div class="row" style="margin-top:4px"><button type="button" id="addm">＋ 人を追加</button></div>
  <details class="nk"><summary>名簿からタップで選ぶ</summary><div class="chips" id="nch">${knownNames()
    .map(r => `<button type="button" data-nv="${r.no}">${r.no} ${esc(r.name)}</button>`)
    .join(
      '',
    )}</div><p class="hint">名前を変えたいときは、上の「メンバー（20人）」で直すと全部のマスに反映されます。</p></details>
  <p class="hint">マルチボスは人ごとに色を付けます（付けなくても大丈夫です）。表では赤→緑→黄→青→なしの順に並びます。階層はマス全体に1色を付けます。</p>
  `
      : ''
  }
  <label for="f-n">メモ（1行に1つ。先頭に★を付けると赤字）</label><textarea id="f-n">${esc((cell.notes || []).join('\n'))}</textarea>
  <div class="row">${box[ln] ? '<button type="button" id="cpc">このマスをコピー</button>' : ''}${clip && !box[ln] ? '<button type="button" id="psc">コピーしたマスを貼る</button>' : ''}<button type="button" class="del" id="clr">このマスを空にする</button><button type="button" id="cn">やめる</button><button type="button" class="ok" id="ok">保存</button></div>`,
    '#f-st',
  );
  const mems = $('mems');
  if (mems) {
    mems.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-x')) {
        b.closest('.mem').remove();
        return;
      }
      if ('c' in b.dataset) {
        b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      }
    });
    $('addm').onclick = () => {
      mems.insertAdjacentHTML('beforeend', memRow({ p: 0, col: '' }, kind));
      mems.lastElementChild.querySelector('select').focus();
    };
    $('nch').addEventListener('click', e => {
      const b = e.target.closest('[data-nv]');
      if (!b) return;
      const no = b.dataset.nv;
      const empty = [...mems.querySelectorAll('.mp')].find(i => !i.value);
      if (empty) empty.value = no;
      else mems.insertAdjacentHTML('beforeend', memRow({ p: +no, col: '' }, kind));
      msg(pName(+no) + ' を追加しました');
    });
  }
  $('tch').addEventListener('click', e => {
    const b = e.target.closest('[data-tv]');
    if (b) $('f-t').value = b.dataset.tv;
  });
  $('ndg').addEventListener('click', e => {
    const b = e.target.closest('[data-nd]');
    if (!b) return;
    const t = sec($('f-st').value);
    if (t >= 1e9) {
      msg('先に開始時間を入れてください');
      return;
    }
    $('f-st').value = mmss(Math.max(0, t + +b.dataset.nd));
    ctHelp();
  });
  // クールタイムの目安：このマスのメンバーが前に入った時刻から、いつ入れるかを出す
  const ctHelp = () => {
    const box = $('ctb');
    if (!box) return;
    const st = sec($('f-st').value),
      ct = ctSec(),
      cb = !!state.ctBackup;
    const ms = mems ? [...mems.querySelectorAll('.mem')].map(readMem).filter(Boolean) : [];
    if (!ms.length || st >= 1e9) {
      box.innerHTML = '';
      return;
    }
    const others = cards().filter(x => !(x.ix === ix && x.l === ln && x.kind === kind));
    let need = 0;
    const rows = ms
      .map(v => {
        const me = { name: memName(v), key: memKey(v), bk: memBk(v) };
        if (me.bk && !cb) return `<li>${esc(me.name)}：予備凸のため数えません</li>`;
        const prev = others
          .flatMap(x => (x.cell.m || []).map(w => ({ key: memKey(w), bk: memBk(w), s: sec(x.cell.st), x })))
          .filter(o => o.key === me.key && (cb || !o.bk) && o.s < 1e9 && o.s <= st)
          .sort((a, b) => b.s - a.s)[0];
        if (!prev) return `<li>${esc(me.name)}：これより前の担当なし</li>`;
        const ok = prev.s + ct;
        need = Math.max(need, ok);
        const bad = st < ok;
        return `<li class="${bad ? 'w' : ''}">${bad ? '⚠ ' : ''}${esc(me.name)}：前回 ${mmss(prev.s)}（${esc(prev.x.nm)}）→ CT明け ${mmss(ok)}</li>`;
      })
      .join('');
    box.innerHTML = `<ul>${rows}</ul>${need > st ? `<div class="row" style="margin-top:4px"><button type="button" id="ctfix">開始を ${mmss(need)} にする（全員のCT明け）</button></div>` : ''}`;
    const f = $('ctfix');
    if (f)
      f.onclick = () => {
        $('f-st').value = mmss(need);
        ctHelp();
      };
  };
  $('f-st').addEventListener('input', ctHelp);
  if (mems) {
    mems.addEventListener('input', ctHelp);
    mems.addEventListener('change', ctHelp);
    mems.addEventListener('click', () => setTimeout(ctHelp));
    $('nch').addEventListener('click', () => setTimeout(ctHelp));
  }
  ctHelp();
  let nk = kind;
  const setK = k => {
    nk = k;
    dlg.classList.toggle('kk', k !== 'c');
  };
  setK(kind);
  let kc = '';
  const kcb = $('kcol');
  if (kcb)
    kcb.addEventListener('click', e => {
      const b = e.target.closest('[data-kc]');
      if (!b) return;
      kcb.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      kc = b.dataset.kc;
    });
  const kd = $('kd');
  if (kd)
    kd.addEventListener('click', e => {
      const b = e.target.closest('[data-kd]');
      if (!b) return;
      kd.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      setK(b.dataset.kd);
    });
  $('cn').onclick = closeDlg;
  if ($('cpc'))
    $('cpc').onclick = () => {
      startClip(kind, box[ln], `${name} ${kindName[kind]}・${ln}班`);
      closeDlg();
    };
  if ($('psc'))
    $('psc').onclick = () => {
      closeDlg();
      pasteTo(ix, kind, ln);
    };
  $('clr').onclick = () => {
    commit(() => {
      delete box[ln];
    });
    closeDlg();
    msg('マスを空にしました（元に戻すで復元できます）');
  };
  $('ok').onclick = () => {
    const m = mems
      ? [...mems.querySelectorAll('.mem')]
          .map(readMem)
          .filter(Boolean)
          .map(v => (nk === 'c' ? v : { ...v, col: '' }))
      : [];
    const v = {
      st: $('f-st').value.trim(),
      t: $('f-t').value.trim(),
      m,
      notes: $('f-n')
        .value.split('\n')
        .map(s => s.trim())
        .filter(Boolean),
    };
    delete v.col;
    if (nk !== kind && it[nk][ln]) {
      msg('この班には、もう' + kindName[nk] + 'のマスがあります');
      return;
    }
    commit(() => {
      delete box[ln];
      if (!v.st && !v.t && !m.length && !v.notes.length) return;
      (kind === 'p' ? it.cells : it[nk])[ln] = v;
    });
    closeDlg();
  };
}
function editRow(ix) {
  const it = state.items[ix];
  const top =
    it.type === 'div'
      ? `<h3>時間・スコアの区切り</h3><div class="two"><div><label for="f-d">時間帯</label><input type="text" id="f-d" value="${esc(it.d)}" placeholder="例 0〜5分"></div><div><label for="f-s">目標スコア</label><input type="text" id="f-s" value="${esc(it.s)}" placeholder="例 900,000"></div></div>`
      : it.type === 'pvp'
        ? '<h3>PVPの行</h3>'
        : `<h3>Lvの行</h3><label for="f-lv">名前</label><input type="text" id="f-lv" value="${esc(it.lv)}">`;
  openDlg(`${top}
  <label>並べ替え・追加</label>
  <div class="row" style="margin-top:0"><button type="button" data-m="-1">↑ 上のLvと入れ替え</button><button type="button" data-m="1">↓ 下のLvと入れ替え</button></div>
  ${it.type !== 'div' ? `<label for="f-sh">この行を下に複製（開始時間をずらす）</label><div class="row" style="margin-top:0;align-items:center"><input type="text" id="f-sh" value="+5:00" style="width:8em" aria-label="ずらす時間"><button type="button" id="dup">複製する</button></div><p class="hint">例：+5:00 で5分後、0:00 でそのまま。メンバーやメモもそのまま写ります。</p>` : ''}
  ${it.type !== 'div' ? `<label for="f-ms">このLvの開始時間をまとめてずらす</label><div class="row" style="margin-top:0;align-items:center"><input type="text" id="f-ms" value="" placeholder="例 +0:10 / -0:05" style="width:9em" aria-label="ずらす時間"><button type="button" id="mv">ずらす</button><label class="ck"><input type="checkbox" id="f-after"> 下のLvもぜんぶ</label></div>` : ''}
  <div class="row"><button type="button" data-ins="lv">下にLvを追加</button><button type="button" data-ins="pvp">下にPVP行</button></div>
  <div class="row"><button type="button" class="del" id="rm">この行を消す</button><button type="button" id="cn">閉じる</button><button type="button" class="ok" id="ok">保存</button></div>`);
  const apply = () => {
    if (it.type === 'div') {
      it.d = $('f-d').value.trim();
      it.s = $('f-s').value.trim();
    } else if (it.type === 'lv') {
      it.lv = $('f-lv').value.trim() || it.lv;
    }
  };
  dlg.querySelectorAll('[data-m]').forEach(
    b =>
      (b.onclick = () => {
        const j = ix + +b.dataset.m;
        if (j < 0 || j >= state.items.length) return;
        commit(() => {
          apply();
          const A = state.items[ix],
            B = state.items[j];
          if (A.type === 'lv' && B.type === 'lv') {
            [A.c, B.c] = [B.c, A.c];
            [A.k, B.k] = [B.k, A.k];
          } else {
            const [x] = state.items.splice(ix, 1);
            state.items.splice(j, 0, x);
          }
        });
        closeDlg();
        const A = state.items[ix],
          B = state.items[j];
        if (A.type === 'lv' && B.type === 'lv')
          msg(`${B.lv}と${A.lv}の中身を入れ替えました（Lvの番号はそのまま。元に戻すで取り消せます）`);
      }),
  );
  dlg.querySelectorAll('[data-ins]').forEach(
    b =>
      (b.onclick = () => {
        commit(() => {
          apply();
          state.items.splice(ix + 1, 0, newItem(b.dataset.ins));
        });
        closeDlg();
      }),
  );
  $('rm').onclick = () => {
    commit(() => state.items.splice(ix, 1));
    closeDlg();
    msg('行を消しました（元に戻すで復元できます）');
  };
  if ($('mv'))
    $('mv').onclick = () => {
      const d = parseShift($('f-ms').value);
      if (!d) {
        msg('「+0:10」のように入れてください');
        return;
      }
      const all = $('f-after').checked;
      commit(() => {
        apply();
        state.items.forEach((x, j) => {
          if (j < ix || (!all && j !== ix)) return;
          const bs = x.type === 'pvp' ? [x.cells] : x.type === 'lv' ? [x.c, x.k] : [];
          bs.forEach(b => Object.values(b).forEach(c => (c.st = shiftT(c.st, d))));
        });
      });
      closeDlg();
      msg(`開始時間を${$('f-ms') ? '' : ''}${d > 0 ? '+' : '-'}${mmss(Math.abs(d))}ずらしました`);
    };
  if ($('dup'))
    $('dup').onclick = () => {
      const d = parseShift($('f-sh').value);
      commit(() => {
        apply();
        const x = clone(it);
        if (x.type === 'lv') {
          const m = String(x.lv).match(/^(.*?)(\d+)(\D*)$/);
          x.lv = m ? m[1] + (+m[2] + 1) + m[3] : x.lv + '（複製）';
          ['c', 'k'].forEach(k => Object.values(x[k]).forEach(c => (c.st = shiftT(c.st, d))));
        } else Object.values(x.cells).forEach(c => (c.st = shiftT(c.st, d)));
        state.items.splice(ix + 1, 0, x);
      });
      closeDlg();
      msg('行を複製しました。ちがうところだけ直してください');
    };
  $('cn').onclick = closeDlg;
  $('ok').onclick = () => {
    commit(apply);
    closeDlg();
  };
}
$('meta').onclick = () => {
  openDlg(`<h3>タイトル・注意書き</h3><label for="f-ti">タイトル</label><input type="text" id="f-ti" value="${esc(state.title)}">
  <label for="f-su">サブタイトル</label><input type="text" id="f-su" value="${esc(state.sub)}">
  <label for="f-sc">スコア表：1行に「Lv,マルチボス,階層」</label><textarea id="f-sc" style="min-height:120px;font-size:13px">${esc(
    scoreTable()
      .map(r => r.join(','))
      .join('\n'),
  )}</textarea><p class="hint">表にないLvは、それより下でいちばん近いLvのスコアで計算します。いまの表は${(() => {
    const l = state.items
      .filter(i => i.type === 'lv')
      .map(i => lvNum(i.lv))
      .filter(Boolean);
    return l.length ? `Lv${Math.min(...l)}〜Lv${Math.max(...l)}` : 'Lvなし';
  })()}なので、それ以外のLvを変えても理論値は変わりません。</p>
  <div class="row" style="gap:8px;align-items:center"><label for="f-mc" style="margin:0">人数　マルチボス</label><input type="number" id="f-mc" min="1" max="20" value="${mult('c')}" style="width:70px"><label for="f-mk" style="margin:0">階層</label><input type="number" id="f-mk" min="1" max="20" value="${mult('k')}" style="width:70px"></div><p class="hint">人が入っていないマスを、この人数で見込みます。</p>
  <label>階層のマスの色（ぜんぶ同じ色になります）</label><div class="sw" role="group" aria-label="階層のマスの色" id="f-kc">${KCOL.filter(
    c => c[0],
  )
    .map(
      ([c, n]) =>
        `<button type="button" class="${c}" data-kc="${c}" aria-pressed="${kcolOf() === c}" style="width:auto;padding:0 12px">${n}</button>`,
    )
    .join('')}</div>
  <label for="f-pn2">参加人数（殴れる回数の計算に使います）</label><input type="text" id="f-pn2" inputmode="numeric" value="${partN()}">
  <label for="f-ct">クールタイム（入った瞬間から）</label><input type="text" id="f-ct" value="${esc(state.ct || '5:00')}" placeholder="5:00">
  <label for="f-tm">班の数（1〜10）</label><input type="text" id="f-tm" inputmode="numeric" value="${state.teams}">
  <label for="f-no">注意書き（1行に1つ。先頭に ! を付けると赤い線で強調）</label><textarea id="f-no" style="min-height:180px">${esc(state.notes.join('\n'))}</textarea>
  <div class="row"><button type="button" id="cn">やめる</button><button type="button" class="ok" id="ok">保存</button></div>`);
  $('cn').onclick = closeDlg;
  {
    const kb = $('f-kc');
    if (kb)
      kb.addEventListener('click', e => {
        const b = e.target.closest('[data-kc]');
        if (!b) return;
        kb.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      });
  }
  $('ok').onclick = () => {
    const tm = Math.min(10, Math.max(1, parseInt($('f-tm').value) || 9));
    const scs = $('f-sc')
      .value.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248))
      .replace(/[，．]/g, c => (c === '，' ? ',' : '.'))
      .split('\n')
      .map(l => l.split(/[,\t、 ]+/).map(x => +String(x).replace(/[^\d.]/g, '')))
      .filter(r => r.length >= 3 && r[0] > 0)
      .map(r => [r[0], r[1] || 0, r[2] || 0])
      .sort((a, b) => a[0] - b[0]);
    const mc = parseInt($('f-mc').value) || 3,
      mk = parseInt($('f-mk').value) || 5;
    const pn = Math.min(20, Math.max(1, parseInt($('f-pn2').value) || 20));
    const kcv = (dlg.querySelector('#f-kc [aria-pressed=true]') || { dataset: { kc: kcolOf() } }).dataset.kc;
    commit(() => {
      state.kcol = kcv;
      state.part = pn;
      state.mult = { c: mc, k: mk };
      state.scores = scs.length ? scs : null;
      state.title = $('f-ti').value.trim();
      state.ct = sec($('f-ct').value) < 1e9 ? $('f-ct').value.trim() : '5:00';
      state.sub = $('f-su').value.trim();
      state.teams = tm;
      state.notes = $('f-no')
        .value.split('\n')
        .map(s => s.trim())
        .filter(Boolean);
    });
    closeDlg();
  };
};
