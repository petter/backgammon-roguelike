"""Light, camera and printing: how a scene becomes the picture on a card."""

import math
import os
import tempfile

import bpy
import numpy as np
from mathutils import Quaternion, Vector
from nodes import Tree, glow
from press import ART, LEFT, RIGHT, TALL, WIDE
from shapes import grid

# The picture window on a card is this shape. See `.card-art` in src/ui/card.css.
WIDTH, HEIGHT = 624, 384


def reset():
    """An empty scene, drawn by Cycles on the graphics card if there is one."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("METAL", "OPTIX", "CUDA", "HIP"):
        try:
            prefs.compute_device_type = kind
        except TypeError:
            continue
        prefs.get_devices()
        if any(d.type == kind for d in prefs.devices):
            for d in prefs.devices:
                d.use = d.type == kind
            scene.cycles.device = "GPU"
            break
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - High Contrast"
    scene.world = bpy.data.worlds.new("world")
    scene.world.use_nodes = True
    return scene


def plain(curve="Standard"):
    """
    Colours just as they are, where film would soften them: for foil, and for gold.
    "Khronos PBR Neutral" keeps them too, and stops the brightest from turning lemon yellow.
    """
    look = bpy.context.scene.view_settings
    look.view_transform = curve
    look.look = "None"


def sky(horizon, zenith, strength=1.0, clouds=None, ambient=None, low=0.0, high=0.45, stars=0.0, axis=(0, 0, 1), dull=True):
    """
    The backdrop, and the light it sheds. `clouds` is (colour, scale, cover); `ambient`
    replaces the light it sheds, where a picture wants a bright sky and a dark subject. It may
    also be a list of (place, colour) from 0 to 1 along `axis`, a room for metal to mirror that
    is dark on one side and bright on the other. Without `dull` it is only mirrored, and lights
    nothing that does not shine.
    """
    tree = Tree(bpy.context.scene.world.node_tree)
    out = next(n for n in tree.tree.nodes if n.type == "OUTPUT_WORLD")
    vec = tree.node("ShaderNodeTexCoord").outputs["Generated"]
    up = tree.node("ShaderNodeSeparateXYZ", {0: vec}).outputs["Z"]
    color = tree.ramp(up, [(low, horizon), (high, zenith)], "EASE")
    if clouds:
        tint, scale, cover = clouds
        flat = tree.node("ShaderNodeMapping", {"Vector": vec, "Scale": (1, 1, 2.6)}).outputs[0]
        puff = tree.noise(scale, flat, detail=10, rough=0.6, warp=0.3)
        color = tree.mix(tree.ramp(puff, [(1 - cover - 0.12, 0.0), (1 - cover + 0.2, 1.0)]), color, tint)
    if stars:
        spots = tree.node("ShaderNodeTexVoronoi", {"Vector": vec, "Scale": 95}).outputs["Distance"]
        color = tree.mix(1.0, color, tree.ramp(spots, [(0.0, stars), (0.07, 0.0)]), "ADD")
    seen = tree.node("ShaderNodeBackground", {"Color": color, "Strength": strength}).outputs[0]
    if ambient is not None:
        if isinstance(ambient, list):
            along = tree.node("ShaderNodeVectorMath", {0: vec, 1: Vector(axis).normalized()}, operation="DOT_PRODUCT").outputs["Value"]
            ambient = tree.ramp(tree.math("MULTIPLY_ADD", along, 0.5, 0.5), ambient, "EASE")
        shed = tree.node("ShaderNodeBackground", {"Color": ambient, "Strength": 1.0}).outputs[0]
        eye = tree.node("ShaderNodeLightPath").outputs["Is Camera Ray"]
        seen = tree.node("ShaderNodeMixShader", {0: eye, 1: shed, 2: seen}).outputs[0]
    tree.tree.links.new(seen, out.inputs[0])
    bpy.context.scene.world.cycles_visibility.diffuse = dull


def lamp(loc, at, size, power, color=(1, 1, 1), seen=False):
    """A soft box of light pointing at a spot. Reflections show it; the camera does not."""
    data = bpy.data.lights.new("lamp", "AREA")
    data.shape = "RECTANGLE" if isinstance(size, tuple) else "DISK"
    data.size = size[0] if isinstance(size, tuple) else size
    if isinstance(size, tuple):
        data.size_y = size[1]
    data.energy = power
    data.color = color
    obj = bpy.data.objects.new("lamp", data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    obj.visible_camera = seen
    return obj


def spotlight(loc, at, power, cone, edge=0.3, color=(1, 1, 1), radius=0.05):
    """A lamp in a hood: a round pool of light, `cone` degrees wide, that fades towards its edge."""
    data = bpy.data.lights.new("spotlight", "SPOT")
    data.energy, data.color = power, color
    data.spot_size, data.spot_blend = math.radians(cone), edge
    data.shadow_soft_size = radius
    obj = bpy.data.objects.new("spotlight", data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return obj


def shown(at, normal, far, eye):
    """The spot that a flat shiny face shows to the camera, `far` from it, and which way that lies."""
    at, normal, eye = Vector(at), Vector(normal).normalized(), Vector(eye)
    seen = (at - eye).normalized()
    away = seen - 2 * seen.dot(normal) * normal
    return at + away * far, away


def mirrored(at, normal, power, size=1.6, far=4.0, color=(1, 1, 1), eye=None):
    """
    A soft box put exactly where a flat shiny face shows it to the camera. Metal is only as
    bright as what it reflects, so a coin or a blade needs one of its own. `eye` is where the
    camera will stand.
    """
    return lamp(shown(at, normal, far, eye)[0], at, size, power, color)


def sheen(at, normal, shades, turn, eye, far=3.4, size=3.0):
    """
    The gleam that runs across polished metal: a board that goes from shade to shade, put where a
    flat face shows it to the camera. Nothing else sees it. Each shade is (place from 0 to 1,
    colour, strength), and `turn` is which way across the face they run.
    """
    spot, away = shown(at, normal, far, eye)
    most = max(strength for *_, strength in shades)
    stops = [(place, tuple(c * strength / most for c in color)) for place, color, strength in shades]
    lit = glow("sheen", lambda t: t.ramp(t.math("MULTIPLY_ADD", t.axis("X"), 1 / size, 0.5), stops, "EASE"), most)
    board = grid(size, size, 1, 1, lambda x, y: 0, lit, spot)
    board.rotation_mode = "QUATERNION"
    board.rotation_quaternion = Quaternion(-away, math.radians(turn)) @ (-away).to_track_quat("Z", "Y")
    board.visible_camera = board.visible_diffuse = board.visible_shadow = False
    return board


def room(power=30, color=(1, 0.9, 0.78), far=6.0, count=5, start=20, height=2.4, size=(0.7, 4.0)):
    """Tall strips of light standing round the scene, for metal and glass to reflect."""
    for i in range(count):
        a = math.radians(start + 360 * i / count)
        lamp((far * math.cos(a), far * math.sin(a), height), (0, 0, 0.6), size, power, color)


def spark(loc, power, color=(1, 1, 1), radius=0.1):
    data = bpy.data.lights.new("spark", "POINT")
    data.energy = power
    data.color = color
    data.shadow_soft_size = radius
    obj = bpy.data.objects.new("spark", data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    return obj


def camera(loc, at, lens=70, fstop=2.8, focus=None, roll=0.0):
    """`focus` is the point kept sharp; what lies before and behind it softens."""
    data = bpy.data.cameras.new("camera")
    data.lens = lens
    data.sensor_width = 36
    obj = bpy.data.objects.new("camera", data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    turn = (Vector(at) - Vector(loc)).to_track_quat("-Z", "Y")
    obj.rotation_euler = turn.to_euler()
    obj.rotation_euler.rotate_axis("Z", math.radians(roll))
    data.dof.use_dof = fstop is not None
    if fstop is not None:
        data.dof.aperture_fstop = fstop
        # Depth is measured along the lens, not to the point itself.
        ahead = turn @ Vector((0, 0, -1))
        data.dof.focus_distance = (Vector(focus or at) - Vector(loc)).dot(ahead)
    bpy.context.scene.camera = obj
    return obj


def shoot(samples=256, scale=2, exposure=0.0, size=(WIDTH, HEIGHT)):
    """Renders the scene and returns it as an array of display values, 0 to 1."""
    scene = bpy.context.scene
    scene.render.resolution_x = size[0] * scale
    scene.render.resolution_y = size[1] * scale
    scene.render.resolution_percentage = 100
    scene.view_settings.exposure = exposure
    cycles = scene.cycles
    cycles.samples = samples
    cycles.use_adaptive_sampling = True
    cycles.adaptive_threshold = 0.015
    cycles.use_denoising = True
    cycles.denoiser = "OPENIMAGEDENOISE"
    cycles.max_bounces = 10
    cycles.transmission_bounces = 10
    cycles.sample_clamp_indirect = 8
    cycles.caustics_reflective = False
    cycles.caustics_refractive = False
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_depth = "16"
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, "shot.png")
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        image = bpy.data.images.load(path)
        image.colorspace_settings.name = "Non-Color"
        w, h = image.size
        pixels = np.empty(w * h * 4, dtype=np.float32)
        image.pixels.foreach_get(pixels)
    return pixels.reshape(h, w, 4)[::-1, :, :3].copy()


def blur(a, radius):
    """A soft blur: three passes of a running average, which come close to a bell curve."""
    reach = max(1, round(radius * 1.2))
    out = a.astype(np.float64)
    for axis in (0, 1):
        for _ in range(3):
            pad = [(0, 0)] * 3
            pad[axis] = (reach + 1, reach)
            run = np.cumsum(np.pad(out, pad, mode="edge"), axis=axis)
            ahead = np.take(run, range(2 * reach + 1, run.shape[axis]), axis=axis)
            behind = np.take(run, range(run.shape[axis] - 2 * reach - 1), axis=axis)
            out = (ahead - behind) / (2 * reach + 1)
    return out.astype(np.float32)


def glint(a, spots, color=(1.0, 0.93, 0.74)):
    """
    The little stars a lens draws round points of light on polished metal. Each spot is
    (across, down, reach), as parts of the picture's width and height and of its width.
    """
    h, w, _ = a.shape
    y, x = np.mgrid[0:h, 0:w]
    light = np.zeros((h, w), dtype=np.float32)
    for u, v, reach in spots:
        dx, dy = np.abs(x / w - u) / reach, np.abs(y / h - v) * h / w / reach
        # Arms that thin out to nothing, the upright one longest, and a bright heart.
        for along, across, long in ((dy, dx, 1.0), (dx, dy, 0.72)):
            arm = np.clip(1 - along / long, 0, 1)
            light += arm ** 2 * np.exp(-((across / (0.010 + 0.022 * arm)) ** 2))
        light += 0.55 * np.exp(-((dx**2 + dy**2) / 0.012))
    light = np.clip(light, 0, 1)[..., None] * np.array(color, dtype=np.float32)
    return 1 - (1 - np.clip(a, 0, 1)) * (1 - light)


def develop(a, bloom=0.25, threshold=0.72, contrast=1.04, saturation=1.22, vignette=0.28, whole=False):
    """
    Glow around the brightest parts, a little grading, and corners that fall away. With `whole`
    a colour glows only if it is bright as a whole: gold is bright in red alone, and its glow
    would be red.
    """
    h, w, _ = a.shape
    if bloom:
        level = (a @ np.array([0.3, 0.59, 0.11], dtype=np.float32))[..., None] if whole else a
        bright = np.clip((level - threshold) / (1 - threshold), 0, 1) * a
        halo = blur(bright, w * 0.012) * 0.6 + blur(bright, w * 0.045) * 0.7
        a = 1 - (1 - a) * (1 - np.clip(halo * bloom * 2, 0, 1))
    grey = a @ np.array([0.3, 0.59, 0.11], dtype=np.float32)
    a = grey[..., None] + (a - grey[..., None]) * saturation
    a = np.clip(0.5 + (a - 0.5) * contrast, 0, 1)
    y, x = np.mgrid[0:h, 0:w]
    far = np.sqrt(((x / w - 0.5) / 0.72) ** 2 + ((y / h - 0.5) / 0.72) ** 2)
    a = a * (1 - vignette * np.clip(far - 0.35, 0, 1)[..., None] ** 1.4 * 2)
    return np.clip(a, 0, 1)


def printed(a):
    """
    What ink on card stock can show: white is the paper under a breath of ink, never brighter
    than the bare paper beside it, and the deepest black is the ink of the frame and the words,
    a dark brown that gives back a little light. The lamp that lights the card in stock.py falls
    on the picture too, so it fades to the lower right just as the paper round it does. Paper
    and lamp are measured off the photographs of the stock.
    """
    paper = np.array([0.960, 0.904, 0.777], dtype=np.float32) * 0.95
    black = np.array([0.154, 0.136, 0.124], dtype=np.float32)
    h, w, _ = a.shape
    y, x = np.mgrid[0:h, 0:w]
    # Across and down the whole card, of which the picture is a part.
    u = (LEFT + x / w * (RIGHT - LEFT)) / WIDE
    v = (ART[0] + y / h * (ART[1] - ART[0])) / TALL
    lamp = 1 - 0.128 * u - 0.144 * v + 0.044 * u * v
    return (black + a * (paper - black)) * lamp[..., None].astype(np.float32)


def plate(name, a, data=False):
    """Hands Blender a picture made in numpy. `data` is for maps that are not colours."""
    h, w = a.shape[:2]
    image = bpy.data.images.new(name, w, h, alpha=False, float_buffer=data)
    image.colorspace_settings.name = "Non-Color" if data else "sRGB"
    flat = np.ones((h, w, 4), dtype=np.float32)
    flat[:, :, :3] = np.clip(a if a.ndim == 3 else a[..., None], 0, 1)
    image.pixels.foreach_set(flat[::-1].ravel())
    image.pack()
    return image


def shrink(a, times):
    h, w, c = a.shape
    return a.reshape(h // times, times, w // times, times, c).mean(axis=(1, 3))


def save(a, path, quality=91):
    """Writes a picture. A fourth channel, if there is one, is how solid it is."""
    h, w, c = a.shape
    image = bpy.data.images.new("print", w, h, alpha=c == 4)
    image.colorspace_settings.name = "sRGB"
    flat = np.ones((h, w, 4), dtype=np.float32)
    flat[:, :, :c] = np.clip(a, 0, 1)[::-1]
    image.pixels.foreach_set(flat.ravel())
    image.file_format = "WEBP" if path.endswith(".webp") else "PNG"
    image.save(filepath=path, quality=quality)
