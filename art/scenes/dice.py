"""Pictures for the cards that change your dice."""

import math
import random

import materials as M
from mathutils import Euler, Vector
from nature import bokeh, breeze, leaf, plant, rock, scatter, splash
from nodes import glow, material
from pieces import coin, die
from shapes import ball, bezier, box, cut, grid, group, lathe, mesh, place, slab, tube
from studio import camera, glint, lamp, mirrored, plain, reserve, room, sky, spark


def arrow(points, width, mat, head=2.4, thick=0.05):
    """A flat arrow bent along a path in the XZ plane, thin at its tail."""
    path = bezier(points, 20)
    n = len(path)
    left, right = [], []
    for i, (x, _, z) in enumerate(path):
        a, b = path[max(0, i - 1)], path[min(n - 1, i + 1)]
        dx, dz = b[0] - a[0], b[2] - a[2]
        size = math.hypot(dx, dz)
        nx, nz = -dz / size, dx / size
        half = width / 2 * (0.25 + 0.75 * (i / n) ** 0.7)
        left.append((x + nx * half, z + nz * half))
        right.append((x - nx * half, z - nz * half))
    (x, _, z), (px, _, pz) = path[-1], path[-3]
    size = math.hypot(x - px, z - pz)
    dx, dz = (x - px) / size, (z - pz) / size
    w = width * head / 2
    tip = [(x - dz * w, z + dx * w), (x + dx * w * 1.7, z + dz * w * 1.7), (x + dz * w, z - dx * w)]
    outline = [*left, *tip, *reversed(right)]
    return slab(outline, thick, mat, bevel=0.012, rot=(90, 0, 0), loc=(0, points[0][1], 0))


def loaded():
    """A die of solid gold bursting out of a pool of the molten metal, with a crown of it thrown up round."""
    plain("Khronos PBR Neutral")
    # Gold has only the colour of what it mirrors: black behind, for the pool to fade into, and a
    # golden room above and before it. One gives way to the other abruptly: every shade between is brown.
    sky((0.004, 0.003, 0.002), (0.004, 0.003, 0.002), axis=(0, -0.15, 1),
        ambient=[(0.6, (0.004, 0.003, 0.002)), (0.64, (0.85, 0.635, 0.115)), (0.8, (1.15, 0.885, 0.22)), (1.0, (1.5, 1.21, 0.58))])
    tone, six = (1.0, 0.80, 0.16), {side: 6 for side in ("top", "front", "right", "bottom", "back", "left")}
    molten = material("molten", Base_Color=tone, Metallic=1.0, Roughness=0.04)
    enamel = material("enamel", Base_Color=(0.001, 0.001, 0.003), Roughness=0.16, Specular_IOR_Level=0.05)
    at, turn, eye = Vector((0.02, 0, 1.46)), (0, 33, -34.5), (0, -9.6, 2.95)
    # Satin, to look solid beside the liquid.
    cube = die(6, 6, 6, M.gold(tone, rough=0.16, worn=0.05), enamel, loc=at, rot=turn, scale=1.19, faces=six, collar=molten)
    spin = Euler([math.radians(a) for a in turn]).to_matrix()
    fingers = [(6, 0.8, 0.78, 0.15), (40, 1.02, 0.66, 0.12), (141, 1.14, 0.72, 0.135), (175, 0.92, 0.8, 0.18),
               (213, 0.46, 0.52, 0.13), (254, 0.28, 0.32, 0.11), (312, 0.44, 0.44, 0.14)]
    # The strand wraps the round of the lowest corner.
    splash(molten, fingers, at + spin @ Vector((0.4, -0.4, -0.4)) * 1.19)
    for x, y, z, size in ((-1.5, 0.2, 1.74, 0.15), (-1.3, 0, 2.08, 0.05), (-1.66, 0, 1.5, 0.045), (1.34, 0.2, 1.68, 0.07), (1.58, 0.2, 1.98, 0.125)):
        ball(size, molten, (x, y, z), (1, 1, 1.16), (0, math.degrees(math.atan2(x, z)), 0), detail=5)
    # Sparks thrown out to both sides, behind the die so that none crosses it.
    rng = random.Random(9)
    hot = [glow("spark", (1.0, 0.62, 0.1), 1.5), glow("spark", (1.0, 0.45, 0.04), 1.1)]
    for i in range(16):
        a, far = math.radians(rng.uniform(8, 64)), rng.uniform(1.2, 2.3)
        x, z = math.cos(a) * far * (-1) ** i, math.sin(a) * far * 0.95
        ball(rng.choice([0.008, 0.011, 0.011, 0.017]), hot[i % 3 == 0], (x, rng.uniform(0.6, 2.0), 0.62 + z),
             (1, 1, rng.uniform(1, 2.6)), (0, math.degrees(math.atan2(x, z)), 0), detail=2)
    # Each face of the die has a light of its own, and so has its underside, which the crown mirrors.
    boxes = [mirrored(at, spin @ Vector(normal), power, size, far, (1, 0.82, 0.5), eye)
             for normal, power, size, far in (((-0.06, -1, 0.1), 16, (2.0, 2.4), 3.8), ((0.03, -1, 0), 5, (0.3, 4.0), 3.6),
                                              ((1, 0, 0.1), 1.3, (1.2, 1.2), 1.1), ((-0.1, 0, 1), 24, (2.6, 2.2), 3.8))]
    reserve([*boxes, lamp((-0.8, 0.24, 0.54), at + spin @ Vector((0, 0, -0.6)), 0.95, 2.4, (0.8, 1, 0.85))], cube)
    lamp((-3.4, -3.6, 5.2), (0, 0, 0.8), 3.4, 210, (1, 0.93, 0.8))
    # Edges of light, without which the drops look cut in half.
    for x in (-4.6, 4.6):
        lamp((x, 3.4, 2.6), (0, 0, 0.8), (1.4, 3.4), 13, (1, 0.78, 0.36))
    camera(eye, (0, 0, 1.08), lens=84, fstop=1.2, focus=(0, -0.6, 1.25))
    shine = [(0.578, 0.335, 0.09), (0.133, 0.213, 0.055), (0.868, 0.578, 0.05)]
    return {"after": lambda a: glint(a, shine), "bloom": 0.4, "threshold": 0.72, "whole": True, "contrast": 1.18, "vignette": 0.12, "saturation": 1.12}


