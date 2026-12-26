"""One atlas, exploded high/low pairs for relief, assembled pairs for contact."""
import bpy
import numpy as np
from mathutils import Vector

from proof import SMALL, WORK, PROP, TARGET, cycles, material

RES = {'chest':2048, 'letter':1536, 'quill':1536, 'key':768,
       'lavender':768, 'lavender_vase':768, 'sealing':1024}.get(PROP,1280)


def open_scene(name):
    bpy.ops.wm.open_mainfile(filepath=str(WORK/name),load_ui=False)


def join(obs):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = obs[0]
    for o in obs:
        o.select_set(True)
    bpy.ops.object.join()
    return bpy.context.object


def unwrap(low, high):
    assert [o.name.partition('.')[0] for o in low] == [o.name.partition('.')[0] for o in high]
    for ob in low:
        me = ob.data
        # The same id on disconnected vertices lets the single UV'd low follow the master.
        index = me.attributes.new('source', 'INT', 'POINT')
        for v in index.data:
            v.value = ob['pair']
    ob = join(low)
    ob.name = TARGET
    me = ob.data
    me.uv_layers.new(name='Atlas')
    bpy.context.scene.tool_settings.use_uv_select_sync = True
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.unwrap(method='ANGLE_BASED',margin=.0005)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    # Allow more area on the front and crown by reducing hidden and rear islands.
    uv = me.uv_layers.active.data
    from bpy_extras.mesh_utils import mesh_linked_uv_islands
    for island in mesh_linked_uv_islands(me):
        faces = [me.polygons[i] for i in island]
        if all(f.center.y>.060 for f in faces):
            scale = .37
        elif all(abs(f.center.x)>.255 for f in faces):
            scale = .62
        elif all(f.normal.y>.84 and f.center.y<-.137 for f in faces):
            scale = .27
        elif all(f.normal.z<-.96 for f in faces):
            scale = .23
        elif all(f.normal.z>.96 and f.center.z<.217 for f in faces):
            scale = .25
        else:
            continue
        for f in faces:
            for i in f.loop_indices:
                uv[i].uv *= scale
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', shape_method='CONVEX',
                            margin_method='FRACTION',margin=3.5/RES)
    bpy.ops.object.mode_set(mode='OBJECT')
    # Freeze diagonal choices before calculating tangent space.
    mod = ob.modifiers.new('Game topology','TRIANGULATE')
    mod.keep_custom_normals = True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    me = ob.data
    print('Triangles',len(me.polygons), 'pairs',len({a.value for a in me.attributes['source'].data}))
    assert len({a.value for a in me.attributes['source'].data})==len(high)
    assert len(me.polygons)<=9000
    uv = me.uv_layers.active.data
    areas = []
    for f in me.polygons:
        a,b,c = (uv[i].uv for i in f.loop_indices)
        areas.append(abs((b-a).cross(c-a))*.5)
    assert min(areas)>1e-13, 'Collapsed UV face'
    front = max((f for f in me.polygons if f.normal.y<-.99),key=lambda f:f.area)
    print('Occupancy',sum(areas),'front px/unit',RES*(areas[front.index]/front.area)**.5)
    return ob


def project_material(m, channel):
    nodes,links = m.node_tree.nodes,m.node_tree.links
    bs = nodes.get('Principled BSDF')
    if channel=='normal':
        return
    if channel=='colour':
        result = bs.inputs['Base Color'].links[0].from_socket if bs.inputs['Base Color'].is_linked else None
        if PROP=='chest' and m.name.startswith('Oiled'):
            # Feather the extra leather value into the arch, leaving the rear
            # and crown intact. The packed channels retain their colour ratios.
            point = nodes.new('ShaderNodeAttribute')
            point.attribute_name = 'rest'
            split = nodes.new('ShaderNodeSeparateXYZ')
            links.new(point.outputs['Vector'],split.inputs[0])
            gain = nodes.new('ShaderNodeMapRange')
            links.new(split.outputs['Y'],gain.inputs[0])
            gain.inputs['From Min'].default_value = -.135
            gain.inputs['From Max'].default_value = -.085
            gain.inputs['To Min'].default_value = 1.16
            gain.inputs['To Max'].default_value = 1
            scale = nodes.new('ShaderNodeVectorMath')
            scale.operation = 'SCALE'
            links.new(result,scale.inputs[0])
            links.new(gain.outputs[0],scale.inputs['Scale'])
            result = scale.outputs[0]
    elif channel=='curvature':
        # Two unused channels carry roughness and metalness at no extra ray cost.
        pack = nodes.new('ShaderNodeCombineColor')
        src = next((n for n in nodes if n.label=='Curvature'),None)
        if src:
            links.new(src.outputs[0],pack.inputs[0])
        else:
            pack.inputs[0].default_value = .5
        for i,name in enumerate(('Roughness','Metallic'),1):
            v = bs.inputs[name]
            if v.is_linked:
                links.new(v.links[0].from_socket,pack.inputs[i])
            else:
                pack.inputs[i].default_value = v.default_value
        result = pack.outputs[0]
    else:
        occ = nodes.new('ShaderNodeAmbientOcclusion')
        occ.samples = 8
        occ.inside = channel=='thickness'
        occ.only_local = occ.inside
        occ.inputs['Distance'].default_value = .014 if occ.inside else .026
        result = occ.outputs['AO']
    emit = nodes.new('ShaderNodeEmission')
    if result is None:
        emit.inputs[0].default_value = bs.inputs['Base Color'].default_value
    else:
        links.new(result,emit.inputs[0])
    links.new(emit.outputs[0],nodes.get('Material Output').inputs[0])


