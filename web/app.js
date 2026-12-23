'use strict';
{
const $ = id => document.getElementById(id);
const A4 = { w: 595.28, h: 841.89 }, MM = 72 / 25.4;
const framed = window.top !== window;
const native = window.LiyawiliNative;   // set only inside the Android app
const store = {
  get(k, d) { try { return localStorage.getItem('liyawili.' + k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('liyawili.' + k, v); } catch {} }
};

// ---------- State (kept in memory only; nothing about a document is stored) ----------
const pages = [];                 // scan: {src, w, h, quad, turn, filter, out, url, ow, oh}
let current = 0;
const nic = [null, null];
let nicFilter = 'original';
let nicSize = store.get('nicSize', 'new');
let target = store.get('target', '2000');
let pdfFile = null, result = null, crop = null, cancelled = false;

// ---------- Messages ----------
let toastTimer;
function toast(t) {
  $('toast').textContent = t; $('toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, 6000);
}
const paint = () => new Promise(r => setTimeout(r, 30));
async function busy(text, work, canStop) {
  $('busyText').textContent = text; $('stop').hidden = !canStop; $('busy').hidden = false; cancelled = false;
  await paint();
  try { return await work(); }
  catch (e) { if (e.message !== 'stopped') { console.error(e); toast(e.say || 'මේක කරන්න බැරි වුණා. ආපහු try කරන්න.'); } }
  finally { $('busy').hidden = true; }
}
const fail = say => Object.assign(new Error(say), { say });

// ---------- Screens. Each has a #name, so the phone's back button works. ----------
const titles = { scan: 'Scan කරන්න', nic: 'NIC copy', pdf: 'PDF size අඩු කරන්න', crop: 'කොන් හතර හදන්න', done: 'PDF එක හරි' };
function show() {
  let v = location.hash.slice(1);
  if (!(v in titles) || (v === 'crop' && !crop) || (v === 'done' && !result)) v = 'home';
  for (const s of document.querySelectorAll('main>section')) s.hidden = s.id !== 'v-' + v;
  $('bar').hidden = v === 'home';
  $('title').textContent = titles[v] || '';
  if (v !== 'crop' && crop) endCrop();
  if (v === 'scan') drawScan();
  if (v === 'nic') drawNic();
  if (v === 'pdf') drawPdf();
  scrollTo(0, 0);
}
const go = v => { if (location.hash.slice(1) === v) show(); else location.hash = v; };
addEventListener('hashchange', show);
// Leaves the corner screen the way the phone's back button does; falls back where history is blocked.
function leaveCrop(v) { history.back(); setTimeout(() => { if (location.hash === '#crop') go(v); }, 500); }
$('back').onclick = () => crop || location.hash === '#done' ? history.back() : go('home');

function segment(id, options, value, pick) {
  $(id).replaceChildren(...options.map(([v, label]) => {
    const b = document.createElement('button');
    b.textContent = label; b.setAttribute('aria-pressed', v === value); b.onclick = () => pick(v);
    return b;
  }));
}

// ---------- Pictures ----------
const worker = new Worker('worker.js'), waiting = new Map();
let jobId = 0;
worker.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); data.error ? w.no(new Error(data.error)) : w.ok(data); };
worker.onerror = e => { for (const w of waiting.values()) w.no(new Error(e.message)); waiting.clear(); };
const run = m => new Promise((ok, no) => { m.id = ++jobId; waiting.set(m.id, { ok, no }); worker.postMessage(m, [m.buf]); });

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const free = c => { c.width = c.height = 0; };   // hands the memory back at once on small phones
const jpeg = (c, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('toBlob')), 'image/jpeg', q));

async function decode(blob, max, use) {
  const url = URL.createObjectURL(blob), img = new Image();
  try {
    img.src = url;
    try { await img.decode(); } catch { throw fail('මේ photo එක open කරන්න බෑ. JPG හෝ PNG එකක් දාලා බලන්න.'); }
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = canvas(Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k));
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, 0, 0, c.width, c.height);
    try { return await use(c, x); } finally { free(c); }
  } finally { URL.revokeObjectURL(url); }
}

