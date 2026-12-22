"""Pictures for the curses, and for the mirror that sends them back. A hex shows as violet light."""

import math
import random

import materials as M
from mathutils import Vector
from nature import breeze, haze, rock
from nodes import glow, material
from pieces import CHECKER_R, chain, checker, coin, die, rope
from shapes import ball, bezier, box, grid, group, lathe, modify, slab, tube
from studio import camera, glint, lamp, room, sky, spark

VIOLET = (0.55, 0.16, 1.0)


def lead_weight():
    """An iron weight slams down on a die, and the floor shatters over violet light."""
    sky((0.24, 0.09, 0.36), (0.01, 0.006, 0.03), 0.9, clouds=((0.02, 0.012, 0.045), 5.5, 0.56), ambient=(0.07, 0.065, 0.1), low=-0.03, high=0.26)
    rng = random.Random(6)
    stone = M.earth((0.25, 0.22, 0.24), lumps=0.7, scale=2.6)
    count = 13
    spokes = [2 * math.pi * i / count + rng.uniform(-0.13, 0.13) for i in range(count)]
    rings = [0.5, 1.1, 1.85, 2.9, 4.6, 8.0]
    spots = [[r * rng.uniform(0.88, 1.12) for _ in range(count)] for r in rings]
    for k in range(len(rings) - 1):
        lean = (22, 13, 6, 2, 0)[k]
        for i in range(count):
            j = (i + 1) % count
            a, b = spokes[i], spokes[j] + (2 * math.pi if j == 0 else 0)
            corners = [(spots[k][i], a), (spots[k + 1][i], a), (spots[k + 1][j], b), (spots[k][j], b)]
            flat = [Vector((r * math.cos(t), r * math.sin(t), 0)) for r, t in corners]
            middle, mid = sum(flat, Vector()) / 4, (a + b) / 2
            gap = 0.9 + 0.012 * k
            local = [((p - middle) * gap) for p in flat]
            c, s = math.cos(-mid), math.sin(-mid)
            outline = [(p.x * c - p.y * s, p.x * s + p.y * c) for p in local]
            tilt = lean * rng.uniform(0.6, 1.25)
            slab(outline, 0.2, stone, bevel=0.02, segments=2, loc=(middle.x, middle.y, -0.1 + 0.012 * tilt * (rings[k + 1] - rings[k]) + rng.uniform(-0.02, 0.03)),
                 rot=(rng.uniform(-3, 3) * (k < 3), -tilt, math.degrees(mid)))
    deep = material("deep", lambda t: {"Emission_Color": t.ramp(t.noise(1.4, detail=8, rough=0.7), [(0.35, (0.05, 0.0, 0.2)), (0.52, (0.36, 0.05, 1.0)), (0.7, (0.8, 0.45, 1.0))])},
                    Base_Color=(0.01, 0.0, 0.02), Emission_Strength=7.0)
    grid(14, 14, 1, 1, lambda x, y: -0.28, deep)
    die(3, 2, 1, loc=(0, 0, 0.3), rot=(0, 4, -40), scale=0.84)
    metal = M.iron((0.075, 0.075, 0.088), 0.16, 0.5)
    body = lathe([(0, 0), (0.86, 0), (0.93, 0.04), (0.95, 0.1), (0.7, 0.98), (0.64, 1.05), (0.4, 1.08), (0.36, 1.16), (0.2, 1.2), (0, 1.2)], metal, 6, sharp=20)
    modify(body, "BEVEL", width=0.035, segments=4, limit_method="ANGLE", angle_limit=math.radians(25))
    ring = lathe([(0.255 + 0.075 * math.cos(math.radians(a)), 0.075 * math.sin(math.radians(a))) for a in range(0, 361, 24)], metal, 64, (0, 0, 1.36), (90, 0, 24), 60)
    # The hex it carries, burning on its face.
    outer = [(0.2 * math.cos(a), 0.2 * math.sin(a)) for a in (math.radians(d) for d in range(42, 319, 6))]
    inner = [(0.075 + 0.155 * math.cos(a), 0.155 * math.sin(a)) for a in (math.radians(d) for d in range(300, 59, -6))]
    moon = slab([*outer, *inner], 0.03, glow("moon", (0.62, 0.2, 1.0), 7), bevel=0.004, loc=(0, -0.735, 0.52), rot=(90 - 13.9, 0, 0))
    links = chain(bezier([(0, 0, 1.62), (0.05, 0.05, 2.1), (0.3, 0.1, 2.4), (0.75, 0.2, 3.4)], 24), metal, 0.42, 0.28, 0.075)
    group([body, ring, moon, *links], (0.02, 0, 0.7), (0, 5, 9), 0.9)
    spark((0, -0.3, 0.05), 60, (0.45, 0.12, 1.0), 0.3)
    for i in range(46):
        a, far = rng.uniform(0, 2 * math.pi), rng.uniform(0.8, 2.3)
        at, turn = (math.cos(a) * far, math.sin(a) * far, 0.15 + rng.random() ** 1.5 * 1.1), [rng.uniform(0, 360) for _ in range(3)]
        # None in front of the die, where it would pass for a pip.
        if at[1] > 0 or abs(at[0]) > 0.85:
            rock(rng.uniform(0.02, 0.1) * (1.5 - far * 0.4), stone, i, at, turn, rough=0.7, detail=2)
    haze((7, 5, 1.6), (0, 0.6, 0.35), 0.55, (0.62, 0.5, 0.8), 1.3, 0.46)
    lamp((-3.6, -3.2, 4.4), (0, 0, 0.9), 1.2, 520, (1, 0.93, 0.84))
    lamp((3.6, 3.2, 2.8), (0, 0, 0.9), 1.6, 760, (0.6, 0.4, 1.0))
    room(18, (0.86, 0.88, 1.0))
    camera((0, -8.6, 2.5), (0.03, 0, 0.98), lens=72, fstop=2.2, focus=(0, -0.6, 0.8))
    return {"bloom": 0.34, "threshold": 0.7, "samples": 160}


