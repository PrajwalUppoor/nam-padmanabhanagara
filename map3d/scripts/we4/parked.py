"""Light parked vehicles with baked colours: car, auto, scooter. White paint takes a tint in the game.
Usage: blender --factory-startup --offline-mode -b -P parked.py -- public_folder out.glb [preview.png]"""
import bpy, sys, math
import numpy as np
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]; PUB, OUT = args[0], args[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
VC = bpy.data.materials.new("parked"); VC.use_nodes = True; nt = VC.node_tree; bsdf = nt.nodes["Principled BSDF"]; bsdf.inputs["Roughness"].default_value = .38
vc = nt.nodes.new("ShaderNodeVertexColor"); vc.layer_name = "Color"; nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
def colour(o, fn):
    """fn(face, loop index) gives a linear colour; written per corner."""
    me = o.data; layer = me.color_attributes.new("Color", "FLOAT_COLOR", "CORNER"); buf = np.ones(len(me.loops) * 4, dtype=np.float32)
    for p in me.polygons:
        for l in p.loop_indices: buf[l * 4:l * 4 + 3] = fn(p, l)
    layer.data.foreach_set("color", buf); me.materials.clear(); me.materials.append(VC)
    for p in me.polygons: p.material_index = 0
def join(obs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def thin(o, faces):
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > faces: m = o.modifiers.new("d", "DECIMATE"); m.ratio = faces / n; bpy.ops.object.modifier_apply(modifier="d")
def settle(o, length, name):
    P = np.array([v.co[:] for v in o.data.vertices]); lo, hi = P.min(0), P.max(0); k = length / (hi[1] - lo[1]); mid = (lo + hi) / 2
    for v in o.data.vertices: v.co = ((v.co.x - mid[0]) * k, (v.co.y - mid[1]) * k, (v.co.z - lo[2]) * k)
    o.name = o.data.name = name
    for p in o.data.polygons: p.use_smooth = True
    bpy.ops.object.shade_smooth_by_angle(angle=.7) if hasattr(bpy.ops.object, "shade_smooth_by_angle") else None
def load(file, faces, length, name, drop=(), special={}):
    before = set(bpy.data.objects); mats = set(bpy.data.materials); bpy.ops.import_scene.gltf(filepath=f"{PUB}/{file}.glb"); new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        if o.parent is None: pass
    ms = [o for o in new if o.type == "MESH"]; keep = []
    bpy.context.view_layer.update()
    for o in ms:
        w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w; o.data = o.data.copy()
        if o.material_slots and all(any(s.material and s.material.name.startswith(d) for d in drop) for s in o.material_slots): bpy.data.objects.remove(o); continue
        keep.append(o)
    o = join(keep); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.remove_doubles(threshold=.0004); bpy.ops.object.mode_set(mode="OBJECT"); thin(o, faces)
    info = []
    for s in o.material_slots:
        m = s.material; b = m.node_tree.nodes.get("Principled BSDF"); img = next((l.from_node for l in m.node_tree.links if l.to_node == b and l.to_socket.name == "Base Color" and l.from_node.type == "TEX_IMAGE"), None) or next((n for n in m.node_tree.nodes if n.type == "TEX_IMAGE" and n.image and l), None)
        base = np.array(b.inputs["Base Color"].default_value[:3]) if b else np.ones(3); px = None
        if img and img.image: im = img.image; w, h = im.size; a = np.empty(w * h * im.channels, np.float32); im.pixels.foreach_get(a); px = a.reshape(h, w, im.channels)[..., :3]; px = np.where(px <= .04045, px / 12.92, ((px + .055) / 1.055) ** 2.4); base = np.ones(3)
        info.append((next((c for k, c in special.items() if m.name.startswith(k)), None), base, px))
    uv = o.data.uv_layers.active.data if o.data.uv_layers.active else None
    def at(p, l):
        sp, base, px = info[p.material_index]
        if sp is not None: return sp
        if px is None or uv is None: return base
        # A little inside the face, so neighbours in the picture do not bleed in.
        c = sum((uv[q].uv for q in p.loop_indices), Vector((0, 0))) / len(p.loop_indices); u = uv[l].uv * .7 + c * .3; h, w = px.shape[:2]; y, x = int((u.y % 1) * h) % h, int((u.x % 1) * w) % w
        return px[max(0, y - 2):y + 3, max(0, x - 2):x + 3].mean((0, 1))
    colour(o, at); settle(o, length, name)
    for q in [q for q in bpy.data.objects if q not in before and q != o]: bpy.data.objects.remove(q)
    return o
car = load("wagonr", 8500, 3.65, "car", ("interior", "Basic_Glass_x"), {"Basic_Glass": (.012, .016, .02), "Car_Paint": (.82, .82, .82), "boot_ok.6": (.82, .82, .82), "headlights": (.6, .62, .65), "taillights": (.35, .01, .01), "chassis_ok.2": (.02, .02, .02)})
auto = load("auto", 7500, 2.7, "auto")
# ---- scooter: rounded parts melted together, facing -Y
P, K, G, R = (.82, .82, .82), (.022, .022, .025), (.45, .46, .48), (.4, .012, .01)
def ball(at, r, rot=(0, 0, 0)): bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, location=at, rotation=rot); o = bpy.context.object; o.scale = r; return o
def tube(a, b, r, n=12):
    a, b = Vector(a), Vector(b); bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=(b - a).length, location=(a + b) / 2); o = bpy.context.object; o.rotation_euler = (b - a).to_track_quat("Z", "Y").to_euler(); return o
