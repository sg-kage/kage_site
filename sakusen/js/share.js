/* 作戦表メーカー：共有リンク（作戦表をURLの # のうしろに入れる。サーバーには送らない） */

const b64u = bytes => {
  let s = '';
  bytes.forEach(c => (s += String.fromCharCode(c)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64u = str => {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, c => c.charCodeAt(0));
};
async function packPlan(obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  if (!window.CompressionStream) return 'j' + b64u(raw);
  const cs = new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return 'z' + b64u(new Uint8Array(await new Response(cs).arrayBuffer()));
}
async function unpackPlan(code) {
  const kind = code[0],
    bytes = unb64u(code.slice(1));
  let txt;
  if (kind === 'z') {
    const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    txt = await new Response(ds).text();
  } else txt = new TextDecoder().decode(bytes);
  return JSON.parse(txt);
}
$('share').onclick = async () => {
  let url;
  try {
    url = location.href.split('#')[0] + '#p=' + (await packPlan(state));
  } catch (e) {
    msg('共有リンクを作れませんでした');
    return;
  }
  openDlg(
    `<h3>共有リンク</h3>
    <p class="hint">このリンクを開くと、いまの作戦表がそのまま開きます（見るだけでも、そのブラウザで直すこともできます）。作戦表はリンクの中に入っていて、どこにも送られません。直したら、もう一度リンクを作ってください。</p>
    <textarea id="sh-u" style="min-height:90px;font-size:12px" readonly aria-label="共有リンク">${esc(url)}</textarea>
    <p class="hint">${url.length.toLocaleString()}文字${url.length > 2000 ? '（長いので、Discordではメッセージではなくファイル（データの受け渡し）で渡すほうが確実です）' : ''}</p>
    <div class="row"><button type="button" id="cn">閉じる</button><button type="button" class="ok" id="sh-go">コピー</button></div>`,
    '#sh-go',
  );
  $('cn').onclick = closeDlg;
  $('sh-go').onclick = async () => {
    try {
      await navigator.clipboard.writeText(url);
      msg('共有リンクをコピーしました');
    } catch (e) {
      $('sh-u').select();
      msg('コピーできなかったので、リンクを選択しました。Ctrl+C でコピーしてください');
    }
  };
};
// 共有リンクで開いたとき
(async () => {
  const m = location.hash.match(/^#p=([\w-]+)$/);
  if (!m) return;
  let v;
  try {
    v = await unpackPlan(m[1]);
  } catch (e) {
    msg('共有リンクを読み込めませんでした（リンクが途中で切れているかもしれません）');
    return;
  }
  history.replaceState(null, '', location.href.split('#')[0]);
  openDlg(
    `<h3>共有された作戦表</h3>
    <p>「${esc(v.title || '作戦表')}」${v.sub ? esc(' ' + v.sub) : ''}（${(v.items || []).filter(x => x.type === 'lv').length}Lv）を開きますか？</p>
    <p class="hint">いまこのブラウザにある作戦表は置き換わります（元に戻すで戻せます）。</p>
    <div class="row"><button type="button" id="cn">開かない</button><button type="button" class="ok" id="sh-ok">開く</button></div>`,
    '#sh-ok',
  );
  $('cn').onclick = closeDlg;
  $('sh-ok').onclick = () => {
    try {
      useData(v, '共有リンク');
      closeDlg();
    } catch (e) {
      msg('この共有リンクは作戦表の形になっていません');
    }
  };
})();
