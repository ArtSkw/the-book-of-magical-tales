"""Stationary light rig. Coordinates in desk units, chest-local, front is -Y."""
from math import sin, cos
from pathlib import Path
import os
import sys
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[4]
SMALL = {'letter': 'Sealed letter', 'sealing': 'Sealing set', 'key': 'Coffer key',
         'quill': 'Goose quill', 'lavender': 'Dried lavender', 'lavender_vase': 'Vase lavender'}
PROP = sys.argv[-2] if sys.argv[-2] in SMALL else next(Path(arg).stem for arg in sys.argv if Path(arg).name in
            ('chest.py', 'goblet.py', 'apple.py','candle.py','brass_vase.py','brass_pot.py'))
TARGET = {**SMALL, 'chest':'Coffer', 'goblet':'Footed cup', 'apple':'Orchard apple',
          'candle':'Chamberstick', 'brass_vase':'Vase', 'brass_pot':'Lidded pot'}[PROP]
# The review relay runs as a separate process. It may pass the directory
# before the prop and stage when it does not inherit the caller's environment.
folder = sys.argv[sys.argv.index('--review')+1] if '--review' in sys.argv else os.environ['SCENE_REVIEW']
REVIEW = ROOT / folder
WORK = REVIEW / 'work' / ('small' if PROP in SMALL else 'still' if PROP in ('apple','goblet') else 'light') / PROP
WORK.mkdir(parents=True, exist_ok=True)
OUT = REVIEW / 'out' / ('small2-final' if PROP in SMALL else 'still-final' if PROP=='apple' else 'light-final')


def cycles(samples):
    prefs = bpy.context.preferences.addons['cycles'].preferences
    if 'METAL' in {i[0] for i in prefs.get_device_types(bpy.context)}:
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == 'METAL'
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'GPU' if any(d.use and d.type != 'CPU' for d in prefs.devices) else 'CPU'
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.denoising_prefilter = "ACCURATE"
    s.cycles.max_bounces = 5
    return s


def material(name, color, rough, metal):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    return m


def studio(samples=12):
    s = cycles(samples)
    s.world = bpy.data.worlds.new('Study')
    s.world.color = (.12, .083, .056)
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    bpy.ops.mesh.primitive_plane_add(size=24, location=(0, 0, -.00002))
    bpy.context.object.data.materials.append(material('Desk', (.081, .031, .014), .65, 0))

    def lamp(name, xyz, energy, color, size, kind='AREA'):
        bpy.ops.object.light_add(type=kind, location=xyz)
        ob = bpy.context.object
        ob.name = name
        ob.data.energy = energy
        ob.data.color = color
        if kind == 'POINT':
            ob.data.shadow_soft_size = size
        else:
            ob.rotation_euler = (Vector((0, 0, .18))-ob.location).to_track_quat('-Z', 'Y').to_euler()
            ob.data.shape = 'DISK'
            ob.data.size = size

    c, t = cos(.35), sin(.35)
    lamp('Candle', (-3.09*c+.4*t, -3.09*t-.4*c, .385), 172, (1, .53, .24), .023, 'POINT')
    lamp('Ceiling', (-.55, -.25, 1.36), 7.5, (1, .70, .44), 1.35)
    lamp('Pages', (.18, -1.02, .38), 2.4, (1, .78, .56), .85)
    lamp('Moon', (.74, .6, .9), 4, (.44, .6, 1), .65)
    bpy.ops.object.camera_add()
    s.camera = bpy.context.object
    s.camera.data.clip_start = .005


def picture(path, kind='still', factor=1):
    s = bpy.context.scene
    # Inverse fit to the goblet rim, apple and chest corners of before/right-still.
    pos, target, wh, focal = (.2113, -2.364, .905), (0, 0, .177), (672, 510), 2409
    if PROP=='goblet':
        pos, target, wh, focal = (-.24,-1.05,.486), (0,0,.175), (410,546), 952
    if PROP=='apple':
        pos, target, wh, focal = (-.57,-.39,.585), (0,0,.09), (524,492), 1700
    if kind == 'detail':
        pos, target, wh, focal = (-.385, -.695, .405), (-.069, -.139, .211), (1056, 760), 2230
    if kind == 'end':
        pos, target, wh, focal = (-.95, -1.19, .81), (0, 0, .17), (848, 650), 1640
    cam = s.camera
    cam.location = pos
    cam.rotation_euler = (Vector(target)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    cam.data.lens = focal*cam.data.sensor_width/wh[0]
    s.render.resolution_x, s.render.resolution_y = [int(x*factor) for x in wh]
    s.render.resolution_percentage = 100
    s.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def render(stage, size):
    from atlas import open_scene, fit
    OUT.mkdir(parents=True,exist_ok=True)
    if stage=='high':
        open_scene('pairs.blend')
        proxy = bpy.context.scene.objects[TARGET]
        centre, scale = fit(proxy,size)
        proxy.hide_render = True
        for o in bpy.context.scene.objects:
            if o != proxy:
                o.scale = scale
                o.location = -centre*scale
        studio(28)
        picture(WORK/'high.png',factor=2)
        return
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(WORK/'proof.glb'))
    ob, = [o for o in bpy.context.scene.objects if o.type=='MESH']
    print('Decoded GLB triangles',len(ob.data.polygons))
    assert len(ob.data.polygons)<=9000
    studio(24)
    if stage=='low':
        picture(WORK/'low.png',factor=2)
    elif stage=='detail':
        picture(WORK/'close-up.png','detail')
        picture(WORK/'end.png','end')
    elif stage=='wire':
        m = material('Wire',(.4,.25,.13),.65,0)
        nodes, links = m.node_tree.nodes, m.node_tree.links
        wire = nodes.new('ShaderNodeWireframe')
        wire.use_pixel_size = True
        wire.inputs[0].default_value = .85
        mix = nodes.new('ShaderNodeMixRGB')
        mix.inputs[1].default_value = (.61,.48,.32,1)
        mix.inputs[2].default_value = (.012,.005,.002,1)
        links.new(wire.outputs[0],mix.inputs[0])
        links.new(mix.outputs[0],nodes.get('Principled BSDF').inputs['Base Color'])
        ob.data.materials[0] = m
        bpy.context.scene.cycles.use_denoising = False
        picture(WORK/'wireframe.png','end',factor=2)