def reroll():
    """Two dice swept up by a gust, with leaves flying past them."""
    sky((0.2, 0.5, 0.48), (0.02, 0.13, 0.17), 0.9, clouds=((0.66, 0.84, 0.8), 1.5, 0.36),
        ambient=(0.2, 0.3, 0.33), low=-0.04, high=0.22)
    grid(60, 40, 90, 60, lambda x, y: math.sin(x * 0.35) * 0.35 + math.sin(y * 0.4 + x * 0.2) * 0.3 - 2.1,
         M.earth((0.05, 0.15, 0.11)), loc=(0, 16, 0))
    die(5, 4, 6, loc=(-0.72, 0, 0.1), rot=(24, -18, -28), scale=1.0)
    die(3, 1, 2, M.ivory(seed=3), loc=(0.98, 0.7, 0.62), rot=(-12, 26, -40), scale=0.92)
    breeze([(-3.6, 0.9, -0.3), (-1.7, -0.9, -1.5), (0.3, -1.2, -0.75), (1.5, -0.5, -0.15), (2.6, 0.4, 0.4), (2.7, 1.4, 1.5), (1.2, 1.5, 1.5)], 0.95, opacity=0.95, strength=1.5)
    breeze([(-3.4, 1.4, 0.5), (-1.8, 1.3, 1.7), (-0.5, 1.2, 1.35), (0.5, 1.1, 0.45), (1.3, 0.9, -0.5), (2.5, 0.6, -0.6), (3.6, 0.8, 0.2)], 1.0, opacity=0.8, seed=3)
    breeze([(-3.0, -0.6, -1.0), (-1.2, -1.2, -0.7), (0.5, -1.2, -1.3), (3.0, -0.4, -0.85)], 0.5, opacity=0.85, seed=7)
    warm = [plant((0.6, 0.12, 0.01), (0.95, 0.32, 0.03)), plant((0.8, 0.36, 0.03), (0.95, 0.6, 0.08)),
            plant((0.45, 0.05, 0.01), (0.8, 0.16, 0.02))]
    for rng, at in scatter(26, 12, (2.1, 1.3, 1.0), (0.1, 0.9, 0.2)):
        if math.hypot(at[0] + 0.72, at[2] - 0.1) < 0.85 or math.hypot(at[0] - 0.98, at[2] - 0.62) < 0.8:
            continue
        leaf(rng.uniform(0.24, 0.4), rng.uniform(0.07, 0.12), rng.choice(warm), at,
             [rng.uniform(0, 360) for _ in range(3)])
    leaf(0.46, 0.13, warm[0], (1.3, -1.5, -0.62), (60, 30, 50))
    leaf(0.4, 0.12, warm[1], (0.1, -0.9, 0.98), (50, 60, -30))
    lamp((-4, -3, 4.6), (0, 0, 0.3), 1.6, 620, (1, 0.9, 0.74))
    lamp((4, 2.5, 2.5), (0, 0, 0.3), 2.0, 420, (0.6, 0.92, 1.0))
    camera((0, -8.6, 0.2), (0.1, 0, 0.26), lens=84, fstop=2.0, focus=(-0.72, -0.5, 0.1))
    return {"bloom": 0.14, "vignette": 0.26}


