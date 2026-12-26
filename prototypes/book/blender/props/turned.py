"""Ring meshes in thousandths of a desk unit. The seam faces away from the book."""
import sys
import bpy
import numpy as np
from math import tau
from proof import SMALL, WORK, TARGET, PROP, material, render
from atlas import open_scene, join, bake, export, texture_data


def profile(knots, segments, high, seam=tau/4, inside=None):
    # Both surfaces pass through the same stations. Sample a cubic by arc length
    # between stations on the master, leaving the game silhouette under control.
    p = np.array(knots, dtype=float)
    lengths = np.linalg.norm(np.diff(p,axis=0),axis=1)
    if high:
        tangent = np.gradient(p,axis=0)
        tangent /= np.linalg.norm(tangent,axis=1)[:,None]
        rows = []
        for i,d in enumerate(lengths):
            t = np.arange(0,1,1/max(4,int(d*1.35)))[:,None]
            curve = p[i]+(p[i+1]-p[i])*t*t*(3-2*t)+d*t*(1-t)*((1-t)*tangent[i]-t*tangent[i+1])
            if inside is not None and i>=inside:
                # Keep the inner wall within the cage on the long chords down
                # to the bowl floor, without casting through the other wall.
                curve = .52*curve+.48*(p[i]+(p[i+1]-p[i])*t)
            rows.append(curve)
        p = np.vstack([*rows,p[-1]])
    a = seam+tau*np.arange(segments)/segments
    return np.broadcast_arrays(p[:,0,None],p[:,1,None],a)


def noise(a,z,n,h,seed):
    # Value noise on a cylinder. n is an integer, so every octave wraps exactly.
    x,y = n*a/tau,z/h
    ix,iy = np.floor(x).astype(int), np.floor(y).astype(int)
    tx,ty = x-ix,y-iy
    tx,ty = tx*tx*(3-2*tx),ty*ty*(3-2*ty)
    g = np.random.default_rng(seed).uniform(-1,1,(np.ptp(iy)+2,n))
    iy -= iy.min()
    def row(j):
        return g[j,ix%n]*(1-tx)+g[j,(ix+1)%n]*tx
    return row(iy)*(1-ty)+row(iy+1)*ty


def finish(me, colour, rough, metallic):
    # Displacement and finish come from the same fields on the dense model.
    mat = material(me.name,(.5,.5,.5),.5,0)
    me.materials.append(mat)
    nodes,links = mat.node_tree.nodes,mat.node_tree.links
    bs = nodes.get('Principled BSDF')
    for key,field in [('Base Color',colour),('Roughness',rough),('Metallic',metallic)]:
        if np.isscalar(field):
            bs.inputs[key].default_value = field
            continue
        vector = key=='Base Color'
        data = me.attributes.new(key,'FLOAT_VECTOR' if vector else 'FLOAT','POINT')
        data.data.foreach_set('vector' if vector else 'value',np.clip(field,0,1).astype('f').ravel())
        attr = nodes.new('ShaderNodeAttribute')
        attr.attribute_name = key
        links.new(attr.outputs['Vector' if vector else 'Fac'],bs.inputs[key])
    geom = nodes.new('ShaderNodeNewGeometry')
    cv = nodes.new('ShaderNodeMapRange')
    cv.label = 'Curvature'
    cv.inputs['From Min'].default_value = .45
    cv.inputs['From Max'].default_value = .55
    links.new(geom.outputs['Pointiness'],cv.inputs['Value'])


