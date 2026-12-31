// EngelCode – E-Mail-Zentrale: Updates, Neuigkeiten, Angebote und wichtige Infos an viele Empfänger.
// Verschickt wird nur, was der Inhaber im Studio auslöst. Wer etwas bekommt, entscheidet die Art der E-Mail:
//   Werbung und Neues (update, game, news, offer) -> nur Konten, die das eingeschaltet haben (§ 7 UWG)
//   wichtige Info (service)                      -> alle Konten mit bestätigter Adresse, zum Beispiel neue AGB oder ein Sicherheitshinweis
import { store, mac } from './devices.js';

export const KINDS = { update: ['Update', 'Update'], game: ['Neues Spiel', 'New game'], news: ['Neuigkeiten', 'News'], offer: ['Angebot', 'Offer'], service: ['Wichtige Info', 'Important notice'] };
export const CSCHEMA = [
  'CREATE TABLE IF NOT EXISTS camps (id INTEGER PRIMARY KEY, data TEXT, aud TEXT, t INTEGER, at INTEGER, total INTEGER, sent INTEGER DEFAULT 0, fail INTEGER DEFAULT 0, state TEXT)',
  'CREATE TABLE IF NOT EXISTS campq (camp INTEGER, uid TEXT, tries INTEGER DEFAULT 0, PRIMARY KEY (camp, uid))',
  'CREATE TABLE IF NOT EXISTS beats (k TEXT PRIMARY KEY, t INTEGER)',
];
export const CAMP = {
  /** nonce verhindert, dass ein Doppelklick zweimal sendet */
  campAdd({ data, nonce, at = 0, now }) {
    const aud = data.kind === 'service' ? 'all' : 'subs'; if (!this.claim({ k: 'camp|' + nonce, now }).ok) return { error: 'Diese E-Mail wurde schon verschickt.' };
    const id = (this.all('SELECT MAX(id) AS id FROM camps')[0].id || 0) + 1;
    this.sql.exec(`INSERT INTO campq (camp, uid) SELECT ?, uid FROM acct WHERE ok = 1 AND email <> '' ${aud === 'subs' ? 'AND news = 1' : ''}`, id); const total = this.all('SELECT COUNT(*) AS n FROM campq WHERE camp = ?', id)[0].n;
    this.sql.exec('INSERT INTO camps (id, data, aud, t, at, total, state) VALUES (?, ?, ?, ?, ?, ?, ?)', id, JSON.stringify(data), aud, now, at, total, total ? 'open' : 'done'); return { ok: true, id, total };
  },
  /** Nächste Empfänger. Sie werden vor dem Senden ausgetragen, damit niemand dieselbe E-Mail zweimal bekommt */
  campNext({ n = 15, now }) {
    this.sql.exec("DELETE FROM campq WHERE camp IN (SELECT id FROM camps WHERE aud = 'subs') AND uid NOT IN (SELECT uid FROM acct WHERE news = 1)"); this.sql.exec('DELETE FROM campq WHERE uid NOT IN (SELECT uid FROM acct)');
    const l = this.all("SELECT q.camp, q.uid, q.tries, a.email, a.name, a.lang, c.data, c.aud FROM campq q JOIN acct a ON a.uid = q.uid JOIN camps c ON c.id = q.camp WHERE c.state = 'open' AND c.at <= ? ORDER BY q.camp, q.tries LIMIT ?", now, n);
    for (const x of l) this.sql.exec('DELETE FROM campq WHERE camp = ? AND uid = ?', x.camp, x.uid); return { list: l.map((x) => ({ ...x, data: JSON.parse(x.data) })) };
  },
  campDone({ res = [], now }) {
    for (const r of res) { if (r.ok) this.sql.exec('UPDATE camps SET sent = sent + 1 WHERE id = ?', r.camp); else if (r.tries < 2) this.sql.exec('INSERT OR IGNORE INTO campq VALUES (?, ?, ?)', r.camp, r.uid, r.tries + 1); else this.sql.exec('UPDATE camps SET fail = fail + 1 WHERE id = ?', r.camp); }
    this.sql.exec("UPDATE camps SET state = 'done' WHERE state = 'open' AND at <= ? AND id NOT IN (SELECT camp FROM campq)", now); this.sql.exec("INSERT OR REPLACE INTO beats VALUES ('cron', ?)", now); return { ok: true };
  },
  campStop({ id }) { this.sql.exec("UPDATE camps SET state = 'stopped' WHERE id = ? AND state = 'open'", id); this.sql.exec('DELETE FROM campq WHERE camp = ?', id); return { ok: true }; },
  campList() {
    const c = (q) => this.all(q)[0].n; return { subs: c('SELECT COUNT(*) AS n FROM acct WHERE news = 1 AND ok = 1'), reach: c("SELECT COUNT(*) AS n FROM acct WHERE ok = 1 AND email <> ''"), accounts: c('SELECT COUNT(*) AS n FROM acct'), beat: this.all("SELECT t FROM beats WHERE k = 'cron'")[0]?.t || 0,
      list: this.all('SELECT c.*, (SELECT COUNT(*) FROM campq q WHERE q.camp = c.id) AS open FROM camps c ORDER BY id DESC LIMIT 40').map((x) => ({ ...x, data: JSON.parse(x.data) })) };
  },
};

