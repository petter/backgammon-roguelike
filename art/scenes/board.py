"""Pictures for the cards that move checkers, and for the shield that guards them."""

import math
import random

import materials as M
from mathutils import Euler, Vector
from nature import blades, breeze, haze, plant, rock
from nodes import glow, material
from pieces import CHECKER_R, arc, arrow, chain, checker
from shapes import ball, bezier, box, grid, group, lathe, mesh, modify, slab, tube
from studio import camera, lamp, mirrored, room, sky, spark, spotlight


def turned(rot):
    return Euler([math.radians(a) for a in rot]).to_matrix()


def meadow(seed=1, count=26000, keep=None, tone=((0.05, 0.17, 0.02), (0.22, 0.4, 0.05))):
    """Rolling grass, near blades and all, running back to soft hills."""

    def lie(x, y):
        return math.sin(x * 0.5 + 0.4) * 0.05 + math.sin(y * 0.7) * 0.06

    grid(60, 60, 60, 60, lambda x, y: lie(x, y) - 0.02 + max(0, y - 6) * 0.05 * (1 + 0.7 * math.sin(x * 0.22 + 1)),
         M.earth((0.09, 0.19, 0.035)))
    blades(count, (5.0, 3.6), 0.3, plant(*tone), seed, 0.013, lie, 0.7, keep)


def castle(mat, loc, scale):
    """A keep and its walls, for far off."""
    parts = [box((3.4, 0.5, 1.3), mat, (0, 0, 0.65), bevel=0)]
    parts += [box((0.24, 0.6, 0.26), mat, (i * 0.4 - 1.6, 0, 1.4), bevel=0) for i in range(9)]
    for x, r, h in ((-1.8, 0.5, 2.3), (0.3, 0.62, 2.9), (1.9, 0.46, 2.0)):
        parts.append(lathe([(0, h), (r * 1.14, h), (r * 1.14, h - 0.3), (r, h - 0.36), (r, 0)], mat, 24, (x, 0, 0)))
        parts += [box((0.2, 0.2, 0.26), mat, (x + r * math.cos(k * math.pi / 4), r * math.sin(k * math.pi / 4), h + 0.12), bevel=0) for k in range(8)]
    group(parts, loc, (0, 0, 0), scale)


