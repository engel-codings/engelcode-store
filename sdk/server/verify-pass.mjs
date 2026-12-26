// EngelCode Shield – Ausweis-Prüfung für Spielserver (Cloudflare Worker, Node 18+, Deno). Version 1.0
//
// Ablauf beim Verbinden zu einem Multiplayer-Server:
//   1. Server schickt dem Spiel einen Zufallswert:            const nonce = crypto.randomUUID();
//   2. Spiel holt den Ausweis:                                EngelCodeShield.request_pass(nonce) -> pass_token
//   3. Spiel schickt pass_token, Server prüft:                const p = await verifyPass(token, { game: 'rostwald', nonce, maxAge: 120 });
//   4. p === null -> Verbindung ablehnen. Sonst gelten p.uid und p.name – NIE die Namen/IDs, die das Spiel selbst schickt.
// Damit können gesperrte Spieler, Leute ohne Kauf und nachgebaute Clients nicht mehr unter fremdem Namen beitreten.
const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAyaMjtpEesyfTCwuhZrLg
1ldInxdx9VOUHcNk+pJrVitUuz/VrvKOAOQxsLNm4gS0eEiHb+LoeTZO1SuPxxGl
JToS7+syjtQuXiTdVg4hIJbDsLHvbmIpNMUy97iPQKb9pa9TUYqUckXpZ5UShQTf
aKToaaim253dYJ97UGh8vqT+G1tlPDueGAy5LP0/F5NUFC5xsykO946VpmVypeqS
X2DHk+MpL70g2lq4AEzm/ogw0gbY+idhsfhpVpSZnCPJPxbWRByUK+QvMiikmLAd
igmSJyAPDB6WDZreKnuClcP6ssGK7TYuKHYYpjNbuk3TEKocRW8GEtK9eWNYxZtN
KwIDAQAB
-----END PUBLIC KEY-----`;
let KEY = null;
const bytes = (b64) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function verifyPass(token, { game, nonce = '', maxAge = 0, publicKey = PUBLIC_KEY } = {}) {
  try {
    const [v, p, sig] = String(token || '').split('.'); if (v !== 'EC1' || !p || !sig) return null;
    const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    if (!KEY || KEY.pem !== publicKey) KEY = { pem: publicKey, k: await crypto.subtle.importKey('spki', bytes(publicKey.replace(/-----[^-]+-----|\s/g, '')), alg, false, ['verify']) };
    if (!(await crypto.subtle.verify(alg.name, KEY.k, bytes(sig), new TextEncoder().encode(`${v}.${p}`)))) return null;
    const d = JSON.parse(new TextDecoder().decode(bytes(p))); const now = Date.now() / 1000;
    if (d.game !== game || d.exp < now || (nonce && d.nonce !== nonce) || (maxAge && now - d.iat > maxAge)) return null;
    return d; // { uid, name, game, ver, latest, paid, nonce, iat, exp }
  } catch { return null; }
}