def backstep():
    """A checker hauled backwards through the sand on a rope, leaving a groove behind it."""
    sky((0.34, 0.1, 0.2), (0.012, 0.01, 0.06), 0.9, ambient=(0.028, 0.02, 0.06), stars=0.9, low=-0.02, high=0.2)
    path = [Vector(p) for p in bezier([(2.9, 1.0, 0), (1.9, 1.7, 0), (0.9, -0.2, 0), (-0.8, -0.1, 0)], 40)]

    def lie(x, y):
        ripple = 0.034 * math.sin(y * 9 + 1.1 * math.sin(x * 1.3) + x * 0.9) + 0.05 * math.sin(x * 0.7 + y * 0.5)
        dune = 0.16 * max(0, y - 2.5) * (1 + math.sin(x * 0.3 + 2)) * 0.6
        if abs(x) > 4 or abs(y) > 3:
            return ripple + dune
        far = min(math.hypot(x - p.x, y - p.y) for p in path)
        trough = -0.2 * max(0.0, 1 - (far / 0.52) ** 4) if far < 0.52 else 0.1 * math.exp(-((far - 0.62) ** 2) * 34)
        return ripple * min(1, far) + dune + trough

    def grains(t):
        fine = t.noise(170, detail=3, rough=0.8)
        return {"Base_Color": t.ramp(t.noise(1.4, detail=6), [(0.35, (0.34, 0.17, 0.07)), (0.7, (0.56, 0.32, 0.15))]),
                "Normal": t.bump(fine, 0.7, 0.03)}

    sand = material("sand", grains, Roughness=0.95, Sheen_Weight=0.2)
    grid(16, 12, 420, 320, lie, sand, loc=(0, 0, 0))
    checker(False, (-0.92, -0.12, 0.2), (0, 20, 0), 0.84)
    rng = random.Random(4)
    for i in range(40):
        rock(rng.uniform(0.01, 0.035), sand, i, (rng.uniform(-0.2, 0.6), rng.uniform(-0.7, 0.4), rng.uniform(0.1, 0.55)), detail=1)
    hemp = material("hemp", lambda t: {"Base_Color": t.ramp(t.noise(22, detail=5), [(0.3, (0.5, 0.32, 0.14)), (0.75, (0.92, 0.72, 0.42))]),
                                       "Normal": t.bump(t.noise(60, detail=4), 0.6, 0.02)}, Roughness=0.9)
    # Round the checker's rim, which leans as it does, and off to the left where someone pulls.
    lean, reach = math.radians(20), CHECKER_R * 0.84 + 0.035
    hold = [Vector((-0.92, -0.12, 0.2)) + Vector((math.cos(a) * math.cos(lean), math.sin(a), -math.cos(a) * math.sin(lean))) * reach
            for a in (2 * math.pi * i / 90 for i in range(91))]
    rope(hold, hemp, 0.062)
    knot = hold[45] + Vector((-0.03, 0, 0))
    rope([knot + Vector((0.04, 0.1 * math.cos(a), 0.1 * math.sin(a))) for a in (2 * math.pi * i / 24 for i in range(25))], hemp, 0.062)
    rope(bezier([knot, knot + Vector((-0.8, -0.16, 0.2)), knot + Vector((-1.7, -0.36, 0.52)), knot + Vector((-3.4, -0.8, 1.2))], 60), hemp, 0.066)
    breeze([(2.7, 0.9, 0.34), (1.7, 1.0, 0.5), (0.8, -0.1, 0.46), (-0.5, -0.5, 0.62)], 0.62, (0.62, 0.3, 1.0), 1.7, 0.95, seed=5)
    spark((0.5, -0.2, 0.9), 14, (0.4, 0.1, 1.0), 0.3)
    moon = glow("moon", (1.0, 0.86, 0.72), 4)
    ball(0.5, moon, (3.4, 13, 2.75), detail=5)
    # Low light from behind rakes the ripples and the groove.
    lamp((-4.6, 2.2, 1.75), (0.2, 0, 0.0), 0.6, 520, (1, 0.66, 0.36))
    lamp((-2.2, -4.6, 3.4), (-0.6, 0, 0.2), 1.2, 105, (1, 0.82, 0.68))
    lamp((3.8, 3.4, 1.8), (0, 0, 0.2), 1.2, 90, (0.6, 0.35, 1.0))
    camera((0, -8.6, 3.0), (-0.42, 0, 0.55), lens=72, fstop=3.2, focus=(-0.9, -0.7, 0.4))
    return {"bloom": 0.36, "threshold": 0.7}


