// EngelCode – Emojis für alle Chats: Auswahl mit Gruppen, Suche und „Zuletzt benutzt“.
// Gleiche Datei in Website und Launcher. Knopf ins Formular: EMO.btn, die Liste (emoji-<Sprache>.js) lädt erst beim ersten Öffnen.
(() => {
  'use strict';
  const T = { find: ['Emoji suchen …', 'Search emoji …', 'Найти эмодзи …'], none: ['Nichts gefunden', 'Nothing found', 'Ничего не найдено'], open: ['Emojis', 'Emojis', 'Эмодзи'], load: ['Lädt …', 'Loading …', 'Загрузка …'], g: [['Zuletzt benutzt', 'Recently used', 'Недавние'], ['Smileys', 'Smileys', 'Смайлы'], ['Menschen', 'People', 'Люди'], ['Tiere & Natur', 'Animals & nature', 'Животные и природа'], ['Essen & Trinken', 'Food & drink', 'Еда и напитки'], ['Reisen & Orte', 'Travel & places', 'Путешествия'], ['Aktivitäten', 'Activities', 'Занятия'], ['Dinge', 'Objects', 'Предметы'], ['Symbole', 'Symbols', 'Символы']] };
  const ICO = ['🕘', '😀', '👋', '🐻', '🍔', '🚗', '⚽', '💡', '❤️'], FIRST = ['😂', '❤️', '👍', '😍', '😅', '🔥', '🎉', '😭', '🙏', '😊', '👀', '💪', '😎', '🥳', '😱', '👌'];
  const L = () => { try { return Math.max(0, ['de', 'en', 'ru'].indexOf(i18n.lang)); } catch { return 0; } }, E = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const recent = () => { try { const r = JSON.parse(localStorage.getItem('ec_emoji') || '[]'); return Array.isArray(r) && r.length ? r.filter((x) => typeof x === 'string' && x.length < 20) : FIRST; } catch { return FIRST; } };
  const base = (document.currentScript && document.currentScript.src || '').replace(/[^/]*$/, ''); let box = null, input = null, owner = null, tab = 0;
  function data(cb) { const l = ['de', 'en', 'ru'][L()], D = window.EMOJI_DATA || (window.EMOJI_DATA = {}); if (D[l]) return cb(D[l]); const s = document.createElement('script'); s.src = `${base}emoji-${l}.js`; s.onload = () => cb(D[l] || []); s.onerror = () => { s.remove(); cb([]); }; document.head.append(s); }
  const cells = (l) => l.map((x) => { const [e, w] = x.split('|'); return `<button type="button" class="emc" data-e="${E(e)}" title="${E((w || '').split(' · ')[0])}">${e}</button>`; }).join('');
  function close() { if (!box) return; box.remove(); box = null; owner && owner.setAttribute('aria-expanded', 'false'); owner = null; }
  function place() { if (!box || !owner || !owner.isConnected) return close(); const r = owner.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight; box.style.left = Math.max(8, Math.min(r.left - 6, innerWidth - w - 8)) + 'px'; box.style.top = Math.max(8, r.top - h - 10) + 'px'; }
  function show(q) {
    const m = box && box.querySelector('.eml'); if (!m) return; const l = L();
    data((D) => { if (!box) return; const k = String(q || '').trim().toLowerCase();
      if (k) { const w = k.split(/\s+/), all = D.flat(), hit = (f) => all.filter((x) => { const t = ' ' + x.split('|')[1]; return w.every((y) => f(t, y)); }); const a = hit((t, y) => t.includes(' ' + y)), r = [...new Set([...a, ...hit((t, y) => t.includes(y))])].slice(0, 120); m.innerHTML = r.length ? `<div class="emg">${cells(r)}</div>` : `<p>${T.none[l]}</p>`; }
      else m.innerHTML = `<h6 data-g="0">${T.g[0][l]}</h6><div class="emg">${cells(recent())}</div>` + D.map((g, i) => `<h6 data-g="${i + 1}">${T.g[i + 1][l]}</h6><div class="emg">${cells(g)}</div>`).join('');
      if (!k && tab) jump(tab); mark(); place(); });
  }
  const jump = (g) => { const h = box.querySelector(`h6[data-g="${g}"]`), m = box.querySelector('.eml'); if (h) m.scrollTop = h.offsetTop - m.offsetTop; };
  function mark() { const m = box.querySelector('.eml'); let g = 0; for (const h of m.querySelectorAll('h6')) if (h.offsetTop - m.offsetTop <= m.scrollTop + 12) g = +h.dataset.g; tab = g; box.querySelectorAll('.emt button').forEach((b) => b.classList.toggle('on', +b.dataset.g === g)); }
  function open(b) {
    const was = owner === b; close(); if (was) return; const f = b.closest('form'); input = f && f.querySelector('input.in, textarea.in'); if (!input) return; owner = b; b.setAttribute('aria-expanded', 'true'); const l = L(); tab = 0;
    box = document.createElement('div'); box.className = 'embox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', T.open[l]); box.setAttribute('data-notr', '');
    box.innerHTML = `<input class="ems" type="text" placeholder="${T.find[l]}" aria-label="${T.find[l]}" autocomplete="off"><div class="emt">${ICO.map((x, i) => `<button type="button" data-g="${i}" title="${E(T.g[i][l])}">${x}</button>`).join('')}</div><div class="eml"><p>${T.load[l]}</p></div>`;
    document.body.append(box); box.querySelector('.eml').addEventListener('scroll', mark, { passive: true }); box.querySelector('.ems').addEventListener('input', (e) => show(e.target.value)); place(); show(''); if (matchMedia('(pointer: fine)').matches) box.querySelector('.ems').focus({ preventScroll: true });
  }
  function put(e, keep) {
    const i = input; if (!i || !i.isConnected) return close(); const max = i.maxLength > 0 ? i.maxLength : 1e4, a = i.selectionStart ?? i.value.length, z = i.selectionEnd ?? a; if (i.value.length - (z - a) + e.length > max) return;
    i.value = i.value.slice(0, a) + e + i.value.slice(z); const p = a + e.length; i.setSelectionRange(p, p); i.dispatchEvent(new Event('input', { bubbles: true }));
    try { localStorage.setItem('ec_emoji', JSON.stringify([e, ...recent().filter((x) => x !== e)].slice(0, 24))); } catch {} if (!keep) { close(); i.focus(); }
  }
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest && ev.target.closest('[data-emob]'); if (b) { ev.preventDefault(); return open(b); } if (!box) return;
    if (!box.contains(ev.target)) return close(); ev.stopPropagation(); const g = ev.target.closest('.emt button'); if (g) { const s = box.querySelector('.ems'); if (s.value) { s.value = ''; tab = +g.dataset.g; return show(''); } return jump(+g.dataset.g); }
    const c = ev.target.closest('.emc'); if (c) put(c.dataset.e, true); // offen lassen wie bei WhatsApp, zum Schließen daneben klicken oder Esc
  }, true);
  addEventListener('keydown', (ev) => {
    if (!box) return; if (ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); const i = input; close(); return i && i.focus(); }
    if (ev.key === 'Enter' && ev.target.classList && ev.target.classList.contains('ems')) { ev.preventDefault(); ev.stopImmediatePropagation(); const c = box.querySelector('.emc'); if (c) put(c.dataset.e); }
  }, true);
  document.addEventListener('submit', close, true); addEventListener('resize', place);
  let big = null; try { big = new RegExp('^(?:(?:\\p{Extended_Pictographic}|\\p{Regional_Indicator}{2})(?:\\uFE0F|\\p{Emoji_Modifier}|\\u200D\\p{Extended_Pictographic})*\\s*){1,3}$', 'u'); } catch {}
  window.EMO = { btn: '<button type="button" class="emob" data-emob aria-label="Emojis" title="Emojis" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9.2"/><path d="M8.2 14.2c.9 1.500 2.200 2.300 3.800 2.300s2.900-.8 3.800-2.300M9 9.300v.8M15 9.300v.8"/></svg></button>',
    /** Nachricht nur aus ein bis drei Emojis: größer zeigen wie bei WhatsApp */
    cls: (t) => (big && big.test(String(t || '').trim()) ? 'embig' : '') };
  const st = document.createElement('style'); st.textContent = `.emob{flex:none;width:42px;height:auto;min-height:42px;padding:0;display:grid;place-items:center;border:0;border-radius:11px;background:none;color:var(--mut,#a1a1aa);cursor:pointer;transition:color .15s,background .15s}.emob svg{width:23px;height:23px}.emob:hover,.emob[aria-expanded=true]{color:var(--text,#fff);background:#8080801f}
.embox{position:fixed;z-index:900;width:344px;max-width:calc(100vw - 16px);height:372px;max-height:calc(100vh - 90px);display:flex;flex-direction:column;border-radius:16px;background:var(--bg2,#17171a);border:1px solid var(--line,#2c2c32);box-shadow:0 18px 60px #000b;overflow:hidden;animation:emIn .14s ease-out;color:var(--text,#fafafa)}@keyframes emIn{from{opacity:0;translate:0 8px}}
.ems{margin:12px 12px 8px;height:38px;padding:0 13px;border-radius:10px;border:1px solid var(--line,#2c2c32);background:#8080801a;color:inherit;font:inherit;font-size:14px;outline:none}.ems:focus{border-color:#8f8f99}.emt{display:flex;padding:0 8px 6px;border-bottom:1px solid var(--line,#2c2c32)}.emt button{flex:1;height:32px;padding:0;border:0;border-radius:8px;background:none;font-size:17px;line-height:1;cursor:pointer;filter:grayscale(1);opacity:.55;transition:.15s}.emt button:hover,.emt button.on{filter:none;opacity:1}.emt .on{background:#80808026}
.eml{position:relative;flex:1;min-height:0;overflow-y:auto;padding:0 8px 10px;scrollbar-width:thin;scrollbar-color:#55555e transparent;overscroll-behavior:contain}.eml h6{margin:0;padding:10px 6px 6px;font-size:12px;font-weight:650;color:var(--mut,#a1a1aa);position:sticky;top:0;background:var(--bg2,#17171a);z-index:1}.eml p{padding:40px 0;text-align:center;color:var(--mut,#a1a1aa);font-size:14px}.emg{display:grid;grid-template-columns:repeat(8,1fr);content-visibility:auto;contain-intrinsic-size:auto 700px}.emc{height:39px;padding:0;border:0;border-radius:9px;background:none;font:23px/1 "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif;cursor:pointer}.emc:hover,.emc:focus-visible{background:#80808030}
.embig{font-size:32px!important;line-height:1.25!important}@media(prefers-reduced-motion:reduce){.embox{animation:none}}`; document.head.append(st);
})();
