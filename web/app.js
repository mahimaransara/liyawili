'use strict';
{
const $ = id => document.getElementById(id);
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const MM = 72 / 25.4;
const framed = window.top !== window;
const native = window.LiyawiliNative;          // set only inside the Android app
const lite = native ? native.lite() : (navigator.deviceMemory || 8) <= 1;
const MAX_IN = lite ? 2000 : 2600, MAX_OUT = lite ? 1700 : 2000, DPI = lite ? 150 : 200;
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
  other: { sides: [], size: 'half' }
};
const CARDS = ['nic', 'licence', 'card'];
const ICON = {
  nic: 'M3 5h18v14H3zM6 16c0-4 6-4 6 0M9 11a1.5 1.5 0 100-3 1.5 1.5 0 000 3M15 9h3M15 13h3',
  licence: 'M4 14l2-6h12l2 6v4H4zM4 14h16M7 18v2M17 18v2',
  passport: 'M5 3h14v18H5zM12 7a4 4 0 100 8 4 4 0 000-8M8 11h8M9 18h6',
  card: 'M3 6h18v12H3zM3 10h18', paper: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7', other: 'M4 7h6l2 2h8v10H4z',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3', plus: 'M12 5v14M5 12h14'
};
const icon = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICON[k]); s.append(p); return s; };

// ---------- State ----------
let draft = null;      // photos being worked on: {kind, keep, doc, sides, at, asked}
let crop = null, viewing = null, out = null, pdfFile = null, pdfOut = null, cancelled = false;
let target = store.get('target', '2000');

// ---------- Messages ----------
let toastTimer;
function toast(text) { $('toast').textContent = text; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, Math.max(2500, text.length * 90)); }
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
    d.onclose = () => ok(d.returnValue || null);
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
const titles = { edit: 'edit', crop: 'corners', doc: 'mine', export: 'goExport', pdf: 'shrink', settings: 'settings' };
const has = { edit: () => draft && draft.sides.length, crop: () => crop, doc: () => viewing, export: () => out };
let screen = '';
function show(v) {
  if (has[v] && !has[v]()) v = 'home';
  if (v === screen) return draw[v] && draw[v]();
  if (screen === 'crop') endCrop();
  screen = v;
  for (const s of document.querySelectorAll('main>section')) s.hidden = s.id !== 'v-' + v;
  $('bar').hidden = v === 'home' || v === 'intro';
  $('title').textContent = v === 'doc' ? viewing.doc.name : titles[v] ? t(titles[v]) : '';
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
  if (draft) draft.sides.forEach(forget);
  draft = null; if (native) native.clearTemp();
}
function segment(id, options, value, pick) {
  $(id).replaceChildren(...options.map(([v, label]) => {
    const b = el('button', { type: 'button', textContent: label, onclick: () => pick(v) });
    b.setAttribute('aria-pressed', v === value);
    return b;
  }));
}

