// Smallest PDF writer that does the job: pages that hold JPEG pictures.
// pages: [{w, h, images: [{jpeg: Uint8Array, pw, ph, x, y, w, h}]}], sizes in points, y from the bottom.
function makePdf(pages) {
  const enc = new TextEncoder(), parts = [], offsets = [];
  let size = 0, next = 3;
  const put = p => { const b = typeof p === 'string' ? enc.encode(p) : p; parts.push(b); size += b.length; };
  const obj = (n, ...body) => { offsets[n] = size; put(`${n} 0 obj\n`); body.forEach(put); put('\nendobj\n'); };
  const f = n => +n.toFixed(2);
  put('%PDF-1.4\n%');
  put(new Uint8Array([0xe2, 0xe3, 0xcf, 0xd3, 10]));
  const kids = [], done = new Map();        // a picture used several times is stored once
  for (const p of pages) {
    const page = next++, content = next++, fresh = [], ids = p.images.map(m => { if (!done.has(m.jpeg)) { done.set(m.jpeg, next++); fresh.push(m); } return done.get(m.jpeg); });
    kids.push(`${page} 0 R`);
    const draw = p.images.map((m, i) => `q ${f(m.w)} 0 0 ${f(m.h)} ${f(m.x)} ${f(m.y)} cm /I${i} Do Q`).join('\n');
    obj(page, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${f(p.w)} ${f(p.h)}]/Contents ${content} 0 R/Resources<</XObject<<${ids.map((n, i) => `/I${i} ${n} 0 R`).join(' ')}>>>>>>`);
    obj(content, `<</Length ${draw.length}>>stream\n${draw}\nendstream`);
    fresh.forEach(m => obj(done.get(m.jpeg),
      `<</Type/XObject/Subtype/Image/Width ${m.pw}/Height ${m.ph}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${m.jpeg.length}>>stream\n`, m.jpeg, '\nendstream'));
  }
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${kids.join(' ')}]>>`);
  const xref = size;
  put(`xref\n0 ${next}\n0000000000 65535 f \n`);
  for (let i = 1; i < next; i++) put(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
  put(`trailer\n<</Size ${next}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

// Smallest ZIP writer (no compression: pictures are already compressed).
const CRC = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
function makeZip(files, type) {
  const enc = new TextEncoder(), parts = [], dir = [];
  let at = 0, dirSize = 0;
  const head = (sig, more) => { const b = new DataView(new ArrayBuffer(more)); b.setUint32(0, sig, true); return b; };
  for (const [name, body] of files) {
    const n = enc.encode(name), d = typeof body === 'string' ? enc.encode(body) : body;
    let c = -1;
    for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8);
    c = ~c >>> 0;
    const common = (b, o) => { b.setUint16(o, 20, true); b.setUint16(o + 8, 0x21, true); b.setUint32(o + 10, c, true); b.setUint32(o + 14, d.length, true); b.setUint32(o + 18, d.length, true); b.setUint16(o + 22, n.length, true); };
    const l = head(0x04034b50, 30); common(l, 4);
    const e = head(0x02014b50, 46); e.setUint16(4, 20, true); common(e, 6); e.setUint32(42, at, true);
    parts.push(l, n, d); dir.push(e, n);
    at += 30 + n.length + d.length; dirSize += 46 + n.length;
  }
  const end = head(0x06054b50, 22);
  end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, dirSize, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...dir, end], { type });
}

// Word file with the same pages as makePdf: each picture is anchored at its exact place on the page.
function makeDocx(pages) {
  const E = n => Math.round(n * 12700), media = [], rels = [], done = new Map();      // 12700 units to a point
  let n = 0;
  const body = pages.map((p, k) => {
    const pics = p.images.map(m => {
      n++;
      if (!done.has(m.jpeg)) {
        const k = media.push([`word/media/image${media.length + 1}.jpg`, m.jpeg]); done.set(m.jpeg, k);
        rels.push(`<Relationship Id="p${k}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image${k}.jpg"/>`);
      }
      const ext = `cx="${E(m.w)}" cy="${E(m.h)}"`;
      return `<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${n}" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>${E(m.x)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>${E(p.h - m.y - m.h)}</wp:posOffset></wp:positionV><wp:extent ${ext}/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${n}" name="Picture ${n}"/><wp:cNvGraphicFramePr/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="Picture ${n}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="p${done.get(m.jpeg)}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${ext}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r>`;
    }).join('');
    return `<w:p>${k ? '<w:pPr><w:pageBreakBefore/></w:pPr>' : ''}${pics}</w:p>`;
  }).join('');
  return wordFile(body, rels, media, pages[0]);
}
function wordFile(body, rels, media, { w, h }) {
  const tw = n => Math.round(n * 20), x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', edge = media.length ? 567 : 1134;
  return makeZip([
    ['[Content_Types].xml', x + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
    ['_rels/.rels', x + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ['word/_rels/document.xml.rels', x + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`],
    ['word/document.xml', x + `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${body}<w:sectPr><w:pgSz w:w="${tw(w)}" w:h="${tw(h)}"/><w:pgMar w:top="${edge}" w:right="${edge}" w:bottom="${edge}" w:left="${edge}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`],
    ...media
  ], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}

