// EngelCode Shield – Test-Launcher: startet ein Spiel so, wie es der EngelCode Hub 2.0 tut, und zeigt an, was das Spiel meldet.
// Braucht nur Node 18+. Damit lässt sich der Einbau prüfen, ohne den echten Launcher zu starten.
//
//   node test-launcher.mjs --game rostwald --version 3.2.4 [--level standard|strict|off|old] [--kick 20] [--clear 10] [--timeout 60] -- ./Spiel.x86_64 --headless
//
//   --level old   verhält sich wie ein Launcher vor 2.0 (kein Shield) – das Spiel muss ganz normal laufen
//   --kick  20    nach 20 Sekunden „Spiel wird beendet“ (30 s Countdown) – das Spiel muss vorher speichern und sich selbst schließen
//   --clear 10    10 Sekunden nach dem Kick Entwarnung geben – das Spiel muss weiterlaufen
//   --timeout 60  Spiel nach 60 Sekunden beenden (Standard)
// Hinweis: Echte Ausweise unterschreibt nur der EngelCode-Server. Mit REQUIRE_PASS = true MUSS hier nach etwa 10 Sekunden „Zugang konnte nicht bestätigt werden“ erscheinen.
// Für die übrigen Prüfungen REQUIRE_PASS kurz auf false stellen und vor dem Export wieder auf true.
import http from 'node:http'; import crypto from 'node:crypto'; import { spawn } from 'node:child_process';
const A = process.argv.slice(2); const cut = A.indexOf('--'); const opt = {}; for (let i = 0; i < (cut < 0 ? A.length : cut); i += 2) opt[A[i].replace(/^--/, '')] = A[i + 1]; const cmd = cut < 0 ? [] : A.slice(cut + 1);
if (!opt.game || !cmd.length) { console.log('Aufruf: node test-launcher.mjs --game <id> --version <x.y.z> [--level standard|strict|off|old] [--kick s] [--clear s] [--timeout s] -- <spiel> [argumente]'); process.exit(1); }
const level = opt.level || 'standard', version = opt.version || '1.0.0', ticket = 'test-' + crypto.randomBytes(12).toString('hex'), key = crypto.randomBytes(32).toString('hex'); const on = !['off', 'old'].includes(level);
const mac = (t) => crypto.createHmac('sha256', key).update(t).digest('hex'); const R = { session: false, hello: '', beats: 0, bad: 0, events: [], pass: 0 }; let kickAt = 0; const t0 = Date.now(); const log = (...x) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s]`, ...x);
const left = () => (kickAt ? Math.max(0, Math.round((kickAt - Date.now()) / 1000)) : null); const reason = 'Test: Cheat-Programm';
const status = () => ({ ok: true, user: { id: 'test-uid', name: 'Testspieler' }, game: { id: opt.game, version, latest: version }, offlineOnly: false, update: { available: false }, announcements: [], ...(level === 'old' ? {} : { shield: { active: on, level: on ? level : 'off', kick: kickAt ? { active: true, secondsLeft: left(), reason } : { active: false } } }), maintenance: kickAt ? { active: true, shield: true, message: 'EngelCode Shield: ' + reason, until: null, secondsLeft: left() } : { active: false }, live: {}, join: null, joinRequests: [], friendsOnline: 0, serverTime: new Date().toISOString() });
const srv = http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://127.0.0.1'); const send = (c, o) => { r.writeHead(c, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(o)); }; const chunks = []; for await (const c of q) chunks.push(c); let b = {}; try { b = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch {}
  const p = u.pathname; if (p === '/v1/ping') return send(200, { ok: true, hub: 'EngelCode Hub' }); if ((u.searchParams.get('ticket') || q.headers['x-ec-ticket']) !== ticket) return send(403, { ok: false, reason: 'no_ticket', message: 'Falsches Ticket' });
  if (p === '/v1/session') { if (!R.session) log('✓ Spiel hat sich angemeldet'); R.session = true; return send(200, status()); } if (p === '/v1/poll') return send(200, status());
  if (p.startsWith('/v1/shield/')) {
    if (level === 'old') return send(404, { ok: false, reason: 'unknown' }); const w = p.slice(11);
    if (w === 'pass') { R.pass++; log('Ausweis angefragt', u.searchParams.get('nonce') ? '(mit Zufallswert)' : '', '– der Test-Launcher kann keinen echten ausstellen'); return send(503, { ok: false, reason: 'no_pass' }); }
    if (!on) return send(200, { ok: true, active: false, level: 'off' });
    const want = w === 'hello' ? `hello|${ticket}|${b.sdk || ''}` : w === 'beat' ? `beat|${ticket}|${b.n}|${b.t}` : `event|${ticket}|${b.code}|${b.detail || ''}`; if (b.sig !== mac(want)) { R.bad++; log('✗ falsche Unterschrift bei', w); return send(403, { ok: false, reason: 'bad_sig' }); }
    if (w === 'hello') { R.hello = b.sdk; log('✓ Shield-Modul verbunden:', b.sdk); return send(200, { ok: true, active: true, level, sig: mac(`ok|${ticket}|${level}`) }); }
    if (w === 'beat') { R.beats++; return send(200, { ok: true, kick: kickAt ? { active: true, secondsLeft: left(), reason } : { active: false }, sig: mac(`ok|${ticket}|${b.n}|${kickAt ? 1 : 0}`) }); }
    if (w === 'event') { R.events.push(`${b.code}${b.detail ? ': ' + b.detail : ''}`); log('! Meldung vom Spiel:', b.code, b.detail || ''); return send(200, { ok: true }); }
  }
  if (p === '/v1/saves') return send(200, { ok: true, saves: {} }); if (p === '/v1/save') return q.method === 'GET' ? send(404, { ok: false, reason: 'no_save' }) : send(200, { ok: true }); if (p === '/v1/friends') return send(200, { ok: true, friends: [] }); send(200, { ok: true });
});
srv.on('error', () => { console.log('Port 47820 ist belegt – bitte den echten EngelCode Hub beenden.'); process.exit(1); });
srv.listen(47820, '127.0.0.1', () => {
  const E = { ...process.env, EC_HUB_TICKET: ticket, EC_HUB_PORT: '47820', EC_HUB_USER: 'Testspieler', EC_HUB_USER_ID: 'test-uid', EC_HUB_LANG: opt.lang || 'de', EC_HUB_OFFLINE_ONLY: '', ...(level === 'old' ? {} : { EC_SHIELD: level, EC_SHIELD_KEY: on ? key : '' }) };
  const c = spawn(cmd[0], [...cmd.slice(1), `--ec-ticket=${ticket}`], { env: E, stdio: 'inherit' }); c.on('error', (e) => { console.log('Start fehlgeschlagen:', e.message); process.exit(1); }); let byUs = false;
  if (opt.kick) setTimeout(() => { kickAt = Date.now() + 30000; log('→ Kick ausgelöst (30 s)'); if (opt.clear) setTimeout(() => { kickAt = 0; log('→ Entwarnung'); }, opt.clear * 1000); }, opt.kick * 1000);
  setTimeout(() => { byUs = true; c.kill(); }, (Number(opt.timeout) || 60) * 1000);
  c.on('exit', (code) => { const s = (Date.now() - t0) / 1000; log(byUs ? 'Zeit um – Spiel beendet' : `Spiel hat sich selbst beendet (Code ${code})`); console.log('\nErgebnis');
    const row = (ok, t) => console.log(ok ? '  ✓' : '  ✗', t); row(R.session, 'Anmeldung beim Launcher'); if (on) { row(!!R.hello, `Shield-Modul verbunden${R.hello ? ' (' + R.hello + ')' : ''}`); row(R.beats >= Math.floor(s / 10) - 2 && R.beats > 0, `Herzschläge: ${R.beats} in ${Math.round(s)} s (etwa alle 5 s)`); row(!R.bad, 'Unterschriften stimmen'); } console.log('  Meldungen vom Spiel:', R.events.length ? R.events.join(' | ') : 'keine', '| Ausweis-Anfragen:', R.pass); if (opt.kick && !opt.clear) row(!byUs, 'Spiel hat sich nach dem Kick selbst beendet'); if (opt.kick && opt.clear) row(byUs, 'Spiel lief nach der Entwarnung weiter'); process.exit(0); });
});
