"""Dolmuş kabinini, pişmiş atlası ve iki kontrol karesini üretir."""

import argparse
from array import array
import json
import math
import os
from pathlib import Path
import random
import struct
import sys
import tempfile
import time
import traceback

import bmesh
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
SEED = 241296
SIZE_LIMIT = 3_000_000
TRI_LIMIT = 60_000
DOOR_X, DOOR_HEAD, DOOR_TAIL = 0.953, 1.88, 0.73
DRIVER_EYE = (-0.45, 1.55, 1.45)
MIRROR_EYE = (-0.03, 1.92, 1.63)
GLASS_COLOR = "Yagmur"
REQUIRED = {
    "Cabin", "Glass", "Door_Front", "Door_Rear", "Door_Front_Glass", "Door_Rear_Glass",
    "Dash", "Wheel", "Mirror_Frame", "Bead", "Eye_Driver", "Eye_Mirror", "Door_Threshold",
    "Seat_Driver",
} | {f"{prefix}_{i}" for prefix in ("Seat", "SeatSunk") for i in range(9)}


def place(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def select(objects):
    for obj in bpy.context.selected_objects:
        obj.select_set(False)
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


class Mesh:
    def __init__(self, name, pivot=(0, 0, 0)):
        self.name = name
        self.pivot = Vector(pivot)
        self.vertices = []
        self.faces = []
        self.finishes = []
        self.smooth = []
        self.colors = []

    def add(self, points, faces, finish, smooth=False, colors=()):
        start = len(self.vertices)
        self.vertices.extend(Vector(point) - self.pivot for point in points)
        self.faces.extend(tuple(start + i for i in face) for face in faces)
        self.finishes.extend([finish] * len(faces))
        self.smooth.extend([smooth] * len(faces))
        self.colors.extend(colors)

    def box(self, center, size, finish, radius=0.01, angle=0.0):
        """Altı geniş yüz, on iki pah ve kapalı köşeler."""
        half = Vector(size) / 2
        radius = min(radius, min(half) * 0.49)
        points, faces, keys = [], [], {}
        for axis in range(3):
            u, v = (axis + 1) % 3, (axis + 2) % 3
            for sign in (-1, 1):
                face = []
                for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    signs = [0, 0, 0]
                    signs[axis], signs[u], signs[v] = sign, su, sv
                    point = Vector(s * (h - radius) for s, h in zip(signs, half))
                    point[axis] = sign * half[axis]
                    keys[axis, *signs] = len(points)
                    face.append(len(points))
                    points.append(point)
                faces.append(face)

        def outer(face):
            a, b, c = (points[i] for i in face[:3])
            if (b - a).cross(c - a).dot(a) < 0:
                return face[::-1]
            return face

        for axis in range(3):
            u, v = (axis + 1) % 3, (axis + 2) % 3
            for su in (-1, 1):
                for sv in (-1, 1):
                    ends = []
                    for sa in (-1, 1):
                        signs = [0, 0, 0]
                        signs[axis], signs[u], signs[v] = sa, su, sv
                        ends.append((keys[u, *signs], keys[v, *signs]))
                    faces.append([*ends[0], *ends[1][::-1]])
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    faces.append([keys[axis, sx, sy, sz] for axis in range(3)])
        ca, sa = math.cos(angle), math.sin(angle)
        self.add(
            [(center[0] + x, center[1] + ca * y - sa * z, center[2] + sa * y + ca * z)
             for x, y, z in points],
            [outer(face) for face in faces], finish,
        )

    def tube(self, path, radius, finish, sides=8, closed=False, up=(0, 0, 1)):
        path = [Vector(point) for point in path]
        points, faces = [], []
        for i, center in enumerate(path):
            prev = path[(i - 1) % len(path)] if i or closed else center
            after = path[(i + 1) % len(path)] if i + 1 < len(path) or closed else center
            tangent = (after - prev).normalized()
            normal = tangent.cross(Vector(up))
            if normal.length_squared < 0.0001:
                normal = tangent.cross(Vector((1, 0, 0)))
            normal.normalize()
            binormal = tangent.cross(normal)
            for j in range(sides):
                angle = math.tau * j / sides
                points.append(center + radius * (normal * math.cos(angle) + binormal * math.sin(angle)))
        for i in range(len(path) if closed else len(path) - 1):
            a, b = i * sides, ((i + 1) % len(path)) * sides
            for j in range(sides):
                k = (j + 1) % sides
                faces.append((a + j, a + k, b + k, b + j))
        if not closed:
            faces.extend((tuple(reversed(range(sides))), tuple(range(len(points) - sides, len(points)))))
        self.add(points, faces, finish, smooth=True)

    def build(self, materials):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.vertices, [], self.faces)
        material_names = list(dict.fromkeys(self.finishes))
        for name in material_names:
            mesh.materials.append(materials[name])
        slots = {name: i for i, name in enumerate(material_names)}
        mesh.polygons.foreach_set("material_index", [slots[name] for name in self.finishes])
        mesh.polygons.foreach_set("use_smooth", self.smooth)
        if self.colors:
            color = mesh.color_attributes.new(name=GLASS_COLOR, type="FLOAT_COLOR", domain="POINT")
            color.data.foreach_set("color", [v for rgba in self.colors for v in rgba])
        mesh.update()
        obj = place(bpy.data.objects.new(self.name, mesh))
        obj.location = self.pivot
        return obj


class Surface:
    def __init__(self, material):
        self.material = material
        material.use_nodes = True
        self.tree = material.node_tree
        self.tree.nodes.clear()

    def node(self, kind):
        return self.tree.nodes.new(kind)

    def put(self, socket, value):
        if isinstance(value, bpy.types.NodeSocket):
            self.tree.links.new(value, socket)
        else:
            socket.default_value = value

    def scalar(self, operation, a, b):
        node = self.node("ShaderNodeMath")
        node.operation = operation
        self.put(node.inputs[0], a)
        self.put(node.inputs[1], b)
        return node.outputs[0]

    def scale(self, coord, factors):
        node = self.node("ShaderNodeVectorMath")
        node.operation = "MULTIPLY"
        self.put(node.inputs[0], coord)
        node.inputs[1].default_value = factors
        return node.outputs["Vector"]

    def noise(self, coord, scale, detail=2.0):
        node = self.node("ShaderNodeTexNoise")
        self.put(node.inputs["Vector"], coord)
        node.inputs["Scale"].default_value = scale
        node.inputs["Detail"].default_value = detail
        return node.outputs["Fac"]

    def cells(self, coord, scale, feature):
        node = self.node("ShaderNodeTexVoronoi")
        node.feature = feature
        self.put(node.inputs["Vector"], coord)
        node.inputs["Scale"].default_value = scale
        return node.outputs["Distance"]

    def ramp(self, value, low, high, first, last):
        node = self.node("ShaderNodeValToRGB")
        node.color_ramp.interpolation = "EASE"
        for element, pos, color in zip(node.color_ramp.elements, (low, high), (first, last)):
            element.position = pos
            element.color = (*color, 1) if isinstance(color, tuple) else (color, color, color, 1)
        self.put(node.inputs["Fac"], value)
        return node.outputs["Color"]

    def mix(self, weight, a, b):
        node = self.node("ShaderNodeMixRGB")
        self.put(node.inputs[0], weight)
        self.put(node.inputs[1], a)
        self.put(node.inputs[2], b)
        return node.outputs[0]

    def bump(self, height, amount, distance, normal=None, invert=False):
        node = self.node("ShaderNodeBump")
        node.invert = invert
        node.inputs["Strength"].default_value = amount
        node.inputs["Distance"].default_value = distance
        self.put(node.inputs["Height"], height)
        if normal is not None:
            self.put(node.inputs["Normal"], normal)
        return node.outputs[0]

    def output(self, shader):
        self.put(self.node("ShaderNodeOutputMaterial").inputs["Surface"], shader)


