/* 作戦表メーカー：テンプレ作成（AIの作り方・班固定） */

/* AIのテンプレ
   rec ：Lv21（スコアが上がりきるLv）まで休まず上げる。階層には、次のLvのマルチボスに要る人を残して、空いている人を全員入れる。
         Lv21からは、階層に空いている人を全員入れる（マルチボスはクールタイム明けを待つ）。
   pace：最後まで休まず上げ続ける（階層は、次のLvのマルチボスに要る人を残した全員）。 */
const makeTpl = (o, roster, ct) => makeTeam(o, roster, ct);
const TCFGKEY = 'sakusen-tpl-teams',
  KTKEY = 'sakusen-tpl-ktimes';
// 階層のタイマー（Lvごと）：1行に「Lv 時間」。時間は 1:10 でも 70（秒）でも可。区切りはタブ・カンマ・空白
function parseLvTimes(text) {
  const out = [],
    bad = [];
  String(text || '')
    .replace(/\r/g, '')
    .split('\n')
    .forEach((ln, i) => {
      const z = ln
        .replace(/[０-９：，]/g, c =>
          c === '：' ? ':' : c === '，' ? ',' : String.fromCharCode(c.charCodeAt(0) - 65248),
        )
        .trim();
      if (!z) return;
      const m = z.match(/^(?:Lv\.?\s*)?(\d{1,2})\s*(?:[,\t、]|\s)+\s*(\d{1,2}:\d{1,2}|\d{1,4})\s*(?:秒)?$/i);
      if (!m) {
        if (!/Lv|レベル|時間|秒/.test(z) || /\d/.test(z)) bad.push(i + 1);
        return;
      }
      const t = /:/.test(m[2]) ? sec(m[2]) : +m[2];
      if (!(t > 0 && t < 1e9)) {
        bad.push(i + 1);
        return;
      }
      out.push([+m[1], t]);
    });
  out.sort((a, b) => a[0] - b[0]);
  return { list: out, bad };
}
const loadKt = () => {
  try {
    return localStorage.getItem(KTKEY) || '';
  } catch (e) {
    return '';
  }
};
const saveKt = v => {
  try {
    localStorage.setItem(KTKEY, v);
  } catch (e) {}
};
const loadTcfg = () => {
  try {
    const v = JSON.parse(localStorage.getItem(TCFGKEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch (e) {
    return [];
  }
};
const saveTcfg = v => {
  try {
    localStorage.setItem(TCFGKEY, JSON.stringify(v));
  } catch (e) {}
};
/* 班でメンバー固定：メンバーを「1班の人数」ずつ順に班に分け、1班＝1列。マスにはその班の人がそのまま入る */
function makeTeam(o, roster, ct) {
  const kt = Math.min(5, Math.max(1, +o.kt || 3)),
    TR = o.trial || null,
    teams = [];
  let nos = roster.map(r => r.no);
  // お試し結果があれば、強さ（倒せる最高Lv → 速さ）が近い人で班を組む。結果のない人は最後
  if (TR && o.byStr) nos = orderByTrial(nos, TR);
  for (let i = 0; i < nos.length && teams.length < 10; i += kt) teams.push(nos.slice(i, i + kt));
  const T = teams.length,
    items = [];
  const f = tsec(o.first) < 1e9 ? tsec(o.first) : 5,
    tc = tsec(o.tc) < 1e9 ? tsec(o.tc) : 30,
    tk = tsec(o.tk) < 1e9 ? tsec(o.tk) : 60,
    ef = tsec(o.ef) < 1e9 ? tsec(o.ef) : 0;
  const KT = parseLvTimes(o.ktimes || '').list,
    tkOf = n => {
      let v = tk;
      KT.forEach(([lv, t]) => {
        if (lv <= n) v = t;
      });
      return v;
    };
  const capLv = Math.max(...scoreTable().map(r => r[0])),
    mode = o.mode || 'rec',
    maxLv = mode === 'simple' ? Math.min(60, +o.maxLv || 20) : 60;
  const last = new Array(T).fill(null),
    cnt = new Array(T).fill(0),
    freeAt = i => (last[i] == null ? -1e9 : last[i] + ct);
  const use = (i, t) => {
    last[i] = t;
    cnt[i]++;
  };
  const mem = i => (o.auto === false ? [] : teams[i].map(no => ({ p: no, bk: false, pos: '', col: '' })));
  // マルチボスは3人以上の班から
  const cfg = Array.isArray(o.tcfg) ? o.tcfg : [];
  const canLv = (i, n) => {
    const m = +(cfg[i] || {}).max || 0;
    return !m || n <= m;
  };
  const okC = i => teams[i].length >= Math.min(3, kt) && (cfg[i] || {}).c !== false;
  // 階層：お試し結果のある人は、倒せたLvまで。班の時間はいちばん遅い人に合わせる
  const BY = TR ? TR.by : {};
  // 結果が1つでもある人（結果のない人は制限なし）
  const known = i => (TR ? teams[i].filter(no => BY[no] && Object.keys(BY[no].all).length) : []);
  // 役わり（open＝開ける／farm＝稼ぐ）で使う表を変える。表のいちばん上のLvより上は、そのLvと同じと見なす
  // 抜けているLvは、それより上で倒せたいちばん近いLvの時間（上のLvを倒せたなら、下も倒せると見なす）
  const tOf = (no, n, role) => {
    const k = trialSecFor(TR, role),
      t = BY[no][k] || {},
      top = TR.top[k];
    for (let m = Math.min(n, top); m <= top; m++) if (t[m] != null) return t[m];
    return null;
  };
  const canK = (i, n, role = 'open') => {
    if (!TR) return true;
    const ks = known(i);
    if (!ks.length) return !o.noDataNoK; // 結果のない人だけの班
    return ks.every(no => tOf(no, n, role) != null);
  };
  const canAny = (i, n) => canK(i, n, 'open') || canK(i, n, 'farm');
  const teamTime = (i, n, role = 'open') => {
    if (!TR) return null;
    const k = trialSecFor(TR, role);
    // 「予測時間」の行は、開ける側（流し・素殴り）のタイマーに使う。ワンパンは班のいちばん遅い人
    const p = k === 'o' ? (TR.pred.o || {})[Math.min(n, TR.top.o)] : (TR.pred[k] || {})[Math.min(n, TR.top[k])] || TR.pred.all[Math.min(n, TR.top[k])];
    if (p) return p;
    const ks = known(i);
    return ks.length ? Math.max(...ks.map(no => tOf(no, n, role))) : null;
  };
  const order = arr => arr.sort((a, b) => freeAt(a) - freeAt(b) || cnt[a] - cnt[b] || a - b);
  const L = Math.max(1, Math.ceil(ct / (tc + tk + 2 * ef)));
  let t = f,
    late = 0,
    rot = 0,
    stop = '';
  for (let n = 1; n <= maxLv; n++) {
    // マルチボスの班：いちばん早く空く班（シンプルは順番）
    const okCn = i => okC(i) && canLv(i, n);
    if (![...Array(T).keys()].some(okCn)) {
      stop = `Lv${n}のマルチボスに入れる班がないので、Lv${n - 1}までで作りました`;
      break;
    }
    let c;
    if (mode === 'simple') {
      c = rot % T;
      let g = 0;
      while (!okCn(c) && g++ < T) c = (c + 1) % T;
      rot = c + 1;
    } else c = order([...Array(T).keys()].filter(okCn))[0];
    let tC = Math.max(t, freeAt(c));
    if (tC > t) late++;
    const tk = tkOf(n);
    let tK = tC + tc + ef;
    if (tC + tc > 3600 || tK + tk > 3600) break;
    use(c, tC);
    const others = [...Array(T).keys()].filter(i => i !== c && canLv(i, n) && canAny(i, n));
    if (!others.length) {
      stop = `Lv${n}の階層に入れる班がないので、Lv${n - 1}までで作りました`;
      last[c] = null;
      cnt[c]--;
      break;
    }
    let ks;
    if (mode === 'simple') {
      let k = rot % T,
        g = 0;
      while ((k === c || !canLv(k, n)) && g++ < T) k = (k + 1) % T;
      rot = k + 1;
      const w = Math.max(tK, freeAt(k));
      if (w > tK) {
        tK = w;
        late++;
      }
      ks = [k];
    } else {
      const all = mode === 'rec' && n >= capLv;
      if (all) {
        const w = Math.min(Math.max(tK, ...others.map(freeAt)), 3600 - tk);
        if (w > tK) {
          tK = w;
          late++;
        }
        ks = others.filter(i => freeAt(i) <= tK);
      } else {
        // 休まず上げる：クールタイムの間に進むLvの数で班を分ける
        const q = Math.floor((T * n) / L) - Math.floor((T * (n - 1)) / L);
        let F = order(others.filter(i => freeAt(i) <= tK));
        if (!F.length) {
          tK = Math.min(...others.map(freeAt));
          late++;
          F = order(others.filter(i => freeAt(i) <= tK));
        }
        const tN = tK + tk + ef,
          nextC = others.filter(i => okC(i) && !F.includes(i) && freeAt(i) <= tN).length;
        let h = Math.max(1, q - 1);
        if (!nextC && F.filter(okC).length >= 1) h = Math.min(h, F.length - 1) || 1;
        ks = F.slice(0, Math.max(1, h));
      }
    }
    // 60分までに空く班がなければ、ここで終わり（階層のないLvは作らない）
    if (!ks.length) {
      last[c] = null;
      cnt[c]--;
      break;
    }
    // 最初の班が開ける（流し）、ほかの班は稼ぐ（無制限）。開けられる班がいなければ空いている中から入れかえる
    if (TR) {
      const ot = i => teamTime(i, n, 'open') ?? tk;
      let op = ks.filter(i => canK(i, n, 'open')).sort((a, b) => ot(a) - ot(b))[0];
      if (op == null) op = others.filter(i => !ks.includes(i) && canK(i, n, 'open') && freeAt(i) <= tK).sort((a, b) => ot(a) - ot(b))[0];
      if (op == null) {
        stop = `Lv${n}の階層を開けられる班（流しで倒せる班）がないので、Lv${n - 1}までで作りました`;
        last[c] = null;
        cnt[c]--;
        break;
      }
      ks = [op, ...ks.filter(i => i !== op && canK(i, n, 'farm'))];
    }
    const roleOf = i => (i === ks[0] ? 'open' : 'farm');
    const tkOfTeam = i => teamTime(i, n, roleOf(i)) ?? tk;
    // 60分を過ぎる稼ぐ班は入れない
    ks = ks.filter((i, j) => j === 0 || tK + tkOfTeam(i) <= 3600);
    const tkOpen = tkOfTeam(ks[0]),
      tkN = Math.max(...ks.map(tkOfTeam));
    if (tK + tkOpen > 3600) break;
    ks.forEach(i => use(i, tK));
    const it = {
      type: 'lv',
      lv: 'Lv' + n,
      c: { [c + 1]: { st: mmss(tC), t: o.tc, m: mem(c), notes: [] } },
      k: {},
    };
    ks.forEach(i => (it.k[i + 1] = { st: mmss(tK), t: mmss(tkOfTeam(i)), m: mem(i), notes: [] }));
    items.push(it);
    // 次のLvは、開けた班が倒したら始まる
    t = tK + (TR ? tkOpen : tkN) + ef;
  }
  // 班の並びを名簿に反映するため、班ごとのメンバーも返す
  return { items, short: 0, late, teams: T, cut: 0, ai: mode !== 'simple', teamList: teams, stop };
}
function makeAI(o, roster, ct) {
  const N = Math.min(10, Math.max(2, +o.teams || 10)),
    items = [];
  const f = tsec(o.first) < 1e9 ? tsec(o.first) : 5,
    tc = tsec(o.tc) < 1e9 ? tsec(o.tc) : 30,
    tk = tsec(o.tk) < 1e9 ? tsec(o.tk) : 60,
    ef = tsec(o.ef) < 1e9 ? tsec(o.ef) : 0;
  const nc = Math.max(1, +o.nc || 3),
    kt = Math.max(1, +o.kt || 3),
    capLv = Math.max(...scoreTable().map(r => r[0])),
    nos = roster.map(r => r.no);
  const last = new Map(),
    cnt = new Map(),
    freeAt = no => (last.has(no) ? last.get(no) + ct : -1e9);
  const pick = (cands, n) =>
    cands.sort((a, b) => (cnt.get(a) || 0) - (cnt.get(b) || 0) || freeAt(a) - freeAt(b) || a - b).slice(0, n);
  const use = (arr, t) =>
    arr.forEach(no => {
      last.set(no, t);
      cnt.set(no, (cnt.get(no) || 0) + 1);
    });
  const mem = arr => arr.map(no => ({ p: no, bk: false, pos: '', col: '' }));
  let t = f,
    late = 0,
    maxK = (N - 1) * kt;
  for (let n = 1; n <= 60; n++) {
    // マルチボス：nc人そろう時間まで待つ
    const need = nos.map(freeAt).sort((a, b) => a - b)[nc - 1];
    let tC = t;
    if (need > tC) {
      tC = need;
      late++;
    }
    const mc = pick(
      nos.filter(no => freeAt(no) <= tC),
      nc,
    );
    let tK = tC + tc + ef;
    if (tC + tc > 3600 || tK + tk > 3600) break;
    use(mc, tC);
    const all = n >= capLv && o.mode === 'rec';
    // Lv21からは、マルチボス以外の全員がそろうまで階層を待つ（60分に間に合う範囲で）
    if (all) {
      const others = nos.filter(no => !mc.includes(no)),
        w = Math.max(tK, ...others.map(freeAt));
      const tw = Math.min(w, 3600 - tk);
      if (tw > tK) {
        tK = tw;
        late++;
      }
    }
    let F = nos.filter(no => freeAt(no) <= tK);
    if (!F.length) {
      tK = Math.min(...nos.map(freeAt));
      late++;
      F = nos.filter(no => freeAt(no) <= tK);
      if (tK + tk > 3600) break;
    }
    const tN = tK + tk + ef;
    let h = F.length;
    if (!all) {
      // 休まず上げる：クールタイムの間に進むLvの数で人数を割り、1Lvの人数（マルチボス＋階層）を決める
      const L = Math.max(1, Math.ceil(ct / (tc + tk + 2 * ef))),
        P = nos.length,
        q = Math.floor((P * n) / L) - Math.floor((P * (n - 1)) / L);
      const G = nos.filter(no => !F.includes(no) && freeAt(no) <= tN).length,
        reserve = Math.max(0, nc - G);
      h = Math.max(1, Math.min(q - nc, F.length - reserve));
    }
    h = Math.min(h, maxK);
    const kp = pick(F, h);
    use(kp, tK);
    const it = {
      type: 'lv',
      lv: 'Lv' + n,
      c: { 1: { st: mmss(tC), t: o.tc, m: mem(mc), notes: [] } },
      k: {},
    };
    for (let i = 0; i * kt < kp.length; i++)
      it.k[i + 2] = { st: mmss(tK), t: o.tk, m: mem(kp.slice(i * kt, i * kt + kt)), notes: [] };
    items.push(it);
    t = tN;
  }
  return { items, short: 0, late, teams: N, cut: 0, ai: true };
}
function makeItems(o, roster, ct) {
  const N = Math.min(10, Math.max(1, +o.teams || 9)),
    items = [],
    stages = [];
  // マルチボスが終わったら階層、階層が終わったら次のLvのマルチボス
  const f = tsec(o.first) < 1e9 ? tsec(o.first) : 5,
    tc = tsec(o.tc) < 1e9 ? tsec(o.tc) : 24,
    tk = tsec(o.tk) < 1e9 ? tsec(o.tk) : 30,
    ef = tsec(o.ef) < 1e9 ? tsec(o.ef) : 0,
    dk = tc + ef,
    g = dk + tk + ef;
  for (let n = 1; n <= o.maxLv; n++) {
    const it = { type: 'lv', lv: 'Lv' + n, c: {}, k: {} };
    const lc = ((2 * n - 2) % N) + 1,
      lk = ((2 * n - 1) % N) + 1,
      sc = f + (n - 1) * g,
      sk = sc + dk;
    it.c[lc] = { st: mmss(sc), t: o.tc, m: [], notes: [] };
    it.k[lk] = { st: mmss(sk), t: o.tk, m: [], notes: [] };
    stages.push({ cell: it.c[lc], s: sc, need: +o.nc || 0 }, { cell: it.k[lk], s: sk, need: +o.nk || 0 });
    items.push(it);
  }
  let short = 0,
    late = 0;
  if (o.auto) {
    // クールタイムが明けている人から、入った回数が少ない順に入れる。
    // 人数がそろわないときは、そろう時間まで開始を遅らせる（後ろのLvも同じだけずらす）
    const last = new Map(),
      cnt = new Map(),
      nos = roster.map(r => r.no);
    let off = 0;
    const freeAt = no => (last.has(no) ? last.get(no) + ct : -1e9);
    stages.forEach(st => {
      let t = st.s + off;
      if (st.need > 0 && st.need <= nos.length) {
        const need = nos.map(freeAt).sort((x, y) => x - y)[st.need - 1];
        if (need > t) {
          off += need - t;
          t = need;
          late++;
        }
      }
      st.cell.st = mmss(t);
      const cand = nos
        .filter(no => freeAt(no) <= t)
        .sort((a, b) => (cnt.get(a) || 0) - (cnt.get(b) || 0) || freeAt(a) - freeAt(b) || a - b);
      const pick = cand.slice(0, st.need);
      if (pick.length < st.need) short++;
      pick.forEach(no => {
        last.set(no, t);
        cnt.set(no, (cnt.get(no) || 0) + 1);
      });
      st.cell.m = pick.map(no => ({ p: no, bk: false, pos: '', col: '' }));
    });
  }
  // 60分は固定：60分までに終わらないLvは作らない
  const endOf = c => sec(c.st) + (sec(c.t) < 1e9 ? sec(c.t) : 0);
  let cut = items.findIndex(it =>
    [...Object.values(it.c), ...Object.values(it.k)].some(c => endOf(c) > 3600),
  );
  const want = items.length;
  if (cut >= 0) items.splice(cut);
  return { items, short, late, teams: N, cut: cut >= 0 ? want - items.length : 0 };
}