def shield():
    """A steel shield planted before a lone checker: arrows have struck it, and none got past."""
    sky((1.0, 0.56, 0.24), (0.04, 0.08, 0.13), 1.0, clouds=((0.06, 0.06, 0.09), 5.0, 0.6), ambient=(0.1, 0.13, 0.16), low=0.02, high=0.15)
    meadow(3, 15000, keep=lambda x, y: y > -2.2)
    # Rank grass in tufts, thickest about the foot of the shield, and flowers in it.
    rng = random.Random(7)
    long_grass, straw = plant((0.045, 0.14, 0.02), (0.2, 0.36, 0.05)), plant((0.3, 0.26, 0.07), (0.6, 0.5, 0.16))
    spots = [(-0.55, -0.42), (-0.1, -0.5), (0.3, -0.2), (1.0, 0.1), (1.75, 0.5), (-1.7, -0.6), (-2.6, 0.4), (2.7, -0.5), (0.9, -1.3), (-1.0, -1.7), (2.2, -1.6), (-2.7, -1.4), (3.2, 1.2), (-3.4, 1.6)]
    for i, (x, y) in enumerate(spots):
        blades(130, (0.22, 0.16), rng.uniform(0.42, 0.62), straw if i % 4 == 2 else long_grass, 20 + i, 0.014, lean=0.8, loc=(x, y, -0.02))
    petals = [material("petal", Base_Color=c, Roughness=0.7) for c in ((0.82, 0.78, 0.66), (0.85, 0.5, 0.06), (0.5, 0.08, 0.07))]
    for i in range(46):
        x, y = rng.uniform(-3.6, 3.6), rng.uniform(-2.0, 2.6)
        ball(rng.uniform(0.02, 0.036), petals[i % 3], (x, y, rng.uniform(0.2, 0.36)), (1, 1, 0.6), detail=2)
    tall, wide = 2.0, 0.86

    def reach(v):
        return wide * (1 - max(0, (v - 0.36) / 0.64) ** 2.1) if v < 1 else 0.0

    def skin(s, v, lift=0.0):
        x = s * reach(v)
        return (x, -0.34 * math.cos(x / wide * 1.25) - lift, 1.02 - v * tall + 0.07 * (1 - abs(s)) * max(0, 1 - v * 7))

    n, m = 60, 40
    verts = [skin(j / m * 2 - 1, i / n) for i in range(n + 1) for j in range(m + 1)]
    faces = [(i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j) for i in range(n) for j in range(m)]

    def dented(t):
        smear = t.noise(3.4, detail=9, rough=0.65)
        nick = t.noise(5, t.coords(scale=(1, 1, 9), rot=(0, 0.7, 0)), detail=8, rough=0.7)
        return {"Base_Color": t.ramp(smear, [(0.35, (0.5, 0.52, 0.55)), (0.7, (0.2, 0.2, 0.21))]),
                "Roughness": t.ramp(smear, [(0.35, 0.2), (0.72, 0.42)]),
                "Normal": t.bump(t.math("ADD", t.math("MULTIPLY", t.noise(1.9, detail=2), 1.6), t.math("MULTIPLY", nick, 0.16)), 0.35, 0.12)}

    plate = mesh("shield", verts, faces, material("plate", dented, Metallic=1.0))
    modify(plate, "SOLIDIFY", thickness=0.06, offset=1)
    plate.data.shade_smooth()
    brass = M.gold((0.95, 0.6, 0.22), rough=0.24, worn=0.7)

    def band(points, half):
        rows = []
        for (s, v), (ds, dv) in points:
            for side, lift in ((-1, 0.012), (-0.8, 0.05), (0.8, 0.05), (1, 0.012)):
                rows.append(skin(max(-1, min(1, s + ds * half * side / max(0.2, reach(v)))), v + dv * half * side / tall, lift))
        k = len(points)
        obj = mesh("band", rows, [(i * 4 + j, i * 4 + j + 1, i * 4 + j + 5, i * 4 + j + 4) for i in range(k - 1) for j in range(3)], brass)
        obj.data.shade_smooth()
        return obj

    parts = [plate,
             band([((0, i / 40 * 0.985), (1, 0)) for i in range(41)], 0.105),
             band([((i / 30 * 2 - 1, 0.36), (0, 1)) for i in range(31)], 0.105)]
    edge = [skin(-1, i / 40) for i in range(41)] + [skin(1, 1 - i / 40) for i in range(1, 41)] + [skin(1 - i / 20, 0) for i in range(1, 20)]
    parts.append(tube(edge, 0.05, M.iron((0.09, 0.09, 0.1), 0.25, 0.3), closed=True, sides=8))
    hub = skin(0, 0.36, 0.05)
    parts.append(lathe([(0.235, 0), (0.23, 0.035), (0.19, 0.05), (0.165, 0.11), (0.1, 0.17), (0, 0.19)], brass, loc=hub, rot=(90, 0, 0), sharp=50))
    for s, v in [(-0.8, 0.09), (0.8, 0.09), (-0.8, 0.27), (0.8, 0.27), (-0.8, 0.46), (0.8, 0.46), (-0.74, 0.64), (0.74, 0.64),
                 (0, 0.1), (0, 0.6), (0, 0.8), (-0.6, 0.36), (0.6, 0.36)]:
        parts.append(ball(0.04, brass, skin(s, v, 0.045 if s == 0 or v == 0.36 else 0.0), detail=3))
    stand, lean = Vector((-0.42, 0, 0.9)), (-9, 5, 15)
    group(parts, stand, lean)
    for s, v, way, long in ((-0.52, 0.25, (-0.75, -0.62, 0.62), 1.35), (-0.4, 0.66, (-0.85, -0.5, 0.42), 1.25), (0.58, 0.24, (0.62, -0.55, 0.8), 1.2)):
        arrow(stand + turned(lean) @ Vector(skin(s, v)), way, long)
    # Those that fell short.
    for x, y, way, long in ((1.42, -0.9, (0.2, -0.3, 0.9), 0.8), (-1.5, -0.9, (-0.32, -0.2, 0.9), 0.72)):
        arrow(Vector((x, y, 0.0)), way, long)
    checker(False, (0.98, 0.7, 0.5), (72, 0, 14), 0.66)
    castle(material("far stone", Base_Color=(0.07, 0.08, 0.1), Roughness=1.0), (4.6, 26, 1.0), 1.15)
    haze((22, 6, 3.4), (0, 15, 0.6), 0.5, (1, 0.7, 0.48), 0.5, 0.25)
    eye = (0, -8.8, 1.35)
    # The sun is low on the left: it rakes the shield and the hills, and rims them from behind.
    lamp((-16, 2, 9), (3, 16, 0), 6, 6500, (1, 0.72, 0.42))
    lamp((-5.0, -3.0, 3.6), (0, 0, 0.8), 1.2, 1050, (1, 0.8, 0.5))
    lamp((4.4, 4.0, 2.6), (0, 0, 0.8), 1.8, 900, (1, 0.62, 0.3))
    lamp((3.0, -5.0, 3.0), (0, 0, 0.8), 2.5, 60, (0.6, 0.8, 1.0))
    mirrored((-0.7, -0.3, 1.1), turned(lean) @ Vector((-0.42, -0.9, 0)), 90, (0.9, 3.0), 4.0, (1, 0.92, 0.76), eye)
    camera(eye, (0.02, 0, 0.93), lens=74, fstop=2.0, focus=(-0.4, -0.35, 1.0))
    return {"bloom": 0.2, "vignette": 0.26}


