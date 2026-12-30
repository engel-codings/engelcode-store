extends Node
## EngelCode Shield – Schutz-Modul für Godot-4-Spiele (Version 1.1)
##
## Einbau (einmalig, dauert 2 Minuten):
##   1. Datei nach res://addons/engelcode/engelcode_shield.gd kopieren
##   2. Projekt > Projekteinstellungen > Autoload: Datei hinzufügen, Name „EngelCodeShield“,
##      in der Liste UNTER „EngelCodeHub“
##   3. GAME_ID (wie in engelcode_hub.gd) und SAVE_SALT (eigener langer Zufallstext) eintragen. SAVE_SALT danach NIE mehr ändern!
##   4. REQUIRE_PASS auf true lassen: Dann startet das Spiel nur mit Unterschrift des EngelCode-Servers (offline gilt der letzte Ausweis 7 Tage)
##
## Was es macht:
##   - signierter „Herzschlag“ zum Launcher (eigener Thread, läuft auch in Ladebildschirmen) -> Speedhacks fallen auf
##   - geschützte Zahlen: EngelCodeShield.num(100) – im Speicher verschlüsselt, Cheat Engine findet/ändert sie nicht unbemerkt
##   - signierte Spielstände: save_text / load_text – von Hand geänderte Dateien fallen auf
##   - Shield-Ausweis: Unterschrift des EngelCode-Servers (Konto echt, nicht gesperrt, Spiel gekauft)
##   - Im Editor und mit älteren Launchern ist alles still – das Spiel läuft normal weiter.

signal shield_ready(level: String)            ## Schutz aktiv: "standard" oder "strict"
signal tampered(code: String, detail: String) ## Eingriff erkannt (memory / save / speed / eigene Codes)
signal kick(seconds: int, reason: String)     ## Spiel wird gleich beendet – das Speichern löst EngelCodeHub.before_forced_quit aus
signal pass_checked(ok: bool, info: Dictionary)

const GAME_ID := "boellerbude"
const SAVE_SALT := "BITTE-EIGENEN-LANGEN-ZUFALLSTEXT-EINTRAGEN"
const REQUIRE_PASS := true
const SDK := "godot-1.1"
const BEAT_SECONDS := 5.0
const SAVE_HEAD := "ECS1"
const PUBLIC_KEY := """-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAyaMjtpEesyfTCwuhZrLg
1ldInxdx9VOUHcNk+pJrVitUuz/VrvKOAOQxsLNm4gS0eEiHb+LoeTZO1SuPxxGl
JToS7+syjtQuXiTdVg4hIJbDsLHvbmIpNMUy97iPQKb9pa9TUYqUckXpZ5UShQTf
aKToaaim253dYJ97UGh8vqT+G1tlPDueGAy5LP0/F5NUFC5xsykO946VpmVypeqS
X2DHk+MpL70g2lq4AEzm/ogw0gbY+idhsfhpVpSZnCPJPxbWRByUK+QvMiikmLAd
igmSJyAPDB6WDZreKnuClcP6ssGK7TYuKHYYpjNbuk3TEKocRW8GEtK9eWNYxZtN
KwIDAQAB
-----END PUBLIC KEY-----
"""

var active := false          ## true = Launcher überwacht dieses Spiel
var level := "off"
var pass_info: Dictionary = {}   ## { uid, name, game, ver, latest, paid, nonce, iat, exp } nach bestandener Prüfung
var pass_token := ""         ## Rohtext des Ausweises – z. B. beim Verbinden an euren Multiplayer-Server schicken

var _ticket := ""
var _port := 47820
var _key := PackedByteArray()
var _thread: Thread
var _stop := false
var _lock := Mutex.new()
var _queue: Array = []
var _crypto := Crypto.new()
var _reported := {}
var _kicked := false
var _start_tries := 0


# ======================================================================
#  Geschützte Zahlen
# ======================================================================
## var geld = EngelCodeShield.num(500)      geld.value += 50      if geld.value >= 100: …
## Gilt für alles, was sich zu ändern lohnt: Geld, Level, XP, Munition, Leben.
class SecureNumber extends RefCounted:
	var _m := 0
	var _c := 0
	var _k := 0
	var _float := false
	var _owner: Node
	var _name := ""

	var value:
		get: return _read()
		set(v): _write(v)

	func _init(v = 0, name := "", owner: Node = null) -> void:
		_name = name
		_owner = owner
		_write(v)

	func _write(v) -> void:
		_float = v is float
		var b := PackedByteArray()
		b.resize(8)
		if _float:
			b.encode_double(0, v)
		else:
			b.encode_s64(0, int(v))
		var raw := b.decode_s64(0)
		_k = (randi() << 32) | randi()   # neuer Schlüssel bei jeder Änderung – der Wert im Speicher sieht immer anders aus
		_m = raw ^ _k
		_c = (~raw) ^ (_k * 31 + 17)

	func _read():
		var raw := _m ^ _k
		if (~raw) ^ (_k * 31 + 17) != _c:
			if _owner:
				_owner.report("memory", _name)
			_write(0)
			return 0.0 if _float else 0
		if not _float:
			return raw
		var b := PackedByteArray()
		b.resize(8)
		b.encode_s64(0, raw)
		return b.decode_double(0)

	func _to_string() -> String:
		return str(_read())


