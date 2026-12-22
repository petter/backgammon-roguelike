"""Pictures for the cards that change your dice."""

import math
import random

import bpy
import materials as M
from mathutils import Euler, Vector
from nature import blades, bokeh, breeze, haze, leaf, plant, rock
from nodes import glow, material
from pieces import coin, cushion, die
from shapes import ball, bezier, box, cut, grid, group, lathe, mesh, place, slab, tube
from studio import camera, glint, lamp, mirrored, plain, sheen, sky, spark, spotlight


def loaded():
    """A die of solid gold on a cushion of crimson velvet, like a crown jewel."""
    plain("Khronos PBR Neutral")
    # Gold has only the colour of what it mirrors, so it stands in a golden room that nothing else sees.
    sky((0.02, 0.002, 0.004), (0.004, 0.001, 0.001), low=-0.25, high=0.35, dull=False, axis=(-0.35, -0.2, 1), ambient=[
        (0.0, (0.55, 0.33, 0.05)), (0.4, (0.78, 0.53, 0.12)), (0.6, (0.98, 0.76, 0.27)), (0.8, (1.35, 1.12, 0.55)), (1.0, (2.0, 1.8, 1.15))])
    metal = material("gold", Base_Color=(1.0, 0.71, 0.14), Metallic=1.0, Roughness=0.05)
    enamel = material("enamel", Base_Color=(0.001, 0.001, 0.002), Roughness=0.08, Specular_IOR_Level=0.1)
    # On one corner, as only a die with a weight in it will stand.
    at, turn, eye = Vector((0, 0, 0.975)), (37.84, -34.11, -76.92), (0, -9.2, 2.75)
    six = {side: 6 for side in ("top", "front", "right", "bottom", "back", "left")}
    die(6, 6, 6, metal, enamel, loc=at, rot=turn, faces=six, collar=metal)
    # Across each face we see, light climbs slowly to white and drops off sharply, as from a window.
    white, pale, amber = (1, 0.97, 0.84), (1, 0.79, 0.34), (1, 0.55, 0.12)
    broad = [(0.22, amber, 0.8), (0.42, pale, 1.1), (0.54, white, 2.5), (0.56, white, 2.5), (0.585, amber, 0.72), (0.8, pale, 1.15)]
    slim = [(0.3, amber, 0.7), (0.44, pale, 0.95), (0.57, white, 2.3), (0.61, white, 2.3), (0.635, amber, 0.68), (0.8, pale, 1.1)]
    spin = Euler([math.radians(a) for a in turn]).to_matrix()
    for normal, shades, lean in (((1, 0, 0), broad, 62), ((0, -1, 0), slim, -40), ((0, 0, -1), slim, 80)):
        out = spin @ Vector(normal)
        sheen(at + out * 0.5, out, shades, lean, eye)
    silk = material("silk", Base_Color=(0.95, 0.52, 0.07), Metallic=0.75, Roughness=0.42)
    pillow = place(cushion(M.cloth((0.42, 0.006, 0.022), gloss=0.05), silk), rot=(0, 0, 9))
    curtain = grid(16, 7, 260, 4, lambda x, y: 0.34 * math.sin(x * 2.3 + 0.5 * math.sin(x * 0.9)) + 0.1 * math.sin(x * 5.1 + 1),
                   M.cloth((0.16, 0.003, 0.01), gloss=0), (0, 3.4, 1.6), (90, 0, 0))
    table = grid(18, 12, 1, 1, lambda x, y: 0, M.cloth((0.07, 0.002, 0.004), 0.3, gloss=0), (0, 0, -0.5))
    lamps = [spotlight((-2.7, 0.8, 7.0), (0, 0.05, 0.4), 5200, 19, color=(1, 0.94, 0.8)),
             # A pool of light on the curtain, for the die to stand out against.
             spotlight((-1.9, 0.9, 4.2), (0.1, 3.4, 0.9), 900, 46, 1.0, (1, 0.8, 0.7), 0.1),
             lamp((-3.4, -4.2, 5.0), (0, 0, 0.2), 2.4, 170, (1, 0.94, 0.82)),
             lamp((4.4, 3.0, 2.6), (0, 0, 0.2), (1.2, 3), 190, (1, 0.66, 0.5)),
             lamp((-4.2, 3.6, 2.2), (0, 0, 0.2), (1.2, 3), 130, (1, 0.5, 0.4))]
    # Red mirrored in the gold would turn it to copper.
    for thing in (pillow, *pillow.children_recursive, curtain, table, *lamps):
        thing.visible_glossy = False
    camera(eye, (0, 0, 0.66), lens=80, fstop=2.0, focus=(0, -0.4, 1.0))
    # The star is in the die's nearest corner.
    return {"after": lambda a: glint(a, [(0.517, 0.565, 0.085)]), "bloom": 0.34, "threshold": 0.8, "whole": True,
            "contrast": 1.14, "vignette": 0.12, "saturation": 1.15}