const FULL = () => [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
const INSET = () => [{ x: .06, y: .06 }, { x: .94, y: .06 }, { x: .94, y: .94 }, { x: .06, y: .94 }];

async function load(file) {
  const p = await decode(file, 2600, async c => ({ src: await jpeg(c, .92), w: c.width, h: c.height, turn: 0 }));
  const { quad } = await decode(p.src, 260, (c, x) => run({ job: 'detect', buf: x.getImageData(0, 0, c.width, c.height).data.buffer, w: c.width, h: c.height }));
  p.quad = quad || INSET(); p.found = !!quad;
  return p;
}

const side = (p, a, b) => Math.hypot((a.x - b.x) * p.w, (a.y - b.y) * p.h);
const shape = (p, q) => [Math.max(side(p, q[0], q[1]), side(p, q[3], q[2])), Math.max(side(p, q[1], q[2]), side(p, q[0], q[3]))];

// ratio: force width / height (identity cards). Without it, near-A4 sheets snap to A4.
async function render(p, filter, ratio) {
  const q = p.quad.map((_, i) => p.quad[(i - p.turn + 4) % 4]);
  let [w, h] = shape(p, q);
  if (ratio) { w = Math.min(1200, Math.max(600, w)); h = w / ratio; }
  else {
    const r = Math.max(w, h) / Math.min(w, h);
    if (Math.abs(r - Math.SQRT2) < .17) { if (h > w) w = h / Math.SQRT2; else h = w / Math.SQRT2; }
    const k = Math.min(1, 2000 / Math.max(w, h)); w *= k; h *= k;
  }
  w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h));
  const { buf } = await decode(p.src, 2600, (c, x) => run({ job: 'warp', buf: x.getImageData(0, 0, c.width, c.height).data.buffer, w: c.width, h: c.height,
    quad: q.map(k => ({ x: k.x * c.width, y: k.y * c.height })), ow: w, oh: h, filter }));
  const c = canvas(w, h);
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(buf), w, h), 0, 0);
  const out = await jpeg(c, ratio ? .9 : .8);
  free(c);
  if (p.url) URL.revokeObjectURL(p.url);
  Object.assign(p, { filter, out, url: URL.createObjectURL(out), ow: w, oh: h });
}
const bytes = async b => new Uint8Array(await b.arrayBuffer());

// ---------- Choosing a photo ----------
let onPhotos = null;
function askPhoto(title, many, done) {
  onPhotos = done; $('srcTitle').textContent = title; $('inGal').multiple = many; $('src').showModal();
}
$('srcCam').onclick = () => { $('src').close(); $('inCam').click(); };
$('srcGal').onclick = () => { $('src').close(); $('inGal').click(); };
$('srcNo').onclick = () => $('src').close();
for (const id of ['inCam', 'inGal']) $(id).onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) onPhotos(f); };

// ---------- Corners ----------
const handles = [...document.querySelectorAll('.h')];
function startCrop(p, next, hint) {
  if (crop) endCrop();
  crop = { p, next, quad: p.quad.map(k => ({ ...k })), url: URL.createObjectURL(p.src) };
  $('cropImg').src = crop.url;
  $('loupe').style.backgroundImage = `url(${crop.url})`;
  $('cropHint').textContent = hint || (p.found ? 'කොන් හරිද බලන්න. වැරදි නම් රවුම් ඇදලා හදන්න.' : 'කොන් හොයාගන්න බැරි වුණා. රවුම් හතර කොන් වලට අදින්න.');
  drawCrop(); go('crop');
}
function endCrop() { URL.revokeObjectURL(crop.url); crop = null; $('cropImg').removeAttribute('src'); $('loupe').hidden = true; }
function drawCrop() {
  const q = crop.quad, d = 'M' + q.map(k => `${k.x * 100} ${k.y * 100}`).join('L') + 'Z';
  $('cropEdge').setAttribute('d', d); $('cropDim').setAttribute('d', 'M0 0H100V100H0Z' + d);
  handles.forEach((h, i) => { h.style.left = q[i].x * 100 + '%'; h.style.top = q[i].y * 100 + '%'; });
}
function loupe(k) {
  const l = $('loupe'), W = $('cropImg').clientWidth, H = $('cropImg').clientHeight, z = 2.5;
  l.hidden = false;
  l.style.left = k.x < .5 ? W - 118 + 'px' : '6px';
  l.style.backgroundSize = `${W * z}px ${H * z}px`;
  l.style.backgroundPosition = `${52 - k.x * W * z}px ${52 - k.y * H * z}px`;
}
const unit = n => Math.min(1, Math.max(0, n));
handles.forEach((h, i) => {
  let grab = null;
  h.onpointerdown = e => {
    e.preventDefault(); h.focus(); h.setPointerCapture(e.pointerId);
    const b = $('cropImg').getBoundingClientRect(), k = crop.quad[i];
    grab = { b, dx: b.left + k.x * b.width - e.clientX, dy: b.top + k.y * b.height - e.clientY };
    loupe(k);
  };
  h.onpointermove = e => {
    if (!grab || !crop) return;
    const k = crop.quad[i];
    k.x = unit((e.clientX + grab.dx - grab.b.left) / grab.b.width); k.y = unit((e.clientY + grab.dy - grab.b.top) / grab.b.height);
    drawCrop(); loupe(k);
  };
  h.onpointerup = h.onpointercancel = () => { grab = null; $('loupe').hidden = true; };
  h.onkeydown = e => {
    const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!m) return;
    e.preventDefault();
    const k = crop.quad[i]; k.x = unit(k.x + m[0] * .005); k.y = unit(k.y + m[1] * .005); drawCrop();
  };
});
$('cropAll').onclick = () => { crop.quad = FULL(); drawCrop(); };
$('cropOk').onclick = () => {
  const q = crop.quad;
  const ok = q.every((a, i) => { const b = q[(i + 1) % 4], c = q[(i + 2) % 4]; return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) > .002; });
  if (!ok) return toast('රවුම් හතර කොළයේ කොන් හතරට එන්න තියන්න.');
  crop.p.quad = q;
  crop.next(crop.p);
};

