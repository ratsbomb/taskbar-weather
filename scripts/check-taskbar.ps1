param([Parameter(Mandatory)][string]$Executable, [Parameter(Mandatory)][string]$OutputDirectory, [switch]$RequireRunning, [switch]$CaptureMotion, [switch]$CheckFavoriteWheel, [switch]$CheckTooltip)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class MonitorWindow {
    public delegate bool Visitor(IntPtr h, IntPtr unused);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string cls, string title);
    [DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr root, Visitor callback, IntPtr unused);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder text,int len);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h,out Rect rect);
    [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr value);
    public struct Point { public int X,Y; }
    [DllImport("user32.dll")] public static extern bool GetCursorPos(out Point p);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y);
    [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(Point p);
    [DllImport("user32.dll")] public static extern bool IsChild(IntPtr parent,IntPtr h);
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags,uint dx,uint dy,uint data,UIntPtr extra);
    public struct Rect { public int Left,Top,Right,Bottom; }
    [DllImport("user32.dll")] static extern bool EnumWindows(Visitor callback,IntPtr p);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out int id);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,StringBuilder text,int len);
    public static IntPtr Tooltip(int pid) {
        IntPtr result=IntPtr.Zero;
        EnumWindows(delegate(IntPtr h, IntPtr p) {
            int id; GetWindowThreadProcessId(h,out id);
            if(id==pid && IsWindowVisible(h)){
                var cls=new StringBuilder(128);GetClassName(h,cls,128);
                if(cls.ToString()=="tooltips_class32"){result=h;return false;}
            }
            return true;
        },IntPtr.Zero);
        return result;
    }
    [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h,uint msg,IntPtr w,IntPtr l);
    [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h,uint msg,IntPtr w,IntPtr l);
    public static IntPtr Details(int pid) {
        IntPtr result=IntPtr.Zero;
        EnumWindows(delegate(IntPtr h, IntPtr p) {
            int id; GetWindowThreadProcessId(h,out id);
            if(id==pid && IsWindowVisible(h)) {
                var title=new StringBuilder(128); GetWindowText(h,title,128);
                if(title.ToString()=="Weather Monitor") {result=h;return false;}
            }
            return true;
        },IntPtr.Zero);
        return result;
    }
    public static IntPtr Widget() {
        IntPtr found=IntPtr.Zero;
        EnumChildWindows(FindWindow("Shell_TrayWnd",null), delegate(IntPtr h, IntPtr unused) {
            var title=new StringBuilder(128); GetWindowText(h,title,128);
            if(title.ToString()=="Weather Monitor Widget" && IsWindowVisible(h)) {found=h;return false;}
            return true;
        },IntPtr.Zero);
        return found;
    }
}
"@
[void][MonitorWindow]::SetThreadDpiAwarenessContext([IntPtr](-4))
$exe = (Resolve-Path -LiteralPath $Executable).Path
if (!(Get-Process -Name 'weather-monitor' -ErrorAction SilentlyContinue)) { if ($RequireRunning) { throw "Monitor exited" }; Start-Process -FilePath $exe -WindowStyle Hidden }
New-Item -Path $OutputDirectory -ItemType Directory -Force | Out-Null
function Save-Window($Handle,$Name) {
    $rect = New-Object MonitorWindow+Rect
    [void][MonitorWindow]::GetWindowRect($Handle,[ref]$rect)
    $width=$rect.Right-$rect.Left
    $height=$rect.Bottom-$rect.Top
    if ($width -le 0 -or $height -le 0) { throw "Empty window: $Name" }
    $bitmap=[Drawing.Bitmap]::new($width,$height)
    $graphics=[Drawing.Graphics]::FromImage($bitmap)
    try {
        $graphics.CopyFromScreen($rect.Left,$rect.Top,0,0,$bitmap.Size)
        $bitmap.Save((Join-Path $OutputDirectory "$Name.png"),[Drawing.Imaging.ImageFormat]::Png)
    } finally { $graphics.Dispose(); $bitmap.Dispose() }
    Write-Output "$Name rendered at ${width}x${height}"
}
$cityPattern=if($CheckFavoriteWheel -or $CheckTooltip){'.+ · .+°C'}else{'(?:방배3동|Bangbae 3-dong|方背3洞).*°C'}
$deadline=(Get-Date).AddSeconds(60)
do {
    $widget=[MonitorWindow]::Widget()
    if ($widget -ne [IntPtr]::Zero) {
        $root=[Windows.Automation.AutomationElement]::FromHandle($widget)
        $condition=[Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::ControlTypeProperty,[Windows.Automation.ControlType]::Button)
        $button=$root.FindAll([Windows.Automation.TreeScope]::Descendants,$condition) | Where-Object { $_.Current.Name -match $cityPattern } | Select-Object -First 1
        if ($button -and $button.Current.Name -match $cityPattern) { break }
    }
    Start-Sleep -Milliseconds 500
} while ((Get-Date) -lt $deadline)
if ($widget -eq [IntPtr]::Zero) { throw 'Visible taskbar descendant missing' }
$instance = Get-Process -Name 'weather-monitor' | Where-Object Path -eq $exe | Select-Object -First 1
if (!$instance) { throw 'Requested executable is not running' }
$opened=[MonitorWindow]::Details($instance.Id)
if ($opened -ne [IntPtr]::Zero) {
    [void][MonitorWindow]::PostMessage($opened,0x10,[IntPtr]::Zero,[IntPtr]::Zero)
    Start-Sleep -Milliseconds 500
}
Save-Window $widget widget
if ($CaptureMotion) {
    Add-Type -AssemblyName PresentationCore
    $encoder=[Windows.Media.Imaging.GifBitmapEncoder]::new()
    $hashes=@()
    foreach ($i in 0..15) {
        $name="motion-$i"
        Save-Window $widget $name | Out-Null
        $framePath=Join-Path $OutputDirectory "$name.png"
        $hashes+=(Get-FileHash $framePath).Hash
        $bitmap=[Windows.Media.Imaging.BitmapFrame]::Create([Uri]$framePath)
        $meta=[Windows.Media.Imaging.BitmapMetadata]::new('gif')
        $meta.SetQuery('/grctlext/Delay',[uint16]8)
        $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bitmap,$null,$meta,$null))
        Start-Sleep -Milliseconds 80
    }
    $file=[IO.File]::Create((Join-Path $OutputDirectory 'widget-motion.gif'))
    try {$encoder.Save($file)} finally {$file.Dispose()}
    Write-Output "Distinct widget frames: $(($hashes | Sort-Object -Unique).Count)"
}
if (!$button -or $button.Current.Name -notmatch $cityPattern) { throw 'Live weather button missing' }
Write-Output $button.Current.Name
$rect = New-Object MonitorWindow+Rect
[void][MonitorWindow]::GetWindowRect($widget,[ref]$rect)
$prior = New-Object MonitorWindow+Point
[void][MonitorWindow]::GetCursorPos([ref]$prior)
$point = New-Object MonitorWindow+Point
$point.X = [int](($rect.Left + $rect.Right)/2)
$point.Y = [int](($rect.Top + $rect.Bottom)/2)
$hit = [MonitorWindow]::WindowFromPoint($point)
if ($hit -ne $widget -and ![MonitorWindow]::IsChild($widget,$hit)) { throw "Ring is covered at $($point.X),$($point.Y) by HWND $hit" }
try {
    if (![MonitorWindow]::SetCursorPos($point.X,$point.Y)) { throw 'Cannot move test pointer' }
    Start-Sleep -Milliseconds 150
    if ($CheckFavoriteWheel) {
        # Start on a saved city with at least one other favorite.
        $originalCity=($button.Current.Name -split ' · ')[0]
        foreach ($delta in @(-120,120)) {
            [void][MonitorWindow]::SetCursorPos($point.X,$point.Y)
            $wheelBits=[BitConverter]::ToUInt32([BitConverter]::GetBytes([int]$delta),0)
            [MonitorWindow]::mouse_event(0x800,0,0,$wheelBits,[UIntPtr]::Zero)
            $deadline=(Get-Date).AddSeconds(15)
            do {
                Start-Sleep -Milliseconds 150
                if ([MonitorWindow]::Details($instance.Id) -ne [IntPtr]::Zero) { throw 'Wheel opened the popup' }
                $city=($button.Current.Name -split ' · ')[0]
                $changed=if($delta -lt 0){$city -ne $originalCity}else{$city -eq $originalCity}
            } while (!$changed -and (Get-Date) -lt $deadline)
            if (!$changed) { throw "Favorite wheel failed at $delta ($city)" }
            Write-Output "Wheel $delta selected $city with popup closed"
            Save-Window $widget "wheel-city-$delta"
            Start-Sleep -Milliseconds 800
        }
        Save-Window $widget wheel-last-city
        Start-Sleep -Milliseconds 900
        Save-Window $widget wheel-weather
        [void][MonitorWindow]::SetCursorPos($point.X,($rect.Top-160))
        Start-Sleep -Milliseconds 600
        Save-Window $widget hover-off
        [void][MonitorWindow]::SetCursorPos($point.X,$point.Y)
        Start-Sleep -Milliseconds 250
        Save-Window $widget hover-on
        $colors=foreach ($frame in 'hover-off','hover-on') {
            $image=[Drawing.Bitmap]::new((Join-Path $OutputDirectory "$frame.png"))
            try { $image.GetPixel(10,[int]($image.Height/2)).ToArgb() } finally { $image.Dispose() }
        }
        if($colors[0] -eq $colors[1]) {throw 'Widget background did not change on hover'}
            }
    if ($CheckTooltip) {
        [void][MonitorWindow]::SetCursorPos($point.X,($rect.Top-160))
        Start-Sleep -Milliseconds 400
        [void][MonitorWindow]::SetCursorPos($point.X,$point.Y)
        $deadline=(Get-Date).AddSeconds(5)
        do {
            $tip=[MonitorWindow]::Tooltip($instance.Id)
            if($tip -ne [IntPtr]::Zero){break}
            Start-Sleep -Milliseconds 50
        } while((Get-Date) -lt $deadline)
        if($tip -eq [IntPtr]::Zero){throw 'Hover tooltip missing'}
        $tipRect=New-Object MonitorWindow+Rect
        [void][MonitorWindow]::GetWindowRect($tip,[ref]$tipRect)
        if($tipRect.Bottom -gt $rect.Top){throw 'Tooltip overlaps taskbar widget'}
        if(($tipRect.Bottom-$tipRect.Top) -lt 45){throw 'Expected multiline tooltip height'}
        Start-Sleep -Milliseconds 300
        $bg=[MonitorWindow]::SendMessage($tip,0x416,0,0).ToInt32()
        $fg=[MonitorWindow]::SendMessage($tip,0x417,0,0).ToInt32()
        Write-Output ('Tooltip background #{0:X6}, text #{1:X6}' -f $bg,$fg)
        Save-Window $tip tooltip
        Write-Output "Tooltip bottom $($tipRect.Bottom) above widget top $($rect.Top)"
    }
    [void][MonitorWindow]::SetCursorPos($point.X,$point.Y)
    [MonitorWindow]::mouse_event(2,0,0,0,[UIntPtr]::Zero)
    Start-Sleep -Milliseconds 100
    [MonitorWindow]::mouse_event(4,0,0,0,[UIntPtr]::Zero)
    Start-Sleep -Milliseconds 500
} finally { [void][MonitorWindow]::SetCursorPos($prior.X,$prior.Y) }
$deadline=(Get-Date).AddSeconds(10)
do {
    $popup=[MonitorWindow]::Details($instance.Id)
    if ($popup -ne [IntPtr]::Zero) { break }
    Start-Sleep -Milliseconds 100
} while ((Get-Date) -lt $deadline)
Start-Sleep -Milliseconds 400
if ($popup -eq [IntPtr]::Zero -or ![MonitorWindow]::IsWindowVisible($popup)) { throw 'Details popup missing' }
Save-Window $popup details


