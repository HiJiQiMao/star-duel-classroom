using System;
using System.IO;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Web.Script.Serialization;
using JsonMap = System.Collections.Generic.Dictionary<string, object>;

// The two classroom documents, bank backup and separate launch lock are local.
// All requests run on the launcher's one writer thread.
internal sealed class ClassroomFiles
{
    internal static readonly Encoding Utf8 = new UTF8Encoding(false, true);
    internal const int Limit = 64 * 1024 * 1024;
    internal readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 5 * Limit, RecursionLimit = 32 };
    private readonly string banks, roster, backup, startup;

    internal ClassroomFiles(string game)
    {
        string dir = Path.Combine(game, "课堂数据");
        Directory.CreateDirectory(dir);
        banks = Path.Combine(dir, "随身题库.json");
        roster = Path.Combine(dir, "随身班级.json");
        startup = Path.Combine(dir, "启动密码.json");
        backup = banks + ".bak";
    }

    internal static string Hash(string raw)
    {
        if (raw == null) return null;
        using (var sha = SHA256.Create())
            return BitConverter.ToString(sha.ComputeHash(Utf8.GetBytes(raw))).Replace("-", "").ToLowerInvariant();
    }

    private static string Read(string file, int limit = Limit)
    {
        try
        {
            if (new FileInfo(file).Length > limit) throw new OverflowException();
            return File.ReadAllText(file, Utf8);
        }
        catch (FileNotFoundException) { return null; }
    }

    internal object Load()
    {
        return new { ok = true, banks = Read(banks), roster = Read(roster), backup = Read(backup) };
    }

    internal object LoadLock()
    {
        return new { ok = true, raw = Read(startup, 1024) };
    }

    internal object SaveLock(string body)
    {
        var change = Json.DeserializeObject(body) as JsonMap;
        if (!Object.Equals(Field(change, "expected"), Read(startup, 1024))) return null;
        object next = Field(change, "next");
        if (next == null) File.Delete(startup);
        else
        {
            string raw = next as string;
            if (raw == null || Utf8.GetByteCount(raw) > 1024 ||
                !Object.Equals(Field(Json.DeserializeObject(raw) as JsonMap, "version"), 1))
                throw new InvalidDataException();
            Replace(startup, raw);
        }
        return new { ok = true, raw = next };
    }

    private static void Replace(string file, string content)
    {
        string temp = file + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            byte[] data = Utf8.GetBytes(content);
            using (var stream = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                stream.Write(data, 0, data.Length);
                stream.Flush(true);
            }
            if (File.Exists(file)) File.Replace(temp, file, null, true);
            else File.Move(temp, file);
        }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }

    private static object Field(JsonMap obj, string key)
    {
        object value;
        if (obj == null || !obj.TryGetValue(key, out value)) throw new InvalidDataException();
        return value;
    }

    private string CheckedWrite(JsonMap writes, string key)
    {
        if (!writes.ContainsKey(key)) return null;
        string raw = writes[key] as string;
        if (raw == null) throw new InvalidDataException();
        if (Utf8.GetByteCount(raw) > Limit) throw new OverflowException();
        JsonMap doc = Json.DeserializeObject(raw) as JsonMap;
        if (!Object.Equals(Field(doc, "format"), 1) || String.IsNullOrEmpty(Field(doc, "id") as string))
            throw new InvalidDataException();
        if (key == "banks")
        {
            if (!(Field(doc, "decks") is object[]) || !(Field(doc, "unitChanges") is JsonMap) ||
                !(Field(doc, "current") is string)) throw new InvalidDataException();
        }
        else if (!(Field(doc, "classes") is object[]) || !(Field(doc, "lastClass") is string))
            throw new InvalidDataException();
        return raw;
    }

    internal object Save(string body)
    {
        JsonMap payload = Json.DeserializeObject(body) as JsonMap;
        JsonMap writes = Field(payload, "writes") as JsonMap;
        JsonMap expected = Field(payload, "expected") as JsonMap;
        if (writes == null || expected == null) throw new InvalidDataException();
        string nextBanks = CheckedWrite(writes, "banks"), nextRoster = CheckedWrite(writes, "roster");
        if (nextBanks == null && nextRoster == null) throw new InvalidDataException();
        string previous = null, previousBackup = null;
        if (nextBanks != null)
        {
            previous = Read(banks);
            previousBackup = Read(backup);
            if (!Object.Equals(Field(expected, "banks"), Hash(previous)) ||
                !Object.Equals(Field(expected, "backup"), Hash(previousBackup))) return null;
        }
        if (nextRoster != null && !Object.Equals(Field(expected, "roster"), Hash(Read(roster)))) return null;
        var saved = new JsonMap();
        if (nextBanks != null)
        {
            // Keep a good backup intact while repairing a damaged primary.
            if (previous != null && !Object.Equals(Field(payload, "recoveringBanks"), true))
            {
                Replace(backup, previous);
                previousBackup = previous;
            }
            Replace(banks, nextBanks);
            saved["banks"] = Hash(nextBanks);
            saved["backup"] = Hash(previousBackup);
        }
        if (nextRoster != null)
        {
            Replace(roster, nextRoster);
            saved["roster"] = Hash(nextRoster);
        }
        return new { ok = true, saved = saved };
    }
}

