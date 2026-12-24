'use strict';
// Application photos: cut to the size asked for, printed several to a sheet, or saved under a file-size limit.
{
Object.assign(TEXT, {
  phT: ['Application photo', 'விண்ணப்ப photo', 'Application photo'],
  phHow: ['මූණ ඉස්සරහට පේන, පිටිපස්ස සුදු හෝ ලා පාට photo එකක් ගන්න.', 'முகம் நேராகவும், பின்னணி வெள்ளை அல்லது வெளிர் நிறமாகவும் உள்ள photo ஒன்றை எடுக்கவும்.', 'Use a photo facing the camera, in front of a white or pale wall.'],
  phNote: ['Passport සහ NIC අයදුම්පත් වලට මේක ගන්න බෑ. ඒවාට photo එක ගන්න ඕන දෙපාර්තමේන්තුවේ ලියාපදිංචි studio එකකින්.', 'கடவுச்சீட்டு, அடையாள அட்டை விண்ணப்பங்களுக்கு இது பயன்படாது. அவற்றுக்குத் திணைக்களத்தில் பதிவு செய்த studio இல் எடுக்க வேண்டும்.', 'Not for passport or NIC applications: those need a photo from a studio registered with the department.'],
  phSize: ['Photo එකේ size එක (mm)', 'Photo அளவு (mm)', 'Photo size (mm)'],
  phFit: ['Photo එක ඇදලා, මූණ රවුමට ගන්න.', 'Photo ஐ இழுத்து, முகத்தை வட்டத்துக்குள் கொண்டு வாருங்கள்.', 'Drag the photo so the face fills the oval.'],
  phZoom: ['ලොකු / පොඩි', 'பெரிது / சிறிது', 'Zoom'],
  phPrint: ['Print කරන්න (කීපයක්)', 'Print செய்ய (பல)', 'Print several'],
  phFile: ['Online form එකට file එකක්', 'Online form க்கு file', 'A file for an online form'],
  phMax: ['උපරිම KB ගාණ', 'அதிகபட்ச KB', 'Largest size in KB'],
  phDone: ['{0} × {1} px, {2}', '{0} × {1} px, {2}', '{0} × {1} px, {2}'],
  phSmall: ['Photo එකේ quality එක අඩුයි. ලොකු photo එකක් ගන්න.', 'Photo தரம் குறைவு. பெரிய photo பயன்படுத்தவும்.', 'This photo is small, so the print may look soft.'],
  phOther: ['වෙන photo එකක්', 'வேறு photo', 'Another photo']
});
const { $, el, say, field, btn, cancelBtn, dialog, busy, toast, stamp, canvas, free, jpeg, decode, deliver, openExport, asSide, showTool, pickFiles, segment, store, redraw, sizeText, today, lite } = App;
const SIZES = [[35, 45], [38, 50], [51, 51], [25, 30]];
let pic = null, size = SIZES[0], at = { x: 0, y: 0, z: 1 };      // x, y: middle of the cut, as parts of the photo; z: zoom
const dropPic = () => { if (pic) free(pic); pic = null; };
async function take(files) {
  if (!files.length) return;
  const c = await busy(t('wLook'), () => decode(files[0], lite ? 1800 : 2400, c => { const o = canvas(c.width, c.height); o.getContext('2d').drawImage(c, 0, 0); return o; }));
  if (!c) return;
  dropPic(); pic = c; at = { x: .5, y: .45, z: 1 }; redraw();
}
/** The cut, in pixels of the photo. */
function cut() {
  const r = size[0] / size[1], full = Math.min(pic.width, pic.height * r), w = full / at.z, h = w / r;
  at.x = Math.min(1 - w / 2 / pic.width, Math.max(w / 2 / pic.width, at.x)); at.y = Math.min(1 - h / 2 / pic.height, Math.max(h / 2 / pic.height, at.y));
  return { x: at.x * pic.width - w / 2, y: at.y * pic.height - h / 2, w, h };
}
function paint(c) { const k = cut(), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(pic, k.x, k.y, k.w, k.h, 0, 0, c.width, c.height); }
const make = async (w, edge) => { const c = canvas(w, Math.round(w * size[1] / size[0])); paint(c); if (edge) { const x = c.getContext('2d'); x.strokeStyle = '#b9b9b9'; x.lineWidth = 2; x.strokeRect(1, 1, c.width - 2, c.height - 2); } return c; };
function draw(box) {
  if (!pic) {
    box.append(say('p', t('phHow')), el('button', { className: 'main', textContent: t('camera'), onclick: () => { const i = $('inCam'), old = i.onchange; i.onchange = e => { i.onchange = old; const f = [...e.target.files]; e.target.value = ''; take(f); }; i.click(); } }),
      el('button', { textContent: t('gallery'), onclick: () => pickFiles('image/*').then(take) }), say('p', t('phNote'), 'warn'));
    return;
  }
  const c = canvas(420, Math.round(420 * size[1] / size[0])), pan = el('div', { className: 'pan' }, c, el('i', { className: 'face' })), zoom = el('input', { type: 'range', min: 1, max: 4, step: .02, value: at.z }), seg = el('div', { className: 'seg wrap' });
  c.style.maxHeight = '42vh'; zoom.setAttribute('aria-label', t('phZoom'));
  const pts = new Map(); let gap = 0;
  pan.onpointerdown = e => { e.preventDefault(); pan.setPointerCapture(e.pointerId); pts.set(e.pointerId, e); gap = 0; };
  pan.onpointermove = e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const r = pan.getBoundingClientRect(), k = cut(), many = pts.size;
    at.x -= (e.clientX - p.clientX) / r.width * k.w / pic.width / many; at.y -= (e.clientY - p.clientY) / r.height * k.h / pic.height / many; pts.set(e.pointerId, e);
    if (many === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (gap) { at.z = Math.min(4, Math.max(1, at.z * d / gap)); zoom.value = at.z; } gap = d; }
    paint(c);
  };
  pan.onpointerup = pan.onpointercancel = e => { pts.delete(e.pointerId); gap = 0; };
  zoom.oninput = () => { at.z = +zoom.value; paint(c); };
  const own = !SIZES.includes(size);
  segment(seg, [...SIZES.map((s, i) => [i, s.join(' × ')]), ['own', own ? size.join(' × ') : t('sizeOwn')]], own ? 'own' : SIZES.indexOf(size), async v => {
    if (v !== 'own') { size = SIZES[v]; return redraw(); }
    if (!(await dialog(say('h2', t('phSize')), field('fw', t('width'), { type: 'number', min: 20, max: 100, required: true, value: size[0] }), field('fh', t('height'), { type: 'number', min: 20, max: 130, required: true, value: size[1] }), btn(t('setSize'), 'ok', 'main'), cancelBtn()))) return;
    size = [+$('fw').value, +$('fh').value]; redraw();
  });
  paint(c);
  box.append(say('p', t('phFit'), 'mid'), pan, el('label', {}, say('span', t('phZoom')), zoom), say('h2', t('phSize')), seg,
    el('button', { className: 'main', textContent: t('phPrint'), onclick: print }), el('button', { textContent: t('phFile'), onclick: file }), el('button', { className: 'plain', textContent: t('phOther'), onclick: () => { dropPic(); redraw(); } }), say('p', t('phNote'), 'note'));
}
async function print() {
  const w = Math.min(Math.round(size[0] / 25.4 * 600), Math.round(cut().w)), side = await busy(t('wMake'), async () => { const c = await make(Math.max(w, 300), true), b = await jpeg(c, .93), s = asSide(b, c.width, c.height); free(c); return s; });
  if (!side) return;
  if (w < size[0] / 25.4 * 200) toast(t('phSmall'));
  // The layout takes a real size as [longer, shorter].
  openExport({ kind: 'other', sides: [side], name: t('phT'), from: 'tool', real: [Math.max(...size), Math.min(...size)], size: 'real', copies: 8, max: 40, gap: 3, noMark: true });
}
async function file() {
  if (!(await dialog(say('h2', t('phFile')), field('fk', t('phMax'), { type: 'number', inputMode: 'numeric', min: 10, max: 5000, required: true, value: store.get('photoKb', 200) }), btn(t('toPhone'), 'ok', 'main'), cancelBtn()))) return;
  const limit = +$('fk').value * 1000; store.set('photoKb', $('fk').value);
  const ok = await busy(t('wMake'), async () => {
    // Quality first, then fewer pixels, until it fits.
    for (let w = Math.min(826, Math.max(300, Math.round(cut().w))); ; w = Math.round(w * .8)) {
      const c = await make(w);
      for (const q of [.95, .88, .8, .7]) {
        const b = await jpeg(c, q);
        if (b.size <= limit || (w < 150 && q === .7)) { const s = t('phDone', c.width, c.height, sizeText(b.size)); free(c); return await deliver([new File([b], `photo-${today()}.jpg`, { type: 'image/jpeg' })], 'save') && s; }
      }
      free(c);
    }
  });
  if (ok) { if (!App.native) stamp(); toast(ok); }
}
Tools.photo = () => { at = { x: .5, y: .45, z: 1 }; showTool({ title: 'phT', draw, back() { if (!pic) return false; dropPic(); redraw(); return true; }, leave: dropPic }); };
}
