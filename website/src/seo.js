// EngelCode – Auslieferung der Website: Weiterleitungen, Titel je Seite, Text für Suchmaschinen, Sitemap, robots.txt, echte 404
import '../public/js/pages.js';
const P = globalThis.ECPages; const { esc, strip, HOST } = P;
const RAW = 'https://raw.githubusercontent.com/engel-codings/engelcode-store/main/catalog.json';
const OLD = 'engelcode.hofmannmaxhofmann.workers.dev';
let CAT = null, CAT_T = 0;
export async function catalog() {
  if (CAT && Date.now() - CAT_T < 60e3) return CAT;
  try { const r = await fetch(RAW, { cf: { cacheTtl: 60, cacheEverything: true }, signal: AbortSignal.timeout(4000) }); if (r.ok) { CAT = await r.json(); CAT_T = Date.now(); } } catch {}
  return CAT || { games: [] };
}
const go = (to) => new Response(null, { status: 301, headers: { location: to, 'cache-control': 'public, max-age=3600' } });
const li = (l) => `<ul>${l.join('')}</ul>`;
const hist = (g, n) => (g.history || []).filter((h) => h && h.version).slice(0, n).map((h) => `<h3>Version ${esc(h.version)}</h3><p>${esc(strip(h.changelog, 900))}</p>`).join('');
const card = (g) => `<li><a href="/spiel/${encodeURIComponent(g.id)}">${esc(g.title)}</a> – ${esc(g.tagline || '')}</li>`;
/** Schlichte Fassung der Seite. Der Browser ersetzt sie gleich danach durch die volle Ansicht mit demselben Inhalt. */
function body(path, c, m) {
  const fixed = P.page(path, c); if (fixed) return fixed; const list = P.visible(c);
  if (path === '/') return `<div class="ph"><h1>EngelCode: PC-Spiele und EngelCode Hub</h1></div>${li(list.map(card))}${P.homeText(c)}`;
  if (m.game) { const g = m.game; return `<div class="ph"><h1>${esc(g.title)}</h1></div>${g.cover ? `<img src="${esc(g.cover)}" alt="${esc(g.title)}" width="300">` : ''}<p class="lead">${esc(g.tagline || '')}</p><p>${P.ageText(g)}${g.ageWhy ? ' · ' + esc(g.ageWhy) : ''} · ${esc(g.genre || '')} · ${P.paid(g) ? 'Kaufspiel' : 'Kostenlos'}</p>${String(g.description || '').split(/\n+/).map((x) => `<p>${esc(strip(x, 5000))}</p>`).join('')}<p><a href="/download">EngelCode Hub herunterladen</a></p>`; }
  if (m.hist) return `<div class="ph"><h1>${esc(m.hist.title)} – Patch Notes</h1></div>${hist(m.hist, 12)}`;
  if (path === '/updates/launcher') return `<div class="ph"><h1>EngelCode Hub – Patch Notes</h1></div>${(c.launcherHistory || []).slice(0, 12).map((h) => `<h3>Version ${esc(h.version)}</h3><p>${esc(strip(h.notes, 900))}</p>`).join('')}`;
  if (path === '/neuigkeiten') { const all = [...list.flatMap((g) => (g.history || []).slice(0, 3).map((h) => ({ d: h.date, t: `${g.title} ${h.version}`, x: h.changelog }))), ...(c.launcherHistory || []).slice(0, 3).map((h) => ({ d: h.date, t: `EngelCode Hub ${h.version}`, x: h.notes }))].filter((x) => x.x).sort((a, b) => String(b.d || '').localeCompare(String(a.d || ''))).slice(0, 8);
    return `<div class="ph"><h1>Neuigkeiten &amp; Updates</h1></div><p>${esc(m.desc)}</p>${all.map((x) => `<h2>${esc(x.t)}</h2><p>${esc(strip(x.x, 700))}</p>`).join('')}`; }
  if (path === '/community') return `<div class="ph"><h1>Community: Chat und Spieler</h1></div><p>${esc(m.desc)}</p><h2>Community-Chat</h2><p>Im Chat schreiben alle Spieler miteinander, egal ob sie gerade im Launcher oder auf der Website sind. Zum Schreiben brauchst du ein kostenloses EngelCode-Konto.</p><h2>Spieler und Profile</h2><p>Wer sein Profil auf öffentlich stellt, erscheint in der Spielerliste mit Bild oder Avatar, Lieblingsspiel und einem kurzen Text über sich. Ein privates Profil zeigt nur Name und Bild.</p><h2>Freunde finden</h2><p>Freunde fügst du über den Namen oder den Freundescode hinzu. Danach siehst du, wer online ist und was gerade gespielt wird.</p><h2>Bitte freundlich bleiben</h2><p>Beleidigungen und Spam sind verboten. Die genauen Regeln stehen in den <a href="/regeln">Community-Regeln</a>.</p>`;
  if (path === '/updates' || path === '/neuigkeiten') return `<div class="ph"><h1>${path === '/updates' ? 'Patch Notes' : 'Neuigkeiten &amp; Updates'}</h1></div><p>${esc(m.desc)}</p>${li(list.map((g) => `<li><a href="/updates/${encodeURIComponent(g.id)}">${esc(g.title)}</a></li>`))}`;
  if (path === '/download') { const L = c.launcher || {}, d = L.downloads || {}; return `<div class="ph"><h1>EngelCode Hub herunterladen</h1></div><p>Der EngelCode Hub, kurz Engel Hub, ist der kostenlose Launcher für alle PC-Spiele von EngelCode. Er installiert Spiele, hält sie automatisch aktuell und verbindet dich mit Freunden, Chat und Cloud-Spielständen.</p><p>Aktuelle Version: ${esc(L.version)} für Windows 10 und 11.</p>${d.x64 ? `<p><a href="${esc(d.x64)}">Download für 64 Bit</a></p>` : ''}${d.ia32 ? `<p><a href="${esc(d.ia32)}">Download für 32 Bit</a></p>` : ''}<h2>So geht es</h2><ol><li>Setup herunterladen.</li><li>Setup starten und den Schritten folgen.</li><li>Mit deinem EngelCode-Konto anmelden, Spiel installieren und loslegen.</li></ol><h2>Systemanforderungen</h2><p>Windows 10 oder 11, etwa 300 MB Speicherplatz plus Spiele, Internet für Anmeldung und Updates.</p>`; }
  if (path === '/shield') return `<div class="ph"><h1>EngelCode Shield</h1></div><p>EngelCode Shield schützt die Spiele im EngelCode Hub vor Cheats. Es ist fest eingebaut und startet mit jedem Spiel von selbst.</p><h2>Was Shield prüft</h2><ul><li>ob die Spieldateien unverändert sind</li><li>ob bekannte Cheat-Programme oder Trainer laufen</li><li>ob beim Spielen Werte oder Tempo verändert werden</li></ul><p>Shield braucht keinen Treiber, läuft nur mit dem Launcher und liest keine privaten Dateien. Über Sperren entscheidet immer ein Mensch.</p>`;
  if (m.status === 404) return '<div class="empty big"><h1 class="display">404</h1><h3>Diese Seite gibt es nicht.</h3><a class="btn primary" href="/">Zum Store</a></div>';
  return m.index === false ? '' : `<div class="ph"><h1>${esc(m.title.replace(/ – EngelCode$/, ''))}</h1></div><p>${esc(m.desc)}</p>`;
}
function ld(path, c, m) {
  const org = { '@type': 'Organization', '@id': HOST + '/#org', name: 'EngelCode', alternateName: ['Engel Code', 'EngelCode Hub'], url: HOST + '/', logo: HOST + '/assets/icon-512.png', email: P.legal(c).email };
  if (path === '/') return [org, { '@type': 'WebSite', name: 'EngelCode', alternateName: ['EngelCode Hub', 'EngelHub', 'Engel Hub', 'EngelCodeHub', 'Engel Code', 'engelcodehub.de'], url: HOST + '/', inLanguage: 'de', publisher: { '@id': HOST + '/#org' } }];
  if (m.game) { const g = m.game; return [{ '@type': 'VideoGame', name: g.title, description: m.desc, url: `${HOST}/spiel/${encodeURIComponent(g.id)}`, image: [g.hero, g.cover].filter(Boolean), genre: g.genre, gamePlatform: 'PC', operatingSystem: 'Windows 10, Windows 11', applicationCategory: 'Game', inLanguage: g.languages, publisher: org, author: { '@type': 'Organization', name: g.developer || 'EngelCode' }, ...(g.version ? { softwareVersion: g.version } : {}), ...(g.releaseDate && g.status !== 'comingsoon' ? { datePublished: g.releaseDate } : {}), ...(+g.age ? { typicalAgeRange: `${+g.age}-` } : {}), ...(!P.paid(g) && g.status !== 'comingsoon' ? { offers: { '@type': 'Offer', price: 0, priceCurrency: 'EUR' } } : {}) }]; }
  if (path === '/download') return [{ '@type': 'SoftwareApplication', name: 'EngelCode Hub', alternateName: ['EngelHub', 'Engel Hub', 'EngelCodeHub'], operatingSystem: 'Windows 10, Windows 11', applicationCategory: 'GameApplication', softwareVersion: c.launcher?.version, url: HOST + '/download', offers: { '@type': 'Offer', price: 0, priceCurrency: 'EUR' }, publisher: org }];
  if (path === '/support') return [{ '@type': 'FAQPage', mainEntity: P.FAQ.map(([q, t]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: t } })) }];
  return null;
}
function sitemap(c) {
  const day = (d) => { const t = new Date(d || NaN); return isNaN(t) ? '' : `<lastmod>${t.toISOString().slice(0, 10)}</lastmod>`; }; const u = (p, d) => `<url><loc>${HOST}${p}</loc>${day(d)}</url>`; const g = P.visible(c);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[u('/', c.updated), ...g.map((x) => u('/spiel/' + encodeURIComponent(x.id), x.updated)), ...g.filter((x) => (x.history || []).length).map((x) => u('/updates/' + encodeURIComponent(x.id), x.updated)), u('/download', c.launcher?.date), ...Object.keys(P.FIXED).filter((p) => p !== '/download' && p !== '/angebote').map((p) => u(p)), ...Object.keys(P.PAGES).map((p) => u(p))].join('\n')}\n</urlset>\n`;
}
export async function site(req, env) {
  const url = new URL(req.url); const h = url.hostname;
  if (h === OLD || h === 'www.engelcodehub.de' || (h === 'engelcodehub.de' && url.protocol === 'http:')) return go(HOST + url.pathname + url.search);
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Nicht erlaubt', { status: 405, headers: { allow: 'GET, HEAD' } });
  const text = (b, t) => new Response(b, { headers: { 'content-type': t + '; charset=utf-8', 'cache-control': 'public, max-age=600' } });
  if (url.pathname === '/robots.txt') return text(`User-agent: *\nDisallow: /api/\n\nSitemap: ${HOST}/sitemap.xml\n`, 'text/plain');
  if (url.pathname === '/sitemap.xml') return text(sitemap(await catalog()), 'application/xml');
  if (/\.[a-z0-9]{2,12}$/i.test(url.pathname)) { const r = await env.ASSETS.fetch(req); if (!(r.headers.get('content-type') || '').includes('text/html')) return r; return new Response('Nicht gefunden', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } }); }
  const path = url.pathname.replace(/\/+$/, '') || '/'; if (path !== url.pathname) return go(url.origin + path + url.search);
  const [page, c] = await Promise.all([env.ASSETS.fetch(new Request(url.origin + '/')), catalog()]); const m = P.meta(path, c);
  const can = HOST + (path === '/' ? '/' : path); const img = m.img || HOST + '/assets/og.jpg'; const data = m.status ? null : ld(path, c, m); const noindex = m.status === 404 || m.index === false;
  const head = `<link rel="canonical" href="${esc(can)}">${noindex ? '<meta name="robots" content="noindex">' : ''}
  <meta property="og:type" content="website"><meta property="og:site_name" content="EngelCode"><meta property="og:locale" content="de_DE"><meta property="og:url" content="${esc(can)}">
  <meta property="og:title" content="${esc(m.title)}"><meta property="og:description" content="${esc(m.desc)}"><meta property="og:image" content="${esc(img)}"><meta name="twitter:card" content="summary_large_image">
  ${data ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': data }).replace(/</g, '\\u003c')}</script>` : ''}`;
  const html = body(path, c, m); let rw = new HTMLRewriter().on('title', { element: (e) => { e.setInnerContent(m.title); } }).on('meta[name="description"]', { element: (e) => { m.desc ? e.setAttribute('content', m.desc) : e.remove(); } }).on('head', { element: (e) => { e.append(head, { html: true }); } });
  if (html) rw = rw.on('main#view', { element: (e) => { e.setInnerContent(`<div class="page still pre">${html}</div>`, { html: true }); } });
  const out = rw.transform(page); const hd = new Headers(out.headers); hd.set('cache-control', 'public, max-age=0, must-revalidate'); hd.delete('etag'); if (noindex) hd.set('x-robots-tag', 'noindex');
  return new Response(out.body, { status: m.status || 200, headers: hd });
}
