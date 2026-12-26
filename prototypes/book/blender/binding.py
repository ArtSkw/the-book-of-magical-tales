"""Blender 5.2 --background --factory-startup --python binding.py

Cast fittings. Local XY follows the two legs of a corner, Z is relief.
Coordinates here are thousandths of a book unit. The chased high meshes are
height fields above the flat faces. Cycles projects to the unrolled game
atlas, avoiding cage hits on the rolled edges and rivets.
"""
import bpy
import math
import sys
import numpy as np
from pathlib import Path
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

sys.path.insert(0, str(Path(__file__).resolve().parent))
from project_relief import bake

ROOT = Path(__file__).resolve().parents[3]
DEST = ROOT / 'public/assets/book3d/made'
DEST.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
TAU = math.tau
# Atlas in workshop coordinates, three texels per unit. The brass sample
# strip below the boss supplies both folded skirts. The inner clasp must
# have its own die because the long nose only exists on the outside.
W, H, P = 336, 340, 3
CORNER, CLASP, TONGUE = (10, 10), (222, 82), (211, 194)
ANCHOR, BOSS, HIDE = (280, 215), (102, 116), (61, 186)


def curve(start, *segments):
    out = [start]
    for cx, cy, x, y, steps in segments:
        a, b = out[-1]
        for j in range(1, steps+1):
            t = j/steps
            s = 1-t
            out.append((s*s*a+2*s*t*cx+t*t*x, s*s*b+2*s*t*cy+t*t*y))
    return out


# A lobed crocket with a drawn-out point between two berries.
leg = curve((2, 8), (2, 2, 8, 2, 4), (32, -1, 49, 3, 4), (59, 5, 65, 2, 3),
            (79, -1, 99, 4, 4), (122, 7, 136, 2, 4), (152, -1, 161, 5, 4),
            (178, 0, 183, 15, 5), (186, 20, 196, 21, 3), (190, 25, 185, 26, 3),
            (176, 44, 159, 36, 6), (148, 32, 146, 40, 4), (131, 39, 130, 32, 3),
            (123, 27, 119, 36, 4), (109, 49, 95, 40, 5), (82, 47, 76, 35, 4),
            (66, 26, 60, 36, 4), (60, 45, 50, 45, 4), (49, 49, 48, 48, 2))
outline = leg[:-1] + [(y, x) for x, y in reversed(leg[5:])]


def foil(x, y, r, angle=0, n=24):
    def point(a):
        d = r*(1 + .35*math.cos(3*a))
        return x + d*math.cos(a+angle), y + d*math.sin(a+angle)
    return [point(-TAU*j/n) for j in range(n)]


holes = [foil(97, 22, 10.9), foil(22, 97, 10.9, TAU/4)]
studs = [(62, 15), (15, 62), (167, 19), (19, 167)]
# The upper board has no leaves on its outer face. Bridge the two legs
# with a third pierced lobe there. Pack it diagonally above the returns.
outer = leg[:40]+curve((159,36),(147,35,142,47,4),(136,60,117,60,4),
                     (96,57,101,75,4),(103,85,91,91,4))
outer = outer[:-1]+[(y,x) for x,y in reversed(outer[5:])]
windows = [foil(105,31,18.3), foil(31,105,18.3,TAU/4), foil(62,62,18,TAU/8)]
outer_studs = [(167,19),(19,167),(86,86)]
FRONT = (168,241)


def diagonal(loop):
    return [(.54*(x-y),.45*(x+y)) for x,y in loop]


wing = curve((1, -56), (6, -67, 16, -61, 4), (23, -66, 28, -55, 4),
             (44, -49, 36, -39, 5), (31, -31, 39, -25, 4), (48, -18, 39, -10, 5),
             (36, -6, 43, 0, 3))
anchor = wing + [(x, -y) for x, y in reversed(wing[:-1])]
catch = wing[:14] + curve((39, -36), (49, -32, 50, -22, 4), (54, -13, 65, -18, 4),
                         (80, -23, 86, -9, 5), (88, -3, 97, 0, 3))
