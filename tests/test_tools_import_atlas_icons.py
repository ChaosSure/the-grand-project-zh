"""tools.import_atlas_icons: the game's atlas icon pictures and rings copied into references as lossless webp."""

from __future__ import annotations

import numpy as np
from PIL import Image

from tools.import_atlas_icons import FOLDER, copy_art, main


def test_the_icon_pictures_and_rings_are_copied_as_they_are(tmp_path):
    src = tmp_path / "ui" / FOLDER
    src.mkdir(parents=True)
    pic = Image.fromarray(np.random.default_rng(1).integers(0, 255, (8, 8, 4), dtype=np.uint8), "RGBA")
    pic.save(src / "atlasiconcontentBreach.png")
    pic.save(src / "atlasiconframe.png")
    pic.save(src / "somethingelse.png")  # (not an icon: left)
    out = tmp_path / "out"
    assert copy_art(tmp_path / "ui", out) == ["atlasiconcontentbreach.webp", "atlasiconframe.webp"]
    assert np.array_equal(np.array(Image.open(out / "atlasiconcontentbreach.webp")), np.array(pic))  # lossless


def test_square_art_is_copied_under_its_icon_type_s_name(tmp_path):
    from tools.import_atlas_icons import SKILLS, TREE

    (tmp_path / "ui" / SKILLS / "passives").mkdir(parents=True)
    Image.new("RGBA", (8, 8), (10, 200, 30, 255)).save(tmp_path / "ui" / SKILLS / "passives" / "hunter.png")
    out = tmp_path / "out"
    tree = {"HuntingGrounds": "passives/hunter", "Gone": "passives/nosuchpicture"}  # (one missing: left out)
    assert copy_art(tmp_path / "ui", out, tree) == ["atlastreehuntinggrounds.webp"]
    assert TREE["HuntingGrounds"] == "passives/hunter" and len(TREE) >= 50


def test_main_says_when_nothing_was_found(tmp_path, capsys):
    assert main(["--ui", str(tmp_path), "--out", str(tmp_path / "out")]) == 1
    assert "0 pictures" in capsys.readouterr().out