def lashed(apart, around, steps=36):
    """A path in a figure of eight round two discs, each with its middle `apart` from the crossing."""
    slip = math.degrees(math.acos(around / apart))
    path = []
    for up in (1, -1):
        for i in range(steps + 1):
            a = math.radians(-90 + slip + (360 - 2 * slip) * i / steps)
            path.append((around * math.cos(a), up * (apart + around * math.sin(a)), 0))
    return [*path, path[0]]


def tandem():
    """Two checkers of one point, bound by a gold chain, fly as one to an empty point."""
    sky((0.03, 0.02, 0.02), (0.01, 0.01, 0.015), 1.0, ambient=(0.045, 0.045, 0.06))
    pitch, at = 2.2, Vector((-0.4, -0.12, 1.5))
    grid(26, 18, 1, 1, lambda x, y: 0, M.points(pitch=pitch, near=-4.4, far=4.8))
    apart = CHECKER_R + 0.12
    metal = M.gold((1.0, 0.68, 0.22), 0.16, 0.3)
    gem = material("gem", Base_Color=(0.45, 0.004, 0.012), Roughness=0.03, Transmission_Weight=0.6, IOR=1.7, Emission_Color=(0.6, 0.0, 0.02), Emission_Strength=0.35)
    pair = [checker(False, (0, apart, 0), (0, 0, 20)), checker(False, (0, -apart, 0), (0, 0, 70), 1.0, M.ivory(seed=4)),
            *chain(lashed(apart, CHECKER_R + 0.08), metal, 0.36, 0.26, 0.075, roll=45),
            lathe([(0, 0.15), (0.14, 0.12), (0.21, 0.03), (0.0, -0.1)], gem, 8, (0, 0, 0.24), (0, 0, 0), 5),
            lathe([(0.2, -0.14), (0.3, -0.14), (0.3, 0.05), (0.22, 0.08), (0.2, 0.03)], metal, 48, (0, 0, 0.22), (0, 0, 0), 30)]
    group([group(pair, rot=(14, 0, 0), scale=0.96)], at, (0, 0, -20))
    # Where they will come down, marked in light as the board marks it.
    there = glow("there", (1.0, 0.36, 0.03), 1.9)
    for y in (-2.36, -0.5):
        lathe(arc(CHECKER_R, 0, 0.028, 0, 360, 10), there, 96, (pitch, y, 0.03), (0, 0, 0), 80).visible_shadow = False
    spotlight((2.6, 0.8, 7), (pitch, -1.45, 0), 3400, 27, 0.8, (1, 0.72, 0.32), 0.05)
    for up, seed in ((0.9, 4), (-0.95, 9)):
        end = at + Vector((-0.4, up, 0))
        breeze([(-5.2, up - 1.3, 0.15), (-4.6, up - 0.7, 1.1), (-2.8, up + 0.1, 1.9), end], 1.0, (1.0, 0.5, 0.09), 1.7, 1.0, seed, face=(0, -0.7, 0.7))
        breeze([(-4.3, up - 1.1, 0.15), (-3.7, up - 0.6, 0.8), (-2.0, up + 0.1, 1.5), end], 0.6, (1, 0.74, 0.3), 2.0, 0.95, seed + 20, face=(0, -0.7, 0.7))
    rng = random.Random(5)
    ember = glow("ember", (1.0, 0.6, 0.14), 6)
    for _ in range(70):
        t = rng.random()
        spot = (-4.9 + 3.4 * t, rng.gauss(0, 1.0) - 0.9 * (1 - t), 0.2 + 1.5 * t + rng.gauss(0, 0.35))
        ball(rng.choice((0.009, 0.012, 0.016, 0.026)), ember, spot, detail=2).visible_shadow = False
    lamp((-3.8, -3.0, 7.0), (-0.3, 0, 1.2), 1.0, 700, (1, 0.9, 0.74))
    lamp((4.4, 4.2, 4.0), (-0.3, 0, 1.4), 1.6, 800, (0.55, 0.72, 1.0))
    lamp((-3.2, 2.0, 1.6), (-0.3, 0, 1.4), 0.8, 160, (1, 0.62, 0.2))
    room(24, (1, 0.8, 0.5), far=8, height=4)
    camera((0.2, -9.4, 9.8), (0.2, -0.12, 0.5), lens=60, fstop=2.8, focus=(-0.4, -0.5, 1.7))
    return {"bloom": 0.32, "threshold": 0.74, "vignette": 0.26}


