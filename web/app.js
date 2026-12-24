'use strict';
{
const $ = id => document.getElementById(id);
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const MM = 72 / 25.4;
const framed = window.top !== window;
const native = window.LiyawiliNative;          // set only inside the Android app
const lite = native ? native.lite() : (navigator.deviceMemory || 8) <= 1;
const MAX_OUT = lite ? 1700 : 2000, CARD_OUT = lite ? 1300 : 1500, DPI = lite ? 150 : 200;
if (lite) document.documentElement.classList.add('lite');
const store = {
  get(k, d) { try { return localStorage.getItem('liyawili.' + k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('liyawili.' + k, v); } catch {} }
};

// real: true size in mm. sides: what to ask for. size: first choice on the export screen.
const ID1 = [85.6, 54];
const KINDS = {
  nic: { real: ID1, sides: ['front', 'behind'], size: 'real' },
  licence: { real: ID1, sides: ['front', 'behind'], size: 'real' },
  passport: { real: [125, 88], sides: ['dataPage'], size: 'real' },
  card: { sides: ['front', 'behind'], size: 'own' },
  paper: { sides: [], size: 'full', look: 'clean' },
  notes: { sides: [], size: 'full', look: 'clean' },
  insurance: { sides: [], size: 'half', look: 'clean' },
  revenue: { sides: [], size: 'half', look: 'clean' },
  warranty: { sides: [], size: 'half', look: 'clean' },
  other: { sides: [], size: 'half' }
};
const CARDS = ['nic', 'licence', 'card'], IDS = [...CARDS, 'passport'], LIVE = [...IDS, 'notes'];
// A card fills most of a photo, so it needs fewer pixels of it than a full page does.
const maxIn = kind => CARDS.includes(kind) ? (lite ? 1600 : 2000) : (lite ? 2000 : 2600);
const SHEETS = ['paper', 'notes'];
const ratioOf = kind => IDS.includes(kind) ? (KINDS[kind].real ? KINDS[kind].real[0] / KINDS[kind].real[1] : 1.585) : 0;
// Width and height in mm, upright.
const PAPERS = { a4: [210, 297], a5: [148, 210], a3: [297, 420], b5: [176, 250], letter: [216, 279], legal: [216, 356], f4: [210, 330], r4: [102, 152] };
const ICON = {
  nic: 'M3 5h18v14H3zM6 16c0-4 6-4 6 0M9 11a1.5 1.5 0 100-3 1.5 1.5 0 000 3M15 9h3M15 13h3',
  licence: 'M4 14l2-6h12l2 6v4H4zM4 14h16M7 18v2M17 18v2',
  passport: 'M5 3h14v18H5zM12 7a4 4 0 100 8 4 4 0 000-8M8 11h8M9 18h6',
  card: 'M3 6h18v12H3zM3 10h18', paper: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7', other: 'M4 7h6l2 2h8v10H4z',
  notes: 'M6 3h12v18H6zM6 3v18M10 8h5M10 12h5', insurance: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4',
  revenue: 'M12 3a9 9 0 100 18 9 9 0 000-18M8 14l1-4h6l1 4zM8 14v2M16 14v2', warranty: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  photo: 'M5 3h14v18H5zM12 7a2.5 2.5 0 100 5 2.5 2.5 0 000-5M8 18c0-5 8-5 8 0', join: 'M4 3h7v9H4zM13 12h7v9h-7zM14 5h4v4M10 19H6v-4',
  sign: 'M3 18c4 0 5-12 8-12s-3 11 0 11 3-5 5-5 0 4 5 4M3 21h18', letter: 'M3 6h18v13H3zM3 7l9 7 9-7', cv: 'M5 3h14v18H5zM9 8a1.5 1.5 0 100 .1M13 7h3M13 10h3M8 14h8M8 17h8',
  bill: 'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6M9 12h3M15 12h.1', lists: 'M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6h9M11 12h9M11 18h9', sos: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3', plus: 'M12 5v14M5 12h14'
};
const icon = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICON[k]); s.append(p); return s; };

// ---------- State ----------
let tool = null;       // the open extra screen, see openTool()
let draft = null;      // photos being worked on: {kind, keep, doc, sides, at, asked}
let crop = null, viewing = null, out = null, pdfFile = null, pdfOut = null, cancelled = false, cam = null;
let target = store.get('target', '2000');

// ---------- Messages ----------
let toastTimer;
function toast(text) { ($('dlg').open ? $('dlg') : document.body).append($('toast')); $('toast').textContent = text; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, Math.max(2500, text.length * 90)); }
$('toast').onclick = () => { $('toast').hidden = true; };
function stamp() { const s = $('stamp'); s.hidden = true; if (lite) return; void s.offsetWidth; s.hidden = false; setTimeout(() => s.hidden = true, 900); }
const fail = say => Object.assign(new Error(say), { say });
async function busy(text, work, canStop) {
  $('busyText').textContent = text; $('stop').hidden = !canStop; $('busy').hidden = false; cancelled = false;
  await new Promise(r => setTimeout(r, 30));
  try { return await work(); }
  catch (e) { if (e.message !== 'stopped') { console.error(e); toast(e.say || t(e.message === 'space' || e.name === 'QuotaExceededError' ? 'eSpace' : 'eAny')); } }
  finally { $('busy').hidden = true; }
}
$('stop').onclick = () => { cancelled = true; };

/** Shows a dialog and resolves to the value of the pressed button, or null. */
function dialog(...kids) {
  return new Promise(ok => {
    const d = $('dlg'); d.returnValue = '';
    $('dlgForm').replaceChildren(...kids);
    d.onclose = () => { document.body.append($('toast')); ok(d.returnValue || null); };
    d.showModal();
  });
}
const btn = (label, value, cls = '') => el('button', { textContent: label, value, className: cls });
const cancelBtn = (label = t('cancel')) => el('button', { type: 'button', textContent: label, className: 'plain', onclick: () => $('dlg').close('') });
const say = (tag, text, cls = '') => el(tag, { textContent: text, className: cls });
const field = (id, label, props) => { const i = el('input', { id, ...props }); return el('label', { htmlFor: id }, say('span', label), i); };
$('dlgForm').onsubmit = e => { e.preventDefault(); $('dlg').close(e.submitter ? e.submitter.value : 'ok'); };
const confirm2 = (text, yes) => dialog(say('p', text), btn(yes, 'yes', 'bad'), cancelBtn()).then(v => v === 'yes');

// ---------- Screens ----------
const titles = { privacy: 'privacy', edit: 'edit', crop: 'corners', doc: 'mine', export: 'goExport', pdf: 'shrink', settings: 'settings' };
const has = { tool: () => tool, cam: () => cam, edit: () => draft && draft.sides.length, crop: () => crop, doc: () => viewing, export: () => out };
let screen = '';
function show(v) {
  if (has[v] && !has[v]()) v = 'home';
  if (v === screen) return draw[v] && draw[v]();
  if (screen === 'crop') endCrop();
  if (screen === 'cam') stopCam();
  screen = v;
  for (const s of document.querySelectorAll('main>section')) s.hidden = s.id !== 'v-' + v;
  $('bar').hidden = v === 'home' || v === 'intro' || v === 'cam';
  $('title').textContent = v === 'doc' ? viewing.doc.name : v === 'tool' ? t(tool.title) : titles[v] ? t(titles[v]) : '';
  if (draw[v]) draw[v]();
  scrollTo(0, 0);
  // One spare history entry, so that the phone's back button comes to goBack() in a browser too.
  if (!native && v !== 'home' && v !== 'intro' && !(history.state && history.state.in)) history.pushState({ in: 1 }, '');
}
/** Returns false on the first screen, where back should leave the app. */
function goBack() {
  if (!$('busy').hidden) return true;
  if ($('full').open) { $('full').close(); return true; }
  if ($('dlg').open) { $('dlg').close(''); return true; }
  if (screen === 'home' || screen === 'intro' || !screen) return false;
  if (screen === 'crop') { const to = crop.from; show(to); }
  else if (screen === 'cam') { if (draft.sides.length) show('edit'); else { endDraft(); show('home'); } }
  else if (screen === 'tool') { if (!tool.back || !tool.back()) closeTool(); }
  else if (screen === 'privacy') show('settings');
  else if (screen === 'edit') leaveDraft();
  else if (screen === 'export') { const to = out.from; out = null; show(to); }
  else { if (screen === 'doc') closeDoc(); show('home'); }
  return true;
}
window.goBack = goBack;
$('back').onclick = goBack;
addEventListener('popstate', () => { if (!native && goBack() && screen !== 'home') history.pushState({ in: 1 }, ''); });
async function leaveDraft() {
  if (draft.changed && !(await confirm2(t('askDiscard'), t('discard')))) return;
  const doc = draft.doc; endDraft();
  if (doc && !Vault.locked) openDoc(doc); else show('home');
}
function endDraft() {
  if (draft) draft.sides.forEach(p => { forget(p); dropView(p); });
  draft = null; if (native) native.clearTemp();
}
function segment(id, options, value, pick) {
  (typeof id === 'string' ? $(id) : id).replaceChildren(...options.map(([v, label]) => {
    const b = el('button', { type: 'button', textContent: label, onclick: () => pick(v) });
    b.setAttribute('aria-pressed', v === value);
    return b;
  }));
}

