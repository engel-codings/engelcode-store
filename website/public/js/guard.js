if (window.ECHub) document.documentElement.classList.add('inhub'); // Studio im Launcher
// Bilder, Logos und Videos nicht einfach speichern, kopieren oder herausziehen lassen (Launcher und Website, gleiche Datei; der Launcher hat ein eigenes Rechtsklick-Menü ohne Speichern)
(() => {
  const MEDIA = 'img, video, picture, canvas, svg'; const typing = (t) => t && t.closest && t.closest('input, textarea, [contenteditable]');
  const overMedia = (e) => { if (e.target.closest?.(MEDIA)) return true; return document.elementsFromPoint(e.clientX, e.clientY).some((x) => x !== document.body && x !== document.documentElement && (x.matches(MEDIA) || /url\(/.test(getComputedStyle(x).backgroundImage))); };
  const lock = (v) => { v.setAttribute('controlslist', 'nodownload noremoteplayback'); v.disablePictureInPicture = true; v.disableRemotePlayback = true; };
  if (!window.ec) document.addEventListener('contextmenu', (e) => { if (!typing(e.target) && overMedia(e)) e.preventDefault(); }, true);
  document.addEventListener('dragstart', (e) => { const t = e.target.nodeType === 1 ? e.target : e.target.parentElement; if (t && (t.matches(MEDIA) || t.querySelector?.(MEDIA))) e.preventDefault(); }, true);
  document.addEventListener('copy', (e) => { if (typing(e.target)) return; const s = getSelection(); if (!s || !s.rangeCount) return; const f = s.getRangeAt(0).cloneContents(); if (f.querySelector(MEDIA)) { e.preventDefault(); e.clipboardData.setData('text/plain', s.toString()); } }, true);
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') e.preventDefault(); }, true);
  document.querySelectorAll('video').forEach(lock);
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches('video')) lock(n); else n.querySelectorAll?.('video').forEach(lock); } }).observe(document.documentElement, { childList: true, subtree: true });
  const st = document.createElement('style'); st.textContent = 'img, video, svg, canvas { -webkit-user-drag: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }'; document.head.append(st);
})();