def cuff(mat, loc, rot, scale=1.0):
    """An open shackle: a heavy band with a hinge, a lug and a keyhole plate."""
    profile = [(0.5, -0.17), (0.58, -0.19), (0.62, -0.15), (0.605, 0.0), (0.62, 0.15), (0.58, 0.19), (0.5, 0.17), (0.485, 0.0), (0.5, -0.17)]
    band = lathe(profile, mat, 120, sharp=50)
    parts = [band]
    for a in (0, 180):
        t = math.radians(a)
        parts.append(tube([(math.cos(t) * 0.66, math.sin(t) * 0.66, -0.2), (math.cos(t) * 0.66, math.sin(t) * 0.66, 0.2)], 0.055, mat, sides=8))
    parts.append(box((0.16, 0.3, 0.3), mat, (0, -0.62, 0), bevel=0.03))
    dark = material("hole", Base_Color=(0.01, 0.006, 0.004), Roughness=0.9)
    parts.append(lathe([(0, 0.0), (0.045, 0.0), (0.045, 0.02), (0, 0.02)], dark, 24, (0, -0.755, 0.04), (90, 0, 0)))
    parts.append(box((0.04, 0.03, 0.12), dark, (0, -0.762, -0.04), bevel=0))
    return group(parts, loc, rot, scale)


