"""Rebuild the coffer, Blender 5.2 background. See README for the individual passes."""
import sys
sys.dont_write_bytecode = True
from pathlib import Path
from math import cos, sin, pi, tau, sqrt
from random import Random

import bpy
import bmesh
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

sys.path.insert(0, str(Path(__file__).resolve().parent))
from surfaces import finish
from proof import WORK, OUT, ROOT, material, studio, picture, cycles

# Dimensions in thousandths of a desk unit. The front is -Y (glTF +Z).
SIZE = Vector((.56, .56*17866/32767, .56*21150/32767))
CENTRES = (-246, -124, 0, 124, 246)


def active(ob):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)


def apply(ob, mod):
    active(ob)
    bpy.ops.object.modifier_apply(modifier=mod.name)


def mesh(name, verts, faces, mat, radius=0, smooth=.75):
    me = bpy.data.meshes.new(name)
    me.from_pydata([Vector(p)*.001 for p in verts], [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        sharp = e.calc_face_angle(0) > smooth
        e.smooth = not sharp
        e.seam = e.calc_face_angle(0) > .77
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(mat)
    if radius:
        bevel = ob.modifiers.new('Turned edge', 'BEVEL')
        bevel.width = radius*.001
        bevel.segments = 5 if detailed else 2
        bevel.angle_limit = .77
        bevel.harden_normals = True
        bevel.use_clamp_overlap = False
        bevel.mark_seam = not detailed
        if not detailed:
            apply(ob, bevel)
    return ob


def extrude(name, outer, xyz, mat, bevel=0, holes=()):
    outlines = [outer, *holes]
    loops = [[Vector((x, y, 0)) for x,y in loop] for loop in outlines]
    flat = [p for loop in outlines for p in loop]
    n = len(flat)
    vertices = [xyz(u,v,t) for t in (0,1) for u,v in flat]
    polygons = []
    start = 0
    for loop in outlines:
        for i in range(len(loop)):
            a = start+i
            b = start+(i+1)%len(loop)
            polygons.append((a,b,b+n,a+n))
        start += len(loop)
    caps = tessellate_polygon(loops) if holes else [list(range(n))]
    for tri in caps:
        polygons.extend((tri,[i+n for i in reversed(tri)]))
    return mesh(name, vertices, polygons, mat, bevel)


def loft(name, sections, mat, bevel=0, closed=False, smooth=.75, apex=None):
    n = len(sections[0])
    faces = []
    for i in range(len(sections) if closed else len(sections)-1):
        a,b = i*n,((i+1)%len(sections))*n
        for k in range(n):
            j = (k+1)%n
            faces.append((a+k,a+j,b+j,b+k))
    verts = [v for row in sections for v in row]
    if not closed:
        faces.append(list(range(n)))
        end = len(verts)
        if apex is None:
            faces.append(list(range(end-n,end)))
        else:
            verts.append(apex)
            faces += [(end-n+j,end-n+(j+1)%n,end) for j in range(n)]
    return mesh(name,verts,faces,mat,bevel,smooth)


def tube(name, path, r, mat, closed=False, sides=8):
    # Profiles lie in a fixed plane. Keep one generator parallel to the pin.
    along = Vector((1,0,0))
    n = 24 if detailed else sides
    rows = []
    for k,p in enumerate(path):
        tangent = (Vector(path[(k+1)%len(path) if closed else min(k+1,len(path)-1)]) -
                   Vector(path[k-1 if closed else max(k-1,0)])).normalized()
        v = tangent.cross(along).normalized()
        if not v.length:
            v,along = Vector((0,0,1)),Vector((0,1,0))
        rows.append([Vector(p)+r*(along*cos(i*tau/n)+v*sin(i*tau/n)) for i in range(n)])
    ob = loft(name,rows,mat,0,closed,1.15)
    if not detailed:
        for e in ob.data.edges:
            a,b = e.vertices
            if (a%n==b%n==0) or (closed and a<n and b<n):
                e.use_seam = True
    return ob


def stud(pos, normal, r=5, rich=True):
    n = Vector(normal).normalized()
    u = n.orthogonal().normalized()
    v = n.cross(u)
    count = 24 if detailed else (6 if n.y>.2 else 8)
    rings = [(1,-.23),(1,.06),(.9,.26),(.64,.47),(.48,.558),(.26,.59),(.11,.608)] if detailed else [(1,-.16),(.66,.49)]
    if not detailed and n.y<-.3:
        # The front-facing caps need a shoulder wide enough for a moving reflection.
        rings = [(1,-.16),(.96,.18),(.64,.47)]
    radius = r*rng.uniform(.94,1.065)
    ob = loft('Peened nail',[[Vector(pos)+radius*(n*h+w*(u*cos(i*tau/count)+v*sin(i*tau/count)))
              for i in range(count)] for w,h in rings], head if rich else iron,0,1.55,
              apex=None if detailed else Vector(pos)+radius*(n*.612+u*.026))
    if not detailed:
        for e in ob.data.edges:
            e.use_seam = max(e.vertices)<count


def lid(a, r=0):
    # Elliptical staves. Offset along the ellipse normal so the hoop fits its bed.
    ny,nz = -102*cos(a),138*sin(a)
    k = sqrt(ny*ny+nz*nz)
    return -138*cos(a)+r*ny/k,253+102*sin(a)+r*nz/k,ny/k,nz/k


def strap(x, stations, name):
    sections = []
    for y,z,ny,nz,left,right in stations:
        sections.append([(x+a,y+dist*ny,z+dist*nz)
                         for a,dist in [(-left,-1.7),(right,-1.7),(right,5.9),(-left,5.9)]])
    ob = loft(name,sections,drawn,.85 if detailed else 0)
    if not detailed:
        # The back of the strap is buried in the wood. Retain all four edges.
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        backs = [f for f in bm.faces if all(v.index%4<2 for v in f.verts)]
        bmesh.ops.delete(bm,geom=backs,context='FACES')
        bm.to_mesh(ob.data)
        bm.free()


def tracery(x):
    # Each leaf is punched from the sheet itself. The heel passes behind the
    # cross rail, the long centre petal continues into the upright.
    heel = [(18,1),(20,13),(25,18),(26,24),(23,29),(18,32),
            (12,31),(11,36),(9,40),(8.5,50)]
    waist = [(8.5,75),(11,86),(16,89),(19,94),(18,100),
             (23,103),(25,108),(23,113),(18,116),(19,122),
             (16,127),(11,130),(8.5,141)]
    holes = []

    def punch(u,v,dx,dy):
        # A pear-shaped punch, narrow end towards the nail.
        holes.append([(u+dx*b-dy*a,v+dy*b+dx*a)
                      for a,b in [(0,-7),(4.5,-1),(4,3),(0,5),(-4,3),(-4.5,-1)]])
    for sign in (-1,1):
        for side in (-1,1):
            punch(side*16,108+sign*85,.6*side,-.8*sign)
            punch(side*12,108+sign*11,.8*side,.6*sign)
        punch(0,108+sign*78,0,-sign)
    if not x:
        # The lock covers the upper end.
        half = heel+waist+[(9,145)]
        holes = [h for h in holes if h[0][1]<140]
    else:
        half = heel+waist+[(u,216-v) for u,v in reversed(heel)]
    border = half+[(-u,v) for u,v in reversed(half)]
    extrude('Pierced upright',border,lambda u,v,t:(x+u,-136-7.9*t,v),
            drawn,.72 if detailed else 0,holes)


def curve(value, keys):
    for (a,u),(b,v) in zip(keys,keys[1:]):
        if value <= b:
            return u+(v-u)*(value-a)/(b-a)
    return keys[-1][1]


def hoops(x, count):
    end = abs(x)>200
    # Draw out the middle to a slender shank. Spread the ends into the nail beds.
    def widths(w):
        if not end:
            return w,w
        return (w,10) if x>0 else (10,w)
    bell = [(0,24),(4,22),(8,17),(12,19),(16,17),(20,11),(28,8.5)]
    arch = []
    samples = list(range(-2,count+3))
    # Sample the punches at exactly the same stations in both meshes.
    if end:
        for i in range(0,count+1,count//4):
            samples.extend(i+sign*d*count/353 for d in (10,13,21)
                           for sign in (-1,1) if 0<i+sign*d*count/353<count)
    else:
        samples = [k for k in samples if abs(k/count-.25)*353>28]
        samples.extend(count*(.25+d/353) for d in [0]+[s*d for d,w in bell[1:] for s in (-1,1)])
    for k in sorted(samples):
        a = min(1,max(0,k/count))*pi
        y,z,ny,nz = lid(a)
        d = min(k,count-k)
        if d<0:
            z = 219 if d==-2 else 238
        w = curve(abs(k/count-.25)*353,bell)
        if end:
            w = curve(min(abs(k/count-u) for u in (0,.25,.5,.75,1))*353,
                      [(0,39),(10,32),(13,19),(21,10)])
        if d<0:
            w = (18 if not end else 11) if d==-2 else 10
        arch.append((y,z,ny,nz,*widths(w)))
    strap(x,arch,'Lid hoop')
    for f in [-1,1]:
        bellows = [(1,19),(18,19),(25,16),(34,11),(45,8.4),(84,8.4),
                   (93,10),(101,15),(108,17),(115,15),(123,10),(133,8.4),
                   (171,8.4),(182,10),(193,16),(200,19),(215,19)]
        if end:
            bellows = [(1,30),(19,27),(29,13),(37,10),(182,10),(191,14),(199,27),(215,30)]
        if f<0 and not end:
            tracery(x)
        else:
            strap(x,[(138*f,z,f,0,*widths(w)) for z,w in bellows],'Upright')
        for z in ([65,153] if end else [108]):
            stud((x,144*f,z),(0,f,0),5.5)
        for z in [11,206]:
            if x or f>0 or z<20:
                stud((x,149*f,z),(0,f,0),5.1)
    for k in ([0,6,12,18,24] if end else [6,17]):
        y,z,ny,nz = lid(k*pi/24,5.9)
        stud((x-(21 if x>0 else -21) if end else x,y,z),(0,ny,nz),5.25)
    if not end:
        for f in [-1,1]:
            if x or f>0:
                stud((x,144*f,229),(0,f,0),4.8)


def mountings():
    for z in [11,206]:
        # A continuous rail, joggled over each upright.
        for f in (-1,1):
            xs = [-257,-224,-219,-214,-150,-145,-103,-98,-27,-21,21,27,98,103,145,150,214,219,224,257]
            if z==206 and f<0:
                xs = [a for a in xs if abs(a)>27]+[-37,37]
            rows = []
            for x in sorted(xs):
                r = 143.5 if min(abs(c-x) for c in CENTRES)<24 or abs(x)>=219 else 137.5
                rows.append([(x,(r+d)*f,z+h) for d,h in ((-1,-8),(5,-8),(5,8),(-1,8))])
            loft('Cross rail',rows,iron,1 if detailed else 0)
    for f in (-1,1):
        for z in [11,206]:
            rim = [(y,z+h) for y,h in ((-144,-8),(144,-8),(144,8),(-144,8))]
            extrude('End rail',rim,lambda y,v,t: (f*(255+7*t),y,v),iron,1 if detailed else 0)
        for y in [-129,129]:
            corner = [(y-10,13),(y+10,13),(y+10,205),(y-10,205)]
            extrude('Return',corner,lambda a,v,t: (f*(256+5*t),a,v),iron,1 if detailed else 0)
            for z in [43,177]:
                stud((261*f,y,z),(f,0,0),4.4,False)
        # Hanging bail and two staples with a pin captive between them.
        for y in (-47,47):
            leaf = [(y+u,148+v) for u,v in [(0,29),(-10,18),(-10,-12),(0,-22),(10,-12),(10,18)]]
            extrude('Bail leaf',leaf,lambda a,v,t: (f*(256+7*t),a,v),iron,1 if detailed else 0)
            stud((263*f,y,164),(f,0,0),4.7)
            circle = lambda r:[(f*(269+r*cos(tau*j/10)),146+r*sin(tau*j/10)) for j in range(10)]
            extrude('Staple',circle(9),lambda a,v,t: (a,y-6+12*t,v),iron,.6 if detailed else 0,[circle(5.5)[::-1]])
        path = [(269*f,-56,146),(269*f,-63,146)]
        n=48 if detailed else 24
        path += [(269*f,-64*cos(i*pi/n),136-59*sin(i*pi/n)) for i in range(n+1)]
        path += [(269*f,63,146),(269*f,56,146)]
        path[0]=(269*f,-39,146)
        path[-1]=(269*f,39,146)
        tube('Swing bail',path,4.7,bright)
    for x in [-124,124]:
        tube('Rear hinge',[(x-18,146,217),(x+18,146,217)],6,iron,False,10)


def fastener():
    def plate(name, half, y, depth, mat, hole=False):
        border = half+[(-x,z) for x,z in reversed(half)]
        holes = []
        if hole:
            n = 48 if detailed else 24
            slot = [(10*sin(a),173+10*cos(a)) for a in [(i/n-.5)*5.35 for i in range(n+1)]]
            slot.extend([(6,150),(4,148),(-4,148),(-6,150)])
            holes.append(slot[::-1])
        ob = extrude(name,border,lambda x,z,t:(x,-y-depth*t,z),mat,(.43 if hole else 1) if detailed else 0,holes)
        if hole:
            ob.data.materials.append(black)
            for f in ob.data.polygons:
                if abs(f.center.x)<.0101 and .147<f.center.z<.184 and abs(f.normal.y)<.2:
                    f.material_index = 1
        return ob
    plate('Lock case',[(23,215),(33,209),(33,144),(26,137),(12,137),(6,132)],
          137,13,iron,True)
    plate('Escutcheon',[(26,203),(28,198),(28,149),(23,141),(10,141),(5,137)],
          149.7,3.8,bright,True)
    plate('Lid leaf',[(7,253),(15,246),(17,241),(27,236),(29,225),(23,219)],
          137,13,iron)
    for x in (-19,19):
        stud((x,-150,230),(0,-1,0),4.65)
        for z in (151,191):
            stud((x,-153.5,z),(0,-1,0),3.7)
    for a,b,mat in [(-34,-15,iron),(-14,14,bright),(15,34,iron)]:
        tube('Knuckle',[(a,-153,216),(b,-153,216)],7.4,mat,False,12)
    tube('Hinge pin',[(-37,-153,216),(37,-153,216)],3.6,bright)
    plate('Hasp',[(13,215),(13,206),(10,201),(10,196),(5,191)],
          153,5,bright)
    stud((0,-158,200),(0,-1,0),5)
    plate('Key well',[(12,187),(12,145)],137.8,14.4,black)


def sculpt(high):
    global detailed, rng, hide, iron, bright, black, drawn, head
    detailed, rng = high, Random(1417)
    hide = material('Oiled calf',(.18,.059,.022),.58,0)
    iron = material('Wrought iron',(.135,.119,.105),.48,.87)
    head = material('Peened',(.35,.326,.298),.41,.84)
    drawn = material('Drawn iron',(.135,.119,.105),.48,.87)
    bright = material('Burnished',(.305,.288,.259),.35,.93)
    black = material('Interior',(.0008,.0006,.0004),1,0)
    n = 96 if high else 24
    extrude('Covered oak',[(-138,0),(138,0),(138,216),(-138,216)],
            lambda y,z,t:(514*t-257,y,z),hide,5)
    dome = [(-138,218),(138,218)]+[lid(k*pi/n)[:2] for k in range(n,-1,-1)]
    extrude('Staves',dome,lambda y,z,t:(514*t-257,y,z),hide,4)
    for x in CENTRES:
        hoops(x,n)
    mountings()
    fastener()
    if high:
        for m in (hide,iron,bright,drawn,head):
            finish(m)


def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def pieces(high):
    prev = set(bpy.context.scene.objects)
    sculpt(high)
    obs = [ob for ob in bpy.context.scene.objects if ob not in prev]
    # Keep one stable pair id for each part, including every individual nail.
    for i,ob in enumerate(obs):
        ob['pair'] = i
        ob['master'] = high
        if high:
            for mod in list(ob.modifiers):
                apply(ob,mod)
    print('High' if high else 'Low',len(obs),'parts',
          sum(sum(len(f.vertices)-2 for f in o.data.polygons) for o in obs),'triangles')
    return obs


def save(name):
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.preferences.filepaths.file_preview_type = 'NONE'
    bpy.ops.wm.save_as_mainfile(filepath=str(WORK/name), compress=True)


if __name__ == '__main__':
    stage = sys.argv[-1]
    if stage == 'unwrap':
        from atlas import open_scene, unwrap
        open_scene('master.blend')
        masters = sorted(bpy.context.scene.objects,key=lambda o:o['pair'])
        proxy = unwrap(pieces(False),masters)
        save('pairs.blend')
    elif stage == 'sculpt':
        start()
        pieces(True)
        save('master.blend')
        studio(16)
        picture(WORK/'worked.png')
        picture(WORK/'worked-close.png','detail')
    elif stage in ('normal','ao','thickness','curvature','colour'):
        from atlas import bake
        bake(stage)
    elif stage == 'export':
        from atlas import export, texture_data
        export(SIZE)
        texture_data()
    elif stage in ('high','low','detail','wire'):
        from proof import render
        render(stage,SIZE)
    else:
        raise ValueError(stage)
