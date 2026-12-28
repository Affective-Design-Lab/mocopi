{
const { SAT, IMP, MOTIONS } = window.DOKAKU;
const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const level = (m, i) => SAT[i].codes.indexOf(m.sat.split('-')[i]);            // 0〜4
const sign = (m, i) => ({ [IMP[i].minus]: -1, [IMP[i].plus]: 1 }[m.imp[i]] || 0); // −1, 0（○）, 1
const short = m => m.sat.split('-').map(c => c[0]).join('');
/* SATコードの数字を下付きにする（例：H1-E1-F2 → H₁-E₁-F₂の見た目）。文字列はそのまま保つ */
const sub = (tag, cls, code) => { const e = el(tag, cls); for (const p of code.split(/(\d)/)) if (p) e.append(/\d/.test(p) ? el('sub', '', p) : p); return e; };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let playing = !still, order = [...MOTIONS], shown = 0;

function video(m) {
  const v = el('video');
  v.muted = v.loop = v.playsInline = true; v.preload = 'auto'; v.poster = `media/${m.id}.jpg`; v.src = `media/${m.id}.mp4`;
  v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true;
  return v;
}
/* 11体。並べ替えても動画を作り直さず、要素だけ動かす */
const cards = new Map(MOTIONS.map(m => {
  const b = el('button'); b.type = 'button';
  b.append(video(m), el('span', 'no', m.id), sub('span', 'sat', m.sat), el('span', 'imp', m.imp));
  b.setAttribute('aria-label', `${m.id}、SAT ${m.sat}、明急定 ${m.imp}。大きく見る`);
  b.onclick = () => open(order.indexOf(m));
  return [m.id, b];
}));
const vids = () => [...document.querySelectorAll('video')];
function run() { for (const v of vids()) playing ? v.play().catch(() => {}) : v.pause(); $('#play').textContent = playing ? '一時停止' : '再生'; }
function draw() { $('#grid').append(...order.map(m => cards.get(m.id))); run(); }
$('#play').onclick = () => { playing = !playing; run(); };

const SORTS = [
  ['番号順', () => 0],
  ['同じSATをまとめる', (a, b) => count(b) - count(a) || short(a).localeCompare(short(b))],
  ['速い順', (a, b) => level(b, 0) - level(a, 0)],
  ['大きい順', (a, b) => level(b, 1) - level(a, 1)],
  ['前傾の順', (a, b) => level(b, 2) - level(a, 2)],
  ['明るい順', (a, b) => sign(b, 0) - sign(a, 0)],
];
const count = m => MOTIONS.filter(x => short(x) === short(m)).length;
SORTS.forEach(([t, f], i) => {
  const b = el('button', '', t); b.type = 'button'; b.setAttribute('aria-pressed', i === 0);
  b.onclick = () => { order = [...MOTIONS].sort((x, y) => f(x, y) || x.id.localeCompare(y.id)); document.querySelectorAll('#sort button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); };
  $('#sort').append(b);
});

/* 拡大表示 */
const dlg = $('#dlg');
function row(dl, name, n, on, word) {
  const d = el('div', 'dots'); for (let i = 0; i < n; i++) d.append(el('i', i === on ? 'on' : ''));
  const w = el('dd'); w.append(d); dl.append(el('dt', '', name), w, el('dd', '', word));
}
function open(i) {
  shown = (i + order.length) % order.length; const m = order[shown];
  const info = el('div'), h = el('h2', '', m.id), v = video(m), a = el('dl'), b = el('dl'); h.id = 'd-id';
  const hs = el('h3', '', `SAT（略すと ${short(m)}）`), hi = el('h3', '', '明急定'); hs.append(sub('b', '', m.sat)); hi.append(el('b', '', m.imp));
  SAT.forEach((x, k) => row(a, x.name, 5, level(m, k), x.words[level(m, k)]));
  IMP.forEach((x, k) => row(b, x.name, 3, sign(m, k) + 1, m.imp[k] === '○' ? '判定不可' : m.imp[k] === x.plus ? x.plusWord : x.minusWord));
  const nav = el('div', 'nav');
  for (const [t, f] of [['前へ', () => open(shown - 1)], ['次へ', () => open(shown + 1)], ['閉じる', () => dlg.close()]]) { const q = el('button', '', t); q.type = 'button'; q.onclick = f; nav.append(q); }
  info.append(h, hs, a, hi, b, nav); $('#d-in').replaceChildren(v, info);
  if (!dlg.open) dlg.showModal(); if (playing) v.play().catch(() => {});
}
dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
dlg.onkeydown = e => { if (e.key === 'ArrowLeft') open(shown - 1); if (e.key === 'ArrowRight') open(shown + 1); };
dlg.onclose = () => $('#d-in').replaceChildren();

/* コードの読み方 */
const axis = (name, cells) => { const r = el('div', 'ax'), d = el('div'); for (const [c, w] of cells) { const s = el('span'); s.append(sub('strong', '', c), el('small', '', w)); d.append(s); } r.append(el('b', '', name), d); return r; };
$('#sat').append(...SAT.map(x => axis(`${x.key}　${x.name}`, x.codes.map((c, i) => [c, x.words[i]]))));
$('#imp').append(...IMP.map(x => axis(x.name, [[x.minus, x.minusWord], ['○', '判定不可'], [x.plus, x.plusWord]])));
draw();
}
