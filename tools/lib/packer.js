// Packt einen Spielordner in ZIP-Teile (GitHub erlaubt max. 2 GB pro Datei).
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const archiver = require('archiver');

const PART_SIZE = Number(process.env.EC_PART_SIZE) || 1900 * 1024 * 1024; // 1,9 GB pro Teil

function folderSize(dir) {
  let total = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) total += folderSize(p); else if (e.isFile()) total += fs.statSync(p).size;
  }
  return total;
}

function findExes(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (out.length < 200) findExes(p, base, out); }
    else if (/\.exe$/i.test(e.name) && !/unins|crash|redist|setup|vc_/i.test(e.name)) out.push(path.relative(base, p).replace(/\\/g, '/'));
  }
  return out;
}

// Zippt den Ordner und teilt die ZIP bei Bedarf in Teile. Liefert {parts:[{file,size}], size, sha256, installedSize}
function packFolder(srcDir, outBase, onProgress) {
  return new Promise((resolve, reject) => {
    const installedSize = folderSize(srcDir);
    const hash = crypto.createHash('sha256');
    const parts = [];
    let partIdx = 0, partOut = null, partWritten = 0, total = 0;
    const openPart = () => {
      const file = `${outBase}.zip${partIdx === 0 ? '' : ''}.part${String(partIdx + 1).padStart(2, '0')}`;
      partOut = fs.createWriteStream(file);
      parts.push({ file, size: 0 });
      partWritten = 0;
    };
    openPart();

    const archive = archiver('zip', { zlib: { level: 6 } });
    archive.on('warning', (e) => { if (e.code !== 'ENOENT') reject(e); });
    archive.on('error', reject);
    archive.on('progress', (p) => onProgress && onProgress(p.fs.processedBytes, installedSize));

    archive.on('data', (chunk) => {
      hash.update(chunk);
      total += chunk.length;
      let offset = 0;
      while (offset < chunk.length) {
        const room = PART_SIZE - partWritten;
        const slice = chunk.subarray(offset, offset + room);
        archive.pause();
        const ok = partOut.write(slice);
        partWritten += slice.length; parts[parts.length - 1].size += slice.length; offset += slice.length;
        if (partWritten >= PART_SIZE && offset <= chunk.length) { partOut.end(); partIdx++; openPart(); }
        if (ok) archive.resume(); else partOut.once('drain', () => archive.resume());
      }
    });
    archive.on('end', () => {
      partOut.end(() => {
        // leeren letzten Teil entfernen
        const last = parts[parts.length - 1];
        if (last.size === 0 && parts.length > 1) { fs.unlinkSync(last.file); parts.pop(); }
        // nur ein Teil -> normale .zip
        if (parts.length === 1) {
          const zip = `${outBase}.zip`;
          fs.renameSync(parts[0].file, zip); parts[0].file = zip;
        }
        resolve({ parts, size: total, sha256: hash.digest('hex'), installedSize });
      });
    });
    archive.directory(srcDir, false);
    archive.finalize();
  });
}

module.exports = { packFolder, findExes, folderSize };
