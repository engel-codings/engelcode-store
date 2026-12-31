// EngelCode Hub + Shield – Modul für Unity-Spiele (Version 1.1, Unity 2021 oder neuer, Windows)
//
// Einbau (einmalig):
//   1. Datei nach Assets/EngelCode/EngelCodeHub.cs kopieren – mehr ist nicht nötig, das Modul startet sich selbst.
//   2. GameId und SaveSalt unten eintragen (GameId = Kennung im EngelCode Hub). SaveSalt danach NIE mehr ändern!
//   3. Player Settings: Version = genau die Version, die im Studio hochgeladen wird; Scripting Backend möglichst IL2CPP.
//   4. Vor dem Beenden speichern:  EngelCodeHub.BeforeForcedQuit += () => Speichern();
//
// Was es macht: Start nur über den EngelCode Hub, Pflicht-Updates, Wartung, Sperren, Ankündigungen (Ereignis), Shield-Herzschlag,
// geschützte Zahlen (SecureInt/SecureFloat), signierte Spielstände, Shield-Ausweis mit Server-Unterschrift. Im Editor ist alles abgeschaltet.
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using UnityEngine;

public class EngelCodeHub : MonoBehaviour
{
    public const string GameId = "rauhnacht";
    public const string SaveSalt = "BITTE-EIGENEN-LANGEN-ZUFALLSTEXT-EINTRAGEN";
    public const bool RequirePass = true;            // nur mit Unterschrift des EngelCode-Servers (offline gilt der letzte Ausweis 7 Tage)
    public const string HubDownload = "https://engelcodehub.de/download";
    const string Sdk = "unity-1.1";
    const int BeatMs = 5000, PollMs = 10000;
    const string KeyN = "yaMjtpEesyfTCwuhZrLg1ldInxdx9VOUHcNk+pJrVitUuz/VrvKOAOQxsLNm4gS0eEiHb+LoeTZO1SuPxxGlJToS7+syjtQuXiTdVg4hIJbDsLHvbmIpNMUy97iPQKb9pa9TUYqUckXpZ5UShQTfaKToaaim253dYJ97UGh8vqT+G1tlPDueGAy5LP0/F5NUFC5xsykO946VpmVypeqSX2DHk+MpL70g2lq4AEzm/ogw0gbY+idhsfhpVpSZnCPJPxbWRByUK+QvMiikmLAdigmSJyAPDB6WDZreKnuClcP6ssGK7TYuKHYYpjNbuk3TEKocRW8GEtK9eWNYxZtNKw=="; // öffentlicher Schlüssel des EngelCode-Servers
    const string KeyE = "AQAB";

    public static event Action<string> ReadyOk;                       // Spielername – ab jetzt darf das Spiel laufen
    public static event Action BeforeForcedQuit;                      // JETZT speichern
    public static event Action<string, string> Announcement;          // Titel, Text
    public static event Action<string, string> Tampered;              // Code, Einzelheit
    public static event Action<bool> PassChecked;
    public static bool Active { get; private set; }                   // vom Hub gestartet und geprüft
    public static string ShieldLevel { get; private set; } = "off";
    public static string UserName { get; private set; } = "";
    public static string UserId { get; private set; } = "";
    public static string Language { get; private set; } = "de";
    public static string PassToken { get; private set; } = "";        // für euren Multiplayer-Server
    public static Dictionary<string, object> PassInfo { get; private set; } = new Dictionary<string, object>();

    static EngelCodeHub _me;
    static string _ticket = "", _port = "47820", _key = "";
    static readonly ConcurrentQueue<Action> _main = new ConcurrentQueue<Action>();
    static readonly ConcurrentQueue<string[]> _events = new ConcurrentQueue<string[]>();
    static readonly HashSet<string> _reported = new HashSet<string>();
    static volatile bool _stop;
    static string _blockTitle, _blockText, _blockButton, _blockUrl, _quitReason; static float _quitAt = -1;

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Boot()
    {
        var go = new GameObject("EngelCodeHub"); DontDestroyOnLoad(go); _me = go.AddComponent<EngelCodeHub>();
    }

