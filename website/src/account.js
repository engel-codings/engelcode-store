// EngelCode – E-Mails rund ums Konto (Willkommen, Sicherheit, Bestellung) und auf Wunsch Update-Mails.
// Der Browser oder Launcher meldet sich nach der Anmeldung kurz mit seinem Anmeldetoken. Was sich geändert hat, prüft der Server selbst bei Firebase.
// Niemand kann damit E-Mails an fremde Adressen schicken: Empfänger ist immer die Adresse des angemeldeten Kontos.
import { store, mac } from './devices.js';

const DAY = 864e5;
export const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS acct (uid TEXT PRIMARY KEY, email TEXT, name TEXT, pw INTEGER, mfa INTEGER, news INTEGER DEFAULT 0, lang TEXT, t INTEGER)',
  'CREATE TABLE IF NOT EXISTS known (uid TEXT, h TEXT, last INTEGER, PRIMARY KEY (uid, h))',
  'CREATE TABLE IF NOT EXISTS claims (k TEXT PRIMARY KEY, t INTEGER)',
  'CREATE TABLE IF NOT EXISTS mails (uid TEXT, t INTEGER)',
  'CREATE TABLE IF NOT EXISTS letters (id INTEGER PRIMARY KEY, items TEXT, t INTEGER)',
  'CREATE TABLE IF NOT EXISTS outbox (letter INTEGER, uid TEXT, PRIMARY KEY (letter, uid))',
];
/** Datenbank-Befehle, laufen im Durable Object (this = BanStore) */
export const ACCT = {
  /** Vergleicht den Stand bei Firebase mit dem letzten bekannten Stand und sagt, welche E-Mails fällig sind */
  acct({ uid, email, name, pw, mfa, created, verified, dev, lang, orders = [], news, now }) {
    const old = this.all('SELECT * FROM acct WHERE uid = ?', uid)[0]; let ev = [];
    if (!old) {
      this.sql.exec('INSERT INTO acct VALUES (?, ?, ?, ?, ?, ?, ?, ?)', uid, email, name, pw, mfa, news === true ? 1 : 0, lang, now);
      if (now - created < 36e5) ev.push({ k: 'welcome' });
    } else {
      if (old.email && old.email !== email) ev.push({ k: 'email', to: old.email }, { k: 'email', to: email });
      if (pw > (old.pw || 0) + 1000) ev.push({ k: 'password' });
      if (mfa > old.mfa) ev.push({ k: 'mfaon' }); if (mfa < old.mfa) ev.push({ k: 'mfaoff' });
      if (name && old.name && name !== old.name && now - created > 36e5) ev.push({ k: 'name', old: old.name });
      this.sql.exec('UPDATE acct SET email = ?, name = ?, pw = ?, mfa = ?, lang = ?, t = ? WHERE uid = ?', email, name || old.name, pw, mfa, lang, now, uid);
    }
    if (dev) {
      const any = this.all('SELECT COUNT(*) AS n FROM known WHERE uid = ?', uid)[0].n, mine = this.all('SELECT h FROM known WHERE uid = ? AND h = ?', uid, dev)[0];
      if (any && !mine) ev.push({ k: 'login' });
      this.sql.exec('INSERT OR REPLACE INTO known VALUES (?, ?, ?)', uid, dev, now);
    }
    if (!verified) ev = ev.filter((e) => e.k === 'welcome'); // unbestätigte Adresse könnte jemand anderem gehören
    for (const o of orders) if (this.claim({ k: `order|${uid}|${o.id}|${o.t}`, now }).ok) ev.push({ k: 'order', ...o });
    this.sql.exec('DELETE FROM mails WHERE t < ?', now - DAY); const room = 12 - this.all('SELECT COUNT(*) AS n FROM mails WHERE uid = ?', uid)[0].n;
    ev = ev.slice(0, Math.max(0, room)); for (const _ of ev) this.sql.exec('INSERT INTO mails VALUES (?, ?)', uid, now);
    return { events: ev, news: !!this.all('SELECT news FROM acct WHERE uid = ?', uid)[0].news };
  },
  claim({ k, now }) { if (this.all('SELECT k FROM claims WHERE k = ?', k)[0]) return { ok: false }; this.sql.exec('INSERT INTO claims VALUES (?, ?)', k, now); return { ok: true }; },
  newsSet({ uid, on }) { this.sql.exec('UPDATE acct SET news = ? WHERE uid = ?', on ? 1 : 0, uid); if (!on) this.sql.exec('DELETE FROM outbox WHERE uid = ?', uid); return { ok: true, news: !!on }; },
  /** Neues aus dem Store: beim allerersten Mal nur merken, danach höchstens ein Sammelbrief alle 12 Stunden */
  newsScan({ items, send, now }) {
    const first = !this.all("SELECT k FROM claims WHERE k = 'news-start'")[0]; const fresh = items.filter((x) => !this.all('SELECT k FROM claims WHERE k = ?', 'news|' + x.key)[0]);
    if (first) { this.claim({ k: 'news-start', now }); for (const x of fresh) this.claim({ k: 'news|' + x.key, now }); return { first: true, letter: null }; }
    const last = this.all('SELECT MAX(t) AS t FROM letters')[0].t || 0; if (!fresh.length || !send || now - last < DAY / 2) return { letter: null, waiting: fresh.length };
    for (const x of fresh) this.claim({ k: 'news|' + x.key, now });
    const id = (this.all('SELECT MAX(id) AS id FROM letters')[0].id || 0) + 1; this.sql.exec('INSERT INTO letters VALUES (?, ?, ?)', id, JSON.stringify(fresh.slice(0, 8)), now);
    this.sql.exec("INSERT INTO outbox SELECT ?, uid FROM acct WHERE news = 1 AND email <> ''", id); return { letter: id, count: this.all('SELECT COUNT(*) AS n FROM outbox')[0].n };
  },
  /** Nächste Empfänger. Sie werden vor dem Senden ausgetragen, damit nie jemand denselben Brief zweimal bekommt */
  newsNext({ n = 10 }) {
    const l = this.all('SELECT o.letter, o.uid, a.email, a.name, a.lang, l.items FROM outbox o JOIN acct a ON a.uid = o.uid JOIN letters l ON l.id = o.letter WHERE a.news = 1 LIMIT ?', n);
    for (const x of l) this.sql.exec('DELETE FROM outbox WHERE letter = ? AND uid = ?', x.letter, x.uid); return { list: l.map((x) => ({ ...x, items: JSON.parse(x.items) })) };
  },
  newsStats() { return { subs: this.all('SELECT COUNT(*) AS n FROM acct WHERE news = 1')[0].n, accounts: this.all('SELECT COUNT(*) AS n FROM acct')[0].n, open: this.all('SELECT COUNT(*) AS n FROM outbox')[0].n, last: this.all('SELECT MAX(t) AS t FROM letters')[0].t || 0 }; },
  acctForget(uid) { const a = this.all('SELECT email, name, lang FROM acct WHERE uid = ?', uid)[0] || null; for (const t of ['acct', 'known', 'mails', 'outbox']) this.sql.exec(`DELETE FROM ${t} WHERE uid = ?`, uid); this.sql.exec("DELETE FROM claims WHERE k LIKE 'order|' || ? || '|%'", uid); return a; },
};