def make_surfaces():
    # Renkler lineer uzayda. Büyük lekeler ile ince yüzey aşınması ayrı ölçeklerde.
    finishes = {
        "vinil": ((0.017, 0.038, 0.026), (0.066, 0.105, 0.062), 0.45, 0.0),
        "fitil": ((0.009, 0.021, 0.014), (0.056, 0.082, 0.046), 0.48, 0.0),
        "iplik": ((0.11, 0.100, 0.058), (0.25, 0.222, 0.135), 0.81, 0.0),
        "tavan": ((0.108, 0.082, 0.045), (0.47, 0.383, 0.226), 0.89, 0.0),
        "kaporta": ((0.040, 0.051, 0.039), (0.197, 0.212, 0.142), 0.59, 0.22),
        "sac": ((0.038, 0.039, 0.027), (0.31, 0.30, 0.224), 0.39, 0.55),
        "taban": ((0.013, 0.018, 0.013), (0.052, 0.055, 0.040), 0.75, 0.0),
        "camur": ((0.029, 0.028, 0.017), (0.093, 0.072, 0.037), 0.68, 0.0),
        "lastik": ((0.009, 0.010, 0.008), (0.036, 0.035, 0.025), 0.77, 0.0),
        "plastik": ((0.019, 0.015, 0.012), (0.086, 0.067, 0.044), 0.63, 0.0),
        "bant": ((0.13, 0.121, 0.089), (0.29, 0.285, 0.218), 0.48, 0.10),
        "perde": ((0.037, 0.032, 0.015), (0.15, 0.12, 0.049), 0.92, 0.0),
        "puskul": ((0.11, 0.089, 0.041), (0.35, 0.281, 0.113), 0.86, 0.0),
        "dugme": ((0.15, 0.101, 0.024), (0.34, 0.226, 0.068), 0.55, 0.0),
        "gosterge": ((0.025, 0.042, 0.026), (0.078, 0.103, 0.058), 0.34, 0.08),
        "fosfor": ((0.35, 0.36, 0.21), (0.51, 0.53, 0.33), 0.69, 0.0),
        "floresan": ((0.28, 0.45, 0.23), (0.56, 0.70, 0.36), 0.42, 0.0),
        "lacivert": ((0.007, 0.027, 0.059), (0.025, 0.095, 0.153), 0.27, 0.12),
        "kemik": ((0.28, 0.25, 0.13), (0.54, 0.46, 0.26), 0.34, 0.0),
        "camgobek": ((0.012, 0.093, 0.101), (0.040, 0.30, 0.24), 0.28, 0.10),
        "asfalt": ((0.019, 0.024, 0.021), (0.054, 0.059, 0.047), 0.46, 0.0),
    }
    materials = {}
    for name, (dark, light, rough, metal) in finishes.items():
        mat = materials[name] = bpy.data.materials.new(name)
        surface = Surface(mat)
        coord = surface.node("ShaderNodeNewGeometry").outputs["Position"]
        noise = surface.noise(coord, 7)
        grain = surface.noise(coord, 174, 2)
        color = surface.ramp(noise, 0.24, 0.76, dark, light)
        normal = surface.bump(grain, 0.27, 0.0016)
        shader = surface.node("ShaderNodeBsdfPrincipled")
        shader.inputs["Roughness"].default_value = rough
        shader.inputs["Metallic"].default_value = metal

        if name == "vinil":
            wrinkles = surface.scale(coord, (2.5, 1.0, 1.9))
            crack = surface.cells(wrinkles, 47, "DISTANCE_TO_EDGE")
            crack = surface.ramp(crack, 0.014, 0.062, 1.0, 0.0)
            patch = surface.ramp(surface.noise(coord, 13), 0.53, 0.68, 0.0, 1.0)
            crack = surface.scalar("MULTIPLY", crack, patch)
            color = surface.mix(crack, color, (0.009, 0.013, 0.008, 1))
            normal = surface.bump(crack, 0.57, 0.0012, normal, invert=True)
            surface.put(shader.inputs["Roughness"], surface.ramp(noise, 0.29, 0.68, 0.27, 0.66))

        if name in {"kaporta", "sac", "tavan", "taban"}:
            stain_scale = (1.2, 0.64, 1.7) if name == "taban" else (1.6, 1.9, 0.52)
            stain_coord = surface.scale(coord, stain_scale)
            runoff = surface.noise(stain_coord, 4.6, 4)
            stains = surface.ramp(runoff, 0.50, 0.72, 0.0, 0.93)
            rust = (0.10, 0.042, 0.016, 1)
            grime = (0.073, 0.047, 0.024, 1)
            color = surface.mix(stains, color, rust if name in {"kaporta", "sac"} else grime)
            if name != "tavan":
                surface.put(shader.inputs["Roughness"], surface.ramp(runoff, 0.36, 0.70, 0.65, 0.30))
                scratches = surface.noise(surface.scale(coord, (1.8, 1.8, 0.055)), 140, 1)
                scratches = surface.ramp(scratches, 0.64, 0.78, 0.0, 0.58)
                scuff = (0.13, 0.115, 0.083, 1)
                color = surface.mix(scratches, color, scuff)
                normal = surface.bump(scratches, 0.31, 0.0013, normal, invert=True)

        if name == "taban":
            separate = surface.node("ShaderNodeSeparateXYZ")
            surface.put(separate.inputs[0], coord)
            x = surface.scalar("MULTIPLY", separate.outputs["X"], 107)
            ribs = surface.scalar("PINGPONG", x, 1.0)
            ribs = surface.ramp(ribs, 0.78, 0.93, 0.0, 1.0)
            color = surface.mix(surface.scalar("MULTIPLY", ribs, 0.30), color, (0.11, 0.10, 0.067, 1))
            normal = surface.bump(ribs, 0.49, 0.0018, normal)
        if name in {"perde", "puskul", "bant"}:
            weave = surface.noise(surface.scale(coord, (2.5, 2.5, 0.40)), 242, 1)
            normal = surface.bump(weave, 0.41, 0.0015, normal)

        surface.put(shader.inputs["Base Color"], color)
        surface.put(shader.inputs["Normal"], normal)
        if name in {"floresan", "fosfor"}:
            surface.put(shader.inputs["Emission Color"], color)
            shader.inputs["Emission Strength"].default_value = 0.76 if name == "floresan" else 0.14
        surface.output(shader.outputs[0])
    return materials


def clear_glass():
    material = bpy.data.materials.new("Glass")
    material.surface_render_method = "BLENDED"
    look = Surface(material)
    tint = look.node("ShaderNodeVertexColor")
    tint.layer_name = GLASS_COLOR
    emission = look.node("ShaderNodeEmission")
    look.put(emission.inputs["Color"], tint.outputs["Color"])
    alpha = look.node("ShaderNodeMixShader")
    look.put(alpha.inputs[0], tint.outputs["Alpha"])
    look.put(alpha.inputs[1], look.node("ShaderNodeBsdfTransparent").outputs[0])
    look.put(alpha.inputs[2], camera_only(look, emission))
    look.output(alpha.outputs[0])
    return material


