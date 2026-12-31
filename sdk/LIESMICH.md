# EngelCode Shield – Module für Spiele

Schutz- und Anti-Cheat-Module für Spiele, die über den **EngelCode Hub 2.0 oder neuer** gestartet werden. Modul-Version **1.1**, voller Schutz ab Hub 2.1.

| Datei | Wofür |
|---|---|
| `godot/engelcode_hub.gd` | Godot 4: Launcher-Anbindung (Autoload `EngelCodeHub`) |
| `godot/engelcode_shield.gd` | Godot 4: Shield (Autoload `EngelCodeShield`, in der Liste **unter** `EngelCodeHub`) |
| `unity/EngelCodeHub.cs` | Unity 2021 oder neuer: Launcher-Anbindung und Shield in einer Datei |
| `node/engelcode-shield.js` | Electron- und Node-Spiele |
| `server/verify-pass.mjs` | Multiplayer-Server (Cloudflare Worker, Node, Deno): prüft den Shield-Ausweis |
| `test/test-launcher.mjs` | Test-Launcher: startet ein Spiel wie der echte Hub und zeigt, ob alles verbunden ist |

Die Anleitung steht oben in jeder Datei. Der öffentliche Schlüssel darin gehört zum EngelCode-Server und darf nicht geändert werden.

**Was die Module können:** signierte Verbindung zum Launcher (erkennt Speedhacks), geschützte Zahlen, signierte Spielstände, eigene Prüfungen melden, unterschriebener Ausweis (Konto echt, nicht gesperrt, Spiel gekauft).

**Neu in 1.3 (ab Hub 2.5)**
- **Bilder pro Sekunde:** Das Modul meldet sie dem Hub von selbst (Godot, Unity). Spieler sehen sie im Overlay unter „Auslastung“ und in der kleinen Anzeige. In Node: `shield.fps(60)` etwa alle 2 Sekunden.
- **Einladen über das Overlay:** Erscheint nur bei Spielen mit gemeinsamen Runden. Dafür im Studio beim Spiel „Online“ oder „Koop“ anhaken und im Spiel die Runde melden: `EngelCodeHub.set_presence("In der Lobby", "request", "lobby-42")`. Ohne gemeldete Runde bleiben die Knöpfe grau. Ist die Runde vorbei: `set_presence("Im Menü", "closed", "")`. Der Eingeladene bekommt die Kennung in `join_game(target).session`.

**Neu in 1.2 (ab Hub 2.4)**
- **Erfolge:** im Studio beim Spiel anlegen (Kennung, Titel, Text, XP), im Spiel freischalten. Der Hub zeigt die Meldung, merkt sich alles je Konto und gleicht es über die Cloud ab. Mehrfach aufrufen schadet nicht.
  - Godot: `EngelCodeHub.unlock_achievement("erster_verkauf")` · Unity: `EngelCodeHub.Unlock("erster_verkauf")` · Node: `shield.unlock('erster_verkauf')`
- **Demo erkennen:** Godot `EngelCodeHub.is_demo()` · Unity `EngelCodeHub.IsDemo` · Node `shield.demo`. Die Demo ist immer ein eigener, gekürzter Export. Nie die ganze Vollversion hochladen und nur im Code sperren: Die Dateien der Demo darf jeder haben.
- **Demo hochladen:** im Studio beim Spiel Kanal „Demo“ wählen, oder als Zweig `upload/<spiel>-demo-<version>-<x64|ia32>` mit `"channel": "demo"` in der `auftrag.json` (dazu gern `note`, `note_en`, `note_ru`).
- Im Ausweis steht bei der Demo `demo: true`. Spielserver der Vollversion müssen solche Ausweise ablehnen.

**Neu in 1.1**
- Ein fertiges Spiel lässt sich nicht mehr mit einem Godot-Editor öffnen, um den Hub zu umgehen.
- `REQUIRE_PASS` ist jetzt für alle Spiele an: Ohne Unterschrift des EngelCode-Servers startet nichts. Offline gilt der letzte Ausweis 7 Tage.
- Ist der Hub weg, speichert das Spiel und endet nach höchstens etwa 35 Sekunden (vorher rund 3 Minuten).
- Bei Cheats endet das Spiel in jeder Stufe, auch offline. Das Spiel bekommt vorher `before_forced_quit` zum Speichern.
- `SAVE_SALT` und `GAME_ID` beim Austauschen der Dateien unbedingt aus der alten Datei übernehmen, sonst gelten alte Spielstände als verändert.

**Was sie nicht können:** Es gibt keinen Kernel-Treiber. Geübte Cheater lassen sich damit aufhalten und erkennen, aber nicht vollständig ausschließen. In Online-Spielen muss der Server wichtige Werte immer selbst prüfen.
