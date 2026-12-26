"""Project unrolled relief in thousandths of a book unit onto a game surface."""
import bpy
import numpy as np


def bake(height, solids, size):
    """Selected-to-active transfer, with the turnings present only for AO."""
    scene = bpy.context.scene
    W, H = size
    for ob in scene.objects:
        ob.hide_render = True
    bpy.ops.object.select_all(action='DESELECT')
    h, w = height.shape
    yy, xx = np.indices((h,w), dtype='f')
    mesh = bpy.data.meshes.new('Tooling high relief')
    mesh.vertices.add(w*h)
    xyz = np.stack(((xx+.5)*(W/w), (yy+.5)*(H/h), height),2).astype('f')*.001
    mesh.vertices.foreach_set('co', xyz.ravel())
    start = np.arange(w*h,dtype='i').reshape(h,w)[:-1,:-1].ravel()
    mesh.loops.add(len(start)*4)
    mesh.loops.foreach_set('vertex_index', (start[:,None]+np.array([0,1,w+1,w],'i')).ravel())
    mesh.polygons.add(len(start))
    mesh.polygons.foreach_set('loop_start', np.arange(len(start),dtype='i')*4)
    mesh.polygons.foreach_set('use_smooth', np.ones(len(start), dtype=bool))
    mesh.update(calc_edges=True)
    obj = bpy.data.objects.new('Relief master', mesh)
    scene.collection.objects.link(obj)
    obj.select_set(True)
    print('High master triangles', len(mesh.loop_triangles))
    # The low plate faces share this UV plane. 16 mm clears the capped
    # socket blockers. Cast back through the deepest chasing at -2 mm.
    bpy.ops.mesh.primitive_plane_add(size=1, location=(W*.0005,H*.0005,0))
    low = bpy.context.object
    low.scale = (W*.001,H*.001,1)
    # Bake in the same tangent frame as the exported faces. Leaving
    # the projection plane scaled squashes the horizontal normal terms.
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.select_set(True)
    target = bpy.data.materials.new('Unrolled faces')
    target.use_nodes = True
    low.data.materials.append(target)
    nodes = target.node_tree.nodes
    tex = nodes.new('ShaderNodeTexImage')
    nodes.active = tex
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    if bpy.app.build_options.cycles and prefs.get_devices_for_type('METAL'):
        prefs.compute_device_type = 'METAL'
        for device in prefs.devices:
            device.use = device.type == 'METAL'
        scene.cycles.device = 'GPU'

    def transfer(kind, samples):
        image = bpy.data.images.new(kind,w,h,alpha=False,float_buffer=True)
        image.colorspace_settings.name = 'Non-Color'
        tex.image = image
        scene.cycles.samples = samples
        bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=.016,
                            max_ray_distance=.021, margin=2, normal_space='TANGENT')
        data = np.empty((h,w,4),dtype='f')
        image.pixels.foreach_get(data.ravel())
        print('Cycles', kind, data[:,:,:3].mean(axis=(0,1)))
        return data[:,:,:3]

    normals = transfer('NORMAL',1)*2-1
    assert normals[:,:,2].mean() > .78
    if solids is not None:
        xyz[:,:,2] += solids*.001
        mesh.vertices.foreach_set('co', xyz.ravel())
        mesh.update()
    ao = transfer('AO',16)[:,:,0]
    assert .4 < ao.mean() < .999
    for axis in (0,1):
        ao = .5*ao+.25*(np.roll(ao,1,axis)+np.roll(ao,-1,axis))
    return normals,ao