    void Awake()
    {
        if (Application.isEditor) { Active = true; UserName = "Entwickler"; _main.Enqueue(() => ReadyOk?.Invoke(UserName)); return; }
        Init(Environment.GetEnvironmentVariable, Environment.GetCommandLineArgs());
    }

    internal static void Init(Func<string, string> env, string[] args)
    {
        _ticket = env("EC_HUB_TICKET") ?? "";
        foreach (var a in args) if (a.StartsWith("--ec-ticket=")) _ticket = a.Substring(12);
        if (!string.IsNullOrEmpty(env("EC_HUB_PORT"))) _port = env("EC_HUB_PORT");
        if (env("EC_HUB_LANG") == "en" || env("EC_HUB_LANG") == "ru") Language = env("EC_HUB_LANG");
        UserId = env("EC_HUB_USER_ID") ?? ""; _key = env("EC_SHIELD_KEY") ?? "";
        Environment.SetEnvironmentVariable("EC_SHIELD_KEY", null);
        SetPaused(true);
        if (_ticket == "") { NoHub(); return; }
        var t = new Thread(Loop) { IsBackground = true, Name = "EngelCodeHub" }; t.Start();
    }

    // ---------- Verbindung (eigener Thread – Ladebildschirme stören nicht) ----------
    static void Loop()
    {
        int code; var d = Http("GET", "/v1/session", null, out code);
        if (code == 0) { Thread.Sleep(1500); d = Http("GET", "/v1/session", null, out code); }
        var reason = Str(d, "reason");
        if (code == 200)
        {
            var u = d.ContainsKey("user") ? d["user"] as Dictionary<string, object> : null;
            _main.Enqueue(() => { if (u != null) { UserName = Str(u, "name"); UserId = Str(u, "id"); } Active = true; SetPaused(false); ReadyOk?.Invoke(UserName); News(d); });
        }
        else if (code == 426) { _main.Enqueue(() => Block(T("Update erforderlich", "Update required", "Нужно обновление"), T("Bitte aktualisiere das Spiel im EngelCode Hub.", "Please update the game in EngelCode Hub.", "Обнови игру в EngelCode Hub."), "EngelCode Hub", "engelcode://game/" + GameId)); return; }
        else if (code == 402) { _main.Enqueue(NotOwned); return; }
        else if (code == 503) { _main.Enqueue(() => Block(T("Wartungsarbeiten", "Maintenance", "Техработы"), Str(d, "message"), "OK", "")); return; }
        else if (reason == "banned") { _main.Enqueue(() => Block(T("Konto gesperrt", "Account suspended", "Аккаунт заблокирован"), T("Details siehst du im EngelCode Hub.", "See EngelCode Hub for details.", "Подробности в EngelCode Hub."), "OK", "")); return; }
        else { _main.Enqueue(NoHub); return; }

        if (RequirePass) RequestPass();
        bool shield = false; long n = 0; int fails = 0; var clock = System.Diagnostics.Stopwatch.StartNew(); long nextBeat = 0, nextPoll = PollMs;
        if (_key != "")
        {
            var h = Http("POST", "/v1/shield/hello", Json("sdk", Sdk, "sig", Mac("hello|" + _ticket + "|" + Sdk)), out code);
            var lvl = Str(h, "level");
            if (code == 200 && Bool(h, "active") && Str(h, "sig") == Mac("ok|" + _ticket + "|" + lvl)) { shield = true; ShieldLevel = lvl; }
        }
        while (!_stop)
        {
            string[] e; while (shield && _events.TryDequeue(out e)) Http("POST", "/v1/shield/event", Json("code", e[0], "detail", e[1], "sig", Mac("event|" + _ticket + "|" + e[0] + "|" + e[1])), out code);
            long now = clock.ElapsedMilliseconds;
            if (shield && now >= nextBeat)
            {
                nextBeat = now + BeatMs; n++; long t = clock.ElapsedMilliseconds;
                var b = Http("POST", "/v1/shield/beat", "{\"n\":" + n + ",\"t\":" + t + ",\"sig\":\"" + Mac("beat|" + _ticket + "|" + n + "|" + t) + "\"}", out code);
                var k = b.ContainsKey("kick") ? b["kick"] as Dictionary<string, object> : null;
                if (k != null && Str(b, "sig") == Mac("ok|" + _ticket + "|" + n + "|1")) { int s = (int)Num(k, "secondsLeft"); string r = "EngelCode Shield: " + Str(k, "reason"); _main.Enqueue(() => StartQuit(s, r)); }
                else if (Bool(b, "ok")) _main.Enqueue(() => ClearQuit("EngelCode Shield"));
            }
            if (now >= nextPoll)
            {
                nextPoll = now + PollMs; var p = Http("GET", "/v1/poll", null, out code);
                if (code == 402) { _main.Enqueue(NotOwned); return; }
                if (code == 403 && Str(p, "reason") == "banned") _main.Enqueue(() => StartQuit(10, T("Konto gesperrt", "Account suspended", "Аккаунт заблокирован")));
                else if (code != 200) { if (++fails >= 2) _main.Enqueue(() => StartQuit(15, T("EngelCode Hub wurde geschlossen", "EngelCode Hub was closed", "EngelCode Hub закрыт"))); }
                else
                {
                    fails = 0; object mo, uo; p.TryGetValue("maintenance", out mo); p.TryGetValue("update", out uo); var m = mo as Dictionary<string, object>; var up = uo as Dictionary<string, object>;
                    _main.Enqueue(() =>
                    {
                        News(p);
                        if (m != null && Bool(m, "active")) StartQuit((int)Num(m, "secondsLeft"), Bool(m, "shield") ? Str(m, "message") : T("Wartungsarbeiten: ", "Maintenance: ", "Техработы: ") + Str(m, "message"));
                        else if (up != null && Bool(up, "available") && !Bool(up, "offlineOnly")) StartQuit((int)Num(up, "secondsLeft"), T("Pflicht-Update ", "Required update ", "Обязательное обновление ") + Str(up, "version"));
                        else ClearQuit("");
                    });
                }
            }
            Thread.Sleep(250);
        }
    }

