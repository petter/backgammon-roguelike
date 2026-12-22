"""Pictures for the traps and the tavern tricks."""

import math
import random

import materials as M
import press
from mathutils import Vector
from nature import bokeh, breeze, crystal, haze, rock
from nodes import glow, material
from pieces import checker, coin, die
from shapes import ball, bezier, box, fuse, grid, group, lathe, mesh, modify, place, rounded, slab, tube
from studio import camera, lamp, mirrored, plate, room, sky, spark, spotlight


def coil(mat, turns, radius, height, bar, loc, rot=(0, 0, 0)):
    n = turns * 18
    return tube([(radius * math.cos(i / 18 * 2 * math.pi), radius * math.sin(i / 18 * 2 * math.pi), i / n * height) for i in range(n + 1)],
                bar, mat, sides=6, loc=loc, rot=rot)


def counterpunch():
    """A boxing glove springs from a trapdoor and sends a checker flying."""
    sky((0.05, 0.02, 0.012), (0.02, 0.008, 0.006), 0.9, ambient=(0.12, 0.08, 0.055), low=-0.05, high=0.35)
    # A panelled wall, out of focus, with the light of a lamp on it right behind the blow.
    for i in range(12):
        box((1.36, 0.3, 7), M.wood((0.26, 0.12, 0.055), (0.07, 0.03, 0.014), 0.1, along="Z", seed=i), (i * 1.42 - 7.4, 9.6, 2.4), bevel=0.05)
    spotlight((2.6, 3.0, 5.2), (1.5, 9.6, 3.2), 5200, 46, 1.0, (1, 0.62, 0.26), 0.3)
    green, walnut = M.felt((0.016, 0.1, 0.055)), M.wood((0.3, 0.13, 0.05), (0.08, 0.03, 0.012), 0.35)
    for x, y, w, d in ((-6.2, 0, 10.6, 18), (4.9, 0, 9.2, 18), (-0.3, 4.9, 1.24, 8.2), (-0.3, -5.6, 1.24, 9.4)):
        box((w, d, 0.4), green, (x, y, -0.2), bevel=0)
    box((30, 0.6, 1.0), M.wood((0.3, 0.13, 0.05), (0.08, 0.03, 0.012), 0.0), (0, 6.2, 0.2), bevel=0.06)
    pit = material("pit", Base_Color=(0.012, 0.008, 0.006), Roughness=1.0)
    box((1.4, 1.8, 0.1), pit, (-0.3, -0.05, -0.9), bevel=0)
    for x, y, w, d in ((-0.96, -0.05, 0.12, 1.66), (0.36, -0.05, 0.12, 1.66), (-0.3, 0.76, 1.44, 0.12), (-0.3, -0.86, 1.44, 0.12)):
        box((w, d, 0.16), walnut, (x, y, 0.0), bevel=0.02)
    box((0.09, 1.5, 1.24), walnut, (-1.16, -0.05, 0.58), (0, -16, 0), bevel=0.02)
    metal = M.steel((0.7, 0.71, 0.74), 0.2, (4, 4, 4))
    lean = Vector((0.42, 0, 0.91)).normalized()
    tilt = math.degrees(math.atan2(lean.x, lean.z))
    base = Vector((-0.42, -0.05, -0.55))
    coil(metal, 7, 0.27, 1.32, 0.042, base, (0, tilt, 0))
    red = M.leather((0.42, 0.012, 0.012), 0.9, 26)
    lumps = [ball(1, red, (0, 0, 0.62), (0.47, 0.42, 0.5)), ball(1, red, (0.02, -0.12, 0.88), (0.45, 0.33, 0.33)),
             ball(1, red, (0, 0.14, 0.82), (0.43, 0.3, 0.36)), ball(1, red, (-0.36, -0.24, 0.62), (0.17, 0.19, 0.33), (0, 14, 0)),
             ball(1, red, (-0.27, -0.33, 0.84), (0.18, 0.16, 0.2)), lathe([(0, 0), (0.29, 0), (0.31, 0.3), (0.36, 0.5), (0, 0.5)], red)]
    glove = fuse(lumps, red, 0.028, 5)
    white = M.leather((0.8, 0.74, 0.62), 0.5, 26)
    band = lathe([(0.24, -0.05), (0.33, -0.06), (0.355, 0.0), (0.355, 0.2), (0.33, 0.27), (0.24, 0.27)], white, sharp=60)
    welt = tube(bezier([(-0.02, -0.46, 0.5), (0.1, -0.5, 0.75), (0.08, -0.46, 1.02), (0.02, -0.26, 1.2)]), 0.014, white, sides=5)
    laces = [tube([(-0.09, -0.35, 0.02 + i * 0.07), (0, -0.38, 0.045 + i * 0.07), (0.09, -0.35, 0.07 + i * 0.07)], 0.013, red, sides=4) for i in range(3)]
    plate = lathe([(0, -0.12), (0.33, -0.12), (0.33, -0.06), (0, -0.06)], metal, sharp=30)
    group([glove, band, welt, plate, *laces], base + lean * 1.42, (0, tilt, 8), 0.98)
    checker(True, (1.32, 0.1, 1.86), (58, 40, 0), 0.72)
    # Where they meet: dust thrown off, chips of brass and of wood, and light behind it all. The
    # chips fly behind glove and checker: before them they look like something painted on.
    hit = Vector((0.72, -0.15, 1.52))
    rng = random.Random(6)
    chips = M.gold((1.0, 0.7, 0.28), 0.3, 0.3), M.wood((0.62, 0.34, 0.14), (0.2, 0.09, 0.03), 0.2)
    for i in range(54):
        a = rng.uniform(0, 2 * math.pi)
        way = Vector((math.cos(a) + 0.1, 0, math.sin(a) + 0.15)) * rng.uniform(0.65, 1.7)
        turn = [rng.uniform(0, 360) for _ in range(3)]
        rock(rng.uniform(0.02, 0.055), chips[i % 2], i, tuple(hit + way + Vector((0, rng.uniform(0.6, 1.1), 0))), turn, (2.1, 0.8, 0.45), detail=1)
    haze((3.0, 1.6, 2.8), tuple(hit + Vector((0.1, 1.1, 0.1))), 1.2, (0.95, 0.66, 0.4), 2.0, 0.4, 0.3, 0.8)
    for seed, points in ((3, [(-0.55, -0.3, 0.5), (-0.4, -0.35, 1.0), (-0.1, -0.35, 1.5), (0.2, -0.3, 1.95)]), (9, [(0.45, -0.4, 0.35), (0.72, -0.4, 0.7), (0.95, -0.4, 1.0), (1.2, -0.35, 1.25)])):
        breeze(points, 0.4, (1.0, 0.86, 0.66), 1.0, 0.7, seed, face=(0, -1, 0.1))
    spark(hit + Vector((0.05, 0.7, 0.1)), 60, (1, 0.62, 0.26), 0.25)
    checker(False, (2.35, 2.6, 0.17), (0, 0, 0), 0.62)
    checker(False, (2.38, 2.62, 0.43), (0, 0, 0), 0.62)
    lamp((-3.6, -3.2, 4.4), (0, 0, 0.9), 1.3, 520, (1, 0.9, 0.74))
    lamp((3.6, 3.4, 3.0), (0, 0, 1.0), 1.6, 620, (1, 0.6, 0.3))
    room(24, (1, 0.88, 0.72))
    camera((0, -10.4, 2.9), (0.3, 0, 1.12), lens=84, fstop=2.0, focus=(0.1, -0.5, 1.1))
    return {"bloom": 0.24, "threshold": 0.74}


