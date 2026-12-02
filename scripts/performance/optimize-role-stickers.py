"""Generate lossless delivery copies; never replace originals or change dimensions."""
import sys
from pathlib import Path
from PIL import Image

root = Path(sys.argv[1])
out = root / "assets" / "optimized-role-stickers"
out.mkdir(parents=True, exist_ok=True)
for name in ("producer", "student", "writer", "director", "creator", "stylisy", "founder", "researcher"):
    source = root / (name + ".png")
    target = out / (name + ".webp")
    if not source.is_file():
        print(name + ": missing packaged original, skipped")
        continue
    with Image.open(source) as original:
        rgba = original.convert("RGBA")
        rgba.save(target, "WEBP", lossless=True, method=6, exact=True)
        with Image.open(target) as result:
            decoded = result.convert("RGBA")
            if decoded.size != rgba.size or decoded.tobytes() != rgba.tobytes():
                target.unlink()
                print(name + ": exact pixel verification failed, original retained")
                continue
    if target.stat().st_size >= source.stat().st_size:
        target.unlink()
        print(name + ": original already smaller")
    else:
        print(f"{name}: {source.stat().st_size} -> {target.stat().st_size} bytes")
