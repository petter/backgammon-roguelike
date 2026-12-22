"""Building blocks for models: meshes from profiles, outlines, curves and lumps."""

import math

import bmesh
import bpy
from mathutils import Euler, Vector


def link(name, data, mat=None):
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj


def place(obj, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    """Rotation in degrees, about X, then Y, then Z."""
    obj.location = loc
    obj.rotation_euler = Euler([math.radians(a) for a in rot])
    obj.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    return obj


def smooth(obj, angle=40):
    """
    Rounds the shading everywhere but across edges sharper than `angle`. Large flat faces
    keep their own direction, so that they stay flat right up to a rounded edge.
    """
    mesh = obj.data
    mesh.shade_smooth()
    mesh.set_sharp_from_angle(angle=math.radians(angle))
    if "weighted_normal" not in obj.modifiers:
        modify(obj, "WEIGHTED_NORMAL", mode="FACE_AREA", weight=100, keep_sharp=True)
    return obj


def modify(obj, kind, **props):
    mod = obj.modifiers.new(kind.lower(), kind)
    for key, value in props.items():
        setattr(mod, key, value)
    return mod


def bake(obj):
    """Applies every modifier, so that what follows works on the finished mesh."""
    graph = bpy.context.evaluated_depsgraph_get()
    graph.update()
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(graph))
    obj.modifiers.clear()
    obj.data = mesh
    return obj