// ---------- Texte ----------
const when = (en) => new Date().toLocaleString(en ? 'en-GB' : 'de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'medium', timeStyle: 'short' });
const agent = (ua, app) => { if (app) return 'EngelCode Hub (Launcher)'; const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser'; const o = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : ''; return o ? `${b} · ${o}` : b; };
function letter(e, a, h) {
  const en = a.lang === 'en', { esc, btn, WEB } = h, p = (t) => `<p style="line-height:1.6;margin:0 0 14px">${t}</p>`, sec = `${WEB}/konto?t=sicherheit`;
  const hi = p(en ? `Hello ${esc(a.name)},` : `Hallo ${esc(a.name)},`), bye = p(en ? 'Kind regards<br><b>EngelCode</b>' : 'Viele Grüße<br><b>EngelCode</b>');
  const facts = p(en ? `<b>Time:</b> ${when(1)} (Berlin)<br><b>Device:</b> ${esc(a.agent)}${a.country ? `<br><b>Country:</b> ${esc(a.country)}` : ''}` : `<b>Zeitpunkt:</b> ${when()} Uhr<br><b>Gerät:</b> ${esc(a.agent)}${a.country ? `<br><b>Land:</b> ${esc(a.country)}` : ''}`);
  const you = p(en ? '<b>Was this you?</b> Then you do not need to do anything. If not, change your password right away and reply to this email.' : '<b>Warst du das?</b> Dann musst du nichts tun. Wenn nicht, ändere sofort dein Passwort und antworte auf diese E-Mail.') + btn(en ? 'Check my account' : 'Mein Konto prüfen', sec);
  const T = {
    welcome: en ? ['Welcome to EngelCode', p('your account is ready. It works on the website, in the EngelCode Hub and in all games by EngelCode.') + btn('Download the EngelCode Hub', WEB + '/download') + p('Please also confirm your email address. The link is in a separate email. After that you can switch on two-step sign-in in your account.') + p('You did not create this account? Then simply reply to this email and we will delete it.')]
      : ['Willkommen bei EngelCode', p('dein Konto ist fertig. Es gilt auf der Website, im EngelCode Hub und in allen Spielen von EngelCode.') + btn('EngelCode Hub laden', WEB + '/download') + p('Bitte bestätige noch deine E-Mail-Adresse. Den Link findest du in einer eigenen E-Mail. Danach kannst du in deinem Konto die Anmeldung in zwei Schritten einschalten.') + p('Du hast dieses Konto nicht erstellt? Dann antworte einfach auf diese E-Mail, wir löschen es.')],
    login: en ? ['New sign-in to your account', p('someone just signed in to your account on a new device.') + facts + you] : ['Neue Anmeldung bei deinem Konto', p('gerade hat sich jemand auf einem neuen Gerät bei deinem Konto angemeldet.') + facts + you],
    password: en ? ['Your password was changed', p('the password of your account was changed.') + you] : ['Dein Passwort wurde geändert', p('das Passwort deines Kontos wurde geändert.') + you],
    email: en ? ['Your email address was changed', p('a new email address now applies to your account.') + you] : ['Deine E-Mail-Adresse wurde geändert', p('für dein Konto gilt jetzt eine andere E-Mail-Adresse.') + you],
    mfaon: en ? ['Two-step sign-in is on', p('from now on you need a code from your authenticator app to sign in. That protects your account even if someone knows your password.') + you] : ['Anmeldung in zwei Schritten ist an', p('ab jetzt brauchst du beim Anmelden zusätzlich einen Code aus deiner Authenticator-App. Das schützt dein Konto auch dann, wenn jemand dein Passwort kennt.') + you],
    mfaoff: en ? ['Two-step sign-in is off', p('two-step sign-in was switched off for your account.') + you] : ['Anmeldung in zwei Schritten ist aus', p('die Anmeldung in zwei Schritten wurde für dein Konto ausgeschaltet.') + you],
    name: en ? ['Your player name was changed', p(`your player name is now <b>${esc(a.name)}</b>, previously ${esc(e.old)}.`) + you] : ['Dein Spielername wurde geändert', p(`dein Spielername ist jetzt <b>${esc(a.name)}</b>, vorher ${esc(e.old)}.`) + you],
    deleted: en ? ['Your account was deleted', p('your EngelCode account and your player data were deleted. We only keep what the law requires, for example invoices.') + p('You did not do this? Please reply to this email.')] : ['Dein Konto wurde gelöscht', p('dein EngelCode-Konto und deine Spielerdaten wurden gelöscht. Behalten werden nur Daten, die wir gesetzlich aufbewahren müssen, zum Beispiel Rechnungen.') + p('Du warst das nicht? Dann antworte bitte auf diese E-Mail.')],
    order: en ? [`Your order: ${e.title}`, p('we have received your order.') + p(`<b>Product:</b> ${esc(e.title)}<br><b>Price:</b> ${esc(e.price)}<br><b>Payment:</b> ${esc(e.method)}${e.ref ? `<br><b>Reference:</b> ${esc(e.ref)}` : ''}`) + p('As soon as your payment has arrived and been checked, we unlock the product. You will then receive your invoice by email.') + p(`Our <a href="${WEB}/agb">terms</a> and the <a href="${WEB}/widerruf">information on withdrawal</a> apply.`)]
      : [`Deine Bestellung: ${e.title}`, p('deine Bestellung ist bei uns eingegangen.') + p(`<b>Produkt:</b> ${esc(e.title)}<br><b>Preis:</b> ${esc(e.price)}<br><b>Zahlungsart:</b> ${esc(e.method)}${e.ref ? `<br><b>Verwendungszweck:</b> ${esc(e.ref)}` : ''}`) + p('Sobald deine Zahlung da und geprüft ist, schalten wir das Produkt frei. Dann bekommst du auch deine Rechnung per E-Mail.') + p(`Es gelten unsere <a href="${WEB}/agb">AGB</a>. Hier findest du die <a href="${WEB}/widerruf">Widerrufsbelehrung</a>.`)],
  }[e.k];
  return T && { subject: T[0], body: hi + T[1] + bye, lang: en ? 'en' : 'de' };
}

// ---------- Wege ----------
export async function ping(env, req, token, uid, b, h) {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${h.API_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: token }) });
  const u = (await r.json().catch(() => ({}))).users?.[0]; if (!u || u.localId !== uid) throw new Error('Konto nicht gefunden'); if (!u.email) return { ok: true, email: false };
  const orders = []; try { const all = (await h.fb(token, 'GET', `purchases/${uid}`)).data || {}; for (const [id, p] of Object.entries(all)) if (p && p.status === 'pending' && !p.canceled && Number(p.t) > Date.now() - 2 * DAY && p.price > 0) orders.push({ id, t: Number(p.t), ref: String(p.ref || '').slice(0, 60), method: String(p.methodName || p.method || '').slice(0, 60), price: h.money(p.price, p.currency) }); } catch {}
  for (const o of orders) o.title = await h.titleOf(o.id);
  const verified = !!u.emailVerified, dev = /^[a-z0-9-]{16,64}$/i.test(b.dev || '') ? await mac(env, 'dev|' + b.dev) : ''; const pl = (await h.fb(token, 'GET', `players/${uid}/name`).catch(() => ({}))).data;
  const a = { uid, email: u.email, name: String(pl || u.displayName || '').slice(0, 40), lang: ['en', 'ru'].includes(b.lang) ? 'en' : 'de', agent: agent(req.headers.get('user-agent') || '', b.app), country: String(req.cf?.country || '') };
  const res = await store(env, 'acct', { ...a, agent: undefined, country: undefined, pw: Number(u.passwordUpdatedAt) || 0, mfa: (u.mfaInfo || []).length, created: Number(u.createdAt) || 1, verified, dev, orders, news: verified && b.news === true });
  for (const e of res.events) { const m = letter(e, a, h); if (m) try { await h.mail({ to: e.to || a.email, name: a.name, subject: m.subject, html: h.shell(m.subject, m.body, '', { lang: m.lang, why: m.lang === 'en' ? 'You receive this email because of an event in your EngelCode account. It is not a newsletter.' : 'Du bekommst diese E-Mail wegen eines Vorgangs in deinem EngelCode-Konto. Sie ist kein Newsletter.' }) }); } catch (x) { console.log('Konto-Mail', e.k, x.message); } }
  return { ok: true, verified, mfa: (u.mfaInfo || []).map((m) => ({ id: m.mfaEnrollmentId, name: m.displayName || '', t: m.enrolledAt || '' })), news: res.news, sent: res.events.map((e) => e.k) };
}
export async function setNews(env, token, uid, on, h) {
  if (on) { const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${h.API_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: token }) }); const u = (await r.json().catch(() => ({}))).users?.[0]; if (!u?.emailVerified) throw new Error('Bestätige zuerst deine E-Mail-Adresse.'); }
  return store(env, 'newsSet', { uid, on: !!on });
}
export async function forgotten(env, a, h) { if (!a?.email) return; const m = letter({ k: 'deleted' }, a, h); try { await h.mail({ to: a.email, name: a.name, subject: m.subject, html: h.shell(m.subject, m.body, '', { lang: m.lang }) }); } catch (e) { console.log('Konto-Mail deleted', e.message); } }