def pane(mesh, bottom_left, bottom_right, top_left, top_right, rng):
    """Camın berrak alanları, yoğuşmuş kenarları ve kesik su yolları."""
    left, right, top_l, top_r = map(Vector, (bottom_left, bottom_right, top_left, top_right))
    drips = sorted((rng.uniform(0.04, 0.96), rng.uniform(0.20, 0.82),
                    rng.uniform(0.002, 0.007), rng.uniform(0.08, 0.26))
                   for _ in range(9))
    us = sorted({0.0, 0.033, 0.082, 0.20, 0.38, 0.57, 0.73, 0.88, 0.96, 1.0,
                 *(u + step * width for u, _, width, _ in drips for step in (-1, 0, 1))})
    vs = (0.0, 0.025, 0.08, 0.15, 0.24, 0.37, 0.51, 0.66, 0.81, 0.94, 1.0)
    points, colors, faces = [], [], []
    for v in vs:
        for u in us:
            point = left.lerp(right, u).lerp(top_l.lerp(top_r, u), v)
            wet = 0
            for trail, end, width, strength in drips:
                taper = max(0, min(1, (v - end) * 12, (1.035 - v) * 7))
                stripe = max(0, 1 - abs(u - trail) / width)
                wet += stripe * strength * taper * (0.65 + 0.35 * math.sin(v * 70 + trail * 70) ** 2)
            edge = max(0, 1 - min(u, 1 - u, v * 0.65, (1 - v) * 2) * 12) ** 1.7
            fog = edge * (0.08 + 0.18 * (1 - v) * (0.5 + 0.5 * math.sin(u * 23 + v * 18) ** 2))
            tint = 0.035 + 0.82 * wet + 0.25 * fog
            points.append(point)
            colors.append((tint * 0.76, tint, tint * 0.90, min(0.55, 0.064 + wet + fog)))
    for j in range(len(vs) - 1):
        for i in range(len(us) - 1):
            k = j * len(us) + i
            faces.append((k, k + 1, k + 1 + len(us), k + len(us)))
    mesh.add(points, faces, "Glass", colors=colors)


def side_window(body, glass, side, a, b, rng):
    x = side * 0.953
    inner = side * 0.925
    ring = ((inner, a, 0.885), (inner, b, 0.885),
            (inner, b, 1.572), (inner, a, 1.572))
    body.tube(ring, 0.022, "lastik", sides=6, closed=True, up=(1, 0, 0))
    body.box((side * 0.927, (a + b) / 2, 0.85), (0.096, b - a + 0.06, 0.04), "sac", 0.011)
    pane(glass, (x, a, 0.888), (x, b, 0.888), (x, a, 1.569), (x, b, 1.569), rng)


def cabin(rng):
    body, glass = Mesh("Cabin"), Mesh("Glass")
    body.box((0, 0, -0.075), (1.98, 4.66, 0.143), "kaporta", 0.022)
    body.box((-0.005, -0.035, -0.015), (1.90, 4.49, 0.030), "taban", 0.008)
    body.box((0, -2.278, 0.42), (1.94, 0.11, 0.87), "kaporta", 0.030)
    body.box((0, 2.265, 0.407), (1.92, 0.12, 0.825), "kaporta", 0.035)
    body.box((0, -2.26, 1.58), (1.96, 0.15, 0.36), "kaporta", 0.026)
    body.box((0, -2.256, 0.826), (1.87, 0.13, 0.07), "sac", 0.012)
    body.tube(((-0.79, -2.247, 0.851), (0.79, -2.247, 0.851),
               (0.79, -2.247, 1.438), (-0.79, -2.247, 1.438)),
              0.028, "lastik", closed=True, up=(0, 1, 0))
    pane(glass, (-0.80, -2.285, 0.85), (0.80, -2.285, 0.85),
         (-0.80, -2.285, 1.435), (0.80, -2.285, 1.435), rng)
    body.tube(((-0.906, 2.243, 0.824), (0.906, 2.243, 0.824),
               (0.873, 2.044, 1.692), (-0.873, 2.044, 1.692)),
              0.032, "lastik", closed=True, up=(0, 1, 0))
    pane(glass, (-0.913, 2.258, 0.82), (0.913, 2.258, 0.82),
         (-0.884, 2.059, 1.692), (0.884, 2.059, 1.692), rng)
    body.box((0, 2.048, 1.746), (1.91, 0.19, 0.17), "kaporta", 0.025)
    body.box((0, 0.02, 1.902), (1.94, 4.39, 0.10), "kaporta", 0.040)

    # Bombeli, dikişli ayrı döşeme dilimleri ve destek kemerleri.
    arch = ((-0.958, 1.646), (-0.873, 1.749), (-0.699, 1.813),
            (-0.390, 1.842), (0, 1.854), (0.390, 1.839), (0.699, 1.816),
            (0.873, 1.749), (0.958, 1.646))
    roof_sections = (-2.30, -1.51, -0.69, 0.13, 0.96, 1.61, 2.087)
    for a, b in zip(roof_sections, roof_sections[1:]):
        points = [(x, y, z + offset) for offset in (0, 0.025)
                  for y in (a + 0.004, b - 0.004) for x, z in arch]
        n = len(arch)
        faces = []
        for i in range(n - 1):
            j = i + 2 * n
            faces.extend(((i, i + n, i + n + 1, i + 1),
                          (j, j + 1, j + n + 1, j + n),
                          (i, i + 1, j + 1, j),
                          (i + n, j + n, j + n + 1, i + n + 1)))
        faces.extend(((0, 2 * n, 3 * n, n), (n - 1, 2 * n - 1, 4 * n - 1, 3 * n - 1)))
        body.add(points, faces, "tavan", smooth=True)
        body.tube([(x, b, z - 0.008) for x, z in arch], 0.010, "perde", sides=6, up=(0, 1, 0))

    for side in (-1, 1):
        x = side * 0.956
        runs = [(-2.25, -1.43), (-1.34, -0.52), (-0.44, 0.43), (0.52, 1.28), (1.36, 2.08)]
        lower = [(-2.29, 2.22)]
        if side == 1:
            runs = [(-2.25, -1.43), (-1.34, -0.52), (-0.44, 0.63)]
            lower = [(-2.29, DOOR_TAIL), (DOOR_HEAD, 2.21)]
        for a, b in lower:
            body.box((x, (a + b) / 2, 0.42), (0.10, b - a, 0.89), "kaporta", 0.023)
            body.box((side * 0.899, (a + b) / 2, 0.39), (0.029, b - a - 0.065, 0.58), "plastik", 0.012)
            body.box((side * 0.882, (a + b) / 2, 0.077), (0.041, b - a - 0.023, 0.105), "lastik", 0.011)
            body.box((side * 0.881, (a + b) / 2, 0.58), (0.031, b - a - 0.08, 0.029), "sac", 0.007)
        for a, b in runs:
            side_window(body, glass, side, a, b, rng)
            body.box((x, a - 0.036, 1.257), (0.111, 0.088, 0.85), "kaporta", 0.020)
            for end in (a + 0.03, b - 0.03):
                body.box((side * 0.887, end, 0.59), (0.008, 0.014, 0.014), "sac", 0.003)
        body.box((x, -0.041, 1.628), (0.126, 4.47, 0.125), "kaporta", 0.026)
        body.tube(((side * 0.873, 2.05, 1.654), (side * 0.912, 2.253, 0.844)),
                  0.046, "kaporta", up=(0, 1, 0))
        body.box((x, -2.233, 1.241), (0.126, 0.133, 0.88), "kaporta", 0.028)
        body.tube([(side * 0.728, y, 1.668 + 0.006 * math.sin(y * 2))
                   for y in (-2.19, -1.89, -1.44, -0.83, -0.14, 0.54, 1.01, 1.55, 2.01)],
                  0.020, "sac")
        for y in (-1.88, -0.89, 0.24, 1.52):
            body.tube(((side * 0.728, y, 1.667), (side * 0.746, y, 1.719),
                       (side * 0.823, y, 1.77)), 0.015, "sac", sides=6, up=(0, 1, 0))

        # Kauçukla kaplı çamurluklar zeminden ayrı yükselir.
        body.box((side * 0.817, -1.37, 0.128), (0.275, 0.72, 0.257), "taban", 0.061)
        body.box((side * 0.827, 1.83, 0.10), (0.264, 0.48, 0.202), "taban", 0.042)

    body.box((DOOR_X, (DOOR_HEAD + DOOR_TAIL) / 2, -0.117),
             (0.28, DOOR_HEAD - DOOR_TAIL, 0.105), "sac", 0.015)
    for i in range(4):
        body.box((0.928 + i * 0.037, (DOOR_HEAD + DOOR_TAIL) / 2, -0.061),
                 (0.012, DOOR_HEAD - DOOR_TAIL - 0.042, 0.012), "lastik", 0.003)
    for y in (DOOR_HEAD, DOOR_TAIL):
        body.box((0.952, y, 0.82), (0.144, 0.071, 1.7), "kaporta", 0.014)
        body.box((0.898, y, 0.84), (0.026, 0.049, 1.66), "lastik", 0.006)
        handle = [(0.925, y, 0.31), (0.868, y, 0.35), (0.812, y, 0.49),
                  (0.815, y, 1.30), (0.855, y, 1.43), (0.932, y, 1.47)]
        body.tube(handle, 0.017, "sac", up=(0, 1, 0))
        for z in (0.28, 1.49):
            body.box((0.87, y, z), (0.115, 0.057, 0.043), "sac", 0.007)
    side_window(body, glass, 1, 1.921, 2.064, rng)

    # Ön saçak sarkar, her püskülün boyu ve kıvrımı farklıdır.
    fringe = [(x, 1.845 - 0.045 * x, 1.738 - 0.040 * (x / 0.9) ** 2)
              for x in (-0.88, -0.66, -0.44, -0.22, 0, 0.22, 0.44, 0.66, 0.88)]
    body.tube(fringe, 0.021, "perde", sides=8, up=(0, 1, 0))
    for i in range(71):
        x = -0.874 + i * 0.0249
        y = 1.838 - 0.045 * x
        z = 1.723 - 0.040 * (x / 0.9) ** 2
        length = rng.uniform(0.032, 0.069)
        drift = rng.uniform(-0.016, 0.012)
        body.tube(((x, y, z), (x + 0.27 * drift, y + 0.003, z - length * 0.53),
                   (x + drift, y + rng.uniform(-0.013, 0.008), z - length)),
                  rng.uniform(0.0026, 0.0044), "perde" if i % 5 == 0 else "puskul",
                  sides=5, up=(0, 1, 0))
    body.box((-0.24, 1.05, 1.815), (0.68, 0.15, 0.044), "plastik", 0.014)
    body.box((-0.24, 1.05, 1.784), (0.579, 0.074, 0.030), "floresan", 0.013)
    for x in (-0.55, 0.07):
        body.box((x, 1.05, 1.778), (0.044, 0.096, 0.04), "kaporta", 0.007)
    return body, glass


