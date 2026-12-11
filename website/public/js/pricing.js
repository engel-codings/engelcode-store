// EngelCode Hub – Preise, Angebote, Sale-Aktionen und Rabattcodes (gleiche Rechnung im Launcher und in der Oberfläche)
(function (root) {
  'use strict';
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const ts = (d, end) => { if (!d) return null; const s = String(d); const t = new Date(s.length <= 10 ? s + (end ? 'T23:59:59' : 'T00:00:00') : s).getTime(); return Number.isFinite(t) ? t : null; };
  const inRange = (from, until, now) => { const a = ts(from), b = ts(until, true); return (a == null || now >= a) && (b == null || now <= b); };
  /** Produkt-Kennung: Spiel "rostwald", DLC "rostwald--werkstatt" */
  const itemId = (gameId, dlcId) => (dlcId ? `${gameId}--${dlcId}` : gameId);
  /** Aktive Sale-Aktionen für ein Produkt */
  function eventsFor(catalog, id, now) {
    return (catalog.sales || []).filter((e) => e.active !== false && e.pct > 0 && inRange(e.from, e.until, now) && (!(e.items || []).length || e.items.includes(id) || e.items.includes(id.split('--')[0] + '--*')));
  }
  /**
   * Preis berechnen.
   * pricing: { paid, price, currency, salePrice, saleFrom, saleUntil, saleLabel, methods }
   * coupon (optional): { pct | amount, items, from, until, label } – bereits geprüfter Rabattcode
   */
  function quote(catalog, pricing, id, { now = Date.now(), coupon = null } = {}) {
    const p = pricing || {};
    if (!p.paid) return { paid: false, now: 0, base: 0, old: null, pct: 0, label: '', until: null, cur: p.currency || 'EUR' };
    const base = r2(p.price); let best = base, label = '', until = null;
    if (p.salePrice > 0 && p.salePrice < base && inRange(p.saleFrom, p.saleUntil, now)) { best = r2(p.salePrice); label = p.saleLabel || 'Angebot'; until = p.saleUntil || null; }
    for (const e of eventsFor(catalog, id, now)) { const v = r2(base * (1 - Math.min(95, e.pct) / 100)); if (v < best) { best = v; label = e.title || 'Sale'; until = e.until || null; } }
    let couponOff = 0;
    if (coupon && inRange(coupon.from, coupon.until, now) && (!(coupon.items || []).length || coupon.items.includes(id) || coupon.items.includes(id.split('--')[0] + '--*'))) {
      const v = coupon.pct ? r2(best * (1 - Math.min(100, coupon.pct) / 100)) : r2(Math.max(0, best - (coupon.amount || 0)));
      couponOff = r2(best - v); best = v;
    }
    const pct = best < base ? Math.round((1 - best / base) * 100) : 0;
    return { paid: true, now: best, base, old: best < base ? base : null, pct, label, until, couponOff, cur: p.currency || 'EUR' };
  }
  const api = { quote, itemId, eventsFor, inRange, ts, r2 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Pricing = api;
})(typeof window !== 'undefined' ? window : globalThis);