def shackles():
    """Gold shackles, their chain wound tight about a die."""
    sky((0.1, 0.008, 0.012), (0.012, 0.002, 0.004), 0.9, ambient=(0.08, 0.055, 0.018))
    velvet = M.cloth((0.075, 0.003, 0.008), 0.6)
    grid(26, 22, 220, 180, lambda x, y: 0.09 * math.sin(x * 1.1 + 1.6 * math.sin(y * 0.7)) + 0.05 * math.sin(y * 2.3 + x * 0.9) - 0.12 * math.exp(-(x * x + y * y)), velvet)
    die(6, 5, 4, loc=(0, 0, 0.55), rot=(0, 0, -42), scale=1.02)
    metal = M.gold((1.0, 0.86, 0.20), 0.12, 0.12)
    rng = random.Random(5)
    wind = []
    for i in range(37):
        a = math.radians(-215 + i * 7.1)
        far = 0.83 + 0.06 * math.cos(4 * (a - math.radians(48)))
        wind.append((math.cos(a) * far, math.sin(a) * far, 0.36 + 0.3 * math.sin(a * 0.5 + 0.4) + 0.05 * rng.random()))
    chain([(-1.3, -0.62, 0.42), (-1.12, -0.66, 0.24), (-0.96, -0.42, 0.4), *wind[8:27], (0.96, -0.44, 0.4), (1.12, -0.66, 0.24), (1.3, -0.62, 0.42)], metal, 0.32, 0.215, 0.06)
    over = [(-0.88, -0.1, 0.2), (-0.8, -0.05, 0.75), (-0.52, 0.02, 1.13), (0.0, 0.05, 1.17), (0.52, 0.02, 1.13), (0.8, -0.05, 0.75), (0.88, -0.1, 0.2)]
    chain(over, metal, 0.32, 0.215, 0.06)
    cuff(metal, (-1.62, -0.72, 0.42), (66, 0, 26), 0.6)
    cuff(metal, (1.62, -0.72, 0.42), (66, 0, -26), 0.6)
    for i, (x, y, tip) in enumerate([(-1.2, 1.5, 8), (-1.75, 1.2, -12), (1.4, 1.5, 10), (1.95, 1.2, -6), (0.6, 1.9, 5), (-0.5, 1.95, -9), (-1.45, 1.35, 6), (1.65, 1.4, 12)]):
        coin(metal, (x, y, 0.08 + 0.07 * (i % 3)), (tip, tip * 0.6, i * 40), 0.32)
    eye = (0, -8.4, 2.6)
    lamp((-3.4, -3.0, 4.6), (0, 0, 0.6), 1.2, 520, (1, 0.86, 0.66))
    lamp((3.4, 3.2, 3.0), (0, 0, 0.6), 1.4, 300, (1, 0.7, 0.36))
    lamp((0, -6, 3.4), (0, 0, 0.5), (4.0, 0.7), 110, (1, 0.86, 0.62))
    room(40, (1, 0.92, 0.66))
    camera(eye, (0, 0, 0.6), lens=68, fstop=2.2, focus=(0, -0.7, 0.7))
    shine = [(0.516, 0.275, 0.065), (0.872, 0.505, 0.05)]
    return {"after": lambda a: glint(a, shine), "bloom": 0.24, "threshold": 0.74}


def bolt(start, end, rng, jag=0.16, depth=5):
    """A jagged path from one spot to another."""
    points = [Vector(start), Vector(end)]
    size = jag * (points[1] - points[0]).length
    for _ in range(depth):
        out = []
        for a, b in zip(points, points[1:]):
            mid = (a + b) / 2 + Vector((rng.uniform(-size, size), rng.uniform(-size, size) * 0.4, rng.uniform(-size, size)))
            out += [a, mid]
        points = [*out, points[-1]]
        size *= 0.52
    return points


def strike(points, thick, mat, rng, forks=4):
    core = mesh_path(points, thick, mat)
    for _ in range(forks):
        k = rng.randrange(4, len(points) - 6)
        along = (points[k + 3] - points[k]).normalized()
        out = points[k] + (along + Vector((rng.uniform(-0.9, 0.9), 0, rng.uniform(-0.9, 0.9)))) * rng.uniform(0.35, 0.7)
        mesh_path(bolt(points[k], out, rng, 0.18, 4), thick * 0.45, mat)
    return core


def mesh_path(points, thick, mat):
    import bpy
    from shapes import link

    data = bpy.data.curves.new("bolt", "CURVE")
    data.dimensions = "3D"
    data.bevel_depth = thick
    data.bevel_resolution = 2
    line = data.splines.new("POLY")
    line.points.add(len(points) - 1)
    n = len(points) - 1
    for i, (point, at) in enumerate(zip(line.points, points)):
        point.co = (*at, 1)
        point.radius = 1.15 - 0.75 * i / n
    return link("bolt", data, mat)