def windmill(loc, scale, turn):
    """A tower mill with canvas on its sails, for the far hills."""
    wall = material("brick", Base_Color=(0.2, 0.09, 0.045), Roughness=1.0)
    dark = material("tarred", Base_Color=(0.07, 0.035, 0.02), Roughness=0.9)
    cloth = material("canvas", Base_Color=(0.75, 0.5, 0.28), Roughness=1.0)
    parts = [lathe([(0, 2.5), (0.4, 2.5), (0.62, 0), (0, 0)], wall, 24),
             lathe([(0, 3.05), (0.2, 2.95), (0.42, 2.7), (0.46, 2.48), (0, 2.48)], dark, 24),
             box((0.24, 0.1, 0.42), dark, (0, -0.58, 0.24), bevel=0), box((0.16, 0.1, 0.2), dark, (0, -0.5, 1.5), bevel=0)]
    for k in range(4):
        sail = [box((0.05, 0.05, 1.75), dark, (0, 0, 0.9), bevel=0), box((0.4, 0.02, 1.3), cloth, (0.23, 0, 1.1), bevel=0)]
        sail += [box((0.44, 0.04, 0.03), dark, (0.22, -0.02, 0.5 + i * 0.24), bevel=0) for i in range(6)]
        parts.append(group(sail, (0, -0.62, 2.62), (0, turn + 90 * k, 0)))
    return group(parts, loc, (0, 0, -14), scale)


def reroll():
    """A gust off the hills picks two dice up again, in the last sun, with leaves and all."""
    sky((0.95, 0.42, 0.12), (0.008, 0.1, 0.17), 1.0, clouds=((0.8, 0.42, 0.22), 7.0, 0.36), ambient=(0.12, 0.17, 0.2), low=-0.06, high=0.13)

    def lie(x, y):
        return -1.02 + 0.06 * math.sin(x * 0.7 + 0.5) + 0.05 * math.sin(y * 0.8) + 0.035 * max(0, y - 6) * (1 + 0.8 * math.sin(x * 0.28 + 0.4))

    grid(70, 60, 90, 90, lie, M.earth((0.42, 0.24, 0.06)), loc=(0, 20, 0))
    grid(90, 20, 60, 20, lambda x, y: -2.4 + 1.5 * math.exp(-((x - 7) / 9) ** 2) + 1.1 * math.exp(-((x + 9) / 7) ** 2) + 0.3 * math.sin(x * 0.5),
         M.earth((0.1, 0.17, 0.13)), loc=(0, 36, 0))
    wheat = plant((0.55, 0.3, 0.06), (0.95, 0.66, 0.22))
    blades(46000, (6.0, 6.0), 0.42, wheat, 4, 0.014, lie, 0.35, lambda x, y: y > -2.0, wind=0.55)
    windmill((3.05, 13, -0.7), 0.74, 12)
    die(5, 4, 6, loc=(-0.78, 0, 0.16), rot=(24, -18, -28), scale=1.0)
    die(3, 1, 2, M.ivory(seed=3), loc=(0.36, 0.6, 0.86), rot=(-12, 26, -40), scale=0.8)
    white = (1.0, 0.95, 0.82)
    swirl = [(-3.6, 0.9, -0.35), (-1.7, -0.9, -1.35), (0.3, -1.2, -0.75), (1.4, -0.5, -0.1), (2.3, 0.4, 0.4), (2.2, 1.4, 1.6), (0.7, 1.5, 1.62)]
    breeze(swirl, 0.8, white, opacity=0.8, strength=1.5)
    breeze([(-3.4, 1.4, 0.6), (-1.8, 1.3, 1.75), (-0.5, 1.2, 1.3), (0.3, 1.1, 0.4), (1.1, 0.9, -0.45), (2.3, 0.6, -0.55), (3.6, 0.8, 0.2)], 0.9, white, opacity=0.75, seed=3)
    warm = [plant((0.6, 0.12, 0.01), (0.95, 0.32, 0.03)), plant((0.8, 0.36, 0.03), (0.95, 0.6, 0.08)), plant((0.45, 0.05, 0.01), (0.8, 0.16, 0.02))]
    rng = random.Random(12)
    path = [Vector(p) for p in bezier(swirl, 12)]
    for i in range(20):
        at = path[rng.randrange(6, len(path))] + Vector((rng.gauss(0, 0.2), rng.uniform(-0.2, 0.3), rng.gauss(0, 0.2)))
        if min(math.hypot(at.x + 0.78, at.z - 0.16), math.hypot(at.x - 0.36, at.z - 0.86)) > 0.75:
            leaf(rng.uniform(0.18, 0.32), rng.uniform(0.055, 0.1), rng.choice(warm), at, [rng.uniform(0, 360) for _ in range(3)])
    lamp((-4, -3, 4.6), (0, 0, 0.3), 1.6, 620, (1, 0.86, 0.64))
    lamp((5, 4.5, 2.2), (0, 0, 0.3), 2.0, 700, (1.0, 0.66, 0.34))
    lamp((-14, 6, 12), (3, 16, 0), 6, 9000, (1, 0.78, 0.5))
    camera((0, -8.6, -0.3), (0.08, 0, 0.3), lens=84, fstop=2.4, focus=(-0.72, -0.5, 0.1))
    return {"bloom": 0.2, "vignette": 0.24}


