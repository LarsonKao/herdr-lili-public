# Cleans the halo off character cutouts and shrinks them to 640x960: <name>/out.png -> cut/<name>.png
# plus cut/<name>-grey.png on grey, where a leftover halo is easy to see.
param([string[]]$Names, [string]$From = ".", [float]$Scale = 1)
Add-Type -ReferencedAssemblies System.Drawing.Common, System.Drawing.Primitives, System.Private.Windows.GdiPlus, System.Private.Windows.Core -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class Cut {
  public static string Run(string from, string to, string grey, float k0) {
    using var src = new Bitmap(from);
    int w = src.Width, h = src.Height;
    using var a = new Bitmap(w, h, PixelFormat.Format32bppArgb);
    using (var g = Graphics.FromImage(a)) { g.CompositingMode = CompositingMode.SourceCopy; g.DrawImage(src, new Rectangle(0, 0, w, h)); }
    var d = a.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
    var p = new byte[d.Stride * h];
    Marshal.Copy(d.Scan0, p, 0, p.Length);
    long clear = 0, part = 0, solid = 0;
    for (int i = 3; i < p.Length; i += 4) {
      int v = p[i];
      if (v < 8) clear++; else if (v < 235) part++; else solid++;
      p[i] = (byte)(v <= 150 ? 0 : v >= 235 ? 255 : (v - 150) * 255 / 85);
    }
    Marshal.Copy(p, 0, d.Scan0, p.Length);
    a.UnlockBits(d);
    using var o = new Bitmap(640, 960, PixelFormat.Format32bppArgb);
    using (var g = Graphics.FromImage(o)) { g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality; g.DrawImage(a, new RectangleF((640 - 640 * k0) / 2, 960 - 960 * k0, 640 * k0, 960 * k0)); }
    o.Save(to, ImageFormat.Png);
    using var k = new Bitmap(640, 960);
    using (var g = Graphics.FromImage(k)) { g.Clear(Color.FromArgb(0x3a, 0x3a, 0x44)); g.DrawImage(o, 0, 0, 640, 960); }
    k.Save(grey, ImageFormat.Png);
    double t = w * (double)h / 100;
    return $"{w}x{h} clear {clear / t:0}% part {part / t:0}% solid {solid / t:0}%";
  }
}
'@
New-Item -ItemType Directory -Force "$PSScriptRoot\cut" | Out-Null
foreach ($n in $Names) { "$n " + [Cut]::Run("$PSScriptRoot\$From\$n\out.png", "$PSScriptRoot\cut\$n.png", "$PSScriptRoot\cut\$n-grey.png", $Scale) }