// Places pictures on sheets of paper (A4 unless told otherwise). All numbers in mm, y from the top.
// sides: [{w, h}] in any unit; size: real | quarter | half | full | own; real: [mm, mm] or null; own: width in mm.
const margin = W => W < 180 ? 6 : 10;
function layout(sides, { size, copies = 1, real, own, gap = 6, paper: [W, H] = [210, 297] }) {
  const M = margin(W), G = gap, sheets = [];
  const put = (i, x, y, w, h) => sheets[sheets.length - 1].push({ side: i, x, y, w, h });
  if (size === 'quarter' || size === 'half' || size === 'full') {
    const cols = size === 'quarter' ? 2 : 1, rows = size === 'full' ? 1 : 2, m = size === 'full' ? 0 : 8;
    const cw = W / cols, ch = H / rows;
    let n = 0;
    for (let c = 0; c < copies; c++) sides.forEach((s, i) => {
      const cell = n++ % (cols * rows);
      if (!cell) sheets.push([]);
      const k = Math.min((cw - 2 * m) / s.w, (ch - 2 * m) / s.h), w = s.w * k, h = s.h * k;
      const col = cols > 1 ? Math.floor(cell / rows) : 0, row = cell % rows;        // down first: front above back
      put(i, col * cw + (cw - w) / 2, row * ch + (ch - h) / 2, w, h);
    });
    return sheets;
  }
  const box = sides.map(s => {
    let w = size === 'own' ? own : real ? (s.w >= s.h ? real[0] : real[1]) : 100, h = size !== 'own' && real ? (s.w >= s.h ? real[1] : real[0]) : w * s.h / s.w;
    const k = Math.min(1, (W - 2 * M) / w, (H - 2 * M) / h);
    return [w * k, h * k];
  });
  // Each copy is a column with its sides one under another; columns fill the sheet left to right, then down.
  const bw = Math.max(...box.map(b => b[0])), all = box.reduce((a, b) => a + b[1] + G, -G);
  if (all <= H - 2 * M) {
    const cols = Math.min(copies, Math.floor((W - 2 * M + G) / (bw + G))), rows = Math.floor((H - 2 * M + 2 * G) / (all + 2 * G));
    const left = (W - cols * bw - (cols - 1) * G) / 2;
    for (let c = 0; c < copies; c++) {
      const n = c % (cols * rows), x = left + (n % cols) * (bw + G);
      if (!n) sheets.push([]);
      let y = (rows > 1 && copies > cols ? M : 20) + Math.floor(n / cols) * (all + 2 * G);
      if (y + all > H - M) y = (H - all) / 2;
      box.forEach(([w, h], i) => { put(i, x + (bw - w) / 2, y, w, h); y += h + G; });
    }
    return sheets;
  }
  let y = Infinity;
  for (let c = 0; c < copies; c++) box.forEach(([w, h], i) => {
    if (y + h > H - M) { sheets.push([]); y = M; }
    put(i, (W - w) / 2, y, w, h); y += h + G;
  });
  return sheets;
}