// ---------- Pictures ----------
let worker = null, idle, jobId = 0;
const waiting = new Map();
const settle = (id, f) => { const w = waiting.get(id); waiting.delete(id); if (w) f(w); if (!waiting.size) idle = setTimeout(() => { worker.terminate(); worker = null; }, 20000); };
function run(m) {
  clearTimeout(idle);
  if (!worker) {                                  // started when needed, stopped when idle, to give memory back
    worker = new Worker('worker.js');
    worker.onmessage = ({ data }) => settle(data.id, w => data.error ? w.no(new Error(data.error)) : w.ok(data));
    worker.onerror = e => { for (const id of [...waiting.keys()]) settle(id, w => w.no(new Error(e.message))); };
  }
  return new Promise((ok, no) => { m.id = ++jobId; waiting.set(m.id, { ok, no }); worker.postMessage(m, m.buf ? [m.buf] : []); });
}
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const free = c => { c.width = c.height = 0; };    // hands the memory back at once
const jpeg = (c, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('toBlob')), 'image/jpeg', q));
async function image(blob, use) {
  const url = URL.createObjectURL(blob), img = new Image();
  try {
    // Not img.decode(): that unpacks a 12 MP photo at full size, where drawing it small needs far less memory.
    await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(fail(t('ePhoto'))); img.src = url; });
    return await use(img);
  } finally { img.removeAttribute('src'); URL.revokeObjectURL(url); }
}
const decode = (blob, max, use) => image(blob, async img => {
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = canvas(Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k)), x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  try { return await use(c, x); } finally { free(c); }
});
const FULL = () => [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
function smaller(c, max) {
  const k = Math.min(1, max / Math.max(c.width, c.height)), o = canvas(Math.max(1, Math.round(c.width * k)), Math.max(1, Math.round(c.height * k)));
  o.getContext('2d', { willReadFrequently: true }).drawImage(c, 0, 0, o.width, o.height);
  return o;
}
const smallJpeg = async (c, max, q) => { const o = smaller(c, max), b = await jpeg(o, q); free(o); return b; };
let keys = 0;
/** Looks at a photo on canvas c. The worker keeps the pixels, so straightening it needs no second decode. */
async function look(c, x, kind) {
  const p = { w: c.width, h: c.height, turn: 0, key: ++keys, view: smaller(c, 1000) };
  const { quad, sure } = await run({ job: 'find', key: p.key, ratio: kind === 'notes' ? 1.414 : ratioOf(kind), buf: x.getImageData(0, 0, p.w, p.h).data.buffer, w: p.w, h: p.h });
  p.found = !!quad;
  // Nothing found: a card starts from a card-shaped box, a page from nearly the whole photo.
  const m = .08, y = CARDS.includes(kind) ? Math.max(.05, (1 - (1 - 2 * m) * p.w / p.h / 1.585) / 2) : .06;
  p.quad = quad || [{ x: m, y }, { x: 1 - m, y }, { x: 1 - m, y: 1 - y }, { x: m, y: 1 - y }];
  // Sure only if the shape is right too. Then the corner screen is skipped.
  const [w, h] = shape(p, p.quad), r = Math.max(w, h) / Math.min(w, h), want = ratioOf(kind) || (SHEETS.includes(kind) ? 1.414 : 0);
  p.sure = sure && !!want && Math.abs(r / want - 1) < (SHEETS.includes(kind) ? .2 : .13);
  return p;
}
async function load(file, kind) {
  const p = await decode(file, maxIn(kind), (c, x) => look(c, x, kind));
  p.src = file;
  if (native && /^photo\d+$/.test(file.name) && native.hasTemp(file.name)) p.tmp = file.name;     // already in the temporary folder
  return p;
}
const side = (p, a, b) => Math.hypot((a.x - b.x) * p.w, (a.y - b.y) * p.h);
const shape = (p, q) => [Math.max(side(p, q[0], q[1]), side(p, q[3], q[2])), Math.max(side(p, q[1], q[2]), side(p, q[0], q[3]))];
async function render(p, filter, kind) {
  const q = p.quad.map((_, i) => p.quad[(i - p.turn + 4) % 4]);
  let [w, h] = shape(p, q);
  // Snap to the known shape only when the photo is close to it, so an old card is not stretched.
  const real = KINDS[kind].real || (SHEETS.includes(kind) ? [297, 210] : null), r = Math.max(w, h) / Math.min(w, h), R = real && real[0] / real[1];
  const fits = real && Math.abs(r / R - 1) < .12;
  if (fits) { if (w > h) h = w / R; else w = h / R; }
  const small = CARDS.includes(kind), k = Math.min(1, (small ? CARD_OUT : MAX_OUT) / Math.max(w, h));
  w = Math.max(8, Math.round(w * k)); h = Math.max(8, Math.round(h * k));
  p.key = p.key || ++keys;
  const job = () => ({ job: 'warp', key: p.key, quad: q, ow: w, oh: h, filter, round: fits && real === ID1 && filter !== 'original' });
  let r1 = await run(job());
  if (r1.gone) r1 = await decode(p.src, maxIn(kind), (c, x) => run({ ...job(), buf: x.getImageData(0, 0, c.width, c.height).data.buffer, w: c.width, h: c.height }));
  p.sharp = r1.sharp;
  const c = canvas(w, h);
  c.getContext('2d', { willReadFrequently: true }).putImageData(new ImageData(new Uint8ClampedArray(r1.buf), w, h), 0, 0);
  const o = await jpeg(c, small ? .88 : .8), th = await smallJpeg(c, 200, .7);
  free(c); forget(p);
  Object.assign(p, { filter, out: o, url: URL.createObjectURL(o), thumb: URL.createObjectURL(th), ow: w, oh: h, id: null });
}
const forget = p => { for (const u of [p.url, p.thumb]) if (u) URL.revokeObjectURL(u); };
const dropView = p => { if (p.view) free(p.view); p.view = null; };
const bytes = async b => new Uint8Array(await b.arrayBuffer());

// ---------- Taking photos ----------
let onPhotos = null;
for (const id of ['inCam', 'inGal']) $(id).onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length && onPhotos) onPhotos(f); };
async function askPhoto(title, many, canSkip) {
  // The inputs are clicked inside the press itself: a browser refuses them later.
  const pick = id => () => { $('inGal').multiple = many; $(id).click(); $('dlg').close('photo'); };
  return dialog(say('h2', title), say('p', t('photoTip')),
    el('button', { type: 'button', className: 'main', textContent: t('camera'), onclick: pick('inCam') }),
    el('button', { type: 'button', textContent: t('gallery'), onclick: pick('inGal') }),
    ...(canSkip ? [btn(t('skip'), 'skip')] : []), cancelBtn());
}
const chooseKind = () => dialog(say('h2', t('whichKind')), ...Object.keys(KINDS).map(k => {
  const b = el('button', { value: k, className: 'kind' }, el('i', { className: 'k-' + k }), t(k)); return b;
}), cancelBtn());

async function begin(kind, keep, group) {
  endDraft();
  draft = { kind, keep, group, doc: null, sides: [], at: 0, changed: false };
  if (!(await addSide())) { if (draft && !draft.sides.length) endDraft(); }
}
async function addSide() {
  const names = KINDS[draft.kind].sides, n = draft.sides.length;
  onPhotos = addPhotos;
  if (liveOk && LIVE.includes(draft.kind) && await openCam()) return 'live';
  if (!draft) return null;
  const a = await askPhoto(n < names.length ? t(names[n]) : t('page', n + 1), n >= names.length, n > 0 && n < names.length);
  if (a === 'skip') show('edit');
  return a;
}
/** Straightens a photo and adds it to the draft. */
const put = (d, p) => busy(t('wMake'), async () => {
  const [w, h] = shape(p, p.quad);
  if (CARDS.includes(d.kind) && h > w) p.turn = 1;        // cards are laid sideways
  await render(p, d.sides.length ? d.sides[d.sides.length - 1].filter : KINDS[d.kind].look || (IDS.includes(d.kind) ? 'clear' : 'original'), d.kind);
  if (draft !== d) { forget(p); return false; }
  dropView(p);
  d.sides.push(p); d.at = d.sides.length - 1; d.changed = true;
  stash();
  if (p.sharp < BLURRED) toast(t('blurred'));
  return true;
});
const BLURRED = .32;
const wantsMore = d => d.kind === 'notes' || d.sides.length < KINDS[d.kind].sides.length;
async function addPhotos(files) {
  const left = files.slice(), d = draft;
  const next = async () => {
    const p = await busy(t('wLook'), () => load(left.shift(), d.kind));
    if (!p) return show(d.sides.length ? 'edit' : 'home');
    const go = async () => {
      if (!(await put(d, p))) return;
      if (left.length) return next();
      show('edit');
      if (wantsMore(d) && d.kind !== 'notes') addSide();
    };
    if (p.sure) go(); else startCrop(p, go, d.sides.length ? 'edit' : 'home');
  };
  next();
}

