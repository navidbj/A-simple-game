$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$distDir = Join-Path $root 'dist'
$outDir = Join-Path $root 'release'
$exePath = Join-Path $outDir 'Fath-e-Ghalamro.exe'
$zipPath = Join-Path $PSScriptRoot 'dist.zip'
$icoPath = Join-Path $PSScriptRoot 'app.ico'
$srcPath = Join-Path $PSScriptRoot 'launcher.cs'
$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'

if (-not (Test-Path $distDir)) {
  throw "dist directory not found at $distDir. Run 'npm run build' first."
}
if (-not (Test-Path $csc)) {
  throw "C# compiler not found at $csc."
}

New-Item -ItemType Directory -Force -Path $outDir | Out-Null

# 1. Generate crisp 32x32 32-bit RGBA ICO matching the golden pixel castle favicon (#0d1420 + #f3bd59)
Add-Type -AssemblyName System.Drawing
$size = 32
$bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
$bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 13, 20, 32))
$goldBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 243, 189, 89))
$borderBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 254, 240, 138))

$g.FillRectangle($bgBrush, 2, 2, 28, 28)
$g.FillRectangle($goldBrush, 6, 12, 4, 14)
$g.FillRectangle($goldBrush, 10, 16, 4, 10)
$g.FillRectangle($goldBrush, 14, 10, 4, 16)
$g.FillRectangle($goldBrush, 18, 16, 4, 10)
$g.FillRectangle($goldBrush, 22, 12, 4, 14)
$g.FillRectangle($borderBrush, 14, 10, 4, 2)
$g.Dispose()
$bgBrush.Dispose()
$goldBrush.Dispose()
$borderBrush.Dispose()

# Write standard 32-bit DIB ICO (accepted natively by csc.exe /win32icon)
$pixelBytes = New-Object byte[] ($size * $size * 4)
$idx = 0
for ($y = $size - 1; $y -ge 0; $y--) {
  for ($x = 0; $x -lt $size; $x++) {
    $c = $bmp.GetPixel($x, $y)
    $pixelBytes[$idx++] = $c.B
    $pixelBytes[$idx++] = $c.G
    $pixelBytes[$idx++] = $c.R
    $pixelBytes[$idx++] = $c.A
  }
}
$bmp.Dispose()

$andMaskBytes = New-Object byte[] (($size * $size) / 8)
$dibSize = 40 + $pixelBytes.Length + $andMaskBytes.Length
$ms = New-Object System.IO.MemoryStream
$bw = New-Object System.IO.BinaryWriter($ms)
# ICONDIR
$bw.Write([uint16]0)
$bw.Write([uint16]1)
$bw.Write([uint16]1)
# ICONDIRENTRY
$bw.Write([byte]$size)
$bw.Write([byte]$size)
$bw.Write([byte]0)
$bw.Write([byte]0)
$bw.Write([uint16]1)
$bw.Write([uint16]32)
$bw.Write([uint32]$dibSize)
$bw.Write([uint32]22)
# BITMAPINFOHEADER
$bw.Write([uint32]40)
$bw.Write([int32]$size)
$bw.Write([int32]($size * 2))
$bw.Write([uint16]1)
$bw.Write([uint16]32)
$bw.Write([uint32]0)
$bw.Write([uint32]$pixelBytes.Length)
$bw.Write([int32]0)
$bw.Write([int32]0)
$bw.Write([uint32]0)
$bw.Write([uint32]0)
$bw.Write($pixelBytes)
$bw.Write($andMaskBytes)
$bw.Flush()
[System.IO.File]::WriteAllBytes($icoPath, $ms.ToArray())
$bw.Dispose()
$ms.Dispose()

# 2. Package dist/ into scripts/dist.zip
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($distDir, $zipPath, [System.IO.Compression.CompressionLevel]::Optimal, $false)

# 3. Compile standalone WinExe embedding dist.zip
$fw = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319'
& $csc `
  /nologo `
  /optimize+ `
  /target:winexe `
  "/out:$exePath" `
  "/win32icon:$icoPath" `
  "/resource:$zipPath,dist.zip" `
  "/r:$fw\System.IO.Compression.dll" `
  "/r:$fw\System.IO.Compression.FileSystem.dll" `
  "/r:$fw\System.Windows.Forms.dll" `
  "/r:$fw\System.Drawing.dll" `
  $srcPath

if ($LASTEXITCODE -ne 0) {
  throw "csc.exe failed with exit code $LASTEXITCODE"
}

Remove-Item $zipPath -Force -ErrorAction SilentlyContinue
$info = Get-Item $exePath
Write-Host ("Built {0} ({1:N0} KB)" -f $info.FullName, ($info.Length / 1024))
