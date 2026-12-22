"""Pictures for the cards that move checkers, and for the wards that guard them."""

import math
import random

import materials as M
from mathutils import Euler, Vector
from nature import blades, bokeh, breeze, haze, plant, rock, wisp
from nodes import glow, material
from pieces import CHECKER_R, arc, arrow, chain, checker
from shapes import ball, box, cut, grid, group, lathe, mesh, modify, slab, tube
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
    sky((1.0, 0.62, 0.28), (0.03, 0.1, 0.15), 1.0, clouds=((0.05, 0.1, 0.14), 7.0, 0.52), ambient=(0.1, 0.13, 0.16), low=0.02, high=0.13)
    meadow(3, keep=lambda x, y: y > -2.2)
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
    checker(False, (1.32, 0.95, 0.42), (74, 0, -16), 0.62)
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


def horseshoe():
    """An iron horseshoe nailed to an old post, points up to hold the luck in."""
    sky((0.92, 0.5, 0.2), (0.12, 0.24, 0.44), 1.0, clouds=((1.0, 0.72, 0.42), 1.9, 0.4), ambient=(0.11, 0.13, 0.18), low=-0.02, high=0.2)
    grid(60, 50, 60, 50, lambda x, y: -1.7 + 0.5 * math.sin(x * 0.18 + 0.7) + 0.35 * math.sin(y * 0.3 + x * 0.1), M.earth((0.1, 0.15, 0.03)), loc=(0, 27, 0))
    bokeh(26, 5, (7, 6, 0.5), (0, 16, -0.7), [(1, 0.7, 0.3), (0.9, 0.85, 0.4)], 0.07, 0.75)
    grey = M.wood((0.33, 0.2, 0.11), (0.075, 0.04, 0.022), 0.0, along="Z", seed=3, scale=1.0)
    box((1.55, 0.5, 5.2), grey, (0, 0.3, 0), bevel=0.05)
    rng = random.Random(2)
    for i in range(7):
        x = rng.uniform(-0.7, 0.7)
        z = rng.uniform(-1.4, 1.2)
        crack = [(x, z), (x + 0.018, z + 0.3), (x + 0.004, z + 0.9), (x - 0.016, z + 0.32)]
        slab(crack, 0.02, material("crack", Base_Color=(0.01, 0.006, 0.004), Roughness=1.0), bevel=0, loc=(0, 0.045, 0), rot=(90, 0, 0))

    def line(r, wide=1.0):
        out = []
        for i in range(61):
            a = math.radians(-222 + 264 * i / 60)
            pinch = 1.0 - 0.12 * max(0, math.sin(a)) ** 1.5
            out.append((r * wide * math.cos(a) * pinch, r * math.sin(a) * 1.12 + 0.1 * max(0, math.sin(a))))
        return out

    outer, inner = line(0.98), line(0.6)
    shoe = slab([*outer, *reversed(inner)], 0.15, M.iron((0.085, 0.086, 0.095), 0.5, 0.45), bevel=0.035)
    dark = material("hole", Base_Color=(0.008, 0.007, 0.006), Roughness=1.0)
    tools, spots = [], []
    for i in (8, 15, 22, 38, 45, 52):
        x, y = (outer[i][0] * 0.52 + inner[i][0] * 0.48, outer[i][1] * 0.52 + inner[i][1] * 0.48)
        a = math.degrees(math.atan2(y, x))
        spots.append((x, y, a))
        tools.append(box((0.075, 0.115, 0.5), dark, (x, y, 0.22), (0, 0, a), bevel=0))
    cut(shoe, tools)
    groove = [(o[0] * 0.53 + n[0] * 0.47, o[1] * 0.53 + n[1] * 0.47, 0.079) for o, n in zip(outer, inner)]
    cut(shoe, [tube(groove[5:25], 0.026, dark, sides=4), tube(groove[36:56], 0.026, dark, sides=4)])
    parts = [shoe]
    nail = M.iron((0.14, 0.14, 0.15), 0.3, 0.3)
    for k in (0, 2, 3, 5):
        x, y, a = spots[k]
        parts.append(lathe([(0, 0.13), (0.05, 0.115), (0.068, 0.07), (0.04, 0.0)], nail, 4, (x, y, 0.02), (0, 0, a + 45), 20))
    group(parts, (0.02, -0.03, 0.08), (90, 0, -4), 1.06)
    lamp((-4.2, -1.9, 3.6), (0, 0, 0.1), 0.6, 1050, (1, 0.8, 0.54))
    lamp((3.8, -1.2, 1.2), (0, 0, 0), 2.4, 70, (0.6, 0.76, 1.0))
    room(20, (1, 0.9, 0.78))
    camera((0.5, -8.4, 0.3), (0.03, 0, 0.05), lens=84, fstop=1.8, focus=(0, -0.12, 0.1))
    return {"bloom": 0.1, "vignette": 0.24}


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


def quiet_step():
    """The last checker creeps one point ahead at night, past a sleeping stack."""
    sky((0.03, 0.09, 0.11), (0.006, 0.018, 0.03), 1.0, ambient=(0.02, 0.05, 0.065))
    grid(40, 40, 8, 8, lambda x, y: 0, M.felt((0.012, 0.075, 0.055)))
    cream, oxblood = M.felt((0.5, 0.4, 0.22), 0.6), M.felt((0.2, 0.018, 0.02), 0.6)
    for i in range(-3, 4):
        x = i * 1.5 + 0.1
        slab([(x - 0.72, -2.6), (x + 0.72, -2.6), (x, 3.6)], 0.012, cream if i % 2 else oxblood, bevel=0.003)
    box((40, 0.5, 0.9), M.wood((0.12, 0.045, 0.02), (0.03, 0.01, 0.006), 0.4, seed=5), (0, 6.2, 0.3), bevel=0.08)
    for i in range(4):
        checker(True, (2.35, 2.4, 0.21 * 0.82 + i * 0.42 * 0.82), (0, 0, i * 30), 0.82)
    ivory = M.ivory()
    checker(False, (0.42, -0.5, 0.62), (9, 20, 0), 0.8, ivory)
    ghost = wisp((0.62, 0.95, 1.0), 0.9, 0.32, 0.9)
    for x, z, tilt in ((-1.42, 0.2, 2), (-0.98, 0.5, -14), (-0.46, 0.7, -4)):
        checker(False, (x, -0.42, z), (0, tilt, 0), 0.76, ghost, ghost)
    haze((9, 5, 0.9), (0, 0.8, 0.28), 1.1, (0.55, 0.8, 0.9), 1.3, 0.44)
    lamp((-3.4, -1.6, 4.6), (0.2, 0, 0.3), 1.0, 300, (0.66, 0.86, 1.0))
    lamp((3.4, 3.6, 2.8), (0.6, 0, 0.4), 1.4, 300, (1, 0.74, 0.44))
    lamp((0, -5, 1.6), (0.3, 0, 0.5), 2.4, 46, (0.8, 0.95, 1.0))
    camera((0.0, -8.6, 3.9), (0.16, 0, 0.5), lens=74, fstop=1.8, focus=(0.42, -0.9, 0.7))
    return {"bloom": 0.24, "threshold": 0.68, "samples": 160}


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
    "horseshoe": horseshoe,
    "tandem": tandem,
    "quietStep": quiet_step,
    "quake": quake,
}