// ---------- The app's own camera, for cards ----------
// Shows a frame the shape of the card, finds the card's edges in it, and takes the photo once it lies still.
let liveOk = !framed && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
async function openCam() {
  const d = draft, v = $('video');
  const ok = await busy(t('wCam'), async () => {
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: lite ? 1920 : 2560 }, height: { ideal: lite ? 1080 : 1440 } } }); }
    catch (e) { liveOk = false; return false; }          // no camera, or not allowed: the other ways stay
    v.srcObject = stream;
    try { await v.play(); } catch (e) { stream.getTracks().forEach(k => k.stop()); liveOk = false; return false; }
    if (draft !== d) { stream.getTracks().forEach(k => k.stop()); return false; }
    cam = { stream, d, since: Date.now(), still: 0, away: 0, armed: !d.sides.length, last: null };
    const track = stream.getVideoTracks()[0], can = track.getCapabilities ? track.getCapabilities() : {};
    $('camLight').hidden = !can.torch; $('camLight').onclick = () => { cam.light = !cam.light; track.applyConstraints({ advanced: [{ torch: cam.light }] }).catch(() => {}); };
    return true;
  });
  if (!ok) return false;
  show('cam'); watch(cam);
  return true;
}
function stopCam() {
  if (!cam) return;
  clearTimeout(cam.timer); cam.stream.getTracks().forEach(k => k.stop());
  $('video').srcObject = null; cam = null;
}
/** The frame to lay the card in, as parts of the picture. */
function guide(kind) {
  const v = $('video'), W = v.videoWidth || 3, H = v.videoHeight || 4, r = kind === 'notes' ? .707 : ratioOf(kind), w = Math.min(.9, (kind === 'notes' ? .9 : .8) * H * r / W), h = w * W / r / H, x = (1 - w) / 2, y = (1 - h) / 2;
  return [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
}
const outline = q => 'M' + q.map(k => `${k.x * 100} ${k.y * 100}`).join('L') + 'Z';
function drawCam() {
  const names = KINDS[cam.d.kind].sides, n = cam.d.sides.length;
  $('camTitle').textContent = n < names.length ? t(names[n]) : t('page', n + 1);
  const notes = cam.d.kind === 'notes';
  $('camSkip').hidden = !(n > 0 && (notes || n < names.length)); $('camSkip').textContent = notes ? t('camDone', n) : t('skip');
  $('camDim').setAttribute('d', 'M0 0H100V100H0Z' + outline(guide(cam.d.kind))); camState(false);
}
function camState(found) { $('camEdge').classList.toggle('found', found); $('camHint').textContent = t(found ? 'camStill' : cam && cam.d.kind === 'notes' ? 'camFitPage' : 'camFit'); }
/** Brightness at a grid of spots, to see whether the picture has changed. */
function spots(x, w, h) {
  const d = x.getImageData(0, 0, w, h).data, o = [];
  for (let j = 1; j < 12; j++) for (let i = 1; i < 12; i++) o.push(d[((h * j / 12 | 0) * w + (w * i / 12 | 0)) * 4 + 1]);
  return o;
}
async function watch(c) {
  if (cam !== c) return;
  const v = $('video'), again = () => { if (cam === c) c.timer = setTimeout(watch, lite ? 260 : 130, c); };
  if (c.busy || document.hidden || $('dlg').open || !v.videoWidth) return again();
  const g = guide(c.d.kind), s = canvas(220, Math.round(220 * v.videoHeight / v.videoWidth)), x = s.getContext('2d', { willReadFrequently: true });
  x.drawImage(v, 0, 0, s.width, s.height);
  const r = await run({ job: 'live', buf: x.getImageData(0, 0, s.width, s.height).data.buffer, w: s.width, h: s.height, guide: g }).catch(() => null);
  // For notes, a hand turning the page changes the picture a lot even if the edges never leave the frame.
  const now = c.d.kind === 'notes' ? spots(x, s.width, s.height) : null;
  free(s);
  if (cam !== c || c.busy) return;
  if (now && c.taken && now.reduce((a, b, i) => a + Math.abs(b - c.taken[i]), 0) / now.length > 14) c.armed = true;
  if (now) c.now = now;
  const found = !!r && r.seen > .65;
  $('camEdge').setAttribute('d', outline(found ? r.quad : g)); camState(found);
  c.still = found && c.last && r.quad.every((k, i) => Math.hypot(k.x - c.last[i].x, k.y - c.last[i].y) < .02) ? c.still + 1 : 0;
  c.last = found ? r.quad : null;
  c.away = found ? 0 : c.away + 1;
  if (c.away > 2) c.armed = true;                       // the card has been turned over
  // Never by itself in the first second (the camera is still focusing), nor of the same side twice.
  if (c.armed && c.still >= (lite ? 3 : 5) && Date.now() - c.since > 1000) return snapNow();
  again();
}
async function snapNow() {
  const c = cam, v = $('video');
  if (!c || c.busy || !v.videoWidth) return;
  c.busy = true;
  const p = await busy(t('wLook'), async () => {
    const f = canvas(v.videoWidth, v.videoHeight), x = f.getContext('2d', { willReadFrequently: true });
    x.drawImage(v, 0, 0);
    const [q, src] = await Promise.all([look(f, x, c.d.kind), jpeg(f, .92)]);
    free(f); q.src = src;
    if (!q.sure && !q.found) { q.quad = c.last || guide(c.d.kind); q.found = !!c.last; }
    return q;
  });
  if (cam !== c) return;
  if (!p) { c.busy = false; return watch(c); }
  const go = async () => { const ok = await put(c.d, p); if (ok) { if (wantsMore(c.d)) { if (cam === c) { Object.assign(c, { busy: false, armed: false, taken: c.now, still: 0, away: 0, last: null }); drawCam(); watch(c); } else addSide(); } else show('edit'); } else if (cam === c) { c.busy = false; watch(c); } };
  // Pages of notes run on without a stop: where the live check saw the page is good enough, and can be corrected later.
  if (p.sure || (c.d.kind === 'notes' && c.last && p.found)) go(); else startCrop(p, go, c.d.sides.length ? 'edit' : 'home');
}
$('camShot').onclick = snapNow;
$('camSkip').onclick = () => show('edit');
$('camClose').onclick = goBack;
$('camGal').onclick = () => { $('inGal').multiple = false; $('inGal').click(); };
$('camOther').onclick = () => $('inCam').click();

// Android may close the app while another camera or gallery app is open, when memory is short. The photos so far
// wait in the app's temporary folder, and recover() picks them up. Pictures already in the vault are not written there.
async function stash() {
  if (!native || !draft) return;
  const d = draft, put = (blob, name) => handOver(blob, () => draft === d ? native.temp(name) : native.begin());   // begin() empties what is left over
  try {
    for (const p of d.sides) if (!p.tmp && p.fresh !== false) { const n = 'side' + Date.now() + d.sides.indexOf(p); await put(p.src, n); p.tmp = n; }
    if (draft === d) await put(new Blob([JSON.stringify({ kind: d.kind, keep: d.keep, group: d.group, sides: d.sides.filter(p => p.tmp).map(p => ({ tmp: p.tmp, w: p.w, h: p.h, quad: p.quad, turn: p.turn, filter: p.filter })) })]), 'context');
  } catch (e) { console.warn('stash', e); }              // only a safety copy: the draft itself is not affected
}
async function recover() {
  const name = native && native.recovered();
  if (!name) return;
  const get = async n => { const r = await fetch('_tmp/' + n, { cache: 'no-store' }); if (!r.ok) throw new Error('recover'); return r.blob(); };
  await busy(t('wOpen'), async () => {
    let c = { kind: store.get('lastKind', 'other'), keep: false, sides: [] };
    try { c = JSON.parse(await (await get('context')).text()); } catch {}
    draft = { kind: c.kind, keep: c.keep, group: c.group, doc: null, sides: [], at: 0, changed: true };
    for (const s of c.sides) { const p = { ...s, src: await get(s.tmp) }; await render(p, s.filter, c.kind); draft.sides.push(p); }
    if (name === 'context') { if (draft.sides.length) show('edit'); else endDraft(); return; }
    const photo = await get(name);
    setTimeout(() => addPhotos([photo]));
  });
}

// ---------- Corners ----------
const handles = [...document.querySelectorAll('.h')];
async function startCrop(p, next, from) {
  if (crop) endCrop();
  if (!p.view) p.view = await busy(t('wOpen'), () => decode(p.src, 1000, c => smaller(c, 1000)));
  if (!p.view) return;
  crop = { p, next, from, quad: p.quad.map(k => ({ ...k })) };
  const c = $('cropImg'); c.width = p.view.width; c.height = p.view.height; c.getContext('2d').drawImage(p.view, 0, 0); dropView(p);
  $('cropHint').textContent = t(p.found === false ? 'cornersLost' : 'cornersFound');
  drawCrop(); show('crop');
}
function endCrop() { if (!crop) return; crop = null; free($('cropImg')); $('loupe').hidden = true; }
function drawCrop() {
  const q = crop.quad, d = outline(q);
  $('cropEdge').setAttribute('d', d); $('cropDim').setAttribute('d', 'M0 0H100V100H0Z' + d);
  handles.forEach((h, i) => { h.style.left = q[i].x * 100 + '%'; h.style.top = q[i].y * 100 + '%'; });
}
function loupe(k) {
  const l = $('loupe'), c = $('cropImg'), W = c.clientWidth, z = 2.5 * W / c.width;
  l.hidden = false; l.style.left = k.x < .5 ? W - 118 + 'px' : '6px';
  const v = $('loupeView'), x = v.getContext('2d');
  x.fillStyle = '#1c1433'; x.fillRect(0, 0, v.width, v.height);
  x.setTransform(z * 2, 0, 0, z * 2, v.width / 2 - k.x * c.width * z * 2, v.height / 2 - k.y * c.height * z * 2); x.drawImage(c, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0);
}
const unit = n => Math.min(1, Math.max(0, n));
handles.forEach((h, i) => {
  let grab = null;
  h.onpointerdown = e => {
    e.preventDefault(); h.focus(); h.setPointerCapture(e.pointerId);
    const b = $('cropImg').getBoundingClientRect(), k = crop.quad[i];
    grab = { b, dx: b.left + k.x * b.width - e.clientX, dy: b.top + k.y * b.height - e.clientY }; loupe(k);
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
    e.preventDefault(); const k = crop.quad[i]; k.x = unit(k.x + m[0] * .005); k.y = unit(k.y + m[1] * .005); drawCrop();
  };
});
$('cropAll').onclick = () => { crop.quad = FULL(); drawCrop(); };
$('cropOk').onclick = () => {
  const q = crop.quad;
  if (!q.every((a, i) => { const b = q[(i + 1) % 4], c = q[(i + 2) % 4]; return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) > .002; })) return toast(t('eCorners'));
  crop.p.quad = q; crop.next();
};

