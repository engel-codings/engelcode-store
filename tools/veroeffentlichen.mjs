// Veröffentlicht alle bereitliegenden Spieldateien. Läuft nur in GitHub Actions (Knopf "Spiel veröffentlichen").
// Jeder Zweig upload/<spiel>-<version>-<x64|ia32> enthält auftrag.json und die ZIP in Teilen (teil-01, teil-02 …).
// Eine kostenlose Demo heißt upload/<spiel>-demo-<version>-<x64|ia32> und hat im Auftrag "channel": "demo". Sie landet neben dem Kaufspiel und ändert es nicht.
// Der Launcher liegt als upload/launcher-<version> bereit, mit beiden Installern (Ordner x64 und ia32) in einem Zweig.
// Ablauf je Spielversion: 64 und 32 Bit zusammensetzen → Prüfsummen prüfen → Release + ZIPs → Shield-Dateilisten → Katalog → Zweige löschen.
// 64 und 32 Bit einer Version gehen mit EINEM Katalog-Eintrag genau gleichzeitig online. Stimmt bei einer etwas nicht, geht keine online.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const REPO = process.env.GITHUB_REPOSITORY || 'engel-codings/engelcode-store';
const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const git = (...a) => run('git', a);
const gh = (...a) => run('gh', a);
const sha1 = (s) => createHash('sha1').update(s).digest('hex').slice(0, 12); // gleiche Kennung wie das Studio bei Übersetzungen
const muss = (ok, text) => { if (!ok) throw new Error(text); };
function shaDatei(f) {
  const h = createHash('sha256'); const fd = fs.openSync(f, 'r'); const b = Buffer.alloc(1 << 22); let n;
  while ((n = fs.readSync(fd, b, 0, b.length, null)) > 0) h.update(b.subarray(0, n));
  fs.closeSync(fd); return h.digest('hex');
}

git('config', 'user.name', 'EngelCode Store');
git('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com');
const zweige = git('ls-remote', '--heads', 'origin', 'upload/*').split('\n').filter(Boolean).map((z) => z.split('refs/heads/')[1]);
if (!zweige.length) { console.log('Es liegt nichts zum Veröffentlichen bereit.'); process.exit(0); }
console.log('Bereit:', zweige.join(', '));

// Änderung auf main speichern. Hat inzwischen jemand anders etwas geändert, wird sie auf den neuen Stand angewendet.
function speichern(nachricht, aendern) {
  for (let v = 1; ; v++) {
    git('fetch', '-q', 'origin', 'main'); git('reset', '-q', '--hard', 'origin/main');
    aendern(); git('add', '-A');
    if (!git('status', '--porcelain')) return git('rev-parse', 'HEAD');
    git('commit', '-q', '-m', nachricht);
    try { git('push', '-q', 'origin', 'HEAD:main'); return git('rev-parse', 'HEAD'); } catch (e) { if (v >= 5) throw e; console.log('Store wurde gerade geändert, neuer Versuch …'); }
  }
}

// Eine Architektur prüfen und ins Release legen. Im Store sieht man davon noch nichts.
function vorbereiten(zweig) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ec-'));
  git('fetch', '-q', '--depth', '1', 'origin', `refs/heads/${zweig}`);
  const ordner = path.join(tmp, 'zweig'); git('worktree', 'add', '-q', '--detach', ordner, 'FETCH_HEAD');
  const a = JSON.parse(fs.readFileSync(path.join(ordner, 'auftrag.json'), 'utf8'));
  muss(/^[a-z0-9-]{1,30}$/.test(a.id), 'Ungültige Spiel-ID'); muss(/^\d+(\.\d+){1,3}$/.test(a.version), 'Ungültige Version'); muss(['x64', 'ia32'].includes(a.arch), 'Ungültige Architektur');
  const demo = a.channel === 'demo'; muss(!a.channel || demo, 'Unbekannter Kanal'); const id = a.id + (demo ? '-demo' : '');
  muss(zweig === `upload/${id}-${a.version}-${a.arch}`, 'Zweig und Auftrag passen nicht zusammen');
  const name = `${id}-${a.version}-win-${a.arch}`; console.log(`\n== ${name}`);

  // 1. zusammensetzen und prüfen
  const zip = path.join(tmp, `${name}.zip`); fs.writeFileSync(zip, '');
  for (const t of fs.readdirSync(ordner).filter((f) => /^teil-\d+$/.test(f)).sort()) fs.appendFileSync(zip, fs.readFileSync(path.join(ordner, t)));
  muss(fs.statSync(zip).size === a.size, 'Die ZIP hat die falsche Größe'); muss(shaDatei(zip) === a.sha256, 'Die Prüfsumme der ZIP stimmt nicht');
  const aus = path.join(tmp, 'aus'); run('unzip', ['-q', zip, '-d', aus]);
  const files = {}; let summe = 0;
  const lies = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((x, y) => (x.name < y.name ? -1 : 1))) {
      const p = path.join(d, e.name); if (e.isDirectory()) { lies(p); continue; }
      const s = fs.statSync(p).size; summe += s; files[path.relative(aus, p).split(path.sep).join('/')] = [s, shaDatei(p)];
    }
  };
  lies(aus); muss(files[a.exe], `${a.exe} fehlt in der ZIP`); muss(summe === a.installedSize, 'Die Größe der Spieldateien stimmt nicht');
  console.log(`ZIP geprüft: ${Object.keys(files).length} Dateien, ${Math.round(a.size / 1e6)} MB`);

  // 2. Release mit der ZIP
  const spiel = JSON.parse(fs.readFileSync('catalog.json', 'utf8')).games.find((g) => g.id === a.id); muss(spiel, `${a.id} steht noch nicht im Store`);
  const tag = `${id}-v${a.version}`, titel = spiel.title + (demo ? ' Demo' : ''); let da = true; try { gh('api', `repos/${REPO}/releases/tags/${tag}`, '--silent'); } catch { da = false; }
  if (!da) gh('release', 'create', tag, '-R', REPO, '--target', 'main', '--latest=false', '--title', `${titel} ${a.version}`, '--notes', `${titel} ${a.version}\n\n${a.changelog || ''}`);
  gh('release', 'upload', tag, zip, '-R', REPO, '--clobber');
  const datei = JSON.parse(gh('api', `repos/${REPO}/releases/tags/${tag}`)).assets.find((x) => x.name === `${name}.zip`);
  muss(datei && datei.size === a.size, 'Die ZIP ist nicht vollständig im Release angekommen'); console.log('Release fertig:', datei.browser_download_url);

  const liste = JSON.stringify({ v: 1, game: name, files });
  return { a, zweig, tmp, ordner, name, spiel, url: datei.browser_download_url, liste, pfad: `shield/${name}.json` };
}

