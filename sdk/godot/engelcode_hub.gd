extends Node
## EngelCode Hub SDK für Godot 4 (Version 1.1)
##
## Einbau (einmalig):
##   1. Diese Datei ins Projekt kopieren, z. B. nach res://addons/engelcode/engelcode_hub.gd
##   2. Projekt > Projekteinstellungen > Autoload: Datei hinzufügen, Name „EngelCodeHub“
##   3. Unten GAME_ID anpassen. Die Version kommt aus Projekteinstellungen > Anwendung > Config > Version
##      und muss genau der Version entsprechen, die im Studio hochgeladen wird.
##   4. Zum Speichern vor einem Pflicht-Update / Wartung:
##        EngelCodeHub.before_forced_quit.connect(func(): SaveGame.save())
##
## Was das SDK macht:
##   - Spiel startet nur über den EngelCode Hub (sonst wird der Hub geöffnet bzw. eine Meldung gezeigt)
##   - veraltete Versionen starten nicht (Pflicht-Update)
##   - Wartungsarbeiten sperren das Spiel
##   - Ankündigungen, Update-Hinweise und Live-Einstellungen kommen sofort ins laufende Spiel
##   - Freunde (dieselben wie im Hub und in Orbit): Liste, einladen, Status/Lobby setzen, Beitreten
##   - Texte im Spiel in der Sprache des Launchers (Deutsch, Englisch, Russisch)
##   - Wird der Hub geschlossen, speichert das Spiel nach kurzer Zeit und beendet sich
##   - In deinem Projekt im Godot-Editor ist alles abgeschaltet, damit du normal testen kannst (das fertige Spiel lässt sich so nicht öffnen).

signal ready_ok(user_name: String)          ## Prüfung bestanden – das Spiel darf laufen
signal announcement(title: String, text: String)
signal live_config_changed(config: Dictionary)
signal before_forced_quit                   ## Jetzt speichern! Das Spiel wird gleich beendet.
signal cloud_saved(slot: String, ok: bool)
signal cloud_loaded(slot: String, data: PackedByteArray, saved_unix_ms: int)   ## data ist leer, wenn es keinen Cloud-Spielstand gibt
signal cloud_list_loaded(saves: Dictionary)  ## { slot: { t: Zeit in ms, v: Version, size: Bytes } }
## ---------- Community ----------
signal friends_loaded(friends: Array)        ## [{ uid, name, online, status, game, gameTitle, sameGame, joinable, rich }]
signal join_game(target: Dictionary)         ## Spieler will einem Freund beitreten: { host, hostName, session } -> hier verbinden!
signal join_requested(uid: String, name: String)  ## Ein Freund möchte deinem Spiel beitreten -> accept_join(uid) / decline_join(uid)

const GAME_ID := "rostwald"
const HUB_DOWNLOAD := "https://engelcodehub.de/download"
const POLL_SECONDS := 10.0

var user_name := ""
var user_id := ""
var live: Dictionary = {}
var active := false            ## true = über den Hub gestartet und geprüft
var language := "de"           ## Sprache des Launchers: "de", "en" oder "ru"
var join_target: Dictionary = {}   ## gesetzt, wenn das Spiel zum Beitreten gestartet wurde
var _seen_join_requests := {}

var _ticket := ""
var _port := 47820
var _http: HTTPRequest
var _poll_timer: Timer
var _fails := 0
var _quit_at := -1.0
var _quit_reason := ""
var _layer: CanvasLayer
var _toast_box: VBoxContainer
var _banner: Label

func get_live(key: String, default_value = null):
	return live.get(key, default_value)

## ---------- Community: Freunde, Einladen, Beitreten ----------
## Beispiel:  EngelCodeHub.set_presence("In der Werkstatt", "request", "lobby-42")
##   joinable: "public" (jeder Freund kann direkt beitreten), "request" (auf Anfrage), "closed"
##   session:  eure eigene Lobby-/Server-Kennung – kommt beim Beitretenden in join_game(target).session an
func set_presence(rich_text: String, joinable := "closed", session := "") -> void:
	_post_json("/v1/presence", {"rich": rich_text, "joinable": joinable, "session": session})

