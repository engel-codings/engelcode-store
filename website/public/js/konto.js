// EngelCode – Kontosicherheit: Anmeldung in zwei Schritten (Authenticator-App), E-Mail bestätigen, Konto- und Update-Mails.
// Die zwei Schritte prüft Firebase selbst: Ohne den Code gibt es kein Anmeldetoken, auch nicht an der Website vorbei.
const IDT2 = 'https://identitytoolkit.googleapis.com/v2/accounts/';
const KS = { info: null, enroll: null, agree: null };

// ---------- Kennung dieses Browsers (für die Warnung bei neuen Geräten) ----------
function devId() { let d = store.get('dev'); if (!d) { d = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join(''); store.set('dev', d); } return d; }
/** Sagt dem Server kurz Bescheid. Er prüft, was sich am Konto geändert hat, und schickt die passende E-Mail */
async function accPing(extra = {}) {
  if (!Auth.user) return null; const id = Auth.user.id;
  try { const r = await fetch('/api/account/ping', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (await Auth.token()) }, body: JSON.stringify({ dev: devId(), lang: i18n.lang, app: !!window.ECHub, ...extra }) }); const d = await r.json(); if (r.ok && Auth.user?.id === id) KS.info = d; } catch {} return KS.info;
}

// ---------- Code abfragen ----------
/** Fenster über allem, damit ein offenes Formular darunter erhalten bleibt */
function mfaAsk(text = 'Öffne deine Authenticator-App und gib den 6-stelligen Code für EngelCode ein.') {
  return new Promise((res, rej) => {
    $('#mfaBox')?.remove(); const d = document.createElement('div'); d.id = 'mfaBox'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = `<form class="dialog mfa"><img src="/assets/mark.svg" alt="" class="amark"><h2>${i18n.tr('Code eingeben')}</h2><p class="mut">${i18n.tr(text)}</p><input class="in code" name="c" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000 000" required aria-label="Code"><div class="aerr" role="status"></div><button class="btn primary block lg" type="submit">${i18n.tr('Bestätigen')}</button><button class="btn ghost block" type="button" data-x>${i18n.tr('Abbrechen')}</button><p class="note">${i18n.tr('Handy verloren? Schreib von deiner Konto-E-Mail an support@engelcodehub.de.')}</p></form>`;
    document.body.appendChild(d); const f = d.firstChild, inp = f.elements.c; setTimeout(() => inp.focus(), 50); const end = () => d.remove();
    const send = () => { const c = inp.value.replace(/\D/g, ''); if (c.length !== 6) return; res({ code: c, fail: (m) => { const e = f.querySelector('.aerr'); if (e) e.textContent = i18n.tr(m); inp.value = ''; inp.focus(); return new Promise((a) => { f.onsubmit = (ev) => { ev.preventDefault(); const n = inp.value.replace(/\D/g, ''); if (n.length === 6) a(n); }; inp.oninput = () => { if (inp.value.replace(/\D/g, '').length === 6) f.requestSubmit(); }; d._rej = null; f.querySelector('[data-x]').onclick = () => { end(); a(null); }; }); }, close: end }); };
    f.onsubmit = (e) => { e.preventDefault(); send(); }; inp.oninput = () => { if (inp.value.replace(/\D/g, '').length === 6) send(); }; f.querySelector('[data-x]').onclick = () => { end(); rej(new Error('Abgebrochen.')); };
  });
}
/** Antwort der Anmeldung prüfen: Ist ein zweiter Schritt nötig, wird der Code abgefragt. Ergebnis hat immer idToken und refreshToken */
async function mfaFinish(d) {
  if (!d.mfaPendingCredential) return d; const f = (d.mfaInfo || []).find((x) => 'totpInfo' in x) || (d.mfaInfo || [])[0]; if (!f) throw new Error('Dieser zweite Schritt wird nicht unterstützt.');
  const w = await mfaAsk(); let code = w.code;
  for (;;) {
    try { const r = await post(`${IDT2}mfaSignIn:finalize?key=${CFG.apiKey}`, { mfaPendingCredential: d.mfaPendingCredential, mfaEnrollmentId: f.mfaEnrollmentId, totpVerificationInfo: { verificationCode: code } }); w.close(); return { ...d, ...r }; }
    catch (e) { if (/neu an/.test(e.message)) { w.close(); throw e; } code = await w.fail(e.message); if (!code) throw new Error('Abgebrochen.'); }
  }
}