def flip_bones():
    """One die turned over into the other: the one becomes a six."""
    sky((0.05, 0.1, 0.24), (0.008, 0.014, 0.05), 1.0, ambient=(0.05, 0.07, 0.13), stars=0.9, low=0.0, high=0.3)
    grid(40, 40, 8, 8, lambda x, y: 0, M.felt((0.016, 0.085, 0.06)))
    die(1, 2, 3, loc=(-1.06, 0, 0.5), rot=(0, 0, -36))
    die(6, 5, 3, M.ivory(seed=5), loc=(1.06, 0, 0.5), rot=(0, 0, -52))
    light = glow("light", (1.0, 0.66, 0.22), 5.5)
    arrow([(-0.95, 0, 1.28), (-0.62, 0, 1.92), (0.5, 0, 1.98), (0.86, 0, 1.45)], 0.13, light)
    spark((0, -0.1, 1.5), 22, (1, 0.62, 0.25), 0.25)
    lamp((-3.6, -3.2, 4.2), (0, 0, 0.5), 1.8, 260, (1, 0.9, 0.74))
    lamp((3.4, 3.0, 2.6), (0, 0, 0.5), 2.0, 230, (0.42, 0.6, 1.0))
    camera((0, -7.6, 3.1), (0, 0, 0.8), lens=76, fstop=2.2, focus=(0, -0.55, 0.6))
    return {"bloom": 0.4, "threshold": 0.7}


