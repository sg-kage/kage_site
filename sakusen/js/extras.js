/* 作戦表メーカー：進行モード（戦争中に「いま」と「次」を出す）・テキストでコピー */

/* ---------- 共通 ---------- */
const LIVEKEY = 'sakusen-live';
const loadLive = () => {
  try {
    return JSON.parse(localStorage.getItem(LIVEKEY) || '{}') || {};
  } catch (e) {
    return {};
  }
};
const saveLive = v => {
  try {
    localStorage.setItem(LIVEKEY, JSON.stringify(v));
  } catch (e) {}
};
// 時計の時刻（22:00 / 22:00:15）
const clockOf = (startMs, t) => {
  const d = new Date(startMs + t * 1000);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
};
// 「22:00」「22:00:15」→ 今日（または直近）のその時刻
const parseClock = v => {
  const m = String(v || '')
    .replace(/[０-９：]/g, c => (c === '：' ? ':' : String.fromCharCode(c.charCodeAt(0) - 65248)))
    .trim()
    .match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const d = new Date();
  d.setHours(+m[1], +m[2], +(m[3] || 0), 0);
  // 12時間以上先なら前の日（日をまたいだとき）
  if (d.getTime() - Date.now() > 12 * 3600e3) d.setDate(d.getDate() - 1);
  return d.getTime();
};
// 表のマスを時間順に（班の数の外は除く）
const timeline = () =>
  cards()
    .filter(x => x.l <= state.teams && sec(x.cell.st) < 1e9)
    .map(x => {
      const s = sec(x.cell.st),
        d = sec(x.cell.t);
      return { ...x, s, e: s + (d < 1e9 ? d : 30) };
    })
    .sort((a, b) => a.s - b.s || a.l - b.l);
// 実際にかかった時間の記録：{ c: {Lv番号: [秒,…]}, k: {…} }
const ACTKEY = 'sakusen-actual';
const loadAct = () => {
  try {
    const v = JSON.parse(localStorage.getItem(ACTKEY) || '{}') || {};
    return { c: v.c || {}, k: v.k || {} };
  } catch (e) {
    return { c: {}, k: {} };
  }
};
const saveAct = v => {
  try {
    localStorage.setItem(ACTKEY, JSON.stringify(v));
  } catch (e) {}
};
const median = a => {
  const b = [...a].sort((x, y) => x - y),
    m = b.length >> 1;
  return b.length ? (b.length % 2 ? b[m] : Math.round((b[m - 1] + b[m]) / 2)) : null;
};
const actCount = () => {
  const A = loadAct();
  return ['c', 'k'].reduce((t, k) => t + Object.values(A[k]).reduce((u, a) => u + a.length, 0), 0);
};
// 出番のお知らせ（音と振動）
let actx = null;
const beep = () => {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25].forEach(d => {
      const o = actx.createOscillator(),
        g = actx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.25, actx.currentTime + d);
      g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + d + 0.2);
      o.connect(g).connect(actx.destination);
      o.start(actx.currentTime + d);
      o.stop(actx.currentTime + d + 0.22);
    });
  } catch (e) {}
  try {
    navigator.vibrate?.([200, 100, 200]);
  } catch (e) {}
};
const memList = x => (x.cell.m || []).map(v => (memBk(v) ? `（${memName(v)}）` : memName(v)));
const kindJa = x => kindName[x.kind] || 'PVP';

/* ---------- 進行モード ---------- */
let liveTimer = null,
  wake = null;