def door(name, hinge, sign, rng):
    pivot = (DOOR_X, hinge, 0.0)
    frame = Mesh(name, pivot)
    # Panelin camı menteşenin yerel koordinatlarında çerçeveyle birlikte döner.
    glass = Mesh(name + "_Glass")
    a, b = sorted((hinge + sign * 0.027, hinge + sign * 0.567))
    x = DOOR_X
    center = (a + b) / 2
    frame.box((x, center, 0.318), (0.083, b - a, 0.61), "kaporta", 0.016)
    frame.box((x - 0.040, center, 0.327), (0.019, b - a - 0.090, 0.438), "plastik", 0.008)
    for y in (a, b):
        frame.box((x, y, 0.825), (0.075, 0.034, 1.62), "kaporta", 0.012)
        frame.box((x - 0.008, y + (0.028 if y == a else -0.028), 1.12),
                  (0.024, 0.031, 0.925), "lastik", 0.006)
    for z in (0.652, 1.605):
        frame.box((x, center, z), (0.073, b - a, 0.065), "sac", 0.013)
    frame.box((x - 0.007, center, 0.247), (0.098, b - a - 0.07, 0.061), "kaporta", 0.009)
    frame.box((x - 0.019, center, 0.08), (0.098, b - a, 0.029), "lastik", 0.006)
    for z in (0.22, 1.45):
        frame.tube(((x - 0.019, hinge, z - 0.057), (x - 0.019, hinge, z + 0.057)),
                   0.022, "sac", up=(0, 1, 0))
    pane(glass, (-0.009, a - hinge + 0.029, 0.676), (-0.009, b - hinge - 0.029, 0.676),
         (-0.009, a - hinge + 0.029, 1.585), (-0.009, b - hinge - 0.029, 1.585), rng)
    return frame, glass


def cushion(mesh, center, width, length, depth, lean, wear):
    """Vinil kılıfın üstünde çöküntü, çevresinde kordon ve dikiş."""
    ca, sa = math.cos(lean), math.sin(lean)

    def world(x, y, z):
        return (center[0] + x, center[1] + y * ca - z * sa, center[2] + y * sa + z * ca)

    def dent(x, y):
        return wear * math.exp(-((x + 0.040) / (0.47 * width)) ** 2
                               - ((y - 0.013) / (0.49 * length)) ** 2)

    def perimeter(scale, height, use_dent):
        rim = []
        for i in range(24):
            angle = i * math.tau / 24
            c, s = math.cos(angle), math.sin(angle)
            x = width * 0.5 * math.copysign(abs(c) ** 0.48, c) * scale
            y = length * 0.5 * math.copysign(abs(s) ** 0.48, s) * scale
            rim.append(world(x, y, height - (dent(x, y) if use_dent else 0)))
        return rim

    rings = ((0.79, -0.49, False), (0.954, -0.33, False), (1.0, -0.05, False),
             (0.967, 0.274, True), (0.78, 0.452, True), (0.49, 0.50, True),
             (0.22, 0.53, True))
    points = [p for scale, height, use_dent in rings
              for p in perimeter(scale, height * depth, use_dent)]
    faces = [tuple(reversed(range(24)))]
    for i in range(len(rings) - 1):
        for j in range(24):
            a, b = i * 24, (i + 1) * 24
            k = (j + 1) % 24
            faces.append((a + j, a + k, b + k, b + j))
    points.append(world(0, 0, 0.54 * depth - dent(0, 0)))
    for j in range(24):
        faces.append((144 + j, 144 + (j + 1) % 24, len(points) - 1))
    mesh.add(points, faces, "vinil", smooth=True)
    mesh.tube(perimeter(0.969, 0.274 * depth, True), 0.0037, "fitil",
              sides=5, closed=True, up=(0, -sa, ca))

    rim = perimeter(0.895, 0.365 * depth + 0.0008, True)
    stitches = []
    for i, a in enumerate(rim):
        a, b = Vector(a), Vector(rim[(i + 1) % len(rim)])
        for j in (0.12, 0.44, 0.77):
            u = a.lerp(b, j)
            v = a.lerp(b, j + 0.09)
            delta = (b - a).cross(Vector((0, -sa, ca))).normalized() * 0.0009
            stitches.append((u - delta, v - delta, v + delta, u + delta))
    mesh.add([point for stitch in stitches for point in stitch],
             [(i, i + 1, i + 2, i + 3) for i in range(0, 4 * len(stitches), 4)],
             "iplik")

    if wear > 0.019:
        # İki çapraz bant ucu, kılıfın göçüğünü ve bombesini takip eder.
        for offset, angle in ((0.03, 0.36), (-0.01, -0.21)):
            patch = []
            for i in range(6):
                x = -0.065 + i * 0.026
                y = offset + x * angle
                for side in (-1, 1):
                    yy = y + side * (0.012 + 0.0011 * math.sin(i * 8))
                    patch.append(world(x, yy, 0.55 * depth - dent(x, yy)
                                       - 0.013 * (abs(x) / 0.083) ** 1.6))
            mesh.add(patch, [(2*i, 2*i+2, 2*i+3, 2*i+1) for i in range(5)], "bant")


