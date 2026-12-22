"""The game's own pieces, modelled as the board shows them: dice, checkers, coins, chains, an arrow, a cushion."""

import math
import random

import materials as M
from nodes import material
from shapes import ball, box, cut, group, lathe, look, mesh, modify, place, slab, smooth, tube

# Pips on a 3 by 3 grid, per face value.
PIPS = {
    1: [(1, 1)],
    2: [(0, 0), (2, 2)],
    3: [(0, 0), (1, 1), (2, 2)],
    4: [(0, 0), (2, 0), (0, 2), (2, 2)],
    5: [(0, 0), (2, 0), (1, 1), (0, 2), (2, 2)],
    6: [(0, 0), (0, 1), (0, 2), (2, 0), (2, 1), (2, 2)],
}

# For each face: where its centre is, and the two directions its grid runs in.
FACES = {
    "top": ((0, 0, 1), (1, 0, 0), (0, 1, 0)),
    "bottom": ((0, 0, -1), (1, 0, 0), (0, -1, 0)),
    "front": ((0, -1, 0), (1, 0, 0), (0, 0, 1)),
    "back": ((0, 1, 0), (-1, 0, 0), (0, 0, 1)),
    "right": ((1, 0, 0), (0, 1, 0), (0, 0, 1)),
    "left": ((-1, 0, 0), (0, -1, 0), (0, 0, 1)),
}


def paint(color=(0.012, 0.01, 0.01), rough=0.3):
    return material("pip", Base_Color=color, Roughness=rough, Coat_Weight=0.5)


def pip_spots(faces, half, lift=0.0):
    """The middle of every pip, `lift` above its face, and which way that face looks."""
    for face, value in faces.items():
        out, right, up = FACES[face]
        for column, row in PIPS[value]:
            a, b = (column - 1) * 0.52 * half, (row - 1) * 0.52 * half
            yield [out[k] * (half + lift) + right[k] * a + up[k] * b for k in range(3)], out


def pip_tools(faces, half, ink, size=0.125, depth=0.05):
    """Balls sunk into each face, which cut a shallow round hollow for every pip."""
    ball_r = (size**2 + depth**2) / (2 * depth)
    return [ball(ball_r, ink, at, detail=5) for at, _ in pip_spots(faces, half, ball_r - depth)]


def die(top, front, right, mat=None, ink=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, faces=None, collar=None):
    """
    A die one unit across, naming the three faces it shows. The hidden ones add up to seven.
    `collar` is what the rings round the pips are made of, on a die that has them.
    """
    values = {"top": top, "front": front, "right": right}
    values.update({"bottom": 7 - top, "back": 7 - front, "left": 7 - right})
    values.update(faces or {})
    body = box((1, 1, 1), mat or M.ivory(), bevel=0.1, segments=8)
    cut(body, pip_tools(values, 0.5, ink or paint()))
    smooth(body, 28)
    if collar:
        for at, out in pip_spots(values, 0.5):
            ring = lathe(arc(0.128, 0, 0.013, 0, 360, 12), collar, steps=64, sharp=80)
            place(ring, at, look(out)).parent = body
    return place(body, loc, rot, scale)


def arc(cx, cy, r, start, end, steps=8):
    out = []
    for i in range(steps + 1):
        a = math.radians(start + (end - start) * i / steps)
        out.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    return out


CHECKER_R = 0.92
CHECKER_H = 0.42


def checker(dark=False, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, mat=None, inlay=None):
    """A turned checker as on the board: a rounded rim, a shallow bowl, a brass ring set in it."""
    r, h = CHECKER_R, CHECKER_H / 2
    rim = r * 0.84
    bowl = [(rim * (1 - i / 14), h - 0.085 + 0.065 * (1 - i / 14) ** 2) for i in range(1, 15)]
    profile = [(0, -h), *arc(r - 0.05, -h + 0.05, 0.05, -90, 0), *arc(r - 0.08, h - 0.08, 0.08, 0, 90),
               *arc(rim, h - 0.02, 0.02, 90, 180), *bowl]
    body = lathe(profile, mat or (M.ebony() if dark else M.ivory(seed=loc[0])), steps=128, sharp=60)
    ring_r = r * 0.6
    ring = lathe(arc(ring_r, h - 0.055, 0.022, 0, 360, 12), inlay or M.gold(rough=0.22), steps=128, sharp=80)
    ring.parent = body
    return place(body, loc, rot, scale)


