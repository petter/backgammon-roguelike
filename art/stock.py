"""
Turns the flat artwork into photographs of card stock: paper, ink and foil lying under a lamp,
seen from straight above. The words and the picture are set over these in the browser.
"""

import math

import bpy
import numpy as np
import press
from nodes import material
from press import TALL, WIDE
from shapes import mesh
from studio import lamp, plain, plate, reset, shoot, shrink

# The size of a finished card. Enough for the largest card on a sharp screen.
SIZE = (739, 1043)
# How far above the table the camera hangs, in em. What foil shows is what hangs beside it.
ABOVE = 46.0
# How much larger than the card the browser shows what foil mirrors. See `cardStock.css`.
LARGER = 1.65


def sheet(build, bow=1.0, **inputs):
    """A card lying on the table, with the slight bow every real one has."""
    cols, rows = 48, 68
    verts, faces, uvs = [], [], []
    for j in range(rows + 1):
        for i in range(cols + 1):
            u, v = i / cols, j / rows
            # Its edges bow away from the camera and look nearer the middle, so the plain border
            # runs on a little. Else the room behind shows as a grey line round the card.
            x = (u - 0.5) * WIDE * (1.012 if i in (0, cols) else 1)
            y = (v - 0.5) * TALL * (1.012 if j in (0, rows) else 1)
            verts.append((x, y, bow * (-0.10 * (2 * u - 1) ** 2 - 0.07 * (2 * v - 1) ** 2 + 0.03 * (2 * u - 1) * (2 * v - 1))))
            uvs.append((u, v))
    for j in range(rows):
        for i in range(cols):
            a = j * (cols + 1) + i
            faces.append((a, a + 1, a + cols + 2, a + cols + 1))
    card = mesh("card", verts, faces, material("print", build, **inputs))
    layer = card.data.uv_layers.new(name="UVMap")
    for loop in card.data.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    card.data.shade_smooth()
    return card


