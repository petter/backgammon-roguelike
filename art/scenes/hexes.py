"""Pictures for the curses, and for the wards that stop them or send them back. A hex shows as violet light."""

import math
import random

import materials as M
from mathutils import Vector
from nature import breeze, haze, rock, ward
from nodes import glow, material
from pieces import CHECKER_R, arc, chain, checker, coin, die
from shapes import ball, bezier, box, cut, fuse, grid, group, lathe, modify, slab, tube
from studio import camera, glint, lamp, room, sky, spark, spotlight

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


def spectre():
    """What the hand of a hex is made of: old bone gone violet, with a little light of its own where it turns from us."""

    def build(t):
        rim = t.node("ShaderNodeLayerWeight", {"Blend": 0.35}).outputs["Facing"]
        mottle, fine = t.noise(3.0, detail=7, rough=0.65, warp=0.5), t.noise(16, detail=6, rough=0.7)
        return {"Base_Color": t.ramp(mottle, [(0.34, (0.075, 0.035, 0.14)), (0.52, (0.21, 0.125, 0.32)), (0.7, (0.44, 0.33, 0.52))]),
                "Emission_Color": t.ramp(rim, [(0.35, (0.0, 0.0, 0.0)), (0.95, (0.34, 0.12, 0.8))]),
                "Normal": t.bump(t.math("ADD", mottle, t.math("MULTIPLY", fine, 0.35)), 0.5, 0.05)}

    return material("spectre", build, Roughness=0.55, Emission_Strength=0.5)


def claw(loc, rot, scale=1.0, curl=1.0, spread=1.0):
    """The hand of a hex, all bone and claw. It reaches to the left, with its back turned up."""
    skin, nail = spectre(), material("nail", Base_Color=(0.62, 0.54, 0.43), Roughness=0.35)
    palm = [ball(0.52, skin, (0.12, 0, 0), (1.2, 1.06, 0.46)), ball(0.34, skin, (0.1, -0.36, -0.06), (1.2, 0.8, 0.6)), ball(0.3, skin, (0.62, 0, 0.03), (1.5, 1.1, 0.95))]
    lumps, nails = palm, []

    def finger(path, thick, thin):
        lumps.append(tube(path, thick, skin, taper=lambda t: 1 - thin * t))
        lumps.extend(ball(thick * (1.26 - 0.1 * k), skin, path[k]) for k in range(1, len(path) - 1))
        end, down = Vector(path[-1]), Vector((0, 0, -1))
        way = (end - Vector(path[-2])).normalized()
        hook = [end - way * 0.1, end + way * 0.1, end + way * 0.24 + down * 0.05, end + way * 0.36 + down * 0.17]
        nails.append(tube(hook, thick * 0.62, nail, taper=lambda t: 1 - 0.97 * t))

    for y, long in ((-0.43, 1.22), (-0.14, 1.4), (0.15, 1.34), (0.42, 1.08)):
        joints = ((0.2, 1.14, 0.28), (0.52, 1.36, 0.28 + 0.12 * curl), (0.82, 1.56, 0.34 - 0.12 * curl), (1.0, 1.66, 0.34 - 0.42 * curl))
        finger([(-0.2, y * 0.9, 0.02), *((-0.36 - x * long, y * (1 + (wide - 1) * spread), z) for x, wide, z in joints)], 0.125, 0.36)
    finger([(0.25, -0.42, -0.08), (-0.1, -0.84, -0.06), (-0.5, -1.06, -0.12), (-0.86, -1.04, -0.3)], 0.15, 0.3)
    arm = [(0.2, 0, 0), (0.7, 0.01, 0.03), (1.3, 0.1, 0.12), (2.2, 0.34, 0.34), (3.6, 0.8, 0.7)]
    lumps.append(tube(arm, 0.36, skin, taper=lambda t: 0.5 + 0.62 * min(1, t * 2)))
    return group([fuse(lumps, skin, 0.034, 9), *nails], loc, rot, scale)


