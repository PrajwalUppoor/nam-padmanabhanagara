"""Paints the title picture: Tata Promont on the Hanumagiri ridge at sunset, seen from the Banagiri park side.
Every shape is made here from scratch. Run it with BLENDER_USER_RESOURCES pointing at an empty folder, so it never touches your own Blender set-up:
blender --factory-startup --offline-mode -b -P cover.py -- <out.png> <width> <samples>"""
import bpy, math, random, sys, os
if not os.environ.get("BLENDER_USER_RESOURCES"): sys.exit("Set BLENDER_USER_RESOURCES to an empty folder first.")
from mathutils import Vector, noise
out, W, S = sys.argv[sys.argv.index("--")+1:][:3]; W = int(W); S = int(S); R = random.Random(560070)
HERE = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.join(HERE, "..", "..", "public")
[bpy.data.objects.remove(o) for o in list(bpy.data.objects)]; sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.samples = S; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5; sc.cycles.transparent_max_bounces = 10
p = bpy.context.preferences.addons["cycles"].preferences
for kind in ("OPTIX", "CUDA"):
    try: p.compute_device_type = kind; p.get_devices(); [setattr(d, "use", d.type == kind) for d in p.devices]; sc.cycles.device = "GPU"; break
    except Exception as e: print(kind, e)
sc.render.resolution_x = W; sc.render.resolution_y = W * 9 // 16; sc.render.filepath = os.path.abspath(out); sc.render.image_settings.file_format = "PNG"
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"; sc.view_settings.exposure = -0.35
SUN_AZ, SUN_EL = math.radians(-2.2), math.radians(9.2)     # left of the towers, just above the ridge
SUN = Vector((math.sin(SUN_AZ) * math.cos(SUN_EL), math.cos(SUN_AZ) * math.cos(SUN_EL), math.sin(SUN_EL)))

def nodes(tree):
    n, l = tree.nodes, tree.links
    def add(t, **kw):
        q = n.new(t)
        for k, v in kw.items():
            if k.startswith("in_"): q.inputs[int(k[3:])].default_value = v
            else: setattr(q, k, v)
        return q
    return add, l.new
def ramp(add, stops, mode="EASE"):
    q = add("ShaderNodeValToRGB"); e = q.color_ramp.elements; q.color_ramp.interpolation = mode
    while len(e) < len(stops): e.new(0.5)
    for i, (at, c) in enumerate(stops): e[i].position = at; e[i].color = (*c, 1)
    return q
HAZE = (0.95, 0.40, 0.20)
def material(name, build, haze=1.0):
    """Every surface fades into warm evening air with distance."""
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear(); add, link = nodes(m.node_tree)
    b = add("ShaderNodeBsdfPrincipled"); build(add, link, b); o = add("ShaderNodeOutputMaterial")
    cam = add("ShaderNodeCameraData"); r = add("ShaderNodeMapRange", in_1=120, in_2=1500, in_3=0, in_4=0.36 * haze); link(cam.outputs["View Distance"], r.inputs[0])
    e = add("ShaderNodeEmission", in_0=(*HAZE, 1), in_1=0.55); mix = add("ShaderNodeMixShader"); link(r.outputs[0], mix.inputs[0]); link(b.outputs[0], mix.inputs[1]); link(e.outputs[0], mix.inputs[2]); link(mix.outputs[0], o.inputs[0]); return m
def plain(name, col, rough=0.8, **kw):
    def f(add, link, b): b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough
    return material(name, f, **kw)