def bake(channel):
    open_scene('pairs.blend')
    s = cycles(1)
    if channel in ('ao','thickness'):
        # The AO node is sampled internally. Avoid compiling the Metal ray kernel twice.
        s.cycles.device = 'CPU'
    target = s.objects[TARGET]
    sources = [o for o in s.objects if o != target]
    if channel!='ao':
        # A nail touching a strap must never transfer its normal or colour to the strap.
        def shift(i):
            return Vector((i%12-6, i//12-5, 0))
        for o in sources:
            o.location = shift(o['pair'])
        ids = target.data.attributes['source'].data
        for v in target.data.vertices:
            v.co += shift(ids[v.index].value)
        target.data.update()
    # Cycles builds a bake pass per selected source. Join once, preserving the
    # local object coordinate for noise, tooling, and controlled wear.
    if PROP=='chest':
        for o in sources:
            rest = o.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
            for v in o.data.vertices:
                rest.data[v.index].vector = v.co
    source = join(sources) if len(sources)>1 else sources[0]
    print('Joined projection pair',len(source.data.polygons),flush=True)
    for m in set(source.data.materials):
        nodes, links = m.node_tree.nodes,m.node_tree.links
        for coord in [n for n in nodes if n.type=='TEX_COORD']:
            local = nodes.new('ShaderNodeAttribute')
            local.attribute_name = 'rest'
            for link in list(coord.outputs['Object'].links):
                links.new(local.outputs['Vector'],link.to_socket)
        project_material(m,channel)
    img = bpy.data.images.new(channel,RES,RES,alpha=True,float_buffer=True,is_data=True)
    target.data.materials.clear()
    m = material('Receiver',(.5,.5,.5),.5,0)
    target.data.materials.append(m)
    nodes = m.node_tree.nodes
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = img
    nodes.active = tex
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active = target
    # Stay inside the rolled lip on the cup. Allow extra travel for the bail
    # on the chest and the underside of the apple's shoulders.
    cage = {'chest':.0021, 'goblet':.00205, 'apple':.0023, 'candle':.00245,
            'brass_vase':.00195, 'brass_pot':.0023, 'letter':.00245, 'sealing':.00095, 'quill':.00092,
            'lavender':.0016, 'lavender_vase':.0016, 'key':.00135}[PROP]
    bpy.ops.object.bake(type='NORMAL' if channel=='normal' else 'EMIT',
        use_selected_to_active=True, use_clear=True, normal_space='TANGENT',
        cage_extrusion=cage, max_ray_distance=2.2*cage, margin=4, margin_type='EXTEND')
    rgba = np.empty(RES*RES*4,np.float32)
    img.pixels.foreach_get(rgba)
    rgba = rgba.reshape(RES,RES,4)
    seen = (np.abs(rgba[:,:,0]-.5)>1.e-6 if channel=='normal' else rgba[:,:,0]>0)
    print(channel,'coverage',round(seen.mean(),3),'mean',rgba[seen,:3].mean(axis=0))
    # Inward occlusion reaches zero through most of the thin, dried calyces.
    threshold = .04 if PROP.startswith('lavender') and channel=='thickness' else .12
    assert seen.mean()>threshold and np.isfinite(rgba).all() and np.std(rgba[:,:,0])>1.e-4
    np.save(WORK/(channel+'.npy'),rgba)


def fit(ob, size):
    if size is None:  # Chamberstick is already built to the wick's coordinates.
        return np.zeros(3), np.ones(3)
    bounds = np.array([v.co[:] for v in ob.data.vertices])
    low, high = bounds.min(axis=0), bounds.max(axis=0)
    centre = (high+low)*.5
    centre[2] = low[2]
    scale = np.array(size)/(high-low)
    print('Fit',scale,'base centre',centre)
    for v in ob.data.vertices:
        v.co = (v.co[:]-centre)*scale
    ob.data.update()
    return centre, scale


def export(size):
    open_scene('pairs.blend')
    ob = bpy.context.scene.objects[TARGET]
    fit(ob,size)
    ob.data.attributes.remove(ob.data.attributes['source'])
    ob.data.materials.clear()
    ob.data.materials.append(material('made',(1,1,1),1,1))
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(WORK/'mesh.glb'),export_format='GLB',use_selection=True,
                              export_texcoords=True,export_normals=True,export_tangents=True,
                              export_animations=False,export_cameras=False,export_lights=False)


def texture_data():
    # Build glTF channels from linear Cycles passes, in memory. Keep the original working
    # maps locally so that changing a packing decision never needs a new bake.
    def field(name):
        return np.load(WORK/(name+'.npy'),mmap_mode='r')

    def emit(field, name):
        # Tight turns at the wax lip and the cup's deepest dent can escape the
        # projection cage. Fill short holes on the same ring in all three maps.
        charts = {'goblet':(.42,.215,.986,.569),'candle':(.01,.502,.461,.989)}
        if PROP in charts:
            x,y,u,v = (round(q*RES) for q in charts[PROP])
            chart = np.s_[y:v,x:u]
            misses = empty[chart]
            assert misses.sum()<150
            for j in np.flatnonzero(misses.any(axis=1)):
                gap = np.flatnonzero(misses[j])
                good = np.flatnonzero(~misses[j])
                assert np.diff(good).max()<=10 and gap[0]>0 and gap[-1]<good[-1]
                for values in field[chart][j].T:
                    values[gap] = np.interp(gap,good,values[good])
            if name=='colour':
                print('Filled',misses.sum(),'missed texels on curved profile')
                assert field[chart].max(axis=2).min()>.025
        if PROP=='apple':
            # The skin occupies a single cylinder. Continue the painted surface
            # into both margins before filtering for WebP and the game's mipmaps.
            rows = slice(round(.124*RES),round(.988*RES))
            left,right = round(.012*RES),round(.988*RES)
            field[rows,:left] = field[rows,right-left:right]
            field[rows,right:] = field[rows,left:left+RES-right]
        np.rint(np.clip(field[::-1],0,1)*255).astype('uint8').tofile(WORK/(name+'.rgb'))

    crm,ao = field('curvature'),field('ao')
    normal = field('normal')
    raw = normal[:,:,:3].copy()
    raw[(normal[:,:,3]<.5)|(raw[:,:,2]<.34)] = [.5,.5,1]
    colour = field('colour')
    rgb = colour[:,:,:3].copy()
    # Cycles returns opaque black outside its dilated islands on Metal.
    empty = (rgb.max(axis=2)<1.e-6)
    # Protect the grain that would otherwise disappear twice, first under the
    # reduction filter and then in WebP. Stay in albedo, never add AO here.
    red = rgb[:,:,0]
    near = sum(np.roll(red,d,i) for i in (0,1) for d in (-3,-1,1,3))*.125
    detail = np.clip((red-near)/np.maximum(.05,near),-.23,.23)
    detail[empty] = 0
    orm = crm[:,:,:3].copy()
    orm[:,:,0] = np.where(ao[:,:,3]>.5,ao[:,:,0],1)
    if PROP=='chest':
        # Reduce tiny pore normals, keeping the steep pressed rules and turn-ins.
        calf = (crm[:,:,2]<.15) & (crm[:,:,1]>.22) & (crm[:,:,1]<.94)
        xy = raw[calf,:2]-.5
        xy *= (.65+.35*np.clip(23*(xy**2).sum(axis=1),0,1))[:,None]
        raw[calf,:2] = xy+.5
        raw[calf,2] = .5+np.sqrt(np.maximum(0,.25-(xy**2).sum(axis=1)))
        rgb[calf] *= [1.54,1.43,1.43]
        # The polished bevels of the forged bands catch the moving light.
        # Exclude the stud caps, recessed iron and blackened throat of the lock.
        steel = (crm[:,:,2]>.77) & (red<.23)
        slope = np.linalg.norm(raw[:,:,:2]-.5,axis=2)
        edge = np.clip((slope-.09)*4,0,1)*np.clip((crm[:,:,0]-.45)*8,0,1)*steel
        rgb[steel] *= [1.12,1.39,1.54]
        rgb += edge[:,:,None]*[.21,.20,.18]
        orm[:,:,1] = np.maximum(.25,orm[:,:,1]-.12*edge)
    if PROP in SMALL:
        from small import finish_maps
        finish_maps(rgb,raw,orm,empty)
    else:
        rgb *= (1+.72*detail[:,:,None])
    rgb[empty] = [.070,.041,.022]
    emit(raw,'normal')
    emit(np.where(rgb<.0031308,12.92*rgb,1.055*np.maximum(rgb,0)**(1/2.4)-.055),'colour')
    # The occlusion is sampled at the game's indirect-light scale.
    orm[:,:,0] = .16+.84*orm[:,:,0]
    orm[empty] = [1,.55,0]
    emit(orm,'orm')
