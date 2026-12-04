"""Build the two original Battle Ship captain busts and camera-ready alpha posters.

Run from the repository root: blender -b -t 4 -P scripts/battleship-characters/build.py
"""
from pathlib import Path
import math
import sys

import bpy
from mathutils import Vector

DEST = Path(__file__).resolve().parents[2] / 'packages/client/public/models/battleship'
MATERIALS = {}


def linear(channel):
    return channel / 12.92 if channel <= .04045 else ((channel + .055) / 1.055) ** 2.4


def material(hex_color, roughness=.45, metal=0):
    key = (hex_color, roughness, metal)
    if key in MATERIALS:
        return MATERIALS[key]
    rgb = [linear(int(hex_color[i:i+2], 16) / 255) for i in (0, 2, 4)]
    result = bpy.data.materials.new('#' + hex_color)
    result.diffuse_color = (*rgb, 1)
    result.use_nodes = True
    spec = result.node_tree.nodes.get('Principled BSDF')
    spec.inputs['Base Color'].default_value = (*rgb, 1)
    spec.inputs['Roughness'].default_value = roughness
    spec.inputs['Metallic'].default_value = metal
    MATERIALS[key] = result
    return result


def solid(obj, name, color, roughness=.45, metal=0):
    obj.name = name
    obj.data.materials.append(material(color, roughness, metal))
    return obj


def apply_scale(obj):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)


def bevel(obj, width):
    modifier = obj.modifiers.new('Soft edges', 'BEVEL')
    modifier.width, modifier.segments = width, 3
    normals = obj.modifiers.new('Face normals', 'WEIGHTED_NORMAL')
    normals.keep_sharp = True


def ball(name, location, radius, color, angles=(0, 0, 0), roughness=.45, metal=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, location=location)
    obj = bpy.context.object
    obj.scale, obj.rotation_euler = radius, angles
    apply_scale(obj)
    for face in obj.data.polygons:
        face.use_smooth = True
    return solid(obj, name, color, roughness, metal)