def cold_feet():
    """A boot frozen fast to the spot, ice grown up round it."""
    sky((0.07, 0.2, 0.42), (0.006, 0.02, 0.09), 1.0, ambient=(0.06, 0.12, 0.24), stars=0.8, low=-0.02, high=0.3)

    def lie(x, y):
        return 0.07 * math.sin(x * 0.9 + 0.5) + 0.05 * math.sin(y * 1.4 + x * 0.6) + 0.15 * max(0, y - 2.4)

    snow = material("snow", lambda t: {"Normal": t.bump(t.noise(60, detail=6, rough=0.8), 0.35, 0.03)}, Base_Color=(0.78, 0.86, 0.95),
                    Roughness=0.6, Subsurface_Weight=0.5, Subsurface_Radius=(0.3, 0.6, 1.0), Subsurface_Scale=0.2)
    grid(30, 22, 200, 160, lie, snow)
    for x, y, h, w in ((-5.5, 11, 3.6, 3.2), (-1.8, 13, 2.6, 3.4), (3.4, 12, 3.4, 3.6), (7.0, 12, 2.8, 3.0)):
        lathe([(0, h), (w * 0.16, h * 0.76), (w * 0.44, h * 0.42), (w, -0.5)], snow, 7, (x, y, 0), (0, 0, x * 20), 10)
    hide = M.leather((0.34, 0.04, 0.018), 0.7, 34)
    parts = [ball(1, hide, (0.62, 0, 0.25), (0.62, 0.3, 0.26)), ball(1, hide, (0.98, 0, 0.21), (0.32, 0.32, 0.215)), ball(1, hide, (0.02, 0, 0.27), (0.36, 0.29, 0.3)),
             ball(1, hide, (0.3, 0, 0.46), (0.42, 0.27, 0.32)),
             lathe([(0, 0.2), (0.3, 0.2), (0.3, 0.6), (0.33, 1.0), (0.37, 1.42), (0, 1.42)], hide, 48)]
    boot = fuse(parts, hide, 0.03, 9)
    sole = material("sole", Base_Color=(0.03, 0.017, 0.01), Roughness=0.6)
    toe = [(x * 1.02, y) for x, y in bezier2d()]
    bits = [boot, slab(toe, 0.1, sole, bevel=0.025, loc=(0, 0, 0.03)), slab([(-0.34, -0.28), (0.24, -0.3), (0.24, 0.3), (-0.34, 0.28)], 0.2, sole, bevel=0.03, loc=(0, 0, -0.06))]
    strap = M.leather((0.12, 0.03, 0.012), 0.6, 20)
    brass = M.gold((1.0, 0.68, 0.26), 0.2, 0.5)
    ring = [(0.385 * math.cos(a), 0.36 * math.sin(a), 0.62 + 0.1 * math.cos(a)) for a in (2 * math.pi * i / 24 for i in range(24))]
    bits.append(place(tube(ring, 0.055, strap, closed=True), scale=(1.02, 1.0, 1.0)))
    buckle = tube([(x, 0, z) for x, z in rounded(0.3, 0.27, 0.05, 4)], 0.026, brass, closed=True, sides=6)
    bits.append(place(buckle, (0.16, -0.385, 0.66), (0, -6, 12)))
    fur = material("fur", Base_Color=(0.86, 0.8, 0.7), Roughness=0.8, Sheen_Weight=0.6, Subsurface_Weight=0.3, Subsurface_Scale=0.05)
    rng = random.Random(3)
    verts, faces = [], []
    for _ in range(9000):
        a, b = rng.uniform(0, 2 * math.pi), rng.uniform(0, 2 * math.pi)
        out = Vector((math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)))
        root = Vector((math.cos(a) * 0.36, math.sin(a) * 0.34, 1.42)) + out * 0.08
        way = (out + Vector([rng.gauss(0, 0.42) for _ in range(3)]) + Vector((0, 0, -0.25))).normalized() * rng.uniform(0.09, 0.19)
        side = way.cross(Vector((rng.random(), rng.random(), 1))).normalized() * 0.0055
        k = len(verts)
        verts += [root - side, root + side, root + way * 0.6 + side * 0.7, root + way * 0.6 - side * 0.7, root + way + Vector((0, 0, -0.02))]
        faces += [(k, k + 1, k + 2, k + 3), (k + 3, k + 2, k + 4)]
    bits += [mesh("fur", verts, faces, fur), tube([(math.cos(a) * 0.35, math.sin(a) * 0.33, 1.42) for a in (2 * math.pi * i / 20 for i in range(20))], 0.1, fur, closed=True)]
    group(bits, (-0.5, 0, 0.08), (0, -4, -14), 1.12)
    frost = M.ice((0.7, 0.92, 1.0))
    shards = random.Random(12)
    for i in range(52):
        a = shards.uniform(0, 2 * math.pi)
        far = shards.uniform(0.6, 1.2)
        x, y = 0.0 + math.cos(a) * far * 1.5, math.sin(a) * far * 0.85
        front = y < -0.2
        tall = shards.uniform(0.34, 0.66) * (0.85 if front else 2.0) * (1.3 - far * 0.35)
        lean = shards.uniform(10, 32)
        crystal(tall, tall * shards.uniform(0.15, 0.25), frost, i, (x, y, -0.03), (lean * math.sin(a), lean * math.cos(a), shards.uniform(0, 60)))
    for i in range(9):
        crystal(shards.uniform(0.42, 0.78), shards.uniform(0.09, 0.14), frost, 90 + i, (-0.72 + i * 0.22, shards.uniform(-0.62, -0.42), 0.0), (14, shards.uniform(-20, 20), 0))
    ball(0.66, glow("moon", (0.9, 0.95, 1.0), 4.5), (3.5, 12.5, 3.05), detail=5)
    lamp((-3.4, -3.2, 4.2), (0, 0, 0.7), 1.1, 420, (1, 0.93, 0.84))
    lamp((3.4, 3.4, 2.8), (0, 0, 0.6), 1.6, 640, (0.5, 0.76, 1.0))
    lamp((0, 2.2, 0.3), (0, 0, 0.6), 1.2, 60, (0.3, 0.8, 1.0))
    room(18, (0.8, 0.92, 1.0))
    camera((0, -8.8, 1.9), (0.02, 0, 0.92), lens=74, fstop=2.2, focus=(-0.1, -0.4, 0.8))
    return {"bloom": 0.28, "threshold": 0.72}