// ---------- Checking the photos ----------
const LOOKS = kind => [['original', t('original')], IDS.includes(kind) ? ['clear', t('clean')] : ['clean', t('clean')], ['bw', t('bw')]];
const redo = (p, filter) => busy(t('wMake'), async () => { await render(p, filter, draft.kind); draft.changed = true; stash(); drawEdit(); });
function drawEdit() {
  const d = draft, p = d.sides[d.at], names = KINDS[d.kind].sides;
  $('pageImg').src = p.url; $('pageImg').alt = names[d.at] ? t(names[d.at]) : t('page', d.at + 1);
  segment('look', LOOKS(d.kind), p.filter, f => redo(p, f));
  $('strip').replaceChildren(...d.sides.map((g, i) => {
    const b = el('button', { onclick: () => { d.at = i; drawEdit(); } }, el('img', { src: g.thumb || g.url, alt: '' }));
    b.setAttribute('aria-label', names[i] ? t(names[i]) : t('page', i + 1)); b.setAttribute('aria-pressed', i === d.at);
    return b;
  }), el('button', { className: 'add', textContent: t('more'), onclick: addSide }));
  $('editDone').textContent = t(d.keep ? 'goSave' : 'goExport');
}
$('pTurn').onclick = () => { const p = draft.sides[draft.at]; p.turn = (p.turn + 1) % 4; redo(p, p.filter); };
$('pCrop').onclick = () => { const p = draft.sides[draft.at]; startCrop(p, async () => { await redo(p, p.filter); show('edit'); }, 'edit'); };
$('pDel').onclick = () => {
  const [p] = draft.sides.splice(draft.at, 1); forget(p);
  draft.at = Math.max(0, draft.at - 1); draft.changed = true;
  if (draft.sides.length) { drawEdit(); stash(); } else if (draft.doc) { const d = draft.doc; endDraft(); openDoc(d); } else { endDraft(); show('home'); }
};
$('editDone').onclick = () => draft.keep ? keepDraft() : openExport({ kind: draft.kind, sides: draft.sides, name: t(draft.kind), from: 'edit' });

