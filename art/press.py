"""
The flat artwork of a card, before any light falls on it: what is inked, what is stamped in
foil, and how deep each part is pressed. All measures are in em, as in src/ui/card.css, so the
print lines up with the words set over it.
"""

import math

import numpy as np

WIDE, TALL = 11.54, 16.3
BORDER = 0.46
LEFT, RIGHT = 0.9, WIDE - 0.9
# Top and bottom of each panel. The same numbers place the words in src/ui/card.css.
NAME, ART, RAIL, RULES = (0.88, 2.48), (2.72, 8.72), (8.72, 10.02), (10.24, 14.92)
SMALL = (15.15, 15.68)
GEM = (RIGHT - 0.62, sum(RAIL) / 2)

DOTS = 100
W, H = round(WIDE * DOTS), round(TALL * DOTS)
Y, X = (np.mgrid[0:H, 0:W].astype(np.float32) + 0.5) / DOTS
MID = (WIDE / 2, TALL / 2)


def tone(code):
    return np.array([int(code[i : i + 2], 16) / 255 for i in (1, 3, 5)], dtype=np.float32)


def box(x0, y0, x1, y1, r=0.0):
    """Distance to a rounded rectangle: negative inside, positive outside."""
    dx = np.abs(X - (x0 + x1) / 2) - (x1 - x0) / 2 + r
    dy = np.abs(Y - (y0 + y1) / 2) - (y1 - y0) / 2 + r
    return np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - r


def ticket(x0, y0, x1, y1, r):
    """A rectangle with a quarter circle bitten out of each corner, like an old label."""
    dx = (x1 - x0) / 2 - np.abs(X - (x0 + x1) / 2)
    dy = (y1 - y0) / 2 - np.abs(Y - (y0 + y1) / 2)
    return np.maximum(np.maximum(-dx, -dy), r - np.hypot(dx, dy))


def disc(x, y, r):
    return np.hypot(X - x, Y - y) - r


def line(d, width, inset=0.0):
    """A line of the given width running round a shape, `inset` inside its edge."""
    return np.abs(d + inset) - width / 2


def cover(d):
    """How much of each dot a shape covers, with a smooth edge."""
    return np.clip(0.5 - d * DOTS, 0, 1)


def fractal(seed, rough=1.6, stretch=1.0, finest=0.0):
    """Cloudy noise, 0 on average. A higher `rough` means bigger, softer clouds."""
    rng = np.random.default_rng(seed)
    fy, fx = np.fft.fftfreq(H)[:, None], np.fft.rfftfreq(W)[None, :]
    f = np.hypot(fy * stretch, fx)
    f[0, 0] = 1
    keep = f ** -rough * np.exp(-((f * finest * DOTS) ** 2))
    keep[0, 0] = 0
    noise = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((H, W))) * keep, s=(H, W))
    return (noise / noise.std()).astype(np.float32)


def rays(cx, cy, inner, outer, count, turn=0.0):
    """
    The long points of a backgammon board set in a ring, tips outward. Gives the distance to
    the nearest one and which it is.
    """
    a = np.arctan2(Y - cy, X - cx) + turn
    far = np.hypot(X - cx, Y - cy)
    step = 2 * math.pi / count
    index = np.round(a / step)
    aside = np.abs(a - index * step) * far
    half = math.pi * inner / count * np.clip(1 - (far - inner) / (outer - inner), 0, 1)
    return np.maximum(np.maximum(aside - half, inner - far), far - outer), index.astype(int) % count


def teeth(edge, pitch, deep, low):
    """
    A row of small points all round the inside of a rectangle, tips inward. Along the bottom
    they are only `low`, clear of the small print above them. Gives the distance to them, which
    point each dot is on, and whether it is on the half that looks at the lamp.
    """
    x0, y0, x1, y1 = edge
    dx, dy = np.minimum(X - x0, x1 - X), np.minimum(Y - y0, y1 - Y)
    deep = np.where((dy <= dx) & (Y > MID[1]), low, deep)
    along = np.where(dx < dy, (Y - y0) / ((y1 - y0) / round((y1 - y0) / pitch)), (X - x0) / ((x1 - x0) / round((x1 - x0) / pitch)))
    into = np.minimum(dx, dy)
    slope = 1 - np.abs(2 * (along % 1) - 1)
    # A hundred for each side, so that no two points have the same number.
    side = 2 * (dx < dy) + np.where(dx < dy, X > MID[0], Y > MID[1])
    return (into - deep * slope) * 0.6, np.floor(along).astype(int) + 100 * side, along % 1 < 0.5