def bezier2d():
    path = bezier([(-0.36, -0.26, 0), (0.1, -0.34, 0), (0.5, -0.26, 0), (0.86, -0.34, 0), (1.44, -0.36, 0), (1.44, 0.36, 0), (0.86, 0.34, 0),
                   (0.5, 0.26, 0), (0.1, 0.34, 0), (-0.36, 0.26, 0)], 10)
    return [(x, y) for x, y, _ in path]


def bribe():
    """A purse left open beside the other side's checker."""
    sky((0.2, 0.03, 0.03), (0.03, 0.006, 0.008), 0.8, ambient=(0.07, 0.035, 0.025))
    for i in range(8):
        box((11, 1.15, 0.3), M.wood((0.28, 0.12, 0.045), (0.07, 0.025, 0.01), 0.35, seed=i + 40), (i % 3 - 1, (i - 2) * 1.17, -0.15), bevel=0.02)
    drape = M.cloth((0.16, 0.008, 0.014), 0.7)
    grid(22, 9, 260, 10, lambda x, y: 0.34 * math.sin(x * 2.6 + 0.5 * math.sin(x)) + 0.1 * math.sin(x * 6.1), drape, (0, 7.5, 3), (90, 0, 0))
    velvet = M.cloth((0.3, 0.01, 0.03), 1.0)
    rng = random.Random(1)

    def folds(r, z, a):
        neck = math.exp(-((z - 1.26) ** 2) / 0.05)
        top = max(0, z - 1.3) * 1.5
        gather = 0.13 * neck * math.cos(13 * a) + top * 0.3 * math.cos(9 * a + 0.6)
        slump = 0.05 * math.sin(3 * a + z * 3) + 0.035 * math.sin(5 * a - z * 4) + 0.03 * math.sin(11 * a + z * 6) * min(1, z)
        return (r * (1 + gather + slump) if r > 0.02 else r, z + 0.04 * math.sin(4 * a) * (r / 0.8))

    sack = [(0, 0), (0.55, 0.0), (0.78, 0.1), (0.88, 0.32), (0.86, 0.58), (0.7, 0.86), (0.44, 1.08), (0.24, 1.22), (0.2, 1.28), (0.26, 1.38), (0.4, 1.52), (0.46, 1.62), (0.42, 1.62), (0.2, 1.4), (0, 1.36)]
    fine = []
    for a, b in zip(sack, sack[1:]):
        fine += [(a[0] + (b[0] - a[0]) * k / 5, a[1] + (b[1] - a[1]) * k / 5) for k in range(5)]
    purse = lathe([*fine, sack[-1]], velvet, 220, sharp=180, warp=folds)
    modify(purse, "SMOOTH", factor=0.5, iterations=4)
    cord = M.gold((1.0, 0.68, 0.26), 0.3, 0.4)
    twist = []
    for strand in range(3):
        pts = []
        for i in range(121):
            a = 2 * math.pi * i / 120
            b = a * 13 + strand * 2 * math.pi / 3
            r = 0.27 + 0.028 * math.cos(b)
            pts.append((r * math.cos(a), r * math.sin(a), 1.25 + 0.028 * math.sin(b)))
        twist.append(tube(pts, 0.026, cord, closed=True, sides=5))
    ends = [tube(bezier([(0.05 * s, -0.29, 1.25), (0.18 * s, -0.5, 1.2), (0.3 * s, -0.68, 0.95), (0.24 * s, -0.82, 0.66)]), 0.024, cord, sides=5) for s in (-1, 1)]
    tassels = [lathe([(0, 0.1), (0.04, 0.09), (0.05, 0.05), (0.035, 0.03), (0.065, -0.12), (0, -0.12)], cord, 16, (0.24 * s, -0.83, 0.6)) for s in (-1, 1)]
    metal = M.gold((1.0, 0.84, 0.22), 0.14, 0.12)
    group([purse, *twist, *ends, *tassels], (-0.78, 0.25, 0.0), (0, -3, 16), 1.06)
    spots = [(0.42, -0.55, 0), (0.12, -0.95, 0), (0.78, -0.98, 0), (0.45, -0.62, 1), (-0.35, -1.12, 0), (1.16, -0.72, 0), (0.5, -0.9, 1), (0.86, -0.7, 1),
             (0.62, -0.72, 2), (0.3, -0.25, 0), (-0.86, -1.02, 0), (1.55, -1.05, 0), (0.18, -0.82, 1)]
    for i, (x, y, level) in enumerate(spots):
        coin(metal, (x, y, 0.024 + level * 0.05), (rng.uniform(-7, 7) * (level > 0), rng.uniform(-7, 7) * (level > 0), rng.uniform(0, 360)), 0.27)
    coin(metal, (0.72, -0.3, 0.29), (74, -12, 20), 0.29)
    checker(True, (1.32, 0.3, 0.17), (0, 0, 20), 0.8)
    coin(metal, (1.3, 0.24, 0.39), (0, 0, 50), 0.27)
    bokeh(16, 9, (4.4, 0.6, 1.2), (0, 6.2, 2.0), [(1, 0.55, 0.18), (1, 0.68, 0.3)], 0.05, 0.8)
    lamp((-3.0, -3.4, 4.2), (0, 0, 0.6), 1.1, 440, (1, 0.86, 0.64))
    lamp((3.4, 2.6, 3.0), (0, 0, 0.6), 1.3, 330, (1, 0.6, 0.32))
    lamp((0.8, -3.0, 4.6), (0.6, -0.6, 0), (2.4, 0.8), 70, (1, 0.9, 0.7))
    room(26, (1, 0.8, 0.52))
    camera((0, -8.6, 2.9), (0.16, 0, 0.66), lens=74, fstop=2.2, focus=(-0.2, -0.6, 0.6))
    return {"bloom": 0.26, "threshold": 0.74}