// ---------- Inhalt prüfen ----------
const url = (u) => { try { const x = new URL(String(u || '')); return x.protocol === 'https:' ? x.href.slice(0, 500) : ''; } catch { return ''; } };
const str = (v, n) => String(v ?? '').replace(/\r/g, '').trim().slice(0, n);
export function clean(b = {}) {
  const d = { kind: KINDS[b.kind] ? b.kind : 'news', hero: url(b.hero), btnUrl: url(b.btnUrl), ref: str(b.ref, 80) };
  for (const s of ['', '_en']) { for (const [k, n] of [['subject', 120], ['pre', 160], ['title', 120], ['text', 6000], ['btn', 40]]) d[k + s] = str(b[k + s], n); }
  d.cards = (Array.isArray(b.cards) ? b.cards : []).slice(0, 6).map((c) => ({ img: url(c.img), url: url(c.url), title: str(c.title, 90), text: str(c.text, 300), btn: str(c.btn, 30), title_en: str(c.title_en, 90), text_en: str(c.text_en, 300), btn_en: str(c.btn_en, 30) })).filter((c) => c.title);
  if (d.subject.length < 3) throw new Error('Der Betreff fehlt.'); if (!d.title) d.title = d.subject; if (d.text.length < 5) throw new Error('Der Text fehlt.'); return d;
}