## ---------- Erfolge und Demo ----------
## Erfolg freischalten. Die Kennung legst du im Studio beim Spiel unter „Erfolge“ an. Mehrfach aufrufen schadet nicht.
## Beispiel:  EngelCodeHub.unlock_achievement("erster_verkauf")
func unlock_achievement(id: String) -> void:
	_post_json("/v1/achievements?id=%s" % id.uri_encode(), {})

## true, wenn gerade die kostenlose Demo läuft (im Studio als „Demo“ hochgeladen)
func is_demo() -> bool:
	return OS.get_environment("EC_HUB_DEMO") == "1" or "--ec-demo" in OS.get_cmdline_args() + OS.get_cmdline_user_args()

## Bilder je Sekunde für die Auslastung im Overlay. Läuft von selbst, du musst nichts aufrufen.
var _fps_req: HTTPRequest
var _fps_next := 0.0
func _send_fps() -> void:
	if _ticket == "" or Time.get_ticks_msec() < _fps_next:
		return
	_fps_next = Time.get_ticks_msec() + 2000.0
	if _fps_req == null:
		_fps_req = HTTPRequest.new()
		_fps_req.use_threads = true
		_fps_req.timeout = 5.0
		add_child(_fps_req)
	if _fps_req.get_http_client_status() == HTTPClient.STATUS_DISCONNECTED:
		_fps_req.request(_url("/v1/fps?v=%d" % int(Engine.get_frames_per_second())), ["Content-Type: application/json"], HTTPClient.METHOD_POST, "{}")

func get_friends() -> void:
	_simple_get("/v1/friends", func(d: Dictionary): friends_loaded.emit(d.get("friends", [])))

func invite_friend(uid: String) -> void:
	_post_json("/v1/invite?to=%s" % uid.uri_encode(), {})

func accept_join(uid: String) -> void:
	_post_json("/v1/join/accept?uid=%s" % uid.uri_encode(), {})

func decline_join(uid: String) -> void:
	_post_json("/v1/join/decline?uid=%s" % uid.uri_encode(), {})

func _url(path: String) -> String:
	return "http://127.0.0.1:%d%s%sticket=%s" % [_port, path, "&" if "?" in path else "?", _ticket]

func _post_json(path: String, body: Dictionary) -> void:
	if _ticket == "":
		return
	var h := HTTPRequest.new()
	h.use_threads = true
	h.timeout = 20.0
	add_child(h)
	h.request_completed.connect(func(_r, _c, _hd, _b): h.queue_free(), CONNECT_ONE_SHOT)
	h.request(_url(path), ["Content-Type: application/json"], HTTPClient.METHOD_POST, JSON.stringify(body))

func _simple_get(path: String, cb: Callable) -> void:
	if _ticket == "":
		cb.call({})
		return
	var h := HTTPRequest.new()
	h.use_threads = true
	h.timeout = 20.0
	add_child(h)
	h.request_completed.connect(func(r, code, _hd, body: PackedByteArray):
		cb.call(_parse(body) if r == HTTPRequest.RESULT_SUCCESS and code == 200 else {})
		h.queue_free(), CONNECT_ONE_SHOT)
	h.request(_url(path))

func _handle_social(d: Dictionary) -> void:
	var j = d.get("join", null)
	if j is Dictionary and not j.is_empty():
		join_target = j
		join_game.emit(j)
	for r in d.get("joinRequests", []):
		if r is Dictionary:
			var key := "%s:%s" % [r.get("uid", ""), str(r.get("t", ""))]
			if not _seen_join_requests.has(key):
				_seen_join_requests[key] = true
				join_requested.emit(str(r.get("uid", "")), str(r.get("name", "")))
				_toast(_t("join_req_title"), _t("join_req_text") % str(r.get("name", "")))