// ---------- Saved documents ----------
const DAY = 864e5;
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
const daysLeft = s => Math.round((Date.parse(s) - Date.parse(today())) / DAY);
function dateText(s) { const n = daysLeft(s); return n < 0 ? t('expired') : n <= 90 ? t('expiresIn', n) : t('expiresOn', s); }
// What the extra screens keep in the vault (a signature, CV details…) is not a document on the home screen.
const shown = () => Vault.docs.filter(d => !Vault.HIDDEN.includes(d.kind));
let person = null;       // whose documents are shown: null for everyone's, '' for the phone owner's
const backupDue = () => { const at = store.get('backupAt', ''), late = d => !d || (Date.parse(today()) - Date.parse(d)) / DAY > 30; return store.get('changed', '1') === '1' && late(at) && (Date.parse(today()) - Date.parse(store.get('backupLater', '2000-01-01'))) / DAY >= 14; };
/** Tells the Android app the expiry dates, and nothing else about the documents, so that it can remind in time. */
let told = '';
function syncReminders() {
  if (!native || Vault.locked) return;
  const days = store.get('remind', '1') === '1' ? [...new Set(shown().map(d => d.expiry).filter(d => d && daysLeft(d) >= 0))].sort() : [];
  const now = JSON.stringify({ days, title: t('app'), soon: t('remSoon', '{0}'), today: t('remToday') });
  if (now !== told) { told = now; native.remind(now); }
}
function drawHome() {
  const all = shown(), people = [...new Set(all.map(d => d.person || ''))], list = all.filter(d => person === null || (d.person || '') === person);
  $('mineEmpty').hidden = Vault.locked || !!all.length;
  $('people').hidden = Vault.locked || people.length < 2;
  segment('people', [[null, t('everyone')], ...people.sort().map(p => [p, p || t('me')])], person, p => { person = p; drawHome(); });
  $('noBackup').hidden = Vault.locked || !all.length || !backupDue();
  syncReminders();
  $('demo').hidden = !framed;
  const tile = (cls, ic, name, badge, act) => el('button', { className: 'tile ' + cls, onclick: act }, el('span', { className: 'headrow' }, icon(ic), ...(badge ? [say('em', badge)] : [])), say('b', name));
  const one = d => tile('k-' + d.kind, d.kind, d.name, d.expiry && daysLeft(d.expiry) <= 90 ? dateText(d.expiry) : '', () => openDoc(d));
  const add = tile('new', 'plus', t('add'), '', async () => { const k = await chooseKind(); if (k) begin(k, true); });
  const groups = groupsOf(list), grid = kids => el('div', { className: 'tiles' }, ...kids);
  $('tiles').replaceChildren(...(Vault.locked ? [grid([tile('new', 'lock', t('unlock'), '', () => unlocked())])]
    : groups.length < 2 ? [grid([...list.map(one), add])]
    : [...groups.flatMap(g => [say('h3', groupName(g)), grid(list.filter(d => groupOf(d) === g).map(one))]), add]));
  add.classList.toggle('wide', groups.length > 1);
}
// Sections: some built-in ones, chosen by the kind of document, and any the person names.
const GROUPS = { id: 'gId', vehicle: 'gVehicle', papers: 'gPapers', bills: 'gBills', notes: 'gNotes', other: 'gOther' };
const GROUP_OF = { paper: 'papers', other: 'other', insurance: 'vehicle', revenue: 'vehicle', warranty: 'bills', notes: 'notes' };
const groupOf = d => d.group || GROUP_OF[d.kind] || 'id';
const groupName = g => (g in GROUPS) ? t(GROUPS[g]) : g;
function groupsOf(list) { const used = new Set(list.map(groupOf)), own = [...used].filter(g => !(g in GROUPS)).sort((a, b) => a.localeCompare(b)); return [...Object.keys(GROUPS).filter(g => used.has(g)), ...own]; }
const pwField = (id, label, auto) => field(id, label, { type: 'password', autocomplete: auto, required: true });
// Fingerprint: Android keeps the vault's key sealed by a key of its own that works only after a fingerprint.
let fingerDone = null;
window.fromBio = (ok, key) => { const f = fingerDone; fingerDone = null; if (f) f(ok ? key || true : null); };
const finger = (action, key = '') => new Promise(ok => { fingerDone = ok; native.bio(action, key, t(action === 'open' ? 'unlockFinger' : 'fingerSet'), t('cancel')); });
async function byFinger() {
  const key = await finger('open');
  if (!key) return false;
  const ok = await busy(t('wOpen'), () => Vault.openRaw(key).then(() => true, () => { native.bioDrop(); return false; }));
  if (ok && screen === 'home') drawHome();
  return !!ok;
}
/** Asks for the password until it is right. True when the documents are open. */
async function unlocked(typed) {
  if (!Vault.locked) return true;
  let error = '';
  const finger = !typed && native && native.bioOn();
  if (finger && await byFinger()) return true;
  for (;;) {
    const a = dialog(say('h2', t('unlock')), ...(error ? [say('p', error, 'warn')] : []), pwField('pw', t('password'), 'current-password'), btn(t('open'), 'ok', 'main'),
      ...(finger ? [el('button', { value: 'finger', textContent: t('fingerUse'), formNoValidate: true })] : []),
      ...(Vault.hasRecovery ? [el('button', { value: 'forgot', textContent: t('forgot'), formNoValidate: true, className: 'plain' })] : []), cancelBtn());
    $('pw').focus();
    const how = await a;
    if (!how) return false;
    if (how === 'forgot') return withCode();
    if (how === 'finger') { if (await byFinger()) return true; continue; }
    const pw = $('pw').value; $('dlgForm').replaceChildren();
    const r = await busy(t('wOpen'), () => Vault.unlock(pw).then(() => 'ok', e => { if (e.message === 'wrong') return 'wrong'; throw fail(t('eStore')); }));
    if (r === 'ok') { if (screen === 'home') drawHome(); return true; }
    if (!r) return false;
    error = t('wrong');
  }
}
/** Opens the documents with the recovery code, then asks for a new password. */
async function withCode() {
  let error = '';
  for (;;) {
    if (!(await dialog(say('h2', t('recTitle')), say('p', error || t('recAsk'), error ? 'warn' : ''), field('rc', t('recTitle'), { type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, required: true, placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX' }), btn(t('open'), 'ok', 'main'), cancelBtn()))) return false;
    const code = $('rc').value; $('dlgForm').replaceChildren();
    const r = await busy(t('wOpen'), () => Vault.unlock(code).then(() => 'ok', e => { if (e.message === 'wrong') return 'wrong'; throw fail(t('eStore')); }));
    if (!r) return false;
    if (r === 'ok') break;
    error = t('recWrong');
  }
  await setPw(t('change'));
  if (screen === 'home') drawHome();
  return true;
}
/** Asks for a new password, sets it and shows its recovery code. True when it was set. */
async function setPw(title) {
  const pw = await newPassword(title, t('protectWhy'));
  if (!pw) return false;
  const code = await busy(t('wSave'), () => Vault.setPassword(pw));
  guard();
  if (code) await showCode(code);
  return !!code;
}
async function showCode(code) {
  const file = () => new File([`${TEXT.app.join(' / ')}\nRecovery code: ${code}\n${today()}\n\n${TEXT.recWhy.join('\n\n')}\n`], 'liyawili-recovery-code.txt', { type: 'text/plain' });
  const give = action => el('button', { type: 'button', textContent: t(action === 'save' ? 'toPhone' : 'share'), onclick: async () => { try { if (await deliver([file()], action) && !native && action === 'save') toast(t('ready')); } catch (e) { toast(e.say || t('eAny')); } } });
  await dialog(say('h2', t('recTitle')), say('output', code, 'code'), say('p', t('recWhy')), el('div', { className: 'row' }, give('save'), ...(canShare() ? [give('share')] : [])), btn(t('recKept'), 'ok', 'main'));
}
async function newPassword(title, why, warn = t('forgetWarn')) {
  let error = '';
  for (;;) {
    const a = await dialog(say('h2', title), say('p', why), say('p', warn, 'warn'), ...(error ? [say('p', error, 'warn')] : []),
      pwField('pw', t('passwordNew'), 'new-password'), pwField('pw2', t('passwordAgain'), 'new-password'), btn(t('setIt'), 'ok', 'main'), cancelBtn(t('notNow')));
    if (!a) return null;
    const pw = $('pw').value, same = pw === $('pw2').value; $('dlgForm').replaceChildren();
    if (pw.length < 6) error = t('short'); else if (!same) error = t('mismatch'); else return pw;
  }
}
async function details(d) {
  const first = d.name || (d.kind === 'notes' && d.group ? `${d.group} ${today()}` : t(d.kind));
  for (;;) {
    const pick = el('select', { id: 'dGroup' }), fresh = field('dNew', t('groupNew'), { type: 'text', maxLength: 30, autocomplete: 'off' });
    for (const g of new Set([...Object.keys(GROUPS), ...groupsOf(shown())])) pick.append(el('option', { value: g, textContent: groupName(g) }));
    pick.append(el('option', { value: '+', textContent: '+ ' + t('groupNew') })); pick.value = groupOf(d);
    fresh.hidden = true; pick.onchange = () => { fresh.hidden = pick.value !== '+'; if (!fresh.hidden) $('dNew').focus(); };
    const who = el('select', { id: 'dWho' }), whoNew = field('dWhoNew', t('personNew'), { type: 'text', maxLength: 30, autocomplete: 'off', placeholder: t('personHint') });
    for (const p of new Set(['', d.person || '', ...shown().map(x => x.person || '')])) who.append(el('option', { value: p, textContent: p || t('me') }));
    who.append(el('option', { value: '+', textContent: '+ ' + t('personNew') })); who.value = d.person || person || '';
    whoNew.hidden = true; who.onchange = () => { whoNew.hidden = who.value !== '+'; if (!whoNew.hidden) $('dWhoNew').focus(); };
    const a = await dialog(say('h2', t('saveTitle')), field('dName', t('name'), { type: 'text', value: first, maxLength: 60, autocomplete: 'off', required: true }),
      field('dDate', t('expiry'), { type: 'date', value: d.expiry || '' }), el('label', { htmlFor: 'dGroup' }, say('span', t('group')), pick), fresh, el('label', { htmlFor: 'dWho' }, say('span', t('person')), who), whoNew, btn(t('goSave'), 'ok', 'main'), cancelBtn());
    if (!a) return null;
    const name = $('dName').value.trim(), expiry = $('dDate').value, typed = $('dNew').value.trim();
    const group = pick.value !== '+' ? pick.value : Object.keys(GROUPS).find(g => groupName(g) === typed) || typed || groupOf(d);
    const owner = who.value === '+' ? $('dWhoNew').value.trim() : who.value;
    if (name) return { ...d, name, expiry, group, person: owner };
    toast(t('eName'));
  }
}
const packed = sides => sides.map(p => p.id ? { id: p.id, w: p.ow, h: p.oh } : { blob: p.out, w: p.ow, h: p.oh });
/** Saves the draft. Returns the stored document, or nothing if the person stepped back. */
const touched = () => store.set('changed', '1');       // since the last backup
async function store2() {
  const d = await details(draft.doc || { kind: draft.kind, group: draft.group });
  if (!d || !(await unlocked())) return;
  const saved = await busy(t('wSave'), () => Vault.save(d, packed(draft.sides)));
  if (!saved) return;
  draft.changed = false; stamp(); toast(t('saved')); touched();
  if (native && saved.expiry && store.get('remind', '1') === '1') native.askNotify();
  if (!Vault.hasPassword && store.get('askedPw') !== '1') {
    store.set('askedPw', '1');
    await setPw(t('protect'));
  }
  return saved;
}
async function keepDraft() { if (await store2()) { endDraft(); show('home'); } }

async function fetchSides(doc) {
  const sides = [];
  for (const s of doc.sides) { const b = await Vault.side(s.id); sides.push({ id: s.id, src: b, out: b, url: URL.createObjectURL(b), w: s.w, h: s.h, ow: s.w, oh: s.h, quad: FULL(), turn: 0, filter: 'original', fresh: false }); }
  return sides;
}
async function openDoc(doc) {
  if (!(await unlocked())) return show('home');
  closeDoc();
  const sides = await busy(t('wOpen'), () => fetchSides(doc));
  if (!sides) return show('home');
  viewing = { doc, sides }; screen = ''; show('doc');
}
function closeDoc() { if (viewing) viewing.sides.forEach(forget); viewing = null; }
function drawDoc() {
  const { doc, sides } = viewing;
  $('docDate').textContent = doc.expiry ? dateText(doc.expiry) : ''; $('docDate').hidden = !doc.expiry;
  $('docSides').replaceChildren(...sides.map((p, i) => el('button', { ariaLabel: doc.name + ' ' + (i + 1), onclick: () => {
    $('fullImg').src = p.url; $('fullImg').classList.toggle('side', p.ow > p.oh && innerHeight > innerWidth); $('full').showModal();
  } }, el('img', { src: p.url, alt: '', loading: 'lazy', width: p.ow, height: p.oh }))));
}
$('full').onclick = () => $('full').close();
$('full').onclose = () => $('fullImg').removeAttribute('src');
$('docExport').onclick = () => openExport({ kind: viewing.doc.kind, sides: viewing.sides, name: viewing.doc.name, from: 'doc' });
$('docName').onclick = async () => {
  const d = await details(viewing.doc); if (!d) return;
  const saved = await busy(t('wSave'), () => Vault.save(d, d.sides)); if (saved) { touched(); viewing.doc = saved; $('title').textContent = saved.name; drawDoc(); toast(t('saved')); }
};
$('docPhotos').onclick = () => { const v = viewing; viewing = null; draft = { kind: v.doc.kind, keep: true, doc: v.doc, sides: v.sides, at: 0, changed: false }; show('edit'); };
$('docDel').onclick = async () => {
  if (!(await confirm2(t('askDelete', viewing.doc.name), t('remove')))) return;
  await busy(t('wMake'), () => Vault.remove(viewing.doc.id)); touched(); closeDoc(); show('home');
};

// Locks after a minute in the background. Only documents with a password can be locked.
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); if (cam) show(cam.d.sides.length ? 'edit' : 'home'); return; }
  applyTheme();
  if (hiddenAt && Date.now() - hiddenAt > 60000 && Vault.hasPassword) lock();
});
function lock() {
  Vault.lock();
  if (screen === 'doc' || (screen === 'export' && out.from === 'doc')) { if ($('dlg').open) $('dlg').close(''); if ($('full').open) $('full').close(); out = null; closeDoc(); show('home'); }
  else if (tool && tool.secret) { if ($('dlg').open) $('dlg').close(''); out = null; closeTool(); }
  else if (screen === 'home') drawHome(); else if (screen === 'settings') drawSettings();
}
const guard = () => { if (native) native.secure(Vault.hasPassword); };   // hides the app in the recent-apps list

// ---------- Export ----------
function openExport(x) {
  const K = KINDS[x.kind], known = x.real || K.real && x.sides.every(p => Math.abs(Math.max(p.ow, p.oh) / Math.min(p.ow, p.oh) / (K.real[0] / K.real[1]) - 1) < .02);
  const paper = store.get('paper', 'a4');
  out = { ...x, known: x.real || (known ? K.real : null), size: x.size || (K.size === 'real' && !known ? 'own' : K.size), own: 86, copies: x.copies || 1, max: x.max || 12, tone: 'original', format: 'pdf', };
  setPaper(PAPERS[paper] ? paper : /^\d+x\d+$/.test(paper) ? paper : 'a4');
  $('own').value = out.own; $('mark').value = ''; $('markBox').hidden = !!x.noMark; $('fname').value = `${x.name}-${today()}`;
  show('export');
}
/** id: a name in PAPERS, or the person's own size as "120x200". */
function setPaper(id) {
  out.paperId = id; out.paper = PAPERS[id] || id.split('x').map(Number); store.set('paper', id);
  // Real size is offered only where it fits, so that it is never quietly made smaller.
  const [W, H] = out.paper, m = 2 * margin(W);
  out.real = out.known && out.known[0] <= W - m && out.known[1] <= H - m ? out.known : null;
  if (out.size === 'real' && !out.real) out.size = 'full';
  $('own').max = W - m; out.own = Math.min(out.own, W - m); $('own').value = out.own;
}
const paperName = () => PAPERS[out.paperId] ? t('p_' + out.paperId) : out.paper.join(' × ') + ' mm';
$('paperPick').onclick = async () => {
  const row = (id, name, more) => el('button', { value: id, className: 'opt' }, say('b', name), say('small', more));
  const id = await dialog(say('h2', t('paperTitle')), ...Object.keys(PAPERS).map(k => row(k, t('p_' + k), PAPERS[k].join(' × ') + ' mm · ' + t('d_' + k))), row('own', t('sizeOwn'), t('paperOwn')), cancelBtn());
  if (!id || !out) return;
  if (id !== 'own') { setPaper(id); return drawExport(); }
  if (!(await dialog(say('h2', t('paperOwn')), field('pw1', t('width'), { type: 'number', inputMode: 'numeric', min: 90, max: 420, required: true, value: out.paper[0] }), field('ph1', t('height'), { type: 'number', inputMode: 'numeric', min: 90, max: 600, required: true, value: out.paper[1] }), btn(t('setSize'), 'ok', 'main'), cancelBtn()))) return;
  setPaper(Math.round($('pw1').value) + 'x' + Math.round($('ph1').value)); drawExport();
};
const sheets = () => layout(out.sides.map(p => ({ w: p.ow, h: p.oh })), out);
const canShare = () => !!native || (!framed && !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] })));
let drawing = 0;
async function drawExport() {
  $('paperPick').replaceChildren(say('b', paperName()), say('small', PAPERS[out.paperId] ? out.paper.join(' × ') + ' mm · ' + t('d_' + out.paperId) : t('paperOwn')));
  segment('size', [...(out.real ? [['real', t('sizeReal')]] : []), ['quarter', t('sizeQuarter')], ['half', t('sizeHalf')], ['full', t('sizeFull')], ['own', t('sizeOwn')]], out.size, v => { out.size = v; drawExport(); });
  segment('tone', [['original', t('original')], ['bw', t('bw')]], out.tone, v => { out.tone = v; drawExport(); });
  segment('format', [['pdf', t('fPdf')], ['word', t('fWord')], ['photo', t('fPhoto')], ['sides', t('fSides')]], out.format, v => { out.format = v; drawExport(); });
  $('ownBox').hidden = out.size !== 'own'; $('copies').textContent = out.copies;
  $('fewer').disabled = out.copies < 2; $('moreC').disabled = out.copies >= out.max;
  $('xPrint').hidden = framed; $('xShare').hidden = !canShare(); $('xSave').classList.toggle('main', framed);
  $('xKeep').hidden = out.from === 'doc' || out.saved || out.noKeep;
  if (!ownOk()) return;
  const list = sheets(), n = ++drawing;
  $('sheetCount').textContent = t('sheets', list.length, paperName());
  const c = canvas(420, Math.round(420 * out.paper[1] / out.paper[0]));
  await paintSheet(c, list[0]);
  if (n !== drawing || !out) return free(c);        // a newer drawing has started
  const v = $('preview'); v.width = c.width; v.height = c.height; v.getContext('2d').drawImage(c, 0, 0); free(c);
}
const ownOk = () => out.size !== 'own' || (out.own >= 20 && out.own <= +$('own').max);
$('own').oninput = () => { out.own = +$('own').value; drawExport(); };
$('fewer').onclick = () => { out.copies--; drawExport(); };
$('moreC').onclick = () => { out.copies++; drawExport(); };
let markTimer;
$('mark').oninput = () => { clearTimeout(markTimer); markTimer = setTimeout(() => { if (out) drawExport(); }, 300); };

