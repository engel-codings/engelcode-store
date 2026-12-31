// EngelCode – Website-Server (Cloudflare Worker)
// Liefert die Website aus und verschickt E-Mails über Gmail: Rechnungen nach dem Freischalten, Hinweise zu Käufen und Strafen.
// Nur das Owner-Konto darf E-Mails auslösen (geprüft über das Firebase-Anmeldetoken). Das Gmail-App-Passwort liegt als
// geheimer Wert bei Cloudflare (SMTP_PASS) – nie im Code und nie im Browser.
import { WorkerMailer } from 'worker-mailer';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { BanStore, hashes, store } from './devices.js';
import { site } from './seo.js';
import { mailbox, filed, checkBox } from './imap.js';
import { ping, setNews, forgotten, unsubscribe } from './account.js';
import { campRun, campAdmin } from './newsletter.js';
export { BanStore };

const PROJECT = 'orbit-game-8f095';
const OWNER = 'ut9GJlm8XyZZNhBjwZzsA81vnKj2';
const DB = 'https://orbit-game-8f095-default-rtdb.europe-west1.firebasedatabase.app';
const STORE_RAW = 'https://raw.githubusercontent.com/engel-codings/engelcode-store/main/catalog.json';
const SV = { '.sv': 'timestamp' };

