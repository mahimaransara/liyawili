'use strict';
// Saved documents, always encrypted with AES-256-GCM.
// One random key encrypts everything. With a password, that key is stored only wrapped by a key made from
// the password (PBKDF2-SHA256). Without one, it is stored beside the data and the phone's own lock is the guard.
//   meta   {v, key} or {v, salt, iter, wrapped, rec}     plain JSON, holds no document data
//          rec {salt, iter, wrapped}: the same key wrapped a second time, by the recovery code
//   index  the list of documents (names, dates, sizes)  encrypted
//   x…     one picture each                              encrypted
const Vault = (() => {
  const ITER = 600000, MAGIC = 'LIYAWILI-BACKUP-1\n';
  const enc = new TextEncoder(), dec = new TextDecoder();
  const native = window.LiyawiliNative;
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const rand = n => crypto.getRandomValues(new Uint8Array(n));

  // ----- Where bytes are kept: files in the Android app, IndexedDB in a browser -----
  let dbp;
  const idb = (mode, work) => (dbp = dbp || new Promise((ok, no) => {
    const r = indexedDB.open('liyawili', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('f');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  })).then(db => new Promise((ok, no) => {
    const tx = db.transaction('f', mode), q = work(tx.objectStore('f'));
    tx.oncomplete = () => ok(q.result); tx.onerror = tx.onabort = () => no(tx.error);
  }));
  const disk = native ? {
    async get(id) {
      if (!native.has(id)) return null;
      const r = await fetch('_data/' + id, { cache: 'no-store' });
      if (!r.ok) throw new Error('read ' + id);
      return new Uint8Array(await r.arrayBuffer());
    },
    put: (id, u) => handOver(new Blob([u]), () => native.keep(id)),
    async del(id) { native.drop(id); }
  } : {
    async get(id) { return await idb('readonly', s => s.get(id)) || null; },
    put: (id, u) => idb('readwrite', s => s.put(u, id)),
    del: id => idb('readwrite', s => s.delete(id))
  };

  // ----- Keys -----
  const useKey = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  async function seal(key, id, data) {
    const iv = rand(12), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(id) }, key, data));
    const out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12);
    return out;
  }
  const unseal = async (key, id, u) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: enc.encode(id) }, key, u.subarray(12)));
  async function fromPassword(pw, salt, iterations) {
    const base = await crypto.subtle.importKey('raw', enc.encode(pw.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function wrap(raw, pw, iter = ITER) {
    const salt = rand(16);
    return { v: 1, salt: b64(salt), iter, wrapped: b64(await seal(await fromPassword(pw, salt, iter), 'key', raw)) };
  }
  // Recovery code: 20 random letters and digits, 100 bits. That can't be guessed, so few rounds are enough.
  // 0, 1, I and O are left out because they are misread on paper.
  const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', plainCode = s => s.toUpperCase().replace(/[^0-9A-Z]/g, '');
  const newCode = () => [...rand(20)].map(b => ABC[b & 31]).join('').replace(/.{4}(?=.)/g, '$&-');
  async function unwrap(meta, pw) {
    const k = await fromPassword(pw, un64(meta.salt), Math.min(5e6, Math.max(1e5, meta.iter | 0)));
    try { return await unseal(k, 'key', un64(meta.wrapped)); } catch { throw new Error('wrong'); }
  }

  /** Opens with the password, or with the recovery code. */
  async function unwrapAny(m, secret) {
    try { return await unwrap(m, secret); } catch (e) {
      const code = plainCode(secret);
      if (!m.rec || code.length !== 20) throw e;
      return unwrap(m.rec, code);
    }
  }

  let meta = null, raw = null, key = null, docs = [];
  // Writes run one after another, so two saves can never mix.
  let line = Promise.resolve();
  const inLine = work => { const p = line.then(work); line = p.catch(() => {}); return p; };
  const putMeta = async m => { await disk.put('meta', enc.encode(JSON.stringify(m))); meta = m; };
  const putIndex = async list => { await disk.put('index', await seal(key, 'index', enc.encode(JSON.stringify(list)))); docs = list; };
  async function openWith(r) {
    raw = r; key = await useKey(r);
    const u = await disk.get('index');
    docs = u ? JSON.parse(dec.decode(await unseal(key, 'index', u))) : [];
  }
  async function ready() {       // makes the key on the first save
    if (key) return;
    if (meta) throw new Error('locked');
    const r = rand(32);
    await putMeta({ v: 1, key: b64(r) });
    raw = r; key = await useKey(r); docs = [];
  }

  // Records of the extra screens, one of each kind; not shown as documents.
  const HIDDEN = ['sign', 'cv', 'me', 'sos'];

  return {
    HIDDEN,
    get docs() { return docs; },
    get locked() { return !!meta && !key; },
    get hasPassword() { return !!meta && !!meta.wrapped; },
    get hasRecovery() { return !!meta && !!meta.rec; },
    async init() {
      const u = await disk.get('meta');
      if (!u) return;
      meta = JSON.parse(dec.decode(u));
      if (meta.key) await openWith(un64(meta.key));
    },
    async unlock(pw) { await openWith(await unwrapAny(meta, pw)); },
    // The bare key, only for sealing it behind a fingerprint.
    rawKey: () => b64(raw),
    async openRaw(k) { await openWith(un64(k)); },
    lock() { if (this.hasPassword) { raw = key = null; docs = []; } },
    /** Sets or, with null, removes the password. Returns the new recovery code; an older one stops working. */
    setPassword: pw => inLine(async () => {
      if (meta && !key) throw new Error('locked');
      const r = raw || rand(32);
      const code = pw ? newCode() : null;
      await putMeta(pw ? { ...await wrap(r, pw), rec: await wrap(r, plainCode(code), 100000) } : { v: 1, key: b64(r) });
      if (!key) { raw = r; key = await useKey(r); }
      return code;
    }),
    /** A new recovery code for the same password. */
    newRecovery: () => inLine(async () => {
      if (!key) throw new Error('locked');
      const code = newCode();
      await putMeta({ ...meta, rec: await wrap(raw, plainCode(code), 100000) });
      return code;
    }),
    /** sides: [{blob, w, h}] or {id, w, h} for pictures that are already stored. */
    save: (doc, sides) => inLine(async () => {
      await ready();
      const old = docs.find(d => d.id === doc.id), kept = [];
      for (const s of sides) {
        if (s.id) { kept.push({ id: s.id, w: s.w, h: s.h }); continue; }
        const id = 'x' + [...rand(12)].map(b => b.toString(16).padStart(2, '0')).join('');
        await disk.put(id, await seal(key, id, new Uint8Array(await s.blob.arrayBuffer())));
        kept.push({ id, w: s.w, h: s.h });
      }
      const next = { ...doc, id: doc.id || 'd' + Date.now().toString(36) + rand(3).join(''), sides: kept };
      await putIndex(old ? docs.map(d => d === old ? next : d) : [...docs, next]);
      if (old) for (const s of old.sides) if (!kept.some(k => k.id === s.id)) await disk.del(s.id);
      return next;
    }),
    async side(id) {
      if (!key) throw new Error('locked');
      return new Blob([await unseal(key, id, await disk.get(id))], { type: 'image/jpeg' });
    },
    remove: id => inLine(async () => {
      const d = docs.find(x => x.id === id);
      if (!d) return;
      await putIndex(docs.filter(x => x !== d));
      for (const s of d.sides) await disk.del(s.id);
    }),
    /** One file: a readable header, then the sealed index and pictures. The key inside is wrapped by pw. */
    backup: pw => inLine(async () => {
      const ids = ['index', ...docs.flatMap(d => d.sides.map(s => s.id))], files = [], parts = [];
      for (const id of ids) { const u = await disk.get(id); files.push([id, u.length]); parts.push(new Blob([u])); }
      const head = enc.encode(JSON.stringify({ meta: { ...await wrap(raw, pw), rec: meta.rec }, files })), len = new Uint8Array(4);
      new DataView(len.buffer).setUint32(0, head.length);
      return new Blob([MAGIC, len, head, ...parts], { type: 'application/octet-stream' });
    }),
    /** Adds the documents of a backup to the ones here. */
    async restore(file, pw) {
      const m = MAGIC.length, bytes = async (a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer());
      if (dec.decode(await bytes(0, m)) !== MAGIC) throw new Error('notBackup');
      const n = new DataView((await bytes(m, m + 4)).buffer).getUint32(0);
      if (n > 5e6) throw new Error('notBackup');
      const head = JSON.parse(dec.decode(await bytes(m + 4, m + 4 + n)));
      const k = await useKey(await unwrapAny(head.meta, pw)), at = {};
      let pos = m + 4 + n;
      for (const [id, size] of head.files) { at[id] = [pos, pos + size]; pos += size; }
      const list = JSON.parse(dec.decode(await unseal(k, 'index', await bytes(...at.index))));
      let count = 0;
      for (const d of list) {
        const hidden = HIDDEN.includes(d.kind), sides = [];
        if (hidden && docs.some(x => x.kind === d.kind)) continue;        // what is here now stays
        for (const s of d.sides) sides.push({ blob: new Blob([await unseal(k, s.id, await bytes(...at[s.id]))]), w: s.w, h: s.h });
        await this.save({ ...d, id: null }, sides);
        if (!hidden) count++;
      }
      return count;
    }
  };
})();

/** Hands a blob to the Android app; place() then gives it its place there. One at a time, as they share one waiting file. */
let handLine = Promise.resolve();
function handOver(blob, place) {
  const p = handLine.then(async () => { await sendBytes(blob); if (!place()) throw new Error('space'); });
  handLine = p.catch(() => {});
  return p;
}
/** The bytes go in base64 pieces. */
async function sendBytes(blob) {
  const N = window.LiyawiliNative, step = 393216;      // a multiple of 3, so the pieces join cleanly
  if (!N.begin()) throw new Error('space');
  for (let i = 0; i < blob.size; i += step) {
    const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob.slice(i, i + step)); });
    if (!N.chunk(url.slice(url.indexOf(',') + 1))) throw new Error('space');
  }
}