func num(v = 0, name := "") -> SecureNumber:
	return SecureNumber.new(v, name, self)


# ======================================================================
#  Signierte Spielstände
# ======================================================================
## Speichern:  EngelCodeShield.save_text("user://save1.dat", JSON.stringify(daten))
## Laden:      var r = EngelCodeShield.load_text("user://save1.dat")
##             r.status: "ok" | "unsigned" (alter Spielstand ohne Unterschrift – normal weiterbenutzen!) | "changed" (von Hand geändert) | "missing"
##             r.text:   Inhalt (auch bei "changed" – das Spiel entscheidet, was es damit macht)
func save_text(path: String, text: String) -> bool:
	return save_bytes(path, text.to_utf8_buffer())

func load_text(path: String) -> Dictionary:
	var r := load_bytes(path)
	r["text"] = r.data.get_string_from_utf8()
	return r

func save_bytes(path: String, data: PackedByteArray) -> bool:
	# erst in eine Nebendatei, dann umbenennen: bei Absturz oder Stromausfall bleibt der alte Spielstand heil
	var tmp := path + ".tmp"
	var f := FileAccess.open(tmp, FileAccess.WRITE)
	if f == null:
		return false
	f.store_buffer((SAVE_HEAD + "\n" + _save_mac(data) + "\n").to_utf8_buffer())
	f.store_buffer(data)
	f.flush()
	var ok := f.get_error() == OK
	f.close()
	if not ok:
		return false
	return DirAccess.rename_absolute(ProjectSettings.globalize_path(tmp), ProjectSettings.globalize_path(path)) == OK

