# Derived from the user's human.glb. Geometric weights are a first-pass rig, not scanned anatomy.
bpy.ops.import_scene.gltf(filepath="E:/gtapadmanabhnagar/map3d/public/models/characters/citizen-source.glb")
body = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
bpy.context.view_layer.objects.active = body
body.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
# Weld coincident import seams before generating weights; UVs remain per face corner.
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=.002)
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode='OBJECT')

arm = bpy.data.armatures.new('CitizenSkeleton')
rig = bpy.data.objects.new('CitizenRig',arm)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
body.select_set(False)
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
def bone(name,head,tail,parent=None):
    b=arm.edit_bones.new(name)
    b.head=head
    b.tail=tail
    if parent: b.parent=arm.edit_bones[parent]
bone('Hips',(0,0,.84),(0,0,1.02))
bone('Spine',(0,0,1.02),(0,0,1.44),'Hips')
bone('Head',(0,0,1.44),(0,0,1.73),'Spine')
for side,sign in [('L',1),('R',-1)]:
    bone('UpperArm.'+side,(sign*.19,0,1.39),(sign*.25,0,1.14),'Spine')
    bone('Forearm.'+side,(sign*.25,0,1.14),(sign*.27,-.015,.91),'UpperArm.'+side)
    bone('Thigh.'+side,(sign*.09,0,.89),(sign*.09,0,.48),'Hips')
    bone('Shin.'+side,(sign*.09,0,.48),(sign*.09,0,.10),'Thigh.'+side)
bpy.ops.object.mode_set(mode='OBJECT')
def bind(obj,garment=False):
    for b in arm.bones: obj.vertex_groups.new(name=b.name)
    for v in obj.data.vertices:
        z=v.co.z
        side='L' if v.co.x>=0 else 'R'
        if not garment and abs(v.co.x)>.19 and .79<z<1.43:
            upper='UpperArm.'+side
            lower='Forearm.'+side
            weight=max(0,min(1,(z-1.06)/.16))
        elif not garment and z<.90:
            upper='Thigh.'+side
            lower='Shin.'+side
            weight=max(0,min(1,(z-.40)/.16))
        elif z>1.48:
            upper='Head'; lower='Spine';weight=max(0,min(1,(z-1.48)/.10))
        else:
            upper='Spine';lower='Hips';weight=max(0,min(1,(z-.90)/.20))
        obj.vertex_groups[upper].add([v.index],weight,'REPLACE')
        obj.vertex_groups[lower].add([v.index],1-weight,'REPLACE')
    modifier=obj.modifiers.new('Citizen skin','ARMATURE')
    modifier.object=rig
    obj.parent=rig
# Bone heat weights avoid assigning crossed shoe vertices to the opposite leg.
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
body.name='Textured citizen body'
# Optional tailored sleeveless bandi, with arm openings, stand collar and front buttons.
if CLOTHING:
    vertices=[];faces=[]
    rings=[(.85,.25,.215),(.96,.25,.215),(1.17,.25,.205),(1.36,.25,.185),(1.44,.12,.17),(1.49,.115,.17)]
    count=40
    for z,rx,ry in rings:
        for i in range(count):
            angle=2*math.pi*i/count
            vertices.append((rx*math.sin(angle),ry*math.cos(angle),z))
    for j in range(len(rings)-1):
        for i in range(count):
            # Open sides under shoulders rather than covering the bare arms.
            if j==2 and (7<=i<=12 or 27<=i<=32): continue
            a=j*count+i;b=j*count+(i+1)%count
            faces.append((a,b,b+count,a+count))
    mesh=bpy.data.meshes.new('Bandi tailored surface')
    mesh.from_pydata(vertices,[],faces);mesh.update()
    vest=bpy.data.objects.new('Nehru bandi',mesh);bpy.context.collection.objects.link(vest)
    fabric=bpy.data.materials.new('Matte woven bandi');fabric.diffuse_color=COLOR;fabric.use_nodes=True
    fabric.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=COLOR
    fabric.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.88
    vest.data.materials.append(fabric)
    for face in mesh.polygons: face.use_smooth=True
    solid=vest.modifiers.new('Fabric thickness','SOLIDIFY');solid.thickness=.004
    bpy.context.view_layer.objects.active=vest;rig.select_set(False);vest.select_set(True)
    bpy.ops.object.modifier_apply(modifier=solid.name)
    bind(vest,True)
    metal=bpy.data.materials.new('Bandi buttons');metal.diffuse_color=(.34,.24,.10,1);metal.use_nodes=True
    bsdf=metal.node_tree.nodes.get('Principled BSDF');bsdf.inputs['Base Color'].default_value=(.34,.24,.10,1);bsdf.inputs['Metallic'].default_value=.6;bsdf.inputs['Roughness'].default_value=.4
    for z in [1.03,1.12,1.21,1.30,1.39]:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10,ring_count=6,radius=.009,location=(0,-.216,z))
        button=bpy.context.object;button.name='Bandi button';button.scale=(1,.4,1)
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
        button.data.materials.append(metal);bind(button,True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
