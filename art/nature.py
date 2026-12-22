"""Things that grow, crumble, freeze and drift."""

import math
import random

import bmesh
import bpy
from mathutils import Vector, noise
from nodes import Tree, material
from shapes import ball, link, mesh, place, smooth, tube


def rock(size, mat, seed=0, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, rough=0.5, detail=3):
    data = bpy.data.meshes.new("rock")
    form = bmesh.new()
    bmesh.ops.create_icosphere(form, subdivisions=detail, radius=1)
    shift = Vector((seed * 7.3, seed * 3.1, seed * 5.7))
    for v in form.verts:
        n = noise.noise(v.co * 1.1 + shift) * rough + noise.noise(v.co * 3.1 + shift) * rough * 0.35
        v.co *= size * (1 + n)
    form.to_mesh(data)
    form.free()
    obj = link("rock", data, mat)
    smooth(obj, 24)
    return place(obj, loc, rot, scale)


def scatter(count, seed, spread, low=(0, 0, 0)):
    """Random spots inside a box, always the same ones for a seed."""
    rng = random.Random(seed)
    for _ in range(count):
        yield rng, tuple(o + rng.uniform(-s, s) for o, s in zip(low, spread))


def blades(count, area, height, mat, seed=1, width=0.03, ground=lambda x, y: 0.0, lean=0.5, keep=None, loc=(0, 0, 0)):
    """Grass, or fur: thin blades that taper and bend, all in one mesh."""
    rng = random.Random(seed)
    verts, faces = [], []
    for _ in range(count):
        x, y = rng.uniform(-area[0], area[0]), rng.uniform(-area[1], area[1])
        if keep and not keep(x, y):
            continue
        h = height * rng.uniform(0.45, 1.15)
        a = rng.uniform(0, 2 * math.pi)
        bend = rng.uniform(0.1, 1.0) * lean * h
        b = rng.uniform(0, 2 * math.pi)
        side = Vector((math.cos(a), math.sin(a), 0)) * width * rng.uniform(0.6, 1.2)
        tip = Vector((math.cos(b), math.sin(b), 0)) * bend
        root = Vector((x, y, ground(x, y)))
        start = len(verts)
        for t in (0.0, 0.35, 0.7):
            at = root + tip * t * t + Vector((0, 0, h * t))
            verts += [at - side * (1 - t * 0.75), at + side * (1 - t * 0.75)]
        verts.append(root + tip + Vector((0, 0, h * 0.97)))
        for k in (0, 2):
            faces.append((start + k, start + k + 1, start + k + 3, start + k + 2))
        faces.append((start + 4, start + 5, start + 6))
    obj = mesh("blades", verts, faces, mat)
    obj.data.shade_smooth()
    return place(obj, loc)


def plant(color, tip=None, light=0.35):
    """A living leaf: lit through from behind, paler towards the tip of its object."""

    def build(t):
        patch = t.noise(2.4, detail=4)
        base = t.ramp(patch, [(0.35, tuple(c * 0.55 for c in color)), (0.7, tip or color)])
        return {"Base_Color": base}

    return material("plant", build, Roughness=0.5, Transmission_Weight=0.0, Subsurface_Weight=light,
                    Subsurface_Radius=(0.4, 1.0, 0.15), Subsurface_Scale=0.12, Sheen_Weight=0.2)


def leaf(length, width, mat, loc=(0, 0, 0), rot=(0, 0, 0), curl=0.35, fold=0.25):
    """A fallen leaf: pointed at both ends, folded along its rib, curling at the tip."""
    n, m = 16, 8
    verts, faces = [], []
    for i in range(n + 1):
        t = i / n
        half = width * math.sin(math.pi * t**0.8) ** 0.8 * (1 + 0.12 * math.sin(t * 34)) if 0 < t < 1 else 0.004
        for j in range(m + 1):
            s = j / m * 2 - 1
            verts.append((half * s, (t - 0.5) * length, abs(s) * half * fold * 2 + curl * length * (t - 0.4) ** 2))
    for i in range(n):
        for j in range(m):
            a = i * (m + 1) + j
            faces.append((a, a + 1, a + m + 2, a + m + 1))
    obj = mesh("leaf", verts, faces, mat)
    obj.data.shade_smooth()
    stalk = tube([(0, -length * 0.5, 0.1 * length * curl), (0, -length * 0.62, 0.03), (0.02, -length * 0.74, 0.05)],
                 0.012, mat)
    stalk.parent = obj
    return place(obj, loc, rot)


def crystal(height, radius, mat, seed=0, loc=(0, 0, 0), rot=(0, 0, 0)):
    """A six-sided shard with a lopsided point."""
    rng = random.Random(seed)
    radii = [radius * rng.uniform(0.75, 1.15) for _ in range(6)]
    verts = []
    for z, k in ((-0.2, 0.75), (height * rng.uniform(0.55, 0.72), 1.0)):
        for i, r in enumerate(radii):
            a = math.pi * i / 3
            verts.append((r * k * math.cos(a), r * k * math.sin(a), z + rng.uniform(-0.05, 0.05) * height))
    verts.append((rng.uniform(-0.3, 0.3) * radius, rng.uniform(-0.3, 0.3) * radius, height))
    faces = [tuple(range(5, -1, -1))]
    for i in range(6):
        j = (i + 1) % 6
        faces += [(i, j, 6 + j, 6 + i), (6 + i, 6 + j, 12)]
    return place(mesh("crystal", verts, faces, mat), loc, rot)