function openLive() {
  const L = loadLive();
  const names = state.roster.filter(r => r.name);
  const el = document.createElement('div');
  el.className = 'live';
  el.id = 'livep';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', '進行モード');
  el.innerHTML = `<div class="lv-top">
      <b class="lv-title">進行モード</b>
      <label>開始の時刻 <input id="lv-at" type="text" inputmode="numeric" placeholder="22:00" value="${L.start ? esc(clockOf(L.start, 0)) : ''}"></label>
      <button type="button" id="lv-now">いま開始</button>
      <span class="lv-adj"><button type="button" data-adj="-1">−1秒</button><button type="button" data-adj="1">＋1秒</button></span>
      <label>表示 <select id="lv-who"><option value="">全員</option>${names
        .map(r => `<option value="${r.no}"${+L.who === r.no ? ' selected' : ''}>${esc(r.name)}</option>`)
        .join('')}</select></label>
      <label class="ck"><input type="checkbox" id="lv-bell"${L.bell ? ' checked' : ''}> 出番の10秒前に知らせる（音・振動）</label>
      <button type="button" id="lv-x" class="lv-x">閉じる</button>
    </div>
    <div class="lv-clock"><span id="lv-el">--:--</span><small id="lv-left"></small></div>
    <div class="lv-cols"><section><h3>いま</h3><div id="lv-now-list"></div></section><section><h3>次</h3><div id="lv-next-list"></div></section></div>
    <p class="lv-hint" id="lv-rec"></p>
    <p class="lv-hint">マスが終わったら「終わった」を押すと、実際にかかった時間を記録します。記録はテンプレ作成の「記録から入れる」で、Lvごとのタイマーに使えます。お知らせは「表示」で名前を選んだときに、その人の出番だけ鳴らします。</p>
    <p class="lv-hint">開始の時刻を入れるか「いま開始」を押すと、戦争が始まってからの時間で「いま入るマス」と「次のマス」を出します。ずれていたら ±1秒 で合わせてください。この画面はこのブラウザに覚えておきます。</p>`;
  document.body.append(el);
  document.body.classList.add('living');
  const set = patch => {
    Object.assign(L, patch);
    saveLive(L);
    tick();
  };
  $('lv-at').addEventListener('change', e => {
    const t = parseClock(e.target.value);
    if (t == null) {
      msg('開始の時刻は「22:00」や「22:00:15」の形で入れてください');
      return;
    }
    set({ start: t });
  });
  $('lv-now').onclick = () => {
    set({ start: Date.now() });
    $('lv-at').value = clockOf(L.start, 0);
  };
  el.querySelectorAll('[data-adj]').forEach(b => (b.onclick = () => {
    if (!L.start) return;
    set({ start: L.start - +b.dataset.adj * 1000 });
    $('lv-at').value = clockOf(L.start, 0);
  }));
  $('lv-who').onchange = e => set({ who: e.target.value });
  $('lv-bell').onchange = e => {
    set({ bell: e.target.checked });
    if (e.target.checked) {
      beep(); // 音を出せるように、ここで一度鳴らしておく
      if (!L.who) msg('お知らせは「表示」で名前を選ぶと、その人の出番で鳴ります');
    }
  };
  const rang = new Set();
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-done]');
    if (!b || !L.start) return;
    const [kind, lv, s0] = b.dataset.done.split('|'),
      dur = Math.floor((Date.now() - L.start) / 1000) - +s0;
    if (!(dur > 0 && dur < 600)) return;
    const A = loadAct();
    (A[kind][lv] = A[kind][lv] || []).push(dur);
    saveAct(A);
    b.closest('.lv-row').classList.add('done');
    b.textContent = `記録 ${mmss(dur)}`;
    b.disabled = true;
    done.add(b.dataset.done);
    tick();
  });
  const done = new Set();
  $('lv-x').onclick = closeLive;
  try {
    navigator.wakeLock?.request('screen').then(w => (wake = w)).catch(() => {});
  } catch (e) {}
  const row = (x, now) => {
    if (now == null)
      return `<div class="lv-row ${x.kind}"><div class="lv-when"><b>${esc(x.cell.st)}</b></div><div class="lv-what"><b>${esc(x.nm)} ${esc(kindJa(x))} ${x.l}班</b><span>${esc(memList(x).join('・') || 'メンバーなし')}</span></div></div>`;
    const left = x.s - now,
      soon = left > 0 && left <= 30;
    const mine = L.who ? (x.cell.m || []).some(v => v.p === +L.who) : false;
    return `<div class="lv-row ${x.kind}${soon ? ' soon' : ''}${mine ? ' mine' : ''}">
      <div class="lv-when">${left > 0 ? `あと <b>${mmss(left)}</b>` : `残り <b>${mmss(Math.max(0, x.e - now))}</b>`}<small>${esc(x.cell.st)}${L.start ? `（${clockOf(L.start, x.s)}）` : ''}</small></div>
      <div class="lv-what"><b>${esc(x.nm)} ${esc(kindJa(x))} ${x.l}班</b><span>${esc(memList(x).join('・') || 'メンバーなし')}</span></div>
      ${left <= 0 && x.kind !== 'p' ? (() => {
        const key = `${x.kind}|${lvNum(x.nm)}|${x.s}`;
        return done.has(key) ? '<span class="lv-done">記録しました</span>' : `<button type="button" class="lv-fin" data-done="${key}">終わった</button>`;
      })() : ''}</div>`;
  };
  function tick() {
    if (!document.getElementById('livep')) return;
    const all = timeline().filter(x => !L.who || (x.cell.m || []).some(v => v.p === +L.who));
    if (!L.start) {
      $('lv-el').textContent = '--:--';
      $('lv-left').textContent = '開始の時刻を入れてください';
      $('lv-now-list').innerHTML = '';
      $('lv-next-list').innerHTML = all.slice(0, 6).map(x => row(x, null)).join('') || '<p>マスがありません</p>';
      return;
    }
    const now = Math.floor((Date.now() - L.start) / 1000);
    $('lv-el').textContent = now < 0 ? `-${mmss(-now)}` : mmss(Math.min(now, 3600));
    $('lv-left').textContent = now < 0 ? '開始まで' : now >= 3600 ? '終わりました' : `残り ${mmss(3600 - now)}`;
    if (L.bell && L.who)
      all.forEach(x => {
        const left = x.s - now,
          key = x.ix + '|' + x.kind + '|' + x.l + '|' + x.s;
        if (left <= 10 && left > 0 && !rang.has(key) && (x.cell.m || []).some(v => v.p === +L.who)) {
          rang.add(key);
          beep();
        }
      });
    $('lv-rec').textContent = actCount() ? `実際にかかった時間の記録：${actCount()}件` : '';
    const cur = all.filter(x => x.s <= now && now < x.e),
      nxt = all.filter(x => x.s > now).slice(0, 6);
    $('lv-now-list').innerHTML = cur.map(x => row(x, now)).join('') || '<p class="lv-none">いま入るマスはありません</p>';
    $('lv-next-list').innerHTML = nxt.map(x => row(x, now)).join('') || '<p class="lv-none">このあとのマスはありません</p>';
  }
  tick();
  clearInterval(liveTimer);
  liveTimer = setInterval(tick, 250);
}
function closeLive() {
  clearInterval(liveTimer);
  liveTimer = null;
  try {
    wake?.release();
  } catch (e) {}
  wake = null;
  document.getElementById('livep')?.remove();
  document.body.classList.remove('living');
}
$('live').onclick = openLive;
addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.getElementById('livep')) closeLive();
});

