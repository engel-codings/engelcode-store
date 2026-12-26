# EngelCode Shield – Module für Spiele

Schutz- und Anti-Cheat-Module für Spiele, die über den **EngelCode Hub 2.0 oder neuer** gestartet werden.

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

**Was sie nicht können:** Es gibt keinen Kernel-Treiber. Geübte Cheater lassen sich damit aufhalten und erkennen, aber nicht vollständig ausschließen. In Online-Spielen muss der Server wichtige Werte immer selbst prüfen.
