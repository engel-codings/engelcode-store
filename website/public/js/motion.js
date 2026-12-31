// EngelCode-Website – Bewegung: Richtungs-Übergänge, Cover wächst zur Spielseite, Karten neigen sich, Kopfzeile über dem Bild
'use strict';
const MO = { scroll: {}, el: null, calm: matchMedia('(prefers-reduced-motion: reduce)') };
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const BRAND = '<svg class="brandmark" viewBox="40 80 432 330" aria-hidden="true"><ellipse class="halo" cx="256" cy="128" rx="96" ry="26" pathLength="100"/><path class="wing l" d="M232 206 C 176 186, 104 196, 64 246 C 112 240, 146 248, 168 262 C 126 268, 96 288, 82 320 C 124 302, 162 304, 190 318 C 158 334, 142 358, 140 388 C 176 360, 208 346, 232 342 Z"/><path class="wing r" d="M280 206 C 336 186, 408 196, 448 246 C 400 240, 366 248, 344 262 C 386 268, 416 288, 430 320 C 388 302, 350 304, 322 318 C 354 334, 370 358, 372 388 C 336 360, 304 346, 280 342 Z"/><rect x="244" y="206" width="24" height="136" rx="12"/></svg>';

const NAVPOS = ['/', '/spiele', '/angebote', '/spiel', '/neuigkeiten', '/updates', '/roadmap', '/shield', '/download', '/konto', '/studio'];
const posOf = (p) => { let b = 0; NAVPOS.forEach((x, i) => { if (x !== '/' && p.startsWith(x)) b = i; }); return b; };
function vtKind(from, to) { if (!from || from === to) return 'fade'; if (/^\/spiel\//.test(to)) return 'in'; if (/^\/spiel\//.test(from) && posOf(to) < 2) return 'out'; const a = posOf(from), b = posOf(to); return a === b ? 'fade' : b > a ? 'next' : 'prev'; }

/** Seitenwechsel mit Übergang. swap() tauscht den Inhalt aus. */
async function pageTransition(from, to, swap) {
  if (!document.startViewTransition || MO.calm.matches || document.hidden) return swap();
  const kind = vtKind(from, to); const root = document.documentElement; root.dataset.vt = kind; let a = null, b = null; const id = (/^\/spiel\/([^/]+)/.exec(kind === 'in' ? to : from) || [])[1];
  const vis = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width ? el : null; };
  const name = (el) => { if (el) el.style.viewTransitionName = 'gcover'; return el; };
  const card = () => vis([...document.querySelectorAll('.gcard')].find((c) => c.getAttribute('href') === `/spiel/${id}` && vis(c))?.querySelector('.cov'));
  if (kind === 'in') a = name(vis(MO.el) || card()); else if (kind === 'out') a = name(vis(document.querySelector('.gp-bg')));
  MO.el = null;
  const t = document.startViewTransition(() => { if (a) a.style.viewTransitionName = ''; swap(); if (a) b = name(kind === 'in' ? document.querySelector('.gp-bg') : card()); });
  t.ready.catch(() => {}); t.finished.catch(() => {}).finally(() => { if (b) b.style.viewTransitionName = ''; if (root.dataset.vt === kind) delete root.dataset.vt; });
  await t.updateCallbackDone.catch(() => {});
}
const jump = (y) => window.scrollTo({ top: y, left: 0, behavior: 'instant' });
document.addEventListener('click', (e) => { const c = e.target.closest('a[href^="/spiel/"]'); MO.el = c ? c.querySelector('.cov') || (c.closest('.hero') && c.closest('.hero').querySelector('.hpic')) : null; }, true);

// Kopfzeile
let topRaf = 0; const topState = () => { topRaf = 0; document.body.classList.toggle('scrolled', scrollY > 30); };
addEventListener('scroll', () => { if (!topRaf) topRaf = requestAnimationFrame(topState); }, { passive: true });
/** Licht: Das Bild des gezeigten Spiels färbt weich den Hintergrund */
let ambU = ''; function ambient() { const i = document.querySelector('.hpic img, .gp-bg img, .aimg, .nimg img, .gcard img'), u = i ? i.currentSrc || i.src : ''; if (!u || u === ambU) return; ambU = u; let b = document.getElementById('amb'); if (!b) { b = document.createElement('div'); b.id = 'amb'; b.setAttribute('aria-hidden', 'true'); document.body.prepend(b); } const n = document.createElement('i'); n.style.backgroundImage = `url("${String(typeof th === 'function' ? th(u) : u).replace(/"/g, '%22')}")`; b.append(n); requestAnimationFrame(() => requestAnimationFrame(() => { n.classList.add('on'); for (const o of [...b.children]) if (o !== n) { o.classList.remove('on'); setTimeout(() => o.remove(), 1500); } })); }
function afterPage() { ambient(); document.body.classList.toggle('over', !!document.querySelector('.hero, .gp-bg')); topState(); const live = typeof shieldLive === 'function' && shieldLive(); document.querySelectorAll('#nav a[href="/shield"], #foot a[href="/shield"]').forEach((a) => { a.hidden = !live; }); }

// Karten
(() => {
  let raf = 0, cur = null, p = null; const reset = () => { if (cur) for (const k of ['--rx', '--ry', '--mx', '--my']) cur.style.removeProperty(k); cur = null; };
  document.addEventListener('pointermove', (e) => {
    const card = e.target.closest && e.target.closest('.gcard'); const cov = card && card.querySelector('.cov'); if (cur && cur !== cov) reset();
    if (!cov || e.pointerType !== 'mouse' || MO.calm.matches) return; cur = cov; p = e; if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; if (!cur) return; const r = cur.parentElement.getBoundingClientRect(); const x = Math.min(1, Math.max(0, (p.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (p.clientY - r.top) / cur.offsetHeight)); cur.style.setProperty('--rx', (x - .5).toFixed(3)); cur.style.setProperty('--ry', (y - .5).toFixed(3)); cur.style.setProperty('--mx', x * 100 + '%'); cur.style.setProperty('--my', y * 100 + '%'); });
  }, { passive: true });
})();
