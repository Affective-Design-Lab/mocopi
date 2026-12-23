// 動格オープンリソース — BVHの読み込み・整形と、簡易マネキンの描画
//
// BVH（mocopiなど）→ parseBvh → bvhToMotion（関節のワールド座標と回転、30fps）→ prepMotion（進行方向などを付加）
// 実験で使った評価ツール motion-eval のコードから、公開に必要な部分を取り出したもの。
// すべてブラウザ（またはNode）内で完結し、読み込んだBVHを外部へ送信しない。

/* ================= BVH → 関節の座標 ================= */
const AX = { X: 0, Y: 1, Z: 2 };
function rot(axis, deg) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  if (axis === 0) return [1, 0, 0, 0, c, -s, 0, s, c];
  if (axis === 1) return [c, 0, s, 0, 1, 0, -s, 0, c];
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}
function mul(a, b) {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
}
function quatOf(m) {   // 回転行列 → クォータニオン [x, y, z, w]
  const t = m[0] + m[4] + m[8];
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, s / 4]; }
  if (m[0] > m[4] && m[0] > m[8]) { const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; return [s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; }
  if (m[4] > m[8]) { const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; return [(m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; }
  const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; return [(m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4, (m[3] - m[1]) / s];
}
const apply = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];

export function parseBvh(text) {
  const tok = text.split(/\s+/).filter(Boolean);
  let i = 0;
  if (!/^HIERARCHY$/i.test(tok[i++] || '')) throw new Error('BVHファイルではありません');
  const joints = [], stack = [];
  let pending = -1, chTotal = 0;
  for (; i < tok.length;) {
    const t = tok[i++], T = t.toUpperCase();
    if (T === 'ROOT' || T === 'JOINT') {
      joints.push({ name: tok[i++], parent: stack.length ? stack[stack.length - 1] : -1, offset: [0, 0, 0], ch: [], chOff: 0, end: false });
      pending = joints.length - 1;
    } else if (T === 'END') {
      i++; // "Site"
      const p = stack[stack.length - 1];
      joints.push({ name: joints[p].name + '_end', parent: p, offset: [0, 0, 0], ch: [], chOff: 0, end: true });
      pending = joints.length - 1;
    } else if (t === '{') stack.push(pending);
    else if (t === '}') stack.pop();
    else if (T === 'OFFSET') { joints[stack[stack.length - 1]].offset = [+tok[i++], +tok[i++], +tok[i++]]; }
    else if (T === 'CHANNELS') {
      const j = joints[stack[stack.length - 1]], n = +tok[i++];
      j.chOff = chTotal;
      for (let k = 0; k < n; k++) { const c = tok[i++]; j.ch.push([/position/i.test(c) ? 'p' : 'r', AX[c[0].toUpperCase()]]); }
      chTotal += n;
    } else if (T === 'MOTION') break;
  }
  let frames = 0, frameTime = 1 / 30;
  for (; i < tok.length;) {
    const T = tok[i].toUpperCase();
    if (T === 'FRAMES:') { frames = +tok[i + 1]; i += 2; }
    else if (T === 'FRAME' && /^TIME:?$/i.test(tok[i + 1])) { frameTime = +tok[i + 2]; i += 3; break; }
    else i++;
  }
  if (!joints.length || !chTotal) throw new Error('BVHの骨格を読み取れませんでした');
  const avail = Math.floor((tok.length - i) / chTotal);
  frames = Math.min(frames || avail, avail);
  if (!frames) throw new Error('BVHにモーションのデータがありません');
  const data = new Float32Array(frames * chTotal);
  for (let k = 0; k < data.length; k++) data[k] = +tok[i + k];
  return { joints, frames, frameTime: frameTime > 0 ? frameTime : 1 / 30, data, chTotal };
}

/** BVHのテキスト → 再生用データ { fps, frames, names, parent, end, pos(Float32Array: frames×関節×3) } */
export function bvhToMotion(text, outFps = 30) {
  const b = parseBvh(text), J = b.joints.length;
  // 関節ごとの回転（3Dのマネキンを動かすのに使う）。End Site は回転を持たないので除く
  const rIdx = b.joints.map((j, i) => (j.end ? -1 : i)).filter(i => i >= 0), RN = rIdx.length, rSlot = new Map(rIdx.map((j, k) => [j, k]));
  const rawRot = new Float32Array(b.frames * RN * 4);
  // 位置チャンネルを持つ（ルート以外の）関節：値がOFFSETとほぼ同じなら「置き換え」、そうでなければ「OFFSETに足す」
  const posMode = b.joints.map(j => {
    if (!j.ch.some(c => c[0] === 'p') || j.parent < 0) return 'add';
    const p = [0, 0, 0]; j.ch.forEach((c, k) => { if (c[0] === 'p') p[c[1]] = b.data[j.chOff + k]; });
    const d = Math.hypot(p[0] - j.offset[0], p[1] - j.offset[1], p[2] - j.offset[2]), o = Math.hypot(...j.offset);
    return d <= 0.5 * o + 1e-9 ? 'replace' : 'add';
  });
  const raw = new Float32Array(b.frames * J * 3);
  const R = new Array(J), P = new Array(J);
  for (let f = 0; f < b.frames; f++) {
    const base = f * b.chTotal;
    for (let j = 0; j < J; j++) {
      const jt = b.joints[j];
      let r = [1, 0, 0, 0, 1, 0, 0, 0, 1], hasPos = false; const p = [0, 0, 0];
      for (let k = 0; k < jt.ch.length; k++) {
        const v = b.data[base + jt.chOff + k], c = jt.ch[k];
        if (c[0] === 'p') { p[c[1]] = v; hasPos = true; } else r = mul(r, rot(c[1], v));
      }
      let t = jt.offset;
      if (hasPos) t = posMode[j] === 'replace' ? p : [jt.offset[0] + p[0], jt.offset[1] + p[1], jt.offset[2] + p[2]];
      if (jt.parent < 0) { R[j] = r; P[j] = t; }
      else { const pr = R[jt.parent], pp = P[jt.parent], w = apply(pr, t); R[j] = mul(pr, r); P[j] = [pp[0] + w[0], pp[1] + w[1], pp[2] + w[2]]; }
      if (!jt.end) { const q = quatOf(r); rawRot.set(q, (f * RN + rSlot.get(j)) * 4); }
      raw[(f * J + j) * 3] = P[j][0]; raw[(f * J + j) * 3 + 1] = P[j][1]; raw[(f * J + j) * 3 + 2] = P[j][2];
    }
  }
  // 上方向の判定：最初のフレームでZ方向の高さがYよりずっと大きければ Z-up とみなして Y-up に直す
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let j = 0; j < J; j++) for (let a = 0; a < 3; a++) { const v = raw[j * 3 + a]; mn[a] = Math.min(mn[a], v); mx[a] = Math.max(mx[a], v); }
  let zUp = false;
  if (mx[2] - mn[2] > 1.5 * (mx[1] - mn[1])) {
    zUp = true;
    for (let k = 0; k < raw.length; k += 3) { const y = raw[k + 1], z = raw[k + 2]; raw[k + 1] = z; raw[k + 2] = -y; }
  }
  // 保存は30fpsに揃える（データを軽くするため）。再生するときはフレームの間を補間するので、動きはなめらかなまま
  const dur = b.frames * b.frameTime, srcFps = 1 / b.frameTime;
  let frames = b.frames, fps = srcFps, pos = raw, rq = rawRot;
  if (srcFps > outFps + 2) {
    fps = outFps; frames = Math.max(2, Math.floor(dur * fps));
    pos = new Float32Array(frames * J * 3); rq = new Float32Array(frames * RN * 4);
    for (let f = 0; f < frames; f++) {
      const x = Math.min(b.frames - 1, f / fps / b.frameTime), i0 = Math.floor(x), i1 = Math.min(b.frames - 1, i0 + 1), u = x - i0;
      for (let k = 0; k < J * 3; k++) pos[f * J * 3 + k] = raw[i0 * J * 3 + k] * (1 - u) + raw[i1 * J * 3 + k] * u;
      for (let k = 0; k < RN; k++) {
        const a = (i0 * RN + k) * 4, c = (i1 * RN + k) * 4, o = (f * RN + k) * 4;
        const s = rawRot[a] * rawRot[c] + rawRot[a + 1] * rawRot[c + 1] + rawRot[a + 2] * rawRot[c + 2] + rawRot[a + 3] * rawRot[c + 3] < 0 ? -u : u;
        let n = 0; for (let e = 0; e < 4; e++) { rq[o + e] = rawRot[a + e] * (1 - u) + rawRot[c + e] * s; n += rq[o + e] ** 2; }
        n = Math.sqrt(n) || 1; for (let e = 0; e < 4; e++) rq[o + e] /= n;
      }
    }
  }
  const out = { fps, frames, names: b.joints.map(j => j.name), parent: b.joints.map(j => j.parent), end: b.joints.map(j => j.end ? 1 : 0), pos };
  // 3Dのマネキンは「Y が上」のBVH（mocopiはこれ）だけで使う
  if (!zUp) { out.rnames = rIdx.map(j => b.joints[j].name); out.rot = rq; }
  return out;
}

/* ================= 描画の準備 ================= */
function boneWidth(parentName, childName) {
  const p = parentName.toLowerCase(), c = childName.toLowerCase();
  if (/head/.test(p)) return 0;                       // 頭は丸で描く
  if (/toe/.test(p)) return 0.028;
  if (/foot|ankle/.test(p)) return 0.04;
  if (/low_?leg|shin|calf|knee/.test(p)) return 0.05;
  if (/leg|thigh/.test(p)) return 0.068;
  if (/hand|wrist|finger|thumb/.test(p)) return 0.028;
  if (/low_?arm|fore_?arm|elbow/.test(p)) return 0.036;
  if (/arm/.test(p)) return 0.044;
  if (/shoulder|collar|clav/.test(p)) return 0.05;
  if (/neck/.test(p)) return 0.044;
  // ここから下は胴体（root / torso / spine / hips …）から出る骨
  if (/neck|head/.test(c)) return 0.05;
  if (/shoulder|collar|clav|arm/.test(c)) return 0.06;
  if (/leg|thigh/.test(c)) return 0.085;
  return 0.1;
}
function findJoint(names, list) {
  const low = names.map(n => n.toLowerCase());
  for (const n of list) { const i = low.indexOf(n); if (i >= 0) return i; }
  return -1;
}
/** 再生用データに、描画に必要な値（高さ・地面・ならした体の位置・骨の太さ）を足す */
export function prepMotion(m) {
  if (m.ready) return m;
  const J = m.names.length, F = m.frames, pos = m.pos;
  m.J = J; m.duration = F / m.fps;
  m.root = Math.max(0, m.parent.indexOf(-1));
  let ground = Infinity;
  for (let k = 1; k < pos.length; k += 3) if (pos[k] < ground) ground = pos[k];
  const tops = [];
  for (let f = 0; f < F; f += Math.max(1, Math.floor(F / 40))) { let t = -Infinity; for (let j = 0; j < J; j++) t = Math.max(t, pos[(f * J + j) * 3 + 1]); tops.push(t); }
  tops.sort((a, b) => a - b);
  m.ground = ground; m.height = Math.max(1e-6, tops[Math.floor(tops.length / 2)] - ground);
  const hips = []; for (let f = 0; f < F; f += Math.max(1, Math.floor(F / 40))) hips.push(pos[(f * J + m.root) * 3 + 1]);
  hips.sort((a, b) => a - b); m.hip = Math.max(1e-6, hips[Math.floor(hips.length / 2)] - ground);   // 腰の高さ
  // --- 体の進み方 ---
  // mocopiは収録の最初などに位置が一瞬で数m飛ぶことがある。人が歩く速さではありえない移動（身長の4倍/秒以上）は「飛び」として取り除く
  const R = m.root, H = m.height, px = new Float32Array(F), pz = new Float32Array(F);
  m.jump = new Uint8Array(F);
  for (let f = 1; f < F; f++) {
    let dx = pos[(f * J + R) * 3] - pos[((f - 1) * J + R) * 3], dz = pos[(f * J + R) * 3 + 2] - pos[((f - 1) * J + R) * 3 + 2];
    if (Math.hypot(dx, dz) * m.fps > 4 * H) { dx = 0; dz = 0; m.jump[f] = 1; }
    px[f] = px[f - 1] + dx; pz[f] = pz[f - 1] + dz;
  }
  m.px = px; m.pz = pz;   // 飛びを除いた、体の通り道
  // 通り道を約1.2秒の移動平均でならす → これを引くと「その場で歩く」表示になる（左右の揺れは残る）
  const w = Math.max(1, Math.round(m.fps * 0.6)), sx = new Float32Array(F), sz = new Float32Array(F);
  const cx = new Float64Array(F + 1), cz = new Float64Array(F + 1);
  for (let f = 0; f < F; f++) { cx[f + 1] = cx[f] + px[f]; cz[f + 1] = cz[f] + pz[f]; }
  for (let f = 0; f < F; f++) { const a = Math.max(0, f - w), b = Math.min(F, f + w + 1); sx[f] = (cx[b] - cx[a]) / (b - a); sz[f] = (cz[b] - cz[a]) / (b - a); }
  // 進んでいる向き（フレームごと）。曲がって歩いても、カメラがこの向きについていくので、いつも同じ向きに歩いて見える
  const k = Math.max(1, Math.round(m.fps * 0.4)), hd = new Float32Array(F); let lastA = NaN;
  for (let f = 0; f < F; f++) {
    const a = Math.max(0, f - k), b = Math.min(F - 1, f + k), dx = sx[b] - sx[a], dz = sz[b] - sz[a];
    if (b > a && Math.hypot(dx, dz) / ((b - a) / m.fps) > 0.25 * H) {
      let ang = Math.atan2(dz, dx);
      if (!isNaN(lastA)) { while (ang - lastA > Math.PI) ang -= 2 * Math.PI; while (ang - lastA < -Math.PI) ang += 2 * Math.PI; }
      lastA = ang;
    }
    hd[f] = lastA;
  }
  let first = hd.findIndex(v => !isNaN(v));
  if (first < 0) hd.fill(0); else for (let f = 0; f < first; f++) hd[f] = hd[first];
  const hs = new Float32Array(F), ch = new Float64Array(F + 1), wh = Math.max(1, Math.round(m.fps * 0.5));
  for (let f = 0; f < F; f++) ch[f + 1] = ch[f] + hd[f];
  for (let f = 0; f < F; f++) { const a = Math.max(0, f - wh), b = Math.min(F, f + wh + 1); hs[f] = (ch[b] - ch[a]) / (b - a); }
  m.hd = hs;
  // 描くときに各関節から引く量：（生のルート位置 − 飛びを除いた位置）＋ ならした位置
  m.sx = new Float32Array(F); m.sz = new Float32Array(F);
  for (let f = 0; f < F; f++) { m.sx[f] = pos[(f * J + R) * 3] - px[f] + sx[f]; m.sz[f] = pos[(f * J + R) * 3 + 2] - pz[f] + sz[f]; }
  m.bones = [];
  for (let j = 0; j < J; j++) {
    const p = m.parent[j]; if (p < 0) continue;
    const wd = boneWidth(m.names[p], m.names[j]);
    if (wd > 0) m.bones.push({ a: p, b: j, w: wd });
  }
  m.heads = [];
  m.names.forEach((n, j) => {
    if (!/head/i.test(n) || m.end[j]) return;
    m.heads.push({ j, tip: m.parent.findIndex((p, k) => p === j) });
  });
  const q = [
    findJoint(m.names, ['l_up_arm', 'leftarm', 'leftupperarm', 'lshldr', 'left_arm']),
    findJoint(m.names, ['r_up_arm', 'rightarm', 'rightupperarm', 'rshldr', 'right_arm']),
    findJoint(m.names, ['r_up_leg', 'rightupleg', 'rightupperleg', 'rthigh', 'right_up_leg']),
    findJoint(m.names, ['l_up_leg', 'leftupleg', 'leftupperleg', 'lthigh', 'left_up_leg']),
  ];
  m.torso = q.every(i => i >= 0) ? q : null;
  m.ready = true;
  return m;
}

/** 歩いている区間の検出用：0.2秒ごとの体の水平移動の速さ */
export function motionEnergy(m, step = 0.2) {
  prepMotion(m);
  const n = Math.max(2, Math.floor(m.duration / step)), e = new Float32Array(n), J = m.J;
  // 全関節の移動の速さの平均（身長比）。体が前に進む分も、手足の振りも含む
  const fr = t => Math.min(m.frames - 1, Math.round(t * m.fps)) * J * 3;
  for (let i = 1; i < n; i++) {
    const a = fr((i - 1) * step), b = fr(i * step); let s = 0;
    for (let j = 0; j < J; j++) s += Math.hypot(m.pos[b + j * 3] - m.pos[a + j * 3], m.pos[b + j * 3 + 1] - m.pos[a + j * 3 + 1], m.pos[b + j * 3 + 2] - m.pos[a + j * 3 + 2]);
    e[i] = s / J / step / m.height;
    // 位置が飛んだ瞬間は「動き」として数えない
    const f0 = Math.min(m.frames - 1, Math.round((i - 1) * step * m.fps)), f1 = Math.min(m.frames - 1, Math.round(i * step * m.fps));
    for (let f = f0 + 1; f <= f1; f++) if (m.jump[f]) { e[i] = 0; break; }
  }
  e[0] = e[1];
  return e;
}

/* ================= マネキンの描画 ================= */
/* カメラの向き（全部のマネキンで共通）。az：0 = 真横（右へ歩く）、90° = 正面、-90° = 後ろ。pitch：見下ろす角度（90°で真上） */
export const VIEW_PRESETS = [
  { key: 'quarter', label: '斜め前', az: 40, pitch: 14 },
  { key: 'front', label: '正面', az: 90, pitch: 6 },
  { key: 'side', label: '横', az: 0, pitch: 6 },
  { key: 'back', label: '後ろ', az: -90, pitch: 6 },
  { key: 'top', label: '上', az: 0, pitch: 89 },
];
export const view = { az: 40 * Math.PI / 180, pitch: 14 * Math.PI / 180, key: 'quarter' };
export function setView(az, pitch, key = '') {
  view.az = az; view.pitch = Math.max(-5 * Math.PI / 180, Math.min(89 * Math.PI / 180, pitch)); view.key = key;
}
const BG = '#0a0b0d';

function headingFor(m, ts, td) {
  // 切り出し区間の中で、体が進んだ向き
  const f0 = Math.max(0, Math.min(m.frames - 1, Math.round(ts * m.fps)));
  const f1 = Math.max(0, Math.min(m.frames - 1, Math.round((ts + td) * m.fps)));
  const dx = m.sx[f1] - m.sx[f0], dz = m.sz[f1] - m.sz[f0];
  if (Math.hypot(dx, dz) < 0.15 * m.height) return null;   // ほとんど進んでいない
  return Math.atan2(dz, dx);
}

/** 長さ L 秒の切り出し位置を選ぶ：歩いている区間 [a, b] の中で、いちばんまっすぐ長く進んでいる所（同じくらいなら真ん中） */
export function bestWindow(m, L, a, b) {
  prepMotion(m);
  const dur = m.duration; L = Math.min(L, dur);
  let lo = Math.min(a, Math.max(0, b - L)), hi = Math.max(a, b - L);
  lo = Math.max(0, Math.min(lo, dur - L)); hi = Math.max(lo, Math.min(hi, dur - L));
  const cand = [];
  for (let s = lo; s <= hi + 1e-6; s += 0.1) {
    const f0 = Math.min(m.frames - 1, Math.round(s * m.fps)), f1 = Math.min(m.frames - 1, Math.round((s + L) * m.fps));
    cand.push([s, Math.hypot(m.px[f1] - m.px[f0], m.pz[f1] - m.pz[f0])]);
  }
  const mx = Math.max(...cand.map(c => c[1])), good = cand.filter(c => c[1] >= mx * 0.97);
  return good[Math.floor((good.length - 1) / 2)][0];
}

export function drawMotion(cv, m, t, ts, td) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, J = m.J;
  g.fillStyle = BG; g.fillRect(0, 0, W, H);
  const x = Math.max(0, Math.min(m.frames - 1.001, t * m.fps)), f0 = Math.floor(x), f1 = Math.min(m.frames - 1, f0 + 1), u = x - f0;
  const delta = view.az - (m.hd[f0] * (1 - u) + m.hd[f1] * u);
  const cd = Math.cos(delta), sd = Math.sin(delta), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
  const ox = m.sx[f0] * (1 - u) + m.sx[f1] * u, oz = m.sz[f0] * (1 - u) + m.sz[f1] * u;
  const s = H * 0.8 / m.height, cx = W / 2, gy = H * 0.92;
  const X = new Float32Array(J), Y = new Float32Array(J), D = new Float32Array(J);
  for (let j = 0; j < J; j++) {
    const a = (f0 * J + j) * 3, b = (f1 * J + j) * 3;
    const px = m.pos[a] * (1 - u) + m.pos[b] * u - ox, py = m.pos[a + 1] * (1 - u) + m.pos[b + 1] * u - m.ground, pz = m.pos[a + 2] * (1 - u) + m.pos[b + 2] * u - oz;
    const rx = px * cd - pz * sd, rz = px * sd + pz * cd;
    X[j] = cx + rx * s; Y[j] = gy - py * cp * s + rz * sp * s; D[j] = rz;
  }
  // 足元の影
  g.fillStyle = 'rgba(255,255,255,.07)';
  g.beginPath(); g.ellipse(cx, gy, m.height * 0.2 * s, m.height * 0.045 * s, 0, 0, Math.PI * 2); g.fill();

  const items = [];
  for (const b of m.bones) items.push({ d: (D[b.a] + D[b.b]) / 2, k: 0, b });
  for (const h of m.heads) {
    let hx = X[h.j], hy = Y[h.j], hd = D[h.j], r = m.height * 0.062 * s;
    if (h.tip >= 0) { const len = Math.hypot(X[h.tip] - hx, Y[h.tip] - hy); hx = (hx + X[h.tip]) / 2; hy = (hy + Y[h.tip]) / 2; hd = (hd + D[h.tip]) / 2; r = Math.max(r, len * 0.55); }
    else hy -= r;
    items.push({ d: hd + 1e-4, k: 1, hx, hy, r });
  }
  if (m.torso) items.push({ d: m.torso.reduce((a, j) => a + D[j], 0) / 4 - 1e-4, k: 2 });
  items.sort((a, b) => a.d - b.d);
  const shade = d => { const k = 0.8 + Math.max(-1, Math.min(1, d / (0.22 * m.height))) * 0.2; return `rgb(${Math.round(214 * k)},${Math.round(218 * k)},${Math.round(226 * k)})`; };
  const ol = Math.max(1, W / 200);
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const it of items) {
    const col = shade(it.d);
    if (it.k === 0) {
      const w = Math.max(1.5, it.b.w * m.height * s);
      g.beginPath(); g.moveTo(X[it.b.a], Y[it.b.a]); g.lineTo(X[it.b.b], Y[it.b.b]);
      if (it.b.w < 0.09) { g.strokeStyle = BG; g.lineWidth = w + ol * 2; g.stroke(); }   // 胴体の骨は継ぎ目を出さない
      g.strokeStyle = col; g.lineWidth = w; g.stroke();
    } else if (it.k === 1) {
      g.beginPath(); g.arc(it.hx, it.hy, it.r + ol, 0, Math.PI * 2); g.fillStyle = BG; g.fill();
      g.beginPath(); g.arc(it.hx, it.hy, it.r, 0, Math.PI * 2); g.fillStyle = col; g.fill();
    } else {
      const q = m.torso, w = 0.05 * m.height * s;
      g.beginPath(); g.moveTo(X[q[0]], Y[q[0]]); for (let i = 1; i < 4; i++) g.lineTo(X[q[i]], Y[q[i]]); g.closePath();
      g.strokeStyle = BG; g.lineWidth = w + ol * 2; g.stroke();
      g.fillStyle = col; g.fill(); g.strokeStyle = col; g.lineWidth = w; g.stroke();
    }
  }
}

