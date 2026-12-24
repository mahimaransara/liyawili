'use strict';
// What to take along for common government errands, and an emergency card.
{
Object.assign(TEXT, {
  liT: ['ගෙනියන්න ඕන ලියවිලි', 'எடுத்துச் செல்ல வேண்டியவை', 'What to take along'],
  liWhich: ['මොකටද යන්නේ?', 'எதற்காகப் போகிறீர்கள்?', 'What is it for?'],
  liTick: ['ලෑස්ති දේවල් ඔබලා ලකුණු කරන්න.', 'தயாரானவற்றைத் தொட்டுக் குறிக்கவும்.', 'Tap the things you have ready.'],
  liNote: ['{0} දින බලපු විස්තර. නීති වෙනස් වෙන්න පුළුවන්, ඒ නිසා යන්න කලින් දෙපාර්තමේන්තුවෙන් අහලා බලන්න.', '{0} அன்று பார்த்த விவரம். விதிகள் மாறலாம், போகும் முன் திணைக்களத்தில் கேட்டுக் கொள்ளவும்.', 'Checked on {0}. Rules change, so ask the department before you go.'],
  liFrom: ['විස්තර ගත්තේ:', 'ஆதாரம்:', 'Source:'], liClear: ['ලකුණු මකන්න', 'குறிகளை நீக்கு', 'Clear the ticks'],
  liOwn: ['මගේම දෙයක් එකතු කරන්න', 'என் சொந்த வரி சேர்க்க', 'Add a line of my own'], liAdd: ['එකතු කරන්න', 'சேர்', 'Add'],
  soT: ['හදිසි විස්තර කාඩ් එක', 'அவசர அட்டை', 'Emergency card'],
  soHow: ['හදිසියකදී උදව් කරන කෙනෙක්ට පෙන්වන්න. ඕන ඒවා විතරක් පුරවන්න.', 'அவசரத்தில் உதவுபவருக்குக் காட்ட. தேவையானதை மட்டும் நிரப்பவும்.', 'To show someone who helps you in an emergency. Fill in only what you want to.'],
  soBlood: ['ලේ වර්ගය', 'இரத்த வகை', 'Blood group'], soAllergy: ['අසාත්මිකතා', 'ஒவ்வாமைகள்', 'Allergies'], soIll: ['රෝග සහ බෙහෙත්', 'நோய்கள், மருந்துகள்', 'Illnesses and medicines'],
  soCall: ['කතා කරන්න ඕන කෙනා {0}', 'அழைக்க வேண்டியவர் {0}', 'Person to call {0}'], soPhone: ['අංකය', 'எண்', 'Number'],
  soOpen: ['Password නැතුව පෙන්වන්න', 'Password இல்லாமல் காட்டு', 'Show without the password'],
  soOpenWhy: ['මේක දැම්මොත් කාඩ් එකේ විස්තර encrypt නොවී ඇප් එකේ තියෙනවා. ෆෝන් එක අරින කෙනෙක්ට පෙනෙනවා.', 'இதைத் தேர்ந்தால் அட்டை விவரங்கள் encrypt செய்யாமல் app இல் இருக்கும். Phone ஐத் திறப்பவர் பார்க்கலாம்.', 'The card is then kept in the app unencrypted, and anyone who can open the phone can see it.'],
  soEdit: ['වෙනස් කරන්න', 'மாற்று', 'Change'], soPrint: ['පර්ස් එකට print කරන්න', 'பணப்பைக்கு print செய்ய', 'Print one for the wallet'], soDrop: ['කාඩ් එක මකන්න', 'அட்டையை நீக்கு', 'Delete the card'],
  so1990: ['1990 ගිලන් රථ', '1990 ஆம்புலன்ஸ்', '1990 Ambulance'], so119: ['119 පොලිසිය', '119 பொலிஸ்', '119 Police'], so110: ['110 ගිනි නිවීම', '110 தீயணைப்பு', '110 Fire']
});
const { $, el, say, field, busy, toast, canvas, free, jpeg, openExport, asSide, showTool, store, redraw, unlocked, record, keepRecord, confirm2 } = App;

// ----- Lists -----
const CHECKED = '2026-12-24';
// [Sinhala, Tamil, English]. Everything here was read on the page named in `from`. Keep it that way when changing it.
const LISTS = {
  passport: { name: ['Passport (වැඩිහිටි)', 'கடவுச்சீட்டு (பெரியவர்)', 'Passport (adult)'], from: ['immigration.gov.lk', 'https://www.immigration.gov.lk/pages_e.php?id=8'], items: [
    ['පුරවපු අයදුම් පත්‍රය (Form K 35 A)', 'நிரப்பிய விண்ணப்பம் (Form K 35 A)', 'Completed application (Form K 35 A)'],
    ['ලියාපදිංචි studio එකකින් photo එක අරගෙන, ඒකේ රිසිට් එක (මාස 6ක් ඇතුළත)', 'பதிவு செய்த studio இல் எடுத்த photo இன் ரசீது (6 மாதத்துக்குள்)', 'Acknowledgement note from an authorised photo studio (photo within 6 months)'],
    ['උප්පැන්නයේ original සහ photocopy', 'பிறப்புச் சான்றிதழ் original, photocopy', 'Birth certificate, original and photocopy'],
    ['NIC එකේ original සහ photocopy', 'NIC original, photocopy', 'NIC, original and photocopy'],
    ['දැන් තියෙන passport එක සහ විස්තර පිටුවේ photocopy (තියෙනවා නම්)', 'தற்போதைய கடவுச்சீட்டு, விவரப் பக்க photocopy (இருந்தால்)', 'Current passport and a photocopy of its data page, if you have one'],
    ['විවාහ සහතිකය සහ photocopy (නම වෙනස් වෙලා නම්)', 'திருமணச் சான்றிதழ், photocopy (பெயர் மாறியிருந்தால்)', 'Marriage certificate and photocopy, if your name changed'],
    ['රැකියාව ඔප්පු කරන සහතික සහ photocopy (රැකියාව සඳහන් කරනවා නම්)', 'தொழிலை உறுதிப்படுத்தும் சான்றிதழ்கள், photocopy (தொழில் குறிப்பிட்டால்)', 'Certificates for your profession and photocopies, if it is to be stated'],
    ['ඔයාම යන්න ඕන (ඇඟිලි සලකුණු ගන්නවා, වයස 16-60)', 'நீங்களே போக வேண்டும் (கைரேகை, வயது 16-60)', 'Go in person (fingerprints are taken, ages 16 to 60)']] },
  child: { name: ['Passport (වයස 16ට අඩු ළමයි)', 'கடவுச்சீட்டு (16 வயதுக்குக் கீழ்)', 'Passport (child under 16)'], from: ['immigration.gov.lk', 'https://www.immigration.gov.lk/pages_e.php?id=8'], items: [
    ['ළමයාගේ උප්පැන්නයේ original සහ photocopy', 'பிள்ளையின் பிறப்புச் சான்றிதழ் original, photocopy', 'Child\'s birth certificate, original and photocopy'],
    ['ලියාපදිංචි studio එකේ photo රිසිට් එක', 'பதிவு செய்த studio இன் photo ரசீது', 'Acknowledgement note from an authorised photo studio'],
    ['දෙමව්පියන්ගේ passport සහ photocopy (නැත්නම් NIC)', 'பெற்றோரின் கடவுச்சீட்டு, photocopy (இல்லையெனில் NIC)', 'Parents\' passports and photocopies (NICs if they have none)'],
    ['දෙමව්පියන්ගේ කැමැත්ත දෙන ලියුම', 'பெற்றோரின் சம்மதக் கடிதம்', 'Parents\' consent letter'],
    ['දෙමව්පියන් දෙන්නම හෝ නීත්‍යානුකූල භාරකරු යන්න ඕන', 'பெற்றோர் இருவரும் அல்லது சட்டப் பாதுகாவலர் போக வேண்டும்', 'Both parents or the legal guardian must attend'],
    ['ළමයාගේ දැන් තියෙන passport එක සහ photocopy (තියෙනවා නම්)', 'பிள்ளையின் தற்போதைய கடவுச்சீட்டு, photocopy (இருந்தால்)', 'Child\'s current passport and photocopy, if any']] },
  nic: { name: ['පළමු NIC එක', 'முதல் NIC', 'First NIC'], from: ['drp.gov.lk', 'https://drp.gov.lk/en/normal.php'], items: [
    ['පුරවපු අයදුම් පත්‍රය (D.R.P/1,7,8)', 'நிரப்பிய விண்ணப்பம் (D.R.P/1,7,8)', 'Completed application (Form D.R.P/1,7,8)'],
    ['සහතික කරපු උප්පැන්නය', 'சான்றளிக்கப்பட்ட பிறப்புச் சான்றிதழ்', 'Certified birth certificate'],
    ['ලියාපදිංචි studio එකකින් ගත්ත ICAO photo එකේ රිසිට් එක (මාස 6ක් ඇතුළත)', 'பதிவு செய்த studio இன் ICAO photo ரசீது (6 மாதத்துக்குள்)', 'Slip for an ICAO photo from a registered studio (within 6 months)'],
    ['ගාස්තුව ගෙවපු රිසිට් එක', 'கட்டண ரசீது', 'Receipt for the fee'],
    ['පරක්කු වෙලා නම්: D.R.P/OP/02/03 form එක සහ දඩ රිසිට් එක', 'தாமதமானால்: D.R.P/OP/02/03 form, அபராத ரசீது', 'If late: Form D.R.P/OP/02/03 and receipt of any fine']] },
  licence: { name: ['Driving licence renew කිරීම', 'ஓட்டுநர் உரிமம் புதுப்பித்தல்', 'Renewing a driving licence'], from: ['stockholm.embassy.gov.lk', 'https://stockholm.embassy.gov.lk/wp-content/uploads/2025/12/Check-list-and-sample-for-renewal-of-DL-1.pdf'],
    note: ['මේ විස්තර තානාපති කාර්යාලයක ලැයිස්තුවකින්. ලංකාවේදී වෙනස් වෙන්න පුළුවන්.', 'இவை ஒரு தூதரகப் பட்டியலிலிருந்து. இலங்கையில் மாறுபடலாம்.', 'This comes from an embassy\'s list. It may differ inside Sri Lanka.'], items: [
    ['දැන් තියෙන licence එක සහ photocopy', 'தற்போதைய உரிமம், photocopy', 'Current licence and photocopy'],
    ['වෛද්‍ය සහතිකය (මාස 3ක් ඇතුළත)', 'மருத்துவச் சான்றிதழ் (3 மாதத்துக்குள்)', 'Medical certificate (within 3 months)'],
    ['NIC එක හෝ වලංගු passport එක', 'NIC அல்லது செல்லுபடியாகும் கடவுச்சீட்டு', 'NIC or valid passport'],
    ['පුරවපු අයදුම් පත්‍රය', 'நிரப்பிய விண்ணப்பம்', 'Completed application'],
    ['35 × 45 mm photo දෙකක් (දෙපාර්තමේන්තුවෙන් අහලා බලන්න)', '35 × 45 mm photo இரண்டு (திணைக்களத்தில் கேட்கவும்)', 'Two 35 × 45 mm photos (ask whether they are needed)'],
    ['ගෙවපු රිසිට් එක', 'கட்டண ரசீது', 'Payment receipt']] },
  revenue: { name: ['Revenue licence එක', 'வாகன வருமான உரிமம்', 'Vehicle revenue licence'], from: ['np.gov.lk', 'https://np.gov.lk/documents-for-revenue-licence/'],
    note: ['මේ විස්තර උතුරු පළාතෙන්. ඔයාගේ පළාතේ වෙනස් වෙන්න පුළුවන්.', 'இவை வட மாகாணத்தின் விவரங்கள். உங்கள் மாகாணத்தில் மாறுபடலாம்.', 'This is the Northern Province\'s list. Yours may differ.'], items: [
    ['වාහනයේ ලියාපදිංචි සහතිකය (CR) හෝ සහතික කරපු copy එකක්', 'வாகனப் பதிவுச் சான்றிதழ் (CR) அல்லது சான்றளித்த நகல்', 'Registration certificate (CR) or a certified copy'],
    ['පහුගිය අවුරුද්දේ revenue licence එක', 'கடந்த ஆண்டு வருமான உரிமம்', 'Last year\'s revenue licence'],
    ['වලංගු රක්ෂණ සහතිකය', 'செல்லுபடியாகும் காப்புறுதிச் சான்றிதழ்', 'Valid insurance certificate'],
    ['වලංගු දුම් පරීක්ෂණ සහතිකය', 'செல்லுபடியாகும் புகைச் சான்றிதழ்', 'Valid emission certificate'],
    ['Fitness සහතිකය (ලොරි, බස්, three-wheel van වගේ වාණිජ වාහන වලට)', 'Fitness சான்றிதழ் (வணிக வாகனங்களுக்கு)', 'Fitness certificate, for commercial vehicles'],
    ['මගී සේවා බලපත්‍රය (බස් වලට)', 'பயணிகள் சேவை அனுமதி (பஸ்களுக்கு)', 'Passenger service permit, for buses']] },
  police: { name: ['Police clearance', 'பொலிஸ் சான்றிதழ்', 'Police clearance'], from: ['police.lk', 'https://www.police.lk/?p=21493'], items: [
    ['NIC එක (දෙපැත්තම)', 'NIC (இரு பக்கமும்)', 'NIC (both sides)'],
    ['වලංගු passport එක (විස්තර පිටුව සහ රටවල් වල stamp තියෙන පිටු)', 'செல்லுபடியாகும் கடவுச்சீட்டு (விவரப் பக்கம், முத்திரைப் பக்கங்கள்)', 'Valid passport (data page and pages with country stamps)'],
    ['පදිංචිය තහවුරු කරන ග්‍රාම නිලධාරී සහතිකය', 'வசிப்பிடத்தை உறுதிப்படுத்தும் கிராம அலுவலர் சான்றிதழ்', 'Grama Niladhari certificate of residence'],
    ['නම් දෙකක් වෙනස් නම්: දිවුරුම් ප්‍රකාශයක්', 'பெயர் வேறுபட்டால்: சத்தியக் கடதாசி', 'If the names on NIC and passport differ: an affidavit']] },
  birth: { name: ['උප්පැන්නයේ copy එකක්', 'பிறப்புச் சான்றிதழ் நகல்', 'Copy of a birth certificate'], from: ['rgd.gov.lk', 'https://rgd.gov.lk/web/index.php/en/services/civil-registration/birth/obtain-certified-copies-translations'], items: [
    ['පුරවපු අයදුම් පත්‍රය (ප්‍රාදේශීය ලේකම් කාර්යාලයෙන් හෝ website එකෙන්)', 'நிரப்பிய விண்ணப்பம் (பிரதேச செயலகம் அல்லது website)', 'Completed application (from a Divisional Secretariat or the website)'],
    ['උප්පැන්න අංකය සහ ලියාපදිංචි කරපු දිනය (දන්නවා නම්)', 'சான்றிதழ் எண், பதிவு தேதி (தெரிந்தால்)', 'Certificate number and date of registration, if known'],
    ['ගාස්තුව ගෙවන්න සල්ලි හෝ bank slip එක', 'கட்டணம் அல்லது bank slip', 'Money for the fee, or the bank slip'],
    ['තැපෑලෙන් ඕන නම්: ලිපිනය ලියපු, මුද්දර ගහපු ලියුම් කවරයක්', 'தபாலில் வேண்டுமெனில்: முகவரியிட்ட, முத்திரை ஒட்டிய உறை', 'For postal delivery: a stamped, self-addressed envelope']] }
};
let at = null;
const three = row => row[LANGS.findIndex(l => l[0] === lang)];
const ticks = () => { try { return JSON.parse(store.get('ticks', '{}')); } catch { return {}; } };
function drawLists(box) {
  if (!at) return box.append(say('h2', t('liWhich')), ...Object.keys(LISTS).map(k => el('button', { textContent: three(LISTS[k].name), onclick: () => { at = k; redraw(); } })));
  const L = LISTS[at], T = ticks(), mine = T[at] = T[at] || { on: [], own: [] }, save = () => { store.set('ticks', JSON.stringify(T)); redraw(); };
  const row = (id, text, drop) => { const b = el('button', { className: 'tick', textContent: text, onclick: () => { mine.on = mine.on.includes(id) ? mine.on.filter(x => x !== id) : [...mine.on, id]; save(); } }); b.setAttribute('aria-pressed', mine.on.includes(id)); return b; };
  const add = field('lx', t('liOwn'), { type: 'text', maxLength: 80, autocomplete: 'off' });
  box.append(say('h2', three(L.name)), say('p', t('liTick'), 'soft'), ...L.items.map((r, i) => row(i, three(r))), ...mine.own.map(s => row('o' + s, s)),
    add, el('button', { textContent: t('liAdd'), onclick: () => { const s = $('lx').value.trim(); if (s && !mine.own.includes(s)) { mine.own.push(s); save(); } } }),
    say('p', `${t('liNote', CHECKED)}${L.note ? '\n' + three(L.note) : ''}`, 'warn'), el('p', { className: 'note' }, t('liFrom') + ' ', el('a', { href: L.from[1], target: '_blank', rel: 'noopener', textContent: L.from[0] })),
    el('button', { className: 'plain', textContent: t('liClear'), onclick: () => { delete T[at]; save(); } }));
}
Tools.lists = () => { at = null; showTool({ title: 'liT', draw: drawLists, back() { if (!at) return false; at = null; redraw(); return true; } }); };

// ----- Emergency card -----
let S = null, editing = false;
const BLOOD = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const openCard = () => { try { return JSON.parse(store.get('sos', 'null')); } catch { return null; } };
const dial = (label, n) => el('a', { href: 'tel:' + n.replace(/[^\d+]/g, ''), textContent: label });
function drawSos(box) {
  if (!editing) {
    const card = el('div', { className: 'sos' }, say('h2', S.name || '-'));
    if (S.blood) card.append(say('span', t('soBlood')), say('p', S.blood, 'blood'));
    for (const [k, label] of [['allergy', 'soAllergy'], ['ill', 'soIll']]) if (S[k]) card.append(el('p', {}, say('b', t(label) + ': '), S[k]));
    for (const c of S.calls) if (c.p) card.append(dial(`${c.n}  ${c.p}`, c.p));
    return box.append(card, el('div', { className: 'sos' }, dial(t('so1990'), '1990'), dial(t('so119'), '119'), dial(t('so110'), '110')), el('button', { className: 'main', textContent: t('soPrint'), onclick: printCard }), el('button', { textContent: t('soEdit'), onclick: async () => { if (await unlocked()) { editing = true; redraw(); } } }),
      el('button', { className: 'bad', textContent: t('soDrop'), onclick: async () => { if (await confirm2(t('askDelete', t('soT')), t('remove')) && await unlocked()) { store.set('sos', 'null'); if (record('sos')) await busy(t('wMake'), () => Vault.remove(record('sos').id)); App.closeTool(); } } }));
  }
  const pick = el('select', { id: 'sb' }, ...BLOOD.map(b => el('option', { value: b, textContent: b || '-' }))); pick.value = S.blood || '';
  const free1 = el('input', { type: 'checkbox', checked: !!openCard() }), area = (id, label, v) => el('label', { htmlFor: id }, say('span', t(label)), el('textarea', { id, rows: 2, value: v || '' }));
  box.append(say('p', t('soHow')), field('sn', t('myNameS'), { type: 'text', value: S.name || '', autocomplete: 'off' }), el('label', { htmlFor: 'sb' }, say('span', t('soBlood')), pick), area('sa', 'soAllergy', S.allergy), area('si', 'soIll', S.ill),
    ...[0, 1, 2].map(i => el('div', { className: 'pair' }, field('cn' + i, t('soCall', i + 1), { type: 'text', value: S.calls[i] ? S.calls[i].n : '', autocomplete: 'off' }), field('cp' + i, t('soPhone'), { type: 'tel', value: S.calls[i] ? S.calls[i].p : '', autocomplete: 'off' }))),
    el('label', { className: 'check' }, free1, say('span', t('soOpen'))), say('p', t('soOpenWhy'), 'note'),
    el('button', { className: 'main', textContent: t('goSave'), onclick: async () => {
      const v = id => $(id).value.trim(), d = { name: v('sn'), blood: v('sb'), allergy: v('sa'), ill: v('si'), calls: [0, 1, 2].map(i => ({ n: v('cn' + i), p: v('cp' + i) })).filter(c => c.p) }, bare = free1.checked;
      if (!(await unlocked()) || !(await busy(t('wSave'), () => keepRecord('sos', d).then(() => 1)))) return;
      S = d; store.set('sos', bare ? JSON.stringify(d) : 'null'); editing = false; toast(t('saved')); redraw();
    } }));
}
async function printCard() {
  const sides = await busy(t('wMake'), async () => {
    const c = canvas(1284, 810), x = c.getContext('2d'), f = (n, b) => { x.font = `${b ? 700 : 400} ${n}px system-ui,"Noto Sans Sinhala","Noto Sans Tamil",sans-serif`; }, fit = (s, X, y, w, n, b) => { do f(n, b); while (x.measureText(s).width > w && (n -= 2) > 16); x.fillText(s, X, y); };
    x.fillStyle = '#fff'; x.fillRect(0, 0, 1284, 810); x.fillStyle = '#b3261e'; x.fillRect(0, 0, 1284, 118); x.fillStyle = '#fff'; fit(t('soT'), 50, 80, 1180, 54, true);
    x.fillStyle = '#111'; fit(S.name || '-', 50, 200, S.blood ? 880 : 1180, 60, true);
    if (S.blood) { x.fillStyle = '#b3261e'; x.textAlign = 'right'; fit(S.blood, 1234, 230, 300, 100, true); x.textAlign = 'left'; x.fillStyle = '#111'; }
    let y = 290; const line = (s, n = 38, b) => { fit(s, 50, y, 1184, n, b); y += 62; };
    if (S.allergy) line(`${t('soAllergy')}: ${S.allergy.replace(/\n/g, ', ')}`); if (S.ill) line(`${t('soIll')}: ${S.ill.replace(/\n/g, ', ')}`);
    y = Math.max(y, 470); for (const q of S.calls) line(`${q.n}  ${q.p}`, 44, true);
    f(34); x.fillText(`${t('so1990')}   ·   ${t('so119')}`, 50, 775); x.strokeStyle = '#999'; x.lineWidth = 3; x.strokeRect(1, 1, 1282, 808);
    const s = asSide(await jpeg(c, .93), 1284, 810); free(c); return [s];
  });
  if (sides) openExport({ kind: 'card', sides, name: t('soT'), from: 'tool', real: [85.6, 54], size: 'real', noMark: true, noKeep: true });
}
TEXT.myNameS = ['නම', 'பெயர்', 'Name'];
Tools.sos = async () => {
  S = openCard();
  if (!S) { if (!(await unlocked())) return; S = record('sos') ? record('sos').data : null; }
  editing = !S; S = S || { calls: [] };
  showTool({ title: 'soT', draw: drawSos, back() { if (!editing || !(record('sos') || openCard())) return false; editing = false; redraw(); return true; }, leave() { S = null; } });
};
}