def block(name, location, size, color, radius=.04, angles=(0, 0, 0), roughness=.45, metal=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.scale, obj.rotation_euler = size, angles
    apply_scale(obj)
    if radius:
        bevel(obj, radius)
    return solid(obj, name, color, roughness, metal)


def disk(name, location, radius, depth, color, vertices=48, angles=(0, 0, 0), edge=.016, metal=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=location, rotation=angles)
    obj = bpy.context.object
    if edge:
        bevel(obj, edge)
    return solid(obj, name, color, .38, metal)


def loft(name, levels, color):
    count = 48
    coords = [(math.cos(i * math.tau/count) * x, y_offset + math.sin(i * math.tau/count) * y, z)
              for z, x, y, y_offset in levels for i in range(count)]
    faces = [tuple(reversed(range(count)))]
    for level in range(len(levels)-1):
        p, q = level * count, (level + 1) * count
        faces.extend((p+i, p+(i+1)%count, q+(i+1)%count, q+i) for i in range(count))
    faces.append(tuple(range(len(coords)-count, len(coords))))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(coords, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for face in mesh.polygons:
        face.use_smooth = len(face.vertices) == 4
    return solid(obj, name, color)


def curve(name, points, thickness, color, roughness=.45, metal=0):
    data = bpy.data.curves.new(name, 'CURVE')
    data.dimensions = '3D'
    data.resolution_u = 8
    data.bevel_resolution = 2
    data.bevel_depth = thickness
    data.use_fill_caps = True
    spline = data.splines.new('BEZIER')
    spline.bezier_points.add(len(points)-1)
    for p, point in zip(spline.bezier_points, points):
        p.co = point[:3]
        p.radius = point[3] if len(point) == 4 else 1
        p.handle_left_type = p.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    return solid(obj, name, color, roughness, metal)


def hair_cap():
    # The hem dips at the sides and nape. Its irregular crown leaves a broad forehead.
    segments, rings = 48, 12
    vertices = []
    for j in range(rings + 1):
        for i in range(segments):
            phi = math.tau * i / segments
            frontness = -math.sin(phi)
            end = 1.82 - .79 * max(frontness, 0) + .10 * math.cos(3 * phi)
            a = .012 + (end - .012) * j / rings
            vertices.append((.655 * math.sin(a) * math.cos(phi),
                             .095 + .621 * math.sin(a) * math.sin(phi),
                             2.53 + .82 * math.cos(a)))
    faces = [tuple(reversed(range(segments)))]
    for j in range(rings):
        p, q = j * segments, (j+1)*segments
        faces.extend((p+i, q+i, q+(i+1)%segments, p+(i+1)%segments) for i in range(segments))
    data = bpy.data.meshes.new('Side-part hair')
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new('Side-part hair', data)
    bpy.context.collection.objects.link(obj)
    for face in data.polygons:
        face.use_smooth = True
    return solid(obj, 'Side-part hair', '202635', .41)


def plinth(accent, gold):
    disk('Graphite display base', (0, .08, .085), .99, .17, '182438', vertices=12, edge=.045, metal=.24)
    disk('Colored enamel pinstripe', (0, .08, .176), .954, .035, accent, vertices=12, edge=.007, metal=.4)
    disk('Upper display deck', (0, .08, .237), .927, .095, '243247', vertices=12, edge=.018, metal=.15)
    block('Front nameplate', (0, -.864, .15), (.45, .025, .118), gold, .018, (0, 0, 0), .26, .56)
    block('Nameplate inset', (0, -.879, .15), (.36, .012, .062), '101e32', .008)
    for x in (-.11, -.043, .024, .091):
        block('Nameplate stamp', (x, -.89, .15), (.031, .008, .025), accent, .005)


def uniform(rook, primary, accent, gold):
    loft('Officer coat', [
        (.266,.83,.49,.10), (.37,1.03,.60,.11), (.54,1.10,.59,.13),
        (.85,1.16,.56,.13), (1.08,1.09,.50,.15), (1.27,.88,.42,.14),
        (1.46,.61,.335,.13), (1.55,.36,.27,.13),
    ], primary)
    for side in (-1, 1):
        ball('Shoulder guard', (side*.86, .095, 1.09), (.32,.497,.19), '24364d' if not rook else '34203d',
             (0, side*.31, 0), metal=.15)
        curve('Shoulder piping', [
            (side*.54,-.295,1.273), (side*.80,-.343,1.23), (side*.98,-.302,1.16),
            (side*1.094,-.138,1.10), (side*1.137,.10,1.074)
        ], .033, accent)
        for stripe in range(2 if rook else 3):
            block('Epaulette rank bar', (side*(.68+.10*stripe), -.302+stripe*.015, 1.25-.02*stripe),
                  (.055,.22,.033), gold, .013, (0, side*.32, side*.17), .28, .43)
        curve('Lapel edge', [
            (side*.20,-.29,1.53), (side*.396,-.40,1.355), (side*.347,-.433,1.145),
            (side*.19,-.46,.931), (side*.113,-.473,.795)
        ], .060, '24334a' if not rook else '402441')
        curve('Collar piping', [
            (side*.235,-.284,1.562), (side*.447,-.35,1.375), (side*.386,-.419,1.225),
            (side*.22,-.471,.964)
        ], .013, accent)
    loft('High collar inset', [
        (.985,.055,.013,-.441), (1.104,.155,.034,-.395), (1.28,.201,.041,-.333),
        (1.45,.237,.051,-.294), (1.56,.241,.040,-.256),
    ], '172335')
    curve('Collar rim', [(-.19,-.271,1.552),(-.099,-.296,1.553),
                          (.10,-.296,1.553),(.187,-.271,1.552)], .015, '3b4a58')
    block('Collar closure', (0,-.365,1.338), (.085,.022,.029), gold, .009, metal=.46)
    curve('Formal coat opening', [(0,-.465,.36),(0,-.465,.68),(0,-.444,.92),(0,-.402,1.08)],
          .015, '16354b' if not rook else '4d1e42')
    for z in (.61,.84):
        disk('Brass closure', (0,-.473,z), .035,.024,gold,vertices=18,angles=(math.pi/2,0,0),edge=.007,metal=.55)
    block('Chest insignia mount', (.46,-.411,1.016), (.248,.043,.167), '122333', .023, (0,.12,.21))
    disk('Compass badge', (.45,-.44,1.027), .073,.027,gold,vertices=6,angles=(math.pi/2,0,.22),edge=.007,metal=.53)
    disk('Compass enamel', (.45,-.459,1.027), .042,.015,accent,vertices=6,angles=(math.pi/2,0,.22),edge=.003,metal=.2)
    for i in range(3):
        block('Service ribbons', (-.51,-.409,.951+.047*i), (.223,.034,.026), [accent,'e4c29b',primary][i], .008, (0,0,-.17))


def portrait(rook, skin, accent, gold):
    ball('Neck', (0, .055, 1.67), (.275,.267,.466), skin)
    # One cheek-to-jaw form, with subtle chin and ears breaking the silhouette.
    if rook:
        loft('Face',[(1.773,.28,.28,-.103),(1.84,.38,.362,-.069),(1.97,.482,.427,-.026),
                     (2.19,.552,.466,0),(2.40,.579,.486,0),(2.65,.561,.478,.019),
                     (2.89,.499,.405,.049),(3.02,.31,.291,.057),(3.08,.079,.103,.061)],skin)
    else:
        loft('Face',[(1.786,.23,.24,-.117),(1.86,.326,.332,-.084),(2.015,.426,.405,-.037),
                     (2.21,.534,.465,-.006),(2.42,.549,.479,0),(2.66,.531,.463,.024),
                     (2.88,.484,.399,.049),(3.013,.311,.276,.066),(3.066,.087,.123,.069)],skin)
    for side in (-1,1):
        ball('Outer ear',(side*.544,.006,2.237),(.118,.109,.195),skin,(0,side*.13,0))
        ball('Inner ear',(side*.586,-.082,2.251),(.042,.025,.104),'814b46' if rook else 'a25a51', (0,side*.20,0))
        # Curved lids follow the surface across the cheeks for a confident expression.
        x, z = side*.239, 2.412
        angle = side*.24
        ball('Eye socket',(x,-.43,z),(.151,.053,.073),'60352f' if rook else '9d5c51',(0,-side*.08,angle))
        ball('Eye white',(x,-.452,z),(.131,.043,.053),'f1e0ca',(0,-side*.08,angle),.30)
        ball('Iris',(x+side*.008,-.49,z+.004),(.052,.018,.051),'763d28' if rook else '256963',roughness=.23)
        ball('Pupil',(x+side*.010,-.506,z+.004),(.024,.010,.031),'151b28',roughness=.20)
        ball('Eye highlight',(x-.014,-.515,z+.026),(.013,.007,.013),'ffffff',roughness=.20)
        curve('Eyelid',[(x-side*.112,-.464,z-.003,.3),(x-side*.043,-.504,z+.054,1),
                        (x+side*.045,-.49,z+.052,.9),(x+side*.123,-.432,z+.007,.3)], .017,
              '28222a' if rook else '332638')
        curve('Eyebrow',[(x-side*.112,-.464,z+.136,.64),(x-side*.041,-.487,z+.164,1),
                         (x+side*.052,-.468,z+.164,.86),(x+side*.125,-.415,z+.129,.29)],
              .039 if rook else .028,'33262a' if rook else '25222c')
    ball('Nose bridge',(0,-.456,2.347),(.098,.092,.175),skin,(-.18,0,0))
    ball('Tip of nose',(0,-.556,2.253),(.111,.09,.075),skin)
    for side in (-1,1):
        ball('Nostril wing',(side*.075,-.526,2.229),(.052,.054,.035),skin)
        ball('Nostril',(side*.062,-.566,2.213),(.035,.017,.014),'593638' if rook else '91524d',(.21,0,0))
    if rook:
        # The dark tapered jaw panels are raised just above the skin like painted figurine hair.
        ball('Chin beard',(0,-.334,1.889),(.355,.142,.143),'332630',(-.21,0,0))
        for side in (-1,1):
            curve('Beard edge',[(side*.466,-.285,2.163,.75),(side*.417,-.348,2.024,1.26),
                                (side*.302,-.426,1.925,1.21),(side*.119,-.474,1.88,.56)],.070,'332630')
            curve('Moustache',[(0,-.504,2.087,.58),(side*.105,-.497,2.106,1),
                               (side*.22,-.451,2.054,.34)],.039,'332630')
    curve('Upper lip',[(-.172,-.458,2.035,.27),(-.07,-.505,2.052,.86),(0,-.512,2.04,.60),
                       (.079,-.507,2.053,.92),(.184,-.447,2.061,.17)],
          .024,'a15a53' if rook else 'b86162')
    curve('Lower lip',[(-.145,-.46,2.029,.24),(0,-.51,2.008,1),(.159,-.46,2.047,.15)],
          .022,'a8665d' if rook else 'd98d83')
    curve('Smile line',[(-.147,-.472,2.034,.15),(-.037,-.531,2.027,.85),(.079,-.513,2.034,.75),
                        (.159,-.471,2.055,.15)],.011,'44262d' if rook else '663134')
    if rook:
        rook_cap(accent,gold)
        ball('Jaw speaker',(.625,.005,2.26),(.048,.115,.125),'222a36',metal=.28)
        ball('Earpiece light',(.666,-.011,2.274),(.013,.052,.061),accent,roughness=.27,metal=.22)
    else:
        mira_hair(accent, gold)


def rook_cap(accent, gold):
    loft('Officer cap crown',[(2.74,.585,.505,.039),(2.82,.643,.528,.041),
                              (2.955,.660,.558,.052),(3.094,.622,.521,.083),
                              (3.155,.514,.407,.087),(3.167,.321,.256,.09)],'2b253f')
    loft('Hat band',[(2.756,.591,.516,.041),(2.805,.647,.542,.041),(2.862,.655,.547,.042)],'513352')
    curve('Cap embroidery',[(-.58,-.22,2.812,.38),(-.445,-.402,2.824,1.0),(0,-.513,2.830,1),
                           (.451,-.383,2.817,.93),(.584,-.217,2.811,.39)],.022,accent)
    ball('Peak visor',(0,-.415,2.708),(.578,.37,.062),'212536',(.16,0,0),.32,.24)
    curve('Visor piping',[(-.53,-.506,2.687,.3),(-.379,-.695,2.673,.96),
                          (0,-.775,2.663,1),(.383,-.692,2.676,.94),(.531,-.502,2.69,.3)],.021,gold,.27,.39)
    disk('Cap crest', (0,-.506,2.918), .099,.032,gold,vertices=6,angles=(math.pi/2,0,0),edge=.01,metal=.46)
    disk('Crest inlay', (0,-.527,2.918), .059,.017,'382339',vertices=6,angles=(math.pi/2,0,0),edge=.004)
    block('Crest mark',(0,-.539,2.918),(.049,.014,.069),accent,.012,angles=(0,.65,0),metal=.20)


def mira_hair(accent, gold):
    hair_cap()
    ball('Gathered back hair',(0,.392,2.36),(.477,.284,.457),'202635',(0,0,.14))
    # Deliberately broad clear locks give the miniature a readable outline at card size.
    for i,(x,y,z,ry) in enumerate([(-.254,-.293,3.037,.38),(-.079,-.363,2.988,.43),
                                    (.104,-.405,2.962,.58),(.237,-.388,2.921,.655),(.385,-.294,2.944,.77)]):
        ball('Swept lock',(x,y,z),(.325,.157,.141),['303549','2c3349','373e55','30374d','252d43'][i],
             (-.18,ry,-.20),.38)
    for side in (-1,1):
        ball('Side lock',(side*.528,.090,2.578),(.124,.223,.324),'242c41',(.20,side*.23,0),.39)
    ball('Headset cup',(.601,-.014,2.283),(.074,.150,.182),'21344a',roughness=.32,metal=.30)
    ball('Headset face',(.660,-.028,2.288),(.028,.106,.128),accent,roughness=.29,metal=.29)
    ball('Headset button',(.683,-.034,2.303),(.012,.056,.064),'173249',roughness=.28,metal=.23)
    curve('Microphone arm',[(.66,-.066,2.206),(.663,-.171,2.089),(.595,-.280,2.026),
                             (.412,-.428,2.059),(.367,-.449,2.066)],.018,'1d2b3d',.34,.24)
    ball('Microphone',(.359,-.455,2.066),(.049,.023,.023),accent,roughness=.27,metal=.26)
    ball('Stud',(-.592,-.077,2.144),(.046,.033,.047),gold,roughness=.23,metal=.54)


def add_light(name, location, target, watts, tint, size):
    light = bpy.data.lights.new(name, 'AREA')
    light.energy, light.shape, light.size, light.color = watts, 'DISK', size, tint
    obj = bpy.data.objects.new(name, light)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z','Y').to_euler()


def export_model(name):
    bpy.ops.object.select_all(action='SELECT')
    # Join the static bust into one object to keep the viewer scene lean.
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    joined = bpy.context.object
    joined.name = 'Commander ' + name.capitalize()
    # Keep generated models consistent with the web viewer's front-axis convention.
    bpy.context.scene.cursor.location = (0,0,0)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(DEST/(name+'.glb')),export_format='GLB',
                              use_selection=True,export_texcoords=False,export_cameras=False,
                              export_lights=False)


def render(name):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 56
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = 480
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.quality = 93
    scene.view_settings.view_transform = 'AgX'
    scene.world = bpy.data.worlds.new('Violet studio ambient')
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.68,.79,1,1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value = .3
    focus = (0, .01, 1.652)
    location = (4.30,-8.21,4.07) if name == 'mira' else (-3.57,-8.62,3.91)
    camera = bpy.data.cameras.new('Orthographic portrait')
    camera.type, camera.ortho_scale = 'ORTHO', 3.7
    camera_obj = bpy.data.objects.new('Camera', camera)
    bpy.context.collection.objects.link(camera_obj)
    camera_obj.location = location
    camera_obj.rotation_euler = (Vector(focus)-camera_obj.location).to_track_quat('-Z','Y').to_euler()
    scene.camera = camera_obj
    add_light('Soft key',(1.65,-4.1,6.3),focus,520,(1,.925,.83),4.0)
    add_light('Face fill',(-3.5,-3.1,2.6),focus,300,(.71,.83,1),3.75)
    add_light('Rim',(2.0,3.0,4.3),focus,660,((.51,.88,1) if name=='mira' else (1,.49,.73)),3.8)
    scene.render.filepath = str(DEST/(name+'.webp'))
    bpy.ops.render.render(write_still=True)


def build(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATERIALS.clear()
    rook = name == 'rook'
    accent, gold, coat, skin = (
        ('f981bb','e9a460','823965','a86a4c') if rook else ('65dacf','ecd081','226773','ce9272')
    )
    plinth(accent, gold)
    uniform(rook, coat, accent, gold)
    portrait(rook, skin, accent, gold)
    export_model(name)
    render(name)


if __name__ == '__main__':
    DEST.mkdir(parents=True, exist_ok=True)
    names = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['mira','rook']
    for name in names:
        if name not in ('mira','rook'):
            raise ValueError('Expected mira or rook')
        build(name)
