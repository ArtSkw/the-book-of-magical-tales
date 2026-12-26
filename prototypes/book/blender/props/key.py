"""Forged key. Flat faces, hand-filed bevels, three openings pierced in one blank."""
import bpy
import bmesh
import numpy as np
from numpy import pi,cos,sin,clip
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from small import bell
from turned import finish,rings,profile,noise

def iron(wear,scale,pits):
    wear = clip(wear,0,1)
    val = (.9+.19*scale-.32*pits)
    base = np.array([.016,.014,.013])+wear[...,None]**1.65*[.29,.274,.25]
    return (base*val[...,None],clip(.677-.358*wear+.101*pits+.093*scale,.24,.89),.69+.18*wear)

def filed(name,contours,high,half,bevel,charts):
    # Walk inward on the solid side of each oriented contour. The holes wind
    # clockwise and the perimeter counterclockwise. Keep caps on their own UVs.
    shape = np.vstack(contours)
    inset = []
    for c in contours:
        edge = np.roll(c,-1,axis=0)-c
        normal = np.column_stack((-edge[:,1],edge[:,0]))/np.linalg.norm(edge,axis=1)[:,None]
        bisector = (normal+np.roll(normal,1,axis=0))*.5
        inset.append(bisector/np.sum(bisector**2,axis=1)[:,None])
    inward = np.vstack(inset)
    theta = np.linspace(0,pi/2,8 if high else 2)[:,None]
    offset = bevel*(1-sin(theta))
    relief = half-bevel+bevel*cos(theta)
    offset = np.r_[offset,offset[::-1]]
    relief = np.r_[-relief,relief[::-1]]
    xy = shape[None,:,:]+offset[:,:,None]*inward[None,:,:]
    x,y = xy[:,:,0],xy[:,:,1]
    z = 8+np.broadcast_to(relief,x.shape)
    n = len(shape)
    rows = len(z)
    starts = np.cumsum([0]+[len(c) for c in contours])
    outline = [[Vector((u,v,0)) for u,v in xy[0,i:j]] for i,j in zip(starts,starts[1:])]
    cap = tessellate_polygon(outline)
    faces = [list(reversed(t)) for t in cap]+[[i+n*(rows-1) for i in t] for t in cap]
    uv = []
    if not high:
        for i,face in enumerate(faces):
            cx,cy,k = charts[int(i>=len(cap))]
            uv.extend((cx+k*x[0,j%n],cy+k*y[0,j%n]) for j in face)
    for k,(lo,hi) in enumerate(zip(starts,starts[1:])):
        for j in range(rows-1):
            for i in range(lo,hi):
                p = j*n+i
                q = j*n+(i+1 if i+1<hi else lo)
                faces.append([p,q,q+n,p+n])
                if not high:
                    u,v,w,h = charts[2+k]
                    uv.extend((u+w*(i-lo+a)/(hi-lo),v+h*(j+b)/(rows-1)) for a,b in [(0,0),(1,0),(1,1),(0,1)])
    me = bpy.data.meshes.new(name)
    if high:
        grain = sin(x*1.6-y*.8)*cos(y*1.2+z)
        scars = bell(sin(1.43*x+.41*y+.21*z),.23)
        z += (.044*grain-.023*scars)*clip(half-abs(z-8),0,1)
    me.from_pydata((np.stack((x,y,z),axis=-1).reshape(-1,3)*.001).tolist(),[],faces)
    me.update()
    for f in me.polygons:
        f.use_smooth = f.index>=2*len(cap)
    ob = bpy.data.objects.new(name,me)
    bpy.context.collection.objects.link(ob)
    if high:
        # Sample the filed faces throughout their interior. Values interpolated
        # only from the perimeter would leave radial streaks on the flat iron.
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.subdivide_edges(bm,edges=list(bm.edges),cuts=3,use_grid_fill=True)
        bm.to_mesh(me)
        bm.free()
        co = np.empty(3*len(me.vertices),dtype='f')
        me.vertices.foreach_get('co',co)
        x,y,z = co.reshape(-1,3).T*1000
        grain = sin(1.11*x+.72*y)*cos(y*1.22+z)
        scars = bell(sin(1.43*x+.41*y+.21*z),.23)
        edge = bell(abs(z-8)-half+bevel*.38,bevel*.327)
        wear = .97*edge+.031+.143*bell(x+16,16)+.28*bell(y+23,2)
        finish(me,*iron(wear,grain,scars))
    else:
        me.uv_layers.new(name='Atlas').data.foreach_set('uv',np.array(uv,dtype='f').ravel())
    return ob

def bow(high):
    a = np.arange(288 if high else 72)*2*pi/(288 if high else 72)
    r = 30.2-6.95*cos(3*a)-1.15*cos(6*a)+.46*sin(2*a+.41)
    edge = np.column_stack((cos(a)*r,sin(a)*r))
    t = np.linspace(0,-2*pi,96 if high else 24,endpoint=False)
    holes = [np.column_stack((18.77*cos(d)+9.59*cos(t),18.77*sin(d)+9.62*sin(t)))
             for d in (pi,pi/3,-pi/3)]
    return filed('Pierced trefoil',[edge,*holes],high,6.8,2.52,
                 [(.634,.145,.0034),(.258,.264,.00652),(.017,.562,.95,.111),
                  *[(.016+j*.322,.715,.296,.094) for j in range(3)]])

def bit(high):
    # The chest's pierced plate has a 10 radius eye and a 25 deep slot, half
    # width 4.5 at the throat. Leave clearance on both sides of the iron.
    edge = [(166,-3),(166,-22.3),(167.4,-23.4),(175.2,-23.4),(175.2,-12),
            (180.7,-12),(180.7,-23.4),(189,-23.4),(189,-16.3),(194.45,-16.3),
            (194.45,-23.4),(201.4,-23.4),(203,-22),(203,-3)]
    return filed('Warded bit',[np.array(edge)],high,3.8,1.05,
                 [(.83-185*.0038,.14,.0038),(.74-185*.0088,.518,.0088),(.529,.251,.439,.052)])

def shaft(high):
    path = [(4.4,18),(6.1,29),(6.21,34.2),(8.12,35.9),(8.12,39),(7.16,40.5),
            (7.12,47.41),(8.21,49.34),(8.21,52.4),(5.93,54.1),(5.62,65),
            (5.39,150),(5.81,159),(6.53,161),(6.53,164),(5.83,166),
            (5.95,202),(5.53,207),(3.48,210)]
    r,x,a = profile(path,132 if high else 20,high,inside=0)
    fields = None
    if high:
        scale = noise(a,x,28,2.5,35)
        forging = noise(a,x,9,13,16)
        ribs = bell(x-43.4,.51)+bell(x-46,.44)+bell(x-158.3,.51)
        rub = .13+.62*bell(x-37,2.4)+.48*bell(x-51,3.2)+.55*bell(x-208,4)+.25*bell(x-162,4)
        wear = rub+.05*forging-.29*ribs
        r = r+.093*scale+.117*forging-.29*ribs
        fields = iron(wear,scale,clip(.33-forging,0,1))
    return rings('Shank and collar',(x,r*cos(a),8+r*sin(a)),high,[(0,18,.018,.843,.966,.14)],
                 [(.953,.073,.028),(.954,.174,.031)],fields)

def model(high):
    return [bow(high),shaft(high),bit(high)]
