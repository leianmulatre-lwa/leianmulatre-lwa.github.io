"""Render opaque delivery icons once from the approved stage artwork."""
import os
from pathlib import Path
import subprocess
import sys

# Both Pages and Performance Foundation run the same packager. Keep the
# Pages sticker renderer's Pillow version and isolate it from system Python.
if os.environ.get("GITHUB_ACTIONS") == "true":
    packages = Path(os.environ["RUNNER_TEMP"]) / "biglwa-favicon-pillow"
    if not (packages / "PIL").is_dir():
        subprocess.run(
            [sys.executable, "-m", "pip", "install", "--quiet", "--only-binary=:all:",
             "--target", str(packages), "pillow==11.3.0"],
            stdout=sys.stderr, check=True, timeout=120,
        )
    sys.path.insert(0, str(packages))

from PIL import Image

with Image.open(sys.argv[1]) as original:
    if original.width != original.height:
        raise ValueError("Favicon artwork must be square")
    source = original.convert("RGB")
    for spec in sys.argv[2:]:
        pixels, target = spec.split(":", 1)
        size = int(pixels)
        source.resize((size, size), Image.Resampling.LANCZOS).save(target, "PNG")