// ---------- Bereich im Konto ----------
/** 2FA erst anbieten, wenn der veröffentlichte Launcher den Code abfragen kann. Sonst käme man dort nicht mehr rein */
const mfaReady = () => { const v = String(Catalog.data?.launcher?.version || '0').split('.').map(Number); return v[0] > 2 || (v[0] === 2 && v[1] >= 2); };
function secBox() {
  const i = KS.info, u = Auth.user; if (!i) return '<div class="box" id="secBox"><h3>Sicherheit</h3><p class="mut">Wird geladen …</p></div>';
  const on = (i.mfa || []).length > 0, st = (ok, a, b) => `<span class="pill ${ok ? 'ok' : 'warn'}">${ok ? a : b}</span>`;
  return `<div class="box" id="secBox"><h3>Sicherheit</h3>
    <div class="kv"><span>E-Mail-Adresse</span><b>${st(i.verified, 'Bestätigt', 'Noch nicht bestätigt')}</b></div>
    ${i.verified ? '' : '<p class="mut">Ohne bestätigte Adresse kannst du die Anmeldung in zwei Schritten nicht einschalten und bekommst keine Warnungen.</p><div class="btnrow"><button class="btn primary" data-ks="verify">Bestätigungs-Mail senden</button><button class="btn ghost" data-ks="reload">Ich habe bestätigt</button></div>'}
    <div class="kv" style="margin-top:16px"><span>Anmeldung in zwei Schritten (2FA)</span><b>${st(on, 'An', 'Aus')}</b></div>
    <p class="mut">Beim Anmelden brauchst du zusätzlich einen Code aus einer Authenticator-App, zum Beispiel Google Authenticator. So kommt niemand nur mit deinem Passwort in dein Konto.</p>
    <div class="btnrow">${on ? '<button class="btn ghost danger" data-ks="off">2FA ausschalten</button>' : `<button class="btn primary" data-ks="on" ${i.verified && mfaReady() ? '' : 'disabled'}>2FA einschalten</button>`}</div>${on || mfaReady() ? '' : '<p class="note">Kommt mit der nächsten Version des EngelCode Hub.</p>'}
    <h3 style="margin-top:26px">E-Mails von uns</h3>
    <div class="kv"><span>Neue Anmeldung, Passwort, E-Mail, 2FA, Käufe</span><b><span class="pill ok">Immer an</span></b></div>
    ${window.ECHub ? '' : `<label class="ssw"><span><b>Angemeldet bleiben</b><small>Aus: Du wirst abgemeldet, sobald du den Tab schließt. Gut für fremde Computer.</small></span><input type="checkbox" class="cksw" data-stay ${RT.stay ? 'checked' : ''}></label>`}
    <label class="ssw"><span><b>News per E-Mail</b><small>Neue Spiele, Updates, Neuigkeiten und Angebote. Jederzeit abbestellbar.</small></span><input type="checkbox" class="cksw" data-ksnews ${i.news ? 'checked' : ''}></label></div>`;
}
async function secLoad() { await accPing(); const b = $('#secBox'); if (b) { b.outerHTML = secBox(); i18n.apply?.($('#secBox')); } }

