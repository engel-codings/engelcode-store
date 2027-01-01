// EngelCode – feste Seiten (Rechtliches, Support, Über uns) und Seitentitel.
// Diese Datei nutzen der Browser UND der Server (für Google): Text nur hier ändern.
(() => {
  'use strict';
  const HOST = 'https://engelcodehub.de', MAIL = 'support@engelcodehub.de', STAND = '31. Dezember 2026';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const legal = (c) => ({ name: 'Max Hofmann', brand: 'EngelCode', street: '', city: '', country: 'Deutschland', email: MAIL, phone: '', taxId: '', tax: '', youth: '', ...((c && c.legal) || {}) });
  const mail = (l) => `<a href="mailto:${esc(l.email)}" data-notr>${esc(l.email)}</a>`;
  const addr = (l) => [l.name, l.brand && l.brand !== l.name ? l.brand : '', l.street, l.city, l.country].filter(Boolean).map(esc).join('<br>');
  const visible = (c) => ((c && c.games) || []).filter((g) => !g.hidden).sort((a, b) => (b.priority || 0) - (a.priority || 0));
  const names = (c) => visible(c).filter((g) => g.status !== 'comingsoon').map((g) => g.title);
  const paid = (g) => !!(g.pricing && g.pricing.paid);
  const note = '<p class="note legalnote">Rechtlich gilt nur die deutsche Fassung dieser Seite.</p>';
  const doc = (title, body) => `<article class="doc"><h1>${title}</h1>${note}<div data-tb>${body}</div></article>`;
  const nt = (t) => `<span data-notr>${t}</span>`; // Namen, Adressen: nie übersetzen
  const a = (href, t) => `<a href="${href}" data-link>${t}</a>`;

  // ---------- Startseite: Text für Besucher und Suchmaschinen ----------
  function homeText() {
    return `<section class="sec about"><div class="sech"><h2>Was ist EngelCode?</h2></div>
      <div class="aboutgrid"><div><p>EngelCode ist ein kleiner Spieleentwickler aus Deutschland. Hier findest du alle Spiele von EngelCode für Windows-PCs, vom Laden-Simulator bis zum Horrorspiel, dazu Neuigkeiten, Patch Notes und Bewertungen von Spielern.</p>
</div>
      <div><h3>Der EngelCode Hub</h3><p>Der EngelCode Hub, kurz Engel Hub, ist der kostenlose Launcher für alle Spiele von EngelCode. Er installiert die Spiele, hält sie automatisch aktuell, speichert Spielstände in der Cloud und bringt dich mit Freunden und Chat zusammen. Ein Konto reicht für alles.</p><a class="more" href="/download" data-link>Launcher laden →</a></div>
      <div><h3>EngelCode Shield</h3><p>EngelCode Shield ist der eingebaute Schutz vor Cheats. Er prüft vor dem Start und beim Spielen, ob Spieldateien verändert wurden oder Cheat-Programme laufen. Private Dateien liest er nicht.</p><a class="more" href="/shield" data-link>Mehr über Shield →</a></div></div></section>`;
  }

  // ---------- Über uns ----------
  const about = (c) => `<div class="ph"><h1>Über EngelCode</h1></div><div class="prose">
    <p class="lead">EngelCode entwickelt eigene PC-Spiele und den EngelCode Hub, den Launcher dazu.</p>
    <h2>Was wir machen</h2><p>Hinter EngelCode steht ein kleines, unabhängiges Projekt aus Deutschland. Die Spiele entstehen Schritt für Schritt, und Rückmeldungen von Spielern fließen direkt in die nächsten Updates ein.</p>
    <h2>Warum ein eigener Launcher?</h2><p>Im EngelCode Hub kommen Updates automatisch, Spielstände sind in der Cloud gesichert und Freunde sind nur einen Klick entfernt. Alles läuft über ein einziges Konto.</p>
    <h2>So schreibt man uns</h2><p>Der Name ist EngelCode, der Launcher heißt EngelCode Hub. Du suchst nach Engel Code, EngelHub, Engel Hub oder EngelCodeHub? Dann bist du hier richtig, gemeint ist dasselbe.</p>
    <h2>Unsere Spiele</h2><ul>${visible(c).map((g) => `<li><a href="/spiel/${encodeURIComponent(g.id)}" data-link data-notr>${esc(g.title)}</a></li>`).join('')}</ul>
    <h2>Kontakt</h2><p>Fragen, Ideen oder Presseanfragen? Schreib an ${mail(legal(c))} oder nutze den Support.</p><p><a class="btn primary" href="/support" data-link>Zum Support</a></p></div>`;

  // ---------- Support ----------
  const FAQ = [
    ['Ist EngelHub dasselbe wie der EngelCode Hub?', 'Ja. EngelHub oder Engel Hub ist nur die kurze Schreibweise. Der Launcher heißt EngelCode Hub, und das Original gibt es auf engelcodehub.de.'],
    ['Windows warnt beim Installieren. Ist das normal?', 'Ja. Der Launcher ist noch nicht digital signiert, deshalb kennt Windows ihn nicht. Klicke auf „Weitere Informationen“ und dann auf „Trotzdem ausführen“. Lade das Setup nur von engelcodehub.de herunter.'],
    ['Warum startet mein Spiel nicht?', 'Starte Spiele immer über den EngelCode Hub. Hilft das nicht, öffne in der Bibliothek die Optionen des Spiels und klicke auf „Reparieren“. Steht dort „Wartungsarbeiten“, ist das Spiel bald wieder da.'],
    ['Ich habe mein Passwort vergessen.', 'Klicke beim Anmelden auf „Vergessen?“ und gib deine E-Mail-Adresse ein. Du bekommst dann einen Link. Schau auch im Spam-Ordner nach.'],
    ['Wie bekomme ich mein gekauftes Spiel?', 'Nach dem Kauf wird deine Zahlung geprüft und das Spiel für dein Konto freigeschaltet. Bei einer Überweisung kann das bis zu 24 Stunden nach Zahlungseingang dauern. Einen Spielschlüssel löst du unter „Mein Konto“ sofort ein.'],
    ['Wie widerrufe ich einen Kauf?', 'Nutze unten auf jeder Seite den Knopf „Vertrag widerrufen“. Eine Anmeldung ist dafür nicht nötig.'],
    ['Wie schütze ich mein Konto mit 2FA?', 'Öffne „Mein Konto“, dann „Anmeldung und Daten“ und schalte die Anmeldung in zwei Schritten ein. Du brauchst eine Authenticator-App, zum Beispiel Google Authenticator. Bewahre den Schlüssel aus der Einrichtung gut auf.'],
    ['Wie lösche ich mein Konto?', 'Melde dich auf dieser Website an, öffne „Mein Konto“ und wähle „Konto löschen“.'],
    ['Mein Konto oder PC ist gesperrt. Was kann ich tun?', 'Schreib uns über das Formular mit deinem Spielernamen. Jede Beschwerde schaut sich ein Mensch an.'],
  ];
  const TOPICS = [['frage', 'Allgemeine Frage'], ['technik', 'Technisches Problem'], ['kauf', 'Kauf und Rechnung'], ['konto', 'Konto und Anmeldung'], ['sperre', 'Sperre oder Verwarnung'], ['melden', 'Rechtswidrigen Inhalt melden'], ['daten', 'Datenschutz'], ['jugend', 'Jugendschutz'], ['presse', 'Presse und Kooperation']];
  const support = (c) => `<div class="ph"><h1>Hilfe &amp; Support</h1><p class="mut">Antworten auf häufige Fragen. Nichts dabei? Dann schreib uns.</p></div>
    <div class="dlgrid"><div><h2 class="h2">Häufige Fragen</h2><div class="faq">${FAQ.map(([q, t]) => `<details><summary>${q}</summary><p>${t}</p></details>`).join('')}</div></div>
    <div><h2 class="h2">Kontakt</h2><form id="contactForm" class="box"><label class="fl">Thema<select class="in" name="topic">${TOPICS.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
      <label class="fl">Name<input class="in" name="name" maxlength="80" autocomplete="name" required></label><label class="fl">E-Mail<input class="in" name="email" type="email" maxlength="120" autocomplete="email" required></label>
      <label class="fl">Nachricht<textarea class="in" name="text" rows="6" maxlength="4000" required></textarea></label><input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p class="note">Wir nutzen deine Angaben nur, um dir zu antworten. Mehr dazu in der <a href="/datenschutz" data-link>Datenschutzerklärung</a>.</p><div class="aerr" role="status"></div><button class="btn primary block" type="submit">Nachricht senden</button></form>
      <p class="note">Oder per E-Mail an ${mail(legal(c))}.</p></div></div>`;

  // ---------- Community-Regeln ----------
  const rules = () => `<div class="ph"><h1>Community-Regeln</h1><p class="mut">Diese Regeln gelten für Chat, Freunde, Bewertungen und alle Spiele von EngelCode.</p></div><div class="prose">
    <h2>Das ist wichtig</h2><ul><li>Geh respektvoll mit anderen um.</li><li>Keine Beleidigungen, Drohungen, Hetze oder Belästigung.</li><li>Keine sexuellen, gewaltverherrlichenden oder rechtswidrigen Inhalte.</li><li>Gib keine privaten Daten weiter, weder deine noch die von anderen.</li><li>Kein Spam, keine Werbung und keine betrügerischen Links.</li><li>Gib dich nicht als jemand anderes oder als EngelCode-Team aus.</li></ul>
    <h2>Fair spielen</h2><ul><li>Keine Cheats, Trainer oder veränderten Spieldateien.</li><li>Nutze Fehler im Spiel nicht aus, sondern melde sie.</li><li>Umgehe keine Sperre mit einem neuen Konto.</li></ul>
    <h2>Was bei Verstößen passiert</h2><p>Je nach Schwere gibt es eine Verwarnung, eine Sperre auf Zeit oder eine dauerhafte Sperre. Eine Sperre kann auch für den PC gelten und neue Konten über denselben Internetanschluss vorübergehend verhindern. Ein Mensch entscheidet, nie ein Automat.</p>
    <h2>Melden und widersprechen</h2><p>Spieler und Nachrichten kannst du direkt im EngelCode Hub melden, rechtswidrige Inhalte auch über das Support-Formular. Bist du mit einer Entscheidung nicht einverstanden, schreib uns über den Support. Wir prüfen sie dann noch einmal.</p><p><a class="btn primary" href="/support" data-link>Zum Support</a></p></div>`;

  // ---------- Impressum ----------
  function impressum(c) {
    const l = legal(c);
    return doc('Impressum', `<h2>Angaben gemäß § 5 DDG</h2><p data-notr>${addr(l)}</p>${l.street ? '' : '<p>Die Anschrift wird ergänzt.</p>'}
      <h2>Kontakt</h2><p>E-Mail: ${mail(l)}<br>${l.phone ? `Telefon: ${esc(l.phone)}<br>` : ''}Kontaktformular: ${a('/support', 'engelcodehub.de/support')}</p>
      ${l.taxId ? `<h2>Umsatzsteuer</h2><p>${esc(l.taxId)}</p>` : ''}
      <h2>Verantwortlich für redaktionelle Inhalte nach § 18 Abs. 2 MStV</h2><p data-notr>${esc(l.name)}${l.street ? `, ${esc(l.street)}, ${esc(l.city)}` : ''}</p>
      ${l.youth ? `<h2>Jugendschutzbeauftragte Person nach § 7 JMStV</h2><p>${esc(l.youth).replace(/\n/g, '<br>')}</p>` : ''}
      <h2>Kontaktstelle nach dem Digital Services Act</h2><p>Behörden und Nutzer erreichen uns unter ${mail(l)}, auf Deutsch oder Englisch.</p>
      <h2>Streitbeilegung</h2><p>Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>
      <h2>Bilder und Marken</h2><p>Name, Logo, Spiele und Grafiken gehören EngelCode oder werden mit passender Lizenz genutzt. Genannte Marken anderer Firmen gehören ihren Inhabern.</p>`);
  }

  // ---------- Datenschutz ----------
  function privacy(c) {
    const l = legal(c); const S = (t, b) => `<h2>${t}</h2>${b}`; const P = (t) => `<p>${t}</p>`; const U = (x) => `<ul>${x.map((y) => `<li>${y}</li>`).join('')}</ul>`;
    return doc('Datenschutzerklärung', P(`Diese Erklärung gilt für die Website engelcodehub.de, den EngelCode Hub (Launcher) und die Spiele, die darüber laufen. Stand: ${STAND}`)
      + S('1. Verantwortlicher', P(`${nt(addr(l))}<br>E-Mail: ${mail(l)}`))
      + S('2. Das Wichtigste in Kürze', U(['Wir nutzen keine Werbe- oder Analyse-Dienste und setzen keine Tracking-Cookies.', 'Wir verkaufen keine Daten.', 'Du kannst dein Konto unter „Mein Konto“ selbst löschen.']))
      + S('3. Besuch der Website', P('Beim Aufruf verarbeitet unser Hoster Cloudflare technisch nötige Daten: IP-Adresse, Zeitpunkt, aufgerufene Seite, Browser und Betriebssystem. Das ist nötig, um die Seite auszuliefern und Angriffe abzuwehren (Art. 6 Abs. 1 Buchst. f DSGVO).') + P('Bilder, Spieldaten, der Store-Katalog und Downloads kommen von GitHub. Dabei erhält GitHub deine IP-Adresse. Grundlage ist unser Interesse an einer zuverlässigen Auslieferung (Art. 6 Abs. 1 Buchst. f DSGVO).'))
      + S('4. Cookies und Speicher im Browser', P('Beim ersten Besuch fragt dich ein Fenster, was du erlaubst. Deine Auswahl änderst du jederzeit unten auf der Seite unter „Cookie-Einstellungen“.') + U(['<b>Notwendig:</b> Anmeldung, Sprache, Altersbestätigung, deine Auswahl und eine Kopie des Store-Katalogs. Dafür ist keine Einwilligung nötig (§ 25 Abs. 2 Nr. 2 TDDDG).', '<b>Videos (freiwillig):</b> Trailer starten automatisch. Sie werden von GitHub geladen, dabei wird deine IP-Adresse übertragen. Ohne Erlaubnis lädt ein Trailer erst, wenn du auf Abspielen klickst.', '<b>Komfort (freiwillig):</b> die Lautstärke der Trailer.', '<b>Trustpilot (freiwillig):</b> der Bewertungsknopf auf der Startseite und weiteren Seiten. Erlaubst du ihn, lädt dein Browser ihn direkt von Trustpilot. Trustpilot erhält dabei deine IP-Adresse und Angaben zu deinem Browser, zählt die Aufrufe des Knopfs und kann Cookies setzen. Ohne Erlaubnis siehst du nur einen einfachen Link. Mehr dazu in der <a href="https://legal.trustpilot.com/for-reviewers/end-user-privacy-terms" target="_blank" rel="noopener">Datenschutzerklärung von Trustpilot</a>.']) + P('Grundlage für die freiwilligen Bereiche ist deine Einwilligung (Art. 6 Abs. 1 Buchst. a DSGVO, § 25 Abs. 1 TDDDG). Dienste von Google werden erst geladen, wenn du „Mit Google anmelden“ anklickst.'))
      + S('5. EngelCode-Konto', P('Für ein Konto verarbeiten wir E-Mail-Adresse, Spielername, Passwort (nur verschlüsselt bei Google Firebase, für uns nicht lesbar), Konto-Kennung und Zeitpunkt der Erstellung. Meldest du dich mit Google an, erhalten wir von Google deine E-Mail-Adresse und deinen Namen. Grundlage ist der Nutzungsvertrag (Art. 6 Abs. 1 Buchst. b DSGVO).') + P('Auf Wunsch merkt sich der EngelCode Hub dein Passwort. Windows verschlüsselt es, und es bleibt auf deinem PC. In den Einstellungen löschst du es jederzeit.') + P('Lädst du ein eigenes Profilbild hoch, speichern wir es verkleinert und ohne Kamera- oder Ortsdaten. Es ist für andere sichtbar, bis du es entfernst.') + P('Deinen Spielernamen, deinen Avatar, deinen Freundescode und ob du online bist, können andere sehen. Welches Spiel du gerade spielst und wann du zuletzt online warst, kannst du ausblenden. Dein Profil ist am Anfang privat. Stellst du es auf öffentlich, können alle deinen Profiltext, dein Lieblingsspiel und, wenn du willst, deine Spielzeit sehen. Deine Bewertungen und Nachrichten im Community-Chat sind für andere sichtbar. Stellst du es wieder auf privat, löschen wir diese Angaben aus dem öffentlichen Bereich. Alles dazu findest du unter „Mein Konto“ und in den Einstellungen des Hubs.'))
      + S('6. EngelCode Hub und Spiele', U(['Spielstände und Fortschritt, wenn Cloud-Speichern genutzt wird', 'Freunde, Einladungen, Chatnachrichten und Clans', 'Online-Status und gerade gespieltes Spiel', 'Discord-Status: Läuft Discord auf deinem PC, gibt der Hub dort das gerade gespielte Spiel, die Spielzeit und die Information weiter, dass der Hub offen ist. Ausschalten kannst du das im Hub unter Einstellungen, Allgemein', 'Spielzeit, Käufe, Freischaltungen und eingelöste Schlüssel', 'Absturzberichte ohne Dokumente oder private Dateien']) + P('Wir brauchen diese Daten für die Funktionen, die du nutzt (Art. 6 Abs. 1 Buchst. b DSGVO). Ist Discord geöffnet, kann der Hub dort dein aktuelles Spiel anzeigen. Das lässt sich in den Einstellungen abschalten.'))
      + S('7. Schutz vor Cheats (EngelCode Shield)', P('Während du spielst, prüft Shield auf deinem PC die Spieldateien, ob bekannte Cheat-Programme oder Cheat-Treiber laufen und ob andere Programme in das Spiel eingreifen. Dafür liest Shield auch den Speicher des Spiels, aber nicht den anderer Programme. Die Prüfung passiert auf deinem Gerät. Nur bei einem Fund oder begründeten Verdacht senden wir Konto, Spiel, Version, Zeitpunkt und die Art des Fundes, zum Beispiel den Namen des Programms oder der DLL. Eine Liste deiner Programme oder Dateien wird nicht verschickt. Grundlage ist unser Interesse an fairem Spiel (Art. 6 Abs. 1 Buchst. f DSGVO).'))
      + S('8. Sperren und PC-Kennung', P('Damit gesperrte Spieler nicht einfach ein neues Konto anlegen, speichern wir einen Prüfwert deiner IP-Adresse und ab Hub-Version 2.1 auch Prüfwerte deines PCs (aus Mainboard-, Laufwerks- und Windows-Kennung). Die ursprünglichen Kennungen und die IP-Adresse speichern wir dabei nicht im Klartext. Grundlage ist unser Interesse, die Regeln durchzusetzen und Missbrauch zu verhindern (Art. 6 Abs. 1 Buchst. f DSGVO).') + P('Nicht mehr benutzte Prüfwerte löschen wir nach 180 Tagen. Sperren über den Internetanschluss enden nach höchstens 30 Tagen. Andere Sperren bleiben gespeichert, solange sie gelten. Über Sperren entscheidet ein Mensch.'))
      + S('9. Käufe und Rechnungen', P('Bei einem Kauf verarbeiten wir Name, E-Mail-Adresse, Spiel, Preis, Zahlungsart, Verwendungszweck und Rechnung. Grundlage sind der Kaufvertrag und gesetzliche Pflichten (Art. 6 Abs. 1 Buchst. b und c DSGVO). Rechnungen und Buchungsbelege müssen wir nach Steuer- und Handelsrecht mehrere Jahre aufbewahren, auch wenn du dein Konto löschst.') + P('Bezahlst du über einen Zahlungsdienst oder deine Bank, gilt dort deren Datenschutzerklärung.'))
      + S('10. Kontakt, Widerruf und E-Mails', P('Schreibst du uns oder widerrufst du einen Vertrag, verarbeiten wir deine Angaben, um das Anliegen zu bearbeiten (Art. 6 Abs. 1 Buchst. b, c oder f DSGVO). Anfragen löschen wir, wenn sie erledigt sind und keine Aufbewahrungspflicht besteht. Der Versand läuft über Google (Gmail) oder STRATO.') + P('Gegen Spam zählen wir kurzzeitig, wie viele Formulare von einem Anschluss kommen. Dafür speichern wir nur einen Prüfwert für höchstens 24 Stunden.')
        + P('<b>E-Mails zu deinem Konto:</b> Bei wichtigen Vorgängen schicken wir dir eine E-Mail, zum Beispiel bei der Registrierung, einer Bestellung, einer Anmeldung auf einem neuen Gerät oder wenn Passwort, E-Mail-Adresse, Spielername oder 2FA geändert werden. Dafür speichern wir E-Mail-Adresse, Name, den letzten Stand dieser Angaben und je Gerät einen Prüfwert. In der Warnung stehen Zeitpunkt, Gerätetyp und Land der Anmeldung. Grundlage sind der Nutzungsvertrag und unser Interesse, Konten zu schützen (Art. 6 Abs. 1 Buchst. b und f DSGVO).')
        + P('<b>Update-Mails:</b> E-Mails zu neuen Spielen, Updates, Neuigkeiten und Angeboten bekommst du nur, wenn du sie einschaltest (Art. 6 Abs. 1 Buchst. a DSGVO, § 7 UWG). Wir speichern, wann du sie ein- oder ausgeschaltet hast, damit wir das nachweisen können. Ob du eine E-Mail öffnest oder anklickst, messen wir nicht. Du kannst sie jederzeit mit einem Klick in der E-Mail oder unter „Mein Konto“ abbestellen.')
        + P('<b>Zustimmung zu AGB und Datenschutz:</b> Wir speichern, wann du welche Fassung bestätigt hast. Grundlage ist unser Interesse, das belegen zu können (Art. 6 Abs. 1 Buchst. f DSGVO).'))
      + S('11. Empfänger', U(['<b>Google Ireland Limited</b> (Firebase: Anmeldung und Datenbank, Standort der Datenbank Belgien; Gmail)', '<b>Cloudflare, Inc.</b> (Website, Server, Schutz)', '<b>GitHub, Inc.</b> (Downloads, Bilder, Store-Katalog)', '<b>STRATO GmbH</b> (E-Mail-Postfach)', '<b>Trustpilot A/S</b>, Kopenhagen, Dänemark (Bewertungsknopf, nur mit deiner Erlaubnis)']) + P('Einige Anbieter sitzen in den USA oder können Daten dort verarbeiten. Die Übermittlung stützt sich auf das EU-US Data Privacy Framework, soweit der Anbieter zertifiziert ist, sonst auf Standardvertragsklauseln der EU-Kommission.'))
      + S('12. Speicherdauer', P('Kontodaten bleiben gespeichert, bis du dein Konto löschst. Beim Löschen entfernen wir Profil, Spielername, Spielstände, Freundesliste und Bewertungen. Chatnachrichten in gemeinsamen Räumen, Käufe und Moderationsdaten können länger bleiben. Auf Anfrage löschen wir sie, soweit keine Pflicht oder kein berechtigtes Interesse entgegensteht.'))
      + S('13. Deine Rechte', P('Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und Datenübertragbarkeit. Eine Einwilligung kannst du jederzeit für die Zukunft widerrufen.') + P('<b>Widerspruchsrecht:</b> Verarbeiten wir Daten auf Grundlage von Art. 6 Abs. 1 Buchst. f DSGVO, kannst du aus Gründen, die sich aus deiner besonderen Situation ergeben, jederzeit widersprechen.') + P(`Schreib dafür an ${mail(l)}. Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren, zum Beispiel beim Landesbeauftragten für den Datenschutz Niedersachsen.`))
      + S('14. Pflicht zur Angabe, Alter', P('Ohne die Kontodaten können wir kein Konto anbieten. Bist du unter 16 Jahre alt, brauchst du für ein Konto die Zustimmung deiner Eltern.')));
  }

  // ---------- AGB ----------
  function terms(c) {
    const l = legal(c); const S = (t, b) => `<h2>${t}</h2>${b.map((x) => `<p>${x}</p>`).join('')}`;
    return doc('Allgemeine Geschäftsbedingungen und Nutzungsbedingungen', `<p>Stand: ${STAND}</p>`
      + S('1. Geltung und Anbieter', [`Diese Bedingungen gelten für die Website engelcodehub.de, den EngelCode Hub, das EngelCode-Konto und die darüber angebotenen Spiele und Erweiterungen. Anbieter ist ${nt(`${esc(l.name)}${l.street ? `, ${esc(l.street)}, ${esc(l.city)}` : ''}`)} („EngelCode“).`, 'Das Angebot richtet sich an Verbraucher.'])
      + S('2. Konto', ['Für die Nutzung brauchst du ein kostenloses Konto. Deine Angaben müssen stimmen, und du darfst deine Zugangsdaten nicht weitergeben.', 'Bist du unter 16 Jahre alt, brauchst du die Zustimmung deiner Eltern. Käufe durch Minderjährige brauchen die Zustimmung der Eltern, soweit das Gesetz nichts anderes vorsieht.', 'Du kannst dein Konto jederzeit löschen. Damit verlierst du den Zugriff auf Spiele, die an das Konto gebunden sind.'])
      + S('3. Nutzungsrecht', ['Du erhältst ein einfaches, nicht übertragbares Recht, die Spiele und den Hub privat zu nutzen. Weitergeben, verkaufen, öffentlich verbreiten oder das Umgehen von Schutzfunktionen ist nicht erlaubt. Gesetzlich erlaubte Nutzungen, insbesondere nach §§ 69d und 69e UrhG, bleiben unberührt.', 'Streams und Videos von den Spielen sind erlaubt, auch wenn du damit Geld verdienst.'])
      + S('4. Technische Voraussetzungen', ['Die Spiele laufen nur zusammen mit dem EngelCode Hub unter Windows. Für Anmeldung, Downloads und Updates brauchst du Internet. Manche Spiele sind offline spielbar, solange sich der Hub regelmäßig verbinden kann, zurzeit mindestens alle 7 Tage.', 'Der Hub enthält EngelCode Shield. Es prüft beim Spielen Spieldateien und laufende Cheat-Programme. Bei einem Fund kann das Spiel beendet werden. Mehr dazu steht in der ' + a('/datenschutz', 'Datenschutzerklärung') + '.'])
      + S('5. Kauf und Vertragsschluss', ['Die Darstellung im Store ist noch kein bindendes Angebot. Mit dem Klick auf „Zahlungspflichtig bestellen“ gibst du ein verbindliches Angebot ab. Der Vertrag kommt zustande, wenn EngelCode das Spiel für dein Konto freischaltet oder die Bestellung per E-Mail bestätigt.', 'Eingaben kannst du bis zum Klick ändern oder den Vorgang abbrechen. Vertragssprache ist Deutsch. Der Vertragstext wird mit deiner Bestellung gespeichert.', 'Alle Preise sind Endpreise in Euro.' + (l.tax === 'klein' ? ' Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.' : l.tax === 'ust' ? ' Sie enthalten die gesetzliche Umsatzsteuer.' : ''), 'Die verfügbaren Zahlungsarten stehen beim Spiel. Bei einer Überweisung ist der Betrag sofort fällig. Freigeschaltet wird in der Regel innerhalb von 24 Stunden nach Zahlungseingang.'])
      + S('6. Widerrufsrecht', [`Verbraucher haben ein gesetzliches Widerrufsrecht. Einzelheiten und den Online-Widerruf findest du unter ${a('/widerruf', 'Widerruf')}.`])
      + S('7. Mängel und Updates', ['Es gelten die gesetzlichen Rechte bei Mängeln digitaler Produkte (§§ 327 ff. BGB). EngelCode stellt die nötigen Aktualisierungen bereit.', 'Spiele mit dem Hinweis „Beta“ oder „Early Access“ sind noch in Entwicklung. Inhalte und Spielstände können sich dort ändern.', 'EngelCode darf Spiele und Hub ändern, wenn es dafür einen triftigen Grund gibt, etwa Sicherheit, neue Technik oder Spielbalance. Dir entstehen dadurch keine Kosten, und wir informieren dich klar und verständlich. Wird die Nutzung mehr als nur unerheblich beeinträchtigt, hast du die Rechte aus § 327r BGB.'])
      + S('8. Verhalten und Inhalte', [`Es gelten die ${a('/regeln', 'Community-Regeln')}. Für Texte, die du veröffentlichst, bist du selbst verantwortlich. Du räumst EngelCode das Recht ein, sie im Rahmen des Dienstes anzuzeigen.`, 'Bei Verstößen kann EngelCode Inhalte entfernen, verwarnen oder Konten und Geräte zeitweise oder dauerhaft sperren. Dabei berücksichtigen wir, wie schwer der Verstoß ist und ob er wiederholt vorkam. Wir nennen dir den Grund, und du kannst über den Support Beschwerde einlegen.'])
      + S('9. Verfügbarkeit', ['EngelCode bemüht sich um einen störungsfreien Betrieb. Wartungsarbeiten und Ausfälle lassen sich aber nicht ganz vermeiden. Deine gesetzlichen Rechte bei bezahlten Produkten bleiben davon unberührt.'])
      + S('10. Haftung', ['EngelCode haftet unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei Verletzung von Leben, Körper oder Gesundheit, nach dem Produkthaftungsgesetz und soweit eine Garantie übernommen wurde.', 'Bei leichter Fahrlässigkeit haftet EngelCode nur, wenn eine wesentliche Vertragspflicht verletzt wurde, und nur für den vorhersehbaren, vertragstypischen Schaden. Wesentlich ist eine Pflicht, deren Erfüllung den Vertrag erst möglich macht und auf die du dich verlassen darfst. Im Übrigen ist die Haftung bei leichter Fahrlässigkeit ausgeschlossen.'])
      + S('11. Beendigung', ['Den Vertrag über das kostenlose Konto kannst du jederzeit beenden. EngelCode kann ihn mit einer Frist von 30 Tagen kündigen. Gekaufte Spiele bleiben dabei nutzbar, oder du bekommst einen angemessenen Ausgleich. Das Recht zur Kündigung aus wichtigem Grund bleibt bestehen.'])
      + S('12. Änderungen dieser Bedingungen', ['Änderungen teilen wir mindestens 30 Tage vorher per E-Mail oder im Hub mit. Für bereits gekaufte Spiele gelten die Bedingungen zum Zeitpunkt des Kaufs, soweit du neuen nicht zustimmst.'])
      + S('13. Schluss', ['Es gilt deutsches Recht. Zwingende Verbraucherschutzregeln des Landes, in dem du lebst, bleiben unberührt. Ist eine Regelung unwirksam, gelten die übrigen weiter.']));
  }

  // ---------- Widerruf ----------
  function withdrawal(c) {
    const l = legal(c);
    return `<article class="doc"><h1>Vertrag widerrufen</h1><p class="lead">Hier kannst du einen Kauf online widerrufen. Du brauchst dafür kein Konto und musst keinen Grund nennen.</p>
      <form id="revokeForm" class="box" data-step="1"><div class="rv1"><label class="fl">Name<input class="in" name="name" maxlength="80" autocomplete="name" required></label>
        <label class="fl">Welcher Kauf? <em>Rechnungsnummer, Verwendungszweck oder Spiel und Kaufdatum</em><input class="in" name="contract" maxlength="200" required></label>
        <label class="fl">E-Mail für die Eingangsbestätigung<input class="in" name="email" type="email" maxlength="120" autocomplete="email" required></label><input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"></div>
        <div class="rv2"></div><div class="aerr" role="status"></div><button class="btn primary block lg" type="submit">Weiter</button></form>
      ${note}<div data-tb><h2>Widerrufsbelehrung</h2><h3>Widerrufsrecht</h3>
      <p>Sie haben das Recht, binnen vierzehn Tagen ohne Angabe von Gründen diesen Vertrag zu widerrufen. Die Widerrufsfrist beträgt vierzehn Tage ab dem Tag des Vertragsabschlusses.</p>
      <p>Um Ihr Widerrufsrecht auszuüben, müssen Sie uns (${nt([l.name, l.street, l.city].filter(Boolean).map(esc).join(', '))}, E-Mail: ${mail(l)}${l.phone ? `, Telefon: ${esc(l.phone)}` : ''}) mittels einer eindeutigen Erklärung (z. B. ein mit der Post versandter Brief oder eine E-Mail) über Ihren Entschluss, diesen Vertrag zu widerrufen, informieren. Sie können dafür das beigefügte Muster-Widerrufsformular verwenden, das jedoch nicht vorgeschrieben ist.</p>
      <p>Sie können Ihr Widerrufsrecht auch online unter ${a('/widerruf', HOST + '/widerruf')} ausüben. Wenn Sie diese Online-Funktion nutzen, werden wir Ihnen unverzüglich eine Eingangsbestätigung auf einem dauerhaften Datenträger (z. B. per E-Mail) mit dem Inhalt der Widerrufserklärung sowie dem Datum und der Uhrzeit ihres Eingangs übermitteln.</p>
      <p>Zur Wahrung der Widerrufsfrist reicht es aus, dass Sie die Mitteilung über die Ausübung des Widerrufsrechts vor Ablauf der Widerrufsfrist absenden.</p>
      <h3>Folgen des Widerrufs</h3><p>Wenn Sie diesen Vertrag widerrufen, haben wir Ihnen alle Zahlungen, die wir von Ihnen erhalten haben, unverzüglich und spätestens binnen vierzehn Tagen ab dem Tag zurückzuzahlen, an dem die Mitteilung über Ihren Widerruf dieses Vertrags bei uns eingegangen ist. Für diese Rückzahlung verwenden wir dasselbe Zahlungsmittel, das Sie bei der ursprünglichen Transaktion eingesetzt haben, es sei denn, mit Ihnen wurde ausdrücklich etwas anderes vereinbart; in keinem Fall werden Ihnen wegen dieser Rückzahlung Entgelte berechnet.</p>
      <h3>Vorzeitiges Erlöschen bei digitalen Inhalten</h3><p>Das Widerrufsrecht erlischt bei einem Vertrag über digitale Inhalte, wenn wir mit der Vertragserfüllung begonnen haben, nachdem Sie ausdrücklich zugestimmt haben, dass wir vor Ablauf der Widerrufsfrist beginnen, Sie Ihre Kenntnis davon bestätigt haben, dass Sie dadurch Ihr Widerrufsrecht verlieren, und wir Ihnen eine Bestätigung des Vertrags mit diesen Angaben zur Verfügung gestellt haben.</p>
      <h2>Muster-Widerrufsformular</h2><p>(Wenn Sie den Vertrag widerrufen wollen, dann füllen Sie bitte dieses Formular aus und senden Sie es zurück.)</p>
      <ul><li>An ${nt(`${[l.name, l.street, l.city].filter(Boolean).map(esc).join(', ')}, ${esc(l.email)}`)}:</li><li>Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über den Kauf der folgenden digitalen Inhalte (*)</li><li>Bestellt am (*)/erhalten am (*)</li><li>Name des/der Verbraucher(s)</li><li>Anschrift des/der Verbraucher(s)</li><li>Unterschrift des/der Verbraucher(s) (nur bei Mitteilung auf Papier)</li><li>Datum</li></ul><p>(*) Unzutreffendes streichen.</p></div></article>`;
  }

  // ---------- Jugendschutz ----------
  const youth = (c) => { const l = legal(c); return `<div class="ph"><h1>Jugendschutz</h1></div><div class="prose">
    <p>Bei jedem Spiel steht, ab welchem Alter wir es empfehlen und warum. Die Angaben sind unsere eigene Einschätzung und keine Freigabe der USK.</p>
    <h2>Alter unserer Spiele</h2><ul>${visible(c).map((g) => `<li><a href="/spiel/${encodeURIComponent(g.id)}" data-link data-notr>${esc(g.title)}</a>: <b>${g.age === '' || g.age == null ? 'Altersangabe folgt' : ageText(g)}</b>${g.ageWhy ? ` · <span data-notr>${esc(typeof loc === 'function' ? loc(g, 'ageWhy') : g.ageWhy)}</span>` : ''}</li>`).join('')}</ul>
    <h2>Tipps für Eltern</h2><ul><li>Richte für dein Kind ein eigenes Windows-Konto mit Familieneinstellungen ein.</li><li>Sprich darüber, dass im Chat keine privaten Daten geteilt werden.</li><li>Unangenehme Nachrichten lassen sich im EngelCode Hub direkt melden, und Freunde kannst du jederzeit entfernen.</li></ul>
    <h2>Kontakt</h2><p>Fragen zum Jugendschutz beantworten wir unter ${mail(l)}.</p><p><a class="btn primary" href="/support?thema=jugend" data-link>Nachricht schreiben</a></p></div>`; };
  const ageText = (g) => (+g.age > 0 ? `Ab ${+g.age} Jahren` : 'Ohne Altersbeschränkung');

  const PAGES = {
    '/ueber': ['Über EngelCode: Spieleentwickler aus Deutschland', 'Wer hinter EngelCode steht, welche PC-Spiele entstehen und warum es mit dem EngelCode Hub einen eigenen Launcher gibt.', about],
    '/support': ['Hilfe & Support', 'Hilfe zu EngelCode-Spielen, zum EngelCode Hub, zu Konto und Käufen. Häufige Fragen und Kontaktformular.', support],
    '/regeln': ['Community-Regeln', 'Diese Regeln gelten für Chat, Bewertungen und alle Spiele von EngelCode.', rules],
    '/jugendschutz': ['Jugendschutz', 'Altersangaben zu allen Spielen von EngelCode und Tipps für Eltern.', youth],
    '/impressum': ['Impressum', 'Impressum und Kontakt von EngelCode.', impressum],
    '/datenschutz': ['Datenschutzerklärung', 'Welche Daten EngelCode auf der Website, im EngelCode Hub und in den Spielen verarbeitet und welche Rechte du hast.', privacy],
    '/agb': ['AGB und Nutzungsbedingungen', 'Bedingungen für das EngelCode-Konto, den EngelCode Hub und den Kauf von Spielen.', terms],
    '/widerruf': ['Vertrag widerrufen', 'Kauf bei EngelCode online widerrufen, mit Widerrufsbelehrung und Muster-Formular.', withdrawal],
  };
  const FIXED = {
    '/roadmap': ['Roadmap: Daran arbeitet EngelCode', 'Was EngelCode plant, woran gerade gearbeitet wird und was fertig ist. Stimm ab, was dir am wichtigsten ist.'],
    '/community': ['Community: Chat und Spieler', 'Chatte mit anderen Spielern im EngelCode Hub, finde Mitspieler und hilf mit, die Spiele von EngelCode besser zu machen.'],
    '/spiele': ['Alle Spiele', 'Alle PC-Spiele von EngelCode: nach Preis, Genre und Merkmalen filtern, kostenlose Demos finden.'], '/angebote': ['Angebote', 'Aktuelle Angebote und Rabatte auf PC-Spiele von EngelCode.'], '/neuigkeiten': ['Neuigkeiten & Updates', 'Ankündigungen, Spiel-Updates und Neuigkeiten zum EngelCode Hub.'],
    '/updates': ['Patch Notes', 'Alle Änderungen in den Spielen von EngelCode und im EngelCode Hub.'], '/updates/launcher': ['EngelCode Hub: Patch Notes', 'Alle Versionen des EngelCode Hub und was sich geändert hat.'],
    '/newsletter': ['News per E-Mail', 'Updates, neue Spiele, Neuigkeiten und Angebote von EngelCode direkt per E-Mail. Jederzeit mit einem Klick abbestellbar.'],
    '/shield': ['EngelCode Shield: Schutz vor Cheats', 'So schützt EngelCode Shield die Spiele im EngelCode Hub vor Cheats und was es auf deinem PC prüft.'],
    '/download': ['EngelCode Hub herunterladen (Windows)', 'Lade den kostenlosen EngelCode Hub für Windows 10 und 11 herunter: alle Spiele von EngelCode mit automatischen Updates, Freunden und Cloud-Spielständen.'],
  };
  const strip = (t, n) => { const s = String(t || '').replace(/[#*_>\[\]()`]/g, ' ').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 2).replace(/\s\S*$/, '') + ' …' : s; };
  /** Titel, Beschreibung und Zustand einer Adresse. status 404 = Seite gibt es nicht, index false = nicht für Google */
  function meta(path, c) {
    const T = (t) => (t.includes('EngelCode') ? t : `${t} – EngelCode`);
    if (path === '/') { const n = names(c); return { title: 'EngelCode: PC-Spiele und EngelCode Hub Launcher', desc: `PC-Spiele von EngelCode${n.length ? ', zum Beispiel ' + n.slice(0, 2).join(' und ') : ''}. Lade den kostenlosen EngelCode Hub für Windows und spiel los.` }; }
    const p = PAGES[path] || FIXED[path]; if (p) return { title: T(p[0]), desc: p[1] };
    let m = /^\/(spiel|updates)\/([^/]+)$/.exec(path);
    if (m) { let id = m[2]; try { id = decodeURIComponent(id); } catch {} const g = ((c && c.games) || []).find((x) => x.id === id); if (g && !g.hidden) return m[1] === 'spiel' ? { title: `${g.title} – PC-Spiel von EngelCode`, desc: strip(`${g.tagline || ''} ${g.description || ''}`, 158), img: g.hero || g.cover, game: g } : { title: `${g.title}: Patch Notes – EngelCode`, desc: `Alle Updates und Änderungen in ${g.title}.`, img: g.hero || g.cover, hist: g }; return { title: 'Seite nicht gefunden – EngelCode', desc: '', status: 404 }; }
    if (path === '/konto' || /^\/studio(\/|$)/.test(path)) return { title: path === '/konto' ? 'Mein Konto – EngelCode' : 'Studio – EngelCode', desc: '', index: false };
    if (path === '/aktion') return { title: 'Dein Konto – EngelCode', desc: '', index: false };
    if (path === '/freunde' || /^\/profil\/[A-Za-z2-9]{6}$/.test(path)) return { title: path === '/freunde' ? 'Freunde – EngelCode' : 'Spielerprofil – EngelCode', desc: '', index: false }; // Profile kommen nie in die Suche
    if (/^\/neuigkeiten\/./.test(path)) return { title: 'Neuigkeiten – EngelCode', desc: FIXED['/neuigkeiten'][1], index: false };
    return { title: 'Seite nicht gefunden – EngelCode', desc: '', status: 404 };
  }
  globalThis.ECPages = { TERMS: '2026-12-31', HOST, MAIL, PAGES, FIXED, FAQ, TOPICS, esc, strip, legal, homeText, meta, visible, paid, ageText, page: (path, c) => (PAGES[path] ? PAGES[path][2](c) : null) };
})();
