"""Sculpt and render the original Kitt and Brine figurines with Blender 4.3.

blender -b -t 4 --python-exit-code 1 -P scripts/battleship-crew/build.py
"""
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

OUTPUT = Path(__file__).resolve().parents[2] / 'packages/client/public/battleship/crew'
PALETTE = {}
NAVY = '22384d'
INK = '242d3c'
IVORY = 'f5e8cc'
BRASS = 'f8c387'
SEA = '59cbc1'
ORANGE = 'ea9050'


def pigment(color, roughness=.42, metal=0):
    key = color, roughness, metal
    if key not in PALETTE:
        rgb = [int(color[n:n+2], 16)/255 for n in (0, 2, 4)]
        rgb = tuple(v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in rgb)
        mat = bpy.data.materials.new(color)
        mat.diffuse_color = (*rgb, 1)
        mat.use_nodes = True
        shader = mat.node_tree.nodes['Principled BSDF']
        shader.inputs['Base Color'].default_value = (*rgb, 1)
        shader.inputs['Roughness'].default_value = roughness
        shader.inputs['Metallic'].default_value = metal
        PALETTE[key] = mat
    return PALETTE[key]


def paint(obj, label, color, roughness=.42, metal=0):
    obj.name = label
    obj.data.materials.append(pigment(color, roughness, metal))
    return obj


def sculpt(label, center, size, color, tilt=0, turn=0, roughness=.42, metal=0):
    radius = max(size)
    segments, rings = (24, 14) if radius >= .25 else (18, 10) if radius >= .11 else (12, 8)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, location=center)
    obj = bpy.context.object
    obj.scale = size
    obj.rotation_euler = 0, tilt, turn
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return paint(obj, label, color, roughness, metal)


