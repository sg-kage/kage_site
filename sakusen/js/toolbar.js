/* 作戦表メーカー：上のボタン（テーマ・テンプレ作成・全体クリア・メンバー・班の数・人ごとの予定） */

$('lvl').onclick = lvList;
const THEMEKEY = 'sakusen-theme';
const theme = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
function setTheme(t) {
  document.documentElement.dataset.theme = t === 'light' ? 'light' : 'dark';
  try {
    localStorage.setItem(THEMEKEY, theme());
  } catch (e) {}
  const s = $('theme');
  if (s) s.value = theme();
}
try {
  setTheme(localStorage.getItem(THEMEKEY) || 'dark');
} catch (e) {
  setTheme('dark');
}
$('theme').onchange = e => {
  setTheme(e.target.value);
  msg(theme() === 'light' ? '白にしました（PDFも白で作ります）' : '黒にしました（PDFも黒で作ります）');
};
$('tpl').onclick = () => {
  const o = { ...TPL, teams: state.teams };
  const fld = (id, lab, val, ex, num) =>
    `<div><label for="${id}">${lab}</label><input type="text" id="${id}" ${num ? 'inputmode="numeric"' : ''} value="${esc(String(val))}"><small class="ex">${ex}</small></div>`;
  openDlg(
    `<h3>テンプレ作成</h3>
  <p class="hint">作り方を選ぶと、下の「くらべる」に3つの作り方の理論値が出ます。いまの表は置き換わります（元に戻すで戻せます）。</p>
  <div class="tsec"><h4>0. 作り方</h4>${TPL_MODES.map(([v, n]) => `<label class="ck" style="display:block;margin:4px 0"><input type="radio" name="t-m" value="${v}"${(o.mode || 'rec') === v ? ' checked' : ''}> ${esc(n)}</label>`).join('')}
    <small class="ex">AIの作り方（上の2つ）は、60分ぎりぎりまで作ります。</small></div>
  <div class="tsec"><h4>1. 大きさ</h4><div class="two">

    ${fld('t-lv', '何Lvまで作る？', o.maxLv, '60分に入らないLvは作りません', 1)}</div>
    <p class="tw" id="t-w" hidden>⚠ Lv22以降はスコアが増えないのに、ボスは強くなります。上げすぎに注意してください。</p></div>
  <div class="tsec"><h4>2. 班（メンバーは班で固定）</h4><div class="two">${fld('t-kt', '1班の人数', o.kt, 'メンバー1から順に分けます（3なら 1班＝1〜3、2班＝4〜6…）', 1)}<div><label>班の数</label><p id="t-tn" style="margin:6px 0 0;font-weight:700"></p><small class="ex">20人 ÷ 1班の人数</small></div></div>
    <small class="ex">マスにはその班の人がそのまま入ります。マルチボスは1班で、階層は空いている班が入ります。あとからメンバーを動かしてもかまいません。</small>
    <table class="tcfg"><thead><tr><th>班</th><th>メンバー</th><th>マルチボス</th><th>最高Lv</th></tr></thead><tbody id="t-cfg"></tbody></table>
    <small class="ex">班ごとに「マルチボスに入れるか」と「どのLvまで入れるか」を決められます（空＝制限なし）。その班は最高Lvより上には入れません。この表はこのブラウザに覚えておきます。</small></div>
  <div class="tsec"><h4>3. 時間（分:秒）</h4>
    <div class="tl-fig" aria-hidden="true"><span class="c">Lv1 マルチボス</span><span class="a">→ 演出</span><span class="k">階層</span><span class="a">→ 演出</span><span class="c">Lv2 マルチボス</span><span class="a">→ …</span></div>
    <div class="two">${fld('t-f', 'Lv1のマルチボス開始', o.first, '戦争が始まってからの時間')}<div></div></div>
    <div class="two">${fld('t-tc', 'マルチボスのタイマー', o.tc, '1回にかかる時間')}${fld('t-tk', '階層のタイマー', o.tk, '1回にかかる時間')}</div>
    <div class="two">${fld('t-ef', '演出の時間', o.ef, 'マルチボス→階層、階層→次のLvのマルチボス の間（共通）')}<div></div></div>
    <label for="t-kts">階層のタイマー（Lvごと）</label><textarea id="t-kts" style="min-height:80px;font-size:13px" placeholder="例（Excelから2列をそのまま貼れます）&#10;1	0:30&#10;11	0:45&#10;21	1:20">${esc(loadKt())}</textarea>
    <div class="row" style="margin-top:4px;gap:6px"><button type="button" id="t-act">記録から入れる</button><button type="button" id="t-actx">記録を消す</button></div>
    <small class="ex" id="t-ktx">1行に「Lv　時間」。時間は 1:10 でも 70（秒）でもかまいません。書いていないLvは、それより下でいちばん近いLvの時間になります。何も書かなければ、上の「階層のタイマー」を全部のLvで使います。この欄はこのブラウザに覚えておきます。</small></div>
  <div class="tsec"><h4>4. 階層のお試し結果（なくてもかまいません）</h4>
    <textarea id="t-tr" style="min-height:80px;font-size:12px" placeholder="お試し結果の表を、見出しの「Lv1 Lv2 …」の行ごとコピーして貼り付け。素殴り・流し・無制限の表を続けて貼れます（見出しの行の左に「流し」などと書いてあれば分けて読みます）">${esc(loadTrial().text || '')}</textarea>
    <div class="two">${fld('t-ld', 'ロード時間（秒）', loadTrial().load ?? 3, '戦闘の時間 ＝ 60 − 残り秒 ＋ ロード時間', 1)}<div><label class="ck" style="margin-top:22px"><input type="checkbox" id="t-bs"${loadTrial().byStr === false ? '' : ' checked'}> 強さが近い人で班を組む</label><label class="ck"><input type="checkbox" id="t-nd"${loadTrial().noDataNoK === false ? '' : ' checked'}> 結果のない人は階層に入れない</label></div></div>
    <div class="row" style="margin-top:4px;gap:6px"><button type="button" id="t-trn">結果の名前を名簿に入れる</button></div>
    <small class="ex" id="t-trx">貼ると、その人が倒せたLvまでしか階層に入れません（班のだれかが倒せないLvには、その班を入れません）。各Lvで最初に入る班（開ける人）は流しの表、ほかの班（稼ぐ人）は無制限の表を使います。階層のタイマーは、表に「予測時間」の行があればその秒数、なければ班のいちばん遅い人の時間（60 − 残り秒 ＋ ロード時間）です。結果のいちばん上のLvより上は、そのLvと同じと見なします。この欄はこのブラウザに覚えておきます。</small></div>
  <div class="tsec"><h4>5. メンバー</h4><label class="ck"><input type="checkbox" id="t-a" checked> 自動で入れる</label><small class="ex" style="display:block">班ごとにクールタイム${esc(mmss(ctSec()))}が明けてから入れます。明けていないときは、明けるまで開始を遅らせます。</small></div>
  <div class="tprev" id="t-pv" aria-live="polite"></div>
  <div class="row"><button type="button" id="t-rs">初期値に戻す</button><button type="button" id="cn">やめる</button><button type="button" class="ok" id="ok">作る</button></div>`,
    '#t-lv',
  );
  let tcfg = loadTcfg();
  const drawCfg = kt => {
    const TRm = $('t-tr') ? trialOf().map : null;
    let nos = state.roster.map(r => r.no);
    if (TRm && $('t-bs').checked) nos = orderByTrial(nos, TRm);
    const
      rows = [];
    for (let i = 0, k = 0; i < nos.length && k < 10; i += kt, k++) {
      const g = nos.slice(i, i + kt),
        c = tcfg[k] || {};
      rows.push(
        `<tr><th>${k + 1}班</th><td>${esc(g.map(pName).join('・'))}</td><td><input type="checkbox" data-tc="${k}"${c.c === false ? '' : ' checked'}${g.length < Math.min(3, kt) ? ' disabled title="3人そろわない班は入れません"' : ''} aria-label="${k + 1}班はマルチボスに入る"></td><td><input type="text" inputmode="numeric" data-tm="${k}" value="${esc(String(c.max || ''))}" placeholder="なし" aria-label="${k + 1}班の最高Lv"></td></tr>`,
      );
    }
    $('t-cfg').innerHTML = rows.join('');
  };
  const readCfg = () => {
    const v = [];
    dlg.querySelectorAll('#t-cfg [data-tc]').forEach(x => {
      const k = +x.dataset.tc;
      v[k] = v[k] || {};
      v[k].c = x.disabled ? true : x.checked;
    });
    dlg.querySelectorAll('#t-cfg [data-tm]').forEach(x => {
      const k = +x.dataset.tm;
      v[k] = v[k] || {};
      const m = parseInt(
        String(x.value).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)),
      );
      v[k].max = m > 0 ? m : '';
    });
    return v;
  };
  const trialOf = () => {
    const P = parseTrial($('t-tr').value, +$('t-ld').value || 0);
    return { P, map: P.people.length ? trialMap(P) : null };
  };
  const read = () => ({
    trial: trialOf().map,
    byStr: $('t-bs').checked,
    noDataNoK: $('t-nd').checked,
    trText: $('t-tr').value,
    trLoad: +$('t-ld').value || 0,
    ktimes: $('t-kts').value,
    tcfg: readCfg(),
    mode: (dlg.querySelector('[name=t-m]:checked') || { value: 'rec' }).value,
    kt: Math.min(5, Math.max(2, parseInt($('t-kt').value) || 3)),
    maxLv: Math.min(60, Math.max(1, parseInt($('t-lv').value) || 20)),
    first: $('t-f').value.trim(),
    ef: $('t-ef').value.trim() || '0',
    tc: $('t-tc').value.trim(),
    tk: $('t-tk').value.trim(),
    auto: $('t-a').checked,
  });
  const bad = p => ['first', 'tc', 'tk', 'ef'].filter(k => tsec(p[k]) >= 1e9);
  const sumOf = it =>
    it.reduce((t, x) => {
      const n = lvNum(x.lv);
      return (
        t +
        ['c', 'k'].reduce(
          (u, k) => u + Object.values(x[k]).reduce((v, c) => v + perHead(n, k) * heads(k, c), 0),
          0,
        )
      );
    }, 0);
  const hitsOf = it =>
    it.reduce(
      (t, x) =>
        t + ['c', 'k'].reduce((u, k) => u + Object.values(x[k]).reduce((v, c) => v + heads(k, c), 0), 0),
      0,
    );
  const trStatus = () => {
    const ex = $('t-trx');
    ex.dataset.base = ex.dataset.base || ex.textContent;
    const { P, map } = trialOf();
    if (!P.people.length) {
      ex.innerHTML = ($('t-tr').value.trim() ? '<span class="w">⚠ 表が読めません。「Lv1 Lv2 …」の見出しの行もいっしょに貼ってください</span><br>' : '') + esc(ex.dataset.base);
      return;
    }
    const hit = Object.keys(map.by).length,
      miss = P.people.filter(x => !state.roster.some(r => String(r.name).trim() === x.name)).map(x => x.name);
    const withData = P.people.filter(x => Object.keys(x.t).length);
    ex.innerHTML =
      `<b>${P.people.length}人を読みました（結果がある人 ${withData.length}人、名簿と名前が合った人 ${hit}人）</b><br>` +
      `表：素殴り（行動なし） ${P.count.s}人・流し（奥義など行動あり） ${P.count.n}人・無制限（奥義を撃ちまくる） ${P.count.o}人。` +
      (P.count.o ? 'どのLvでも、最初に階層に入る班が流し（なければ素殴り）の結果で開けて、ほかの班は無制限の結果でスコアを稼ぎます。' : '<span class="w">無制限の表がないので、稼ぐ班も開ける側と同じ表を使います。</span>') +
      '<br>' +
      (miss.length ? `<span class="w">名簿にない名前：${esc(miss.slice(0, 8).join('・'))}${miss.length > 8 ? ' …' : ''}</span>（「結果の名前を名簿に入れる」で名簿を合わせられます）<br>` : '') +
      esc(ex.dataset.base);
  };
  const prev = () => {
    trStatus();
    const p = read();
    {
      const r = parseLvTimes(p.ktimes),
        ex = $('t-ktx');
      ex.dataset.base = ex.dataset.base || ex.textContent;
      ex.innerHTML =
        (r.list.length
          ? `<b>${r.list.length}行を読みました：</b>${esc(
              r.list
                .slice(0, 8)
                .map(([l, t]) => `Lv${l}〜 ${mmss(t)}`)
                .join('、'),
            )}${r.list.length > 8 ? ' …' : ''}<br>`
          : '') +
        (r.bad.length
          ? `<span class="w">⚠ ${r.bad.join('・')}行目が読めません（例：21 1:20）</span><br>`
          : '') +
        esc(ex.dataset.base);
    }
    const ai = p.mode !== 'simple';
    dlg.classList.toggle('t-ai', ai);
    {
      const T = Math.min(10, Math.ceil(state.roster.length / p.kt));
      $('t-tn').textContent = `${T}班` + (Math.ceil(state.roster.length / p.kt) > 10 ? '（10班まで）' : '');
    }
    $('t-w').hidden = !(p.maxLv > 21) || ai;
    const pv = $('t-pv');
    const b = bad(p);
    if (b.length) {
      pv.innerHTML = `<b>⚠ 時間は「0:24」のように 分:秒 で入れてください</b>`;
      return null;
    }
    const r = makeTpl(p, state.roster, ctSec());
    const it = r.items;
    const cs = it.flatMap(x => [...Object.values(x.c), ...Object.values(x.k)]);
    const last = cs.reduce((m, c) => Math.max(m, sec(c.st) + (sec(c.t) < 1e9 ? sec(c.t) : 0)), 0);
    const sum = sumOf(it),
      mx = state.roster.length * Math.floor(3600 / Math.max(60, ctSec()));
    const cmp = TPL_MODES.map(([v, nm]) => {
      const q = makeTpl({ ...p, mode: v }, state.roster, ctSec()).items;
      return `<tr${v === p.mode ? ' class="on"' : ''}><th>${esc(nm.split('：')[0])}</th><td>${yen(sumOf(q))}</td><td>${hitsOf(q)}／${mx}</td><td>Lv${q.length}</td></tr>`;
    }).join('');
    const L1 = it[0],
      L2 = it[1],
      fc = x => x && Object.values(x.c)[0],
      fk = x => x && Object.values(x.k)[0];
    pv.innerHTML = `<h4>できあがり</h4><ul>
      <li>${esc((TPL_MODES.find(m => m[0] === p.mode) || ['', ''])[1])}</li>
      ${r.stop ? `<li class="w">⚠ ${esc(r.stop)}</li>` : ''}<li>Lv1〜Lv${it.length}（${r.teams}班）${r.cut ? `<span class="w">　Lv${it.length + 1}以上は60分に入らないので作りません</span>` : ''}</li>
      ${
        parseLvTimes(p.ktimes).list.length
          ? `<li>階層のタイマー：${esc(
              [
                ...new Set(
                  it
                    .map(x => {
                      const k = Object.values(x.k)[0];
                      return k ? x.lv + ' ' + k.t : '';
                    })
                    .filter(Boolean),
                ),
              ]
                .filter((v, i, a) => i === 0 || v.split(' ')[1] !== a[i - 1].split(' ')[1])
                .slice(0, 6)
                .join(' → '),
            )}</li>`
          : ''
      }
      <li>例：Lv1 ${fc(L1) ? `マルチボス ${fc(L1).st}` : ''}${fk(L1) ? `・階層 ${fk(L1).st}` : ''}${L2 ? ` → Lv2 ${fc(L2) ? `マルチボス ${fc(L2).st}` : ''}${fk(L2) ? `・階層 ${fk(L2).st}` : ''}` : ''}</li>
      <li>最後のマスが終わるのは ${mmss(last)}</li>
      ${p.auto ? `<li class="${r.short ? 'w' : ''}">${r.short ? `⚠ 人数が足りず ${r.short}マスが空きます` : '空きマスはありません'}${r.late ? `（クールタイム待ちで ${r.late}か所の開始を遅らせます）` : ''}</li>` : ''}
      <li>理論値スコア ${yen(sum)}　殴り回数 ${hitsOf(it)}／${mx}</li></ul>
      <h4 style="margin-top:6px!important">くらべる</h4><table class="tcmp"><tr><th></th><th>理論値</th><th>殴り回数</th><th>最後のLv</th></tr>${cmp}</table>`;
    return { p, r };
  };
  drawCfg(Math.min(5, Math.max(2, parseInt($('t-kt').value) || 3)));
  const redrawCfg = () => {
    tcfg = readCfg();
    drawCfg(Math.min(5, Math.max(2, parseInt($('t-kt').value) || 3)));
  };
  ['t-tr', 't-ld'].forEach(id => $(id).addEventListener('input', redrawCfg));
  $('t-nd').addEventListener('change', prev);
  $('t-bs').addEventListener('change', () => {
    redrawCfg();
    prev();
  });
  $('t-trn').onclick = () => {
    const { P } = trialOf();
    if (!P.people.length) {
      msg('先にお試し結果の表を貼ってください');
      return;
    }
    // 結果がある人から順に、名簿の1番から入れる（名簿は20人まで）
    const names = [...P.people.filter(x => Object.keys(x.t).length), ...P.people.filter(x => !Object.keys(x.t).length)].map(x => x.name);
    const n = Math.min(state.roster.length, names.length);
    commit(() => {
      state.roster = state.roster.map((r, i) => (i < n ? { ...r, name: names[i] } : r));
    });
    redrawCfg();
    prev();
    msg(`名簿の1〜${n}番を、お試し結果の名前にしました${names.length > n ? `（${names.length - n}人は名簿に入りきりません：${names.slice(n).join('・')}）` : ''}。元に戻すで戻せます`);
  };
  $('t-kt').addEventListener('input', () => {
    tcfg = readCfg();
    drawCfg(Math.min(5, Math.max(2, parseInt($('t-kt').value) || 3)));
  });
  $('t-cfg').addEventListener('input', prev);
  $('t-cfg').addEventListener('change', prev);
  dlg.querySelectorAll('input,select,textarea').forEach(el => el.addEventListener('input', prev));
  dlg.querySelectorAll('select,input[type=checkbox]').forEach(el => el.addEventListener('change', prev));
  prev();
  $('t-rs').onclick = () => {
    const d = { ...TPL };
    $('t-lv').value = d.maxLv;
    $('t-f').value = d.first;
    $('t-ef').value = d.ef;
    $('t-tc').value = d.tc;
    $('t-tk').value = d.tk;
    $('t-kt').value = d.kt;
    $('t-a').checked = true;
    tcfg = [];
    drawCfg(d.kt);
    $('t-kts').value = '';
    dlg.querySelectorAll('[name=t-m]').forEach(x => (x.checked = x.value === d.mode));
    prev();
  };
  $('t-act').onclick = () => {
    const A = loadAct(),
      ks = Object.keys(A.k).map(Number).sort((a, b) => a - b);
    const cs = Object.values(A.c).flat();
    if (!ks.length && !cs.length) {
      msg('まだ記録がありません。進行モードで「終わった」を押すと記録されます');
      return;
    }
    if (ks.length) $('t-kts').value = ks.map(lv => `${lv}\t${mmss(median(A.k[lv]))}`).join('\n');
    if (cs.length) $('t-tc').value = mmss(median(cs));
    prev();
    msg(`記録から入れました（階層 ${ks.length}Lv${cs.length ? `、マルチボスのタイマー ${mmss(median(cs))}` : ''}）。何回か記録したLvは真ん中の値です`);
  };
  $('t-actx').onclick = () => {
    saveAct({ c: {}, k: {} });
    msg('実際にかかった時間の記録を消しました');
  };
  $('cn').onclick = closeDlg;
  $('ok').onclick = () => {
    const x = prev();
    if (!x) {
      msg('時間の書き方を直してください（例 0:24）');
      return;
    }
    const { p, r } = x;
    commit(() => {
      state.items = r.items;
      state.teams = r.teams;
    });
    closeDlg();
    saveTrial({ text: p.trText, load: p.trLoad, byStr: p.byStr, noDataNoK: p.noDataNoK });
    TPL.mode = p.mode;
    TPL.kt = p.kt;
    saveTcfg(p.tcfg);
    saveKt(p.ktimes);
    msg(
      (r.stop ? r.stop + '。' : '') +
        (r.cut ? `60分に収まらないため、Lv${r.items.length + 1}〜Lv${p.maxLv}は作りませんでした。` : '') +
        `テンプレを作りました（Lv1〜Lv${r.items.length}、${r.teams}班、理論値 ${yen(scores().t)}）。` +
        (r.late ? `クールタイムが明けるのを待つため、${r.late}か所で開始時間を後ろにずらしました。` : '') +
        (r.short ? `人数が足りず、${r.short}マスが埋まりませんでした。` : '') +
        (p.maxLv > 21
          ? 'Lv22以降はスコアが増えないのに、ボスは強くなります。上げすぎに注意してください。'
          : ''),
    );
  };
};
$('wipe').onclick = () => {
  openDlg(
    `<h3>全体クリア</h3><p class="hint">消したあとでも「元に戻す」で戻せます。</p>
  <label class="ck" style="margin-top:8px!important"><input type="radio" name="cm" value="cells" checked> マスの中身だけ消す（Lvの行は残す）</label><br>
  <label class="ck" style="margin-top:8px!important"><input type="radio" name="cm" value="all"> Lvの行もすべて消す</label><br>
  <label class="ck" style="margin-top:8px!important"><input type="checkbox" id="c-r"> 名簿の名前もメンバー1〜20に戻す</label><br>
  <label class="ck" style="margin-top:8px!important"><input type="checkbox" id="c-t"> タイトル・注意書きも最初に戻す</label>
  <div class="row"><button type="button" id="cn">やめる</button><button type="button" class="ok del2" id="ok">消す</button></div>`,
    '#cn',
  );
  $('cn').onclick = closeDlg;
  $('ok').onclick = () => {
    const all = dlg.querySelector('[name=cm]:checked').value === 'all',
      rr = $('c-r').checked,
      tt = $('c-t').checked;
    commit(() => {
      if (all) state.items = [];
      else
        state.items.forEach(it => {
          if (it.type === 'lv') {
            it.c = {};
            it.k = {};
          } else if (it.type === 'pvp') it.cells = {};
        });
      if (rr) state.roster = defRoster();
      if (tt) {
        state.title = '作戦表';
        state.sub = '';
        state.notes = defNotes();
      }
    });
    closeDlg();
    msg('全体クリアしました（元に戻すで戻せます）');
  };
};
$('ros').onclick = () => {
  const cnt = new Map();
  cards().forEach(x => (x.cell.m || []).forEach(v => v.p && cnt.set(v.p, (cnt.get(v.p) || 0) + 1)));
  openDlg(
    `<h3>メンバー（20人）</h3><p class="hint">ここで名前を直すと、表のすべてのマスの名前が変わります。番号は1〜20で固定です。人を入れ替えるときは名前を書き換えてください。</p>
  <p class="hint">右の色を選んで保存すると、その人が入っている<b>マルチボスのマスすべて</b>に、その色をまとめて付けます（1回だけ付けます。あとから足したマスには付きません）。「そのまま」は変えません。</p>
  <div class="ros">${state.roster.map(r => `<label class="rr"><b>${r.no}</b><input type="text" data-no="${r.no}" value="${esc(r.name)}" aria-label="${r.no}番の名前"><small>${cnt.get(r.no) || 0}マス</small><select class="rc" data-no="${r.no}" aria-label="${r.no}番のマルチボスの色"><option value="-">そのまま</option>${COL.map(([c, n]) => `<option value="${c}">${c ? n : '色なし'}</option>`).join('')}</select></label>`).join('')}</div>
  <div class="row"><button type="button" id="cn">やめる</button><button type="button" class="ok" id="ok">保存</button></div>`,
    '#ok',
  );
  $('cn').onclick = closeDlg;
  $('ok').onclick = () => {
    const v = [...dlg.querySelectorAll('.ros input')].map(i => ({ no: +i.dataset.no, name: i.value.trim() }));
    const names = v.map(r => r.name).filter(Boolean);
    const dup = names.find((n, i) => names.indexOf(n) !== i);
    if (dup) {
      msg(`「${dup}」が2回入っています。1人1回にしてください`);
      return;
    }
    const cs = [...dlg.querySelectorAll('.ros select.rc')]
      .map(x => [+x.dataset.no, x.value])
      .filter(x => x[1] !== '-');
    let painted = 0;
    commit(() => {
      state.roster = v;
      cs.forEach(([no, c]) =>
        state.items.forEach(it => {
          if (it.type !== 'lv') return;
          Object.values(it.c).forEach(cell =>
            (cell.m || []).forEach(m => {
              if (m.p === no) {
                m.col = c;
                painted++;
              }
            }),
          );
        }),
      );
    });
    closeDlg();
    msg(
      '名簿を保存しました。表の名前も変わりました' +
        (cs.length ? `。マルチボスの${painted}か所に色を付けました（元に戻すで戻せます）` : ''),
    );
  };
};
$('tms').onchange = e => {
  const n = +e.target.value;
  commit(() => {
    state.teams = n;
  });
  const hc = hiddenCount();
  msg(
    hc
      ? `班を${n}つにしました。${n + 1}班以降の${hc}マスは隠れています（消えてはいません）`
      : `班を${n}つにしました`,
  );
};
$('ppl').onclick = () => {
  const ps = people(),
    is = issues(),
    wn = ps.reduce((n, p) => n + p.list.filter(e => e.warn).length, 0);
  openDlg(
    `<h3>人ごとの予定</h3>
  <p class="hint">表に入っている名前ごとに、担当を時間順に並べています。「⚠」は、前に入ってからクールタイム（${esc(mmss(ctSec()))}）が明ける前に、次に入る配置です。クールタイムは入った瞬間から数えています。</p><label class="ck" style="margin-top:6px!important"><input type="checkbox" id="f-cb" ${state.ctBackup ? 'checked' : ''}> 予備凸で入った分もクールタイムに数える</label><p class="hint" style="display:none"></p>
  <div class="chk">${wn ? `<p class="w">⚠ クールタイムが明けないうちに入る配置：${wn}件</p>` : '<p>クールタイムが明けないうちに入る配置はありません。</p>'}${is.length ? `<details><summary>入力もれ ${is.length}件</summary><ul>${is.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}</div>
  <div class="ppl">${ps.map(p => `<section><h4>${esc(p.name)} <small>${/\d+$/.test(p.name) ? '' : esc([...p.nums].join('・'))}</small><span>${p.list.length}回</span></h4><ol>${p.list.map(e => `<li class="${e.warn ? 'w' : ''}${e.bk ? ' bk' : ''}">${e.warn ? '⚠ ' : ''}${esc(line(e))}${e.warn ? `<br><small>${esc(e.why)}</small>` : ''}</li>`).join('')}</ol></section>`).join('')}</div>
  <label for="f-tx">文章でコピー（Discord などに貼れます）</label>
  <textarea id="f-tx" style="min-height:120px;font-size:13px">${esc(ps.map(p => `【${p.name}${p.nums.size && !/\d+$/.test(p.name) ? ' ' + [...p.nums].join('・') : ''}】\n` + p.list.map(line).join('\n')).join('\n\n'))}</textarea>
  <div class="row"><button type="button" id="tx-cp">文章をコピー</button><button type="button" class="ok" id="cn">閉じる</button></div>`,
    '#cn',
  );
  $('cn').onclick = closeDlg;
  $('f-cb').onchange = e => {
    commit(() => {
      state.ctBackup = e.target.checked;
    });
    $('ppl').click();
  };
  $('tx-cp').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('f-tx').value);
      msg('文章をコピーしました');
    } catch (e) {
      $('f-tx').select();
      msg('コピーできなかったので、文字を選択しました。長押しでコピーしてください');
    }
  };
};