// ---------- Scan ----------
const LOOKS = [['clean', 'පිරිසිදු'], ['bw', 'කළු-සුදු'], ['original', 'මුල් පාට']];
async function addPages(files) {
  const left = files.slice();
  const next = async () => {
    const n = files.length - left.length + 1;
    const p = await busy('Photo එක බලනවා…', () => load(left.shift()));
    if (!p) { if (crop) leaveCrop('scan'); return; }
    startCrop(p, async p => {
      const ok = await busy('පිටුව පිරිසිදු කරනවා…', async () => {
        await render(p, pages.length ? pages[pages.length - 1].filter : 'clean');
        pages.push(p); current = pages.length - 1;
        return true;
      });
      if (ok) left.length ? next() : leaveCrop('scan');
    }, files.length > 1 ? `Photo ${n} / ${files.length}. කොන් හරිද බලන්න.` : '');
  };
  next();
}
const askPage = () => askPhoto('පිටුවක් එකතු කරන්න', true, addPages);
$('scanAdd').onclick = askPage;
function drawScan() {
  $('scanEmpty').hidden = !!pages.length; $('scanPages').hidden = !pages.length;
  if (!pages.length) return;
  const p = pages[current];
  $('pageImg').src = p.url;
  segment('scanFilter', LOOKS, p.filter, f => busy('පෙනුම වෙනස් කරනවා…', async () => { await render(p, f); drawScan(); }));
  $('strip').replaceChildren(...pages.map((g, i) => {
    const b = document.createElement('button'), m = new Image();
    m.src = g.url; m.alt = ''; b.append(m); b.setAttribute('aria-label', 'පිටුව ' + (i + 1)); b.setAttribute('aria-pressed', i === current);
    b.onclick = () => { current = i; drawScan(); };
    return b;
  }), Object.assign(document.createElement('button'), { className: 'add', textContent: '+ තව පිටුවක්', onclick: askPage }));
  $('scanDone').textContent = `පිටු ${pages.length}ක PDF එකක් හදන්න`;
}
$('pTurn').onclick = () => busy('කරකවනවා…', async () => { const p = pages[current]; p.turn = (p.turn + 1) % 4; await render(p, p.filter); drawScan(); });
$('pCrop').onclick = () => startCrop(pages[current], p => busy('පිටුව හදනවා…', async () => { await render(p, p.filter); leaveCrop('scan'); }), 'රවුම් හතර කොළයේ කොන් වලට අදින්න.');
$('pDel').onclick = () => { const [p] = pages.splice(current, 1); URL.revokeObjectURL(p.url); current = Math.max(0, Math.min(current, pages.length - 1)); drawScan(); };
$('scanDone').onclick = () => busy('PDF එක හදනවා…', async () => {
  const list = [];
  for (const p of pages) {
    const [W, H] = p.ow > p.oh ? [A4.h, A4.w] : [A4.w, A4.h], k = Math.min(W / p.ow, H / p.oh), w = p.ow * k, h = p.oh * k;
    list.push({ w: W, h: H, images: [{ jpeg: await bytes(p.out), pw: p.ow, ph: p.oh, x: (W - w) / 2, y: (H - h) / 2, w, h }] });
  }
  finish(makePdf(list), 'Scan', pages.length > 1 ? `A4 පිටු ${pages.length}යි` : 'A4 පිටු එකයි', c => fit(c, pages[0].url));
});

