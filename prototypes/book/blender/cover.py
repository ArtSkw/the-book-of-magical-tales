"""Blender 5.2 --background --factory-startup --python cover.py

Press the existing cover dies into calf. Keep the approved painted WebP,
including the exact space used by the runtime lettering. Units are 1/1000
of one leaf width. Image arrays run from foot to head, like Blender UVs.
"""
from pathlib import Path
import sys
import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from project_relief import bake

assets = Path(__file__).resolve().parents[3] / 'public/assets/book3d'
bpy.ops.wm.read_factory_settings(use_empty=True)


def read(name):
    image = bpy.data.images.load(str(assets/'textures'/(name+'.webp')))
    image.colorspace_settings.name = 'Non-Color'
    w, h = image.size
    pixels = np.empty((h,w,4), dtype='f')
    image.pixels.foreach_get(pixels.ravel())
    return pixels[:,:,:3]


def save(name, rgb, quality):
    h,w,_ = rgb.shape
    image = bpy.data.images.new(name,w,h,alpha=False,float_buffer=True)
    image.colorspace_settings.name = 'Non-Color'
    rgba = np.ones((h,w,4),dtype='f')
    rgba[:,:,:3] = np.clip(rgb,0,1)
    image.pixels.foreach_set(rgba.ravel())
    scene = bpy.context.scene
    scene.view_settings.view_transform = 'Raw'
    scene.view_settings.look = 'None'
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.quality = quality
    path = assets/'made'/(name+'.webp')
    image.save_render(str(path),scene=scene)
    print(path.name, w,h, path.stat().st_size)


def blur(x, n=1):
    for _ in range(n):
        for axis in (0,1):
            x = .5*x + .25*(np.roll(x,-1,axis)+np.roll(x,1,axis))
    return x


def sat(x):
    return np.clip(x,0,1)


def cover():
    art = read('cover_diff')
    r,g,b = art.transpose(2,0,1)
    y,x = np.indices(r.shape,dtype='f')
    u,v = (x+.5)/r.shape[1], (y+.5)/r.shape[0]
    grain = read('leather_rough')[:,:,1]
    pore = grain[(y*1.17).astype(int)%512,(x*1.17).astype(int)%512]-.65
    rng = np.random.default_rng(1520)
    flecks = rng.standard_normal(x.shape,dtype='f')
    scuff = blur(flecks,8)*7
    # Use the hue of the original paint to separate the rose, sage and blue
    # petals from foil even where the compressed metal channel has bled.
    die = read('cover_orm')[:,:,2]
    foil = sat((die-.08)*1.32)*sat((g-b-.035)*10)*sat((r-g+.04)*12)
    petal = (1-foil)*sat((np.maximum(r,b)-.31)*8)
    edge = np.minimum(np.minimum(u,1-u)*1058,np.minimum(v,1-v)*1484)
    thumb = np.exp(-((u-.92)**2/.019+(v-.5)**2/.055))
    rub = sat(1-edge/85+.19*scuff+.11*flecks+thumb)
    loss = sat(1.7*(rub+.32*flecks+.23*scuff-.98))
    # The broad compressed bed, then the narrow finishing tool and the
    # lip of displaced leather. Paint follows the texture of the hide.
    bed = blur(foil,3)
    joint = np.exp(-((x-8+.35*scuff)/3.3)**2)
    height = -1.65*bed + .65*(blur(bed,7)-bed) + .28*blur(petal) - 2.8*joint
    height += (.54*pore+.063*flecks+.063*scuff)*(1-.66*bed) + .085*foil*flecks
    normal,ao = bake(height,None,(1058,1484))
    curve = np.gradient(normal[:,:,0],axis=1)+np.gradient(normal[:,:,1],axis=0)
    thickness = 4+height
    metal = foil*(1-loss*.94)
    rough = .63+.17*pore-.15*rub+.085*petal
    rough = rough*(1-metal)+metal*(.316+.062*scuff+.053*flecks-.05*curve)
    shade = sat(ao-.12*sat((3.9-thickness)*.6)-.2*joint)
    save('calf',.5+.5*normal,85)
    save('tooling',np.stack([shade,np.clip(rough,.21,.86),metal],2),86)