def lamps(seed):
    """What thin lines of silver mirror of a room: a few lamps, and the dark between them."""
    at = 0.86 * X + 0.5 * Y + 0.3 * fractal(seed, 1.9)
    hung = ((1.2, 0.8), (3.6, 0.25), (6.6, 1.1), (9.6, 0.3), (12.0, 0.7), (15.4, 1.2), (17.6, 0.3))
    return 0.42 + 0.58 * np.clip(sum(np.exp(-(((at - x) / wide) ** 2)) for x, wide in hung), 0, 1)


class Sheet:
    """One side of a card on the press."""

    def __init__(self, paper, seed):
        self.ink = np.empty((H, W, 3), dtype=np.float32)
        self.ink[:] = paper
        self.foil = np.zeros((H, W), dtype=np.float32)
        self.relief = np.zeros((H, W), dtype=np.float32)
        # Where foil is cut so that it is turned from what the foil round it mirrors, and where it is
        # of a plainer kind than the rest.
        self.turned = np.zeros((H, W), dtype=np.float32)
        self.plain = np.zeros((H, W), dtype=np.float32)
        self.seed = seed

    def lay(self, where, color, density=1.0):
        """Prints ink. It covers any foil already there."""
        k = (where * density)[..., None]
        self.ink = self.ink * (1 - k) + color * k
        self.foil *= 1 - where * density

    def stamp(self, where, color, depth=0.0):
        """Stamps foil, pressed a little into the card."""
        k = where[..., None]
        self.ink = self.ink * (1 - k) + color * k
        self.foil = np.maximum(self.foil * (1 - where), where)
        self.relief -= where * depth


INK = tone("#1c1511")
PAPER = tone("#efe7d6")

# Frame ink, dark and light, and how much metal is in it; the rail; the edging round the
# panels, and whether it is foil.
STYLES = {
    "common": {"frame": ("#6c675d", "#8b8578"), "rail": "#2c2823", "edge": "#ded6c4", "gem": "#e9e6df"},
    "uncommon": {"frame": ("#214a29", "#3a7140"), "rail": "#17261a", "edge": "#b9d3a6", "gem": "#3fc03a"},
    "rare": {"frame": ("#163765", "#2a5d9f"), "rail": "#121e30", "edge": "#dfe3ea", "gem": "#1c78d6", "foil": True, "metal": 0.5, "shine": "#3f77c4"},
    "epic": {"frame": ("#43246a", "#7440ac"), "rail": "#221632", "edge": "#e6e4ec", "gem": "#a13ce6", "foil": True, "metal": 0.7, "shine": "#8f5bd2"},
    "legendary": {"frame": ("#cb9c4a", "#e0b660"), "rail": "#2c1a0b", "edge": "#f3d48c", "gem": "#ff8412", "foil": True, "metal": 1.0},
}


def parchment(sheet, shape, seed):
    """A pale panel for words, browner toward its edges."""
    stain = fractal(seed, 2.0) * 0.005 + fractal(seed + 1, 0.9) * 0.008
    rim = np.exp(np.minimum(shape, 0) / 0.42) * 0.09
    base = tone("#f5ead0") * (1 + stain - rim)[..., None]
    base[..., 2] -= rim * 0.10
    sheet.lay(cover(shape), base)