def flip_bones():
    """A die tossed over, seen before, in the air and after: the one it showed becomes a six."""
    sky((0.012, 0.03, 0.03), (0.006, 0.012, 0.014), 1.0, ambient=(0.05, 0.07, 0.11), low=0.0, high=0.3)
    grid(40, 40, 8, 8, lambda x, y: 0, M.felt((0.016, 0.085, 0.06)))
    die(1, 2, 3, loc=(-1.06, 0, 0.5), rot=(0, 0, -36))
    die(6, 5, 3, M.ivory(seed=5), loc=(1.06, 0, 0.5), rot=(0, 0, -52))
    die(1, 2, 3, M.ivory(seed=9), loc=(0.0, 0.35, 1.6), rot=(34, 128, -30), scale=0.8)
    # The path it takes, drawn in the air behind it and thinning out ahead.
    over = [(-1.45, 0.7, 0.75), (-1.3, 0.7, 2.5), (1.0, 0.7, 2.6), (1.4, 0.7, 1.0)]
    breeze(over, 0.8, (1.0, 0.78, 0.46), 1.5, 0.95, seed=4)
    breeze([(-1.2, -0.3, 0.95), (-0.95, -0.3, 1.75), (-0.5, -0.3, 1.95), (0.0, -0.3, 1.9)], 0.34, (1.0, 0.84, 0.56), 1.6, 0.9, seed=9)
    lamp((-3.6, -3.2, 4.2), (0, 0, 0.5), 1.8, 260, (1, 0.9, 0.74))
    lamp((3.4, 3.0, 2.6), (0, 0, 0.5), 2.0, 230, (0.42, 0.6, 1.0))
    camera((0, -7.6, 3.1), (0, 0, 0.98), lens=62, fstop=2.2, focus=(0, -0.55, 0.6))
    return {"bloom": 0.4, "threshold": 0.7}


