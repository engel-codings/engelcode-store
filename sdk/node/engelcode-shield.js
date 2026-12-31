// EngelCode Shield – Modul für Electron-/Node-Spiele (z. B. Orbit für PC). Version 1.1
// Im HAUPTPROZESS benutzen, bevor das Fenster geöffnet wird:
//   const shield = require('./engelcode-shield')({ gameId: 'orbit' });
//   const s = await shield.start();                       // { ok, reason, user, level }
//   if (!s.ok) { shell.openExternal(s.openUrl); app.quit(); return; }
//   shield.on('quit', ({ seconds, reason }) => …)         // speichern, Hinweis zeigen, danach app.quit()
//   shield.on('clear', () => …)                           // Countdown wieder ausblenden
//   shield.report('punkte', 'unmöglicher Sprung');        // eigene Prüfungen melden
//   const pass = await shield.pass(nonce);                // unterschriebener Ausweis für euren Spielserver
'use strict';
const http = require('http'), crypto = require('crypto'); const { EventEmitter } = require('events');
const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAyaMjtpEesyfTCwuhZrLg
1ldInxdx9VOUHcNk+pJrVitUuz/VrvKOAOQxsLNm4gS0eEiHb+LoeTZO1SuPxxGl
JToS7+syjtQuXiTdVg4hIJbDsLHvbmIpNMUy97iPQKb9pa9TUYqUckXpZ5UShQTf
aKToaaim253dYJ97UGh8vqT+G1tlPDueGAy5LP0/F5NUFC5xsykO946VpmVypeqS
X2DHk+MpL70g2lq4AEzm/ogw0gbY+idhsfhpVpSZnCPJPxbWRByUK+QvMiikmLAd
igmSJyAPDB6WDZreKnuClcP6ssGK7TYuKHYYpjNbuk3TEKocRW8GEtK9eWNYxZtN
KwIDAQAB
-----END PUBLIC KEY-----`;
const SDK = 'node-1.1';

function checkPass(pass, { gameId, uid = '', nonce = '', key = PUBLIC_KEY } = {}) {
  try {
    const [v, p, sig] = String(pass).split('.'); if (v !== 'EC1' || !crypto.verify('sha256', Buffer.from(`${v}.${p}`), key, Buffer.from(sig, 'base64url'))) return null;
    const d = JSON.parse(Buffer.from(p, 'base64url')); if (d.game !== gameId || d.exp < Date.now() / 1000 || (nonce && d.nonce !== nonce) || (uid && d.uid !== uid)) return null; return d;
  } catch { return null; }
}

class Shield extends EventEmitter {
  constructor(o) {
    super(); this.o = o; const e = process.env; this.port = Number(e.EC_HUB_PORT) || 47820; this.uid = e.EC_HUB_USER_ID || ''; this.key = e.EC_SHIELD_KEY || ''; delete process.env.EC_SHIELD_KEY;
    this.ticket = e.EC_HUB_TICKET || ''; for (const a of process.argv) if (a.startsWith('--ec-ticket=')) this.ticket = a.slice(12);
    this.level = 'off'; this.n = 0; this.fails = 0; this.quitting = null;
  }
  mac(t) { return crypto.createHmac('sha256', this.key).update(t).digest('hex'); }
  call(method, p, body) {
    return new Promise((res) => {
      const q = http.request({ host: '127.0.0.1', port: this.port, path: `${p}${p.includes('?') ? '&' : '?'}ticket=${this.ticket}`, method, timeout: 15000, headers: { 'Content-Type': 'application/json' } }, (r) => { let b = ''; r.on('data', (c) => (b += c)).on('end', () => { let d = {}; try { d = JSON.parse(b); } catch {} res({ code: r.statusCode, d }); }); });
      q.on('timeout', () => q.destroy()).on('error', () => res({ code: 0, d: {} })); q.end(body ? JSON.stringify(body) : undefined);
    });
  }
  async start() {
    const openUrl = `engelcode://${this.ticket ? 'game' : 'play'}/${this.o.gameId}`; if (!this.ticket) return { ok: false, reason: 'no_hub', openUrl };
    const s = await this.call('GET', '/v1/session'); if (s.code !== 200) return { ok: false, reason: s.d.reason || 'no_hub', message: s.d.message, openUrl };
    if (this.o.requirePass !== false && !(await this.passTry())) return { ok: false, reason: 'no_pass', openUrl };
    if (this.key) { const h = await this.call('POST', '/v1/shield/hello', { sdk: SDK, sig: this.mac(`hello|${this.ticket}|${SDK}`) }); if (h.d.active && h.d.sig === this.mac(`ok|${this.ticket}|${h.d.level}`)) { this.level = h.d.level; this.bt = setInterval(() => this.beat(), 5000); this.beat(); } }
    this.pt = setInterval(() => this.poll(), 10000); return { ok: true, user: s.d.user, level: this.level, live: s.d.live };
  }
  async beat() {
    const n = ++this.n, t = Math.round(performance.now()); const r = await this.call('POST', '/v1/shield/beat', { n, t, sig: this.mac(`beat|${this.ticket}|${n}|${t}`) });
    if (r.d.kick && r.d.sig === this.mac(`ok|${this.ticket}|${n}|1`)) this.quit(r.d.kick.secondsLeft, 'EngelCode Shield: ' + r.d.kick.reason); else if (r.d.ok) this.clear('EngelCode Shield');
  }
  async poll() {
    const r = await this.call('GET', '/v1/poll'); if (r.code === 402) return this.quit(10, 'Spiel nicht gekauft'); if (r.code === 403 && r.d.reason === 'banned') return this.quit(10, 'Konto gesperrt'); if (r.code !== 200) { if (++this.fails >= 2) this.quit(15, 'EngelCode Hub wurde geschlossen'); return; }
    this.fails = 0; for (const a of r.d.announcements || []) this.emit('news', a); const m = r.d.maintenance || {}, u = r.d.update || {};
    if (m.active) this.quit(m.secondsLeft, m.shield ? m.message : 'Wartungsarbeiten: ' + m.message); else if (u.available && !u.offlineOnly) this.quit(u.secondsLeft, 'Pflicht-Update ' + u.version); else this.clear('');
  }
  quit(seconds, reason) { const s = Math.max(2, Number(seconds) || 2), at = Date.now() + s * 1000; if (this.quitting && (this.quitting === reason || this.quitAt <= at)) return; this.quitting = reason; this.quitAt = at; this.emit('quit', { seconds: s, reason }); } // der frühere Zeitpunkt gewinnt
  clear(only) { if (!this.quitting || (only && !this.quitting.includes(only))) return; this.quitting = null; this.emit('clear'); }
  report(code, detail = '') { detail = String(detail).slice(0, 120); return this.key ? this.call('POST', '/v1/shield/event', { code, detail, sig: this.mac(`event|${this.ticket}|${code}|${detail}`) }) : null; }
  /** Läuft gerade die kostenlose Demo? */
  get demo() { return process.env.EC_HUB_DEMO === '1' || process.argv.includes('--ec-demo'); }
  /** Erfolg freischalten (Kennung aus dem Studio, Bereich „Erfolge“). Mehrfach aufrufen schadet nicht */
  unlock(id) { return this.call('POST', '/v1/achievements?id=' + encodeURIComponent(id), {}); }
  /** Bilder je Sekunde für die Auslastung im Overlay, etwa alle 2 Sekunden */
  fps(v) { return this.call('POST', '/v1/fps?v=' + Math.round(v), {}); }
  async pass(nonce = '') { const r = await this.call('GET', '/v1/shield/pass?nonce=' + encodeURIComponent(nonce)); const info = r.d.pass && checkPass(r.d.pass, { gameId: this.o.gameId, uid: this.uid, nonce }); return info ? { token: r.d.pass, ...info } : null; }
  async passTry() { for (let i = 0; i < 3; i++) { if (i) await new Promise((r) => setTimeout(r, 3000)); const p = await this.pass(); if (p) return p; } return null; } // kurze Störung? noch zweimal versuchen
  stop() { clearInterval(this.bt); clearInterval(this.pt); }
}
module.exports = (o) => new Shield(o); module.exports.checkPass = checkPass;