catch += [(x, -y) for x, y in reversed(catch[:-1])]
pins = [(16, -48), (22, 0), (16, 48)]
eyelets = [foil(22, z, 7, -math.pi/2 if z < 0 else math.pi/2, 15) for z in (-24, 24)]
toe = curve((0, -28), (5, -42, 16, -36, 5), (27, -32, 31, -38, 4),
            (44, -36, 43, -22, 5), (38, -14, 49, -12, 4), (50, -6, 51, 0, 2))
toe += [(x, -y) for x, y in reversed(toe[:-1])]
toe_pins = [(12, -26), (12, 26), (32, 0)]


def offset(points, amount):
    vs = [Vector(q) for q in points]
    out = []
    for a,b,c in zip(vs[-1:] + vs[:-1], vs, vs[1:] + vs[:1]):
        u, v = (b-a).normalized(), (c-b).normalized()
        m = (u+v).normalized()
        out.append(tuple(b + Vector((-m.y, m.x)) * amount/max(.65, m.dot(u))))
    return out


def mesh(name, verts, faces, uv, smooth=False):
    data = bpy.data.meshes.new(name)
    # Quantise below the width of one chased line before meshopt coding.
    data.from_pydata([tuple(round(k*.001, 5) for k in v) for v in verts], [], faces)
    data.update()
    assert not data.validate(), name
    layer = data.uv_layers.new()
    for i, loop in enumerate(data.loops):
        u, v = uv[loop.vertex_index]
        layer.data[i].uv = (round(u/W*8192)/8192, round(v/H*8192)/8192)
    if smooth:
        for poly in data.polygons:
            poly.use_smooth = True
    ob = bpy.data.objects.new(name, data)
    scene.collection.objects.link(ob)
    ob.select_set(True)
    return ob


def strip(rows, closed=False):
    n = len(rows[0])
    return [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j)
            for i in range(len(rows)-1) for j in range(n if closed else n-1)]


def grid(rows, uvrows, smooth=True, closed=False):
    mesh('Relief', sum(rows, []), strip(rows, closed), sum(uvrows, []), smooth)


def lathe(x, y, z, profile, n, boss=False, axle=False):
    rows, coords = [], []
    for i, (r, h) in enumerate(profile):
        ring, tex = [], []
        for j in range(n):
            a = TAU*j/n
            u,v = math.cos(a), math.sin(a)
            if axle:
                ring.append((x+r*u, y+h, z-r*v))
            else:
                ring.append((x+r*u, y+r*v, z+h))
            k = 1 if boss else .74
            tex.append((BOSS[0]+u*r*k, BOSS[1]+v*r*k) if not axle else (145+j, 101+i*3))
        rows.append(ring)
        coords.append(tex)
    grid(rows, coords, closed=True)


def plate(rim, openings, nails, atlas, z=0):
    loops = [rim]+openings
    inner = [offset(loop, 1.35 if atlas == FRONT else .82) for loop in loops]
    verts = sum(inner, [])
    tris = tessellate_polygon([[Vector(q) for q in loop] for loop in inner])
    if tris and not isinstance(tris[0][0], int):
        ids = {tuple(Vector(q)):i for i,q in enumerate(verts)}
        tris = [tuple(ids[tuple(v)] for v in tri) for tri in tris]
    def coords(loop):
        if atlas == FRONT:
            loop = diagonal(loop)
        return [(x+atlas[0], y+atlas[1]) for x,y in loop]
    mesh('Face', [(x,y,z+3.45) for x,y in verts], tris, coords(verts))
    for loop, lip in zip(loops, inner):
        grid([[(x,y,h+z) for x,y in ring] for ring,h in [(loop,.15),(loop,2.52),(lip,3.45)]],
             [[(137 + 5.2*(j%12), v) for j in range(len(loop))] for v in [123, 128, 134]], False, True)
    for x,y in nails:
        lathe(x,y,z,[(5.5,3.3),(4.9,5),(0,6.65)],11)


