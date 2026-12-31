// Studio: Feiertags-Looks für Website und Launcher. Nur der Owner kann speichern (Katalog-Felder "season" und "fest")
const FST = () => (ST.fest ||= { season: C().season || '', level: 2, greet: true, text: '', off: [], ...JSON.parse(JSON.stringify(C().fest || {})) });
const lookName = () => { const s = C().season || ''; return s === 'auto' ? 'Automatisch' : FEST.LOOKS[s] ? FEST.LOOKS[s].n : 'Aus'; };
/** Nächster Zeitraum eines Feiertags als Text */
function lookWhen(k) {
  const L = FEST.LOOKS[k], t = new Date(); if (!L.on) return 'Nur von Hand'; let r = L.on(t.getFullYear()); if (new Date(+r[1] + 864e5) <= t) r = L.on(t.getFullYear() + 1);
  const f = (d, y) => d.toLocaleDateString(i18n.locale(), { day: 'numeric', month: 'short', ...(y ? { year: 'numeric' } : {}) }); return FEST.inRange(k, t) ? `Läuft bis ${f(r[1])}` : +r[0] === +r[1] ? f(r[0], 1) : `${f(r[0])} bis ${f(r[1], 1)}`;
}
function tLooks() {
  const f = FST(), auto = f.season === 'auto', now = FEST.today(new Date(), f.off), dirty = JSON.stringify([C().season || '', { level: 2, greet: true, text: '', off: [], ...(C().fest || {}) }]) !== JSON.stringify([f.season, { level: f.level, greet: f.greet, text: f.text, off: f.off }]);
  const order = Object.keys(FEST.LOOKS).sort((a, b) => { const n = (k) => { const L = FEST.LOOKS[k], t = new Date(); if (!L.on) return 9e15; if (FEST.inRange(k, t)) return 0; let r = L.on(t.getFullYear()); if (r[0] < t) r = L.on(t.getFullYear() + 1); return +r[0]; }; return n(a) - n(b); });
  return `<div class="shrow"><h1 class="sh">Feiertags-Looks</h1><button class="btn primary" data-lk="save" ${dirty ? '' : 'disabled'}>Für alle speichern</button></div>
    <p class="mut">Gilt für alle auf der Website und im Launcher. Nur du kannst das ändern. Jeder Spieler kann die Bewegung für sich ausschalten.</p>
    <div class="ckinds lkmode">${[['auto', 'Automatisch', now ? `Wechselt von selbst. Heute: ${FEST.LOOKS[now].n}` : 'Wechselt von selbst mit dem Kalender. Heute ist kein Feiertag'], ['', 'Aus', 'Kein Look, auch an Feiertagen'], ['fix', 'Fester Look', FEST.LOOKS[f.season] ? `${FEST.LOOKS[f.season].n}, bis du ihn änderst` : 'Such unten einen aus']].map(([k, n, d]) => { const on = k === 'fix' ? !!FEST.LOOKS[f.season] : f.season === k; return `<button type="button" class="vis ${on ? 'on' : ''}" data-lk="mode" data-k="${k}" aria-pressed="${on}"><b>${n}</b><small>${d}</small></button>`; }).join('')}</div>
    <div class="lkgrid">${order.map((k) => { const L = FEST.LOOKS[k], on = auto ? k === now : f.season === k, no = f.off.includes(k); return `<div class="lk ${on ? 'on' : ''} ${auto && no ? 'no' : ''}"><div class="lkpic"><svg viewBox="0 0 420 102" aria-hidden="true">${FEST.scene(k)}</svg>${on ? '<span class="pill light">Aktiv</span>' : ''}</div><div class="lkb"><b>${L.n}</b><small>${lookWhen(k)}</small><div class="btnrow">${auto && L.on ? `<label class="check"><input type="checkbox" data-lkoff="${k}" ${no ? '' : 'checked'}> Mitmachen</label>` : `<button class="btn sm ${on ? 'ghost' : 'primary'}" data-lk="set" data-k="${k}" ${on ? 'disabled' : ''}>Auswählen</button>`}<button class="btn sm ghost" data-lk="view" data-k="${k}">Ansehen</button></div></div></div>`; }).join('')}</div>
    <div class="box"><h3>Feinheiten</h3><div class="f2"><label class="fl">Stärke der Effekte<select class="in" data-lkf="level">${[[1, 'Dezent'], [2, 'Normal'], [3, 'Kräftig']].map(([v, n]) => `<option value="${v}" ${+f.level === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="fl">Eigener Gruß auf der Startseite <em>leer = passend zum Feiertag</em><input class="in" maxlength="90" data-lkf="text" value="${esc(f.text)}"></label></div><label class="check"><input type="checkbox" data-lkf="greet" ${f.greet ? 'checked' : ''}> Gruß auf der Startseite zeigen</label></div>${logHtml()}`;
}
document.addEventListener('change', (e) => { const d = e.target.dataset || {}; if (d.lkoff) { const f = FST(); f.off = e.target.checked ? f.off.filter((x) => x !== d.lkoff) : [...f.off, d.lkoff]; showTab(); } else if (d.lkf) { FST()[d.lkf] = d.lkf === 'greet' ? e.target.checked : d.lkf === 'level' ? +e.target.value : e.target.value.trim(); showTab(); } });
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-lk]'); if (!b || !Auth.isOwner()) return; const k = b.dataset.k, f = FST();
  if (b.dataset.lk === 'view') { FEST.preview(k); go('/'); return; }
  if (b.dataset.lk === 'set') { f.season = k; return showTab(); }
  if (b.dataset.lk === 'mode') { f.season = k === 'fix' ? (FEST.LOOKS[f.season] ? f.season : FEST.today() || 'winter') : k; return showTab(); }
  b.disabled = true; const s = f.season, o = { level: f.level, greet: f.greet, text: f.text, off: f.off };
  if (await run('Feiertags-Look', () => GH.updateCatalog((c) => { if (s) c.season = s; else delete c.season; c.fest = o; }, 'Feiertags-Look: ' + (s === 'auto' ? 'automatisch' : s ? FEST.LOOKS[s].n : 'aus')))) ST.fest = null; showTab();
});