def haze(size, loc, density, color, scale=1.2, cover=0.45, glow=0.0, soft=0.25):
    """Mist, dust or smoke, drifting in a box and thinning out towards its sides."""
    from shapes import box

    mat = bpy.data.materials.new("haze")
    mat.use_nodes = True
    tree = Tree(mat.node_tree)
    out = next(n for n in tree.tree.nodes if n.type == "OUTPUT_MATERIAL")
    tree.tree.nodes.remove(next(n for n in tree.tree.nodes if n.type == "BSDF_PRINCIPLED"))
    puff = tree.noise(scale, detail=6, rough=0.62, warp=0.4)
    thick = tree.ramp(puff, [(cover, 0.0), (cover + soft, 1.0)])
    middle = tree.node("ShaderNodeTexCoord").outputs["Generated"]
    centred = tree.node("ShaderNodeVectorMath", {0: middle, 1: (0.5, 0.5, 0.5)}, operation="SUBTRACT").outputs[0]
    far = tree.node("ShaderNodeVectorMath", {0: centred}, operation="LENGTH").outputs["Value"]
    fade = tree.ramp(far, [(0.18, 1.0), (0.5, 0.0)], "EASE")
    amount = tree.math("MULTIPLY", tree.math("MULTIPLY", thick, fade), density)
    inputs = {"Color": color, "Density": amount, "Anisotropy": 0.2}
    if glow:
        inputs.update({"Emission Color": color, "Emission Strength": tree.math("MULTIPLY", amount, glow)})
    volume = tree.node("ShaderNodeVolumePrincipled", inputs)
    tree.tree.links.new(volume.outputs[0], out.inputs["Volume"])
    return box(size, mat, loc, bevel=0)


def wisp(color=(1, 1, 1), strength=1.0, opacity=0.5, soft=1.6):
    """A streak of wind or light: solid along its middle, nothing at its edges."""
    mat = bpy.data.materials.new("wisp")
    mat.use_nodes = True
    tree = Tree(mat.node_tree)
    out = next(n for n in tree.tree.nodes if n.type == "OUTPUT_MATERIAL")
    edge = tree.node("ShaderNodeLayerWeight", {"Blend": 0.5}).outputs["Facing"]
    body = tree.math("POWER", tree.math("SUBTRACT", 1.0, edge), soft)
    streak = tree.ramp(tree.noise(2.2, detail=5), [(0.3, 0.25), (0.65, 1.0)])
    alpha = tree.math("MULTIPLY", tree.math("MULTIPLY", body, streak), opacity)
    light = tree.node("ShaderNodeEmission", {"Color": color, "Strength": strength}).outputs[0]
    clear = tree.node("ShaderNodeBsdfTransparent").outputs[0]
    shown = tree.node("ShaderNodeMixShader", {0: alpha, 1: clear, 2: light}).outputs[0]
    tree.tree.links.new(shown, out.inputs[0])
    return mat


def breeze(points, width, color=(0.92, 1.0, 0.98), strength=1.3, opacity=0.55, seed=0, steps=16, face=(0, -1, 0.2)):
    """A gust: a sheer band along a path, streaked like brushwork and fading out at its edges."""
    from shapes import bezier

    path = [Vector(p) for p in bezier(points, steps)]
    face = Vector(face).normalized()
    verts, faces, uvs = [], [], []
    rows = 9
    for i, p in enumerate(path):
        ahead = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]
        across = ahead.cross(face).normalized()
        t = i / (len(path) - 1)
        swell = width * (0.35 + 0.65 * math.sin(math.pi * t) ** 0.7)
        for j in range(rows):
            s = j / (rows - 1)
            verts.append(p + across * swell * (s - 0.5) + face * 0.12 * swell * math.sin(t * 9 + s * 3))
            uvs.append((t, s))
        if i:
            for j in range(rows - 1):
                a = (i - 1) * rows + j
                faces.append((a, a + 1, a + rows + 1, a + rows))
    mat = bpy.data.materials.new("breeze")
    mat.use_nodes = True
    tree = Tree(mat.node_tree)
    out = next(n for n in tree.tree.nodes if n.type == "OUTPUT_MATERIAL")
    uv = tree.node("ShaderNodeTexCoord").outputs["UV"]
    xy = tree.node("ShaderNodeSeparateXYZ", {0: uv})
    long = tree.node("ShaderNodeMapping", {"Vector": uv, "Scale": (2.2, 17, 1), "Location": (seed, seed * 2.3, 0)}).outputs[0]
    streak = tree.ramp(tree.noise(1.0, long, detail=7, rough=0.68), [(0.42, 0.0), (0.72, 1.0)], "EASE")
    ends = tree.math("SINE", tree.math("MULTIPLY", xy.outputs["X"], math.pi))
    sides = tree.math("POWER", tree.math("SINE", tree.math("MULTIPLY", xy.outputs["Y"], math.pi)), 1.4)
    alpha = tree.math("MULTIPLY", tree.math("MULTIPLY", streak, tree.math("MULTIPLY", ends, sides)), opacity, clamp=True)
    light = tree.node("ShaderNodeEmission", {"Color": color, "Strength": strength}).outputs[0]
    clear = tree.node("ShaderNodeBsdfTransparent").outputs[0]
    tree.tree.links.new(tree.node("ShaderNodeMixShader", {0: alpha, 1: clear, 2: light}).outputs[0], out.inputs[0])
    obj = mesh("breeze", verts, faces, mat)
    layer = obj.data.uv_layers.new(name="UVMap")
    for loop in obj.data.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    obj.data.shade_smooth()
    obj.visible_shadow = False
    return obj


