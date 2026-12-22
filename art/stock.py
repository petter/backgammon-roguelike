"""
Turns the flat artwork into photographs of card stock: paper, ink and foil lying under a lamp,
seen from straight above. The words and the picture are set over these in the browser.
"""

import math

import bpy
import numpy as np
from nodes import material
from press import TALL, WIDE
from shapes import mesh
from studio import lamp, plate, reset, shoot

# The size of a finished card. Enough for the largest card on a sharp screen.
SIZE = (577, 815)
# How far above the table the camera hangs, in em. What foil shows is what hangs beside it.
ABOVE = 46.0


def sheet(build, **inputs):
    """A card lying on the table, with the slight bow every real one has."""
    cols, rows = 48, 68
    verts, faces, uvs = [], [], []
    for j in range(rows + 1):
        for i in range(cols + 1):
            u, v = i / cols, j / rows
            x, y = (u - 0.5) * WIDE, (v - 0.5) * TALL
            verts.append((x, y, -0.10 * (2 * u - 1) ** 2 - 0.07 * (2 * v - 1) ** 2 + 0.03 * (2 * u - 1) * (2 * v - 1)))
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


def hang(x, y, wide, long, power, color, turn=-38):
    """A lamp beside the camera. Foil at (x, y) mirrors whatever hangs at twice that."""
    strip = lamp((x, y, ABOVE), (x, y, 0), (wide, long), power, color)
    strip.rotation_euler = (0, 0, math.radians(turn))
    strip.visible_diffuse = False


def light():
    """
    One warm lamp high on the left, as over the board. The strips are there for the foil alone:
    what it mirrors is what makes it read as metal.
    """
    lamp((-38, 35, 46), (0, 0, 0), 12, 50500, (1.0, 0.972, 0.918))
    room_light(0.44)
    hang(-10, 10, 3.4, 40, 5200, (1, 0.97, 0.92))
    hang(-3.4, 3.4, 0.9, 40, 1000, (1, 0.97, 0.92))
    hang(8.4, -8.4, 5.0, 40, 2700, (0.92, 0.96, 1.0))


def room_light(strength, color=(0.37, 0.355, 0.34)):
    world = bpy.context.scene.world.node_tree.nodes["Background"]
    world.inputs[0].default_value = (*color, 1)
    world.inputs[1].default_value = strength


def tooth(t):
    """The faint unevenness of card stock."""
    return t.noise(15, t.node("ShaderNodeTexCoord").outputs["Object"], detail=4, rough=0.72)


def lit(art, samples, scale):
    """Photographs one side of a card. `art` is a press.Sheet."""
    scene = reset()
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    maps = {"ink": plate("ink", art.ink), "foil": plate("foil", art.foil, True), "relief": plate("relief", art.relief * 4 + 0.6, True)}

    def build(t):
        uv = t.node("ShaderNodeTexCoord").outputs["UV"]
        see = {k: t.node("ShaderNodeTexImage", {"Vector": uv}, image=i).outputs[0] for k, i in maps.items()}
        grain = t.math("MULTIPLY", tooth(t), t.ramp(see["foil"], [(0.0, 0.034), (1.0, 0.024)]))
        height = t.math("ADD", see["relief"], grain)
        return {
            "Base_Color": see["ink"],
            "Metallic": see["foil"],
            "Roughness": t.ramp(see["foil"], [(0.0, 0.62), (1.0, 0.24)]),
            "Normal": t.bump(height, 1.0, 0.25),
        }

    sheet(build, Specular_IOR_Level=0.12)
    overhead()
    light()
    return shoot(samples, scale, 0.0, SIZE)


def varnish(samples, scale):
    """
    The varnish by itself: the reflection of a window in a clear coat over nothing at all. The
    browser adds this light on top of picture and words alike, so they share one surface.
    """
    scene = reset()
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    room_light(0.0)
    sheet(lambda t: {"Normal": t.bump(tooth(t), 0.022, 0.25)}, Base_Color=(0, 0, 0), Roughness=0.2, Specular_IOR_Level=0.5)
    overhead()
    hang(-9.5, 13.5, 8.0, 12, 4200, (1, 1, 1), -24)
    hang(14.5, -16.0, 6, 10, 1000, (1, 1, 1), -24)
    a = shoot(samples, scale, 0.0, SIZE).mean(axis=-1, keepdims=True)
    return np.repeat(a / a.max(), 3, axis=-1)