def mesh(name, verts, faces, mat=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata([tuple(v) for v in verts], [], faces)
    data.validate()
    data.update()
    return link(name, data, mat)


def box(size, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.03, segments=4):
    x, y, z = (s / 2 for s in size)
    verts = [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    obj = mesh("box", verts, faces, mat)
    if bevel:
        modify(obj, "BEVEL", width=bevel, segments=segments)
        bake(obj)
        smooth(obj, 50)
    return place(obj, loc, rot)


def lathe(profile, mat, steps=96, loc=(0, 0, 0), rot=(0, 0, 0), sharp=35, warp=None):
    """
    Turns a profile of (radius, height) points about Z. `warp(radius, height, angle)` may
    move each point, for things that are nearly but not quite round.
    """
    verts, faces = [], []
    rows = len(profile)
    for i in range(steps):
        angle = 2 * math.pi * i / steps
        for r, z in profile:
            rr, zz = warp(r, z, angle) if warp else (r, z)
            verts.append((rr * math.cos(angle), rr * math.sin(angle), zz))
    for i in range(steps):
        for j in range(rows - 1):
            a, b = i * rows + j, ((i + 1) % steps) * rows + j
            faces.append((a, b, b + 1, a + 1))
    obj = mesh("lathe", verts, faces, mat)
    welded = bmesh.new()
    welded.from_mesh(obj.data)
    bmesh.ops.remove_doubles(welded, verts=welded.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(welded, faces=welded.faces)
    welded.to_mesh(obj.data)
    welded.free()
    smooth(obj, sharp)
    return place(obj, loc, rot)


def slab(outline, depth, mat, bevel=0.03, segments=4, holes=(), loc=(0, 0, 0), rot=(0, 0, 0), sharp=40):
    """A flat shape cut from a sheet `depth` thick, lying in XY, its edges rounded over."""
    data = bpy.data.curves.new("slab", "CURVE")
    data.dimensions = "2D"
    data.fill_mode = "BOTH"
    for points in (outline, *holes):
        line = data.splines.new("POLY")
        line.points.add(len(points) - 1)
        for point, (x, y) in zip(line.points, points):
            point.co = (x, y, 0, 1)
        line.use_cyclic_u = True
    data.extrude = max(0.0, depth / 2 - bevel)
    data.bevel_depth = bevel
    data.bevel_resolution = segments
    data.offset = -bevel
    obj = link("slab", data)
    graph = bpy.context.evaluated_depsgraph_get()
    graph.update()
    solid = bpy.data.meshes.new_from_object(obj.evaluated_get(graph))
    bpy.data.objects.remove(obj)
    obj = link("slab", solid)
    if mat:
        obj.data.materials.clear()
        obj.data.materials.append(mat)
    weld = bmesh.new()
    weld.from_mesh(obj.data)
    bmesh.ops.remove_doubles(weld, verts=weld.verts, dist=1e-4)
    weld.to_mesh(obj.data)
    weld.free()
    smooth(obj, sharp)
    return place(obj, loc, rot)


def tube(points, radius, mat, closed=False, taper=None, sides=8, loc=(0, 0, 0), rot=(0, 0, 0)):
    """A round bar bent along a smooth path. `taper(t)` scales its thickness along the way."""
    data = bpy.data.curves.new("tube", "CURVE")
    data.dimensions = "3D"
    data.bevel_depth = radius
    data.bevel_resolution = sides
    data.resolution_u = 12
    data.use_fill_caps = True
    line = data.splines.new("NURBS")
    line.points.add(len(points) - 1)
    for i, (point, at) in enumerate(zip(line.points, points)):
        point.co = (*at, 1)
        point.radius = taper(i / max(1, len(points) - 1)) if taper else 1.0
    line.use_cyclic_u = closed
    line.order_u = 4
    line.use_endpoint_u = not closed
    obj = link("tube", data, mat)
    for spline in data.splines:
        spline.use_smooth = True
    return place(obj, loc, rot)


def ball(radius, mat, loc=(0, 0, 0), scale=1.0, rot=(0, 0, 0), detail=4):
    data = bpy.data.meshes.new("ball")
    form = bmesh.new()
    bmesh.ops.create_icosphere(form, subdivisions=detail, radius=radius)
    form.to_mesh(data)
    form.free()
    data.shade_smooth()
    return place(link("ball", data, mat), loc, rot, scale)


def grid(width, depth, nx, ny, height, mat, loc=(0, 0, 0), rot=(0, 0, 0)):
    """A sheet of ground: `height(x, y)` lifts it."""
    verts, faces = [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = (i / nx - 0.5) * width, (j / ny - 0.5) * depth
            verts.append((x, y, height(x, y)))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    obj = mesh("grid", verts, faces, mat)
    obj.data.shade_smooth()
    return place(obj, loc, rot)


def fuse(parts, mat, voxel=0.03, rounds=8):
    """Melts overlapping lumps into one skin, as clay would be."""
    first, *rest = parts
    graph = bpy.context.evaluated_depsgraph_get()
    graph.update()
    form = bmesh.new()
    for part in parts:
        copy = bpy.data.meshes.new_from_object(part.evaluated_get(graph))
        copy.transform(part.matrix_world)
        form.from_mesh(copy)
    data = bpy.data.meshes.new("fused")
    form.to_mesh(data)
    form.free()
    for part in parts:
        bpy.data.objects.remove(part)
    obj = link("fused", data, mat)
    modify(obj, "REMESH", mode="VOXEL", voxel_size=voxel)
    modify(obj, "SMOOTH", factor=0.6, iterations=rounds)
    bake(obj)
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    obj.data.shade_smooth()
    return obj


def melded(a, b, reach):
    """Two fields of distances run together as drops do, filling in where both are within `reach`."""
    near = ((b - a) / reach / 2 + 0.5).clip(0, 1)
    return b + (a - b) * near - reach * near * (1 - near)


def liquid(distance, low, high, step, mat):
    """
    The skin of a liquid. `distance(x, y, z)` tells for every spot in the box from `low` to
    `high` how far it is from the surface, less than nought inside.
    """
    import numpy as np
    import openvdb

    axes = [np.arange(a, b, step, dtype=np.float32) for a, b in zip(low, high)]
    field = distance(*np.meshgrid(*axes, indexing="ij"))
    volume = openvdb.FloatGrid(3 * step)
    volume.copyFromArray(np.clip(field, -3 * step, 3 * step).astype(np.float32))
    verts, faces = volume.convertToQuads()
    obj = mesh("liquid", verts * step + np.array(low), faces.tolist(), mat)
    modify(obj, "SMOOTH", factor=0.5, iterations=8)
    bake(obj).data.shade_smooth()
    return obj


def cut(obj, tools, take_material=True):
    """Carves the tools out of the object; the cut faces show the tools' own material."""
    form = bmesh.new()
    mats = list(obj.data.materials)
    graph = bpy.context.evaluated_depsgraph_get()
    graph.update()
    for tool in tools:
        copy = bpy.data.meshes.new_from_object(tool.evaluated_get(graph))
        copy.transform(tool.matrix_world)
        form.from_mesh(copy)
    data = bpy.data.meshes.new("tools")
    form.to_mesh(data)
    form.free()
    for mat in tools[0].data.materials:
        data.materials.append(mat)
    joined = link("tools", data)
    for tool in tools:
        bpy.data.objects.remove(tool)
    mod = modify(obj, "BOOLEAN", object=joined, operation="DIFFERENCE", solver="EXACT")
    if take_material:
        mod.material_mode = "TRANSFER"
    bake(obj)
    bpy.data.objects.remove(joined)
    if not take_material:
        obj.data.materials.clear()
        for mat in mats:
            obj.data.materials.append(mat)
    return obj


def group(objs, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    """Moves several things as one."""
    empty = bpy.data.objects.new("group", None)
    bpy.context.scene.collection.objects.link(empty)
    for obj in objs:
        if obj.parent is None:
            obj.parent = empty
    return place(empty, loc, rot, scale)


def bezier(points, steps=24):
    """Points along a chain of cubic Béziers: start, then control, control, end for each."""
    out = [Vector(points[0])]
    for i in range(0, len(points) - 1, 3):
        a, b, c, d = (Vector(p) for p in points[i : i + 4])
        for s in range(1, steps + 1):
            t = s / steps
            u = 1 - t
            out.append(a * u**3 + b * 3 * u * u * t + c * 3 * u * t * t + d * t**3)
    return [tuple(p) for p in out]


def rounded(width, height, radius, steps=8):
    """The outline of a rectangle with rounded corners."""
    x, y = width / 2 - radius, height / 2 - radius
    out = []
    for cx, cy, start in ((x, y, 0), (-x, y, 90), (-x, -y, 180), (x, -y, 270)):
        for i in range(steps + 1):
            a = math.radians(start + 90 * i / steps)
            out.append((cx + radius * math.cos(a), cy + radius * math.sin(a)))
    return out


def look(direction):
    """The rotation, in degrees, that turns something built along +Z to point along `direction`."""
    return [math.degrees(a) for a in Vector(direction).to_track_quat("Z", "Y").to_euler()]
