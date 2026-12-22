"""Pictures for the cards that move checkers, and for the wards that guard them."""

import math
import random

import materials as M
from mathutils import Euler, Vector
from nature import blades, bokeh, haze, plant, rock, wisp
from nodes import material
from pieces import checker
from shapes import ball, bezier, box, cut, grid, group, lathe, mesh, modify, slab, tube
from studio import camera, lamp, mirrored, room, sky, spark


def turned(rot):
    return Euler([math.radians(a) for a in rot]).to_matrix()


def meadow(seed=1, count=26000, keep=None, tone=((0.05, 0.17, 0.02), (0.22, 0.4, 0.05))):
    """Rolling grass, near blades and all, running back to soft hills."""

    def lie(x, y):
        return math.sin(x * 0.5 + 0.4) * 0.05 + math.sin(y * 0.7) * 0.06

    grid(60, 60, 60, 60, lambda x, y: lie(x, y) - 0.02 + max(0, y - 6) * 0.05 * (1 + 0.7 * math.sin(x * 0.22 + 1)),
         M.earth((0.09, 0.19, 0.035)))
    blades(count, (5.0, 3.6), 0.3, plant(*tone), seed, 0.013, lie, 0.7, keep)


def shield():
    """A steel shield planted in the grass in front of a lone checker."""
    sky((0.4, 0.6, 0.62), (0.05, 0.24, 0.44), 1.0, clouds=((0.96, 0.95, 0.86), 1.6, 0.4), ambient=(0.3, 0.38, 0.4), low=0.0, high=0.22)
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
    group(parts, (-0.42, 0, 0.9), (-9, 5, 15), 1.0)
    checker(False, (1.32, 0.95, 0.42), (74, 0, -16), 0.62)
    eye = (0, -8.8, 1.35)
    lamp((-4.2, -3.4, 5.4), (0, 0, 0.8), 1.4, 900, (1, 0.9, 0.7))
    lamp((4, 3.4, 3), (0, 0, 0.8), 2.2, 420, (0.76, 0.92, 1.0))
    mirrored((-0.7, -0.3, 1.1), turned((-9, 5, 15)) @ Vector((-0.42, -0.9, 0)), 90, (0.9, 3.0), 4.0, (1, 0.97, 0.9), eye)
    camera(eye, (0.02, 0, 0.93), lens=80, fstop=2.0, focus=(-0.4, -0.35, 1.0))
    return {"bloom": 0.14, "vignette": 0.24}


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


def feather(length, width, mat, curve=0.12):
    """A flight feather along +Y: a vane either side of a quill, the outer one narrower."""
    n = 18
    verts, faces = [], []
    for i in range(n + 1):
        t = i / n
        swell = math.sin(math.pi * min(1, t * 0.93 + 0.07)) ** 0.55 * (1 - 0.35 * t)
        if t == 1:
            swell = 0.04
        for j, s in enumerate((-1, -0.5, 0, 0.45, 0.8)):
            verts.append((s * width * swell, t * length - abs(s) * width * 0.6 * (1 - t), -abs(s) * width * 0.28 - curve * length * t * t))
    for i in range(n):
        for j in range(4):
            a = i * 5 + j
            faces.append((a, a + 1, a + 6, a + 5))
    vane = mesh("feather", verts, faces, mat)
    modify(vane, "SOLIDIFY", thickness=0.012)
    vane.data.shade_smooth()
    quill = tube([(0, t / 5 * length, 0.004 - curve * length * (t / 5) ** 2) for t in range(6)], 0.012, mat, taper=lambda t: 1.2 - t, sides=4)
    quill.parent = vane
    return vane


def wing(mat, side, loc, rot, scale=1.0):
    """Three rows of feathers fanned along an arm, the longest at the tip."""
    parts = []
    for count, long, wide, lift in ((11, 1.45, 0.13, 0.0), (10, 0.92, 0.12, 0.05), (9, 0.5, 0.1, 0.1)):
        for i in range(count):
            t = i / (count - 1)
            arm = (t * 0.92, 0.34 * math.sin(t * 2.2), lift + 0.012 * i)
            angle = -148 + 112 * t ** 0.9
            size = long * (0.5 + 0.62 * t ** 0.8)
            one = feather(size, wide * (0.8 + 0.4 * t), mat)
            one.rotation_euler = Euler((0, 0, math.radians(angle)))
            one.location = arm
            parts.append(one)
    parts.append(tube([(-0.08, -0.03, 0.12), (0.25, 0.16, 0.16), (0.55, 0.31, 0.2), (0.86, 0.33, 0.24), (1.02, 0.26, 0.22)], 0.07, mat,
                      taper=lambda t: 1.15 - 0.5 * t))
    held = group(parts, loc, rot, (scale * side, scale, scale))
    return held