    static void News(Dictionary<string, object> d)
    {
        var l = d.ContainsKey("announcements") ? d["announcements"] as List<object> : null; if (l == null) return;
        foreach (var x in l) { var a = x as Dictionary<string, object>; if (a != null) Announcement?.Invoke(Str(a, "title"), Str(a, "text")); }
    }

    /// Läuft gerade die kostenlose Demo (im Studio als „Demo“ hochgeladen)?
    public static bool IsDemo { get { return Environment.GetEnvironmentVariable("EC_HUB_DEMO") == "1" || Array.IndexOf(Environment.GetCommandLineArgs(), "--ec-demo") >= 0; } }

    /// Erfolg freischalten, z. B. EngelCodeHub.Unlock("erster_verkauf"). Die Kennung legst du im Studio beim Spiel unter „Erfolge“ an. Mehrfach aufrufen schadet nicht.
    public static void Unlock(string id)
    {
        if (_ticket == "" || string.IsNullOrEmpty(id)) return;
        new Thread(() => { int code; Http("POST", "/v1/achievements?id=" + Uri.EscapeDataString(id), "{}", out code); }) { IsBackground = true }.Start();
    }

    /// Eigene Prüfungen melden, z. B. EngelCodeHub.Report("position", "durch die Wand"). Jede Meldung höchstens einmal pro Sitzung.
    public static void Report(string code, string detail = "")
    {
        if (detail.Length > 120) detail = detail.Substring(0, 120);
        lock (_reported) { if (_reported.Count > 40 || !_reported.Add(code + "|" + detail)) return; }
        _main.Enqueue(() => Tampered?.Invoke(code, detail));
        if (_key != "") _events.Enqueue(new[] { code, detail });
    }

