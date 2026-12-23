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
  const m = homography(quad), out = new Uint8ClampedArray(w * h * 4), row = sw * 4;
  const ux = m[0] / w, uy = m[3] / w, uz = m[6] / w, mx = sw - 1.001, my = sh - 1.001;
  let o = 0;
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    let X = m[1] * v + m[2] + ux / 2, Y = m[4] * v + m[5] + uy / 2, Z = m[7] * v + 1 + uz / 2;
    for (let x = 0; x < w; x++, o += 4, X += ux, Y += uy, Z += uz) {
      let fx = X / Z - 0.5, fy = Y / Z - 0.5;
      fx = fx < 0 ? 0 : fx > mx ? mx : fx; fy = fy < 0 ? 0 : fy > my ? my : fy;
      const x0 = fx | 0, y0 = fy | 0;
      // Weights in 1/256, so that the sums stay whole numbers.
      const ax = (fx - x0) * 256 | 0, ay = (fy - y0) * 256 | 0, s = ax * ay, q = (ax << 8) - s, r = (ay << 8) - s, p = 65536 - q - r - s;
      const i = (y0 * sw + x0) * 4, j = i + row;
      out[o] = (src[i] * p + src[i + 4] * q + src[j] * r + src[j + 4] * s) >>> 16;
      out[o + 1] = (src[i + 1] * p + src[i + 5] * q + src[j + 1] * r + src[j + 5] * s) >>> 16;
      out[o + 2] = (src[i + 2] * p + src[i + 6] * q + src[j + 2] * r + src[j + 6] * s) >>> 16;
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

// For cards: stretches dull light to full contrast, takes out a colour cast, and sharpens small print a little.
function clear(d, w, h) {
  const N = w * h, hist = new Uint32Array(256), L = new Uint8Array(N);
  for (let i = 0; i < N; i++) hist[L[i] = lum(d, i * 4)]++;
  const at = part => { let n = 0, k = 0; while (k < 255 && (n += hist[k]) < N * part) k++; return k; };
  const lo = at(.005), hi = at(.98);
  if (hi - lo < 40) return;
  const from = lo * .7, g = Math.min(1.7, 246 / (hi - from));
  const top = [0, 0, 0]; let n = 0;
  for (let i = 0; i < N; i += 3) if (L[i] >= hi) { for (let c = 0; c < 3; c++) top[c] += d[i * 4 + c]; n++; }
  const grey = (top[0] + top[1] + top[2]) / 3;
  const lut = top.map(v => { const k = g * Math.min(1.1, Math.max(.9, grey / Math.max(1, v))); return Float32Array.from({ length: 256 }, (_, i) => (i - from) * k); });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, i = p * 4;
    let e = 0;
    if (x && y && x < w - 1 && y < h - 1) { e = (L[p] * 4 - L[p - 1] - L[p + 1] - L[p - w] - L[p + w]) * .22; e = e > 22 ? 22 : e < -22 ? -22 : e; }
    d[i] = lut[0][d[i]] + e; d[i + 1] = lut[1][d[i + 1]] + e; d[i + 2] = lut[2][d[i + 2]] + e;
  }
}