def chisel():
    """The mallet comes down on a chisel, and the die under it splits in two with light inside."""
    sky((0.02, 0.012, 0.008), (0.01, 0.006, 0.004), 1.0, ambient=(0.07, 0.06, 0.055))
    for i in range(7):
        box((9, 1.05, 0.3), M.wood((0.3, 0.14, 0.055), (0.07, 0.028, 0.012), 0.2, seed=i), (i % 3 - 1, (i - 2) * 1.07, -0.15), bevel=0.025)
    for i in range(13):
        box((0.78, 0.2, 6), M.wood((0.075, 0.05, 0.034), (0.018, 0.012, 0.008), 0.1, along="Z", seed=i + 40), ((i - 6) * 0.8, 5.4, 2), bevel=0.02)
    steel, ash = M.steel((0.22, 0.23, 0.25), 0.42), M.wood((0.55, 0.3, 0.12), (0.2, 0.08, 0.03), 0.4)
    # What hangs on the workshop's wall: a saw, a square, a row of files.
    group([slab([(-1.3, -0.12), (-1.3, 0.14), (1.0, 0.36), (1.0, -0.36)], 0.03, steel, bevel=0.005), slab([(0.95, -0.4), (0.95, 0.4), (1.6, 0.3), (1.7, -0.2), (1.5, -0.42)], 0.12, ash, bevel=0.04)],
          (2.1, 5.1, 2.25), (90, 8, 0), 0.9)
    for i in range(4):
        group([box((0.13, 0.05, 1.0), steel, (0, 0, 0), bevel=0.01), lathe([(0, 0.5), (0.09, 0.52), (0.12, 0.8), (0.07, 1.0), (0, 1.02)], ash, 24)], (-3.1 + i * 0.5, 5.15, 1.7), (0, 3 - i, 0), 0.95)
    box((3.4, 0.6, 0.12), ash, (-2.4, 5.0, 0.75), bevel=0.02)
    bone = M.ivory()
    core = material("core", lambda t: {"Base_Color": t.ramp(t.noise(7, detail=8), [(0.35, (0.42, 0.28, 0.14)), (0.7, (0.8, 0.66, 0.44))]),
                                       "Emission_Color": t.ramp(t.noise(5, detail=9, rough=0.7), [(0.4, (0.5, 0.08, 0.0)), (0.62, (1.0, 0.5, 0.1))]),
                                       "Normal": t.bump(t.noise(9, detail=10, rough=0.7), 0.7, 0.06)}, Roughness=0.8, Emission_Strength=0.35)
    rng = random.Random(4)
    jag = [(rng.uniform(-0.05, 0.05), z / 8 - 0.75) for z in range(13)]
    for side in (-1, 1):
        half = place(die(6, 4, 5, bone), rot=(0, 0, -45))
        outline = [*jag, (-side * 2, 0.75), (-side * 2, -0.75)]
        cut(half, [slab(outline if side > 0 else outline[::-1], 3, core, bevel=0.0, rot=(90, 0, 0))])
        group([half], loc=(side * 0.2, 0, 0.53), rot=(0, side * 13, 0))
    # Light from where the die has split.
    haze((0.62, 0.7, 1.1), (0, 0.1, 0.42), 5, (1.0, 0.42, 0.08), 3, 0.2, 2.2)
    spark((0, -0.05, 0.3), 46, (1, 0.5, 0.12), 0.08)
    eye = (0, -8.4, 2.2)
    verts, faces = [], []
    for k, (z, half, thick) in enumerate([(0.0, 0.2, 0.004), (0.42, 0.21, 0.075), (0.5, 0.21, 0.08), (0.66, 0.19, 0.085), (0.74, 0.12, 0.085)]):
        verts += [(-half, -thick, z), (half, -thick, z), (half, thick, z), (-half, thick, z)]
        if k:
            a, b = (k - 1) * 4, k * 4
            faces += [(a + i, a + (i + 1) % 4, b + (i + 1) % 4, b + i) for i in range(4)]
    faces.append((16, 17, 18, 19))
    brass = M.gold((1.0, 0.66, 0.28), 0.22)
    parts = [mesh("blade", verts, faces, M.steel((0.72, 0.73, 0.75), 0.14, (30, 30, 1))),
             lathe([(0.05, 0.66), (0.1, 0.7), (0.1, 0.84), (0.0, 0.84)], M.steel(), sharp=50),
             lathe([(0.0, 0.78), (0.14, 0.78), (0.17, 0.82), (0.18, 0.98), (0.0, 0.98)], brass, sharp=30),
             lathe([(0.0, 0.94), (0.18, 0.96), (0.22, 1.12), (0.21, 1.34), (0.23, 1.6), (0.2, 1.68), (0, 1.7)], M.wood((0.5, 0.16, 0.045), (0.16, 0.04, 0.012), 0.5, along="Z"), sharp=60)]
    # The mallet, just as it lands.
    beech = M.wood((0.62, 0.38, 0.17), (0.26, 0.12, 0.045), 0.35, along="Z", seed=8)
    head = [lathe([(0, 1.72), (0.36, 1.72), (0.42, 1.78), (0.46, 2.2), (0.42, 2.62), (0.36, 2.68), (0, 2.68)], beech, 64, sharp=30)]
    head += [lathe([(r, z - 0.05), (r + 0.025, z - 0.05), (r + 0.025, z + 0.05), (r, z + 0.05)], brass, 64, sharp=30) for r, z in ((0.43, 1.9), (0.43, 2.5))]
    head += [tube([(0, 0, 2.2), (1.4, 0, 2.2), (3.2, 0, 2.2)], 0.12, M.wood((0.5, 0.28, 0.11), (0.18, 0.075, 0.03), 0.4, seed=3))]
    group([*parts, *head], (0.0, -0.1, 0.53), (4, 11, 10))
    mirrored((0, -0.2, 0.95), (0.2, -0.97, 0.06), 11, (0.9, 0.7), 3.6, (0.8, 0.9, 1.0), eye)
    chips = random.Random(9)
    for i in range(40):
        a, far = chips.uniform(0.05, math.pi - 0.05), chips.uniform(0.35, 1.3)
        at = (math.cos(a) * far * 1.35, chips.uniform(-0.8, 0.3), 0.95 + math.sin(a) * far * 0.62)
        if i % 3 == 0:
            at = (chips.uniform(-1.9, 1.9), chips.uniform(-1.3, 0.2), 0.04)
        rock(chips.uniform(0.02, 0.075), bone, i, at, [chips.uniform(0, 360) for _ in range(3)], (1, 0.6, 0.45), 0.9, 1)
    lit = glow("spark", (1.0, 0.6, 0.18), 8)
    for i in range(34):
        a, far = chips.uniform(-0.3, math.pi + 0.3), chips.uniform(0.2, 1.1)
        ball(chips.choice((0.008, 0.012, 0.018)), lit, (math.cos(a) * far * 0.9, chips.uniform(-0.5, 0.2), 0.8 + math.sin(a) * far), detail=2)
    haze((8, 3, 4.5), (-1.8, 3.2, 1.8), 0.3, (1, 0.82, 0.55), 0.6, 0.25)
    spotlight((-6.5, 2.6, 5.4), (0.4, 3.9, 0.9), 2600, 26, 0.7, (1, 0.74, 0.42), 0.1)
    lamp((-3.4, -2.8, 4.4), (0, 0, 0.6), 1.3, 430, (1, 0.88, 0.7))
    lamp((3.8, 2.6, 2.8), (0, 0, 1.0), 1.8, 420, (0.55, 0.75, 1.0))
    camera(eye, (0.12, 0, 1.24), lens=66, fstop=2.0, focus=(0, -0.6, 0.7))
    return {"bloom": 0.26, "threshold": 0.74}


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
    """A four-leaf clover, wet with dew, before a full moon."""
    sky((0.03, 0.1, 0.16), (0.004, 0.014, 0.04), 1.0, clouds=((0.05, 0.13, 0.2), 8.0, 0.42), ambient=(0.035, 0.065, 0.11), low=-0.08, high=0.2)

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
        lined = t.mix(t.math("MULTIPLY", vein, 0.13), marked, (0.14, 0.46, 0.1))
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

    def seas(t):
        dark = t.ramp(t.noise(1.1, detail=7, rough=0.6), [(0.44, 0.0), (0.54, 1.0)], "EASE")
        fine = t.ramp(t.noise(6, detail=6, rough=0.7), [(0.3, 0.75), (0.7, 1.0)])
        return t.mix(1.0, t.mix(dark, (0.42, 0.34, 0.24), (1.0, 0.9, 0.66)), fine, "MULTIPLY")

    ball(2.15, glow("moon", seas, 1.25), (0.75, 15, -0.35), detail=6)
    # Wet air round the moon, a shred of cloud across it, and mist lying over the ground.
    haze((12, 1.5, 7), (0.75, 13.2, -0.3), 0.16, (0.7, 0.85, 1.0), 0.5, 0.2)
    haze((11, 1.0, 1.5), (1.2, 12.0, -1.1), 0.9, (0.2, 0.34, 0.46), 1.6, 0.46)
    haze((9, 3.0, 1.6), (0, 3.6, -1.35), 1.2, (0.5, 0.72, 0.85), 1.1, 0.42)
    bokeh(26, 3, (3.4, 2.2, 1.3), (0, 4.6, -0.1), [(0.95, 0.9, 0.25), (0.7, 0.95, 0.3)], 0.03, 1.6)
    lamp((-2.4, -2.8, 4.0), (0, 0, 0.2), 1.0, 170, (0.9, 0.96, 1.0))
    lamp((1.6, 4.4, 2.6), (0, 0, 0.2), 1.6, 760, (1.0, 0.92, 0.7))
    lamp((-3.4, 2.6, 1.0), (0, 0, 0), 1.6, 160, (0.45, 0.7, 1.0))
    lamp((4.2, -3.4, 1.6), (2.4, 1.2, -1.2), 1.4, 60, (0.7, 0.9, 1.0))
    camera((0, -6.9, 0.9), (0.05, 0, 0.14), lens=78, fstop=2.0, focus=(0, -0.2, 0.2))
    return {"bloom": 0.36, "threshold": 0.6}


