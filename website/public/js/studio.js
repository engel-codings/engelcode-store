// EngelCode – Website-Studio (nur für den Owner): alles verwalten wie im Launcher.
// Schutz: 1) Anmeldung mit dem Owner-Konto  2) GitHub-Schlüssel mit Schreibrechten (bleibt nur in diesem Browser)
// 3) Firebase-Regeln erlauben Freischalten, Käufe, Meldungen und Strafen nur dem Owner-Konto.
'use strict';
const ST = { tab: 'overview', edit: null, form: null, busy: false, log: [], data: {}, gh: null };
const STABS = [['overview', 'Übersicht'], ['home', 'Startseite & Design'], ['games', 'Spiele'], ['maint', 'Wartung'], ['news', 'Ankündigungen'], ['looks', 'Feiertags-Looks'], ['mailing', 'E-Mail-Zentrale'], ['stats', 'Statistik'], ['reviews', 'Bewertungen'], ['history', 'Verlauf & Sicherung'], ['health', 'Sicherheits-Check'], ['roadmap', 'Roadmap'], ['ads', 'Werbung'], ['payments', 'Zahlungsarten'], ['deals', 'Rabatte & Aktionen'], ['sales', 'Verkäufe'], ['billing', 'Rechnungen & E-Mail'], ['legal', 'Rechtliches'], ['accounts', 'Konten'], ['support', 'Support'], ['reports', 'Meldungen'], ['shield', 'EngelCode Shield'], ['launcher', 'Launcher'], ['translate', 'Übersetzungen'], ['connect', 'Verbindung']];
const C = () => Catalog.data || {};
const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const num = (v) => { const n = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0; };
const dval = (d) => (d ? String(d).slice(0, 10) : '');
const clone = (o) => JSON.parse(JSON.stringify(o ?? null));
const cnt = (max) => `<small class="cnt" data-max="${max}"></small>`;
function fmtTime(t) { if (!t) return ''; const d = Date.now() - t; if (d < 3600e3) return `vor ${Math.max(1, Math.round(d / 60e3))} Min.`; if (d < 86400e3) return `vor ${Math.round(d / 3600e3)} Std.`; return dateShort(t); }

// ---------- Einstieg ----------
function pageStudio() {
  if (!Auth.user) return `<div class="center">${authBox('login')}</div>`;
  if (!Auth.isOwner()) return `<div class="empty big"><h1 class="display">🔒</h1><h3>Nur für den Owner</h3><p>Das Studio ist nur für EngelCode freigeschaltet.</p><a class="btn primary" href="/" data-link>Zum Store</a></div>`;
  if (!GH.token || ST.gh === false) return connectHtml();
  return `<div class="studio">${studioNav()}
    <section class="smain" id="smain"><div class="loading"><img src="/assets/mark.svg" alt=""></div></section></div>`;
}
function connectHtml() {
  return `<div class="center"><div class="authbox" style="max-width:560px;text-align:left"><img src="/assets/mark.svg" alt="" class="amark"><h2 style="text-align:center">Studio verbinden</h2>
    <p class="mut" style="text-align:center">Einmal deinen GitHub-Schlüssel eintragen – derselbe wie im Launcher-Studio. Er wird nur in diesem Browser gespeichert und nur an GitHub geschickt.</p>
    <label class="fl">GitHub-Schlüssel<input class="in" id="ghTok" type="text" style="-webkit-text-security:disc" placeholder="ghp_… oder github_pat_…" autocomplete="off" autocapitalize="off" spellcheck="false" data-1p-ignore data-lpignore="true" data-notr></label><div class="aerr" id="ghErr">${ST.gh === false ? 'Der gespeicherte Schlüssel funktioniert nicht mehr. Bitte neu eintragen.' : ''}</div>
    <button class="btn primary block lg" data-sx="connect">Verbinden</button>
    <details class="howto"><summary>Wo bekomme ich den Schlüssel?</summary><ol><li><a href="https://github.com/settings/tokens/new?scopes=repo&description=EngelCode%20Website-Studio" target="_blank" rel="noopener">Diesen Link öffnen</a> (bei GitHub als <b>engel-codings</b> angemeldet).</li><li>Ablaufdatum wählen, „repo“ ist schon angehakt.</li><li>Unten „Generate token“ klicken, den Schlüssel kopieren und hier einfügen.</li></ol></details></div></div>`;
}
async function afterStudioRender() {
  if (!Auth.user || !Auth.isOwner() || !GH.token) return;
  if (ST.gh == null) { try { await GH.check(); ST.gh = true; } catch (e) { ST.gh = false; toast(e.message, 'error'); return render(); } }
  if (!ST.fresh) { ST.fresh = true; await Catalog.load(); }
  supFromLink();
  countOpen();
  showTab();
}
async function countOpen() {
  pbCount();
  try { const p = (await DB.get('purchases')) || {}; let n = 0; for (const g of Object.values(p)) for (const x of Object.values(g || {})) if (x && x.status === 'pending' && !x.canceled) n++; ST.data.openSales = n; } catch {}
  try { const r = (await DB.get('reports', '&orderBy=%22t%22&limitToLast=300')) || {}; const op = Object.values(r).filter((x) => !x.status || x.status === 'open'); ST.data.openShield = op.filter((x) => x.kind === 'shield').length; ST.data.openReports = op.length - ST.data.openShield; } catch {}
  $$('.snav button').forEach((b) => { const k = b.dataset.st; const n = k === 'sales' ? ST.data.openSales : k === 'reports' ? ST.data.openReports : k === 'shield' ? ST.data.openShield : k === 'support' ? ST.data.mail : 0; b.querySelector('i')?.remove(); if (n) b.insertAdjacentHTML('beforeend', `<i>${n}</i>`); });
}
let lastTab = '';
function showTab() {
  const neu = ST.tab + (ST.tab === 'mailing' && ST.camp ? '+' : ''); if (lastTab && neu !== lastTab) window.scrollTo({ top: 0, behavior: 'instant' }); lastTab = neu;
  const m = $('#smain'); if (!m) return; $$('.snav button').forEach((b) => b.classList.toggle('on', b.dataset.st === ST.tab));
  const fn = { overview: tOverview, games: tGames, maint: tMaint, news: tNews, ads: tAds, payments: tPayments, deals: tDeals, sales: tSales, reports: tReports, launcher: tLauncher, translate: tTranslate, connect: tConnect, billing: tBilling, legal: tLegal, roadmap: tRoadmap, accounts: tAccounts, home: tHome, shield: tShield, support: tSupport, mailing: tMailing, looks: tLooks, stats: tStats, reviews: tReviews, history: tHistory, health: tHealth }[ST.tab];
  Promise.resolve(fn()).then((html) => { if (html != null) { m.innerHTML = html + logHtml(); counters(); } });
}
function logHtml() { return ST.log.length ? `<div class="slog">${ST.log.slice(-6).map((l) => `<div>${esc(l)}</div>`).join('')}</div>` : ''; }
function log(s) { ST.log.push(s); const el = $('.slog'); if (el) el.innerHTML = ST.log.slice(-6).map((l) => `<div>${esc(l)}</div>`).join(''); }
/** Speichern mit Sperre, Fehleranzeige und Hinweis */
async function run(label, fn) {
  if (ST.busy) return; ST.busy = true; ST.log = []; $$('[data-sx="save"], .smain .btn.primary').forEach((b) => (b.disabled = true)); log(label + ' …');
  try { const r = await fn(); log('Fertig ✓ – Spieler sehen die Änderung in wenigen Sekunden.'); toast('Gespeichert – ist jetzt live.', 'ok'); return r ?? true; }
  catch (e) { log('Fehler: ' + e.message); toast(e.message, 'error'); return false; }
  finally { ST.busy = false; $$('.smain .btn').forEach((b) => (b.disabled = false)); }
}
async function translateNote(objs) { const notes = []; for (const [o, f] of objs) { notes.push(...(await TR.fields(o, f, log))); if (notes.length) break; } if (notes.length) log('Hinweis: ' + notes[0]); }
function counters() { $$('.smain textarea[maxlength], .smain input[maxlength]:not([type=date]):not([type=number]):not([type=datetime-local]):not(#suQ):not(#ruQ):not(#kNum)').forEach((el) => { if (el.dataset.cnt) return; el.dataset.cnt = 1; const s = document.createElement('small'); s.className = 'cnt'; const upd = () => { s.textContent = `${el.value.length} / ${el.maxLength}`; s.classList.toggle('full', el.value.length >= el.maxLength); }; el.addEventListener('input', upd); upd(); el.insertAdjacentElement('afterend', s); }); }

// ---------- E-Mail über den Website-Server (Gmail) ----------
async function mailApi(path, body) {
  const r = await fetch('/api/mail/' + path, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (await Auth.token()) }, body: JSON.stringify(body || {}) });
  const d = await r.json().catch(() => ({})); if (!r.ok || d.error) throw new Error(d.error || 'E-Mail-Versand fehlgeschlagen'); return d;
}
async function sendInvoice(u, g, resend) {
  try { const r = await mailApi('invoice', { uid: u, item: g, resend: !!resend }); if (r.skipped) toast(r.reason); else if (r.already) toast(`Rechnung ${r.nr} wurde schon verschickt.`); else toast(`Rechnung ${r.nr} an ${r.email} verschickt ✓`, 'ok'); return r; }
  catch (e) { toast('Rechnung: ' + e.message, 'error'); return null; }
}
async function sendNotice(body) { try { const r = await mailApi('notice', body); toast(`E-Mail an ${r.email} verschickt ✓`, 'ok'); } catch (e) { toast('E-Mail: ' + e.message, 'error'); } }