def front(rarity):
    """The face of a card with everything on it but the picture and the words."""
    style = STYLES[rarity]
    seed = 100 + 10 * list(STYLES).index(rarity)
    sheet = Sheet(PAPER, seed)
    dark, light = (tone(c) for c in style["frame"])
    edge = tone(style["edge"])
    gold, holo = rarity == "legendary", rarity == "epic"
    if holo:
        # Its lines are silver that does not split the light as the frame does: what they mirror is printed.
        edge = edge * lamps(seed + 8)[..., None]

    rect = (BORDER, BORDER, WIDE - BORDER, TALL - BORDER)
    frame = box(*rect, 0.3)
    cloth = np.clip(0.5 + 0.17 * fractal(seed, 1.9) + 0.1 * fractal(seed + 1, 0.7), 0, 1)[..., None]
    base = dark + (light - dark) * cloth
    shine = tone(style.get("shine", "#000000"))
    row, which, sunny = teeth(rect, 0.427, 0.3, 0.15)
    odd = which % 2
    point = np.where(odd[..., None] == 1, light * 1.22, dark * 0.72)
    sheet.lay(cover(frame), base)
    if not gold:
        sheet.lay(cover(frame) * cover(row), np.clip(point, 0, 1), 0.42)
    sheet.foil += cover(frame) * style.get("metal", 0.0)
    # What is below the rules is kept clear for small print.
    foot = RULES[1] + 0.15 - Y
    if gold:
        # Engraving: every other point is cut to a ridge, one side bright and the other in shade.
        carved = cover(np.maximum(frame, -foot))
        cut = carved * cover(row) * (odd == 1)
        sheet.relief -= cut * 0.03
        sheet.ink *= 1 + (cut * np.where(sunny, 0.12, -0.5))[..., None]
        # The foot is stamped less smooth than the rest, or a dark band would drown the small print.
        sheet.turned = np.maximum(cut * 0.9, cover(np.maximum(frame, foot)) * 0.65)
        sheet.lay(carved * cover(np.abs(row) - 0.013), tone("#4a2c08"), 0.55)
        sheet.lay(cover(np.maximum(frame, np.abs(foot) - 0.016)), tone("#5a3208"), 0.62)
    elif style.get("foil"):
        # Every other point is foil of the frame's own colour, seen only where light falls on it.
        cut = cover(frame) * cover(row + 0.012) * (odd == 1)
        sheet.stamp(cut, shine, 0.012)
        if holo:
            # These are cut like stones: each side of a point is turned its own way.
            sheet.turned = cut * np.random.default_rng(seed + 9).uniform(0, 1.2, (400, 2))[which, sunny.astype(int)]
            sheet.ink *= 1 + (cut * np.where(sunny, 0.3, -0.5))[..., None]
            sheet.relief -= cut * ~sunny * 0.012
    split = sheet.foil.copy()

    def edging(shape, wide=0.1):
        if style.get("foil"):
            sheet.stamp(cover(line(shape, wide, -wide / 2 - 0.02)), edge, 0.02)
            sheet.lay(cover(line(shape, 0.03, -wide - 0.035)), INK, 0.65)
        else:
            sheet.lay(cover(line(shape, wide * 0.7, -wide / 2 - 0.02)), edge, 0.9)
        sheet.lay(cover(line(shape, 0.035)), INK, 0.9)

    edging(frame, 0.085)
    if style.get("foil") and not gold:
        # Small print cannot be read off a mirror, so the frame stands on a foot of flat ink.
        sheet.lay(cover(np.maximum(frame, foot)), base * 0.62)
        sheet.stamp(cover(np.maximum(frame, np.abs(foot) - 0.022)), edge)
    name, rules = ticket(LEFT, *(NAME[0],), RIGHT, NAME[1], 0.2), ticket(LEFT, RULES[0], RIGHT, RULES[1], 0.24)
    for shape, k in ((name, 3), (rules, 5)):
        parchment(sheet, shape, seed + k)
        edging(shape)
    for shape, inset in ((name, 0.13), (rules, 0.15)):
        sheet.lay(cover(line(shape, 0.022, inset)), tone("#8a6a3c"), 0.55)
    # The picture and the rail below it share one outline.
    window = box(LEFT, ART[0], RIGHT, RAIL[1], 0.06)
    edging(window)
    sheet.lay(cover(window), INK)
    rail = box(LEFT + 0.03, RAIL[0], RIGHT - 0.03, RAIL[1] - 0.03, 0.04)
    sheet.lay(cover(rail), tone(style["rail"]) * (1 + 0.05 * fractal(seed + 7, 1.2))[..., None])
    across = np.maximum(box(LEFT + 0.03, RAIL[0] - 0.035, RIGHT - 0.03, RAIL[0] + 0.035), -1)
    if style.get("foil"):
        sheet.stamp(cover(across), edge, 0.01)
    else:
        sheet.lay(cover(across), edge, 0.75)
    gem(sheet, tone(style["gem"]), edge, bool(style.get("foil")))
    if holo:
        sheet.plain = np.clip((sheet.foil - split) / (1 - style["metal"]), 0, 1)
    worn(sheet, seed)
    return sheet


def gem(sheet, color, edge, foil):
    """
    The rarity mark at the end of the rail: a cut stone, engraved. Flat ink, with the cuts drawn
    as hairlines and the facets away from the lamp hatched, closer the darker they are.
    """
    x, y = GEM
    dx, dy = X - x, Y - y
    out = (np.abs(dx) + np.abs(dy)) / math.sqrt(2)
    stone, table = out - 0.27, out - 0.13
    if foil:
        sheet.stamp(cover(stone - 0.09), edge, 0.015)
        sheet.lay(cover(stone - 0.025), INK)
    else:
        sheet.lay(cover(stone - 0.05), INK)
        sheet.lay(cover(line(stone, 0.03, -0.05)), edge, 0.6)
    face = cover(stone)
    sheet.lay(face, color)
    outer = np.clip(cover(-table), 0, 1) * face
    # Paper shows through the ink on the facet that looks at the lamp, and a little on the top.
    sheet.lay(outer * ((dx < 0) & (dy < 0)), PAPER, 0.5)
    sheet.lay(cover(table), PAPER, 0.16)
    for shade, pitch in (((dx >= 0) & (dy < 0), 0.052), ((dx < 0) & (dy >= 0), 0.052), ((dx >= 0) & (dy >= 0), 0.034)):
        hatch = np.abs((dy + 0.35 * dx) / pitch % 1 - 0.5) * pitch - 0.0085
        sheet.lay(outer * shade * cover(hatch), INK, 0.62)
    cuts = np.minimum(np.abs(table), np.where(table > 0, np.minimum(np.abs(dx), np.abs(dy)), 1)) - 0.011
    sheet.lay(face * cover(cuts), INK, 0.7)