    // ---------- Shield-Ausweis ----------
    /// Frischen Ausweis holen und Unterschrift prüfen; nonce = Zufallswert eures Spielservers. Ergebnis: PassChecked, PassInfo, PassToken
    public static void RequestPass(string nonce = "")
    {
        new Thread(() =>
        {
            int code; string p = ""; Dictionary<string, object> info = null;
            for (int i = 0; i < 3 && info == null; i++) // kurze Störung? noch zweimal versuchen
            {
                if (i > 0) Thread.Sleep(3000); var d = Http("GET", "/v1/shield/pass?nonce=" + Uri.EscapeDataString(nonce), null, out code);
                p = code == 200 ? Str(d, "pass") : ""; info = CheckPass(p, nonce, UserId, KeyN);
            }
            bool ok = info != null;
            _main.Enqueue(() =>
            {
                PassToken = ok ? p : ""; PassInfo = info ?? new Dictionary<string, object>(); PassChecked?.Invoke(ok);
                if (!ok && RequirePass) Block(T("Zugang konnte nicht bestätigt werden", "Access could not be confirmed", "Не удалось подтвердить доступ"), T("Bitte prüfe deine Internetverbindung, aktualisiere den EngelCode Hub und starte das Spiel neu.", "Please check your internet connection, update EngelCode Hub and restart the game.", "Проверь интернет, обнови EngelCode Hub и перезапусти игру."), "EngelCode Hub", "engelcode://game/" + GameId);
            });
        }) { IsBackground = true }.Start();
    }

