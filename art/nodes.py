"""A short way to write Blender shader node trees."""

import bpy

Socket = bpy.types.NodeSocket


class Tree:
    """Wraps a node tree: every method adds a node and returns the socket it puts out."""

    def __init__(self, tree):
        self.tree = tree

    def node(self, kind, inputs=None, **props):
        node = self.tree.nodes.new(kind)
        for key, value in props.items():
            setattr(node, key, value)
        for key, value in (inputs or {}).items():
            self.put(node.inputs[key], value)
        return node

    def put(self, socket, value):
        if isinstance(value, Socket):
            self.tree.links.new(value, socket)
        elif socket.type == "RGBA" and not isinstance(value, (int, float)):
            socket.default_value = (*value[:3], 1)
        elif socket.type == "RGBA":
            socket.default_value = (value, value, value, 1)
        else:
            socket.default_value = value

    def coords(self, kind="Object", scale=(1, 1, 1), rot=(0, 0, 0), loc=(0, 0, 0)):
        out = self.node("ShaderNodeTexCoord").outputs[kind]
        return self.node(
            "ShaderNodeMapping",
            {"Vector": out, "Scale": scale, "Rotation": rot, "Location": loc},
        ).outputs[0]

    def noise(self, scale=5, vec=None, detail=6, rough=0.55, warp=0.0):
        inputs = {"Scale": scale, "Detail": detail, "Roughness": rough, "Distortion": warp}
        if vec is not None:
            inputs["Vector"] = vec
        else:
            inputs["Vector"] = self.coords()
        return self.node("ShaderNodeTexNoise", inputs).outputs[0]

    def voronoi(self, scale=5, vec=None, feature="F1", smooth=None):
        inputs = {"Scale": scale, "Vector": vec if vec is not None else self.coords()}
        node = self.node("ShaderNodeTexVoronoi", inputs, feature=feature)
        return node.outputs["Distance"]

    def wave(self, scale=1, vec=None, warp=2.0, detail=3, bands="X"):
        inputs = {
            "Scale": scale,
            "Distortion": warp,
            "Detail": detail,
            "Vector": vec if vec is not None else self.coords(),
        }
        return self.node("ShaderNodeTexWave", inputs, bands_direction=bands).outputs[1]

    def ramp(self, fac, stops, ease="LINEAR"):
        node = self.node("ShaderNodeValToRGB", {0: fac})
        ramp = node.color_ramp
        ramp.interpolation = ease
        while len(ramp.elements) < len(stops):
            ramp.elements.new(0.5)
        for element, (at, color) in zip(ramp.elements, stops):
            element.position = at
            grey = isinstance(color, (int, float))
            element.color = (color, color, color, 1) if grey else (*color[:3], 1)
        return node.outputs[0]

    def mix(self, fac, a, b, blend="MIX"):
        node = self.node("ShaderNodeMix", data_type="RGBA", blend_type=blend)
        self.put(node.inputs[0], fac)
        self.put(node.inputs[6], a)
        self.put(node.inputs[7], b)
        return node.outputs[2]

    def math(self, op, a, b=0.0, c=None, clamp=False):
        node = self.node("ShaderNodeMath", operation=op, use_clamp=clamp)
        self.put(node.inputs[0], a)
        self.put(node.inputs[1], b)
        if c is not None:
            self.put(node.inputs[2], c)
        return node.outputs[0]

    def bump(self, height, strength=0.3, distance=0.05, normal=None):
        inputs = {"Height": height, "Strength": strength, "Distance": distance}
        if normal is not None:
            inputs["Normal"] = normal
        return self.node("ShaderNodeBump", inputs).outputs[0]

    def edges(self, low=0.5, high=0.56):
        """White along convex edges, where a used thing is rubbed bright. Cycles only."""
        point = self.node("ShaderNodeNewGeometry").outputs["Pointiness"]
        return self.ramp(point, [(low, 0.0), (high, 1.0)])

    def axis(self, name, kind="Object"):
        out = self.node("ShaderNodeTexCoord").outputs[kind]
        return self.node("ShaderNodeSeparateXYZ", {0: out}).outputs[name]


def material(name, build=None, displace=False, **inputs):
    """
    A Principled material. `build` is given the tree and returns more of its inputs, for
    those that come from textures.
    """
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = Tree(mat.node_tree)
    shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    if build:
        inputs.update(build(tree))
    for key, value in inputs.items():
        tree.put(shader.inputs[key.replace("_", " ")], value)
    if displace:
        mat.displacement_method = "BOTH"
    return mat


def glow(name, color, strength=5.0):
    """
    A thing that gives off light and has no surface to speak of. The colour may be a function
    that is given the tree, for one that is not the same all over.
    """
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = Tree(mat.node_tree)
    out = next(n for n in mat.node_tree.nodes if n.type == "OUTPUT_MATERIAL")
    light = tree.node("ShaderNodeEmission", {"Color": color(tree) if callable(color) else color, "Strength": strength})
    mat.node_tree.links.new(light.outputs[0], out.inputs[0])
    return mat
