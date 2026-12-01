// Generates Windows icon.ico (standard 32-bit BGRA DIB for <=128 + PNG for 256), icon.png,
// and renderer evori-logo.png directly from build/evori-logo-source.jpg.
// Extracts ONLY the white rounded keyboard keycap + black "S" onto a 100% transparent RGBA background.
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const sourceJpg = path.join(__dirname, 'evori-logo-source.jpg');
const outIconPng = path.join(__dirname, 'icon.png');
const outIconIco = path.join(__dirname, 'icon.ico');
const outUiLogoPng = path.join(rootDir, 'src', 'renderer', 'assets', 'evori-logo.png');

if (!fs.existsSync(sourceJpg)) {
  throw new Error(`Missing source logo: ${sourceJpg}`);
}

fs.mkdirSync(path.dirname(outUiLogoPng), { recursive: true });
const tmpDir = path.join(__dirname, '_tmp_icons');
fs.mkdirSync(tmpDir, { recursive: true });

const psScript = `
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Bitmap]::FromFile('${sourceJpg.replace(/'/g, "''")}')
$w = $src.Width
$h = $src.Height

# 1. Flood-fill from outer border through dark background pixels (never enters the internal black "S")
$visited = New-Object 'bool[]' ($w * $h)
$isBg = New-Object 'bool[]' ($w * $h)
$qx = New-Object System.Collections.Generic.Queue[int]
$qy = New-Object System.Collections.Generic.Queue[int]

function Try-Enqueue([int]$x, [int]$y) {
  if ($x -lt 0 -or $x -ge $w -or $y -lt 0 -or $y -ge $h) { return }
  $idx = $y * $w + $x
  if ($visited[$idx]) { return }
  $visited[$idx] = $true
  $p = $src.GetPixel($x, $y)
  $lum = [Math]::Max($p.R, [Math]::Max($p.G, $p.B))
  if ($lum -le 52) {
    $isBg[$idx] = $true
    $qx.Enqueue($x)
    $qy.Enqueue($y)
  }
}

for ($x = 0; $x -lt $w; $x++) {
  Try-Enqueue $x 0
  Try-Enqueue $x ($h - 1)
}
for ($y = 0; $y -lt $h; $y++) {
  Try-Enqueue 0 $y
  Try-Enqueue ($w - 1) $y
}

while ($qx.Count -gt 0) {
  $cx = $qx.Dequeue()
  $cy = $qy.Dequeue()
  Try-Enqueue ($cx + 1) $cy
  Try-Enqueue ($cx - 1) $cy
  Try-Enqueue $cx ($cy + 1)
  Try-Enqueue $cx ($cy - 1)
}

# 2. Compute tight bounding box of the keycap (non-background pixels)
$minX = $w; $minY = $h; $maxX = 0; $maxY = 0
for ($y = 0; $y -lt $h; $y++) {
  for ($x = 0; $x -lt $w; $x++) {
    if (-not $isBg[$y * $w + $x]) {
      if ($x -lt $minX) { $minX = $x }
      if ($y -lt $minY) { $minY = $y }
      if ($x -gt $maxX) { $maxX = $x }
      if ($y -gt $maxY) { $maxY = $y }
    }
  }
}

# 3. Build an exact RGBA cutout bitmap with anti-aliased, de-fringed outer edge
$cw = $maxX - $minX + 1
$ch = $maxY - $minY + 1
$cutout = New-Object System.Drawing.Bitmap($cw, $ch, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)

for ($y = 0; $y -lt $ch; $y++) {
  $sy = $minY + $y
  for ($x = 0; $x -lt $cw; $x++) {
    $sx = $minX + $x
    $idx = $sy * $w + $sx
    if ($isBg[$idx]) {
      $cutout.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, 0, 0, 0))
      continue
    }

    $touchesBg = $false
    for ($dy = -1; $dy -le 1; $dy++) {
      for ($dx = -1; $dx -le 1; $dx++) {
        $nx = $sx + $dx; $ny = $sy + $dy
        if ($nx -ge 0 -and $nx -lt $w -and $ny -ge 0 -and $ny -lt $h) {
          if ($isBg[$ny * $w + $nx]) { $touchesBg = $true; break }
        }
      }
      if ($touchesBg) { break }
    }

    $p = $src.GetPixel($sx, $sy)
    if ($touchesBg) {
      $sumL = 0.0; $cnt = 0
      for ($dy = -2; $dy -le 2; $dy++) {
        for ($dx = -2; $dx -le 2; $dx++) {
          $nx = $sx + $dx; $ny = $sy + $dy
          if ($nx -ge 0 -and $nx -lt $w -and $ny -ge 0 -and $ny -lt $h) {
            if (-not $isBg[$ny * $w + $nx]) {
              $np = $src.GetPixel($nx, $ny)
              $nl = ($np.R + $np.G + $np.B) / 3.0
              if ($nl -gt 120) { $sumL += $nl; $cnt++ }
            }
          }
        }
      }
      $refL = if ($cnt -gt 0) { $sumL / $cnt } else { 220.0 }
      $obsL = ($p.R + $p.G + $p.B) / 3.0
      $alphaF = [Math]::Min(1.0, [Math]::Max(0.0, $obsL / [Math]::Max(80.0, $refL)))
      $a = [int][Math]::Round($alphaF * 255.0)
      if ($a -lt 16) {
        $cutout.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, 0, 0, 0))
      } else {
        $r = [int][Math]::Min(255, [Math]::Round($p.R / $alphaF))
        $g = [int][Math]::Min(255, [Math]::Round($p.G / $alphaF))
        $b = [int][Math]::Min(255, [Math]::Round($p.B / $alphaF))
        $cutout.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($a, $r, $g, $b))
      }
    } else {
      $cutout.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(255, $p.R, $p.G, $p.B))
    }
  }
}

# 4. Render crisp tightly cropped transparent square bitmaps & export top-down BGRA + PNG
function Render-TransparentIcon([int]$size, [float]$padFraction, [string]$outPng, [string]$outRawBgra) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

  $avail = $size * (1.0 - 2.0 * $padFraction)
  $scale = [Math]::Min($avail / $cw, $avail / $ch)
  $dw = $cw * $scale
  $dh = $ch * $scale
  $dx = ($size - $dw) / 2.0
  $dy = ($size - $dh) / 2.0

  $destRect = New-Object System.Drawing.RectangleF($dx, $dy, $dw, $dh)
  $srcRect = New-Object System.Drawing.RectangleF(0, 0, $cw, $ch)
  $g.DrawImage($cutout, $destRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose()

  if ($outPng) {
    $bmp.Save($outPng, [System.Drawing.Imaging.ImageFormat]::Png)
  }
  if ($outRawBgra) {
    $raw = New-Object 'byte[]' ($size * $size * 4)
    $rect = New-Object System.Drawing.Rectangle(0, 0, $size, $size)
    $data = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $raw, 0, $raw.Length)
    $bmp.UnlockBits($data)
    [System.IO.File]::WriteAllBytes($outRawBgra, $raw)
  }
  $bmp.Dispose()
}

foreach ($sz in @(16, 24, 32, 48, 64, 128, 256)) {
  $pad = if ($sz -le 48) { 0.015 } else { 0.03 }
  $png = Join-Path '${tmpDir.replace(/'/g, "''")}' "icon_$sz.png"
  $raw = if ($sz -lt 256) { Join-Path '${tmpDir.replace(/'/g, "''")}' "icon_$sz.bgra" } else { '' }
  Render-TransparentIcon $sz $pad $png $raw
}

Render-TransparentIcon 256 0.02 '${outUiLogoPng.replace(/'/g, "''")}' ''

$cutout.Dispose()
$src.Dispose()
`;