def cloud(mat, seed, loc, size):
    rng = random.Random(seed)
    for i in range(16):
        r = size * rng.uniform(0.28, 0.6)
        at = (loc[0] + rng.gauss(0, size * 0.75), loc[1] + rng.gauss(0, size * 0.4), loc[2] + rng.uniform(-0.1, 0.35) * size)
        rock(r, mat, seed * 40 + i, at, rough=0.42, detail=4).data.shade_smooth()


def tandem():
    """Two checkers bound by a ribbon, carried over the clouds on golden wings."""
    sky((0.32, 0.58, 0.86), (0.02, 0.13, 0.42), 1.0, clouds=((1.0, 0.97, 0.9), 1.5, 0.34), ambient=(0.26, 0.38, 0.55), low=-0.05, high=0.24)
    for i, (x, y, z, size) in enumerate([(-2.6, 3.0, -1.7, 3.6), (0.4, 3.6, -1.95, 4.2), (3.0, 3.0, -1.6, 3.6), (-1.5, 0.9, -1.95, 2.4), (1.9, 0.6, -2.0, 2.4)]):
        haze((size * 1.5, size * 0.9, size * 0.62), (x, y, z), 5, (1, 1, 1), 0.9 + i * 0.13, 0.4, 0.55, 0.16)
    metal = M.gold((1.0, 0.7, 0.27), 0.2, 0.35)
    wing(metal, -1, (-0.6, 0.22, 0.1), (80, 0, 14), 0.8)
    wing(metal, 1, (0.6, 0.22, 0.1), (80, 0, -14), 0.8)
    checker(False, (-0.47, -0.08, 0.04), (66, 12, 10), 0.68)
    checker(False, (0.47, -0.16, -0.0), (66, -12, -10), 0.68, M.ivory(seed=4))
    silk = material("silk", Base_Color=(0.42, 0.012, 0.02), Roughness=0.38, Sheen_Weight=0.8, Sheen_Tint=(1, 0.5, 0.5))

    def ribbon(points, wide):
        path = [Vector(p) for p in bezier(points, 14)]
        verts, faces = [], []
        for i, p in enumerate(path):
            w = wide * (1 + 0.12 * math.sin(i * 0.9))
            verts += [p + Vector((0, 0.0, w)), p + Vector((0, -0.035 * math.sin(i * 0.5), 0)), p - Vector((0, 0.0, w))]
            if i:
                a = (i - 1) * 3
                faces += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
        obj = mesh("ribbon", verts, faces, silk)
        modify(obj, "SOLIDIFY", thickness=0.012)
        obj.data.shade_smooth()

    ribbon([(-1.14, 0.12, 0.1), (-1.2, -0.34, 0.12), (-0.62, -0.62, 0.02), (0.02, -0.86, -0.04)], 0.075)
    ribbon([(0.02, -0.88, -0.04), (0.62, -0.72, -0.04), (1.2, -0.44, 0.06), (1.16, 0.06, 0.06)], 0.075)
    ribbon([(0.02, -0.86, -0.06), (-0.2, -1.0, -0.3), (-0.34, -0.8, -0.46), (-0.52, -0.9, -0.74)], 0.06)
    ribbon([(0.04, -0.88, -0.06), (0.22, -1.02, -0.3), (0.3, -0.84, -0.5), (0.5, -0.94, -0.78)], 0.06)
    gem = material("gem", Base_Color=(0.02, 0.5, 0.3), Roughness=0.03, Transmission_Weight=0.6, IOR=1.7, Emission_Color=(0.0, 0.5, 0.25), Emission_Strength=0.25)
    lathe([(0, 0.09), (0.09, 0.075), (0.13, 0.02), (0.0, -0.08)], gem, 8, (0.02, -0.95, -0.04), (90, 0, 0), 5)
    lathe([(0.12, -0.02), (0.17, -0.02), (0.17, 0.03), (0.13, 0.045), (0.12, 0.02)], metal, 40, (0.02, -0.92, -0.04), (90, 0, 0), 30)
    lamp((-3.6, -3.6, 4.6), (0, 0, 0), 1.4, 700, (1, 0.9, 0.7))
    lamp((3.5, 3, 3.0), (0, 0, 0), 2.0, 460, (1, 0.86, 0.66))
    room(60, (1, 0.8, 0.5))
    camera((0, -10.4, 0.6), (0, 0, 0.16), lens=78, fstop=2.0, focus=(0, -0.6, 0))
    return {"bloom": 0.18, "vignette": 0.18}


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
    """The board splits open and the checkers are thrown."""
    sky((0.17, 0.045, 0.3), (0.02, 0.008, 0.08), 0.9, clouds=((0.01, 0.004, 0.035), 5.0, 0.56), ambient=(0.08, 0.045, 0.14), low=-0.05, high=0.12)
    cloth, dirt = M.felt((0.02, 0.14, 0.08)), M.earth((0.09, 0.05, 0.03), lumps=1.0)
    rng = random.Random(14)
    fault = [(-0.1 + rng.uniform(-0.34, 0.34) * (1 if i % 2 else -1) * (0.6 + 0.4 * (i < 7)), -3.2 + i * 0.55) for i in range(15)]

    def side(sign, wide, tilt, shift):
        edge = [(x + sign * wide * (1.15 - i / 15 * 0.95), y) for i, (x, y) in enumerate(fault)]
        far = [(sign * 9, 8), (sign * 9, -3.4)]
        shape = [*edge, (edge[-1][0], 8), *far] if sign > 0 else [*edge, (edge[-1][0], 8), *far]
        ring = shape if sign < 0 else shape[::-1]
        top = slab(ring, 0.1, cloth, bevel=0.012, loc=(0, 0, 0))
        under = slab(ring, 1.7, dirt, bevel=0.0, loc=(0, 0, -0.92))
        group([top, under], shift, (0, tilt, 0))

    side(-1, 0.42, 3.4, (0, 0, 0.1))
    side(1, 0.42, -3.0, (0, 0, 0.05))
    lava = material("deep", lambda t: {"Emission_Color": t.ramp(t.noise(1.9, detail=9, rough=0.7), [(0.4, (0.004, 0.0005, 0.0)), (0.52, (0.5, 0.03, 0.003)), (0.62, (1.0, 0.2, 0.02)), (0.72, (1.0, 0.5, 0.12))])},
                    Base_Color=(0.02, 0.01, 0.01), Emission_Strength=2.0)
    grid(3.4, 12, 6, 20, lambda x, y: -0.86, lava)
    for i in range(6):
        spark((fault[i + 1][0], fault[i + 1][1] + 0.4, -0.35), 15, (1, 0.3, 0.08), 0.2)
    for i in range(34):
        up = rng.random() ** 1.5
        at = (rng.gauss(0, 0.62) * (0.7 + up), rng.uniform(-2.2, 2.0), 0.08 + up * 1.5)
        rock(rng.uniform(0.03, 0.15) * (1.1 - up * 0.6), dirt, i, at, [rng.uniform(0, 360) for _ in range(3)], rough=0.6, detail=2)
    checker(False, (-1.22, -0.3, 1.0), (52, -26, 0), 0.68)
    checker(True, (1.24, 0.1, 1.24), (60, 30, 0), 0.7)
    checker(False, (0.1, 1.1, 1.62), (38, 12, 0), 0.5, M.ivory(seed=5))
    haze((6.5, 4.5, 2.0), (0, 0.8, 0.4), 1.0, (0.6, 0.46, 0.46), 1.5, 0.48)
    lamp((-3.8, -3.4, 5.0), (0, 0, 0.8), 1.4, 560, (1, 0.9, 0.82))
    lamp((3.6, 3.6, 3.0), (0, 0, 0.8), 1.6, 620, (0.66, 0.45, 1.0))
    camera((0, -9.2, 3.0), (0.0, 0, 0.66), lens=74, fstop=2.2, focus=(0, -0.4, 0.8))
    return {"bloom": 0.3, "threshold": 0.7, "samples": 160}


SCENES = {
    "shield": shield,
    "horseshoe": horseshoe,
    "tandem": tandem,
    "quietStep": quiet_step,
    "quake": quake,
}
