"""tools.poe_art: the page's pictures made from the game's interface art (the stash tab lined up and recoloured)."""

from __future__ import annotations

import numpy as np
from PIL import Image

from tools.poe_art import _shifted, bigger_copy, line_up, stash_tab, three_spikes, trimmed


def piece(width: int, strip: tuple[int, int]) -> np.ndarray:
    """A made-up grey tab piece: 50 rows, light fill above row 42, a bottom strip only over `strip` (as the game's)."""
    p = np.zeros((50, width, 4), np.float32)
    p[:42, :, :] = (200, 200, 200, 255)
    p[42:, strip[0] : strip[1], :] = (230, 230, 230, 255)
    return p


def test_trimmed_cuts_a_picture_to_its_art():
    im = Image.new("RGBA", (48, 60))
    im.paste((255, 255, 255, 255), (0, 0, 39, 50))
    assert trimmed(im).size == (39, 50)


def test_the_pieces_line_up_by_their_bottom_strips():
    # (as the game's: left's strip ends at column 31, the middle's runs 9..35, right's starts at 8)
    grey = line_up(piece(39, (2, 32)), piece(43, (9, 36)), piece(39, (8, 39)), middles=3)
    assert (grey[45, 2:-1, 3] > 200).all()  # no gap along the bottom
    assert grey.shape[1] == 23 + 27 * 2 + 35 - 8 + 39


def test_lit_and_unlit_take_the_stash_tab_colours():
    grey = line_up(piece(39, (2, 32)), piece(43, (9, 36)), piece(39, (8, 39)), middles=1)[:44]
    light = np.ones(grey.shape[:2], np.float32)
    lit = np.asarray(stash_tab(grey, light, True)).astype(int)
    unlit = np.asarray(stash_tab(grey, light, False)).astype(int)
    assert lit[20, 40, 3] == 255 and unlit[20, 40, 3] == 255
    assert np.abs(unlit[20, 40, :3] - (0x4E, 0x42, 0x2C)).max() <= 2  # unlit: one flat brown
    assert lit[20, 40, :3].sum() > unlit[20, 40, :3].sum()  # lit: brighter (its fade)


def test_a_half_covered_pixel_keeps_its_colour():
    """Joined, a light pixel half see-through stays light (it came out half as bright and was taken for the dark
    outline: CodeRabbit)."""
    left = piece(39, (2, 32))
    left[20, 20] = (200, 200, 200, 128)
    grey = line_up(left, piece(43, (9, 36)), piece(39, (8, 39)), middles=1)
    assert abs(grey[20, 20, 0] - 200) < 1 and abs(grey[20, 20, 3] - 128) < 1


def test_the_outline_is_found_without_wrapping_round_the_picture():
    """A dark pixel on the bottom row doesn't make the top row an edge (np.roll wrapped round: CodeRabbit)."""
    dark = np.zeros((44, 30), bool)
    dark[43, 10] = True
    assert not _shifted(dark, 1, 0).any()  # moved down: off the picture, not back in at the top
    assert _shifted(dark, -1, 0)[42, 10]
    grey = np.full((44, 30, 4), (230, 230, 230, 255), np.float32)
    grey[43, 10] = (40, 40, 40, 255)
    out = np.asarray(stash_tab(grey, np.ones((44, 30), np.float32), False)).astype(int)
    assert (out[0, 10] == out[0, 20]).all()  # the top row's pixel above it is fill, as its neighbour


def test_the_close_button_keeps_three_spikes_right_top_and_left():
    # (user: less spiky; where the others were, the top half's red reaches the rim, the bottom half fades into the
    # rim's dark edge as the button's own shading has it)
    n, c = 55, 27.0
    yy, xx = np.mgrid[:n, :n]
    r = np.hypot(xx - c, yy - c)
    ang = (np.degrees(np.arctan2(-(yy - c), xx - c)) + 360) % 360
    a = np.zeros((n, n, 4), np.uint8)
    a[r <= 26] = (40, 40, 200, 255)  # (RGBA: a red disc)
    a[(r > 23.5) & (r <= 26)] = (220, 190, 120, 255)  # its gold rim
    for d in range(0, 360, 30):  # a dark spike every 30 degrees, hanging inwards from the rim
        a[(r > 19) & (r <= 23.5) & (np.abs(((ang - d) + 180) % 360 - 180) < 5)] = (10, 10, 10, 255)
    out = np.array(three_spikes(Image.fromarray(a, "RGBA"))).astype(int)

    def at(deg: float) -> np.ndarray:
        t = np.radians(deg)
        return out[round(c - 21 * np.sin(t)), round(c + 21 * np.cos(t)), :3]

    for d in (0, 90, 180):
        assert at(d).sum() < 120, d  # kept: still dark
    for d in (60, 120):
        assert at(d)[2] > 150 and at(d)[0] < 90, d  # gone, top half: the red reaches out to the rim there
    for d in (210, 240, 270, 300):
        assert at(d)[2] > 60 and at(d).sum() > 100, d  # gone, bottom half: no dark spike, the red fading outwards
        assert at(d)[2] < 200, d


def test_a_picture_s_4k_copy_is_taken_only_when_bigger(tmp_path):
    (tmp_path / "4k").mkdir()
    for name, plain, big in (("a", 64, 80), ("b", 96, 80), ("c", 32, None)):
        Image.new("RGBA", (plain, plain)).save(tmp_path / f"{name}.png")
        if big:
            Image.new("RGBA", (big, big)).save(tmp_path / "4k" / f"{name}.png")
    assert bigger_copy(tmp_path, "a") == tmp_path / "4k" / "a.png"
    assert bigger_copy(tmp_path, "b") == tmp_path / "b.png"  # (its 4k copy is smaller)
    assert bigger_copy(tmp_path, "c") == tmp_path / "c.png"