/** Einschalten verlangt bei Firebase eine frische Anmeldung */
async function freshToken(pw) {
  const u = Auth.user; if (u.google) { await Auth.google(); if (Auth.user?.id !== u.id) throw new Error('Das war ein anderes Konto.'); return Auth.token(); }
  const d = await mfaFinish(await post(`${IDT}signInWithPassword?key=${CFG.apiKey}`, { email: u.email, password: pw, returnSecureToken: true })); await Auth.session(d.refreshToken); return d.idToken;
}
const pwField = () => (Auth.user.google ? (Auth.prep().catch(() => {}), '') + `<p>${i18n.tr('Zur Sicherheit meldest du dich gleich noch einmal mit Google an.')}</p>` : '<label class="fl">Dein Passwort<input class="in" name="pw" type="password" autocomplete="current-password" required></label>');
function mfaIntro() { modal(`<h2>2FA einschalten</h2><p class="mut">Du brauchst eine Authenticator-App auf deinem Handy, zum Beispiel <b>Google Authenticator</b> oder Microsoft Authenticator. Beide sind kostenlos.</p><form id="ksOn">${pwField()}<div class="aerr" role="status"></div><button class="btn primary block lg" type="submit">Weiter</button></form>`); }
function mfaQr(s) {
  const name = Auth.user.email || Auth.user.name; const url = `otpauth://totp/${encodeURIComponent('EngelCode:' + name)}?secret=${s.sharedSecretKey}&issuer=EngelCode&algorithm=${String(s.hashingAlgorithm || 'SHA1').replace('_', '')}&digits=${s.verificationCodeLength || 6}&period=${s.periodSec || 30}`;
  const q = qrcode(0, 'M'); q.addData(url); q.make(); const key = s.sharedSecretKey.match(/.{1,4}/g).join(' ');
  modal(`<h2>App verbinden</h2><ol class="steps"><li>Öffne deine Authenticator-App und tippe auf das Plus.</li><li>Scanne diesen Code:<div class="qr">${q.createSvgTag({ cellSize: 5, margin: 12, scalable: true })}</div><details class="howto"><summary>Kein Scan möglich? Schlüssel eintippen</summary><p class="note">Wähle in der App „Einrichtungsschlüssel eingeben“, Name EngelCode, Typ „Zeitbasiert“.</p><code class="mkey" data-notr>${esc(key)}</code></details></li><li>Gib den 6-stelligen Code aus der App ein:</li></ol>
    <form id="ksCode"><input class="in code" name="c" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000 000" required aria-label="Code"><div class="aerr" role="status"></div><button class="btn primary block lg" type="submit">2FA einschalten</button></form>
    <p class="note">Schreib dir den Schlüssel auf und bewahre ihn sicher auf. Damit kannst du die App auf einem neuen Handy wieder einrichten.</p>`);
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-ks]'); if (!b) return; if (!Auth.user) return loginModal(); const k = b.dataset.ks;
  if (k === 'verify') { b.disabled = true; try { await post(`${IDT}sendOobCode?key=${CFG.apiKey}`, { requestType: 'VERIFY_EMAIL', idToken: await Auth.token() }); toast('E-Mail verschickt. Klick auf den Link darin.', 'ok'); } catch (x) { toast(x.message, 'error'); } setTimeout(() => (b.disabled = false), 20000); return; }
  if (k === 'reload') { try { await Auth.session(RT.get()); } catch {} await secLoad(); if (!KS.info?.verified) toast('Noch nicht bestätigt. Schau auch im Spam-Ordner nach.'); return; }
  if (k === 'on') return mfaIntro();
  if (k === 'off') return modal(`<h2>2FA ausschalten</h2><p>Danach reicht zum Anmelden wieder dein Passwort oder Google.</p><form id="ksOff">${pwField()}<div class="aerr" role="status"></div><div class="btnrow"><button class="btn ghost danger" type="submit">Ausschalten</button><button class="btn primary" type="button" data-close>Abbrechen</button></div></form>`);
});
document.addEventListener('change', async (e) => {
  if (!('ksnews' in e.target.dataset)) return; const on = e.target.checked;
  try { await newsSwitch(on); toast(on ? 'Du bekommst ab jetzt News per E-Mail.' : 'Abbestellt.', 'ok'); if (on && !KS.info.verified) toast('Bestätige noch deine E-Mail-Adresse, vorher verschicken wir nichts.'); } catch (x) { e.target.checked = !on; toast(x.message, 'error'); }
});
document.addEventListener('submit', async (e) => {
  const f = e.target; if (!['ksOn', 'ksCode', 'ksOff'].includes(f.id)) return; e.preventDefault(); const er = f.querySelector('.aerr'), b = f.querySelector('[type=submit]'); er.textContent = ''; b.disabled = true;
  try {
    if (f.id === 'ksOn') { const t = await freshToken(f.elements.pw?.value); const r = await post(`${IDT2}mfaEnrollment:start?key=${CFG.apiKey}`, { idToken: t, totpEnrollmentInfo: {} }); KS.enroll = { t, s: r.totpSessionInfo }; mfaQr(r.totpSessionInfo); }
    if (f.id === 'ksCode') { const c = f.elements.c.value.replace(/\D/g, ''); if (c.length !== 6) throw new Error('Der Code hat 6 Ziffern.'); const r = await post(`${IDT2}mfaEnrollment:finalize?key=${CFG.apiKey}`, { idToken: KS.enroll.t, displayName: 'Authenticator-App', totpVerificationInfo: { sessionInfo: KS.enroll.s.sessionInfo, verificationCode: c } }); KS.enroll = null; await Auth.session(r.refreshToken); closeModal(); toast('2FA ist an. Ab jetzt brauchst du beim Anmelden den Code.', 'ok'); await secLoad(); }
    if (f.id === 'ksOff') { let t = await freshToken(f.elements.pw?.value), rt = null; for (const m of KS.info.mfa) { const r = await post(`${IDT2}mfaEnrollment:withdraw?key=${CFG.apiKey}`, { idToken: t, mfaEnrollmentId: m.id }); if (r.idToken) t = r.idToken; if (r.refreshToken) rt = r.refreshToken; } if (rt) await Auth.session(rt); closeModal(); toast('2FA ist aus.', 'ok'); await secLoad(); }
  } catch (x) { er.textContent = i18n.tr(x.message); } finally { b.disabled = false; }
});
document.addEventListener('auth', () => {
  if (!Auth.user) { KS.info = null; KS.uid = null; $('#agreeBox')?.remove(); return; } if (KS.uid === Auth.user.id) return; KS.uid = Auth.user.id;
  setTimeout(async () => { const a = KS.agree; KS.agree = null; await accPing(a ? { terms: a.terms, ...(a.news ? { news: true } : {}) } : {}); if ($('[data-nlbox]')) nlFill(); agreeCheck(); }, a0());
});
const a0 = () => (KS.agree ? 0 : 1200);

