'use strict';
// Joins, splits and signs PDFs. The pages stay real pages (pdf-lib copies them), so their text is not lost.
{
Object.assign(TEXT, {
  joinT: ['PDF එකතු / වෙන් කිරීම', 'PDF இணைக்க / பிரிக்க', 'Join or split PDFs'],
  joinHow: ['PDF හෝ photo කීපයක් දාන්න. ඊට පස්සේ පිටු මාරු කරන්න, කරකවන්න, මකන්න, වෙන් කරන්න.', 'PDF அல்லது photo சேர்க்கவும். பின் பக்கங்களை நகர்த்த, சுழற்ற, நீக்க, பிரிக்கலாம்.', 'Add PDFs or photos. Then move, turn, delete or take out pages.'],
  addFiles: ['+ PDF / photo දාන්න', '+ PDF / photo சேர்', '+ Add PDFs or photos'],
  left: ['← ඉස්සරහට', '← முன்னே', '← Earlier'], right: ['පස්සට →', 'பின்னே →', 'Later →'],
  picked: ['තෝරපු පිටු: {0}', 'தேர்ந்த பக்கங்கள்: {0}', 'Pages chosen: {0}'],
  tapPages: ['පිටුවක් ඔබලා තෝරන්න.', 'பக்கத்தைத் தொட்டுத் தேர்வு செய்யவும்.', 'Tap a page to choose it.'],
  saveAll: ['ඔක්කොම එක PDF එකකට ({0})', 'அனைத்தும் ஒரே PDF ({0})', 'All in one PDF ({0})'],
  savePicked: ['තෝරපු පිටු විතරක් ({0})', 'தேர்ந்த பக்கங்கள் மட்டும் ({0})', 'Only the chosen pages ({0})'],
  signPage: ['මේ පිටුවට අත්සන දාන්න', 'இப்பக்கத்தில் கையொப்பம்', 'Sign this page'],
  signT: ['අත්සන', 'கையொப்பம்', 'Signature'],
  signDraw: ['ඇඟිල්ලෙන් මෙතන අත්සන් කරන්න', 'விரலால் இங்கே கையொப்பமிடவும்', 'Sign here with your finger'],
  signAgain: ['ආපහු', 'மீண்டும்', 'Again'],
  signKeep: ['ඊළඟ වතාවටත් තියාගන්න (encrypt කරලා)', 'அடுத்த முறைக்கும் வைக்க (encrypt செய்து)', 'Keep it for next time (encrypted)'],
  signNew: ['අලුත් අත්සනක්', 'புதிய கையொப்பம்', 'New signature'],
  signDrop: ['Save කරපු අත්සන මකන්න', 'சேமித்த கையொப்பத்தை நீக்கு', 'Delete the saved signature'],
  signHow: ['අත්සන ඕන තැනට අදින්න.', 'கையொப்பத்தை வேண்டிய இடத்துக்கு இழுக்கவும்.', 'Drag the signature to its place.'],
  signSize: ['අත්සනේ size එක', 'கையொப்பத்தின் அளவு', 'Size of the signature'],
  signPut: ['මෙතනට දාන්න', 'இங்கே வை', 'Put it here'],
  signNote: ['මේක අත්සනේ පින්තූරයක් විතරයි. සමහර තැන් මුද්‍රිත කොළේක අත්සනක් හෝ digital signature certificate එකක් ඉල්ලනවා.', 'இது கையொப்பத்தின் படம் மட்டுமே. சில இடங்களில் தாளில் கையொப்பம் அல்லது digital signature certificate கேட்பார்கள்.', 'This is only a picture of your signature. Some places ask for one on paper, or for a digital signature certificate.'],
  signWhich: ['අත්සන් කරන්න ඕන PDF එක තෝරලා, පිටුව ඔබන්න.', 'கையொப்பமிட வேண்டிய PDF ஐத் தேர்ந்து, பக்கத்தைத் தொடவும்.', 'Choose the PDF to sign, then tap the page.'],
  signNone: ['මුලින් අත්සන් කරන්න.', 'முதலில் கையொப்பமிடவும்.', 'Sign first.'],
  signed: ['අත්සන දැම්මා.', 'கையொப்பம் வைக்கப்பட்டது.', 'Signed.']
});
const { $, el, say, btn, cancelBtn, dialog, busy, toast, stamp, fail, canvas, free, jpeg, image, decode, bytes, deliver, canShare, showTool, pickFiles, script, openPdf, drawPage, redraw, cleanName, today, unlocked, record, keepRecord } = App;

// ----- Signature -----
/** Lets the person draw a signature. Resolves to {blob, w, h} (a see-through PNG) or null. */
async function drawSignature() {
  const c = canvas(900, 420), x = c.getContext('2d', { willReadFrequently: true });
  let last = null, mid = null, box = null;
  const clear = () => { x.clearRect(0, 0, 900, 420); box = null; };
  Object.assign(x, { lineCap: 'round', lineJoin: 'round', strokeStyle: '#14235a', lineWidth: 7 });
  const at = e => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 900, y: (e.clientY - r.top) / r.height * 420 }; };
  const grow = p => { box = box ? [Math.min(box[0], p.x), Math.min(box[1], p.y), Math.max(box[2], p.x), Math.max(box[3], p.y)] : [p.x, p.y, p.x, p.y]; };
  c.style.cssText = 'width:100%;background:#fff;border:2px dashed var(--line);border-radius:12px;touch-action:none';
  c.onpointerdown = e => { e.preventDefault(); c.setPointerCapture(e.pointerId); last = mid = at(e); grow(last); x.beginPath(); x.moveTo(last.x, last.y); x.lineTo(last.x + .1, last.y); x.stroke(); };
  c.onpointermove = e => {
    if (!last) return;
    const p = at(e), m = { x: (p.x + last.x) / 2, y: (p.y + last.y) / 2 };       // curves through the midpoints look like ink
    x.beginPath(); x.moveTo(mid.x, mid.y); x.quadraticCurveTo(last.x, last.y, m.x, m.y); x.stroke(); last = p; mid = m; grow(p);
  };
  c.onpointerup = c.onpointercancel = () => { last = null; };
  const keep = el('input', { type: 'checkbox', checked: true });
  for (;;) {
    const a = await dialog(say('h2', t('signT')), say('p', t('signDraw')), c, el('button', { type: 'button', textContent: t('signAgain'), onclick: clear }), el('label', { className: 'check' }, keep, say('span', t('signKeep'))), btn(t('next'), 'ok', 'main'), cancelBtn());
    if (!a) { free(c); return null; }
    if (box) break;
    toast(t('signNone'));
  }
  const X = Math.max(0, box[0] - 8 | 0), Y = Math.max(0, box[1] - 8 | 0), w = Math.min(900 - X, box[2] - X + 9 | 0), h = Math.min(420 - Y, box[3] - Y + 9 | 0), o = canvas(w, h);
  o.getContext('2d').drawImage(c, -X, -Y);
  const blob = await new Promise(ok => o.toBlob(ok, 'image/png'));
  free(c); free(o);
  if (keep.checked && await unlocked()) await busy(t('wSave'), () => keepRecord('sign', { w, h }, blob, w, h));
  return { blob, w, h };
}
/** The saved signature if there is one, else a new one. */
async function signature() {
  if (Vault.locked && !(await unlocked())) return drawSignature();
  const r = record('sign');
  if (!r || !r.sides.length) return drawSignature();
  return busy(t('wOpen'), async () => ({ blob: await Vault.side(r.sides[0].id), w: r.sides[0].w, h: r.sides[0].h }));
}
Tools.signature = signature;