def chisel():
    """A chisel driven into a die, which splits in two."""
    sky((0.2, 0.27, 0.15), (0.03, 0.05, 0.025), 0.9, clouds=((0.42, 0.46, 0.24), 2.2, 0.36), ambient=(0.13, 0.15, 0.12), low=-0.1, high=0.5)
    for i in range(7):
        box((9, 1.05, 0.3), M.wood((0.24, 0.115, 0.045), (0.06, 0.024, 0.01), 0.16, seed=i), (i % 3 - 1, (i - 2) * 1.07, -0.15), bevel=0.025)
    bone = M.ivory()
    core = material("core", lambda t: {"Base_Color": t.ramp(t.noise(7, detail=8), [(0.35, (0.42, 0.28, 0.14)), (0.7, (0.8, 0.66, 0.44))]),
                                       "Normal": t.bump(t.noise(9, detail=10, rough=0.7), 0.7, 0.06)}, Roughness=0.8)
    rng = random.Random(4)
    jag = [(rng.uniform(-0.05, 0.05), z / 8 - 0.75) for z in range(13)]
    for side in (-1, 1):
        half = place(die(6, 4, 5, bone), rot=(0, 0, -45))
        outline = [*jag, (-side * 2, 0.75), (-side * 2, -0.75)]
        wedge = slab(outline if side > 0 else outline[::-1], 3, core, bevel=0.0, rot=(90, 0, 0))
        cut(half, [wedge])
        group([half], loc=(side * 0.17, 0, 0.53), rot=(0, side * 12, 0))
    eye = (0, -8.4, 2.5)
    # Ground on both faces to a wedge, as a splitting chisel is.
    verts, faces = [], []
    for k, (z, half, thick) in enumerate([(0.0, 0.2, 0.004), (0.42, 0.21, 0.075), (0.5, 0.21, 0.08), (0.98, 0.19, 0.085), (1.06, 0.12, 0.085)]):
        verts += [(-half, -thick, z), (half, -thick, z), (half, thick, z), (-half, thick, z)]
        if k:
            a, b = (k - 1) * 4, k * 4
            faces += [(a + i, a + (i + 1) % 4, b + (i + 1) % 4, b + i) for i in range(4)]
    faces.append((16, 17, 18, 19))
    blade = mesh("blade", verts, faces, M.steel((0.72, 0.73, 0.75), 0.14, (30, 30, 1)))
    parts = [blade,
             lathe([(0.05, 0.98), (0.1, 1.02), (0.1, 1.16), (0.0, 1.16)], M.steel(), sharp=50),
             lathe([(0.0, 1.1), (0.14, 1.1), (0.17, 1.14), (0.18, 1.34), (0.0, 1.34)], M.gold((1.0, 0.66, 0.28), 0.22), sharp=30),
             lathe([(0.0, 1.3), (0.18, 1.32), (0.23, 1.5), (0.215, 1.8), (0.25, 2.3), (0.22, 2.6), (0, 2.66)],
                   M.wood((0.5, 0.16, 0.045), (0.16, 0.04, 0.012), 0.5, along="Z"), sharp=60)]
    group(parts, loc=(0.0, -0.1, 0.56), rot=(4, 6, 16), scale=1.0)
    mirrored((0, -0.2, 1.1), (0.27, -0.95, 0.06), 34, (1.6, 1.0), 3.6, (0.95, 0.98, 1.0), eye)
    chips = random.Random(9)
    for i in range(34):
        a = chips.uniform(0.05, math.pi - 0.05)
        far = chips.uniform(0.3, 1.25)
        at = (math.cos(a) * far * 1.35, chips.uniform(-0.8, 0.3), 1.0 + math.sin(a) * far * 0.62)
        if i % 3 == 0:
            at = (chips.uniform(-1.9, 1.9), chips.uniform(-1.3, 0.2), 0.04)
        rock(chips.uniform(0.02, 0.07), bone, i, at, [chips.uniform(0, 360) for _ in range(3)], (1, 0.6, 0.45), 0.9, 1)
    lamp((-3.4, -2.6, 4.4), (0, 0, 0.6), 1.3, 430, (1, 0.88, 0.7))
    lamp((3.6, 2.8, 2.6), (0, 0, 0.8), 1.8, 360, (0.7, 0.95, 0.72))
    camera(eye, (0.04, 0, 1.02), lens=78, fstop=2.0, focus=(0, -0.6, 0.7))
    return {"bloom": 0.14}


def heart(steps=40, width=0.86):
    """The outline of a clover leaflet: a heart with its point at the origin, one unit long."""
    out = []
    for i in range(steps + 1):
        t = math.pi - 2 * math.pi * i / steps
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        out.append((x / 32 * width, (y + 17) / 29))
    return out