def folded_lip():
    # Turn the larger cover plate over the gap above the inside skirt.
    # The wings die into the leather before the ends of the skirt.
    rows,uvs = [],[]
    for inset,height,v in [(8,4,91),(1,3,85),(-2.6,.2,81),(-1.6,-7.2,74)]:
        row,uv = [],[]
        for j in range(-8,9):
            i = abs(j)
            t = max(0,i-2)/6
            a = (2-min(i,2))*math.pi/8
            r = 9-inset-1.6*t**8
            p = 9+122*t-r*math.sin(a)
            q = 9-r*math.cos(a)
            h = height-4*t**9
            row.append((p,q,h) if j>=0 else (q,p,h))
            uv.append((60+min(2,i)*3.9+122*t,v))
        rows.append(row)
        uvs.append(uv)
    grid(rows,uvs)


def corner(outside=False):
    if outside:
        plate(outer, windows, outer_studs, FRONT)
    else:
        plate(outline, holes, studs, CORNER)
    profile = [(22,3),(22,5.3),(21,6.2),(18.8,6.6)]
    if outside:
        # A low spherical cap with a broad foot, struck from thicker stock.
        lathe(28,28,0,[(23,3),(24,4.2),(23,5.3),(21,5.6),
                       (18,8.35),(12,10.9),(6,12.2),(0,12.6)],48,True)
        for ob in bpy.context.selected_objects:
            for vert in ob.data.vertices:
                vert.co.x *= 1.25
                vert.co.y *= 1.25
                vert.co.z *= 2
        folded_lip()
        return
    profile += [(18.1,7.7),(16,10.6),(11,14.4),(6,16.3),(0,16.9)]
    lathe(28,28,0,profile,24,True)
    # A single bent skirt runs round the arris. Its lower edge is
    # scalloped and its terminals turn back into the hide.
    rows, uvs = [], []
    for y,z,s in [(6,2.3,0),(1,2.6,5),(-1.8,.4,8),(-2.8,-3,11),
                  (-2.8,-22,30),(-2.4,-25.5,33),(-1,-27.8,35),(1,-28.6,37)]:
        row, uv = [], []
        for j in range(-14,15):
            i = abs(j)
            t = max(0,i-2)/12
            l = 9+142*t
            angle = min(1,i/2)*math.pi/4
            r = 9-y
            depth = max(0,-z)/29
            bevel = 1.1*math.sin(12*t)**2
            q = 9-r*math.cos(math.pi/4-angle)+bevel
            p = l-r*math.sin(math.pi/4-angle)
            h = z + depth*(2.5*math.sin(8*t)**2+15*t**9)
            # Round the clipped end of the return.
            p -= max(0,i-13)*depth*6
            row.append((p,q,h) if j>=0 else (q,p,h))
            # Unroll by arc length. The first two intervals are the
            # quarter-round turn, much shorter than the straight run.
            uv.append((60+min(2,i)*3.9+142*t,91-.88*s))
        rows.append(row)
        uvs.append(uv)
    grid(rows, uvs)

def barrel(x,z,lo,hi,r):
    lathe(x,0,z,[(0,lo),(r-1,lo),(r,lo+1),(r,hi-1),(r-1,hi),(0,hi)],10,axle=True)


def receiver():
    plate(catch,eyelets,pins+[(74,0)],CLASP)
    # A bent keeper over the plate. The central tongue curls over the bar.
    keeper = [(-21,2),(-21,9),(-18,12.7),(18,12.7),(21,9),(21,2),
              (17,2),(17,7),(15,9),(-15,9),(-17,7),(-17,2)]
    grid([[(x,y,h) for x in (12,19)] for y,h in keeper+[keeper[0]]],
         [[(x,90+h) for x in (145,152)] for y,h in keeper+[keeper[0]]])
    for x in (12,19):
        mesh('Fold',[(x,y,h) for y,h in keeper],[tuple(range(len(keeper)))],
             [(158+y,90+h) for y,h in keeper])
    for d in (-1,1):
        # The two folds meet the sockets of the cross-pin.
        profile = [(6,3),(0,3),(-4,1),(-6,-3),(-6,-15),(-4,-17),(0,-17)]
        grid([[(x,d*45+v,z) for v in [-9,9]] for x,z in profile],
             [[(170+v,102+z) for v in [-9,9]] for x,z in profile])


