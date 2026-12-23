// BVH + GLB -> レンダラー用バイナリ。使い方: node prep.mjs motion.mjsのパス glb bvh start len fps out.bin
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const [, , mjs, glbP, bvhP, ts, td, fps, out] = process.argv;
const { bvhToMotion, prepMotion } = await import(pathToFileURL(mjs).href);
const g = await readFile(glbP), jl = g.readUInt32LE(12), J = JSON.parse(g.subarray(20, 20 + jl).toString()), bin = g.subarray(20 + jl + 8);
const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function acc(i) {
  const a = J.accessors[i], v = J.bufferViews[a.bufferView], T = CT[a.componentType], n = NC[a.type], st = v.byteStride || n * T.BYTES_PER_ELEMENT, o = new Float64Array(a.count * n), b0 = (v.byteOffset || 0) + (a.byteOffset || 0);
  const nm = a.normalized ? { 5121: 255, 5123: 65535, 5120: 127, 5122: 32767 }[a.componentType] : 1;
  for (let k = 0; k < a.count; k++) { const s = bin.subarray(b0 + k * st, b0 + k * st + n * T.BYTES_PER_ELEMENT), w = new T(Uint8Array.from(s).buffer); for (let e = 0; e < n; e++) o[k * n + e] = w[e] / nm; }
  return o;
}
const mn = J.nodes.findIndex(n => n.mesh !== undefined && n.skin !== undefined), skin = J.skins[J.nodes[mn].skin], prims = J.meshes[J.nodes[mn].mesh].primitives;
if (prims.length !== 1) throw new Error('prims ' + prims.length);
const at = prims[0].attributes, pos = acc(at.POSITION), nor = acc(at.NORMAL), ji = acc(at.JOINTS_0), jw = acc(at.WEIGHTS_0), idx = acc(prims[0].indices), ib = acc(skin.inverseBindMatrices);
const par = new Array(J.nodes.length).fill(-1); J.nodes.forEach((n, i) => (n.children || []).forEach(c => { par[c] = i; }));
const tr = J.nodes.map(n => (n.matrix ? n.matrix.slice(12, 15) : n.translation || [0, 0, 0]));
const name = n => (J.nodes[n].name || '').replace(/^human_low_?/, '');
const order = []; { const v = i => { order.push(i); (J.nodes[i].children || []).forEach(v); }; J.nodes.forEach((n, i) => par[i] < 0 && v(i)); }
const m = prepMotion(bvhToMotion(await readFile(bvhP, 'utf8')));
if (!m.rot) throw new Error('no rot');
if (+ts + +td > m.duration + .05) throw new Error('trim out of range ' + m.duration);
const slot = new Map(m.rnames.map((n, i) => [n, i])), rootN = J.nodes.findIndex((n, i) => name(i) === 'root');
const hit = J.nodes.filter((n, i) => slot.has(name(i))).length; if (hit < 20) throw new Error('bones ' + hit);
// 高さ：three の Box3 と同じく静止姿勢の頂点範囲
let y0 = 1e9, y1 = -1e9; for (let i = 1; i < pos.length; i += 3) { y0 = Math.min(y0, pos[i]); y1 = Math.max(y1, pos[i]); }
const height = y1 - y0, hip = tr[rootN][1], N = Math.round(td * fps), az = 40 * Math.PI / 180;
const Q = (x, y, z, w, t) => [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), t[0], 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), t[1], 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), t[2]];
const mul = (a, b) => { const o = new Array(12); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0); return o; };
const IB = skin.joints.map((_, k) => { const s = ib.subarray(k * 16, k * 16 + 16); return [s[0], s[4], s[8], s[12], s[1], s[5], s[9], s[13], s[2], s[6], s[10], s[14]]; });
const V = pos.length / 3, B = skin.joints.length, F = new Float32Array(N * B * 12), R = m.rnames.length;
for (let f = 0; f < N; f++) {
  const t = +ts + f / fps, x = Math.max(0, Math.min(m.frames - 1.001, t * m.fps)), f0 = Math.floor(x), f1 = Math.min(m.frames - 1, f0 + 1), u = x - f0, L = (a, b) => a * (1 - u) + b * u;
  const k = hip / m.hip, ra = (f0 * m.J + m.root) * 3, rb = (f1 * m.J + m.root) * 3, p = m.pos, W = [];
  const rp = [(L(p[ra], p[rb]) - L(m.sx[f0], m.sx[f1])) * k, (L(p[ra + 1], p[rb + 1]) - m.ground) * k, (L(p[ra + 2], p[rb + 2]) - L(m.sz[f0], m.sz[f1])) * k];
  const yaw = -(az - L(m.hd[f0], m.hd[f1])), turn = Q(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2), [0, 0, 0]);
  for (const i of order) {
    let q = [0, 0, 0, 1]; const s = slot.get(name(i));
    if (s !== undefined) { const a = (f0 * R + s) * 4, c = (f1 * R + s) * 4, r = m.rot, d = r[a] * r[c] + r[a + 1] * r[c + 1] + r[a + 2] * r[c + 2] + r[a + 3] * r[c + 3], w = d < 0 ? -u : u; q = [0, 1, 2, 3].map(e => r[a + e] * (1 - u) + r[c + e] * w); const n = Math.hypot(...q); q = q.map(e => e / n); }
    const loc = Q(...q, i === rootN ? rp : tr[i]); W[i] = mul(par[i] < 0 ? turn : W[par[i]], loc);
  }
  skin.joints.forEach((n, b) => F.set(mul(W[n], IB[b]), (f * B + b) * 12));
}
const H = new Uint32Array([V, idx.length / 3, B, N]), h2 = new Float32Array([height, +td, +fps]);
await writeFile(out, Buffer.concat([H, h2, Float32Array.from(pos), Float32Array.from(nor), Uint32Array.from(ji), Float32Array.from(jw), Uint32Array.from(idx), F].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength))));
console.log(bvhP.split('/').pop(), 'V', V, 'T', idx.length / 3, 'B', B, 'N', N, 'dur', m.duration.toFixed(1), 'h', height.toFixed(1));
