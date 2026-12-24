"""Background Blender validation; independent of the authoring scene."""
import bpy, sys, json, os, math
from mathutils import Vector
source, output = sys.argv[sys.argv.index('--')+1:]
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=source)
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
points=[o.matrix_world @ Vector(v) for o in meshes for v in o.bound_box]
if not points: raise RuntimeError('GLB contains no meshes')
lo=[min(p[i] for p in points) for i in range(3)]
hi=[max(p[i] for p in points) for i in range(3)]
triangles=0
for o in meshes:
    o.data.calc_loop_triangles()
    triangles+=len(o.data.loop_triangles)
missing=[i.name for i in bpy.data.images if i.source=='FILE' and not i.has_data]
report={'meshes':len(meshes),'triangles':triangles,'bytes':os.path.getsize(source),
        'size':[hi[0]-lo[0],hi[2]-lo[2],hi[1]-lo[1]],'ground':lo[2],
        'missingImages':missing,'finite':all(math.isfinite(v) for v in lo+hi)}
with open(output,'w',encoding='utf-8') as f: json.dump(report,f,indent=2)
