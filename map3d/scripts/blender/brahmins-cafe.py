# Executed by the repository's Blender job runner (bpy/math are supplied).
# Visible frontage derived from npcassets/background/brahmins_cafe.png.
# Rear/depth inferred from OSM footprint; dimensions are not a survey.
def material(name, color, roughness=0.7, metallic=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    node = mat.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value = (*color, 1)
    node.inputs['Roughness'].default_value = roughness
    node.inputs['Metallic'].default_value = metallic
    return mat

cream = material('Warm ivory wall panels', (0.69,0.65,0.55))
rust = material('Terracotta vertical cladding', (0.30,0.12,0.075))
stone = material('Sandstone plinth', (0.37,0.30,0.23))
dark = material('Coffee brown fascia', (0.055,0.032,0.024))
glass = material('Smoky blue glazing', (0.055,0.10,0.13),0.18,0.4)
steel = material('Black powder coated rails', (0.025,0.03,0.032),0.3,0.6)
white = material('Ivory sign letters', (0.92,0.88,0.74))
gold = material('Cafe gold letters', (0.9,0.58,0.035),0.45)
green = material('Vegetarian green', (0.08,0.30,0.055))
shutter = material('Brushed shutter metal', (0.30,0.32,0.30),0.4,0.6)

def box(name, location, dimensions, mat, bevel=0.025):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj=bpy.context.object
    obj.name=name
    obj.dimensions=dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if bevel:
        mod=obj.modifiers.new('Small edge highlights','BEVEL');mod.width=bevel;mod.segments=2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj

def text(body, location, size, mat, side=False):
    bpy.ops.object.text_add(location=location)
    obj=bpy.context.object;obj.name='Sign '+body
    obj.data.body=body;obj.data.size=size;obj.data.extrude=0.012;obj.data.bevel_depth=0.002
    obj.data.resolution_u=3;obj.data.bevel_resolution=0
    obj.rotation_euler=(math.pi/2,0,math.pi/2 if side else 0)
    obj.data.materials.append(mat)
    bpy.ops.object.convert(target='MESH')

# Centered footprint, front -Y; glTF conversion yields front +Z.
width=15.7;depth=32.5;front=-depth/2;left=-width/2;right=width/2
box('Grounded sandstone plinth',(0,0,0.14),(width,depth,0.28),stone)
box('Main upper volume',(0,0,7.8),(width,depth,9.6),cream)
box('Recessed ground shop',(0,0,1.6),(width-.5,depth-.5,2.7),dark)
for x in [left+.25,-2.6,2.6,right-.25]:
    box('Rust facade pier',(x,front-.06,6.7),(.48,.28,12.8),rust)
for z in [3.2,6.4,9.5,12.7]:
    box('Floor shadow reveal',(0,front-.12,z),(width,.28,.19),stone)
for x in [-5.1,0,5.1]:
    box('First floor dark glass',(x,front-.18,4.8),(4.5,.10,2.6),glass)
    for offset in [-2.15,0,2.15]:
        box('Glazing mullion',(x+offset,front-.26,4.8),(.055,.06,2.65),steel,0)
for x in [-5.2,0,5.2]:
    box('Upper inset window',(x,front-.17,8.1),(1.5,.1,1.9),glass)
    box('Window stone sill',(x,front-.35,7.13),(1.8,.5,.12),stone)
    box('Top ribbon glazing',(x,front-.17,11.2),(4.6,.1,1.8),glass)
    box('Top ribbon divider',(x,front-.24,11.2),(.07,.06,1.85),steel,0)
box('Projecting balcony floor',(0,front-.95,6.8),(4.8,1.9,.25),stone)
for x in [-2.3,0,2.3]:
    box('Balcony upright',(x,front-1.8,7.4),(.07,.07,1.1),steel,.01)
for z in [7,7.5,7.95]:
    box('Balcony front rail',(0,front-1.8,z),(4.7,.07,.07),steel,.01)
    for x in [-2.3,2.3]:box('Balcony return rail',(x,front-.95,z),(.07,1.7,.07),steel,.01)
box('Front café fascia',(0,front-.42,3.05),(width+.2,.38,1.25),dark)
box('Fascia terracotta cap',(0,front-.43,3.72),(width+.35,.48,.12),rust)
text('Brahmins',(-5.9,front-.63,2.95),1.04,white)
text('Cafe',(1.2,front-.64,2.66),.83,gold)
text('VEG',(4.3,front-.64,2.82),.34,green)
for x in [-5.4,-.6,4.5]:
    box('Stone shop pillar',(x,front-.12,1.35),(.36,.55,2.45),stone)
box('Service counter',(-3,front+.45,.75),(3.7,1,.98),stone)
box('Counter stainless top',(-3,front+.4,1.27),(3.9,1.1,.09),shutter)
for x in [1.1,3.1,6.5]:
    box('Recessed entrance glass',(x,front+.3,1.4),(1.55,.06,2.3),glass)
    box('Door handle',(x+.55,front+.18,1.3),(.035,.09,.45),steel,.01)
# Right return visible in the reference, rear simplified rather than invented detail.
for y in [front+2.5,front+7.5,front+12.5]:
    box('Return first-floor glazing',(right+.02,y,4.8),(.1,4.3,2.6),glass)
    box('Return terracotta pier',(right+.1,y+2.3,6.7),(.28,.45,12.6),rust)
    box('Return upper glazing',(right+.03,y,11.2),(.1,4.3,1.8),glass)
box('Return fascia',(right+.18,front+6.8,3.05),(.35,13.6,1.25),dark)
text('Brahmins Cafe',(right+.37,front+1.1,2.85),.8,white,True)
box('Roof parapet front',(0,front,13.15),(width+.2,.3,.7),cream)
box('Roof parapet back',(0,depth/2,13.15),(width,.3,.7),cream)
for x in [left,right]:box('Roof parapet sides',(x,0,13.15),(.3,depth,.7),cream)
box('Roof terrace',(0,0,12.85),(width,depth,.18),stone)
# Consolidate by material: few draw calls, while .blend retains named material groups.
for mat in list(bpy.data.materials):
    objects=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.data.materials and o.data.materials[0]==mat]
    if objects:
        bpy.ops.object.select_all(action='DESELECT')
        for obj in objects:obj.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        bpy.ops.object.join()
        bpy.context.object.name='Cafe - '+mat.name
