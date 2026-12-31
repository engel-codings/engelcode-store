// EngelCode-Website – Seite „Shield“, Hinweis auf Spielseiten und Studio-Bereich (gleiche Katalog-Felder wie im Launcher: shield, games[].shield)
'use strict';
const SHICON = '<svg viewBox="0 0 24 24"><path d="M12 2 4 5v6.2c0 4.9 3.3 9 8 10.8 4.7-1.8 8-5.9 8-10.8V5l-8-3zm-1.2 13.6L7.4 12.2l1.4-1.4 2 2 4.4-4.4 1.4 1.4-5.8 5.8z"/></svg>';
const SHLV = { off: 'Aus', standard: 'Standard', strict: 'Streng' };
// Shield gibt es ab EngelCode Hub 2.0 – bis dahin verspricht die Website nichts, was der Launcher noch nicht kann
const shieldLive = () => parseInt(String(Catalog.data?.launcher?.version || '0'), 10) >= 2;
const hubAtLeast = (a, b) => { const [x, y] = String(Catalog.data?.launcher?.version || '0').split('.').map(Number); return x > a || (x === a && (y || 0) >= b); };
const shieldLevel = (g) => { const c = Catalog.data?.shield || {}; if (c.on === false) return 'off'; const l = g?.shield?.level || c.level; return SHLV[l] ? l : 'standard'; };
function webShieldNote(g) { const l = shieldLevel(g); return !shieldLive() || g.status === 'comingsoon' || l === 'off' ? '' : `<a class="shnote" href="/shield" data-link>${SHICON}<div><b>Geschützt durch EngelCode Shield</b><span>${l === 'strict' ? 'Schutzstufe: Streng' : 'Schutzstufe: Standard'}</span></div></a>`; }

function pageShieldWeb() {
  document.title = i18n.tr('EngelCode Shield – Schutz vor Cheats');
  const v21 = hubAtLeast(2, 1); // Live-Prüfung, Rauswurf und Sperren gibt es ab EngelCode Hub 2.1
  const steps = [['Dein Konto', 'Der EngelCode Hub bestätigt, dass du angemeldet bist und das Spiel dir gehört.'], ['Spieldateien', 'Jede wichtige Datei wird mit der offiziellen Prüfsumme verglichen. Wurde etwas verändert, repariert der Launcher das Spiel.'], ['Cheat-Programme', 'Läuft ein Speicher-Editor, Trainer oder Injektor, startet das Spiel nicht. Du siehst genau, welches Programm du schließen musst.'], ['Während du spielst', v21 ? 'Shield prüft laufend weiter, auch ohne Internet: Programme, Spieldateien, Speedhacks und veränderte Werte. Bei einem Fund endet das Spiel.' : 'Shield achtet auf fremde Eingriffe, Speedhacks und veränderte Werte, bis du das Spiel beendest.']];
  const faq = [
    ['Mein Spiel startet nicht, weil ein Programm gefunden wurde. Was tun?', 'Schließe das genannte Programm vollständig (auch unten rechts neben der Uhr) und starte das Spiel noch einmal. Du musst nichts deinstallieren.'],
    ...(v21 ? [
    ['Warum wurde mein Spiel mittendrin beendet?', 'Beim Spielen lief ein Cheat-Programm oder Trainer, oder es wurden Spieldateien verändert. Beim ersten Mal hast du 20 Sekunden Zeit, das Programm zu schließen. Danach endet das Spiel.'],
    ['Mein Overlay oder Tool wird gemeldet, obwohl es kein Cheat ist. Was tun?', 'Shield meldet Programme ohne Hersteller-Signatur, die ins Spiel eingreifen dürfen. Schließe das Programm beim Spielen und schreib uns den Namen. Ist es harmlos, geben wir es für alle frei.'],
    ['Kann ich ohne den EngelCode Hub spielen?', 'Nein. Die Spiele laufen nur zusammen mit dem Hub. Schließt du ihn, endet auch das Spiel. Offline spielen geht, solange du mindestens alle 7 Tage einmal online warst.'],
    ['Was passiert bei einer Sperre?', 'Die Sperre gilt für das Konto und in der Regel auch für den PC, also auch für neue Konten dort. Über denselben Internetanschluss sind neue Konten bis zu 30 Tage gesperrt. Ältere Konten im selben Haushalt spielen normal weiter.'],
    ['Was speichert EngelCode für Sperren?', 'Prüfwerte deines PCs und Internetanschlusses, aber keine Seriennummern und keine IP-Adressen im Klartext. Nicht mehr benutzte Prüfwerte werden nach 180 Tagen gelöscht.']] : []),
    ['Werde ich automatisch gebannt?', 'Nein. Shield bannt nie automatisch. Ernste Funde sieht sich EngelCode selbst an und entscheidet dann.'],
    ['Welche Daten werden verschickt?', 'Nur bei einem echten Eingriff: dein Konto, das Spiel, die Launcher-Version, der Zeitpunkt und was gefunden wurde (zum Beispiel der Name des Cheat-Programms). Listen deiner Programme, Dateien oder Bilder werden nie verschickt.'],
    ['Funktionieren OBS, Discord und Steam noch?', 'In der Stufe „Standard“ ja. In der Stufe „Streng“ (für Online-Spiele) können das Discord-Overlay und die OBS-Spielaufnahme das Spiel nicht mehr anzapfen. Bildschirm- oder Fensteraufnahme funktioniert weiter.'],
    ['Shield hat sich geirrt. Wo melde ich das?', 'Schreib an <a href="mailto:support@engelcodehub.de">support@engelcodehub.de</a> und nenne das Spiel und das Programm, das angezeigt wurde.']];
  return `<section class="shtop">${BRAND}<h1 class="display">ENGELCODE SHIELD</h1><p>Fair spielen, ohne Cheater: Shield schützt die Spiele im EngelCode Hub. Es ist fest eingebaut und startet mit jedem Spiel von selbst.</p>${shieldLive() ? '' : '<p><b class="pill light">Kommt mit EngelCode Hub 2.0</b></p>'}</section>
  <section class="shflow"><div class="shot"><img src="/assets/launcher-shield.webp" width="1320" height="820" alt="EngelCode Shield prüft ein Spiel vor dem Start"></div>
    <div>${steps.map(([t, d]) => `<div class="shstep"><i></i><div><b>${t}</b><p>${d}</p></div></div>`).join('')}</div></section>
  <section class="shtwo"><div><h2>Was Shield macht</h2><ul><li>vergleicht Spieldateien mit den Originalen</li><li>erkennt Speicher-Editoren, Trainer, Injektoren und Speedhacks</li>${v21 ? '<li>erkennt auch unbekannte Cheats an ihrem Verhalten, zum Beispiel wenn ein fremdes Programm ins Spiel eingreift</li>' : ''}<li>legt fremde Programmdateien im Spielordner in Quarantäne</li><li>stellt Spielen einen signierten Ausweis aus, den auch Online-Server prüfen können</li></ul></div>
    <div class="no"><h2>Was Shield nicht macht</h2><ul><li>kein Kernel-Treiber, keine Administratorrechte</li><li>${v21 ? 'läuft nur, solange der Launcher offen ist – Spiele enden deshalb mit dem Launcher' : 'läuft nur, solange der Launcher offen ist'}</li><li>liest keine privaten Dateien und keinen Browser-Verlauf</li><li>kein Schutz ist unknackbar – deshalb zählt auch deine Meldung</li></ul></div></section>
  <section class="shfaq"><h2>Häufige Fragen</h2>${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>
  <section class="band"><img src="/assets/mark.svg" alt=""><div><h2>Shield ist im EngelCode Hub dabei.</h2><p>Kostenlos und ohne extra Installation.</p></div>${dlButtons()}</section>`;
}

