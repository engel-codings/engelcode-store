// GitHub als kostenloser Spiele-Server für EngelCode Hub.
// Wird vom Launcher (Studio) und vom Kommandozeilen-Tool (tools/publish.js) benutzt.
'use strict';
const fs = require('fs');
const https = require('https');
const path = require('path');

const API = 'https://api.github.com';
const UA = 'EngelCode-Hub';

class GitHub {
  constructor({ token, owner, repo, branch = 'main' }) {
    this.token = token; this.owner = owner; this.repo = repo; this.branch = branch;
  }

  headers(extra = {}) {
    return {
      'User-Agent': UA,
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      ...extra,
    };
  }

  async api(method, url, body) {
    const res = await fetch(url.startsWith('http') ? url : API + url, {
      method,
      headers: this.headers(body ? { 'Content-Type': 'application/json' } : {}),
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) {
      const msg = (data && data.message) || text || res.statusText;
      const err = new Error(`GitHub ${res.status}: ${msg}`); err.status = res.status; throw err;
    }
    return data;
  }

  get r() { return `/repos/${this.owner}/${this.repo}`; }

  whoami() { return this.api('GET', '/user'); }

  async repoExists() {
    try { await this.api('GET', this.r); return true; } catch (e) { if (e.status === 404) return false; throw e; }
  }

  createRepo() {
    return this.api('POST', '/user/repos', {
      name: this.repo, description: 'EngelCode Hub – Spiele-Server (Katalog, Bilder, Downloads)',
      private: false, auto_init: true,
    });
  }

  async getFile(p) {
    try {
      const d = await this.api('GET', `${this.r}/contents/${encodeURI(p)}?ref=${this.branch}`);
      return { sha: d.sha, content: Buffer.from(d.content, 'base64') };
    } catch (e) { if (e.status === 404) return null; throw e; }
  }

  async putFile(p, buffer, message) {
    const old = await this.getFile(p);
    return this.api('PUT', `${this.r}/contents/${encodeURI(p)}`, {
      message: message || `Update ${p}`,
      content: Buffer.from(buffer).toString('base64'),
      branch: this.branch,
      ...(old ? { sha: old.sha } : {}),
    });
  }

  rawUrl(p) { return `https://raw.githubusercontent.com/${this.owner}/${this.repo}/${this.branch}/${p}`; }

  async getCatalog() {
    const f = await this.getFile('catalog.json');
    return f ? JSON.parse(f.content.toString('utf8')) : null;
  }

  async saveCatalog(catalog, message) {
    catalog.updated = new Date().toISOString();
    return this.putFile('catalog.json', Buffer.from(JSON.stringify(catalog, null, 2), 'utf8'), message || 'Katalog aktualisiert');
  }

  async getOrCreateRelease(tag, name, body) {
    try { return await this.api('GET', `${this.r}/releases/tags/${encodeURIComponent(tag)}`); }
    catch (e) { if (e.status !== 404) throw e; }
    return this.api('POST', `${this.r}/releases`, { tag_name: tag, name: name || tag, body: body || '', target_commitish: this.branch });
  }

  // Lädt eine (auch große) Datei als Release-Anhang hoch – gestreamt, mit Fortschritt.
  async uploadAsset(release, filePath, assetName, onProgress) {
    assetName = assetName || path.basename(filePath);
    // gleichnamigen alten Anhang entfernen
    for (const a of release.assets || []) {
      if (a.name === assetName) await this.api('DELETE', `${this.r}/releases/assets/${a.id}`);
    }
    const size = fs.statSync(filePath).size;
    const url = new URL(`https://uploads.github.com/repos/${this.owner}/${this.repo}/releases/${release.id}/assets`);
    url.searchParams.set('name', assetName);
    return new Promise((resolve, reject) => {
      const req = https.request(url, {
        method: 'POST',
        headers: this.headers({ 'Content-Type': 'application/octet-stream', 'Content-Length': size }),
      }, (res) => {
        let buf = '';
        res.on('data', (c) => (buf += c));
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) resolve(JSON.parse(buf));
          else reject(new Error(`Upload fehlgeschlagen (${res.statusCode}): ${buf.slice(0, 300)}`));
        });
      });
      req.on('error', reject);
      let sent = 0;
      const rs = fs.createReadStream(filePath, { highWaterMark: 1024 * 1024 });
      rs.on('data', (chunk) => { sent += chunk.length; onProgress && onProgress(sent, size); });
      rs.on('error', reject);
      rs.pipe(req);
    });
  }
}

module.exports = { GitHub };