def plate(label, center, dimensions, color, rounding=.02, angle=0, yaw=0, metal=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = bpy.context.object
    obj.scale, obj.rotation_euler = dimensions, (0, angle, yaw)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    modifier = obj.modifiers.new('Rolled edges', 'BEVEL')
    modifier.width, modifier.segments = rounding, 2
    modifier = obj.modifiers.new('Hard surface weighting', 'WEIGHTED_NORMAL')
    modifier.keep_sharp = True
    return paint(obj, label, color, metal=metal)


def line(label, coordinates, color, gauge, roughness=.47):
    data = bpy.data.curves.new(label, 'CURVE')
    data.dimensions, data.resolution_u = '3D', 5 if gauge < .028 else 6
    data.bevel_depth, data.bevel_resolution = gauge, 1 if gauge < .028 else 2
    data.use_fill_caps = True
    path = data.splines.new('BEZIER')
    path.bezier_points.add(len(coordinates)-1)
    for point, item in zip(path.bezier_points, coordinates):
        point.co = item[:3]
        point.radius = item[3] if len(item) == 4 else 1
        point.handle_left_type = point.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new(label, data)
    bpy.context.collection.objects.link(obj)
    return paint(obj, label, color, roughness)


def shell(label, profiles, colors, direction='vertical', steps=32):
    """Build a continuous loft with painted bands across adjacent sections."""
    rings = []
    for h, rx, ry, offset in profiles:
        perimeter = [(math.cos(j*math.tau/steps)*rx, offset + math.sin(j*math.tau/steps)*ry)
                     for j in range(steps)]
        rings.append([(x,y,h) if direction == 'vertical' else (x,h,y) for x,y in perimeter])
    faces = [tuple(reversed(range(steps)))]
    for i in range(len(rings)-1):
        a, b = i*steps, (i+1)*steps
        faces.extend((a+j,a+(j+1)%steps,b+(j+1)%steps,b+j) for j in range(steps))
    faces.append(tuple(range((len(rings)-1)*steps,len(rings)*steps)))
    mesh = bpy.data.meshes.new(label)
    mesh.from_pydata([v for ring in rings for v in ring], [], faces)
    mesh.update()
    obj = bpy.data.objects.new(label, mesh)
    bpy.context.collection.objects.link(obj)
    for color in dict.fromkeys(colors):
        obj.data.materials.append(pigment(color, .36))
    color_indices = {color:i for i,color in enumerate(dict.fromkeys(colors))}
    for polygon in mesh.polygons:
        polygon.use_smooth = len(polygon.vertices) == 4
        polygon.material_index = color_indices[colors[min(len(colors)-1,max(0,(polygon.index-1)//steps))]]
    return obj


def medallion(label, x, y, z, radius, color, rotation=0):
    sculpt(label, (x,y,z), (radius,.022,radius), color, turn=rotation, roughness=.28, metal=.39)


def base(color):
    shell('Cast resin compass plinth', [
        (.0,.88,.59,.1),(.025,.93,.63,.1),(.092,.96,.65,.1),
        (.145,.96,.65,.1),(.18,.939,.63,.1),(.205,.909,.60,.1),
        (.254,.882,.575,.1),(.27,.85,.548,.1),
    ], [INK,'334b57','26333d',color,'323e50','263644','3b5962'],steps=48)
    plate('Inset maker’s plate', (0,-.544,.119), (.38,.056,.101), '769097', .018, metal=.45)
    for x in (-.076,0,.076):
        medallion('Compass rivet', x,-.58,.12,.018,color)


def eye(label, side, x, y, z, color, scale=1, seal=False):
    x *= side
    angle = side * .34
    surround = '56808d' if seal else '2c3541'
    sculpt(label+' eye surround',(x,y,z),(.139*scale,.062*scale,.151*scale),surround,turn=angle)
    sclera = 'b1c8be' if seal else 'e9ecd8'
    sculpt(label+' eye marble',(x+side*.008,y-.034*scale,z+.004),
           (.115*scale,.068*scale,.124*scale),sclera,turn=angle,roughness=.3)
    sculpt(label+' iris',(x+side*.014,y-.095*scale,z+.006),
           ((.079 if seal else .065)*scale,.035*scale,(.085 if seal else .081)*scale),color,
           turn=angle,roughness=.24)
    sculpt(label+' pupil',(x+side*.014,y-.123*scale,z+.007),
           (.046*scale,.0135*scale,.059*scale),'131c2a',turn=angle,roughness=.18)
    sculpt(label+' specular dot',(x-.025*scale,y-.138*scale,z+.045*scale),
           (.022*scale,.009,.022*scale),'fbf9e6',roughness=.20)
    sculpt(label+' lower glint',(x+.034*scale,y-.136*scale,z-.026*scale),
           (.009*scale,.005,.01*scale),'aecadd',roughness=.2)


def build_kitt():
    base(SEA)
    shell('Waxed teal signal jacket', [
        (.26,.59,.43,.05),(.34,.75,.5,.07),(.62,.8,.52,.09),(.9,.956,.55,.12),
        (1.15,.965,.504,.13),(1.39,.75,.419,.11),(1.57,.5,.342,.06),
        (1.70,.435,.309,.036),(1.77,.414,.301,.032),
    ], ['234c57','367e85','367e85','367e85','367e85','367e85','205361','387981'])
    for side in (-1,1):
        sculpt('Rounded flight sleeve',(side*.82,.045,1.076),(.28,.47,.455),'3a8588',tilt=-side*.4)
        sculpt('Wing cuff',(side*.77,-.364,.855),(.23,.267,.221),'234750',tilt=side*.22)
        sculpt('Near black wingtip',(side*.67,-.499,.858),(.213,.151,.18),INK,tilt=-side*.3)
        line('Wing seam',[(side*.659,-.325,1.297,.25),(side*.823,-.374,1.184),
                          (side*.969,-.324,1.075,.65)],SEA,.013)
        line('Lifejacket shoulder strap',[(side*.23,.205,1.706,.45),(side*.406,.029,1.60),
                                         (side*.443,-.287,1.425),(side*.321,-.405,1.131,.56)],
             '1c4d59',.067)
    line('Waxed coat rear hem stitching', [
        (-.65,.392,.463,.3),(-.445,.511,.457), (0,.582,.455),
        (.453,.506,.457),(.656,.384,.462,.3),
    ], '478e91', .013)
    sculpt('Harbor signal back patch',(0,.660,1.090),(.218,.028,.144),'294e61',roughness=.58)
    for i in range(3):
        plate('Signal flag back patch bar', (0,.688,1.042+i*.048), (.095+.039*i,.018,.026),
              [ORANGE,IVORY,SEA][i], .008)
    sculpt('Ivory throat bib',(0,-.263,1.61),(.454,.243,.395),'e1e4d0')
    line('Reflective storm zip',[(.04,-.461,.38),(.035,-.468,.72),(.034,-.446,.985)],'193746',.024)
    plate('Zip pull',(.04,-.489,.838),(.065,.026,.123),BRASS,.012,angle=.21,metal=.42)
    plate('Chest patch backing',(-.325,-.416,1.074),(.26,.055,.19),'213c4a',.034,yaw=-.24)
    for i in range(3):
        plate('Signal pennant bar',(-.333,-.454,1.02+i*.052),(.097+.044*i,.015,.029),
              (ORANGE,IVORY,SEA)[i],.007,yaw=-.24)
    plate('Field radio',(.54,-.532,.97),(.29,.166,.423),'263849',.05,angle=-.15)
    plate('Radio display',(.517,-.624,1.062),(.182,.022,.09),'76968c',.012,angle=-.15)
    for i in range(3):
        plate('Radio speaker slot',(.532,-.625,.901+.036*i),(.107,.018,.017),'526374',.005,angle=-.15)
    line('Radio antenna',[(.63,-.53,1.143),(.692,-.525,1.339),(.76,-.524,1.517,.72)],INK,.021)
    sculpt('Antenna cap',(.762,-.525,1.52),(.027,.025,.034),SEA)
    sculpt('Puffin hood',(0,.062,2.405),(.683,.592,.666),'2d394b',roughness=.48)
    sculpt('Occipital crown',(0,.287,2.633),(.561,.421,.422),'293547',roughness=.48)
    for side in (-1,1):
        sculpt('Ivory face patch',(side*.255,-.322,2.385),(.417,.338,.52),IVORY,
               tilt=side*.13,turn=side*.19,roughness=.46)
        sculpt('Orange eye marking',(side*.32,-.554,2.543),(.155,.091,.181),'c4795d',
               tilt=-side*.23,turn=side*.37)
        eye('Puffin',side,.338,-.606,2.581,'416a64',.83)
        line('Small ocean breeze brow',[(side*.212,-.625,2.708,.25),(side*.32,-.652,2.763),
                                        (side*.44,-.601,2.718,.22)],'544350',.021)
    shell('Striped curved puffin beak', [
        (-.486,.215,.274,2.322),(-.582,.279,.297,2.318),(-.651,.266,.308,2.333),
        (-.710,.252,.303,2.331),(-.766,.245,.311,2.334),(-.923,.195,.276,2.326),
        (-1.04,.15,.229,2.304),(-1.174,.093,.151,2.257),(-1.243,.034,.065,2.217),
        (-1.265,.010,.015,2.205),
    ], ['624d59','a15455','eed594','af5851','f58043','ec6934','e95631','e04c36','ee7042'],
        direction='forward',steps=40)
    for side in (-1,1):
        sculpt('Beak hinge rosette',(side*.232,-.581,2.207),(.064,.083,.073),'fca65d')
        line('Beak smile seam',[(side*.261,-.612,2.23,.47),(side*.225,-.775,2.182),
                                (side*.172,-.955,2.15),(side*.086,-1.175,2.152,.64),
                                (.017*side,-1.265,2.202,.15)],'8d473f',.017)
        sculpt('Nostril',(side*.208,-.739,2.414),(.029,.048,.021),'643c3f',turn=side*.4)
    line('Curved headset band',[(-.624,.075,2.40),(-.56,.046,2.753),(-.364,.014,2.947),
                               (0,-.011,3.072),(.356,.011,2.96),(.58,.052,2.73),(.652,.086,2.418)],
         '20384a',.061)
    for side in (-1,1):
        sculpt('Headset soft cup',(side*.637,.06,2.403),(.12,.201,.221),'455162')
        sculpt('Headset lacquered cover',(side*.718,.06,2.416),(.075,.165,.183),'3e978d',metal=.19)
        sculpt('Embossed headset speaker',(side*.768,.049,2.417),(.033,.111,.129),'1f4653',metal=.16)
        sculpt('Headset status light',(side*.792,.033,2.462),(.013,.052,.046),SEA,roughness=.27)
    line('Flexible headset boom',[(.755,-.042,2.33),(.751,-.218,2.23),(.643,-.396,2.153),
                                  (.449,-.54,2.115),(.379,-.611,2.123)],'28454f',.026)
    sculpt('Boom microphone',(.385,-.613,2.123),(.089,.038,.039),'576971',turn=.16)


def build_brine():
    base(ORANGE)
    shell('Heavy wool navy pea coat', [
        (.265,.622,.444,.12),(.36,.744,.52,.13),(.64,.889,.576,.13),
        (.96,.972,.586,.13),(1.234,.919,.524,.14),(1.408,.762,.415,.098),
        (1.531,.637,.366,.063),(1.597,.514,.326,.02),
    ], ['23354b','304f66','304f66','304f66','304f66','304f66','1f374d'])
    line('Peacoat backbox seam', [
        (0,.644,.326,.2),(0,.665,.51),(0,.723,.925),
        (0,.708,1.115),(0,.605,1.334,.36),
    ], '29465d', .017)
    line('Back belt weave', [
        (-.538,.539,.742,.39),(-.314,.680,.727),(0,.722,.717),
        (.315,.678,.726),(.542,.534,.744,.34),
    ], '415d6a', .045, roughness=.67)
    plate('Back belt buckle', (0,.767,.721), (.148,.04,.102), '21374b', .016)
    sculpt('Rolled up striped scarf',(0,-.213,1.542),(.54,.303,.231),'985832',roughness=.66)
    for z in (1.44,1.52,1.60):
        line('Woven scarf band',[(-.425,-.272,z,.38),(-.275,-.468,z), (0,-.514,z),
                                 (.28,-.461,z),(.416,-.281,z,.35)],'d59b56',.017,roughness=.7)
    for side in (-1,1):
        sculpt('Broad coat sleeve',(side*.775,-.02,1.021),(.285,.464,.418),'2d485d',tilt=-side*.41)
        sculpt('Wool cuff',(side*.655,-.372,.831),(.226,.260,.208),'26394e',tilt=side*.71)
        sculpt('Resting seal flipper',(side*.593,-.510,.778),(.272,.164,.124),'7b9fa9',
               tilt=-side*.19,turn=side*.47)
        line('Angular peacoat lapel',[(side*.417,-.258,1.573,.4),(side*.599,-.338,1.407),
                (side*.491,-.448,1.275),(side*.572,-.479,1.226),(side*.329,-.488,1.012,.47)],
             '557483',.037)
        for i in range(3):
            x = side*.20 + (i-1)*.011
            z = .487+i*.20
            medallion('Brass coat button',x,-.424-i*.012,z,.046,BRASS)
            medallion('Inset button face',x,-.448-i*.012,z,.029,'91613b')
    sculpt('Seal head',(0,.035,2.121),(.686,.62,.637),'88a6af',roughness=.5)
    sculpt('Back of neck',(0,.267,1.867),(.555,.439,.491),'77929f',roughness=.55)
    sculpt('Cream lower muzzle',(0,-.453,1.942),(.496,.278,.347),'d6d7c1',roughness=.48)
    for side in (-1,1):
        sculpt('Soft muzzle pad',(side*.207,-.603,2.079),(.263,.211,.208),'dde1cf',roughness=.5)
        eye('Seal',side,.368,-.474,2.351,'775833',.92,seal=True)
        for row in range(2):
            line('Sculpted brow wrinkle',[(side*.224,-.525,2.507+row*.055,.33),
                    (side*.361,-.504,2.54+row*.064),(side*.466,-.423,2.51+row*.056,.35)],
                 '6d8991',.022-row*.005,roughness=.53)
        for i,(px,pz) in enumerate(((.3,2.15),(.211,2.119),(.289,2.07),(.202,2.055),(.113,2.093))):
            sculpt('Muzzle freckles',(px*side,-.78+(i%2)*.007,pz),(.018,.013,.017),'7b8280')
        for i in range(3):
            z = 2.08+i*.049
            line('Fine tapering whisker',[(side*.305,-.765,z,.78),(side*.47,-.78,z+.01),
                    (side*.619,-.752,z+.041+(.037*i)),(side*(.785+i*.029),-.664,z+.067+.055*i,.09)],
                 'e7dfc9',.0125,roughness=.51)
    sculpt('Rounded seal nose',(0,-.791,2.193),(.157,.112,.095),'384554',roughness=.22)
    for side in (-1,1):
        sculpt('Nostril indentation',(side*.067,-.895,2.182),(.032,.012,.019),'26303a')
        line('Quiet crooked smile',[(0,-.749,2.003,.25),(side*.117,-.714,1.963),
             (side*.263,-.671,1.974),(side*.322,-.629,2.003,.32)],'59636b',.018,roughness=.5)
    beanie()


def beanie():
    shell('Dense knit crown', [
        (2.441,.689,.532,.068),(2.51,.696,.539,.068),(2.69,.654,.531,.12),
        (2.854,.562,.483,.149),(2.963,.419,.36,.174),(3.021,.283,.244,.181),
        (3.048,.087,.116,.187),
    ], ['be7e39','c48942','d19545','db9e4c','d99a4b','d69844'],steps=48)
    shell('Folded watch cap brim', [
        (2.438,.657,.529,.045),(2.46,.713,.57,.049),(2.512,.725,.578,.059),
        (2.626,.706,.569,.083),(2.652,.68,.550,.091),
    ], ['915923','b47837','b67939','ca8e45'],steps=56)
    for i in range(24):
        theta = i*math.tau/24
        p = []
        for j,z in enumerate((2.48,2.535,2.593,2.63)):
            x = math.cos(theta+.008*j)*(.722-.004*j)
            y = math.sin(theta+.008*j)*(.576-.004*j)+.052+.010*j
            p.append((x,y,z,(.48,.85,.8,.44)[j]))
        line('Rolled rib knitting',p, 'c8883f' if i%2 else 'd3964c',.02,roughness=.75)
    for i in range(12):
        phase = math.tau*i/12
        coords = []
        for j,(z,xr,yr,cy) in enumerate(((2.65,.674,.537,.097),(2.771,.616,.507,.128),
                   (2.878,.526,.456,.151),(2.969,.399,.340,.176),(3.026,.226,.199,.183),(3.047,.105,.101,.187))):
            a = phase + .042*j
            coords.append((math.cos(a)*xr,math.sin(a)*yr+cy,z,(.53,.72,.72,.67,.48,.23)[j]))
        line('Crown raised cable',coords,'e1a355',.021,roughness=.77)
    plate('Watch cap station patch',(.066,-.515,2.547),(.21,.04,.128),'a26c38',.027,angle=-.10)
    for x,r in ((.001,.027),(.054,.034),(.119,.027)):
        medallion('Embossed buoy marks',x,-.541,2.551,r,'e3bc81')


def area(name, position, target, energy, size, tint):
    data = bpy.data.lights.new(name, 'AREA')
    data.energy, data.shape, data.size, data.color = energy, 'DISK', size, tint
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = position
    obj.rotation_euler = (target-obj.location).to_track_quat('-Z','Y').to_euler()


def make_files(name, constructor):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    PALETTE.clear()
    constructor()
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    model = bpy.context.object
    model.name = name.title()
    bpy.context.scene.cursor.location = (0,0,0)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(OUTPUT/f'{name}.glb'),export_format='GLB',
                              use_selection=True,export_texcoords=False,export_cameras=False,
                              export_lights=False,export_animations=False)

    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 60
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = 480
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.quality = 92
    scene.view_settings.view_transform = 'AgX'
    scene.world = bpy.data.worlds.new('Neutral marina studio')
    scene.world.use_nodes = True
    ambient = scene.world.node_tree.nodes['Background'].inputs
    ambient[0].default_value = (.67,.8,1,1)
    ambient[1].default_value = .31
    look = Vector((0, -.04, 1.55))
    camera = bpy.data.cameras.new('Crew portrait')
    camera.type = 'ORTHO'
    camera.ortho_scale = 3.52
    camera_obj = bpy.data.objects.new('Camera', camera)
    bpy.context.collection.objects.link(camera_obj)
    camera_obj.location = (4.2,-8.5,3.78) if name=='kitt' else (-3.26,-8.9,3.85)
    camera_obj.rotation_euler = (look-camera_obj.location).to_track_quat('-Z','Y').to_euler()
    scene.camera = camera_obj
    area('Large key', (3.1,-4.8,5.4),look,490,4.2,(1,.91,.82))
    area('Open-water fill', (-4.3,-3.1,3.5),look,295,4.6,(.72,.83,1))
    area('Cool edge', (-2.8,3.5,4.9),look,430,3.2,(.6,.82,1))
    area('Warm overhead', (2,2.5,5.7),look,270,3.0,(1,.78,.57))
    scene.render.filepath = str(OUTPUT/f'{name}.webp')
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    OUTPUT.mkdir(parents=True, exist_ok=True)
    constructors = {'kitt':build_kitt, 'brine':build_brine}
    selected = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else constructors
    for character in selected:
        make_files(character, constructors[character])