// ---------- Update-Mails (nur wer sie eingeschaltet hat) ----------
export function newsItems(c) {
  const out = [], loc = (o, k) => ({ de: String(o[k] || ''), en: String(o[k + '_en'] || o[k] || '') });
  if (c.launcher?.version) out.push({ key: 'hub|' + c.launcher.version, kind: 'hub', title: { de: 'EngelCode Hub ' + c.launcher.version, en: 'EngelCode Hub ' + c.launcher.version }, text: loc(c.launcher, 'notes'), url: '/updates/launcher' });
  for (const g of c.games || []) { if (g.hidden || !g.version || ['comingsoon', 'withdrawn'].includes(g.status)) continue; const n = (g.history || []).find((x) => x.version === g.version) || {}; out.push({ key: `game|${g.id}|${g.version}`, kind: 'game', title: { de: `${g.title} ${g.version}`, en: `${g.title} ${g.version}` }, text: loc(n, 'changelog'), url: '/spiel/' + g.id }); }
  for (const x of c.announcements || []) if (x.id && (!x.until || new Date(x.until) > new Date())) out.push({ key: 'news|' + x.id, kind: 'news', title: loc(x, 'title'), text: loc(x, 'text'), url: '/neuigkeiten' });
  return out.map((x) => ({ ...x, text: { de: x.text.de.slice(0, 700), en: x.text.en.slice(0, 700) } }));
}
export function newsLetter(x, link, h) {
  const l = x.lang === 'en' ? 'en' : 'de', en = l === 'en', { esc, btn, WEB } = h; const plain = (t) => esc(t.replace(/\*\*|__|^#+ /gm, '')).replace(/\n/g, '<br>');
  const subject = x.items.length === 1 ? (en ? 'New: ' : 'Neu: ') + x.items[0].title[l] : en ? `${x.items.length} new things at EngelCode` : `${x.items.length} Neuigkeiten bei EngelCode`;
  const body = `<p style="margin:0 0 18px">${en ? 'Hello' : 'Hallo'} ${esc(x.name)},</p>` + x.items.map((i) => `<div style="margin:0 0 22px;padding:16px 18px;border:1px solid #e4e4e7;border-radius:12px"><b style="font-size:16px">${esc(i.title[l])}</b>${i.text[l] ? `<div style="margin-top:8px;font-size:14px;line-height:1.6;color:#3f3f46">${plain(i.text[l])}${i.text[l].length >= 700 ? ' …' : ''}</div>` : ''}<div style="margin-top:10px"><a href="${WEB}${i.url}" style="color:#15803d;font-weight:700">${en ? 'Read more' : 'Mehr ansehen'}</a></div></div>`).join('') + btn(en ? 'Open EngelCode' : 'EngelCode öffnen', WEB + '/');
  const why = en ? `You receive this email because you switched on update emails in your account. <a href="${link}" style="color:#52525b">Unsubscribe with one click</a>.` : `Du bekommst diese E-Mail, weil du Update-Mails in deinem Konto eingeschaltet hast. <a href="${link}" style="color:#52525b">Mit einem Klick abbestellen</a>.`;
  return { subject, html: h.shell(subject, body, '', { lang: l, why }) };
}
export const offLink = async (env, uid, WEB) => `${WEB}/api/mail/abmelden?u=${encodeURIComponent(uid)}&s=${await mac(env, 'news-off|' + uid)}`;
export async function newsRun(env, h, now = new Date()) {
  const hour = Number(now.toLocaleString('de-DE', { hour: '2-digit', hour12: false, timeZone: 'Europe/Berlin' }).replace(/\D/g, '')); const r = await fetch(h.STORE_RAW + '?t=' + Math.floor(now / 6e5)); if (!r.ok) return null; const c = await r.json();
  const scan = await store(env, 'newsScan', { items: newsItems(c), send: hour >= 9 && hour < 21, now: +now }); const { list } = await store(env, 'newsNext', { n: 10 }); let sent = 0;
  for (const x of list) { const link = await offLink(env, x.uid, h.WEB), m = newsLetter(x, link, h); try { await h.mail({ to: x.email, name: x.name, ...m, headers: { 'List-Unsubscribe': `<${link}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }); sent++; } catch (e) { console.log('Update-Mail', e.message); } }
  return { ...scan, sent };
}
export async function unsubscribe(env, req, url, h) {
  const uid = url.searchParams.get('u') || '', ok = uid && url.searchParams.get('s') === (await mac(env, 'news-off|' + uid)); const page = (t, x) => new Response(`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${t}</title><link rel="icon" href="/assets/icon.png"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0b0d;color:#fff;font:16px/1.6 "Segoe UI",Roboto,Arial,sans-serif}main{max-width:420px;padding:32px;text-align:center}h1{font-size:24px}p{color:#a1a1aa}button,a.b{display:inline-block;margin-top:14px;padding:13px 24px;border:0;border-radius:10px;background:#fff;color:#111;font:700 15px inherit;cursor:pointer;text-decoration:none}</style></head><body><main><h1>${t}</h1>${x}</main></body></html>`, { status: ok ? 200 : 400, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
  if (!ok) return page('Link ungültig', '<p>Du kannst die Update-Mails auch in deinem Konto ausschalten.</p><a class="b" href="/konto?t=sicherheit">Zu meinem Konto</a>');
  if (req.method === 'POST') { await store(env, 'newsSet', { uid, on: false }); return page('Abbestellt', '<p>Du bekommst keine Update-Mails mehr. E-Mails zu deinem Konto und deinen Käufen kommen weiterhin.</p>'); }
  return page('Update-Mails abbestellen?', '<form method="post"><button>Ja, abbestellen</button></form>');
}
