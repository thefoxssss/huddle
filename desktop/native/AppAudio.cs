// Huddle app-audio helper (Windows 10 2004+ / Windows 11).
// Captures sound for screen sharing using Windows' per-process loopback:
//   appaudio.exe window <hwnd>    -> only the audio of the app that owns that window (and its child processes)
//   appaudio.exe include <pid>    -> only the audio of that process tree
//   appaudio.exe exclude <pid>    -> all PC audio EXCEPT that process tree (old way; leaks if an audio router re-plays Huddle)
//   appaudio.exe mix <pid>        -> every app that's playing sound, each captured on its own and mixed, skipping that
//                                    process tree and audio routers (Sonar, Voicemeeter, Wave Link, Nahimic, ...).
//                                    Prints "SOURCES a,b" / "SKIPPED x,y" on stderr when the list changes.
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
using System.Collections.Generic;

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

        // Opens a process-loopback capture client (mode 0 = that process tree only, 1 = everything except it).
        public static IAudioClient OpenLoopback(uint pid, int loopbackMode, out IAudioCaptureClient capture, out AutoResetEvent ready, out string err)
        {
            capture = null; ready = null; err = null;
            IntPtr acParams = Marshal.AllocHGlobal(12);
            Marshal.WriteInt32(acParams, 0, 1); Marshal.WriteInt32(acParams, 4, unchecked((int)pid)); Marshal.WriteInt32(acParams, 8, loopbackMode);
            int pvSize = IntPtr.Size == 8 ? 24 : 16;
            IntPtr pv = Marshal.AllocHGlobal(pvSize);
            for (int i = 0; i < pvSize; i++) Marshal.WriteByte(pv, i, 0);
            Marshal.WriteInt16(pv, 0, 65); Marshal.WriteInt32(pv, 8, 12); Marshal.WriteIntPtr(pv, IntPtr.Size == 8 ? 16 : 12, acParams);
            Completion done = new Completion(); IActivateAudioInterfaceAsyncOperation op;
            int hr = ActivateAudioInterfaceAsync(VAD_PROCESS_LOOPBACK, typeof(IAudioClient).GUID, pv, done, out op);
            if (hr < 0) { err = "activate 0x" + hr.ToString("X8"); return null; }
            if (!done.Done.WaitOne(5000)) { err = "activate timeout"; return null; }
            int activateHr; object obj; op.GetActivateResult(out activateHr, out obj);
            if (activateHr < 0 || obj == null) { err = "activate result 0x" + activateHr.ToString("X8"); return null; }
            IAudioClient client = (IAudioClient)obj;
            IntPtr fmt = Marshal.AllocHGlobal(18);
            Marshal.WriteInt16(fmt, 0, 1); Marshal.WriteInt16(fmt, 2, CHANNELS); Marshal.WriteInt32(fmt, 4, RATE); Marshal.WriteInt32(fmt, 8, RATE * BLOCK);
            Marshal.WriteInt16(fmt, 12, BLOCK); Marshal.WriteInt16(fmt, 14, BITS); Marshal.WriteInt16(fmt, 16, 0);
            hr = client.Initialize(0, AUDCLNT_STREAMFLAGS_LOOPBACK | AUDCLNT_STREAMFLAGS_EVENTCALLBACK | AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM | AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY, 200000, 0, fmt, IntPtr.Zero);
            if (hr < 0) { err = "initialize 0x" + hr.ToString("X8"); return null; }
            ready = new AutoResetEvent(false);
            hr = client.SetEventHandle(ready.SafeWaitHandle.DangerousGetHandle());
            if (hr < 0) { err = "event 0x" + hr.ToString("X8"); return null; }
            object svc; hr = client.GetService(typeof(IAudioCaptureClient).GUID, out svc);
            if (hr < 0 || svc == null) { err = "capture service 0x" + hr.ToString("X8"); return null; }
            capture = (IAudioCaptureClient)svc;
            hr = client.Start();
            if (hr < 0) { err = "start 0x" + hr.ToString("X8"); return null; }
            return client;
        }
        public const int MIX_RATE = RATE, MIX_BLOCK = BLOCK;
        public const uint SILENT = AUDCLNT_BUFFERFLAGS_SILENT;
        public static void Say(string s) { Log(s); }
        public static string ExeOf(int pid) { string p = PathOf(pid); return p.Length == 0 ? "" : System.IO.Path.GetFileNameWithoutExtension(p); }
        public static string NiceName(int pid)
        {
            string path = PathOf(pid); if (path.Length == 0) return "pid " + pid;
            try { FileVersionInfo fi = FileVersionInfo.GetVersionInfo(path); string n = !string.IsNullOrEmpty(fi.FileDescription) ? fi.FileDescription : fi.ProductName; if (!string.IsNullOrEmpty(n)) return Clean(n).Replace(",", " "); } catch { }
            return System.IO.Path.GetFileNameWithoutExtension(path).Replace(",", " ");
        }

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
            if (args.Length >= 2 && args[0] == "mix") return Mixer.Run(uint.Parse(args[1]));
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

    // ---- audio sessions (which apps are playing sound, on every output device) ----
    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorCo { }
    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDeviceEnumerator
    {
        [PreserveSig] int EnumAudioEndpoints(int dataFlow, int stateMask, out IMMDeviceCollection devices);
        [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice device);
    }
    [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDeviceCollection
    {
        [PreserveSig] int GetCount(out uint count);
        [PreserveSig] int Item(uint index, out IMMDevice device);
    }
    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDevice
    {
        [PreserveSig] int Activate([MarshalAs(UnmanagedType.LPStruct)] Guid iid, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
    }
    [ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioSessionManager2
    {
        [PreserveSig] int GetAudioSessionControl(IntPtr guid, int flags, out IntPtr ctl);
        [PreserveSig] int GetSimpleAudioVolume(IntPtr guid, int flags, out IntPtr vol);
        [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator e);
    }
    [ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioSessionEnumerator
    {
        [PreserveSig] int GetCount(out int count);
        [PreserveSig] int GetSession(int index, [MarshalAs(UnmanagedType.IUnknown)] out object session);
    }
    [ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioSessionControl2
    {
        [PreserveSig] int GetState(out int state);
        [PreserveSig] int GetDisplayName(out IntPtr name);
        [PreserveSig] int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string v, IntPtr ctx);
        [PreserveSig] int GetIconPath(out IntPtr path);
        [PreserveSig] int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string v, IntPtr ctx);
        [PreserveSig] int GetGroupingParam(out Guid g);
        [PreserveSig] int SetGroupingParam(IntPtr g, IntPtr ctx);
        [PreserveSig] int RegisterAudioSessionNotification(IntPtr n);
        [PreserveSig] int UnregisterAudioSessionNotification(IntPtr n);
        [PreserveSig] int GetSessionIdentifier(out IntPtr id);
        [PreserveSig] int GetSessionInstanceIdentifier(out IntPtr id);
        [PreserveSig] int GetProcessId(out uint pid);
        [PreserveSig] int IsSystemSoundsSession();
    }

    static class Mixer
    {
        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        struct PROCESSENTRY32W { public uint dwSize, cntUsage, th32ProcessID; public IntPtr th32DefaultHeapID; public uint th32ModuleID, cntThreads, th32ParentProcessID; public int pcPriClassBase; public uint dwFlags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string szExeFile; }
        [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr CreateToolhelp32Snapshot(uint flags, uint pid);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool Process32FirstW(IntPtr h, ref PROCESSENTRY32W e);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool Process32NextW(IntPtr h, ref PROCESSENTRY32W e);
        [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
        [DllImport("winmm.dll")] static extern uint timeBeginPeriod(uint ms);

        // Apps that take other apps' sound (including Huddle's) and play it again: never capture these, or friends hear themselves.
        static readonly string[] ROUTERS = { "huddle", "audiodg", "svchost", "steelseriessonar", "steelseriesgg", "steelseriesengine", "steelseriesprism", "sonar",
            "voicemeeter", "voicemeeterpro", "voicemeeter8", "voicemeeter8x64", "voicemeeterpro_x64", "voicemeeter_x64", "vbvoicemeeter", "wavelink", "wave link", "elgatowavelink", "elgato wave link",
            "nahimicsvc32", "nahimicsvc64", "nahimic3", "nahimicservice", "nahimic", "sonicstudio3", "sonicstudio", "a-volute.nh3", "rzsurroundvadstreamingservice", "razer synapse service", "razersynapse",
            "thxaudio", "thx spatial audio", "fxsound", "boom3d", "audiorelay", "voicemod", "voicemoddesktop", "nvidia broadcast", "nvbroadcast", "rtxvoice", "krisp", "obs64", "obs32", "obs", "streamlabs obs",
            "xsplit.core", "soundpad", "audiorouter", "audio router", "cheapaudio", "virtualaudiocable", "vbcable", "peace", "equalizerapo", "dolbyaccess", "discord" };
        static bool IsRouter(string exe)
        {
            string e = (exe ?? "").ToLowerInvariant();
            foreach (string r in ROUTERS) if (e == r) return true;
            return e.StartsWith("voicemeeter") || e.StartsWith("nahimic") || e.Contains("sonar") || e.Contains("wavelink") || e.Contains("broadcast") && e.Contains("nvidia");
        }

        class Src
        {
            public uint Pid; public string Name; public IAudioClient Client; public IAudioCaptureClient Cap; public AutoResetEvent Ev;
            public short[] Ring = new short[Program.MIX_RATE * 2]; // 1 s stereo
            public int W, R, Have; public bool Primed, Dead; public readonly object Lk = new object();
            public void Push(short[] d, int n)
            {
                lock (Lk)
                {
                    for (int i = 0; i < n; i++) { Ring[W] = d[i]; W = (W + 1) % Ring.Length; }
                    Have = Math.Min(Ring.Length, Have + n);
                    int cap = Program.MIX_RATE * 2 / 5; // keep latency under 200 ms
                    if (Have > cap) { int drop = (Have - Program.MIX_RATE * 2 / 25) & ~1; R = (R + drop) % Ring.Length; Have -= drop; }
                    W = (R + Have) % Ring.Length;
                    if (Have >= 960 * 2) Primed = true;
                }
            }
        }

        static Dictionary<uint, uint> Parents()
        {
            Dictionary<uint, uint> m = new Dictionary<uint, uint>();
            IntPtr h = CreateToolhelp32Snapshot(2, 0); if (h == IntPtr.Zero || h == new IntPtr(-1)) return m;
            try { PROCESSENTRY32W e = new PROCESSENTRY32W(); e.dwSize = (uint)Marshal.SizeOf(typeof(PROCESSENTRY32W)); if (Process32FirstW(h, ref e)) do { m[e.th32ProcessID] = e.th32ParentProcessID; } while (Process32NextW(h, ref e)); }
            finally { CloseHandle(h); }
            return m;
        }
        static bool InTree(uint pid, uint root, Dictionary<uint, uint> parents)
        {
            for (int i = 0; i < 40 && pid != 0; i++) { if (pid == root) return true; uint pp; if (!parents.TryGetValue(pid, out pp) || pp == pid) return false; pid = pp; }
            return false;
        }
        // pids with a running (active) sound session on any output device
        static List<uint> PlayingPids()
        {
            List<uint> outp = new List<uint>();
            try
            {
                IMMDeviceEnumerator en = (IMMDeviceEnumerator)new MMDeviceEnumeratorCo();
                IMMDeviceCollection col; if (en.EnumAudioEndpoints(0 /* render */, 1 /* active */, out col) < 0 || col == null) return outp;
                uint n; col.GetCount(out n);
                for (uint i = 0; i < n; i++)
                {
                    IMMDevice dev; if (col.Item(i, out dev) < 0 || dev == null) continue;
                    object o; if (dev.Activate(typeof(IAudioSessionManager2).GUID, 23, IntPtr.Zero, out o) < 0 || o == null) continue;
                    IAudioSessionEnumerator se; if (((IAudioSessionManager2)o).GetSessionEnumerator(out se) < 0 || se == null) continue;
                    int c; se.GetCount(out c);
                    for (int k = 0; k < c; k++)
                    {
                        object so; if (se.GetSession(k, out so) < 0 || so == null) continue;
                        IAudioSessionControl2 sc = so as IAudioSessionControl2; if (sc == null) continue;
                        int st; uint pid;
                        if (sc.GetState(out st) < 0 || st != 1) continue; // 1 = active
                        if (sc.IsSystemSoundsSession() == 0) continue;     // S_OK = Windows' ding sounds
                        if (sc.GetProcessId(out pid) < 0 || pid == 0) continue;
                        if (!outp.Contains(pid)) outp.Add(pid);
                    }
                }
            }
            catch (Exception e) { Program.Say("WARN sessions " + e.Message); }
            return outp;
        }

        static void Reader(Src s)
        {
            short[] tmp = new short[Program.MIX_RATE * 2];
            try
            {
                while (!s.Dead)
                {
                    s.Ev.WaitOne(200);
                    uint next;
                    while (!s.Dead && s.Cap.GetNextPacketSize(out next) >= 0 && next > 0)
                    {
                        IntPtr data; uint frames, flags; ulong p1, p2;
                        if (s.Cap.GetBuffer(out data, out frames, out flags, out p1, out p2) < 0) { s.Dead = true; break; }
                        int n = (int)Math.Min(frames * 2, (uint)tmp.Length);
                        if ((flags & Program.SILENT) != 0 || data == IntPtr.Zero) Array.Clear(tmp, 0, n); else Marshal.Copy(data, tmp, 0, n);
                        s.Cap.ReleaseBuffer(frames);
                        s.Push(tmp, n);
                    }
                }
            }
            catch { s.Dead = true; }
            try { s.Client.Stop(); } catch { }
        }

        public static int Run(uint huddlePid)
        {
            try { timeBeginPeriod(1); } catch { }
            Dictionary<uint, Src> srcs = new Dictionary<uint, Src>();
            List<string> skipped = new List<string>();
            bool running = true;
            Thread watch = new Thread(delegate () { try { Stream sin = Console.OpenStandardInput(); byte[] b = new byte[64]; while (sin.Read(b, 0, b.Length) > 0) { } } catch { } running = false; });
            watch.IsBackground = true; watch.Start();
            // make sure the API works at all before saying READY
            { IAudioCaptureClient c0; AutoResetEvent e0; string err0; IAudioClient t = Program.OpenLoopback(huddlePid, 0, out c0, out e0, out err0); if (t == null) { Program.Say("ERROR " + err0); return 4; } try { t.Stop(); } catch { } }
            Program.Say("TARGET " + huddlePid + " mix");
            Program.Say("READY " + Program.MIX_RATE + " 2");
            string lastList = null;
            Stream stdout = Console.OpenStandardOutput();
            Stopwatch clock = Stopwatch.StartNew(); long sent = 0; long nextScan = 0;
            byte[] outb = new byte[960 * 2]; int[] acc = new int[960];
            while (running)
            {
                long ms = clock.ElapsedMilliseconds;
                if (ms >= nextScan)
                {
                    nextScan = ms + 1500;
                    Dictionary<uint, uint> parents = Parents(); skipped.Clear();
                    List<uint> playing = PlayingPids();
                    foreach (uint pid in playing)
                    {
                        if (srcs.ContainsKey(pid)) continue;
                        string exe = Program.ExeOf((int)pid);
                        // Capturing an app also captures everything it launched, so never take:
                        //  - Huddle or anything inside it, an audio router, or an app that Huddle was launched from (Explorer, Steam...)
                        bool bad = InTree(pid, huddlePid, parents) || IsRouter(exe) || InTree(huddlePid, pid, parents);
                        //  - an app that launched another app we're taking (the game under Steam is enough; no double sound)
                        if (!bad) foreach (uint o in playing) if (o != pid && InTree(o, pid, parents)) { bad = !InTree(o, huddlePid, parents) && !IsRouter(Program.ExeOf((int)o)) ? true : bad; }
                        if (!bad) foreach (uint o in srcs.Keys) if (InTree(o, pid, parents) || InTree(pid, o, parents)) { bad = true; break; }
                        if (bad) { if (InTree(pid, huddlePid, parents) || IsRouter(exe) || InTree(huddlePid, pid, parents)) { string nm = Program.NiceName((int)pid); if (!skipped.Contains(nm)) skipped.Add(nm); } continue; }
                        IAudioCaptureClient cap; AutoResetEvent ev; string err;
                        IAudioClient cl = Program.OpenLoopback(pid, 0, out cap, out ev, out err);
                        if (cl == null) { Program.Say("WARN " + exe + " " + err); continue; }
                        Src s = new Src(); s.Pid = pid; s.Name = Program.NiceName((int)pid); s.Client = cl; s.Cap = cap; s.Ev = ev;
                        srcs[pid] = s; Thread t = new Thread(delegate () { Reader(s); }); t.IsBackground = true; t.Start();
                    }
                    List<uint> gone = new List<uint>();
                    foreach (KeyValuePair<uint, Src> kv in srcs) { if (kv.Value.Dead || !parents.ContainsKey(kv.Key)) { kv.Value.Dead = true; gone.Add(kv.Key); } }
                    foreach (uint g in gone) srcs.Remove(g);
                    List<string> names = new List<string>(); foreach (Src s in srcs.Values) if (!names.Contains(s.Name)) names.Add(s.Name);
                    string list = "SOURCES " + string.Join(",", names.ToArray()) + "|SKIPPED " + string.Join(",", skipped.ToArray());
                    if (list != lastList) { lastList = list; Program.Say(list); }
                }
                // one 10 ms block (480 frames, stereo) per tick, on a steady clock
                long due = clock.ElapsedMilliseconds / 10;
                if (due - sent > 20) sent = due - 1; // fell far behind (PC asleep?): skip ahead
                if (sent >= due) { Thread.Sleep(2); continue; }
                Array.Clear(acc, 0, 960);
                foreach (Src s in srcs.Values)
                {
                    lock (s.Lk)
                    {
                        if (!s.Primed) continue;
                        int n = Math.Min(960, s.Have);
                        for (int i = 0; i < n; i++) { acc[i] += s.Ring[s.R]; s.R = (s.R + 1) % s.Ring.Length; }
                        s.Have -= n; if (s.Have == 0 && n < 960) s.Primed = false;
                    }
                }
                for (int i = 0; i < 960; i++) { int v = acc[i]; if (v > 32767) v = 32767; else if (v < -32768) v = -32768; outb[i * 2] = (byte)(v & 0xFF); outb[i * 2 + 1] = (byte)((v >> 8) & 0xFF); }
                try { stdout.Write(outb, 0, outb.Length); stdout.Flush(); } catch { running = false; }
                sent++;
            }
            foreach (Src s in srcs.Values) s.Dead = true;
            return 0;
        }
    }
}
