// Veröffentlichen von Spielen, Updates, DLCs und Launcher-Versionen.
// Gemeinsam genutzt vom Studio im Launcher und von tools/publish.js (für Claude / Kommandozeile).
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { GitHub } = require('./github');
const { packFolder } = require('./packer');

const MIME_OK = /\.(png|jpe?g|webp|gif|mp4|webm)$/i;

function slug(s) {
  return String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'spiel';
}

function emptyCatalog() {
  return { store: { name: 'EngelCode Hub', developer: 'EngelCode' }, launcher: null, announcements: [], promos: [], games: [] };
}

// Ein Medium (Bild/Video) hochladen. Kleine Dateien ins Repo (raw-URL), große als Release-Anhang.
async function uploadMedia(gh, gameId, localFile, log) {
  if (!localFile) return null;
  if (/^https?:\/\//i.test(localFile)) return localFile; // ist schon eine URL (z. B. YouTube)
  if (!MIME_OK.test(localFile)) throw new Error(`Dateityp nicht unterstützt: ${path.basename(localFile)}`);
  const size = fs.statSync(localFile).size;
  const name = `${Date.now().toString(36)}-${slug(path.parse(localFile).name)}${path.extname(localFile).toLowerCase()}`;
  if (size < 40 * 1024 * 1024) {
    log && log(`Lade ${path.basename(localFile)} hoch …`);
    const p = `media/${gameId}/${name}`;
    await gh.putFile(p, fs.readFileSync(localFile), `Medien: ${gameId}/${name}`);
    return gh.rawUrl(p);
  }
  log && log(`Großes Video ${path.basename(localFile)} wird als Anhang hochgeladen …`);
  const rel = await gh.getOrCreateRelease(`media-${gameId}`, `Medien ${gameId}`, 'Große Videos und Medien');
  const asset = await gh.uploadAsset(rel, localFile, name);
  return asset.browser_download_url;
}

async function uploadMediaList(gh, gameId, list, log) {
  const out = [];
  for (const m of list || []) out.push(await uploadMedia(gh, gameId, m, log));
  return out.filter(Boolean);
}

// Ordner packen und als Release-Anhang hochladen -> Build-Eintrag für den Katalog
async function uploadBuild(gh, { folder, exe, tag, title, notes, assetBase, onStatus }) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ec-pack-'));
  try {
    onStatus && onStatus({ phase: 'pack', text: `Packe ${path.basename(folder)} …`, p: 0 });
    const packed = await packFolder(folder, path.join(tmp, assetBase), (done, all) =>
      onStatus && onStatus({ phase: 'pack', text: `Packe Dateien … ${Math.round((done / all) * 100)} %`, p: done / all }));
    const rel = await gh.getOrCreateRelease(tag, title, notes);
    const urls = [];
    for (let i = 0; i < packed.parts.length; i++) {
      const part = packed.parts[i];
      const asset = await gh.uploadAsset(rel, part.file, path.basename(part.file), (s, t) =>
        onStatus && onStatus({ phase: 'upload', text: `Lade hoch (Teil ${i + 1}/${packed.parts.length}) … ${Math.round((s / t) * 100)} %`, p: s / t }));
      urls.push(asset.browser_download_url);
    }
    return { parts: urls, size: packed.size, installedSize: packed.installedSize, sha256: packed.sha256, exe };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/**
 * Neues Spiel oder Update veröffentlichen.
 * input: { id?, title, tagline, description, genre, tags[], status ('released'|'comingsoon'|'earlyaccess'),
 *          version, changelog, cover, hero, logo, screenshots[], videos[], requirements{}, options[],
 *          builds: { x64: {folder, exe}, ia32: {folder, exe} }, featured }
 * Felder, die fehlen, bleiben beim Update wie bisher.
 */
async function publishGame(gh, input, onStatus) {
  const log = (text) => onStatus && onStatus({ phase: 'info', text });
  const catalog = (await gh.getCatalog()) || emptyCatalog();
  const id = input.id || slug(input.title);
  let game = catalog.games.find((g) => g.id === id);
  const isNew = !game;
  if (!game) { game = { id, developer: 'EngelCode', dlcs: [], history: [], created: new Date().toISOString() }; catalog.games.push(game); }

  const copy = ['title', 'tagline', 'description', 'genre', 'tags', 'status', 'requirements', 'options', 'featured', 'releaseDate', 'accent', 'website', 'kickMinutes', 'live', 'offlineMode'];
  for (const k of copy) if (input[k] !== undefined && input[k] !== '' && input[k] !== null) game[k] = input[k];
  if (typeof input.offlineMode === 'boolean') game.offlineMode = input.offlineMode;

  if (input.cover) game.cover = await uploadMedia(gh, id, input.cover, log);
  if (input.hero) game.hero = await uploadMedia(gh, id, input.hero, log);
  if (input.logo) game.logo = await uploadMedia(gh, id, input.logo, log);
  if (input.screenshots) game.screenshots = await uploadMediaList(gh, id, input.screenshots, log);
  if (input.videos) game.videos = await uploadMediaList(gh, id, input.videos, log);

  const hasBuild = input.builds && (input.builds.x64?.folder || input.builds.ia32?.folder);
  if (hasBuild) {
    if (!input.version) throw new Error('Bitte eine Versionsnummer angeben (z. B. 1.0.0).');
    const tag = `${id}-v${input.version}`;
    const notes = `${game.title || id} ${input.version}\n\n${input.changelog || ''}`;
    game.builds = game.builds || {};
    for (const arch of ['x64', 'ia32']) {
      const b = input.builds[arch];
      if (!b || !b.folder) continue;
      onStatus && onStatus({ phase: 'info', text: `${arch === 'x64' ? '64-Bit' : '32-Bit'}-Version …` });
      game.builds[arch] = await uploadBuild(gh, {
        folder: b.folder, exe: b.exe, tag, title: `${game.title || id} ${input.version}`, notes,
        assetBase: `${id}-${input.version}-win-${arch}`, onStatus,
      });
    }
    game.version = input.version;
    game.history = [{ version: input.version, date: new Date().toISOString(), changelog: input.changelog || '' }, ...(game.history || [])].slice(0, 50);
    if (!game.status || game.status === 'comingsoon') game.status = 'released';
    if (!game.releaseDate) game.releaseDate = new Date().toISOString().slice(0, 10);
  }
  game.updated = new Date().toISOString();

  onStatus && onStatus({ phase: 'info', text: 'Speichere Katalog …' });
  await gh.saveCatalog(catalog, isNew ? `Neues Spiel: ${game.title || id}` : `Update: ${game.title || id} ${game.version || ''}`);
  onStatus && onStatus({ phase: 'done', text: 'Fertig! Alle Spieler sehen es in wenigen Minuten.' });
  return game;
}

/** DLC hinzufügen oder aktualisieren. input: { gameId, id?, title, description, image, version, folder, price } */
async function publishDlc(gh, input, onStatus) {
  const catalog = await gh.getCatalog();
  const game = catalog && catalog.games.find((g) => g.id === input.gameId);
  if (!game) throw new Error('Spiel nicht gefunden: ' + input.gameId);
  const id = input.id || slug(input.title);
  game.dlcs = game.dlcs || [];
  let dlc = game.dlcs.find((d) => d.id === id);
  if (!dlc) { dlc = { id }; game.dlcs.push(dlc); }
  for (const k of ['title', 'description', 'price']) if (input[k]) dlc[k] = input[k];
  if (input.image) dlc.image = await uploadMedia(gh, game.id, input.image, (t) => onStatus && onStatus({ phase: 'info', text: t }));
  if (input.folder) {
    const version = input.version || '1.0.0';
    const b = await uploadBuild(gh, {
      folder: input.folder, tag: `${game.id}-dlc-${id}-v${version}`, title: `${game.title} – ${dlc.title} ${version}`,
      notes: dlc.description || '', assetBase: `${game.id}-dlc-${id}-${version}`, onStatus,
    });
    dlc.version = version; dlc.parts = b.parts; dlc.size = b.size; dlc.installedSize = b.installedSize; dlc.sha256 = b.sha256;
  }
  await gh.saveCatalog(catalog, `DLC: ${game.title} – ${dlc.title}`);
  onStatus && onStatus({ phase: 'done', text: 'DLC veröffentlicht!' });
  return dlc;
}

/** Neue Launcher-Version veröffentlichen. input: { version, notes, x64: setupExe, ia32: setupExe } */
async function publishLauncher(gh, input, onStatus) {
  const catalog = (await gh.getCatalog()) || emptyCatalog();
  const tag = `launcher-v${input.version}`;
  const rel = await gh.getOrCreateRelease(tag, `EngelCode Hub ${input.version}`, input.notes || '');
  const downloads = {};
  for (const arch of ['x64', 'ia32']) {
    if (!input[arch]) continue;
    const a = await gh.uploadAsset(rel, input[arch], `EngelCode-Hub-Setup-${input.version}-${arch}.exe`, (s, t) =>
      onStatus && onStatus({ phase: 'upload', text: `Launcher ${arch} … ${Math.round((s / t) * 100)} %`, p: s / t }));
    downloads[arch] = a.browser_download_url;
  }
  catalog.launcher = { version: input.version, notes: input.notes || '', mandatory: !!input.mandatory, date: new Date().toISOString(), downloads };
  await gh.saveCatalog(catalog, `Launcher ${input.version}`);
  onStatus && onStatus({ phase: 'done', text: 'Launcher-Update veröffentlicht!' });
  return catalog.launcher;
}

/** Neue Launcher-Oberfläche live veröffentlichen (ohne Neuinstallation). input: { version, dir (renderer-Ordner), minApp } */
async function publishUi(gh, input, onStatus) {
  const catalog = (await gh.getCatalog()) || emptyCatalog();
  const b = await uploadBuild(gh, { folder: input.dir, tag: `launcher-ui-v${input.version}`, title: `Launcher-Oberfläche ${input.version}`, notes: input.notes || '', assetBase: `launcher-ui-${input.version}`, onStatus });
  catalog.launcherUi = { version: input.version, url: b.parts[0], sha256: b.sha256, minApp: input.minApp || '1.0.0', date: new Date().toISOString() };
  await gh.saveCatalog(catalog, `Launcher-Oberfläche ${input.version}`);
  onStatus && onStatus({ phase: 'done', text: 'Oberfläche live veröffentlicht – alle Launcher übernehmen sie automatisch.' });
  return catalog.launcherUi;
}

/** Store beim ersten Mal einrichten: Repo anlegen und Startkatalog + Bilder hochladen. */
async function setupStore(gh, defaultCatalog, mediaDir, onStatus, webDir, ownerId) {
  const log = (text) => onStatus && onStatus({ phase: 'info', text });
  if (!(await gh.repoExists())) { log('Lege Repository an …'); await gh.createRepo(); await new Promise((r) => setTimeout(r, 2500)); }
  // Webseite (Download-Seite, Google-Anmeldung) und Werkzeuge hochladen
  if (webDir && fs.existsSync(webDir)) {
    const walk = (d, rel = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name), rel + e.name + '/') : [[path.join(d, e.name), rel + e.name]]);
    for (const [abs, rel] of walk(webDir)) { log(`Lade ${rel} hoch …`); await gh.putFile(rel, fs.readFileSync(abs), `Webseite: ${rel}`); }
    try { await gh.api('POST', `${gh.r}/pages`, { source: { branch: gh.branch, path: '/' } }); log('Webseite (GitHub Pages) eingeschaltet'); } catch (e) { if (e.status !== 409) log('Hinweis: GitHub Pages bitte einmal manuell einschalten (' + e.message + ')'); }
  }
  const existing = await gh.getCatalog();
  if (existing) {
    if (ownerId && !(existing.owners || []).length) { existing.owners = [ownerId]; await gh.saveCatalog(existing, 'Owner festgelegt'); }
    onStatus && onStatus({ phase: 'done', text: 'Store ist schon eingerichtet.' }); return existing;
  }
  const catalog = JSON.parse(JSON.stringify(defaultCatalog));
  // lokale Startbilder (bundled://datei) hochladen und durch Online-Adressen ersetzen
  const fix = async (v) => {
    if (typeof v === 'string' && v.startsWith('bundled://')) {
      const f = v.slice('bundled://'.length);
      log(`Lade ${f} hoch …`);
      const p = `media/start/${f}`;
      await gh.putFile(p, fs.readFileSync(path.join(mediaDir, f)), `Startbild ${f}`);
      return gh.rawUrl(p);
    }
    if (Array.isArray(v)) { const o = []; for (const x of v) o.push(await fix(x)); return o; }
    if (v && typeof v === 'object') { for (const k of Object.keys(v)) v[k] = await fix(v[k]); return v; }
    return v;
  };
  await fix(catalog);
  if (ownerId) catalog.owners = [ownerId];
  await gh.saveCatalog(catalog, 'EngelCode Hub eingerichtet');
  onStatus && onStatus({ phase: 'done', text: 'Store eingerichtet!' });
  return catalog;
}

module.exports = { GitHub, publishUi, publishGame, publishDlc, publishLauncher, setupStore, uploadMedia, slug, emptyCatalog };
