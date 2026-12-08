// Huddle app-audio helper (Windows 10 2004+ / Windows 11).
// Captures sound for screen sharing using Windows' per-process loopback:
//   appaudio.exe window <hwnd>    -> only the audio of the app that owns that window (and its child processes)
//   appaudio.exe include <pid>    -> only the audio of that process tree
//   appaudio.exe exclude <pid>    -> all PC audio EXCEPT that process tree (used to leave Huddle's own call audio out)
//   appaudio.exe procs            -> list running apps (for game detection): pid|exe|path|memory|title|product|foreground|fullscreen
//   appaudio.exe input            -> "Pass the controller": reads input commands on stdin and plays them as keyboard/mouse
//                                    (only while the sharer allows it; releases every held key when stdin closes)
// Output: raw PCM on stdout, 48000 Hz, 16-bit, stereo, interleaved. Status lines go to stderr.
// Exits when stdin closes (the desktop app quit or stopped sharing).
// Written for the C# 5 compiler that ships with .NET Framework 4 so it builds with csc.exe on any Windows.
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Diagnostics;
using System.Text;

namespace HuddleAppAudio
{
    [ComImport, Guid("72A22D78-CDE4-431D-B8CC-843A71199B6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IActivateAudioInterfaceAsyncOperation
    {
        void GetActivateResult(out int activateResult, [MarshalAs(UnmanagedType.IUnknown)] out object activatedInterface);
    }

    [ComImport, Guid("41D949AB-9862-444A-80F6-C261334DA5EB"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IActivateAudioInterfaceCompletionHandler
    {
        void ActivateCompleted(IActivateAudioInterfaceAsyncOperation activateOperation);
    }

    // marker interface: the completion handler has to be callable from any thread
    [ComImport, Guid("94EA2B94-E9CC-49E0-C0FF-EE64CA8F5B90"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAgileObject { }

    [ComImport, Guid("1CB9AD4C-DBFA-4C32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioClient
    {
        [PreserveSig] int Initialize(int shareMode, uint streamFlags, long hnsBufferDuration, long hnsPeriodicity, IntPtr pFormat, IntPtr audioSessionGuid);
        [PreserveSig] int GetBufferSize(out uint numBufferFrames);
        [PreserveSig] int GetStreamLatency(out long hnsLatency);
        [PreserveSig] int GetCurrentPadding(out uint numPaddingFrames);
        [PreserveSig] int IsFormatSupported(int shareMode, IntPtr pFormat, out IntPtr closestMatch);
        [PreserveSig] int GetMixFormat(out IntPtr deviceFormat);
        [PreserveSig] int GetDevicePeriod(out long defaultDevicePeriod, out long minimumDevicePeriod);
        [PreserveSig] int Start();
        [PreserveSig] int Stop();
        [PreserveSig] int Reset();
        [PreserveSig] int SetEventHandle(IntPtr eventHandle);
        [PreserveSig] int GetService([MarshalAs(UnmanagedType.LPStruct)] Guid interfaceId, [MarshalAs(UnmanagedType.IUnknown)] out object service);
    }

    [ComImport, Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioCaptureClient
    {
        [PreserveSig] int GetBuffer(out IntPtr data, out uint numFramesToRead, out uint flags, out ulong devicePosition, out ulong qpcPosition);
        [PreserveSig] int ReleaseBuffer(uint numFramesRead);
        [PreserveSig] int GetNextPacketSize(out uint numFramesInNextPacket);
    }

    [ComVisible(true)]
    class Completion : IActivateAudioInterfaceCompletionHandler, IAgileObject
    {
        public readonly ManualResetEvent Done = new ManualResetEvent(false);
        public void ActivateCompleted(IActivateAudioInterfaceAsyncOperation activateOperation) { Done.Set(); }
    }

    static class Program
    {
        const string VAD_PROCESS_LOOPBACK = "VAD\\Process_Loopback";
        const uint AUDCLNT_STREAMFLAGS_LOOPBACK = 0x00020000;
        const uint AUDCLNT_STREAMFLAGS_EVENTCALLBACK = 0x00040000;
        const uint AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM = 0x80000000;
        const uint AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY = 0x08000000;
        const uint AUDCLNT_BUFFERFLAGS_SILENT = 0x2;
        const int RATE = 48000, CHANNELS = 2, BITS = 16, BLOCK = CHANNELS * BITS / 8;

        [DllImport("Mmdevapi.dll", ExactSpelling = true, PreserveSig = true)]
        static extern int ActivateAudioInterfaceAsync([MarshalAs(UnmanagedType.LPWStr)] string deviceInterfacePath,
            [MarshalAs(UnmanagedType.LPStruct)] Guid riid, IntPtr activationParams,
            IActivateAudioInterfaceCompletionHandler completionHandler, out IActivateAudioInterfaceAsyncOperation activationOperation);

        [DllImport("user32.dll")]
        static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);
        [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
        [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint flags);
        [DllImport("user32.dll", CharSet = CharSet.Auto)] static extern bool GetMonitorInfo(IntPtr hMonitor, ref MONITORINFO info);
        [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
        [DllImport("kernel32.dll", SetLastError = true)] static extern bool CloseHandle(IntPtr h);
        [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, int flags, StringBuilder name, ref int size);
        [StructLayout(LayoutKind.Sequential)] struct RECT { public int Left, Top, Right, Bottom; }
        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)] struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }

        static string Clean(string s) { if (s == null) return ""; return s.Replace("|", "/").Replace("\r", " ").Replace("\n", " ").Trim(); }
        static string PathOf(int pid)
        {
            IntPtr h = OpenProcess(0x1000, false, (uint)pid); // PROCESS_QUERY_LIMITED_INFORMATION
            if (h == IntPtr.Zero) return "";
            try { StringBuilder sb = new StringBuilder(1024); int n = sb.Capacity; return QueryFullProcessImageName(h, 0, sb, ref n) ? sb.ToString() : ""; }
            finally { CloseHandle(h); }
        }
        static int Procs()
        {
            uint fgPid = 0; bool full = false;
            IntPtr fg = GetForegroundWindow();
            if (fg != IntPtr.Zero)
            {
                GetWindowThreadProcessId(fg, out fgPid);
                RECT r; MONITORINFO mi = new MONITORINFO(); mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO));
                IntPtr mon = MonitorFromWindow(fg, 2);
                if (GetWindowRect(fg, out r) && mon != IntPtr.Zero && GetMonitorInfo(mon, ref mi))
                    full = r.Left <= mi.rcMonitor.Left && r.Top <= mi.rcMonitor.Top && r.Right >= mi.rcMonitor.Right && r.Bottom >= mi.rcMonitor.Bottom;
            }
            StringBuilder outp = new StringBuilder();
            foreach (Process p in Process.GetProcesses())
            {
                try
                {
                    string path = PathOf(p.Id); long ws = 0; string title = ""; string product = "";
                    try { ws = p.WorkingSet64; } catch { }
                    try { title = p.MainWindowTitle; } catch { }
                    if (path.Length > 0 && (title.Length > 0 || ws > 80000000 || (uint)p.Id == fgPid))
                    {
                        try { FileVersionInfo fi = FileVersionInfo.GetVersionInfo(path); product = string.IsNullOrEmpty(fi.ProductName) ? (fi.FileDescription ?? "") : fi.ProductName; } catch { }
                    }
                    bool isFg = (uint)p.Id == fgPid;
                    outp.Append(p.Id).Append('|').Append(Clean(p.ProcessName)).Append('|').Append(Clean(path)).Append('|').Append(ws).Append('|')
                        .Append(Clean(title)).Append('|').Append(Clean(product)).Append('|').Append(isFg ? 1 : 0).Append('|').Append(isFg && full ? 1 : 0).Append('\n');
                }
                catch { }
                finally { p.Dispose(); }
            }
            Stream o = Console.OpenStandardOutput(); byte[] b = Encoding.UTF8.GetBytes(outp.ToString()); o.Write(b, 0, b.Length); o.Flush();
            return 0;
        }

        static void Log(string s) { try { Console.Error.WriteLine(s); Console.Error.Flush(); } catch { } }

        [MTAThread]
        static int Main(string[] args)
        {
            try { return Run(args); }
            catch (Exception e) { Log("ERROR " + e.GetType().Name + ": " + e.Message); return 1; }
        }

        static int Run(string[] args)
        {
            if (args.Length >= 1 && args[0] == "procs") return Procs();
            if (args.Length >= 1 && args[0] == "input") return Remote.Run();
            if (args.Length < 2) { Log("ERROR usage: appaudio window <hwnd> | include <pid> | exclude <pid>"); return 2; }
            string mode = args[0].ToLowerInvariant();
            uint pid;
            int loopbackMode; // 0 = include target process tree, 1 = exclude target process tree
            if (mode == "window")
            {
                IntPtr hwnd = new IntPtr(long.Parse(args[1]));
                GetWindowThreadProcessId(hwnd, out pid);
                if (pid == 0) { Log("ERROR window not found"); return 3; }
                loopbackMode = 0;
            }
            else if (mode == "include" || mode == "exclude")
            {
                pid = uint.Parse(args[1]);
                loopbackMode = mode == "include" ? 0 : 1;
            }
            else { Log("ERROR unknown mode"); return 2; }
            Log("TARGET " + pid + " " + (loopbackMode == 0 ? "include" : "exclude"));

            // AUDIOCLIENT_ACTIVATION_PARAMS { ActivationType = PROCESS_LOOPBACK(1), TargetProcessId, ProcessLoopbackMode }
            IntPtr acParams = Marshal.AllocHGlobal(12);
            Marshal.WriteInt32(acParams, 0, 1);
            Marshal.WriteInt32(acParams, 4, unchecked((int)pid));
            Marshal.WriteInt32(acParams, 8, loopbackMode);
            // PROPVARIANT { vt = VT_BLOB(65), blob = { cbSize = 12, pBlobData = acParams } }
            int pvSize = IntPtr.Size == 8 ? 24 : 16;
            IntPtr pv = Marshal.AllocHGlobal(pvSize);
            for (int i = 0; i < pvSize; i++) Marshal.WriteByte(pv, i, 0);
            Marshal.WriteInt16(pv, 0, 65);
            Marshal.WriteInt32(pv, 8, 12);
            Marshal.WriteIntPtr(pv, IntPtr.Size == 8 ? 16 : 12, acParams);

            Completion done = new Completion();
            IActivateAudioInterfaceAsyncOperation op;
            int hr = ActivateAudioInterfaceAsync(VAD_PROCESS_LOOPBACK, typeof(IAudioClient).GUID, pv, done, out op);
            if (hr < 0) { Log("ERROR activate 0x" + hr.ToString("X8")); return 4; }
            if (!done.Done.WaitOne(5000)) { Log("ERROR activate timeout"); return 4; }
            int activateHr; object obj;
            op.GetActivateResult(out activateHr, out obj);
            if (activateHr < 0 || obj == null) { Log("ERROR activate result 0x" + activateHr.ToString("X8")); return 4; }
            IAudioClient client = (IAudioClient)obj;

            // WAVEFORMATEX: PCM 48 kHz, 16-bit stereo
            IntPtr fmt = Marshal.AllocHGlobal(18);
            Marshal.WriteInt16(fmt, 0, 1);                 // wFormatTag = WAVE_FORMAT_PCM
            Marshal.WriteInt16(fmt, 2, CHANNELS);          // nChannels
            Marshal.WriteInt32(fmt, 4, RATE);              // nSamplesPerSec
            Marshal.WriteInt32(fmt, 8, RATE * BLOCK);      // nAvgBytesPerSec
            Marshal.WriteInt16(fmt, 12, BLOCK);            // nBlockAlign
            Marshal.WriteInt16(fmt, 14, BITS);             // wBitsPerSample
            Marshal.WriteInt16(fmt, 16, 0);                // cbSize

            hr = client.Initialize(0, AUDCLNT_STREAMFLAGS_LOOPBACK | AUDCLNT_STREAMFLAGS_EVENTCALLBACK | AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM | AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY,
                200000 /* 20 ms */, 0, fmt, IntPtr.Zero);
            if (hr < 0) { Log("ERROR initialize 0x" + hr.ToString("X8")); return 5; }

            AutoResetEvent ready = new AutoResetEvent(false);
            hr = client.SetEventHandle(ready.SafeWaitHandle.DangerousGetHandle());
            if (hr < 0) { Log("ERROR event 0x" + hr.ToString("X8")); return 5; }
            object svc;
            hr = client.GetService(typeof(IAudioCaptureClient).GUID, out svc);
            if (hr < 0 || svc == null) { Log("ERROR capture service 0x" + hr.ToString("X8")); return 5; }
            IAudioCaptureClient capture = (IAudioCaptureClient)svc;

            Stream stdout = Console.OpenStandardOutput();
            bool running = true;
            // stop when the desktop app closes our stdin
            Thread watch = new Thread(delegate () { try { Stream sin = Console.OpenStandardInput(); byte[] b = new byte[64]; while (sin.Read(b, 0, b.Length) > 0) { } } catch { } running = false; ready.Set(); });
            watch.IsBackground = true; watch.Start();

            hr = client.Start();
            if (hr < 0) { Log("ERROR start 0x" + hr.ToString("X8")); return 6; }
            Log("READY " + RATE + " " + CHANNELS);

            byte[] buf = new byte[RATE * BLOCK]; // up to 1 s per packet
            while (running)
            {
                ready.WaitOne(200);
                uint next;
                while (running && capture.GetNextPacketSize(out next) >= 0 && next > 0)
                {
                    IntPtr data; uint frames, flags; ulong p1, p2;
                    if (capture.GetBuffer(out data, out frames, out flags, out p1, out p2) < 0) break;
                    int bytes = (int)frames * BLOCK;
                    if (bytes > buf.Length) buf = new byte[bytes];
                    if ((flags & AUDCLNT_BUFFERFLAGS_SILENT) != 0 || data == IntPtr.Zero) Array.Clear(buf, 0, bytes);
                    else Marshal.Copy(data, buf, 0, bytes);
                    capture.ReleaseBuffer(frames);
                    try { stdout.Write(buf, 0, bytes); stdout.Flush(); }
                    catch { running = false; }
                }
            }
            client.Stop();
            return 0;
        }
    }

    // ---- remote control: a friend watching your stream plays with your keyboard and mouse ----
    static class Remote
    {
        [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx, dy; public uint mouseData, dwFlags, time; public IntPtr extra; }
        [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort wVk, wScan; public uint dwFlags, time; public IntPtr extra; }
        [StructLayout(LayoutKind.Explicit)] struct INPUT { [FieldOffset(0)] public uint type; [FieldOffset(8)] public MOUSEINPUT mi; [FieldOffset(8)] public KEYBDINPUT ki; }
        [StructLayout(LayoutKind.Sequential)] struct RC { public int Left, Top, Right, Bottom; }
        [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, INPUT[] inputs, int size);
        [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
        [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RC r);
        [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
        [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
        [DllImport("user32.dll")] static extern IntPtr SetProcessDpiAwarenessContext(IntPtr v);
        [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out RC r, int size);
        const uint MOVE = 1, ABS = 0x8000, VDESK = 0x4000, WHEEL = 0x800, HWHEEL = 0x1000;
        static readonly uint[] DOWN = { 2, 8, 0x20, 0x80, 0x80 }, UP = { 4, 0x10, 0x40, 0x100, 0x100 };
        static readonly uint[] XDATA = { 0, 0, 0, 1, 2 };
        static int L, T, W = 1, H = 1; static IntPtr win = IntPtr.Zero;
        static readonly System.Collections.Generic.HashSet<int> heldKeys = new System.Collections.Generic.HashSet<int>();
        static readonly bool[] heldBtn = new bool[5];

        static void Send(INPUT i) { SendInput(1, new INPUT[] { i }, Marshal.SizeOf(typeof(INPUT))); }
        static void Mouse(int dx, int dy, uint data, uint flags) { INPUT i = new INPUT(); i.type = 0; i.mi.dx = dx; i.mi.dy = dy; i.mi.mouseData = data; i.mi.dwFlags = flags; Send(i); }
        static void Key(int sc, bool ext, bool down)
        {
            INPUT i = new INPUT(); i.type = 1; i.ki.wScan = (ushort)sc; i.ki.dwFlags = 8u | (ext ? 1u : 0u) | (down ? 0u : 2u); Send(i); // KEYEVENTF_SCANCODE (games want scancodes)
            int k = ext ? sc | 0x10000 : sc; if (down) heldKeys.Add(k); else heldKeys.Remove(k);
        }
        static void Btn(int b, bool down) { if (b < 0 || b > 4) return; Mouse(0, 0, XDATA[b], down ? DOWN[b] : UP[b]); heldBtn[b] = down; }
        static void ReleaseAll()
        {
            foreach (int k in new System.Collections.Generic.List<int>(heldKeys)) Key(k & 0xFFFF, (k & 0x10000) != 0, false);
            for (int b = 0; b < 5; b++) if (heldBtn[b]) Btn(b, false);
        }
        static void Area()
        {
            if (win == IntPtr.Zero) return;
            RC r; if (DwmGetWindowAttribute(win, 9, out r, 16) != 0 && !GetWindowRect(win, out r)) return; // DWMWA_EXTENDED_FRAME_BOUNDS
            L = r.Left; T = r.Top; W = Math.Max(1, r.Right - r.Left); H = Math.Max(1, r.Bottom - r.Top);
        }
        static void MoveAbs(double fx, double fy)
        {
            Area();
            fx = Math.Max(0, Math.Min(1, fx)); fy = Math.Max(0, Math.Min(1, fy));
            int x = L + (int)Math.Round(fx * (W - 1)), y = T + (int)Math.Round(fy * (H - 1));
            int vx = GetSystemMetrics(76), vy = GetSystemMetrics(77), vw = Math.Max(2, GetSystemMetrics(78)), vh = Math.Max(2, GetSystemMetrics(79));
            Mouse((int)((x - vx) * 65535L / (vw - 1)), (int)((y - vy) * 65535L / (vh - 1)), 0, MOVE | ABS | VDESK);
        }
        static double D(string s) { return double.Parse(s, System.Globalization.CultureInfo.InvariantCulture); }

        // commands, one per line:
        //   area L T W H        the shared screen in real pixels        win HWND   the shared window (tracked as it moves)
        //   a fx fy             move to a spot (0..1 across the share)    r dx dy    move by (for games with a locked mouse)
        //   b n 1|0             mouse button n (0 left 1 right 2 middle 3 back 4 forward) down/up
        //   w n / h n           wheel / sideways wheel                  k sc ext 1|0   key by scancode down/up
        //   x                   let go of everything
        public static int Run()
        {
            try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch { } // real pixels on every monitor
            Log("READY input");
            TextReader rd = Console.In; string line;
            try
            {
                while ((line = rd.ReadLine()) != null)
                {
                    string[] a = line.Trim().Split(' ');
                    try
                    {
                        switch (a[0])
                        {
                            case "area": win = IntPtr.Zero; L = int.Parse(a[1]); T = int.Parse(a[2]); W = Math.Max(1, int.Parse(a[3])); H = Math.Max(1, int.Parse(a[4])); break;
                            case "win": win = new IntPtr(long.Parse(a[1])); if (!IsWindow(win)) win = IntPtr.Zero; else { Area(); SetForegroundWindow(win); } break;
                            case "a": MoveAbs(D(a[1]), D(a[2])); break;
                            case "r": Mouse((int)Math.Max(-500, Math.Min(500, D(a[1]))), (int)Math.Max(-500, Math.Min(500, D(a[2]))), 0, MOVE); break;
                            case "b": Btn(int.Parse(a[1]), a[2] == "1"); break;
                            case "w": Mouse(0, 0, unchecked((uint)Math.Max(-1200, Math.Min(1200, int.Parse(a[1])))), WHEEL); break;
                            case "h": Mouse(0, 0, unchecked((uint)Math.Max(-1200, Math.Min(1200, int.Parse(a[1])))), HWHEEL); break;
                            case "k": { int sc = int.Parse(a[1]); bool ext = a[2] == "1"; if (sc > 0 && sc < 0x80 && !(ext && sc >= 0x5B && sc <= 0x5D)) Key(sc, ext, a[3] == "1"); break; } // never the Windows/menu keys
                            case "x": ReleaseAll(); break;
                        }
                    }
                    catch { }
                }
            }
            finally { ReleaseAll(); }
            return 0;
        }
        static void Log(string s) { try { Console.Error.WriteLine(s); Console.Error.Flush(); } catch { } }
    }
}