    internal static Dictionary<string, object> CheckPass(string pass, string nonce, string uid, string modulus)
    {
        try
        {
            var s = pass.Split('.'); if (s.Length != 3 || s[0] != "EC1") return null;
            using (var rsa = RSA.Create())
            {
                rsa.ImportParameters(new RSAParameters { Modulus = Convert.FromBase64String(modulus), Exponent = Convert.FromBase64String(KeyE) });
                if (!rsa.VerifyData(Encoding.ASCII.GetBytes(s[0] + "." + s[1]), B64Url(s[2]), HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1)) return null;
            }
            var d = MiniJson.Parse(Encoding.UTF8.GetString(B64Url(s[1]))) as Dictionary<string, object>; if (d == null) return null;
            double now = (DateTime.UtcNow - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalSeconds;
            if (Str(d, "game") != GameId || Num(d, "exp") < now) return null;
            if (nonce != "" && Str(d, "nonce") != nonce) return null;
            if (!string.IsNullOrEmpty(uid) && Str(d, "uid") != uid) return null;
            return d;
        }
        catch { return null; }
    }
    static byte[] B64Url(string s) { s = s.Replace('-', '+').Replace('_', '/'); while (s.Length % 4 != 0) s += "="; return Convert.FromBase64String(s); }

    // ---------- Signierte Spielstände ----------
    public enum SaveStatus { Ok, Unsigned, Changed, Missing }   // Unsigned = alter Spielstand ohne Unterschrift: ganz normal weiterbenutzen!
    public static void SaveText(string path, string text)
    {
        var data = Encoding.UTF8.GetBytes(text); var tmp = path + ".tmp"; // erst Nebendatei, dann tauschen: bei Absturz bleibt der alte Stand heil
        using (var f = new FileStream(tmp, FileMode.Create)) { var h = Encoding.ASCII.GetBytes("ECS1\n" + SaveMac(data) + "\n"); f.Write(h, 0, h.Length); f.Write(data, 0, data.Length); f.Flush(true); }
        if (File.Exists(path)) File.Replace(tmp, path, null); else File.Move(tmp, path);
    }
    public static SaveStatus LoadText(string path, out string text)
    {
        text = ""; if (!File.Exists(path)) return SaveStatus.Missing;
        var raw = File.ReadAllBytes(path);
        if (raw.Length < 70 || Encoding.ASCII.GetString(raw, 0, 5) != "ECS1\n") { text = Encoding.UTF8.GetString(raw); return SaveStatus.Unsigned; }
        var data = new byte[raw.Length - 70]; Buffer.BlockCopy(raw, 70, data, 0, data.Length); text = Encoding.UTF8.GetString(data);
        if (Encoding.ASCII.GetString(raw, 5, 64) == SaveMac(data)) return SaveStatus.Ok;
        Report("save", Path.GetFileName(path)); return SaveStatus.Changed;
    }
    static string SaveMac(byte[] data) { using (var h = new HMACSHA256(Encoding.UTF8.GetBytes("EC|" + GameId + "|" + SaveSalt))) return Hex(h.ComputeHash(data.Length == 0 ? new byte[1] : data)); }

    // ---------- Hilfen ----------
    static string Mac(string t) { using (var h = new HMACSHA256(Encoding.UTF8.GetBytes(_key))) return Hex(h.ComputeHash(Encoding.UTF8.GetBytes(t))); }
    static string Hex(byte[] b) { var s = new StringBuilder(b.Length * 2); foreach (var x in b) s.Append(x.ToString("x2")); return s.ToString(); }
    static string Json(params string[] kv) { var s = new StringBuilder("{"); for (int i = 0; i < kv.Length; i += 2) { if (i > 0) s.Append(','); s.Append(MiniJson.Quote(kv[i])).Append(':').Append(MiniJson.Quote(kv[i + 1])); } return s.Append('}').ToString(); }
    static string Str(Dictionary<string, object> d, string k) { object v; return d != null && d.TryGetValue(k, out v) && v != null ? Convert.ToString(v, CultureInfo.InvariantCulture) : ""; }
    static double Num(Dictionary<string, object> d, string k) { object v; return d != null && d.TryGetValue(k, out v) && v is double ? (double)v : 0; }
    static bool Bool(Dictionary<string, object> d, string k) { object v; return d != null && d.TryGetValue(k, out v) && v is bool && (bool)v; }
    static string T(string de, string en, string ru) { return Language == "en" ? en : Language == "ru" ? ru : de; }

    static Dictionary<string, object> Http(string method, string path, string body, out int code)
    {
        code = 0;
        try
        {
            var q = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + _port + path + (path.Contains("?") ? "&" : "?") + "ticket=" + _ticket);
            q.Method = method; q.Timeout = 20000; q.Proxy = null; q.KeepAlive = false;
            if (body != null) { var b = Encoding.UTF8.GetBytes(body); q.ContentType = "application/json"; q.ContentLength = b.Length; using (var s = q.GetRequestStream()) s.Write(b, 0, b.Length); }
            HttpWebResponse r; try { r = (HttpWebResponse)q.GetResponse(); } catch (WebException e) when (e.Response is HttpWebResponse) { r = (HttpWebResponse)e.Response; }
            using (r) { code = (int)r.StatusCode; using (var sr = new StreamReader(r.GetResponseStream(), Encoding.UTF8)) return MiniJson.Parse(sr.ReadToEnd()) as Dictionary<string, object> ?? new Dictionary<string, object>(); }
        }
        catch { return new Dictionary<string, object>(); }
    }

    // ---------- Sperrbild und Countdown ----------
    static void SetPaused(bool p) { Time.timeScale = p ? 0 : 1; AudioListener.pause = p; }
    static void NotOwned() { Block(T("Spiel nicht gekauft", "Game not purchased", "Игра не куплена"), T("Dieses Spiel ist kostenpflichtig. Kaufe es im EngelCode Hub, um zu spielen.", "This is a paid game. Buy it in EngelCode Hub to play.", "Это платная игра. Купи её в EngelCode Hub."), "EngelCode Hub", "engelcode://game/" + GameId); }
    static void NoHub()
    {
        Application.OpenURL("engelcode://play/" + GameId);
        Block(T("EngelCode Hub benötigt", "EngelCode Hub required", "Нужен EngelCode Hub"), T("Dieses Spiel startet über den EngelCode Hub. Öffnet er sich nicht, lade ihn kostenlos herunter.", "This game starts via EngelCode Hub. If it does not open, download it for free.", "Игра запускается через EngelCode Hub. Если он не открылся, скачай его бесплатно."), T("Herunterladen", "Download", "Скачать"), HubDownload);
    }
    static void Block(string title, string text, string button, string url) { _blockTitle = title; _blockText = text; _blockButton = button; _blockUrl = url; SetPaused(true); }
    static void StartQuit(int seconds, string reason) { float at = Time.realtimeSinceStartup + Mathf.Max(seconds, 2); if (_quitAt > 0 && (_quitReason == reason || _quitAt <= at)) return; _quitReason = reason; _quitAt = at; } // der frühere Zeitpunkt gewinnt
    static void ClearQuit(string only) { if (_quitAt < 0 || only != "" && !_quitReason.Contains(only)) return; _quitAt = -1; }