// ---------- Pictures ----------
let worker = null, idle, jobId = 0;
const waiting = new Map();
const settle = (id, f) => { const w = waiting.get(id); waiting.delete(id); if (w) f(w); if (!waiting.size) idle = setTimeout(() => { worker.terminate(); worker = null; }, 15000); };
function run(m) {
  clearTimeout(idle);
  if (!worker) {                                  // started when needed, stopped when idle, to give memory back
    worker = new Worker('worker.js');
    worker.onmessage = ({ data }) => settle(data.id, w => data.error ? w.no(new Error(data.error)) : w.ok(data));
    worker.onerror = e => { for (const id of [...waiting.keys()]) settle(id, w => w.no(new Error(e.message))); };
  }
  return new Promise((ok, no) => { m.id = ++jobId; waiting.set(m.id, { ok, no }); worker.postMessage(m, [m.buf]); });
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
async function load(file, kind) {
  let quad;
  const p = await decode(file, MAX_IN, async c => {
    const d = smaller(c, 260), px = d.getContext('2d').getImageData(0, 0, d.width, d.height), w = d.width, h = d.height;
    free(d);
    ({ quad } = await run({ job: 'detect', buf: px.data.buffer, w, h }));
    return { src: await jpeg(c, .92), view: await smallJpeg(c, 1300, .8), w: c.width, h: c.height, turn: 0 };
  });
  p.found = !!quad;
  // Nothing found: a card starts from a card-shaped box, a page from nearly the whole photo.
  const m = .08, y = CARDS.includes(kind) ? Math.max(.05, (1 - (1 - 2 * m) * p.w / p.h / 1.585) / 2) : .06;
  p.quad = quad || [{ x: m, y }, { x: 1 - m, y }, { x: 1 - m, y: 1 - y }, { x: m, y: 1 - y }];
  return p;
}
const side = (p, a, b) => Math.hypot((a.x - b.x) * p.w, (a.y - b.y) * p.h);
const shape = (p, q) => [Math.max(side(p, q[0], q[1]), side(p, q[3], q[2])), Math.max(side(p, q[1], q[2]), side(p, q[0], q[3]))];
async function render(p, filter, kind) {
  const q = p.quad.map((_, i) => p.quad[(i - p.turn + 4) % 4]);
  let [w, h] = shape(p, q);
  // Snap to the known shape only when the photo is close to it, so an old card is not stretched.
  const real = KINDS[kind].real || (kind === 'paper' ? [297, 210] : null), r = Math.max(w, h) / Math.min(w, h), R = real && real[0] / real[1];
  if (real && Math.abs(r / R - 1) < .12) { if (w > h) h = w / R; else w = h / R; }
  const small = CARDS.includes(kind), k = Math.min(1, (small ? 1200 : MAX_OUT) / Math.max(w, h));
  w = Math.max(8, Math.round(w * k)); h = Math.max(8, Math.round(h * k));
  const { buf } = await decode(p.src, MAX_IN, (c, x) => run({ job: 'warp', buf: x.getImageData(0, 0, c.width, c.height).data.buffer, w: c.width, h: c.height,
    quad: q.map(a => ({ x: a.x * c.width, y: a.y * c.height })), ow: w, oh: h, filter }));
  const c = canvas(w, h);
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(buf), w, h), 0, 0);
  const o = await jpeg(c, small ? .88 : .8), th = await smallJpeg(c, 200, .7);
  free(c); forget(p);
  Object.assign(p, { filter, out: o, url: URL.createObjectURL(o), thumb: URL.createObjectURL(th), ow: w, oh: h, id: null });
}
const forget = p => { for (const u of [p.url, p.thumb]) if (u) URL.revokeObjectURL(u); };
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

async function begin(kind, keep) {
  endDraft();
  draft = { kind, keep, doc: null, sides: [], at: 0, changed: false };
  if (!(await addSide())) { if (draft && !draft.sides.length) endDraft(); }
}
async function addSide() {
  const names = KINDS[draft.kind].sides, n = draft.sides.length;
  onPhotos = addPhotos;
  const a = await askPhoto(n < names.length ? t(names[n]) : t('page', n + 1), n >= names.length, n > 0 && n < names.length);
  if (a === 'skip') show('edit');
  return a;
}
async function addPhotos(files) {
  const left = files.slice(), d = draft;
  const next = async () => {
    const p = await busy(t('wLook'), () => load(left.shift(), d.kind));
    if (!p) return show(d.sides.length ? 'edit' : 'home');
    startCrop(p, async () => {
      const ok = await busy(t('wMake'), async () => {
        const [w, h] = shape(p, p.quad);
        if (CARDS.includes(d.kind) && h > w) p.turn = 1;        // cards are laid sideways
        await render(p, d.sides.length ? d.sides[d.sides.length - 1].filter : KINDS[d.kind].look || 'original', d.kind);
        d.sides.push(p); d.at = d.sides.length - 1; d.changed = true;
        await stash();
        return true;
      });
      if (!ok) return;
      if (left.length) return next();
      show('edit');
      if (d.sides.length < KINDS[d.kind].sides.length) addSide();
    }, d.sides.length ? 'edit' : 'home');
  };
  next();
}
// Android may close the app while the camera is open, when memory is short. The photos so far wait in the
// app's temporary folder, and recover() picks them up. Pictures already in the vault are not written there.
async function stash() {
  if (!native || !draft) return;
  for (const p of draft.sides) if (!p.tmp && p.fresh !== false) { const n = 'side' + Date.now() + draft.sides.indexOf(p); await sendBytes(p.src); if (native.temp(n)) p.tmp = n; }
  await sendBytes(new Blob([JSON.stringify({ kind: draft.kind, keep: draft.keep, sides: draft.sides.filter(p => p.tmp).map(p => ({ tmp: p.tmp, w: p.w, h: p.h, quad: p.quad, turn: p.turn, filter: p.filter })) })]));
  native.temp('context');
}
async function recover() {
  const name = native && native.recovered();
  if (!name) return;
  const get = async n => { const r = await fetch('_tmp/' + n, { cache: 'no-store' }); if (!r.ok) throw new Error('recover'); return r.blob(); };
  await busy(t('wOpen'), async () => {
    let c = { kind: store.get('lastKind', 'other'), keep: false, sides: [] };
    try { c = JSON.parse(await (await get('context')).text()); } catch {}
    draft = { kind: c.kind, keep: c.keep, doc: null, sides: [], at: 0, changed: true };
    for (const s of c.sides) { const p = { ...s, src: await get(s.tmp) }; await render(p, s.filter, c.kind); draft.sides.push(p); }
    if (name === 'context') { if (draft.sides.length) show('edit'); else endDraft(); return; }
    const photo = await get(name);
    setTimeout(() => addPhotos([photo]));
  });
}