// ---------- Zustimmung zu AGB und Datenschutz ----------
/** Wer sich mit Google oder im Launcher angemeldet hat, bestätigt einmal. Ändern sich die AGB wesentlich, wird ECPages.TERMS erhöht und es wird neu gefragt */
function agreeCheck() {
  const i = KS.info; if (!Auth.user || !i || i.email === false || i.terms === undefined || i.terms === ECPages.TERMS || $('#agreeBox') || Auth.isOwner() || window.ECHub || /^\/(agb|datenschutz|regeln|impressum|widerruf|support|jugendschutz)/.test(location.pathname)) return;
  const d = document.createElement('div'); d.id = 'agreeBox'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
  d.innerHTML = `<form class="dialog mfa"><img src="/assets/mark.svg" alt="" class="amark"><h2>Kurz bestätigen</h2><p class="mut">Damit du dein EngelCode-Konto nutzen kannst, brauchen wir einmal deine Bestätigung.</p>${i.news ? '' : NEWSPICK}${TERMSBOX}<div class="aerr" role="status"></div><button class="btn primary block lg" type="submit">Bestätigen</button><button class="btn ghost block" type="button" data-x>Abmelden</button></form>`; document.body.appendChild(d); i18n.apply?.(d);
  const f = d.firstChild; f.querySelector('[data-x]').onclick = () => { d.remove(); Auth.logout(); render(); };
  f.onsubmit = async (e) => { e.preventDefault(); const b = f.querySelector('[type=submit]'); b.disabled = true; const r = await accPing({ terms: ECPages.TERMS, ...(f.elements.news?.value === '1' ? { news: true } : {}) }); if (r?.terms === ECPages.TERMS) { d.remove(); if ($('[data-nlbox]')) nlFill(); if ($('#secBox')) secLoad(); return; } b.disabled = false; f.querySelector('.aerr').textContent = i18n.tr('Das hat nicht geklappt. Versuch es bitte noch einmal.'); };
}
addEventListener('popstate', () => setTimeout(agreeCheck, 300)); document.addEventListener('click', (e) => { if (e.target.closest('[data-link]')) setTimeout(agreeCheck, 600); });

