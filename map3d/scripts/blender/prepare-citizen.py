bpy.ops.import_scene.gltf(filepath="E:/gtapadmanabhnagar/map3d/public/human.glb")
for obj in list(bpy.context.scene.objects):
    if obj.type != 'MESH':
        continue
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    lo = [min(v.co[i] for v in obj.data.vertices) for i in range(3)]
    hi = [max(v.co[i] for v in obj.data.vertices) for i in range(3)]
    factor = 1.78 / (hi[2]-lo[2])
    for v in obj.data.vertices:
        v.co.x = (v.co.x-(lo[0]+hi[0])/2)*factor
        v.co.y = (v.co.y-(lo[1]+hi[1])/2)*factor
        v.co.z = (v.co.z-lo[2])*factor
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    obj.name = 'Supplied textured citizen'
    for mat in obj.data.materials:
        if mat.use_nodes:
            bsdf = mat.node_tree.nodes.get('Principled BSDF')
            if bsdf:
                bsdf.inputs['Roughness'].default_value = 0.72
                bsdf.inputs['Metallic'].default_value = 0
bpy.ops.wm.save_as_mainfile(filepath="E:/gtapadmanabhnagar/map3d/scripts/blender/citizen-source.blend")
