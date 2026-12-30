// EngelCode – Avatare: Buchstabe oder eins von 16 Zeichen, dazu eine Farbe. Gleiche Datei in Launcher und Website (keine hochgeladenen Bilder).
(() => {
  'use strict';
  const P = [
    ['Flamme', 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 1.500-4.500 2.500-6 .5 1.500 1.200 2.200 2 2.500C10.500 7.500 11 4.500 12 2z'], ['Stern', 'M12 2.500l2.900 6 6.600.9-4.800 4.600 1.200 6.500L12 17.400l-5.900 3.100 1.200-6.500L2.500 9.400l6.600-.9z'],
    ['Blitz', 'M13.500 2L5 13.500h5.500L9.500 22 19 9.800h-6z'], ['Mond', 'M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z'], ['Herz', 'M12 20.500C5 15.500 3 12 3 8.700A4.700 4.700 0 0 1 12 6.800a4.700 4.700 0 0 1 9 1.900c0 3.300-2 6.800-9 11.800z'],
    ['Krone', 'M3 7.500l4.500 4L12 4.500l4.500 7 4.500-4L19 18H5zM5 19.500h14V21H5z'], ['Geist', 'M12 3a7 7 0 0 0-7 7v11l2.400-2 2.300 2 2.300-2 2.300 2 2.300-2L19 21V10a7 7 0 0 0-7-7zM9.500 9a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3zm5 0a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3z'],
    ['Diamant', 'M7 3.500h10l4.500 6L12 21.500 2.500 9.500z'], ['Blatt', 'M20.500 3.500C9 3.500 4.500 9 5 15.500L3 21l1.500.500 2-4C15 19 20.500 13 20.500 3.500z'], ['Pfote', 'M12 11.500c3 0 5.500 3 5.500 5.500S15.500 20 12 20s-5.500-.5-5.500-3 2.500-5.500 5.500-5.500zM5 8a2 2.500 0 1 1 0 5 2 2.500 0 0 1 0-5zm14 0a2 2.500 0 1 1 0 5 2 2.500 0 0 1 0-5zM9 3.500a2 2.700 0 1 1 0 5.400 2 2.700 0 0 1 0-5.400zm6 0a2 2.700 0 1 1 0 5.400 2 2.700 0 0 1 0-5.400z'],
    ['Rakete', 'M12 2c3.500 2.500 5 6 5 10l2.500 3.500V19L15 17.500H9L4.500 19v-3.500L7 12c0-4 1.500-7.500 5-10zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM10 19h4l-2 3.500z'], ['Schild', 'M12 2.500l8 3v6c0 5-3.500 8.500-8 10-4.500-1.500-8-5-8-10v-6z'], ['Musik', 'M9 4l11-2v13.500a3.200 3.200 0 1 1-2-3V6.300L11 7.600v10a3.200 3.200 0 1 1-2-3z'],
    ['Auge', 'M12 5c5 0 8.500 4 10 7-1.500 3-5 7-10 7S3.500 15 2 12c1.500-3 5-7 10-7zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2.200a1.800 1.800 0 1 1 0 3.600 1.800 1.800 0 0 1 0-3.600z'], ['Gamepad', 'M7 7h10a5 5 0 0 1 5 5.500c-.3 3-1.200 5.500-3 5.500-1.700 0-2.500-2-4-2H9c-1.500 0-2.300 2-4 2-1.800 0-2.700-2.500-3-5.500A5 5 0 0 1 7 7zm0 3v1.500H5.500V13H7v1.500h1.500V13H10v-1.500H8.500V10zm9 0a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400zm2.200 2.300a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400z'], ['Zahnrad', 'M10.500 2h3l.5 2.600 2 .9 2.200-1.500 2.100 2.100-1.500 2.200.9 2 2.600.5v3l-2.600.5-.9 2 1.500 2.200-2.100 2.100-2.200-1.500-2 .9-.5 2.600h-3l-.5-2.600-2-.9-2.200 1.500-2.100-2.100L5.200 16l-.9-2-2.600-.5v-3l2.600-.5.9-2-1.500-2.200 2.100-2.100L8 5.500l2-.9zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z'],
  ];
  const e = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const icon = (n) => { const p = P[(Number(n) | 0) - 1]; return p ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${p[1]}"/></svg>` : ''; };
  const hue = (name) => { let h = 0; for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  window.EAV = { names: P.map((x) => x[0]), hues: [0, 24, 45, 95, 145, 175, 205, 230, 262, 292, 325], hue, icon,
    blocked: new Set(), // Kontokennungen, deren Bild der Owner entfernt hat
    load: null, // (uid, stand) => Promise<Data-URL|null>, setzt Launcher bzw. Website
    /** av = { s: Zeichen 0–16, h: Farbe 0–359 oder null, p: Stand des eigenen Bildes, u: Kontokennung } */
    html: (name, av, cls = '', extra = '') => {
      const s = av && Number(av.s), h = av && av.h !== null && av.h !== undefined && Number.isFinite(Number(av.h)) ? Number(av.h) % 360 : hue(name); const key = av && av.p && av.u && !window.EAV.blocked.has(av.u) ? `${av.u}:${av.p}` : '';
      if (key && !pics.has(key)) want(key, av.u, av.p); const d = key && pics.get(key);
      return `<span class="av ${cls}" style="--h:${h}"${key ? ` data-pic="${e(key)}"` : ''}>${d ? `<img class="avpic" src="${d}" alt="">` : icon(s) || `<b>${e(String(name || '?').slice(0, 1).toUpperCase())}</b>`}${extra}</span>`;
    },
    /** Datei auswählen, quadratisch zuschneiden und klein rechnen (entfernt dabei auch Ort und Kameradaten) */
    pick: () => new Promise((ok, no) => {
      const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/png,image/jpeg,image/webp'; f.oncancel = () => ok(null);
      f.onchange = async () => { try { const x = f.files[0]; if (!x) return ok(null); if (!/^image\/(png|jpeg|webp)$/.test(x.type) || x.size > 20e6) throw 0; ok(await shrink(x)); } catch { no(new Error('Dieses Bild geht leider nicht. Nimm bitte ein JPG oder PNG.')); } }; f.click();
    }), shrink };
  const pics = new Map();
  function want(key, u, p) {
    pics.set(key, ''); if (!window.EAV.load) { pics.delete(key); return; }
    Promise.resolve(window.EAV.load(u, p)).then((d) => { if (typeof d !== 'string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d)) return; pics.set(key, d); for (const el of document.querySelectorAll(`[data-pic="${CSS.escape(key)}"]`)) { if (el.querySelector('.avpic')) continue; el.querySelector('svg, b')?.remove(); const im = new Image(); im.className = 'avpic'; im.alt = ''; im.src = d; el.prepend(im); } }).catch(() => pics.delete(key));
  }
  async function shrink(file) {
    const b = await createImageBitmap(file); const m = Math.min(b.width, b.height); if (!m) throw 0; const c = document.createElement('canvas'); const g = c.getContext('2d');
    for (const [n, q] of [[256, 0.86], [224, 0.8], [192, 0.75], [160, 0.7], [128, 0.6]]) { c.width = c.height = n; g.fillStyle = '#17171b'; g.fillRect(0, 0, n, n); g.imageSmoothingQuality = 'high'; g.drawImage(b, (b.width - m) / 2, (b.height - m) / 2, m, m, 0, 0, n, n); const d = c.toDataURL('image/jpeg', q); if (d.length < 45000) return d; } throw 0;
  }
})();
