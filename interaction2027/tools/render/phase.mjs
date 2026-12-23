// 歩行1周期をn等分した時刻のフレーム番号（コマ送り図用）。使い方: node phase.mjs bvh start len fps n
import { readFile } from 'node:fs/promises';
import { bvhToMotion, prepMotion } from './motion.mjs';
/** 論文用のコマ送り：左足が最も前に出た瞬間から次の同じ瞬間までを1周期とし、n等分した時刻（秒） */
function cyclePhases(m, [ts, td], n) {
  const low = m.names.map(x => x.toLowerCase()), L = low.indexOf('l_foot'), R = low.indexOf('r_foot'), J = m.J, P = m.pos;
  const f0 = Math.round(ts * m.fps), f1 = Math.min(m.frames - 1, Math.round((ts + td) * m.fps)), s = [];
  for (let f = f0; f <= f1; f++) {
    const a = (f * J + L) * 3, b = (f * J + R) * 3;
    s.push((P[a] - P[b]) * Math.cos(m.hd[f]) + (P[a + 2] - P[b + 2]) * Math.sin(m.hd[f]));
  }
  const top = Math.max(...s), peaks = [], w = Math.round(m.fps * 0.3);
  for (let i = w; i < s.length - w; i++) {
    const near = s.slice(i - w, i + w + 1);
    if (s[i] > 0.5 * top && s[i] === Math.max(...near) && (!peaks.length || i - peaks[peaks.length - 1] > w)) peaks.push(i);
  }
  const k = Math.max(0, Math.floor(peaks.length / 2) - 1);
  const [a, b] = peaks.length > 1 ? [peaks[k], peaks[k + 1]] : [0, Math.min(s.length - 1, Math.round(1.1 * m.fps))];
  return Array.from({ length: n }, (_, i) => (f0 + a + (b - a) * i / n) / m.fps);
}

const [, , b, s, l, fps, n] = process.argv, m = prepMotion(bvhToMotion(await readFile(b, 'utf8')));
console.log(cyclePhases(m, [+s, +l], +n).map(t => Math.min(l * fps - 1, Math.round((t - s) * fps))).join(' '));
