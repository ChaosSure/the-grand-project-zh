"""The game's atlas icon pictures (references/atlas_icon_content), copied from its interface art.

    python -m tools.import_atlas_icons --ui "<the game's UI folder>" [--out references/atlas_icon_content]

The atlas draws a content icon as its picture (ingame/atlasscreen/atlasiconcontent/atlasiconcontent<type>.png: the
art inside the ring) in a ring (atlasiconframe*.png there: the plain one for every icon, its own for a few types:
app.constants ICON_FRAME_OF). Both are copied as lossless webp under the game's own names (© Grinding Gear Games);
app.icons sets each picture in its ring (user: the lists and the map showed boxed pictures for some types).
"""

from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image

from grand_project import paths as rc_paths

OUT = rc_paths.ref("atlas_icon_content")
FOLDER = Path("ingame") / "atlasscreen" / "atlasiconcontent"  # in the game's UI folder
PREFIXES = ("atlasiconcontent", "atlasiconframe")


def copy_art(ui: Path, out: Path = OUT) -> list[str]:
    """Copy the atlas icon pictures and rings from the game's UI folder into `out` as lossless webp.

    Args:
        ui: The game's UI folder (the one holding ingame/).
        out: Where they go.

    Returns:
        The names written, sorted.
    """
    src = ui / FOLDER
    out.mkdir(parents=True, exist_ok=True)
    done = []
    for f in sorted(src.glob("*.png")):
        if not f.stem.lower().startswith(PREFIXES):
            continue
        name = f"{f.stem.lower()}.webp"
        Image.open(f).convert("RGBA").save(out / name, "WEBP", lossless=True, quality=100, method=6)
        done.append(name)
    return done


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--ui", required=True, type=Path, help="the game's UI folder (holding ingame/)")
    ap.add_argument("--out", type=Path, default=OUT)
    a = ap.parse_args(argv)
    done = copy_art(a.ui, a.out)
    print(f"{len(done)} pictures into {a.out}")
    return 0 if done else 1


if __name__ == "__main__":
    raise SystemExit(main())