def overhead():
    data = bpy.data.cameras.new("camera")
    data.sensor_fit = "VERTICAL"
    data.angle = 2 * math.atan(TALL / 2 / ABOVE)
    obj = bpy.data.objects.new("camera", data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = (0, 0, ABOVE)
    bpy.context.scene.camera = obj


def hang(x, y, wide, long, power, color=(1, 1, 1), turn=-38):
    """A lamp beside the camera. Foil at (x, y) mirrors whatever hangs at twice that."""
    strip = lamp((x, y, ABOVE), (x, y, 0), (wide, long), power, color)
    strip.rotation_euler = (0, 0, math.radians(turn))
    strip.visible_diffuse = False


def light():
    """
    One warm lamp high on the left, as over the board. The pale ceiling is there for the foil
    alone, which mirrors it and so shines all over. Where a card's foil is dark and where it
    flashes depends on how the card lies, so that is laid on in the browser, from `gleam`.
    """
    lamp((-38, 35, 46), (0, 0, 0), 12, 47500, (1.0, 0.968, 0.905))
    room_light(0.42)
    hang(0, 0, 62, 72, 21500, (1, 0.985, 0.95), 0)


def mirrored(rough, room, strips):
    """Strips of light in a dim room, in a sheet of plain foil that is never quite flat."""
    reset()
    plain()
    room_light(room)

    def build(t):
        at = t.node("ShaderNodeTexCoord").outputs["Object"]
        return {"Normal": t.bump(t.noise(0.2, at, detail=2, rough=0.4), 1.0, 0.1)}

    sheet(build, 2.2, Base_Color=(1, 1, 1), Metallic=1.0, Roughness=rough)
    overhead()
    for x, wide, power in strips:
        hang(x, -x, wide, 60, power)


def strips(samples, scale):
    """The lamps as foil shows them that is not polished: soft, with a dim room round them."""
    mirrored(0.17, 0.075, [(-11, 5.0, 4600), (-3.6, 1.0, 560), (8.5, 3.6, 3000), (18, 1.4, 760)])
    shot = shoot(samples, scale, -2.0, (SIZE[0] // 2, SIZE[1] // 2))
    shot = np.clip((shot - 0.13) * 1.25, 0, 0.95)
    # Softer at the top: foil flashes in its own colour, and never burns out to white.
    return np.minimum(shot, 0.55 + (shot - 0.55) * 0.62)


# What polished foil shows of a room: lamps, a window, pale walls, and the dark between them. Where
# each hangs, how wide it is and how strong. No two gaps between them are alike: metal that shines
# in even bands looks printed. Silver has a room of its own, or a Rare card beside a Legendary one
# would shine in the same places.
GOLD_ROOM = [
    (-26, 3, 2000), (-16.5, 5, 2700), (-12.6, 0.6, 900), (-7.6, 3, 800), (-5.4, 0.5, 560), (0.6, 2.4, 2150),
    (3.4, 0.4, 420), (8.6, 3.8, 1150), (11.5, 0.6, 760), (13.6, 0.5, 520), (20.5, 5, 4400),
]
SILVER_ROOM = [
    (-22, 4, 3300), (-14.6, 2, 1900), (-11.8, 0.5, 640), (-7, 4, 1300), (-2, 0.6, 640), (3, 1.6, 1500),
    (5.2, 0.4, 460), (11.8, 4.4, 2300), (18.6, 0.7, 900), (24, 4, 3200),
]
# The tones of a metal from its darkest to a glint, as hard light over foil that is lit evenly: darker
# than middle grey it darkens the foil, brighter it makes it flash. Gold goes from deep bronze, never
# black, to champagne, never white. Any redder, and it turns to copper. Silver goes from pewter to
# the white of the lamp.
GOLD = [(0.0, (0.10, 0.08, 0.04)), (0.2, (0.22, 0.19, 0.11)), (0.47, (0.46, 0.44, 0.38)), (0.75, (0.65, 0.60, 0.52)), (1.0, (0.92, 0.87, 0.74))]
SILVER = [(0.0, (0.09, 0.095, 0.115)), (0.2, (0.20, 0.205, 0.23)), (0.47, (0.43, 0.432, 0.445)), (0.75, (0.655, 0.65, 0.635)), (1.0, (0.96, 0.94, 0.89))]


def polished(room, metal, samples, scale):
    """
    What polished foil mirrors: a whole room, in bands of light and shade right across a card.
    Pressed into linen every thread tips the foil another way, so the edge of a band breaks up into
    fine dimples. The threads are too fine to be photographed: the reflection is, and each dot of
    it is then fetched from where its bit of thread looks. As wide as the threads of `linen`, at the
    size the browser shows this: hardly two dots. So it is worked out four times as large.
    """
    mirrored(0.11, 0.055, room)
    fine = 4 // scale
    light = shoot(samples, scale, -1.0, SIZE).mean(axis=-1).repeat(fine, 0).repeat(fine, 1)
    h, w = light.shape
    threads = round(h / w * WIDE * LARGER * 112 / 6.7)
    height = weave(h, threads, np.random.default_rng(11))[:, :w]
    slopes = [np.roll(height, -4, axis) - np.roll(height, 4, axis) for axis in (0, 1)]
    y, x = np.round(np.mgrid[0:h, 0:w] + 56 * np.array(slopes)).astype(int)
    light = np.clip((light[np.clip(y, 0, h - 1), np.clip(x, 0, w - 1)] - 0.42) / 0.6, 0, 1)
    at, tones = zip(*metal)
    return shrink(np.stack([np.interp(light, at, tone) for tone in zip(*tones)], axis=-1), fine).astype(np.float32)


def glare(samples, scale):
    """What gold mirrors."""
    return polished(GOLD_ROOM, GOLD, samples, scale)


def gleam(samples, scale):
    """What silver mirrors."""
    return polished(SILVER_ROOM, SILVER, samples, scale)


def splinters(h, w, step, rng):
    """
    Breaks a sheet up like thin ice. Tells for each dot which splinter it is on, how far it is
    from the middle of that, and how far from the crack; and how many splinters there are.
    """
    rows, cols = int(h / step) + 4, int(w / step) + 4
    down, over = (np.mgrid[0:rows, 0:cols] - 1.5 + rng.uniform(-0.48, 0.48, (2, rows, cols))) * step
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    which, near, next_near = np.zeros((h, w), dtype=int), np.full((h, w), 1e9), np.full((h, w), 1e9)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            i = np.clip(np.round(y / step + 1.5).astype(int) + a, 0, rows - 1)
            j = np.clip(np.round(x / step + 1.5).astype(int) + b, 0, cols - 1)
            far = np.hypot(y - down[i, j], x - over[i, j])
            next_near = np.where(far < near, near, np.minimum(next_near, far))
            which, near = np.where(far < near, i * cols + j, which), np.minimum(near, far)
    return which, (y - down.ravel()[which], x - over.ravel()[which]), next_near - near, rows * cols


def prism(samples, scale):
    """
    What holographic foil mirrors. It is broken up like thin ice: every splinter is turned a
    little its own way, so that it shows another bit of the room than those beside it. Most look
    past the lamp, and are dark metal, each in a tone of its own. Those that catch it split its
    light, run through half the colours there are from one side to the other, and burn out to
    white in the heart of it. The threads break all this up a little, as in the other foils.
    All in one picture, already as dark as foil in shadow. Where the foil is bare the browser shows
    it twice as bright, so the colours keep to the lower half, or they would wash out.
    """
    light = strips(samples, scale).mean(axis=-1).repeat(2, 0).repeat(2, 1)
    h, w = light.shape
    em = w / (WIDE * LARGER)
    height = weave(h, round(h / w * WIDE * LARGER * 112 / 6.7), np.random.default_rng(11))[:, :w]
    slope = sum(np.roll(height, -1, axis) - np.roll(height, 1, axis) for axis in (0, 1))
    rng = np.random.default_rng(8)
    which, (dy, dx), crack, count = splinters(h, w, 0.7 * em, rng)
    aside, hue, bright = rng.normal(0, 1.0 * em, (2, count)), rng.normal(0, 0.22, count), rng.normal(1, 0.1, count)
    tilt, tone, lone = rng.normal(0, 0.1, count), np.exp(rng.normal(0, 0.55, count)), rng.uniform(0, 1, count) < 0.02

    def smooth(at, low, high):
        at = np.clip((at - low) / (high - low), 0, 1)
        return (at * at * (3 - 2 * at))[..., None]

    y, x = np.mgrid[0:h, 0:w]
    # A splinter is nearly flat, so across it the reflection hardly changes.
    row = np.clip(y - 0.4 * dy + aside[0][which], 0, h - 1).astype(int)
    col = np.clip(x - 0.4 * dx + aside[1][which], 0, w - 1).astype(int)
    turn = 40 * hue[which]
    across = (dx * np.cos(turn) + dy * np.sin(turn)) / em
    lit = smooth(light[row, col] + (tilt + 0.5 * lone)[which] + 0.19 * across + 0.08 * slope, 0.36, 0.8)
    wave = (0.86 * y - 0.5 * x) / em / 9 + hue[which] + 0.8 * across + 0.06 * slope
    colour = np.stack([0.5 + 0.5 * np.cos(2 * math.pi * (wave - k / 3)) for k in range(3)], axis=-1) ** 1.8
    colour = 0.02 + 0.98 * colour / colour.max(axis=-1, keepdims=True)
    colour += (1 - colour) * 0.6 * smooth(lit[..., 0], 0.8, 1)
    dark = np.array([0.19, 0.16, 0.27]) * (tone[which] * (1 + 0.5 * slope))[..., None] * (0.8 + 0.4 * colour)
    shot = np.clip(dark + (1 - dark) * lit * colour, 0, 1)
    shot *= (bright[which] * (1 - 0.25 * np.clip(1 - crack / (0.03 * em), 0, 1)))[..., None]
    return np.clip(0.5 * shot + 0.42 * shot * shot * lit, 0, 1).astype(np.float32)


def foiled(rarity):
    """
    Where a card is foil, as the see-through part of a picture that is otherwise empty. Foil that
    is turned mirrors less of the lamp where the rest flashes, and less of the dark where it does
    not: a row of cut points glitters, light and dark by turns.
    """
    sheet = press.front(rarity)
    foil = (sheet.foil * (1 - 0.6 * sheet.turned))[..., None]
    return shrink(np.concatenate([np.ones_like(foil)] * 3 + [foil], axis=-1), 2)


def room_light(strength, color=(0.37, 0.355, 0.34)):
    world = bpy.context.scene.world.node_tree.nodes["Background"]
    world.inputs[0].default_value = (*color, 1)
    world.inputs[1].default_value = strength


def tooth(t):
    """The faint unevenness of card stock."""
    return t.noise(15, t.node("ShaderNodeTexCoord").outputs["Object"], detail=4, rough=0.72)


def lit(art, samples, scale):
    """Photographs one side of a card. `art` is a press.Sheet."""
    reset()
    plain()
    maps = {"ink": plate("ink", art.ink), "foil": plate("foil", art.foil, True), "relief": plate("relief", art.relief * 4 + 0.6, True)}

    def build(t):
        uv = t.node("ShaderNodeTexCoord").outputs["UV"]
        see = {k: t.node("ShaderNodeTexImage", {"Vector": uv}, image=i).outputs[0] for k, i in maps.items()}
        grain = t.math("MULTIPLY", tooth(t), t.ramp(see["foil"], [(0.0, 0.034), (1.0, 0.015)]))
        height = t.math("ADD", see["relief"], grain)
        return {
            "Base_Color": see["ink"],
            "Metallic": see["foil"],
            "Roughness": t.ramp(see["foil"], [(0.0, 0.62), (0.45, 0.34), (1.0, 0.18)]),
            "Normal": t.bump(height, 1.0, 0.25),
        }

    sheet(build, Specular_IOR_Level=0.12)
    overhead()
    light()
    return shoot(samples, scale, 0.0, SIZE)


def weave(size, threads, rng):
    """
    How high the threads of a piece of linen stand, 0 to about 1. It joins up with itself at the
    edges. Threads differ in weight, wander a little and are pressed unevenly: a perfect grid
    would look like a screen.
    """
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) + 0.5
    thread = size / threads

    def cloud(soft):
        """Noise that joins up with itself at the edges, about -1 to 1, as coarse as `soft` threads."""
        fy, fx = np.fft.fftfreq(size)[:, None], np.fft.rfftfreq(size)[None, :]
        keep = np.exp(-((np.hypot(fy, fx) * soft * thread) ** 2))
        keep[0, 0] = 0
        noise = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((size, size))) * keep, s=(size, size))
        return noise / noise.std() / 2

    def strands(at):
        """Which thread each dot is on, how far across it, and how heavy that thread is."""
        wide = np.clip(1 + 0.24 * rng.standard_normal(threads), 0.5, 1.6)
        edges = np.concatenate([[0], np.cumsum(wide)]) * size / wide.sum()
        spot = np.interp(at % size, edges, np.arange(threads + 1))
        index = np.minimum(spot.astype(int), threads - 1)
        return index, spot - index, np.clip(1 + 0.24 * rng.standard_normal(threads), 0.4, 1.6)[index]

    i, u, heavy = strands(x + cloud(13.1) * 0.4 * thread)
    j, v, thick = strands(y + cloud(13.1) * 0.4 * thread)
    over = (i + j) % 2 == 0
    along, across = np.where(over, u, v), np.where(over, v, u)
    height = np.sqrt(np.clip(1 - (2 * across - 1) ** 2, 0, 1)) * (0.5 + 0.5 * np.sin(math.pi * along))
    return height * np.where(over, thick, heavy) * np.clip(0.85 + 0.45 * cloud(32.8), 0.2, 1.6)