def emblem(kind, radius):
    """Outlines struck on a coin, inside a circle of the given radius."""
    if kind == "crown":
        base, tip = -0.45 * radius, 0.55 * radius
        w = 0.7 * radius
        return [[(-w, base), (w, base), (w * 1.12, tip * 0.75), (w * 0.52, 0.02), (0, tip),
                 (-w * 0.52, 0.02), (-w * 1.12, tip * 0.75)]]
    points = []
    for i in range(32):
        a = math.pi * i / 16
        r = radius * (0.86 if i % 4 == 0 else 0.42 if i % 2 == 0 else 0.5)
        points.append((r * math.cos(a), r * math.sin(a)))
    return [points]


def i_odd(angle, teeth=90):
    return round(angle / (2 * math.pi) * teeth * 4) % 4 < 2


def coin(mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, face="crown", thick=0.13, struck=None):
    """
    A coin one unit in radius: a milled edge, a raised rim, an emblem struck on both sides.
    `struck` is what the emblem is made of, where it should stand out from the rest.
    """
    h = thick / 2
    half = [(0, h * 0.62), (0.8, h * 0.62), (0.84, h), (0.96, h), (1.0, h * 0.7)]
    profile = [*half, *[(r, -z) for r, z in reversed(half)]]

    def milled(r, z, angle):
        return (r - (0.014 if r > 0.99 and i_odd(angle) else 0), z)

    body = lathe(profile, mat, steps=360, sharp=30, warp=milled)
    parts = [body]
    for side in (1, -1):
        for outline in emblem(face, 0.62):
            parts.append(slab(outline, 0.09, struck or mat, bevel=0.035, loc=(0, 0, side * h * 0.72)))
        for i in range(28):
            a = 2 * math.pi * i / 28
            parts.append(ball(0.022, struck or mat, (0.74 * math.cos(a), 0.74 * math.sin(a), side * h * 0.62), detail=2))
    for part in parts[1:]:
        part.parent = body
    return place(body, loc, rot, scale)


def rope(path, mat, thick=0.05):
    """Three strands laid round each other along a path of points. `thick` is half its width."""
    from mathutils import Vector

    points = [Vector(p) for p in path]
    strands, along = [[], [], []], 0.0
    for i, at in enumerate(points):
        ahead = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        side = ahead.cross(Vector((0.3, 0.2, 1))).normalized()
        up = side.cross(ahead)
        if i:
            along += (at - points[i - 1]).length
        for k, strand in enumerate(strands):
            a = along / (thick * 5) * 2 * math.pi + k * 2 * math.pi / 3
            strand.append(at + (side * math.cos(a) + up * math.sin(a)) * thick * 0.5)
    return [tube(strand, thick * 0.56, mat, sides=5) for strand in strands]


def link_ring(mat, length=0.36, width=0.24, bar=0.05):
    """One chain link: a round bar bent into a stadium, lying in XZ with its length along Z."""
    r = width / 2 - bar / 2
    run = length / 2 - width / 2
    points = []
    for i in range(13):
        a = math.pi * i / 12
        points.append((r * math.cos(a), 0, run + r * math.sin(a)))
    for i in range(13):
        a = math.pi + math.pi * i / 12
        points.append((r * math.cos(a), 0, -run + r * math.sin(a)))
    return tube(points, bar / 2, mat, closed=True, sides=6)


def chain(path, mat, length=0.36, width=0.24, bar=0.055, roll=0.0):
    """Links strung along a path of points, each turned a quarter against the last."""
    from mathutils import Matrix, Vector

    points = [Vector(p) for p in path]
    pitch = length - bar * 2.1
    spots, carry = [], 0.0
    for a, b in zip(points, points[1:]):
        run = (b - a).length
        at = carry
        while at < run:
            spots.append((a.lerp(b, at / run), (b - a).normalized()))
            at += pitch
        carry = at - run
    links = []
    for i, (at, along) in enumerate(spots):
        ring = link_ring(mat, length, width, bar)
        turn = along.to_track_quat("Z", "Y").to_matrix().to_4x4()
        spin = Matrix.Rotation(math.radians(roll + (90 if i % 2 else 0)), 4, "Z")
        ring.matrix_world = Matrix.Translation(at) @ turn @ spin
        links.append(ring)
    return links