// Draws one side with its tone and the words across it.
function paintSide(x, img, bx, by, w, h) {
  x.save(); x.beginPath(); x.rect(bx, by, w, h); x.clip();
  x.drawImage(img, bx, by, w, h);
  if (out.tone === 'bw') { x.globalCompositeOperation = 'saturation'; x.fillStyle = '#808080'; x.fillRect(bx, by, w, h); x.globalCompositeOperation = 'source-over'; }
  const text = $('mark').value.trim();
  if (text) {
    x.translate(bx + w / 2, by + h / 2); x.rotate(-Math.atan2(h, w) * .8);
    const d = Math.hypot(w, h);
    let f = Math.min(w, h) * .13; x.font = `700 ${f}px system-ui,sans-serif`;
    const long = x.measureText(text).width; if (long > d * .8) { f *= d * .8 / long; x.font = `700 ${f}px system-ui,sans-serif`; }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = f * .09;
    for (const y of [-h * .3, 0, h * .3]) { x.strokeStyle = 'rgba(255,255,255,.5)'; x.strokeText(text, 0, y); x.fillStyle = 'rgba(120,20,40,.5)'; x.fillText(text, 0, y); }
  }
  x.restore();
}
async function paintSheet(c, sheet) {
  const x = c.getContext('2d'), k = c.width / out.paper[0], sides = out.sides;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  for (const i of new Set(sheet.map(b => b.side))) await image(sides[i].out, img => { for (const b of sheet) if (b.side === i) paintSide(x, img, b.x * k, b.y * k, b.w * k, b.h * k); });
}
// A side as JPEG for a file. The stored picture goes in untouched when nothing is changed on it.
async function sideJpeg(p) {
  if (out.tone === 'original' && !$('mark').value.trim()) return p.out;
  return image(p.out, async img => { const c = canvas(p.ow, p.oh); paintSide(c.getContext('2d'), img, 0, 0, p.ow, p.oh); const b = await jpeg(c, .85); free(c); return b; });
}
async function pagesForFile() {
  const pics = [];
  for (const p of out.sides) pics.push(await bytes(await sideJpeg(p)));
  const [W, H] = out.paper;
  return sheets().map(s => ({ w: W * MM, h: H * MM, images: s.map(b => ({ jpeg: pics[b.side], key: b.side, pw: out.sides[b.side].ow, ph: out.sides[b.side].oh, x: b.x * MM, y: (H - b.y - b.h) * MM, w: b.w * MM, h: b.h * MM })) }));
}
const cleanName = (s, d) => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').trim() || d;
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
async function build(format) {
  const name = cleanName($('fname').value, 'liyawili'), f = (b, end, type) => new File([b], name + end, { type });
  if (format === 'pdf') return [f(makePdf(await pagesForFile()), '.pdf', 'application/pdf')];
  if (format === 'word') return [f(makeDocx(await pagesForFile()), '.docx', DOCX)];
  const files = [];
  if (format === 'sides') for (const p of out.sides) files.push(await sideJpeg(p));
  else for (const s of sheets()) { const c = canvas(...out.paper.map(n => Math.round(n / 25.4 * DPI))); await paintSheet(c, s); files.push(await jpeg(c, .88)); free(c); }
  return files.map((b, i) => f(b, files.length > 1 ? `-${i + 1}.jpg` : '.jpg', 'image/jpeg'));
}
let downloads = null;
if (framed && window.claude && window.claude.use) window.claude.use('downloads').then(d => { downloads = d; }).catch(() => {});
/** Gives files to the person. True when they were handed over. */
async function deliver(files, action) {
  if (native) { await handLine; native.fresh(); for (const f of files) await handOver(f, () => native.add(f.name, f.type)); native.run(action); return true; }
  if (action === 'share') {
    try { await navigator.share({ files }); return true; } catch (e) { if (e.name !== 'AbortError') throw fail(t('eShare')); return false; }
  }
  for (const f of files) {
    if (framed) {
      if (!downloads) throw fail(t('eSave'));
      try { await downloads.save({ filename: f.name, data: f }); } catch (e) { if (e.code === 'declined') return false; throw fail(t(e.code === 'rate_limited' ? 'eAny' : 'eSave')); }
    } else {
      const url = URL.createObjectURL(f), a = el('a', { href: url, download: f.name });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  }
  return true;
}
async function printHere() {
  const urls = [], pics = [], [W, H] = out.paper;
  $('paperCss').textContent = `@page{size:${W}mm ${H}mm;margin:0}@media print{#paper div{width:${W}mm;height:${H - .1}mm}}`;
  for (const p of out.sides) { const u = URL.createObjectURL(await sideJpeg(p)); urls.push(u); pics.push(u); }
  $('paper').replaceChildren(...sheets().map(s => el('div', {}, ...s.map(b => { const m = el('img', { src: pics[b.side], alt: '' }); Object.assign(m.style, { left: b.x + 'mm', top: b.y + 'mm', width: b.w + 'mm', height: b.h + 'mm' }); return m; }))));
  await Promise.all([...$('paper').querySelectorAll('img')].map(m => m.decode()));
  window.print();
  setTimeout(() => { $('paper').replaceChildren(); urls.forEach(u => URL.revokeObjectURL(u)); }, 60000);
  return true;
}
async function send(action) {
  if (!ownOk()) return toast(t('eWidth', $('own').max));
  const ok = await busy(t('wMake'), async () => action === 'print' ? native ? (native.paper(...out.paper), deliver(await build('pdf'), 'print')) : printHere() : deliver(await build(out.format), action));
  if (!ok || !out) return;
  if (action === 'save' && !native) { stamp(); toast(t('ready')); }
  if (out.from === 'edit' && !out.saved && !out.asked) {
    out.asked = true;
    if (await dialog(say('h2', t('askSave')), btn(t('yesSave'), 'yes', 'main'), cancelBtn(t('notNow'))) === 'yes') keepFromExport();
  }
}
async function keepFromExport() {
  if (out.from === 'tool') {                  // pages made by an extra screen become a document like photos do
    draft = { kind: out.kind, keep: false, doc: null, sides: out.sides, at: 0 };
    const ok = await store2(); draft = null;
    if (ok && out) { out.saved = true; drawExport(); }
    return;
  }
  if (await store2()) { out.saved = true; if (screen === 'export') drawExport(); } }
$('xPrint').onclick = () => send('print');
$('xShare').onclick = () => send('share');
$('xSave').onclick = () => send('save');
$('xKeep').onclick = keepFromExport;
// Messages from the Android app.
window.fromNative = (code, arg) => { if (code === 'saved') { stamp(); toast(t('nSaved', arg)); } else toast(t(TEXT[code] ? code : 'eAny')); };

// ---------- Smaller PDF ----------
// KB and MB count 1000s here, so a result fits a site's limit whichever way the site counts.
const sizeText = n => n >= 1e6 ? (n / 1e6).toFixed(2) + ' MB' : Math.ceil(n / 1e3) + ' KB';
$('kb').value = store.get('kb', ''); $('kb').onchange = () => store.set('kb', $('kb').value);
function drawPdf() {
  $('pdfPick').querySelector('b').textContent = pdfFile ? pdfFile.name : t('pickPdf');
  $('pdfPick').querySelector('span').textContent = pdfFile ? t('pdfNow', sizeText(pdfFile.size)) : '';
  segment('target', [['200', '200 KB'], ['500', '500 KB'], ['1000', '1 MB'], ['2000', '2 MB'], ['other', t('sizeOwn')]], target, v => { target = v; store.set('target', v); drawPdf(); });
  $('kbBox').hidden = target !== 'other'; $('pdfDone').disabled = !pdfFile; $('pdfOut').hidden = !pdfOut; $('pShare').hidden = !canShare();
}
$('pdfPick').onclick = () => $('inPdf').click();
$('inPdf').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) { pdfFile = f; pdfOut = null; drawPdf(); } };
let pdfLib;
const getPdfLib = () => pdfLib = pdfLib || new Promise((ok, no) => {
  const s = el('script', { src: 'vendor/pdf.min.js' });
  s.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; ok(pdfjsLib); };
  s.onerror = () => { pdfLib = null; s.remove(); no(fail(t('eLoad'))); };
  document.head.append(s);
});
async function openPdf(blob) {
  const lib = await getPdfLib();
  try { return await lib.getDocument({ data: await bytes(blob), isEvalSupported: false }).promise; }
  catch (e) { throw fail(t(e.name === 'PasswordException' ? 'ePdfLock' : 'ePdf')); }
}
async function drawPage(doc, n, dpi, c) {
  const page = await doc.getPage(n), one = page.getViewport({ scale: 1 });
  const v = page.getViewport({ scale: Math.min(dpi / 72, (lite ? 1800 : 2400) / Math.max(one.width, one.height)) });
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
        check(); $('busyText').textContent = t('wPage', p, n);
        const { width: w, height: h } = await drawPage(doc, p, LEVELS[level][0], c);
        list.push({ w, h, images: [{ jpeg: await bytes(await jpeg(c, LEVELS[level][1])), pw: c.width, ph: c.height, x: 0, y: 0, w, h }] });
      }
      const o = makePdf(list);
      if (o.size <= limit || level === LEVELS.length - 1) return o;
    }
  } finally { free(c); doc.destroy(); }
}
$('pdfDone').onclick = () => {
  const kb = target === 'other' ? +$('kb').value : +target;
  if (!(kb >= 50 && kb <= 50000)) return toast(t('badKb'));
  const file = pdfFile, limit = kb * 1000;
  if (file.size <= limit) return toast(t('smallAlready', sizeText(file.size)));
  busy(t('wLook'), async () => {
    const o = await shrink(file, limit);
    if (o.size >= file.size) throw fail(t('noSmaller'));
    pdfOut = new File([o], file.name.replace(/\.pdf$/i, '') + '-small.pdf', { type: 'application/pdf' });
    $('pdfSize').textContent = sizeText(o.size);
    $('pdfMsg').textContent = o.size <= limit ? t('shrunk', sizeText(file.size), sizeText(o.size)) : t('notEnough', sizeText(limit), sizeText(o.size));
    drawPdf();
    const d = await openPdf(o); await drawPage(d, 1, 72, $('pdfPrev')); d.destroy();
    $('pdfOut').scrollIntoView({ block: 'start' });
  }, true);
};
$('pShare').onclick = () => busy(t('wMake'), () => deliver([pdfOut], 'share'));
$('pSave').onclick = () => busy(t('wMake'), () => deliver([pdfOut], 'save'));