// How crisp a straightened picture is: how much of its strongest steps happens within 2 pixels, against within 8.
function crisp(d, w, h) {
  const near = new Uint32Array(256), far = new Uint32Array(256), r = w * 4;
  let n = 0;
  for (let y = 8; y < h - 8; y += 3) for (let x = 8; x < w - 8; x += 2, n += 2) {
    const i = (y * w + x) * 4 + 1;
    near[Math.abs(d[i + 4] - d[i - 4])]++; near[Math.abs(d[i + r] - d[i - r])]++;
    far[Math.abs(d[i + 16] - d[i - 16])]++; far[Math.abs(d[i + 4 * r] - d[i - 4 * r])]++;
  }
  const top = hist => { let k = 255, seen = 0; while (k && (seen += hist[k]) < n * .01) k--; return k; };
  const f = top(far);
  return f < 25 ? 1 : top(near) / f;          // hardly any detail: nothing to judge by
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

// Whitens the bits of table outside a card's rounded corners (3.18 mm on an 85.6 mm card).
function corners(d, w, h) {
  const r = Math.max(w, h) * .0372;
  for (let y = 0; y < r; y++) {
    const n = Math.ceil(r - Math.sqrt(r * r - (r - y - .5) ** 2));
    for (const Y of [y, h - 1 - y]) for (let x = 0; x < n; x++) for (const X of [x, w - 1 - x]) { const i = (Y * w + X) * 4; d[i] = d[i + 1] = d[i + 2] = 255; }
  }
}

// Moves each side of quad q (pixels) to the strongest straight edge within R pixels of it, then crosses the sides.
// Cards have rounded corners, so the corners come from the sides, never from the picture at the corner.
function snap(d, w, h, q, R) {
  const S = 40, W = 2 * R + 1, G = new Float32Array(S * W), sides = [];
  const mx = (q[0].x + q[1].x + q[2].x + q[3].x) / 4, my = (q[0].y + q[1].y + q[2].y + q[3].y) / 4;
  const px = (x, y) => (Math.min(h - 1, Math.max(0, Math.round(y))) * w + Math.min(w - 1, Math.max(0, Math.round(x)))) * 4;
  for (let k = 0; k < 4; k++) {
    const a = q[k], b = q[(k + 1) % 4], len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    let nx = (b.y - a.y) / len, ny = (a.x - b.x) / len;
    if ((a.x - mx) * nx + (a.y - my) * ny < 0) { nx = -nx; ny = -ny; }        // outwards
    let all = 0;
    for (let s = 0; s < S; s++) {
      const t = .1 + .8 * s / (S - 1), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      for (let o = 0; o < W; o++) {
        const i = px(x + nx * (o - R + 1.5), y + ny * (o - R + 1.5)), j = px(x + nx * (o - R - 1.5), y + ny * (o - R - 1.5));
        const v = Math.abs(d[i] - d[j]) + Math.abs(d[i + 1] - d[j + 1]) + Math.abs(d[i + 2] - d[j + 2]);
        all += G[s * W + o] = v > 120 ? 120 : v;
      }
    }
    const mean = all / G.length;
    let best = -1, A = R, B = R;
    for (let u = 0; u < W; u++) for (let v = 0; v < W; v++) {
      let sum = 0;
      for (let s = 0; s < S; s++) sum += G[s * W + Math.round(u + (v - u) * (.1 + .8 * s / (S - 1)))];
      sum *= 1 + .12 * (u + v - 2 * R) / (2 * R);           // of two like edges, the outer one is the card's
      if (sum > best) { best = sum; A = u; B = v; }
    }
    let seen = 0;
    for (let s = 0; s < S; s++) if (G[s * W + Math.round(A + (B - A) * (.1 + .8 * s / (S - 1)))] > Math.max(24, mean * 1.4)) seen++;
    sides.push({ a: { x: a.x + nx * (A - R), y: a.y + ny * (A - R) }, b: { x: b.x + nx * (B - R), y: b.y + ny * (B - R) }, seen: seen / S });
  }
  const cross = (m, n) => {
    const r = { x: m.b.x - m.a.x, y: m.b.y - m.a.y }, s = { x: n.b.x - n.a.x, y: n.b.y - n.a.y }, z = r.x * s.y - r.y * s.x;
    const t = ((n.a.x - m.a.x) * s.y - (n.a.y - m.a.y) * s.x) / (z || 1e-9);
    return { x: m.a.x + r.x * t, y: m.a.y + r.y * t };
  };
  return { quad: sides.map((s, i) => cross(sides[(i + 3) % 4], s)), seen: Math.min(...sides.map(s => s.seen)) };
}

// A small copy, averaged, for finding edges.
function shrink(d, w, h, max) {
  const k = Math.max(1, Math.max(w, h) / max), W = Math.round(w / k), H = Math.round(h / k), out = new Uint8ClampedArray(W * H * 4), st = Math.max(1, k / 3);
  for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      const p = (Math.min(h - 1, y * k + j * st | 0) * w + Math.min(w - 1, x * k + i * st | 0)) * 4;
      r += d[p]; g += d[p + 1]; b += d[p + 2]; n++;
    }
    out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
  }
  return { d: out, w: W, h: H };
}