# ---------- Texte in der Sprache des Launchers ----------
const TEXTS := {
	"de": {"update_title": "Update erforderlich", "update_text": "Version %s ist da. Bitte aktualisiere das Spiel im EngelCode Hub.", "to_hub": "Zum EngelCode Hub",
		"maint": "Wartungsarbeiten", "maint_default": "Das Spiel ist gerade nicht verfügbar.", "hub_lost_title": "EngelCode Hub nicht erreichbar", "hub_lost_text": "Bitte lass den EngelCode Hub geöffnet.",
		"hub_closed": "EngelCode Hub wurde geschlossen", "quit_soon": "Das Spiel wird gleich beendet. Dein Fortschritt wird vorher gespeichert.", "ends_in": "%s – Spiel endet in %d:%02d",
		"start_via": "Start über EngelCode Hub", "start_via_text": "Das Spiel wird jetzt über den EngelCode Hub gestartet …", "need_hub": "EngelCode Hub benötigt",
		"need_hub_text": "Dieses Spiel kann nur über den EngelCode Hub gestartet werden. Lade ihn kostenlos herunter und melde dich an.", "download": "EngelCode Hub herunterladen",
		"mandatory": "Pflicht-Update %s", "join_req_title": "Beitrittsanfrage", "join_req_text": "%s möchte deinem Spiel beitreten.",
		"banned": "Konto gesperrt", "banned_text": "Dein EngelCode-Konto ist gesperrt. Details siehst du im EngelCode Hub.",
		"not_owned": "Spiel nicht gekauft", "not_owned_text": "Dieses Spiel ist kostenpflichtig. Kaufe es im EngelCode Hub, um zu spielen.", "to_store": "Zum Hub"},
	"en": {"update_title": "Update required", "update_text": "Version %s is available. Please update the game in EngelCode Hub.", "to_hub": "Open EngelCode Hub",
		"maint": "Maintenance", "maint_default": "The game is currently unavailable.", "hub_lost_title": "EngelCode Hub not reachable", "hub_lost_text": "Please keep EngelCode Hub open.",
		"hub_closed": "EngelCode Hub was closed", "quit_soon": "The game will close shortly. Your progress will be saved first.", "ends_in": "%s – game closes in %d:%02d",
		"start_via": "Starting via EngelCode Hub", "start_via_text": "The game is now being started via EngelCode Hub …", "need_hub": "EngelCode Hub required",
		"need_hub_text": "This game can only be started via EngelCode Hub. Download it for free and sign in.", "download": "Download EngelCode Hub",
		"mandatory": "Required update %s", "join_req_title": "Join request", "join_req_text": "%s wants to join your game.",
		"banned": "Account suspended", "banned_text": "Your EngelCode account is suspended. See EngelCode Hub for details.",
		"not_owned": "Game not purchased", "not_owned_text": "This is a paid game. Buy it in EngelCode Hub to play.", "to_store": "Open Hub"},
	"ru": {"update_title": "Нужно обновление", "update_text": "Вышла версия %s. Обнови игру в EngelCode Hub.", "to_hub": "Открыть EngelCode Hub",
		"maint": "Техработы", "maint_default": "Игра сейчас недоступна.", "hub_lost_title": "EngelCode Hub недоступен", "hub_lost_text": "Пожалуйста, не закрывай EngelCode Hub.",
		"hub_closed": "EngelCode Hub закрыт", "quit_soon": "Игра скоро закроется. Прогресс будет сохранён.", "ends_in": "%s – игра закроется через %d:%02d",
		"start_via": "Запуск через EngelCode Hub", "start_via_text": "Игра запускается через EngelCode Hub …", "need_hub": "Нужен EngelCode Hub",
		"need_hub_text": "Эту игру можно запустить только через EngelCode Hub. Скачай его бесплатно и войди в аккаунт.", "download": "Скачать EngelCode Hub",
		"mandatory": "Обязательное обновление %s", "join_req_title": "Запрос на вход", "join_req_text": "%s хочет присоединиться к твоей игре.",
		"banned": "Аккаунт заблокирован", "banned_text": "Твой аккаунт EngelCode заблокирован. Подробности в EngelCode Hub.",
		"not_owned": "Игра не куплена", "not_owned_text": "Это платная игра. Купи её в EngelCode Hub, чтобы играть.", "to_store": "Открыть Hub"},
}
func _t(k: String) -> String:
	return TEXTS.get(language, TEXTS["de"]).get(k, TEXTS["de"].get(k, k))