// ---------- Settings ----------
function setLang(code) { store.set('lang', code); applyLang(code); document.title = t('app'); if (screen) { const s = screen; screen = ''; show(s); } }
const night = matchMedia('(prefers-color-scheme:dark)');
/** Auto follows the phone. */
function applyTheme() {
  const want = store.get('theme', 'auto'), root = document.documentElement;
  if (want === 'auto' && framed && root.dataset.theme && !root.dataset.mine) return;       // the page around it has already chosen
  root.dataset.theme = want !== 'auto' ? want : (native ? native.night() : night.matches) ? 'dark' : 'light'; root.dataset.mine = 1;
}
night.onchange = applyTheme;
const applyZoom = () => document.documentElement.style.setProperty('--z', store.get('zoom', '1'));
$('sFinger').onclick = async () => {
  if (native.bioOn()) { native.bioDrop(); return drawSettings(); }
  Vault.lock();
  if (await unlocked(true)) toast(t(await finger('save', Vault.rawKey()) ? 'fingerOk' : 'fingerNo'));
  drawSettings();
};
$('toPrivacy').onclick = () => busy(t('wOpen'), async () => { await script('privacy.js'); show('privacy'); });
function drawPrivacy() {
  const [intro, ...parts] = PRIVACY[lang];
  $('policy').replaceChildren(say('p', intro), say('p', PRIVACY.date, 'note'), ...parts.flatMap(([h, ...ps]) => [say('h2', h), ...ps.map(x => say('p', x))]));
}
function drawSettings() {
  segment('langs', LANGS, lang, setLang);
  const on = Vault.hasPassword;
  $('pwState').textContent = t(on ? 'pwOn' : 'pwOff'); $('sSet').textContent = t(on ? 'change' : 'setIt');
  $('sLock').hidden = !on || Vault.locked; $('sOff').hidden = !on;
  segment('sizes', [['1', t('zNormal')], ['1.2', t('zBig')], ['1.4', t('zHuge')]], store.get('zoom', '1'), v => { store.set('zoom', v); applyZoom(); drawSettings(); });
  $('remBox').hidden = !native; segment('remind', [['1', t('on')], ['0', t('off')]], store.get('remind', '1'), v => { store.set('remind', v); if (v === '1' && native) native.askNotify(); syncReminders(); drawSettings(); });
  $('sFinger').hidden = !on || !native || !(native.bioReady() || native.bioOn()); if (!$('sFinger').hidden) $('sFinger').textContent = t(native.bioOn() ? 'fingerOff' : 'fingerSet');
  $('sRec').hidden = !on; $('sRec').textContent = t(Vault.hasRecovery ? 'recNew' : 'recMake');
  segment('themes', [['auto', t('thAuto')], ['light', t('thLight')], ['dark', t('thDark')]], store.get('theme', 'auto'), v => { store.set('theme', v); applyTheme(); drawSettings(); });
}
$('sSet').onclick = async () => {
  if (!(await unlocked())) return;
  if (await setPw(t(Vault.hasPassword ? 'change' : 'protect'))) { stamp(); toast(t('saved')); }
  drawSettings();
};
$('sRec').onclick = async () => {
  Vault.lock();                                         // asks for the password again, as below
  if (!(await unlocked(true))) return drawSettings();
  const code = await busy(t('wSave'), () => Vault.newRecovery());
  if (code) await showCode(code);
  drawSettings();
};
$('sOff').onclick = async () => {
  // Asks again even when open, so that a borrowed phone can't be stripped of its password.
  Vault.lock();
  if (await unlocked(true) && await busy(t('wSave'), () => Vault.setPassword(null).then(() => 1))) { toast(t('removed')); if (native) native.bioDrop(); }
  guard(); drawSettings();
};
$('sLock').onclick = () => { lock(); show('home'); };
const makeBackup = async () => {
  if (!(await unlocked())) return;
  if (!Vault.docs.length) return toast(t('nothing'));
  const pw = await newPassword(t('backupPw'), t('backupWhy'), t(Vault.hasRecovery ? 'backupForget2' : 'backupForget'));
  if (pw && await busy(t('wSave'), async () => deliver([new File([await Vault.backup(pw)], `liyawili-backup-${today()}.${framed ? 'zip' : 'liyawili'}`, { type: 'application/octet-stream' })], 'save'))) { store.set('backupAt', today()); store.set('changed', '0'); if (screen === 'home') drawHome(); }
};
$('sBackup').onclick = makeBackup;
$('noBackup').onclick = async () => {
  const a = await dialog(say('h2', t('noBackup')), say('p', t('backupWhy')), btn(t('makeBackup'), 'yes', 'main'), btn(t('notNow'), 'later', 'plain'));
  if (a === 'yes') return makeBackup();
  if (a) { store.set('backupLater', today()); drawHome(); }
};
$('sRestore').onclick = async () => { if (await unlocked()) $('inBack').click(); };
$('inBack').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!(await dialog(say('h2', t('restore')), pwField('pw', t('backupPw'), 'off'), btn(t('open'), 'ok', 'main'), cancelBtn()))) return;
  const pw = $('pw').value; $('dlgForm').replaceChildren();
  const n = await busy(t('wOpen'), () => Vault.restore(f, pw).catch(x => { throw x.message === 'wrong' ? fail(t('wrong')) : x.message === 'notBackup' ? fail(t('notBackup')) : x; }));
  if (n) { stamp(); toast(t('restored', n)); }
};

