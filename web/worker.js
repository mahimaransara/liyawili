// Image work, off the main thread so that slow phones stay responsive.
'use strict';

// Projective map from the unit square to quad q = [TL, TR, BR, BL] in pixels.
function homography(q) {
  const [a, b, c, d] = q;
  const sx = a.x - b.x + c.x - d.x, sy = a.y - b.y + c.y - d.y;
  const dx1 = b.x - c.x, dx2 = d.x - c.x, dy1 = b.y - c.y, dy2 = d.y - c.y;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
  return [b.x - a.x + g * b.x, d.x - a.x + h * d.x, a.x,
          b.y - a.y + g * b.y, d.y - a.y + h * d.y, a.y, g, h];
}

function warp(src, sw, sh, quad, w, h) {
  const m = homography(quad), out = new Uint8ClampedArray(w * h * 4);
  let o = 0;
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    for (let x = 0; x < w; x++, o += 4) {
      const u = (x + 0.5) / w, z = m[6] * u + m[7] * v + 1;
      const fx = Math.min(sw - 1.001, Math.max(0, (m[0] * u + m[1] * v + m[2]) / z - 0.5));
      const fy = Math.min(sh - 1.001, Math.max(0, (m[3] * u + m[4] * v + m[5]) / z - 0.5));
      const x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0;
      const i = (y0 * sw + x0) * 4, j = i + sw * 4;
      const p = (1 - ax) * (1 - ay), q = ax * (1 - ay), r = (1 - ax) * ay, s = ax * ay;
      out[o] = src[i] * p + src[i + 4] * q + src[j] * r + src[j + 4] * s;
      out[o + 1] = src[i + 1] * p + src[i + 5] * q + src[j + 1] * r + src[j + 5] * s;
      out[o + 2] = src[i + 2] * p + src[i + 6] * q + src[j + 2] * r + src[j + 6] * s;
      out[o + 3] = 255;
    }
  }
  return out;
}

const lum = (d, i) => (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;

// Evens out shadows: finds the paper brightness block by block and divides by it.
function clean(d, w, h, bw) {
  const B = Math.max(16, Math.round(Math.max(w, h) / 40));
  const gw = Math.ceil(w / B), gh = Math.ceil(h / B), grid = new Float32Array(gw * gh);
  const hist = new Uint32Array(256);
  let top = 0;
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    hist.fill(0);
    let n = 0;
    for (let y = gy * B; y < Math.min(h, gy * B + B); y += 2)
      for (let x = gx * B; x < Math.min(w, gx * B + B); x += 2) { hist[lum(d, (y * w + x) * 4)]++; n++; }
    let k = 255, seen = 0;
    while (k > 0 && (seen += hist[k]) < n * 0.15) k--;
    grid[gy * gw + gx] = k;
    top = Math.max(top, k);
  }
  // A floor keeps photos and dark stamps from being bleached.
  const smooth = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    let s = 0, n = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const X = x + i, Y = y + j;
      if (X >= 0 && Y >= 0 && X < gw && Y < gh) { s += Math.max(grid[Y * gw + X], top * 0.5); n++; }
    }
    smooth[y * gw + x] = s / n;
  }
  for (let y = 0; y < h; y++) {
    const fy = Math.min(gh - 1, Math.max(0, y / B - 0.5)), y0 = fy | 0, y1 = Math.min(gh - 1, y0 + 1), ay = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(gw - 1, Math.max(0, x / B - 0.5)), x0 = fx | 0, x1 = Math.min(gw - 1, x0 + 1), ax = fx - x0;
      const bg = (smooth[y0 * gw + x0] * (1 - ax) + smooth[y0 * gw + x1] * ax) * (1 - ay)
               + (smooth[y1 * gw + x0] * (1 - ax) + smooth[y1 * gw + x1] * ax) * ay;
      const i = (y * w + x) * 4;
      if (bw) {
        let t = (lum(d, i) / bg - 0.5) / 0.36;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        d[i] = d[i + 1] = d[i + 2] = 255 * t * t * (3 - 2 * t);
      } else {
        const g = 262 / bg;
        for (let c = 0; c < 3; c++) d[i + c] = (d[i + c] * g - 20) * 1.085;
      }
    }
  }
}

