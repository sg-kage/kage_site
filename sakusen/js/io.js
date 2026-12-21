/* 作戦表メーカー：Excelと受け渡し・データの受け渡し（ファイル／文字／共有） */

/* Excel と受け渡し：1行＝1マス。列は「Lv・班・種類・開始・時間・色・メンバー…」 */
const XH = ['Lv', '班', '種類', '開始', '時間'];
const colJa = { red: '赤', green: '緑', yellow: '黄', blue: '青', white: '白' },
  colEn = Object.fromEntries(Object.entries(colJa).map(([k, v]) => [v, k]));
function toTSV() {
  const rows = [];
  let mx = 3;
  state.items.forEach(it => {
    if (it.type !== 'lv') return;
    [
      ['c', 'マルチボス'],
      ['k', '階層'],
    ].forEach(([k, kn]) =>
      Object.entries(it[k])
        .sort((a, b) => sec(a[1].st) - sec(b[1].st) || a[0] - b[0])
        .forEach(([l, c]) => {
          const ms = (c.m || []).map(v => {
            let t = v.p ? pName(v.p) : normName(v.n || '').name;
            if (k === 'c' && v.col && colJa[v.col]) t += '/' + colJa[v.col];
            return memBk(v) ? `（${t}）` : t;
          });
          mx = Math.max(mx, ms.length);
          rows.push([it.lv, l, kn, c.st || '', c.t || '', ...ms]);
        }),
    );
  });
  const head = [...XH, ...Array.from({ length: mx }, (_, i) => 'メンバー' + (i + 1))];
  return [head, ...rows].map(r => r.map(x => String(x).replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n');
}
function fromTSV(text) {
  const z = v =>
    String(v || '')
      .replace(/[０-９：]/g, c => (c === '：' ? ':' : String.fromCharCode(c.charCodeAt(0) - 65248)))
      .trim();
  let rows = String(text || '')
    .replace(/\r/g, '')
    .split('\n')
    .map(r => r.split('\t'))
    .filter(r => r.some(x => x.trim()));
  if (!rows.length) throw new Error('貼り付けた表が空です');
  // 見出しの行があれば、その順番で読む（なければ Lv・班・種類・開始・時間・色・メンバー… の順）
  let idx = { Lv: 0, 班: 1, 種類: 2, 開始: 3, 時間: 4 },
    mem0 = 5,
    mcols = null;
  const h = rows[0].map(x => x.trim());
  if (h.some(x => /^(Lv|LV|レベル|班|種類|開始)$/.test(x))) {
    idx = {};
    mcols = [];
    h.forEach((x, i) => {
      const k = /^(Lv|LV|レベル)$/.test(x)
        ? 'Lv'
        : /^班/.test(x)
          ? '班'
          : /^(種類|ボス)$/.test(x)
            ? '種類'
            : /^(開始|時刻|入る時間)$/.test(x)
              ? '開始'
              : /^(時間|タイマー|秒数)$/.test(x)
                ? '時間'
                : /^色$/.test(x)
                  ? '色'
                  : /^(メンバー|名前|人)/.test(x)
                    ? 'm'
                    : '';
      if (k === 'm') mcols.push(i);
      else if (k && idx[k] == null) idx[k] = i;
    });
    if (mcols.length) {
      const w = Math.max(...rows.map(r => r.length));
      for (let i = mcols[0] + 1; i < w; i++) if (!h[i] && !mcols.includes(i)) mcols.push(i);
      mcols.sort((a, b) => a - b);
    }
    rows = rows.slice(1);
    if (idx.Lv == null || idx['班'] == null) throw new Error('見出しに「Lv」と「班」の列が必要です');
  }
  const names = new Map((state.roster || []).map(r => [String(r.name).trim(), r.no]));
  const memOf = raw => {
    let t = z(raw);
    if (!t) return null;
    let bk = false;
    const m = t.match(/^[（(](.*)[）)]$/);
    if (m) {
      bk = true;
      t = m[1].trim();
    }
    let col = '';
    const cm = t.match(/^(.*?)[\/／]\s*(赤|緑|黄|青)$/);
    if (cm) {
      t = cm[1].trim();
      col = colEn[cm[2]];
    }
    const no =
      names.get(t) ??
      (/^#?(\d{1,2})(番)?$/.test(t) && +t.replace(/\D/g, '') >= 1 && +t.replace(/\D/g, '') <= ROSTER_N
        ? +t.replace(/\D/g, '')
        : null);
    return no ? { p: no, bk, pos: '', col } : { n: bk ? `（${t}）` : t, col };
  };
  const lvs = new Map(),
    errs = [];
  let teams = 1;
  rows.forEach((r, ri) => {
    const g = k => (idx[k] == null ? '' : z(r[idx[k]]));
    const line = ri + (mcols ? 2 : 1);
    const lvRaw = g('Lv');
    const n = parseInt(lvRaw.replace(/\D/g, ''));
    if (!n) {
      errs.push(`${line}行目：Lvが読めません`);
      return;
    }
    const ln = parseInt(g('班'));
    if (!(ln >= 1 && ln <= 10)) {
      errs.push(`${line}行目：班は1〜10で入れてください`);
      return;
    }
    const kr = g('種類');
    const k = /階層|^k$/i.test(kr) ? 'k' : /マルチ|カラーズ|^c$/i.test(kr) || !kr ? 'c' : null;
    if (!k) {
      errs.push(`${line}行目：種類は「マルチボス」か「階層」です`);
      return;
    }
    const st = g('開始'),
      tm = g('時間');
    if (st && sec(st) >= 1e9) {
      errs.push(`${line}行目：開始「${st}」が読めません（例 5:14）`);
      return;
    }
    const it = lvs.get(n) || { type: 'lv', lv: 'Lv' + n, c: {}, k: {} };
    lvs.set(n, it);
    if (it[k][ln]) {
      errs.push(`${line}行目：Lv${n}の${ln}班の${kindName[k]}が2つあります（あとの行を使いました）`);
    }
    const ms = (mcols || r.map((_, i) => i).filter(i => i >= mem0))
      .map(i => memOf(r[i]))
      .filter(Boolean)
      .map(v => (k === 'k' ? { ...v, col: '' } : v));
    const cell = { st: st ? mmss(sec(st)) : '', t: tm ? mmss(sec(tm)) || tm : '', m: ms, notes: [] };
    it[k][ln] = cell;
    teams = Math.max(teams, ln);
  });
  if (!lvs.size) throw new Error(errs[0] || '読める行がありませんでした');
  return {
    items: [...lvs.entries()].sort((a, b) => a[0] - b[0]).map(x => x[1]),
    teams,
    errs,
    rows: rows.length,
  };
}

/* データの受け渡し */
let db = null,
  plans = null,
  plansErr = '',
  plansTimer = null,
  canWrite = true;
(async () => {
  try {
    db = await window.claude?.use?.('db');
  } catch (e) {
    db = null;
  }
  if (!db) {
    plansErr = 'off';
    return;
  }
  plansTimer = setTimeout(() => {
    if (!plans) {
      plansErr = 'slow';
      refreshPlans();
    }
  }, 10000);
  db.collection('plans')
    .orderBy('updated', 'desc')
    .limit(100)
    .onSnapshot(
      q => {
        if (!q.metadata.fromCache) {
          clearTimeout(plansTimer);
          plansErr = '';
        }
        plans = q.docs.map(d => ({ id: d.id, ...d.data() }));
        refreshPlans();
      },
      e => {
        clearTimeout(plansTimer);
        plansErr = 'err';
        refreshPlans();
      },
    );
})();
const fmtT = t => {
  try {
    const d = new Date(t);
    return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  } catch (e) {
    return '';
  }
};
function refreshPlans() {
  const box = $('plist');
  if (!box) return;
  if (plansErr === 'off') {
    box.innerHTML =
      '<p class="hint">この表示では共有の保存場所を使えません（claude.ai にサインインして開くと使えます）。下のファイルか文字で受け渡してください。</p>';
    return;
  }
  if (!plans) {
    box.innerHTML = `<p class="hint">${plansErr === 'slow' ? '共有の保存場所に接続できていません。少し待つか、ファイルで受け渡してください。' : plansErr === 'err' ? '共有の保存場所を読み込めませんでした。' : '読み込み中…'}</p>`;
    return;
  }
  box.innerHTML = plans.length
    ? plans
        .map(
          p =>
            `<div class="pl"><div><b>${esc(p.name)}</b><small>${esc(fmtT(p.updated))} 保存</small></div><button type="button" data-ld="${esc(p.id)}">読み込む</button><button type="button" class="del" data-rm="${esc(p.id)}" aria-label="${esc(p.name)}を消す">消す</button></div>`,
        )
        .join('')
    : '<p class="hint">まだ何も保存されていません。</p>';
}
function confirmBox(text, okLabel, fn) {
  const c = $('conf');
  c.innerHTML = `<p>${esc(text)}</p><div class="row" style="margin-top:6px"><button type="button" id="c-no">やめる</button><button type="button" class="ok" id="c-yes">${esc(okLabel)}</button></div>`;
  c.hidden = false;
  $('c-no').onclick = () => {
    c.hidden = true;
  };
  $('c-yes').onclick = () => {
    c.hidden = true;
    fn();
  };
  $('c-yes').focus();
}
const useData = (v, label) => {
  if (!v || !Array.isArray(v.items)) throw 0;
  v.v = 2;
  v.items = v.items.filter(x => x.type !== 'div');
  v.teams = Math.min(10, Math.max(1, +v.teams || 9));
  migrate(v);
  commit(() => {
    state = Object.assign({ title: '', sub: '', teams: 9, notes: [] }, v);
  });
  closeDlg();
  msg(label + 'を読み込みました（元に戻すで前の状態に戻せます）');
};
$('more').onclick = () => {
  openDlg(
    `<h3>データの受け渡し</h3>
  <div id="conf" class="conf" hidden></div>
  <h4>① ファイルで渡す</h4>
  <p class="hint">.json ファイルを保存して、Discord などで送れます。受け取った人は「ファイルを読み込む」で開きます。</p>
  <div class="row" style="margin-top:4px"><button type="button" id="fs">ファイルに保存</button><label class="filebtn">ファイルを読み込む<input type="file" id="fl" accept=".json,application/json,text/plain"></label></div>
  <h4>② Excel と受け渡し</h4>
  <p class="hint">1行が1マスです。列は「Lv・班・種類（マルチボス／階層）・開始・時間・メンバー1・メンバー2…」。予備凸は（名前）、マルチボスの色は「名前/赤」。メンバーは名前か番号で入れます。まず「Excel用にコピー」でいまの表をExcelに貼ると形がわかります。</p>
  <div class="row" style="margin-top:4px"><button type="button" id="xc">Excel用にコピー</button></div>
  <textarea id="f-xl" style="min-height:90px;font-size:12px" placeholder="Excelで範囲を選んでコピーし、ここに貼り付け（見出しの行もいっしょに）" aria-label="Excelから貼り付け"></textarea>
  <div class="row" style="margin-top:4px"><button type="button" id="xl">貼り付けた表を反映</button></div>
  <h4>③ 文字で渡す</h4>
  <textarea id="f-js" style="min-height:90px;font-size:12px" aria-label="データ（文字）">${esc(JSON.stringify(state))}</textarea>
  <div class="row" style="margin-top:4px"><button type="button" id="cp">コピー</button><button type="button" id="ld">貼り付けた文字を読み込む</button></div>
  <div class="row">${
    (() => {
      try {
        return localStorage.getItem(OLDKEY);
      } catch (e) {
        return null;
      }
    })()
      ? '<button type="button" id="rs">前のバージョンで作ったデータを読み込む</button>'
      : ''
  }<button type="button" class="ok" id="cn">閉じる</button></div>`,
    '#f-pn',
  );
  refreshPlans();
  $('cn').onclick = closeDlg;
  if ($('sv'))
    $('sv').onclick = async () => {
      const name = $('f-pn').value.trim();
      if (!name) {
        msg('保存する名前を入れてください');
        return;
      }
      if (!db) {
        msg('この表示では共有の保存場所を使えません');
        return;
      }
      const ex = (plans || []).find(p => p.name === name);
      const go = async () => {
        const b = $('sv');
        b.disabled = true;
        try {
          const ref = ex ? db.collection('plans').doc(ex.id) : db.collection('plans').doc();
          await ref.set({ name, data: JSON.stringify(state), updated: Date.now() });
          msg(`「${name}」を共有の保存場所に保存しました`);
        } catch (e) {
          msg(
            e && e.code === 'invalid_argument'
              ? '保存する権限がありません。持ち主に共有で「参加者」以上にしてもらってください'
              : e && e.code === 'quota_exceeded'
                ? '保存場所がいっぱいです。古いものを消してください'
                : '保存できませんでした。もう一度押してください',
          );
        } finally {
          b && (b.disabled = false);
        }
      };
      ex ? confirmBox(`「${name}」はもうあります。上書きしますか？`, '上書きする', go) : go();
    };
  if ($('plist'))
    $('plist').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      const p = (plans || []).find(x => x.id === (b.dataset.ld || b.dataset.rm));
      if (!p) return;
      if (b.dataset.ld)
        confirmBox(
          `「${p.name}」を読み込むと、今の表は置き換わります（元に戻すで戻せます）。`,
          '読み込む',
          () => {
            try {
              useData(JSON.parse(p.data), `「${p.name}」`);
            } catch (e) {
              msg('このデータは読み込めませんでした');
            }
          },
        );
      else
        confirmBox(
          `「${p.name}」を共有の保存場所から消しますか？ 消すと元に戻せません。`,
          '消す',
          async () => {
            try {
              await db.collection('plans').doc(p.id).delete();
              msg(`「${p.name}」を消しました`);
            } catch (e) {
              msg(e && e.code === 'invalid_argument' ? '消す権限がありません' : '消せませんでした');
            }
          },
        );
    });
  $('fs').onclick = async () => {
    try {
      await saveFile(
        (state.title || '作戦表').replace(/[\\/:*?"<>|]/g, '') + '.json',
        JSON.stringify(state, null, 1),
      );
      msg('ファイルを保存しました');
    } catch (e) {
      msg(
        e && e.code === 'declined'
          ? '保存をやめました'
          : 'ファイルを保存できませんでした。②の文字で渡してください',
      );
    }
  };
  $('fl').onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      useData(JSON.parse(await f.text()), `「${f.name}」`);
    } catch (err) {
      msg('このファイルは読み込めませんでした');
    }
  };
  $('cp').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('f-js').value);
      msg('データをコピーしました');
    } catch (e) {
      $('f-js').select();
      msg('コピーできなかったので、文字を選択しました。長押しでコピーしてください');
    }
  };
  $('xc').onclick = async () => {
    const t = toTSV();
    try {
      await navigator.clipboard.writeText(t);
      msg('いまの表をExcel用にコピーしました。Excelで A1 を選んで貼り付けてください');
    } catch (e) {
      $('f-xl').value = t;
      $('f-xl').select();
      msg('コピーできなかったので、下の欄に出して選択しました。Ctrl+C でコピーしてください');
    }
  };
  $('xl').onclick = () => {
    let r;
    try {
      r = fromTSV($('f-xl').value);
    } catch (e) {
      msg(e.message || '読み込めませんでした');
      return;
    }
    const go = () => {
      commit(() => {
        state.items = r.items;
        state.teams = Math.max(state.teams, r.teams);
      });
      closeDlg();
      msg(
        `Excelの表を反映しました（${r.items.length}Lv、${r.rows}行。元に戻すで戻せます）` +
          (r.errs.length
            ? ` ／ 読めなかった行：${r.errs.slice(0, 3).join('、')}${r.errs.length > 3 ? ` ほか${r.errs.length - 3}件` : ''}`
            : ''),
      );
    };
    confirmBox(
      `いまの表のLvとマスを、貼り付けた表（${r.items.length}Lv）に置き換えます。タイトル・注意書き・メンバー名はそのままです。`,
      '反映する',
      go,
    );
  };
  $('ld').onclick = () => {
    try {
      useData(JSON.parse($('f-js').value), '貼り付けたデータ');
    } catch (e) {
      msg('読み込めませんでした。文字が欠けていないか確認してください');
    }
  };
  if ($('rs'))
    $('rs').onclick = () =>
      confirmBox(
        '前のバージョンで作ったデータを読み込みますか？ 今の表は置き換わります（元に戻すで戻せます）。',
        '読み込む',
        () => {
          try {
            useData(JSON.parse(localStorage.getItem(OLDKEY)), '前のバージョンのデータ');
          } catch (e) {
            msg('読み込めませんでした');
          }
        },
      );
};
