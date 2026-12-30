// EngelCode – Festtags-Modus (Winter oder Silvester). Der Owner schaltet ihn im Studio: Katalog-Feld "season". Gleiche Datei in Launcher und Website.
(() => {
  'use strict';
  let kind = '', cv = null, cx = null, raf = 0, parts = [], last = 0, next = 0, W = 0, H = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); // Eigene Wahl (Knopf unten rechts) geht vor. Ohne Wahl gilt die Einstellung von Windows bzw. des Launchers.
  const pick = () => { try { return localStorage.getItem('ec_schnee'); } catch { return null; } };
  const quiet = () => { const p = pick(); return p ? p === 'aus' : calm.matches || /\b(reduce|noanim)\b/.test(document.body.className); };
  let btn = null; function button() {
    if (!kind) { btn && btn.remove(); btn = null; return; }
    if (!btn) { btn = document.createElement('button'); btn.id = 'festbtn'; btn.type = 'button'; btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M3.2 10.6l3.4-.9-.9-3.4M20.8 13.4l-3.4.9.9 3.4M5.7 17.7l.9-3.4-3.4-.9M18.3 6.3l-.9 3.4 3.4.9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'; btn.onclick = () => { try { localStorage.setItem('ec_schnee', quiet() ? 'an' : 'aus'); } catch {} const k = kind; kind = '-'; window.setSeason(k); }; document.body.append(btn); }
    const on = !quiet(); btn.classList.toggle('on', on); btn.title = on ? 'Effekt ausschalten' : 'Effekt einschalten'; btn.setAttribute('aria-label', btn.title); btn.setAttribute('aria-pressed', on);
  }
  const R = (a, b) => a + Math.random() * (b - a); const COL = ['#ffd166', '#ff5d5d', '#7cc6ff', '#b794ff', '#7ef0b0', '#ffffff'];
  function size() { if (!cv) return; const d = Math.min(1.5, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); }
  function flake(top) { return { x: R(0, W), y: top ? -8 : R(0, H), r: R(1.2, 3.8), v: R(20, 58), w: R(0, 6.3), a: R(0.35, 0.95), star: Math.random() < 0.28 }; }
  function burst() { const x = R(W * 0.12, W * 0.88), y = R(H * 0.1, H * 0.42), c = COL[Math.random() * COL.length | 0], n = 46; for (let i = 0; i < n; i++) { const a = i / n * 6.283, s = R(60, 150); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 1, c }); } }
  function draw(now) {
    raf = requestAnimationFrame(draw); if (document.hidden) { last = now; return; } if (now - last < 30) return; const dt = Math.min(0.06, (now - last) / 1000); last = now; cx.clearRect(0, 0, W, H);
    if (kind === 'winter') { cx.fillStyle = '#fff'; for (const p of parts) { p.y += p.v * dt; p.w += dt; p.x += Math.sin(p.w) * 10 * dt; if (p.y > H + 6) Object.assign(p, flake(true)); cx.globalAlpha = p.a; if (p.star) { cx.strokeStyle = '#fff'; cx.lineWidth = 1; cx.beginPath(); for (let i = 0; i < 6; i++) { const g = p.w * 0.35 + i * 1.047, c = Math.cos(g), q = Math.sin(g), l = p.r * 3; cx.moveTo(p.x, p.y); cx.lineTo(p.x + c * l, p.y + q * l); for (const e of [-0.6, 0.6]) { cx.moveTo(p.x + c * l * 0.6, p.y + q * l * 0.6); cx.lineTo(p.x + c * l * 0.6 + Math.cos(g + e) * l * 0.35, p.y + q * l * 0.6 + Math.sin(g + e) * l * 0.35); } } cx.stroke(); } else { cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.283); cx.fill(); } } }
    else { if (now > next) { burst(); next = now + R(1400, 3600); } parts = parts.filter((p) => (p.t -= dt * 0.7) > 0); for (const p of parts) { p.vy += 70 * dt; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; cx.globalAlpha = p.t * 0.75; cx.fillStyle = p.c; cx.beginPath(); cx.arc(p.x, p.y, 1.7, 0, 6.283); cx.fill(); } }
    cx.globalAlpha = 1;
  }
  window.setSeason = (k) => {
    k = ['winter', 'silvester'].includes(k) ? k : ''; const run = k && !quiet(); if (k === kind && !!raf === !!run) return; kind = k; button(); cancelAnimationFrame(raf); raf = 0; parts = [];
    document.body.classList.toggle('s-winter', k === 'winter'); document.body.classList.toggle('s-silvester', k === 'silvester'); if (!run) { if (cv) cv.remove(); cv = null; return; }
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'fest'; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv); cx = cv.getContext('2d'); size(); } if (k === 'winter') parts = Array.from({ length: Math.min(170, W / 9 | 0) }, () => flake(false)); last = performance.now(); next = 0; raf = requestAnimationFrame(draw);
  };
  addEventListener('resize', size);
})();
