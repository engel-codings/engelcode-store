// EngelCode – Website-Studio: Startseite & Design (dieselben Katalog-Felder wie im Launcher-Studio: home, look, games[].badges/priority/featured)
'use strict';
const HM_SEC = [['news', 'Neuigkeiten', true], ['deals', 'Angebote', true], ['new', 'Neu', false], ['popular', 'Beliebt', false], ['free', 'Kostenlos', false],
  ['all', 'Alle Spiele', true], ['soon', 'Demnächst', true], ['apps', 'Apps von EngelCode', true], ['partners', 'Partner & Sponsoren', true]];
const HM_BADGES = ['NEU', 'UPDATE', 'GRATIS', 'SALE'];
const HM_CLS = { NEU: 'new', NEW: 'new', UPDATE: 'upd', GRATIS: 'free', FREE: 'free', SALE: 'sale', BETA: 'upd', HOT: 'sale' };
function hmSections(c) {
  const saved = ((c || {}).home || {}).sections || [];
  const out = saved.filter((x) => HM_SEC.some((d) => d[0] === x.id)).map((x) => ({ ...x }));
  for (const [id, , on] of HM_SEC) if (!out.some((x) => x.id === id)) out.push({ id, on, title: '' });
  return out.map((x) => ({ ...x, def: HM_SEC.find((d) => d[0] === x.id)[1] }));
}
function hmState() {
  const c = C(); const games = [...(c.games || [])].map((g, i) => ({ ...g, _i: i })).sort((a, b) => (b.priority || 0) - (a.priority || 0) || a._i - b._i);
  const hg = (c.home || {}).heroGames || []; const feat = games.filter((g) => g.featured);
  const L = c.look || {};
  return { games: games.map((g) => ({ id: g.id, title: g.title, cover: g.cover, hidden: !!g.hidden, featured: !!g.featured, badges: [...(g.badges || [])] })),
    hero: [...hg.filter((id) => feat.some((g) => g.id === id)), ...feat.filter((g) => !hg.includes(g.id)).map((g) => g.id)],
    discord: (c.discord || {}).appId || '', seconds: (c.home || {}).heroSeconds || 8, sections: hmSections(c).map(({ id, on, title, def }) => ({ id, on, title: title || '', def })),
    look: { accent: L.accent || '', bg: L.bg || 'none', from: L.from || '#1a1a20', to: L.to || '#000000', image: L.image || '', dim: L.dim ?? 55 } };
}
function tHome() {
  if (!ST.home) ST.home = hmState(); const H = ST.home; const T = (id) => H.games.find((g) => g.id === id);
  const arr = (l, i, n) => `<span class="hmord"><button class="btn sm ghost" data-hx="move" data-l="${l}" data-i="${i}" data-v="-1" ${i === 0 ? 'disabled' : ''}>▲</button><button class="btn sm ghost" data-hx="move" data-l="${l}" data-i="${i}" data-v="1" ${i === n - 1 ? 'disabled' : ''}>▼</button></span>`;
  const prevBg = H.look.bg === 'gradient' ? `background:linear-gradient(160deg,${esc(H.look.from)},${esc(H.look.to)})` : H.look.bg === 'image' && H.look.image ? `background:linear-gradient(rgba(0,0,0,${H.look.dim / 100}),rgba(0,0,0,${H.look.dim / 100})),url('${esc(H.look.image)}') center/cover` : '';
  return `<h1 class="sh">Startseite &amp; Design</h1><p class="note">Gilt sofort für alle – auf der Website und im Launcher (gleiche Einstellungen wie im Launcher-Studio).</p>
  <div class="box"><h3>Spiele auf der Startseite</h3><p class="mut" style="margin-top:0">Reihenfolge mit ▲▼. <b>Hervorgehoben</b> = erscheint im großen Banner. Abzeichen erscheinen auf der Spielkarte (max. 3).</p>
    ${H.games.map((g, i) => `<div class="hmrow"><img src="${esc(g.cover)}" alt=""><div class="hft"><b data-notr>${i + 1}. ${esc(g.title)}</b>${g.hidden ? ' <small class="mut">(versteckt)</small>' : ''}
      <div class="hmctl"><label class="check" style="margin:0"><input type="checkbox" data-hxf="${i}" ${g.featured ? 'checked' : ''}> Hervorgehoben</label>
      <div class="bpick">${HM_BADGES.map((b) => `<button class="bdg b-${HM_CLS[b]} ${g.badges.includes(b) ? 'on' : 'off'}" data-hx="badge" data-i="${i}" data-v="${b}">${b}</button>`).join('')}<input class="in sm" data-hxo="${i}" maxlength="14" placeholder="Eigenes" value="${esc(g.badges.filter((b) => !HM_BADGES.includes(b)).join(' '))}"></div></div></div>${arr('games', i, H.games.length)}</div>`).join('')}</div>
  <div class="box"><h3>Großes Banner oben</h3><div class="f3"><label class="fl">Wechselzeit (Sekunden)<input class="in" type="number" min="3" max="60" id="hxSec" value="${esc(H.seconds)}"></label></div>
    <p class="mut">Reihenfolge im Banner:</p>${H.hero.length ? H.hero.map((id, i) => `<div class="hmrow sm"><img src="${esc(T(id)?.cover || '')}" alt=""><div class="hft"><b data-notr>${i + 1}. ${esc(T(id)?.title || id)}</b></div>${arr('hero', i, H.hero.length)}</div>`).join('') : '<p class="mut">Kein Spiel hervorgehoben – dann zeigt das Banner alle Spiele.</p>'}</div>
  <div class="box"><h3>Bereiche der Startseite</h3><p class="mut" style="margin-top:0">Ein/aus, umbenennen (leer = Standardname) und sortieren. Eigene Namen werden automatisch übersetzt.</p>
    ${H.sections.map((x, i) => `<div class="hmrow"><label class="check" style="margin:0"><input type="checkbox" data-hxs="${i}" ${x.on ? 'checked' : ''}></label><div class="hft"><small class="mut">${esc(x.def)}</small><input class="in" data-hxt="${i}" maxlength="40" value="${esc(x.title)}" placeholder="${esc(x.def)}"></div>${arr('sections', i, H.sections.length)}</div>`).join('')}</div>
  <div class="box"><h3>Festtags-Modus</h3><p class="mut" style="margin-top:0">Gilt sofort auf der Website und im Launcher (ab Version 2.1). Nur du siehst diesen Schalter.</p><label class="fl">Stil<select class="in" data-season>${[['', 'Aus'], ['winter', 'Weihnachten: Schnee und Lichterkette'], ['silvester', 'Silvester: Feuerwerk']].map(([v, l]) => `<option value="${v}" ${(C().season || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
  <div class="box"><h3>Design</h3><div class="f3">
    <label class="fl">Akzentfarbe<span style="display:flex;gap:8px;align-items:center"><input type="color" class="in hxcolor" id="hxAcc" value="${esc(H.look.accent || '#ffffff')}"><button class="btn sm ghost" data-hx="accreset">Weiß (Standard)</button></span></label>
    <label class="fl">Hintergrund (Launcher)<select class="in" id="hxBg">${[['none', 'Schlicht (Standard)'], ['gradient', 'Farbverlauf'], ['image', 'Bild']].map(([v, l]) => `<option value="${v}" ${H.look.bg === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label><div></div></div>
    ${H.look.bg === 'gradient' ? `<div class="f3"><label class="fl">Verlauf von<input type="color" class="in hxcolor" id="hxFrom" value="${esc(H.look.from)}"></label><label class="fl">nach<input type="color" class="in hxcolor" id="hxTo" value="${esc(H.look.to)}"></label><div></div></div>` : ''}
    ${H.look.bg === 'image' ? `<div class="f3"><label class="fl">Hintergrundbild (max. 10 MB)<input class="in" type="file" accept="image/png,image/jpeg,image/webp" id="hxImg"></label><label class="fl">Abdunkeln: <span id="hxDimV">${esc(H.look.dim)}</span> %<input type="range" min="0" max="95" id="hxDim" value="${esc(H.look.dim)}"></label><div></div></div>` : ''}
    <div class="hmprev" style="${prevBg}"><span>Vorschau</span><span class="btn sm" style="background:${esc(H.look.accent || '#ffffff')};color:${hxInk(H.look.accent || '#ffffff')}">Herunterladen</span></div></div>
  <div class="box"><h3>Discord Rich Presence</h3><p class="mut" style="margin-top:0">Läuft bei Spielern Discord, zeigt es dort, was sie im EngelCode Hub spielen (mit Cover und Spielzeit). Einmalig auf <b>discord.com/developers/applications</b> eine Application „EngelCode Hub“ anlegen und die Application-ID hier eintragen. Jedes Spiel kann zusätzlich eine eigene ID bekommen.</p>
    <div class="f3"><label class="fl">Application-ID des Launchers<input class="in" id="hxDisc" maxlength="20" value="${esc(H.discord)}" placeholder="z. B. 1234567890123456789"></label></div></div>
  <div class="btnrow"><button class="btn primary lg" data-hx="save">Speichern &amp; live schalten</button></div>`;
}
function hxInk(hex) { const n = parseInt(String(hex).slice(1), 16); const l = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] > 0.45 ? '#000' : '#fff'; }
function hxRead() {
  const H = ST.home; if (!H || !$('#hxSec')) return;
  $$('[data-hxf]').forEach((el) => { H.games[+el.dataset.hxf].featured = el.checked; });
  $$('[data-hxo]').forEach((el) => { const g = H.games[+el.dataset.hxo]; const own = el.value.toUpperCase().split(/[\s,]+/).filter(Boolean); g.badges = [...g.badges.filter((b) => HM_BADGES.includes(b)), ...own.filter((b) => !HM_BADGES.includes(b))].slice(0, 3); });
  $$('[data-hxs]').forEach((el) => { H.sections[+el.dataset.hxs].on = el.checked; });
  $$('[data-hxt]').forEach((el) => { H.sections[+el.dataset.hxt].title = el.value.trim(); });
  H.seconds = Math.max(3, Math.min(60, parseInt($('#hxSec').value, 10) || 8));
  if ($('#hxDisc')) H.discord = $('#hxDisc').value.trim();
  if ($('#hxAcc')) H.look.accent = $('#hxAcc').dataset.reset ? '' : $('#hxAcc').value;
  if ($('#hxBg')) H.look.bg = $('#hxBg').value; if ($('#hxFrom')) H.look.from = $('#hxFrom').value; if ($('#hxTo')) H.look.to = $('#hxTo').value; if ($('#hxDim')) H.look.dim = +$('#hxDim').value;
  const feat = H.games.filter((g) => g.featured).map((g) => g.id); H.hero = [...H.hero.filter((id) => feat.includes(id)), ...feat.filter((id) => !H.hero.includes(id))];
}
function hxShow() { const y = scrollY; showTab(); requestAnimationFrame(() => scrollTo(0, y)); }
async function hxSave() {
  const H = ST.home; if (H.discord && !/^\d{17,20}$/.test(H.discord)) return toast('Die Discord-Application-ID besteht nur aus 17–20 Ziffern.', 'error');
  if (H.look.bg === 'image' && !H.look.image) return toast('Bitte ein Hintergrundbild hochladen – oder „Schlicht“ wählen.', 'error');
  const hex = (v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v.toLowerCase() : '');
  const old = (C().home || {}).sections || [];
  const sections = H.sections.map(({ id, on, title }) => { const s = { id, on, title }; const o = old.find((y) => y.id === id && y.title === title); if (o) for (const k of Object.keys(o)) if (/^title_|^_tr$/.test(k)) s[k] = o[k]; return s; });
  const ok = await run('Speichere Startseite & Design', async () => {
    for (const s of sections) if (s.title && !s.title_en) await translateNote([[s, ['title']]]);
    const n = H.games.length; const byId = new Map(H.games.map((g, i) => [g.id, { ...g, priority: (n - i) * 10 }]));
    await GH.updateCatalog((c) => {
      c.home = { heroGames: H.hero, heroSeconds: H.seconds, sections };
      if (H.discord) c.discord = { appId: H.discord }; else delete c.discord;
      c.look = { accent: hex(H.look.accent), bg: H.look.bg, from: hex(H.look.from) || '#101012', to: hex(H.look.to) || '#000000', image: H.look.image || '', dim: Math.max(0, Math.min(95, H.look.dim | 0)) };
      for (const g of c.games || []) { const x = byId.get(g.id); if (!x) continue; g.priority = x.priority; g.featured = !!x.featured; if (x.badges.length) g.badges = x.badges.slice(0, 3); else delete g.badges; }
    }, 'Startseite & Design aktualisiert');
  });
  if (ok) { ST.home = null; await Catalog.load(); applyLookWeb(); hxShow(); }
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-hx]'); if (!b || !$('#hxSec') || !Auth.isOwner() || !GH.token) return; const d = b.dataset; const H = ST.home; hxRead();
  if (d.hx === 'move') { const l = H[d.l]; const i = +d.i, j = i + +d.v; if (j >= 0 && j < l.length) [l[i], l[j]] = [l[j], l[i]]; return hxShow(); }
  if (d.hx === 'badge') { const g = H.games[+d.i]; g.badges = g.badges.includes(d.v) ? g.badges.filter((x) => x !== d.v) : [...g.badges, d.v].slice(-3); return hxShow(); }
  if (d.hx === 'accreset') { H.look.accent = ''; hxShow(); setTimeout(() => { if ($('#hxAcc')) $('#hxAcc').dataset.reset = '1'; }, 0); return; }
  if (d.hx === 'save') return hxSave();
});
document.addEventListener('change', async (e) => {
  if (!ST.home || !$('#hxSec')) return;
  if (e.target.id === 'hxImg' && e.target.files[0]) {
    const f = e.target.files[0]; if (f.size > 10 * 1024 * 1024) return toast('Bild ist zu groß (max. 10 MB).', 'error'); hxRead();
    const path = `media/look/${uid('w')}-${f.name.toLowerCase().replace(/[^\w.]+/g, '-')}`; toast('Lade Bild hoch …');
    try { await GH.putBytes(path, new Uint8Array(await f.arrayBuffer()), 'Medien: ' + path); ST.home.look.image = GH.rawUrl(path); toast('Hochgeladen', 'ok'); } catch (er) { toast(er.message, 'error'); }
    return hxShow();
  }
  if (['hxBg', 'hxAcc', 'hxFrom', 'hxTo', 'hxDim'].includes(e.target.id)) { if (e.target.id === 'hxAcc') delete e.target.dataset.reset; hxRead(); hxShow(); }
});
document.addEventListener('input', (e) => { if (e.target.id === 'hxDim') { const v = $('#hxDimV'); if (v) v.textContent = e.target.value; } });

document.addEventListener('change', async (e) => { if (!e.target.matches('[data-season]') || !Auth.isOwner()) return; const v = e.target.value; if (await run('Festtags-Modus', () => GH.updateCatalog((c) => { if (v) c.season = v; else delete c.season; }, 'Festtags-Modus: ' + (v || 'aus')))) setSeason(v); });