/* ---------- テキストでコピー（Discord などに貼る） ---------- */
function planText(opt) {
  const L = loadLive(),
    useClock = opt.clock && L.start;
  const out = [`【${state.title || '作戦表'}】${state.sub ? ' ' + state.sub : ''}`];
  if (opt.notes) (state.notes || []).forEach(n => out.push('・' + String(n).replace(/^!/, '⚠ ')));
  let lv = '';
  timeline().forEach(x => {
    if (x.nm !== lv) {
      lv = x.nm;
      out.push('', `■ ${lv}`);
    }
    const t = useClock ? `${x.cell.st}（${clockOf(L.start, x.s)}）` : x.cell.st;
    out.push(`${t} ${kindJa(x)} ${x.l}班：${memList(x).join('・') || '—'}`);
  });
  if (opt.score) {
    const S = scores();
    out.push('', `理論値 ${yen(S.t)}（マルチボス ${yen(S.c)}／階層 ${yen(S.k)}）`);
  }
  return out.join('\n');
}
$('txt').onclick = () => {
  const L = loadLive();
  openDlg(
    `<h3>テキストでコピー</h3>
    <p class="hint">Discord などにそのまま貼れる形です。Lvごとに、開始の時間順に並べます。</p>
    <div class="row" style="flex-wrap:wrap;gap:12px;margin-top:6px">
      <label class="ck"><input type="checkbox" id="tx-n" checked> 注意書きを入れる</label>
      <label class="ck"><input type="checkbox" id="tx-s"> 理論値を入れる</label>
      <label class="ck"><input type="checkbox" id="tx-c"${L.start ? '' : ' disabled'}> 時計の時刻も入れる${L.start ? `（開始 ${esc(clockOf(L.start, 0))}）` : '（進行モードで開始の時刻を入れると使えます）'}</label>
    </div>
    <textarea id="tx-t" style="min-height:260px;font-size:13px" aria-label="コピーする文章"></textarea>
    <p class="hint" id="tx-len"></p>
    <div class="row"><button type="button" id="cn">閉じる</button><button type="button" class="ok" id="tx-go">コピー</button></div>`,
    '#tx-go',
  );
  const make = () => {
    const t = planText({ notes: $('tx-n').checked, score: $('tx-s').checked, clock: $('tx-c').checked });
    $('tx-t').value = t;
    $('tx-len').textContent = `${t.length}文字${t.length > 2000 ? '（Discordの1回の投稿は2000文字までなので、分けて貼ってください）' : ''}`;
  };
  ['tx-n', 'tx-s', 'tx-c'].forEach(id => ($(id).onchange = make));
  make();
  $('cn').onclick = closeDlg;
  $('tx-go').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('tx-t').value);
      msg('テキストをコピーしました');
    } catch (e) {
      $('tx-t').select();
      msg('コピーできなかったので、文章を選択しました。Ctrl+C でコピーしてください');
    }
  };
};

