import bpy
import math

def clean_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, color_rgba, roughness=0.5, metallic=0.0):
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = color_rgba
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
    return m

# 1. NU Hospital (Bangalore Kidney Foundation - NU Hospital)
def make_nu_hospital(filepath):
    clean_scene()
    m_facade = mat("HospitalFacade", (0.92, 0.94, 0.96, 1.0), roughness=0.3)
    m_teal = mat("HospitalTeal", (0.05, 0.55, 0.65, 1.0), roughness=0.4)
    m_glass = mat("HospitalGlass", (0.2, 0.4, 0.6, 1.0), roughness=0.1, metallic=0.8)
    m_red = mat("MedicalRed", (0.85, 0.08, 0.08, 1.0), roughness=0.3)

    # Main Hospital Block (4 stories)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 8.0))
    main = bpy.context.active_object
    main.name = "NU_Hospital_Main"
    main.scale = (26.0, 18.0, 16.0)
    main.data.materials.append(m_facade)

    # Teal accent top floor / header
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 16.5))
    header = bpy.context.active_object
    header.scale = (26.5, 18.5, 1.5)
    header.data.materials.append(m_teal)

    # Glass curtain bands
    for z in [4.5, 8.5, 12.5]:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -9.1, z))
        band = bpy.context.active_object
        band.scale = (22.0, 0.4, 2.2)
        band.data.materials.append(m_glass)

    # Emergency Casualty Bay canopy
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -12.0, 4.0))
    canopy = bpy.context.active_object
    canopy.scale = (12.0, 6.0, 0.6)
    canopy.data.materials.append(m_teal)

    # Columns for canopy
    for x in [-5.5, 5.5]:
        bpy.ops.mesh.primitive_cylinder_add(radius=0.4, depth=4.0, location=(x, -14.5, 2.0))
        col = bpy.context.active_object
        col.data.materials.append(m_facade)

    # Red Cross Symbol
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -9.15, 15.0))
    rc_v = bpy.context.active_object
    rc_v.scale = (0.7, 0.3, 2.4)
    rc_v.data.materials.append(m_red)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -9.15, 15.0))
    rc_h = bpy.context.active_object
    rc_h.scale = (2.4, 0.3, 0.7)
    rc_h.data.materials.append(m_red)

    bpy.ops.wm.save_mainfile(filepath=filepath.replace(".glb", ".blend"))
    bpy.ops.export_scene.gltf(filepath=filepath, export_format='GLB')
    print(f"Exported NU Hospital to {filepath}")

# 2. Padmanabha Nagara Post Office
def make_post_office(filepath):
    clean_scene()
    m_indiapost_red = mat("IndiaPostRed", (0.8, 0.12, 0.12, 1.0), roughness=0.3)
    m_indiapost_yellow = mat("IndiaPostYellow", (0.95, 0.78, 0.15, 1.0), roughness=0.3)
    m_brick = mat("PostOfficeWall", (0.88, 0.85, 0.80, 1.0), roughness=0.6)
    m_door = mat("PostOfficeDoor", (0.2, 0.15, 0.12, 1.0), roughness=0.5)

    # 2-story Postal building
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 4.0))
    bld = bpy.context.active_object
    bld.name = "Padmanabhanagar_Post_Office"
    bld.scale = (16.0, 12.0, 8.0)
    bld.data.materials.append(m_brick)

    # Top red parapet band with India Post Yellow stripe
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 8.2))
    para = bpy.context.active_object
    para.scale = (16.4, 12.4, 0.8)
    para.data.materials.append(m_indiapost_red)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -6.1, 8.2))
    stripe = bpy.context.active_object
    stripe.scale = (16.5, 0.2, 0.3)
    stripe.data.materials.append(m_indiapost_yellow)

    # Entrance Porch with India Post signboard
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -7.0, 3.2))
    porch = bpy.context.active_object
    porch.scale = (6.0, 2.5, 0.4)
    porch.data.materials.append(m_indiapost_red)

    # Pillar supports
    for x in [-2.6, 2.6]:
        bpy.ops.mesh.primitive_cylinder_add(radius=0.25, depth=3.0, location=(x, -7.8, 1.5))
        c = bpy.context.active_object
        c.data.materials.append(m_brick)

    # Red Letter Box in front
    bpy.ops.mesh.primitive_cylinder_add(radius=0.45, depth=1.4, location=(4.0, -8.0, 0.7))
    lbox = bpy.context.active_object
    lbox.data.materials.append(m_indiapost_red)

    bpy.ops.wm.save_mainfile(filepath=filepath.replace(".glb", ".blend"))
    bpy.ops.export_scene.gltf(filepath=filepath, export_format='GLB')
    print(f"Exported Post Office to {filepath}")

# 3. Prarthana School
def make_prarthana_school(filepath):
    clean_scene()
    m_school_wall = mat("PrarthanaWall", (0.95, 0.92, 0.82, 1.0), roughness=0.5)
    m_school_terracotta = mat("SchoolTerracotta", (0.75, 0.32, 0.2, 1.0), roughness=0.4)
    m_blue = mat("SchoolBlue", (0.1, 0.35, 0.75, 1.0), roughness=0.4)
    m_window = mat("SchoolWindow", (0.2, 0.25, 0.3, 1.0), roughness=0.2)

    # Main U-shaped or large rectangular campus
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 6.0))
    camp = bpy.context.active_object
    camp.name = "Prarthana_School"
    camp.scale = (28.0, 16.0, 12.0)
    camp.data.materials.append(m_school_wall)

    # Terracotta cornice / roof chajja
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 12.3))
    chajja = bpy.context.active_object
    chajja.scale = (29.0, 17.0, 0.6)
    chajja.data.materials.append(m_school_terracotta)

    # Blue header band with school emblem space
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -8.1, 10.5))
    sign = bpy.context.active_object
    sign.scale = (18.0, 0.3, 1.5)
    sign.data.materials.append(m_blue)

    # Classroom windows array
    for z in [3.0, 6.5, 9.5]:
        for x in [-10, -5, 5, 10]:
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, -8.08, z))
            win = bpy.context.active_object
            win.scale = (2.2, 0.2, 1.6)
            win.data.materials.append(m_window)

    # Entrance Portico
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -10.0, 4.0))
    port = bpy.context.active_object
    port.scale = (8.0, 4.0, 0.5)
    port.data.materials.append(m_school_terracotta)

    bpy.ops.wm.save_mainfile(filepath=filepath.replace(".glb", ".blend"))
    bpy.ops.export_scene.gltf(filepath=filepath, export_format='GLB')
    print(f"Exported Prarthana School to {filepath}")

# Execute
make_nu_hospital(r"e:\gtapadmanabhnagar\map3d\public\models\padmanabhanagar\nu_hospital.glb")
make_post_office(r"e:\gtapadmanabhnagar\map3d\public\models\padmanabhanagar\padmanabha_post_office.glb")
make_prarthana_school(r"e:\gtapadmanabhnagar\map3d\public\models\padmanabhanagar\prarthana_school.glb")
