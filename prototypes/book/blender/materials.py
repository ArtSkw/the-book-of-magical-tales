"""Blender 5.2 --background --factory-startup --python materials.py
Surface bakes for the fore-edge and the workbench, in book coordinates.
"""
import bpy
import numpy as np
from pathlib import Path

dest = Path(__file__).resolve().parents[3] / 'public/assets/book3d/made'
dest.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(1483)
pi = np.pi


def save(name, rgb, quality):
    h,w,_ = rgb.shape
    im = bpy.data.images.new(name, w,h, alpha=False, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    data = np.ones((h,w,4),dtype='f')
    data[:,:,:3] = np.clip(rgb,0,1)
    im.pixels.foreach_set(data.ravel())
    scene = bpy.context.scene
    scene.view_settings.view_transform = 'Raw'
    scene.view_settings.look = 'None'
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.quality = quality
    im.save_render(str(dest/(name+'.webp')),scene=scene)
    print(name, w,h, (dest/(name+'.webp')).stat().st_size)


def sat(x):
    return np.clip(x,0,1)


def noise(u,v,nx,ny):
    """Bilinear tile at a given density, periodic in both directions."""
    grid = rng.normal(size=(ny,nx))
    x,y = u*nx,v*ny
    i,j = np.floor(x).astype(int), np.floor(y).astype(int)
    s,t = x-i,y-j
    return ((1-s)*grid[j%ny,i%nx]+s*grid[j%ny,(i+1)%nx])*(1-t) + ((1-s)*grid[(j+1)%ny,i%nx]+s*grid[(j+1)%ny,(i+1)%nx])*t


def normal(height,dx,dy):
    x = (np.roll(height,1,1)-np.roll(height,-1,1))/(2*dx)
    y = (np.roll(height,1,0)-np.roll(height,-1,0))/(2*dy)
    return .5+.5*np.stack([x,y,np.ones_like(x)],2)/np.sqrt(1+x*x+y*y)[...,None]


def gilt():
    # 14 gatherings of five leaves. Knife marks and the parting between
    # gatherings run all the way round the foot and fore-edge.
    w,h = 1024,322
    v,u = (np.indices((h,w))+.5)/np.array([h,w])[:,None,None]
    patina = noise(u,v,35,5)
    chips = noise(u,v,296,62)
    pulp = noise(u,v,832,223)
    t = v*14
    t += .023*noise(u,v,11,13) + .004*noise(u,v,64,17)
    depth = np.minimum(t%1,1-t%1)
    f = t*5 + .043*noise(u,v,13,70)
    sheet = np.floor(f)
    gap = np.exp(-((f%1-.1)/.18)**2)
    fold = np.exp(-(depth/.11)**2)
    leaf = noise(u,sheet/70,5,70)
    # The thumb polishes a broad patch through the leaf gold. Keep the
    # last scraps of metal small, with most of the contrast in relief.
    rub = sat(1.1-abs(u-.49)*3.9 + .034*patina + .058*chips+.04*pulp+.055*leaf)
    gold = [184,149,82] + rub[...,None]*[32,47,72]
    tint = 1+np.clip(.023*leaf+.006*patina+.012*pulp+.01*chips,-.06,.06)
    shade = (1-.056*gap-.126*fold)*(.91+.09*sat(12*v))
    height = .088*np.sin(f*2*pi-2) - .099*gap-.21*fold+.012*pulp+.012*chips
    save('gilt',gold*(tint*shade)[...,None]/255,90)
    save('leaves',normal(height,1380/w,105/h),95)
    save('rub',np.stack([shade-.18*fold,.53+.26*rub+.07*gap,.32*(1-rub)+.045],2),90)


gilt()


def pewter():
    # The V axis follows the pot's turned profile. Brittle dried ink
    # on the rolled lip ends above the neck, leaving the shoulder clean.
    w,h = 864,320
    v,u = (np.indices((h,w))+.5)/np.array([h,w])[:,None,None]
    oxide = noise(u,v,23,10)
    fine = noise(u,v,137,69)
    pits = noise(u,v,482,237)
    seam = np.exp(-((u-.15+.0007*fine)/.0025)**2)
    flakes = noise(u,v,61,15)+.62*fine+.47*pits
    tide = .91 + .021*np.cos(6*pi*u+.56) + .009*flakes + .009*noise(u,v,17,3)
    ink = sat((v-np.clip(tide,.855,.957))*120)
    ridges = sum(np.exp(-((v-y)/.009)**2) for y in [.07,.145,.538,.86])
    rub = sat(.43+.1*oxide+.095*fine+.055*pits+.3*ridges)
    wear = np.array([97,93,89]) + rub[...,None]*[93,100,97] + (pits*6)[...,None]
    dried = np.array([41,30,27]) + (4*flakes+7*noise(u,v,39,4))[...,None]
    col = wear*(1-ink[...,None])+ink[...,None]*dried
    rough = sat(.603-.22*rub+.035*fine)
    z = .12*oxide+.075*fine+.045*pits+.33*seam+ink*(.87+.11*flakes)
    shade = .94-.36*np.exp(-((v-.77)/.04)**2)-.42*sat((.1-v)*10)
    save('pewter',col/255,90)
    save('casting',normal(z,508/w,170/h),88)
    save('oxide',np.stack([shade,rough*(1-ink)+ink*.87,.74*(1-ink)],2),87)


def wool():
    # Stagger the two sheds and twist each yarn. Tile every 14 picks.
    n = 192
    v,u = (np.indices((n,n))+.5)/n
    x,y = u*14,v*14
    fuzz = noise(u,v,149,154)
    twist = np.cos(2*pi*(2*x+2*y))
    z = (.29*np.cos(2*pi*x)+.22*np.cos(2*pi*y)+.35*np.sin(pi*x)*np.sin(pi*y)
         +.13*twist+.088*fuzz+.12*noise(u,v,35,38))
    save('pile',normal(z,.49,.49),89)
    # Twisted singles and a wrapped knot. The cross-section, small hairs
    # and ply shadows keep the strands legible at grazing angles.
    line = np.cos(2*pi*(v*6-u*.46+fuzz*.041))
    # One helical binding on the left half, loose twist on the right.
    knot = u < .5
    coil = np.sin(2*pi*(u*8+v+.08*fuzz))
    z = np.where(knot,.58*coil+.17*fuzz,np.sin((u-.5)*2*pi)*(.92+.17*line+.15*fuzz))
    val = np.where(knot,.75+.24*coil+.12*fuzz, .28+.61*np.sin((u-.5)*2*pi)+.105*line+.13*fuzz+.1*noise(u,v,55,6))
    save('linen',sat(val)[...,None]*np.array([185,163,124])/255,91)
    save('twist',normal(z,.082,.14),91)


pewter()
wool()