// ---------- Aussehen: dunkel wie der Store, großes Bild, klare Überschrift, ein deutlicher Knopf ----------
const F = "font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
export function letterHtml(d, a, link, h) {
  const en = a.lang === 'en', { esc, paras, WEB } = h, t = (o, k) => (en && o[k + '_en']) || o[k] || '', kind = KINDS[d.kind][en ? 1 : 0];
  const rich = (x) => paras(x).replaceAll('#15803d', '#4ade80').replace(/\*\*([^*<]{1,200})\*\*/g, '<b style="color:#ffffff">$1</b>');
  const btn = (x, u, big) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:${big ? '26px 0 6px' : '12px 0 0'}"><tr><td bgcolor="${big ? '#ffffff' : '#2a2a30'}" style="border-radius:${big ? 10 : 8}px"><a href="${esc(u)}" style="display:inline-block;padding:${big ? '15px 32px' : '9px 16px'};${F};font-size:${big ? 16 : 13}px;font-weight:700;color:${big ? '#0b0b0d' : '#ffffff'};text-decoration:none">${esc(x)}</a></td></tr></table>`;
  const cards = d.cards.map((c) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#1c1c21" style="margin:0 0 14px;border-radius:14px;overflow:hidden;border:1px solid #2a2a30"><tr>${c.img ? `<td class="ci" width="190" valign="top" style="width:190px;line-height:0"><a href="${esc(c.url || WEB)}"><img src="${esc(c.img)}" width="190" alt="" style="display:block;width:100%;height:auto;border:0"></a></td>` : ''}<td class="ct" valign="middle" style="padding:18px 20px;${F};color:#d4d4d8;font-size:14px;line-height:1.55"><b style="display:block;font-size:17px;line-height:1.3;color:#ffffff;margin-bottom:6px">${esc(t(c, 'title'))}</b>${esc(t(c, 'text'))}${c.url ? btn(t(c, 'btn') || (en ? 'View' : 'Ansehen'), c.url) : ''}</td></tr></table>`).join('');
  const lk = (x, u, c = '#a1a1aa') => `<a href="${u.startsWith('http') ? esc(u) : WEB + u}" style="color:${c};text-decoration:none">${x}</a>`;
  const why = d.kind === 'service' ? (en ? 'You receive this message because it is important for your EngelCode account. It is not advertising.' : 'Du bekommst diese Nachricht, weil sie für dein EngelCode-Konto wichtig ist. Sie ist keine Werbung.')
    : (en ? 'You receive this email because you switched on news by email in your EngelCode account.' : 'Du bekommst diese E-Mail, weil du News per E-Mail in deinem EngelCode-Konto eingeschaltet hast.') + ` <a href="${esc(link)}" style="color:#ffffff;text-decoration:underline">${en ? 'Unsubscribe with one click' : 'Mit einem Klick abbestellen'}</a>`;
  return `<!doctype html><html lang="${en ? 'en' : 'de'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="dark"><title>${esc(t(d, 'subject'))}</title><style>@media (max-width:560px){.pad{padding-left:22px!important;padding-right:22px!important}.big{font-size:27px!important}.ci,.ct{display:block!important;width:auto!important}}</style></head>
<body style="margin:0;padding:0;background:#0b0b0d;${F};color:#d4d4d8"><div style="display:none;max-height:0;overflow:hidden">${esc(t(d, 'pre') || t(d, 'text').replace(/\*\*/g, '').slice(0, 140))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#0b0b0d"><tr><td align="center" style="padding:26px 10px 34px">
<table role="presentation" width="620" cellpadding="0" cellspacing="0" bgcolor="#141417" style="width:100%;max-width:620px;border-radius:18px;overflow:hidden;border:1px solid #26262b">
<tr><td bgcolor="#0b0b0d" style="line-height:0"><a href="${WEB}/"><img src="${WEB}/assets/mail-banner.jpg" width="620" alt="ENGELCODE HUB" style="display:block;width:100%;height:auto;border:0;color:#ffffff;font:700 24px/80px Arial,sans-serif;text-align:center"></a></td></tr>
${d.hero ? `<tr><td style="line-height:0"><a href="${esc(d.btnUrl || WEB)}"><img src="${esc(d.hero)}" width="620" alt="" style="display:block;width:100%;height:auto;border:0"></a></td></tr>` : ''}
<tr><td class="pad" style="padding:34px 40px 30px;font-size:16px;line-height:1.65;color:#d4d4d8"><div style="font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#4ade80;margin-bottom:10px">${esc(kind)}</div>
<h1 class="big" style="margin:0 0 20px;font-size:34px;line-height:1.15;font-weight:800;color:#ffffff">${esc(t(d, 'title'))}</h1><p style="margin:0 0 14px">${en ? 'Hello' : 'Hallo'} ${esc(a.name || (en ? 'player' : 'Spieler'))},</p>${rich(t(d, 'text'))}${d.btnUrl ? btn(t(d, 'btn') || (en ? 'Learn more' : 'Mehr erfahren'), d.btnUrl, 1) : ''}</td></tr>
${cards ? `<tr><td class="pad" style="padding:4px 40px 24px">${cards}</td></tr>` : ''}
<tr><td class="pad" bgcolor="#0b0b0d" style="padding:26px 40px 28px;border-top:1px solid #26262b;color:#8b8b94;font-size:12px;line-height:1.75"><div style="font-size:13px;font-weight:700;margin-bottom:16px">${lk('Store', '/', '#ffffff')} &nbsp;&nbsp;&nbsp; ${lk(en ? 'News' : 'Neuigkeiten', '/neuigkeiten', '#ffffff')} &nbsp;&nbsp;&nbsp; ${lk('Community', '/community', '#ffffff')} &nbsp;&nbsp;&nbsp; ${lk('Roadmap', '/roadmap', '#ffffff')} &nbsp;&nbsp;&nbsp; ${lk('Support', '/support', '#ffffff')}</div><!--legal-dark--><br><br>${why}<br><br>${lk(en ? 'Privacy policy' : 'Datenschutz', '/datenschutz')} &nbsp;·&nbsp; ${lk(en ? 'Legal notice' : 'Impressum', '/impressum')} &nbsp;·&nbsp; ${lk(en ? 'My account' : 'Mein Konto', '/konto?t=sicherheit')}</td></tr></table></td></tr></table></body></html>`;
}
export const offLink = async (env, uid, WEB) => `${WEB}/api/mail/abmelden?u=${encodeURIComponent(uid)}&s=${await mac(env, 'news-off|' + uid)}`;
async function send(env, d, a, h, test) {
  const link = await offLink(env, a.uid, h.WEB), en = a.lang === 'en', subject = (test ? 'Test: ' : '') + ((en && d.subject_en) || d.subject);
  await h.mail({ to: a.email, name: a.name, subject, html: letterHtml(d, a, link, h), privacy: false, ...(d.kind === 'service' ? {} : { headers: { 'List-Unsubscribe': `<${link}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }) });
}
/** Läuft alle 5 Minuten und direkt nach „Senden“ */
export async function campRun(env, h) {
  const { list } = await store(env, 'campNext', { n: 15 }), res = [];
  for (const x of list) { let ok = false; try { await send(env, x.data, x, h); ok = true; } catch (e) { console.log('E-Mail-Zentrale', x.camp, e.message); } res.push({ camp: x.camp, uid: x.uid, tries: x.tries, ok }); }
  await store(env, 'campDone', { res }); return { sent: res.filter((r) => r.ok).length, fail: res.filter((r) => !r.ok).length };
}
/** Nur für den Inhaber (geprüft in worker.js) */
export async function campAdmin(env, ctx, b, me, h) {
  if (b.op === 'list') return store(env, 'campList');
  if (b.op === 'stop') return store(env, 'campStop', { id: Number(b.id) || 0 });
  const d = clean(b.data), a = { ...me, lang: b.lang === 'en' ? 'en' : 'de' };
  if (b.op === 'preview') return { html: await h.legal(letterHtml(d, { ...a, name: 'Max' }, h.WEB + '/konto', h)) };
  if (b.op === 'test') { await send(env, d, a, h, true); return { ok: true, to: a.email }; }
  if (b.op !== 'send') throw new Error('Unbekannt'); if (!/^[\w-]{8,60}$/.test(b.nonce || '')) throw new Error('Bitte neu laden.');
  const at = Number(b.at) || 0; if (at && at < Date.now() - 6e4) throw new Error('Der Zeitpunkt liegt in der Vergangenheit.'); if (at > Date.now() + 90 * 864e5) throw new Error('Höchstens 90 Tage im Voraus.');
  const r = await store(env, 'campAdd', { data: d, nonce: b.nonce, at }); if (r.error) throw new Error(r.error); if (!at) ctx.waitUntil(campRun(env, h).catch((e) => console.log('E-Mail-Zentrale', e.message))); return r;
}
/** Bestätigung, wenn jemand die News einschaltet */
export async function welcomeNews(env, a, h) {
  const d = clean({ kind: 'news', subject: 'News per E-Mail sind an', subject_en: 'News by email are on', title: 'Schön, dass du dabei bist!', title_en: 'Great to have you!', text: 'ab jetzt erfährst du als Erstes, wenn es etwas Neues gibt:\n\n- Updates und neue Spiele\n- Neuigkeiten von EngelCode\n- Angebote und Aktionen\n\nWir schreiben nur, wenn es sich lohnt. Abbestellen kannst du jederzeit mit einem Klick.', text_en: 'from now on you will be the first to know:\n\n- updates and new games\n- news from EngelCode\n- offers and events\n\nWe only write when it is worth it. You can unsubscribe with one click at any time.', btn: 'Zum Store', btn_en: 'Open the store', btnUrl: h.WEB + '/' });
  try { await send(env, d, a, h); } catch (e) { console.log('News-Willkommen', e.message); }
}