def charm():
    """A four-leaf clover, wet with dew, in moonlight."""
    sky((0.014, 0.05, 0.15), (0.002, 0.006, 0.028), 1.0, ambient=(0.025, 0.045, 0.09), low=-0.1, high=0.35)

    def blade(t):
        near = t.node("ShaderNodeTexCoord").outputs["UV"]
        out = t.node("ShaderNodeSeparateXYZ", {0: near})
        along, across = out.outputs["Y"], t.math("ABSOLUTE", t.math("SUBTRACT", out.outputs["X"], 0.5))
        square = t.math("MULTIPLY", across, across)
        rib = t.ramp(across, [(0.0, 1.0), (0.022, 0.0)], "EASE")
        # Side veins leave the rib at a slant, fine and a little uneven, and bend toward the tip.
        stray = t.math("MULTIPLY", t.noise(5, near, detail=2), 0.07)
        lean = t.math("ADD", t.math("SUBTRACT", along, t.math("MULTIPLY", across, 1.05)), t.math("ADD", square, stray))
        vein = t.ramp(t.math("SINE", t.math("MULTIPLY", lean, 120.0)), [(0.5, 0.0), (1.0, 1.0)], "EASE")
        # The pale crescent a clover wears across each leaf, ragged at both edges.
        ragged = t.math("MULTIPLY", t.noise(13, near, detail=4), 0.16)
        band = t.math("ADD", along, t.math("ADD", t.math("MULTIPLY", square, 2.1), ragged))
        pale = t.ramp(band, [(0.46, 0.0), (0.6, 1.0), (0.66, 0.8), (0.8, 0.0)], "EASE")
        body = t.ramp(t.noise(3, detail=5), [(0.35, (0.012, 0.13, 0.018)), (0.7, (0.04, 0.29, 0.03))])
        marked = t.mix(t.math("MULTIPLY", pale, 0.3), body, (0.3, 0.62, 0.26))
        lined = t.mix(t.math("MULTIPLY", vein, 0.22), marked, (0.14, 0.46, 0.1))
        return {"Base_Color": t.mix(t.math("MULTIPLY", rib, 0.5), lined, (0.3, 0.58, 0.2)),
                "Normal": t.bump(t.math("ADD", t.math("MULTIPLY", vein, -0.07), t.math("MULTIPLY", rib, -1.0)), 0.25, 0.02)}

    def clover_green(name, **finish):
        return material(name, blade, Subsurface_Weight=0.25, Subsurface_Radius=(0.3, 1.0, 0.12), Subsurface_Scale=0.08, **finish)

    green = clover_green("clover", Roughness=0.46, Coat_Weight=0.12, Coat_Roughness=0.25)
    # Those behind are dull: a shine out of focus is only a white patch.
    dull = clover_green("clover behind", Roughness=0.75, Specular_IOR_Level=0.15)
    dew = material("dew", Base_Color=(1, 1, 1), Roughness=0.0, IOR=1.25, Transmission_Weight=1.0)
    outline = heart()

    def leaflet(turn, seed, beads, mat):
        # No two leaves of a clover are quite the same size, nor folded or curled alike.
        rng = random.Random(seed * 7 + 2)
        size, wide = rng.uniform(0.88, 1.06), rng.uniform(1.02, 1.2)
        fold, curl, twist, wave = rng.uniform(0.2, 0.46), rng.uniform(0.08, 0.34), rng.uniform(-0.22, 0.22), rng.uniform(0, 6)

        def surface(x, y):
            ripple = 0.022 * math.sin(11 * y + 4 * x + wave) * min(1, abs(x) * 3)
            droop = 0.5 * max(0, abs(x) - 0.3) ** 2
            return fold * abs(x) ** 1.25 + curl * y * y - 0.12 * y + twist * x * y + ripple - droop

        rings, m = 18, len(outline)
        verts = [(x * k / rings, y * k / rings) for k in range(rings + 1) for x, y in outline]
        faces = []
        for k in range(rings):
            for j in range(m - 1):
                a = k * m + j
                faces.append((a, a + 1, a + m + 1, a + m))
        obj = mesh("leaflet", [(x, y + 0.03, surface(x, y)) for x, y in verts], faces, mat)
        layer = obj.data.uv_layers.new(name="UVMap")
        for loop in obj.data.loops:
            x, y = verts[loop.vertex_index]
            layer.data[loop.index].uv = (x + 0.5, y)
        obj.data.shade_smooth()
        place(obj, rot=(0, 0, turn + rng.uniform(-7, 7)), scale=(size * wide, size, size))
        rng = random.Random(seed)
        for _ in range(beads):
            y = rng.uniform(0.3, 0.86)
            x = rng.uniform(-0.62, 0.62) * y * 0.5
            size = rng.choice([0.018, 0.024, 0.032, 0.05])
            drop = ball(size, dew, (x, y, surface(x, y) + size * 0.42), (1, 1, 0.72), detail=4)
            drop.visible_shadow = False
            drop.parent = obj
        return obj

    def clover(count, loc, rot, scale, seed, beads=0, mat=dull):
        parts = [leaflet(360 / count * i + 45, seed + i, beads, mat) for i in range(count)]
        parts.append(tube([(0, 0, 0.02), (0.02, -0.05, -0.6), (-0.1, -0.25, -1.4), (-0.3, -0.5, -2.6)], 0.04, mat))
        return group(parts, loc, rot, scale)

    clover(4, (0.0, 0, 0.13), (62, 9, 7), 0.95, 3, 12, green)
    rng = random.Random(8)
    for i in range(18):
        x = rng.choice([-1, 1]) * rng.uniform(1.1, 3.2)
        clover(3, (x, rng.uniform(1.2, 4.6), rng.uniform(-1.6, -0.7)), (rng.uniform(15, 55), rng.uniform(-20, 20), rng.uniform(0, 90)),
               rng.uniform(0.6, 0.9), 20 + i)
    for i in range(9):
        clover(3, (rng.uniform(-2.4, 2.4), rng.uniform(0.9, 2.0), rng.uniform(-1.9, -1.35)), (rng.uniform(10, 40), 0, rng.uniform(0, 90)), 0.75, 60 + i)
    moon = glow("moon", (1.0, 0.92, 0.72), 5)
    ball(0.6, moon, (3.35, 11, 2.3), detail=5)
    bokeh(22, 3, (3.6, 1.5, 1.6), (0, 6, 0.4), [(0.75, 0.9, 0.16), (0.5, 0.85, 0.2)], 0.03, 0.8)
    lamp((-2.4, -2.6, 4.2), (0, 0, 0.2), 1.0, 210, (0.88, 0.95, 1.0))
    lamp((2.8, 3.4, 3.0), (0, 0, 0.2), 1.6, 420, (0.6, 0.76, 1.0))
    camera((0, -6.9, 0.9), (0.05, 0, 0.14), lens=80, fstop=1.8, focus=(0, -0.2, 0.2))
    return {"bloom": 0.34, "threshold": 0.66}


