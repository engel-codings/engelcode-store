#!/usr/bin/env node
// EngelCode Store – Kommandozeile zum Veröffentlichen (für Claude und den Owner).
// Einrichtung: npm install   ·   Schlüssel: GITHUB_TOKEN=ghp_… (oder gh auth token)
//
//   node publish.js game  spiel.json             Spiel/Update (spiel.json wie im Katalog + builds:{x64:{folder,exe}, ia32:{…}})
//   node publish.js dlc   dlc.json               DLC  ({gameId,title,description,image,version,folder})
//   node publish.js launcher 1.0.1 x64.exe ia32.exe ["Notizen"] [--pflicht]
//   node publish.js ui 1.0.1 ../renderer [minApp]  Launcher-Oberfläche live tauschen (ohne Neuinstallation)
//   node publish.js announce "Titel" "Text" [spielId] [--wichtig] [--nicht-im-spiel]
//   node publish.js wartung <spielId> an|aus ["Meldung"] ["2026-12-10T18:00"]
//   node publish.js set <spielId> <feld> '<json>'  z. B. set rostwald live '{"event":"winter"}'
'use strict';
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const P = require('./lib/publisher');

const token = process.env.GITHUB_TOKEN || (() => { try { return execSync('gh auth token', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } })();
const gh = new P.GitHub({ token, owner: process.env.EC_OWNER || 'engel-codings', repo: process.env.EC_REPO || 'engelcode-store' });
const log = (s) => { if (s.phase === 'pack' || s.phase === 'upload') process.stdout.write(`\r${s.text}          `); else console.log((s.phase === 'done' ? '\n✓ ' : '· ') + s.text); };
const [cmd, ...a] = process.argv.slice(2);
const flag = (f) => a.includes(f);
const args = a.filter((x) => !x.startsWith('--'));

(async () => {
  if (!token) throw new Error('Kein GitHub-Schlüssel (GITHUB_TOKEN) gefunden.');
  switch (cmd) {
    case 'game': { const j = JSON.parse(fs.readFileSync(args[0], 'utf8')); const base = path.dirname(path.resolve(args[0]));
      for (const k of ['cover', 'hero', 'logo']) if (j[k] && !/^https?:/.test(j[k])) j[k] = path.resolve(base, j[k]);
      for (const k of ['screenshots', 'videos']) if (j[k]) j[k] = j[k].map((x) => (/^https?:/.test(x) ? x : path.resolve(base, x)));
      for (const ar of ['x64', 'ia32']) if (j.builds?.[ar]?.folder) j.builds[ar].folder = path.resolve(base, j.builds[ar].folder);
      return P.publishGame(gh, j, log); }
    case 'dlc': { const j = JSON.parse(fs.readFileSync(args[0], 'utf8')); return P.publishDlc(gh, j, log); }
    case 'launcher': return P.publishLauncher(gh, { version: args[0], x64: args[1], ia32: args[2], notes: args[3] || '', mandatory: flag('--pflicht') }, log);
    case 'ui': return P.publishUi(gh, { version: args[0], dir: path.resolve(args[1]), minApp: args[2] }, log);
    case 'announce': { const c = await gh.getCatalog(); c.announcements = c.announcements || [];
      c.announcements.unshift({ id: 'n' + Date.now().toString(36), title: args[0], text: args[1] || '', gameId: args[2] || null, level: flag('--wichtig') ? 'important' : 'info', showInGame: !flag('--nicht-im-spiel'), showInLauncher: true, date: new Date().toISOString() });
      await gh.saveCatalog(c, 'Ankündigung: ' + args[0]); return console.log('✓ Ankündigung gesendet'); }
    case 'wartung': { const c = await gh.getCatalog(); const g = c.games.find((x) => x.id === args[0]); if (!g) throw new Error('Spiel nicht gefunden');
      g.maintenance = { active: args[1] === 'an', message: args[2] || '', until: args[3] || null }; await gh.saveCatalog(c, `Wartung ${args[1]}: ${g.title}`); return console.log(`✓ Wartung ${args[1]}`); }
    case 'set': { const c = await gh.getCatalog(); const g = c.games.find((x) => x.id === args[0]); if (!g) throw new Error('Spiel nicht gefunden');
      g[args[1]] = JSON.parse(args[2]); await gh.saveCatalog(c, `${g.title}: ${args[1]} geändert`); return console.log('✓ gespeichert'); }
    default: console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 13).join('\n'));
  }
})().catch((e) => { console.error('\n✗ ' + e.message); process.exit(1); });