def fastener():
    plate(anchor, eyelets, pins, ANCHOR)
    barrel(-8,-9,-56,56,4.1)
    for d in (-1,1):
        barrel(-8,-9,d*45-9,d*45+9,8.2)
        barrel(-8,-9,d*56-2,d*56+2,5.6)
        profile = [(6,3),(0,3),(-7,1),(-11,-2),(-5,-6),(4,-4)]
        grid([[(x, d*45+v,z) for v in [-9,9]] for x,z in profile],
             [[(150+v,97-j*3) for v in [-9,9]] for j in range(len(profile))])


def tongue():
    # Pivot at the centre of the lower axle. The leather and its hook
    # share one mesh, separate from the fixed castings.
    barrel(0,0,-35,35,7.1)
    # Leather falls away from the pin to the wool. The cross-section
    # includes both edge rolls and a flat back.
    rows,uvs=[],[]
    for x,z in [(3,3),(15,2),(29,0),(47,-2),(69,-5),(86,-8),(104,-8),(118,-8),(125,-8)]:
        row,uv=[],[]
        for v,h in [(-37,-6),(-39,-4),(-38,-1),(-35,0),(-28,.6),(28,.6),(35,0),(38,-1),(39,-4),(37,-6),(34,-8),(-34,-8)]:
            width = .88 + .08*math.sin((x-3)*math.pi/122) - (.14 if x>118 else 0)
            row.append((-x,v*width,z+h))
            uv.append((HIDE[0]+x, HIDE[1]+v))
        rows.append(row)
        uvs.append(uv)
    grid(rows,uvs,True,True)
    mesh('Fold', rows[-1], [tuple(reversed(range(len(rows[-1]))))], uvs[-1])
    # The loose end and its hook point back to the book.
    rest = set(bpy.context.selected_objects)
    # Peen the centre rivet on the leather side to clear the upper axle.
    plate(toe, [foil(17,0,6.4,n=18)], toe_pins[:2], TONGUE)
    lathe(32,0,0,[(5.5,-7.8),(5,-8.65),(0,-9.6)],11)
    for ob in set(bpy.context.selected_objects)-rest:
        ob.rotation_euler.z = math.pi
        ob.scale.y = .88
        ob.location = (-.088,0,-.008)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    hook()


def hook():
    sec = [(114,-16),(116,-17),(126,-17),(131,-15),(134,-9),(150,-9),(156,-7),(160,-3),(162,3),(162,28),
           (161,32),(158,35),(153,35),(152,34),(152,31),(156,29),(157,27),
           (157,5),(155,0),(151,-3),(146,-4),(136,-4),(125,-5),(125,-15)]
    n = len(sec)
    v = [(-x,y,z) for y in (-9,9) for x,z in sec]
    f = [tuple(range(n)),tuple(reversed(range(n,2*n)))]
    f.extend((i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n))
    lip = mesh('Hook', v, f, [(141-x-123,86+z*.55+y*.25) for x,y,z in v])
    for face in lip.data.polygons[2:]:
        face.use_smooth = True


def part(name, fn):
    bpy.ops.object.select_all(action='DESELECT')
    fn()
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    ob = bpy.context.object
    # Weld the poles of revolution. The bevel rims keep split normals.
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.000002)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    ob.name = name
    count = len(ob.data.loop_triangles)
    print(name, count)
    return count


total = (4*part('Corner', corner) + 2*part('Outside', lambda:corner(True)) +
         part('Pin',fastener) + part('Strap',fastener) + part('Tongue',tongue) +
         part('Catch',receiver))
print('All castings including the outside:',total)
assert total <= 14000, total
bpy.ops.export_scene.gltf(filepath=str(DEST/'binding.glb'), export_materials='NONE',
                          export_yup=True, export_meshopt_compression_enable=True)


