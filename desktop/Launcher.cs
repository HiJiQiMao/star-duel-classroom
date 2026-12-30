using System;
using System.IO;
using System.Diagnostics;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("启动星穹对决")]
[assembly: AssemblyProduct("星穹对决 · 星装觉醒")]
[assembly: AssemblyVersion("7.0.1.0")]
[assembly: AssemblyFileVersion("7.0.1.0")]

internal static class Launcher
{
    [STAThread]
    private static int Main(string[] args)
    {
        bool check = args.Length == 1 && args[0] == "--star-duel-check";
        string runtime = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "游戏文件", "程序");
        string game = Path.Combine(runtime, "StarDuel.exe");
        try
        {
            if (!File.Exists(game) || !File.Exists(Path.Combine(runtime, "resources", "app", "index.html")))
                throw new FileNotFoundException("请先完整解压，再双击「启动星穹对决」。启动程序和「游戏文件」必须放在一起。");
            var start = new ProcessStartInfo(game) {
                WorkingDirectory = runtime, UseShellExecute = false,
                Arguments = check ? "--star-duel-check" : String.Empty
            };
            using (var child = Process.Start(start))
            {
                if (!check) return 0;
                return child.WaitForExit(45000) ? child.ExitCode : 2;
            }
        }
        catch (Exception error)
        {
            if (!check) MessageBox.Show(error.Message, "星穹对决", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return 1;
        }
    }
}
