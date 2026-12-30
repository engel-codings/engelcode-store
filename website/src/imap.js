// Postfach support@engelcodehub.de für das Studio. Der Server ist nur die Leitung zu STRATO: Er meldet sich an, holt Rohdaten und gibt sie weiter.
// Gelesen und zerlegt werden die E-Mails erst im Browser des Owners. Hier wird nichts gespeichert. Das Passwort liegt nur als Geheimnis MAIL_PASS bei Cloudflare.
import { connect } from 'cloudflare:sockets';
const enc = new TextEncoder(), dec = new TextDecoder(), latin = new TextDecoder('latin1');
const HOST = 'imap.strato.de', MAX = 20 * 1024 * 1024;
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
const NAMES = { sent: /^(inbox[./])?(sent( items| messages)?|gesendet(e.*)?)$/i, trash: /^(inbox[./])?(trash|papierkorb|deleted( items| messages)?|gel&APY-scht.*)$/i, spam: /^(inbox[./])?(spam|junk.*|spamverdacht)$/i, archive: /^(inbox[./])?archiv(e|es)?$/i, drafts: /^(inbox[./])?(drafts|entw&APw-rfe)$/i };
const FLAGS = { sent: '\\sent', trash: '\\trash', spam: '\\junk', archive: '\\archive', drafts: '\\drafts' };
const quote = (s) => '"' + String(s).replace(/[\\"]/g, '\\$&') + '"';

class Imap {
  constructor(sock) { this.sock = sock; this.r = sock.readable.getReader(); this.w = sock.writable.getWriter(); this.buf = new Uint8Array(0); this.n = 0; this.caps = ''; }
  async more() { const { value, done } = await this.r.read(); if (done) throw new Error('STRATO hat die Verbindung beendet.'); const b = new Uint8Array(this.buf.length + value.length); b.set(this.buf); b.set(value, this.buf.length); this.buf = b; }
  async line() { let from = 0; for (;;) { const i = this.buf.indexOf(10, from); if (i >= 0) { const l = latin.decode(this.buf.subarray(0, i)).replace(/\r$/, ''); this.buf = this.buf.slice(i + 1); return l; } from = this.buf.length; if (from > 1e6) throw new Error('Unerwartete Antwort vom Postfach.'); await this.more(); } }
  async take(n) { if (n > MAX) throw new Error('Diese E-Mail ist zu groß für das Studio (über 20 MB). Öffne sie bei STRATO.'); const out = new Uint8Array(n); let p = Math.min(n, this.buf.length); out.set(this.buf.subarray(0, p)); this.buf = this.buf.slice(p); while (p < n) { const { value, done } = await this.r.read(); if (done) throw new Error('STRATO hat die Verbindung beendet.'); const k = Math.min(n - p, value.length); out.set(value.subarray(0, k), p); p += k; if (k < value.length) this.buf = value.slice(k); } return out; }
  /** Eine Antwort: Text mit Platzhaltern für angehängte Datenblöcke */
  async resp() { let t = await this.line(); const lits = []; for (let m; (m = /\{(\d+)\}$/.exec(t)); ) { lits.push(await this.take(+m[1])); t = t.slice(0, m.index) + `\u0001${lits.length - 1}\u0001` + (await this.line()); } return { t, lits }; }
  /** parts: Texte oder Uint8Array (werden als Datenblock geschickt, damit nichts als Befehl gelesen werden kann) */
  async cmd(...parts) {
    const tag = 'E' + ++this.n; let line = tag + ' '; const un = [];
    const wait = async () => { for (;;) { const x = await this.resp(); if (x.t.startsWith('+')) return true; if (x.t.startsWith(tag + ' ')) { this.fail(x.t, tag); return false; } un.push(x); } };
    for (const p of parts) { if (typeof p === 'string') line += p; else { await this.w.write(enc.encode(`${line}{${p.length}}\r\n`)); line = ''; if (!(await wait())) throw new Error('Postfach lehnt die Anfrage ab.'); await this.w.write(p); } }
    await this.w.write(enc.encode(line + '\r\n'));
    for (;;) { const x = await this.resp(); if (x.t.startsWith(tag + ' ')) { this.fail(x.t, tag); return un; } un.push(x); }
  }
  fail(t, tag) { if (!t.startsWith(tag + ' OK')) { const e = new Error('Postfach: ' + t.replace(/^E\d+ (NO|BAD) ?/, '').slice(0, 160)); e.auth = /AUTHENTICATIONFAILED|authentication fail|login fail|invalid cred/i.test(t); throw e; } }
}
async function open(env, host = HOST) {
  if (!env.MAIL_PASS) { const e = new Error('Das Postfach ist noch nicht verbunden.'); e.code = 'off'; throw e; }
  const sock = connect({ hostname: env.IMAP_HOST || host, port: Number(env.IMAP_PORT) || 993 }, { secureTransport: env.IMAP_PLAIN ? 'off' : 'on', allowHalfOpen: false }); const c = new Imap(sock);
  await c.line(); try { await c.cmd('LOGIN ', enc.encode(env.MAIL_USER), ' ', enc.encode(env.MAIL_PASS.trim())); } catch (e) { sock.close().catch(() => {}); if (e.auth || /Postfach:/.test(e.message)) { const x = new Error('STRATO nimmt das Passwort nicht an. Es muss das Passwort des Postfachs support@engelcodehub.de sein, nicht das vom STRATO-Kundenlogin. Antwort von STRATO: ' + e.message.replace('Postfach: ', '')); x.code = 'auth'; throw x; } throw e; }
  c.caps = (await c.cmd('CAPABILITY')).map((x) => x.t).join(' ').toUpperCase(); return c;
}
async function folders(c) {
  const l = []; for (const { t, lits } of await c.cmd('LIST "" "*"')) { const m = /^\* LIST \(([^)]*)\) (?:"(?:\\.|[^"])*"|NIL) (.+)$/i.exec(t); if (!m || /\\noselect/i.test(m[1])) continue; const q = /^\u0001(\d+)\u0001$/.exec(m[2]); const name = q ? latin.decode(lits[+q[1]]) : m[2].startsWith('"') ? m[2].slice(1, -1).replace(/\\(.)/g, '$1') : m[2]; l.push({ name, flags: m[1].toLowerCase() }); }
  const f = { inbox: 'INBOX' }; for (const k of Object.keys(FLAGS)) f[k] = (l.find((x) => x.flags.split(' ').includes(FLAGS[k])) || l.find((x) => NAMES[k].test(x.name)) || {}).name || ''; return f;
}
const uidList = (v) => [...new Set((Array.isArray(v) ? v : [v]).map(Number).filter((x) => Number.isInteger(x) && x > 0 && x < 2 ** 32))].slice(0, 100);
async function unseen(c) { const x = await c.cmd('STATUS INBOX (UNSEEN)'); return Number(/UNSEEN (\d+)/i.exec(x.map((y) => y.t).join(' '))?.[1] || 0); }

export async function mailbox(env, b) {
  const c = await open({ ...env, MAIL_USER: 'support@engelcodehub.de' });
  try {
    if (b.op === 'count') return { unseen: await unseen(c) };
    const f = await folders(c); const key = Object.hasOwn(f, b.folder) ? b.folder : 'inbox'; let box = f[key];
    if (b.op === 'list') {
      const have = Object.keys(f).filter((k) => f[k]); if (!box) return { folders: have, total: 0, items: [], unseen: await unseen(c) };
      const n = await unseen(c); await c.cmd('EXAMINE ' + quote(box)); const q = String(b.q || '').trim().slice(0, 80);
      const found = await (q ? c.cmd(`UID SEARCH CHARSET UTF-8 UNDELETED ${b.unseen ? 'UNSEEN ' : ''}TEXT `, enc.encode(q)) : c.cmd(`UID SEARCH UNDELETED${b.unseen ? ' UNSEEN' : ''}`));
      const all = found.filter((x) => /^\* SEARCH/i.test(x.t)).flatMap((x) => x.t.slice(8).trim().split(/\s+/)).map(Number).filter(Boolean).sort((x, y) => y - x); const page = Math.max(0, Number(b.page) || 0), ids = all.slice(page * 30, page * 30 + 30); const items = [];
      if (ids.length) for (const { t, lits } of await c.cmd(`UID FETCH ${ids.join(',')} (UID FLAGS INTERNALDATE RFC822.SIZE BODY.PEEK[HEADER.FIELDS (FROM TO REPLY-TO SUBJECT DATE MESSAGE-ID CONTENT-TYPE)])`)) { const uid = Number(/\bUID (\d+)/.exec(t)?.[1]); if (!uid || !lits.length) continue; const fl = (/FLAGS \(([^)]*)\)/i.exec(t)?.[1] || '').toLowerCase(); items.push({ uid, seen: fl.includes('\\seen'), answered: fl.includes('\\answered'), star: fl.includes('\\flagged'), size: Number(/RFC822\.SIZE (\d+)/.exec(t)?.[1] || 0), date: /INTERNALDATE "([^"]+)"/.exec(t)?.[1] || '', head: b64(lits.at(-1)) }); }
      return { folders: have, total: all.length, page, unseen: n, items: items.sort((x, y) => y.uid - x.uid) };
    }
    if (!box) throw new Error('Diesen Ordner gibt es im Postfach nicht.'); const ids = uidList(b.uid); if (!ids.length) throw new Error('Keine E-Mail ausgewählt.'); await c.cmd('SELECT ' + quote(box));
    if (b.op === 'read') { const x = (await c.cmd(`UID FETCH ${ids[0]} (UID FLAGS BODY.PEEK[])`)).find((y) => y.lits.length); if (!x) throw new Error('Diese E-Mail gibt es nicht mehr.'); await c.cmd(`UID STORE ${ids[0]} +FLAGS.SILENT (\\Seen)`); return { raw: x.lits.at(-1) }; }
    if (b.op === 'flag') { const k = { seen: '\\Seen', star: '\\Flagged', answered: '\\Answered' }[b.flag]; if (!k) throw new Error('Unbekannt'); await c.cmd(`UID STORE ${ids.join(',')} ${b.on ? '+' : '-'}FLAGS.SILENT (${k})`); return { ok: true, unseen: await unseen(c) }; }
    if (b.op === 'move') {
      if (!['inbox', 'archive', 'trash', 'spam'].includes(b.to) || b.to === key) throw new Error('Unbekannter Ordner'); let to = f[b.to]; if (!to) { to = { archive: 'Archiv', trash: 'Papierkorb', spam: 'Spam' }[b.to]; await c.cmd('CREATE ' + quote(to)); }
      const u = ids.join(','); if (/ MOVE\b/.test(c.caps)) await c.cmd(`UID MOVE ${u} ${quote(to)}`); else { await c.cmd(`UID COPY ${u} ${quote(to)}`); await c.cmd(`UID STORE ${u} +FLAGS.SILENT (\\Deleted)`); if (/UIDPLUS/.test(c.caps)) await c.cmd(`UID EXPUNGE ${u}`); } return { ok: true, unseen: await unseen(c) };
    }
    throw new Error('Unbekannt');
  } finally { try { await c.cmd('LOGOUT'); } catch {} c.sock.close().catch(() => {}); }
}
/** Verschickte E-Mail unter „Gesendet“ ablegen und das Original als beantwortet markieren */
export async function filed(env, raw, answered) {
  const c = await open({ ...env, MAIL_USER: 'support@engelcodehub.de' });
  try { const f = await folders(c); if (!f.sent) { f.sent = 'Sent'; await c.cmd('CREATE "Sent"'); } await c.cmd(`APPEND ${quote(f.sent)} (\\Seen) `, enc.encode(raw)); const u = uidList(answered?.uid)[0], box = Object.hasOwn(f, answered?.folder || '') && f[answered.folder]; if (u && box) { await c.cmd('SELECT ' + quote(box)); await c.cmd(`UID STORE ${u} +FLAGS.SILENT (\\Answered \\Seen)`); } return true; }
  finally { try { await c.cmd('LOGOUT'); } catch {} c.sock.close().catch(() => {}); }
}
export const checkBox = async (env) => { const c = await open({ ...env, MAIL_USER: 'support@engelcodehub.de' }); try { return { unseen: await unseen(c) }; } finally { c.sock.close().catch(() => {}); } };