def shattered(faces, bone, core, seed, count, burst):
    """
    A die flying to pieces. Each shard is what lies nearest to one of a few random spots in it,
    and `burst` says how far that spot is thrown and which way it turns.
    """
    rng = random.Random(seed)
    spots = [Vector([rng.uniform(-0.42, 0.42) for _ in range(3)]) for _ in range(count)]
    shards = []
    for here in spots:
        shard = die(*faces, bone)
        for there in spots:
            if there is not here and len(shard.data.vertices):
                way = (there - here).normalized()
                wall = box((4, 4, 2), core, (here + there) / 2 + way, bevel=0)
                wall.rotation_euler = way.to_track_quat("Z", "Y").to_euler()
                bpy.context.view_layer.update()
                cut(shard, [wall])
        # Each turns about its own middle.
        for v in shard.data.vertices:
            v.co -= here
        push, turn = burst(here, rng)
        shards.append(place(shard, here + push, turn))
    return shards


def coin_toss():
    """A coin spins between two fates: one die more, in golden light, or a die blown to pieces."""
    sky((0.02, 0.01, 0.01), (0.01, 0.005, 0.01), 1.0, axis=(1, 0, 0), ambient=[
        (0.0, (0.5, 0.26, 0.07)), (0.42, (0.1, 0.06, 0.04)), (0.58, (0.03, 0.04, 0.08)), (1.0, (0.08, 0.18, 0.5))])

    def halves(t):
        cloud = t.noise(0.55, detail=8, rough=0.62, warp=0.5)
        ragged = t.math("MULTIPLY", t.math("SUBTRACT", cloud, 0.5), 0.16)
        across = t.math("ADD", t.math("MULTIPLY_ADD", t.axis("X"), 1 / 9, 0.5), ragged)
        tone = t.ramp(across, [(0.12, (0.62, 0.24, 0.03)), (0.44, (0.2, 0.06, 0.012)), (0.5, (0.02, 0.012, 0.016)),
                               (0.56, (0.012, 0.03, 0.1)), (0.9, (0.02, 0.11, 0.36))], "EASE")
        return t.mix(1.0, tone, t.ramp(cloud, [(0.3, 0.35), (0.7, 1.25)]), "MULTIPLY")

    grid(16, 10, 1, 1, lambda x, y: 0, glow("fates", halves, 0.8), (0, 6, 2), (90, 0, 0))
    for i in range(8):
        box((11, 1.15, 0.3), M.wood((0.2, 0.085, 0.032), (0.045, 0.016, 0.007), 0.4, seed=i + 20), (i % 3 - 1, (i - 2) * 1.17, -0.15), bevel=0.02)
    turn, at, eye = (66, 17, 18), (0.02, -0.3, 1.5), (0, -8.2, 1.9)
    coin(M.gold((1.0, 0.7, 0.24), 0.15, 0.35), at, turn, 0.8, struck=M.gold((0.66, 0.3, 0.035), 0.34, 0.1))
    normal = Euler([math.radians(a) for a in turn]).to_matrix() @ Vector((0, 0, 1))
    sheen(at, normal, [(0.0, (1, 0.72, 0.3), 0.7), (0.3, (1, 0.78, 0.4), 1.5), (0.46, (1, 0.94, 0.78), 5.0),
                       (0.56, (1, 0.8, 0.44), 1.6), (0.8, (0.7, 0.72, 0.8), 0.7), (1.0, (0.35, 0.55, 1.0), 1.0)], 24, eye)
    # Light drawn round it as it spins, warm on one side and cold on the other.
    breeze([(-0.9, 0.3, 0.75), (-1.7, 0.3, 1.5), (-1.3, 0.3, 2.7), (0.0, 0.3, 2.55)], 0.5, (1.0, 0.7, 0.25), 2.0, 0.95, seed=4)
    breeze([(0.9, 0.3, 2.35), (1.7, 0.3, 1.6), (1.3, 0.3, 0.45), (0.0, 0.3, 0.6)], 0.5, (0.4, 0.65, 1.0), 1.7, 0.95, seed=8)
    die(5, 6, 4, loc=(-1.36, 0.1, 0.64), rot=(8, -9, -32), scale=0.82)
    core = material("core", lambda t: {"Base_Color": t.ramp(t.noise(7, detail=8), [(0.35, (0.42, 0.3, 0.17)), (0.7, (0.8, 0.68, 0.48))]),
                                       "Normal": t.bump(t.noise(9, detail=10, rough=0.7), 0.7, 0.06)}, Roughness=0.8)

    def burst(here, rng):
        # Struck from above on the right, so there it flies the farthest.
        push = 0.14 + 0.95 * max(0, here.z + 0.3 + here.x * 0.5)
        return Vector((here.x + 0.25, here.y - 0.1, here.z + 0.35)) * push, [rng.uniform(-34, 34) * push for _ in range(3)]

    group(shattered((2, 1, 3), M.ivory(seed=6), core, 11, 9, burst), (1.4, 0.1, 0.47), (0, 0, -24), 0.8)
    rng = random.Random(3)
    for i in range(40):
        up = rng.random()
        spot = (1.5 + rng.gauss(0.18, 0.34) * (0.6 + up), rng.uniform(-0.7, 0.4), 0.55 + up * 1.35)
        if i % 4 == 0:
            spot = (rng.uniform(0.8, 2.3), rng.uniform(-1.2, 0.3), 0.03)
        rock(rng.uniform(0.015, 0.06), core, i, spot, [rng.uniform(0, 360) for _ in range(3)], (1, 0.7, 0.55), 0.9, 1)
    haze((2.2, 1.8, 2.0), (1.55, 0.3, 0.9), 0.7, (0.6, 0.75, 1.0), 1.8, 0.5)
    lit = glow("spark", (1.0, 0.7, 0.2), 7)
    for _ in range(26):
        a, r = rng.uniform(0, math.pi), rng.uniform(0.62, 1.1)
        ball(rng.uniform(0.008, 0.02), lit, (-1.42 + r * math.cos(a), rng.uniform(-0.5, 0.4), 0.4 + r * math.sin(a)), detail=2)
    spotlight((-2.6, -1.6, 5.0), (-1.4, 0, 0.4), 1300, 21, 0.5, (1, 0.78, 0.4), 0.1)
    lamp((-3.6, 2.4, 1.6), (-1.4, 0, 0.6), 1.0, 160, (1, 0.6, 0.2))
    spotlight((3.0, 1.6, 4.6), (1.45, 0, 0.6), 1500, 25, 0.5, (0.45, 0.66, 1.0), 0.1)
    lamp((3.4, -3.4, 2.4), (1.4, 0, 0.6), 1.2, 90, (0.5, 0.7, 1.0))
    lamp((-2.0, -4.0, 4.4), (0, 0, 1.5), 1.0, 170, (1, 0.88, 0.66))
    camera(eye, (0.0, 0, 1.06), lens=72, fstop=2.2, focus=(0, -0.4, 1.2))
    # The star is on the crown.
    return {"bloom": 0.34, "threshold": 0.72, "after": lambda a: glint(a, [(0.44, 0.2, 0.12)])}


SCENES = {
    "loaded": loaded,
    "reroll": reroll,
    "flipBones": flip_bones,
    "chisel": chisel,
    "charm": charm,
    "coinToss": coin_toss,
}
