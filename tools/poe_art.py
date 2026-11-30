"""The page's pictures made from Path of Exile 2's own interface art (frontend/src/assets/poe, © Grinding Gear Games).

    python -m tools.poe_art --ui "<the game's UI folder>" [--out frontend/src/assets/poe] [tabs bar frame grain close
        tooltip]
    python -m tools.poe_art --trim <picture.png> [...] [--out ...]

The game's pictures carry empty space at their right and bottom; every one used is cut to its art first (--trim
does that for single pictures, the plain copies). These are made from several:

- tabs: the stash tab (stashtablit.png, stashtabunlit.png) from its grey pieces (common/tablabel{left,middle,right}),
  lined up by their bottom strips (each piece's bottom notch is where its neighbour's strip goes: user), recoloured to
  the stash tab colours (lit: the art's own top-dark / bottom-light fade onto #473a23 -> #6b5838, its foot merging
  into the bar; unlit: one flat #4e422c) and textured with the stash tab texture (stashtabwindow/stashtablabeltexture).
- bar: the bar the tabs stand on (stashtabbar.png), that texture in the bar's colour, repeating with no seam.
- frame: the panels' frame (stashframe9.png), the stash panel's gold-lined ring (stashtabwindow/stashtabbg) in nine
  parts.
- grain: the panels' dark grain (stashunavailablebg.jpg), the stash's unavailable tab (stashtabwindow).
- close: the close button (buttonclosethree.png), the game's red round one (common/4k/buttonclosenormal) with three of
  its rim's twelve spikes, right, top and left (user: less spiky). Where the others were, the top half takes the red
  out to the rim (user: the rim's dark edge bled inwards there) and the bottom half the red fading into the rim's
  dark inner edge, as the button's own shading has it (user: the bottom shouldn't change).
- tooltip: the map's tooltip and selected box (user's design, from the game's item tooltips): the item headers by
  rarity (two-line normal, magic, rare, unique; the runic one for a map with an Expedition; the one-line white one),
  their separators, the abyss symbol, and the map rings (hovered, selected, Find's results): copied as they are, cut to
  their art, each from its 4k copy where that is bigger.
- tour: the bookmark tour (user's design, rounds of mock-ups): the keystone passive header and the gold scroll arrows
  (copied, cut); the count clock (the boss selector's tracker ring round the atlas tracker's stone middle, its teal
  fill and notch, in the ring's own box); the selected stop's frame (skillselected, its bottom half mirrored up so it
  has its notch top and bottom) and the side stops' (skillunselected); the selection bars turned and recoloured to
  the header's rim; the seams between the panel's parts, from the panel frame (so after frame).
"""

from __future__ import annotations

import argparse
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "frontend" / "src" / "assets" / "poe"

TAB_ROWS = 44  # the tab down to just under its feet (the strips below only line the pieces up)
TAB_MIDDLES = 7  # middle pieces in a row: wider than most tabs, so the page shrinks the middle rather than stretches it
TEXTURE_DEPTH = 0.55  # how strongly the texture shows (its light and dark, around its mean)
TOP, BOTTOM, FLAT, EDGE = "#473a23", "#6b5838", "#4e422c", "#5c4c30"  # the user's stash tab colours (from the game)
FRAME_RING = 16  # px: the stash panel's frame (its gold line and the dark band inside it); the slate starts after
FRAME_MIDDLE = 64  # px: the middle span of the composed frame
BAR_ROWS = 9  # the bar: as tall as 6px at the tabs' scale (the tab's last 9 rows)
BAR_FADE = 48  # px: the bar texture's ends cross-faded so it repeats without a seam
CLOSE_KEEP = (0, 90, 180)  # degrees, counter-clockwise from the right: the close button's spikes kept (of one every 30)
CLOSE_HALF = 22.0  # degrees each side of a kept spike kept as it was (its tip and the arches leading to it)
CLOSE_FADE = 3.0  # degrees over which a kept spike blends into the plain rim
CLOSE_BAND = 8.0  # px (the 4k picture's): the spikes' band starts this far inside the rim's bright band
CLOSE_EDGE = 1.0  # px inside the rim's bright band where the red carried out ends (the top half)
CLOSE_EDGE_LOW = 1.4  # px inside it: the rim's dark inner edge the red fades into (the bottom half)
CLOSE_JOIN = 10.0  # degrees each side of left and right (inside the spikes kept there) where the two halves blend
CLOSE_SCALE = 8  # worked this many times bigger (the polar picture's detail)
CLOSE_ROWS = 2880  # angles in the polar picture