def seat(mesh, center, width, wear, driver=False):
    x, y, _ = center
    level = 0.42 if driver else 0.369
    for side in (-1, 1):
        sx = x + side * width * 0.31
        mesh.tube(((sx, y + 0.167, 0.017), (sx, y + 0.162, 0.145),
                   (sx, y + 0.12, level - 0.068), (sx, y - 0.165, level - 0.066),
                   (sx, y - 0.175, 0.015)), 0.017, "sac", sides=7, up=(1, 0, 0))
        mesh.box((sx, y + 0.168, 0.014), (0.076, 0.092, 0.025), "kaporta", 0.008)
        mesh.box((sx, y - 0.165, 0.014), (0.069, 0.064, 0.025), "kaporta", 0.007)
        mesh.tube(((sx, y - 0.181, level - 0.079), (sx, y - 0.236, level + 0.354)),
                  0.014, "sac", sides=7, up=(1, 0, 0))
    mesh.box((x, y - 0.002, level - 0.063), (width - 0.031, 0.406, 0.054), "plastik", 0.016)
    start = len(mesh.vertices)
    cushion(mesh, (x, y, level), width, 0.437, 0.112, 0, wear)
    end = len(mesh.vertices)
    cushion(mesh, (x, y - 0.212, level + 0.238), width + 0.023,
            0.492 if driver else 0.431, 0.109, -1.434, 0.012)
    if driver:
        cushion(mesh, (x, y - 0.264, level + 0.542), 0.251, 0.153, 0.087, -1.434, 0.006)
    return (start, end)


def circle(center, radius, count, ratio=1.0):
    x, y, z = center
    return [(x + radius * math.cos(i * math.tau / count), y,
             z + radius * ratio * math.sin(i * math.tau / count)) for i in range(count)]


def front_controls():
    dash = Mesh("Dash", (0, 2.105, 0.60))
    dash.box((0, 2.102, 0.654), (1.82, 0.346, 0.24), "plastik", 0.052, angle=0.095)
    dash.box((0, 2.079, 0.773), (1.786, 0.366, 0.071), "lastik", 0.025, angle=0.10)
    dash.box((0, 1.923, 0.691), (1.752, 0.053, 0.068), "sac", 0.014)
    dash.box((-0.44, 2.056, 0.822), (0.472, 0.235, 0.152), "plastik", 0.035, angle=-0.07)
    dash.box((-0.44, 1.930, 0.818), (0.415, 0.025, 0.125), "lastik", 0.009)
    for x, r in ((-0.574, 0.038), (-0.461, 0.056), (-0.326, 0.044)):
        center = (x, 1.915, 0.818)
        ring = circle(center, r, 24)
        dash.add(ring, [tuple(range(24))], "gosterge")
        dash.tube(ring, 0.0041, "sac", 5, closed=True, up=(0, 1, 0))
        for i in range(10):
            a = math.radians(-49 + i * 31.0)
            p = Vector((x + r * 0.77 * math.cos(a), 1.913, 0.818 + r * 0.77 * math.sin(a)))
            q = Vector((x + r * 0.93 * math.cos(a), 1.913, 0.818 + r * 0.93 * math.sin(a)))
            dash.tube((p, q), 0.0009, "fosfor", 4, up=(0, 1, 0))
        dash.tube(((x, 1.911, 0.818), (x - r * 0.56, 1.911, 0.818 - r * 0.46)),
                  0.0018, "fosfor", 4, up=(0, 1, 0))
    dash.box((0.277, 1.877, 0.748), (0.111, 0.039, 0.100), "lastik", 0.012, angle=0.26)
    dash.box((0.277, 1.851, 0.754), (0.067, 0.024, 0.061), "dugme", 0.010, angle=0.26)
    dash.box((0.031, 1.907, 0.587), (0.292, 0.052, 0.117), "lastik", 0.010)
    dash.box((0.015, 1.876, 0.610), (0.141, 0.016, 0.034), "gosterge", 0.006)
    for x in (-0.079, 0.120):
        dash.tube(((x, 1.884, 0.577), (x, 1.861, 0.577)), 0.013, "plastik", up=(0, 0, 1))
    for x in [0.48 + i * 0.024 for i in range(12)]:
        dash.box((x, 1.89, 0.746), (0.011, 0.022, 0.043), "lastik", 0.003)
    dash.tube(((0.025, 1.52, 0.06), (0.026, 1.52, 0.27), (0.096, 1.501, 0.478)),
              0.012, "sac", up=(0, 1, 0))
    dash.box((0.096, 1.501, 0.48), (0.051, 0.045, 0.050), "plastik", 0.012)

    pivot = (-0.45, 1.773, 0.863)
    wheel = Mesh("Wheel", pivot)
    rim = [(pivot[0] + 0.201 * math.cos(i * math.tau / 40),
            pivot[1] + 0.31 * 0.201 * math.sin(i * math.tau / 40),
            pivot[2] + 0.951 * 0.201 * math.sin(i * math.tau / 40)) for i in range(40)]
    wheel.tube(rim, 0.018, "lastik", 10, closed=True, up=(0, 1, 0))
    wheel.box(pivot, (0.347, 0.032, 0.047), "plastik", 0.012, angle=-0.30)
    wheel.tube(((pivot[0], pivot[1], pivot[2]),
                (pivot[0], pivot[1] - 0.057, pivot[2] - 0.177)), 0.022, "plastik", up=(1, 0, 0))
    wheel.box((pivot[0], pivot[1] - 0.021, pivot[2]), (0.132, 0.049, 0.107), "lastik", 0.018)
    dash.tube(((pivot[0], pivot[1] + 0.02, pivot[2]), (-0.45, 2.045, 0.711)),
              0.042, "plastik", up=(1, 0, 0))

    frame = Mesh("Mirror_Frame", (0.15, 1.979, 1.638))
    outline = [(0.15 + x, 1.979, 1.638 + z) for x, z in
               ((-0.227, -0.039), (-0.212, -0.055), (0.212, -0.055), (0.227, -0.039),
                (0.227, 0.039), (0.212, 0.055), (-0.212, 0.055), (-0.227, 0.039))]
    frame.tube(outline, 0.012, "lastik", 8, closed=True, up=(0, 1, 0))
    frame.tube([(x, y - 0.004, z) for x, y, z in outline], 0.005, "sac",
               6, closed=True, up=(0, 1, 0))
    frame.tube(((0.15, 2.035, 1.749), (0.15, 2.035, 1.696), (0.15, 1.985, 1.685)),
               0.012, "plastik", up=(1, 0, 0))

    anchor = (0.30, 1.926, 1.64)
    bead = Mesh("Bead", anchor)
    x, y, z = anchor
    bead.tube(((x, y, z), (x - 0.007, y - 0.003, z - 0.039),
               (x - 0.010, y - 0.003, z - 0.13)), 0.0019, "iplik", 6, up=(0, 1, 0))
    for r, hole, y_shift, kind in ((0.030, 0.020, 0, "lacivert"), (0.020, 0.012, -0.007, "kemik"),
                                   (0.012, 0.0065, -0.011, "camgobek"), (0.0065, 0, -0.014, "lastik")):
        origin = (x - 0.010, y + y_shift, z - 0.157)
        ring = circle(origin, r, 24, 1.03)
        if hole:
            ring += circle((origin[0], origin[1] - 0.003, origin[2]), hole, 24, 1.03)
            bead.add(ring, [(i, (i + 1) % 24, 24 + (i + 1) % 24, 24 + i)
                            for i in range(24)], kind)
        else:
            bead.add(ring, [tuple(range(24))], kind)
    bead.tube(circle((x - 0.010, y + 0.001, z - 0.157), 0.0285, 24, 1.03),
              0.004, "lacivert", 7, closed=True, up=(0, 1, 0))
    return dash, wheel, frame, bead


