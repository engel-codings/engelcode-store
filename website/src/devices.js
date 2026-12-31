// EngelCode – Sperren über PC-Kennung und Internetanschluss (Cloudflare Durable Object mit eigener kleiner Datenbank)
//
// Gespeichert werden nur Prüfwerte (HMAC), nie die echte IP-Adresse oder Seriennummern. Unbenutzte Einträge verschwinden nach 180 Tagen.
// Regeln:
//   Konto gesperrt  -> nirgends mehr spielen
//   PC gesperrt     -> kein Konto kann auf diesem PC spielen (auch kein neues)
//   Netz gesperrt   -> nur NEUE Konten werden abgelehnt. Alte Konten im selben Haushalt spielen weiter, denn eine IP gehört oft mehreren Leuten.
import { ACCT, SCHEMA, COLUMNS } from './account.js';
import { CAMP, CSCHEMA } from './newsletter.js';
const DAY = 864e5, KEEP = 180 * DAY, IP_DAYS = 30;

export class BanStore {
  constructor(ctx) {
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS seen (uid TEXT, kind TEXT, h TEXT, first INTEGER, last INTEGER, PRIMARY KEY (uid, kind, h))');
    this.sql.exec('CREATE INDEX IF NOT EXISTS seen_h ON seen (kind, h)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS bans (uid TEXT PRIMARY KEY, until INTEGER, reason TEXT, t INTEGER, dev INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS forms (h TEXT, t INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS blocks (kind TEXT, h TEXT, uid TEXT, until INTEGER, t INTEGER, PRIMARY KEY (kind, h, uid))');
    for (const q of [...SCHEMA, ...CSCHEMA]) this.sql.exec(q);
    for (const q of COLUMNS) try { this.sql.exec(q); } catch {} // gibt es die Spalte schon, meldet SQLite einen Fehler
  }
  all(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  async fetch(req) { const { op, ...a } = await req.json(); if (!['check', 'ban', 'unban', 'info', 'forget', 'limit', 'acct', 'claim', 'newsSet', 'acctInfo', 'audit', 'auditList', 'campAdd', 'campNext', 'campDone', 'campStop', 'campList'].includes(op)) return Response.json({ error: 'op' }, { status: 400 }); return Response.json(this[op]({ now: Date.now(), ...a })); }

  ban({ uid, until = null, reason = '', device = true, ip = true, now }) {
    this.sql.exec('INSERT OR REPLACE INTO bans VALUES (?, ?, ?, ?, ?)', uid, until, String(reason).slice(0, 300), now, device ? 1 : 0); this.sql.exec('DELETE FROM blocks WHERE uid = ?', uid);
    const n = { hw: 0, ip: 0 };
    for (const s of this.all('SELECT kind, h FROM seen WHERE uid = ?', uid)) if (s.kind === 'hw' ? device : ip) { this.block(s.kind, s.h, uid, until, now); n[s.kind]++; }
    return { ok: true, ...n };
  }
  block(kind, h, uid, until, now) { const end = kind === 'ip' ? Math.min(until ?? Infinity, now + IP_DAYS * DAY) : until; this.sql.exec('INSERT OR REPLACE INTO blocks VALUES (?, ?, ?, ?, ?)', kind, h, uid, end, now); }
  unban({ uid }) { this.sql.exec('DELETE FROM bans WHERE uid = ?', uid); this.sql.exec('DELETE FROM blocks WHERE uid = ?', uid); return { ok: true }; }

  /** uid leer = Vorprüfung vor dem Registrieren. exempt = Owner. created = Zeitpunkt der Kontoerstellung (nur nötig, wenn das Netz gesperrt ist) */
  check({ uid = '', hw = [], ip = '', created = 0, exempt = false, fbBan, now }) {
    if (exempt) return { ok: true };
    // Firebase ist maßgeblich: dort gesperrt -> hier nachtragen, dort entsperrt -> hier aufheben
    if (uid && fbBan !== undefined) { const b = this.all('SELECT * FROM bans WHERE uid = ?', uid)[0]; if (fbBan && !b) { for (const h of hw) this.see(uid, 'hw', h, now); if (ip) this.see(uid, 'ip', ip, now); this.ban({ uid, until: fbBan.until ?? null, reason: fbBan.reason, now }); } else if (!fbBan && b) this.unban({ uid }); }
    const own = uid && this.all('SELECT * FROM bans WHERE uid = ? AND (until IS NULL OR until > ?)', uid, now)[0];
    let hit = null; for (const h of hw) { hit = this.all('SELECT b.uid, b.until, n.reason FROM blocks b LEFT JOIN bans n ON n.uid = b.uid WHERE b.kind = ? AND b.h = ? AND (b.until IS NULL OR b.until > ?) LIMIT 1', 'hw', h, now)[0]; if (hit) break; }
    if (own || hit) {
      const src = own ? uid : hit.uid; const until = own ? own.until : hit.until;
      if (hit) for (const h of hw) this.block('hw', h, hit.uid, hit.until, now);                       // z. B. Windows neu installiert: übrige Kennungen desselben PCs nachziehen
      if (ip && (!own || own.dev)) this.block('ip', ip, src, until, now);                                 // neuer Anschluss des Gesperrten: für neue Konten ebenfalls zu
      return { ok: false, why: own ? 'account' : 'device', until: until ?? null, reason: (own || hit).reason || '' };
    }
    const net = ip && this.all('SELECT b.uid, b.until, b.t FROM blocks b WHERE b.kind = ? AND b.h = ? AND b.until > ? ORDER BY b.t LIMIT 1', 'ip', ip, now)[0];
    if (net) { if (!uid) return { ok: false, why: 'network', until: net.until, reason: '' }; if (!created) return { ok: false, needCreated: true }; const since = this.all('SELECT t FROM bans WHERE uid = ?', net.uid)[0]; if (created > (since ? since.t : net.t)) return { ok: false, why: 'network', until: net.until, reason: '' }; }
    if (uid) { for (const h of hw) this.see(uid, 'hw', h, now); if (ip) this.see(uid, 'ip', ip, now); if (Math.random() < 0.02) this.clean(now); }
    return { ok: true };
  }
  see(uid, kind, h, now) { const r = this.all('SELECT last FROM seen WHERE uid = ? AND kind = ? AND h = ?', uid, kind, h)[0]; if (!r) this.sql.exec('INSERT INTO seen VALUES (?, ?, ?, ?, ?)', uid, kind, h, now, now); else if (now - r.last > DAY) this.sql.exec('UPDATE seen SET last = ? WHERE uid = ? AND kind = ? AND h = ?', now, uid, kind, h); }
  clean(now) { this.sql.exec('DELETE FROM seen WHERE last < ?', now - KEEP); this.sql.exec('DELETE FROM blocks WHERE until IS NOT NULL AND until < ?', now); }
  /** Konto gelöscht: Prüfwerte entfernen, außer das Konto ist gesperrt */
  forget({ uid, now }) { if (!this.all('SELECT uid FROM bans WHERE uid = ? AND (until IS NULL OR until > ?)', uid, now)[0]) this.sql.exec('DELETE FROM seen WHERE uid = ?', uid); return { ok: true, acct: this.acctForget(uid) }; }
  /** Formulare: höchstens 5 pro Stunde und Anschluss, 150 am Tag insgesamt */
  limit({ ip = '', now }) {
    this.sql.exec('DELETE FROM forms WHERE t < ?', now - DAY); const mine = this.all('SELECT COUNT(*) AS n FROM forms WHERE h = ? AND t > ?', ip, now - 36e5)[0].n, all = this.all('SELECT COUNT(*) AS n FROM forms')[0].n;
    if (mine >= 5 || all >= 150) return { ok: false }; this.sql.exec('INSERT INTO forms VALUES (?, ?)', ip, now); return { ok: true };
  }
  /** Für das Studio: Welche Konten teilen sich PC oder Anschluss? */
  info({ uid, now }) {
    const c = (k) => this.all('SELECT COUNT(*) AS n FROM seen WHERE uid = ? AND kind = ?', uid, k)[0].n; const others = (k) => this.all('SELECT DISTINCT b.uid AS uid FROM seen a JOIN seen b ON a.kind = b.kind AND a.h = b.h AND b.uid <> a.uid WHERE a.uid = ? AND a.kind = ? LIMIT 20', uid, k).map((x) => x.uid);
    const ban = this.all('SELECT until, dev FROM bans WHERE uid = ? AND (until IS NULL OR until > ?)', uid, now)[0]; return { ok: true, pc: c('hw') > 0, nets: c('ip'), samePc: others('hw'), sameNet: others('ip'), blocked: { hw: this.all('SELECT COUNT(*) AS n FROM blocks WHERE uid = ? AND kind = ?', uid, 'hw')[0].n > 0, ip: this.all('SELECT COUNT(*) AS n FROM blocks WHERE uid = ? AND kind = ? AND until > ?', uid, 'ip', now)[0].n > 0 }, banned: !!ban };
  }
}

Object.assign(BanStore.prototype, ACCT, CAMP);

// ---------- Hilfen für den Server ----------
let HK = null;
export async function mac(env, text) {
  if (!HK) { const k = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('EC-DEVICE|' + env.SHIELD_KEY.trim())); HK = await crypto.subtle.importKey('raw', k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); }
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', HK, new TextEncoder().encode(text)))].slice(0, 20).map((b) => b.toString(16).padStart(2, '0')).join('');
}
// IPv6: Ein Haushalt hat viele Adressen, die ersten 64 Bit sind gleich
export function netOf(ip) {
  ip = String(ip || '').trim().toLowerCase(); if (!ip) return ''; if (!ip.includes(':')) return ip; const v4 = /::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(ip); if (v4) return v4[1];
  const [a, b] = ip.split('::'); const L = a ? a.split(':') : [], R = b ? b.split(':') : []; const full = ip.includes('::') ? [...L, ...Array(Math.max(0, 8 - L.length - R.length)).fill('0'), ...R] : L; return full.slice(0, 4).map((x) => parseInt(x || '0', 16).toString(16)).join(':') + '::/64';
}
export async function hashes(env, req, hw) {
  const list = (Array.isArray(hw) ? hw : []).filter((x) => /^[a-z]{1,4}:[0-9a-f]{64}$/.test(String(x))).slice(0, 6); const net = netOf(req.headers.get('cf-connecting-ip'));
  return { hw: await Promise.all(list.map((x) => mac(env, 'hw|' + x))), ip: net ? await mac(env, 'ip|' + net) : '' };
}
export async function store(env, op, args = {}) { const id = env.BANS.idFromName('v1'); const r = await env.BANS.get(id).fetch('https://bans/', { method: 'POST', body: JSON.stringify({ op, ...args }) }); if (!r.ok) throw new Error('Sperrliste nicht erreichbar'); return r.json(); }