def coin_toss():
    """A gold coin in the air over a die, by candlelight."""
    sky((0.24, 0.075, 0.014), (0.03, 0.01, 0.004), 0.8, ambient=(0.06, 0.032, 0.016))
    for i in range(8):
        box((11, 1.15, 0.3), M.wood((0.22, 0.09, 0.032), (0.05, 0.018, 0.007), 0.35, seed=i + 20), (i % 3 - 1, (i - 2) * 1.17, -0.15), bevel=0.02)
    turn, at, eye = (62, 16, 14), (-0.12, -0.2, 1.4), (0, -7.6, 1.7)
    coin(M.gold((1.0, 0.7, 0.27), rough=0.17, worn=0.5), at, turn, 0.74)
    normal = Euler([math.radians(a) for a in turn]).to_matrix() @ Vector((0, 0, 1))
    mirrored(at, normal, 30, (1.9, 0.8), 3.6, (1, 0.9, 0.7), eye)
    die(4, 2, 1, loc=(0.5, 0.3, 0.33), rot=(0, 0, -38), scale=0.66)
    bokeh(30, 11, (4.5, 1.2, 1.5), (0, 7.5, 1.9), [(1, 0.5, 0.14), (1, 0.66, 0.28), (1, 0.36, 0.08)], 0.06, 0.8)
    room(26, (1, 0.8, 0.52))
    lamp((-3.2, -2.6, 4.0), (0, 0, 0.8), 1.2, 330, (1, 0.84, 0.6))
    lamp((1.6, 3.6, 3.2), (0, 0, 1.0), 1.4, 330, (1, 0.62, 0.26))
    camera(eye, (0.0, 0, 1.06), lens=80, fstop=1.8, focus=(0, -0.4, 1.35))
    return {"bloom": 0.3, "threshold": 0.72}


SCENES = {
    "loaded": loaded,
    "reroll": reroll,
    "flipBones": flip_bones,
    "chisel": chisel,
    "charm": charm,
    "coinToss": coin_toss,
}