def save(name, rgb, quality):
    im = bpy.data.images.new(name, W*P, H*P, alpha=False, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    data = np.ones((H*P,W*P,4),dtype='f')
    data[:,:,:3] = np.clip(rgb,0,1)
    im.pixels.foreach_set(data.ravel())
    scene.view_settings.view_transform = 'Raw'
    scene.view_settings.look = 'None'
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.quality = quality
    im.save_render(str(DEST/(name+'.webp')),scene=scene)


def sat(x):
    return np.clip(x,0,1)


def bell(x):
    return np.exp(-x*x)


def distance(rings, origin):
    # A narrow band is enough for the chasing. Also retain the negative
    # (leather) half of that band as a die impression in the spare ORM red.
    dist = np.full(U.shape,12.,dtype='f')
    inside = np.zeros_like(U, dtype=bool)
    for ring in rings:
        for (x,y),(ex,ey) in zip(ring, ring[1:]+ring[:1]):
            a,b = ex-x,ey-y
            x += origin[0]
            y += origin[1]
            x0,x1 = sorted((x,x+a))
            y0,y1 = sorted((y,y+b))
            if b:
                r = slice(int(y0*P),int(y1*P)+1)
                inside[r] ^= ((V[r]>=y0)&(V[r]<y1)&(U[r] < x+(V[r]-y)*a/b))
            box = np.s_[max(0,int((y0-12)*P)):int((y1+12)*P),max(0,int((x0-12)*P)):int((x1+12)*P)]
            u,v = U[box]-x,V[box]-y
            t = sat((u*a+v*b)/(a*a+b*b))
            np.minimum(dist[box], np.hypot(u-t*a,v-t*b),out=dist[box])
    return np.where(inside,dist,-dist)


def noise(step):
    x,y = U*P/step,V*P/step
    a,b = x.astype(int),y.astype(int)
    s,t = x-a,y-b
    grid = gen.standard_normal((b.max()+2,a.max()+2))
    return (((1-s)*grid[b,a]+s*grid[b,a+1])*(1-t) + ((1-s)*grid[b+1,a]+s*grid[b+1,a+1])*t).astype('f')


V,U = (np.indices((H*P,W*P),dtype='f')+.5)/P
gen = np.random.default_rng(1520)
grit, tool, bloom, stain = [noise(k) for k in (1,4,14,44)]
# Corner and fastenings share an atlas. The extended front catch and
# the inner anchor share their pin positions.
d = np.maximum.reduce([distance([outline]+holes,CORNER), distance([anchor]+eyelets,ANCHOR),
                       distance([diagonal(loop) for loop in [outer]+windows], FRONT),distance([catch]+eyelets,CLASP),
                       distance([toe,foil(17,0,6.4,n=18)],TONGUE)])
u,v = U-CORNER[0],V-CORNER[1]
d += .09*tool
front_u, front_v = (U-FRONT[0])/.54, (V-FRONT[1])/.45
u = np.where(V>240,(front_u+front_v)*.5,u)
v = np.where(V>240,(front_v-front_u)*.5,v)
relief = .022*grit + .044*tool + .048*bloom
relief += .43*bell((d-1.6)/1.04)-.46*bell((d-3.4)/.74)
# Gadroons at the collar and a row of punched seeds along the legs.
r,a = np.hypot(u-28,v-28),np.arctan2(v-28,u-28)
relief += (.38+.36*np.cos(a*20))*bell((r-24.1)/1.34)
relief -= .44*bell((r-26)/.67)
for x,y in [(u,v),(v,u)]:
    dx = (x+2)%6-3
    relief -= .46*bell(np.hypot(dx,y-9.2)/1.15)*sat((x-69)/5)*sat((159-x)/4)
    # A pair of engraved lancet leaves flanking the long return.
    for sign in (-1,1):
        cx = x-139
        cy = y-20-sign*cx*.23
        veined = np.hypot(cx/14,cy/3.2)
        relief += .53*bell(veined)-.4*bell((veined-1)*4)-.39*bell(cy/.6)*bell(cx/11)
# Polish down the casting grain at the crown. The rays end below it.
bx,by = U-BOSS[0],V-BOSS[1]
br,ba = np.hypot(bx,by),np.arctan2(by,bx)
relief *= .35+.65*sat((br-9)/6)
relief += .34*bell((br-19.2)/.67)-.3*bell((br-17.5)/.6)
relief += .13*np.cos(ba*16)*bell((br-16)/2)
relief -= .11*bell((br-13.8)/.55)
# Transverse lines chased onto the return.
band = (U>57)&(U<214)&(V>56)&(V<92)
relief += band*(.39*bell((V-65)/.84)-.4*bell((V-66.5)/.6)+.28*bell((V-80)/.74))
# Sewing channel, holes and linen stitches on the loose strap.
x,y = U-HIDE[0],V-HIDE[1]
hide = (x>2)&(x<136)&(abs(y)<44)
stitch_y = abs(y)-31+.33*bloom
stitch_x = (x+1+.21*stitch_y)%8-4
thread = sat(2.2-np.hypot(stitch_x/1.82,stitch_y/.77)*1.5)*hide
pierce = bell(np.hypot(abs(stitch_x)-3.4,stitch_y)/1.12)*hide
relief += hide*(.11*grit-.42*bell(stitch_y/2.5)) + .77*thread-.6*pierce
# File marks cross the polished high spots. Patina remains in the cuts.
for j in range(120):
    x,y = gen.uniform([0,0],[W,H])
    a = gen.uniform(-2,2)
    span = gen.uniform(3,18)
    region = np.s_[max(0,int((y-20)*P)):int((y+20)*P),max(0,int((x-20)*P)):int((x+20)*P)]
    dx,dy = U[region]-x,V[region]-y
    relief[region] -= .126*bell((dx*math.sin(a)+dy*math.cos(a))/.21)*bell((dx*math.cos(a)-dy*math.sin(a))/span)
# The low cage carries the larger turned solids, so project their shadows
# into the sockets without baking their curvature twice.
contact = np.maximum(0, 1-(r-20)/5)
solids = 10*sat((23-r)/4)
for origin, rivets in [(FRONT,diagonal(outer_studs)),(CORNER, studs),(CLASP,pins+[(74,0)]),(ANCHOR,pins),(TONGUE,toe_pins)]:
    for x,y in rivets:
        radius = np.hypot(U-origin[0]-x,V-origin[1]-y)
        if origin == FRONT:
            radius *= 1.43
        relief -= .49*bell((radius-6.4)/.7)
        contact = np.maximum(contact,sat((8.4-radius)/3.3))
        solids += 3*sat((6-radius)/2)
normal,ao = bake(relief,solids,(W,H))
curvature = np.gradient(normal[:,:,0],axis=1)+np.gradient(normal[:,:,1],axis=0)
thickness = 3.45+relief
wear = sat(.50 + .064*stain + .045*bloom + .07*tool + .95*(thickness-3.45) + .17*curvature - .68*contact)
# The top of the dome and the little peened nail heads share the
# cleanest patch. The raised ring has a separate rubbed arris.
wear = np.where(br<24.5, sat(1.09-.012*br+.5*relief+.046*stain),wear)
wear = np.where(band, sat(wear+.22*bell((V-83)/3)), wear)
# A separate strip for the cut walls and the arris of every piercing.
# The lip catches fingers, while the metal immediately below it dulls.
wall = (U>133)&(U<198)&(V>120)&(V<137)
wear = np.where(wall, sat((V-127)/3.2+.038*tool), wear)
wear = np.where((d>0)&(d<2.2), sat(wear+.23), wear)
recess = sat((.965-ao)*3.2+contact*.64)
wear *= 1-.7*recess
color = np.array([184,134,59]) - recess[...,None]*[94,76,31]
color += (grit*2.7 + tool*3.1 + bloom*3 + stain*2)[...,None]
color[hide] = (np.array([92,47,26])+(bloom*7+grit*7+tool*5-30*pierce)[...,None]+thread[...,None]*[117,124,94])[hide]
rough = np.where(hide,.71+.05*bloom,.65-.4*wear+.028*grit)
metal = np.where(hide,0,.90+.08*wear-.28*recess)
occlusion = sat(ao-.31*contact)
occlusion = np.where(wall, occlusion*(.19+.81*sat((V-124)/6)),occlusion)
# Outside the brass the mask serves as the leather impression.
occlusion = np.where((d<-.24)&(d>-11), .18+.82*sat((-d-1)/5.5), occlusion)
save('latten',color/255,87)
save('relief',.5+.5*normal,94)
save('alloy',np.stack([occlusion,rough,metal],2),90)
print('Baked',[(f.name,f.stat().st_size) for f in DEST.iterdir() if f.is_file()])