internal sealed class ClassroomServer
{
    private readonly ClassroomFiles files;
    private readonly string index, host, suffix;
    internal readonly string Url;

    internal ClassroomServer(string game, int port)
    {
        files = new ClassroomFiles(game);
        index = Path.Combine(game, "index.html");
        host = "127.0.0.1:" + port;
        suffix = "?token=" + Guid.NewGuid().ToString("N");
        Url = "http://" + host + "/" + suffix;
    }

    internal void Check()
    {
        using (var reader = new StreamReader(index, ClassroomFiles.Utf8))
            if (reader.ReadLine() != "<!DOCTYPE html>") throw new InvalidDataException("游戏网页不完整。");
        files.Load();
    }

    private static void Headers(Stream stream, int status, long length, string type)
    {
        string text = "HTTP/1.1 " + status + (status == 200 ? " OK" : " Error") +
            "\r\nContent-Type: " + type + "; charset=utf-8\r\nContent-Length: " + length +
            "\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff" +
            "\r\nX-Frame-Options: DENY\r\nConnection: close\r\n\r\n";
        byte[] bytes = Encoding.ASCII.GetBytes(text);
        stream.Write(bytes, 0, bytes.Length);
    }

    private void Reply(Stream stream, int status, object value)
    {
        byte[] bytes = ClassroomFiles.Utf8.GetBytes(files.Json.Serialize(value));
        Headers(stream, status, bytes.Length, "application/json");
        stream.Write(bytes, 0, bytes.Length);
    }

    private bool Handle(NetworkStream stream)
    {
        byte[] header = new byte[32768];
        int used = 0;
        while (used < 4 || header[used-4] != 13 || header[used-3] != 10 || header[used-2] != 13 || header[used-1] != 10)
        {
            if (used == header.Length) return false;
            int n = stream.ReadByte();
            if (n < 0) return false;
            header[used++] = (byte)n;
        }
        string[] lines = Encoding.ASCII.GetString(header, 0, used).Split(new[] { "\r\n" }, StringSplitOptions.None);
        string[] request = lines[0].Split(' ');
        string authority = "", origin = "";
        int length = 0;
        foreach (string line in lines)
        {
            int sep = line.IndexOf(':');
            if (sep < 0) continue;
            string value = line.Substring(sep + 1).Trim();
            switch (line.Substring(0, sep).ToLowerInvariant())
            {
                case "host": authority = value; break;
                case "origin": origin = value; break;
                case "content-length": if (!Int32.TryParse(value, out length) || length < 0) return false; break;
            }
        }
        if (request.Length != 3 || authority != host || (origin != "" && origin != "http://" + host) ||
            !request[1].EndsWith(suffix, StringComparison.Ordinal))
        {
            Reply(stream, 403, null);
            return false;
        }
        string route = request[0] + " " + request[1].Substring(0, request[1].Length - suffix.Length);
        switch (route)
        {
            case "GET /":
                using (var page = File.OpenRead(index))
                {
                    Headers(stream, 200, page.Length, "text/html");
                    page.CopyTo(stream);
                }
                break;
            case "GET /api/ping": Reply(stream, 200, new { ok = true }); break;
            case "GET /api/startup-lock": Reply(stream, 200, files.LoadLock()); break;
            case "GET /api/classroom": Reply(stream, 200, files.Load()); break;
            case "POST /api/startup-lock":
            case "POST /api/classroom":
                bool isLock = route == "POST /api/startup-lock";
                if (length > (isLock ? 4096 : 5 * ClassroomFiles.Limit)) throw new OverflowException();
                byte[] body = new byte[length];
                for (int read = 0; read < length;)
                {
                    int n = stream.Read(body, read, length - read);
                    if (n == 0) return false;
                    read += n;
                }
                string content = ClassroomFiles.Utf8.GetString(body);
                object saved = isLock ? files.SaveLock(content) : files.Save(content);
                Reply(stream, saved == null ? 409 : 200, saved);
                break;
            default: Reply(stream, 404, null); return false;
        }
        return true;
    }

    internal bool Serve(TcpClient client)
    {
        try
        {
            var stream = client.GetStream();
            stream.ReadTimeout = 2500;
            stream.WriteTimeout = 15000;
            try { return Handle(stream); }
            catch (OverflowException) { Reply(stream, 413, null); }
            catch (InvalidDataException) { Reply(stream, 400, null); }
            catch (ArgumentException) { Reply(stream, 400, null); }
            catch (Exception) { Reply(stream, 500, null); }
        }
        catch (IOException) { }
        catch (SocketException) { }
        return false;
    }
}