def nightcap(loc, rot, scale=1.0):
    """A striped nightcap with a fleece brim, its tip flopped over to the left."""

    def knit(t):
        along = t.node("ShaderNodeSeparateXYZ", {0: t.node("ShaderNodeTexCoord").outputs["UV"]}).outputs["X"]
        blue, cream = (0.025, 0.09, 0.42), (0.86, 0.82, 0.74)
        band = t.math("FRACT", t.math("MULTIPLY", along, 5.0))
        return {"Base_Color": t.ramp(band, [(0.0, blue), (0.49, blue), (0.53, cream), (0.97, cream), (1.0, blue)]),
                "Normal": t.bump(t.noise(40, detail=5, rough=0.7), 0.8, 0.05)}

    wool = material("wool", knit, Roughness=0.95, Sheen_Weight=0.5)
    fleece = material("fleece", lambda t: {"Normal": t.bump(t.noise(26, detail=6, rough=0.75), 1.0, 0.08)},
                      Base_Color=(0.9, 0.87, 0.8), Roughness=1.0, Sheen_Weight=0.8)
    path = bezier([(0, 0, -0.05), (0, 0, 0.55), (0.12, 0, 1.3), (-0.4, -0.1, 1.3), (-0.95, -0.2, 1.25), (-1.16, -0.3, 0.85), (-1.2, -0.35, 0.45)], 18)
    parts = [tube(path, 1.0, wool, taper=lambda t: 0.58 * (1 - 0.82 * t**0.8), sides=14)]
    for i in range(26):
        a = 2 * math.pi * i / 26
        parts.append(ball(0.14, fleece, (0.6 * math.cos(a), 0.6 * math.sin(a), 0.03 + 0.02 * math.sin(a * 5)), (1.2, 1.2, 0.95), detail=3))
    parts.append(rock(0.21, fleece, 3, tuple(Vector(path[-1]) + Vector((0, 0, -0.1))), rough=0.35))
    return group(parts, loc, rot, scale)


