"""A clay Ganesha for the festival homes and the pandal. Usage: blender --factory-startup --offline-mode -b -P ganesha.py -- out.glb [preview.png]"""
import bpy, sys, math
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete()
def mat(name, rgb, rough=.55, metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal; return m
SKIN, GOLD, CLOTH, SASH, WHITE, DARK, RED = mat("skin", (.80, .36, .22)), mat("gold", (.83, .50, .10), .3, .75), mat("cloth", (.90, .50, .05), .7), mat("sash", (.50, .02, .05), .7), mat("ivory", (.92, .87, .75), .4), mat("dark", (.03, .015, .01), .25), mat("kumkum", (.65, .02, .02), .6)
def ball(at, r, rot=(0, 0, 0), seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=at, rotation=rot); o = bpy.context.object; o.scale = r if isinstance(r, tuple) else (r, r, r); return o
def limb(pts, rs, n=9):
    """Overlapping balls along a smooth curve."""
    P = [Vector(p) for p in pts]; out = []; k = len(P) - 1
    for i in range(k * n + 1):
        t = i / n; j = min(int(t), k - 1); f = t - j; a, b, c, d = P[max(j - 1, 0)], P[j], P[j + 1], P[min(j + 2, k)]
        q = .5 * ((2 * b) + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3); out.append(ball(q, rs[j] + (rs[j + 1] - rs[j]) * f, seg=14))
    return out
def ring(at, R, r, rot=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=36, minor_segments=8, location=at, rotation=rot); o = bpy.context.object; o.scale = scale; return o
def cone(at, r1, r2, h, rot=(0, 0, 0), n=28):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r1, radius2=r2, depth=h, location=at, rotation=rot); return bpy.context.object
def finish(parts, m, voxel=None, faces=None):
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if voxel:
        q = o.modifiers.new("r", "REMESH"); q.mode = "VOXEL"; q.voxel_size = voxel; bpy.ops.object.modifier_apply(modifier="r")
        s = o.modifiers.new("s", "SMOOTH"); s.factor = .5; s.iterations = 5; bpy.ops.object.modifier_apply(modifier="s")
    if faces and len(o.data.polygons) * 2 > faces:
        d = o.modifiers.new("d", "DECIMATE"); d.ratio = faces / (len(o.data.polygons) * 2); bpy.ops.object.modifier_apply(modifier="d")
    bpy.ops.object.shade_smooth(); o.data.materials.clear(); o.data.materials.append(m); return o

# Body: round belly, broad chest, elephant head with a curling trunk.
s = [ball((0, .0, .37), (.205, .18, .19)), ball((0, .02, .55), (.175, .125, .13)), ball((0, -.02, .775), (.128, .125, .13)), ball((.05, -.075, .84), .062), ball((-.05, -.075, .84), .062), ball((.075, -.10, .735), .052), ball((-.075, -.10, .735), .052), ball((0, .02, .65), .09)]
s += limb([(0, -.12, .755), (0, -.195, .69), (.005, -.225, .60), (.03, -.225, .515), (.085, -.235, .465), (.125, -.24, .50)], [.066, .056, .048, .041, .034, .027])
for x in (1, -1):
    s += [ball((x * .195, .015, .775), (.105, .022, .125), (.1, x * .25, x * -.38)), ball((x * .235, .012, .72), (.07, .02, .085), (.1, 0, x * -.38))]
    s += limb([(x * .15, .02, .60), (x * .26, .05, .57), (x * .335, .0, .66), (x * .325, -.03, .77)], [.058, .05, .04, .032])
    s += [ball((x * .325, -.035, .80), (.032, .028, .036))]