## ---------- Cloud-Spielstände (pro EngelCode-Konto, max. 20 MB pro Slot) ----------
## Beispiel:  EngelCodeHub.cloud_save("slot1", FileAccess.get_file_as_bytes("user://save1.dat"))
##            EngelCodeHub.cloud_load("slot1")  ->  Signal cloud_loaded(slot, data, zeit)
func cloud_save(slot: String, data: PackedByteArray) -> void:
	if _ticket == "":
		cloud_saved.emit(slot, false)
		return
	var h := HTTPRequest.new()
	h.timeout = 30.0
	h.use_threads = true
	add_child(h)
	h.request_completed.connect(func(r, code, _hd, _b):
		cloud_saved.emit(slot, r == HTTPRequest.RESULT_SUCCESS and code == 200)
		h.queue_free(), CONNECT_ONE_SHOT)
	h.request_raw("http://127.0.0.1:%d/v1/save?ticket=%s&slot=%s" % [_port, _ticket, slot.uri_encode()], ["Content-Type: application/octet-stream"], HTTPClient.METHOD_POST, data)

func cloud_load(slot: String) -> void:
	if _ticket == "":
		cloud_loaded.emit(slot, PackedByteArray(), 0)
		return
	var h := HTTPRequest.new()
	h.timeout = 30.0
	h.use_threads = true
	add_child(h)
	h.request_completed.connect(func(r, code, headers: PackedStringArray, body: PackedByteArray):
		var t := 0
		for x in headers:
			if x.to_lower().begins_with("x-save-time:"):
				t = int(x.substr(12).strip_edges())
		cloud_loaded.emit(slot, body if (r == HTTPRequest.RESULT_SUCCESS and code == 200) else PackedByteArray(), t)
		h.queue_free(), CONNECT_ONE_SHOT)
	h.request("http://127.0.0.1:%d/v1/save?ticket=%s&slot=%s" % [_port, _ticket, slot.uri_encode()])

func cloud_list() -> void:
	if _ticket == "":
		cloud_list_loaded.emit({})
		return
	var h := HTTPRequest.new()
	h.timeout = 20.0
	h.use_threads = true
	add_child(h)
	h.request_completed.connect(func(r, code, _hd, body: PackedByteArray):
		var d := _parse(body) if r == HTTPRequest.RESULT_SUCCESS and code == 200 else {}
		var sv = d.get("saves", {})
		cloud_list_loaded.emit(sv if sv is Dictionary else {})
		h.queue_free(), CONNECT_ONE_SHOT)
	h.request("http://127.0.0.1:%d/v1/saves?ticket=%s" % [_port, _ticket])

## Nur das offene Projekt im Editor zählt als Entwickler-Start. Ein fertiges Spiel enthält immer project.binary –
## wird seine .pck mit einem Godot-Editor geöffnet, gilt trotzdem: nur über den Hub.
static func _is_dev() -> bool:
	return OS.has_feature("editor") and not FileAccess.file_exists("res://project.binary")

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_build_ui()
	if _is_dev() and OS.get_environment("EC_HUB_FORCE") == "":
		active = true
		user_name = "Entwickler"
		ready_ok.emit(user_name)
		return
	if OS.get_environment("EC_HUB_LANG") in ["de", "en", "ru"]:
		language = OS.get_environment("EC_HUB_LANG")
	_ticket = OS.get_environment("EC_HUB_TICKET")
	for a in OS.get_cmdline_args() + OS.get_cmdline_user_args():
		if a.begins_with("--ec-ticket="):
			_ticket = a.substr(12)
	if OS.get_environment("EC_HUB_PORT") != "":
		_port = int(OS.get_environment("EC_HUB_PORT"))
	get_tree().paused = true
	if _ticket == "":
		_no_hub()
		return
	_http = HTTPRequest.new()
	# Rostwald: eigener Thread + 20 s – beim Laden der Welt gibt es lange Bilder ohne Rückmeldung
	_http.use_threads = true
	_http.timeout = 20.0
	add_child(_http)
	_request("/v1/session", _on_session)

func _request(path: String, cb: Callable) -> void:
	if _http.get_http_client_status() != HTTPClient.STATUS_DISCONNECTED:
		return
	for c in _http.request_completed.get_connections():
		_http.request_completed.disconnect(c.callable)
	_http.request_completed.connect(cb, CONNECT_ONE_SHOT)
	var err := _http.request("http://127.0.0.1:%d%s?ticket=%s" % [_port, path, _ticket])
	if err != OK:
		cb.call(HTTPRequest.RESULT_CANT_CONNECT, 0, PackedStringArray(), PackedByteArray())

func _parse(body: PackedByteArray) -> Dictionary:
	var d = JSON.parse_string(body.get_string_from_utf8())
	return d if d is Dictionary else {}