def backstep():
    """The hand has caught a checker that had just landed, and hauls it back where it came from."""
    sky((0.03, 0.02, 0.04), (0.01, 0.01, 0.015), 1.0, ambient=(0.04, 0.04, 0.065))
    grid(26, 18, 1, 1, lambda x, y: 0, M.points(pitch=2.2, near=-4.4, far=4.8))
    lathe(arc(CHECKER_R, 0, 0.03, 0, 360, 10), glow("landing", (1.0, 0.36, 0.03), 1.9), 96, (-2.2, -0.7, 0.03), sharp=80).visible_shadow = False
    checker(True, (0.02, -0.56, 0.52), (10, -20, 6), 1.04)
    claw((1.72, -0.2, 1.05), (12, -14, 8), 1.18)
    for y, seed in ((-1.25, 3), (-0.68, 8), (-0.18, 12)):
        breeze([(-2.6, y, 0.04), (-1.8, y, 0.05), (-1.0, y + 0.04, 0.06), (0.1, y + 0.1, 0.1)], 0.42, VIOLET, 1.1, 0.8, seed, face=(0, -0.2, 1))
    haze((5.0, 4.6, 3.0), (4.3, 0.8, 1.6), 1.0, (0.42, 0.2, 0.85), 1.9, 0.46, 0.35, 0.3)
    spark((0.6, 0.9, 0.4), 30, VIOLET, 0.2)
    lamp((-3.8, -3.0, 7.0), (0, 0, 0.6), 0.8, 560, (1.0, 0.95, 0.9))
    spotlight((-3.2, -1.0, 7), (-1.9, -0.6, 0), 1500, 30, 0.9, (1, 0.84, 0.62), 0.1)
    lamp((4.4, 4.2, 4.0), (0.2, 0, 0.8), 1.6, 600, (0.6, 0.4, 1.0))
    room(18, (0.9, 0.85, 1.0), far=8, height=4)
    camera((0.2, -9.4, 9.8), (0.2, -0.2, 0.5), lens=62, fstop=2.8, focus=(0.0, -0.7, 0.9))
    return {"bloom": 0.14, "threshold": 0.74, "vignette": 0.26}


def shod():
    """An iron horseshoe, points up to hold the luck in, with blue light down in its groove."""

    def line(r):
        out = []
        for i in range(61):
            a = math.radians(-222 + 264 * i / 60)
            high = max(0, math.sin(a))
            out.append((r * math.cos(a) * (1 - 0.12 * high**1.5), r * math.sin(a) * 1.12 + 0.1 * high))
        return out

    outer, inner = line(0.98), line(0.6)
    shoe = slab([*outer, *reversed(inner)], 0.15, M.iron((0.095, 0.097, 0.11), 0.42, 0.5), bevel=0.035)
    dark = material("hole", Base_Color=(0.008, 0.007, 0.006), Roughness=1.0)
    holes, spots = [], []
    for i in (8, 15, 22, 38, 45, 52):
        x, y = (outer[i][0] * 0.52 + inner[i][0] * 0.48, outer[i][1] * 0.52 + inner[i][1] * 0.48)
        spots.append((x, y, math.degrees(math.atan2(y, x))))
        holes.append(box((0.075, 0.115, 0.5), dark, (x, y, 0.22), (0, 0, spots[-1][2]), bevel=0))
    cut(shoe, holes)
    groove = [(o[0] * 0.53 + n[0] * 0.47, o[1] * 0.53 + n[1] * 0.47, 0.079) for o, n in zip(outer, inner)]
    cut(shoe, [tube(groove[a:b], 0.03, dark, sides=4) for a, b in ((5, 25), (36, 56))])
    rune = glow("rune", (0.12, 0.42, 1.0), 5)
    parts = [shoe, *(tube([(x, y, 0.058) for x, y, _ in groove[a:b]], 0.012, rune, sides=4) for a, b in ((5, 25), (36, 56)))]
    nail = M.iron((0.14, 0.14, 0.15), 0.3, 0.3)
    for k in (0, 2, 3, 5):
        x, y, a = spots[k]
        parts.append(lathe([(0, 0.13), (0.05, 0.115), (0.068, 0.07), (0.04, 0.0)], nail, 4, (x, y, 0.02), (0, 0, a + 45), 20))
    return parts


