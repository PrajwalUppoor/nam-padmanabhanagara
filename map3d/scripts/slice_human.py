import bpy
import bmesh
import os

filepath = r"e:\gtapadmanabhnagar\human.glb"
out_dir = r"e:\gtapadmanabhnagar\map3d\public\models\human_parts"
os.makedirs(out_dir, exist_ok=True)

parts = {
    "head": lambda v: v.co.z >= 0.28,
    "torso": lambda v: -0.05 <= v.co.z < 0.28 and abs(v.co.x) <= 0.12,
    "hips": lambda v: -0.15 <= v.co.z < -0.05 and abs(v.co.x) <= 0.12,
    "left_arm": lambda v: v.co.x > 0.10 and v.co.z < 0.28,
    "right_arm": lambda v: v.co.x < -0.10 and v.co.z < 0.28,
    "left_leg": lambda v: v.co.x > 0.0 and v.co.z < -0.15,
    "right_leg": lambda v: v.co.x <= 0.0 and v.co.z < -0.15,
}

for name, filter_fn in parts.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=filepath)
    obj = bpy.data.objects['geometry_0']
    
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    bm = bmesh.from_edit_mesh(obj.data)
    
    verts_to_delete = [v for v in bm.verts if not filter_fn(v)]
    bmesh.ops.delete(bm, geom=verts_to_delete, context='VERTS')
    bmesh.update_edit_mesh(obj.data)
    bpy.ops.object.mode_set(mode='OBJECT')
    
    # Calculate local center of mass/bounds to make pivot intuitive
    coords = [v.co for v in obj.data.vertices]
    if len(coords) == 0:
        print(f"Warning: {name} has 0 vertices!")
        continue
    
    avg_z = sum(c.z for c in coords) / len(coords)
    avg_x = sum(c.x for c in coords) / len(coords)
    avg_y = sum(c.y for c in coords) / len(coords)
    
    # Export GLB
    part_path = os.path.join(out_dir, f"{name}.glb")
    bpy.ops.export_scene.gltf(filepath=part_path, export_format='GLB')
    print(f"Exported {name}: {len(coords)} verts, center=({avg_x:.3f}, {avg_y:.3f}, {avg_z:.3f}) -> {part_path}")