    int _frames; float _fpsAt; volatile bool _fpsBusy;
    /// Bilder je Sekunde für die Auslastung im Overlay, läuft von selbst
    void SendFps()
    {
        _frames++; float now = Time.realtimeSinceStartup; if (now - _fpsAt < 2f) return; int v = Mathf.RoundToInt(_frames / (now - _fpsAt)); _frames = 0; _fpsAt = now;
        if (_ticket == "" || _fpsBusy) return; _fpsBusy = true;
        new Thread(() => { try { int code; Http("POST", "/v1/fps?v=" + v, "{}", out code); } catch { } finally { _fpsBusy = false; } }) { IsBackground = true }.Start();
    }
    void Update()
    {
        SendFps();
        Action a; while (_main.TryDequeue(out a)) { try { a(); } catch (Exception e) { Debug.LogException(e); } }
        if (_quitAt > 0 && Time.realtimeSinceStartup >= _quitAt) { _quitAt = -1; try { BeforeForcedQuit?.Invoke(); } catch (Exception e) { Debug.LogException(e); } Application.Quit(); }
    }
    void OnApplicationQuit() { _stop = true; }

    void OnGUI()
    {
        float s = Mathf.Max(1, Screen.height / 900f); GUI.depth = -10000;
        if (_quitAt > 0)
        {
            int left = Mathf.Max(0, Mathf.CeilToInt(_quitAt - Time.realtimeSinceStartup));
            GUI.Box(new Rect(0, 0, Screen.width, 44 * s), GUIContent.none);
            GUI.Label(new Rect(0, 0, Screen.width, 44 * s), _quitReason + " – " + left / 60 + ":" + (left % 60).ToString("00"), new GUIStyle(GUI.skin.label) { alignment = TextAnchor.MiddleCenter, fontSize = (int)(18 * s) });
        }
        if (_blockTitle == null) return;
        Cursor.lockState = CursorLockMode.None; Cursor.visible = true;
        var old = GUI.color; GUI.color = new Color(0, 0, 0, 0.92f); GUI.DrawTexture(new Rect(0, 0, Screen.width, Screen.height), Texture2D.whiteTexture); GUI.color = old;
        float w = 520 * s, x = (Screen.width - w) / 2, y = Screen.height / 2f - 130 * s;
        GUI.Label(new Rect(x, y, w, 50 * s), _blockTitle, new GUIStyle(GUI.skin.label) { alignment = TextAnchor.MiddleCenter, fontSize = (int)(28 * s), fontStyle = FontStyle.Bold });
        GUI.Label(new Rect(x, y + 60 * s, w, 90 * s), _blockText, new GUIStyle(GUI.skin.label) { alignment = TextAnchor.UpperCenter, wordWrap = true, fontSize = (int)(17 * s) });
        if (GUI.Button(new Rect(x + 90 * s, y + 165 * s, w - 180 * s, 48 * s), _blockButton, new GUIStyle(GUI.skin.button) { fontSize = (int)(17 * s) })) { if (!string.IsNullOrEmpty(_blockUrl)) Application.OpenURL(_blockUrl); Application.Quit(); }
    }
}

