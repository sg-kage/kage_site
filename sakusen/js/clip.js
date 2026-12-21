/* 作戦表メーカー：マスのコピー＆貼り付け・名前で探す */

/* マスのコピー＆貼り付け */
let clip = null;
const cb = document.createElement('div');
cb.className = 'clipbar';
cb.hidden = true;
document.body.append(cb);
function startClip(kind, cell, label) {
  clip = { kind, cell: clone(cell) };
  cb.innerHTML = `<div><b>コピー中：${esc(label)}</b><span>貼り付けたいマスをタップ（何回でも貼れます）</span></div><label>開始時間をずらす <input type="text" id="cl-sh" value="" placeholder="例 +5:00" aria-label="貼るときに開始時間をずらす"></label><button type="button" id="cl-x">コピーをやめる</button>`;
  cb.hidden = false;
  document.body.classList.add('pasting');
  $('cl-x').onclick = endClip;
  msg('コピーしました。貼り付けたいマスをタップしてください');
}
function endClip() {
  clip = null;
  cb.hidden = true;
  document.body.classList.remove('pasting');
  msg('コピーをやめました');
}
function pasteTo(ix, kind, ln) {
  const it = state.items[ix];
  if (!it || it.type === 'div') return;
  const k =
    it.type === 'pvp' ? 'p' : clip.kind === 'p' ? (kind === 'c' || kind === 'k' ? kind : 'c') : clip.kind;
  const c = clone(clip.cell);
  c.st = shiftT(c.st, parseShift(($('cl-sh') || {}).value));
  if (k === 'p') {
    c.m = [];
  } else if (k === 'c') {
    delete c.col;
  } else if (k === 'k') {
    c.m = c.m.map(x => ({ ...x, col: '' }));
  }
  commit(() => {
    (k === 'p' ? it.cells : it[k])[ln] = c;
  });
  msg(
    `${it.type === 'pvp' ? 'PVP' : it.lv} ${kindName[k]}・${ln}班に貼り付けました（元に戻すで取り消せます）`,
  );
}
addEventListener('keydown', e => {
  if (e.key === 'Escape' && clip && !ov.classList.contains('on')) endClip();
});

/* 名前・番号で探す */
function hlite(scope) {
  const q = ($('q').value || '').trim().toLowerCase();
  (scope || $('sheet')).querySelectorAll('.cd').forEach(w => {
    const t = w.textContent.toLowerCase();
    w.classList.toggle('hit', !!q && t.includes(q));
    w.classList.toggle('dim', !!q && !t.includes(q));
  });
}
$('q').addEventListener('input', () => {
  if (viewMode() && vStyle === 'list') draw();
  else hlite();
});