def trimmed(im: Image.Image) -> Image.Image:
    """Return a picture cut to its art (the game's carry empty space at their right and bottom)."""
    im = im.convert("RGBA")
    a = np.asarray(im)[..., 3]
    ys, xs = np.where(a > 8)
    if not len(xs):
        return im
    return im.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))


def _hex(h: str) -> np.ndarray:
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)], np.float32)


def line_up(left: np.ndarray, mid: np.ndarray, right: np.ndarray, middles: int = TAB_MIDDLES) -> np.ndarray:
    """Return the tab pieces (RGBA arrays, 50 rows) laid side by side by their bottom strips: each piece's strip
    starts where the one before ends (left's ends at its column 31; the middle's runs 9..35; right's starts at 8),
    one column over at the right piece (its first column is soft)."""
    offs = [(left, 0)] + [(mid, 23 + 27 * k) for k in range(middles)]
    offs.append((right, 23 + 27 * (middles - 1) + 35 - 8))
    width = offs[-1][1] + right.shape[1]
    pre = np.zeros((left.shape[0], width, 3), np.float32)  # colour times coverage, laid over each other
    cover = np.zeros((left.shape[0], width, 1), np.float32)
    for p, x in offs:
        w = min(p.shape[1], width - x)
        a = p[:, :w, 3:4] / 255
        pre[:, x : x + w] = p[:, :w, :3] * a + pre[:, x : x + w] * (1 - a)
        cover[:, x : x + w] = a + cover[:, x : x + w] * (1 - a)
    # back to plain colour (a half-covered light pixel came out half as bright, and was taken for the dark outline:
    # CodeRabbit)
    out = np.zeros((left.shape[0], width, 4), np.float32)
    out[..., :3] = np.where(cover > 0, pre / np.maximum(cover, 1e-6), 0)
    out[..., 3:4] = cover * 255
    return out


def _shifted(mask: np.ndarray, dy: int, dx: int) -> np.ndarray:
    """The mask moved by (dy, dx), empty where it moved in from outside (np.roll wrapped the far edge round)."""
    out = np.zeros_like(mask)
    h, w = mask.shape
    out[max(dy, 0) : h + min(dy, 0), max(dx, 0) : w + min(dx, 0)] = mask[
        max(-dy, 0) : h + min(-dy, 0), max(-dx, 0) : w + min(-dx, 0)
    ]
    return out