/// Geschützte Ganzzahl: SecureInt geld = 500; geld += 50; if (geld >= 100) …
public struct SecureInt
{
    int _m, _k, _c;
    public SecureInt(int v) { _k = SecureRandom.Next(); _m = v ^ _k; _c = ~v ^ unchecked(_k * 31 + 17); }
    public int Value { get { if (_k == 0 && _m == 0 && _c == 0) return 0; int v = _m ^ _k; if ((~v ^ unchecked(_k * 31 + 17)) != _c) { EngelCodeHub.Report("memory"); this = new SecureInt(0); return 0; } return v; } }
    public static implicit operator SecureInt(int v) { return new SecureInt(v); }
    public static implicit operator int(SecureInt s) { return s.Value; }
    public override string ToString() { return Value.ToString(); }
}
/// Geschützte Kommazahl: SecureFloat leben = 100f;
public struct SecureFloat
{
    SecureInt _v;
    public SecureFloat(float v) { _v = new SecureInt(BitConverter.ToInt32(BitConverter.GetBytes(v), 0)); }
    public float Value { get { return BitConverter.ToSingle(BitConverter.GetBytes(_v.Value), 0); } }
    public static implicit operator SecureFloat(float v) { return new SecureFloat(v); }
    public static implicit operator float(SecureFloat s) { return s.Value; }
    public override string ToString() { return Value.ToString(); }
}
static class SecureRandom { static readonly System.Random R = new System.Random(Guid.NewGuid().GetHashCode()); public static int Next() { lock (R) { int k; do k = R.Next(int.MinValue, int.MaxValue); while (k == 0); return k; } } }

static class MiniJson
{
    public static string Quote(string s) { var b = new StringBuilder("\""); foreach (var c in s ?? "") { if (c == '"' || c == '\\') b.Append('\\').Append(c); else if (c < ' ') b.Append("\\u").Append(((int)c).ToString("x4")); else b.Append(c); } return b.Append('"').ToString(); }
    public static object Parse(string s) { int i = 0; try { return Val(s, ref i); } catch { return null; } }
    static void Ws(string s, ref int i) { while (i < s.Length && char.IsWhiteSpace(s[i])) i++; }
    static object Val(string s, ref int i)
    {
        Ws(s, ref i); char c = s[i];
        if (c == '{') { var d = new Dictionary<string, object>(); i++; Ws(s, ref i); if (s[i] == '}') { i++; return d; } while (true) { Ws(s, ref i); var k = Text(s, ref i); Ws(s, ref i); if (s[i++] != ':') throw new FormatException(); d[k] = Val(s, ref i); Ws(s, ref i); if (s[i] == ',') { i++; continue; } if (s[i++] == '}') return d; throw new FormatException(); } }
        if (c == '[') { var l = new List<object>(); i++; Ws(s, ref i); if (s[i] == ']') { i++; return l; } while (true) { l.Add(Val(s, ref i)); Ws(s, ref i); if (s[i] == ',') { i++; continue; } if (s[i++] == ']') return l; throw new FormatException(); } }
        if (c == '"') return Text(s, ref i);
        if (string.CompareOrdinal(s, i, "true", 0, 4) == 0) { i += 4; return true; } if (string.CompareOrdinal(s, i, "false", 0, 5) == 0) { i += 5; return false; } if (string.CompareOrdinal(s, i, "null", 0, 4) == 0) { i += 4; return null; }
        int st = i; while (i < s.Length && "+-0123456789.eE".IndexOf(s[i]) >= 0) i++; return double.Parse(s.Substring(st, i - st), CultureInfo.InvariantCulture);
    }
    static string Text(string s, ref int i)
    {
        if (s[i++] != '"') throw new FormatException(); var b = new StringBuilder();
        while (true) { char c = s[i++]; if (c == '"') return b.ToString(); if (c != '\\') { b.Append(c); continue; } c = s[i++]; if (c == 'u') { b.Append((char)Convert.ToInt32(s.Substring(i, 4), 16)); i += 4; } else b.Append(c == 'n' ? '\n' : c == 't' ? '\t' : c == 'r' ? '\r' : c == 'b' ? '\b' : c == 'f' ? '\f' : c); }
    }
}