const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const sizes = q => [Math.max(dist2(q[0], q[1]), dist2(q[3], q[2])), Math.max(dist2(q[1], q[2]), dist2(q[0], q[3]))];
/** Moves side k of q (from corner k to corner k + 1) outwards until q has the card's shape. */
function stretch(q, k, ratio) {
  const [a, b] = sizes(q), along = k % 2 ? b : a, deep = k % 2 ? a : b;       // side k is this long; the depth is what grows
  const want = along > deep ? along / ratio : along * ratio, m = want / deep, o = q.map(p => ({ ...p })), i = k, j = (k + 1) % 4, i2 = (k + 3) % 4, j2 = (k + 2) % 4;
  o[i] = { x: q[i2].x + (q[i].x - q[i2].x) * m, y: q[i2].y + (q[i].y - q[i2].y) * m };
  o[j] = { x: q[j2].x + (q[j].x - q[j2].x) * m, y: q[j2].y + (q[j].y - q[j2].y) * m };
  return o;
}
// A hair inside the edges, so that no line of the table shows.
const inset = q => { const x = (q[0].x + q[1].x + q[2].x + q[3].x) / 4, y = (q[0].y + q[1].y + q[2].y + q[3].y) / 4; return q.map(p => ({ x: x + (p.x - x) * .992, y: y + (p.y - y) * .992 })); };
const inside = q => q.map(p => ({ x: Math.min(1, Math.max(0, p.x)), y: Math.min(1, Math.max(0, p.y)) }));
const boxAt = (w, h, part, ratio) => { const cw = Math.min(w * part, h * part * ratio), ch = cw / ratio, x = (w - cw) / 2, y = (h - ch) / 2; return [{ x, y }, { x: x + cw, y }, { x: x + cw, y: y + ch }, { x, y: y + ch }]; };
/** ratio: width by height of the card looked for, or 0. Returns {quad, sure}; quad is null when nothing was found. */
function find(d, w, h, ratio) {
  const s = shrink(d, w, h, 300), unit = q => inside(inset(q.map(p => ({ x: p.x / s.w, y: p.y / s.h }))));
  const rough = detect(s.d, s.w, s.h);
  if (rough) {
    const px = rough.map(p => ({ x: p.x * s.w, y: p.y * s.h }));
    let f = snap(s.d, s.w, s.h, px, 8);
    // A band on the card may be the colour of the table and be left out. Then the shape is wrong, and one side
    // is looked for again where the right shape would have it.
    const off = q => { const [a, b] = sizes(q), r = Math.max(a, b) / Math.min(a, b); return Math.abs(r / ratio - 1); };
    if (ratio && off(f.quad) > .07) {
      let good = null;
      for (let k = 0; k < 4; k++) {
        const g = snap(s.d, s.w, s.h, stretch(f.quad, k, ratio), 10);
        if (g.seen > .55 && off(g.quad) < .07 && (!good || g.seen > good.seen)) good = g;
      }
      if (good) f = good;
    }
    return f.seen > .35 ? { quad: unit(f.quad), sure: f.seen > .55 } : { quad: rough, sure: false };
  }
  // Nothing stands out by colour: looks for a card-shaped outline near the middle.
  let best = null;
  if (ratio) for (const part of [.92, .8, .68, .56]) for (const r of [ratio, 1 / ratio]) {
    const f = snap(s.d, s.w, s.h, boxAt(s.w, s.h, part, r), 18);
    if (f.seen > .6 && (!best || f.seen > best.seen)) best = f;
  }
  return best ? { quad: unit(best.quad), sure: best.seen > .75 } : { quad: null, sure: false };
}

// The last photo stays here in full, so that straightening it needs no second decode.
let held = null;
onmessage = ({ data: m }) => {
  try {
    const src = m.buf && new Uint8ClampedArray(m.buf);
    if (m.job === 'live') {
      const f = snap(src, m.w, m.h, m.guide.map(p => ({ x: p.x * m.w, y: p.y * m.h })), Math.round(m.w * .09));
      return postMessage({ id: m.id, quad: inside(f.quad.map(p => ({ x: p.x / m.w, y: p.y / m.h }))), seen: f.seen });
    }
    if (src) held = { src, w: m.w, h: m.h, key: m.key };
    if (m.job === 'find') return postMessage({ id: m.id, ...find(src, m.w, m.h, m.ratio) });
    if (!held || held.key !== m.key) return postMessage({ id: m.id, gone: true });
    const out = warp(held.src, held.w, held.h, m.quad.map(p => ({ x: p.x * held.w, y: p.y * held.h })), m.ow, m.oh), sharp = crisp(out, m.ow, m.oh);
    if (m.filter === 'clear') clear(out, m.ow, m.oh); else if (m.filter !== 'original') clean(out, m.ow, m.oh, m.filter === 'bw');
    if (m.round) corners(out, m.ow, m.oh);
    postMessage({ id: m.id, buf: out.buffer, sharp }, [out.buffer]);
  } catch (e) { postMessage({ id: m.id, error: String(e) }); }
};
