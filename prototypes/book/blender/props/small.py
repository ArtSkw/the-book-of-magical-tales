"""Small desk pieces. Blender coordinates in thousandths, +Z up, -Y towards the reader."""
import sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy
import numpy as np
from numpy import cos,sin,pi,exp,clip
from proof import PROP, WORK
from turned import finish, build


def bell(x,w):
    return exp(-(x/w)**2)


def grid(name, xyz, fields, uv=None):
    """Rectangular patch with optional UVs on the game mesh."""
    p = np.stack(np.broadcast_arrays(*xyz),axis=-1)*.001
    rows,n,_ = p.shape
    idx = np.arange(rows*n).reshape(rows,n)
    def faces(t):
        return np.stack((t[:-1,:-1],t[:-1,1:],t[1:,1:],t[1:,:-1]),axis=2)
    me = bpy.data.meshes.new(name)
    me.from_pydata(p.reshape(-1,3).tolist(),[],faces(idx).reshape(-1,4).tolist())
    me.update()
    me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool))
    obj = bpy.data.objects.new(name,me)
    bpy.context.collection.objects.link(obj)
    if fields is not None:
        finish(me,*fields)
    if uv is not None:
        uvdata = np.stack(np.broadcast_arrays(*uv),axis=-1)
        assert uvdata.shape[:2]==idx.shape
        me.uv_layers.new(name='Atlas').data.foreach_set('uv',faces(uvdata).astype('f').ravel())
    return obj


def flower(r,a):
    """A single six-petal punch. Radius in units of the matrix face."""
    d = (a-.3+pi/6)%(pi/3)-pi/6
    x,y = r*cos(d),r*sin(d)
    lobes = ((x-.433)/.285)**2+(y/(.111+.126*x))**2
    petals = clip(1-lobes,0,1)**.66
    vein = bell(y,.026)*bell(x-.46,.18)
    heart = clip(1-(r/.139)**2,0,1)**.58
    border = bell(r-.865,.037)
    dots = bell(r-.642,.046)*bell(abs(d)-pi/6,.066)
    return petals*(1-.34*vein)+heart+.57*border+.55*dots


def finish_maps(rgb,normal,orm,empty):
    # A few texels outside each chart keep the minified edges the same colour as the face.
    if PROP=='sealing':
        assert not empty[515:990,21:470].any(), 'Missed wax projection'
    if PROP=='quill':
        # The unbroken web has a matte finish. Compress the microgeometry
        # on its broad charts before filtering to keep space for the barbs.
        web = np.s_[:,:round(.73*len(rgb))]
        normal[web] = [.5,.5,1]+.31*(normal[web]-[.5,.5,1])
        orm[web] = [1,.81,0]+.28*(orm[web]-[1,.81,0])
    if PROP.startswith('lavender'):
        # These buds are only a few pixels high in the book. Keep the
        # broad normals and ease the contrast in tight folds before filtering.
        tips = np.s_[:round(.71*len(rgb))]
        normal[tips] = [.5,.5,1]+.28*(normal[tips]-[.5,.5,1])
        orm[tips] = [.98,.81,0]+.39*(orm[tips]-[.98,.81,0])
        from lavender import bud_maps
        bud_maps(rgb,normal,orm,empty)
    if PROP=='letter':
        from letter import handwriting
        handwriting(rgb)
    for _ in range(6):
        for axis in (0,1):
            for d in (-1,1):
                dest = empty & ~np.roll(empty,d,axis)
                src = np.roll(dest,-d,axis)
                for field in (rgb,normal,orm):
                    field[dest] = field[src]
                empty[dest] = False


if __name__=='__main__':
    from importlib import import_module
    build(import_module('lavender' if PROP=='lavender_vase' else PROP).model,None)
    if PROP.startswith('lavender') and sys.argv[-1] in ('asset','export'):
        from lavender import stretch_charts
        stretch_charts(bpy.context.view_layer.objects.active.data)
        # The two sides of each flower share UVs. Export without tangents:
        # otherwise Blender duplicates the whole rim for the opposite sign.
        # The book derives its tangent frame per fragment for these props.
        bpy.ops.export_scene.gltf(filepath=str(WORK/'mesh.glb'),export_format='GLB',use_selection=True,
                                  export_texcoords=True,export_normals=True,export_tangents=False,
                                  export_animations=False,export_cameras=False,export_lights=False)