// ---------- Identity card ----------
$('mmW').value = store.get('mmW', ''); $('mmH').value = store.get('mmH', '');
function cardMm() {
  if (nicSize === 'new') return [85.6, 54];
  const w = +$('mmW').value, h = +$('mmH').value;
  return w >= 30 && w <= 180 && h >= 20 && h <= 120 ? [Math.max(w, h), Math.min(w, h)] : null;
}
const NAMES = ['ඉස්සරහ පැත්ත', 'පිටිපස්ස පැත්ත'];
function drawNic() {
  nic.forEach((p, i) => {
    const b = $('slot' + i);
    b.classList.toggle('on', !!p); $('turn' + i).hidden = !p;
    b.setAttribute('aria-label', NAMES[i]);
    if (p) { const m = new Image(); m.src = p.url; m.alt = ''; b.replaceChildren(m); } else b.textContent = '+ ' + NAMES[i];
  });
  segment('nicSize', [['new', 'අලුත් NIC (smart)'], ['other', 'පරණ NIC / වෙනත්']], nicSize, v => { nicSize = v; store.set('nicSize', v); drawNic(); });
  $('nicCustom').hidden = nicSize === 'new';
  segment('nicFilter', [['original', 'පාට'], ['bw', 'කළු-සුදු']], nicFilter, f => busy('පෙනුම වෙනස් කරනවා…', async () => { nicFilter = f; for (const p of nic) if (p) await renderCard(p); drawNic(); }));
}
// Before a custom size is typed, the card keeps the shape it has in the photo.
function renderCard(p) {
  const mm = cardMm(), q = p.quad.map((_, i) => p.quad[(i - p.turn + 4) % 4]), [w, h] = shape(p, q);
  return render(p, nicFilter, mm ? mm[0] / mm[1] : w / h);
}
nic.forEach((_, i) => {
  $('slot' + i).onclick = () => askPhoto('NIC එකේ ' + NAMES[i], false, ([f]) => busy('Photo එක බලනවා…', async () => {
    const card = await load(f);
    if (!card.found) {                   // start from a card-shaped box in the middle of the photo
      const w = .84, h = Math.min(.9, w * card.w / card.h * 54 / 85.6), y = (1 - h) / 2;
      card.quad = [{ x: .08, y }, { x: .92, y }, { x: .92, y: y + h }, { x: .08, y: y + h }];
    }
    startCrop(card, p => busy('කාඩ් එක කපනවා…', async () => {
      const [w, h] = shape(p, p.quad);
      p.turn = h > w ? 1 : 0;            // cards are always laid sideways
      await renderCard(p);
      if (nic[i]) URL.revokeObjectURL(nic[i].url);
      nic[i] = p; leaveCrop('nic');
    }));
  }));
  $('turn' + i).onclick = () => busy('කරකවනවා…', async () => { nic[i].turn = (nic[i].turn + 2) % 4; await renderCard(nic[i]); drawNic(); });
});
for (const id of ['mmW', 'mmH']) $(id).onchange = () => store.set(id, $(id).value);
$('nicDone').onclick = () => {
  const mm = cardMm();
  if (!nic[0] || !nic[1]) return toast('කාඩ් එකේ දෙපැත්තේම photo දාන්න.');
  if (!mm) return toast('කාඩ් එකේ දිගයි උසයි mm වලින් දාන්න.');
  busy('PDF එක හදනවා…', async () => {
    const w = mm[0] * MM, h = mm[1] * MM, x = (A4.w - w) / 2, gap = 15 * MM, top = A4.h - 30 * MM;
    const images = [];
    for (const [i, p] of nic.entries()) { await renderCard(p); images.push({ jpeg: await bytes(p.out), pw: p.ow, ph: p.oh, x, y: top - h - i * (h + gap), w, h }); }
    finish(makePdf([{ ...A4, images }]), 'NIC-copy', `කාඩ් එක ${mm[0]} × ${mm[1]} mm. Print කරද්දී "Actual size" හෝ 100% තෝරන්න.`, async c => {
      c.width = 595; c.height = 842;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 595, 842);
      for (const [i, m] of images.entries()) { const im = new Image(); im.src = nic[i].url; await im.decode(); g.drawImage(im, m.x, A4.h - m.y - m.h, m.w, m.h); }
    });
  });
};