def empty(name, location):
    obj = place(bpy.data.objects.new(name, None))
    obj.location = location
    return obj


def make_cabin(materials):
    rng = random.Random(SEED)
    body, windows = cabin(rng)
    driver_pivot = (-0.46, 1.535, 0.0)
    driver_seat = Mesh("Seat_Driver", driver_pivot)
    seat(driver_seat, driver_pivot, 0.49, 0.027, driver=True)

    # Yıpranan kauçuk paspasın altından çıkan, birbirini örten çamur izleri.
    for i in range(13):
        x = rng.uniform(0.067, 0.31) if i > 5 else rng.uniform(0.35, 0.83)
        y = rng.uniform(-1.85, 0.96) if i > 5 else rng.uniform(0.86, 1.54)
        for heel in (False, True):
            width = rng.uniform(0.052, 0.096) * (0.82 if heel else 1)
            length = rng.uniform(0.050, 0.101)
            dx = rng.uniform(-0.019, 0.019)
            ring = []
            for j in range(9):
                angle = j * math.tau / 9
                scale = rng.uniform(0.65, 1)
                ring.append((x + (dx if heel else 0) + 0.5 * width * scale * math.cos(angle),
                             y + length * scale * math.sin(angle) - (0.132 if heel else 0), 0.0009))
            body.add(ring, [tuple(range(9))], "camur")

    objects = [body.build(materials)]
    glass = [windows.build(materials)]
    doors = []
    for name, hinge, sign in (("Door_Front", DOOR_HEAD, -1), ("Door_Rear", DOOR_TAIL, 1)):
        frame, glazing = door(name, hinge, sign, rng)
        obj, window = frame.build(materials), glazing.build(materials)
        window.parent = obj
        obj.rotation_euler.z = -sign * 1.52
        objects.append(obj)
        doors.append(obj)
        glass.append(window)

    seats = []
    for index in range(9):
        y = (0.321, -0.515, -1.392)[index // 3]
        x = (-0.686, -0.239, 0.667)[index % 3]
        origin = (x, y, 0.0)
        builder = Mesh(f"Seat_{index}", origin)
        wear = (0.027, 0.009, 0.0205, 0.008, 0.013, 0.006, 0.023, 0.013, 0.008)[index]
        bounds = seat(builder, origin, 0.41, wear)
        obj = builder.build(materials)
        objects.append(obj)
        seats.append((obj, bounds))

    objects.extend(part.build(materials) for part in front_controls())
    driver = empty("Eye_Driver", DRIVER_EYE)
    aim(driver, (1.12, 1.44, 1.03))
    mirror = empty("Eye_Mirror", MIRROR_EYE)
    aim(mirror, (0.004, -0.72, 0.64))
    threshold = empty("Door_Threshold", (DOOR_X, (DOOR_HEAD + DOOR_TAIL) / 2, 0.0))
    return objects, glass, doors, seats, driver_seat.build(materials), (driver, mirror, threshold)


def configure_scene(scene, samples, gpu):
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    if gpu:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for backend in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
            try:
                prefs.compute_device_type = backend
                devices = [device for device in prefs.get_devices_for_type(backend)
                           if device.type == backend]
            except (TypeError, RuntimeError, ValueError):
                continue
            if devices:
                for device in prefs.devices:
                    device.use = device.type == backend
                scene.cycles.device = "GPU"
                print(f"Cycles GPU ({backend})", flush=True)
                break
        else:
            raise RuntimeError("--gpu verildi ancak Cycles uyumlu bir GPU bulunamadı.")

    scene.cycles.samples = samples
    scene.cycles.seed = SEED
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = samples >= 192
    if samples >= 192:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 5
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 2
    scene.cycles.transparent_max_bounces = 6
    scene.cycles.sample_clamp_indirect = 2.5
    scene.view_settings.view_transform = "AgX"
    scene.world = bpy.data.worlds.new("Gece")
    scene.world.use_nodes = True
    background = scene.world.node_tree.nodes.get("Background")
    background.inputs["Color"].default_value = (0.075, 0.096, 0.081, 1)
    background.inputs["Strength"].default_value = 0.064


def lighting():
    def area(name, origin, target, watts, color, size, width):
        data = bpy.data.lights.new(name, "AREA")
        data.energy = watts
        data.color = color
        data.shape = "RECTANGLE"
        data.size, data.size_y = size, width
        obj = place(bpy.data.objects.new(name, data))
        obj.location = origin
        aim(obj, target)

    area("Ön floresan", (-0.24, 1.05, 1.757), (-0.21, 0.51, 0.45), 6.0,
         (0.67, 1.0, 0.67), 0.55, 0.056)
    area("Kapıdaki sodyum", (2.34, 1.27, 2.00), (-0.52, 1.24, 0.23), 54.0,
         (1.0, 0.76, 0.38), 0.50, 0.32)
    area("Arka tavan ışığı", (0.03, -0.57, 1.75), (0.0, -1.51, 0.59), 1.7,
         (0.49, 0.66, 1.0), 0.58, 0.30)


def exterior(materials):
    road = Mesh("Islak yol")
    road.box((0.95, 0, -0.409), (16.0, 19.0, 0.12), "asfalt", 0.03)
    road.box((2.85, 0, -0.313), (0.24, 9.1, 0.115), "kaporta", 0.029)
    road.box((5.77, 0, -0.360), (5.64, 9.1, 0.2), "asfalt", 0.028)
    return road.build(materials)


def bake_atlas_region(obj, size, *, clear):
    select([obj])
    result = bpy.ops.object.bake(
        type="COMBINED", target="IMAGE_TEXTURES", save_mode="INTERNAL", uv_layer="Atlas",
        pass_filter={"DIRECT", "INDIRECT", "COLOR", "DIFFUSE", "GLOSSY", "EMIT"},
        use_clear=clear, use_selected_to_active=False,
        margin_type="EXTEND", margin=1 if size == 512 else 3,
    )
    if "FINISHED" not in result:
        raise RuntimeError(f"Cycles atlası pişiremedi: {obj.name}.")


def unwrap_and_bake(source, glass, driver_seat, size):
    bpy.context.view_layer.update()
    combined = Mesh("Kabin bake")
    finishes = {}
    slices = []
    # Şoför koltuğu atlasın yerleşimine katılır, kabinden sonra ayrı pişirilir.
    surfaces = [*source, driver_seat]
    for obj in surfaces:
        mesh = obj.data
        matrix = obj.matrix_world
        start = len(combined.vertices)
        combined.vertices.extend(matrix @ vertex.co for vertex in mesh.vertices)
        combined.faces.extend(tuple(start + i for i in face.vertices) for face in mesh.polygons)
        combined.finishes.extend(mesh.materials[face.material_index].name for face in mesh.polygons)
        combined.smooth.extend(face.use_smooth for face in mesh.polygons)
        finishes.update((material.name, material) for material in mesh.materials)
        slices.append(len(mesh.loops) * 2)
        obj.hide_render = True
    for obj in glass:
        obj.hide_render = True
    proxy = combined.build(finishes)
    proxy.data.uv_layers.new(name="Atlas")
    select([proxy])
    bpy.ops.object.mode_set(mode="EDIT")
    try:
        bpy.ops.mesh.select_all(action="SELECT")
        result = bpy.ops.uv.smart_project(
            angle_limit=math.radians(71), margin_method="FRACTION",
            island_margin=(1.6 if size == 512 else 4.0) / size,
            area_weight=0.22, correct_aspect=False,
        )
    finally:
        bpy.ops.object.mode_set(mode="OBJECT")
    if "FINISHED" not in result:
        raise RuntimeError("Atlas UV adaları açılamadı.")

    packed = array("f", [0.0]) * sum(slices)
    proxy.data.uv_layers.active.uv.foreach_get("vector", packed)
    offset = 0
    for obj, count in zip(surfaces, slices):
        obj.data.uv_layers.new(name="Atlas").uv.foreach_set("vector", packed[offset:offset + count])
        offset += count

    # UV adaları yerlerinde kalır. Kabin pişerken şoför koltuğu sahneden çıkar.
    body_vertex_count = len(combined.vertices) - len(driver_seat.data.vertices)
    edit_mesh = bmesh.new()
    try:
        edit_mesh.from_mesh(proxy.data)
        edit_mesh.verts.ensure_lookup_table()
        driver_vertices = [edit_mesh.verts[i] for i in range(body_vertex_count, len(edit_mesh.verts))]
        bmesh.ops.delete(edit_mesh, geom=driver_vertices, context="VERTS")
        edit_mesh.to_mesh(proxy.data)
    finally:
        edit_mesh.free()
    proxy.data.update()

    image = bpy.data.images.new("Kabin Lineer", width=size, height=size, alpha=False, float_buffer=True)
    image.colorspace_settings.name = "Linear Rec.709"
    for material in finishes.values():
        node = material.node_tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        node.select = True
        material.node_tree.nodes.active = node

    bake_atlas_region(proxy, size, clear=True)
    driver_seat.hide_render = False
    bake_atlas_region(driver_seat, size, clear=False)

    bpy.data.objects.remove(proxy, do_unlink=True)
    for obj in [*source, *glass]:
        obj.hide_render = False
    return image


def unlit_bake(image):
    material = bpy.data.materials.new("Kabin")
    look = Surface(material)
    texture = look.node("ShaderNodeTexImage")
    texture.image = image
    texture.interpolation = "Linear"
    texture.extension = "EXTEND"
    emission = look.node("ShaderNodeEmission")
    look.put(emission.inputs["Color"], texture.outputs["Color"])
    return look, emission


def camera_only(look, emission):
    # glTF dışa aktarıcısı bu düğüm düzenini KHR_materials_unlit olarak aktarır.
    mix = look.node("ShaderNodeMixShader")
    rays = look.node("ShaderNodeLightPath")
    look.put(mix.inputs[0], rays.outputs["Is Camera Ray"])
    look.put(mix.inputs[2], emission.outputs[0])
    return mix.outputs[0]


def sunk_seats(seats):
    variants = []
    for index, (source, (first, end)) in enumerate(seats):
        obj = source.copy()
        obj.data = source.data.copy()
        obj.name = f"SeatSunk_{index}"
        obj.data.name = obj.name
        for i in range(first, end):
            v = obj.data.vertices[i].co
            press = math.exp(-((v.x + 0.02) / 0.121) ** 2 - ((v.y - 0.008) / 0.136) ** 2)
            weight = min(1.0, max(0.0, (v.z - 0.318) / 0.075))
            v.z -= (0.013 + 0.078 * press) * weight
        obj.data.update()
        obj["visible"] = False
        obj.hide_render = True
        variants.append(place(obj))
    return variants


def clean_png(path):
    data = path.read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n" or struct.unpack_from(">II", data, 16) != (960, 540):
        raise RuntimeError(f"Önizleme boyutu veya dosya biçimi geçersiz: {path.name}.")
    result = bytearray(data[:8])
    offset = 8
    while offset < len(data):
        size, chunk = struct.unpack_from(">I4s", data, offset)
        end = offset + size + 12
        if chunk not in (b"tEXt", b"zTXt", b"iTXt", b"eXIf", b"tIME"):
            result.extend(data[offset:end])
        offset = end
    path.write_bytes(result)


def clean_jpeg(path):
    data = path.read_bytes()
    if not data.startswith(b"\xff\xd8"):
        raise RuntimeError("Atlas JPEG olarak kodlanamadı.")
    result = bytearray(data[:2])
    offset = 2
    while offset + 4 <= len(data):
        marker, length = struct.unpack_from(">HH", data, offset)
        if marker == 0xFFDA:
            result.extend(data[offset:])
            path.write_bytes(result)
            return
        end = offset + 2 + length
        if marker not in (0xFFE1, 0xFFED, 0xFFFE):
            result.extend(data[offset:end])
        offset = end
    raise RuntimeError("JPEG atlasının görüntü bloğu eksik.")


def preview(scene, scratch, eyes, driver_seat):
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.use_stamp = False
    scene.cycles.samples = 8
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.04
    scene.cycles.adaptive_min_samples = 4
    scene.cycles.use_denoising = True
    camera_data = bpy.data.cameras.new("Kontrol kamerası")
    camera_data.lens_unit = "FOV"
    camera_data.clip_start = 0.025
    obj = place(bpy.data.objects.new("Kontrol kamerası", camera_data))
    scene.camera = obj
    for (name, fov), eye in zip((("sofor", 88), ("ayna", 97)), eyes):
        driver_seat.hide_render = name == "ayna"
        obj.matrix_world = eye.matrix_world.copy()
        camera_data.angle = math.radians(fov)
        path = scratch / f"{name}.png"
        scene.render.filepath = str(path)
        if "FINISHED" not in bpy.ops.render.render(write_still=True) or not path.is_file():
            raise RuntimeError(f"Önizleme üretilemedi: {name}.png")
        clean_png(path)
    driver_seat.hide_render = False


def verify_glb(path, expected_triangles, atlas_size):
    data = path.read_bytes()
    if struct.unpack_from("<4sII", data) != (b"glTF", 2, len(data)):
        raise RuntimeError("Geçersiz GLB başlığı.")
    length, kind = struct.unpack_from("<I4s", data, 12)
    if kind != b"JSON":
        raise RuntimeError("GLB JSON bloğu eksik.")
    manifest = json.loads(data[20:20 + length])
    nodes = manifest.get("nodes", [])
    named = {node["name"]: node for node in nodes}
    missing = REQUIRED - named.keys()
    if missing:
        raise RuntimeError("Eksik GLB düğümleri: " + ", ".join(sorted(missing)))
    for name in REQUIRED - {"Eye_Driver", "Eye_Mirror", "Door_Threshold"}:
        if "mesh" not in named[name]:
            raise RuntimeError(f"{name} düğümünde geometri yok.")
    for name in ("Door_Front", "Door_Rear"):
        children = [nodes[i]["name"] for i in named[name].get("children", ())]
        if children != [name + "_Glass"]:
            raise RuntimeError(f"{name} camı menteşeye bağlı değil.")
    for name in ("Eye_Driver", "Eye_Mirror", "Door_Threshold"):
        if "mesh" in named[name] or "camera" in named[name]:
            raise RuntimeError(f"{name} boş GLB düğümü olarak aktarılmadı.")
    if any(named[f"SeatSunk_{i}"].get("extras", {}).get("visible") is not False for i in range(9)):
        raise RuntimeError("Çökük minderlerin başlangıç görünürlüğü belirtilmemiş.")
    triangles = 0
    for node in nodes:
        if "mesh" in node:
            for primitive in manifest["meshes"][node["mesh"]]["primitives"]:
                if primitive.get("mode", 4) != 4:
                    raise RuntimeError("GLB dışa aktarımında üçgen olmayan primitive var.")
                triangles += manifest["accessors"][primitive["indices"]]["count"] // 3
    if not 0 < triangles < TRI_LIMIT or triangles != expected_triangles:
        raise RuntimeError(f"GLB üçgen sayısı geçersiz: {triangles} (sahne: {expected_triangles}).")
    images = manifest.get("images", [])
    if len(images) != 1 or images[0].get("mimeType") != "image/jpeg" or "bufferView" not in images[0]:
        raise RuntimeError("GLB içinde tek gömülü JPEG atlas bekleniyor.")
    if atlas_size > 2048:
        raise RuntimeError(f"Atlas çözünürlüğü sınırın üzerinde: {atlas_size}.")
    entries = manifest.get("materials", [])
    materials = {material["name"]: material for material in entries}
    if materials.get("Glass", {}).get("alphaMode") != "BLEND":
        raise RuntimeError("Glass malzemesi saydam aktarılmadı.")
    for name in ("Glass", "Door_Front_Glass", "Door_Rear_Glass"):
        for primitive in manifest["meshes"][named[name]["mesh"]]["primitives"]:
            if "COLOR_0" not in primitive["attributes"] or entries[primitive["material"]]["name"] != "Glass":
                raise RuntimeError(f"{name} su izleri ve cam malzemesiyle aktarılmadı.")
    if "KHR_materials_unlit" not in materials.get("Kabin", {}).get("extensions", {}):
        raise RuntimeError("Pişmiş kabin malzemesi unlit aktarılmadı.")
    if "baseColorTexture" not in materials["Kabin"].get("pbrMetallicRoughness", {}):
        raise RuntimeError("Pişmiş atlas kabin malzemesine bağlanmadı.")

    manifest["asset"].pop("generator", None)
    payload = json.dumps(manifest, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    payload += b" " * (-len(payload) % 4)
    tail = data[20 + length:]
    total = 20 + len(payload) + len(tail)
    path.write_bytes(struct.pack("<4sIII4s", b"glTF", 2, total, len(payload), b"JSON") + payload + tail)
    return sorted(named), triangles, total


def export(scene, scratch, image, size, objects, surfaces, doors):
    output = scratch / "dolmus-ic.glb"
    photo = scratch / "atlas.jpg"
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    select(objects)
    meshes = [obj.data for obj in objects if obj.type == "MESH"]
    for mesh in meshes:
        mesh.calc_loop_triangles()
    scene_count = sum(len(mesh.loop_triangles) for mesh in meshes)
    if scene_count >= TRI_LIMIT:
        raise RuntimeError(f"Sahne üçgen sınırını aştı: {scene_count}.")
    look, emission = unlit_bake(image)
    look.output(camera_only(look, emission))
    texture = next(node for node in look.tree.nodes if node.type == "TEX_IMAGE")
    for obj in surfaces:
        obj.data.materials.clear()
        obj.data.materials.append(look.material)
        obj.data.polygons.foreach_set("material_index", [0] * len(obj.data.polygons))

    for door_obj in doors:
        door_obj.rotation_euler.z = 0.0
    bpy.context.view_layer.update()
    for quality in (90, 77, 61, 45):
        scene.render.image_settings.quality = quality
        image.save_render(str(photo), scene=scene)
        clean_jpeg(photo)
        atlas = bpy.data.images.load(str(photo), check_existing=False)
        atlas.name = "Kabin Atlası"
        if tuple(atlas.size) != (size, size):
            raise RuntimeError(f"JPEG atlas çözünürlüğü geçersiz: {tuple(atlas.size)}.")
        texture.image = atlas
        result = bpy.ops.export_scene.gltf(
            filepath=str(output), export_format="GLB", export_image_format="JPEG",
            export_image_quality=quality, export_yup=True, use_selection=True,
            export_animations=False, export_cameras=False, export_lights=False,
            export_extras=True, export_vertex_color="MATERIAL",
        )
        if "FINISHED" not in result:
            raise RuntimeError("GLB dışa aktarımı tamamlanmadı.")
        report = verify_glb(output, scene_count, size)
        if report[2] < SIZE_LIMIT:
            break
        texture.image = image
        bpy.data.images.remove(atlas)
    else:
        raise RuntimeError(f"GLB boyut sınırını aştı: {report[2]:,} bayt.")

    for obj, angle in zip(doors, (1.52, -1.52)):
        obj.rotation_euler.z = angle
    bpy.context.view_layer.update()
    return report


def main():
    start = time.perf_counter()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--kalite", choices=("hizli", "son"), required=True)
    parser.add_argument("--gpu", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    size, samples = (512, 16) if args.kalite == "hizli" else (2048, 192)
    if bpy.app.version < (5, 2, 0):
        raise RuntimeError("Betik Blender 5.2 veya üstünü gerektirir.")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    configure_scene(scene, samples, args.gpu)
    print(f"Kabin hazırlanıyor ({size}×{size}, {samples} örnek).", flush=True)
    materials = make_surfaces()
    materials["Glass"] = clear_glass()
    source, glass, doors, seats, driver_seat, markers = make_cabin(materials)
    lighting()
    exterior(materials)
    with tempfile.TemporaryDirectory(prefix=".dolmus-", dir=ROOT) as directory:
        scratch = Path(directory)
        print("Kabin ışığı atlasa pişiriliyor.", flush=True)
        image = unwrap_and_bake(source, glass, driver_seat, size)
        variants = sunk_seats(seats)
        surfaces = [*source, driver_seat, *variants]
        objects = [*surfaces, *glass, *markers]
        report = export(scene, scratch, image, size, objects, surfaces, doors)
        print("Açık kapı ve dikiz aynası önizlemeleri oluşturuluyor.", flush=True)
        preview(scene, scratch, markers[:2], driver_seat)
        preview_dir = ROOT / "onizleme"
        preview_dir.mkdir(exist_ok=True)
        for name in ("sofor.png", "ayna.png"):
            (scratch / name).replace(preview_dir / name)
        (scratch / "dolmus-ic.glb").replace(ROOT / "dolmus-ic.glb")

    names, triangles, byte_count = report
    print("Düğümler: " + ", ".join(names))
    print(f"Üçgen: {triangles:,} | GLB: {byte_count:,} bayt | Süre: {time.perf_counter() - start:.1f} sn",
          flush=True)


if __name__ == "__main__":
    try:
        main()
    except (Exception, SystemExit) as error:
        if isinstance(error, SystemExit) and not error.code:
            raise
        if not isinstance(error, SystemExit):
            traceback.print_exc()
        sys.stdout.flush()
        sys.stderr.flush()
        # --python-exit-code verilmediğinde de süreç başarısızlık kodu döndürür.
        os._exit(1)