const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Firebase-Anmeldung prüfen ----------
let JWKS = null, JWKS_T = 0;
const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
async function verify(token) {
  const [h, p, sig] = String(token || '').split('.'); if (!sig) throw new Error('Nicht angemeldet');
  let head, pay; try { head = JSON.parse(new TextDecoder().decode(b64u(h))); pay = JSON.parse(new TextDecoder().decode(b64u(p))); } catch { throw new Error('Ungültige Anmeldung'); }
  if (!JWKS || Date.now() - JWKS_T > 3600e3) { JWKS = (await (await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')).json()).keys; JWKS_T = Date.now(); }
  const jwk = JWKS.find((k) => k.kid === head.kid); if (!jwk || head.alg !== 'RS256') throw new Error('Ungültige Anmeldung');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(sig), new TextEncoder().encode(`${h}.${p}`));
  const now = Date.now() / 1000;
  if (!ok || pay.aud !== PROJECT || pay.iss !== `https://securetoken.google.com/${PROJECT}` || pay.exp < now || !pay.sub) throw new Error('Ungültige Anmeldung');
  return pay.sub;
}
async function fb(token, method, path, body, headers = {}) {
  const r = await fetch(`${DB}/${path}.json?auth=${token}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); if (!r.ok) { const e = new Error(`Datenbank ${r.status}`); e.status = r.status; throw e; }
  return { data: t ? JSON.parse(t) : null, etag: r.headers.get('ETag') };
}

// ---------- E-Mail ----------
const SUPPORT = 'support@engelcodehub.de';
// Sobald bei Cloudflare das Geheimnis MAIL_PASS (Passwort des STRATO-Postfachs) liegt, kommen alle E-Mails direkt von support@engelcodehub.de.
// Bis dahin verschickt Gmail, Antworten landen trotzdem bei support@engelcodehub.de.
const mailBox = (env) => (env.MAIL_PASS ? { host: 'smtp.strato.de', user: SUPPORT, pass: env.MAIL_PASS.trim() } : env.SMTP_USER && env.SMTP_PASS ? { host: 'smtp.gmail.com', user: env.SMTP_USER, pass: env.SMTP_PASS } : null);
// Datenschutzhinweis (Art. 13 DSGVO): hängt an jeder E-Mail an Kunden, nicht an Meldungen an das eigene Postfach.
const PRIVACY_PDF = 'Datenschutzhinweis EngelCodeHub.pdf'; let privPdf = null;
async function withPrivacy(env, list = []) {
  if (list.some((a) => a.filename === PRIVACY_PDF)) return list;
  try { if (!privPdf) { const r = await env.ASSETS.fetch('https://engelcodehub.de/assets/dokumente/datenschutzhinweis-engelcodehub.pdf'); const b = Buffer.from(await r.arrayBuffer()); if (!r.ok || b.subarray(0, 5).toString() !== '%PDF-') throw new Error('PDF fehlt'); privPdf = b.toString('base64'); }
    return [...list, { filename: PRIVACY_PDF, mimeType: 'application/pdf', content: privPdf }]; } catch (e) { console.log('Datenschutzhinweis', e.message); return list; } // lieber ohne Anhang als gar nicht senden
}
async function sendMail(env, { to, name, subject, html, text, attachments, reply, headers, privacy = true }) {
  if (privacy && to !== SUPPORT) attachments = await withPrivacy(env, attachments);
  let m = mailBox(env); if (!m) throw new Error('E-Mail ist noch nicht eingerichtet.'); html = await legalLine(html); text = toText(html);
  const dial = (x) => WorkerMailer.connect({ host: x.host, port: 465, secure: true, authType: ['plain', 'login'], credentials: { username: x.user, password: x.pass } }); let mailer;
  try { mailer = await dial(m); } catch (e) { const g = env.MAIL_PASS && mailBox({ ...env, MAIL_PASS: '' }); if (!g) throw e; m = g; mailer = await dial(m); } // STRATO nicht erreichbar oder Passwort falsch: Rechnungen und Antworten gehen trotzdem raus
  try { await mailer.send({ from: { name: 'EngelCode', email: m.user }, to: { name: name || to, email: to }, reply: reply || { name: 'EngelCode Support', email: SUPPORT }, subject, html, text, attachments, ...(headers ? { headers } : {}) }); }
  finally { try { await mailer.close(); } catch {} }
  return m.user;
}
// Gemeinsame Vorlage aller E-Mails: Banner, Inhalt, Impressum und Datenschutz. Tabellen und Stile direkt im Element, weil Outlook sonst nichts anzeigt.
const WEB = 'https://engelcodehub.de'; const MF = "font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const mailBtn = (text, url) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td bgcolor="#0b0b0d" style="border-radius:10px"><a href="${esc(url)}" style="display:inline-block;padding:14px 26px;${MF};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none">${esc(text)}</a></td></tr></table>`;
function shell(title, body, foot = '', o = {}) {
  const en = o.lang === 'en'; const lk = (t, u) => `<a href="${WEB}${u}" style="color:#52525b;text-decoration:underline">${t}</a>`;
  return `<!doctype html><html lang="${en ? 'en' : 'de'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title></head><body style="margin:0;padding:0;background:#ececef;${MF};color:#18181b">
  <div style="display:none;max-height:0;overflow:hidden">${esc(o.pre || title)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ececef"><tr><td align="center" style="padding:28px 12px">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="width:100%;max-width:600px;border-radius:16px;overflow:hidden;border:1px solid #dedee3">
  <tr><td bgcolor="#0b0b0d" style="line-height:0"><a href="${WEB}/" style="color:#ffffff;text-decoration:none"><img src="${WEB}/assets/mail-banner.jpg" width="600" alt="ENGELCODE HUB" style="display:block;width:100%;max-width:600px;height:auto;border:0;color:#ffffff;font:700 24px/80px Arial,sans-serif;text-align:center"></a></td></tr>
  <tr><td style="padding:32px 32px 26px;font-size:15px;line-height:1.65;color:#18181b">${o.ticket ? `<div style="font-size:12px;color:#71717a;margin-bottom:8px">${en ? 'Request' : 'Anfrage'} <b style="color:#18181b">${esc(o.ticket)}</b></div>` : ''}<h1 style="font-size:22px;line-height:1.3;margin:0 0 16px">${esc(title)}</h1>${body}</td></tr>
  <tr><td bgcolor="#f7f7f8" style="padding:22px 32px;border-top:1px solid #e4e4e7;color:#71717a;font-size:12px;line-height:1.7">${foot ? foot + '<br><br>' : ''}<!--legal-->
  <br><br>${o.why || (en ? 'You receive this email because you contacted us or use an EngelCode account. It is not a newsletter.' : 'Du bekommst diese E-Mail, weil du uns geschrieben hast oder ein EngelCode-Konto nutzt. Sie ist kein Newsletter.')} ${en ? 'Our privacy policy explains how we use your data.' : 'Mehr dazu, wie wir deine Daten nutzen, steht in der Datenschutzerklärung.'}
  <br><br>${lk(en ? 'Website' : 'Website', '/')} &nbsp;·&nbsp; ${lk('Support', '/support')} &nbsp;·&nbsp; ${lk(en ? 'Privacy policy' : 'Datenschutz', '/datenschutz')} &nbsp;·&nbsp; ${lk(en ? 'Legal notice' : 'Impressum', '/impressum')}</td></tr></table></td></tr></table></body></html>`;
}
async function legalLine(html) { // Anbieterangaben kommen aus dem Studio (Rechtliches), damit sie überall gleich sind
  const dark = html.includes('<!--legal-dark-->'); if (!dark && !html.includes('<!--legal-->')) return html; let c = {}; try { c = await (await fetch(STORE_RAW, { cf: { cacheTtl: 300, cacheEverything: true } })).json(); } catch {}
  const l = globalThis.ECPages.legal(c); return html.replace(dark ? '<!--legal-dark-->' : '<!--legal-->', `<b style="color:${dark ? '#d4d4d8' : '#3f3f46'}">${esc(l.brand)}</b> · ${esc([l.name, l.street, l.city, l.country].filter(Boolean).join(', '))}<br><a href="mailto:${esc(l.email)}" style="color:${dark ? '#a1a1aa' : '#52525b'}">${esc(l.email)}</a>`);
}
// ---------- Support-Antworten aus dem Studio ----------
const linkify = (t) => esc(t).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)]/g, (u) => `<a href="${u}" style="color:#15803d">${u}</a>`);
const paras = (t) => String(t).trim().split(/\n{2,}/).map((x) => (/^(\d+\.|[-•]) /.test(x.trim()) ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 14px">${x.trim().split('\n').map((l) => { const m = /^(\d+\.|[-•]) (.*)$/.exec(l.trim()) || [0, '', l]; return `<tr><td valign="top" style="padding:3px 10px 3px 0;font-size:15px;line-height:1.6;color:#15803d;font-weight:700">${m[1] === '-' ? '•' : esc(m[1])}</td><td style="padding:3px 0;font-size:15px;line-height:1.6">${linkify(m[2])}</td></tr>`; }).join('')}</table>` : `<p style="margin:0 0 14px;line-height:1.65">${linkify(x).replace(/\n/g, '<br>')}</p>`)).join('');
const MAILRE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;
// Verschickte Antwort als vollständige E-Mail für den Ordner „Gesendet“
const b64t = (t) => { const u = new TextEncoder().encode(t); let x = ''; for (let i = 0; i < u.length; i += 32768) x += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(x); };
const wrap76 = (t) => t.replace(/.{76}/g, '$&\r\n'); const encW = (t) => (/^[\x20-\x7e]*$/.test(t) ? t : (t.match(/[\s\S]{1,14}/gu) || []).map((x) => `=?UTF-8?B?${b64t(x)}?=`).join('\r\n '));
function rawMail({ to, name, subject, html, text, attachments = [], headers = {} }) {
  const A = 'ec-a-' + crypto.randomUUID(), M = 'ec-m-' + crypto.randomUUID(); const part = (type, body) => `Content-Type: ${type}\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap76(body)}\r\n`;
  const alt = `Content-Type: multipart/alternative; boundary="${A}"\r\n\r\n--${A}\r\n${part('text/plain; charset=utf-8', b64t(text))}--${A}\r\n${part('text/html; charset=utf-8', b64t(html))}--${A}--\r\n`;
  const head = [`From: EngelCode <${SUPPORT}>`, `To: ${name && name !== to ? `${encW(name.replace(/["<>\\]/g, ''))} ` : ''}<${to}>`, `Subject: ${encW(subject)}`, `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`, ...Object.entries(headers).map(([k, v]) => `${k}: ${v}`), 'MIME-Version: 1.0'].join('\r\n');
  return `${head}\r\n${attachments.length ? `Content-Type: multipart/mixed; boundary="${M}"\r\n\r\n--${M}\r\n${alt}${attachments.map((a) => `--${M}\r\nContent-Disposition: attachment; filename="${a.filename}"\r\n${part(a.mimeType, a.content)}`).join('')}--${M}--\r\n` : alt}`;
}
function files(l) { // Anhänge aus dem Studio: höchstens 5 Stück, zusammen 6 MB
  const out = (Array.isArray(l) ? l : []).slice(0, 5).map((a) => ({ filename: String(a?.name || 'Datei').normalize('NFC').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/[^\w. ()-]/g, '_').slice(-80) || 'Datei', mimeType: /^[\w.+-]+\/[\w.+-]+$/.test(a?.type || '') ? a.type : 'application/octet-stream', content: String(a?.data || '') }));
  if (out.some((a) => !a.content || !/^[A-Za-z0-9+/]+={0,2}$/.test(a.content))) throw new Error('Ein Anhang konnte nicht gelesen werden.'); if (out.reduce((n, a) => n + a.content.length, 0) > 8.1e6) throw new Error('Die Anhänge sind zusammen größer als 6 MB.'); return out;
}
/** b.own = eigene Nachricht: nur der Text, genau wie geschrieben */
async function supportMail(env, b, send) {
  const to = line(b.to, 120), name = line(b.name, 80), subject = line(b.subject, 160), text = String(b.text || '').trim().slice(0, 8000), quote = String(b.quote || '').trim().slice(0, 4000), ticket = /^EC-[A-Z0-9]{6}$/.test(b.ticket || '') ? b.ticket : '', en = b.lang === 'en';
  if (send) { if (!MAILRE.test(to)) throw new Error('Bitte gib eine gültige E-Mail-Adresse ein.'); if (!subject) throw new Error('Bitte gib einen Betreff ein.'); if (text.length < 5) throw new Error('Bitte schreib eine Antwort.'); }
  const sign = line(b.sign, 60) || 'EngelCode Support', own = !!b.own, head = line(b.head, 120), pic = /^https:\/\/[^\s"'<>]+$/.test(b.img || '') ? `<img src="${esc(b.img)}" alt="" width="536" style="display:block;width:100%;max-width:536px;height:auto;border-radius:12px;margin:0 0 18px">` : ''; const btn = b.btnText && /^https:\/\/\S+$/.test(b.btnUrl || '') ? mailBtn(line(b.btnText, 60), b.btnUrl) : '';
  const html = await legalLine(shell(head || subject || (en ? 'Your request' : 'Deine Anfrage'), `${pic}${own ? '' : `<p style="margin:0 0 14px">${en ? 'Hello' : 'Hallo'}${name ? ' ' + esc(name) : ''},</p>`}${paras(text)}${btn}${own ? '' : `<p style="margin:22px 0 0">${en ? 'Kind regards' : 'Viele Grüße'}<br><b>${esc(sign)}</b></p>
    <p style="margin:18px 0 0;font-size:13px;color:#71717a">${en ? 'Any more questions? Just reply to this email.' : 'Noch Fragen? Antworte einfach auf diese E-Mail.'}</p>`}${quote ? `<div style="margin-top:24px;padding:14px 18px;border-left:3px solid #d4d4d8;background:#fafafa;font-size:13px;line-height:1.6;color:#71717a"><b>${en ? 'Your message' : 'Deine Nachricht'}</b><br>${esc(quote).replace(/\n/g, '<br>')}</div>` : ''}`, '', { ticket, lang: b.lang, pre: text.replace(/\s+/g, ' ').slice(0, 110) }));
  if (!send) return { html }; const subj = subject + (ticket && !subject.includes(ticket) ? ` [${ticket}]` : '');
  const privacy = b.privacy !== false, attachments = privacy ? await withPrivacy(env, files(b.files)) : files(b.files), ref = /^<[^<>\s]{3,300}>$/.test(b.ref || '') ? b.ref : ''; const headers = { 'Message-ID': `<${crypto.randomUUID()}@engelcodehub.de>`, ...(ref ? { 'In-Reply-To': ref, References: ref } : {}) }; const mail = { to, name, subject: subj, html, text: toText(html), attachments, headers, privacy };
  const from = await sendMail(env, mail); let copy = false;
  if (env.MAIL_PASS) try { copy = await filed(env, rawMail(mail), b.uid ? { uid: b.uid, folder: b.folder } : null); } catch {}
  else if (b.copy !== false) try { await sendMail(env, { to: SUPPORT, name: 'EngelCode Support', subject: `[Gesendet an ${to}] ${subj}`.slice(0, 200), html, text: toText(html), attachments }); copy = true; } catch {}
  return { ok: true, email: to, copy, from };
}
const newTicket = () => 'EC-' + [...crypto.getRandomValues(new Uint8Array(6))].map((x) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('');
const linkData = (o) => { const u = new TextEncoder().encode(JSON.stringify(o)); let t = ''; for (const x of u) t += String.fromCharCode(x); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const toText = (html) => html.replace(/<head>[\s\S]*?<\/head>/, '').replace(/<div style="display:none[^>]*>[^<]*<\/div>/, '').replace(/<a href="(https?:[^"]+)"[^>]*>([^<]+)<\/a>/g, (m, u, t) => (u === t ? t : `${t} (${u})`)).replace(/<br\s*\/?>/g, '\n').replace(/<\/td><td/g, ' </td><td').replace(/<\/(p|tr|h1|h2|li|div)>/g, '\n').replace(/<[^>]+>/g, '').replace(/[ \t]*\n[ \t]*/g, '\n').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();

// ---------- Rechnung ----------
const money = (n, cur = 'EUR') => new Intl.NumberFormat('de-DE', { style: 'currency', currency: cur }).format(n || 0);
const deDate = (d) => new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' });
function amounts(price, settings) {
  const gross = Math.round((Number(price) || 0) * 100) / 100;
  if (settings.taxMode === 'ust') { const rate = Number(settings.vatRate) || 19; const net = Math.round((gross / (1 + rate / 100)) * 100) / 100; return { gross, net, vat: Math.round((gross - net) * 100) / 100, rate }; }
  return { gross, net: gross, vat: 0, rate: 0 };
}
async function nextNumber(token) {
  const year = new Date().toLocaleString('de-DE', { year: 'numeric', timeZone: 'Europe/Berlin' });
  for (let i = 0; i < 8; i++) {
    const cur = await fb(token, 'GET', 'billing/counter', undefined, { 'X-Firebase-ETag': 'true' });
    const c = cur.data && cur.data.year === year ? cur.data : { year, n: 0 };
    const next = { year, n: (c.n || 0) + 1 };
    try { await fb(token, 'PUT', 'billing/counter', next, { 'if-match': cur.etag }); return `RE-${year}-${String(next.n).padStart(4, '0')}`; }
    catch (e) { if (e.status !== 412) throw e; }
  }
  throw new Error('Rechnungsnummer konnte nicht vergeben werden – bitte erneut versuchen.');
}
async function invoicePdf(inv, s) {
  const pdf = await PDFDocument.create(); const page = pdf.addPage([595.28, 841.89]);
  const f = await pdf.embedFont(StandardFonts.Helvetica); const fb2 = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = (t) => String(t ?? '').replace(/[^\x20-\x7E\xA0-\xFF€–—„“”‚‘’…•]/g, '');
  const txt = (t, x, y, size = 10, font = f, color = rgb(0.1, 0.1, 0.12)) => page.drawText(W(t), { x, y, size, font, color });
  const right = (t, xr, y, size = 10, font = f) => txt(t, xr - font.widthOfTextAtSize(W(t), size), y, size, font);
  page.drawRectangle({ x: 0, y: 781, width: 595.28, height: 61, color: rgb(0.043, 0.043, 0.05) });
  txt('ENGELCODE', 50, 805, 20, fb2, rgb(1, 1, 1));
  txt(`${s.name} · ${String(s.address || '').replace(/\n/g, ', ')}`, 50, 752, 7.5, f, rgb(0.45, 0.45, 0.5));
  let y = 730; txt(inv.name || 'Kunde', 50, y, 11, fb2); y -= 14; txt(inv.email || '', 50, y, 10);
  txt('Rechnung', 380, 730, 20, fb2);
  [['Rechnungsnummer', inv.nr], ['Rechnungsdatum', deDate(inv.date)], ['Leistungsdatum', deDate(inv.date)], ['Kundennummer', inv.code || '']].forEach(([k, v], i) => { txt(k, 380, 704 - i * 15, 9, f, rgb(0.45, 0.45, 0.5)); right(v, 545, 704 - i * 15, 9, fb2); });
  y = 610; txt(`Vielen Dank für deinen Kauf bei EngelCode!`, 50, y, 11, fb2); y -= 16;
  txt('Wir stellen dir folgende Leistung in Rechnung:', 50, y, 10);
  y -= 34; page.drawRectangle({ x: 50, y: y - 6, width: 495, height: 22, color: rgb(0.95, 0.95, 0.96) });
  txt('Pos.', 58, y, 9, fb2); txt('Beschreibung', 95, y, 9, fb2); right('Menge', 400, y, 9, fb2); right('Betrag', 537, y, 9, fb2);
  y -= 26; txt('1', 58, y, 10); txt(inv.title, 95, y, 10, fb2); right('1', 400, y, 10); right(money(inv.amounts.gross, inv.currency), 537, y, 10);
  y -= 14; txt('Digitaler Inhalt (Spielelizenz), freigeschaltet im EngelCode Hub', 95, y, 8.5, f, rgb(0.45, 0.45, 0.5));
  if (inv.note) { y -= 12; txt(inv.note, 95, y, 8.5, f, rgb(0.45, 0.45, 0.5)); }
  y -= 22; page.drawLine({ start: { x: 50, y }, end: { x: 545, y }, thickness: 0.7, color: rgb(0.85, 0.85, 0.87) });
  y -= 20;
  if (inv.amounts.vat) { txt('Nettobetrag', 360, y, 10); right(money(inv.amounts.net, inv.currency), 537, y); y -= 15; txt(`enthaltene USt. ${inv.amounts.rate} %`, 360, y, 10); right(money(inv.amounts.vat, inv.currency), 537, y); y -= 18; }
  txt('Gesamtbetrag', 360, y, 12, fb2); right(money(inv.amounts.gross, inv.currency), 537, y, 12, fb2);
  y -= 40;
  if (s.taxMode !== 'ust') { txt('Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.', 50, y, 9.5); y -= 15; }
  txt(`Bezahlt am ${deDate(inv.paid || inv.date)} per ${inv.method || 'Zahlung'}${inv.ref ? ` (Verwendungszweck ${inv.ref})` : ''}.`, 50, y, 9.5); y -= 15;
  if (s.footer) for (const line of String(s.footer).split('\n').slice(0, 4)) { txt(line, 50, y, 9.5); y -= 13; }
  const fy = 70; page.drawLine({ start: { x: 50, y: fy + 34 }, end: { x: 545, y: fy + 34 }, thickness: 0.5, color: rgb(0.85, 0.85, 0.87) });
  const col1 = [s.name, ...String(s.address || '').split('\n')].filter(Boolean).slice(0, 4); const col2 = [s.contactEmail || '', s.taxId ? (s.taxMode === 'ust' ? 'USt-IdNr./St.-Nr.: ' : 'Steuernummer: ') + s.taxId : ''].filter(Boolean);
  col1.forEach((l, i) => txt(l, 50, fy + 20 - i * 11, 7.5, f, rgb(0.45, 0.45, 0.5))); col2.forEach((l, i) => txt(l, 320, fy + 20 - i * 11, 7.5, f, rgb(0.45, 0.45, 0.5)));
  return await pdf.saveAsBase64();
}
async function titleOf(item) {
  try { const c = await (await fetch(STORE_RAW, { cf: { cacheTtl: 60 } })).json(); const [g, d] = String(item).split('--'); const G = (c.games || []).find((x) => x.id === g); if (!G) return item; const D = d && (G.dlcs || []).find((x) => x.id === d); return D ? `${G.title} – ${D.title}` : G.title; } catch { return item; }
}
async function sendInvoice(env, token, { uid, item, resend }) {
  const s = (await fb(token, 'GET', 'billing/settings')).data || {};
  if (!s.name || !s.address) throw new Error('Bitte zuerst im Studio unter „Rechnungen“ Name und Anschrift eintragen – ohne Anschrift ist eine Rechnung in Deutschland nicht gültig.');
  const p = (await fb(token, 'GET', `purchases/${uid}/${item}`)).data;
  if (!p || p.status !== 'done') throw new Error('Diese Bestellung ist noch nicht freigeschaltet.');
  if (!(p.price > 0)) return { skipped: true, reason: 'Kostenlos freigeschaltet – keine Rechnung nötig.' };
  const priv = (await fb(token, 'GET', `private/${uid}`)).data || {}; const email = priv.email || p.email;
  if (!email) throw new Error('Für diesen Spieler ist keine E-Mail-Adresse bekannt.');
  let inv;
  if (p.invoice) { inv = (await fb(token, 'GET', `billing/invoices/${p.invoice}`)).data; }
  if (!inv) {
    const nr = await nextNumber(token);
    inv = { nr, uid, item, title: await titleOf(item), name: p.name || priv.name || '', email, code: p.ref ? p.ref.split('-')[1] : '', price: p.price, currency: p.currency || 'EUR', method: p.methodName || p.method || '', ref: p.ref || '', note: p.note || '', date: Date.now(), paid: p.handled || Date.now(), amounts: amounts(p.price, s), taxMode: s.taxMode || 'klein' };
    await fb(token, 'PUT', `billing/invoices/${nr}`, inv);
  } else if (!resend) return { nr: inv.nr, already: true };
  const pdf = await invoicePdf(inv, s);
  const html = shell(`Deine Rechnung ${inv.nr}`, `<p style="line-height:1.6">Hallo ${esc(inv.name || '')},</p><p style="line-height:1.6">vielen Dank für deinen Kauf! <b>${esc(inv.title)}</b> ist jetzt in deiner Bibliothek im EngelCode Hub freigeschaltet. Starte den Launcher – das Spiel steht zum Download bereit.</p>
    <table width="100%" cellpadding="8" cellspacing="0" style="border:1px solid #e4e4e7;border-radius:10px;margin:16px 0;font-size:14px"><tr><td style="color:#71717a">Rechnungsnummer</td><td align="right"><b>${esc(inv.nr)}</b></td></tr><tr><td style="color:#71717a">Produkt</td><td align="right">${esc(inv.title)}</td></tr>
    <tr><td style="color:#71717a">Betrag</td><td align="right"><b>${money(inv.amounts.gross, inv.currency)}</b></td></tr><tr><td style="color:#71717a">Bezahlt per</td><td align="right">${esc(inv.method)}</td></tr></table>
    <p style="line-height:1.6">Die Rechnung findest du als PDF im Anhang.</p><p style="line-height:1.6">Viel Spaß beim Spielen!<br>Dein EngelCode-Team</p>`,
    `${esc(s.name)} · ${esc(String(s.address).replace(/\n/g, ', '))}${s.contactEmail ? ' · ' + esc(s.contactEmail) : ''}${s.taxMode !== 'ust' ? '<br>Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.' : ''}`);
  await sendMail(env, { to: email, name: inv.name, subject: `Deine Rechnung ${inv.nr} – ${inv.title}`, html, text: toText(html), attachments: [{ filename: `Rechnung-${inv.nr}.pdf`, content: pdf, mimeType: 'application/pdf' }] });
  await fb(token, 'PATCH', `purchases/${uid}/${item}`, { invoice: inv.nr, invoiceSent: SV });
  await fb(token, 'PATCH', `billing/invoices/${inv.nr}`, { sent: SV, sentTo: email });
  return { ok: true, nr: inv.nr, email };
}

// ---------- Hinweise (Kauf abgelehnt, Verwarnung, Sperre) ----------
async function sendNotice(env, token, { uid, kind, reason = '', days = 0, item = '' }) {
  const priv = (await fb(token, 'GET', `private/${uid}`)).data || {}; const pl = (await fb(token, 'GET', `players/${uid}/name`).catch(() => ({ data: null }))).data;
  const email = priv.email; const name = pl || priv.name || ''; if (!email) throw new Error('Für diesen Spieler ist keine E-Mail-Adresse bekannt.');
  const title = item ? await titleOf(item) : ''; const p = item ? (await fb(token, 'GET', `purchases/${uid}/${item}`).catch(() => ({ data: null }))).data : null;
  const T = {
    reject: [`Deine Kaufanfrage für ${title}`, `<p>Hallo ${esc(name)},</p><p>leider konnten wir zu deiner Kaufanfrage für <b>${esc(title)}</b>${p?.ref ? ` (Verwendungszweck <b>${esc(p.ref)}</b>)` : ''} keine Zahlung finden.</p><p>Falls du schon bezahlt hast, antworte einfach auf diese E-Mail – wir kümmern uns darum.</p><p>Viele Grüße<br>EngelCode</p>`],
    revoke: [`Deine Lizenz für ${title}`, `<p>Hallo ${esc(name)},</p><p>deine Lizenz für <b>${esc(title)}</b> wurde entfernt${reason ? `: ${esc(reason)}` : ''}.</p><p>Bei Fragen antworte einfach auf diese E-Mail.</p><p>EngelCode</p>`],
    warn: ['Verwarnung für dein EngelCode-Konto', `<p>Hallo ${esc(name)},</p><p>du hast eine <b>Verwarnung</b> erhalten.</p><p>Grund: ${esc(reason)}</p><p>Bitte halte dich an die Regeln, sonst kann dein Konto gesperrt werden. Bei Fragen antworte einfach auf diese E-Mail.</p><p>EngelCode</p>`],
    tempban: ['Dein EngelCode-Konto wurde vorübergehend gesperrt', `<p>Hallo ${esc(name)},</p><p>dein Konto ist für <b>${Number(days) || 1} Tage</b> gesperrt.</p><p>Grund: ${esc(reason)}</p><p>Bei Fragen antworte einfach auf diese E-Mail.</p><p>EngelCode</p>`],
    permaban: ['Dein EngelCode-Konto wurde gesperrt', `<p>Hallo ${esc(name)},</p><p>dein Konto wurde <b>dauerhaft gesperrt</b>.</p><p>Grund: ${esc(reason)}</p><p>Wenn du glaubst, dass das ein Fehler ist, antworte auf diese E-Mail.</p><p>EngelCode</p>`],
    unban: ['Dein EngelCode-Konto ist wieder freigeschaltet', `<p>Hallo ${esc(name)},</p><p>deine Sperre wurde aufgehoben – du kannst wieder spielen und chatten.</p><p>EngelCode</p>`],
  }[kind];
  if (!T) throw new Error('Unbekannte Vorlage');
  const html = shell(T[0], T[1].replace(/<p>/g, '<p style="line-height:1.6">'));
  await sendMail(env, { to: email, name, subject: T[0], html, text: toText(html) });
  return { ok: true, email };
}

// ---------- EngelCode Shield: unterschriebener Ausweis ----------
// Bestätigt: Konto echt, nicht gesperrt, Spiel gekauft (falls kostenpflichtig). Unterschrift RSA-SHA256, privater Schlüssel = Geheimnis SHIELD_KEY.
// Aufbau: EC1.<base64url(JSON)>.<base64url(Unterschrift über "EC1.<base64url(JSON)>")>
const b64e = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const RSA = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
let PRIV = null, PUB = null;
async function shieldKeys(env) {
  if (!env.SHIELD_KEY) throw new Error('Shield-Schlüssel fehlt');
  if (!PRIV) {
    const der = Uint8Array.from(atob(env.SHIELD_KEY.trim()), (c) => c.charCodeAt(0));
    const k = await crypto.subtle.importKey('pkcs8', der, RSA, true, ['sign']); const j = await crypto.subtle.exportKey('jwk', k);
    PUB = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: j.n, e: j.e, alg: 'RS256', ext: true }, RSA, true, ['verify']); PRIV = k;
  }
  return { PRIV, PUB };
}
async function shieldPublic(env) { const { PUB } = await shieldKeys(env); const b = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('spki', PUB)))); return `-----BEGIN PUBLIC KEY-----\n${b.match(/.{1,64}/g).join('\n')}\n-----END PUBLIC KEY-----\n`; }
async function catalogNow() { const r = await fetch(STORE_RAW, { cf: { cacheTtl: 60, cacheEverything: true } }); if (!r.ok) throw new Error('Katalog nicht erreichbar'); return r.json(); }
// ---------- Sperren: Konto, PC und Internetanschluss ----------
const API_KEY = 'AIzaSyDehLuW3rirZSso_FjJzf6P1vxOjFIoGRs'; // öffentlicher Firebase-Schlüssel (steht auch im Launcher)
async function createdAt(token) { const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${API_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: token }) }); const d = await r.json().catch(() => ({})); return Number(d.users?.[0]?.createdAt) || 1; }
const activeBan = (b) => (b && (b.type === 'perma' || (Number(b.until) || 0) > Date.now()) ? { until: b.type === 'perma' ? null : Number(b.until), reason: b.reason || '' } : null);
async function deviceCheck(env, req, token, uid, hw) {
  const h = await hashes(env, req, hw); if (!uid) return store(env, 'check', h);
  let fbBan; try { fbBan = activeBan((await fb(token, 'GET', `moderation/${uid}/ban`)).data); } catch { fbBan = undefined; } // Datenbank kurz weg: vorhandene Sperren gelten weiter
  const a = { uid, ...h, fbBan, exempt: uid === OWNER }; let r = await store(env, 'check', a); if (r.needCreated) r = await store(env, 'check', { ...a, created: await createdAt(token) }); return r;
}
async function deviceAdmin(env, op, body) {
  const uid = String(body.uid || '').replace(/[^\w-]/g, '').slice(0, 128); if (!uid) throw new Error('Spieler fehlt'); if (uid === OWNER && op === 'ban') throw new Error('Das Owner-Konto kann nicht gesperrt werden.');
  return store(env, op, { uid, until: Number(body.until) || null, reason: String(body.reason || ''), device: body.device !== false, ip: body.ip !== false });
}

// ---------- Google-Anmeldung unter eigener Adresse ----------
// Google zeigt „Weiter zu <Adresse>“. Damit dort engelcodehub.de steht, reicht diese Website die Anmeldeseiten von Firebase durch.
// Google muss die Adresse aber erst erlauben (Google Cloud → Anmeldedaten → Weiterleitungs-URI). Bis dahin bleibt automatisch die alte Adresse aktiv, damit die Anmeldung nie ausfällt.
const OLD_LOGIN = `${PROJECT}.firebaseapp.com`, NEW_LOGIN = 'engelcodehub.de'; let loginAt = 0, loginOk = false;
async function authProxy(req, url) {
  if (!/^\/__\/(auth|firebase)\//.test(url.pathname) || !['GET', 'HEAD', 'POST'].includes(req.method)) return new Response('Nicht gefunden', { status: 404 });
  const h = new Headers(); for (const k of ['accept', 'accept-language', 'content-type', 'user-agent']) if (req.headers.get(k)) h.set(k, req.headers.get(k));
  const r = await fetch(`https://${OLD_LOGIN}${url.pathname}${url.search}`, { method: req.method, headers: h, body: req.method === 'POST' ? await req.arrayBuffer() : undefined, redirect: 'manual' });
  const out = new Headers(); for (const k of ['content-type', 'cache-control', 'location']) if (r.headers.get(k)) out.set(k, r.headers.get(k).replace(OLD_LOGIN, NEW_LOGIN)); out.set('x-robots-tag', 'noindex'); return new Response(r.body, { status: r.status, headers: out });
}
async function loginDomain() {
  if (Date.now() - loginAt > (loginOk ? 6 : 1) * 60e4 / 5) { // geprüft wird höchstens alle 2 bzw. 12 Minuten
    try {
      const d = await (await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:createAuthUri?key=${API_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ providerId: 'google.com', continueUri: `https://${NEW_LOGIN}/__/auth/handler` }) })).json();
      if (d.authUri) { const r = await fetch(d.authUri, { redirect: 'manual' }); const l = r.headers.get('location') || ''; loginOk = r.status === 302 && /^https:\/\/accounts\.google\.com\//.test(l) && !/\/error|authError/.test(l); loginAt = Date.now(); }
    } catch {}
  }
  return loginOk ? NEW_LOGIN : OLD_LOGIN;
}
// ---------- Formulare: Support und Widerruf (ohne Anmeldung) ----------
const line = (s, n) => String(s || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, n);
async function form(env, req, kind, b) {
  if (b.website) return { ok: true }; // Falle für Spam-Programme
  const name = line(b.name, 80), email = line(b.email, 120); if (!name) throw new Error('Bitte gib deinen Namen an.'); if (!/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(email)) throw new Error('Bitte gib eine gültige E-Mail-Adresse an.');
  const text = String(b.text || '').trim().slice(0, 4000), contract = line(b.contract, 200); if (kind === 'contact' ? text.length < 5 : !contract) throw new Error(kind === 'contact' ? 'Bitte schreib eine Nachricht.' : 'Bitte gib an, welchen Kauf du widerrufen möchtest.');
  if (!(await store(env, 'limit', { ip: (await hashes(env, req, [])).ip })).ok) throw new Error('Zu viele Nachrichten. Bitte versuche es später noch einmal oder schreib an ' + SUPPORT + '.');
  const when = new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'long', timeStyle: 'medium' }); const p = (t) => `<p style="line-height:1.6;white-space:pre-wrap">${t}</p>`; const reply = { name, email };
  if (kind === 'contact') {
    const topic = (globalThis.ECPages.TOPICS.find((x) => x[0] === b.topic) || [0, 'Allgemeine Frage'])[1]; const ticket = newTicket();
    const quick = `${WEB}/studio#antwort=${linkData({ to: email, name, topic: b.topic, topicName: topic, ticket, text: text.slice(0, 1200) })}`; // steht hinter dem #: wird nie an einen Server übertragen
    const html = shell('Neue Nachricht: ' + topic, p(`<b>Von:</b> ${esc(name)} (${esc(email)})\n<b>Eingang:</b> ${when}`) + `<div style="padding:16px 18px;border-left:3px solid #22c55e;background:#f7f7f8;white-space:pre-wrap">${esc(text)}</div>` + mailBtn('Schnell antworten', quick), '', { ticket, why: 'Diese Nachricht kommt vom Kontaktformular auf engelcodehub.de.' });
    await sendMail(env, { to: SUPPORT, name: 'EngelCode Support', reply, subject: `[Support] ${topic} – ${name} [${ticket}]`, html, text: toText(html) });
    const conf = shell('Wir haben deine Nachricht bekommen', p(`Hallo ${esc(name)},`) + p(`danke für deine Nachricht zum Thema <b>${esc(topic)}</b>. Wir lesen jede Anfrage selbst und melden uns so schnell wie möglich.`) + p('Möchtest du etwas ergänzen? Antworte einfach auf diese E-Mail.') + p('Viele Grüße\n<b>EngelCode Support</b>'), '', { ticket, why: 'Du bekommst diese E-Mail, weil diese Adresse im Kontaktformular auf engelcodehub.de angegeben wurde. Warst du das nicht, kannst du sie einfach löschen.' });
    try { await sendMail(env, { to: email, name, subject: `Wir haben deine Nachricht bekommen [${ticket}]`, html: conf, text: toText(conf) }); } catch {} return { ok: true, ticket };
  }
  const facts = p(`<b>Erklärung:</b> Hiermit widerrufe ich den unten genannten Vertrag.\n<b>Name:</b> ${esc(name)}\n<b>Vertrag:</b> ${esc(contract)}\n<b>E-Mail:</b> ${esc(email)}\n<b>Eingang:</b> ${when} Uhr`);
  const own = shell('Widerruf eingegangen', facts); await sendMail(env, { to: SUPPORT, name: 'EngelCode Support', reply, subject: `[Widerruf] ${contract} – ${name}`.slice(0, 200), html: own, text: toText(own) });
  const html = shell('Dein Widerruf ist eingegangen', p('Hallo ' + esc(name) + ',') + p('wir bestätigen den Eingang deines Widerrufs mit folgendem Inhalt:') + facts + p('Wir prüfen ihn jetzt und melden uns bei dir. Diese E-Mail bestätigt nur den Eingang.'));
  let mailed = true; try { await sendMail(env, { to: email, name, subject: 'Eingangsbestätigung deines Widerrufs', html, text: toText(html) }); } catch { mailed = false; } return { ok: true, when, mailed };
}

async function shieldPass(env, token, uid, body, req) {
  const game = String(body.game || '').replace(/[^\w-]/g, '').slice(0, 60); const nonce = String(body.nonce || '').replace(/[^\w-]/g, '').slice(0, 64);
  const [cat, ban, name] = await Promise.all([catalogNow(), fb(token, 'GET', `moderation/${uid}/ban`).then((r) => r.data).catch((e) => { if (e.status === 401) return null; throw e; }), fb(token, 'GET', `players/${uid}/name`).then((r) => r.data).catch(() => null)]);
  const now = Date.now();
  if (ban && (ban.type === 'perma' || (Number(ban.until) || 0) > now)) return json({ error: 'Konto gesperrt', reason: 'banned' }, 403);
  const g = (cat.games || []).find((x) => x.id === game); if (!g) return json({ error: 'Unbekanntes Spiel', reason: 'unknown_game' }, 404);
  const dev = await deviceCheck(env, req, token, uid, body.hw).catch(() => ({ ok: true })); if (!dev.ok) return json({ error: 'Gesperrt', reason: 'banned', why: dev.why, until: dev.until }, 403);
  const paid = !!(g.pricing && g.pricing.paid);
  // Demo: braucht keine Lizenz. Der Ausweis sagt es dem Spiel und den Spielservern (demo: true), damit niemand damit die Vollversion öffnet
  const demo = body.demo === true && !!(g.demo && g.demo.version);
  if (body.demo === true && !demo) return json({ error: 'Keine Demo', reason: 'not_owned' }, 402);
  if (paid && !demo && uid !== OWNER) { const lic = (await fb(token, 'GET', `licenses/${uid}/${game}`)).data; if (!lic) return json({ error: 'Nicht gekauft', reason: 'not_owned' }, 402); }
  const { PRIV: key } = await shieldKeys(env); const iat = Math.floor(now / 1000);
  const p = { v: 1, uid, name: String(name || '').slice(0, 20), game, ver: String(body.version || '').slice(0, 20), latest: (demo ? g.demo.version : g.version) || '', paid, ...(demo ? { demo: true } : {}), nonce, iat, exp: iat + 7 * 86400 };
  const head = `EC1.${b64e(new TextEncoder().encode(JSON.stringify(p)))}`;
  return json({ pass: `${head}.${b64e(await crypto.subtle.sign(RSA.name, key, new TextEncoder().encode(head)))}`, exp: p.exp });
}
// Für Spielserver, die nicht selbst rechnen wollen: Ausweis hinschicken, Antwort sagt ob echt
async function shieldVerify(env, body) {
  const [v, p, sig] = String(body.pass || '').split('.'); if (v !== 'EC1' || !sig) return json({ ok: false, reason: 'format' });
  const { PUB: key } = await shieldKeys(env); let ok = false, d = null;
  try { ok = await crypto.subtle.verify(RSA.name, key, b64u(sig), new TextEncoder().encode(`${v}.${p}`)); d = JSON.parse(new TextDecoder().decode(b64u(p))); } catch {}
  const now = Date.now() / 1000; if (!ok || !d) return json({ ok: false, reason: 'signature' }); if (d.exp < now) return json({ ok: false, reason: 'expired' });
  if (body.game && d.game !== body.game) return json({ ok: false, reason: 'wrong_game' }); if (body.nonce && d.nonce !== body.nonce) return json({ ok: false, reason: 'nonce' });
  if (body.maxAge && now - d.iat > Number(body.maxAge)) return json({ ok: false, reason: 'too_old' });
  return json({ ok: true, uid: d.uid, name: d.name, game: d.game, ver: d.ver, demo: !!d.demo, iat: d.iat, exp: d.exp });
}

// Werkzeug für die Konto-E-Mails (src/account.js)
const accountKit = (env) => ({ API_KEY, WEB, STORE_RAW, esc, shell, btn: mailBtn, fb, money, titleOf, paras, legal: legalLine, mail: (m) => sendMail(env, m) });
export default {
  async scheduled(_e, env, ctx) { ctx.waitUntil(campRun(env, accountKit(env)).then((r) => (r.sent || r.fail) && console.log('E-Mail-Zentrale', JSON.stringify(r))).catch((e) => console.log('E-Mail-Zentrale', e.message))); },
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname === '/googled58380a4f7009987.html') return new Response('google-site-verification: googled58380a4f7009987.html', { headers: { 'content-type': 'text/html' } }); // Inhabernachweis für Google, nicht löschen
    if (url.pathname.startsWith('/__/')) return authProxy(req, url);
    if (url.pathname === '/api/auth/domain') return Response.json({ domain: await loginDomain() }, { headers: { 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=60' } });
    if (!url.pathname.startsWith('/api/')) return site(req, env);
    if (url.pathname === '/api/mail/abmelden') return unsubscribe(env, req, url);
    if (url.pathname === '/api/mail/status') return json({ configured: !!mailBox(env), from: mailBox(env)?.user || null, own: !!env.MAIL_PASS });
    if (url.pathname === '/api/shield/key') { try { return new Response(await shieldPublic(env), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*' } }); } catch (e) { return json({ error: e.message }, 500); } }
    if (req.method !== 'POST') return json({ error: 'Nur POST' }, 405);
    if (Number(req.headers.get('content-length') || 0) > (url.pathname === '/api/mail/support' ? 9e6 : 128 * 1024)) return json({ error: 'Zu groß' }, 413);
    if (url.pathname === '/api/shield/verify') return shieldVerify(env, await req.json().catch(() => ({}))).catch(() => json({ ok: false, reason: 'error' }, 500));
    const fm = /^\/api\/(contact|widerruf)$/.exec(url.pathname); if (fm) { try { return json(await form(env, req, fm[1], await req.json().catch(() => ({})))); } catch (e) { return json({ error: e.message }, 400); } }
    if (url.pathname === '/api/account/ping' || url.pathname === '/api/account/news') {
      const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''); let uid; try { uid = await verify(token); } catch (e) { return json({ error: e.message }, 401); }
      try { const b = await req.json().catch(() => ({})); return json(url.pathname.endsWith('news') ? await setNews(env, token, uid, b.on === true, accountKit(env)) : await ping(env, req, token, uid, b, accountKit(env))); } catch (e) { return json({ error: e.message }, 400); }
    }
    if (url.pathname === '/api/account/forget') { try { const uid = await verify((req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')); const f = await store(env, 'forget', { uid }); await forgotten(env, f.acct, accountKit(env)); return json({ ok: true }); } catch (e) { return json({ error: e.message }, 401); } }
    if (url.pathname === '/api/device/check') { // ohne Anmeldung = Vorprüfung vor dem Registrieren
      const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''); let uid = ''; if (token) try { uid = await verify(token); } catch (e) { return json({ error: e.message, reason: 'login' }, 401); }
      try { return json(await deviceCheck(env, req, token, uid, (await req.json().catch(() => ({}))).hw)); } catch (e) { return json({ error: e.message }, 502); }
    }
    if (url.pathname === '/api/shield/pass') {
      const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''); let uid;
      try { uid = await verify(token); } catch (e) { return json({ error: e.message, reason: 'login' }, 401); }
      try { return await shieldPass(env, token, uid, await req.json().catch(() => ({})), req); } catch (e) { return json({ error: e.message }, 502); }
    }
    try {
      const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      const uid = await verify(token); if (uid !== OWNER) return json({ error: 'Nur für den Owner.' }, 403);
      const body = await req.json().catch(() => ({}));
      const dv = /^\/api\/device\/(ban|unban|info)$/.exec(url.pathname); if (dv) { if (dv[1] !== 'info') await store(env, 'audit', { what: dv[1] === 'ban' ? 'Gerät gesperrt' : 'Gerätesperre aufgehoben', info: body.uid || '' }).catch(() => {}); return json(await deviceAdmin(env, dv[1], body)); }
      const act = { '/api/mail/invoice': 'Rechnung verschickt', '/api/mail/notice': 'Hinweis-Mail verschickt', '/api/mail/campaign': body.op === 'send' ? 'E-Mail an alle verschickt' : body.op === 'stop' ? 'Versand gestoppt' : '', '/api/mail/support': body.preview ? '' : 'Support-Mail verschickt' }[url.pathname]; if (act) await store(env, 'audit', { what: act, info: body.data?.subject || body.subject || body.item || '' }).catch(() => {});
      if (url.pathname === '/api/mail/invoice') return json(await sendInvoice(env, token, body));
      if (url.pathname === '/api/mail/notice') return json(await sendNotice(env, token, body));
      if (url.pathname === '/api/mail/box') { // Postfach: nur Rohdaten, zerlegt wird im Browser
        try { const x = await mailbox(env, body); return x.raw ? new Response(x.raw, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' } }) : json(x); } catch (e) { return json({ error: e.message, code: e.code }, 400); } }
      if (url.pathname === '/api/mail/check') { const out = { box: '', send: '' }; try { await checkBox(env); out.box = 'ok'; } catch (e) { out.box = e.message; } try { const m = mailBox(env); const x = await WorkerMailer.connect({ host: m.host, port: 465, secure: true, authType: ['plain', 'login'], credentials: { username: m.user, password: m.pass } }); await x.close(); out.send = 'ok'; out.from = m.user; } catch (e) { out.send = 'Versand: ' + e.message; } return json(out); }
      if (url.pathname === '/api/admin/audit') return json(await store(env, 'auditList'));
      if (url.pathname === '/api/admin/account') return json(await store(env, 'acctInfo', { uid: String(body.uid || '') }));
      if (url.pathname === '/api/mail/campaign') { const u = body.op === 'test' ? (await (await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${API_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: token }) })).json().catch(() => ({}))).users?.[0] : null; return json(await campAdmin(env, ctx, body, { uid, email: u?.email || SUPPORT, name: u?.displayName || 'EngelCode' }, accountKit(env))); }
      if (url.pathname === '/api/mail/support') return json(await supportMail(env, body, !body.preview));
      if (url.pathname === '/api/mail/test') { const s = (await fb(token, 'GET', 'billing/settings')).data || {}; const html = shell('Test-E-Mail', '<p style="line-height:1.6">Wenn du das liest, funktioniert der E-Mail-Versand. 🎉</p>'); await sendMail(env, { to: s.contactEmail || SUPPORT, subject: 'EngelCode – Test-E-Mail', html, text: toText(html) }); return json({ ok: true, to: s.contactEmail || env.SMTP_USER }); }
      if (url.pathname === '/api/mail/preview') { const s = (await fb(token, 'GET', 'billing/settings')).data || {}; const inv = { nr: 'RE-VORSCHAU', title: 'Rostwald', name: 'Max Mustermann', email: 'kunde@beispiel.de', code: 'ABC123', price: 9.99, currency: 'EUR', method: 'PayPal', ref: 'EC-ABC123-ROSTWALD', date: Date.now(), amounts: amounts(9.99, s) }; return json({ pdf: await invoicePdf(inv, { name: s.name || 'Dein Name', address: s.address || 'Deine Anschrift', ...s }) }); }
      return json({ error: 'Unbekannt' }, 404);
    } catch (e) { return json({ error: e.message || String(e) }, e.message === 'Nicht angemeldet' || /Anmeldung/.test(e.message) ? 401 : 400); }
  },
};