// ---------- Smaller PDF ----------
// KB and MB count 1000s here, so a result fits a site's limit whichever way the site counts.
const size = n => n >= 1e6 ? (n / 1e6).toFixed(2) + ' MB' : Math.ceil(n / 1e3) + ' KB';
$('kb').value = store.get('kb', '');
$('kb').onchange = () => store.set('kb', $('kb').value);
function drawPdf() {
  $('pdfPick').querySelector('b').textContent = pdfFile ? pdfFile.name : 'PDF එකක් තෝරන්න';
  $('pdfPick').querySelector('span').textContent = pdfFile ? `දැන් ${size(pdfFile.size)}. වෙන එකක් ගන්න ඔබන්න.` : '';
  segment('target', [['500', '500 KB'], ['1000', '1 MB'], ['2000', '2 MB'], ['other', 'වෙනත්']], target, v => { target = v; store.set('target', v); drawPdf(); });
  $('kbBox').hidden = target !== 'other'; $('pdfDone').disabled = !pdfFile;
}
$('pdfPick').onclick = () => $('inPdf').click();
$('inPdf').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) { pdfFile = f; drawPdf(); } };
$('stop').onclick = () => { cancelled = true; };

let pdfLib;
const getPdfLib = () => pdfLib = pdfLib || new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'vendor/pdf.min.js';
  s.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; ok(pdfjsLib); };
  s.onerror = () => { pdfLib = null; s.remove(); no(fail('PDF කොටස load වුණේ නෑ. Internet එක බලලා ආපහු try කරන්න.')); };
  document.head.append(s);
});
async function openPdf(blob) {
  const lib = await getPdfLib();
  try { return await lib.getDocument({ data: await bytes(blob), isEvalSupported: false }).promise; }
  catch (e) { throw fail(e.name === 'PasswordException' ? 'මේ PDF එක password එකකින් lock කරලා. Lock එක අයින් කරලා දාන්න.' : 'මේ PDF එක open කරන්න බෑ. File එක කැඩිලා වගේ.'); }
}
async function drawPage(doc, n, dpi, c) {
  const page = await doc.getPage(n), one = page.getViewport({ scale: 1 });
  const k = Math.min(dpi / 72, 2400 / Math.max(one.width, one.height)), v = page.getViewport({ scale: k });
  c.width = Math.round(v.width); c.height = Math.round(v.height);
  await page.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: v, background: '#fff' }).promise;
  page.cleanup();
  return one;
}
// Best quality first; the first level that fits the limit wins.
const LEVELS = [[170, .8], [150, .72], [130, .64], [115, .56], [100, .5], [88, .44], [76, .38], [64, .32], [54, .26]];
async function shrink(file, limit) {
  const doc = await openPdf(file), n = doc.numPages, c = canvas(1, 1);
  const check = () => { if (cancelled) throw new Error('stopped'); };
  try {
    // Try the levels on up to three pages first, so long files are not redone nine times.
    const probe = [...new Set([1, Math.ceil(n / 2), n])];
    let level = 0;
    for (; level < LEVELS.length - 1; level++) {
      let sum = 0;
      for (const p of probe) { check(); await drawPage(doc, p, LEVELS[level][0], c); sum += (await jpeg(c, LEVELS[level][1])).size; }
      if (sum / probe.length * n < limit * .96) break;
    }
    for (; ; level++) {
      const list = [];
      for (let p = 1; p <= n; p++) {
        check(); $('busyText').textContent = `පිටුව ${p} / ${n}`;
        const { width: w, height: h } = await drawPage(doc, p, LEVELS[level][0], c);
        list.push({ w, h, images: [{ jpeg: await bytes(await jpeg(c, LEVELS[level][1])), pw: c.width, ph: c.height, x: 0, y: 0, w, h }] });
      }
      const out = makePdf(list);
      if (out.size <= limit || level === LEVELS.length - 1) return out;
    }
  } finally { free(c); doc.destroy(); }
}
$('pdfDone').onclick = () => {
  const kb = target === 'other' ? +$('kb').value : +target;
  if (!(kb >= 50 && kb <= 50000)) return toast('50 සහ 50000 අතර ගාණක් KB වලින් දාන්න.');
  const file = pdfFile, limit = kb * 1000, label = size(limit).replace('.00', '');
  if (file.size <= limit) return toast(`මේ PDF එක ${size(file.size)}යි. දැනටමත් ${label} ට අඩුයි, වෙනස් කරන්න ඕන නෑ.`);
  busy('PDF එක බලනවා…', async () => {
    const out = await shrink(file, limit);
    if (out.size >= file.size) throw fail('මේ PDF එක මීට වඩා අඩු කරන්න බෑ.');
    const msg = out.size <= limit ? `${size(file.size)} ඉඳන් අඩු වුණා. ${label} limit එකට හරි. අකුරු කියවන්න පුළුවන්ද බලන්න.`
      : `${label} ට අඩු කරන්න බැරි වුණා. පුළුවන් අඩුම size එක මේක. පිටු කීපයක් අයින් කරලා බලන්න.`;
    finish(out, file.name.replace(/\.pdf$/i, '') + '-small', msg, async c => { const d = await openPdf(out); await drawPage(d, 1, 96, c); d.destroy(); });
  }, true);
};