// ---------- Studio ----------
function szState() { const c = C(); const s = c.shield || {}; return { on: s.on !== false, level: SHLV[s.level] ? s.level : 'standard', tools: (s.tools || []).join('\n'), ignore: [...(s.ignore || [])], trust: (s.trust || []).join('\n'), games: (c.games || []).filter((g) => g.status !== 'comingsoon' || g.builds).map((g) => ({ id: g.id, title: g.title, cover: g.cover, level: g.shield?.level || '', allow: (g.shield?.allow || []).join(', '), files: Object.values(g.builds || {}).some((b) => b.files) })) }; }
const szSel = (v, a, def) => `<select class="in" ${a}>${def ? `<option value="" ${v ? '' : 'selected'}>Wie eingestellt (${SHLV[def]})</option>` : ''}${['standard', 'strict', 'off'].map((l) => `<option value="${l}" ${v === l ? 'selected' : ''}>${SHLV[l]}</option>`).join('')}</select>`;
async function tShield() {
  if (!ST.shield) ST.shield = szState(); const s = ST.shield;
  const finds = await szFinds();
  return `<h1 class="sh">EngelCode Shield</h1><p class="note">Gilt sofort für alle Spieler, ohne Launcher-Update. Gebannt wird nie automatisch – das entscheidest nur du. Rauswurf bei Cheats und die Sperre von PC und Anschluss wirken ab Launcher 2.1.</p>
  <div class="box"><h3>Schutz</h3><label class="check"><input type="checkbox" id="szOn" ${s.on ? 'checked' : ''}> EngelCode Shield eingeschaltet</label><div class="f2"><label class="fl">Stufe für alle Spiele${szSel(s.level, 'id="szLv"')}</label><p class="note" style="margin-top:0"><b>Standard:</b> prüft vor dem Start und laufend beim Spielen. Bei Cheat-Programmen, Trainern oder veränderten Dateien endet das Spiel, auch offline.<br><b>Streng:</b> zusätzlich Speicher gesperrt und Entwicklerwerkzeuge verboten. Discord-Overlay und OBS-Spielaufnahme gehen dann nicht – empfohlen für Online-Spiele.</p></div></div>
  <div class="box"><h3>Pro Spiel</h3>${s.games.map((g, i) => `<div class="hmrow"><img src="${esc(g.cover)}" alt=""><div class="hft"><b data-notr>${esc(g.title)}</b> <small class="mut">${g.files ? 'Dateiliste vorhanden' : 'Noch keine Dateiliste – kommt mit dem nächsten Update über den Launcher'}</small><div class="f2" style="margin-top:8px">${szSel(g.level, `data-szg="${i}"`, s.level)}<input class="in" data-sza="${i}" value="${esc(g.allow)}" placeholder="Erlaubte Dateien, z. B. mods/"></div></div></div>`).join('')}</div>
  <div class="box"><h3>Eigene Cheat-Programme sperren</h3><label class="fl">Ein Programmname pro Zeile <em>z. B. meincheat.exe</em><textarea class="in" id="szTools" maxlength="3000">${esc(s.tools)}</textarea></label></div>
  <div class="box"><h3>Vertrauenswürdige Programme und DLLs</h3><label class="fl">Ein Dateiname pro Zeile <em>falls Shield ein harmloses Programm meldet, z. B. overlay.dll. Gilt ab EngelCode Hub 2.1</em><textarea class="in" id="szTrust" maxlength="3000">${esc(s.trust)}</textarea></label></div>
  <div class="btnrow"><button class="btn primary lg" data-sz="save">Speichern &amp; live schalten</button></div>
  <h2 class="h2">Funde bei Spielern</h2>${finds}<div id="ruOut"></div>`;
}
async function szFinds() {
  let d; try { d = (await DB.get('reports', '&orderBy=%22t%22&limitToLast=300')) || {}; } catch (e) { return `<div class="callout">${e.status === 401 ? 'Die Firebase-Regeln für Meldungen fehlen noch.' : esc(e.message)}</div>`; }
  const list = Object.entries(d).map(([id, r]) => ({ id, ...r })).filter((r) => r.kind === 'shield').sort((a, b) => (b.t || 0) - (a.t || 0)); ST.finds = list;
  const by = new Map(); for (const r of list) by.set(r.from, [...(by.get(r.from) || []), r]);
  return [...by].map(([u, l]) => `<div class="box rep"><div class="shrow"><div><b data-notr>${esc(l[0].fromName || '?')}</b> <span class="mut">${l.length} ${l.length === 1 ? 'Fund' : 'Funde'}</span></div></div>${l.slice(0, 8).map((r) => `<p class="rtext" data-notr>${esc(String(r.text || '').replace(/^\[Shield\]\s*/, ''))} <small class="mut">· ${fmtTime(r.t)}${r.level === 'strict' ? ' · streng' : ''}</small></p>`).join('')}<div class="btnrow"><button class="btn sm" data-sx="ruser" data-u="${esc(u)}" data-r="">Spieler ansehen &amp; bestrafen</button><button class="btn sm ghost" data-sz="del" data-u="${esc(u)}">Funde löschen</button></div></div>`).join('') || '<p class="mut">Keine Funde. Alle spielen fair.</p>';
}
function szRead() { const s = ST.shield; if (!s || !$('#szLv')) return; s.on = $('#szOn').checked; s.level = $('#szLv').value; s.tools = $('#szTools').value; s.trust = $('#szTrust').value; $$('[data-szg]').forEach((el) => { s.games[+el.dataset.szg].level = el.value; }); $$('[data-sza]').forEach((el) => { s.games[+el.dataset.sza].allow = el.value; }); }
document.addEventListener('change', (e) => { if (e.target.closest && e.target.closest('#szLv, #szOn, #szTools, [data-szg], [data-sza]')) szRead(); });
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-sz]'); if (!b || !Auth.isOwner() || !GH.token) return;
  if (b.dataset.sz === 'save') {
    szRead(); const s = ST.shield; const clean = (a, n) => [...new Set(a.map((x) => String(x).trim()).filter(Boolean))].slice(0, n).map((x) => x.slice(0, 80));
    await run('Speichere Shield', () => GH.updateCatalog((c) => {
      c.shield = { on: s.on, level: s.level, tools: clean(s.tools.split(/[\n,;]+/), 60), ignore: clean(s.ignore, 40), trust: clean(s.trust.split(/[\n,;]+/), 60) };
      for (const x of s.games) { const g = (c.games || []).find((y) => y.id === x.id); if (!g) continue; const allow = clean(x.allow.split(/[,;\n]+/), 40); if (x.level || allow.length) g.shield = { ...(x.level ? { level: x.level } : {}), ...(allow.length ? { allow } : {}) }; else delete g.shield; }
    }, 'EngelCode Shield: Einstellungen (Website)'));
    ST.shield = null; return showTab();
  }
  if (b.dataset.sz === 'del') { if (!confirm('Alle Funde dieses Spielers löschen?')) return; for (const r of (ST.finds || []).filter((x) => x.from === b.dataset.u)) await DB.del(`reports/${r.id}`).catch(() => {}); toast('Gelöscht', 'ok'); countOpen(); return showTab(); }
});
