// EngelCode – Website: gemeinsame Grundlagen (Store-Daten, Konto, Datenbank, GitHub, Übersetzer)
// Dasselbe Konto wie im EngelCode Hub, in Orbit und in allen Spielen (Firebase).
'use strict';
const CFG = {
  apiKey: 'AIzaSyDehLuW3rirZSso_FjJzf6P1vxOjFIoGRs', projectId: 'orbit-game-8f095',
  db: 'https://orbit-game-8f095-default-rtdb.europe-west1.firebasedatabase.app',
  store: { owner: 'engel-codings', repo: 'engelcode-store', branch: 'main' },
};
const IDT = 'https://identitytoolkit.googleapis.com/v1/accounts:';
const SV = { '.sv': 'timestamp' };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d = null) { try { const v = localStorage.getItem('ec.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { v == null ? localStorage.removeItem('ec.' + k) : localStorage.setItem('ec.' + k, JSON.stringify(v)); } catch {} } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Store-Katalog ----------
// GitHub liefert Dateien über ein CDN mit Verzögerung aus – darum wird über die Commit-Kennung geladen, die nie veraltet.
const Catalog = {
  data: null, sha: null,
  async latestSha() {
    // höchstens einmal pro Minute fragen (GitHub erlaubt je Besucher 60 Anfragen pro Stunde)
    const c = store.get('shaCache'); if (c && Date.now() - c.t < 60000) return c.sha;
    const sha = await this._sha(); if (sha) store.set('shaCache', { sha, t: Date.now() }); return sha;
  },
  async _sha() {
    const s = CFG.store;
    const r = await fetch(`https://api.github.com/repos/${s.owner}/${s.repo}/commits/${s.branch}`, { cache: 'no-store', headers: { Accept: 'application/vnd.github.sha' } });
    if (!r.ok) return null; const t = (await r.text()).trim(); return /^[0-9a-f]{40}$/.test(t) ? t : null;
  },
  async load(sha) {
    const s = CFG.store;
    try {
      sha = sha || (await this.latestSha().catch(() => null));
      const url = sha ? `https://raw.githubusercontent.com/${s.owner}/${s.repo}/${sha}/catalog.json` : `https://raw.githubusercontent.com/${s.owner}/${s.repo}/${s.branch}/catalog.json?t=${Date.now()}`;
      const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status);
      const c = await r.json();
      if (!sha && this.data && this.data.updated && c.updated && c.updated < this.data.updated) return this.data;
      this.data = c; this.sha = sha; store.set('catalog', c); return c;
    } catch (e) { this.data = this.data || store.get('catalog') || { games: [], promos: [], announcements: [] }; this.data._offline = true; return this.data; }
  },
  set(c, sha) { this.data = c; if (sha) this.sha = sha; store.set('catalog', c); },
  games() { return (this.data?.games || []).filter((g) => !g.hidden).sort((a, b) => (b.priority || 0) - (a.priority || 0)); },
  game(id) { return (this.data?.games || []).find((g) => g.id === id); },
};

// ---------- Konto (Firebase Authentication – wie im Launcher) ----------
const AUTH_MSG = {
  EMAIL_EXISTS: 'Diese E-Mail hat schon ein EngelCode-Konto – z. B. aus Orbit über Google. Bitte nutze „Mit Google anmelden“ oder melde dich mit deinem Passwort an.',
  EMAIL_NOT_FOUND: 'E-Mail oder Passwort ist falsch.', INVALID_PASSWORD: 'E-Mail oder Passwort ist falsch.', INVALID_LOGIN_CREDENTIALS: 'E-Mail oder Passwort ist falsch.',
  INVALID_EMAIL: 'Bitte eine gültige E-Mail-Adresse eingeben.', MISSING_PASSWORD: 'Bitte ein Passwort eingeben.', USER_DISABLED: 'Dieses Konto wurde gesperrt.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Zu viele Versuche. Bitte warte kurz.', TOKEN_EXPIRED: 'Bitte melde dich neu an.', INVALID_REFRESH_TOKEN: 'Bitte melde dich neu an.',
  INVALID_CODE: 'Der Code stimmt nicht. Nimm den aktuellen Code aus der App.', INVALID_MFA_CODE: 'Der Code stimmt nicht. Nimm den aktuellen Code aus der App.', MISSING_CODE: 'Der Code hat 6 Ziffern.', TOTP_CHALLENGE_TIMEOUT: 'Das hat zu lange gedauert. Fang bitte noch einmal von vorn an.',
  INVALID_MFA_PENDING_CREDENTIAL: 'Das hat zu lange gedauert. Bitte melde dich neu an.', CREDENTIAL_TOO_OLD_LOGIN_AGAIN: 'Bitte melde dich neu an.', UNVERIFIED_EMAIL: 'Bestätige zuerst deine E-Mail-Adresse.', SECOND_FACTOR_EXISTS: '2FA ist schon eingeschaltet.', OPERATION_NOT_ALLOWED: 'Das ist gerade noch nicht freigeschaltet.',
};
function authErr(code) { const k = String(code || '').split(' ')[0].split(':')[0]; if (k.startsWith('WEAK_PASSWORD')) return 'Das Passwort muss mindestens 6 Zeichen haben.'; return AUTH_MSG[k] || 'Anmeldung fehlgeschlagen (' + code + ').'; }
async function post(url, body, form) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' }, body: form ? new URLSearchParams(body).toString() : JSON.stringify(body) });
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(authErr(d.error?.message || r.status)); return d;
}
const NAME_RE = /^[\p{L}\p{N}_\-.]([\p{L}\p{N}_\-. ]{1,18})[\p{L}\p{N}_\-.]$/u;
function checkName(name) {
  const n = String(name || '').trim();
  if (n.length < 3 || n.length > 20) return 'Der Spielername muss 3 bis 20 Zeichen haben.';
  if (!NAME_RE.test(n)) return 'Erlaubt sind Buchstaben, Zahlen, Leerzeichen, Punkt, Binde- und Unterstrich.';
  if (window.Filter && Filter.isOffensive(n)) return 'Dieser Spielername ist nicht erlaubt.';
  return null;
}
const keyOf = (n) => String(n).trim().toLowerCase().replace(/[.#$\[\]\/]/g, '_');
function codeOf(uid) { let h = 7; for (const ch of uid) h = (h * 31 + ch.charCodeAt(0)) % 4294967296; const al = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = '', v = h; for (let i = 0; i < 6; i++) { s += al[v % al.length]; v = Math.floor(v / al.length); } return s; }

/** Anmeldung merken: normal dauerhaft, ohne „Angemeldet bleiben“ nur bis der Browser-Tab zugeht */
const RT = {
  get stay() { return store.get('stay') !== false; }, set stay(v) { const t = this.get(); store.set('stay', v ? null : false); if (t) this.set(t); },
  get() { try { return sessionStorage.getItem('ec.rt') || store.get('rt'); } catch { return store.get('rt'); } },
  set(v) { const s = this.stay; store.set('rt', v && s ? v : null); try { v && !s ? sessionStorage.setItem('ec.rt', v) : sessionStorage.removeItem('ec.rt'); } catch {} },
};
const Auth = {
  user: null, idToken: null, exp: 0,
  async session(rt) {
    const d = await post(`https://securetoken.googleapis.com/v1/token?key=${CFG.apiKey}`, { grant_type: 'refresh_token', refresh_token: rt }, true);
    this.idToken = d.id_token; this.exp = Date.now() + (Number(d.expires_in) - 60) * 1000; RT.set(d.refresh_token);
    const u = (await post(`${IDT}lookup?key=${CFG.apiKey}`, { idToken: this.idToken })).users?.[0] || {};
    const p = await DB.get(`players/${u.localId}`).catch(() => null);
    this.user = { id: u.localId, email: u.email, name: (p && p.name) || u.displayName || (u.email || '').split('@')[0], code: codeOf(u.localId), google: (u.providerUserInfo || []).some((x) => x.providerId === 'google.com'), needsName: !(p && p.name) };
    // E-Mail für den Owner (Meldungen, Käufe) wie im Launcher hinterlegen
    if (u.email) DB.patch(`private/${u.localId}`, { email: u.email, name: this.user.name, provider: this.user.google ? 'google' : 'password', web: true }).catch(() => {});
    document.dispatchEvent(new CustomEvent('auth')); return this.user;
  },
  async restore() { if (window.ECHub) { const h = await window.ECHub.session().catch(() => null); if (h?.rt) store.set('rt', h.rt); if (h?.gh) store.set('ghToken', h.gh); } const rt = RT.get(); if (!rt) return null; try { return await this.session(rt); } catch (e) { if (/neu an/.test(e.message)) RT.set(null); return null; } },
  async login(email, pw) { const d = await mfaFinish(await post(`${IDT}signInWithPassword?key=${CFG.apiKey}`, { email, password: pw, returnSecureToken: true })); return this.session(d.refreshToken); },
  async register(name, email, pw) {
    name = String(name || '').trim(); const bad = checkName(name); if (bad) throw new Error(bad);
    const taken = await fetch(`${CFG.db}/names/${encodeURIComponent(keyOf(name))}.json`).then((r) => r.json()).catch(() => null);
    if (taken) throw new Error('Dieser Spielername ist schon vergeben.');
    // Von einem gesperrten Internetanschluss aus gibt es vorübergehend keine neuen Konten (wie im Launcher)
    const chk = await fetch('/api/device/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then((r) => r.json()).catch(() => ({}));
    if (chk.ok === false) throw new Error('Über diesen Internetanschluss können gerade keine neuen Konten erstellt werden.');
    const d = await post(`${IDT}signUp?key=${CFG.apiKey}`, { email, password: pw, returnSecureToken: true });
    const owner = await fetch(`${CFG.db}/names/${encodeURIComponent(keyOf(name))}.json?auth=${d.idToken}`).then((r) => r.json()).catch(() => null);
    if (owner && owner !== d.localId) { await post(`${IDT}delete?key=${CFG.apiKey}`, { idToken: d.idToken }).catch(() => {}); throw new Error('Dieser Spielername ist schon vergeben.'); }
    await fetch(`${CFG.db}/names/${encodeURIComponent(keyOf(name))}.json?auth=${d.idToken}`, { method: 'PUT', body: JSON.stringify(d.localId) }).catch(() => {});
    await fetch(`${CFG.db}/players/${d.localId}.json?auth=${d.idToken}`, { method: 'PATCH', body: JSON.stringify({ name, key: keyOf(name), seen: SV }) }).catch(() => {});
    await fetch(`${CFG.db}/codes/${codeOf(d.localId)}.json?auth=${d.idToken}`, { method: 'PUT', body: JSON.stringify(d.localId) }).catch(() => {});
    await post(`${IDT}update?key=${CFG.apiKey}`, { idToken: d.idToken, displayName: name, returnSecureToken: false });
    post(`${IDT}sendOobCode?key=${CFG.apiKey}`, { requestType: 'VERIFY_EMAIL', idToken: d.idToken }).catch(() => {});
    return this.session(d.refreshToken);
  },
  async reset(email) { await post(`${IDT}sendOobCode?key=${CFG.apiKey}`, { requestType: 'PASSWORD_RESET', email }); },
  domain() { return (this._dom ||= fetch('/api/auth/domain').then((r) => r.json()).then((d) => d.domain || `${CFG.projectId}.firebaseapp.com`).catch(() => `${CFG.projectId}.firebaseapp.com`)); }, // Adresse, die Google bei der Anmeldung zeigt
  /** Lädt alles für die Google-Anmeldung schon beim Öffnen des Fensters. Browser erlauben ein Pop-up nur direkt nach dem Klick */
  gReady: false,
  prep() {
    return (this._prep ||= (async () => {
      const F = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-'; const [, dom] = await Promise.all([loadScript(F + 'app-compat.js').then(() => loadScript(F + 'auth-compat.js')), this.domain()]);
      if (!firebase.apps.length) firebase.initializeApp({ apiKey: CFG.apiKey, authDomain: dom, projectId: CFG.projectId }); this._gdom = dom;
      const a = firebase.auth(), d = a._delegate; try { await d._initializationPromise; await Promise.race([d._popupRedirectResolver._initialize(d), new Promise((r) => setTimeout(r, 8000))]); } catch {} this.gReady = true;
    })().catch((e) => { this._prep = null; throw e; }));
  },
  gProv() { const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p; },
  async gDone(r) { const u = await this.session(r.user.refreshToken); firebase.auth().signOut().catch(() => {}); return u; },
  async gFail(e) {
    if (e && e.code === 'auth/multi-factor-auth-required' && e.customData?._serverResponse?.mfaPendingCredential) return this.session((await mfaFinish(e.customData._serverResponse)).refreshToken);
    const c = (e && e.code) || ''; if (c === 'auth/unauthorized-domain') throw new Error('Die Anmeldung mit Google geht auf dieser Adresse gerade nicht. Bitte nutze engelcodehub.de.');
    if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request' || c === 'auth/user-cancelled') throw new Error('Abgebrochen.');
    if (c === 'auth/popup-blocked') throw new Error('Dein Browser hat das Google-Fenster blockiert. Klick bitte noch einmal oder erlaube Pop-ups für engelcodehub.de.');
    if (c === 'auth/network-request-failed' || !c) throw new Error('Google ist gerade nicht erreichbar. Prüf deine Internetverbindung und versuch es noch einmal.');
    throw new Error('Google-Anmeldung hat nicht geklappt: ' + c);
  },
  /** redirect: blockiert der Browser das Fenster, geht es ohne Pop-up auf derselben Seite weiter. Klappt nur, wenn die Anmeldeseite unter unserer eigenen Adresse läuft */
  async google(redirect = false) {
    try { if (!this.gReady) await this.prep(); return await this.gDone(await firebase.auth().signInWithPopup(this.gProv())); }
    catch (e) {
      if (redirect && e?.code === 'auth/popup-blocked' && this._gdom === location.hostname) { try { sessionStorage.setItem('ec_gredir', '1'); } catch { return this.gFail(e); } try { await firebase.auth().signInWithRedirect(this.gProv()); return new Promise(() => {}); } catch (x) { sessionStorage.removeItem('ec_gredir'); return this.gFail(x); } }
      return this.gFail(e);
    }
  },
  /** Rückkehr von Google nach der Anmeldung ohne Pop-up */
  async googleBack() { try { if (!sessionStorage.getItem('ec_gredir')) return null; sessionStorage.removeItem('ec_gredir'); } catch { return null; } let r; try { await this.prep(); r = await firebase.auth().getRedirectResult(); } catch (e) { return this.gFail(e); } return r && r.user ? this.gDone(r) : null; },
  async token() { if (!this.idToken || Date.now() > this.exp) await this.session(RT.get()); return this.idToken; },
  async setName(name) {
    name = String(name || '').trim(); const bad = checkName(name); if (bad) throw new Error(bad);
    const k = keyOf(name); const cur = await DB.get(`names/${k}`).catch(() => null);
    if (cur && cur !== this.user.id) throw new Error('Dieser Spielername ist schon vergeben.');
    await DB.put(`names/${k}`, this.user.id);
    const old = this.user.name && keyOf(this.user.name); if (old && old !== k && !this.user.needsName) await DB.del(`names/${old}`).catch(() => {});
    await DB.patch(`players/${this.user.id}`, { name, key: k });
    await DB.put(`codes/${this.user.code}`, this.user.id).catch(() => {});
    await post(`${IDT}update?key=${CFG.apiKey}`, { idToken: await this.token(), displayName: name, returnSecureToken: false }).catch(() => {});
    this.user.name = name; this.user.needsName = false; document.dispatchEvent(new CustomEvent('auth')); return this.user;
  },
  logout() { this.user = null; this.idToken = null; RT.set(null); document.dispatchEvent(new CustomEvent('auth')); },
  isOwner() { return !!(this.user && (Catalog.data?.owners || []).includes(this.user.id)); },
};
const SCR = {}; function loadScript(src) { return (SCR[src] ||= new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete SCR[src]; s.remove(); rej(new Error('Laden fehlgeschlagen')); }; document.head.appendChild(s); })); }

// ---------- Datenbank (Realtime Database über REST) ----------
const DB = {
  async req(method, path, body, query = '') {
    const tok = Auth.user ? await Auth.token() : null;
    const r = await fetch(`${CFG.db}/${path}.json?${tok ? 'auth=' + tok : ''}${query}`, { method, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); if (!r.ok) { const e = new Error(r.status === 401 ? 'Keine Berechtigung' : 'Datenbankfehler ' + r.status); e.status = r.status; throw e; }
    return t ? JSON.parse(t) : null;
  },
  get(p, q) { return this.req('GET', p, undefined, q); }, put(p, b) { return this.req('PUT', p, b); }, patch(p, b) { return this.req('PATCH', p, b); }, post(p, b) { return this.req('POST', p, b); }, del(p) { return this.req('DELETE', p); },
};

// ---------- GitHub (nur Owner – der Schlüssel bleibt in diesem Browser) ----------
const GH = {
  get token() { return store.get('ghToken'); },
  set token(v) { store.set('ghToken', v || null); },
  r: () => `https://api.github.com/repos/${CFG.store.owner}/${CFG.store.repo}`,
  async api(method, url, body) {
    let r; try { r = await fetch(url.startsWith('http') ? url : this.r() + url, { method, cache: 'no-store', headers: { Authorization: `Bearer ${this.token}`, Accept: 'application/vnd.github+json', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }); }
    catch { throw new Error('Keine Verbindung zu GitHub.'); }
    if (r.status === 204) return null; const d = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(r.status === 401 ? 'Der GitHub-Schlüssel ist ungültig oder abgelaufen.' : r.status === 403 || r.status === 404 ? 'Der GitHub-Schlüssel hat keine Schreibrechte für den Store.' : `GitHub ${r.status}: ${d.message || ''}`); e.status = r.status; throw e; }
    return d;
  },
  async check() { const d = await this.api('GET', ''); if (!d.permissions || !d.permissions.push) throw new Error('Der GitHub-Schlüssel hat keine Schreibrechte für den Store.'); return d; },
  async getFile(p) { try { const d = await this.api('GET', `/contents/${encodeURI(p)}?ref=${CFG.store.branch}&t=${Date.now()}`); return { sha: d.sha, text: d.content ? b64dec(d.content) : '' }; } catch (e) { if (e.status === 404) return null; throw e; } },
  async putBytes(p, bytes, message) {
    for (let i = 0; ; i++) {
      const old = await this.getFile(p).catch(() => null);
      try { return await this.api('PUT', `/contents/${encodeURI(p)}`, { message: message || 'Update ' + p, content: b64bytes(bytes), branch: CFG.store.branch, ...(old ? { sha: old.sha } : {}) }); }
      catch (e) { if (e.status !== 409 || i >= 4) throw e; await sleep(1500 * (i + 1)); }
    }
  },
  rawUrl: (p) => `https://raw.githubusercontent.com/${CFG.store.owner}/${CFG.store.repo}/${CFG.store.branch}/${p}`,
  /** Katalog sicher ändern: neuesten Stand holen, ändern, speichern – bei Konflikt neu versuchen. Danach sofort überall sichtbar. */
  async updateCatalog(mutate, message) {
    for (let i = 0; ; i++) {
      const f = await this.getFile('catalog.json'); const c = f ? JSON.parse(f.text) : { games: [], promos: [], announcements: [] };
      const out = (await mutate(c)) || c; out.updated = new Date().toISOString();
      try {
        const r = await this.api('PUT', '/contents/catalog.json', { message: message || 'Katalog aktualisiert (Website)', branch: CFG.store.branch, content: b64bytes(new TextEncoder().encode(JSON.stringify(out, null, 2))), ...(f ? { sha: f.sha } : {}) });
        const sha = r && r.commit && r.commit.sha; Catalog.set(out, sha); if (sha) store.set('shaCache', { sha, t: Date.now() });
        if (sha && Auth.user) DB.put('hubmeta/catalog', { sha, t: SV }).catch(() => {}); // Signal: alle Launcher laden sofort neu
        return out;
      } catch (e) { if (e.status !== 409 || i >= 4) throw e; await sleep(1200 * (i + 1)); }
    }
  },
};
function b64bytes(bytes) { let s = ''; const ch = 0x8000; for (let i = 0; i < bytes.length; i += ch) s += String.fromCharCode.apply(null, bytes.subarray(i, i + ch)); return btoa(s); }
function b64dec(b) { const bin = atob(b.replace(/\n/g, '')); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder().decode(u); }

// ---------- Übersetzer (MyMemory – wie im Launcher, gleiche Kennungen im Katalog) ----------
const TR = {
  cache: new Map(),
  async sha1(s) { const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(String(s))); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 12); },
  async line(text, to) {
    const k = to + '|' + text; if (this.cache.has(k)) return this.cache.get(k);
    const u = new URL('https://api.mymemory.translated.net/get'); u.searchParams.set('q', text); u.searchParams.set('langpair', `de|${to}`);
    const em = store.get('trEmail'); if (em) u.searchParams.set('de', em);
    const r = await fetch(u); const d = await r.json().catch(() => null); const out = d && d.responseData && d.responseData.translatedText;
    if (!r.ok || !out || d.responseStatus >= 400 || /MYMEMORY WARNING|QUOTA/i.test(out)) throw new Error(/QUOTA|WARNING/i.test(out || '') || r.status === 429 ? 'Tageslimit des Übersetzers erreicht – die Übersetzung wird später nachgeholt.' : 'Übersetzer nicht erreichbar.');
    const c = out.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&'); this.cache.set(k, c); return c;
  },
  pieces(l) { if (l.length <= 450) return [l]; const o = []; let c = ''; for (const s of l.split(/(?<=[.!?])\s+/)) { if ((c + ' ' + s).length > 450 && c) { o.push(c); c = s; } else c = c ? c + ' ' + s : s; } if (c) o.push(c); return o; },
  async text(t, to) {
    const out = [];
    for (const l of String(t || '').split('\n')) {
      const m = /^(\s*(?:#{1,3}\s|[-*]\s|\d+\.\s)?)(.*)$/.exec(l); const pre = m[1], body = m[2];
      if (!body.trim() || !/[A-Za-zÄÖÜäöüß]/.test(body)) { out.push(l); continue; }
      const bold = /^\*\*(.+)\*\*$/.exec(body.trim()); const src = bold ? bold[1] : body; const parts = [];
      for (const p of this.pieces(src)) parts.push(await this.line(p, to));
      out.push(pre + (bold ? `**${parts.join(' ')}**` : parts.join(' ')));
    }
    return out.join('\n');
  },
  /** Felder übersetzen, nur wenn sich der deutsche Text geändert hat. Gibt Hinweise zurück (z. B. Tageslimit). */
  async fields(obj, fields, log) {
    if (!obj) return []; obj._tr = obj._tr || {};
    for (const f of fields) {
      const src = obj[f]; if (typeof src !== 'string' || !src.trim()) continue; const h = await this.sha1(src);
      for (const to of ['en', 'ru']) { const k = `${f}_${to}`; if (obj._tr[k] === h && obj[k]) continue; try { log && log(`Übersetze ${f} → ${to.toUpperCase()} …`); obj[k] = await this.text(src, to); obj._tr[k] = h; } catch (e) { return [e.message]; } }
    }
    return [];
  },
};
const TRF = { game: ['tagline', 'description', 'genre', 'richDefault', 'ageWhy'], dlc: ['title', 'description'], news: ['title', 'text'], promo: ['title', 'text', 'badge'], maint: ['message'], payment: ['name', 'info', 'note'], hist: ['changelog'], btn: ['label'], link: ['label'], sale: ['title', 'text'], launcher: ['notes'] };