def mirror():
    """A hand mirror turns a bolt of hexing light back the way it came."""
    sky((0.2, 0.08, 0.34), (0.018, 0.008, 0.06), 0.9, clouds=((0.05, 0.02, 0.1), 1.5, 0.52), ambient=(0.07, 0.045, 0.13), low=-0.02, high=0.26)
    grid(40, 30, 200, 150, lambda x, y: 0.05 * math.sin(y * 4 + math.sin(x)) + 0.12 * math.sin(x * 0.6) - 0.05 + 0.1 * max(0, y - 3),
         M.earth((0.32, 0.17, 0.08), lumps=0.35, scale=4))
    silver = M.gold((1.0, 0.72, 0.32), 0.18, 0.55)
    tall, wide = 0.92, 0.7
    parts = []

    def oval(k, lift=0.0, n=72):
        return [(wide * k * math.cos(2 * math.pi * i / n), wide * 0 + lift, tall * k * math.sin(2 * math.pi * i / n)) for i in range(n)]

    parts.append(tube(oval(1.0), 0.1, silver, closed=True, sides=8))
    parts.append(tube(oval(0.885, -0.05), 0.034, silver, closed=True, sides=6))
    for i in range(44):
        a = 2 * math.pi * i / 44
        parts.append(ball(0.034, silver, (wide * 1.13 * math.cos(a), -0.03, tall * 1.1 * math.sin(a)), detail=3))
    glass = material("glass", lambda t: {"Roughness": t.ramp(t.noise(3, detail=6), [(0.45, 0.01), (0.8, 0.12)])},
                     Base_Color=(0.9, 0.93, 0.97), Metallic=1.0)
    parts.append(slab([(x * 0.94, z * 0.94) for x, _, z in oval(0.93)], 0.03, glass, bevel=0.006, rot=(90, 0, 0)))
    parts.append(lathe([(0, -1.55), (0.09, -1.53), (0.15, -1.44), (0.1, -1.36), (0.075, -1.3), (0.1, -1.0), (0.085, -0.5), (0.13, -0.32), (0.09, -0.22), (0.17, -0.1), (0.2, 0.0), (0.1, 0.1), (0, 0.1)],
                       silver, 48, (0, 0, -tall - 0.05), sharp=60))
    for sign in (-1, 1):
        curl = [(sign * x, -0.02, z) for x, z in ((0.06, tall + 0.06), (0.2, tall + 0.2), (0.34, tall + 0.12), (0.26, tall + 0.02), (0.2, tall + 0.09))]
        parts.append(tube(curl, 0.034, silver, sides=6, taper=lambda t: 1.2 - 0.6 * t))
    parts.append(ball(0.085, silver, (0, -0.02, tall + 0.2), detail=4))
    group(parts, (0.3, 0, 1.36), (-7, 6, -22), 0.94)
    hit = Vector((0.22, -0.16, 1.38))
    light, rng = glow("bolt", (0.5, 0.16, 1.0), 9), random.Random(21)
    strike(bolt((-3.0, 0.5, 2.7), hit, rng), 0.026, light, rng, 5)
    strike(bolt(hit, (-2.9, -0.8, 0.12), rng), 0.023, light, rng, 4)
    flash = glow("flash", (0.86, 0.7, 1.0), 14)
    for i in range(12):
        a = 2 * math.pi * i / 12 + rng.uniform(-0.15, 0.15)
        far = 0.34 if i % 3 == 0 else rng.uniform(0.12, 0.2)
        tube([tuple(hit), tuple(hit + Vector((math.cos(a) * far, -0.08, math.sin(a) * far)))], 0.016, flash, taper=lambda t: 1.0 - 0.95 * t, sides=4)
    # Left out of reflections, or the glass shows the lamp itself as a white disc.
    spark(hit + Vector((-0.12, -0.35, 0)), 26, (0.5, 0.2, 1.0), 0.2).visible_glossy = False
    lamp((-3.4, -3.4, 4.2), (0.2, 0, 1.1), 1.2, 330, (0.94, 0.84, 1.0))
    lamp((3.6, 3.0, 3.2), (0.2, 0, 1.1), 1.4, 460, (1, 0.66, 0.4))
    camera((0, -9.8, 1.9), (-0.26, 0, 1.1), lens=72, fstop=2.2, focus=(0.2, -0.1, 1.2))
    return {"bloom": 0.55, "threshold": 0.66}


SCENES = {
    "leadWeight": lead_weight,
    "backstep": backstep,
    "shackles": shackles,
    "mirror": mirror,
}