def mesh(name, v, f, mat, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update(); ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    for q in (mat if isinstance(mat, list) else [mat]): me.materials.append(q)
    if smooth: me.shade_smooth()
    return ob

# --- Sky
w = bpy.data.worlds.new("sky"); sc.world = w; w.use_nodes = True; w.node_tree.nodes.clear(); add, link = nodes(w.node_tree)
tc = add("ShaderNodeTexCoord"); sep = add("ShaderNodeSeparateXYZ"); link(tc.outputs["Generated"], sep.inputs[0])
base = ramp(add, [(0, (0.75, 0.22, 0.08)), (0.05, (1.0, 0.33, 0.08)), (0.14, (0.85, 0.19, 0.10)), (0.25, (0.36, 0.085, 0.17)), (0.40, (0.10, 0.05, 0.17)), (1, (0.025, 0.03, 0.10))]); link(sep.outputs[2], base.inputs[0])
dot = add("ShaderNodeVectorMath", operation="DOT_PRODUCT"); dot.inputs[1].default_value = SUN; link(tc.outputs["Generated"], dot.inputs[0])
glow = add("ShaderNodeMath", operation="POWER"); cl = add("ShaderNodeClamp"); link(dot.outputs["Value"], cl.inputs[0]); link(cl.outputs[0], glow.inputs[0]); glow.inputs[1].default_value = 90
wide = add("ShaderNodeMath", operation="POWER"); link(cl.outputs[0], wide.inputs[0]); wide.inputs[1].default_value = 7
disc = add("ShaderNodeMapRange", in_1=math.cos(math.radians(1.05)), in_2=math.cos(math.radians(0.95)), in_3=0, in_4=1); link(dot.outputs["Value"], disc.inputs[0])
# flat cloud layer: direction divided by height, stretched sideways
hz = add("ShaderNodeMath", operation="ADD", in_1=0.09); link(sep.outputs[2], hz.inputs[0]); cx = add("ShaderNodeMath", operation="DIVIDE"); cy = add("ShaderNodeMath", operation="DIVIDE")
link(sep.outputs[0], cx.inputs[0]); link(hz.outputs[0], cx.inputs[1]); link(sep.outputs[1], cy.inputs[0]); link(hz.outputs[0], cy.inputs[1]); comb = add("ShaderNodeCombineXYZ"); link(cx.outputs[0], comb.inputs[0]); link(cy.outputs[0], comb.inputs[1])
mp = add("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.42, 0.95, 1); mp.inputs["Location"].default_value = (3.1, 1.7, 0); link(comb.outputs[0], mp.inputs[0])
nz = add("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 1.15; nz.inputs["Detail"].default_value = 9; nz.inputs["Roughness"].default_value = 0.58; nz.inputs["Distortion"].default_value = 0.5; link(mp.outputs[0], nz.inputs["Vector"])
cov = ramp(add, [(0.47, (0, 0, 0)), (0.66, (1, 1, 1))]); link(nz.outputs[0], cov.inputs[0]); core = ramp(add, [(0.55, (0, 0, 0)), (0.74, (1, 1, 1))]); link(nz.outputs[0], core.inputs[0])
near = add("ShaderNodeMix", data_type="RGBA"); near.inputs[6].default_value = (0.62, 0.17, 0.17, 1); near.inputs[7].default_value = (2.6, 0.62, 0.13, 1); link(wide.outputs[0], near.inputs[0])
shade = add("ShaderNodeMix", data_type="RGBA"); shade.inputs[7].default_value = (0.20, 0.075, 0.13, 1); link(core.outputs[0], shade.inputs[0]); link(near.outputs[2], shade.inputs[6])
g1 = add("ShaderNodeMix", data_type="RGBA", blend_type="ADD"); g1.inputs[0].default_value = 1; link(base.outputs[0], g1.inputs[6]); sg = add("ShaderNodeVectorMath", operation="SCALE"); sg.inputs[0].default_value = (2.6, 1.15, 0.28); link(glow.outputs[0], sg.inputs["Scale"]); link(sg.outputs[0], g1.inputs[7])
sky = add("ShaderNodeMix", data_type="RGBA"); fac = add("ShaderNodeMath", operation="MULTIPLY", in_1=0.88); link(cov.outputs[0], fac.inputs[0]); link(fac.outputs[0], sky.inputs[0]); link(g1.outputs[2], sky.inputs[6]); link(shade.outputs[2], sky.inputs[7])
fin = add("ShaderNodeMix", data_type="RGBA"); fin.inputs[7].default_value = (14, 7.5, 2.6, 1); link(disc.outputs[0], fin.inputs[0]); link(sky.outputs[2], fin.inputs[6]); bg = add("ShaderNodeBackground", in_1=0.95); link(fin.outputs[2], bg.inputs[0]); link(bg.outputs[0], add("ShaderNodeOutputWorld").inputs[0])
s = bpy.data.lights.new("sun", "SUN"); s.energy = 3.4; s.angle = math.radians(1.2); s.color = (1, 0.50, 0.22); so = bpy.data.objects.new("sun", s); so.rotation_mode = "QUATERNION"; so.rotation_quaternion = SUN.to_track_quat("Z", "Y"); sc.collection.objects.link(so)

# --- Hill, ridge and valley
def smooth(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def land(x, y):
    ridge = 58 + 26 * smooth(-330, 20, x) + 8 * math.exp(-((x + 40) / 90) ** 2) - 62 * smooth(-150, -620, x) if x < -150 else 58 + 26 * smooth(-330, 20, x) + 8 * math.exp(-((x + 40) / 90) ** 2)
    n = noise.fractal(Vector((x * .009, y * .009, 1.3)), 1, 2.1, 6) * 9
    z = ridge * smooth(330, 640, y) + n * smooth(250, 420, y) * (1 - 0.75 * smooth(600, 650, y) * smooth(20, 70, x)) + noise.noise(Vector((x * .03, y * .03, 0))) * 1.5
    if y < 60: z += (3.6 - z) * smooth(60, 26, y)
    return z
def rock(add, link, b):
    g = add("ShaderNodeNewGeometry"); a = add("ShaderNodeTexNoise"); a.inputs["Scale"].default_value = 0.035; a.inputs["Detail"].default_value = 10; a.inputs["Roughness"].default_value = 0.68; link(g.outputs["Position"], a.inputs["Vector"])
    c = ramp(add, [(0.38, (0.035, 0.055, 0.018)), (0.5, (0.09, 0.085, 0.03)), (0.58, (0.24, 0.12, 0.065)), (0.72, (0.38, 0.22, 0.14))]); link(a.outputs[0], c.inputs[0]); link(c.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.95
    f = add("ShaderNodeTexNoise"); f.inputs["Scale"].default_value = 0.35; f.inputs["Detail"].default_value = 8; link(g.outputs["Position"], f.inputs["Vector"]); bu = add("ShaderNodeBump"); bu.inputs["Strength"].default_value = 0.7; bu.inputs["Distance"].default_value = 3; link(f.outputs[0], bu.inputs["Height"]); link(bu.outputs[0], b.inputs["Normal"])
NX, NY = 330, 230; xs = [-900 + 1800 * i / NX for i in range(NX + 1)]; ys = [-40 + 1000 * (j / NY) ** 1.35 for j in range(NY + 1)]
mesh("land", [(x, y, land(x, y)) for y in ys for x in xs], [(j * (NX + 1) + i, j * (NX + 1) + i + 1, (j + 1) * (NX + 1) + i + 1, (j + 1) * (NX + 1) + i) for j in range(NY) for i in range(NX)], material("rock", rock), True)

# --- Promont: four twin-drum towers, white balcony rings, dark flat crowns, one long deck
white = plain("balcony", (0.80, 0.76, 0.72), 0.55); dark = plain("crown", (0.05, 0.05, 0.06), 0.4); deck = plain("deck", (0.62, 0.58, 0.55), 0.7)
def glass(add, link, b):
    # A wall of rooms: some lit, most dark. Rooms are cells around the drum and up the floors.
    tcx = add("ShaderNodeUVMap"); wn = add("ShaderNodeTexWhiteNoise", noise_dimensions="3D"); fl = add("ShaderNodeVectorMath", operation="FLOOR"); link(tcx.outputs[0], fl.inputs[0]); ob = add("ShaderNodeObjectInfo"); ad = add("ShaderNodeVectorMath", operation="ADD"); link(fl.outputs[0], ad.inputs[0]); link(ob.outputs["Location"], ad.inputs[1]); link(ad.outputs[0], wn.inputs["Vector"])
    lit = add("ShaderNodeMath", operation="GREATER_THAN", in_1=0.70); link(wn.outputs["Value"], lit.inputs[0]); tone = ramp(add, [(0.7, (1, 0.50, 0.17)), (1, (1, 0.74, 0.42))]); link(wn.outputs["Value"], tone.inputs[0])
    b.inputs["Base Color"].default_value = (0.05, 0.05, 0.07, 1); b.inputs["Roughness"].default_value = 0.12; link(tone.outputs[0], b.inputs["Emission Color"]); k = add("ShaderNodeMath", operation="MULTIPLY", in_1=2.6); link(lit.outputs[0], k.inputs[0]); link(k.outputs[0], b.inputs["Emission Strength"])
glassm = material("rooms", glass)
FLOORS, FH = 25, 3.35
def drum(cx, cy, r, z0, z1, mat, seg=56, rooms=0, sx=1.0):
    v, f = [], []
    for k in range(seg): a = 2 * math.pi * k / seg; v += [(cx + r * sx * math.cos(a), cy + r * math.sin(a), z0), (cx + r * sx * math.cos(a), cy + r * math.sin(a), z1)]
    f = [(2 * k, (2 * k + 2) % (2 * seg), (2 * k + 3) % (2 * seg), 2 * k + 1) for k in range(seg)] + [tuple(2 * k + 1 for k in range(seg)), tuple(2 * k for k in reversed(range(seg)))]
    ob = mesh("drum", v, f, mat)
    if rooms:
        uv = ob.data.uv_layers.new().data
        for k in range(seg):
            for li, (u, vv) in zip(ob.data.polygons[k].loop_indices, [(k, 0), (k + 1, 0), (k + 1, 1), (k, 1)]): uv[li].uv = (u * rooms / seg + 1e-3, vv * (z1 - z0) / FH + 1e-3)
    return ob
TOP = 93
for i, (x, y) in enumerate([(98, 655), (188, 664), (283, 673), (384, 682)]):
    for dx, dy, r, lower in [(-7, 0, 14.5, 0), (13, 5, 12.5, 3)]:
        n = FLOORS - lower; drum(x + dx, y + dy, r - 2.2, TOP - 6, TOP + n * FH, glassm, rooms=17)
        for k in range(n + 1):
            z = TOP + k * FH; drum(x + dx, y + dy, r, z - 0.22, z + 0.22, white, 64); 
            if k < n and k % 1 == 0: drum(x + dx, y + dy, r - 0.1, z + 0.22, z + 1.15, white if (k + i) % 6 else dark, 64)
        for a in range(0, 360, 45): # fins break the rings into flats
            q = math.radians(a + 12); bpy.ops.mesh.primitive_cube_add(size=1, location=(x + dx + (r - 1) * math.cos(q), y + dy + (r - 1) * math.sin(q), TOP + n * FH / 2), rotation=(0, 0, q)); o = bpy.context.object; o.scale = (2.4, 0.45, n * FH); o.data.materials.append(white)
    drum(x - 7, y, 13.8, TOP + FLOORS * FH + 2.4, TOP + FLOORS * FH + 3.2, dark); drum(x - 7, y, 7, TOP + FLOORS * FH, TOP + FLOORS * FH + 2.5, dark)
def box(x, y, z, sx, sy, sz, mat, rot=0):
    c, s2 = math.cos(rot), math.sin(rot); v = [(x + c * a * sx / 2 - s2 * b * sy / 2, y + s2 * a * sx / 2 + c * b * sy / 2, z + h * sz) for h in (0, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return mesh("box", v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat)
for k in range(3): box(245, 640, TOP - 12 + k * 4.4, 400, 26, 0.9, deck, 0.03)
for k in range(66): box(48 + k * 6.05, 627.5 + k * 0.18, TOP - 12, 0.9, 0.9, 9.5, deck)
box(245, 646, TOP - 14, 396, 18, 14, dark, 0.03)

# --- Houses in the valley, painted as they are here, with lights coming on
PAINT = [(0.72, 0.42, 0.30), (0.30, 0.52, 0.42), (0.74, 0.68, 0.56), (0.62, 0.30, 0.26), (0.75, 0.62, 0.32), (0.38, 0.50, 0.66), (0.80, 0.77, 0.72), (0.66, 0.46, 0.52), (0.52, 0.48, 0.46)]
paints = [plain(f"paint{i}", c, 0.85) for i, c in enumerate(PAINT)]; tank = plain("tank", (0.02, 0.02, 0.025), 0.5); slab = plain("slab", (0.45, 0.42, 0.40), 0.9)
def lamp(name, col, k):
    def f(add, link, b): b.inputs["Base Color"].default_value = (0.02, 0.02, 0.02, 1); b.inputs["Emission Color"].default_value = (*col, 1); b.inputs["Emission Strength"].default_value = k; b.inputs["Roughness"].default_value = 0.2
    return material(name, f, haze=0.4)
warm, pale, off = lamp("warm", (1, 0.42, 0.11), 2.3), lamp("pale", (1, 0.72, 0.42), 1.9), lamp("off", (0.05, 0.05, 0.08), 0.1)
quads = {0: ([], []), 1: ([], []), 2: ([], []), 3: ([], [])}; spots = []
def house(x, y, sx, sy, floors, rot, m, z):
    h = floors * 3.1 + 0.6; box(x, y, z - 6, sx, sy, h + 6, m, rot); c, s2 = math.cos(rot), math.sin(rot)
    def at(a, b, zz): return (x + c * a - s2 * b, y + s2 * a + c * b, z + zz)
    for k in range(1, floors + 1): q = at(0, -0.35, k * 3.1 - 0.1); box(q[0], q[1], q[2], sx + 0.7, sy + 0.9, 0.2, slab, rot)
    n = max(2, int(sx / 2.9))
    for k in range(floors):
        for i in range(n):
            if R.random() < 0.12: continue
            a = (i + 0.5) / n * sx - sx / 2; hw, hh = 0.62, 0.68; kind = 0 if R.random() < 0.26 else 1 if R.random() < 0.1 else 2; v, f = quads[kind]; b0 = len(v); zz = k * 3.1 + 1.7
            v += [at(a - hw, -sy / 2 - 0.04, zz - hh), at(a + hw, -sy / 2 - 0.04, zz - hh), at(a + hw, -sy / 2 - 0.04, zz + hh), at(a - hw, -sy / 2 - 0.04, zz + hh)]; f.append((b0, b0 + 1, b0 + 2, b0 + 3))
            for o0, o1, u0, u1 in ((-.05, .05, -hh, hh), (-hw, hw, .18, .26), (-hw - .1, hw + .1, -hh - .12, -hh), (-hw - .1, hw + .1, hh, hh + .1)):
                v, f = quads[3]; b0 = len(v); v += [at(a + o0, -sy / 2 - .07, zz + u0), at(a + o1, -sy / 2 - .07, zz + u0), at(a + o1, -sy / 2 - .07, zz + u1), at(a + o0, -sy / 2 - .07, zz + u1)]; f.append((b0, b0 + 1, b0 + 2, b0 + 3))
            if k and i == 1 and floors > 2: q = at(a, -sy / 2 - .6, k * 3.1); box(q[0], q[1], q[2], 2.7, 1.1, .16, slab, rot); q = at(a, -sy / 2 - 1.1, k * 3.1 + .16); box(q[0], q[1], q[2], 2.7, .06, .85, tank, rot)
    for a, b, l, d in [(0, -sy / 2, sx, .15), (0, sy / 2, sx, .15), (-sx / 2, 0, .15, sy), (sx / 2, 0, .15, sy)]: q = at(a, b, h); box(q[0], q[1], q[2], l, d, 0.9, m, rot)
    q = at(sx * R.uniform(-.25, .25), sy * R.uniform(0, .3), h); box(q[0], q[1], q[2], 3, 3, 2.6, m, rot)
    if R.random() < 0.8: q = at(sx * R.uniform(-.3, .3), sy * .1, h); drum(q[0], q[1], 0.75, q[2] + 0.6, q[2] + 2.2, tank, 14)
for _ in range(1500):
    y = 88 + 330 * R.random() ** 0.8; x = R.uniform(-0.62, 0.72) * (y + 70)
    if any(abs(x - a) < 15 and abs(y - b) < 14 for a, b in spots) or (x < 0 and R.random() < 0.55): continue
    spots.append((x, y)); house(x, y, R.uniform(8, 13), R.uniform(8, 12), R.choice([2, 2, 3, 3, 3, 4]), R.uniform(-.16, .16) + 0.1, R.choice(paints), land(x, y))
for k, m in ((0, warm), (1, pale), (2, off), (3, slab)): mesh("windows", *quads[k], m)
print("houses", len(spots))

# --- Trees made of real leaves
def leafmat(name, col, haze=1):
    def f(add, link, b): b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = 0.6; b.inputs["Transmission Weight"].default_value = 0.0; b.inputs["Subsurface Weight"].default_value = 0.0
    return material(name, f, haze)
leaves = [leafmat("leafA", (0.10, 0.16, 0.04)), leafmat("leafB", (0.15, 0.17, 0.045)), leafmat("leafC", (0.07, 0.12, 0.04))]; barkm = plain("bark", (0.09, 0.06, 0.045), 0.95)
def tree(seed, count, leaf, R0=4.4, H=5):
    r = random.Random(seed); v, f, mi = [], [], []; blobs = [(Vector((r.gauss(0, 1) * R0 * .5, r.gauss(0, 1) * R0 * .5, H + r.uniform(0, R0 * .9))), r.uniform(.32, .55) * R0) for _ in range(11)]
    def limb(a, b, ra, rb):
        d = (b - a).normalized(); s0 = d.orthogonal().normalized(); t = d.cross(s0); b0 = len(v)
        for e, rr in ((a, ra), (b, rb)): v.extend([tuple(e + (s0 * math.cos(k * math.pi / 3) + t * math.sin(k * math.pi / 3)) * rr) for k in range(6)])
        for k in range(6): f.append((b0 + k, b0 + (k + 1) % 6, b0 + 6 + (k + 1) % 6, b0 + 6 + k)); mi.append(1)
    fork = Vector((r.uniform(-.4, .4), r.uniform(-.4, .4), H * .55)); limb(Vector((0, 0, -1)), fork, .32, .22)
    for c, _ in blobs[:8]: limb(fork, c, .13, .04)
    for _ in range(count):
        c, rad = r.choice(blobs); d = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, .8))).normalized(); q = c + d * rad * r.uniform(.72, 1.08); u = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized(); t = u.orthogonal().normalized() * leaf * r.uniform(.3, .5); u = u * leaf * r.uniform(.7, 1.2); b0 = len(v)
        v.extend([tuple(q - u), tuple(q + t), tuple(q + u), tuple(q - t)]); f.append((b0, b0 + 1, b0 + 2, b0 + 3)); mi.append(0)
    me = bpy.data.meshes.new("tree"); me.from_pydata(v, [], f); me.materials.append(leaves[seed % 3]); me.materials.append(barkm); me.polygons.foreach_set("material_index", mi); me.update(); return me
kinds = [tree(i, 5200, .26) for i in range(5)]
def plant(me, x, y, z, k): o = bpy.data.objects.new("tree", me); o.location = (x, y, z); o.scale = (k, k, k * R.uniform(.85, 1.15)); o.rotation_euler = (0, 0, R.uniform(0, 6.3)); sc.collection.objects.link(o)
n = 0
while n < 900:
    y = 55 + 560 * R.random(); x = R.uniform(-.75, .8) * (y + 80)
    if any(abs(x - a) < 9 and abs(y - b) < 9 for a, b in spots) or (y > 410 and noise.noise(Vector((x * .012, y * .012, 5))) < 0.02): continue
    plant(R.choice(kinds), x, y, land(x, y) - .4, R.uniform(.5, 1.0) * (0.5 if y > 430 else .8)); n += 1

bush = [tree(40 + i, 900, .5, 2.2, 1.1) for i in range(3)]; n = 0
while n < 2600:
    y = R.uniform(400, 640); x = R.uniform(-.7, .75) * (y + 60)
    if noise.noise(Vector((x * .014, y * .02, 9))) + .25 * noise.noise(Vector((x * .07, y * .07, 2))) < R.uniform(-.1, .35): continue
    plant(R.choice(bush), x, y, land(x, y) - .5, R.uniform(.5, 1.7)); n += 1

# --- Banagiri park edge: chequered path, low wall, purple lamp posts, friends watching the sun go down
def tiles(add, link, b):
    g = add("ShaderNodeNewGeometry"); c = add("ShaderNodeTexChecker"); c.inputs["Scale"].default_value = 1.7; c.inputs["Color1"].default_value = (0.46, 0.17, 0.16, 1); c.inputs["Color2"].default_value = (0.62, 0.42, 0.13, 1); link(g.outputs["Position"], c.inputs["Vector"]); link(c.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.42
G = 8.0; box(0, 6, G - .3, 90, 13, .3, material("path", tiles)); wallm = plain("wall", (0.55, 0.40, 0.30), .85); cop = plain("cop", (0.42, 0.12, 0.10), .7); purple = plain("post", (0.20, 0.07, 0.30), .35)
box(0, 12.6, G - 8, 90, .35, 8.62, wallm); box(0, 12.6, G + .62, 90, .55, .1, cop)
for x in (-1.95, 5.05): 
    drum(x, 11.4, .035, G, G + 2.35, purple, 20); drum(x, 11.4, .075, G, G + .4, purple, 20); bpy.ops.mesh.primitive_uv_sphere_add(radius=.115, location=(x, 11.4, G + 2.45), segments=32, ring_count=16); bpy.context.object.data.materials.append(lamp("bulb", (1, .62, .30), 5))
    L = bpy.data.lights.new("l", "POINT"); L.energy = 45; L.color = (1, .66, .36); L.shadow_soft_size = .115; o = bpy.data.objects.new("l", L); o.location = (x, 11.1, G + 2.4); sc.collection.objects.link(o)
def person(file, x, y, face, h, pose, shirt):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(PUB, "models", "characters", file)); new = [o for o in bpy.data.objects if o not in before]; arm = next(o for o in new if o.type == "ARMATURE"); bpy.context.view_layer.update()
    for name, (ax, deg) in pose.items():
        b = arm.pose.bones.get(name)
        if b:
            m = b.bone.matrix_local.to_3x3().inverted() @ Vector(ax); from mathutils import Quaternion; b.rotation_mode = "QUATERNION"; b.rotation_quaternion = Quaternion(m, math.radians(deg))
    bpy.context.view_layer.update(); ms = [o for o in new if o.type == "MESH" and o.find_armature()]; dg = bpy.context.evaluated_depsgraph_get(); pts = [o.matrix_world @ v.co for o in ms for v in o.evaluated_get(dg).data.vertices]; lo = min(q.z for q in pts); hi = max(q.z for q in pts); k = h / (hi - lo)
    e = bpy.data.objects.new("who", None); sc.collection.objects.link(e)
    for o in new:
        if o.parent is None: o.parent = e
    e.scale = (k,) * 3; e.rotation_euler = (0, 0, face); e.location = (x, y, G - lo * k); print("person", file, round(hi - lo, 2), [b.name for b in arm.pose.bones][:3])
person("citizen-rigged.glb", 0.55, 11.5, math.pi + .15, 1.78, {"UpperArm.L": ((0, 1, 0), 4)}, None); person("citizen-bandi-indigo.glb", 1.4, 11.6, math.pi - .1, 1.72, {}, None); person("citizen-bandi-maroon.glb", 2.5, 11.45, math.pi - .35, 1.75, {}, None)
near = [tree(20 + i, 15000, .13, 3.4, 5.2) for i in range(2)]; o = bpy.data.objects.new("near", near[0]); o.location = (-7.1, 8.6, G + .3); sc.collection.objects.link(o); o = bpy.data.objects.new("near", near[1]); o.location = (15.5, 14, G - 1.5); o.scale = (.9,) * 3; sc.collection.objects.link(o)

A = bpy.data.lights.new("fill", "AREA"); A.energy = 260; A.size = 9; A.color = (.62, .50, .95); o = bpy.data.objects.new("fill", A); o.location = (-3, 1, G + 7); o.rotation_euler = (Vector((1.4, 11.5, G + 1)) - o.location).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(o)
cam = bpy.data.cameras.new("cam"); cam.lens = 35; cam.clip_end = 5000; co = bpy.data.objects.new("cam", cam); co.location = (0, .4, G + 1.75); d = Vector((0.115, 1, 0.105)); co.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(co); sc.camera = co
bpy.ops.render.render(write_still=True)