s += limb([(.16, 0, .58), (.26, -.05, .47), (.265, -.15, .50), (.25, -.185, .565)], [.06, .054, .042, .034]) + [ball((.25, -.195, .61), (.038, .018, .052))] + [ball((.25 + (i - 1.5) * .018, -.197, .665), (.0095, .010, .030)) for i in range(4)]
s += limb([(-.16, 0, .58), (-.265, -.05, .47), (-.235, -.15, .42), (-.15, -.225, .405)], [.06, .054, .042, .034]) + [ball((-.14, -.235, .40), (.046, .042, .018))]
s += [ball((-.17, -.235, .135), (.085, .05, .035), (0, 0, -.2)), ball((.17, -.235, .135), (.085, .05, .035), (0, 0, .2))]
finish(s, SKIN, .0085, 15000)
# Folded legs in a silk dhoti.
c = [ball((0, .02, .22), (.215, .18, .11))]
for x in (1, -1): c += limb([(x * .10, 0, .20), (x * .27, -.075, .18), (x * .31, -.15, .155), (x * .20, -.21, .145), (x * .06, -.225, .135)], [.10, .088, .075, .06, .045])
finish(c, CLOTH, .012, 4500)
finish(limb([(-.165, .02, .66), (-.10, -.115, .60), (.03, -.185, .46), (.155, -.135, .33), (.20, .02, .27)], [.017] * 5, 7) + [ball((0, -.285, .115), (.05, .015, .07))], SASH, .008, 1500)
g = [cone((0, .0, .92), .115, .105, .05), ring((0, 0, .90), .118, .014), ring((0, 0, .95), .108, .011), cone((0, 0, 1.0), .098, .066, .09), ring((0, 0, 1.045), .070, .010), cone((0, 0, 1.085), .058, .03, .07), ball((0, 0, 1.135), .026), cone((0, 0, 1.172), .013, .002, .04), ball((0, -.115, .945), (.028, .014, .04))]
g += [ball((math.sin(a) * .118, -math.cos(a) * .118, .925), .012, seg=8) for a in [i * math.pi / 9 for i in range(18)]]
g += [ring((0, -.03, .60), .125, .011, (.42, 0, 0), (1, .92, 1)), ring((0, -.055, .565), .148, .009, (.62, 0, 0), (1, .95, 1)), ball((0, -.19, .485), (.026, .012, .03)), ring((0, 0, .285), .205, .012, (0, 0, 0), (1, .9, 1))]
for x in (1, -1): g += [ring((x * .325, -.022, .735), .038, .008), ring((x * .262, -.02, .52), .058, .009, (.5, x * .7, 0)), ball((x * .238, -.018, .672), .017, seg=10)]
g += [ring((.262, -.165, .528), .041, .008, (.7, 0, 0)), ring((-.21, -.185, .413), .042, .008, (1.2, 0, .9))]
g += [cone((.325, -.05, .90), .008, .008, .20), ball((.352, -.05, .965), (.036, .007, .042)), ring((-.325, -.045, .875), .042, .008, (1.57, 0, 0))]
g += [cone((-.14, -.24, .435), .036, .004, .06), ball((-.14, -.24, .418), .032)]
# Lotus seat and the arch behind.
g += [cone((0, -.03, .025), .40, .40, .05, n=48), cone((0, -.03, .085), .33, .37, .03, n=48)]
g += [ball((math.sin(a) * .355, -.03 - math.cos(a) * .355, .078), (.052, .026, .038), (.35, 0, a), 12) for a in [i * math.pi / 11 for i in range(22)]]
for x in (1, -1): g += [cone((x * .43, .19, .42), .02, .02, .78), ball((x * .43, .19, .82), .034), ball((x * .43, .19, .05), (.05, .05, .05))]
arch = [(math.cos(a) * .43, .19, .82 + math.sin(a) * .47) for a in [i * math.pi / 26 for i in range(27)]]
g += [ball(p, .020, seg=10) for p in arch] + [ball((p[0] * 1.10, .19, .82 + (p[2] - .82) * 1.10), (.026, .012, .034), (0, math.atan2(p[0], p[2] - .82), 0), 10) for p in arch[1::2]] + [ball((0, .185, 1.335), (.06, .03, .07))]
g += limb(arch[::2], [.013] * 14, 6) + [ball((x * .43, .19, .02), (.06, .06, .03)) for x in (1, -1)]
finish(g, GOLD, None, 13000)
finish([cone((x * .078, -.175, .675), .016, .005, l, (2.1, 0, x * .35), 12) for x, l in ((1, .085), (-1, .045))] + [ball((x * .062, -.128, .795), (.021, .010, .013), (0, 0, x * .35), 12) for x in (1, -1)], WHITE)
finish([ball((x * .063, -.1365, .7925), (.0105, .004, .0095), (0, 0, x * .35), 10) for x in (1, -1)], DARK)
finish([ball((0, -.142, .835), (.007, .004, .024), seg=10)] + [cone((.02, -.225, .612), .001, .001, .001)] + limb([(.10, .03, .11), (.23, -.30, .10)], [.001, .001], 1), RED)
finish([ball((x * .062, -.1265, .8065), (.0245, .0135, .0095), (.25, 0, x * .35), 14) for x in (1, -1)] + [ball((x * .062, -.1255, .7825), (.0225, .011, .006), (0, 0, x * .35), 12) for x in (1, -1)], SKIN)
# The mouse who carries him, with a sweet.
finish([ball((.30, -.34, .085), (.045, .065, .042)), ball((.30, -.405, .10), (.027, .035, .026)), ball((.322, -.39, .127), (.017, .006, .019)), ball((.278, -.39, .127), (.017, .006, .019))] + limb([(.30, -.28, .07), (.34, -.23, .06), (.31, -.17, .062)], [.008, .006, .004], 5), mat("mouse", (.20, .13, .10), .8), .006, 900)
bpy.ops.export_scene.gltf(filepath=args[0], export_format="GLB", export_apply=True)
print("TRIS", sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons))
if len(args) > 1:
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.render.resolution_x, sc.render.resolution_y = 640, 800
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.55, .45, .4, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .5
    bpy.ops.object.light_add(type="AREA", location=(-1.5, -2.2, 2.4), rotation=(.75, 0, -.6)); bpy.context.object.data.energy = 70; bpy.context.object.data.size = 1.2
    bpy.ops.object.camera_add(location=(.5, -3.1, .85), rotation=(1.53, 0, .16)); bpy.context.object.data.lens = 62; sc.camera = bpy.context.object
    sc.render.filepath = args[1]; bpy.ops.render.render(write_still=True)