def texture_light(texture: Image.Image, rows: int, width: int) -> np.ndarray:
    """Return the texture's light, around 1, `width` columns of it (its own pixels across, not stretched; repeated
    when it is narrower; its rows to `rows`)."""
    tex = trimmed(texture).convert("RGB")
    tex = tex.resize((tex.width, rows), Image.BILINEAR)
    lum = np.asarray(tex).astype(np.float32) @ np.array([0.3, 0.59, 0.11], np.float32)
    lum = np.tile(lum, (1, -(-width // lum.shape[1])))[:, :width]
    # (around the mean of the part used: so the lit tab's foot comes out the bar's colour, as the user approved)
    return 1 + TEXTURE_DEPTH * (lum / lum.mean() - 1)


def stash_tab(grey: np.ndarray, light: np.ndarray, lit: bool) -> Image.Image:
    """Return the stash tab in its colours from its grey line-up (rows: TAB_ROWS): the dark outline a shadow, the
    light line inside it the edge, the rest the fill (lit: the art's fade mapped onto the lit colours; unlit: flat)."""
    lum, alpha = grey[..., 0], grey[..., 3]
    dark = (lum < 120) & (alpha > 8)
    near = np.zeros_like(dark)
    for dy in (-1, 0, 1):
        for dx in (-2, -1, 0, 1, 2):
            near |= _shifted(dark, dy, dx)  # (not wrapped round the picture's edges: CodeRabbit)
    edge = ~dark & near & (lum > 180)
    fill = ~dark & ~edge & (alpha > 8)
    rows = np.arange(grey.shape[0], dtype=np.float32)[:, None]
    top, bottom, flat, edge_c = _hex(TOP), _hex(BOTTOM), _hex(FLAT), _hex(EDGE)
    if lit:
        t = np.clip((lum - 161) / (239 - 161), 0, 1)[..., None]  # (the art's fill: grey 161 at its top, 239 below)
        col = top + (bottom - top) * t
        ecol = edge_c + (bottom - edge_c) * np.clip((rows - 26) / 14, 0, 1)[..., None]
        shadow = alpha * 0.9 * (1 - np.clip((rows - 37) / 5, 0, 1))  # (gone in its foot: it merges into the bar)
    else:
        count = fill.sum(axis=1, keepdims=True)
        row_mean = np.where(count > 0, np.where(fill, lum, 0).sum(axis=1, keepdims=True) / np.maximum(count, 1), 200)
        col = flat + ((lum - row_mean) * 0.18)[..., None]  # (the fade taken out, its fine grain kept a little)
        ecol = np.broadcast_to(edge_c, grey.shape[:2] + (3,))
        shadow = alpha * 0.9
    col = col * light[..., None]
    out = np.zeros(grey.shape, np.float32)
    out[..., :3] = np.where(fill[..., None], col, np.where(edge[..., None], ecol, 0))
    out[..., 3] = np.where(fill | edge, alpha, np.where(dark, shadow, 0))
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA")


def make_tabs(ui: Path, out: Path) -> None:
    pieces = [
        np.asarray(trimmed(Image.open(ui / "common" / f"tablabel{n}.png"))).astype(np.float32)[:50]
        for n in ("left", "middle", "right")
    ]
    grey = line_up(*pieces)
    assert (grey[45, 4:-4, 3] > 200).all(), "the tab pieces' bottom strips don't meet"
    grey = grey[:TAB_ROWS]
    light = texture_light(
        Image.open(ui / "ingame" / "stashtabwindow" / "stashtablabeltexture.png"), TAB_ROWS, grey.shape[1]
    )
    stash_tab(grey, light, True).save(out / "stashtablit.png")
    stash_tab(grey, light, False).save(out / "stashtabunlit.png")


def make_bar(ui: Path, out: Path) -> None:
    tex = Image.open(ui / "ingame" / "stashtabwindow" / "stashtablabeltexture.png")
    light = texture_light(tex, TAB_ROWS, trimmed(tex).width)[TAB_ROWS - BAR_ROWS :]
    w = light.shape[1] - BAR_FADE
    band = light[:, :w].copy()
    f = np.linspace(0, 1, BAR_FADE)[None, :]
    band[:, :BAR_FADE] = light[:, w:] * (1 - f) + light[:, :BAR_FADE] * f
    img = np.clip(_hex(BOTTOM)[None, None, :] * band[..., None], 0, 255).astype(np.uint8)
    Image.fromarray(img, "RGB").save(out / "stashtabbar.png")


def make_frame(ui: Path, out: Path) -> None:
    im = trimmed(Image.open(ui / "ingame" / "stashtabwindow" / "stashtabbg.png"))
    w, h, r, m = im.width, im.height, FRAME_RING, FRAME_MIDDLE
    s = 2 * r + m
    f = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    mx, my = w // 2 - m // 2, h // 2 - m // 2
    for box, at in (
        ((0, 0, r, r), (0, 0)),
        ((w - r, 0, w, r), (s - r, 0)),
        ((0, h - r, r, h), (0, s - r)),
        ((w - r, h - r, w, h), (s - r, s - r)),
        ((mx, 0, mx + m, r), (r, 0)),
        ((mx, h - r, mx + m, h), (r, s - r)),
        ((0, my, r, my + m), (0, r)),
        ((w - r, my, w, my + m), (s - r, r)),
    ):
        f.paste(im.crop(box), at)
    f.save(out / "stashframe9.png")


def make_grain(ui: Path, out: Path) -> None:
    im = trimmed(Image.open(ui / "ingame" / "stashtabwindow" / "stashunavailablebg.png")).convert("RGB")
    im.save(out / "stashunavailablebg.jpg", quality=88)


def three_spikes(im: Image.Image) -> Image.Image:
    """A round button whose rim has spikes every 30 degrees with only those at CLOSE_KEEP: elsewhere the spikes' band
    takes the red just inside it, out to the rim (in polar space, smoothed along the circle; the outline as it was)."""
    im = trimmed(im.convert("RGBA"))
    a = np.array(im, np.float32)
    n, k = im.height, CLOSE_SCALE
    big = cv2.resize(a, (n * k, n * k), interpolation=cv2.INTER_CUBIC)
    c = ((n * k - 1) / 2, (n * k - 1) / 2)
    r_max = n * k // 2
    pol = cv2.warpPolar(
        big, (r_max, CLOSE_ROWS), c, r_max, cv2.WARP_POLAR_LINEAR
    )  # rows: angle clockwise, cols: radius
    v = pol[:, :, :3].max(axis=2)
    gold = int(np.argmax(v.mean(axis=0)[r_max // 2 :])) + r_max // 2  # the rim's bright band
    r_edge, r_in, r_low = gold - int(CLOSE_EDGE * k), gold - int(CLOSE_BAND * k), gold - int(CLOSE_EDGE_LOW * k)
    screen = (360 - np.arange(CLOSE_ROWS) * 360 / CLOSE_ROWS) % 360
    plain = pol.copy()
    red = pol[:, r_in - 2 : r_in + 1].mean(axis=1, keepdims=True)
    t = np.linspace(0, 1, r_low - r_in + 1)[None, :, None]
    low = pol.copy()  # (the bottom half: the red fading into the rim's dark inner edge)
    low[:, r_in : r_low + 1] = red * (1 - t) + pol[:, r_low : r_low + 1] * t
    plain[:, r_in : r_edge + 1] = red
    # top half (0..180 degrees): the red out to the rim; bottom half: the fade; blended inside the kept side spikes
    # (sin: up the top half, down the bottom; near left and right it goes as the angle, so the ramp is CLOSE_JOIN wide)
    top = np.clip(0.5 + np.degrees(np.sin(np.radians(screen))) / (2 * CLOSE_JOIN), 0, 1)[:, None, None]
    plain = plain * top + low * (1 - top)
    pad = CLOSE_ROWS // 4  # (round the circle: rows wrapped before blurring along it)
    wrapped = np.concatenate([plain[-pad:], plain, plain[:pad]])
    plain[:, r_in : r_edge + 1] = cv2.GaussianBlur(wrapped, (1, 0), sigmaX=0.1, sigmaY=CLOSE_ROWS / 90)[pad:-pad][
        :, r_in : r_edge + 1
    ]
    d = np.min([np.abs(((screen - s) + 180) % 360 - 180) for s in CLOSE_KEEP], axis=0)
    w = np.clip((CLOSE_HALF + CLOSE_FADE - d) / CLOSE_FADE, 0, 1)[:, None, None]
    cart = cv2.warpPolar(
        pol * w + plain * (1 - w), (n * k, n * k), c, r_max, cv2.WARP_POLAR_LINEAR | cv2.WARP_INVERSE_MAP
    )
    yy, xx = np.mgrid[: n * k, : n * k]
    r = np.hypot(xx - c[0], yy - c[1])
    m = cv2.GaussianBlur(((r >= r_in - k) & (r <= max(r_edge, r_low) + k)).astype(np.float32), (0, 0), k * 0.5)
    m = m[:, :, None]
    small = cv2.resize(cart * m + big * (1 - m), (n, n), interpolation=cv2.INTER_AREA)
    small[:, :, 3] = a[:, :, 3]  # (its outline as it was)
    return Image.fromarray(np.clip(small, 0, 255).astype(np.uint8), "RGBA")


TOOLTIP_ART = [  # (folder under the UI folder, picture names)
    ("ingame", [f"{h}{p}" for h in ("itemsheaderdoublenormal", "itemsheaderdoublemagic", "itemsheaderrare",
                                    "itemsheaderunique", "runicitemsheaderrare", "itemsheaderwhite")
                for p in ("left", "middle", "right")]),
    ("ingame", [f"itemsseparator{r}" for r in ("white", "magic", "rare", "unique")] + ["veileditemsymbol"]),
    ("ingame", ["atlasfavouredmapglow"]),
    ("ingame/gemcuttingnew", ["gembgroundglow", "gembgroundglowsearch"]),
]  # fmt: skip


def bigger_copy(folder: Path, name: str) -> Path:
    """A game picture, or its copy in the 4k folder beside it when that one is bigger (some 4k copies are the same
    size, a few smaller)."""
    plain, big = folder / f"{name}.png", folder / "4k" / f"{name}.png"
    if not big.exists():
        return plain
    if not plain.exists():
        return big
    return big if Image.open(big).size[0] > Image.open(plain).size[0] else plain


def make_tooltip(ui: Path, out: Path) -> None:
    for folder, names in TOOLTIP_ART:
        for name in names:
            trimmed(Image.open(bigger_copy(ui / folder, name))).save(out / f"{name}.png")


def make_close(ui: Path, out: Path) -> None:
    three_spikes(Image.open(ui / "common" / "4k" / "buttonclosenormal.png")).save(out / "buttonclosethree.png")


TOUR_ART = [  # the bookmark tour's pictures copied as they are, cut to their art, from the 4k copy where bigger
    ("ingame", [f"keystonepassiveheader{p}" for p in ("left", "middle", "right")]),
    ("ingame", ["goldscrollarrowleft", "goldscrollarrowright"]),
    ("ingame/mobile/charactercreation", ["skillunselected"]),
]
TOUR_RING_BOX = 111  # px: the boss selector's tracker ring and its fills sit in this box (top left) of their 120 px
TOUR_RING_C = 55.0  # px: the ring's centre in that box
TOUR_HOLE_R = 43.5  # px: the stone middle's radius, tucked just under the ring's inner edge (42.5)
TOUR_STONE_C, TOUR_STONE_R = 91.5, 54.0  # px: the atlas tracker face's stone middle (centre, radius inside its rim)
TOUR_NOTCH = (15, 3)  # px: the tracker's notch, rows x columns of its picture
TOUR_FRAME = 141  # px: the selected skill frame (skillselected) cut to its art, square
TOUR_BARS_W = 158  # px: the selection bars' picture across both bars (scrollframeselectionarrows), its margin cut
TOUR_RIM_STOPS = [  # the keystone header's rim, darkest to brightest (its middle picture's lines): brightness, RGB
    (0.0, (6, 5, 3)), (0.22, (62, 56, 34)), (0.45, (105, 97, 65)), (0.7, (172, 168, 132)), (0.85, (196, 191, 160)),
    (1.0, (228, 225, 200)),
]  # fmt: skip
TOUR_RIM_MIX = 0.9  # how far the bars go from their own copper to the rim's colours (user: E4)
TOUR_SEAM_ROWS = (30, 46)  # rows of the frame's left side (away from its corners) the seam line repeats
TOUR_SEAM_COLS = [7, 6, 5, 4, 5, 6, 7]  # the frame side's gold line (4-5) and dark seams, made symmetric
TOUR_ORNAMENT_DIFF = 25  # a top-left corner pixel this far from the plain top border (brightness) is its ornament
TOUR_JOIN = 12  # px: the header ends' inner columns blended into the middle piece's edge (a seam showed: self review)


def tour_clock(ring: np.ndarray, face: np.ndarray) -> np.ndarray:
    """The tour's count clock face: the boss selector's tracker ring (progresstrackerbackground, user's pick) round the
    stone middle of the atlas tracker's face (backgroundprogresstracker), in the ring's own box so its fills (the
    same box) sit in its channel. Both RGBA arrays as the game's pictures are (not cut)."""
    ring, face = ring.astype(np.float32), face.astype(np.float32)
    k = TOUR_HOLE_R / TOUR_STONE_R
    m = np.float32([[k, 0, TOUR_RING_C - TOUR_STONE_C * k], [0, k, TOUR_RING_C - TOUR_STONE_C * k]])
    stone = cv2.warpAffine(face, m, ring.shape[1::-1], flags=cv2.INTER_AREA)
    yy, xx = np.mgrid[: ring.shape[0], : ring.shape[1]]
    stone[..., 3] *= np.clip(TOUR_HOLE_R + 0.5 - np.hypot(xx - TOUR_RING_C, yy - TOUR_RING_C), 0, 1)
    out = np.zeros_like(ring)
    for top in (stone, ring):  # the ring over the stone
        a = top[..., 3:] / 255
        out[..., :3] = top[..., :3] * a + out[..., :3] * (1 - a)
        out[..., 3:] = 255 * (a + out[..., 3:] / 255 * (1 - a))
    return np.clip(out[:TOUR_RING_BOX, :TOUR_RING_BOX], 0, 255).round().astype(np.uint8)


def tour_frame(sel: np.ndarray) -> np.ndarray:
    """The selected stop's frame: the selected skill frame with its bottom half mirrored up from its middle row, so it
    has its notch top and bottom (user's idea: the chevrons sit in them)."""
    f = sel[:TOUR_FRAME, :TOUR_FRAME].copy()
    mid = TOUR_FRAME // 2
    f[:mid] = f[TOUR_FRAME - 1 : TOUR_FRAME - 1 - mid : -1]
    return f


def tour_bars(bars: np.ndarray) -> np.ndarray:
    """The selection bars turned to lie top and bottom (their chevrons pointing in), recoloured most of the way from
    their copper to the keystone header rim's pale gold (user: E4)."""
    b = cv2.rotate(bars[:, :TOUR_BARS_W].astype(np.float32), cv2.ROTATE_90_CLOCKWISE)
    rgb = b[..., :3][..., ::-1]  # (RGB, the stops' order)
    lum = (0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]) / 255
    lum = np.clip(lum / np.percentile(lum[b[..., 3] > 200], 99), 0, 1)
    at = np.float32([s for s, _ in TOUR_RIM_STOPS])
    rim = np.stack([np.interp(lum, at, [c[i] for _, c in TOUR_RIM_STOPS]) for i in range(3)], -1)
    b[..., :3] = (rgb * (1 - TOUR_RIM_MIX) + rim * TOUR_RIM_MIX)[..., ::-1]
    return np.clip(b, 0, 255).round().astype(np.uint8)


def tour_seams(frame: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """The lines between the tour panel's parts, from the panel frame (stashframe9, its 16 px ring): the frame side's
    gold line and dark seams made symmetric (a strip to repeat down), and where it meets the top border the ornament of
    the frame's top-left corner merged with its mirror (user's sketch) with the rest of the corner see-through, so the
    border's own band runs up to the line (the corner's inside was a dark box: user)."""
    line = frame[slice(*TOUR_SEAM_ROWS), :16][:, TOUR_SEAM_COLS]
    g = cv2.cvtColor(np.ascontiguousarray(frame[..., :3]), cv2.COLOR_BGR2GRAY).astype(int)
    plain = g[:16, 20:76].mean(1)  # the plain top border, row by row
    corner = frame[:16, :16].copy()
    keep = np.zeros((16, 16), bool)
    keep[5:, 4:7] = True  # the line's top (its gold and dark seam), brighter in the corner
    for y in range(9):
        for x in range(4, 12):
            keep[y, x] |= abs(g[y, x] - plain[y]) > TOUR_ORNAMENT_DIFF  # the curl and the break in the gold line
    corner[..., 3] = np.where(keep, corner[..., 3], 0)
    ornament = np.hstack([corner[:, 4:16][:, ::-1], corner[:, 5:16]])  # with its mirror, merged on the gold line
    return line, ornament


def tour_join(end: np.ndarray, middle_edge: np.ndarray, inner_right: bool) -> np.ndarray:
    """A header end with its inner TOUR_JOIN columns blended, row by row, into the middle piece's edge column it meets
    (the left end's band is darker than the middle's: the step showed as a seam where the middle is stretched)."""
    e = end.astype(np.float32)
    w = np.linspace(0, 1, TOUR_JOIN + 1)[1:]  # 0 -> 1 towards the join
    cols = np.arange(e.shape[1] - TOUR_JOIN, e.shape[1]) if inner_right else np.arange(TOUR_JOIN)[::-1]
    for c, t in zip(cols, w, strict=True):
        e[:, c, :3] = e[:, c, :3] * (1 - t) + middle_edge[:, :3].astype(np.float32) * t
    return np.clip(e, 0, 255).round().astype(np.uint8)


def make_tour(ui: Path, out: Path) -> None:
    for folder, names in TOUR_ART:
        for name in names:
            trimmed(Image.open(bigger_copy(ui / folder, name))).save(out / f"{name}.png")
    head = {
        p: cv2.imread(str(out / f"keystonepassiveheader{p}.png"), cv2.IMREAD_UNCHANGED)
        for p in ("left", "middle", "right")
    }
    cv2.imwrite(str(out / "keystonepassiveheaderleft.png"), tour_join(head["left"], head["middle"][:, 0], True))
    cv2.imwrite(str(out / "keystonepassiveheaderright.png"), tour_join(head["right"], head["middle"][:, -1], False))

    def game(*parts: str) -> np.ndarray:
        """A game picture as it is (not cut: these line up by their own boxes), BGRA."""
        return cv2.imread(str(ui.joinpath("ingame", *parts)), cv2.IMREAD_UNCHANGED)

    def save(im: np.ndarray, name: str) -> None:
        cv2.imwrite(str(out / name), im)

    boss = ("mapdevicewindow", "bossselector")
    save(tour_clock(game(*boss, "progresstrackerbackground.png"), game("atlasscreen", "backgroundprogresstracker.png")),
         "tourclockface.png")  # fmt: skip
    save(game(*boss, "progresstrackertanglefill.png")[:TOUR_RING_BOX, :TOUR_RING_BOX], "tourclockfill.png")
    save(game(*boss, "progresstrackernotche.png")[: TOUR_NOTCH[0], : TOUR_NOTCH[1]], "tourclocknotch.png")
    save(tour_frame(game("mobile", "charactercreation", "skillselected.png")), "tourframe.png")
    save(tour_bars(game("mobile", "stash", "scrollframeselectionarrows.png")), "tourbars.png")
    line, ornament = tour_seams(cv2.imread(str(out / "stashframe9.png"), cv2.IMREAD_UNCHANGED))
    save(line, "tourseam.png")
    save(ornament, "tourseamtop.png")


MAKERS = {
    "tabs": make_tabs,
    "bar": make_bar,
    "frame": make_frame,
    "grain": make_grain,
    "close": make_close,
    "tooltip": make_tooltip,
    "tour": make_tour,  # (after frame: its seams are made from the panel frame)
}


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("what", nargs="*", help=f"what to make: {', '.join(MAKERS)} (default: all)")
    ap.add_argument("--ui", type=Path, help="the game's exported UI folder (with common/ and ingame/)")
    ap.add_argument("--trim", type=Path, nargs="+", help="game pictures to copy, cut to their art")
    ap.add_argument("--out", type=Path, default=OUT)
    a = ap.parse_args()
    if bad := [w for w in a.what if w not in MAKERS]:
        ap.error(f"nothing called {', '.join(bad)} (there are {', '.join(MAKERS)})")
    a.out.mkdir(parents=True, exist_ok=True)
    for p in a.trim or []:
        trimmed(Image.open(p)).save(a.out / p.name)
        print("trimmed", p.name)
    if a.trim and not a.what:
        return 0
    if a.ui is None:
        ap.error(f"--ui is needed to make {', '.join(MAKERS)}")
    for name in a.what or MAKERS:
        MAKERS[name](a.ui, a.out)
        print("made", name)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