// ---------- Seite „News per E-Mail“ ----------
function pageNewsletter() {
  setTimeout(nlFill, 60); const gs = (Catalog.data.games || []).filter((g) => !g.hidden && g.hero), img = gs[0]?.hero;
  return `<div class="nl"><div class="nlhero">${img ? `<img src="${esc(img)}" alt="">` : ''}<div><small>News per E-Mail</small><h1>Verpass nichts mehr</h1><p>Updates, neue Spiele, Neuigkeiten und Angebote von EngelCode. Direkt in dein Postfach.</p></div></div>
    <div class="nlgrid"><div>${[['Updates zuerst', 'Du erfährst sofort, was neu ist, wenn ein Spiel oder der Hub ein Update bekommt.'], ['Neue Spiele', 'Wir schreiben dir, wenn etwas Neues erscheint.'], ['Angebote', 'Rabatte und Aktionen, bevor sie vorbei sind.'], ['Kein Spam', 'Wir schreiben nur, wenn es sich lohnt. Abbestellen geht mit einem Klick.']].map(([t, x]) => `<div class="nlp"><b>${t}</b><p>${x}</p></div>`).join('')}</div><div class="box" data-nlbox><p class="mut">Wird geladen …</p></div></div></div>`;
}
function nlFill() {
  const b = $('[data-nlbox]'); if (!b) return; const i = KS.info;
  if (!Auth.user) b.innerHTML = '<h3>Mit deinem Konto anmelden</h3><p class="mut">Du brauchst ein kostenloses EngelCode-Konto. Beim Erstellen kannst du die News gleich auswählen.</p><button class="btn primary block lg" data-nl="reg">Konto erstellen</button><button class="btn ghost block" data-nl="log" style="margin-top:10px">Ich habe schon ein Konto</button>';
  else if (!i) { b.innerHTML = '<p class="mut">Wird geladen …</p>'; accPing().then(() => KS.info && nlFill()); }
  else b.innerHTML = i.news ? `<h3>Du bist dabei</h3><p class="mut">News gehen an <b data-notr>${esc(Auth.user.email || '')}</b>.</p>${i.verified ? '' : '<div class="callout">Bestätige noch deine E-Mail-Adresse, vorher verschicken wir nichts.</div><button class="btn primary block" data-ks="verify">Bestätigungs-Mail senden</button>'}<button class="btn ghost block" data-nl="off" style="margin-top:10px">Abbestellen</button>` : `<h3>News einschalten</h3><p class="mut">Wir schicken sie an <b data-notr>${esc(Auth.user.email || '')}</b>.</p><button class="btn primary block lg" data-nl="on">Ja, schickt mir News</button><p class="note">Du kannst sie jederzeit in jeder E-Mail oder hier abbestellen. Mehr dazu in der <a href="/datenschutz" data-link>Datenschutzerklärung</a>.</p>`;
}
async function newsSwitch(on) { const r = await fetch('/api/account/news', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (await Auth.token()) }, body: JSON.stringify({ on }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); if (KS.info) KS.info.news = d.news; return d.news; }
document.addEventListener('click', async (e) => { const b = e.target.closest('[data-nl]'); if (!b) return; const k = b.dataset.nl; if (k === 'reg') return loginModal('register'); if (k === 'log') return loginModal('login'); b.disabled = true; try { await newsSwitch(k === 'on'); toast(k === 'on' ? 'Du bekommst ab jetzt News per E-Mail.' : 'Abbestellt.', 'ok'); nlFill(); } catch (x) { toast(x.message, 'error'); b.disabled = false; } });
/** Hat jemand in der E-Mail abbestellt, steht der Schalter beim Zurückkommen auf die Website gleich richtig */
let ksSeen = 0; document.addEventListener('visibilitychange', async () => { if (document.hidden || !Auth.user || !KS.info || !$('#secBox, [data-nlbox]') || Date.now() - ksSeen < 3000) return; ksSeen = Date.now(); const was = KS.info.news; await accPing(); if (KS.info.news !== was) { nlFill(); const s = $('[data-ksnews]'); if (s) s.checked = KS.info.news; } });
