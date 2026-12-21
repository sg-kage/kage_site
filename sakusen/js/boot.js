/* 作戦表メーカー：起動 */

/* boot */
const h = window.claude?.hot;
const start = d => {
  state = load(d);
  draw();
};
h?.snapshot?.(() => state);
h?.ready ? h.ready(start) : start(h?.data);