const psFile = path.join(tmpDir, 'render.ps1');
fs.writeFileSync(psFile, psScript, 'utf8');
execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', psFile], {
  stdio: 'inherit',
});

// Build a standard 32-bit BGRA DIB + 1-bit AND mask ICO entry for sizes < 256
function buildDibEntry(size, topDownBgra) {
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0); // biSize
  header.writeInt32LE(size, 4); // biWidth
  header.writeInt32LE(size * 2, 8); // biHeight (XOR + AND)
  header.writeUInt16LE(1, 12); // biPlanes
  header.writeUInt16LE(32, 14); // biBitCount
  header.writeUInt32LE(0, 16); // biCompression = BI_RGB
  header.writeUInt32LE(size * size * 4, 20); // biSizeImage

  // Flip top-down BGRA to bottom-up BGRA
  const xorMask = Buffer.alloc(size * size * 4);
  const stride = size * 4;
  for (let y = 0; y < size; y++) {
    const srcOff = y * stride;
    const dstOff = (size - 1 - y) * stride;
    topDownBgra.copy(xorMask, dstOff, srcOff, srcOff + stride);
  }

  // 1-bit AND mask, rows padded to 32-bit (4-byte) boundary, bottom-up
  const andRowBytes = Math.ceil(size / 32) * 4;
  const andMask = Buffer.alloc(andRowBytes * size);
  for (let y = 0; y < size; y++) {
    const srcRow = (size - 1 - y) * stride;
    const dstRow = y * andRowBytes;
    for (let x = 0; x < size; x++) {
      const alpha = topDownBgra[srcRow + x * 4 + 3];
      if (alpha < 16) {
        andMask[dstRow + (x >> 3)] |= 0x80 >> (x & 7);
      }
    }
  }

  return Buffer.concat([header, xorMask, andMask]);
}

function buildIco(entries) {
  const count = entries.length;
  const headerSize = 6 + count * 16;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);

  let offset = headerSize;
  const chunks = [header];
  for (let i = 0; i < count; i++) {
    const { size, buf } = entries[i];
    const p = 6 + i * 16;
    header.writeUInt8(size >= 256 ? 0 : size, p);
    header.writeUInt8(size >= 256 ? 0 : size, p + 1);
    header.writeUInt8(0, p + 2);
    header.writeUInt8(0, p + 3);
    header.writeUInt16LE(1, p + 4);
    header.writeUInt16LE(32, p + 6);
    header.writeUInt32LE(buf.length, p + 8);
    header.writeUInt32LE(offset, p + 12);
    offset += buf.length;
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

const sizes = [16, 24, 32, 48, 64, 128, 256];
const entries = sizes.map((size) => {
  if (size === 256) {
    return { size, buf: fs.readFileSync(path.join(tmpDir, 'icon_256.png')) };
  }
  const raw = fs.readFileSync(path.join(tmpDir, `icon_${size}.bgra`));
  return { size, buf: buildDibEntry(size, raw) };
});

fs.copyFileSync(path.join(tmpDir, 'icon_256.png'), outIconPng);
fs.writeFileSync(outIconIco, buildIco(entries));
fs.rmSync(tmpDir, { recursive: true, force: true });
console.log('Generated standard 32-bit BGRA transparent icon.ico, icon.png, and evori-logo.png');