// ----- Pages -----
let files = [], pages = [], placing = null, title = 'joinT';
const chosen = () => pages.filter(p => p.on);
function forgetAll() { pages.forEach(p => URL.revokeObjectURL(p.thumb)); files = []; pages = []; placing = null; }
const small = (doc, n) => { const c = canvas(1, 1); return drawPage(doc, n, 22, c).then(() => jpeg(c, .7)).finally(() => free(c)); };
async function addFiles(list) {
  if (!list.length) return;
  await busy(t('wOpen'), async () => {
    await script('vendor/pdf-lib.min.js');
    for (const f of list) {
      let data;
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) data = f;
      else data = await decode(f, 2400, async c => {          // a photo becomes one page, A4 at most
        const k = Math.min(595 / Math.min(c.width, c.height), 842 / Math.max(c.width, c.height)), w = c.width * k, h = c.height * k;
        return makePdf([{ w, h, images: [{ jpeg: await bytes(await jpeg(c, .85)), pw: c.width, ph: c.height, x: 0, y: 0, w, h }] }]);
      });
      const view = await openPdf(data), i = files.push({ data, name: f.name }) - 1;
      try { for (let n = 1; n <= view.numPages; n++) { $('busyText').textContent = t('wPage', n, view.numPages); pages.push({ f: i, n, turn: 0, sign: [], on: false, thumb: URL.createObjectURL(await small(view, n)) }); } }
      finally { view.destroy(); }
    }
  });
  redraw();
}
function move(step) {
  const list = step < 0 ? pages.slice() : pages.slice().reverse();
  for (const p of list) if (p.on) { const i = pages.indexOf(p), j = i + step; if (j >= 0 && j < pages.length && !pages[j].on) { pages[i] = pages[j]; pages[j] = p; } }
  redraw();
}
function draw(box) {
  if (placing) return drawPlacing(box);
  const sel = chosen(), tap = p => () => { p.on = !p.on; if (title === 'signT' && p.on) { pages.forEach(q => { q.on = q === p; }); return startPlacing(p); } redraw(); };
  box.append(say('p', t(title === 'signT' ? 'signWhich' : 'joinHow')), el('button', { className: pages.length ? '' : 'main', textContent: title === 'signT' && !pages.length ? t('pickPdf') : t('addFiles'), onclick: () => pickFiles(title === 'signT' ? 'application/pdf' : 'application/pdf,image/*', true).then(addFiles) }));
  if (title === 'signT' && !pages.length) {
    box.append(say('p', t('signNote'), 'note'));
    if (!Vault.locked && record('sign')) box.append(el('button', { textContent: t('signNew'), onclick: () => drawSignature().then(redraw) }), el('button', { className: 'bad', textContent: t('signDrop'), onclick: () => busy(t('wMake'), () => Vault.remove(record('sign').id)).then(redraw) }));
  }
  if (!pages.length) return;
  box.append(el('div', { className: 'pages' }, ...pages.map((p, i) => {
    const im = el('img', { src: p.thumb, alt: '', loading: 'lazy' }); if (p.turn) im.style.transform = `rotate(${p.turn}deg) scale(${p.turn % 180 ? .72 : 1})`;
    const b = el('button', { onclick: tap(p) }, im, say('span', `${i + 1}${p.sign.length ? ' ✍' : ''}`)); b.setAttribute('aria-pressed', p.on); b.setAttribute('aria-label', t('page', i + 1));
    return b;
  })));
  if (title === 'joinT') {
    box.append(say('p', sel.length ? t('picked', sel.length) : t('tapPages'), 'mid soft'));
    if (sel.length) box.append(
      el('div', { className: 'row' }, el('button', { textContent: t('left'), onclick: () => move(-1) }), el('button', { textContent: t('right'), onclick: () => move(1) })),
      el('div', { className: 'row' }, el('button', { textContent: t('turn'), onclick: () => { sel.forEach(p => { p.turn = (p.turn + 90) % 360; }); redraw(); } }), el('button', { className: 'bad', textContent: t('remove'), onclick: () => { sel.forEach(p => URL.revokeObjectURL(p.thumb)); pages = pages.filter(p => !p.on); redraw(); } }),
        ...(sel.length === 1 ? [el('button', { textContent: t('h_sign'), onclick: () => startPlacing(sel[0]) })] : [])));
  }
  const give = (list, label, main) => el('div', { className: 'stack' }, say('b', t(label, list.length)), el('div', { className: 'row' }, ...(canShare() ? [el('button', { textContent: t('share'), onclick: () => finish(list, 'share') })] : []), el('button', { className: main ? 'main' : '', textContent: t('toPhone'), onclick: () => finish(list, 'save') })));
  if (sel.length && sel.length < pages.length && title === 'joinT') box.append(give(sel, 'savePicked', false));
  box.append(give(pages, 'saveAll', true));
}
async function finish(list, action) {
  const ok = await busy(t('wMake'), async () => {
    const { PDFDocument, degrees } = PDFLib, out = await PDFDocument.create(), put = new Map(), inks = new Map();
    for (const i of new Set(list.map(p => p.f))) {
      const src = await PDFDocument.load(await bytes(files[i].data), { updateMetadata: false }).catch(() => { throw fail(t('ePdf')); }), mine = list.filter(p => p.f === i);
      (await out.copyPages(src, mine.map(p => p.n - 1))).forEach((page, k) => put.set(mine[k], page));
    }
    for (const p of list) {
      const page = out.addPage(put.get(p));
      for (const s of p.sign) {
        if (!inks.has(s.blob)) inks.set(s.blob, await out.embedPng(await bytes(s.blob)));
        ink(page, inks.get(s.blob), s, degrees);
      }
      if (p.turn) page.setRotation(degrees((page.getRotation().angle + p.turn) % 360));
    }
    const name = cleanName(files[list[0].f].name.replace(/\.\w+$/, ''), 'liyawili') + (title === 'signT' ? '-signed' : `-${today()}`) + '.pdf';
    return deliver([new File([await out.save()], name, { type: 'application/pdf' })], action);
  });
  if (ok && action === 'save' && !App.native) { stamp(); toast(t('ready')); }
}
/** Draws a signature where it was put on the page as seen, whichever way the page is stored. s: x, y, w, h as parts of the page seen. */
function ink(page, png, s, degrees) {
  const R = ((page.getRotation().angle % 360) + 360) % 360, b = page.getCropBox(), v = s.y + s.h, u = s.x;       // its lower left corner
  const [x, y] = R === 90 ? [v, u] : R === 180 ? [1 - u, v] : R === 270 ? [1 - v, 1 - u] : [u, 1 - v], side = R % 180;
  page.drawImage(png, { x: b.x + x * b.width, y: b.y + y * b.height, width: s.w * (side ? b.height : b.width), height: s.h * (side ? b.width : b.height), rotate: degrees(R) });
}