def moonlit(x, z, far):
    """A window in a dark wall, with a full moon low in its left half."""
    wall = material("wall", Base_Color=(0.02, 0.022, 0.035), Roughness=1.0)
    grid(40, 16, 1, 1, lambda x, y: 0, wall, (0, far, 4), (90, 0, 0))

    def night(t):
        across, up = t.math("SUBTRACT", t.axis("X"), -1.0), t.math("SUBTRACT", t.axis("Y"), -1.12)
        away = t.math("SQRT", t.math("ADD", t.math("MULTIPLY", across, across), t.math("MULTIPLY", up, up)))
        cloud = t.math("MULTIPLY", t.math("SUBTRACT", t.noise(0.9, detail=6, rough=0.6, warp=0.4), 0.5), 0.9)
        return t.ramp(t.math("ADD", t.math("MULTIPLY", away, 0.3), cloud),
                      [(0.12, (0.1, 0.24, 0.5)), (0.5, (0.025, 0.075, 0.24)), (0.95, (0.008, 0.02, 0.085))])

    grid(5.2, 5.0, 1, 1, lambda x, y: 0, glow("night", night, 1.0), (x, far - 0.2, z), (90, 0, 0))
    moon = glow("moon", lambda t: t.ramp(t.noise(1.5, detail=5, rough=0.6), [(0.4, (0.42, 0.44, 0.44)), (0.56, (0.95, 0.92, 0.78))]), 1.7)
    lathe([(0, 0), (0.66, 0)], moon, 64, (x - 1.0, far - 0.3, z - 1.15), (90, 0, 0))
    frame = material("frame", Base_Color=(0.012, 0.01, 0.012), Roughness=0.8)
    for right, up, wide, tall in ((0, 0, 0.18, 5.2), (0, 0.2, 5.2, 0.16), (-2.6, 0, 0.3, 5.4), (2.6, 0, 0.3, 5.4), (0, 2.6, 5.5, 0.3), (0, -2.6, 5.9, 0.4)):
        box((wide, 0.3, tall), frame, (x + right, far - 0.5, z + up), bevel=0.02)


def quiet_step():
    """The last checker slips one point on by moonlight, past a stack asleep in its nightcap."""
    sky((0.03, 0.05, 0.1), (0.006, 0.01, 0.03), 1.0, ambient=(0.02, 0.035, 0.075))
    grid(26, 18, 1, 1, lambda x, y: 0, M.points(pitch=2.2, near=-4.4, far=4.8))
    box((40, 0.6, 1.0), M.wood((0.2, 0.08, 0.035), (0.05, 0.018, 0.01), 0.4, seed=5), (0, 5.3, 0.3), bevel=0.08)
    moonlit(-3.4, 3.3, 13.0)
    # Where it stood, and the air it stirs.
    lathe(arc(CHECKER_R, 0, 0.024, 0, 360, 10), glow("left", (0.3, 0.62, 1.0), 1.1), 96, (-2.2, -0.9, 0.03), sharp=80).visible_shadow = False
    checker(False, (-0.35, -0.9, 0.95), (12, 16, 0))
    for y, seed in ((-1.37, 3), (-0.85, 5), (-0.45, 8)):
        breeze([(-3.0, y, 0.08), (-2.3, y, 0.4), (-1.6, y + 0.05, 1.0), (-0.5, y + 0.05, 1.0)], 0.5, (0.6, 0.82, 1.0), 1.3, 0.75, seed, face=(0, -0.7, 0.7))
    for i in range(3):
        checker(True, (2.2 + 0.05 * (i % 2), 0.3, 0.21 + i * 0.42), (0, 0, i * 40))
    nightcap((2.2, 0.3, 1.3), (6, -8, -10))
    spotlight((-7.5, 5.0, 8.5), (0.0, -0.4, 0.4), 15000, 40, 0.5, (0.55, 0.76, 1.0), 0.25)
    lamp((-3.6, -5.4, 5.2), (0.2, -0.4, 0.6), 1.0, 330, (0.82, 0.9, 1.0))
    lamp((5.2, -2.6, 2.8), (2.0, 0, 1.0), 0.9, 170, (1, 0.72, 0.46))
    lamp((5.0, 4.0, 4.0), (2.1, 0, 1.2), 1.2, 420, (0.5, 0.7, 1.0))
    room(8, (0.8, 0.9, 1.0), far=8, height=4)
    camera((0.0, -10.0, 3.3), (0.05, 0, 1.3), lens=54, fstop=2.0, focus=(-0.35, -1.5, 1.0))
    return {"bloom": 0.26, "threshold": 0.72, "vignette": 0.24}


