/* 作戦表メーカー：PDFを作る */

/* PDF */
let dl = null;
(async () => {
  try {
    dl = await window.claude?.use?.('downloads');
  } catch (e) {
    dl = null;
  }
})();
const loadJS = src =>
  new Promise((ok, ng) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = ng;
    document.head.append(s);
  });
async function libs() {
  if (!window.html2canvas)
    await loadJS('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
  if (!window.jspdf) await loadJS('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
}
async function buildPDF() {
  await libs();
  const W = +$('zoom').value || 1800,
    fmt = $('paper').value,
    pw = fmt === 'a3' ? 420 : 297,
    ph = fmt === 'a3' ? 297 : 210,
    mg = 8;
  const iw = pw - mg * 2,
    ihMax = ph - mg * 2,
    pageH = Math.floor((ihMax / iw) * W);
  const root = document.createElement('div');
  root.className = 'pr' + (theme() === 'light' ? ' light' : '');
  root.style.width = W + 'px';
  document.body.append(root);
  try {
    const all = state.items.map((_, i) => i).filter(i => state.items[i].type !== 'div');
    root.innerHTML = `<div class="hdw">${headHTML()}</div>` + tableHTML(all);
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: fmt });
    const ends = lvStarts().map(x => x.t);
    let t0 = 0,
      p = 0;
    while (t0 < TMAX && p < 40) {
      let t1 = TMAX;
      for (let k = 0; k < 40; k++) {
        root.innerHTML = (p === 0 ? `<div class="hdw">${headHTML()}</div>` : '') + tableHTML(all, t0, t1);
        if (root.offsetHeight <= pageH || t1 - t0 <= 120) break;
        const want = t1 - 60;
        const cut = ends.filter(t => t > t0 + 60 && t <= want).pop();
        t1 = cut || want;
      }
      msg(`PDFを作成中… ${p + 1} ページ`);
      hlite(root);
      const cv = await window.html2canvas(root, {
        scale: 2,
        backgroundColor: theme() === 'light' ? '#ffffff' : '#0b0c0e',
        windowWidth: W,
        width: W,
        scrollX: 0,
        scrollY: 0,
        logging: false,
      });
      if (p) pdf.addPage(fmt, 'landscape');
      {
        const pw = pdf.internal.pageSize.getWidth(),
          ph = pdf.internal.pageSize.getHeight();
        theme() === 'light' ? pdf.setFillColor(255, 255, 255) : pdf.setFillColor(11, 12, 14);
        pdf.rect(0, 0, pw, ph, 'F');
      }
      pdf.addImage(
        cv.toDataURL('image/jpeg', 0.9),
        'JPEG',
        mg,
        mg,
        iw,
        Math.min((cv.height / cv.width) * iw, ihMax),
      );
      t0 = t1;
      p++;
    }
    return pdf.output('blob');
  } finally {
    root.remove();
  }
}
$('pdf').onclick = async () => {
  const b = $('pdf');
  b.disabled = true;
  try {
    const blob = await buildPDF();
    msg(
      ($('q').value.trim() ? `「${$('q').value.trim()}」を目立たせたPDFです。` : '') +
        '保存の確認を待っています…',
    );
    const name = (state.title || '作戦表').replace(/[\\/:*?"<>|]/g, '') + '.pdf';
    await saveFile(name, blob);
    msg('PDFを保存しました');
  } catch (e) {
    const c = e && e.code;
    msg(
      c === 'declined'
        ? '保存をやめました'
        : c === 'host_unavailable'
          ? 'このアプリでは保存できません。ブラウザかパソコンで開いてください'
          : c === 'rate_limited'
            ? '少し待ってからもう一度押してください'
            : 'PDFを作れませんでした。通信状態を確認して、もう一度押してください',
    );
  } finally {
    b.disabled = false;
  }
};

PHONE.addEventListener && PHONE.addEventListener('change', () => state && draw());
