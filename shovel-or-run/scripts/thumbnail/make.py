"""Render thumbnail.html to public/thumbnail.jpg (exactly 512x512). Needs Chrome + Pillow."""
import subprocess, tempfile
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "public" / "thumbnail.jpg"
CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe"

with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    png = Path(tmp) / "thumb.png"
    subprocess.run([
        CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
        "--allow-file-access-from-files", "--window-size=512,512", "--force-device-scale-factor=1",
        "--virtual-time-budget=3000", f"--user-data-dir={tmp}/profile",
        f"--screenshot={png}", (HERE / "thumbnail.html").as_uri(),
    ], check=True, timeout=60, capture_output=True)
    Image.open(png).convert("RGB").save(OUT, "JPEG", quality=92, optimize=True)

with Image.open(OUT) as im:
    assert im.size == (512, 512) and im.format == "JPEG", (im.size, im.format)
    print(OUT, im.size, im.format, OUT.stat().st_size, "bytes")