def sprig(x, y):
    """The three shoots above the cover's blue flower, struck back to back.
    x runs up the stem in each half of a panel, y out to either side."""
    x,y = abs(x),abs(y)
    def leaf(a,b,c,d,width):
        # A tapered lance. The graver cuts a fine vein short of the tip.
        length = np.hypot(c-a,d-b)
        along = ((x-a)*(c-a)+(y-b)*(d-b))/length
        cross = ((y-b)*(c-a)-(x-a)*(d-b))/length
        t = sat(along/length)
        if d:
            cross += np.sin(t*np.pi)*1.5
        radius = width*np.sin(t*np.pi)**.8
        vein = sat(1.69-abs(cross)) * sat((.81-t)*9)
        return sat(radius+.48-abs(cross))*sat(radius*2)*(1-.9*vein)

    stem = sat(1.82-y)*sat(62-x)
    # The long bowed side branches and their forked tips.
    branch = sat(1.75-abs(y-.026*(x-9)**2)*.62)*sat(x-10)*sat(46-x)
    return np.maximum.reduce([
        stem, branch, sat(5-np.hypot(x,y)),
        leaf(54,0,85,0,5.2), leaf(48,1,71,16,5.0),
        leaf(34,17,40,47,5.2), leaf(41,28,63,45,5.3),
        leaf(44,30,65,28,4.0), leaf(19,5,21,24,3.8),
    ])


def spine():
    # Unroll the back in the same units as the board. The five large
    # profiles are in the deforming mesh. Only the nips are in the bake.
    h,w = 1536,320
    y,x = np.indices((h,w),dtype='f')
    u,v = (x+.5)/w,(y+.5)/h
    grain = read('leather_rough')[:,:,1]
    pore = grain[y.astype(int)%512,x.astype(int)]-.65
    rng = np.random.default_rng(1521)
    fleck = rng.standard_normal(x.shape,dtype='f')
    patch = blur(fleck,14)*8
    bell = lambda d,k: np.exp(-(d/k)**2)
    edge = np.minimum(v,1-v)*1496
    joint = np.minimum(u,1-u)*245
    bands = [0,.2,.35,.5,.65,.8,1]
    cord = np.min([abs(v-b)*1496 for b in bands[1:-1]],axis=0)
    centre = np.min([abs(v-(a+b)/2)*1496 for a,b in zip(bands,bands[1:])],axis=0)
    side = (u-.5)*245
    rule = np.minimum(cord,edge)+.10*patch
    fillets = sat(1.93-abs(rule-29)) + sat(1.27-abs(rule-36))
    foil = np.maximum(sprig(side,.88*centre+.19*patch),fillets*sat((joint-18)/3))
    # Smooth leather over cord, pinched at the foot. The joint is a
    # single deep groove with just the rolled lip burnished.
    band = bell(cord,19)
    crest = bell(cord,7+.72*patch)
    crease = bell(cord-19,2.5)+bell(edge-16,2.3)+bell(joint-10,3.2)
    rub = crest+.33*bell(joint-16,3)+.75*bell(edge-6,8)
    tooth = (1-.6*band)*(1-.4*bell(joint,16))
    bed = blur(foil)
    height = (.65*pore+.087*fleck+.09*patch)*tooth*(1-.64*bed)
    height += -1.82*bed+.65*(blur(bed,7)-bed)-1.48*crease
    normal,ao = bake(height,None,(245,1496))

    # Wear breaks the gold at the crown but leaves the impression.
    lost = sat((.29*fleck+.21*patch+.4*bell(side,42)-.25)*1.25)
    metal = foil*(1-lost)
    hide = [54,32,28]+rub[...,None]*[55,42,30]
    hide += ((pore*50+fleck*5+patch*5)*tooth-12*crease)[...,None]
    albedo = hide*(1-metal[...,None])+metal[...,None]*[194,134,63]
    rough = (.64+.15*pore*tooth-.19*rub)*(1-metal) + (.33+.047*patch+.04*fleck)*metal
    shade = sat(ao-.15*bed-.35*crease-.2*blur(bed,12))
    save('spine_diff',albedo/255,84)
    save('spine_nor',.5+.5*normal,83)
    save('spine_orm',np.stack([shade,np.clip(rough,.21,.86),metal],2),83)
    assert sum((assets/'made'/f'spine_{m}.webp').stat().st_size
               for m in ('diff','nor','orm')) <= 300000


if '--spine' in sys.argv:
    spine()
else:
    cover()
