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
  const kids = [];
  for (const p of pages) {
    const page = next++, content = next++, ids = p.images.map(() => next++);
    kids.push(`${page} 0 R`);
    const draw = p.images.map((m, i) => `q ${f(m.w)} 0 0 ${f(m.h)} ${f(m.x)} ${f(m.y)} cm /I${i} Do Q`).join('\n');
    obj(page, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${f(p.w)} ${f(p.h)}]/Contents ${content} 0 R/Resources<</XObject<<${ids.map((n, i) => `/I${i} ${n} 0 R`).join(' ')}>>>>>>`);
    obj(content, `<</Length ${draw.length}>>stream\n${draw}\nendstream`);
    p.images.forEach((m, i) => obj(ids[i],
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
