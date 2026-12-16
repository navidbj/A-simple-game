using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace FathGhalamroLauncher
{
    internal static class Program
    {
        private static readonly Dictionary<string, byte[]> Assets =
            new Dictionary<string, byte[]>(StringComparer.OrdinalIgnoreCase);

        private static volatile bool _running = true;

        [STAThread]
        private static void Main()
        {
            try
            {
                LoadEmbeddedDist();
                if (!Assets.ContainsKey("index.html"))
                {
                    MessageBox.Show(
                        "فایل‌های بازی در بسته اجرایی یافت نشدند.",
                        "فتح قلمرو",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                    return;
                }

                TcpListener listener = StartListener(47832);
                int port = ((IPEndPoint)listener.LocalEndpoint).Port;

                Thread serverThread = new Thread(() => ServeLoop(listener))
                {
                    IsBackground = true
                };
                serverThread.Start();

                string url = "http://127.0.0.1:" + port + "/";
                LaunchAppWindow(url);

                _running = false;
                try { listener.Stop(); } catch { }
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "خطا در اجرای بازی:\n" + ex.Message,
                    "فتح قلمرو",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }

        private static void LoadEmbeddedDist()
        {
            Assembly asm = Assembly.GetExecutingAssembly();
            using (Stream res = asm.GetManifestResourceStream("dist.zip"))
            {
                if (res == null)
                {
                    throw new InvalidOperationException("Embedded dist.zip resource is missing.");
                }
                using (ZipArchive archive = new ZipArchive(res, ZipArchiveMode.Read))
                {
                    foreach (ZipArchiveEntry entry in archive.Entries)
                    {
                        if (string.IsNullOrEmpty(entry.Name)) continue;
                        string key = entry.FullName.Replace('\\', '/').TrimStart('/');
                        using (Stream entryStream = entry.Open())
                        using (MemoryStream ms = new MemoryStream())
                        {
                            entryStream.CopyTo(ms);
                            Assets[key] = ms.ToArray();
                        }
                    }
                }
            }
        }

        private static TcpListener StartListener(int preferredPort)
        {
            try
            {
                TcpListener preferred = new TcpListener(IPAddress.Loopback, preferredPort);
                preferred.Start();
                return preferred;
            }
            catch
            {
                TcpListener fallback = new TcpListener(IPAddress.Loopback, 0);
                fallback.Start();
                return fallback;
            }
        }

        private static void ServeLoop(TcpListener listener)
        {
            while (_running)
            {
                try
                {
                    TcpClient client = listener.AcceptTcpClient();
                    ThreadPool.QueueUserWorkItem(_ => HandleClient(client));
                }
                catch
                {
                    if (!_running) break;
                }
            }
        }

        private static void HandleClient(TcpClient client)
        {
            using (client)
            {
                try
                {
                    client.ReceiveTimeout = 5000;
                    client.SendTimeout = 10000;
                    using (NetworkStream stream = client.GetStream())
                    using (StreamReader reader = new StreamReader(stream, Encoding.ASCII, false, 4096, true))
                    {
                        string requestLine = reader.ReadLine();
                        if (string.IsNullOrEmpty(requestLine)) return;

                        string rangeHeader = null;
                        string line;
                        while (!string.IsNullOrEmpty(line = reader.ReadLine()))
                        {
                            if (line.StartsWith("Range:", StringComparison.OrdinalIgnoreCase))
                            {
                                rangeHeader = line.Substring(6).Trim();
                            }
                        }

                        string[] parts = requestLine.Split(' ');
                        string method = parts.Length > 0 ? parts[0].ToUpperInvariant() : "GET";
                        string rawPath = parts.Length > 1 ? parts[1] : "/";
                        int qIdx = rawPath.IndexOf('?');
                        if (qIdx >= 0) rawPath = rawPath.Substring(0, qIdx);
                        string relPath = Uri.UnescapeDataString(rawPath).TrimStart('/');
                        if (string.IsNullOrEmpty(relPath)) relPath = "index.html";

                        byte[] body;
                        if (!Assets.TryGetValue(relPath, out body))
                        {
                            // SPA fallback only for extensionless routes
                            if (!Path.HasExtension(relPath))
                            {
                                relPath = "index.html";
                                Assets.TryGetValue(relPath, out body);
                            }
                        }

                        if (body == null)
                        {
                            byte[] notFound = Encoding.UTF8.GetBytes("Not Found");
                            string hdr = "HTTP/1.1 404 Not Found\r\nContent-Length: " + notFound.Length + "\r\nConnection: close\r\n\r\n";
                            byte[] hdrBytes = Encoding.ASCII.GetBytes(hdr);
                            stream.Write(hdrBytes, 0, hdrBytes.Length);
                            if (method != "HEAD") stream.Write(notFound, 0, notFound.Length);
                            return;
                        }

                        string mime = GetMimeType(relPath);
                        int start = 0;
                        int end = body.Length - 1;
                        bool isPartial = false;

                        if (!string.IsNullOrEmpty(rangeHeader) &&
                            rangeHeader.StartsWith("bytes=", StringComparison.OrdinalIgnoreCase) &&
                            body.Length > 0)
                        {
                            string spec = rangeHeader.Substring(6).Trim();
                            int dash = spec.IndexOf('-');
                            if (dash >= 0)
                            {
                                int parsedStart;
                                int parsedEnd;
                                string sPart = spec.Substring(0, dash);
                                string ePart = spec.Substring(dash + 1);
                                if (int.TryParse(sPart, out parsedStart))
                                {
                                    start = Math.Max(0, Math.Min(parsedStart, body.Length - 1));
                                    end = int.TryParse(ePart, out parsedEnd)
                                        ? Math.Max(start, Math.Min(parsedEnd, body.Length - 1))
                                        : body.Length - 1;
                                    isPartial = true;
                                }
                            }
                        }

                        int len = Math.Max(0, end - start + 1);
                        StringBuilder sb = new StringBuilder();
                        sb.Append(isPartial ? "HTTP/1.1 206 Partial Content\r\n" : "HTTP/1.1 200 OK\r\n");
                        sb.Append("Content-Type: ").Append(mime).Append("\r\n");
                        sb.Append("Accept-Ranges: bytes\r\n");
                        if (isPartial)
                        {
                            sb.Append("Content-Range: bytes ").Append(start).Append("-").Append(end).Append("/").Append(body.Length).Append("\r\n");
                        }
                        sb.Append("Content-Length: ").Append(len).Append("\r\n");
                        sb.Append("Access-Control-Allow-Origin: *\r\n");
                        sb.Append("Cache-Control: no-cache\r\n");
                        sb.Append("Connection: close\r\n\r\n");

                        byte[] headerBytes = Encoding.ASCII.GetBytes(sb.ToString());
                        stream.Write(headerBytes, 0, headerBytes.Length);
                        if (method != "HEAD" && len > 0)
                        {
                            stream.Write(body, start, len);
                        }
                    }
                }
                catch
                {
                    // Ignore aborted client connections
                }
            }
        }

        private static string GetMimeType(string path)
        {
            string ext = Path.GetExtension(path).ToLowerInvariant();
            switch (ext)
            {
                case ".html": return "text/html; charset=utf-8";
                case ".js":
                case ".mjs": return "application/javascript; charset=utf-8";
                case ".css": return "text/css; charset=utf-8";
                case ".json": return "application/json; charset=utf-8";
                case ".svg": return "image/svg+xml";
                case ".png": return "image/png";
                case ".jpg":
                case ".jpeg": return "image/jpeg";
                case ".webp": return "image/webp";
                case ".ico": return "image/x-icon";
                case ".mp3": return "audio/mpeg";
                case ".wav": return "audio/wav";
                case ".ogg": return "audio/ogg";
                case ".woff2": return "font/woff2";
                case ".woff": return "font/woff";
                default: return "application/octet-stream";
            }
        }

        private static string FindBrowserExe()
        {
            string[] candidates =
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Microsoft\\Edge\\Application\\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Microsoft\\Edge\\Application\\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Microsoft\\Edge\\Application\\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Google\\Chrome\\Application\\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Google\\Chrome\\Application\\chrome.exe"),
            };

            foreach (string path in candidates)
            {
                if (!string.IsNullOrEmpty(path) && File.Exists(path)) return path;
            }
            return null;
        }

        private static void LaunchAppWindow(string url)
        {
            string browser = FindBrowserExe();
            if (browser == null)
            {
                Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
                Application.Run(new FallbackHostForm(url));
                return;
            }

            string profileDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "Fath-e-Ghalamro",
                "AppProfile"
            );
            Directory.CreateDirectory(profileDir);

            string args = string.Format(
                "--app=\"{0}\" --window-size=1366,800 --user-data-dir=\"{1}\" --no-first-run --no-default-browser-check --disable-background-mode",
                url,
                profileDir
            );

            ProcessStartInfo psi = new ProcessStartInfo(browser, args)
            {
                UseShellExecute = false
            };

            Stopwatch sw = Stopwatch.StartNew();
            using (Process proc = Process.Start(psi))
            {
                if (proc != null)
                {
                    proc.WaitForExit();
                }
            }

            // If browser delegated to an already-open profile instance and exited immediately,
            // keep a tiny tray/window host alive until user closes it.
            if (sw.ElapsedMilliseconds < 1500)
            {
                Application.Run(new FallbackHostForm(url));
            }
        }

        private sealed class FallbackHostForm : Form
        {
            public FallbackHostForm(string url)
            {
                Text = "فتح قلمرو — سرور اجرایی بازی";
                Width = 380;
                Height = 140;
                StartPosition = FormStartPosition.CenterScreen;
                FormBorderStyle = FormBorderStyle.FixedDialog;
                MaximizeBox = false;
                RightToLeft = RightToLeft.Yes;
                RightToLeftLayout = true;

                Label lbl = new Label
                {
                    Text = "بازی فتح قلمرو در پنجره مرورگر در حال اجراست.\nبرای بستن کامل سرور بازی، این پنجره را ببندید.",
                    Dock = DockStyle.Fill,
                    TextAlign = System.Drawing.ContentAlignment.MiddleCenter
                };
                Controls.Add(lbl);
            }
        }
    }
}