def linen(size=512, threads=112, seed=7):
    """
    The linen finish by itself, as light and shade on a grey that changes nothing. One piece,
    repeated over a card, so picture, words and paper are all pressed alike.
    """
    rng = np.random.default_rng(seed)
    height = weave(size, threads, rng)
    # The lamp is up on the left: a thread is bright on that side and dark on the other.
    shade = sum(np.roll(height, -1, axis) - np.roll(height, 1, axis) for axis in (0, 1))
    shade = np.clip(0.5 + 0.17 * shade + 0.02 * rng.standard_normal(shade.shape), 0, 1)
    return np.repeat(shade[..., None], 3, axis=-1).astype(np.float32)


def specks(size=280, seed=21):
    """
    The tooth of the paper: how much of it shows through ink of any kind, as the see-through part
    of a picture in the paper's own colour. The browser lays it over words, pictures and rails
    alike, so that all of them look printed in one go. Fine and even, or black would look dusty.
    """
    rng = np.random.default_rng(seed)
    f = np.hypot(np.fft.fftfreq(size)[:, None], np.fft.rfftfreq(size)[None, :])

    def cloud(low, high):
        """Noise with nothing in it coarser than `low` or finer than `high`, in waves a dot."""
        keep = np.exp(-((f / high) ** 2)) * (1 - np.exp(-((f / low) ** 2)))
        noise = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((size, size))) * keep, s=(size, size))
        return noise / noise.std()

    bare = 0.06 + 0.034 * cloud(0.06, 0.4) + 0.012 * cloud(0.006, 0.03)
    # In few steps, or noise like this will not pack.
    bare = np.clip(np.round(bare * 255 / 4) * 4 / 255, 0, 1)
    paper = np.array([0.89, 0.85, 0.765])
    return np.concatenate([np.ones((size, size, 3)) * paper, bare[..., None]], axis=-1).astype(np.float32)