def rings(name,xyz,high,charts,caps,finish_fields=None):
    """UV charts are (first, last, u0, v0, width, height), caps (u,v,r)."""
    coords = np.stack(xyz,axis=-1)*.001
    rows,n,_ = coords.shape
    idx = np.arange(rows*n).reshape(rows,n)
    nxt = np.roll(idx,-1,axis=1)
    sides = np.stack([idx[:-1],nxt[:-1],nxt[1:],idx[1:]],axis=-1).reshape(-1,4)
    if caps is None:  # Sweep the finger ring back onto its first row.
        sides[sides >= (rows-1)*n] -= (rows-1)*n
        faces = sides.tolist()
    else:
        faces = sides.tolist()+[idx[0,::-1].tolist(),idx[-1].tolist()]
    me = bpy.data.meshes.new(name)
    me.from_pydata((coords if caps else coords[:-1]).reshape(-1,3).tolist(),[],faces)
    me.update()
    smooth = np.ones(len(faces),dtype=bool)
    if caps:
        smooth[-2:] = False
    me.polygons.foreach_set('use_smooth',smooth)
    ob = bpy.data.objects.new(name,me)
    bpy.context.collection.objects.link(ob)
    if high:
        finish(me,*(finish_fields if caps else [v[:-1] if not np.isscalar(v) else v for v in finish_fields]))
        return ob
    uv = me.uv_layers.new(name='Atlas').data
    assert sum(last-first for first,last,*_ in charts)==rows-1
    for first,last,x,y,w,h in charts:
        lengths = np.linalg.norm(np.diff(coords[first:last+1],axis=0),axis=2).mean(axis=1)
        v = y+h*np.r_[0,np.cumsum(lengths)]/lengths.sum()
        for j in range(last-first):
            for i in range(n):
                u0,u1 = x+w*i/n,x+w*(i+1)/n
                face = me.polygons[(j+first)*n+i]
                for k,point in zip(face.loop_indices,[(u0,v[j]),(u1,v[j]),(u1,v[j+1]),(u0,v[j+1])]):
                    uv[k].uv = point
    for face,(x,y,r) in zip(me.polygons[-2:],caps or []):
        for k in face.loop_indices:
            a = tau*(me.loops[k].vertex_index%n)/n
            uv[k].uv = x+r*np.cos(a),y+r*np.sin(a)
    return ob


def save(name):
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.preferences.filepaths.file_preview_type = 'NONE'
    bpy.ops.wm.save_as_mainfile(filepath=str(WORK/name),compress=True)


def build(model,size):
    stage = sys.argv[-1]
    # One relay slot for a small turned piece. Each bake reopens the clean
    # pair file, so these steps also work in separate Blender processes.
    stages = ('sculpt','unwrap','normal','colour','curvature','ao','thickness','export')
    for step in (stages if stage=='asset' else [stage]):
        run_stage(step,model,size)


def run_stage(stage,model,size):
    if stage=='sculpt':
        bpy.ops.wm.read_factory_settings(use_empty=True)
        for i,ob in enumerate(model(True)):
            ob['pair'] = i
            print('Master',ob.name,sum(len(p.vertices)-2 for p in ob.data.polygons),'triangles')
        save('master.blend')
    elif stage=='unwrap':
        open_scene('master.blend')
        masters = sorted(bpy.context.scene.objects,key=lambda o:o['pair'])
        parts = model(False)
        assert [o.name.partition('.')[0] for o in parts]==[o.name for o in masters]
        for i,ob in enumerate(parts):
            ids = ob.data.attributes.new('source','INT','POINT')
            for v in ids.data:
                v.value = i
        ob = join(parts) if len(parts)>1 else parts[0]
        ob.name = TARGET
        bpy.ops.object.select_all(action='DESELECT')
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        mod = ob.modifiers.new('Game topology','TRIANGULATE')
        bpy.ops.object.modifier_apply(modifier=mod.name)
        me = ob.data
        uv = me.uv_layers.active.data
        areas = []
        for f in me.polygons:
            a,b,c = (uv[k].uv for k in f.loop_indices)
            areas.append(abs((b-a).cross(c-a))*.5)
        print(TARGET,len(areas),'triangles, UV coverage',sum(areas))
        assert min(areas)>1e-12 and sum(areas)<1
        if PROP not in SMALL:
            assert len(areas)<={'goblet':4000,'apple':2500,'candle':6000,'brass_vase':4000,'brass_pot':3000}[PROP]
        save('pairs.blend')
    elif stage in ('normal','ao','thickness','curvature','colour'):
        bake(stage)
    elif stage=='export':
        export(size)
        texture_data()
    elif stage in ('high','low'):
        render(stage,size)
    else:
        raise ValueError(stage)