// Finds the sheet or card: the largest area that differs from the colour around the photo's edge.
function detect(d, w, h) {
  const edge = [[], [], []];
  const add = i => { for (let c = 0; c < 3; c++) edge[c].push(d[i + c]); };
  for (let x = 0; x < w; x++) { add(x * 4); add(((h - 1) * w + x) * 4); }
  for (let y = 0; y < h; y++) { add(y * w * 4); add((y * w + w - 1) * 4); }
  const mid = edge.map(e => e.sort((a, b) => a - b)[e.length >> 1]);
  const N = w * h, dist = new Uint8Array(N), hist = new Uint32Array(256);
  for (let i = 0; i < N; i++) {
    const v = (Math.abs(d[i * 4] - mid[0]) + Math.abs(d[i * 4 + 1] - mid[1]) + Math.abs(d[i * 4 + 2] - mid[2])) / 3 | 0;
    dist[i] = v; hist[v]++;
  }
  let sum = 0, wb = 0, sb = 0, best = -1, cut = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  for (let i = 0; i < 256; i++) {
    wb += hist[i]; sb += i * hist[i];
    const wf = N - wb;
    if (!wb || !wf) continue;
    const v = wb * wf * (sb / wb - (sum - sb) / wf) ** 2;
    if (v > best) { best = v; cut = i; }
  }
  // A pale card holds a dark photo that can pull the cut too high, so lower cuts are tried too.
  for (const t of [cut, cut * 0.6, cut * 0.35, cut * 0.2]) {
    const q = t >= 8 && largest(dist, w, h, t);
    if (q) return q;
  }
  return null;
}

function largest(dist, w, h, cut) {
  const N = w * h, seen = new Uint8Array(N), stack = new Int32Array(N);
  let big = null;
  for (let s = 0; s < N; s++) {
    if (seen[s] || dist[s] <= cut) continue;
    let n = 1, count = 0;
    stack[0] = s; seen[s] = 1;
    const e = [[1e9], [-1e9], [-1e9], [1e9]]; // TL min x+y, TR max x-y, BR max x+y, BL min x-y
    while (n) {
      const p = stack[--n], x = p % w, y = p / w | 0;
      count++;
      if (x + y < e[0][0]) e[0] = [x + y, x, y];
      if (x - y > e[1][0]) e[1] = [x - y, x + 1, y];
      if (x + y > e[2][0]) e[2] = [x + y, x + 1, y + 1];
      if (x - y < e[3][0]) e[3] = [x - y, x, y + 1];
      const go = k => { if (!seen[k] && dist[k] > cut) { seen[k] = 1; stack[n++] = k; } };
      if (x) go(p - 1);
      if (x < w - 1) go(p + 1);
      if (y) go(p - w);
      if (y < h - 1) go(p + w);
    }
    if (!big || count > big.count) big = { count, e };
  }
  if (!big) return null;
  const q = big.e.map(c => ({ x: c[1] / w, y: c[2] / h }));
  let area = 0;
  q.forEach((p, i) => { const r = q[(i + 1) % 4]; area += p.x * r.y - r.x * p.y; });
  area = Math.abs(area) / 2;
  if (area < 0.12 || area > 0.985 || big.count / N < area * 0.7) return null;
  // A hair inside the edge, so that no line of the table shows.
  const mx = q.reduce((s, p) => s + p.x, 0) / 4, my = q.reduce((s, p) => s + p.y, 0) / 4;
  return q.map(p => ({ x: mx + (p.x - mx) * 0.99, y: my + (p.y - my) * 0.99 }));
}

onmessage = ({ data: m }) => {
  try {
    const src = new Uint8ClampedArray(m.buf);
    if (m.job === 'detect') return postMessage({ id: m.id, quad: detect(src, m.w, m.h) });
    const out = warp(src, m.w, m.h, m.quad, m.ow, m.oh);
    if (m.filter !== 'original') clean(out, m.ow, m.oh, m.filter === 'bw');
    postMessage({ id: m.id, buf: out.buffer }, [out.buffer]);
  } catch (e) { postMessage({ id: m.id, error: String(e) }); }
};