// ---------- Start ----------
// ---------- Extra screens ----------
// Each is a file in tools/, loaded when first opened, with its own texts. It gets at the app through window.App.
const TOOLS = { photo: 'photo', join: 'pages', sign: 'pages', letter: 'write', cv: 'write', bill: 'write', lists: 'info', sos: 'info' };
const loaded = {};
const script = src => loaded[src] = loaded[src] || new Promise((ok, no) => { const s = el('script', { src }); s.onload = ok; s.onerror = () => { delete loaded[src]; s.remove(); no(fail(t('eAny'))); }; document.head.append(s); });
const openTool = async name => { if (await busy(t('wOpen'), () => script(`tools/${TOOLS[name]}.js`).then(() => true))) window.Tools[name](); };
/** x: {title, draw(box), back(): true if it stayed, leave()} */
function showTool(x) { if (tool && tool !== x && tool.leave) tool.leave(); tool = x; screen = ''; show('tool'); }
function closeTool() { if (tool && tool.leave) tool.leave(); tool = null; show('home'); }
function drawTool() { const b = $('v-tool'); b.replaceChildren(); tool.draw(b); }
/** Lets the person choose files. Call it straight from a press. */
function pickFiles(accept, many) {
  return new Promise(ok => { const i = $('inAny'); i.accept = accept; i.multiple = !!many; i.onchange = () => { const f = [...i.files]; i.value = ''; ok(f); }; i.click(); });
}
const asSide = (blob, w, h) => ({ out: blob, src: blob, ow: w, oh: h, w, h, quad: FULL(), turn: 0, filter: 'original' });
/** One hidden record of a kind: its data and pictures. */
const record = kind => Vault.docs.find(d => d.kind === kind);
async function keepRecord(kind, data, blob, w = 1, h = 1) {
  const old = record(kind);
  await Vault.save({ ...(old || { kind, name: kind }), data }, blob ? [{ blob, w, h }] : old ? old.sides : []);
  touched();
}
window.Tools = {};
window.App = { $, el, say, field, btn, cancelBtn, dialog, confirm2, busy, toast, stamp, fail, segment, store, native, framed, lite, canvas, free, jpeg, image, decode, bytes, deliver, canShare, today, unlocked, openExport, asSide, record, keepRecord, showTool, closeTool, drawTool, pickFiles, script, openPdf, drawPage, sizeText, cleanName, redraw: () => tool && show('tool') };
async function startNotes() {
  const old = [...new Set(shown().filter(d => d.kind === 'notes').map(groupOf))].filter(g => g !== 'notes');
  const a = await dialog(say('h2', t('notes')), say('p', t('notesHow')), ...old.map(g => btn(g, 'g' + g)), field('subject', t('subject'), { type: 'text', maxLength: 30, autocomplete: 'off', placeholder: t('subjectHint') }), btn(t('next'), 'new', 'main'), cancelBtn());
  if (a) begin('notes', true, a[0] === 'g' ? a.slice(1) : $('subject').value.trim() || undefined);
}
for (const [k, act] of [...Object.keys(TOOLS).map(k => [k, () => openTool(k)]), ['notes', startNotes]]) {
  const b = el('button', { onclick: act }, icon(k), el('span', {})); b.lastChild.dataset.t = 'h_' + k; $('more').append(b);
}

const draw = { tool: drawTool, cam: drawCam, privacy: drawPrivacy, home: drawHome, edit: drawEdit, doc: drawDoc, export: drawExport, pdf: drawPdf, settings: drawSettings };
$('toSettings').onclick = () => show('settings');
$('toQuick').onclick = async () => { const k = await chooseKind(); if (k) { store.set('lastKind', k); begin(k, false); } };
$('toScan').onclick = () => { store.set('lastKind', 'paper'); begin('paper', false); };
$('toPdf').onclick = () => { pdfOut = null; show('pdf'); };
if (!framed && !native && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  document.head.append(el('link', { rel: 'manifest', href: 'manifest.webmanifest' }));
  navigator.serviceWorker.register('sw.js').catch(console.error);
}
(async () => {
  applyTheme(); applyZoom();
  const code = store.get('lang', '');
  applyLang(code || 'si');
  try { await Vault.init(); } catch (e) { console.error(e); toast(t('eStore')); }
  guard();
  if (code) { setLang(code); show('home'); return recover(); }
  $('introLangs').replaceChildren(...LANGS.map(([c, name]) => el('button', { textContent: name, lang: c, onclick: () => { setLang(c); show('home'); } })));
  show('intro');
})();
}