func _on_session(result: int, code: int, _h: PackedStringArray, body: PackedByteArray) -> void:
	if result != HTTPRequest.RESULT_SUCCESS or code == 0:
		_no_hub()
		return
	var d := _parse(body)
	match code:
		200:
			active = true
			var u = d.get("user", {})
			if u is Dictionary:
				user_name = str(u.get("name", ""))
				user_id = str(u.get("id", ""))
			live = d.get("live", {})
			get_tree().paused = false
			ready_ok.emit(user_name)
			live_config_changed.emit(live)
			_handle_news(d)
			_handle_social(d)
			_poll_timer = Timer.new()
			_poll_timer.wait_time = POLL_SECONDS
			_poll_timer.autostart = true
			_poll_timer.timeout.connect(func(): _request("/v1/poll", _on_poll))
			add_child(_poll_timer)
		426:
			var v := str(d.get("game", {}).get("latest", ""))
			_block(_t("update_title"), _t("update_text") % v, _t("to_hub"), "engelcode://game/" + GAME_ID)
		403 when str(d.get("reason", "")) == "banned":
			_block(_t("banned"), _t("banned_text"), "OK", "")
		402:
			_block(_t("not_owned"), _t("not_owned_text"), _t("to_store"), "engelcode://game/" + GAME_ID)
		503:
			_block(_t("maint"), str(d.get("maintenance", {}).get("message", _t("maint_default"))), "OK", "")
		_:
			_no_hub()

func _on_poll(result: int, code: int, _h: PackedStringArray, body: PackedByteArray) -> void:
	# Lizenz wurde entfernt (z. B. Kauf zurückgebucht) – Spiel sperren und zum Hub schicken
	if result == HTTPRequest.RESULT_SUCCESS and code == 402:
		_block(_t("not_owned"), _t("not_owned_text"), _t("to_store"), "engelcode://game/" + GAME_ID)
		return
	if result == HTTPRequest.RESULT_SUCCESS and code == 403 and str(_parse(body).get("reason", "")) == "banned":
		_start_quit(10, _t("banned"))
		return
	if result != HTTPRequest.RESULT_SUCCESS or code != 200:
		_fails += 1
		if _fails >= 2:   # zweimal hintereinander keine Antwort: der Hub ist zu
			_start_quit(15, _t("hub_closed"))
		return
	_fails = 0
	var d := _parse(body)
	_handle_news(d)
	_handle_social(d)
	var nl = d.get("live", {})
	if nl is Dictionary and JSON.stringify(nl) != JSON.stringify(live):
		live = nl
		live_config_changed.emit(live)
	var up = d.get("update", {})
	var mt = d.get("maintenance", {})
	if mt is Dictionary and mt.get("active", false) and mt.get("shield", false):
		_start_quit(int(mt.get("secondsLeft", 10)), str(mt.get("message", "EngelCode Shield")), 2)
	elif mt is Dictionary and mt.get("active", false):
		_start_quit(int(mt.get("secondsLeft", 300)), _t("maint") + ": " + str(mt.get("message", "")))
	elif up is Dictionary and up.get("available", false) and not up.get("offlineOnly", false):
		_start_quit(int(up.get("secondsLeft", 300)), _t("mandatory") % str(up.get("version", "")))
	elif _quit_at > 0:
		_quit_at = -1.0   # Wartung beendet, Programm geschlossen oder Hub wieder da
		_quit_reason = ""
		_banner.visible = false

func _handle_news(d: Dictionary) -> void:
	for a in d.get("announcements", []):
		if a is Dictionary:
			_toast(str(a.get("title", "")), str(a.get("text", "")), a.get("level", "") == "important")
			announcement.emit(str(a.get("title", "")), str(a.get("text", "")))

func _start_quit(seconds: int, reason: String, least := 10) -> void:
	var at: float = Time.get_ticks_msec() / 1000.0 + maxi(seconds, least)
	if _quit_at > 0 and (_quit_reason == reason or _quit_at <= at):   # der frühere Zeitpunkt gewinnt
		return
	_quit_reason = reason
	_quit_at = at
	_banner.visible = true
	_toast(reason, _t("quit_soon"), true)

