'use strict';
// Letters, a CV and shop bills. Each becomes a list of lines, which is drawn on pages (PDF, photo, print) or written as Word text.
{
Object.assign(TEXT, {
  ltT: ['ලියුම් ලියන්න', 'கடிதம் எழுத', 'Write a letter'], cvT: ['CV එකක් හදන්න', 'CV உருவாக்க', 'Make a CV'], blT: ['බිලක් හදන්න', 'பில் உருவாக்க', 'Make a bill'],
  ltWhich: ['මොන ලියුමද?', 'எந்தக் கடிதம்?', 'Which letter?'], ltLang: ['ලියුමේ භාෂාව', 'கடிதத்தின் மொழி', 'Language of the letter'],
  myName: ['ඔයාගේ නම', 'உங்கள் பெயர்', 'Your name'], myAddress: ['ඔයාගේ ලිපිනය', 'உங்கள் முகவரி', 'Your address'], myPhone: ['දුරකථන අංකය', 'தொலைபேசி எண்', 'Phone number'],
  ltTo: ['කාටද? (තනතුර, ආයතනය, ලිපිනය)', 'யாருக்கு? (பதவி, நிறுவனம், முகவரி)', 'To whom? (title, organisation, address)'], ltDate: ['දිනය', 'தேதி', 'Date'],
  ltBody: ['ලියුම (ඕන දෙයක් වෙනස් කරන්න)', 'கடிதம் (தேவையானதை மாற்றவும்)', 'The letter (change anything you like)'],
  ltFrom: ['දින සිට', 'இருந்து', 'From'], ltUntil: ['දක්වා', 'வரை', 'Until'], ltWhy: ['හේතුව / විස්තරය', 'காரணம் / விவரம்', 'Reason or details'], ltWhat: ['තනතුර', 'பதவி', 'Position'], ltChild: ['ළමයාගේ නම සහ පන්තිය', 'பிள்ளையின் பெயர், வகுப்பு', 'Child\'s name and class'],
  ltSign: ['Save කරපු අත්සන දාන්න', 'சேமித்த கையொப்பத்தைச் சேர்', 'Add my saved signature'],
  see: ['බලන්න, print, PDF', 'பார்க்க, print, PDF', 'View, print, PDF'], word: ['Word (වෙනස් කරන්න පුළුවන්)', 'Word (மாற்றக்கூடியது)', 'Word (can be edited)'],
  fillDots: ['හිස් තැන් වලට "....." දැම්මා. ඒවා පුරවන්න.', 'வெற்றிடங்களில் "....." உள்ளது. நிரப்பவும்.', 'Blanks are shown as "....."; fill them in.'],
  cvHow: ['එක line එකක එක දෙයක් ලියන්න. විස්තර ෆෝන් එකේ encrypt කරලා තියාගන්නවා.', 'ஒரு வரியில் ஒரு விடயம் எழுதவும். விவரங்கள் phone இல் encrypt செய்து வைக்கப்படும்.', 'Write one thing per line. Your details are kept on the phone, encrypted.'],
  cvName: ['සම්පූර්ණ නම', 'முழுப் பெயர்', 'Full name'], cvMail: ['Email', 'Email', 'Email'], cvAbout: ['ඔයා ගැන කෙටියෙන්', 'உங்களைப் பற்றி சுருக்கமாக', 'About you, in short'],
  cvStudy: ['අධ්‍යාපනය', 'கல்வி', 'Education'], cvWork: ['රැකියා පළපුරුද්ද', 'பணி அனுபவம்', 'Work experience'], cvSkill: ['හැකියාවන්', 'திறன்கள்', 'Skills'], cvTongue: ['භාෂා', 'மொழிகள்', 'Languages'], cvRef: ['Referees (නම, තනතුර, දුරකථනය)', 'Referees (பெயர், பதவி, தொலைபேசி)', 'Referees (name, position, phone)'],
  blShop: ['කඩේ නම', 'கடையின் பெயர்', 'Shop name'], blInfo: ['ලිපිනය / දුරකථනය', 'முகவரி / தொலைபேசி', 'Address or phone'], blFor: ['පාරිභෝගිකයා (ඕන නම්)', 'வாடிக்கையாளர் (விரும்பினால்)', 'Customer (optional)'], blNo: ['බිල් අංකය', 'பில் எண்', 'Bill no.'],
  blItem: ['බඩුව', 'பொருள்', 'Item'], blQty: ['ගාණ', 'அளவு', 'Qty'], blPrice: ['එකක මිල', 'ஒன்றின் விலை', 'Unit price'], blSum: ['මුදල', 'தொகை', 'Amount'], blMore: ['+ තව බඩුවක්', '+ மேலும் பொருள்', '+ Another item'],
  blOff: ['අඩු කරන මුදල', 'தள்ளுபடி', 'Discount'], blAll: ['මුළු මුදල', 'மொத்தம்', 'Total'], blThanks: ['ස්තුතියි!', 'நன்றி!', 'Thank you!'], blSend: ['යවන්න (WhatsApp වගේ)', 'அனுப்பு (WhatsApp போன்று)', 'Send (WhatsApp and others)'], blEmpty: ['බඩුවක් සහ මිලක් දාන්න.', 'பொருளும் விலையும் கொடுக்கவும்.', 'Enter an item and a price.'], blNew: ['අලුත් බිලක්', 'புதிய பில்', 'New bill']
});
const { $, el, say, field, busy, toast, canvas, free, jpeg, image, deliver, canShare, openExport, asSide, showTool, segment, store, redraw, today, unlocked, record, keepRecord, cleanName, native, stamp } = App;

// ----- From lines to pages -----
// A line: {text, size (points), bold, align, gap (points above), indent} or {cells: [[text, width part, align]…], bold, rule} or {picture, w (points)}.
const FACE = 'system-ui,"Noto Sans Sinhala","Noto Sans Tamil",sans-serif', DOTS = 150;
function wrap(x, text, width) {
  const rows = [];
  for (const part of String(text).split('\n')) {
    let row = '';
    for (const word of part.split(/(?<=\s)/)) {
      if (x.measureText(row + word.trimEnd()).width <= width || !row) { row += word; continue; }
      rows.push(row.trimEnd()); row = word;
    }
    while (x.measureText(row).width > width && row.length > 1) {     // one word longer than the line
      let n = row.length; while (n > 1 && x.measureText(row.slice(0, n)).width > width) n--;
      rows.push(row.slice(0, n)); row = row.slice(n);
    }
    rows.push(row.trimEnd());
  }
  return rows;
}
/** Draws the lines on A4 pages, or on one page as tall as they need. Returns [{out, ow, oh…}] for the export screen. */
async function pagesOf(lines, { w = 595, h = 842, edge = 57, tall = false } = {}) {
  const k = DOTS / 72, sides = []; let c = null, x = null, y = 0;
  const probe = canvas(1, 1).getContext('2d'), font = l => `${l.bold ? 700 : 400} ${l.size || 11.5}px ${FACE}`, lead = l => (l.size || 11.5) * 1.55;
  const height = l => { if (l.picture) return l.h + (l.gap || 0); probe.font = font(l); const n = l.cells ? Math.max(...l.cells.map(([s, part]) => wrap(probe, s, part * (w - 2 * edge) - 6).length)) : wrap(probe, l.text, w - 2 * edge - (l.indent || 0)).length; return n * lead(l) + (l.gap || 0) + (l.cells ? 4 : 0); };
  if (tall) h = lines.reduce((a, l) => a + height(l), 2 * edge);
  const open = () => { c = canvas(Math.round(w * k), Math.round(h * k)); x = c.getContext('2d'); x.scale(k, k); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#111'; x.textBaseline = 'alphabetic'; y = edge; };
  const close = async () => { sides.push(asSide(await jpeg(c, .92), c.width, c.height)); free(c); };
  const put = (s, left, width, align, l) => { x.font = font(l); x.textAlign = align || 'left'; x.fillText(s, align === 'right' ? left + width : align === 'center' ? left + width / 2 : left, y + lead(l) * .72); };
  open();
  for (const l of lines) {
    y += l.gap || 0;
    if (l.picture) {
      if (y + l.h > h - edge) { await close(); open(); }
      await image(l.picture, i => x.drawImage(i, edge, y, l.w, l.h)); y += l.h; continue;
    }
    x.font = font(l);
    if (l.cells) {
      const parts = l.cells.map(([s, part]) => wrap(x, s, part * (w - 2 * edge) - 6)), n = Math.max(...parts.map(p => p.length));
      if (!tall && y + n * lead(l) > h - edge) { await close(); open(); }
      const top = y; let left = edge;
      l.cells.forEach(([, part, align], i) => { y = top; const width = part * (w - 2 * edge); for (const s of parts[i]) { put(s, left, width, align, l); y += lead(l); } left += width; });
      y = top + n * lead(l) + 4;
      if (l.rule) { x.fillRect(edge, y - 3, w - 2 * edge, .8); }
      continue;
    }
    for (const s of wrap(x, l.text, w - 2 * edge - (l.indent || 0))) {
      if (!tall && y + lead(l) > h - edge) { await close(); open(); x.font = font(l); }
      put(s, edge + (l.indent || 0), w - 2 * edge - (l.indent || 0), l.align, l); y += lead(l);
    }
    if (l.rule) x.fillRect(edge, y + 1, w - 2 * edge, .8);
  }
  await close();
  return sides;
}
const xml = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
/** The same lines as Word text. Nirmala UI is the Windows font that holds Sinhala, Tamil and Latin letters. */
function wordOf(lines) {
  const run = (s, l) => { const z = Math.round((l.size || 11.5) * 2), p = `<w:rPr><w:rFonts w:ascii="Nirmala UI" w:hAnsi="Nirmala UI" w:cs="Nirmala UI"/>${l.bold ? '<w:b/><w:bCs/>' : ''}<w:sz w:val="${z}"/><w:szCs w:val="${z}"/></w:rPr>`; return `<w:r>${p}${String(s).split('\n').map(q => `<w:t xml:space="preserve">${xml(q)}</w:t>`).join('<w:br/>')}</w:r>`; };
  const para = (s, l, align) => `<w:p><w:pPr>${l.rule && !l.cells ? '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="444444"/></w:pBdr>' : ''}<w:spacing w:before="${Math.round((l.gap || 0) * 20)}" w:after="0"/>${l.indent ? `<w:ind w:left="${l.indent * 20}"/>` : ''}${align ? `<w:jc w:val="${align}"/>` : ''}</w:pPr>${run(s, l)}</w:p>`;
  const body = lines.filter(l => !l.picture).map(l => l.cells
    ? `<w:tbl><w:tblPr><w:tblW w:w="9630" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${l.cells.map(c => `<w:gridCol w:w="${Math.round(c[1] * 9630)}"/>`).join('')}</w:tblGrid><w:tr>${l.cells.map(c => `<w:tc><w:tcPr><w:tcW w:w="${Math.round(c[1] * 9630)}" w:type="dxa"/></w:tcPr>${para(c[0], l, c[2])}</w:tc>`).join('')}</w:tr></w:tbl>`
    : para(l.text, l, l.align)).join('');
  return wordFile(body + '<w:p/>', [], [], { w: 595.3, h: 841.9 });
}
const area = (id, label, value, rows = 4) => { const i = el('textarea', { id, rows, value: value || '' }); return el('label', { htmlFor: id }, say('span', label), i); };
const val = id => $(id) ? $(id).value.trim() : '';
const see = (lines, name, opts) => busy(t('wMake'), () => pagesOf(lines, opts)).then(sides => sides && openExport({ kind: 'paper', sides, name, from: 'tool', size: 'full', noMark: true }));
const asWord = (lines, name) => busy(t('wMake'), () => deliver([new File([wordOf(lines)], cleanName(name, 'liyawili') + '.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })], 'save')).then(ok => { if (ok && !native) { stamp(); toast(t('ready')); } });

// ----- Letters -----
// need: what is asked for. Each language: [name, subject, body]. {f} from, {u} until, {w} reason, {p} position, {c} child.
const LETTERS = {
  leave: { need: 'fuw', si: ['නිවාඩු ලියුම (රැකියාව)', 'නිවාඩු ලබා ගැනීම සම්බන්ධවයි', '{w} හේතුවෙන් {f} දින සිට {u} දින දක්වා මට සේවයට වාර්තා කළ නොහැකි බව කාරුණිකව දන්වමි.\n\nඑබැවින් එම දින සඳහා නිවාඩු අනුමත කර දෙන මෙන් කාරුණිකව ඉල්ලා සිටිමි.'],
    ta: ['விடுப்புக் கடிதம் (வேலை)', 'விடுப்பு கோருதல்', '{w} காரணமாக {f} முதல் {u} வரை என்னால் பணிக்கு வர இயலாது என்பதைத் தெரிவித்துக் கொள்கிறேன்.\n\nஎனவே அந்த நாட்களுக்கு விடுப்பு வழங்குமாறு பணிவுடன் கேட்டுக் கொள்கிறேன்.'],
    en: ['Leave letter (work)', 'Request for leave', 'I will not be able to report for work from {f} to {u} because of {w}.\n\nI kindly request you to approve my leave for these days.'] },
  school: { need: 'cfuw', si: ['පාසලට නිවාඩු ලියුම', 'පාසලට නොපැමිණීම සම්බන්ධවයි', '{w} හේතුවෙන් මාගේ දරුවා වන {c} හට {f} දින සිට {u} දින දක්වා පාසලට පැමිණීමට නොහැකි වූ බව කාරුණිකව දන්වමි.\n\nඑම දින සඳහා නිවාඩු ලබා දෙන මෙන් කාරුණිකව ඉල්ලා සිටිමි.'],
    ta: ['பாடசாலைக்கு விடுப்புக் கடிதம்', 'பாடசாலைக்கு வராமை', '{w} காரணமாக எனது பிள்ளை {c} {f} முதல் {u} வரை பாடசாலைக்கு வர இயலவில்லை என்பதைத் தெரிவித்துக் கொள்கிறேன்.\n\nஅந்த நாட்களுக்கு விடுப்பு வழங்குமாறு பணிவுடன் கேட்டுக் கொள்கிறேன்.'],
    en: ['School absence letter', 'Absence from school', 'My child, {c}, could not attend school from {f} to {u} because of {w}.\n\nI kindly request you to excuse the absence.'] },
  request: { need: 'w', si: ['ඉල්ලීම් ලියුම', 'ඉල්ලීමක් සම්බන්ධවයි', '{w} සම්බන්ධයෙන් මෙම ඉල්ලීම ඉදිරිපත් කරමි.\n\nමේ සම්බන්ධයෙන් අවශ්‍ය කටයුතු කර දෙන මෙන් කාරුණිකව ඉල්ලා සිටිමි.'],
    ta: ['கோரிக்கைக் கடிதம்', 'கோரிக்கை', '{w} தொடர்பாக இந்தக் கோரிக்கையைச் சமர்ப்பிக்கிறேன்.\n\nஇது தொடர்பாகத் தேவையான நடவடிக்கை எடுக்குமாறு பணிவுடன் கேட்டுக் கொள்கிறேன்.'],
    en: ['Request letter', 'Request', 'I am writing to make a request about {w}.\n\nI would be grateful if you could take the necessary steps.'] },
  complain: { need: 'fw', si: ['පැමිණිලි ලියුම', 'පැමිණිල්ලක් ඉදිරිපත් කිරීම', '{f} දින සිදු වූ පහත සඳහන් කරුණ පිළිබඳව ඔබගේ අවධානය යොමු කරමි.\n\n{w}\n\nමේ පිළිබඳව සොයා බලා කඩිනම් විසඳුමක් ලබා දෙන මෙන් කාරුණිකව ඉල්ලා සිටිමි.'],
    ta: ['முறைப்பாட்டுக் கடிதம்', 'முறைப்பாடு', '{f} அன்று நடந்த பின்வரும் விடயத்தை உங்கள் கவனத்துக்குக் கொண்டு வருகிறேன்.\n\n{w}\n\nஇதை விசாரித்து விரைவில் தீர்வு வழங்குமாறு பணிவுடன் கேட்டுக் கொள்கிறேன்.'],
    en: ['Complaint letter', 'Complaint', 'I wish to bring to your attention the following matter of {f}.\n\n{w}\n\nPlease look into this and let me know how it will be resolved.'] },
  job: { need: 'pw', si: ['රැකියා අයදුම් ලියුම', '{p} තනතුර සඳහා අයදුම් කිරීම', 'ඔබ ආයතනයේ {p} තනතුර සඳහා අයදුම් කිරීමට කැමැත්තෙමි.\n\n{w}\n\nමාගේ ජීව දත්ත සටහන මේ සමඟ අමුණා ඇත. සම්මුඛ පරීක්ෂණයක් සඳහා අවස්ථාවක් ලබා දෙන මෙන් කාරුණිකව ඉල්ලා සිටිමි.'],
    ta: ['வேலை விண்ணப்பக் கடிதம்', '{p} பதவிக்கான விண்ணப்பம்', 'உங்கள் நிறுவனத்தில் {p} பதவிக்கு விண்ணப்பிக்க விரும்புகிறேன்.\n\n{w}\n\nஎனது சுயவிவரக் கோவையை இத்துடன் இணைத்துள்ளேன். நேர்முகத் தேர்வுக்கு வாய்ப்பளிக்குமாறு பணிவுடன் கேட்டுக் கொள்கிறேன்.'],
    en: ['Job application letter', 'Application for the post of {p}', 'I would like to apply for the post of {p} in your organisation.\n\n{w}\n\nMy CV is attached. I would welcome the chance to attend an interview.'] },
  resign: { need: 'pfw', si: ['ඉල්ලා අස්වීමේ ලියුම', 'සේවයෙන් ඉල්ලා අස්වීම', 'මා දරන {p} තනතුරෙන් {f} දින සිට ඉල්ලා අස්වන බව කාරුණිකව දන්වමි.\n\n{w}\n\nසේවා කාලය තුළ ලබා දුන් සහයෝගයට ස්තුතිවන්ත වෙමි.'],
    ta: ['பதவி விலகல் கடிதம்', 'பதவி விலகல்', 'நான் வகிக்கும் {p} பதவியிலிருந்து {f} முதல் விலகுகிறேன் என்பதைத் தெரிவித்துக் கொள்கிறேன்.\n\n{w}\n\nபணிக்காலத்தில் வழங்கிய ஆதரவுக்கு நன்றி.'],
    en: ['Resignation letter', 'Resignation', 'I am writing to resign from my post of {p} with effect from {f}.\n\n{w}\n\nThank you for your support during my service.'] }
};
const FORM = { si: ['ගරු මහත්මයාණෙනි / මහත්මියනි,', 'ස්තුතියි.\nමෙයට විශ්වාසී,', 'දිනය'], ta: ['மதிப்பிற்குரிய ஐயா / அம்மணி,', 'நன்றி.\nஇப்படிக்கு,', 'தேதி'], en: ['Dear Sir / Madam,', 'Thank you.\nYours faithfully,', 'Date'] };
const ASK = { f: ['ltFrom', 'date'], u: ['ltUntil', 'date'], w: ['ltWhy', 'area'], p: ['ltWhat', 'text'], c: ['ltChild', 'text'] };
let L = null;
const fill = s => s.replace(/\{(\w)\}/g, (_, k) => L[k] || '.....');
function drawLetter(box) {
  if (!L.kind) return box.append(say('h2', t('ltWhich')), ...Object.keys(LETTERS).map(k => el('button', { textContent: LETTERS[k][lang][0], onclick: () => { L.kind = k; redraw(); } })));
  const T = LETTERS[L.kind], seg = el('div', { className: 'seg' });
  segment(seg, LANGS, L.lang, v => { read(); L.lang = v; L.own = null; redraw(); });
  const text = area('lb', t('ltBody'), L.own ?? fill(T[L.lang][2]), 9), body = text.lastChild;
  body.oninput = () => { L.own = body.value; };
  const again = () => { read(); if (L.own === null) body.value = fill(T[L.lang][2]); };
  const asks = [...T.need].map(k => { const [label, type] = ASK[k], f = type === 'area' ? area('l' + k, t(label), L[k], 3) : field('l' + k, t(label), { type, value: L[k] || '' }); f.lastChild.oninput = again; return f; });
  box.append(say('h2', T[lang][0]), say('span', t('ltLang'), 'soft'), seg,
    field('ln', t('myName'), { type: 'text', value: L.n, autocomplete: 'off' }), area('la', t('myAddress'), L.a, 3), field('lt', t('myPhone'), { type: 'tel', value: L.t, autocomplete: 'off' }), area('lo', t('ltTo'), L.o, 3), field('ld', t('ltDate'), { type: 'date', value: L.d }), ...asks, text, say('p', t('fillDots'), 'note'));
  if (!Vault.locked && record('sign')) { const i = el('input', { type: 'checkbox', checked: L.ink, onchange: () => { L.ink = i.checked; } }); box.append(el('label', { className: 'check' }, i, say('span', t('ltSign')))); }
  const name = () => T[L.lang][0];
  box.append(el('button', { className: 'main', textContent: t('see'), onclick: async () => { read(); await keepMe(); const l = await letterLines(); see(l, name()); } }), el('button', { textContent: t('word'), onclick: async () => { read(); await keepMe(); asWord(await letterLines(false), name()); } }));
}
function read() { for (const k of ['n', 'a', 't', 'o', 'd', ...LETTERS[L.kind].need]) L[k] = val('l' + k); }
// The sender's details are kept for the next letter, but only once there is an open vault to keep them in.
const keepMe = async () => { if (!Vault.locked && Vault.docs.length && (L.n || L.a)) await keepRecord('me', { n: L.n, a: L.a, t: L.t }).catch(console.warn); };
// Word text holds no picture, so there the signature is left as a dotted line.
async function letterLines(ink = L.ink) {
  const T = LETTERS[L.kind][L.lang], F = FORM[L.lang], or = s => s || '.....', r = ink && !Vault.locked && record('sign');
  const lines = [{ text: [or(L.n), or(L.a), L.t].filter(Boolean).join('\n') }, { text: `${F[2]}: ${or(L.d)}`, gap: 8 }, { text: or(L.o), gap: 16 }, { text: F[0], gap: 16 }, { text: fill(T[1]), bold: true, gap: 12, size: 12.5 }, { text: L.own ?? fill(T[2]), gap: 10 }, { text: F[1], gap: 16 }];
  if (r) { const h = 42, s = r.sides[0]; lines.push({ picture: await Vault.side(s.id), h, w: Math.min(200, h * s.w / s.h), gap: 6 }); }
  lines.push({ text: r ? or(L.n) : `.................................\n${or(L.n)}`, gap: r ? 2 : 26 });
  return lines;
}
Tools.letter = async () => {
  if (Vault.locked) await unlocked();                      // for the saved sender and signature; the letter works without
  const me = !Vault.locked && record('me') ? record('me').data : {};
  L = { kind: null, lang, own: null, n: me.n || '', a: me.a || '', t: me.t || '', o: '', d: today(), ink: false };
  showTool({ title: 'ltT', secret: true, draw: drawLetter, back() { if (!L.kind) return false; read(); L.kind = null; L.own = null; redraw(); return true; }, leave() { L = null; } });
};

// ----- CV -----
let C = null;
const CVF = [['name', 'cvName', 'text'], ['address', 'myAddress', 2], ['phone', 'myPhone', 'tel'], ['mail', 'cvMail', 'email'], ['about', 'cvAbout', 3], ['study', 'cvStudy', 4], ['work', 'cvWork', 4], ['skill', 'cvSkill', 3], ['tongue', 'cvTongue', 2], ['ref', 'cvRef', 3]];
const readCv = () => { for (const [k] of CVF) C[k] = val('c_' + k); };
function drawCv(box) {
  box.append(say('p', t('cvHow'), 'note'), ...CVF.map(([k, label, type]) => typeof type === 'number' ? area('c_' + k, t(label), C[k], type) : field('c_' + k, t(label), { type, value: C[k] || '', autocomplete: 'off' })));
  const go = act => async () => { readCv(); if (!Vault.locked || await unlocked()) await busy(t('wSave'), () => keepRecord('cv', { ...C })); act(cvLines(), `CV ${C.name || ''}`.trim()); };
  box.append(el('button', { className: 'main', textContent: t('see'), onclick: go(see) }), el('button', { textContent: t('word'), onclick: go(asWord) }));
}
function cvLines() {
  const part = (label, s, dot = true) => s ? [{ text: t(label).replace(/ \(.*/, ''), bold: true, size: 13, gap: 14, rule: true }, ...s.split('\n').filter(x => x.trim()).map((x, i) => ({ text: (dot ? '•  ' : '') + x.trim(), gap: i ? 1 : 6 }))] : [];
  return [{ text: C.name || '.....', bold: true, size: 21 }, { text: [C.address.replace(/\n/g, ', '), C.phone, C.mail].filter(Boolean).join('  |  '), size: 10.5, gap: 2 },
    ...part('cvAbout', C.about, false), ...part('cvWork', C.work), ...part('cvStudy', C.study), ...part('cvSkill', C.skill), ...part('cvTongue', C.tongue), ...part('cvRef', C.ref)];
}
Tools.cv = async () => {
  if (Vault.locked) await unlocked();
  C = Object.fromEntries(CVF.map(([k]) => [k, ''])); if (!Vault.locked && record('cv')) Object.assign(C, record('cv').data);
  showTool({ title: 'cvT', secret: true, draw: drawCv, leave() { C = null; } });
};

// ----- Bills -----
let B = null;
const money = n => n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), num = s => Math.max(0, parseFloat(String(s).replace(/,/g, '')) || 0);
const total = () => Math.max(0, B.items.reduce((a, i) => a + num(i.q) * num(i.p), 0) - num(B.off));
function drawBill(box) {
  const keep = (k, k2) => e => { B[k] = e.target.value; if (k2) store.set(k2, B[k]); sum(); }, f = (id, label, k, k2, props) => { const x = field(id, t(label), { type: 'text', value: B[k], autocomplete: 'off', ...props }); x.lastChild.oninput = keep(k, k2); return x; };
  const list = el('div', { className: 'stack' }), all = say('p', '', 'big'), sum = () => { all.textContent = `${t('blAll')}: Rs. ${money(total())}`; };
  const rows = () => list.replaceChildren(...B.items.map((it, i) => {
    const cell = (k, label, props) => { const x = el('input', { value: it[k], placeholder: t(label), autocomplete: 'off', oninput: () => { it[k] = x.value; sum(); }, ...props }); x.setAttribute('aria-label', t(label)); return x; };
    const del = el('button', { textContent: '✕', onclick: () => { B.items.splice(i, 1); if (!B.items.length) B.items.push({ n: '', q: '1', p: '' }); rows(); sum(); } }); del.setAttribute('aria-label', t('remove'));
    return el('div', { className: 'item' }, cell('n', 'blItem', { type: 'text' }), cell('q', 'blQty', { inputMode: 'decimal' }), cell('p', 'blPrice', { inputMode: 'decimal' }), del);
  }));
  rows(); sum();
  box.append(f('bs', 'blShop', 'shop', 'shop'), f('bi', 'blInfo', 'info', 'shopInfo'), el('div', { className: 'pair' }, f('bn', 'blNo', 'no'), f('bd', 'ltDate', 'date', null, { type: 'date' })), f('bf', 'blFor', 'who'), list,
    el('button', { textContent: t('blMore'), onclick: () => { B.items.push({ n: '', q: '1', p: '' }); rows(); list.lastChild.firstChild.focus(); } }), f('bo', 'blOff', 'off', null, { inputMode: 'decimal' }), all,
    ...(canShare() ? [el('button', { className: 'main', textContent: t('blSend'), onclick: () => billOut('share') })] : []), el('button', { className: canShare() ? '' : 'main', textContent: t('see'), onclick: () => billOut('see') }),
    el('button', { className: 'plain', textContent: t('blNew'), onclick: () => { newBill(); redraw(); } }));
}
function billOut(how) {
  const items = B.items.filter(i => i.n.trim() || num(i.p));
  if (!items.some(i => num(i.p) * num(i.q))) return toast(t('blEmpty'));
  store.set('billNo', B.no.replace(/\D/g, '') || '0');
  const row = (cells, more) => ({ cells: cells.map((s, i) => [s, [.4, .14, .22, .24][i], i ? 'right' : 'left']), size: 12, ...more });
  const lines = [{ text: B.shop || t('blT'), bold: true, size: 21, align: 'center' }, ...(B.info ? [{ text: B.info, align: 'center' }] : []),
    { cells: [[`${t('blNo')} ${B.no}`, .5], [B.date, .5, 'right']], gap: 10 }, ...(B.who ? [{ text: `${t('blFor').replace(/ \(.*/, '')}: ${B.who}` }] : []),
    row([t('blItem'), t('blQty'), t('blPrice'), t('blSum')], { bold: true, rule: true, gap: 10 }), ...items.map((i, n) => row([i.n, i.q, money(num(i.p)), money(num(i.p) * num(i.q))], { gap: n ? 0 : 6 })),
    ...(num(B.off) ? [{ cells: [[t('blOff'), .6], ['-' + money(num(B.off)), .4, 'right']], gap: 8 }] : []), { cells: [[t('blAll'), .5], ['Rs. ' + money(total()), .5, 'right']], bold: true, size: 16, gap: 10 }, { text: t('blThanks'), align: 'center', gap: 14 }];
  const name = `${B.shop || 'bill'} ${B.no}`, opts = { w: 420, edge: 26, tall: true };
  if (how === 'see') return busy(t('wMake'), () => pagesOf(lines, opts)).then(sides => sides && openExport({ kind: 'warranty', sides, name, from: 'tool', size: 'half', noMark: true }));
  busy(t('wMake'), async () => deliver([new File([(await pagesOf(lines, opts))[0].out], cleanName(name, 'bill') + '.jpg', { type: 'image/jpeg' })], 'share'));
}
function newBill() { B = { shop: store.get('shop', ''), info: store.get('shopInfo', ''), no: String(+store.get('billNo', '0') + 1).padStart(4, '0'), date: today(), who: '', off: '', items: [{ n: '', q: '1', p: '' }] }; }
Tools.bill = () => { newBill(); showTool({ title: 'blT', draw: drawBill, leave() { B = null; } }); };
}