def varnish(samples, scale):
    """
    The varnish by itself: the reflection of two lamps in a clear coat over nothing at all. The
    browser adds this light on top of picture and words alike, so they share one surface. They
    are two of those in `strips`, so that varnish and holographic foil shine in the same places.
    Narrow and sharp, with dark ink close on either side: a wide soft light only makes a print
    look faded.
    """
    reset()
    plain()
    room_light(0.0)
    sheet(lambda t: {}, Base_Color=(0, 0, 0), Roughness=0.08, Specular_IOR_Level=0.5)
    overhead()
    hang(-8.5, 11.5, 1.5, 20, 1050, (1, 1, 1), -32)
    hang(7.0, -4.6, 1.4, 9, 350, (1, 1, 1), -32)
    a = shoot(samples, scale, 0.0, SIZE).mean(axis=-1, keepdims=True)
    return np.repeat(a / a.max(), 3, axis=-1)


def film(tall=564, wide=400, seed=29):
    """
    What the clear sheet of a sleeve mirrors, as the see-through part of a picture in the lamp's own
    colour. The sheet lies loose on the card, is drawn down to the welds at its sides and gathered
    in folds there, and gapes a little at the mouth. So the lamp looks bent in it, and comes apart
    beside the welds. All of it is measured in widths of the card.
    """
    rng = np.random.default_rng(seed)
    h, w = tall * 2, wide * 2
    y, x = (np.mgrid[0:h, 0:w] + 0.5) / w

    def waves(down, over):
        """Smooth and without a pattern: about so many waves down the sheet, and across it."""
        out = np.zeros((h, w))
        for _ in range(26):
            a, b = rng.normal(size=2) * (down * w / h, over)
            out += np.cos(2 * np.pi * (a * y + b * x + rng.uniform())) / 3.6
        return out

    weld = np.minimum(x, 1 - x)
    height = 0.010 * waves(1.1, 0.8)
    folds, creases = 0.0024 * waves(6, 1) * np.exp(-weld / 0.13), 0.0005 * waves(15, 1.6) * np.exp(-weld / 0.045)
    height += np.clip(0.55 + 0.6 * waves(1.6, 0.3), 0, 1.6) * (folds + creases)
    height += 0.004 * np.exp(-y / 0.05) * (1 + 0.5 * waves(0.3, 2.2)) - 0.010 * np.exp(-weld / 0.012)
    # Each bit of it looks at another place in the room: so far across the lamp, and so far along it.
    down, over = np.gradient(height, 1 / w)
    y, x = y + 1.9 * down, x + 1.9 * over
    c, s = math.cos(math.radians(24)), math.sin(math.radians(24))
    across, along = x * c + y * s, y * c - x * s

    def within(at, start, end, soft):
        return 1 / ((1 + np.exp(np.clip((start - at) / soft, -40, 40))) * (1 + np.exp(np.clip((at - end) / soft, -40, 40))))

    # The lamp, which ends before the words do begin; its glow; the wall under it; and a window.
    light = 0.85 * within(across, 0.965, 1.135, 0.010) * within(along, -0.3, 0.43, 0.022)
    light += 0.24 * within(across, 0.77, 1.27, 0.085) * within(along, -0.3, 0.52, 0.085)
    light += 0.16 * within(across, 0.995, 1.145, 0.012) * within(along, 0.47, 1.62, 0.012)
    light += 0.30 * within(across, 1.257, 1.303, 0.009) * within(along, -0.3, 1.32, 0.009)
    shine = shrink(0.38 * np.minimum(light, 1)[..., None], 2)
    # In steps too small to see, or it would not pack.
    shine = np.round(shine * 255 / 2) * 2 / 255
    return np.concatenate([np.ones((tall, wide, 3)) * (1, 0.945, 0.855), shine], axis=-1).astype(np.float32)