func load_bytes(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		return {"status": "missing", "data": PackedByteArray()}
	var raw := FileAccess.get_file_as_bytes(path)
	var head := (SAVE_HEAD + "\n").to_utf8_buffer()
	if raw.size() < head.size() + 65 or raw.slice(0, head.size()) != head:
		return {"status": "unsigned", "data": raw}
	var mac := raw.slice(head.size(), head.size() + 64).get_string_from_ascii()
	var data := raw.slice(head.size() + 65)
	if mac != _save_mac(data):
		report("save", path.get_file())
		return {"status": "changed", "data": data}
	return {"status": "ok", "data": data}

func _save_mac(data: PackedByteArray) -> String:
	var k := ("EC|" + GAME_ID + "|" + SAVE_SALT).to_utf8_buffer()
	if data.is_empty():
		data = PackedByteArray([0])
	return _crypto.hmac_digest(HashingContext.HASH_SHA256, k, data).hex_encode()


# ======================================================================
#  Eigene Prüfungen melden
# ======================================================================
## Für Regeln, die nur das Spiel kennt, z. B.:
##   if geld.value - geld_vorher > 1000000: EngelCodeShield.report("geld", "unmoeglicher Sprung")
## Jeder Code wird pro Spielsitzung höchstens einmal gemeldet.
func report(code: String, detail := "") -> void:
	var id := code + "|" + detail
	if _reported.has(id) or _reported.size() > 40:
		return
	_reported[id] = true
	tampered.emit(code, detail)
	if not _key.is_empty():   # wird nachgereicht, falls die Verbindung zum Launcher noch aufgebaut wird
		var d := detail.left(120)
		_lock.lock()
		_queue.append(["event", {"code": code, "detail": d, "sig": _mac("event|%s|%s|%s" % [_ticket, code, d])}])
		_lock.unlock()


# ======================================================================
#  Shield-Ausweis (Unterschrift des EngelCode-Servers)
# ======================================================================
## Holt einen frischen Ausweis und prüft die Unterschrift. nonce = Zufallswert eures Spielservers (optional).
## Ergebnis: Signal pass_checked(ok, info). Bei Erfolg stehen pass_info und pass_token bereit.
func request_pass(nonce := "") -> void:
	if _ticket == "":
		_pass_done(false, "")
		return
	var h := HTTPRequest.new()
	h.use_threads = true
	h.timeout = 15.0
	add_child(h)
	h.request_completed.connect(func(r, code, _hd, body: PackedByteArray):
		var d = JSON.parse_string(body.get_string_from_utf8()) if r == HTTPRequest.RESULT_SUCCESS and code == 200 else null
		var p := str(d.get("pass", "")) if d is Dictionary else ""
		_pass_done(_check_pass(p, nonce), p)
		h.queue_free(), CONNECT_ONE_SHOT)
	if h.request("http://127.0.0.1:%d/v1/shield/pass?ticket=%s&nonce=%s" % [_port, _ticket, nonce.uri_encode()]) != OK:
		h.queue_free()
		_pass_done(false, "")

func _pass_done(ok: bool, p: String) -> void:
	pass_token = p if ok else ""
	if _start_tries > 0:   # Pflicht-Prüfung beim Start läuft noch
		if ok:
			_start_tries = 0
		elif _start_tries < 3:   # kurze Störung? noch zweimal versuchen
			_start_tries += 1
			await get_tree().create_timer(3.0, true, false, true).timeout
			request_pass()
			return
		else:
			_block_no_pass()
	pass_checked.emit(ok, pass_info if ok else {})

func _b64url(s: String) -> PackedByteArray:
	s = s.replace("-", "+").replace("_", "/")
	while s.length() % 4 != 0:
		s += "="
	return Marshalls.base64_to_raw(s)

func _check_pass(p: String, nonce: String) -> bool:
	pass_info = {}
	var parts := p.split(".")
	if parts.size() != 3 or parts[0] != "EC1":
		return false
	var k := CryptoKey.new()
	if k.load_from_string(PUBLIC_KEY, true) != OK:
		return false
	var hash := (parts[0] + "." + parts[1]).to_utf8_buffer()
	var ctx := HashingContext.new()
	ctx.start(HashingContext.HASH_SHA256)
	ctx.update(hash)
	if not _crypto.verify(HashingContext.HASH_SHA256, ctx.finish(), _b64url(parts[2]), k):
		return false
	var d = JSON.parse_string(_b64url(parts[1]).get_string_from_utf8())
	if not d is Dictionary:
		return false
	if str(d.get("game", "")) != GAME_ID or float(d.get("exp", 0)) < Time.get_unix_time_from_system():
		return false
	if nonce != "" and str(d.get("nonce", "")) != nonce:
		return false
	var uid := OS.get_environment("EC_HUB_USER_ID")
	if uid != "" and str(d.get("uid", "")) != uid:
		return false
	pass_info = d
	return true

const TEXTS := {
	"de": ["Zugang konnte nicht bestätigt werden", "Bitte prüfe deine Internetverbindung, aktualisiere den EngelCode Hub und starte das Spiel neu.", "Zum EngelCode Hub"],
	"en": ["Access could not be confirmed", "Please check your internet connection, update EngelCode Hub and restart the game.", "Open EngelCode Hub"],
	"ru": ["Не удалось подтвердить доступ", "Проверь интернет, обнови EngelCode Hub и перезапусти игру.", "Открыть EngelCode Hub"],
}
func _block_no_pass() -> void:
	var t: Array = TEXTS.get(OS.get_environment("EC_HUB_LANG"), TEXTS["de"])
	var hub := get_node_or_null("/root/EngelCodeHub")
	get_tree().paused = true
	if hub and hub.has_method("_block"):
		hub._block(t[0], t[1], t[2], "engelcode://game/" + GAME_ID)
	else:
		OS.alert(t[1], t[0])
		get_tree().quit()


# ======================================================================
#  Ab hier nichts ändern: Verbindung zum Launcher
# ======================================================================
## Wie in engelcode_hub.gd: Nur das offene Projekt im Editor zählt als Entwickler-Start
static func _is_dev() -> bool:
	return OS.has_feature("editor") and not FileAccess.file_exists("res://project.binary")

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	if SAVE_SALT.begins_with("BITTE"):
		push_warning("EngelCode Shield: Bitte SAVE_SALT in engelcode_shield.gd eintragen.")
	if _is_dev() and OS.get_environment("EC_HUB_FORCE") == "":
		return
	_ticket = OS.get_environment("EC_HUB_TICKET")
	for a in OS.get_cmdline_args() + OS.get_cmdline_user_args():
		if a.begins_with("--ec-ticket="):
			_ticket = a.substr(12)
	if OS.get_environment("EC_HUB_PORT") != "":
		_port = int(OS.get_environment("EC_HUB_PORT"))
	if _ticket == "":
		return   # ohne Launcher gestartet – darum kümmert sich EngelCodeHub
	if REQUIRE_PASS:
		_start_tries = 1
		request_pass()
	var k := OS.get_environment("EC_SHIELD_KEY")
	OS.unset_environment("EC_SHIELD_KEY")
	if k == "":
		return   # älterer Launcher oder Schutz im Studio ausgeschaltet
	_key = k.to_utf8_buffer()
	_thread = Thread.new()
	_thread.start(_loop)

func _exit_tree() -> void:
	_stop = true
	if _thread and _thread.is_started():
		_thread.wait_to_finish()

func _mac(text: String) -> String:
	return _crypto.hmac_digest(HashingContext.HASH_SHA256, _key, text.to_utf8_buffer()).hex_encode()

# läuft in einem eigenen Thread: Ladebildschirme und Ruckler stören den Herzschlag nicht
func _loop() -> void:
	var http := HTTPClient.new()
	var ok := false
	for i in 10:
		var r := _post(http, "hello", {"sdk": SDK, "sig": _mac("hello|%s|%s" % [_ticket, SDK])})
		if r.get("ok", false):
			if r.get("active", false) and str(r.get("sig", "")) == _mac("ok|%s|%s" % [_ticket, str(r.get("level", ""))]):
				ok = true
				_set_active.call_deferred(str(r.level))
			break
		if not _sleep(2.0):
			return
	if not ok:
		return
	var n := 0
	var next := 0.0
	while not _stop:
		_lock.lock()
		var q := _queue.duplicate()
		_queue.clear()
		_lock.unlock()
		for e in q:
			_post(http, e[0], e[1])
		var now := Time.get_ticks_msec()
		if now >= next:
			next = now + BEAT_SECONDS * 1000.0
			n += 1
			var t := Time.get_ticks_msec()
			var r := _post(http, "beat", {"n": n, "t": t, "sig": _mac("beat|%s|%d|%d" % [_ticket, n, t])})
			var k = r.get("kick", null)
			if k is Dictionary and str(r.get("sig", "")) == _mac("ok|%s|%d|1" % [_ticket, n]):
				_on_kick.call_deferred(int(k.get("secondsLeft", 30)), str(k.get("reason", "")))
			elif r.get("ok", false) and str(r.get("sig", "")) == _mac("ok|%s|%d|0" % [_ticket, n]):
				_on_clear.call_deferred()
		if not _sleep(0.5):
			return

func _sleep(sec: float) -> bool:
	var end := Time.get_ticks_msec() + int(sec * 1000.0)
	while Time.get_ticks_msec() < end:
		if _stop:
			return false
		OS.delay_msec(50)
	return true

func _post(http: HTTPClient, what: String, body: Dictionary) -> Dictionary:
	var end := Time.get_ticks_msec() + 5000
	http.close()
	if http.connect_to_host("127.0.0.1", _port) != OK:
		return {}
	while http.get_status() in [HTTPClient.STATUS_CONNECTING, HTTPClient.STATUS_RESOLVING]:
		http.poll()
		if _stop or Time.get_ticks_msec() > end:
			return {}
		OS.delay_msec(5)
	if http.get_status() != HTTPClient.STATUS_CONNECTED:
		return {}
	if http.request(HTTPClient.METHOD_POST, "/v1/shield/%s?ticket=%s" % [what, _ticket], ["Content-Type: application/json"], JSON.stringify(body)) != OK:
		return {}
	while http.get_status() == HTTPClient.STATUS_REQUESTING:
		http.poll()
		if _stop or Time.get_ticks_msec() > end:
			return {}
		OS.delay_msec(5)
	var out := PackedByteArray()
	while http.get_status() == HTTPClient.STATUS_BODY and Time.get_ticks_msec() < end:
		http.poll()
		var c := http.read_response_body_chunk()
		if c.is_empty():
			OS.delay_msec(5)
		else:
			out.append_array(c)
	var d = JSON.parse_string(out.get_string_from_utf8())
	return d if d is Dictionary else {}

func _set_active(l: String) -> void:
	active = true
	level = l
	shield_ready.emit(l)

func _on_kick(seconds: int, reason: String) -> void:
	if _kicked:
		return
	_kicked = true
	kick.emit(seconds, reason)
	var hub := get_node_or_null("/root/EngelCodeHub")
	if hub and hub.has_method("_start_quit"):
		hub._start_quit(seconds, "EngelCode Shield: " + reason, 2)   # zeigt den Countdown, speichert (before_forced_quit) und beendet
	else:
		await get_tree().create_timer(maxf(seconds, 2.0)).timeout
		get_tree().quit()

# Das störende Programm wurde rechtzeitig geschlossen – Countdown wieder weg
func _on_clear() -> void:
	if not _kicked:
		return
	_kicked = false
	var hub := get_node_or_null("/root/EngelCodeHub")
	if hub and str(hub.get("_quit_reason")).contains("EngelCode Shield"):
		hub.set("_quit_at", -1.0)
		hub.set("_quit_reason", "")
		var b = hub.get("_banner")
		if b is CanvasItem:
			b.visible = false