function veroeffentliche(gruppe) {
  const teile = gruppe.map(vorbereiten); const { a, spiel } = teile[0];
  if (teile.length < 2) console.log(`Hinweis: Von ${a.id} ${a.version} liegt nur ${a.arch} bereit, die andere Version bleibt im Store wie sie ist.`);

  // 3. Shield-Dateilisten (die Adressen zeigen fest auf diesen Stand)
  const stand = speichern(`Shield: Dateiliste ${teile.map((t) => t.name).join(' + ')}`, () => { for (const t of teile) fs.writeFileSync(t.pfad, t.liste); });

  // 4. Store-Eintrag: alle Architekturen in einem Schritt
  speichern(`${a.channel === 'demo' ? 'Demo' : 'Update'}: ${spiel.title} ${a.version}`, () => {
    const c = JSON.parse(fs.readFileSync('catalog.json', 'utf8')); const g = c.games.find((x) => x.id === a.id); const jetzt = new Date().toISOString();
    const demo = a.channel === 'demo', builds = demo ? (g.demo && g.demo.version === a.version ? g.demo.builds || {} : {}) : (g.builds = g.builds || {});
    for (const t of teile) builds[t.a.arch] = {
      parts: [t.url], size: t.a.size, installedSize: t.a.installedSize, sha256: t.a.sha256, exe: t.a.exe,
      files: { url: `https://raw.githubusercontent.com/${REPO}/${stand}/${t.pfad}`, sha256: createHash('sha256').update(t.liste).digest('hex'), zip: t.a.sha256 },
    };
    if (demo) { // Kaufspiel, Version und Status bleiben, wie sie sind
      g.demo = { ...(g.demo || {}), version: a.version, builds, changelog: a.changelog || '', date: jetzt, note: a.note || (g.demo && g.demo.note) || '' };
      for (const k of ['changelog', 'note']) for (const l of ['en', 'ru']) if (a[`${k}_${l}`]) { g.demo[`${k}_${l}`] = a[`${k}_${l}`]; (g.demo._tr = g.demo._tr || {})[`${k}_${l}`] = sha1(g.demo[k]); }
      g.updated = c.updated = jetzt; fs.writeFileSync('catalog.json', JSON.stringify(c, null, 2) + '\n'); return;
    }
    g.version = a.version; if (!g.status || g.status === 'comingsoon') g.status = a.status || 'released'; // sonst bleibt der Status aus dem Studio
    if (!g.releaseDate) g.releaseDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
    g.history = g.history || [];
    if (!g.history.some((h) => h.version === a.version)) {
      const h = { version: a.version, date: jetzt, changelog: a.changelog || '', _tr: {} };
      for (const l of ['en', 'ru']) if (a[`changelog_${l}`]) { h[`changelog_${l}`] = a[`changelog_${l}`]; h._tr[`changelog_${l}`] = sha1(h.changelog); }
      g.history = [h, ...g.history].slice(0, 50);
    }
    g.updated = c.updated = jetzt; fs.writeFileSync('catalog.json', JSON.stringify(c, null, 2));
  });

  // 5. aufräumen
  for (const t of teile) {
    git('worktree', 'remove', '--force', t.ordner); fs.rmSync(t.tmp, { recursive: true, force: true });
    git('push', '-q', 'origin', '--delete', t.zweig);
  }
  console.log(`✓ ${spiel.title}${a.channel === 'demo' ? ' Demo' : ''} ${a.version} ist im Store (${teile.map((t) => t.a.arch).join(' + ')}).`);
}
// Launcher: beide Installer prüfen → Release → erst dann der Store-Eintrag. Danach bieten alle Launcher und die Website das Update an.
function launcherVeroeffentlichen(zweig) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ec-')); git('fetch', '-q', '--depth', '1', 'origin', `refs/heads/${zweig}`);
  const ordner = path.join(tmp, 'zweig'); git('worktree', 'add', '-q', '--detach', ordner, 'FETCH_HEAD');
  const a = JSON.parse(fs.readFileSync(path.join(ordner, 'auftrag.json'), 'utf8')); muss(/^\d+\.\d+\.\d+$/.test(a.version) && zweig === `upload/launcher-${a.version}`, 'Zweig und Auftrag passen nicht zusammen');
  const teil = (v) => v.split('.').map(Number); const neuer = (x, y) => { const [p, q] = [teil(x), teil(y)]; for (let i = 0; i < 3; i++) if ((p[i] || 0) !== (q[i] || 0)) return (p[i] || 0) > (q[i] || 0); return false; };
  const alt = JSON.parse(fs.readFileSync('catalog.json', 'utf8')).launcher?.version || '0.0.0'; muss(!neuer(alt, a.version), `Im Store steht schon ${alt}`); console.log(`\n== EngelCode Hub ${a.version} (bisher ${alt})`);
  const dateien = {};
  for (const arch of ['x64', 'ia32']) {
    const name = `EngelCode-Hub-Setup-${a.version}-${arch}.exe`, f = path.join(tmp, name), d = path.join(ordner, arch), soll = a.dateien[arch]; fs.writeFileSync(f, '');
    for (const t of fs.readdirSync(d).filter((x) => /^teil-\d+$/.test(x)).sort()) fs.appendFileSync(f, fs.readFileSync(path.join(d, t)));
    muss(fs.statSync(f).size === soll.size, `${name}: falsche Größe`); muss(shaDatei(f) === soll.sha256, `${name}: Prüfsumme stimmt nicht`); dateien[arch] = { name, f, ...soll }; console.log(`${name} geprüft`);
  }
  const tag = `launcher-v${a.version}`; let da = true; try { gh('api', `repos/${REPO}/releases/tags/${tag}`, '--silent'); } catch { da = false; }
  if (!da) gh('release', 'create', tag, '-R', REPO, '--target', 'main', '--title', `EngelCode Hub ${a.version}`, '--notes', a.notes);
  gh('release', 'upload', tag, dateien.x64.f, dateien.ia32.f, '-R', REPO, '--clobber');
  const assets = JSON.parse(gh('api', `repos/${REPO}/releases/tags/${tag}`)).assets; const downloads = {}, sha256 = {};
  for (const [arch, d] of Object.entries(dateien)) { const x = assets.find((y) => y.name === d.name); muss(x && x.size === d.size, `${d.name} ist nicht vollständig im Release angekommen`); downloads[arch] = x.browser_download_url; sha256[arch] = d.sha256; }
  speichern(`Launcher-Update ${a.version}`, () => {
    const c = JSON.parse(fs.readFileSync('catalog.json', 'utf8')); const jetzt = new Date().toISOString(); const tr = {}; for (const l of ['en', 'ru']) if (a[`notes_${l}`]) tr[`notes_${l}`] = sha1(a.notes);
    c.launcher = { version: a.version, notes: a.notes, mandatory: !!a.mandatory, date: jetzt, downloads, sha256, size: { x64: a.dateien.x64.size, ia32: a.dateien.ia32.size }, _tr: tr, notes_en: a.notes_en, notes_ru: a.notes_ru };
    c.launcherHistory = [{ version: a.version, date: jetzt, notes: a.notes, notes_en: a.notes_en, notes_ru: a.notes_ru, mandatory: !!a.mandatory }, ...(c.launcherHistory || []).filter((h) => h.version !== a.version)].slice(0, 30);
    for (const r of c.roadmap || []) if (r.id === a.roadmap) r.status = 'done';
    c.updated = jetzt; fs.writeFileSync('catalog.json', JSON.stringify(c, null, 2) + '\n');
  });
  git('worktree', 'remove', '--force', ordner); fs.rmSync(tmp, { recursive: true, force: true }); git('push', '-q', 'origin', '--delete', zweig); console.log(`✓ EngelCode Hub ${a.version} ist veröffentlicht.`);
}
const gruppen = new Map(); // upload/<spiel>-<version> → Zweige für x64 und ia32
for (const z of zweige) {
  if (z.startsWith('upload/launcher-')) { gruppen.set(z, [z]); continue; }
  const k = z.replace(/-(x64|ia32)$/, ''); gruppen.set(k, [...(gruppen.get(k) || []), z]);
}
for (const [k, g] of gruppen) { if (k.startsWith('upload/launcher-')) launcherVeroeffentlichen(g[0]); else veroeffentliche(g); }