def quake():
    """The board splits open over fire, and the checkers are thrown."""
    sky((0.03, 0.016, 0.03), (0.006, 0.004, 0.012), 1.0, ambient=(0.035, 0.03, 0.05))
    baize, dirt = M.points(), M.earth((0.12, 0.06, 0.03), lumps=1.0)
    rng = random.Random(21)
    fault = [(-0.05 + rng.uniform(-0.3, 0.3) * (1 if i % 2 else -1) * (0.7 + 0.3 * (i < 7)), -3.6 + i * 0.5) for i in range(17)]

    def side(sign, wide, tilt, shift, turn):
        edge = [(x + sign * wide * (1.25 - i / 17 * 0.95), y) for i, (x, y) in enumerate(fault)]
        ring = [*edge, (edge[-1][0], 4.6), (sign * 9, 4.6), (sign * 9, -3.6)][::-sign]
        end = edge[-1][0] * sign
        rail = M.wood((0.26, 0.1, 0.04), (0.06, 0.02, 0.01), 0.4, seed=5 + sign)
        group([slab(ring, 0.1, baize, bevel=0.015), slab(ring, 1.9, dirt, bevel=0.0, loc=(0, 0, -1.02)),
               box((9 - end, 0.5, 0.62), rail, (sign * (9 + end) / 2, 4.75, 0.2), bevel=0.06)], shift, (0, tilt, turn))

    side(-1, 0.5, 5.5, (0, 0, 0.1), 1)
    side(1, 0.5, -7.5, (0.05, 0, 0.12), -1.5)
    lava = material("deep", lambda t: {"Emission_Color": t.ramp(t.noise(1.7, detail=9, rough=0.7), [(0.36, (0.05, 0.004, 0.0)), (0.5, (0.8, 0.08, 0.005)), (0.6, (1.0, 0.3, 0.03)), (0.7, (1.0, 0.62, 0.2))])},
                    Base_Color=(0.02, 0.01, 0.01), Emission_Strength=3.0)
    grid(5, 14, 6, 20, lambda x, y: -0.95, lava)
    for i in range(1, 15, 2):
        spark((fault[i][0], fault[i][1] + 0.2, -0.35), 46, (1, 0.32, 0.07), 0.25)
    for i in range(64):
        up = rng.random() ** 1.4
        at = (rng.gauss(0, 0.6) * (0.7 + up), rng.uniform(-2.4, 2.4), 0.1 + up * 1.9)
        # None in front of a checker: two of them there would make a face.
        if abs(at[0]) < 0.62:
            rock(rng.uniform(0.03, 0.15) * (1.15 - up * 0.6), dirt, i, at, [rng.uniform(0, 360) for _ in range(3)], rough=0.6, detail=2)
    checker(False, (-1.2, -0.5, 1.12), (52, -26, 0), 0.72)
    checker(True, (1.2, -0.1, 1.5), (58, 32, 0), 0.74)
    checker(False, (0.12, 1.4, 1.86), (40, 14, 0), 0.54, M.ivory(seed=5))
    haze((2.6, 7, 3.4), (0, 1.0, 0.9), 0.5, (1.0, 0.6, 0.42), 1.5, 0.5)
    lamp((-3.8, -3.4, 5.4), (0, 0, 0.8), 1.4, 300, (1, 0.93, 0.84))
    lamp((4.0, 3.6, 3.4), (0, 0, 1.0), 1.6, 420, (0.55, 0.6, 1.0))
    lamp((-4.0, 3.6, 3.0), (0, 0, 1.0), 1.4, 260, (1.0, 0.75, 0.5))
    camera((0, -9.4, 3.9), (0.0, 0.2, 0.72), lens=72, fstop=2.4, focus=(0, -0.5, 1.0))
    return {"bloom": 0.36, "threshold": 0.72, "samples": 160}


SCENES = {
    "shield": shield,
    "tandem": tandem,
    "quietStep": quiet_step,
    "quake": quake,
}
