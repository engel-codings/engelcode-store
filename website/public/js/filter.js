// Filter für Beleidigungen (Deutsch, Englisch, Russisch) – für Chat und Spielernamen.
// Erkennt auch Schreibweisen wie „f.u.c.k“, „4rschl0ch“ oder „wi chser“.
(function () {
'use strict';

// strong: wird auch innerhalb von Wörtern erkannt · word: nur als ganzes Wort (sonst zu viele Fehltreffer)
const STRONG = [
  // Deutsch
  'arschloch', 'arschgeige', 'wichser', 'hurensohn', 'hurenkind', 'fotze', 'schlampe', 'missgeburt', 'spasti', 'nutte', 'ficker', 'fickdich', 'verpissdich',
  'drecksau', 'dreckssau', 'scheisskerl', 'scheißkerl', 'mistgeburt', 'schwuchtel', 'kanake', 'neger', 'untermensch', 'heilhitler', 'siegheil', 'kinderficker', 'mongo',
  // Englisch
  'fuck', 'motherfucker', 'cunt', 'asshole', 'bitch', 'whore', 'slut', 'retard', 'faggot', 'nigger', 'nigga', 'dickhead', 'bastard', 'wanker', 'pussy', 'cocksucker', 'kys',
  // Russisch
  'блять', 'блядь', 'бляд', 'сука', 'хуй', 'хуе', 'хуё', 'пизд', 'ебан', 'ебат', 'ёбан', 'уебок', 'уёбок', 'еблан', 'мудак', 'мудил', 'пидор', 'пидар', 'долбоеб', 'долбоёб', 'шлюха', 'гандон', 'гондон', 'залуп', 'выебан',
];
const WORD = ['spast', 'hure', 'opfer', 'penner', 'idiot', 'dick', 'fag', 'cock', 'nazi', 'hitler', 'бля', 'хер', 'жопа', 'дебил', 'урод'];

const LEET = { a: 'a4@àáâä', e: 'e3€èéê', i: 'i1!|íì', o: 'o0öóò', u: 'uüúù', s: 's5$ß', t: 't7', g: 'g9', b: 'b8', l: 'l1|', z: 'z2' };
const esc = (c) => c.replace(/[.*+?^${}()|[\]\\\-]/g, '\\$&');
function letter(c) { const set = LEET[c]; return set ? `[${[...set].map(esc).join('')}]` : esc(c); }
function pattern(w) { return [...w].map((c) => `${letter(c)}+`).join('[\\s._\\-*]*'); }

const strongRe = new RegExp(`(${STRONG.map(pattern).join('|')})`, 'giu');
const wordRe = new RegExp(`(?<![\\p{L}\\p{N}])(${WORD.map(pattern).join('|')})(?![\\p{L}\\p{N}])`, 'giu');

/** true, wenn der Text eine Beleidigung enthält */
function isOffensive(text) {
  const t = String(text || '').toLowerCase();
  strongRe.lastIndex = 0; wordRe.lastIndex = 0;
  return strongRe.test(t) || wordRe.test(t);
}
/** Ersetzt Beleidigungen durch Sternchen (erster Buchstabe bleibt) */
function censor(text) {
  const star = (m) => m[0] + '*'.repeat(Math.max(2, [...m].length - 1));
  return String(text || '').replace(strongRe, star).replace(wordRe, star);
}

window.Filter = { isOffensive, censor };
})();
