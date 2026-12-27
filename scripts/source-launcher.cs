using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("星穹对决源码版启动程序")]
[assembly: AssemblyProduct("星穹对决 · 星装觉醒")]
[assembly: AssemblyVersion("7.0.0.0")]
[assembly: AssemblyFileVersion("7.0.0.0")]

internal static class SourceLauncher
{
    private static void OpenGame(string url)
    {
        foreach (var folder in new[] { Environment.SpecialFolder.ProgramFilesX86, Environment.SpecialFolder.ProgramFiles })
        {
            string edge = Path.Combine(Environment.GetFolderPath(folder), @"Microsoft\Edge\Application\msedge.exe");
            if (!File.Exists(edge)) continue;
            Process.Start(new ProcessStartInfo(edge, "--app=" + url) { UseShellExecute = false });
            return;
        }
        Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
    }

    [STAThread]
    private static int Main(string[] args)
    {
        bool check = args.Length == 1 && args[0] == "--star-duel-check";
        bool test = args.Length == 1 && args[0] == "--test-server";
        try
        {
            string game = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "游戏文件");
            if (!File.Exists(Path.Combine(game, "index.html")))
                throw new FileNotFoundException("请先完整解压，并保留启动程序旁边的「游戏文件」文件夹。");
            string key = ClassroomFiles.Hash(game.ToUpperInvariant());
            // A second launch reuses the first process. A copy in a different
            // directory gets a separate writer and a separate browser origin.
            bool owner;
            string name = check || test ? null : @"Local\StarDuel-Source-" + key;
            using (var reopen = new EventWaitHandle(false, EventResetMode.AutoReset, name, out owner))
            {
                if (!owner && name != null) { reopen.Set(); return 0; }
                int port = check ? 0 : 20000 + (int)(Convert.ToUInt32(key.Substring(0, 8), 16) % 20000);
                var listener = new TcpListener(IPAddress.Loopback, port);
                try
                {
                    try { listener.Start(); }
                    catch (SocketException)
                    {
                        listener.Stop();
                        listener = new TcpListener(IPAddress.Loopback, 0);
                        listener.Start();
                    }
                    var server = new ClassroomServer(game, ((IPEndPoint)listener.LocalEndpoint).Port);
                    if (check) { server.Check(); return 0; }
                    if (test) { Console.WriteLine(server.Url); Console.Out.Flush(); }
                    else OpenGame(server.Url);
                    var idle = Stopwatch.StartNew();
                    while (idle.Elapsed.TotalSeconds < (test ? 60 : 180))
                    {
                        if (reopen.WaitOne(0)) { OpenGame(server.Url); idle.Restart(); }
                        if (!listener.Pending()) { Thread.Sleep(25); continue; }
                        using (var client = listener.AcceptTcpClient())
                            if (server.Serve(client)) idle.Restart();
                    }
                }
                finally { listener.Stop(); }
            }
            return 0;
        }
        catch (Exception error)
        {
            if (check || test) Console.Error.WriteLine(error.Message);
            else MessageBox.Show(error.Message, "无法启动星穹对决", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
}