// ----- Putting a signature on a page -----
async function startPlacing(p) {
  const s = await signature();
  if (!s) return redraw();
  const c = canvas(1, 1);
  const ok = await busy(t('wOpen'), async () => { const v = await openPdf(files[p.f].data); try { await drawPage(v, p.n, 90, c); } finally { v.destroy(); } return true; });
  if (!ok) return redraw();
  const url = URL.createObjectURL(s.blob), w = .3;
  placing = { p, s, c, url, x: .55, y: .75, w, ratio: s.h / s.w * c.width / c.height };
  redraw();
}
function drawPlacing(box) {
  const q = placing, img = el('img', { src: q.url, alt: t('signT') }), pan = el('div', { className: 'pan' }, q.c, img), size = el('input', { type: 'range', min: 8, max: 80, value: q.w * 100 });
  q.c.style.cssText = 'max-height:58vh;width:auto';
  size.setAttribute('aria-label', t('signSize'));
  const lay = () => { const h = q.w * q.ratio; q.x = Math.min(1 - q.w, Math.max(0, q.x)); q.y = Math.min(Math.max(0, 1 - h), Math.max(0, q.y)); img.style.cssText = `position:absolute;left:${q.x * 100}%;top:${q.y * 100}%;width:${q.w * 100}%;outline:2px dashed #d9412c;touch-action:none`; };
  let grab = null;
  pan.onpointerdown = e => { e.preventDefault(); pan.setPointerCapture(e.pointerId); grab = { x: e.clientX, y: e.clientY, X: q.x, Y: q.y }; };
  pan.onpointermove = e => { if (!grab) return; const r = pan.getBoundingClientRect(); q.x = grab.X + (e.clientX - grab.x) / r.width; q.y = grab.Y + (e.clientY - grab.y) / r.height; lay(); };
  pan.onpointerup = pan.onpointercancel = () => { grab = null; };
  size.oninput = () => { q.w = size.value / 100; lay(); };
  lay();
  box.append(say('p', t('signHow'), 'mid'), pan, el('label', {}, say('span', t('signSize')), size), el('button', { className: 'main', textContent: t('signPut'), onclick: done }));
}
async function done() {
  const { p, s, c, x, y, w, ratio } = placing;
  p.sign.push({ blob: s.blob, x, y, w, h: w * ratio });
  await image(s.blob, i => c.getContext('2d').drawImage(i, x * c.width, y * c.height, w * c.width, w * ratio * c.height));
  const k = Math.min(1, 260 / Math.max(c.width, c.height)), o = canvas(c.width * k, c.height * k);
  o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); URL.revokeObjectURL(p.thumb); p.thumb = URL.createObjectURL(await jpeg(o, .75)); free(o);
  p.on = false; endPlacing(); toast(t('signed')); redraw();
}
function endPlacing() { if (placing) { URL.revokeObjectURL(placing.url); free(placing.c); } placing = null; }
const open = name => () => { forgetAll(); title = name; showTool({ title: name, secret: true, draw, back() { if (!placing) return false; placing.p.on = false; endPlacing(); redraw(); return true; }, leave() { endPlacing(); forgetAll(); } }); };
Tools.join = open('joinT');
Tools.sign = open('signT');
}