def arrow(tip, way, long=1.3, vane=(0.45, 0.03, 0.03), thick=0.02):
    """An arrow stuck fast at `tip`, its three feathers `long` away from there, towards `way`."""
    wood = M.wood((0.42, 0.24, 0.11), (0.14, 0.07, 0.03), 0.3, along="Z", seed=long)
    parts = [tube([(0, 0, -0.1), (0, 0, long / 2), (0, 0, long)], thick, wood)]
    feather = material("vane", Base_Color=vane, Roughness=0.8, Sheen_Weight=0.4)
    rim = [(0.0, long - 0.42), (0.085, long - 0.34), (0.095, long - 0.1), (0.05, long - 0.03), (0.0, long - 0.06)]
    for k in range(3):
        a = 2 * math.pi * k / 3 + 0.5
        parts.append(mesh("vane", [(r * math.cos(a), r * math.sin(a), z) for r, z in rim], [(0, 1, 2, 3, 4)], feather))
        modify(parts[-1], "SOLIDIFY", thickness=0.008)
    return group(parts, tip, look(way))


def tassel(mat, loc=(0, 0, 0), way=(0, 0, 1), long=0.42):
    """A knot with a skirt of threads. `way` is where the cord it hangs from comes in."""
    knot = lathe([(0, 0.12), (0.05, 0.11), (0.085, 0.05), (0.055, 0), (0.08, -0.02), (0.075, -0.05), (0, -0.06)], mat, 32)
    rng = random.Random(2)
    for _ in range(60):
        a, far = rng.uniform(0, 2 * math.pi), 0.07 * math.sqrt(rng.random())
        x, y = far * math.cos(a), far * math.sin(a)
        path = [(x * 0.8, y * 0.8, -0.05), (x * 1.3, y * 1.3, -0.2), (x * 1.55, y * 1.55, -long * rng.uniform(0.92, 1))]
        tube(path, 0.009, mat, sides=5).parent = knot
    return place(knot, loc, look(way))


def cushion(mat, cord, half=1.2, high=0.44, dent=0.3, n=120):
    """A square cushion edged with rope, a tassel at each corner, and pressed in where something heavy stands."""

    def at(u, v, side):
        # Drawn out at the corners.
        x, y = u * half * (1 - 0.1 * (1 - v * v) * u**4), v * half * (1 - 0.1 * (1 - u * u) * v**4)
        z = high * math.sqrt(max(0, 1 - abs(u) ** 3.2) * max(0, 1 - abs(v) ** 3.2))
        # Puckers run in from the seam, and creases out from the dent.
        along, inward = (u, abs(v)) if abs(v) > abs(u) else (v, abs(u))
        z += 0.022 * math.sin(along * 34 + 2 * math.sin(along * 7)) * math.exp(-(((inward - 0.86) / 0.1) ** 2))
        if side > 0:
            far, turn = math.hypot(x, y), math.atan2(y, x)
            z += 0.03 * math.sin(turn * 7 + 1.3 * math.sin(turn * 2)) * math.exp(-(((far - 0.5) / 0.26) ** 2))
            z -= dent * math.exp(-((far / 0.42) ** 2))
        return x, y, side * z

    verts, faces = [], []
    for side in (1, -1):
        start, spots = len(verts), [i / n * 2 - 1 for i in range(n + 1)]
        verts += [at(u, v, side) for u in spots for v in spots]
        for a in (start + i * (n + 1) + j for i in range(n) for j in range(n)):
            faces.append((a, a + n + 1, a + n + 2, a + 1)[::side])
    body = mesh("cushion", verts, faces, mat)
    body.data.shade_smooth()
    run = [k / 20 - 1 for k in range(40)]
    seam = [*((s, -1) for s in run), *((1, s) for s in run), *((-s, 1) for s in run), *((-1, -s) for s in run), (-1, -1)]
    tassels = [tassel(cord, (u * half, v * half, -0.05), (-u * 0.45, -v * 0.45, 1)) for u in (-1, 1) for v in (-1, 1)]
    for part in (*rope([at(u, v, 0) for u, v in seam], cord, 0.045), *tassels):
        part.parent = body
    return body
