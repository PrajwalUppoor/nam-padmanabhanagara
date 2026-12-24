import bpy
from mathutils import Vector
from pathlib import Path

out=Path(bpy.data.filepath).parent
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.cycles.use_denoising=True
scene.render.resolution_x=1200
scene.render.resolution_y=1000
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Soft studio sky') if scene.world is None else scene.world
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.64,.72,.85,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.45
bpy.ops.object.camera_add(location=(27,-44,21))
camera=bpy.context.object
camera.rotation_euler=(Vector((0,-3,6))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.type='ORTHO';camera.data.ortho_scale=43;scene.camera=camera
bpy.ops.object.light_add(type='AREA',location=(5,-25,28))
light=bpy.context.object;light.data.energy=6500;light.data.shape='DISK';light.data.size=20
light.rotation_euler=(Vector((0,0,5))-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.mesh.primitive_plane_add(size=150)
ground=bpy.context.object;ground.location.z=-.02
mat=bpy.data.materials.new('Preview ground');mat.diffuse_color=(.2,.23,.25,1);ground.data.materials.append(mat)
scene.render.filepath=str(out/'brahmins-cafe-preview.png')
bpy.ops.render.render(write_still=True)