def bokeh(count, seed, spread, middle, colors, size=0.05, strength=0.8):
    """Far lights, which the lens spreads into soft discs. Much stronger, and they burn out white."""
    from nodes import glow

    mats = [glow("bokeh", c, strength) for c in colors]
    for rng, at in scatter(count, seed, spread, middle):
        lit = ball(size * rng.uniform(0.6, 1.4), rng.choice(mats), at, detail=2)
        lit.visible_glossy = False


def splash(mat, fingers, drawn, around=0.85, step=0.02):
    """
    A crown thrown up from a pool of thick liquid, round the origin. Each finger is (angle,
    height, lean, drop): where on the ring it stands, how high and how far out it reaches, and
    the size of the drop at its tip. `drawn` is the spot a last strand still clings to.
    """
    import numpy as np
    from shapes import lathe, liquid, melded

    turns, highs, leans, _ = np.array(sorted(fingers)).T
    turns, edge = np.radians(turns), around + max(leans)
    ring = np.linspace(0, 2 * math.pi, 1441)
    # Between each finger and the next the sheet hangs in a curve, like wet cloth.
    near = np.abs(np.angle(np.exp(1j * (ring[:, None] - turns)))).min(axis=1) * len(fingers) / math.pi
    rim = np.interp(ring, turns, highs, period=2 * math.pi) * (0.32 + 0.5 * np.exp(-((near * 2.8) ** 1.4)))
    slant = np.gradient(rim, ring) / around
    spread = np.interp(ring, turns, leans / highs**1.7, period=2 * math.pi)

    def ripple(far):
        return 0.075 * np.cos((far - around) * 7) * np.exp(-np.abs(far - around) * 0.72)

    def flared(z, spread):
        """How far out the sheet is at a height, and what its slope takes off a distance to it."""
        return spread * z**1.7, 1 / np.sqrt(1 + (spread * 1.7 * z**0.7) ** 2)

    def distance(x, y, z):
        far, turn = np.hypot(x, y), np.arctan2(y, x) % (2 * math.pi)
        top, steep, wide = (np.interp(turn, ring, a).astype(np.float32) for a in (rim, slant, spread))
        out, slope = flared(z.clip(0, top), wide)
        over = (z - top) / np.sqrt(1 + steep**2)
        # Thickest along the rim.
        skin = np.hypot((far - around - out) * slope, over.clip(0, None)) - 0.04 - 0.03 * np.exp(-((over / 0.1) ** 2))
        for angle, high, lean, drop in fingers:
            a = math.radians(angle)
            along, side = x * math.cos(a) + y * math.sin(a) - around, y * math.cos(a) - x * math.sin(a)
            out, slope = flared(z.clip(0, high), lean / high**1.7)
            arm = np.hypot(np.hypot(along - out, side) * slope, (z - high).clip(0, None)) - 0.045 - 0.05 * (1 - z / high).clip(0, 1) ** 2
            tip = np.sqrt((along - lean) ** 2 + side**2 + (z - high) ** 2) - drop
            skin = melded(skin, melded(arm, tip, 0.08), 0.16)
        # A mound that thins to a thread, then widens to wrap what it clings to.
        up = (z / drawn[2]).clip(0, 1)
        strand = np.hypot(np.hypot(x - drawn[0] * up, y - drawn[1] * up), (z - drawn[2]).clip(0, None))
        skin = np.minimum(skin, strand - 0.03 - 0.3 * np.exp(-up * 8) - 0.102 * up**6)
        # This patch of the pool sinks gently under the rest of it before the box ends.
        return melded(skin, z - ripple(far) + 0.5 * (far - edge).clip(0, None) ** 2, 0.24)

    liquid(distance, (-edge - 0.3, -edge - 0.3, -0.4), (edge + 0.3, edge + 0.3, max(highs) + 0.3), step, mat)
    rings = [*np.linspace(edge - 0.1, 5, 300), *np.geomspace(5.05, 60, 60)]
    lathe([(r, float(ripple(r)) - 0.0015) for r in rings], mat, 256, sharp=180)