def block(at, size, bevel, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=rot); o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); m = o.modifiers.new("b", "BEVEL"); m.width = bevel; m.segments = 4; bpy.ops.object.modifier_apply(modifier="b"); return o
parts = []
def add(obs, c, voxel=None, faces=None, smooth=8):
    o = join(obs)
    if voxel:
        m = o.modifiers.new("r", "REMESH"); m.mode = "VOXEL"; m.voxel_size = voxel; bpy.ops.object.modifier_apply(modifier="r"); s = o.modifiers.new("s", "SMOOTH"); s.factor = .5; s.iterations = smooth; bpy.ops.object.modifier_apply(modifier="s")
    if faces: thin(o, faces)
    colour(o, lambda p, l: c); parts.append(o)
add([ball((0, .5, .56), (.17, .4, .15)), ball((0, .72, .6), (.13, .26, .12)), ball((0, .3, .5), (.17, .22, .2)), ball((0, .52, .44), (.18, .3, .13))], P, .018, 620)          # body
add([block((0, -.36, .62), (.36, .07, .62), .034, (-.2, 0, 0)), ball((0, -.44, .52), (.12, .09, .22)), ball((0, -.3, .9), (.13, .08, .1))], P, .016, 520)                    # front shield
add([ball((0, -.62, .4), (.085, .2, .08), (.25, 0, 0)), ball((0, -.68, .36), (.08, .2, .1))], P, .015, 200)                                                               # mudguard
add([ball((0, -.31, 1.0), (.14, .1, .085)), ball((0, -.36, .99), (.1, .08, .08))], P, .015, 220)                                                                      # head
add([ball((0, .36, .74), (.15, .3, .055)), ball((0, .66, .77), (.13, .24, .06))], K, .016, 260)                                                                          # seat
add([block((0, -.05, .3), (.3, .56, .07), .03), block((0, .5, .3), (.2, .5, .16), .04)], K, None, 200)                                                                  # floor, engine
add([tube((-.33, -.27, 1.03), (.33, -.27, 1.03), .017, 8), tube((-.27, -.25, 1.04), (-.3, -.24, 1.2), .007, 6), tube((.27, -.25, 1.04), (.3, -.24, 1.2), .007, 6), ball((-.31, -.24, 1.23), (.055, .012, .038)), ball((.31, -.24, 1.23), (.055, .012, .038))], K, None, 260)
add([tube((-.17, .92, .68), (.17, .92, .68), .012, 6), tube((-.13, .5, .7), (-.17, .92, .68), .012, 6), tube((.13, .5, .7), (.17, .92, .68), .012, 6), tube((.16, .3, .27), (.17, .95, .33), .045, 10), tube((0, -.5, .52), (0, -.66, .24), .02, 6)], G, None, 220)  # rail, silencer, fork
add([ball((0, -.415, 1.0), (.07, .03, .05))], (.75, .78, .8), None, 70); add([ball((0, .955, .6), (.075, .025, .04))], R, None, 60); add([block((0, .97, .47), (.17, .012, .11), .004)], (.7, .7, .68), None, 40)
for y in (-.68, .66):
    bpy.ops.mesh.primitive_torus_add(major_radius=.19, minor_radius=.052, major_segments=22, minor_segments=8, location=(0, y, .242), rotation=(0, math.pi / 2, 0)); add([bpy.context.object], K); add([tube((-.035, y, .242), (.035, y, .242), .145, 16)], G)
scooter = join(parts); scooter.data.materials.clear(); scooter.data.materials.append(VC); settle(scooter, 1.78, "scooter")
for o in (car, auto, scooter): print("##", o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), [round(v, 2) for v in o.dimensions])
bpy.ops.object.select_all(action="SELECT"); bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_vertex_color="MATERIAL", export_yup=True)
if len(args) > 2:
    for o, x in ((car, -2.6), (auto, 0), (scooter, 1.9)): o.location.x = x; o.rotation_euler.z = -.7
    bpy.ops.mesh.primitive_plane_add(size=40); s = bpy.data.lights.new("s", "SUN"); s.energy = 4; q = bpy.data.objects.new("s", s); q.rotation_euler = (.8, .2, -.5); bpy.context.collection.objects.link(q)
    w = bpy.data.worlds.new("w"); w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.6, .7, .85, 1); bpy.context.scene.world = w
    c = bpy.data.cameras.new("c"); c.lens = 50; q = bpy.data.objects.new("c", c); q.location = (0, -9, 2.6); q.rotation_euler = (1.36, 0, 0); bpy.context.collection.objects.link(q); sc = bpy.context.scene; sc.camera = q; sc.render.engine = "BLENDER_EEVEE"; sc.render.resolution_x, sc.render.resolution_y = 1400, 620; sc.render.filepath = args[2]; bpy.ops.render.render(write_still=True)