def horseshoe():
    """The hand of a hex reaches for a horseshoe nailed to an old post, and gets no further than its light."""
    sky((0.13, 0.085, 0.2), (0.012, 0.012, 0.045), 0.9, clouds=((0.02, 0.015, 0.045), 3.0, 0.5), ambient=(0.06, 0.06, 0.11), low=-0.05, high=0.3, stars=0.5)
    grid(60, 50, 60, 50, lambda x, y: -1.9 + 0.5 * math.sin(x * 0.18 + 0.7) + 0.35 * math.sin(y * 0.3 + x * 0.1), M.earth((0.05, 0.08, 0.04)), loc=(0, 27, 0))
    box((1.6, 0.5, 6.4), M.wood((0.3, 0.18, 0.1), (0.07, 0.038, 0.02), 0.0, along="Z", seed=3), (1, 0.34, 0), bevel=0.05)
    rng = random.Random(2)
    dry = material("crack", Base_Color=(0.01, 0.006, 0.004), Roughness=1.0)
    for i in range(7):
        x, z = rng.uniform(-0.7, 0.7), rng.uniform(-1.4, 1.2)
        slab([(x, z), (x + 0.018, z + 0.3), (x + 0.004, z + 0.9), (x - 0.016, z + 0.32)], 0.02, dry, bevel=0, loc=(1, 0.085, 0), rot=(90, 0, 0))
    group(shod(), (1, 0, 0.05), (90, 0, -3), 1.1)
    middle, radius = Vector((1, -0.1, 0.05)), 1.62
    ball(radius, ward((0.34, 0.6, 0.9), 1.5), tuple(middle), detail=6).visible_shadow = False
    claw((-2.42, -1.12, 0.12), (68, 0, 171), 0.98, 0.35, 1.5)
    # Rings run out over the bubble from where it was struck.
    way = Vector((-0.86, -0.5, 0.06)).normalized()
    lean = [math.degrees(a) for a in way.to_track_quat("Z", "Y").to_euler()]
    ripple = glow("ripple", (0.3, 0.58, 0.9), 1.7)
    for wide, thick in ((6, 0.017), (12.5, 0.013), (20, 0.0095), (28.5, 0.006)):
        a = math.radians(wide)
        ring = [(radius * math.sin(a) * math.cos(t), radius * math.sin(a) * math.sin(t), 0) for t in (2 * math.pi * i / 40 for i in range(40))]
        tube(ring, thick, ripple, closed=True, sides=4, loc=middle + way * radius * math.cos(a), rot=lean).visible_shadow = False
    hit = middle + way * (radius + 0.03)
    ball(0.07, glow("hit", (0.85, 0.93, 1.0), 6), tuple(hit), detail=3)
    embers = glow("ember", (0.3, 0.68, 1.0), 4.5), glow("ember", (0.62, 0.3, 1.0), 5)
    for i in range(16):
        fly = Vector((-1, rng.uniform(-0.7, 0.2), rng.uniform(-1.5, 1.5))).normalized()
        far = 0.25 + 1.5 * rng.random() ** 1.3
        ball(0.012 * (1.2 - far / 1.9), rng.choice(embers), tuple(hit + fly * far), (4.2, 1, 1), (0, math.degrees(math.atan2(fly.z, -fly.x)), 0), detail=2)
    spark((-0.8, -0.95, 0.1), 34, (0.6, 0.8, 1.0), 0.2)
    haze((4.0, 3.0, 3.6), (-3.6, 0.6, 0.2), 0.7, (0.36, 0.22, 0.6), 1.7, 0.46, 0.35, 0.2)
    lamp((-3.2, -2.2, 3.8), (1, 0, 0.1), 0.6, 1000, (1, 0.84, 0.62))
    lamp((5.0, -1.4, 1.4), (1, 0, 0), 2.0, 170, (0.5, 0.72, 1.0))
    room(20, (0.95, 0.92, 0.95))
    camera((0.1, -8.8, 0.35), (0.0, 0, 0.05), lens=64, fstop=2.0, focus=(0.6, -0.3, 0.1))
    return {"bloom": 0.12, "threshold": 0.78, "vignette": 0.24}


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
    """A hand mirror throws a bolt of hexing light back at the hand that cast it."""
    sky((0.72, 0.36, 0.5), (0.05, 0.02, 0.13), 0.95, clouds=((0.035, 0.015, 0.075), 3.4, 0.6), ambient=(0.07, 0.05, 0.12), low=-0.05, high=0.24)
    grid(60, 60, 60, 60, lambda x, y: -2.1 + 0.4 * math.sin(x * 0.2 + 1.4) + 0.25 * math.sin(y * 0.3 + x * 0.12) + 0.03 * max(0, y + 20), M.earth((0.06, 0.045, 0.05)), loc=(0, 26, 0))
    gilt = M.gold((1.0, 0.72, 0.32), 0.18, 0.55)
    tall, wide = 0.92, 0.7
    parts = []

    def oval(k, lift=0.0, n=72):
        return [(wide * k * math.cos(2 * math.pi * i / n), lift, tall * k * math.sin(2 * math.pi * i / n)) for i in range(n)]

    parts.append(tube(oval(1.0), 0.1, gilt, closed=True, sides=8))
    parts.append(tube(oval(0.885, -0.05), 0.034, gilt, closed=True, sides=6))
    for i in range(44):
        a = 2 * math.pi * i / 44
        parts.append(ball(0.034, gilt, (wide * 1.13 * math.cos(a), -0.03, tall * 1.1 * math.sin(a)), detail=3))
    glass = material("glass", lambda t: {"Roughness": t.ramp(t.noise(3, detail=6), [(0.45, 0.01), (0.8, 0.1)])},
                     Base_Color=(0.86, 0.9, 0.97), Metallic=1.0)
    parts.append(slab([(x * 0.94, z * 0.94) for x, _, z in oval(0.93)], 0.03, glass, bevel=0.006, rot=(90, 0, 0)))
    parts.append(lathe([(0, -1.55), (0.09, -1.53), (0.15, -1.44), (0.1, -1.36), (0.075, -1.3), (0.1, -1.0), (0.085, -0.5), (0.13, -0.32), (0.09, -0.22), (0.17, -0.1), (0.2, 0.0), (0.1, 0.1), (0, 0.1)],
                       gilt, 48, (0, 0, -tall - 0.05), sharp=60))
    for sign in (-1, 1):
        curl = [(sign * x, -0.02, z) for x, z in ((0.06, tall + 0.06), (0.2, tall + 0.2), (0.34, tall + 0.12), (0.26, tall + 0.02), (0.2, tall + 0.09))]
        parts.append(tube(curl, 0.034, gilt, sides=6, taper=lambda t: 1.2 - 0.6 * t))
    parts.append(ball(0.085, gilt, (0, -0.02, tall + 0.2), detail=4))
    # Turned half to the hand and half to us, so that the glass shows us the hand.
    group(parts, (1.05, 0, 0.22), (-4, 9, -36), 1.34)
    claw((-2.5, -1.0, 0.0), (62, 0, 168), 1.0, 0.2, 1.7)
    hit = Vector((0.9, -0.16, 0.42))
    light, rng = glow("bolt", (0.52, 0.2, 1.0), 9), random.Random(4)
    strike(bolt((-1.0, -1.15, 0.86), hit, rng, 0.1), 0.03, light, rng, 3)
    strike(bolt(hit, (-1.5, -1.3, -0.2), rng, 0.13), 0.026, light, rng, 3)
    ball(0.1, glow("flash", (0.86, 0.72, 1.0), 9), tuple(hit), detail=3)
    embers = glow("ember", (0.72, 0.4, 1.0), 5), glow("ember", (1.0, 0.72, 0.34), 5)
    for _ in range(22):
        fly = Vector((-1, rng.uniform(-0.7, 0.1), rng.uniform(-1.2, 1.2))).normalized()
        far = 0.2 + 1.2 * rng.random() ** 1.4
        ball(0.014 * (1.2 - far / 1.9), rng.choice(embers), tuple(hit + fly * far), (3.6, 1, 1), (0, math.degrees(math.atan2(fly.z, -fly.x)), 0), detail=2)
    # Left out of reflections, or the glass shows the lamp itself as a white disc.
    spark(hit + Vector((-0.2, -0.4, 0)), 40, (0.55, 0.25, 1.0), 0.2).visible_glossy = False
    haze((4.2, 3.0, 3.6), (-3.6, 0.6, 0.2), 0.7, (0.36, 0.2, 0.62), 1.7, 0.46, 0.4, 0.2)
    lamp((-3.0, -3.4, 4.0), (0.8, 0, 0.2), 1.0, 640, (1, 0.86, 0.68))
    lamp((4.4, 2.6, 3.0), (0.8, 0, 0.2), 1.4, 420, (1, 0.62, 0.36))
    room(16, (0.95, 0.9, 1.0))
    camera((0.1, -8.8, 0.35), (0.0, 0, 0.12), lens=62, fstop=2.2, focus=(0.8, -0.3, 0.2))
    return {"bloom": 0.36, "threshold": 0.7, "vignette": 0.24}


SCENES = {
    "leadWeight": lead_weight,
    "backstep": backstep,
    "horseshoe": horseshoe,
    "shackles": shackles,
    "mirror": mirror,
}
