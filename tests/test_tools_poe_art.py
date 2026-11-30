"""tools.poe_art: the page's pictures made from the game's interface art (the stash tab lined up and recoloured)."""

from __future__ import annotations

import numpy as np
from PIL import Image

from tools.poe_art import (
    TOUR_FRAME,
    TOUR_JOIN,
    TOUR_RING_BOX,
    _shifted,
    bigger_copy,
    line_up,
    stash_tab,
    three_spikes,
    tour_bars,
    tour_clock,
    tour_frame,
    tour_join,
    tour_seams,
    trimmed,
)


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


def test_the_tour_frame_has_its_notch_top_and_bottom():
    """The selected stop's frame: its bottom half mirrored up from its middle row (user: the chevrons sit in both)."""
    sel = np.zeros((152, 152, 4), np.uint8)
    sel[120:141, 60:80] = 255  # a notch-like mark low down
    f = tour_frame(sel)
    assert f.shape == (TOUR_FRAME, TOUR_FRAME, 4)
    assert (f == f[::-1]).all()  # the same both ways up
    assert f[0:21, 60:80].min() == 255  # the mark mirrored to the top


def test_the_tour_clock_sits_in_the_rings_box():
    """The clock face: the ring over the stone middle, cut to the ring's box (its fills share it, so no offset)."""
    ring = np.zeros((120, 120, 4), np.uint8)
    ring[55, 0:13] = (200, 160, 60, 255)  # the ring's band on the left
    face = np.full((188, 184, 4), (90, 90, 90, 255), np.uint8)  # all stone
    out = tour_clock(ring, face)
    assert out.shape == (TOUR_RING_BOX, TOUR_RING_BOX, 4)
    assert out[55, 55, 3] == 255 and abs(int(out[55, 55, 0]) - 90) <= 1  # the stone in the middle
    assert out[55, 5, 0] == 200  # the ring over it
    assert out[2, 2, 3] == 0  # nothing outside the ring


def test_the_tour_bars_are_turned_and_take_the_rims_colours():
    bars = np.zeros((156, 168, 4), np.uint8)
    bars[:, 0:8] = (60, 110, 200, 255)  # a copper bar on the left (BGRA)
    out = tour_bars(bars)
    assert out.shape == (158, 156, 4)  # turned: the bars now lie top and bottom
    assert out[3, 50, 3] == 255 and out[20, 50, 3] == 0  # the left bar is the top one
    b, g, r = (int(v) for v in out[3, 50, :3])
    assert abs(r - g) < 30 and abs(g - b) < 50  # pale gold-grey now, not copper (r >> b)


def test_the_tour_seams_are_symmetric_and_see_through_round_the_ornament():
    frame = np.zeros((96, 96, 4), np.uint8)
    frame[..., 3] = 255
    frame[:, 4:6, :3] = 120  # the side's gold line
    frame[3:5, :, :3] = 120  # the top border's gold line
    frame[6:16, 6:16, :3] = 2  # the corner's dark inside (the box the user saw)
    frame[6:16, 16:80, :3] = 25  # the border's band
    line, ornament = tour_seams(frame)
    assert line.shape == (16, 7, 4) and (line == line[:, ::-1]).all()  # one line, the same either side
    assert ornament.shape == (16, 23, 4) and (ornament == ornament[:, ::-1]).all()  # the corner and its mirror
    assert ornament[10, 11, 3] == 255  # the line's top kept
    assert ornament[10, 2, 3] == 0  # the dark inside see-through: the border's band shows


def test_the_header_ends_blend_into_the_middle_where_they_meet():
    """The left end's inner columns ease into the middle piece's edge (a darker band showed as a seam: self review)."""
    end = np.full((118, 103, 4), (10, 10, 10, 255), np.uint8)
    edge = np.full((118, 4), (22, 22, 22, 255), np.uint8)
    left = tour_join(end, edge, True)
    assert (left[:, -1, :3] == 22).all()  # meets the middle's colour
    assert (left[:, -TOUR_JOIN - 1, :3] == 10).all()  # untouched further out
    right = tour_join(end, edge, False)
    assert (right[:, 0, :3] == 22).all() and (right[:, TOUR_JOIN, :3] == 10).all()
    assert (left[..., 3] == 255).all()  # its outline as it was