/* ---------- 欠席・入れ替え ---------- */
// 欠席の人をマスから外し、クールタイムがぶつからない人で埋める（入った回数が少ない人から）
function fillAbsent(absent) {
  const ct = ctSec(),
    abs = new Set(absent);
  const all = timeline().filter(x => x.kind !== 'p');
  const ent = new Map(); // 番号 → 入る時間の一覧
  all.forEach(x => (x.cell.m || []).forEach(v => v.p && !memBk(v) && !abs.has(v.p) && (ent.get(v.p) || ent.set(v.p, []).get(v.p)).push(x.s)));
  let out = 0,
    filled = 0,
    left = 0;
  all.forEach(x => {
    const m = x.cell.m || [];
    m.forEach((v, i) => {
      if (!v.p || !abs.has(v.p)) return;
      out++;
      const here = new Set(m.map(w => w.p).filter(Boolean));
      const cands = state.roster
        .map(r => r.no)
        .filter(no => !abs.has(no) && !here.has(no) && (ent.get(no) || []).every(e => Math.abs(e - x.s) >= ct))
        .sort((a, b) => (ent.get(a) || []).length - (ent.get(b) || []).length || a - b);
      if (cands.length) {
        const no = cands[0];
        m[i] = { p: no, bk: !!v.bk, pos: v.pos || '', col: v.col || '' };
        (ent.get(no) || ent.set(no, []).get(no)).push(x.s);
        filled++;
      } else {
        m[i] = null;
        left++;
      }
    });
    x.cell.m = m.filter(Boolean);
  });
  return { out, filled, left };
}
$('abs').onclick = () => {
  openDlg(
    `<h3>欠席・入れ替え</h3>
    <p class="hint">来られない人を選んで「外して埋める」を押すと、その人をすべてのマスから外し、クールタイムがぶつからない人（入る回数が少ない人から）で埋めます。埋められないところは空きます。元に戻すで戻せます。</p>
    <div class="absl">${state.roster
      .map(r => `<label class="ck"><input type="checkbox" value="${r.no}"> ${esc(r.name)}</label>`)
      .join('')}</div>
    <div class="row"><button type="button" id="cn">やめる</button><button type="button" class="ok" id="ab-go">外して埋める</button></div>`,
    '#ab-go',
  );
  $('cn').onclick = closeDlg;
  $('ab-go').onclick = () => {
    const ab = [...dlg.querySelectorAll('.absl input:checked')].map(x => +x.value);
    if (!ab.length) {
      msg('来られない人を選んでください');
      return;
    }
    let r;
    commit(() => {
      r = fillAbsent(ab);
      state.part = Math.max(1, (+state.part || state.roster.length) - ab.length);
    });
    closeDlg();
    msg(`${ab.map(pName).join('・')} を ${r.out}か所から外し、${r.filled}か所を別の人で埋めました${r.left ? `（${r.left}か所は埋められる人がいないので空きました）` : ''}。参加人数を ${state.part}人 にしました（元に戻すで戻せます）`);
  };
};