// ---------- Corners ----------
const handles = [...document.querySelectorAll('.h')];
function startCrop(p, next, from) {
  if (crop) endCrop();
  crop = { p, next, from, quad: p.quad.map(k => ({ ...k })), url: URL.createObjectURL(p.view || p.src) };
  $('cropImg').src = crop.url; $('loupe').style.backgroundImage = `url(${crop.url})`;
  $('cropHint').textContent = t(p.found === false ? 'cornersLost' : 'cornersFound');
  drawCrop(); show('crop');
}
function endCrop() { if (!crop) return; URL.revokeObjectURL(crop.url); crop = null; $('cropImg').removeAttribute('src'); $('loupe').style.backgroundImage = ''; $('loupe').hidden = true; }
function drawCrop() {
  const q = crop.quad, d = 'M' + q.map(k => `${k.x * 100} ${k.y * 100}`).join('L') + 'Z';
  $('cropEdge').setAttribute('d', d); $('cropDim').setAttribute('d', 'M0 0H100V100H0Z' + d);
  handles.forEach((h, i) => { h.style.left = q[i].x * 100 + '%'; h.style.top = q[i].y * 100 + '%'; });
}
function loupe(k) {
  const l = $('loupe'), W = $('cropImg').clientWidth, H = $('cropImg').clientHeight, z = 2.5;
  l.hidden = false; l.style.left = k.x < .5 ? W - 118 + 'px' : '6px';
  l.style.backgroundSize = `${W * z}px ${H * z}px`;
  l.style.backgroundPosition = `${52 - k.x * W * z}px ${52 - k.y * H * z}px`;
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
const LOOKS = () => [['original', t('original')], ['clean', t('clean')], ['bw', t('bw')]];
const redo = (p, filter) => busy(t('wMake'), async () => { await render(p, filter, draft.kind); draft.changed = true; await stash(); drawEdit(); });
function drawEdit() {
  const d = draft, p = d.sides[d.at], names = KINDS[d.kind].sides;
  $('pageImg').src = p.url; $('pageImg').alt = names[d.at] ? t(names[d.at]) : t('page', d.at + 1);
  segment('look', LOOKS(), p.filter, f => redo(p, f));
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
function drawHome() {
  const list = Vault.docs;
  $('mineEmpty').hidden = Vault.locked || !!list.length;
  $('demo').hidden = !framed;
  const tile = (cls, ic, name, badge, act) => el('button', { className: 'tile ' + cls, onclick: act }, el('span', { className: 'headrow' }, icon(ic), ...(badge ? [say('em', badge)] : [])), say('b', name));
  $('tiles').replaceChildren(...(Vault.locked ? [tile('new', 'lock', t('unlock'), '', () => unlocked())] : [
    ...list.map(d => tile('k-' + d.kind, d.kind, d.name, d.expiry && daysLeft(d.expiry) <= 90 ? dateText(d.expiry) : '', () => openDoc(d))),
    tile('new', 'plus', t('add'), '', async () => { const k = await chooseKind(); if (k) begin(k, true); })]));
}
const pwField = (id, label, auto) => field(id, label, { type: 'password', autocomplete: auto, required: true });
/** Asks for the password until it is right. True when the documents are open. */
async function unlocked() {
  if (!Vault.locked) return true;
  let error = '';
  for (;;) {
    const a = dialog(say('h2', t('unlock')), ...(error ? [say('p', error, 'warn')] : []), pwField('pw', t('password'), 'current-password'), btn(t('open'), 'ok', 'main'), cancelBtn());
    $('pw').focus();
    if (!(await a)) return false;
    const pw = $('pw').value; $('dlgForm').replaceChildren();
    const r = await busy(t('wOpen'), () => Vault.unlock(pw).then(() => 'ok', e => { if (e.message === 'wrong') return 'wrong'; throw fail(t('eStore')); }));
    if (r === 'ok') { if (screen === 'home') drawHome(); return true; }
    if (!r) return false;
    error = t('wrong');
  }
}
async function newPassword(title, why) {
  let error = '';
  for (;;) {
    const a = await dialog(say('h2', title), say('p', why), say('p', t('forgetWarn'), 'warn'), ...(error ? [say('p', error, 'warn')] : []),
      pwField('pw', t('passwordNew'), 'new-password'), pwField('pw2', t('passwordAgain'), 'new-password'), btn(t('setIt'), 'ok', 'main'), cancelBtn(t('notNow')));
    if (!a) return null;
    const pw = $('pw').value, same = pw === $('pw2').value; $('dlgForm').replaceChildren();
    if (pw.length < 6) error = t('short'); else if (!same) error = t('mismatch'); else return pw;
  }
}
async function details(d) {
  const first = d.name || t(d.kind);
  for (;;) {
    const a = await dialog(say('h2', t('saveTitle')), field('dName', t('name'), { type: 'text', value: first, maxLength: 60, autocomplete: 'off', required: true }),
      field('dDate', t('expiry'), { type: 'date', value: d.expiry || '' }), btn(t('goSave'), 'ok', 'main'), cancelBtn());
    if (!a) return null;
    const name = $('dName').value.trim(), expiry = $('dDate').value;
    if (name) return { ...d, name, expiry };
    toast(t('eName'));
  }
}
const packed = sides => sides.map(p => p.id ? { id: p.id, w: p.ow, h: p.oh } : { blob: p.out, w: p.ow, h: p.oh });
/** Saves the draft. Returns the stored document, or nothing if the person stepped back. */
async function store2() {
  const d = await details(draft.doc || { kind: draft.kind });
  if (!d || !(await unlocked())) return;
  const saved = await busy(t('wSave'), () => Vault.save(d, packed(draft.sides)));
  if (!saved) return;
  draft.changed = false; stamp(); toast(t('saved'));
  if (!Vault.hasPassword && store.get('askedPw') !== '1') {
    store.set('askedPw', '1');
    const pw = await newPassword(t('protect'), t('protectWhy'));
    if (pw) await busy(t('wSave'), () => Vault.setPassword(pw));
    guard();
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
  const saved = await busy(t('wSave'), () => Vault.save(d, d.sides)); if (saved) { viewing.doc = saved; $('title').textContent = saved.name; drawDoc(); toast(t('saved')); }
};
$('docPhotos').onclick = () => { const v = viewing; viewing = null; draft = { kind: v.doc.kind, keep: true, doc: v.doc, sides: v.sides, at: 0, changed: false }; show('edit'); };
$('docDel').onclick = async () => {
  if (!(await confirm2(t('askDelete', viewing.doc.name), t('remove')))) return;
  await busy(t('wMake'), () => Vault.remove(viewing.doc.id)); closeDoc(); show('home');
};

// Locks after a minute in the background. Only documents with a password can be locked.
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (hiddenAt && Date.now() - hiddenAt > 60000 && Vault.hasPassword) lock();
});
function lock() {
  Vault.lock();
  if (screen === 'doc' || (screen === 'export' && out.from === 'doc')) { if ($('dlg').open) $('dlg').close(''); if ($('full').open) $('full').close(); out = null; closeDoc(); show('home'); }
  else if (screen === 'home') drawHome(); else if (screen === 'settings') drawSettings();
}
const guard = () => { if (native) native.secure(Vault.hasPassword); };   // hides the app in the recent-apps list

// ---------- Export ----------
function openExport(x) {
  const K = KINDS[x.kind], fits = K.real && x.sides.every(p => Math.abs(Math.max(p.ow, p.oh) / Math.min(p.ow, p.oh) / (K.real[0] / K.real[1]) - 1) < .02);
  out = { ...x, real: fits ? K.real : null, size: K.size === 'real' && !fits ? 'own' : K.size, own: 86, copies: 1, tone: 'original', format: 'pdf', cache: new Map() };
  $('own').value = out.own; $('mark').value = ''; $('fname').value = `${x.name}-${today()}`;
  show('export');
}
const sheets = () => layout(out.sides.map(p => ({ w: p.ow, h: p.oh })), out);
const canShare = () => !!native || (!framed && !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] })));
let drawing = 0;
async function drawExport() {
  segment('size', [...(out.real ? [['real', t('sizeReal')]] : []), ['quarter', t('sizeQuarter')], ['half', t('sizeHalf')], ['full', t('sizeFull')], ['own', t('sizeOwn')]], out.size, v => { out.size = v; drawExport(); });
  segment('tone', [['original', t('original')], ['bw', t('bw')]], out.tone, v => { out.tone = v; drawExport(); });
  segment('format', [['pdf', t('fPdf')], ['word', t('fWord')], ['photo', t('fPhoto')], ['sides', t('fSides')]], out.format, v => { out.format = v; drawExport(); });
  $('ownBox').hidden = out.size !== 'own'; $('copies').textContent = out.copies;
  $('fewer').disabled = out.copies < 2; $('moreC').disabled = out.copies > 11;
  $('xPrint').hidden = framed; $('xShare').hidden = !canShare(); $('xSave').classList.toggle('main', framed);
  $('xKeep').hidden = out.from !== 'edit' || out.saved;
  if (!ownOk()) return;
  const list = sheets(), n = ++drawing;
  $('sheetCount').textContent = t('sheets', list.length);
  const c = canvas(420, 594);
  await paintSheet(c, list[0]);
  if (n !== drawing || !out) return free(c);        // a newer drawing has started
  const v = $('preview'); v.width = 420; v.height = 594; v.getContext('2d').drawImage(c, 0, 0); free(c);
}
const ownOk = () => out.size !== 'own' || (out.own >= 20 && out.own <= 200);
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
  const x = c.getContext('2d'), k = c.width / 210, sides = out.sides;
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
  return sheets().map(s => ({ w: 210 * MM, h: 297 * MM, images: s.map(b => ({ jpeg: pics[b.side], key: b.side, pw: out.sides[b.side].ow, ph: out.sides[b.side].oh, x: b.x * MM, y: (297 - b.y - b.h) * MM, w: b.w * MM, h: b.h * MM })) }));
}
const cleanName = (s, d) => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').trim() || d;
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
async function build(format) {
  const name = cleanName($('fname').value, 'liyawili'), f = (b, end, type) => new File([b], name + end, { type });
  if (format === 'pdf') return [f(makePdf(await pagesForFile()), '.pdf', 'application/pdf')];
  if (format === 'word') return [f(makeDocx(await pagesForFile()), '.docx', DOCX)];
  const files = [];
  if (format === 'sides') for (const p of out.sides) files.push(await sideJpeg(p));
  else for (const s of sheets()) { const c = canvas(Math.round(210 / 25.4 * DPI), Math.round(297 / 25.4 * DPI)); await paintSheet(c, s); files.push(await jpeg(c, .88)); free(c); }
  return files.map((b, i) => f(b, files.length > 1 ? `-${i + 1}.jpg` : '.jpg', 'image/jpeg'));
}
let downloads = null;
if (framed && window.claude && window.claude.use) window.claude.use('downloads').then(d => { downloads = d; }).catch(() => {});
/** Gives files to the person. True when they were handed over. */
async function deliver(files, action) {
  if (native) { native.fresh(); for (const f of files) { await sendBytes(f); if (!native.add(f.name, f.type)) throw new Error('space'); } native.run(action); return true; }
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
  const urls = [], pics = [];
  for (const p of out.sides) { const u = URL.createObjectURL(await sideJpeg(p)); urls.push(u); pics.push(u); }
  $('paper').replaceChildren(...sheets().map(s => el('div', {}, ...s.map(b => { const m = el('img', { src: pics[b.side], alt: '' }); Object.assign(m.style, { left: b.x + 'mm', top: b.y + 'mm', width: b.w + 'mm', height: b.h + 'mm' }); return m; }))));
  await Promise.all([...$('paper').querySelectorAll('img')].map(m => m.decode()));
  window.print();
  setTimeout(() => { $('paper').replaceChildren(); urls.forEach(u => URL.revokeObjectURL(u)); }, 60000);
  return true;
}
async function send(action) {
  if (!ownOk()) return toast(t('eWidth'));
  const ok = await busy(t('wMake'), async () => action === 'print' ? native ? deliver(await build('pdf'), 'print') : printHere() : deliver(await build(out.format), action));
  if (!ok || !out) return;
  if (action === 'save' && !native) { stamp(); toast(t('ready')); }
  if (out.from === 'edit' && !out.saved && !out.asked) {
    out.asked = true;
    if (await dialog(say('h2', t('askSave')), btn(t('yesSave'), 'yes', 'main'), cancelBtn(t('notNow'))) === 'yes') keepFromExport();
  }
}
async function keepFromExport() { if (await store2()) { out.saved = true; if (screen === 'export') drawExport(); } }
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
  segment('target', [['500', '500 KB'], ['1000', '1 MB'], ['2000', '2 MB'], ['other', t('sizeOwn')]], target, v => { target = v; store.set('target', v); drawPdf(); });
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
function drawSettings() {
  segment('langs', LANGS, lang, setLang);
  const on = Vault.hasPassword;
  $('pwState').textContent = t(on ? 'pwOn' : 'pwOff'); $('sSet').textContent = t(on ? 'change' : 'setIt');
  $('sLock').hidden = !on || Vault.locked; $('sOff').hidden = !on;
  $('privacyText').textContent = t('privacyText');
}
$('sSet').onclick = async () => {
  if (!(await unlocked())) return;
  const pw = await newPassword(t(Vault.hasPassword ? 'change' : 'protect'), t('protectWhy'));
  if (pw && await busy(t('wSave'), () => Vault.setPassword(pw).then(() => 1))) { stamp(); toast(t('saved')); }
  guard(); drawSettings();
};
$('sOff').onclick = async () => {
  // Asks again even when open, so that a borrowed phone can't be stripped of its password.
  Vault.lock();
  if (await unlocked() && await busy(t('wSave'), () => Vault.setPassword(null).then(() => 1))) toast(t('removed'));
  guard(); drawSettings();
};
$('sLock').onclick = () => { lock(); show('home'); };
$('sBackup').onclick = async () => {
  if (!(await unlocked())) return;
  if (!Vault.docs.length) return toast(t('nothing'));
  const pw = await newPassword(t('backupPw'), t('backupWhy'));
  if (pw) busy(t('wSave'), async () => deliver([new File([await Vault.backup(pw)], `liyawili-backup-${today()}.${framed ? 'zip' : 'liyawili'}`, { type: 'application/octet-stream' })], 'save'));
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
const draw = { home: drawHome, edit: drawEdit, doc: drawDoc, export: drawExport, pdf: drawPdf, settings: drawSettings };
$('toSettings').onclick = () => show('settings');
$('toQuick').onclick = async () => { const k = await chooseKind(); if (k) { store.set('lastKind', k); begin(k, false); } };
$('toScan').onclick = () => { store.set('lastKind', 'paper'); begin('paper', false); };
$('toPdf').onclick = () => { pdfOut = null; show('pdf'); };
if (!framed && !native && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  document.head.append(el('link', { rel: 'manifest', href: 'manifest.webmanifest' }));
  navigator.serviceWorker.register('sw.js').catch(console.error);
}
(async () => {
  const code = store.get('lang', '');
  applyLang(code || 'si');
  try { await Vault.init(); } catch (e) { console.error(e); toast(t('eStore')); }
  guard();
  if (code) { setLang(code); show('home'); return recover(); }
  $('introLangs').replaceChildren(...LANGS.map(([c, name]) => el('button', { textContent: name, lang: c, onclick: () => { setLang(c); show('home'); } })));
  show('intro');
})();
}