// ---------- Übersicht ----------
// ---------- Spiele ----------
function tGames() {
  if (ST.edit) return gameForm();
  const games = C().games || [];
  return `<div class="shrow"><h1 class="sh">Spiele</h1><button class="btn primary" data-sx="newgame">＋ Neues Spiel</button></div>
    <div class="slist">${games.map((g) => `<div class="srow"><img src="${esc(g.cover)}" alt=""><div><b data-notr>${esc(g.title)}</b><small>${g.status === 'comingsoon' ? 'Demnächst' : 'Version ' + esc(g.version || '–')}${g.hidden ? ' · versteckt' : ''}${isPaid(g) ? ' · ' + money(g.pricing.price, g.pricing.currency) : ' · kostenlos'}</small></div><button class="btn sm" data-sx="editgame" data-id="${esc(g.id)}">Bearbeiten</button></div>`).join('') || '<p class="mut">Noch keine Spiele.</p>'}</div>`;
}
function gameForm() {
  const f = ST.form; const isNew = !ST.edit.id; const req = f.requirements || (f.requirements = { minimum: {}, recommended: {} });
  const p = f.pricing || (f.pricing = { paid: false }); const pms = C().payments || [];
  const inp = (k, l, max, ph = '', type = 'text') => `<label class="fl">${l}<input class="in" data-g="${k}" type="${type}" maxlength="${max}" value="${esc(get(f, k) ?? '')}" placeholder="${esc(ph)}"></label>`;
  const area = (k, l, max, rows = 6) => `<label class="fl">${l}<textarea class="in" data-g="${k}" maxlength="${max}" rows="${rows}">${esc(get(f, k) ?? '')}</textarea></label>`;
  const rk = [['os', 'Betriebssystem'], ['cpu', 'Prozessor'], ['ram', 'Arbeitsspeicher'], ['gpu', 'Grafik'], ['storage', 'Speicherplatz']];
  const mediaBox = (k, l, multi) => { const v = f[k]; const list = multi ? v || [] : v ? [v] : []; return `<div class="fl"><span>${l}</span><div class="media">${list.map((u, i) => `<div class="mitem">${/\.(mp4|webm)(\?|$)/i.test(u) ? `<video src="${esc(u)}" muted></video>` : `<img src="${esc(u)}" alt="">`}<button data-sx="mrm" data-k="${k}" data-i="${i}" title="Entfernen">✕</button>${multi && i ? `<button class="ml" data-sx="mleft" data-k="${k}" data-i="${i}" title="Nach vorne">←</button>` : ''}</div>`).join('')}
    <label class="madd"><input type="file" accept="${k === 'videos' ? 'video/mp4,video/webm' : 'image/png,image/jpeg,image/webp,image/gif'}" ${multi ? 'multiple' : ''} data-up="${k}" hidden>＋ ${multi || !list.length ? 'Hochladen' : 'Ersetzen'}</label></div></div>`; };
  return `<div class="shrow"><div><a class="back" data-sx="back">← Spiele</a><h1 class="sh">${isNew ? 'Neues Spiel' : esc(f.title)}</h1></div><div class="btnrow" style="margin:0">${!isNew ? `<a class="btn ghost" href="/spiel/${encodeURIComponent(f.id)}" target="_blank">Ansehen ↗</a>` : ''}<button class="btn primary" data-sx="savegame">Speichern</button></div></div>
  <div class="callout">ℹ️ Neue Versionen (Spieldateien) und DLC-Dateien lädst du im Launcher-Studio hoch – große Dateien gehen nur dort. Alles andere änderst du hier.</div>
  ${f.demo && f.demo.version ? `<div class="box"><h3>Demo</h3><p class="mut" style="margin-top:0">Aktuelle Demo: <b data-notr>${esc(f.demo.version)}</b></p><label class="fl">Text zur Demo<input class="in" data-g="demo.note" maxlength="300" value="${esc(f.demo.note || '')}" placeholder="z. B. Die erste Stunde des Spiels"></label></div>` : ''}
  <div class="box"><h3>Grunddaten</h3><div class="f2">${inp('title', 'Titel', 60)}${isNew ? inp('id', 'Kennung <em>klein, ohne Leerzeichen – z. B. rostwald</em>', 30) : `<div class="fl"><span>Kennung</span><div class="in ro" data-notr>${esc(f.id)}</div></div>`}</div>
    <div class="f3">${inp('genre', 'Genre', 60, 'Survival · Simulation')}${inp('developer', 'Entwickler', 40, 'EngelCode')}${inp('releaseDate', 'Erscheinungsdatum', 10, '', 'date')}</div>
    ${inp('tagline', 'Kurzbeschreibung', 120, 'Ein Satz, der neugierig macht')}${area('description', 'Beschreibung <em>Markdown: ## Überschrift, - Aufzählung, **fett**</em>', 6000, 10)}
    ${inp('ageWhy', 'Grund für die Altersangabe <em>steht direkt neben dem Alter</em>', 120, 'z. B. Horror, Blut, Gewalt')}
    <div class="f3">${inp('tagsText', 'Tags <em>mit Komma getrennt</em>', 200, 'Survival, Autos, Open World')}<label class="fl">Status<select class="in" data-g="status"><option value="released" ${f.status !== 'comingsoon' ? 'selected' : ''}>Veröffentlicht</option><option value="comingsoon" ${f.status === 'comingsoon' ? 'selected' : ''}>Demnächst</option></select></label><label class="fl">Alter (eigene Einschätzung)<select class="in" data-g="age">${['', '0', '6', '12', '16', '18'].map((a) => `<option value="${a}" ${String(f.age ?? '') === a ? 'selected' : ''}>${a ? (a === '0' ? 'Ohne Beschränkung' : 'Ab ' + a) : '–'}</option>`).join('')}</select></label></div>
    <div class="checks">${[['featured', 'Groß auf der Startseite'], ['hidden', 'Versteckt'], ['markNew', 'Als „Neu“ markieren'], ['offlineMode', 'Hat Offline-Modus']].map(([k, l]) => `<label class="check"><input type="checkbox" data-g="${k}" ${f[k] ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <div class="f3"><div class="fl"><span>Spielmodi</span><div class="checks">${Object.entries(MODES).map(([k, l]) => `<label class="check"><input type="checkbox" data-gm="${k}" ${(f.modes || []).includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div></div>
      <div class="fl"><span>Sprachen</span><div class="checks">${Object.entries(LANGNAMES).map(([k, l]) => `<label class="check"><input type="checkbox" data-gl="${k}" ${(f.languages || []).includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div></div>${inp('priority', 'Reihenfolge <em>höher = weiter vorne</em>', 4, '0', 'number')}</div></div>
  <div class="box"><h3>Rich Presence <em class="mut" style="font-weight:500">so sehen Freunde im Launcher, dass du spielst</em></h3>
    <div class="f2">${inp('playName', 'Name bei „Spielt …“ <em>leer = Titel</em>', 40, f.title || 'z. B. Böllerbude')}${inp('richDefault', 'Standard-Status <em>wenn das Spiel selbst keinen sendet</em>', 60, 'z. B. Im Hauptmenü')}</div>
    <div class="f2">${inp('discordAppId', 'Discord: eigene Application-ID <em>optional – Discord zeigt dann „Spielt ' + esc(f.playName || f.title || 'Spielname') + '“</em>', 20, 'z. B. 1234567890123456789')}</div>
    <p class="mut" style="margin:6px 0 0">Vorschau: <b>Spielt ${esc(f.playName || f.title || '…')}</b>${f.richDefault ? ' · ' + esc(f.richDefault) : ''}. Ein eigener Status aus dem Spiel (SDK, z. B. „Level 14“) ersetzt den Standard-Status.</p></div>
  <div class="box"><h3>Bilder &amp; Videos</h3><div class="f3">${mediaBox('cover', 'Cover (hoch, 3:4)')}${mediaBox('hero', 'Banner (breit, 16:9)')}${mediaBox('logo', 'Logo (optional, durchsichtig)')}</div>${mediaBox('screenshots', 'Screenshots', true)}${mediaBox('videos', 'Videos (MP4, max. 25 MB)', true)}</div>
  <div class="box"><h3>Preis</h3><div class="seg">${[['0', 'Kostenlos'], ['1', 'Kostenpflichtig']].map(([v, l]) => `<button class="${(p.paid ? '1' : '0') === v ? 'on' : ''}" data-sx="paid" data-v="${v}">${l}</button>`).join('')}</div>
    ${p.paid ? `<div class="f3" style="margin-top:14px"><label class="fl">Preis<input class="in" data-gp="price" inputmode="decimal" maxlength="9" value="${esc(p.price != null ? String(p.price).replace('.', ',') : '')}" placeholder="9,99"></label><label class="fl">Währung<select class="in" data-gp="currency">${['EUR', 'USD', 'CHF', 'GBP', 'RUB'].map((c) => `<option ${(p.currency || 'EUR') === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label><label class="fl">Angebotspreis <em>optional</em><input class="in" data-gp="salePrice" inputmode="decimal" maxlength="9" value="${esc(p.salePrice ? String(p.salePrice).replace('.', ',') : '')}"></label></div>
      <div class="f3"><label class="fl">Angebot ab<input class="in" type="date" data-gp="saleFrom" value="${dval(p.saleFrom)}"></label><label class="fl">Angebot bis<input class="in" type="date" data-gp="saleUntil" value="${dval(p.saleUntil)}"></label><label class="fl">Name des Angebots<input class="in" data-gp="saleLabel" maxlength="40" value="${esc(p.saleLabel || '')}" placeholder="Launch-Angebot"></label></div>
      <div class="fl"><span>Zahlungsarten</span><div class="checks">${pms.map((pm) => `<label class="check"><input type="checkbox" data-gpm="${esc(pm.id)}" ${(p.methods || []).includes(pm.id) ? 'checked' : ''}> ${pmIcon(pm.type)} <span data-notr>${esc(pm.name)}</span></label>`).join('') || '<span class="mut">Zuerst unter „Zahlungsarten“ anlegen.</span>'}</div></div>` : '<p class="note">Jeder mit EngelCode-Konto kann das Spiel kostenlos spielen.</p>'}</div>
  <div class="box"><h3>Wartungsarbeiten</h3><label class="check"><input type="checkbox" data-gmt="active" ${f.maintenance?.active ? 'checked' : ''}> Wartung aktiv – das Spiel kann nicht gestartet werden</label><div class="f2"><label class="fl">Meldung<input class="in" data-gmt="message" maxlength="200" value="${esc(f.maintenance?.message || '')}" placeholder="Wir spielen gerade ein Update ein."></label><label class="fl">Voraussichtlich bis<input class="in" type="datetime-local" data-gmt="until" value="${esc((f.maintenance?.until || '').slice(0, 16))}"></label></div></div>
  <div class="box"><h3>Auch verfügbar <em class="mut" style="font-weight:500">Extra-Knöpfe, z. B. Android-App (APK) oder Browser</em></h3>${(f.links || []).map((l, i) => `<div class="f3 lrow2"><label class="fl">Titel<input class="in" data-gk="${i}.label" maxlength="50" value="${esc(l.label || '')}"></label><label class="fl">Adresse<input class="in" data-gk="${i}.url" maxlength="300" value="${esc(l.url || '')}" placeholder="https://"></label><label class="fl">Symbol<select class="in" data-gk="${i}.icon">${[['web', 'Browser'], ['android', 'Android'], ['win', 'Windows']].map(([v, n]) => `<option value="${v}" ${l.icon === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label><button class="btn sm danger" data-sx="lrm" data-i="${i}">✕</button></div>`).join('')}<button class="btn sm ghost" data-sx="ladd">＋ Knopf hinzufügen</button></div>
  <div class="box"><h3>Systemanforderungen</h3><div class="f2">${['minimum', 'recommended'].map((lvl) => `<div><b class="sub">${lvl === 'minimum' ? 'Mindestens' : 'Empfohlen'}</b>${rk.map(([k, l]) => `<label class="fl">${l}<input class="in" data-gr="${lvl}.${k}" maxlength="60" value="${esc((req[lvl] || {})[k] || '')}"></label>`).join('')}</div>`).join('')}</div></div>
  ${(f.dlcs || []).length ? `<div class="box"><h3>Erweiterungen (DLCs)</h3>${f.dlcs.map((d, i) => `<div class="dlcedit"><div class="f2"><label class="fl">Name<input class="in" data-gd="${i}.title" maxlength="60" value="${esc(d.title || '')}"></label><label class="fl">Preis-Text <em>wenn kostenlos</em><input class="in" data-gd="${i}.price" maxlength="20" value="${esc(d.price || '')}"></label></div><label class="fl">Beschreibung<textarea class="in" data-gd="${i}.description" maxlength="800" rows="3">${esc(d.description || '')}</textarea></label>
    <div class="f3"><label class="check"><input type="checkbox" data-gdp="${i}.paid" ${d.pricing?.paid ? 'checked' : ''}> Kostenpflichtig</label><label class="fl">Preis<input class="in" data-gdp="${i}.price" inputmode="decimal" value="${esc(d.pricing?.price ? String(d.pricing.price).replace('.', ',') : '')}"></label><label class="fl">Angebotspreis<input class="in" data-gdp="${i}.salePrice" inputmode="decimal" value="${esc(d.pricing?.salePrice ? String(d.pricing.salePrice).replace('.', ',') : '')}"></label></div></div>`).join('')}<p class="note">Zahlungsarten der DLCs = die des Spiels.</p></div>` : ''}
  ${(f.history || []).length ? `<div class="box"><h3>Patch Notes</h3><p class="note">Texte der Versionen nachträglich verbessern – erscheinen auf der Website und im Launcher.</p>${f.history.slice(0, 10).map((h, i) => `<label class="fl">Version <span data-notr>${esc(h.version)}</span> · ${dateShort(h.date)}<textarea class="in" data-gh="${i}" maxlength="4000" rows="4">${esc(h.changelog || '')}</textarea></label>`).join('')}</div>` : ''}
  <div class="btnrow"><button class="btn primary lg" data-sx="savegame">Speichern</button>${!isNew ? '<button class="btn danger" data-sx="delgame">Spiel löschen</button>' : ''}</div>`;
}
function get(o, path) { return path.split('.').reduce((a, k) => (a == null ? a : a[k]), o); }
function readGameForm() {
  const f = ST.form; if (!f) return;
  $$('[data-g]').forEach((el) => { const k = el.dataset.g; if (k === 'demo.note') { if (f.demo) f.demo.note = el.value.trim(); return; } f[k] = el.type === 'checkbox' ? el.checked : el.value; });
  f.tags = String(f.tagsText || '').split(',').map((s) => s.trim()).filter(Boolean);
  if ($('[data-gm]')) f.modes = $$('[data-gm]').filter((x) => x.checked).map((x) => x.dataset.gm);
  if ($('[data-gl]')) f.languages = $$('[data-gl]').filter((x) => x.checked).map((x) => x.dataset.gl);
  f.maintenance = f.maintenance || { active: false, message: '' }; $$('[data-gmt]').forEach((el) => { f.maintenance[el.dataset.gmt] = el.type === 'checkbox' ? el.checked : el.value; });
  $$('[data-gp]').forEach((el) => { f.pricing[el.dataset.gp] = el.value; }); if ($('[data-gpm]')) f.pricing.methods = $$('[data-gpm]').filter((x) => x.checked).map((x) => x.dataset.gpm);
  $$('[data-gr]').forEach((el) => { const [l, k] = el.dataset.gr.split('.'); f.requirements[l] = f.requirements[l] || {}; f.requirements[l][k] = el.value; });
  $$('[data-gk]').forEach((el) => { const [i, k] = el.dataset.gk.split('.'); f.links[i][k] = el.value; });
  $$('[data-gd]').forEach((el) => { const [i, k] = el.dataset.gd.split('.'); f.dlcs[i][k] = el.value; });
  $$('[data-gdp]').forEach((el) => { const [i, k] = el.dataset.gdp.split('.'); const d = f.dlcs[i]; d.pricing = d.pricing || {}; d.pricing[k] = el.type === 'checkbox' ? el.checked : el.value; });
  $$('[data-gh]').forEach((el) => { f.history[+el.dataset.gh].changelog = el.value; });
}
function openGame(id) {
  const g = id ? clone((C().games || []).find((x) => x.id === id)) : { id: '', title: '', status: 'comingsoon', developer: 'EngelCode', modes: ['single'], languages: ['de'], tags: [], links: [], dlcs: [], screenshots: [], videos: [], featured: true };
  g.tagsText = (g.tags || []).join(', '); g.links = g.links || []; g.dlcs = g.dlcs || [];
  ST.edit = { id: id || null }; ST.form = g; ST.tab = 'games'; showTab();
}
async function saveGame() {
  readGameForm(); const f = ST.form; const isNew = !ST.edit.id;
  if (!f.title.trim()) return toast('Bitte einen Titel eintragen.', 'error');
  if (!f.hidden && String(f.age ?? '') === '') return toast('Bitte das Alter angeben. Es erscheint beim Spiel und auf der Jugendschutz-Seite.', 'error');
  if (isNew) { f.id = String(f.id || f.title).toLowerCase().normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 30); if (!f.id) return toast('Bitte eine Kennung eintragen.', 'error'); if ((C().games || []).some((g) => g.id === f.id)) return toast('Diese Kennung gibt es schon.', 'error'); }
  // Preis prüfen
  const p = f.pricing; let pricing = { paid: false };
  if (p.paid) {
    const price = num(p.price), sale = num(p.salePrice);
    if (!(price > 0)) return toast('Bitte einen Preis über 0 eintragen.', 'error'); if (sale && sale >= price) return toast('Der Angebotspreis muss kleiner sein.', 'error');
    if (!(p.methods || []).length) return toast('Bitte mindestens eine Zahlungsart aktivieren.', 'error');
    if (sale && p.saleFrom && p.saleUntil && p.saleFrom > p.saleUntil) return toast('Das Angebot endet vor seinem Start.', 'error');
    pricing = { paid: true, price, currency: p.currency || 'EUR', salePrice: sale || null, saleFrom: sale && p.saleFrom ? p.saleFrom : null, saleUntil: sale && p.saleUntil ? p.saleUntil : null, saleLabel: sale ? (p.saleLabel || '').trim() : '', methods: p.methods };
  }
  if (f.discordAppId && !/^\d{17,20}$/.test(String(f.discordAppId).trim())) return toast('Die Discord-Application-ID besteht nur aus 17–20 Ziffern.', 'error');
  for (const l of f.links) if (l.url && !/^https?:\/\//i.test(l.url)) return toast(`Link „${l.label}“: Die Adresse muss mit https:// beginnen.`, 'error');
  const mt = f.maintenance || {}; const maint = { active: !!mt.active, message: String(mt.message || '').trim(), until: mt.until ? new Date(mt.until).toISOString() : null };
  const ok = await run('Speichere ' + f.title, async () => {
    const fields = { title: f.title.trim(), tagline: f.tagline || '', description: f.description || '', genre: f.genre || '', developer: f.developer || 'EngelCode', releaseDate: f.releaseDate || '', status: f.status, age: f.age || '', ageWhy: String(f.ageWhy || '').trim(), tags: f.tags, featured: !!f.featured, hidden: !!f.hidden, markNew: !!f.markNew, offlineMode: !!f.offlineMode,
      modes: f.modes, languages: f.languages, priority: parseInt(f.priority, 10) || 0, cover: f.cover || '', hero: f.hero || '', logo: f.logo || '', screenshots: f.screenshots || [], videos: f.videos || [], pricing, maintenance: maint,
      links: f.links.filter((l) => l.url), requirements: f.requirements,
      playName: String(f.playName || '').trim(), richDefault: String(f.richDefault || '').trim(), discordAppId: String(f.discordAppId || '').trim() };
    const tmp = { ...fields, _tr: clone((C().games || []).find((x) => x.id === f.id)?._tr) || {} };
    for (const k of ['tagline', 'description', 'genre']) for (const l of ['en', 'ru']) { const old = (C().games || []).find((x) => x.id === f.id); if (old && old[`${k}_${l}`]) tmp[`${k}_${l}`] = old[`${k}_${l}`]; }
    await translateNote([[tmp, TRF.game], [tmp.maintenance, TRF.maint], ...tmp.links.map((l) => [l, TRF.link])]);
    if (f.demo && f.demo.note) await translateNote([[f.demo, ['note']]]);
    const hist = (f.history || []).map((h) => ({ ...h })); for (const h of hist.slice(0, 3)) await translateNote([[h, TRF.hist]]);
    const dlcs = (f.dlcs || []).map((d) => { const dp = d.pricing || {}; const paid = !!dp.paid; return { ...d, pricing: paid ? { paid: true, price: num(dp.price), salePrice: num(dp.salePrice) || null, currency: pricing.currency || 'EUR', methods: pricing.methods || (C().payments || []).map((x) => x.id) } : { paid: false } }; });
    for (const d of dlcs) await translateNote([[d, TRF.dlc]]);
    await GH.updateCatalog((c) => {
      c.games = c.games || []; let g = c.games.find((x) => x.id === f.id);
      if (!g) { g = { id: f.id, history: [], dlcs: [] }; c.games.push(g); }
      Object.assign(g, tmp); for (const k of ['playName', 'richDefault', 'discordAppId', 'ageWhy']) if (!g[k]) { delete g[k]; delete g[k + '_en']; delete g[k + '_ru']; } if (hist.length) g.history = hist; if (dlcs.length) g.dlcs = dlcs.map((d) => ({ ...(g.dlcs || []).find((x) => x.id === d.id), ...d }));
      if (g.demo && f.demo && (f.demo.note || '') !== (g.demo.note || '')) { g.demo.note = String(f.demo.note || '').slice(0, 300); for (const l of ['en', 'ru']) if (f.demo['note_' + l]) g.demo['note_' + l] = f.demo['note_' + l]; else delete g.demo['note_' + l]; }
      g.updated = new Date().toISOString(); delete g.tagsText;
    }, `Website-Studio: ${f.title}`);
  });
  if (ok) { ST.edit = { id: f.id }; ST.form = null; openGame(f.id); }
}
async function uploadMedia(key, files) {
  const f = ST.form; readGameForm(); const gid = f.id || String(f.title || 'neu').toLowerCase().replace(/[^\w]+/g, '-');
  for (const file of files) {
    const lim = key === 'videos' ? 25 : 10; if (file.size > lim * 1024 * 1024) { toast(`${file.name} ist zu groß (max. ${lim} MB).`, 'error'); continue; }
    const name = `${uid('w')}-${file.name.toLowerCase().replace(/[^\w.]+/g, '-')}`; const path = `media/${gid}/${name}`;
    toast(`Lade ${file.name} hoch …`);
    try { await GH.putBytes(path, new Uint8Array(await file.arrayBuffer()), `Medien: ${gid}/${name}`); const url = GH.rawUrl(path);
      if (['screenshots', 'videos'].includes(key)) f[key] = [...(f[key] || []), url]; else f[key] = url; }
    catch (e) { toast(e.message, 'error'); }
  }
  toast('Hochgeladen – zum Übernehmen „Speichern“ klicken.', 'ok'); showTab();
}

// ---------- Wartung (schnell) ----------
function tMaint() {
  return `<h1 class="sh">Wartungsarbeiten</h1><p class="mut">Ist die Wartung aktiv, kann das Spiel im Launcher nicht gestartet werden – laufende Spiele zeigen die Meldung an. Änderungen sind in wenigen Sekunden überall da.</p>
    ${(C().games || []).map((g) => `<div class="box"><div class="shrow"><h3 data-notr>${esc(g.title)}</h3><label class="switch"><input type="checkbox" data-mt="${esc(g.id)}" ${g.maintenance?.active ? 'checked' : ''}><i></i></label></div>
      <div class="f2"><label class="fl">Meldung<input class="in" data-mtm="${esc(g.id)}" maxlength="200" value="${esc(g.maintenance?.message || '')}" placeholder="Wir spielen gerade ein Update ein."></label><label class="fl">Voraussichtlich bis<input class="in" type="datetime-local" data-mtu="${esc(g.id)}" value="${esc((g.maintenance?.until || '').slice(0, 16))}"></label></div>
      <button class="btn sm primary" data-sx="savemaint" data-id="${esc(g.id)}">${g.maintenance?.active ? 'Meldung aktualisieren' : 'Speichern'}</button></div>`).join('')}`;
}
async function saveMaint(id, forceActive) {
  const active = forceActive ?? $(`[data-mt="${CSS.escape(id)}"]`).checked; const message = $(`[data-mtm="${CSS.escape(id)}"]`).value.trim(); const u = $(`[data-mtu="${CSS.escape(id)}"]`).value;
  const mt = { active, message, until: u ? new Date(u).toISOString() : null };
  await run(`Wartung ${active ? 'an' : 'aus'}`, async () => {
    await GH.updateCatalog((c) => { const g = c.games.find((x) => x.id === id); if (g) g.maintenance = { ...mt, _tr: (g.maintenance || {})._tr }; }, `Wartung ${active ? 'an' : 'aus'}: ${id}`);
    if (active && message) { const t = { ...mt }; await translateNote([[t, TRF.maint]]); if (t.message_en) await GH.updateCatalog((c) => { const g = c.games.find((x) => x.id === id); if (g && g.maintenance?.message === message) Object.assign(g.maintenance, t); }, `Wartung übersetzt: ${id}`); }
  });
  showTab();
}

// ---------- Ankündigungen ----------
function tNews() {
  if (ST.newsEdit) { const a = ST.newsEdit; return `<a class="back" data-sx="newsback">← Ankündigungen</a><h1 class="sh">${a.id ? 'Ankündigung bearbeiten' : 'Neue Ankündigung'}</h1><div class="box">
    <label class="fl">Titel<input class="in" id="nT" maxlength="90" value="${esc(a.title || '')}"></label><label class="fl">Text <em>Markdown</em><textarea class="in" id="nX" maxlength="3000" rows="10">${esc(a.text || '')}</textarea></label>
    <div class="f3"><label class="fl">Spiel<select class="in" id="nG"><option value="">– Allgemein –</option>${(C().games || []).map((g) => `<option value="${esc(g.id)}" ${a.gameId === g.id ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}</select></label><label class="fl">Wichtigkeit<select class="in" id="nL"><option value="normal">Normal</option><option value="important" ${a.level === 'important' ? 'selected' : ''}>Wichtig</option></select></label>
      <div class="fl"><span>Bild <em>optional</em></span><div class="media">${a.image ? `<div class="mitem"><img src="${esc(a.image)}"><button data-sx="nimgrm">✕</button></div>` : ''}<label class="madd"><input type="file" accept="image/*" data-up="news" hidden>＋ Bild</label></div></div></div>
    <div class="checks">${[['showOnWeb', 'Auf der Website'], ['showInLauncher', 'Im Launcher'], ['showInGame', 'Im Spiel einblenden']].map(([k, l]) => `<label class="check"><input type="checkbox" data-nf="${k}" ${a[k] !== false ? 'checked' : ''}> ${l}</label>`).join('')}<label class="check"><input type="checkbox" id="nMail" ${a.mail ? 'checked' : ''}> Auch per E-Mail schicken</label></div>
    <div class="btnrow"><button class="btn primary lg" data-sx="savenews">${a.id ? 'Speichern' : 'Veröffentlichen'}</button>${a.id ? '<button class="btn danger" data-sx="delnews">Löschen</button>' : ''}</div></div>`; }
  const list = C().announcements || [];
  return `<div class="shrow"><h1 class="sh">Ankündigungen</h1><button class="btn primary" data-sx="newnews">＋ Neue Ankündigung</button></div>
    <div class="slist">${list.map((a) => `<div class="srow"><div><b data-notr>${esc(a.title)}</b><small>${dateShort(a.date)}${a.level === 'important' ? ' · Wichtig' : ''}${a.gameId ? ' · ' + esc(Catalog.game(a.gameId)?.title || a.gameId) : ''}</small></div><button class="btn sm" data-sx="editnews" data-id="${esc(a.id)}">Bearbeiten</button></div>`).join('') || '<p class="mut">Noch keine Ankündigungen.</p>'}</div>`;
}
async function saveNews() {
  const a = ST.newsEdit; a.title = $('#nT').value.trim(); a.text = $('#nX').value.trim(); a.gameId = $('#nG').value || null; a.level = $('#nL').value;
  $$('[data-nf]').forEach((el) => { a[el.dataset.nf] = el.checked; }); const mail = $('#nMail').checked; delete a.mail;
  if (!a.title || !a.text) return toast('Bitte Titel und Text eintragen.', 'error');
  const isNew = !a.id; if (isNew) { a.id = uid('n'); a.date = new Date().toISOString(); }
  const ok = await run(isNew ? 'Veröffentliche Ankündigung' : 'Speichere Ankündigung', async () => {
    const t = clone(a); await translateNote([[t, TRF.news]]);
    await GH.updateCatalog((c) => { c.announcements = c.announcements || []; const i = c.announcements.findIndex((x) => x.id === t.id); if (i >= 0) c.announcements[i] = { ...c.announcements[i], ...t }; else c.announcements.unshift(t); }, `Ankündigung: ${t.title}`);
  });
  if (ok) { ST.newsEdit = null; if (mail) { ST.camp = await campFrom('news|' + a.id); ST.campLang = 'de'; campSave(); ST.tab = 'mailing'; toast('Gespeichert. Prüf jetzt die E-Mail und schick sie ab.', 'ok'); } showTab(); }
}

// ---------- Werbung ----------
function tAds() {
  if (ST.adEdit) { const p = ST.adEdit; const prods = []; for (const g of C().games || []) { prods.push([g.id, g.title]); for (const d of g.dlcs || []) prods.push([`${g.id}--${d.id}`, `${g.title} – ${d.title}`]); }
    return `<a class="back" data-sx="adback">← Werbung</a><h1 class="sh">${p._new ? 'Neue Werbung' : 'Werbung bearbeiten'}</h1><div class="box">
    <div class="seg">${[['own', 'Eigene Werbung'], ['sponsor', 'Sponsor / Partner']].map(([v, l]) => `<button class="${(p.kind || 'own') === v ? 'on' : ''}" data-sx="adkind" data-v="${v}">${l}</button>`).join('')}</div>
    <div class="f2" style="margin-top:14px"><label class="fl">Titel<input class="in" data-a="title" maxlength="60" value="${esc(p.title || '')}"></label><label class="fl">Badge <em>z. B. Bald verfügbar</em><input class="in" data-a="badge" maxlength="40" value="${esc(p.badge || '')}"></label></div>
    <label class="fl">Text<textarea class="in" data-a="text" maxlength="300" rows="3">${esc(p.text || '')}</textarea></label>
    ${p.kind === 'sponsor' ? `<label class="fl">Sponsor-Name<input class="in" data-a="sponsor" maxlength="40" value="${esc(p.sponsor || '')}"></label>` : ''}
    <div class="fl"><span>Bild</span><div class="media">${p.image ? `<div class="mitem wide"><img src="${esc(p.image)}"><button data-sx="aimgrm">✕</button></div>` : ''}<label class="madd"><input type="file" accept="image/*" data-up="ad" hidden>＋ Bild (breit, 16:7)</label></div></div>
    <div class="f3"><label class="fl">Produkt verknüpfen <em>zeigt Live-Preis &amp; Rabatt</em><select class="in" data-a="product"><option value="">– keins –</option>${prods.map(([v, l]) => `<option value="${esc(v)}" ${p.product === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label><label class="fl">Preis-Text <em>ohne Produkt</em><input class="in" data-a="priceText" maxlength="30" value="${esc(p.priceText || '')}" placeholder="2,99 €"></label><div class="f2" style="gap:10px"><label class="fl">Alter Preis<input class="in" data-a="oldPrice" maxlength="30" value="${esc(p.oldPrice || '')}"></label><label class="fl">Rabatt-Badge<input class="in" data-a="discount" maxlength="12" value="${esc(p.discount || '')}" placeholder="−40 %"></label></div></div>
    <div class="fl"><span>Knöpfe</span>${(p.buttons || []).map((b, i) => `<div class="f3 lrow2"><label class="fl">Text<input class="in" data-ab="${i}.label" maxlength="30" value="${esc(b.label || '')}"></label><label class="fl">Adresse<input class="in" data-ab="${i}.url" maxlength="300" value="${esc(b.url || '')}" placeholder="https://"></label><span></span><button class="btn sm danger" data-sx="abrm" data-i="${i}">✕</button></div>`).join('')}<button class="btn sm ghost" data-sx="abadd" style="align-self:flex-start">＋ Knopf</button></div>
    <div class="f3"><label class="fl">Platz im Launcher<select class="in" data-a="place"><option value="">Unten im Store</option><option value="top" ${p.place === 'top' ? 'selected' : ''}>Oben als Banner</option></select></label><label class="fl">Anzeigen bis <em>optional</em><input class="in" type="date" data-a="until" value="${dval(p.until)}"></label><div class="checks"><label class="check"><input type="checkbox" data-ac="active" ${p.active !== false ? 'checked' : ''}> Aktiv</label><label class="check"><input type="checkbox" data-ac="web" ${p.web !== false ? 'checked' : ''}> Auf der Website</label></div></div>
    <div class="btnrow"><button class="btn primary lg" data-sx="savead">Speichern</button>${!p._new ? '<button class="btn danger" data-sx="delad">Löschen</button>' : ''}</div></div>`; }
  const list = C().promos || [];
  return `<div class="shrow"><h1 class="sh">Werbung</h1><button class="btn primary" data-sx="newad">＋ Neue Werbung</button></div><div class="slist">${list.map((p) => `<div class="srow">${p.image ? `<img class="wide" src="${esc(p.image)}" alt="">` : ''}<div><b data-notr>${esc(p.title)}</b><small>${p.kind === 'sponsor' ? 'Sponsor' : 'Eigene'}${p.active === false ? ' · pausiert' : ''}${p.until ? ' · bis ' + dateShort(p.until) : ''}</small></div><button class="btn sm" data-sx="editad" data-id="${esc(p.id)}">Bearbeiten</button></div>`).join('') || '<p class="mut">Noch keine Werbung.</p>'}</div>`;
}
function readAd() { const p = ST.adEdit; $$('[data-a]').forEach((el) => { p[el.dataset.a] = el.value; }); $$('[data-ac]').forEach((el) => { p[el.dataset.ac] = el.checked; }); $$('[data-ab]').forEach((el) => { const [i, k] = el.dataset.ab.split('.'); p.buttons[i][k] = el.value; }); }
async function saveAd() {
  readAd(); const p = ST.adEdit; if (!p.title.trim()) return toast('Bitte einen Titel eintragen.', 'error');
  for (const b of p.buttons || []) if (b.url && !/^https?:\/\//i.test(b.url)) return toast('Knopf-Adressen müssen mit https:// beginnen.', 'error');
  const ok = await run('Speichere Werbung', async () => {
    const t = clone(p); delete t._new; t.buttons = (t.buttons || []).filter((b) => b.url && b.label); t.until = t.until || null;
    await translateNote([[t, TRF.promo], ...t.buttons.map((b) => [b, TRF.btn])]);
    await GH.updateCatalog((c) => { c.promos = c.promos || []; const i = c.promos.findIndex((x) => x.id === t.id); if (i >= 0) c.promos[i] = t; else c.promos.push(t); }, `Werbung: ${t.title}`);
  });
  if (ok) { ST.adEdit = null; showTab(); }
}

// ---------- Zahlungsarten ----------
const PMT = [['paypal', 'PayPal (PayPal.me-Link)'], ['link', 'Bezahl-Link (Stripe, Ko-fi, Shop …)'], ['bank', 'Überweisung'], ['key', 'Spielschlüssel einlösen']];
function tPayments() {
  ST.pay = ST.pay || clone(C().payments || []);
  return `<h1 class="sh">Zahlungsarten</h1><p class="mut">Hier anlegen, dann beim Spiel unter „Preis“ aktivieren. Kaufanfragen siehst du unter „Verkäufe“.</p>
    ${ST.pay.map((p, i) => `<div class="box ${p.active === false ? 'off' : ''}"><div class="f3"><label class="fl">Art<select class="in" data-pm="${i}.type">${PMT.map(([v, l]) => `<option value="${v}" ${p.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label class="fl">Name für Käufer<input class="in" data-pm="${i}.name" maxlength="40" value="${esc(p.name || '')}"></label><label class="check" style="align-self:end"><input type="checkbox" data-pmc="${i}" ${p.active !== false ? 'checked' : ''}> Aktiv</label></div>
      ${['paypal', 'link'].includes(p.type) ? `<label class="fl">Link<input class="in" data-pm="${i}.url" maxlength="400" value="${esc(p.url || '')}" placeholder="${p.type === 'paypal' ? 'https://paypal.me/deinname' : 'https://…?betrag={preis}&zweck={ref}'}" data-notr></label>` : ''}
      ${p.type === 'bank' ? `<label class="fl">Bankdaten<textarea class="in" data-pm="${i}.info" maxlength="600" rows="3">${esc(p.info || '')}</textarea></label>` : ''}
      <label class="fl">Hinweis für Käufer<input class="in" data-pm="${i}.note" maxlength="200" value="${esc(p.note || '')}"></label><div style="text-align:right"><button class="btn sm danger" data-sx="pmrm" data-i="${i}">Entfernen</button></div></div>`).join('') || '<p class="mut">Noch keine Zahlungsarten.</p>'}
    <div class="btnrow">${PMT.map(([v, l]) => `<button class="btn sm ghost" data-sx="pmadd" data-t="${v}">＋ ${pmIcon(v)} ${l.split(' (')[0]}</button>`).join('')}</div><div class="btnrow"><button class="btn primary lg" data-sx="savepm">Speichern</button></div>`;
}
function readPm() { $$('[data-pm]').forEach((el) => { const [i, k] = el.dataset.pm.split('.'); ST.pay[i][k] = el.value; }); $$('[data-pmc]').forEach((el) => { ST.pay[+el.dataset.pmc].active = el.checked; }); }
async function savePm() {
  readPm();
  for (const p of ST.pay) { if (!p.name.trim()) return toast('Bitte jeder Zahlungsart einen Namen geben.', 'error'); if (['paypal', 'link'].includes(p.type) && !/^https:\/\//i.test(p.url || '')) return toast(`„${p.name}“: Link mit https:// eintragen.`, 'error'); if (p.type === 'bank' && !String(p.info || '').trim()) return toast(`„${p.name}“: Bankdaten eintragen.`, 'error'); }
  const ok = await run('Speichere Zahlungsarten', async () => { const list = clone(ST.pay); for (const p of list) await translateNote([[p, TRF.payment]]); await GH.updateCatalog((c) => { c.payments = list; }, 'Zahlungsarten (Website)'); });
  if (ok) { ST.pay = null; showTab(); }
}

// ---------- Rabatte & Aktionen ----------
function products() { const out = []; for (const g of C().games || []) { if (isPaid(g)) out.push([g.id, g.title]); for (const d of g.dlcs || []) if (isPaid(d)) out.push([`${g.id}--${d.id}`, `${g.title} – ${d.title}`]); } return out; }
function tDeals() {
  ST.deals = ST.deals || { sales: clone(C().sales || []), coupons: clone(C().coupons || []) }; const D = ST.deals; const now = Date.now();
  const stat = (e) => (e.active === false ? '<span class="pill">Pausiert</span>' : !Pricing.inRange(e.from, e.until, now) ? (Pricing.ts(e.from) > now ? '<span class="pill">Geplant</span>' : '<span class="pill">Abgelaufen</span>') : '<span class="pill ok">Läuft</span>');
  const items = (kind, i, sel) => `<select class="in" multiple size="4" data-di="${kind}.${i}">${products().map(([v, l]) => `<option value="${esc(v)}" ${(sel || []).includes(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `<h1 class="sh">Rabatte &amp; Aktionen</h1><p class="mut">Sales senken den Preis automatisch und erscheinen als Banner. Rabattcodes geben Käufer beim Bezahlen ein. Es gilt immer der günstigste Preis, ein Code kommt obendrauf.</p>
    <h2 class="h2">Sales</h2>${D.sales.map((e, i) => `<div class="box"><div class="shrow"><b data-notr>${esc(e.title || 'Neue Aktion')}</b>${stat(e)}</div><div class="f3"><label class="fl">Name<input class="in" data-ds="${i}.title" maxlength="50" value="${esc(e.title || '')}"></label><label class="fl">Rabatt %<input class="in" type="number" min="1" max="95" data-ds="${i}.pct" value="${esc(e.pct || '')}"></label><div class="checks"><label class="check"><input type="checkbox" data-dsc="${i}.active" ${e.active !== false ? 'checked' : ''}> Aktiv</label><label class="check"><input type="checkbox" data-dsc="${i}.banner" ${e.banner !== false ? 'checked' : ''}> Banner</label></div></div>
      <div class="f3"><label class="fl">Von<input class="in" type="date" data-ds="${i}.from" value="${dval(e.from)}"></label><label class="fl">Bis<input class="in" type="date" data-ds="${i}.until" value="${dval(e.until)}"></label><label class="fl">Banner-Text<input class="in" data-ds="${i}.text" maxlength="200" value="${esc(e.text || '')}"></label></div>
      <div class="fl"><span>Gilt für <em>nichts markiert = alles · Strg für mehrere</em></span>${items('sales', i, e.items)}</div><div style="text-align:right"><button class="btn sm danger" data-sx="drm" data-k="sales" data-i="${i}">Entfernen</button></div></div>`).join('') || '<p class="mut">Noch keine Aktionen.</p>'}
    <button class="btn ghost" data-sx="dadd" data-k="sales">＋ Sale</button>
    <h2 class="h2">Rabattcodes</h2>${D.coupons.map((c, i) => `<div class="box"><div class="shrow"><b data-notr>${esc(c.h ? c.hint : c.code || 'Neuer Code')}</b>${stat(c)}</div><div class="f3">${c.h ? `<div class="fl"><span>Code</span><div class="in ro" data-notr>${esc(c.hint)}</div></div>` : `<label class="fl">Code<input class="in" data-dc="${i}.code" maxlength="30" value="${esc(c.code || '')}" placeholder="WINTER20" data-notr></label>`}<label class="fl">Rabatt %<input class="in" type="number" min="0" max="100" data-dc="${i}.pct" value="${esc(c.pct || '')}"></label><label class="fl">oder Betrag €<input class="in" inputmode="decimal" data-dc="${i}.amount" value="${esc(c.amount ? String(c.amount).replace('.', ',') : '')}"></label></div>
      <div class="f3"><label class="fl">Gültig ab<input class="in" type="date" data-dc="${i}.from" value="${dval(c.from)}"></label><label class="fl">Gültig bis<input class="in" type="date" data-dc="${i}.until" value="${dval(c.until)}"></label><label class="check" style="align-self:end"><input type="checkbox" data-dcc="${i}" ${c.active !== false ? 'checked' : ''}> Aktiv</label></div>
      <label class="fl">Notiz (nur für dich)<input class="in" data-dc="${i}.label" maxlength="50" value="${esc(c.label || '')}"></label><div class="fl"><span>Gilt für</span>${items('coupons', i, c.items)}</div><div style="text-align:right"><button class="btn sm danger" data-sx="drm" data-k="coupons" data-i="${i}">Entfernen</button></div></div>`).join('') || '<p class="mut">Noch keine Rabattcodes.</p>'}
    <button class="btn ghost" data-sx="dadd" data-k="coupons">＋ Rabattcode</button><div class="btnrow"><button class="btn primary lg" data-sx="savedeals">Speichern</button></div>`;
}
function readDeals() {
  const D = ST.deals; $$('[data-ds]').forEach((el) => { const [i, k] = el.dataset.ds.split('.'); D.sales[i][k] = el.value; }); $$('[data-dsc]').forEach((el) => { const [i, k] = el.dataset.dsc.split('.'); D.sales[i][k] = el.checked; });
  $$('[data-dc]').forEach((el) => { const [i, k] = el.dataset.dc.split('.'); D.coupons[i][k] = el.value; }); $$('[data-dcc]').forEach((el) => { D.coupons[+el.dataset.dcc].active = el.checked; });
  $$('[data-di]').forEach((el) => { const [kind, i] = el.dataset.di.split('.'); D[kind][i].items = [...el.selectedOptions].map((o) => o.value); });
}
async function saveDeals() {
  readDeals(); const D = ST.deals;
  for (const e of D.sales) { if (!String(e.title).trim()) return toast('Bitte jeder Aktion einen Namen geben.', 'error'); const p = parseInt(e.pct, 10); if (!(p >= 1 && p <= 95)) return toast('Rabatt zwischen 1 und 95 %.', 'error'); if (e.from && e.until && e.from > e.until) return toast(`„${e.title}“: Ende vor Start.`, 'error'); }
  const seen = new Set(); const coupons = [];
  for (const c of D.coupons) {
    const code = (c.h ? c.hint : String(c.code || '')).trim().toUpperCase(); if (!c.h && !/^[A-Z0-9-]{4,30}$/.test(code)) return toast('Rabattcode: 4–30 Zeichen (Buchstaben, Zahlen, Bindestrich).', 'error');
    if (seen.has(code)) return toast(`Der Code ${code} ist doppelt.`, 'error'); seen.add(code);
    const amount = num(c.amount); const pct = amount ? 0 : parseInt(c.pct, 10) || 0; if (!amount && !(pct > 0)) return toast(`${code}: Prozent oder Betrag eintragen.`, 'error');
    coupons.push({ h: c.h || (await sha256hex('ec-coupon:' + code)), hint: code, label: c.label || '', pct: Math.min(100, pct), amount, from: c.from || null, until: c.until || null, items: c.items || [], active: c.active !== false });
  }
  const sales = D.sales.map((e) => ({ id: e.id || uid('sale'), title: e.title.trim(), text: e.text || '', pct: parseInt(e.pct, 10), from: e.from || null, until: e.until || null, items: e.items || [], banner: e.banner !== false, active: e.active !== false }));
  const ok = await run('Speichere Rabatte', async () => { for (const s of sales) await translateNote([[s, TRF.sale]]); await GH.updateCatalog((c) => { c.sales = sales; c.coupons = coupons; }, 'Rabatte & Aktionen (Website)'); });
  if (ok) { ST.deals = null; showTab(); }
}

// ---------- Verkäufe (Firebase – nur Owner) ----------
async function tSales() {
  let d; try { d = (await DB.get('purchases')) || {}; } catch (e) { return `<h1 class="sh">Verkäufe</h1><div class="callout">${e.status === 401 ? 'Die Firebase-Regeln für Käufe fehlen noch (siehe Chat mit Claude).' : esc(e.message)}</div>`; }
  const keys = (await DB.get('keys').catch(() => null)) || {};
  const list = []; for (const [u, gs] of Object.entries(d)) for (const [g, p] of Object.entries(gs || {})) if (p && !p.canceled) list.push({ uid: u, game: g, code: codeOf(u), ...p });
  list.sort((a, b) => (b.t || 0) - (a.t || 0)); ST.salesList = list;
  const f = ST.salesFilter || 'pending'; const shown = list.filter((p) => (f === 'all' ? true : p.status === f));
  const title = (id) => { const [g, dd] = id.split('--'); const G = Catalog.game(g); if (!G) return id; const D = dd && (G.dlcs || []).find((x) => x.id === dd); return D ? `${G.title} – ${D.title}` : G.title; };
  const sum = list.filter((p) => p.status === 'done').reduce((a, p) => a + (p.price || 0), 0); const kl = Object.entries(keys).map(([h, k]) => ({ h, ...k })).sort((a, b) => (b.created || 0) - (a.created || 0));
  return `<h1 class="sh">Verkäufe</h1><div class="stats">${[[list.filter((p) => p.status === 'pending').length, 'Offene Anfragen'], [list.filter((p) => p.status === 'done').length, 'Verkauft'], [money(sum), 'Umsatz (bestätigt)'], [`${kl.filter((k) => k.usedBy).length}/${kl.length}`, 'Schlüssel eingelöst']].map(([n, l]) => `<div class="stat"><b data-notr>${n}</b><span>${l}</span></div>`).join('')}</div>
    <div class="box"><div class="shrow"><h3>Kaufanfragen</h3><div class="seg">${[['pending', 'Offen'], ['done', 'Freigeschaltet'], ['revoked', 'Entzogen'], ['rejected', 'Abgelehnt'], ['all', 'Alle']].map(([v, l]) => `<button class="${f === v ? 'on' : ''}" data-sx="sfilter" data-v="${v}">${l}${v !== 'all' ? ` (${list.filter((p) => p.status === v).length})` : ''}</button>`).join('')}</div></div>
      ${shown.map((p) => `<div class="sale"><div><b data-notr>${esc(p.name || '?')} <span class="mut">· ${esc(title(p.game))}</span></b><small data-notr>${money(p.price, p.currency)} · ${esc(p.methodName || p.method || '')} · Zweck <b class="sel">${esc(p.ref || '')}</b> · ${fmtTime(p.t)}</small><small data-notr>${p.email ? `<a href="https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(p.email)}" target="_blank" rel="noopener">${esc(p.email)}</a>` : 'E-Mail unbekannt'} · ${esc(p.code)}${p.note ? ' · ' + esc(p.note) : ''}</small></div>
        <div class="sa">${p.status === 'pending' ? `<button class="btn sm primary" data-sx="grant" data-u="${esc(p.uid)}" data-g="${esc(p.game)}">Freischalten</button><button class="btn sm" data-sx="reject" data-u="${esc(p.uid)}" data-g="${esc(p.game)}">Ablehnen</button>` : p.status === 'done' ? `<span class="pill ok">Freigeschaltet</span>${p.price > 0 ? (p.invoice ? `<button class="btn sm ghost" data-sx="reinv" data-u="${esc(p.uid)}" data-g="${esc(p.game)}" title="Rechnung erneut senden">🧾 ${esc(p.invoice)}</button>` : `<button class="btn sm" data-sx="reinv" data-u="${esc(p.uid)}" data-g="${esc(p.game)}">🧾 Rechnung senden</button>`) : ''}<button class="btn sm" data-sx="revoke" data-u="${esc(p.uid)}" data-g="${esc(p.game)}">Entziehen</button>` : `<span class="pill">${{ rejected: 'Abgelehnt', revoked: 'Entzogen' }[p.status] || esc(p.status)}</span><button class="btn sm ghost" data-sx="grant" data-u="${esc(p.uid)}" data-g="${esc(p.game)}">Wieder freischalten</button>`}</div></div>`).join('') || '<p class="mut">Keine Einträge.</p>'}</div>
    <div class="box"><h3>Spielschlüssel</h3><p class="note">Jeder Schlüssel funktioniert genau einmal. Den vollen Code siehst du nur direkt nach dem Erstellen.</p>${products().length ? `<div class="f3"><label class="fl">Produkt<select class="in" id="kGame">${products().map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('')}</select></label><label class="fl">Anzahl<input class="in" id="kNum" type="number" min="1" max="200" value="5"></label><button class="btn primary" data-sx="mkkeys" style="align-self:end;margin-bottom:14px">Erstellen</button></div>` : '<p class="mut">Zuerst ein Spiel kostenpflichtig stellen.</p>'}
      ${ST.newKeys ? `<div class="newkeys"><b>Neue Schlüssel – jetzt kopieren:</b><pre data-notr>${esc(ST.newKeys.join('\n'))}</pre><button class="btn sm primary" data-sx="copykeys">Alle kopieren</button></div>` : ''}
      <div class="klist">${kl.map((k) => `<div class="kv"><span data-notr>…${esc(k.hint || '')} · ${esc(title(k.game))} · ${fmtTime(k.created)}</span><b>${k.usedBy ? '<span class="pill ok">Eingelöst</span>' : `<span class="pill">Frei</span> <button class="btn sm ghost" data-sx="delkey" data-h="${esc(k.h)}">Löschen</button>`}</b></div>`).join('')}</div></div>
    <div class="box"><h3>Spieler freischalten oder beschenken</h3><div class="coupon"><input class="in" id="suQ" maxlength="40" placeholder="Spielername oder Freundescode"><button class="btn" data-sx="finduser">Suchen</button></div><div id="suOut"></div></div>`;
}
async function findUser(q) {
  q = String(q || '').trim(); let id = null;
  if (/^[A-Z0-9]{6}$/i.test(q)) id = await DB.get(`codes/${q.toUpperCase()}`).catch(() => null);
  if (!id) id = await DB.get(`names/${encodeURIComponent(keyOf(q))}`).catch(() => null);
  if (!id) throw new Error('Spieler nicht gefunden.');
  const [p, priv, mod, lic] = await Promise.all([DB.get(`players/${id}`).catch(() => null), DB.get(`private/${id}`).catch(() => null), DB.get(`moderation/${id}`).catch(() => null), DB.get(`licenses/${id}`).catch(() => null)]);
  const m = mod || {}; const b = m.ban;
  return { id, name: p?.name || priv?.name || '?', email: priv?.email || '', code: codeOf(id), seen: Math.max(p?.seen || 0, p?.hub?.t || 0), licenses: lic || {}, ban: b && (b.type === 'perma' || (b.until && b.until > Date.now())) ? b : null, warnings: Object.values(m.warnings || {}).length, history: Object.values(m.history || {}).sort((a, x) => (x.t || 0) - (a.t || 0)).slice(0, 15) };
}
async function saleAct(kind, u, g) {
  const p = (ST.salesList || []).find((x) => x.uid === u && x.game === g) || {};
  const msg = { grant: `${p.name || 'Diesem Spieler'} freischalten? Prüfe vorher, ob das Geld angekommen ist.`, reject: `Kaufanfrage von ${p.name || 'diesem Spieler'} ablehnen?`, revoke: 'Lizenz wieder entziehen (z. B. nach Rückbuchung)?' }[kind];
  if (!confirm(msg)) return;
  try {
    if (kind === 'grant') { await DB.put(`licenses/${u}/${g}`, { by: 'owner', note: 'Website', t: SV }); await DB.patch(`purchases/${u}/${g}`, { status: 'done', handled: SV }).catch(() => {}); }
    if (kind === 'reject') await DB.patch(`purchases/${u}/${g}`, { status: 'rejected', handled: SV });
    if (kind === 'revoke') { const l = await DB.get(`licenses/${u}/${g}`).catch(() => null); if (l && l.key) await DB.del(`keys/${l.key}`).catch(() => {}); await DB.del(`licenses/${u}/${g}`); await DB.patch(`purchases/${u}/${g}`, { status: 'revoked', handled: SV }).catch(() => {}); }
    toast({ grant: 'Freigeschaltet – der Spieler sieht es sofort im Launcher.', reject: 'Abgelehnt', revoke: 'Lizenz entfernt' }[kind], 'ok');
    // E-Mails gehen automatisch über Gmail: nach dem Freischalten die Rechnung (PDF), beim Ablehnen ein Hinweis
    if (kind === 'grant' && p.price > 0) await sendInvoice(u, g);
    if (kind === 'reject') await sendNotice({ uid: u, kind: 'reject', item: g });
    if (kind === 'revoke') await sendNotice({ uid: u, kind: 'revoke', item: g });
  } catch (e) { toast(e.message, 'error'); }
  countOpen(); if (ST.tab === 'accounts' && $('#accOut')) return accDetail(u); showTab();
}
async function makeKeys() {
  const id = $('#kGame').value; const n = Math.min(200, Math.max(1, parseInt($('#kNum').value, 10) || 1)); const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const out = [];
  try {
    for (let i = 0; i < n; i++) { const r = crypto.getRandomValues(new Uint8Array(15)); const raw = [...r].map((b) => A[b % A.length]).join(''); const key = raw.match(/.{5}/g).join('-'); const h = (await sha256hex(raw)).slice(0, 40); await DB.put(`keys/${h}`, { game: id, created: SV, hint: key.slice(-5) }); out.push(key); }
    ST.newKeys = out; toast(`${out.length} Schlüssel erstellt`, 'ok'); showTab();
  } catch (e) { toast(e.message, 'error'); }
}

// ---------- Meldungen & Strafen ----------
async function tReports() {
  let d; try { d = (await DB.get('reports', '&orderBy=%22t%22&limitToLast=300')) || {}; } catch (e) { return `<h1 class="sh">Meldungen</h1><div class="callout">${e.status === 401 ? 'Die Firebase-Regeln für Meldungen fehlen noch.' : esc(e.message)}</div>`; }
  const list = Object.entries(d).map(([id, r]) => ({ id, ...r })).filter((r) => r.kind !== 'shield').sort((a, b) => (b.t || 0) - (a.t || 0)); const f = ST.repFilter || 'open';
  const shown = list.filter((r) => (f === 'open' ? !r.status || r.status === 'open' : f === 'done' ? r.status && r.status !== 'open' : true));
  const ids = [...new Set(shown.flatMap((r) => [r.from, r.target]))]; const names = {}; await Promise.all(ids.map(async (u) => { const p = await DB.get(`players/${u}/name`).catch(() => null); const pr = await DB.get(`private/${u}`).catch(() => null); names[u] = { name: p || pr?.name || '?', email: pr?.email || '' }; }));
  return `<h1 class="sh">Meldungen</h1><div class="seg" style="margin-bottom:16px">${[['open', 'Offen'], ['done', 'Erledigt'], ['all', 'Alle']].map(([v, l]) => `<button class="${f === v ? 'on' : ''}" data-sx="rfilter" data-v="${v}">${l}</button>`).join('')}</div>
    ${shown.map((r) => `<div class="box rep"><div class="shrow"><div><b data-notr>${esc(names[r.target]?.name)}</b> <span class="mut">gemeldet von <span data-notr>${esc(names[r.from]?.name)}</span> · ${fmtTime(r.t)}</span></div>${r.status && r.status !== 'open' ? '<span class="pill ok">Erledigt</span>' : '<span class="pill warn">Offen</span>'}</div>
      <p class="rtext" data-notr>${esc(r.reason ? r.reason + ' – ' : '')}${esc(r.text || '')}</p>${(r.chat || []).length ? `<details><summary>Chatverlauf (${r.chat.length})</summary>${r.chat.map((m) => `<div class="cl" data-notr><b>${esc(m.name || '')}:</b> ${esc(m.text || '')}</div>`).join('')}</details>` : ''}
      <small class="mut" data-notr>Gemeldet: ${esc(names[r.target]?.email || 'E-Mail unbekannt')} · Melder: ${esc(names[r.from]?.email || '–')}</small>
      <div class="btnrow"><button class="btn sm" data-sx="ruser" data-u="${esc(r.target)}" data-r="${esc(r.id)}">Spieler ansehen &amp; bestrafen</button>${!r.status || r.status === 'open' ? `<button class="btn sm ghost" data-sx="rdone" data-r="${esc(r.id)}">Als erledigt markieren</button>` : ''}</div></div>`).join('') || '<p class="mut">Keine Meldungen.</p>'}
    <div class="box"><h3>Spieler suchen</h3><div class="coupon"><input class="in" id="ruQ" maxlength="40" placeholder="Spielername oder Freundescode"><button class="btn" data-sx="rfind">Suchen</button></div></div><div id="ruOut"></div>`;
}
function userCardHtml(u, reportId) {
  return `<div class="box ucard"><div class="prof"><span class="av"><b>${esc((u.name || '?').slice(0, 1).toUpperCase())}</b></span><div><b data-notr>${esc(u.name)}</b><small data-notr>${esc(u.email || 'E-Mail unbekannt')} · ${esc(u.code)}</small></div>${u.ban ? `<span class="pill warn">${u.ban.type === 'perma' ? 'Dauerhaft gesperrt' : 'Gesperrt bis ' + dateShort(u.ban.until)}</span>` : ''}</div>
    <div class="kv"><span>Verwarnungen</span><b>${u.warnings}</b></div>${u.history.map((h) => `<div class="kv"><span>${{ warn: 'Verwarnung', tempban: 'Zeitsperre', permaban: 'Dauersperre', unban: 'Entsperrt' }[h.action] || esc(h.action)}${h.days ? ` (${h.days} Tage)` : ''}</span><b data-notr>${esc(h.reason || '')} · ${fmtTime(h.t)}</b></div>`).join('')}
    <label class="fl" style="margin-top:12px">Grund<input class="in" id="modReason" maxlength="200" placeholder="z. B. Beleidigungen im Chat"></label>
    <div class="btnrow"><button class="btn sm" data-sx="mod" data-a="warn" data-u="${esc(u.id)}" data-r="${esc(reportId || '')}">Verwarnen</button><select class="in" id="modDays" style="width:auto;height:34px"><option value="1">1 Tag</option><option value="3">3 Tage</option><option value="7" selected>7 Tage</option><option value="30">30 Tage</option></select><button class="btn sm" data-sx="mod" data-a="tempban" data-u="${esc(u.id)}" data-r="${esc(reportId || '')}">Zeitsperre</button><button class="btn sm danger" data-sx="mod" data-a="permaban" data-u="${esc(u.id)}" data-r="${esc(reportId || '')}">Dauerhaft sperren</button>${u.ban ? `<button class="btn sm ghost" data-sx="mod" data-a="unban" data-u="${esc(u.id)}">Entsperren</button>` : ''}<button class="btn sm ghost" data-sx="moddev" data-u="${esc(u.id)}">PC &amp; Anschluss</button></div>
    <label class="check"><input type="checkbox" id="modDev" checked> Beim Sperren auch den PC sperren (kein anderes Konto kann dort spielen)</label><label class="check"><input type="checkbox" id="modIp" checked> Neue Konten über seinen Internetanschluss sperren (höchstens 30 Tage)</label><div id="modDevOut"></div>
    <p class="note">Der Spieler bekommt automatisch eine E-Mail (über Gmail).</p></div>`;
}
async function deviceApi(op, body) { const r = await fetch('/api/device/' + op, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (await Auth.token()) }, body: JSON.stringify(body) }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Fehler ' + r.status); return d; }
async function deviceInfo(u) { // welche Konten teilen sich PC oder Anschluss?
  const out = $('#modDevOut'); out.innerHTML = '<p class="mut">Lade …</p>';
  try {
    const d = await deviceApi('info', { uid: u }); const who = async (l) => (l.length ? (await Promise.all(l.slice(0, 8).map((x) => DB.get(`players/${x}/name`).catch(() => null)))).map((n) => `<b data-notr>${esc(n || '?')}</b>`).join(', ') : 'keine');
    out.innerHTML = `<p class="note">${d.blocked.hw || d.blocked.ip ? `<b>${[d.blocked.hw && 'PC gesperrt', d.blocked.ip && 'Anschluss für neue Konten gesperrt'].filter(Boolean).join(' · ')}</b>` : d.pc ? 'PC und Anschluss sind bekannt und nicht gesperrt.' : 'Noch nichts bekannt. Der Spieler war noch nicht mit Launcher 2.1 oder neuer online.'}<br>Weitere Konten auf diesem PC: ${await who(d.samePc)}<br>Weitere Konten an diesem Anschluss: ${await who(d.sameNet)}</p>`;
  } catch (e) { out.innerHTML = `<p class="mut">${esc(e.message)}</p>`; }
}
async function modAct(a, u, r) {
  const reason = $('#modReason')?.value.trim() || ''; const days = parseInt($('#modDays')?.value, 10) || 7;
  if (a !== 'unban' && !reason) return toast('Bitte einen Grund eintragen.', 'error');
  if (!confirm({ warn: 'Spieler verwarnen?', tempban: `Spieler für ${days} Tage sperren?`, permaban: 'Spieler dauerhaft sperren?', unban: 'Sperre aufheben?' }[a])) return;
  const device = $('#modDev')?.checked !== false, ip = $('#modIp')?.checked !== false; const until = a === 'tempban' ? Date.now() + days * 86400000 : null;
  try {
    const by = Auth.user.id;
    if (a === 'warn') await DB.post(`moderation/${u}/warnings`, { reason, t: SV, by });
    if (a === 'tempban') await DB.put(`moderation/${u}/ban`, { type: 'temp', until: Date.now() + days * 86400000, reason, t: SV, by });
    if (a === 'permaban') await DB.put(`moderation/${u}/ban`, { type: 'perma', until: null, reason, t: SV, by });
    if (a === 'unban') await DB.del(`moderation/${u}/ban`);
    await DB.post(`moderation/${u}/history`, { action: a, reason, days: a === 'tempban' ? days : null, t: SV, by, report: r || null });
    if (r) await DB.patch(`reports/${r}`, { status: 'done', action: a, handled: SV }).catch(() => {});
    if (a !== 'warn') try { // zusätzlich PC und Internetanschluss sperren bzw. freigeben
      const l = await deviceApi(a === 'unban' ? 'unban' : 'ban', { uid: u, until, reason, device, ip });
      if (a !== 'unban' && !l.hw && !l.ip && (device || ip)) toast('PC und Anschluss sind noch nicht bekannt. Sie werden gesperrt, sobald sich der Spieler wieder meldet.');
    } catch (e) { toast('Konto erledigt, PC und Anschluss noch nicht: ' + e.message, 'error'); }
    toast('Erledigt', 'ok');
    const usr = await findUserById(u);
    if (usr.email) await sendNotice({ uid: u, kind: a, reason, days });
    countOpen(); if (ST.tab === 'accounts' && $('#accOut')) return accDetail(u); if ($('#ruOut')) $('#ruOut').innerHTML = userCardHtml(usr, r);
  } catch (e) { toast(e.message, 'error'); }
}
async function findUserById(id) { const [p, priv, mod] = await Promise.all([DB.get(`players/${id}`).catch(() => null), DB.get(`private/${id}`).catch(() => null), DB.get(`moderation/${id}`).catch(() => null)]); const m = mod || {}; const b = m.ban; return { id, name: p?.name || priv?.name || '?', email: priv?.email || '', code: codeOf(id), ban: b && (b.type === 'perma' || (b.until && b.until > Date.now())) ? b : null, warnings: Object.values(m.warnings || {}).length, history: Object.values(m.history || {}).sort((a, x) => (x.t || 0) - (a.t || 0)).slice(0, 15) }; }

// ---------- Konten (alle Spieler verwalten) ----------
async function tAccounts() {
  let players = {}, priv = {}, err = '';
  try { players = (await DB.get('players')) || {}; } catch (e) { err = e.message; }
  try { priv = (await DB.get('private')) || {}; } catch (e) { err = e.status === 401 ? 'Damit E-Mails in der Liste erscheinen, fehlt noch eine Zeile in den Firebase-Regeln (siehe Chat mit Claude). Suchen nach Name und Code geht trotzdem.' : e.message; }
  const ids = [...new Set([...Object.keys(players), ...Object.keys(priv)])];
  // Nur echte EngelCode-Konten (mit E-Mail oder im Hub/Website genutzt) – alte Orbit-Gastkonten ausblenden
  const all = ids.map((id) => { const p = players[id] || {}; const pr = priv[id] || {}; return { id, name: p.name || pr.name || '?', email: pr.email || '', code: codeOf(id), seen: Math.max(p.seen || 0, p.hub?.t || 0, pr.t || 0), provider: pr.provider || '', guest: !pr.email && !p.hub && !pr.hub && !pr.web }; }).sort((a, b) => (b.seen || 0) - (a.seen || 0));
  ST.accounts = all; ST.accTab = ST.accTab || 'password';
  const cnt = { password: all.filter((a) => !a.guest && a.provider === 'password').length, google: all.filter((a) => !a.guest && a.provider === 'google').length, unknown: all.filter((a) => !a.guest && !a.provider).length, guest: all.filter((a) => a.guest).length };
  return `<div class="shrow"><h1 class="sh">Konten</h1><span class="mut">${all.length - cnt.guest} EngelCode-Konten</span></div>${err ? `<div class="callout">ℹ️ ${esc(err)}</div>` : ''}
    <div class="box"><div class="seg" style="margin-bottom:12px">${[['password', 'E-Mail-Konten'], ['google', 'Google-Konten'], ['unknown', 'Noch nicht zugeordnet'], ['guest', 'Alte Orbit-Gäste']].map(([k, l]) => `<button class="${ST.accTab === k ? 'on' : ''}" data-sx="acctab" data-v="${k}">${l} (${cnt[k]})</button>`).join('')}</div>
    ${ST.accTab === 'unknown' ? '<p class="note">Konten, die sich seit dem Update noch nicht neu angemeldet haben. Beim nächsten Anmelden im Launcher oder auf der Website werden sie automatisch als E-Mail- oder Google-Konto einsortiert.</p>' : ST.accTab === 'guest' ? '<p class="note">Alte Gastkonten aus Orbit ohne E-Mail. Ab Orbit 1.7 gibt es keine Gastkonten mehr.</p>' : ''}
    <div class="coupon"><input class="in" id="accQ" placeholder="Suchen nach Name, E-Mail oder Freundescode" autocomplete="off"></div>
    <div class="acclist" id="accList">${accRows('')}</div></div><div id="accOut"></div>`;
}
function accRows(q) {
  q = q.trim().toLowerCase(); const t = ST.accTab || 'password';
  const list = (ST.accounts || []).filter((a) => (t === 'guest' ? a.guest : !a.guest && (t === 'unknown' ? !a.provider : a.provider === t))).filter((a) => !q || a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q) || a.code.toLowerCase() === q.toLowerCase());
  return list.slice(0, 200).map((a) => `<button class="accrow" data-sx="acc" data-u="${esc(a.id)}"><span class="av sm" style="--h:${[...a.name].reduce((x, c) => x + c.charCodeAt(0), 0) % 360}"><b>${esc(a.name.slice(0, 1).toUpperCase())}</b></span><b data-notr>${esc(a.name)}</b><span class="mut" data-notr>${esc(a.email)}</span><span class="mut" data-notr>${esc(a.code)}</span><small class="mut">${a.seen ? fmtTime(a.seen) : '–'}</small></button>`).join('') + (list.length > 200 ? `<p class="mut">… und ${list.length - 200} weitere – bitte genauer suchen.</p>` : '') || '<p class="mut">Keine Treffer.</p>';
}
async function accDetail(id) {
  const out = $('#accOut'); out.innerHTML = '<div class="box"><p class="mut">Lade …</p></div>';
  const [u, lic, pur] = await Promise.all([findUserById(id), DB.get(`licenses/${id}`).catch(() => null), DB.get(`purchases/${id}`).catch(() => null)]);
  const prods = products(); const L = lic || {}; const pd = await DB.get(`avatars/${id}/d`).catch(() => null); ST.pic = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(pd || '') ? pd : '';
  out.innerHTML = `${userCardHtml(u, '')}
    <div class="box"><h3>Konto-Aktionen</h3><div class="btnrow" style="margin-top:0">
      <button class="btn" data-sx="accreset" data-e="${esc(u.email)}" ${u.email ? '' : 'disabled'}>🔑 Passwort-Reset-Mail senden</button>
      ${u.email ? `<a class="btn ghost" href="https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(u.email)}" target="_blank" rel="noopener">✉️ E-Mail schreiben</a>` : ''}
      <button class="btn ghost" data-sx="copy" data-v="${esc(u.id)}">Konto-ID kopieren</button></div>
      <p class="note">Die E-Mail zum Zurücksetzen wird automatisch verschickt. Der Spieler setzt damit selbst ein neues Passwort. Bei Google-Konten gibt es kein Passwort.</p></div>
    ${ST.pic ? `<div class="box"><h3>Profilbild</h3><div class="mepub"><span class="av xl"><img class="avpic" src="${ST.pic}" alt=""></span><div style="flex:1"><p class="mut">${(C().noPics || []).includes(id) ? 'Du hast dieses Bild ausgeblendet. Andere sehen den Avatar.' : 'Verstößt das Bild gegen die Regeln, blende es für alle aus.'}</p></div><button class="btn ${(C().noPics || []).includes(id) ? 'ghost' : 'danger'}" data-sx="nopic" data-u="${esc(id)}">${(C().noPics || []).includes(id) ? 'Wieder erlauben' : 'Bild ausblenden'}</button></div></div>` : ''}
    <div class="box"><h3>Spiele &amp; Käufe</h3>${prods.map(([pid, l]) => { const p = (pur || {})[pid]; return `<div class="kv"><span data-notr>${esc(l)}${p && !p.canceled ? ` <small class="mut">· ${{ pending: 'Anfrage offen', done: 'gekauft', revoked: 'entzogen', rejected: 'abgelehnt' }[p.status] || esc(p.status)}${p.invoice ? ' · ' + esc(p.invoice) : ''}</small>` : ''}</span><b>${L[pid] ? `<span class="pill ok">Besitzt es</span> <button class="btn sm ghost" data-sx="revoke" data-u="${esc(id)}" data-g="${esc(pid)}">Entziehen</button>` : `<button class="btn sm" data-sx="grant" data-u="${esc(id)}" data-g="${esc(pid)}">Freischalten / schenken</button>`}</b></div>`; }).join('') || '<p class="mut">Keine kostenpflichtigen Produkte.</p>'}</div>`;
  out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  adminApi('account', { uid: id }).then((x) => { const d = (t) => (t ? new Date(t).toLocaleString(i18n.locale(), { dateStyle: 'medium', timeStyle: 'short' }) : ''); const row = (n, v) => `<div class="kv"><span>${n}</span><b data-notr>${v}</b></div>`; out.insertAdjacentHTML('beforeend', `<div class="box"><h3>Nachweise</h3>${x.found ? row('E-Mail-Adresse', x.ok ? 'bestätigt' : 'nicht bestätigt') + row('AGB und Datenschutz bestätigt', x.terms ? `${d(x.termsAt)} (Fassung ${esc(x.terms)})` : 'noch nicht') + row('News per E-Mail', x.news ? `eingewilligt am ${d(x.newsAt)}` : x.newsAt ? `abbestellt am ${d(x.newsAt)}` : 'nein') + row('2FA', x.mfa ? 'an' : 'aus') + row('Bekannte Geräte', x.devices) : '<p class="mut">Seit dem 31.12.2026 nicht mehr angemeldet gewesen. Die Nachweise erscheinen nach der nächsten Anmeldung.</p>'}</div>`); }).catch(() => {});
}
document.addEventListener('input', (e) => { if (e.target.id === 'accQ') $('#accList').innerHTML = accRows(e.target.value); });

// ---------- Launcher ----------
async function tLauncher() {
  const c = C(); const L = c.launcher; const hist = await launcherHistory();
  return `<h1 class="sh">Launcher</h1><div class="box"><div class="kv"><span>Aktuelle Version</span><b data-notr>${L ? esc(L.version) : '–'}</b></div><div class="kv"><span>Veröffentlicht</span><b>${L ? date(L.date) : '–'}</b></div>
    <div class="kv"><span>Download-Knopf auf der Website</span><b>${L && L.downloads ? '<span class="pill ok">zeigt automatisch auf ' + esc(L.version) + '</span>' : '<span class="pill warn">Noch keine Version im Store</span>'}</b></div>
    <p class="note" style="margin-top:12px">Neue Launcher-Versionen lädst du im Launcher unter Studio → Launcher-Update hoch. Danach zeigt der Download-Knopf hier auf der Website automatisch auf die neue Setup-Datei – du musst nichts ändern.</p></div>
    ${L ? `<div class="box"><h3>Versionshinweise ${esc(L.version)}</h3><textarea class="in" id="lNotes" maxlength="4000" rows="8">${esc(L.notes || '')}</textarea><label class="check"><input type="checkbox" id="lMand" ${L.mandatory ? 'checked' : ''}> Pflicht-Update (Spieler müssen aktualisieren)</label><button class="btn primary" data-sx="savelauncher">Speichern</button></div>` : ''}
    <div class="box"><h3>Neue Version direkt über GitHub veröffentlichen</h3><p class="note">Falls das Hochladen im Launcher hängt: Setup-Dateien im Browser bei GitHub hochladen und hier übernehmen.</p>
      <ol class="steps2"><li>Versionsnummer eintragen und auf „GitHub öffnen“ klicken.</li><li>Auf GitHub die beiden Setup-Dateien (x64 und ia32) in das Feld „Attach binaries“ ziehen und „Publish release“ klicken.</li><li>Hier auf „Liste aktualisieren“ und dann bei der Version auf „Veröffentlichen“.</li></ol>
      <div class="coupon"><input class="in" id="lVer" maxlength="20" placeholder="z. B. 1.4.2" data-notr><button class="btn ghost" data-sx="ghrel">GitHub öffnen ↗</button><button class="btn ghost" data-sx="relreload">Liste aktualisieren</button></div>
      <div id="relList">${await releasesHtml()}</div></div>
    <div class="box"><h3>Alle Versionen</h3>${hist.map((x) => `<div class="kv"><span data-notr>${esc(x.version)}</span><b>${date(x.date)}</b></div>`).join('') || '<p class="mut">Noch keine.</p>'}</div>`;
}
async function saveLauncher() {
  const notes = $('#lNotes').value; const mandatory = $('#lMand').checked;
  await run('Speichere Launcher-Hinweise', async () => { const t = { notes, _tr: clone(C().launcher?._tr) || {} }; await translateNote([[t, TRF.launcher]]);
    await GH.updateCatalog((c) => { if (!c.launcher) return; Object.assign(c.launcher, t, { mandatory }); c.launcherHistory = (c.launcherHistory || []).map((x) => (x.version === c.launcher.version ? { ...x, ...t, mandatory } : x)); }, 'Launcher-Hinweise (Website)'); });
  showTab();
}

async function releasesHtml() {
  let list = []; try { list = await GH.api('GET', '/releases?per_page=30'); } catch (e) { return `<p class="mut">${esc(e.message)}</p>`; }
  const cur = C().launcher?.version;
  const rel = list.filter((r) => /^launcher-v/.test(r.tag_name) && !r.draft).map((r) => ({ id: r.id, version: r.tag_name.replace('launcher-v', ''), notes: r.body || '', date: r.published_at, assets: (r.assets || []).filter((a) => /\.exe$/i.test(a.name)) }));
  ST.releases = rel;
  return rel.map((r) => { const x64 = r.assets.find((a) => !/ia32|32-?bit|x86/i.test(a.name)); const ia32 = r.assets.find((a) => /ia32|32-?bit|x86/i.test(a.name));
    return `<div class="kv"><span data-notr>${esc(r.version)} · ${dateShort(r.date)} · ${x64 ? '64 Bit ✓' : '64 Bit fehlt'} · ${ia32 ? '32 Bit ✓' : '32 Bit fehlt'}</span><b>${r.version === cur ? '<span class="pill ok">Aktuell</span>' : x64 ? `<button class="btn sm primary" data-sx="relpub" data-id="${r.id}">Veröffentlichen</button>` : '<span class="pill warn">Setup-Datei fehlt</span>'}</b></div>`; }).join('') || '<p class="mut">Noch keine Launcher-Versionen auf GitHub.</p>';
}
async function publishRelease(id) {
  const r = (ST.releases || []).find((x) => String(x.id) === String(id)); if (!r) return;
  const x64 = r.assets.find((a) => !/ia32|32-?bit|x86/i.test(a.name)); const ia32 = r.assets.find((a) => /ia32|32-?bit|x86/i.test(a.name));
  const notes = prompt(`Was ist neu in ${r.version}? (erscheint auf der Website und im Launcher)`, r.notes || '') ; if (notes === null) return;
  const mandatory = confirm('Pflicht-Update? (OK = Spieler müssen aktualisieren, Abbrechen = freiwillig)');
  await run(`Veröffentliche Launcher ${r.version}`, async () => {
    const L = { version: r.version, notes, mandatory, date: new Date().toISOString(), downloads: { x64: x64.browser_download_url, ...(ia32 ? { ia32: ia32.browser_download_url } : {}) } };
    const dg = (a) => (a && /^sha256:[0-9a-f]{64}$/.test(a.digest || '') ? a.digest.slice(7) : ''); const sums = { ...(dg(x64) ? { x64: dg(x64) } : {}), ...(dg(ia32) ? { ia32: dg(ia32) } : {}) }; if (Object.keys(sums).length) L.sha256 = sums; // Prüfsummen von GitHub: der Launcher installiert nur genau diese Dateien
    await translateNote([[L, TRF.launcher]]);
    await GH.updateCatalog((c) => { c.launcher = L; c.launcherHistory = [{ version: L.version, date: L.date, notes: L.notes, notes_en: L.notes_en, notes_ru: L.notes_ru, mandatory }, ...(c.launcherHistory || []).filter((x) => x.version !== L.version)].slice(0, 40); }, `Launcher ${r.version} (Website)`);
  });
  RELEASES = null; store.set('relCache', null); showTab();
}

// ---------- Rechnungen & E-Mail ----------
function tRoadmap() {
  const l = C().roadmap || [];
  return `<h1 class="sh">Roadmap</h1><p class="mut">Erscheint als eigener Bereich auf der Website und im Launcher. Spieler stimmen mit einem Herz ab.</p><div id="rmList">${[...l, {}].map((x) => `<div class="box rmrow" data-id="${esc(x.id || '')}"><div class="f2"><label class="fl">${x.id ? 'Titel' : 'Neuer Punkt'}<input class="in" data-k="title" maxlength="70" value="${esc(x.title || '')}"></label><label class="fl">Stand<select class="in" data-k="status">${ROW.map(([k, t]) => `<option value="${k}" ${x.status === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div><label class="fl">Beschreibung<textarea class="in" data-k="text" rows="2" maxlength="300">${esc(x.text || '')}</textarea></label></div>`).join('')}</div><p class="note">Zum Löschen den Titel leeren und speichern.</p><button class="btn primary" data-sx="saveroadmap">Speichern</button>`;
}
function tLegal() {
  const l = ECPages.legal(C()); const inp = (k, t, max, ph = '') => `<label class="fl">${t}<input class="in" data-lg="${k}" maxlength="${max}" value="${esc(l[k] || '')}" placeholder="${ph}" data-notr></label>`;
  return `<h1 class="sh">Rechtliches</h1><p class="mut">Diese Angaben stehen für alle sichtbar im Impressum, in der Datenschutzerklärung, in den AGB und beim Widerruf.</p>
    <div class="box"><div class="f2">${inp('name', 'Name', 80)}${inp('brand', 'Marke', 60)}</div><div class="f2">${inp('street', 'Straße und Hausnummer', 80)}${inp('city', 'PLZ und Ort', 80)}</div><div class="f2">${inp('email', 'E-Mail', 80)}${inp('phone', 'Telefon <em>optional</em>', 40)}</div>
      <div class="f2">${inp('taxId', 'USt-IdNr. oder Wirtschafts-IdNr. <em>nur wenn vorhanden</em>', 60)}<label class="fl">Umsatzsteuer<select class="in" data-lg="tax"><option value="">Kein Hinweis</option><option value="klein" ${l.tax === 'klein' ? 'selected' : ''}>Kleinunternehmer (§ 19 UStG)</option><option value="ust" ${l.tax === 'ust' ? 'selected' : ''}>Mit Umsatzsteuer</option></select></label></div>
      <label class="fl">Jugendschutzbeauftragte Person <em>Name und Kontakt</em><textarea class="in" data-lg="youth" rows="2" maxlength="300" data-notr>${esc(l.youth || '')}</textarea></label><button class="btn primary" data-sx="savelegal">Speichern</button></div>
    <div class="box"><h3>Seiten ansehen</h3><div class="btnrow">${Object.entries(ECPages.PAGES).map(([p, x]) => `<a class="btn ghost sm" href="${p}" data-link>${x[0].split(':')[0]}</a>`).join('')}</div><p class="note">Die Texte sind Vorlagen und keine Rechtsberatung. Lass sie vor dem ersten Verkauf prüfen.</p></div>`;
}
async function tBilling() {
  let s = {}, inv = {}, st = {}; let err = '';
  try { s = (await DB.get('billing/settings')) || {}; inv = (await DB.get('billing/invoices')) || {}; } catch (e) { err = e.status === 401 ? 'Die Firebase-Regel für „billing“ fehlt noch (siehe Chat mit Claude).' : e.message; }
  try { st = await (await fetch('/api/mail/status')).json(); } catch {}
  const list = Object.values(inv).sort((a, b) => (b.date || 0) - (a.date || 0));
  return `<h1 class="sh">Rechnungen &amp; E-Mail</h1>${err ? `<div class="callout">⚠️ ${esc(err)}</div>` : ''}
    <div class="box"><h3>E-Mail-Versand</h3><div class="kv"><span>Absender</span><b data-notr>${esc(st.from || '–')}</b></div><div class="kv"><span>Status</span><b>${st.configured ? '<span class="pill ok">Eingerichtet</span>' : '<span class="pill warn">Noch nicht eingerichtet</span>'}</b></div>
      <p class="note" style="margin-top:10px">Automatisch verschickt werden: die Rechnung (PDF) nach dem Freischalten, ein Hinweis beim Ablehnen einer Kaufanfrage und E-Mails bei Verwarnung oder Sperre.</p>
      <div class="btnrow"><button class="btn ghost" data-sx="mailtest" ${st.configured ? '' : 'disabled'}>Test-E-Mail an mich</button><button class="btn ghost" data-sx="invprev">Rechnungs-Vorschau (PDF)</button></div></div>
    <div class="box"><h3>Rechnungsdaten</h3><p class="note">Name und vollständige Anschrift sind in Deutschland Pflicht auf jeder Rechnung. Ohne Anschrift werden keine Rechnungen verschickt.</p>
      <label class="fl">Name / Firma<input class="in" id="bName" maxlength="80" value="${esc(s.name || 'EngelCode – Max Hofmann')}"></label>
      <label class="fl">Anschrift<textarea class="in" id="bAddr" maxlength="200" rows="3" placeholder="Straße Hausnummer&#10;PLZ Ort">${esc(s.address || '')}</textarea></label>
      <div class="f3"><label class="fl">E-Mail für Rückfragen<input class="in" id="bMail" type="email" maxlength="80" value="${esc(s.contactEmail || 'support@engelcodehub.de')}"></label>
        <label class="fl">Umsatzsteuer<select class="in" id="bTax"><option value="klein" ${s.taxMode !== 'ust' ? 'selected' : ''}>Kleinunternehmer (§ 19 UStG)</option><option value="ust" ${s.taxMode === 'ust' ? 'selected' : ''}>Mit Umsatzsteuer</option></select></label>
        <label class="fl">Steuersatz %<input class="in" id="bRate" type="number" min="0" max="30" value="${esc(s.vatRate ?? 19)}"></label></div>
      <label class="fl">Steuernummer oder USt-IdNr. <em>bei Umsatzsteuer Pflicht</em><input class="in" id="bTaxId" maxlength="40" value="${esc(s.taxId || '')}"></label>
      <label class="fl">Zusatztext unten auf der Rechnung <em>optional</em><textarea class="in" id="bFoot" maxlength="300" rows="2">${esc(s.footer || 'Bei Fragen antworte einfach auf diese E-Mail.')}</textarea></label>
      <button class="btn primary" data-sx="savebilling">Speichern</button></div>
    <div class="box"><h3>Verschickte Rechnungen</h3>${list.map((x) => `<div class="kv"><span data-notr>${esc(x.nr)} · ${esc(x.title)} · ${esc(x.name || '')} · ${money(x.amounts?.gross ?? x.price, x.currency)}</span><b>${x.sent ? `<small class="mut">${dateShort(x.sent)}</small>` : '<span class="pill warn">nicht gesendet</span>'} <button class="btn sm ghost" data-sx="reinv" data-u="${esc(x.uid)}" data-g="${esc(x.item)}">Erneut senden</button></b></div>`).join('') || '<p class="mut">Noch keine Rechnungen.</p>'}</div>`;
}

// ---------- Übersetzungen & Verbindung ----------
function tTranslate() {
  return `<h1 class="sh">Übersetzungen</h1><p class="mut">Deine deutschen Texte werden beim Speichern automatisch auf Englisch und Russisch übersetzt. Hier kannst du alles auf einmal nachholen – z. B. wenn das Tageslimit erreicht war.</p>
    <div class="box"><label class="fl">E-Mail für den Übersetzer <em>erhöht das Tageslimit auf 50.000 Zeichen</em><input class="in" id="trMail" type="email" value="${esc(store.get('trEmail') || '')}" data-notr></label><button class="btn ghost sm" data-sx="savemail">Speichern</button></div>
    <div class="box"><h3>Alles übersetzen</h3><p class="note">Übersetzt nur Texte, die sich geändert haben oder noch fehlen.</p><button class="btn primary" data-sx="trall">Jetzt übersetzen</button></div>`;
}
async function translateAll() {
  await run('Übersetze alle Texte', async () => {
    const f = await GH.getFile('catalog.json'); const c = JSON.parse(f.text); const jobs = [];
    for (const g of c.games || []) { jobs.push([g, TRF.game], [g.maintenance, TRF.maint]); for (const h of (g.history || []).slice(0, 5)) jobs.push([h, TRF.hist]); for (const d of g.dlcs || []) jobs.push([d, TRF.dlc]); for (const l of g.links || []) jobs.push([l, TRF.link]); }
    for (const a of c.announcements || []) jobs.push([a, TRF.news]); for (const p of c.promos || []) { jobs.push([p, TRF.promo]); for (const b of p.buttons || []) jobs.push([b, TRF.btn]); }
    for (const p of c.payments || []) jobs.push([p, TRF.payment]); for (const s of c.sales || []) jobs.push([s, TRF.sale]); if (c.launcher) jobs.push([c.launcher, TRF.launcher]);
    for (const [o, fl] of jobs) { const n = await TR.fields(o, fl, log); if (n.length) { log('Hinweis: ' + n[0]); break; } }
    await GH.updateCatalog((cur) => {
      const copy = (a, b, fl) => { if (!a || !b) return; for (const k of fl) for (const l of ['en', 'ru']) if (b[`${k}_${l}`] && a[k] === b[k]) { a[`${k}_${l}`] = b[`${k}_${l}`]; a._tr = { ...(a._tr || {}), [`${k}_${l}`]: b._tr?.[`${k}_${l}`] }; } };
      for (const g of cur.games || []) { const s = (c.games || []).find((x) => x.id === g.id); if (!s) continue; copy(g, s, TRF.game); copy(g.maintenance, s.maintenance, TRF.maint); (g.history || []).forEach((h, i) => copy(h, s.history?.[i], TRF.hist)); (g.dlcs || []).forEach((d) => copy(d, (s.dlcs || []).find((x) => x.id === d.id), TRF.dlc)); (g.links || []).forEach((l, i) => copy(l, s.links?.[i], TRF.link)); }
      for (const a of cur.announcements || []) copy(a, (c.announcements || []).find((x) => x.id === a.id), TRF.news);
      for (const p of cur.promos || []) { const s = (c.promos || []).find((x) => x.id === p.id); copy(p, s, TRF.promo); (p.buttons || []).forEach((b, i) => copy(b, s?.buttons?.[i], TRF.btn)); }
      for (const p of cur.payments || []) copy(p, (c.payments || []).find((x) => x.id === p.id), TRF.payment); for (const s of cur.sales || []) copy(s, (c.sales || []).find((x) => x.id === s.id), TRF.sale); copy(cur.launcher, c.launcher, TRF.launcher);
    }, 'Übersetzungen (Website)');
  });
}
function tConnect() { return `<h1 class="sh">Verbindung</h1><div class="box"><div class="kv"><span>Store</span><b data-notr>${CFG.store.owner}/${CFG.store.repo}</b></div><div class="kv"><span>GitHub-Schlüssel</span><b><span class="pill ok">Verbunden</span></b></div><div class="kv"><span>Konto</span><b data-notr>${esc(Auth.user.name)} (Owner)</b></div>
  <p class="note" style="margin-top:12px">Der Schlüssel liegt nur in diesem Browser. Auf fremden Geräten nach der Arbeit trennen.</p><div class="btnrow"><button class="btn danger" data-sx="disconnect">Schlüssel aus diesem Browser löschen</button></div></div>`; }

// ---------- Ereignisse ----------
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-st]'); if (t && $('.studio')) { ST.tab = t.dataset.st; ST.edit = null; ST.form = null; ST.newsEdit = null; ST.adEdit = null; ST.pay = null; ST.deals = null; ST.newKeys = null; ST.home = null; ST.log = []; return showTab(); }
  const b = e.target.closest('[data-sx]'); if (!b) return; const d = b.dataset; const k = d.sx;
  if (k === 'connect') { const v = $('#ghTok').value.trim(); if (!v) return; GH.token = v; try { await GH.check(); ST.gh = true; toast('Studio verbunden', 'ok'); render(); } catch (er) { GH.token = null; ST.gh = null; $('#ghErr').textContent = er.message; } return; }
  if (!Auth.isOwner() || !GH.token) return;
  switch (k) {
    case 'disconnect': if (confirm('GitHub-Schlüssel aus diesem Browser löschen?')) { GH.token = null; ST.gh = null; render(); } return;
    case 'newgame': return openGame(null);
    case 'editgame': return openGame(d.id);
    case 'back': ST.edit = null; ST.form = null; return showTab();
    case 'savegame': return saveGame();
    case 'delgame': { if (prompt(`Zum Löschen den Titel „${ST.form.title}“ eintippen:`) !== ST.form.title) return; const id = ST.form.id; const ok = await run('Lösche Spiel', () => GH.updateCatalog((c) => { c.games = c.games.filter((g) => g.id !== id); }, `Spiel gelöscht: ${id}`)); if (ok) { ST.edit = null; ST.form = null; showTab(); } return; }
    case 'paid': readGameForm(); ST.form.pricing.paid = d.v === '1'; return showTab();
    case 'mrm': readGameForm(); if (Array.isArray(ST.form[d.k])) ST.form[d.k].splice(+d.i, 1); else ST.form[d.k] = ''; return showTab();
    case 'mleft': { readGameForm(); const a = ST.form[d.k]; const i = +d.i; [a[i - 1], a[i]] = [a[i], a[i - 1]]; return showTab(); }
    case 'ladd': readGameForm(); ST.form.links.push({ label: '', url: '', icon: 'web' }); return showTab();
    case 'lrm': readGameForm(); ST.form.links.splice(+d.i, 1); return showTab();
    case 'savemaint': return saveMaint(d.id);
    case 'newnews': ST.newsEdit = { showOnWeb: true, showInLauncher: true, showInGame: false, level: 'normal' }; return showTab();
    case 'editnews': ST.newsEdit = clone((C().announcements || []).find((x) => x.id === d.id)); return showTab();
    case 'newsback': ST.newsEdit = null; return showTab();
    case 'nimgrm': ST.newsEdit.title = $('#nT').value; ST.newsEdit.text = $('#nX').value; ST.newsEdit.image = ''; return showTab();
    case 'savenews': return saveNews();
    case 'delnews': { if (!confirm('Ankündigung löschen?')) return; const id = ST.newsEdit.id; const ok = await run('Lösche Ankündigung', () => GH.updateCatalog((c) => { c.announcements = (c.announcements || []).filter((x) => x.id !== id); }, 'Ankündigung gelöscht')); if (ok) { ST.newsEdit = null; showTab(); } return; }
    case 'newad': ST.adEdit = { id: uid('ad'), _new: true, kind: 'own', buttons: [], active: true, web: true }; return showTab();
    case 'editad': ST.adEdit = clone((C().promos || []).find((x) => x.id === d.id)); ST.adEdit.buttons = ST.adEdit.buttons || []; return showTab();
    case 'adback': ST.adEdit = null; return showTab();
    case 'adkind': readAd(); ST.adEdit.kind = d.v; return showTab();
    case 'abadd': readAd(); ST.adEdit.buttons.push({ label: '', url: '' }); return showTab();
    case 'abrm': readAd(); ST.adEdit.buttons.splice(+d.i, 1); return showTab();
    case 'aimgrm': readAd(); ST.adEdit.image = ''; return showTab();
    case 'savead': return saveAd();
    case 'delad': { if (!confirm('Werbung löschen?')) return; const id = ST.adEdit.id; const ok = await run('Lösche Werbung', () => GH.updateCatalog((c) => { c.promos = (c.promos || []).filter((x) => x.id !== id); }, 'Werbung gelöscht')); if (ok) { ST.adEdit = null; showTab(); } return; }
    case 'pmadd': readPm(); ST.pay.push({ id: uid('pm'), type: d.t, name: { paypal: 'PayPal', link: 'Kreditkarte & mehr', bank: 'Überweisung', key: 'Spielschlüssel' }[d.t], url: '', info: '', note: '', active: true }); return showTab();
    case 'pmrm': readPm(); ST.pay.splice(+d.i, 1); return showTab();
    case 'savepm': return savePm();
    case 'dadd': readDeals(); ST.deals[d.k].push(d.k === 'sales' ? { id: uid('sale'), title: '', pct: 20, items: [], banner: true, active: true } : { code: '', pct: 10, items: [], active: true }); return showTab();
    case 'drm': readDeals(); ST.deals[d.k].splice(+d.i, 1); return showTab();
    case 'savedeals': return saveDeals();
    case 'sfilter': ST.salesFilter = d.v; return showTab();
    case 'grant': case 'reject': case 'revoke': return saleAct(k, d.u, d.g);
    case 'mkkeys': return makeKeys();
    case 'copykeys': try { await navigator.clipboard.writeText(ST.newKeys.join('\n')); toast('Kopiert', 'ok'); } catch { toast('Bitte markieren und kopieren.'); } return;
    case 'delkey': if (confirm('Schlüssel löschen?')) { await DB.del(`keys/${d.h}`).catch((er) => toast(er.message, 'error')); showTab(); } return;
    case 'finduser': { const out = $('#suOut'); try { const u = await findUser($('#suQ').value); const prods = products(); out.innerHTML = `<div class="kv"><span data-notr>${esc(u.name)} · ${esc(u.email || '')} · ${esc(u.code)}</span></div>${prods.map(([id, l]) => `<div class="kv"><span data-notr>${esc(l)}</span><b>${u.licenses[id] ? `<span class="pill ok">Besitzt es</span> <button class="btn sm ghost" data-sx="revoke" data-u="${esc(u.id)}" data-g="${esc(id)}">Entziehen</button>` : `<button class="btn sm primary" data-sx="grant" data-u="${esc(u.id)}" data-g="${esc(id)}">Schenken / freischalten</button>`}</b></div>`).join('') || '<p class="mut">Noch keine kostenpflichtigen Produkte.</p>'}`; } catch (er) { out.innerHTML = `<p class="mut">${esc(er.message)}</p>`; } return; }
    case 'rfilter': ST.repFilter = d.v; return showTab();
    case 'rdone': await DB.patch(`reports/${d.r}`, { status: 'done', handled: SV }).catch((er) => toast(er.message, 'error')); countOpen(); return showTab();
    case 'ruser': case 'rfind': { const out = $('#ruOut'); try { const u = k === 'ruser' ? await findUserById(d.u) : await findUser($('#ruQ').value); out.innerHTML = userCardHtml(u, d.r); out.scrollIntoView({ behavior: 'smooth' }); } catch (er) { out.innerHTML = `<p class="mut">${esc(er.message)}</p>`; } return; }
    case 'mod': return modAct(d.a, d.u, d.r);
    case 'moddev': return deviceInfo(d.u);
    case 'savelauncher': return saveLauncher();
    case 'acc': return accDetail(d.u);
    case 'acctab': ST.accTab = d.v; return showTab();
    case 'nopic': { const u = b.dataset.u; await run('Profilbild geändert', () => GH.updateCatalog((c) => { const x = new Set(c.noPics || []); if (x.has(u)) x.delete(u); else x.add(u); c.noPics = [...x].slice(-500); }, 'Profilbild ausgeblendet oder erlaubt')); return accDetail(u); }
    case 'accreset': { if (!confirm(`Passwort-Reset-Mail an ${d.e} senden?`)) return; try { await Auth.reset(d.e); toast(`Reset-Mail an ${d.e} verschickt ✓`, 'ok'); } catch (er) { toast(er.message, 'error'); } return; }
    case 'copy': try { await navigator.clipboard.writeText(d.v); toast('Kopiert', 'ok'); } catch { toast(d.v); } return;
    case 'reinv': { if (b.textContent.includes('RE-') && !confirm('Rechnung erneut an den Spieler senden?')) return; b.disabled = true; await sendInvoice(d.u, d.g, true); b.disabled = false; return showTab(); }
    case 'mailtest': try { const r = await mailApi('test'); toast(`Test-E-Mail an ${r.to} verschickt ✓`, 'ok'); } catch (er) { toast(er.message, 'error'); } return;
    case 'invprev': try { const r = await mailApi('preview'); const bin = atob(r.pdf); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); window.open(URL.createObjectURL(new Blob([u8], { type: 'application/pdf' })), '_blank'); } catch (er) { toast(er.message, 'error'); } return;
    case 'saveroadmap': { const old = C().roadmap || []; const l = $$('.rmrow').map((r) => { const g = (k) => r.querySelector(`[data-k=${k}]`).value.trim(); const o = old.find((x) => x.id === r.dataset.id) || {}; return { ...o, id: r.dataset.id || uid('r'), title: g('title'), text: g('text'), status: g('status') }; }).filter((x) => x.title); return run('Roadmap speichern', async () => { for (const x of l) await translateNote([[x, ['title', 'text']]]); await GH.updateCatalog((c) => { c.roadmap = l; }, 'Roadmap'); setTimeout(showTab, 50); }); }
    case 'savelegal': { const v = {}; $$('[data-lg]').forEach((i) => { const x = i.value.trim(); if (x) v[i.dataset.lg] = x; }); if (!v.name || !v.street || !v.city || !v.email) return toast('Name, Straße, Ort und E-Mail sind Pflicht.', 'error'); return run('Rechtliches speichern', () => GH.updateCatalog((c) => { c.legal = v; }, 'Rechtliche Angaben')); }
    case 'savebilling': { const v = { name: $('#bName').value.trim(), address: $('#bAddr').value.trim(), contactEmail: $('#bMail').value.trim(), taxMode: $('#bTax').value, vatRate: parseInt($('#bRate').value, 10) || 19, taxId: $('#bTaxId').value.trim(), footer: $('#bFoot').value.trim() };
      if (!v.name || !v.address) return toast('Bitte Name und Anschrift eintragen.', 'error'); if (v.taxMode === 'ust' && !v.taxId) return toast('Mit Umsatzsteuer brauchst du eine Steuernummer oder USt-IdNr.', 'error');
      try { await DB.put('billing/settings', v); toast('Rechnungsdaten gespeichert', 'ok'); } catch (er) { toast(er.status === 401 ? 'Die Firebase-Regel für „billing“ fehlt noch.' : er.message, 'error'); } return; }
    case 'ghrel': { const v = $('#lVer').value.trim().replace(/^v/i, ''); if (!/^\d+(\.\d+){1,3}$/.test(v)) return toast('Bitte eine Versionsnummer wie 1.4.2 eintragen.', 'error'); window.open(`https://github.com/${CFG.store.owner}/${CFG.store.repo}/releases/new?tag=launcher-v${v}&title=${encodeURIComponent('EngelCode Hub ' + v)}`, '_blank', 'noopener'); return; }
    case 'relreload': $('#relList').innerHTML = '<p class="mut">Lade …</p>'; $('#relList').innerHTML = await releasesHtml(); return;
    case 'relpub': return publishRelease(d.id);
    case 'savemail': store.set('trEmail', $('#trMail').value.trim() || null); toast('Gespeichert', 'ok'); return;
    case 'trall': return translateAll();
  }
});
document.addEventListener('change', async (e) => {
  const up = e.target.closest('[data-up]'); if (up && up.files.length) {
    const k = up.dataset.up; const files = [...up.files];
    if (k === 'news' || k === 'ad') {
      const file = files[0]; if (file.size > 10 * 1024 * 1024) return toast('Bild ist zu groß (max. 10 MB).', 'error');
      if (k === 'news') { ST.newsEdit.title = $('#nT').value; ST.newsEdit.text = $('#nX').value; } else readAd();
      const path = `media/${k === 'news' ? 'news' : 'start'}/${uid('w')}-${file.name.toLowerCase().replace(/[^\w.]+/g, '-')}`; toast('Lade Bild hoch …');
      try { await GH.putBytes(path, new Uint8Array(await file.arrayBuffer()), 'Medien: ' + path); (k === 'news' ? ST.newsEdit : ST.adEdit).image = GH.rawUrl(path); toast('Hochgeladen', 'ok'); } catch (er) { toast(er.message, 'error'); }
      return showTab();
    }
    return uploadMedia(k, files);
  }
  const mt = e.target.closest('[data-mt]'); if (mt) return saveMaint(mt.dataset.mt, mt.checked);
});