func _process(_delta: float) -> void:
	_send_fps()
	if _quit_at < 0:
		return
	var left := int(ceil(_quit_at - Time.get_ticks_msec() / 1000.0))
	_banner.text = _t("ends_in") % [_quit_reason, max(left, 0) / 60, max(left, 0) % 60]
	if left <= 0:
		_quit_at = -1.0
		before_forced_quit.emit()
		await get_tree().create_timer(1.0).timeout
		OS.shell_open("engelcode://game/" + GAME_ID)
		get_tree().quit()

# ---------- Ohne Hub gestartet ----------
func _hub_installed() -> bool:
	if OS.get_name() != "Windows":
		return false
	return OS.execute("reg", ["query", "HKCU\\Software\\Classes\\engelcode"], [], false, false) == 0

func _no_hub() -> void:
	get_tree().paused = true
	if _hub_installed():
		_block(_t("start_via"), _t("start_via_text"), "", "")
		OS.shell_open("engelcode://play/" + GAME_ID)
		await get_tree().create_timer(2.5).timeout
		get_tree().quit()
	else:
		_block(_t("need_hub"), _t("need_hub_text"), _t("download"), HUB_DOWNLOAD)

# ---------- Oberfläche ----------
func _style(bg: Color, radius := 14) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.set_corner_radius_all(radius)
	s.content_margin_left = 22
	s.content_margin_right = 22
	s.content_margin_top = 16
	s.content_margin_bottom = 16
	s.border_color = Color(1, 1, 1, 0.12)
	s.set_border_width_all(1)
	return s

func _build_ui() -> void:
	_layer = CanvasLayer.new()
	_layer.layer = 128
	add_child(_layer)
	_toast_box = VBoxContainer.new()
	_toast_box.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	_toast_box.position = Vector2(-440, 24)
	_toast_box.custom_minimum_size = Vector2(410, 0)
	_toast_box.add_theme_constant_override("separation", 10)
	_toast_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_layer.add_child(_toast_box)
	_banner = Label.new()
	_banner.set_anchors_preset(Control.PRESET_TOP_WIDE)
	_banner.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_banner.add_theme_stylebox_override("normal", _style(Color(0.85, 0.15, 0.15, 0.92), 0))
	_banner.add_theme_font_size_override("font_size", 18)
	_banner.visible = false
	_layer.add_child(_banner)

func _toast(title: String, text: String, important := false) -> void:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", _style(Color(1, 1, 1, 0.96) if important else Color(0.07, 0.07, 0.08, 0.94)))
	var v := VBoxContainer.new()
	var t := Label.new()
	t.text = title
	t.add_theme_font_size_override("font_size", 18)
	var b := Label.new()
	b.text = text
	b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	b.custom_minimum_size = Vector2(360, 0)
	var col := Color.BLACK if important else Color.WHITE
	t.add_theme_color_override("font_color", col)
	b.add_theme_color_override("font_color", col.lerp(Color(0.5, 0.5, 0.5), 0.3))
	v.add_child(t)
	v.add_child(b)
	p.add_child(v)
	_toast_box.add_child(p)
	await get_tree().create_timer(10.0 if important else 7.0).timeout
	if is_instance_valid(p):
		p.queue_free()

func _block(title: String, text: String, button: String, url: String) -> void:
	var dim := ColorRect.new()
	dim.color = Color(0, 0, 0, 0.88)
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	_layer.add_child(dim)
	var c := CenterContainer.new()
	c.set_anchors_preset(Control.PRESET_FULL_RECT)
	dim.add_child(c)
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", _style(Color(0.09, 0.09, 0.1), 18))
	c.add_child(p)
	var v := VBoxContainer.new()
	v.custom_minimum_size = Vector2(460, 0)
	v.add_theme_constant_override("separation", 14)
	p.add_child(v)
	var h := Label.new()
	h.text = title
	h.add_theme_font_size_override("font_size", 26)
	v.add_child(h)
	var l := Label.new()
	l.text = text
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.add_theme_color_override("font_color", Color(0.75, 0.75, 0.78))
	v.add_child(l)
	if button != "":
		var btn := Button.new()
		btn.text = button
		btn.custom_minimum_size = Vector2(0, 46)
		btn.pressed.connect(func():
			if url != "":
				OS.shell_open(url)
			get_tree().quit())
		v.add_child(btn)
