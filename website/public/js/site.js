// EngelCode – Website: Seiten (Store, Spiel, Neuigkeiten & Updates, Download, Konto)
'use strict';
const S = { route: { name: 'home' }, licenses: {}, purchases: {}, heroIdx: 0 };
const view = () => $('#view');

// ---------- Hilfen ----------
const loc = (o, k) => { if (!o) return ''; const src = o[k] || ''; if (i18n.lang === 'de') return src; return o[`${k}_${i18n.lang}`] || src; };
function date(d) { try { return new Date(d).toLocaleDateString(i18n.locale(), { day: '2-digit', month: 'long', year: 'numeric' }); } catch { return d || ''; } }
function dateShort(d) { try { return new Date(d).toLocaleDateString(i18n.locale(), { day: '2-digit', month: 'short', year: 'numeric' }); } catch { return d || ''; } }
function size(b) { if (!b) return '–'; if (b >= 1024 ** 3) return (b / 1024 ** 3).toFixed(2).replace('.', i18n.lang === 'en' ? '.' : ',') + ' GB'; return Math.round(b / 1024 ** 2) + ' MB'; }
function md(t) {
  const lines = esc(t || '').split('\n'); let out = '', list = false;
  const inl = (s) => s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/\[(.+?)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  for (const l of lines) {
    if (/^\s*[-*•] /.test(l)) { if (!list) { out += '<ul>'; list = true; } out += `<li>${inl(l.replace(/^\s*[-*•] /, ''))}</li>`; continue; }
    if (list) { out += '</ul>'; list = false; }
    if (/^### /.test(l)) out += `<h4>${inl(l.slice(4))}</h4>`; else if (/^##? /.test(l)) out += `<h3>${inl(l.replace(/^##? /, ''))}</h3>`; else if (l.trim()) out += `<p>${inl(l)}</p>`;
  }
  return out + (list ? '</ul>' : '');
}
const plain = (t, n = 160) => { const s = String(t || '').split('\n').map((l) => l.replace(/^\s*(#{1,4}|[-*•>])\s+/, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|__|`/g, '').trim()).filter(Boolean).join(' · ').replace(/([.!?:]) · /g, '$1 '); return s.length > n ? s.slice(0, n).replace(/\s\S*$/, '').replace(/[ ·,:]+$/, '') + ' …' : s; };
/** Patch Notes: mehrere einfache Zeilen werden eine Liste, das Wort vor dem Doppelpunkt fett */
const notes = (t) => { const l = String(t || '').split('\n').filter((x) => x.trim()); if (l.length < 2) return md(t); return md(l.map((x) => (/^\s*(#|[-*•] )/.test(x) ? x : '- ' + x.trim()).replace(/^(\s*[-*•] )([^*:]{2,34}):(?=\s)/, '$1**$2:**')).join('\n')); };
function toast(text, type = '') { [...$('#toasts').children].find((x) => x.textContent === text)?.remove(); const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = text; $('#toasts').appendChild(t); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 4200); }
function modal(html, cls = '') { const m = $('#modal'); m.innerHTML = `<div class="dialog ${cls}"><button class="x" data-close aria-label="Schließen">✕</button>${html}</div>`; m.classList.remove('hidden'); document.body.classList.add('noscroll'); }
function closeModal() { const m = $('#modal'); m.classList.add('hidden'); m.innerHTML = ''; document.body.classList.remove('noscroll'); }
const money = (n, cur = 'EUR') => { try { return new Intl.NumberFormat(i18n.locale(), { style: 'currency', currency: cur }).format(n || 0); } catch { return (n || 0).toFixed(2) + ' ' + cur; } };
const ICON = {
  win: '<svg viewBox="0 0 24 24"><path d="M3 5.5 10.5 4.4v7.2H3zM11.5 4.3 21 3v8.6h-9.5zM3 12.6h7.5v7.1L3 18.6zm8.5 0H21V21l-9.5-1.4z"/></svg>',
  dl: '<svg viewBox="0 0 24 24"><path d="M12 3v12m0 0 5-5m-5 5-5-5M4 19h16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
  user: '<svg viewBox="0 0 24 24"><path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5z"/></svg>',
  globe: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 6h-3a15 15 0 0 0-1.3-3.9A8 8 0 0 1 18.9 8zM12 4c.8 1.1 1.5 2.5 1.9 4h-3.8c.4-1.5 1.1-2.9 1.9-4zM4.3 14a8 8 0 0 1 0-4h3.4a16 16 0 0 0 0 4zm.8 2h3a15 15 0 0 0 1.3 3.9A8 8 0 0 1 5.1 16zm3-8h-3a8 8 0 0 1 4.3-3.9A15 15 0 0 0 8.1 8zM12 20c-.8-1.1-1.5-2.5-1.9-4h3.8c-.4 1.5-1.1 2.9-1.9 4zm2.3-6H9.7a14 14 0 0 1 0-4h4.6a14 14 0 0 1 0 4zm.3 5.9a15 15 0 0 0 1.3-3.9h3a8 8 0 0 1-4.3 3.9zm1.7-5.9a16 16 0 0 0 0-4h3.4a8 8 0 0 1 0 4z"/></svg>',
  android: '<svg viewBox="0 0 24 24"><path d="M17.6 9.5 19.4 6.4a.4.4 0 0 0-.7-.4l-1.8 3.1A11 11 0 0 0 12 8a11 11 0 0 0-4.9 1.1L5.3 6a.4.4 0 1 0-.7.4l1.8 3.1A9.5 9.5 0 0 0 2 17h20a9.5 9.5 0 0 0-4.4-7.5zM7 14.3a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm10 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2z"/></svg>',
  web: '<svg viewBox="0 0 24 24"><path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm0 4v10h16V8z"/></svg>',
};
const MODES = { single: 'Einzelspieler', local: 'Lokal', online: 'Online', coop: 'Koop', pvp: 'PvP' };
const LANGNAMES = { de: 'Deutsch', en: 'Englisch', ru: 'Russisch' };

// ---------- Preise & Besitz ----------
const isPaid = (it) => !!(it && it.pricing && it.pricing.paid);
const owns = (g, d) => { const it = d || g; if (!isPaid(it)) return true; if (Auth.isOwner()) return true; return !!S.licenses[Pricing.itemId(g.id, d && d.id)]; };
const quote = (g, d) => Pricing.quote(Catalog.data, (d || g).pricing, Pricing.itemId(g.id, d && d.id));
function priceTag(q) { return `<span class="price" data-notr>${q.old ? `<span class="disc">−${q.pct} %</span><s>${money(q.old, q.cur)}</s>` : ''}<b>${money(q.now, q.cur)}</b></span>`; }
function priceText(g) {
  if (g.status === 'comingsoon') return '<span class="soon">Demnächst</span>';
  if (!isPaid(g)) return '<b>Kostenlos</b>';
  if (Auth.user && owns(g) && !Auth.isOwner()) return '<span class="owned">Im Besitz</span>';
  return priceTag(quote(g));
}
async function loadLicenses() {
  if (!Auth.user) { S.licenses = {}; S.purchases = {}; return; }
  const [l, p] = await Promise.all([DB.get(`licenses/${Auth.user.id}`).catch(() => null), DB.get(`purchases/${Auth.user.id}`).catch(() => null)]);
  S.licenses = l || {}; S.purchases = p || {};
}
const activeSales = () => (Catalog.data?.sales || []).filter((e) => e.active !== false && e.banner !== false && Pricing.inRange(e.from, e.until, Date.now()));
function endsIn(until) { const t = Pricing.ts(until, true); const d = Math.ceil((t - Date.now()) / 86400000); return d <= 0 ? 'heute' : d === 1 ? 'morgen' : d < 8 ? `in ${d} Tagen` : 'am ' + date(until); }

// ---------- Launcher-Download (immer die neueste Version aus dem Store) ----------
function launcherInfo() {
  const L = Catalog.data?.launcher;
  if (L && L.downloads && (L.downloads.x64 || L.downloads.ia32)) return L;
  return null;
}
let RELEASES = null;
async function launcherReleases() {
  if (RELEASES) return RELEASES;
  const cached = store.get('relCache'); if (cached && Date.now() - cached.t < 30 * 60000) return (RELEASES = cached.list);
  try {
    const r = await fetch(`https://api.github.com/repos/${CFG.store.owner}/${CFG.store.repo}/releases?per_page=60`, { headers: { Accept: 'application/vnd.github+json' } });
    const list = r.ok ? await r.json() : [];
    RELEASES = list.filter((x) => /^launcher-v/.test(x.tag_name) && !x.draft).map((x) => ({ version: x.tag_name.replace('launcher-v', ''), date: x.published_at, notes: x.body || '', downloads: Object.fromEntries((x.assets || []).map((a) => [/ia32|32/.test(a.name) ? 'ia32' : 'x64', a.browser_download_url])) }));
    store.set('relCache', { list: RELEASES, t: Date.now() });
  } catch { RELEASES = []; }
  return RELEASES;
}
/** Verlauf aller Launcher-Versionen: Katalog (mit Übersetzung) + GitHub-Releases als Ergänzung */
async function launcherHistory() {
  const c = Catalog.data || {}; const out = [...(c.launcherHistory || [])];
  if (c.launcher && c.launcher.version && !out.some((x) => x.version === c.launcher.version)) out.unshift(c.launcher);
  for (const r of await launcherReleases()) if (!out.some((x) => x.version === r.version)) out.push(r);
  return out.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}
function dlButtons(big = false) {
  const L = launcherInfo();
  if (!L) return `<div class="dlbtns"><button class="btn primary ${big ? 'xl' : ''}" disabled>${ICON.win} Download folgt in Kürze</button></div>`;
  return `<div class="dlbtns"><a class="btn primary ${big ? 'xl' : ''}" href="${esc(L.downloads.x64 || L.downloads.ia32)}" data-dl="${L.downloads.x64 ? '64' : '32'}">${ICON.win} EngelCode Hub herunterladen</a>
    ${L.downloads.ia32 && L.downloads.x64 ? `<a class="btn ghost ${big ? 'lg' : 'sm'}" href="${esc(L.downloads.ia32)}" data-dl="32">32-Bit-Version</a>` : ''}</div>
    <small class="dlmeta">Version <span data-notr>${esc(L.version)}</span> · ${date(L.date)} · Windows 10/11</small>`;
}

/** Kleine Fassung eines Store-Bilds für Karten und Listen. Fehlt sie noch, lädt das Original */
const th = (u) => String(u || '').replace(/^(https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/main\/media\/)(?!klein\/|mail\/)(.+)\.(png|jpe?g|webp)$/i, '$1klein/$2.webp');
const thImg = (u, x = '') => `src="${esc(th(u))}" data-full="${esc(u || '')}" ${x}`;
document.addEventListener('error', (e) => { const i = e.target; if (i.tagName === 'IMG' && i.dataset.full && (i.srcset || i.src !== i.dataset.full)) { const f = i.dataset.full; delete i.dataset.full; i.removeAttribute('srcset'); i.src = f; } }, true);
/** Jede Meldung zu einem Spiel zeigt ein anderes Bild aus dem Spiel */
const gamePic = (g, i) => { const l = [g.hero, ...(g.screenshots || [])].filter(Boolean); return l.length ? l[i % l.length] : g.cover; };
// ---------- Neuigkeiten-Feed: Ankündigungen + Spiel-Updates + Launcher-Updates ----------
async function feed() {
  const c = Catalog.data || {}; const items = [];
  for (const a of c.announcements || []) if (a.showOnWeb !== false) items.push({ kind: 'news', id: 'n-' + a.id, date: a.date, title: loc(a, 'title'), text: loc(a, 'text'), game: a.gameId && Catalog.game(a.gameId), level: a.level, image: a.image });
  for (const g of Catalog.games()) for (const [hi, h] of uniqHist(g).slice(0, 12).entries()) items.push({ kind: 'update', image: gamePic(g, hi), id: `u-${g.id}-${h.version}`, date: h.date, title: `${g.title} ${h.version}`, text: loc(h, 'changelog'), game: g, version: h.version });
  for (const L of await launcherHistory()) items.push({ kind: 'launcher', id: 'l-' + L.version, date: L.date, title: `EngelCode Hub ${L.version}`, text: loc(L, 'notes'), version: L.version, mandatory: L.mandatory });
  return items.filter((x) => x.date).sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
const uniqHist = (g) => { const seen = new Set(); return (g.history || []).filter((h) => h && h.version && !seen.has(h.version) && seen.add(h.version)); };
const KIND = { news: 'Ankündigung', update: 'Spiel-Update', launcher: 'Launcher-Update' };
function feedCard(x, big = false) {
  const img = x.image || (x.game && (x.game.hero || x.game.cover)) || '/assets/launcher-card.svg';
  return `<a class="ncard ${big ? 'big' : ''} k-${x.kind}" href="/neuigkeiten/${encodeURIComponent(x.id)}" data-link>
    <div class="nimg"><img ${thImg(img)} alt="" loading="lazy"><span class="kind">${KIND[x.kind]}</span></div>
    <div class="nbody"><small>${dateShort(x.date)}${x.game ? ` · <span data-notr>${esc(x.game.title)}</span>` : ''}</small><b data-notr>${esc(x.title)}</b><p data-notr>${esc(plain(x.text, big ? 220 : 120))}</p><span class="more">Weiterlesen →</span></div></a>`;
}

// ---------- Demos: kostenlose Probierversion eines Kaufspiels ----------
const hasDemo = (g) => !!(g && g.demo && g.demo.version && g.demo.builds && Object.keys(g.demo.builds).length);
const demoOffer = (g) => hasDemo(g) && !g.maintenance?.active && (g.status === 'comingsoon' || (isPaid(g) && (!owns(g) || Auth.isOwner())));
const demoPill = (g) => (demoOffer(g) ? '<span class="badge demo">Demo</span>' : '');
const demoLink = (g, cls) => (demoOffer(g) ? `<a class="${cls}" href="engelcode://demo/${encodeURIComponent(g.id)}">${ICON.dl} Demo herunterladen</a>` : '');
function demoBox(g) {
  if (!demoOffer(g)) return ''; const b = g.demo.builds.x64 || g.demo.builds.ia32 || {};
  return `<div class="demobox"><div><span class="pill demo">Demo</span><h3>Erst testen, dann entscheiden</h3><p>${esc(loc(g.demo, 'note') || i18n.tr('Spiel die Demo kostenlos. Sie braucht keine Zahlung und läuft mit deinem EngelCode-Konto.'))}</p><small>Version <span data-notr>${esc(g.demo.version)}</span>${b.size ? ` · <span data-notr>${size(b.size)}</span>` : ''}</small></div>${demoLink(g, 'btn primary')}</div>`;
}
/** Erfolge eines Spiels (Fortschritt sieht man im Launcher) */
function achBox(g) {
  const l = g.achievements || []; if (!l.length) return ''; const xp = l.reduce((n, a) => n + (+a.xp || 0), 0);
  return `<div class="h2row"><h2 class="h2">Erfolge</h2><span class="mut" data-notr>${l.length}${xp ? ` · ${xp} XP` : ''}</span></div><div class="achs">${l.map((a) => `<div class="ach"><i>${a.icon && !a.hidden ? `<img src="${esc(a.icon)}" alt="">` : '<svg viewBox="0 0 24 24"><path d="M7 3h10v2h4v3a5 5 0 0 1-4.600 5A5 5 0 0 1 13 15.900V18h4v3H7v-3h4v-2.100A5 5 0 0 1 7.600 13 5 5 0 0 1 3 8V5h4zm0 4H5v1a3 3 0 0 0 2 2.800zm10 0v3.800A3 3 0 0 0 19 8V7z"/></svg>'}</i><div>${a.hidden ? '<b>Geheimer Erfolg</b><small>Spiel weiter, um ihn zu entdecken.</small>' : `<b data-notr>${esc(loc(a, 'title'))}</b><small data-notr>${esc(loc(a, 'text') || '')}</small>`}</div>${a.xp ? `<em data-notr>${+a.xp} XP</em>` : ''}</div>`).join('')}</div>`;
}
// ---------- Alle Spiele mit Filtern ----------
const BR = { q: '', sort: 'new', price: '', genre: '', feat: new Set() };
const genresOf = (g) => String(loc(g, 'genre') || '').split(/\s*[·,/|]\s*/).filter(Boolean);
const FEAT = [['demo', 'Kostenlose Demo', (g) => hasDemo(g)], ['ach', 'Erfolge', (g) => (g.achievements || []).length > 0], ...Object.entries({ single: 'Einzelspieler', online: 'Online', coop: 'Koop', local: 'Lokal' }).map(([k, l]) => [k, l, (g) => (g.modes || []).includes(k)])];
function pageGames() {
  const all = Catalog.games(), q = BR.q.toLowerCase(), now = (g) => (isPaid(g) ? quote(g).now : 0), when = (g) => new Date(g.releaseDate || g.updated || 0).getTime() || 0;
  const P = { free: (g) => !isPaid(g) && g.status !== 'comingsoon', paid: isPaid, sale: (g) => g.status !== 'comingsoon' && isPaid(g) && quote(g).old, soon: (g) => g.status === 'comingsoon' };
  const list = all.filter((g) => (!q || `${g.title} ${loc(g, 'genre')} ${(g.tags || []).join(' ')}`.toLowerCase().includes(q)) && (!BR.price || P[BR.price](g)) && (!BR.genre || genresOf(g).includes(BR.genre)) && [...BR.feat].every((f) => FEAT.find((x) => x[0] === f)[2](g))).sort({ new: (a, b) => when(b) - when(a), name: (a, b) => a.title.localeCompare(b.title), low: (a, b) => now(a) - now(b), high: (a, b) => now(b) - now(a) }[BR.sort]);
  const chip = (k, v, l, on, n) => `<button class="fchip ${on ? 'on' : ''}" data-bf="${k}" data-v="${esc(v)}" aria-pressed="${!!on}">${l}<i data-notr>${n}</i></button>`, genres = [...new Set(all.flatMap(genresOf))].sort(), feats = FEAT.filter((f) => all.some(f[2]));
  return `<div class="ph"><h1>Alle Spiele</h1></div><div class="browse"><aside class="filters"><input class="in" id="brQ" placeholder="Spiel, Genre oder Schlagwort" aria-label="Spiele durchsuchen" value="${esc(BR.q)}"><label class="fl">Sortieren<select class="in" data-bsort>${[['new', 'Neueste zuerst'], ['name', 'Name'], ['low', 'Preis: niedrig zuerst'], ['high', 'Preis: hoch zuerst']].map(([v, l]) => `<option value="${v}" ${BR.sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <h4>Preis</h4><div class="fchips">${[['free', 'Kostenlos'], ['paid', 'Kostenpflichtig'], ['sale', 'Im Angebot'], ['soon', 'Bald verfügbar']].filter(([k]) => all.some(P[k])).map(([k, l]) => chip('price', k, l, BR.price === k, all.filter(P[k]).length)).join('')}</div>${genres.length ? `<h4>Genre</h4><div class="fchips">${genres.map((x) => chip('genre', x, esc(x), BR.genre === x, all.filter((g) => genresOf(g).includes(x)).length)).join('')}</div>` : ''}
    ${feats.length ? `<h4>Merkmale</h4><div class="fchips">${feats.map(([k, l, f]) => chip('feat', k, l, BR.feat.has(k), all.filter(f).length)).join('')}</div>` : ''}${BR.q || BR.price || BR.genre || BR.feat.size ? '<button class="btn sm ghost block" data-bf="reset">Filter zurücksetzen</button>' : ''}</aside>
    <div>${list.length ? `<div class="grid">${list.map(gameCard).join('')}</div>` : '<div class="empty"><h3>Nichts gefunden</h3><p>Versuch es mit anderen Filtern.</p></div>'}</div></div>`;
}
document.addEventListener('click', (e) => { const f = e.target.closest('[data-bf]'); if (!f) return; const { bf, v } = f.dataset; if (bf === 'reset') { Object.assign(BR, { q: '', price: '', genre: '' }); BR.feat.clear(); } else if (bf === 'feat') BR.feat.has(v) ? BR.feat.delete(v) : BR.feat.add(v); else BR[bf] = BR[bf] === v ? '' : v; render(true); });
document.addEventListener('change', (e) => { if (e.target.matches('[data-bsort]')) { BR.sort = e.target.value; render(true); } });
let brT = 0; document.addEventListener('input', (e) => { if (e.target.id !== 'brQ') return; clearTimeout(brT); brT = setTimeout(async () => { const p = e.target.selectionStart; BR.q = e.target.value; await render(true); const n = $('#brQ'); if (n) { n.focus(); n.setSelectionRange(p, p); } }, 200); });
/** Demo-Knopf: öffnet den Launcher. Passiert nichts, fehlt er noch */
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="engelcode://demo/"]'); if (!a) return; if (!/Windows/i.test(navigator.userAgent)) { e.preventDefault(); return toast('Die Demo läuft auf einem Windows-PC mit dem EngelCode Hub.', 'error'); } const t = setTimeout(() => { if (document.hasFocus() && !document.hidden) modal(`<h2>Demo herunterladen</h2><p class="mut">Die Demo installierst du im EngelCode Hub. Du hast ihn noch nicht? Lade ihn kostenlos herunter, melde dich an und klick beim Spiel auf „Demo herunterladen“.</p>${dlButtons()}`); }, 1800); window.addEventListener('blur', () => clearTimeout(t), { once: true }); });

// ---------- Seiten ----------
function gameCard(g) {
  const q = isPaid(g) && g.status !== 'comingsoon' ? quote(g) : null;
  return `<a class="gcard" href="/spiel/${encodeURIComponent(g.id)}" data-link><div class="cov"><img ${thImg(g.cover)} alt="" loading="lazy">${q && q.old ? `<span class="badge">−${q.pct} %</span>` : g.status === 'comingsoon' ? '<span class="badge light">Demnächst</span>' : ''}${g.maintenance?.active ? '<span class="badge warn">Wartung</span>' : ''}${demoPill(g)}${badgesHtml(g)}</div>
    <small>${esc(loc(g, 'genre') || 'Spiel')}</small><b data-notr>${esc(g.title)}</b>${g.status !== 'comingsoon' ? `<span class="rtag" data-rtag="${esc(g.id)}"></span>` : ''}<div class="pr">${priceText(g)}</div></a>`;
}
/** Bei ein oder zwei Spielen: breite Karte statt einer kleinen in der Ecke */
function wideCard(g) {
  const q = isPaid(g) && g.status !== 'comingsoon' ? quote(g) : null, soon = g.status === 'comingsoon';
  return `<a class="gcard gwide" href="/spiel/${encodeURIComponent(g.id)}" data-link><div class="cov"><img src="${esc(g.hero || g.cover)}" srcset="${esc(th(g.hero || g.cover))} 720w, ${esc(g.hero || g.cover)} 1920w" sizes="(max-width: 860px) 94vw, 62vw" data-full="${esc(g.hero || g.cover)}" alt="" loading="lazy">${q && q.old ? `<span class="badge">−${q.pct} %</span>` : ''}${g.maintenance?.active ? '<span class="badge warn">Wartung</span>' : soon ? '<span class="badge light">Demnächst</span>' : ''}${demoPill(g)}${badgesHtml(g)}</div>
    <div class="gwb">${g.logo ? `<img class="gwl" src="${esc(g.logo)}" alt="${esc(g.title)}">` : `<b data-notr>${esc(g.title)}</b>`}<small>${esc(loc(g, 'genre') || 'Spiel')}</small><p data-notr>${esc(loc(g, 'tagline') || plain(loc(g, 'description'), 120))}</p>${soon ? '' : `<span class="rtag big" data-rtag="${esc(g.id)}"></span>`}<div class="gwf"><div class="pr">${priceText(g)}</div><span class="btn primary">Zum Spiel</span></div></div></a>`;
}
function heroHtml(list) {
  if (!list.length) return '';
  const g = list[S.heroIdx % list.length];
  return `<section class="hero" style="--hs:${heroSecs()}s"><div class="hmain"><div class="hpic"><img class="hbg" src="${esc(g.hero || g.cover)}" alt=""><div class="hshade"></div></div>
    <div class="hinfo">${g.logo ? `<img class="hlogo" src="${esc(g.logo)}" alt="${esc(g.title)}">` : `<h1 class="display" data-notr>${esc(g.title)}</h1>`}${badgesHtml(g)}
      <p>${esc(loc(g, 'tagline') || plain(loc(g, 'description'), 140))}</p>
      ${g.status !== 'comingsoon' ? `<span class="rtag big" data-rtag="${esc(g.id)}"></span>` : ''}<div class="hprice">${priceText(g)}</div>
      <div class="hbtns"><a class="btn primary lg" href="/spiel/${encodeURIComponent(g.id)}" data-link>${g.status === 'comingsoon' ? 'Mehr erfahren' : isPaid(g) && !owns(g) ? 'Jetzt kaufen' : 'Jetzt spielen'}</a>${demoOffer(g) ? demoLink(g, 'btn ghost lg') : g.status !== 'comingsoon' ? `<a class="btn ghost lg" href="/download" data-link>${ICON.dl} Launcher laden</a>` : ''}</div></div></div>
    ${list.length > 1 ? `<div class="hthumbs">${list.map((x, i) => `<button class="${i === S.heroIdx % list.length ? 'on' : ''}" data-hero="${i}"><img ${thImg(x.cover)} alt=""><span data-notr>${esc(x.title)}</span><i></i></button>`).join('')}</div>` : ''}</section>`;
}
function adsHtml(which) {
  const now = Date.now(); const ads = (Catalog.data?.promos || []).filter((p) => p.active !== false && (!p.until || Pricing.ts(p.until, true) > now) && p.web !== false);
  const card = (p) => {
    let price = '';
    if (p.product) { const [gid, did] = String(p.product).split('--'); const g = Catalog.game(gid); const d = did && g ? (g.dlcs || []).find((x) => x.id === did) : null; if (g && isPaid(d || g)) { const q = quote(g, d); price = priceTag(q); } }
    else if (p.priceText) price = `<span class="price" data-notr>${p.discount ? `<span class="disc">${esc(p.discount)}</span>` : ''}${p.oldPrice ? `<s>${esc(p.oldPrice)}</s>` : ''}<b>${esc(p.priceText)}</b></span>`;
    const btn = p.product ? `<a class="btn sm primary" href="/spiel/${encodeURIComponent(String(p.product).split('--')[0])}" data-link>Zum Angebot</a>` : (p.buttons || []).map((b) => `<a class="btn sm ${b.primary === false ? 'ghost' : 'primary'}" href="${esc(b.url)}" target="_blank" rel="noopener">${esc(loc(b, 'label'))}</a>`).join('');
    return `<div class="promo ${p.kind === 'sponsor' ? 'sponsor' : ''}">${/^https?:\/\//i.test(p.image || '') ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : ''}<div class="pb">${p.badge ? `<span class="pill">${esc(loc(p, 'badge'))}</span>` : ''}<b data-notr>${esc(loc(p, 'title'))}</b><p data-notr>${esc(loc(p, 'text'))}</p>${price}<div class="pact">${btn}</div>${p.kind === 'sponsor' && p.sponsor ? `<small class="spons">Gesponsert von <span data-notr>${esc(p.sponsor)}</span></small>` : ''}</div></div>`;
  };
  const own = ads.filter((p) => p.kind !== 'sponsor'), sp = ads.filter((p) => p.kind === 'sponsor');
  const T = (id, d) => { const x = homeSections().find((s) => s.id === id); return x && x.title ? loc(x, 'title') : d; };
  return ((which !== 'partners' && own.length) ? `<section class="sec"><div class="sech"><h2>${esc(T('apps', 'Mehr von EngelCode'))}</h2><span class="tagline">Werbung</span></div><div class="promos">${own.map(card).join('')}</div></section>` : '')
    + ((which !== 'apps' && sp.length) ? `<section class="sec"><div class="sech"><h2>${esc(T('partners', 'Partner & Sponsoren'))}</h2><span class="tagline">Anzeige</span></div><div class="promos">${sp.map(card).join('')}</div></section>` : '');
}
async function pageHome() {
  const games = Catalog.games();
  const released = games.filter((g) => g.status !== 'comingsoon'), soon = games.filter((g) => g.status === 'comingsoon');
  const deals = released.filter((g) => isPaid(g) && quote(g).old);
  const kinds = new Set(); const news = (await feed()).filter((n) => { const k = n.kind === 'news' ? n.id : n.kind + (n.game ? n.game.id : ''); return !kinds.has(k) && kinds.add(k); }).slice(0, 3); // je Spiel nur die neueste Meldung
  const hero = heroList(), seen = new Set(hero.map((g) => g.id)), small = released.length <= 8; // jedes Spiel steht auf der Startseite nur einmal
  return `<h1 class="sr">EngelCode: PC-Spiele und EngelCode Hub</h1>${heroHtml(hero).replace(/<(\/?)h1/g, '<$1h2')}<div class="festhi" data-festhi></div>
    ${activeSales().map((e) => `<a class="salebar" href="/angebote" data-link><span class="pct" data-notr>−${e.pct}%</span><span class="st"><b data-notr>${esc(loc(e, 'title'))}</b><small>${esc(loc(e, 'text') || 'Spiele im Angebot')}${e.until ? ' · endet ' + endsIn(e.until) : ''}</small></span><span class="btn sm primary">Zu den Angeboten</span></a>`).join('')}
    ${homeSections().filter((x) => x.on).map((x) => {
      const T = esc(x.title ? loc(x, 'title') : x.id === 'all' && released.some((g) => seen.has(g.id)) ? 'Weitere Spiele' : x.def); if (small && ['deals', 'new', 'popular', 'free'].includes(x.id)) return '';
      const sec = (all, right = '') => { const list = all.filter((g) => !seen.has(g.id)); list.forEach((g) => seen.add(g.id)); return list.length ? `<section class="sec"><div class="sech"><h2>${T}</h2>${right}</div>${list.length < 3 ? `<div class="gwides">${list.map(wideCard).join('')}</div>` : `<div class="grid">${list.map(gameCard).join('')}</div>`}</section>` : ''; };
      const score = (g) => { const l = REV[g.id]?.list || []; return l.length ? (l.reduce((a, r) => a + r.stars, 0) / l.length) * Math.log2(1 + l.length) : 0; };
      switch (x.id) {
        case 'news': return news.length ? `<section class="sec"><div class="sech"><h2>${T}</h2><a href="/neuigkeiten" data-link class="more">Alle anzeigen →</a></div><div class="newsrows">${news.map((n) => `<a href="/neuigkeiten/${encodeURIComponent(n.id)}" data-link><small>${dateShort(n.date)}</small><b data-notr>${esc(n.title)}</b><span class="kind">${KIND[n.kind]}</span></a>`).join('')}</div></section>` : '';
        case 'deals': return sec(deals, '<a href="/angebote" data-link class="more">Alle anzeigen →</a>');
        case 'new': return sec(released.filter((g) => g.markNew || (g.badges || []).some((b) => b === 'NEU' || b === 'NEW') || (g.releaseDate && Date.now() - new Date(g.releaseDate) < 14 * 864e5)).slice(0, 6));
        case 'popular': return sec([...released].sort((a, b) => score(b) - score(a)).slice(0, 6));
        case 'free': return sec(released.filter((g) => !isPaid(g)));
        case 'all': return sec(released);
        case 'soon': return sec(soon);
        case 'apps': return adsHtml('apps');
        case 'partners': return adsHtml('partners');
      }
      return '';
    }).join('')}
    ${ECPages.homeText(Catalog.data)}${tpBand()}`;
}
function pageDeals() {
  const games = Catalog.games().filter((g) => g.status !== 'comingsoon' && isPaid(g) && quote(g).old);
  const free = Catalog.games().filter((g) => g.status !== 'comingsoon' && !isPaid(g)).slice(0, 8);
  return `<div class="ph"><h1>Angebote</h1></div>${activeSales().map((e) => `<div class="salebar"><span class="pct" data-notr>−${e.pct}%</span><span class="st"><b data-notr>${esc(loc(e, 'title'))}</b><small>${esc(loc(e, 'text') || '')}${e.until ? ' · endet ' + endsIn(e.until) : ''}</small></span></div>`).join('')}
    ${games.length ? `<div class="grid" style="margin-top:26px">${games.map(gameCard).join('')}</div>` : `<div class="empty"><h3>Gerade keine Angebote</h3><p>Mit den News per E-Mail erfährst du als Erstes, wenn etwas günstiger wird.</p><div class="btnrow" style="justify-content:center"><a class="btn primary" href="/newsletter" data-link>News per E-Mail</a></div></div>${free.length ? `<section class="sec"><div class="sech"><h2>Kostenlos spielen</h2></div>${free.length < 3 ? `<div class="gwides">${free.map(wideCard).join('')}</div>` : `<div class="grid">${free.map(gameCard).join('')}</div>`}</section>` : ''}`}`;
}

/** Spiele ab 18: erst das Alter bestätigen lassen */
function ageGate(g) {
  return `<div class="empty big agegate"><span class="agebig">18</span><h1>Bist du mindestens 18 Jahre alt?</h1><h3 data-notr>${esc(g.title)}</h3><p class="mut">Dieses Spiel ist nur für Erwachsene.${g.ageWhy ? ` <span data-notr>${esc(loc(g, 'ageWhy'))}</span>` : ''}</p>
    <div class="btnrow" style="justify-content:center"><button class="btn primary" data-age18>Ja, ich bin mindestens 18</button><a class="btn ghost" href="/" data-link>Nein, zurück</a></div></div>`;
}
const ageBadge = (g) => (g.age === '' || g.age == null ? '' : `<div class="agebadge a${+g.age}"><b>${+g.age || 0}</b><span><b>${ECPages.ageText(g)}</b>${g.ageWhy ? `<small data-notr>${esc(loc(g, 'ageWhy'))}</small>` : ''}</span></div>`);
function pageGame(id) {
  const g = Catalog.game(id); if (!g || g.hidden) return pageNotFound();
  if (+g.age >= 18 && !store.get('age18') && !Auth.isOwner()) return ageGate(g);
  const media = [...(g.videos || []).map((v) => ({ v })), ...[g.hero, ...(g.screenshots || [])].filter(Boolean).map((i) => ({ i }))];
  const mi = Math.min(S.mediaIdx || 0, Math.max(0, media.length - 1)); const cur = media[mi];
  const q = isPaid(g) ? quote(g) : null; const L = launcherInfo();
  const pend = Auth.user && S.purchases[g.id] && S.purchases[g.id].status === 'pending' && !S.purchases[g.id].canceled;
  let action;
  if (g.status === 'comingsoon') action = `<button class="btn primary block lg" disabled>Demnächst verfügbar</button>`;
  else if (g.maintenance?.active) action = `<button class="btn primary block lg" disabled>Wartungsarbeiten</button><p class="note">${esc(loc(g.maintenance, 'message') || 'Das Spiel ist gerade nicht verfügbar.')}</p>`;
  else if (isPaid(g) && !owns(g)) action = pend ? `<button class="btn primary block lg" disabled>Zahlung wird geprüft …</button><p class="note">Verwendungszweck <b data-notr>${esc(S.purchases[g.id].ref || '')}</b></p>` : `<button class="btn primary block lg" data-buy="${esc(g.id)}">Jetzt kaufen</button>`;
  else action = `<a class="btn primary block lg" href="engelcode://game/${encodeURIComponent(g.id)}">${ICON.play} Im Launcher spielen</a>`;
  const links = (g.links || []).map((l) => `<a class="btn ghost block" href="${esc(l.url)}" target="_blank" rel="noopener">${ICON[l.icon] || ICON.web} ${esc(loc(l, 'label'))}</a>`).join('');
  const req = g.requirements || {}; const rk = [['os', 'Betriebssystem'], ['cpu', 'Prozessor'], ['ram', 'Arbeitsspeicher'], ['gpu', 'Grafik'], ['storage', 'Speicherplatz']];
  const reqCol = (o, t) => o ? `<div><h4>${t}</h4>${rk.filter(([k]) => o[k]).map(([k, l]) => `<div class="kv"><span>${l}</span><b data-notr>${esc(i18n.spec(o[k]))}</b></div>`).join('')}</div>` : '';
  S.gallery = media; S.mediaIdx = mi; S.poster = g.hero || g.cover;
  const hist = uniqHist(g);
  return `<div class="gp"><div class="gp-bg"><img src="${esc(g.hero || g.cover)}" alt=""></div><div class="gph">${g.logo ? `<h1 class="sr" data-notr>${esc(g.title)}</h1><img class="glogo" src="${esc(g.logo)}" alt="">` : `<h1 class="display" data-notr>${esc(g.title)}</h1>`}${g.status !== 'comingsoon' ? `<a class="rtag big link" data-rtag="${esc(g.id)}" data-torev></a>` : ''}<div class="gtags">${(g.tags || []).slice(0, 12).map((t) => `<span class="pill">${esc(t)}</span>`).join('')}</div></div>
  <div class="gpgrid"><div class="gpmain">
    ${galleryHtml(media, mi)}
    ${loc(g, 'tagline') ? `<p class="lead" data-notr>${esc(loc(g, 'tagline'))}</p>` : ''}
    ${demoBox(g)}
    <div class="desc" data-notr>${md(loc(g, 'description'))}</div>
    ${achBox(g)}
    ${(g.dlcs || []).length ? `<h2 class="h2">Erweiterungen</h2><div class="dlcs">${g.dlcs.map((d) => { const paid = isPaid(d); const o = owns(g, d); return `<div class="dlc">${d.image ? `<img src="${esc(d.image)}" alt="" loading="lazy">` : ''}<div><b data-notr>${esc(loc(d, 'title'))}</b><p data-notr>${esc(plain(loc(d, 'description'), 140))}</p><div class="dlcf">${paid ? (o && Auth.user && !Auth.isOwner() ? '<span class="owned">Im Besitz</span>' : priceTag(quote(g, d))) : `<b>${esc(d.price || 'Kostenlos')}</b>`}${paid && !o && owns(g) ? `<button class="btn sm primary" data-buy="${esc(g.id)}" data-dlc="${esc(d.id)}">Kaufen</button>` : ''}</div></div></div>`; }).join('')}</div>` : ''}
    ${hist.length ? `<div class="h2row"><h2 class="h2">Updates</h2><a class="more" href="/updates/${encodeURIComponent(g.id)}" data-link>Alle Patch Notes →</a></div><div class="patches">${hist.slice(0, 3).map((h) => patchHtml(g, h)).join('')}</div>` : ''}
    ${g.status !== 'comingsoon' ? reviewsBox(g.id, g.title) : ''}
    ${req.minimum || req.recommended ? `<h2 class="h2">Systemanforderungen</h2><div class="req">${reqCol(req.minimum, 'Mindestens')}${reqCol(req.recommended, 'Empfohlen')}</div>` : ''}
  </div>
  <aside class="gpside">
    ${ageBadge(g)}
    <div class="sprice">${g.status === 'comingsoon' ? '<span class="pill light">Demnächst</span>' : isPaid(g) ? (owns(g) && Auth.user && !Auth.isOwner() ? '<span class="owned">In deiner Bibliothek</span>' : `${priceTag(q)}${q.old && q.label ? `<small>${esc(q.label)}${q.until ? ' · endet ' + endsIn(q.until) : ''}</small>` : ''}`) : '<b class="free">Kostenlos</b>'}</div>
    ${action}
    ${demoLink(g, 'btn demo block lg')}
    ${g.status !== 'comingsoon' || demoOffer(g) ? `<a class="btn ghost block" href="/download" data-link>${ICON.dl} EngelCode Hub herunterladen</a>` : ''}
    ${links}
    ${webShieldNote(g)}
    <p class="note">Gespielt wird im EngelCode Hub – mit deinem EngelCode-Konto. Dasselbe Konto gilt für den Launcher, die Website und alle Spiele.</p>
    <div class="info">${[['Bewertung', g.status !== 'comingsoon' ? `<span class="rtag" data-rtag="${esc(g.id)}"></span>` : ''], ['Entwickler', g.developer || 'EngelCode'], ['Genre', loc(g, 'genre')], ['Version', g.version], ['Download', g.builds?.x64?.size ? size(g.builds.x64.size) : ''], ['Erschienen', g.releaseDate ? date(g.releaseDate) : ''], ['Spielmodi', (g.modes || []).map((m) => i18n.tr(MODES[m] || m)).join(', ')], ['Sprachen', (g.languages || []).map((l) => i18n.tr(LANGNAMES[l] || l)).join(', ')], ['Plattform', g.builds?.x64 && g.builds?.ia32 ? 'Windows 32/64 Bit' : g.builds?.x64 ? 'Windows 64 Bit' : g.status === 'comingsoon' ? '' : 'Windows'], ['Alter (eigene Einschätzung)', g.age === '' || g.age == null ? '' : i18n.tr(ECPages.ageText(g))]].filter(([, v]) => v).map(([k, v]) => `<div class="kv"><span>${k}</span><b>${k === 'Bewertung' ? v : esc(v)}</b></div>`).join('')}</div>
  </aside></div></div>`;
}
function patchHtml(g, h, open = false) {
  return `<article class="patch ${open ? 'open' : ''}"><div class="ph2"><b>Version <span data-notr>${esc(h.version)}</span></b><small>${date(h.date)}</small></div><div class="pbody" data-notr>${notes(loc(h, 'changelog') || i18n.tr('Fehlerbehebungen und Verbesserungen.'))}</div></article>`;
}
async function pageUpdatesIndex() {
  const L = (await launcherHistory())[0];
  const rows = [{ href: '/updates/launcher', img: '/assets/launcher-card.svg', title: 'EngelCode Hub', sub: L ? `Version ${L.version} · ${dateShort(L.date)}` : 'Noch keine Version' },
    ...Catalog.games().filter((g) => uniqHist(g).length).map((g) => { const h = uniqHist(g)[0]; return { href: `/updates/${encodeURIComponent(g.id)}`, img: g.hero || g.cover, title: g.title, sub: `Version ${h.version} · ${dateShort(h.date)}` }; })];
  return `<div class="ph"><h1>Patch Notes</h1><p class="mut">Was sich in den Spielen und im Launcher geändert hat. Updates installiert der EngelCode Hub automatisch.</p></div>
    <div class="pnlist">${rows.map((r) => `<a class="pnrow" href="${r.href}" data-link><img ${thImg(r.img)} alt=""><div><b data-notr>${esc(r.title)}</b><small>${esc(r.sub)}</small></div><span class="more">Ansehen →</span></a>`).join('')}</div>`;
}
async function pageUpdates(id) {
  if (id === 'launcher') {
    const list = await launcherHistory();
    return `<div class="ph"><a class="back" href="/neuigkeiten" data-link>← Neuigkeiten</a><h1>EngelCode Hub – Patch Notes</h1><p class="mut">Alle Versionen des Launchers. Updates kommen automatisch – einfach den Launcher starten.</p></div>
      <div class="patches wide">${list.map((L) => `<article class="patch open"><div class="ph2"><b>EngelCode Hub <span data-notr>${esc(L.version)}</span></b>${L.mandatory ? '<span class="pill warn">Pflicht-Update</span>' : ''}<small>${date(L.date)}</small></div><div class="pbody" data-notr>${notes(loc(L, 'notes') || i18n.tr('Fehlerbehebungen und Verbesserungen.'))}</div></article>`).join('') || '<div class="empty"><h3>Noch keine Launcher-Updates</h3></div>'}</div>`;
  }
  const g = Catalog.game(id); if (!g) return pageNotFound();
  return `<div class="ph"><a class="back" href="/spiel/${encodeURIComponent(g.id)}" data-link>← ${esc(g.title)}</a><h1><span data-notr>${esc(g.title)}</span> – Patch Notes</h1><p class="mut">Updates installiert der EngelCode Hub automatisch.</p></div>
    <div class="patches wide">${uniqHist(g).map((h, i) => patchHtml(g, h, i < 3)).join('') || '<div class="empty"><h3>Noch keine Updates</h3></div>'}</div>`;
}
document.addEventListener('click', (e) => { if (!e.target.closest('[data-newsmore]')) return; S.newsN = (S.newsN || 10) + 12; const y = scrollY; render(true).then(() => scrollTo({ top: y, behavior: 'instant' })); });
async function pageNews(filter) {
  if (S.newsF !== (filter || 'all')) { S.newsF = filter || 'all'; S.newsN = 10; }
  const all = await feed(); const f = filter || 'all';
  const list = f === 'all' ? all : all.filter((x) => x.kind === f);
  return `<div class="ph"><h1>Neuigkeiten &amp; Updates</h1><p class="mut">Ankündigungen, Spiel-Updates und Launcher-Updates von EngelCode.</p></div>
    <div class="chips">${[['all', 'Alle'], ['news', 'Ankündigungen'], ['update', 'Spiel-Updates'], ['launcher', 'Launcher-Updates']].map(([k, l]) => `<a class="chip ${f === k ? 'on' : ''}" href="/neuigkeiten${k === 'all' ? '' : '?f=' + k}" data-link>${l}</a>`).join('')}</div>
    ${list.length ? `<div class="ngrid list">${list.slice(0, S.newsN || 10).map((x, i) => feedCard(x, i === 0 && f === 'all')).join('')}</div>${list.length > (S.newsN || 10) ? '<div class="moreb"><button class="btn ghost lg" data-newsmore>Ältere Meldungen zeigen</button></div>' : ''}` : '<div class="empty"><h3>Noch nichts da</h3></div>'}`;
}
async function pageNewsItem(id) {
  const x = (await feed()).find((y) => y.id === id); if (!x) return pageNotFound();
  const img = x.image || (x.game && (x.game.hero || x.game.cover));
  return `<article class="article"><a class="back" href="/neuigkeiten" data-link>← Neuigkeiten</a>${img ? `<img class="aimg" src="${esc(img)}" alt="">` : ''}
    <div class="ameta"><span class="pill ${x.kind === 'news' && x.level === 'important' ? 'light' : ''}">${KIND[x.kind]}</span><small>${date(x.date)}</small></div>
    <h1 data-notr>${esc(x.title)}</h1><div class="desc" data-notr>${(x.kind === 'news' ? md : notes)(x.text || i18n.tr('Fehlerbehebungen und Verbesserungen.'))}</div>
    <div class="abtns">${x.game ? `<a class="btn primary" href="/spiel/${encodeURIComponent(x.game.id)}" data-link>Zum Spiel</a>` : ''}${x.kind === 'update' ? `<a class="btn ghost" href="/updates/${encodeURIComponent(x.game.id)}" data-link>Alle Patch Notes</a>` : ''}${x.kind === 'launcher' ? `<a class="btn ghost" href="/updates/launcher" data-link>Alle Launcher-Updates</a>` : ''}<a class="btn ghost" href="/download" data-link>${ICON.dl} Launcher laden</a></div></article>`;
}
async function pageDownload() {
  const L = launcherInfo(); const hist = (await launcherHistory()).slice(0, 3);
  return `<section class="dlhero">${BRAND}<h1 class="display">ENGELCODE HUB</h1><a class="rtag big link" data-rtag="launcher" data-torev></a><p>Alle Spiele von EngelCode an einem Ort – mit automatischen Updates, Freunden, Chat und Cloud-Spielständen.</p>${dlButtons(true)}</section>
    ${launcherPreview()}
    <div class="steps3">${[['1', 'Herunterladen', 'Lade das Setup für Windows herunter. Es ist immer die neueste Version.'], ['2', 'Installieren', 'Setup starten und den Schritten folgen. Danach aktualisiert sich der Launcher von selbst.'], ['3', 'Anmelden & spielen', 'Mit deinem EngelCode-Konto anmelden – oder direkt eins erstellen.']].map(([n, t, d]) => `<div class="step"><span>${n}</span><b>${t}</b><p>${d}</p></div>`).join('')}</div>
    <div class="dlgrid"><div><h2 class="h2">Neu im Launcher</h2>${hist.length ? `<div class="patches">${hist.map((x) => `<article class="patch open"><div class="ph2"><b>Version <span data-notr>${esc(x.version)}</span></b><small>${date(x.date)}</small></div><div class="pbody" data-notr>${notes(loc(x, 'notes') || i18n.tr('Fehlerbehebungen und Verbesserungen.'))}</div></article>`).join('')}</div><a class="more" href="/updates/launcher" data-link>Alle Launcher-Updates →</a>` : '<p class="mut">Noch keine Versionshinweise.</p>'}</div>
      <div><h2 class="h2">Systemanforderungen</h2><div class="info">${[['Betriebssystem', 'Windows 10 oder 11'], ['Architektur', '64 Bit (32 Bit verfügbar)'], ['Speicherplatz', 'ca. 300 MB + Spiele'], ['Internet', 'für Anmeldung und Updates']].map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <p class="note">Windows zeigt beim ersten Start eventuell „Der Computer wurde durch Windows geschützt“. Dann auf „Weitere Informationen“ und „Trotzdem ausführen“ klicken – der Launcher ist noch nicht digital signiert.</p></div></div>${reviewsBox('launcher', 'EngelCode Hub')}${tpBand()}`;
}
/** Vorschau des Launchers aus den echten Store-Daten: ändert sich von selbst mit jedem Spiel und Bild */
function launcherPreview() {
  const h = heroList()[0], list = Catalog.games().slice(0, 5); if (!h) return '';
  return `<div class="lpv" aria-label="Vorschau des EngelCode Hub"><aside><div class="br"><img src="/assets/mark.svg" alt="">ENGELCODE</div>${['Store', 'Bibliothek', 'Community', 'Downloads', 'Shield'].map((x, i) => `<span class="${i ? '' : 'on'}">${x}</span>`).join('')}</aside>
    <div><div class="lpvh"><img src="${esc(h.hero || h.cover)}" alt=""><div>${h.logo ? `<img class="lg" src="${esc(h.logo)}" alt="${esc(h.title)}">` : `<h3 data-notr>${esc(h.title)}</h3>`}<p data-notr>${esc(loc(h, 'tagline'))}</p></div></div>
    <div class="lpvg">${list.filter((g) => g !== h).map((g) => `<a href="/spiel/${encodeURIComponent(g.id)}" data-link><img ${thImg(g.cover)} alt=""><span data-notr>${esc(g.title)}</span></a>`).join('')}</div></div></div>`;
}
// ---------- Roadmap mit Abstimmung ----------
async function pageRoadmap() {
  const l = Catalog.data?.roadmap || []; await Promise.all(l.map((x) => loadReviews('rm-' + x.id)));
  const card = (x) => { const v = REV['rm-' + x.id]?.list || [], mine = Auth.user && v.some((r) => r.uid === Auth.user.id); return `<div class="rmcard"><b data-notr>${esc(loc(x, 'title'))}</b><p data-notr>${esc(loc(x, 'text'))}</p>${x.status === 'done' ? '' : `<button class="rmvote ${mine ? 'on' : ''}" data-rmvote="${esc(x.id)}">♥ <span data-notr>${v.length}</span> <span>${mine ? 'Gefällt dir' : 'Will ich haben'}</span></button>`}</div>`; };
  return `<div class="ph"><h1>Roadmap</h1><p class="mut">Das planen wir, daran arbeiten wir, und das ist fertig. Stimm ab, was dir am wichtigsten ist.</p></div>
    <div class="rmcols">${ROW.map(([k, t]) => `<section class="rmcol ${k}"><h2><i></i>${t}</h2>${l.filter((x) => (x.status || 'plan') === k).map(card).join('') || '<p class="mut">Gerade nichts.</p>'}</section>`).join('')}</div>`;
}
async function voteRoadmap(id, b) {
  if (!Auth.user) return loginModal(); const t = 'rm-' + id, on = b.classList.contains('on'); b.disabled = true;
  try { const p = `reviews/${t}/${Auth.user.id}`; if (on) await DB.del(p); else await DB.put(p, { stars: 5, text: '', name: Auth.user.name.slice(0, 20), t: SV }); await loadReviews(t, true); await render(true); $(`[data-rmvote="${CSS.escape(id)}"]`)?.classList.add('pop'); } catch (e) { b.disabled = false; toast(e.message, 'error'); }
}
// ---------- Trailer: beim Überfahren einer Spielkarte stumm, auf der Spielseite leise mit Ton ----------
let hoverV = null;
document.addEventListener('pointerover', (e) => {
  const c = e.pointerType === 'mouse' && e.target.closest?.('.gcard'); if (!c) { if (hoverV && !e.target.closest?.('.gcard')) { const v = hoverV.v; clearTimeout(hoverV.t); v?.remove(); hoverV = null; } return; }
  if (hoverV?.c === c) return; if (hoverV) { clearTimeout(hoverV.t); hoverV.v?.remove(); } const g = Catalog.game(decodeURIComponent(c.getAttribute('href').split('/').pop())); const src = g && !(+g.age >= 18 && !store.get('age18')) && (g.videos || [])[0]; hoverV = { c }; if (!src || MO.calm.matches || !CK.ok('media')) return;
  hoverV.t = setTimeout(() => { const v = document.createElement('video'); v.className = 'hovervid'; v.muted = v.loop = v.playsInline = true; v.src = src; v.oncanplay = () => v.classList.add('on'); c.querySelector('.cov').append(v); v.play().catch(() => {}); if (hoverV) hoverV.v = v; }, 350);
});
/** Browser erlauben Ton erst nach einem Klick. Klappt es nicht, läuft der Trailer stumm. */
function softPlay(v) {
  if (!v || v._soft || !CK.ok('media')) return; v._soft = 1; const keep = store.get('vol2'); v.volume = typeof keep === 'number' ? keep : 0.05; const mute = store.get('mute');
  v.muted = !!mute || !navigator.userActivation?.hasBeenActive; v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); setTimeout(() => { v.onvolumechange = () => { if (!CK.ok('comfort')) return; store.set('vol2', v.volume); store.set('mute', v.muted ? 1 : 0); }; }, 600);
}
const ROW = [['plan', 'Geplant'], ['work', 'In Arbeit'], ['done', 'Fertig']];
function pageNotFound() { return `<div class="empty big"><h1 class="display">404</h1><h3>Diese Seite gibt es nicht.</h3><a class="btn primary" href="/" data-link>Zum Store</a></div>`; }

// ---------- Konto ----------
/** Pflicht-Haken beim Registrieren und beim ersten Anmelden mit Google. Datum und Fassung merkt sich der Server */
const TERMSBOX = `<label class="check"><input type="checkbox" name="ok" required> <span>Ich akzeptiere die <a href="/agb" target="_blank">AGB</a> und die <a href="/regeln" target="_blank">Community-Regeln</a>. Bin ich unter 16, sind meine Eltern einverstanden.</span></label><label class="check"><input type="checkbox" name="ds" required> <span>Ich habe die <a href="/datenschutz" target="_blank">Datenschutzerklärung</a> gelesen und zur Kenntnis genommen.</span></label>`;
/** Bewusste Wahl statt vorausgewähltem Haken: Nur so ist die Einwilligung gültig */
const NEWSPICK = `<fieldset class="npick"><legend>News zu Spielen, Updates und Angeboten per E-Mail?</legend><label><input type="radio" name="news" value="1" required><span><b>Ja, gern</b><small>Jederzeit abbestellbar</small></span></label><label><input type="radio" name="news" value="0" required><span><b>Nein, danke</b><small>Nur E-Mails zu deinem Konto</small></span></label></fieldset>`;
function authBox(mode = 'login') {
  if (mode !== 'reset') Auth.prep().catch(() => {});
  return `<div class="authbox"><img src="/assets/mark.svg" alt="" class="amark"><h2>${mode === 'register' ? 'Konto erstellen' : mode === 'reset' ? 'Passwort vergessen' : 'Anmelden'}</h2>
    <p class="mut">Ein EngelCode-Konto für die Website, den Hub und alle Spiele von EngelCode.</p>
    ${mode !== 'reset' ? `<button class="btn white block lg" data-auth="google"><svg width="20" height="20" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg> Mit Google ${mode === 'register' ? 'registrieren' : 'anmelden'}</button><div class="or"><span>oder</span></div>` : ''}
    <form id="authForm" data-mode="${mode}">${mode === 'register' ? '<label class="fl">Spielername<input class="in" name="name" maxlength="20" autocomplete="nickname" required></label>' : ''}
      <label class="fl">E-Mail<input class="in" name="email" type="email" autocomplete="username" required></label>
      ${mode !== 'reset' ? `<label class="fl">Passwort${mode === 'login' ? '<a class="fr" data-auth-mode="reset">Vergessen?</a>' : ''}<input class="in" name="pw" type="password" autocomplete="${mode === 'register' ? 'new-password' : 'current-password'}" required minlength="6"></label>` : ''}
      ${mode === 'register' ? '<label class="fl">Passwort wiederholen<input class="in" name="pw2" type="password" autocomplete="new-password" required></label>' : ''}
      ${mode === 'login' ? `<label class="check stay"><input type="checkbox" name="stay" ${RT.stay ? 'checked' : ''}> <span>Angemeldet bleiben</span></label>` : ''}${mode === 'register' ? NEWSPICK + TERMSBOX : ''}<div class="aerr" id="aerr"></div><button class="btn primary block lg" type="submit">${mode === 'register' ? 'Konto erstellen' : mode === 'reset' ? 'E-Mail senden' : 'Anmelden'}</button></form>
    <p class="aswitch">${mode === 'login' ? 'Noch kein Konto? <a data-auth-mode="register">Jetzt registrieren</a>' : 'Schon ein Konto? <a data-auth-mode="login">Anmelden</a>'}</p></div>`;
}
function loginModal(mode = 'login') { modal(authBox(mode), 'auth'); }
// ---------- Kaufen (wie im Launcher) ----------
const BUY = { g: null, d: null, code: '', coupon: null };
async function sha256hex(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
const pmIcon = (t) => ({ paypal: '🅿️', link: '💳', bank: '🏦', key: '🔑' }[t] || '💳');
function buyDialog(gid, did) {
  if (!Auth.user) { toast('Bitte zuerst anmelden.'); return loginModal(); }
  const g = Catalog.game(gid); const d = did ? (g.dlcs || []).find((x) => x.id === did) : null; const it = d || g;
  if (BUY.g !== g || BUY.d !== d) Object.assign(BUY, { g, d, code: '', coupon: null });
  const q = Pricing.quote(Catalog.data, it.pricing, Pricing.itemId(g.id, d && d.id), { coupon: BUY.coupon });
  const list = (Catalog.data.payments || []).filter((p) => p.active !== false && (it.pricing.methods || []).includes(p.id)); const pay = list.filter((p) => p.type !== 'key'); const hasKey = list.some((p) => p.type === 'key');
  modal(`<h2>${esc(d ? loc(d, 'title') : g.title)} kaufen</h2><div class="buyhead"><img src="${esc(d ? d.image || g.cover : g.cover)}" alt=""><div><b data-notr>${esc(d ? `${g.title} – ${loc(d, 'title')}` : g.title)}</b><div>${priceTag(q)}</div>${q.couponOff ? `<small class="ok">Rabattcode: −${money(q.couponOff, q.cur)}</small>` : ''}</div></div>
    ${pay.length ? `<div class="fl"><span>Zahlungsart wählen</span>${pay.map((p, i) => `<label class="pm"><input type="radio" name="pm" value="${esc(p.id)}" ${i ? '' : 'checked'}><span class="pmi">${pmIcon(p.type)}</span><span><b>${esc(loc(p, 'name'))}</b>${loc(p, 'note') ? `<small>${esc(loc(p, 'note'))}</small>` : ''}</span></label>`).join('')}</div>
      ${(Catalog.data.coupons || []).length ? `<div class="coupon"><input class="in" id="cpIn" maxlength="30" placeholder="Rabattcode" value="${esc(BUY.code)}" data-notr><button class="btn ghost" data-buyx="coupon">Anwenden</button></div>` : ''}
      <label class="check"><input type="checkbox" id="buyOk"> <span>Ich möchte das Spiel sofort nach der Zahlung nutzen und stimme zu, dass EngelCode vor Ablauf der Widerrufsfrist mit der Bereitstellung beginnt. Mir ist bekannt, dass ich dadurch mein Widerrufsrecht verliere.</span></label>
      <p class="note">Es gelten unsere <a href="/agb" target="_blank">AGB</a>. Hier findest du die <a href="/widerruf" target="_blank">Widerrufsbelehrung</a>.</p><button class="btn primary block lg" data-buyx="pay">Zahlungspflichtig bestellen · ${money(q.now, q.cur)}</button>` : !hasKey ? '<p class="mut">Gerade ist keine Zahlungsart verfügbar.</p>' : ''}
    ${hasKey ? `<div class="keybox"><b>🔑 Spielschlüssel einlösen</b><div class="coupon"><input class="in" id="keyIn" maxlength="40" placeholder="XXXXX-XXXXX-XXXXX" data-notr><button class="btn primary" data-buyx="redeem">Einlösen</button></div></div>` : ''}`, 'buy');
}
async function doBuy(action) {
  const { g, d } = BUY; const it = d || g; const id = Pricing.itemId(g.id, d && d.id);
  if (action === 'coupon') {
    const code = $('#cpIn').value.trim().toUpperCase(); if (!code) { BUY.coupon = null; BUY.code = ''; return buyDialog(g.id, d && d.id); }
    const h = await sha256hex('ec-coupon:' + code); const c = (Catalog.data.coupons || []).find((x) => x.h === h && x.active !== false);
    const q = c && Pricing.quote(Catalog.data, it.pricing, id, { coupon: c });
    if (!c || !q.couponOff) return toast('Dieser Rabattcode gilt hier nicht oder ist abgelaufen.', 'error');
    BUY.coupon = c; BUY.code = code; buyDialog(g.id, d && d.id); return toast('Rabattcode angewendet', 'ok');
  }
  if (action === 'redeem') {
    const raw = $('#keyIn').value; const clean = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); if (clean.length < 10) return toast('Ungültiger Code.', 'error');
    const h = (await sha256hex(clean)).slice(0, 40);
    try {
      const k = await DB.get(`keys/${h}`).catch(() => null); if (!k || !k.game) throw new Error('Dieser Code ist ungültig.');
      if (k.usedBy && k.usedBy !== Auth.user.id) throw new Error('Dieser Code wurde schon eingelöst.');
      if (!k.usedBy) await DB.put(`keys/${h}/usedBy`, Auth.user.id);
      await DB.put(`licenses/${Auth.user.id}/${k.game}`, { by: 'key', key: h, t: SV });
      await loadLicenses(); closeModal(); toast('Freigeschaltet! Du findest es jetzt im Launcher.', 'ok'); render();
    } catch (e) { toast(e.message, 'error'); }
    return;
  }
  if (action === 'pay') {
    const pmId = $('input[name="pm"]:checked')?.value; if (!pmId) return toast('Bitte eine Zahlungsart wählen.', 'error');
    if (!$('#buyOk').checked) return toast('Bitte bestätige den Hinweis zum Widerrufsrecht.', 'error');
    const pm = Catalog.data.payments.find((p) => p.id === pmId); const q = Pricing.quote(Catalog.data, it.pricing, id, { coupon: BUY.coupon });
    const cur = it.pricing.currency || 'EUR'; const ref = `EC-${Auth.user.code}-${id.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)}`;
    try {
      await DB.put(`purchases/${Auth.user.id}/${id}`, { status: 'pending', method: pm.id, methodName: pm.name, price: q.now, currency: cur, ref, note: [q.label, BUY.coupon ? 'Code ' + (BUY.coupon.hint || '') : '', 'Website'].filter(Boolean).join(' · '), name: Auth.user.name, email: Auth.user.email || '', t: SV });
    } catch (e) { return toast(e.message, 'error'); }
    const title = d ? `${g.title} – ${d.title}` : g.title;
    const fill = (s) => String(s || '').replace(/\{preis\}|\{price\}/gi, q.now.toFixed(2)).replace(/\{ref\}|\{zweck\}/gi, encodeURIComponent(ref)).replace(/\{spiel\}|\{game\}/gi, encodeURIComponent(title));
    let url = ''; if (pm.type === 'paypal' && pm.url) url = /\{(preis|price)\}/i.test(pm.url) ? fill(pm.url) : pm.url.replace(/\/+$/, '') + '/' + q.now.toFixed(2) + cur; else if (pm.type === 'link' && pm.url) url = fill(pm.url);
    if (!/^https:\/\//i.test(url)) url = ''; if (url) window.open(url, '_blank', 'noopener'); accPing(); // schickt die Bestellbestätigung
    await loadLicenses(); render();
    modal(`<h2>Fast geschafft!</h2><p>Bitte schließe die Zahlung über <b>${esc(loc(pm, 'name'))}</b> ab.${url ? ' Die Bezahlseite wurde in einem neuen Tab geöffnet.' : ''}</p>
      <div class="box"><div class="kv"><span>Betrag</span><b data-notr>${money(q.now, cur)}</b></div><div class="kv"><span>Verwendungszweck</span><b data-notr class="sel">${esc(ref)}</b></div>${pm.type === 'bank' && pm.info ? `<pre class="bank" data-notr>${esc(loc(pm, 'info'))}</pre>` : ''}</div>
      <p class="note">Gib bei der Zahlung den Verwendungszweck an. Sobald EngelCode die Zahlung bestätigt hat, ist das Spiel in deinem Launcher freigeschaltet.</p>${url ? `<a class="btn ghost" href="${esc(url)}" target="_blank" rel="noopener">Bezahlseite erneut öffnen</a> ` : ''}<button class="btn primary" data-close>Fertig</button>`);
  }
}

function heroList() {
  const g = Catalog.games(); const hg = (Catalog.data?.home || {}).heroGames || []; const pos = (x) => { const i = hg.indexOf(x.id); return i < 0 ? 999 : i; };
  const f = g.filter((x) => x.featured).map((x, i) => [x, i]).sort((a, b) => pos(a[0]) - pos(b[0]) || a[1] - b[1]).map((x) => x[0]).slice(0, 8);
  return f.length ? f : g;
}
const heroSecs = () => Math.max(3, Math.min(60, Number((Catalog.data?.home || {}).heroSeconds) || 8));
// ---------- Startseite & Design vom Owner (Katalog-Felder home, look, games[].badges) ----------
const SEC_DEF = [['news', 'Neuigkeiten & Updates', true], ['deals', 'Angebote', true], ['new', 'Neu', false], ['popular', 'Beliebt', false], ['free', 'Kostenlos', false], ['all', 'Spiele', true], ['soon', 'Demnächst', true], ['apps', 'Mehr von EngelCode', true], ['partners', 'Partner & Sponsoren', true]];
function homeSections() {
  const saved = (Catalog.data?.home || {}).sections || []; const out = saved.filter((x) => SEC_DEF.some((d) => d[0] === x.id)).map((x) => ({ ...x }));
  for (const [id, , on] of SEC_DEF) if (!out.some((x) => x.id === id)) out.push({ id, on, title: '' });
  return out.map((x) => ({ ...x, def: SEC_DEF.find((d) => d[0] === x.id)[1] }));
}
const BADGE_CLS = { NEU: 'new', NEW: 'new', UPDATE: 'upd', GRATIS: 'free', FREE: 'free', SALE: 'sale', BETA: 'upd', HOT: 'sale' };
const badgesHtml = (g) => ((g.badges || []).length ? `<span class="bdgs">${g.badges.map((b) => `<span class="bdg b-${BADGE_CLS[b] || 'x'}">${esc(b)}</span>`).join('')}</span>` : '');
function applyLookWeb() {
  EAV.blocked = new Set(Catalog.data?.noPics || []);
  setSeason(Catalog.data?.season, Catalog.data?.fest); // läuft beim Seitenwechsel ohne Unterbrechung weiter
  const a = (Catalog.data?.look || {}).accent; const r = document.documentElement;
  if (/^#[0-9a-f]{6}$/i.test(a || '')) { r.style.setProperty('--acc', a); r.style.setProperty('--acc-ink', typeof hxInk === 'function' ? hxInk(a) : '#000'); } else { r.style.removeProperty('--acc'); r.style.removeProperty('--acc-ink'); }
}
function swapHero() { const el = $('.hero'); const list = heroList(); if (!el || list.length < 2) return; const tmp = document.createElement('div'); tmp.innerHTML = heroHtml(list); const n = tmp.firstElementChild; n.classList.add('swap'); const old = el.querySelector('.hpic'); el.replaceWith(n); if (old && !MO.calm.matches) { const gh = old.cloneNode(true); gh.classList.add('hghost'); n.querySelector('.hpic').after(gh); setTimeout(() => gh.remove(), 900); } fillRatings(); ambient(); }

// ---------- Galerie: Pfeile links/rechts, Wischen, Tastatur ----------
function galleryHtml(media, mi) {
  if (!media.length) return '';
  const it = media[mi];
  return `<div class="gal ${it.v ? 'vid' : ''}" data-n="${media.length}"><span class="wm" data-notr aria-hidden="true"><img src="/assets/mark.svg" alt="">ENGELCODE</span><div class="gstage">${it.v ? `<video src="${esc(it.v)}" poster="${esc(S.poster || '')}" preload="none" controls loop playsinline></video>` : `<img src="${esc(it.i)}" alt="">`}</div>
    ${media.length > 1 ? `<button class="garr l" data-gal="-1" aria-label="Zurück"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <button class="garr r" data-gal="1" aria-label="Weiter"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <div class="gdots">${media.map((x, i) => `<button class="${i === mi ? 'on' : ''}" data-gdot="${i}" aria-label="Bild ${i + 1}"></button>`).join('')}</div><span class="gcount">${mi + 1} / ${media.length}</span>` : ''}</div>`;
}
function galleryGo(to, dir) {
  const media = S.gallery || []; if (media.length < 2) return; const n = media.length;
  const ni = ((to % n) + n) % n; if (ni === S.mediaIdx) return; dir = dir || (ni > S.mediaIdx ? 1 : -1); S.mediaIdx = ni;
  const st = $('.gstage'); if (!st) return; const it = media[ni]; $('.gal').classList.toggle('vid', !!it.v);
  const el = document.createElement(it.v ? 'video' : 'img'); if (it.v) { el.src = it.v; el.controls = true; el.loop = true; el.playsInline = true; setTimeout(() => softPlay(el), 0); } else { el.src = it.i; el.alt = ''; }
  el.className = 'gin ' + (dir > 0 ? 'fromr' : 'froml'); const old = st.firstElementChild; if (old) { old.className = 'gout ' + (dir > 0 ? 'tol' : 'tor'); setTimeout(() => old.remove(), 450); }
  st.appendChild(el);
  $$('.gdots button').forEach((b, i) => b.classList.toggle('on', i === ni)); const c = $('.gcount'); if (c) c.textContent = `${ni + 1} / ${n}`;
}
document.addEventListener('keydown', (e) => { if (!$('.gal') || !$('#modal').classList.contains('hidden') || e.target.matches('input,textarea,select')) return; if (e.key === 'ArrowRight') galleryGo(S.mediaIdx + 1, 1); if (e.key === 'ArrowLeft') galleryGo(S.mediaIdx - 1, -1); });
let touchX = null;
document.addEventListener('touchstart', (e) => { if (e.target.closest('.gal')) touchX = e.touches[0].clientX; }, { passive: true });
document.addEventListener('touchend', (e) => { if (touchX == null) return; const dx = e.changedTouches[0].clientX - touchX; touchX = null; if (Math.abs(dx) > 40) galleryGo(S.mediaIdx + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); });

// ---------- Bewertungen ----------
function ratingLabel(avg, n) {
  if (!n) return ['Noch keine Bewertungen', 'none'];
  if (avg >= 4.5) return ['Überragend', 'top']; if (avg >= 4) return ['Sehr gut', 'good']; if (avg >= 3.5) return ['Gut', 'good'];
  if (avg >= 2.5) return ['Ausgeglichen', 'mid']; if (avg >= 1.5) return ['Eher schlecht', 'bad']; return ['Schlecht', 'bad'];
}
async function fillRatings() {
  const ids = [...new Set($$('[data-rtag]').map((e) => e.dataset.rtag))];
  await Promise.all(ids.map((id) => loadReviews(id)));
  for (const el of $$('[data-rtag]')) {
    const list = REV[el.dataset.rtag]?.list || []; const n = list.length; const avg = n ? list.reduce((a, r) => a + r.stars, 0) / n : 0; const [lbl, cls] = ratingLabel(avg, n);
    el.className = el.className.replace(/\br-\w+/g, '').trim() + ' r-' + cls;
    el.innerHTML = n ? `<i class="st">★</i><b>${avg.toFixed(1).replace('.', i18n.lang === 'en' ? '.' : ',')}</b><span class="lb">${i18n.tr(lbl)}</span><small>(${n})</small>` : `<span class="lb">${i18n.tr(lbl)}</span>`;
  }
}
const REV = {};
async function loadReviews(target, force) {
  if (REV[target] && !force && Date.now() - REV[target].t < 60000) return REV[target].list;
  const d = await fetch(`${CFG.db}/reviews/${encodeURIComponent(target)}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const list = Object.entries(d || {}).map(([uid, r]) => ({ uid, ...r })).filter((r) => r.stars >= 1).sort((a, b) => (b.t || 0) - (a.t || 0));
  REV[target] = { list, t: Date.now() }; return list;
}
const starsHtml = (n, cls = '') => `<span class="stars ${cls}" aria-label="${n} von 5">${[1, 2, 3, 4, 5].map((i) => `<i class="${n >= i ? 'on' : n >= i - 0.5 ? 'half' : ''}">★</i>`).join('')}</span>`;
function reviewsBox(target, title) { return `<section class="reviews" data-rev="${esc(target)}" data-title="${esc(title)}"><h2 class="h2">Bewertungen</h2><div class="rvload mut">Lade Bewertungen …</div></section>`; }
async function fillReviews() {
  for (const box of $$('[data-rev]')) {
    const target = box.dataset.rev; const list = await loadReviews(target); if (!box.isConnected) continue;
    const n = list.length; const avg = n ? list.reduce((a, r) => a + r.stars, 0) / n : 0; const mine = Auth.user && list.find((r) => r.uid === Auth.user.id);
    const dist = [5, 4, 3, 2, 1].map((s) => [s, list.filter((r) => r.stars === s).length]);
    box.innerHTML = `<div class="h2row"><h2 class="h2">Bewertungen</h2><button class="btn sm ${mine ? 'ghost' : 'primary'}" data-review="${esc(target)}">${mine ? 'Meine Bewertung ändern' : 'Bewertung schreiben'}</button></div>
      ${n ? `<div class="rvsum"><div class="rvavg"><b>${avg.toFixed(1).replace('.', i18n.lang === 'en' ? '.' : ',')}</b>${starsHtml(avg, 'lg')}<small>${n === 1 ? '1 Bewertung' : n + ' Bewertungen'}</small></div>
        <div class="rvdist">${dist.map(([s, c]) => `<div><span>${s} ★</span><i><b style="width:${n ? (c / n) * 100 : 0}%"></b></i><small>${c}</small></div>`).join('')}</div></div>
        <div class="rvlist">${list.slice(0, S.revMore ? 100 : 6).map((r) => `<article class="rv"><div class="rvh"><span class="av sm" style="--h:${[...(r.name || '?')].reduce((a, c) => a + c.charCodeAt(0), 0) % 360}"><b>${esc((r.name || '?').slice(0, 1).toUpperCase())}</b></span><b data-notr>${esc(r.name || 'Spieler')}</b>${starsHtml(r.stars)}<small>${dateShort(r.t)}</small>${Auth.isOwner() ? `<button class="rvdel" data-rvdel="${esc(target)}" data-u="${esc(r.uid)}" title="Löschen">✕</button>` : ''}</div>${r.text ? `<p data-notr>${esc(r.text)}</p>` : ''}${Catalog.data.replies?.[target]?.[r.uid] ? `<div class="rvans"><b>Antwort von EngelCode</b><p data-notr>${esc(Catalog.data.replies[target][r.uid].text)}</p></div>` : ''}</article>`).join('')}</div>
        ${n > 6 && !S.revMore ? '<button class="btn ghost sm" data-revmore>Alle Bewertungen anzeigen</button>' : ''}` : '<p class="mut">Noch keine Bewertungen – sei der Erste!</p>'}`;
  }
}
function reviewDialog(target, intro = '') {
  const box = $(`[data-rev="${CSS.escape(target)}"]`); const title = box ? box.dataset.title : target === 'launcher' ? 'EngelCode Hub' : Catalog.game(target)?.title || target;
  if (!Auth.user) { modal(`${intro}<h2>Bewerten</h2><p>Zum Bewerten bitte mit deinem EngelCode-Konto anmelden.</p><div class="btnrow"><button class="btn primary" data-auth-open>Anmelden</button><button class="btn ghost" data-close>Später</button></div>`); return; }
  const mine = (REV[target]?.list || []).find((r) => r.uid === Auth.user.id) || {};
  S.revStars = mine.stars || 0;
  modal(`${intro}<h2>${esc(title)} bewerten</h2><div class="pick" data-pick>${[1, 2, 3, 4, 5].map((i) => `<button class="${S.revStars >= i ? 'on' : ''}" data-star="${i}" aria-label="${i} Sterne">★</button>`).join('')}</div><p class="picklbl" id="pickLbl">${['Wähle 1 bis 5 Sterne', 'Schlecht', 'Geht so', 'Okay', 'Gut', 'Super!'][S.revStars]}</p>
    <textarea class="in" id="revText" maxlength="500" rows="4" placeholder="Was gefällt dir, was könnte besser sein? (optional)">${esc(mine.text || '')}</textarea>
    <div class="btnrow"><button class="btn primary" data-revsend="${esc(target)}">Bewertung senden</button><button class="btn ghost" data-close>Abbrechen</button></div>`, 'review');
}
async function sendReview(target) {
  if (!S.revStars) return toast('Bitte Sterne vergeben.', 'error');
  let text = ($('#revText').value || '').trim().slice(0, 500); if (window.Filter) text = Filter.censor(text);
  try { await DB.put(`reviews/${target}/${Auth.user.id}`, { stars: S.revStars, text, name: Auth.user.name.slice(0, 20), t: SV }); }
  catch (e) { return toast(e.status === 401 ? 'Bewertungen sind gleich verfügbar – bitte später nochmal versuchen.' : e.message, 'error'); }
  closeModal(); toast('Danke für deine Bewertung!', 'ok'); await loadReviews(target, true); fillReviews(); fillRatings();
}
function thanksDialog(arch) {
  modal(`<div class="thanks"><div class="tk"><img src="/assets/mark.svg" alt=""><span>✓</span></div><h2>Danke für den Download!</h2>
    <p>Der EngelCode Hub (${arch} Bit) wird heruntergeladen. Starte danach die Setup-Datei aus deinem Download-Ordner.</p>
    <ol class="tsteps"><li>Setup öffnen – falls Windows warnt: „Weitere Informationen“ → „Trotzdem ausführen“.</li><li>Installieren und mit deinem EngelCode-Konto anmelden.</li><li>Spiele laden und loslegen – Updates kommen automatisch.</li></ol>
    <div class="tkrate"><b>Wie gefällt dir der EngelCode Hub?</b><div class="pick" data-pick>${[1, 2, 3, 4, 5].map((i) => `<button data-star="${i}" data-quick="launcher" aria-label="${i} Sterne">★</button>`).join('')}</div><small class="mut">Ein Klick auf die Sterne öffnet die Bewertung.</small><a class="btn ghost" style="margin-top:14px" href="${TP.url}" target="_blank" rel="noopener">Bewerte uns auf Trustpilot</a></div>
    <div class="btnrow" style="justify-content:center"><button class="btn primary" data-close>Alles klar</button></div></div>`, 'thanks');
}

// ---------- Router ----------
const ROUTES = [
  [/^\/$/, () => pageHome()], [/^\/angebote$/, () => pageDeals()], [/^\/spiele$/, () => pageGames()], [/^\/spiel\/([^/]+)$/, (m) => pageGame(decodeURIComponent(m[1]))],
  [/^\/neuigkeiten$/, () => pageNews(new URLSearchParams(location.search).get('f'))], [/^\/neuigkeiten\/(.+)$/, (m) => pageNewsItem(decodeURIComponent(m[1]))],
  [/^\/updates$/, () => pageUpdatesIndex()], [/^\/updates\/([^/]+)$/, (m) => pageUpdates(decodeURIComponent(m[1]))], [/^\/download$/, () => pageDownload()], [/^\/konto$/, () => pageAccountNew()], [/^\/community$/, () => pageSocial()], [/^\/newsletter$/, () => pageNewsletter()], [/^\/freunde$/, () => pageFriendsWeb()], [/^\/profil\/([^/]+)$/, (m) => pageProfileWeb(decodeURIComponent(m[1]))], [/^\/shield$/, () => pageShieldWeb()],
  [/^\/roadmap$/, () => pageRoadmap()], [/^\/aktion$/, () => pageAction()],
  [/^\/(ueber|support|regeln|jugendschutz|impressum|datenschutz|agb|widerruf)$/, (m) => { const h = ECPages.page('/' + m[1], Catalog.data), t = new URLSearchParams(location.search).get('thema'); return t && m[1] === 'support' ? h.replace(`<option value="${esc(t)}"`, '$& selected') : h; }],
  [/^\/studio(\/.*)?$/, () => (typeof pageStudio === 'function' ? pageStudio() : pageNotFound())],
];
let renderSeq = 0;
async function render(keepScroll, back = 0) {
  const seq = ++renderSeq; const path = location.pathname.replace(/\/+$/, '') || '/';
  applyLookWeb();
  let html = null; for (const [re, fn] of ROUTES) { const m = re.exec(path); if (m) { html = await fn(m); break; } }
  if (seq !== renderSeq) return;
  if (html == null) html = pageNotFound();
  if (path.startsWith('/studio')) i18n.load('i18n-studio'); const tt = ECPages.meta(path, Catalog.data).title; document.title = i18n.known(tt) ? i18n.tr(tt) : tt.replace(/^(.+?)(: Patch Notes)?( – EngelCode)$/, (_, x, y, z) => i18n.tr(x) + (y || '') + z); const can = document.querySelector('link[rel=canonical]'); if (can) can.href = ECPages.HOST + path;
  const v = view(); const y = window.scrollY;
  const swap = () => { v.innerHTML = `<div class="page ${path.startsWith('/studio') ? 'wide' : ''} ${keepScroll ? 'still' : ''}">${html}</div>`; jump(keepScroll ? y : back || 0); afterPage(); };
  if (!keepScroll && S.booted) await pageTransition(S.lastPath, path, swap); else swap();
  S.booted = true; if (path !== S.lastPath) S.revMore = false; S.lastPath = path;
  fillReviews(); fillRatings(); fillTrust(); softPlay($('.gstage video'));
  $('.more-nav > button')?.classList.toggle('on', ['/shield', '/angebote', '/download', '/support', '/ueber', '/freunde', '/roadmap'].includes(path));
  $$('#nav a[data-link]').forEach((a) => { const h = a.getAttribute('href'); a.classList.toggle('on', h === '/' ? path === '/' || path.startsWith('/spiel/') || path === '/angebote' : path.startsWith(h)); });
  if (typeof afterStudioRender === 'function' && path.startsWith('/studio')) afterStudioRender();
}
function go(url) { if (window.ECHub && !/^\/studio/.test(url)) return window.open('https://engelcodehub.de' + url, '_blank'); /* im Launcher bleibt hier nur das Studio */ if (url === location.pathname + location.search) return render(); MO.scroll[S.lastPath] = scrollY; history.pushState(null, '', url); render(); }
function headerHtml() {
  const u = Auth.user;
  $('#acct').innerHTML = u ? `<a class="me" href="/konto" data-link>${EAV.html(u.name, u.av, 'sm')}<span data-notr>${esc(u.name)}</span></a>${Auth.isOwner() ? '<a class="btn sm ghost" href="/studio" data-link>Studio</a>' : ''}`
    : `<a class="btn sm ghost" data-auth-open>${ICON.user}<span class="lbl">Anmelden</span></a>`;
  $('#langSel').value = i18n.lang;
}

// ---------- Ereignisse ----------
document.addEventListener('click', async (e) => {
  const a = e.target.closest('a[data-link]');
  if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey && a.target !== '_blank') { e.preventDefault(); closeModal(); $('#nav').classList.remove('open'); return go(a.getAttribute('href')); }
  if (e.target.closest('[data-rvback]')) { e.preventDefault(); const f = $('#revokeForm'); f.dataset.step = '1'; f.querySelector('.rv1').hidden = false; f.querySelector('.rv2').innerHTML = ''; f.querySelector('[type=submit]').textContent = 'Weiter'; return; }
  if (e.target.closest('[data-close]') || e.target.id === 'modal') return closeModal();
  if (e.target.closest('[data-auth-open]')) return loginModal();
  const am = e.target.closest('[data-auth-mode]'); if (am) { S.authMode = am.dataset.authMode; if ($('#modal').classList.contains('hidden')) return render(); return loginModal(am.dataset.authMode); }
  if (e.target.closest('[data-auth="google"]')) { const gb = e.target.closest('button'); if (gb.disabled) return; const ge = $('#aerr'); if (ge) ge.textContent = ''; gb.disabled = true; setTimeout(() => { gb.disabled = false; }, 2500); try { await Auth.google(true); afterLogin(); } catch (er) { const el = $('#aerr'); if (el) el.textContent = er.message; else toast(er.message, 'error'); } return; }
  const h = e.target.closest('[data-hero]'); if (h) { S.heroIdx = +h.dataset.hero; S.heroPause = Date.now(); return swapHero(); }
  const ga = e.target.closest('[data-gal]'); if (ga) return galleryGo(S.mediaIdx + +ga.dataset.gal, +ga.dataset.gal);
  const gd = e.target.closest('[data-gdot]'); if (gd) return galleryGo(+gd.dataset.gdot);
  const dl = e.target.closest('a[data-dl]');
  if (dl) { e.preventDefault(); const f = document.createElement('iframe'); f.style.display = 'none'; f.src = dl.href; document.body.appendChild(f); setTimeout(() => f.remove(), 60000); return thanksDialog(dl.dataset.dl); }
  const st = e.target.closest('[data-star]');
  if (st) { const n = +st.dataset.star; if (st.dataset.quick) { await loadReviews(st.dataset.quick); reviewDialog(st.dataset.quick); S.revStars = n; } else S.revStars = n; $$('[data-pick] button').forEach((b) => b.classList.toggle('on', +b.dataset.star <= S.revStars)); const l = $('#pickLbl'); if (l) l.textContent = i18n.tr(['Wähle 1 bis 5 Sterne', 'Schlecht', 'Geht so', 'Okay', 'Gut', 'Super!'][S.revStars]); return; }
  const rmv = e.target.closest('[data-rmvote]'); if (rmv) return voteRoadmap(rmv.dataset.rmvote, rmv);
  const rw = e.target.closest('[data-review]'); if (rw) return reviewDialog(rw.dataset.review);
  const rs = e.target.closest('[data-revsend]'); if (rs) return sendReview(rs.dataset.revsend);
  if (e.target.closest('[data-torev]')) { $('[data-rev]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (e.target.closest('[data-revmore]')) { S.revMore = true; return fillReviews(); }
  const rd = e.target.closest('[data-rvdel]'); if (rd && Auth.isOwner()) { if (!confirm('Diese Bewertung löschen?')) return; try { await DB.del(`reviews/${rd.dataset.rvdel}/${rd.dataset.u}`); toast('Gelöscht', 'ok'); await loadReviews(rd.dataset.rvdel, true); fillReviews(); fillRatings(); } catch (er) { toast(er.message, 'error'); } return; }
  if (e.target.closest('[data-age18]')) { store.set('age18', 1); return render(); }
  const b = e.target.closest('[data-buy]'); if (b) return buyDialog(b.dataset.buy, b.dataset.dlc);
  const bx = e.target.closest('[data-buyx]'); if (bx) return doBuy(bx.dataset.buyx);
  if (e.target.closest('#burger')) return $('#nav').classList.toggle('open');
  const ac = e.target.closest('[data-acc]');
  if (ac) {
    const k = ac.dataset.acc;
    if (k === 'logout') { Auth.logout(); return go('/'); }
    if (k === 'delete') return deleteDialog();
    if (k === 'redeem') { BUY.g = null; modal(`<h2>Spielschlüssel einlösen</h2><p class="mut">Gib deinen Code ein. Das Spiel ist danach sofort in deinem Launcher.</p><div class="coupon"><input class="in" id="keyIn" maxlength="40" placeholder="XXXXX-XXXXX-XXXXX" data-notr><button class="btn primary" data-buyx="redeem">Einlösen</button></div>`); return; }
    if (k === 'rename') { modal(`<h2>Spielernamen ändern</h2><p class="mut">Jeder Name gibt es nur einmal. Er gilt im Launcher, auf der Website und in allen Spielen.</p><form id="nameForm"><input class="in" name="n" maxlength="20" value="${esc(Auth.user.name)}" required><div class="aerr" id="nerr"></div><button class="btn primary block" type="submit">Speichern</button></form>`); return; }
    if (k === 'pw') { try { await Auth.reset(Auth.user.email); toast('E-Mail zum Ändern des Passworts verschickt.', 'ok'); } catch (er) { toast(er.message, 'error'); } return; }
  }
});
// ---------- Konto löschen ----------
function deleteDialog() {
  const g = Auth.user.google; if (g) Auth.prep().catch(() => {});
  modal(`<h2>Konto löschen</h2><p>Dein Profil, dein Spielername, deine Spielstände, Freunde und Bewertungen werden gelöscht. Du verlierst auch den Zugriff auf gekaufte Spiele. Das lässt sich nicht rückgängig machen.</p><p class="note">Rechnungen müssen wir gesetzlich aufbewahren.</p>
    <form id="delForm">${g ? '<p>Zur Sicherheit meldest du dich gleich noch einmal mit Google an.</p>' : '<label class="fl">Passwort zur Bestätigung<input class="in" name="pw" type="password" autocomplete="current-password" required></label>'}<label class="check"><input type="checkbox" required> <span>Ja, ich möchte mein Konto endgültig löschen.</span></label><div class="aerr" role="status"></div>
    <div class="btnrow"><button class="btn ghost danger" type="submit">Endgültig löschen</button><button class="btn primary" type="button" data-close>Abbrechen</button></div></form>`);
}
async function deleteAccount(pw) {
  const u = Auth.user; if (u.google) await Auth.google(); else await Auth.login(u.email, pw);
  if (!Auth.user || Auth.user.id !== u.id) throw new Error('Das war ein anderes Konto. Bitte melde dich mit dem Konto an, das du löschen möchtest.');
  const drop = (p) => DB.del(p).catch(() => {}); const friends = Object.keys((await DB.get(`friends/${u.id}`).catch(() => null)) || {});
  await Promise.all(friends.map((f) => drop(`friends/${f}/${u.id}`))); await Promise.all(['launcher', ...(Catalog.data.games || []).map((g) => g.id), ...(Catalog.data.roadmap || []).map((x) => 'rm-' + x.id)].map((t) => drop(`reviews/${t}/${u.id}`)));
  const nk = keyOf(u.name); if ((await DB.get(`names/${encodeURIComponent(nk)}`).catch(() => null)) === u.id) await drop(`names/${encodeURIComponent(nk)}`);
  await Promise.all(['saves', 'avatars', 'friends', 'invites', 'queue', 'codes/' + u.code].map((p) => drop(p.startsWith('codes/') ? p : `${p}/${u.id}`)));
  const token = await Auth.token(); await fetch('/api/account/forget', { method: 'POST', headers: { authorization: 'Bearer ' + token } }).catch(() => {});
  await drop(`private/${u.id}`); await drop(`players/${u.id}`); await post(`${IDT}delete?key=${CFG.apiKey}`, { idToken: token }); Auth.logout();
}
// ---------- Formulare: Support und Widerruf ----------
async function sendForm(form, path) {
  const err = form.querySelector('.aerr'), btn = form.querySelector('button[type=submit]'); err.textContent = ''; btn.disabled = true;
  try { const r = await fetch('/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Senden fehlgeschlagen. Bitte versuche es später noch einmal.'); return d; }
  catch (e) { err.textContent = e.message; btn.disabled = false; return null; }
}
document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (f.id === 'delForm') { e.preventDefault(); const err = f.querySelector('.aerr'), b = f.querySelector('[type=submit]'); b.disabled = true; try { await deleteAccount(new FormData(f).get('pw')); closeModal(); headerHtml(); go('/'); toast('Dein Konto wurde gelöscht.', 'ok'); } catch (er) { err.textContent = er.message; b.disabled = false; } return; }
  if (f.id === 'contactForm') { e.preventDefault(); if (await sendForm(f, 'contact')) f.innerHTML = '<h3>Danke, deine Nachricht ist da.</h3><p>Wir antworten dir per E-Mail.</p>'; return; }
  if (f.id === 'revokeForm') { // zweistufig: Angaben prüfen, dann bestätigen
    e.preventDefault();
    if (f.dataset.step === '1') { const v = Object.fromEntries(new FormData(f)); f.dataset.step = '2'; f.querySelector('.rv1').hidden = true; f.querySelector('.rv2').innerHTML = `<h3>Bitte prüfe deine Angaben</h3><div class="kv"><span>Name</span><b data-notr>${esc(v.name)}</b></div><div class="kv"><span>Kauf</span><b data-notr>${esc(v.contract)}</b></div><div class="kv"><span>E-Mail</span><b data-notr>${esc(v.email)}</b></div><p><a href="#" data-rvback>Angaben ändern</a></p>`; f.querySelector('[type=submit]').textContent = 'Widerruf bestätigen'; return; }
    const d = await sendForm(f, 'widerruf'); if (d) f.innerHTML = `<h3>Dein Widerruf ist eingegangen</h3><p>${d.mailed === false ? 'Die Bestätigung konnte nicht per E-Mail zugestellt werden. Bitte mache ein Bildschirmfoto von dieser Seite.' : 'Du bekommst gleich eine Eingangsbestätigung per E-Mail.'}</p><p class="note" data-notr>${esc(d.when || '')}</p>`; return;
  }
  if (e.target.id === 'authForm') {
    e.preventDefault(); const f = new FormData(e.target); const mode = e.target.dataset.mode; const err = $('#aerr'); const btn = e.target.querySelector('button[type=submit]'); err.textContent = '';
    try {
      btn.disabled = true;
      if (mode === 'reset') { await Auth.reset(f.get('email')); err.className = 'aerr ok'; err.textContent = 'E-Mail verschickt – schau in dein Postfach.'; return; }
      if (mode === 'register') { if (f.get('pw') !== f.get('pw2')) throw new Error('Die Passwörter stimmen nicht überein.'); KS.agree = { terms: ECPages.TERMS, news: f.get('news') === '1' }; await Auth.register(f.get('name'), f.get('email'), f.get('pw')); }
      else await Auth.login(f.get('email'), f.get('pw'));
      afterLogin();
    } catch (er) { KS.agree = null; err.className = 'aerr'; err.textContent = er.message; } finally { btn.disabled = false; }
  }
  if (e.target.id === 'nameForm') {
    e.preventDefault(); try { await Auth.setName(new FormData(e.target).get('n')); closeModal(); toast('Spielername gespeichert', 'ok'); render(); } catch (er) { $('#nerr').textContent = er.message; }
  }
});
async function afterLogin() {
  closeModal(); await loadLicenses(); toast(`Willkommen, ${Auth.user.name}!`, 'ok');
  if (Auth.user.needsName) { modal(`<h2>Wähle deinen Spielernamen</h2><p class="mut">So sehen dich andere Spieler. Jeder Name gibt es nur einmal.</p><form id="nameForm"><input class="in" name="n" maxlength="20" required><div class="aerr" id="nerr"></div><button class="btn primary block" type="submit">Speichern</button></form>`); }
  render(true);
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
document.addEventListener('auth', () => { headerHtml(); fillReviews(); });
window.addEventListener('popstate', () => { MO.scroll[S.lastPath] = scrollY; render(false, MO.scroll[location.pathname.replace(/\/+$/, '') || '/'] || 0); });

// ---------- Trustpilot: ohne Erlaubnis nur ein einfacher Link, das Widget lädt erst nach Zustimmung ----------
const TP = { url: 'https://de.trustpilot.com/review/engelcodehub.de', js: 'https://widget.trustpilot.com/bootstrap/v5/tp.widget.bootstrap.min.js', load: null };
const tpBand = () => `<section class="tpband"><div><h2>Wie gefällt dir EngelCode?</h2><p>Sag uns ehrlich deine Meinung. Lob und Kritik helfen uns gleich viel.</p></div><div id="tpbox"></div></section>`;
function fillTrust() {
  const here = location.pathname; if (!$('#tpbox') && /^\/(spiel\/|ueber$)/.test(here)) $('#view > .page')?.insertAdjacentHTML('beforeend', tpBand());
  const box = $('#tpbox'); if (!box) return; const link = () => { box.innerHTML = `<a class="btn primary lg" href="${TP.url}" target="_blank" rel="noopener">Bewerte uns auf Trustpilot</a>`; }; if (!CK.ok('tp')) return link();
  const loc3 = { de: 'de-DE', en: 'en-GB', ru: 'ru-RU' }[i18n.lang] || 'de-DE';
  box.innerHTML = `<div class="trustpilot-widget" data-locale="${loc3}" data-template-id="56278e9abfbbba0bdcd568bc" data-businessunit-id="6b3503a43c97e107cd1acfa9" data-style-height="52px" data-style-width="100%"><a href="${TP.url}" target="_blank" rel="noopener">Trustpilot</a></div>`;
  TP.load ||= new Promise((ok, no) => { if (window.Trustpilot) return ok(); const x = document.createElement('script'); x.src = TP.js; x.async = true; x.onload = ok; x.onerror = no; document.head.append(x); });
  TP.load.then(() => { const w = box.querySelector('.trustpilot-widget'); if (w && w.isConnected && !w.querySelector('iframe')) window.Trustpilot.loadFromElement(w, true); }).catch(() => { TP.load = null; link(); });
}

// ---------- Cookie-Fenster: echte Auswahl, wirkt sofort und ist über den Footer jederzeit änderbar ----------
const CK = { get: () => store.get('consent'), ok: (k) => !!(store.get('consent') || {})[k] };
const CKS = [['need', 'Notwendig', 'Anmeldung, Sprache, Altersbestätigung und diese Auswahl. Ohne sie funktioniert die Website nicht.'], ['media', 'Videos', 'Trailer starten automatisch. Sie kommen von GitHub, dabei wird deine IP-Adresse übertragen.'], ['comfort', 'Komfort', 'Merkt sich die Lautstärke der Trailer in deinem Browser.'], ['tp', 'Trustpilot', 'Zeigt den Bewertungsknopf direkt von Trustpilot. Dabei bekommt Trustpilot deine IP-Adresse und kann Cookies setzen.']];
function cookieWindow(detail = false) {
  $('#cknote')?.remove(); const c = CK.get() || {}; const n = document.createElement('div'); n.id = 'cknote'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-label', 'Cookies');
  n.innerHTML = `<div class="ckhead"><img src="/assets/mark.svg" alt=""><div><h3>Deine Privatsphäre</h3><p>Wir nutzen Cookies und ähnlichen Speicher. Notwendiges ist immer an, den Rest entscheidest du. Von uns keine Werbung, kein Tracking. <a href="/datenschutz" data-link>Datenschutz</a></p></div></div>
    ${detail ? `<div class="ckopts">${CKS.map(([k, t, d]) => `<label><span><b>${t}</b><small>${d}</small></span><input type="checkbox" class="cksw" data-ck="${k}" ${k === 'need' || c[k] ? 'checked' : ''} ${k === 'need' ? 'disabled' : ''}></label>`).join('')}</div>` : ''}
    <div class="ckbtns">${detail ? '<button class="btn ghost" data-ckb="save">Auswahl speichern</button>' : '<button class="btn ghost" data-ckb="more">Einstellungen</button>'}<button class="btn primary" data-ckb="none">Nur notwendige</button><button class="btn primary" data-ckb="all">Alle akzeptieren</button></div>`;
  document.body.append(n);
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-cookies]')) { e.preventDefault(); return cookieWindow(true); }
  const mb = e.target.closest('.more-nav > button'); const mo = $('.more-nav'); if (mb) { const on = mo.classList.toggle('open'); return mb.setAttribute('aria-expanded', on); } if (mo && mo.classList.contains('open')) { mo.classList.remove('open'); mo.querySelector('button').setAttribute('aria-expanded', 'false'); }
  const b = e.target.closest('[data-ckb]'); if (!b) return; const k = b.dataset.ckb; if (k === 'more') return cookieWindow(true);
  const v = { need: true, t: Date.now() }; for (const [id] of CKS.slice(1)) v[id] = k === 'all' || (k === 'save' && $(`[data-ck=${id}]`).checked);
  store.set('consent', v); if (!v.comfort) for (const x of ['vol2', 'mute', 'vol']) store.set(x, null); $('#cknote').classList.add('out'); setTimeout(() => $('#cknote')?.remove(), 280); fillTrust(); if (v.media) softPlay($('.gstage video')); else $$('.gstage video').forEach((x) => { x.pause(); x._soft = 0; });
});

// ---------- Start ----------
(async () => {
  const lang = store.get('lang') || i18n.guess(); i18n.set(lang); i18n.apply();
  $('#langSel').innerHTML = Object.entries(i18n.LANGS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('#langSel').onchange = (e) => { store.set('lang', e.target.value); location.reload(); };
  headerHtml();
  const cached = store.get('catalog'); if (cached) { Catalog.data = cached; render(); }
  await Catalog.load(); let gback = null, gerr = ''; try { gback = await Auth.googleBack(); } catch (e) { gerr = e.message; } if (!gback) await Auth.restore(); await loadLicenses(); headerHtml(); render(!!cached); if (gback) afterLogin(); else if (gerr) toast(gerr, 'error');
  if (!CK.get() && !window.ECHub) cookieWindow();
  $('#year').textContent = new Date().getFullYear();
  const heroTick = () => { if (location.pathname === '/' && !document.hidden && $('.hero') && Date.now() - (S.heroPause || 0) > 20000) { S.heroIdx++; swapHero(); } S.heroTimer = setTimeout(heroTick, heroSecs() * 1000); };
  S.heroTimer = setTimeout(heroTick, heroSecs() * 1000);
  // Änderungen aus dem Studio erscheinen ohne Neuladen
  // Katalog aktuell halten: alle 2 Minuten und sofort, wenn man zur Seite zurückkehrt (GitHub-Abfrage ist 60 s zwischengespeichert)
  const refreshCatalog = async () => { if (document.hidden || location.pathname.startsWith('/studio')) return; const sha = await Catalog.latestSha().catch(() => null); if (sha && sha !== Catalog.sha) { await Catalog.load(sha); if (!$('#modal').classList.contains('hidden')) return; render(true); } };
  setInterval(refreshCatalog, 2 * 60 * 1000);
  document.addEventListener('visibilitychange', refreshCatalog); window.addEventListener('focus', refreshCatalog);
})();
// ---------- Angemeldet bleiben: Haken beim Anmelden und Schalter unter „Mein Konto“ ----------
document.addEventListener('change', (e) => { if (e.target.name !== 'stay' && !('stay' in (e.target.dataset || {}))) return; RT.stay = e.target.checked; if (Auth.user) toast(e.target.checked ? 'Du bleibst angemeldet.' : 'Du wirst abgemeldet, sobald du den Tab schließt.', 'ok'); });