def worn(sheet, seed):
    """A card that has been held: a trace of dirt on the cut, and flat right up to it."""
    rim = box(0, 0, WIDE, TALL, 0.58)
    soil = np.exp(rim / 0.05) * (0.06 + 0.05 * fractal(seed + 9, 1.3))
    sheet.ink *= np.clip(1 - np.clip(soil, 0, 0.3)[..., None] * np.array([0.8, 1.0, 1.3], dtype=np.float32), 0, 1)


def back():
    """The back: points of the board wheeling round a die, on a field of petals."""
    sheet = Sheet(PAPER, 900)
    dark, light, cream = tone("#5b0f1b"), tone("#7f1a28"), tone("#f0e4cb")
    panel = box(BORDER, BORDER, WIDE - BORDER, TALL - BORDER, 0.3)
    cloth = np.clip(0.5 + 0.2 * fractal(901, 1.8), 0, 1)[..., None]
    red = dark + (light - dark) * cloth
    sheet.lay(cover(panel), red)
    sheet.lay(cover(line(panel, 0.075, 0.2)), cream)
    sheet.lay(cover(line(panel, 0.03, 0.34)), cream, 0.9)
    field = box(BORDER + 0.44, BORDER + 0.44, WIDE - BORDER - 0.44, TALL - BORDER - 0.44, 0.1)
    inside = cover(field)

    # Overlapping circles make four-petalled flowers.
    cols, rows = 9, 13
    cw, ch = (WIDE - 2 * BORDER - 0.88) / cols, (TALL - 2 * BORDER - 0.88) / rows
    u, v = (X - BORDER - 0.44) / cw, (Y - BORDER - 0.44) / ch
    best = np.full_like(X, 9.0)
    for ox, oy in ((0, 0), (0.5, 0.5)):
        du, dv = u + ox - np.round(u + ox), v + oy - np.round(v + oy)
        for sx in (-1, 0, 1):
            for sy in (-1, 0, 1):
                best = np.minimum(best, np.abs(np.hypot(du + sx, dv + sy) - 0.7071))
    lattice = best * (cw + ch) / 2
    sheet.lay(inside * cover(lattice - 0.026), cream, 0.62)
    du, dv = (u + 0.5) - np.round(u + 0.5), (v + 0.5) - np.round(v + 0.5)
    sheet.lay(inside * cover(np.hypot(du * cw, dv * ch) - 0.075), cream, 0.8)

    def wheel(x, y, hub, tip, rim, count, turn=0.0):
        zone = disc(x, y, rim)
        sheet.lay(inside * cover(zone), red * 0.86)
        sheet.lay(inside * cover(line(zone, 0.09, 0.05)), cream)
        sheet.lay(inside * cover(line(zone, 0.03, 0.19)), cream, 0.9)
        point, index = rays(x, y, hub, tip, count, turn)
        odd = index % 2 == 1
        sheet.lay(inside * cover(point) * odd, cream)
        sheet.lay(inside * cover(np.abs(point + 0.02) - 0.02) * ~odd, cream, 0.95)
        sheet.lay(inside * cover(line(disc(x, y, hub), 0.06, -0.02)), cream)

    wheel(*MID, 1.42, 3.05, 3.4, 24)
    for x in (BORDER + 0.44, WIDE - BORDER - 0.44):
        for y in (BORDER + 0.44, TALL - BORDER - 0.44):
            wheel(x, y, 0.72, 1.75, 2.0, 24)
    # The die at the hub reads the same either way up.
    x, y = MID
    turned = math.sqrt(0.5)
    dx, dy = (X - x) * turned + (Y - y) * turned, (Y - y) * turned - (X - x) * turned
    side = 0.72
    die = np.hypot(np.maximum(np.abs(dx) - side + 0.2, 0), np.maximum(np.abs(dy) - side + 0.2, 0)) - 0.2
    sheet.lay(cover(die), cream)
    sheet.lay(cover(line(die, 0.03, 0.09)), dark, 0.8)
    for px, py in ((0, 0), (-0.36, -0.36), (0.36, -0.36), (-0.36, 0.36), (0.36, 0.36)):
        sheet.lay(cover(np.hypot(dx - px, dy - py) - 0.125), dark)
    sheet.lay(cover(line(field, 0.05)), cream)
    worn(sheet, 900)
    return sheet