// ---------- Result ----------
async function fit(c, url) {
  const m = new Image(); m.src = url; await m.decode();
  const k = Math.min(1, 900 / Math.max(m.naturalWidth, m.naturalHeight));
  c.width = m.naturalWidth * k; c.height = m.naturalHeight * k; c.getContext('2d').drawImage(m, 0, 0, c.width, c.height);
}
let downloads = null;
if (framed) window.claude?.use?.('downloads').then(d => { downloads = d; }).catch(() => {});
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
async function finish(blob, name, msg, preview) {
  result = { blob };
  $('fname').value = name.endsWith('-small') ? name : `${name}-${today()}`;
  $('doneSize').textContent = size(blob.size); $('doneMsg').textContent = msg;
  $('less').hidden = blob.size <= 5e5 || name.endsWith('-small');
  const probe = new File([blob], 'a.pdf', { type: 'application/pdf' });
  const canShare = !!native || !framed && !!navigator.canShare?.({ files: [probe] });
  $('share').hidden = !canShare; $('save').classList.toggle('main', !canShare); $('frameNote').hidden = !framed;
  go('done');
  try { await preview($('donePrev')); } catch (e) { console.error(e); }
}
const fileName = () => ($('fname').value.replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').trim() || 'liyawilla') + '.pdf';
// The Android app takes the file in base64 pieces, then saves or shares it itself.
function toNative(action) {
  return busy('PDF එක ලෑස්ති කරනවා…', async () => {
    const step = 393216, b = result.blob;     // a multiple of 3, so the pieces join cleanly
    if (!native.begin()) throw fail('ෆෝන් එකේ ඉඩ මදි වගේ. ඉඩ හදාගෙන ආපහු try කරන්න.');
    for (let i = 0; i < b.size; i += step) {
      const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b.slice(i, i + step)); });
      if (!native.chunk(url.slice(url.indexOf(',') + 1))) throw fail('ෆෝන් එකේ ඉඩ මදි වගේ. ඉඩ හදාගෙන ආපහු try කරන්න.');
    }
    native.finish(fileName(), action);
  });
}
window.fromNative = toast;
$('share').onclick = async () => {
  if (native) return toNative('share');
  try { await navigator.share({ files: [new File([result.blob], fileName(), { type: 'application/pdf' })] }); }
  catch (e) { if (e.name !== 'AbortError') toast('Share කරන්න බැරි වුණා. Save කරලා යවන්න.'); }
};
$('save').onclick = async () => {
  const filename = fileName();
  if (native) return toNative('save');
  if (framed) {
    if (!downloads) return toast('මෙතන save කරන්න බෑ. Link එක Chrome එකේ open කරලා බලන්න.');
    try { await downloads.save({ filename, data: result.blob }); } catch (e) {
      if (e.code === 'declined') return;
      toast(e.code === 'rate_limited' ? 'තත්පර කීපයකින් ආපහු ඔබන්න.' : 'මෙතන save කරන්න බෑ. Link එක Chrome එකේ open කරලා බලන්න.');
    }
    return;
  }
  const a = document.createElement('a'), url = URL.createObjectURL(result.blob);
  a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};
$('less').onclick = () => { pdfFile = new File([result.blob], fileName(), { type: 'application/pdf' }); go('pdf'); };

// ---------- Start ----------
// On its own web address the app can be installed and works offline.
if (!framed && !native && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: 'manifest.webmanifest' }));
  navigator.serviceWorker.register('sw.js').catch(console.error);
}
show();
}