def loose_board():
    """A floorboard tips up under a throw of doubles, and one die drops through the gap."""
    sky((0.03, 0.03, 0.045), (0.006, 0.007, 0.012), 1.0, ambient=(0.045, 0.045, 0.06))
    timber = [M.wood((0.27, 0.135, 0.06), (0.07, 0.028, 0.012), 0.08, seed=i + 60) for i in range(9)]
    for i in range(9):
        y = (i - 3) * 0.98
        if i == 2:
            box((5, 0.94, 0.22), timber[i], (-4.5, y, -0.11), bevel=0.02)
            continue
        box((14, 0.94, 0.22), timber[i], (0.3 * (i % 2), y, -0.11), bevel=0.02)
    pit = material("pit", Base_Color=(0.006, 0.005, 0.005), Roughness=1.0)
    grid(14, 10, 2, 2, lambda x, y: -1.9, pit)
    for x in (-1.6, 1.9):
        box((0.3, 9, 0.5), timber[0], (x, 0, -0.5), bevel=0.02)
    box((4.6, 0.9, 0.2), timber[4], (0.52, -1.0, 0.32), (4, -15, 3), bevel=0.025)
    nail = M.iron((0.15, 0.15, 0.16), 0.4, 0.2)
    for x, z, tip in ((2.5, 0.96, 10), (2.42, 0.93, -14)):
        lathe([(0, 0.0), (0.02, 0.05), (0.024, 0.5), (0.065, 0.52), (0.065, 0.56), (0, 0.575)], nail, 16, (x, -1.12 if tip > 0 else -0.86, z - 0.62), (tip, -15, 0), 30)
    die(5, 3, 1, loc=(-1.42, 0.35, 0.36), rot=(0, 0, -52), scale=0.72)
    die(5, 1, 4, M.ivory(seed=2), loc=(-0.2, 1.15, 0.36), rot=(0, 0, -22), scale=0.72)
    die(5, 4, 6, M.ivory(seed=6), loc=(1.18, -0.98, 1.05), rot=(14, 22, -40), scale=0.72)
    die(5, 1, 4, M.ivory(seed=9), loc=(-1.5, -1.05, -0.24), rot=(24, 30, -20), scale=0.72)
    rng = random.Random(8)
    dust = M.wood((0.5, 0.3, 0.14), (0.2, 0.1, 0.04), 0.0)
    for i in range(20):
        rock(rng.uniform(0.015, 0.05), dust, i, (rng.uniform(-2.0, 2.0), rng.uniform(-1.6, -0.2), rng.uniform(0.05, 1.0)), [rng.uniform(0, 360) for _ in range(3)], (2.4, 0.5, 0.4), 0.9, 1)
    haze((6, 3, 1.6), (0, -0.4, 0.4), 0.35, (0.8, 0.7, 0.56), 1.4, 0.44)
    lamp((-3.4, -3.0, 4.6), (0, 0, 0.3), 0.9, 560, (1, 0.86, 0.64))
    lamp((3.6, 3.4, 3.0), (0, 0, 0.4), 1.4, 330, (0.5, 0.66, 1.0))
    camera((0, -8.8, 3.9), (0, 0, 0.28), lens=72, fstop=2.4, focus=(-0.2, -0.8, 0.5))
    return {"bloom": 0.14, "samples": 160}


def the_cut():
    """A dagger parts one card from two."""
    sky((0.03, 0.09, 0.07), (0.006, 0.02, 0.018), 1.0, ambient=(0.05, 0.07, 0.06))
    grid(30, 30, 8, 8, lambda x, y: 0, M.felt((0.012, 0.085, 0.055)))
    back = plate("back", press.back().ink)

    def face(t):
        picture = t.node("ShaderNodeTexImage", {"Vector": t.node("ShaderNodeTexCoord").outputs["UV"]}, image=back)
        return {"Base_Color": picture.outputs[0], "Normal": t.bump(t.noise(60, detail=3), 0.05, 0.01)}

    print_mat = material("back", face, Roughness=0.55, Coat_Weight=0.08, Coat_Roughness=0.3)
    core = material("core", Base_Color=(0.78, 0.72, 0.6), Roughness=0.8)
    wide, tall = 1.24, 1.752

    def card(loc, rot, bow=0.05):
        ring = rounded(wide, tall, 0.075, 8)
        n = 16
        body = slab(ring, 0.018, core, bevel=0.004)
        verts, faces, uvs = [], [], []
        for j in range(n + 1):
            for i in range(n + 1):
                x, y = (i / n - 0.5) * wide * 0.997, (j / n - 0.5) * tall * 0.998
                k = 0.075
                dx, dy = max(0, abs(x) - (wide / 2 - k)), max(0, abs(y) - (tall / 2 - k))
                far = math.hypot(dx, dy)
                if far > k:
                    x = math.copysign(wide / 2 - k + dx / far * k, x)
                    y = math.copysign(tall / 2 - k + dy / far * k, y)
                verts.append((x, y, 0.0096))
                uvs.append((x / wide + 0.5, y / tall + 0.5))
        for j in range(n):
            for i in range(n):
                a = j * (n + 1) + i
                faces.append((a, a + 1, a + n + 2, a + n + 1))
        top = mesh("face", verts, faces, print_mat)
        layer = top.data.uv_layers.new(name="UVMap")
        for loop in top.data.loops:
            layer.data[loop.index].uv = uvs[loop.vertex_index]
        top.parent = body
        return place(body, loc, rot)

    card((-1.12, -0.05, 0.05), (0, 2.5, 12))
    card((0.92, 0.08, 0.05), (0, -1.5, -3))
    card((1.42, -0.1, 0.115), (0, -4, -17))
    steel, gilt = M.steel((0.74, 0.75, 0.78), 0.14, (30, 30, 1)), M.gold((1.0, 0.68, 0.26), 0.2, 0.5)
    verts, faces = [], []
    for k, (z, half, thick) in enumerate([(0, 0.004, 0.003), (0.3, 0.07, 0.02), (0.8, 0.1, 0.028), (1.35, 0.115, 0.032)]):
        verts += [(-half, 0, z), (-half * 0.22, -thick, z), (half * 0.22, -thick, z), (half, 0, z), (half * 0.22, thick, z), (-half * 0.22, thick, z)]
        if k:
            a, b = (k - 1) * 6, k * 6
            faces += [(a + i, a + (i + 1) % 6, b + (i + 1) % 6, b + i) for i in range(6)]
    parts = [mesh("blade", verts, faces, steel),
             tube([(-0.36, 0, 1.33), (-0.2, 0, 1.4), (0, 0, 1.39), (0.2, 0, 1.4), (0.36, 0, 1.33)], 0.045, gilt, sides=8, taper=lambda t: 0.75 + abs(t - 0.5)),
             ball(0.062, gilt, (-0.37, 0, 1.33)), ball(0.062, gilt, (0.37, 0, 1.33)),
             lathe([(0, 1.4), (0.06, 1.4), (0.082, 1.55), (0.066, 1.72), (0.078, 1.86), (0.06, 1.95), (0, 1.95)], M.leather((0.12, 0.018, 0.014), 0.6, 30)),
             lathe([(0, 1.93), (0.06, 1.94), (0.1, 2.02), (0.1, 2.07), (0.05, 2.14), (0, 2.15)], gilt),
             *[lathe([(0.075, 1.5 + i * 0.13), (0.09, 1.515 + i * 0.13), (0.075, 1.53 + i * 0.13)], gilt, 40) for i in range(3)]]
    group(parts, (-0.13, -0.36, -0.1), (9, 11, 24), 0.94)
    light = glow("cut", (1.0, 0.78, 0.36), 3.2)
    tube([(-0.36, -1.5, 0.012), (-0.16, -0.5, 0.012), (0.02, 0.4, 0.012), (0.16, 1.5, 0.012)], 0.018, light, taper=lambda t: max(0.05, math.sin(math.pi * t)), sides=4)
    spark((-0.1, -0.3, 0.16), 5, (1, 0.74, 0.4), 0.15)
    eye = (0, -6.6, 5.0)
    mirrored((-0.6, 0.1, 0.05), (0, 0, 1), 20, (2.6, 1.0), 4.6, (1, 0.93, 0.82), (0, -6.6, 5.6))
    lamp((-3.4, -2.6, 4.4), (0, 0, 0.2), 0.9, 420, (1, 0.88, 0.7))
    lamp((3.2, 3.2, 3.0), (0, 0, 0.3), 1.3, 280, (0.66, 0.9, 0.9))
    camera(eye, (0.12, 0, 0.4), lens=80, fstop=2.8, focus=(0, -0.3, 0.3))
    return {"bloom": 0.2, "threshold": 0.74}


SCENES = {
    "counterpunch": counterpunch,
    "coldFeet": cold_feet,
    "bribe": bribe,
    "looseBoard": loose_board,
    "theCut": the_cut,
}
