"""Three sprung panels, a torn paper lock and the family seal."""
from random import Random
import bpy
import numpy as np
from numpy import sin,cos,pi,clip,exp
from turned import rings, noise
from small import grid, bell, flower, WORK

# At the two folds keep the compressed fibres and the small rebound on either side.
Y = np.array([-225,-210,-182,-137,-99,-84,-79,-75,-71,-65,-41,0,45,65,71,75,79,85,
              101,132,169,204,225])
X = np.array([-299,-291,-266,-208,-129,-46,43,123,201,253,288,299])

def sag(x,y):
    d = abs(y)-75
    lifted = np.maximum(0,d)
    # The lock presses the paper flat beneath the matrix.
    free = 1-bell(x+130,135)*clip((y-60)/15,0,1)
    return (3.3+lifted*(.193+free*(.10+.07*np.sign(y)+.042*sin(.018*x+.01*y)))+
            7*free*bell(d-29,29)*clip(d/20,0,1)+.0003*lifted**2+
            15*bell(x-259,121)*bell(y+225,58)+
            4.6*(x/300)**6*(1+.69*cos(.032*y+.61))+.61*sin(x*.02)*sin(.031*y)+
            .63*bell(d-7,7)-.84*bell(d,2)+2.4*bell(x-259,62)*bell(y+219,72))

def relax():
    # Keep the creases set, let only the free flap ends settle under their own weight.
    x,y = np.meshgrid(X,Y)
    cloth = grid('Fold study',(x,y,sag(x,y)),None)
    pins = cloth.vertex_groups.new(name='Creases')
    pins.add(np.flatnonzero(abs(y.ravel())<=93).tolist(),1,'REPLACE')
    sim = cloth.modifiers.new('Rag paper','CLOTH')
    sim.settings.vertex_group_mass = pins.name
    sim.settings.bending_stiffness = 18
    sim.settings.quality = 7
    sim.settings.effector_weights.gravity = .055
    for frame in range(1,5):
        bpy.context.scene.frame_set(frame)
    ev = cloth.evaluated_get(bpy.context.evaluated_depsgraph_get())
    delta = np.array([v.co.z*1000 for v in ev.data.vertices]).reshape(y.shape)-sag(x,y)
    np.save(WORK/'settled.npy',clip(delta,-3,.5))
    bpy.data.objects.remove(cloth,do_unlink=True)
    bpy.context.scene.frame_set(1)

def sheet(x,y):
    waves = np.load(WORK/'settled.npy')
    ix = np.clip(np.searchsorted(X,x)-1,0,len(X)-2)
    iy = np.clip(np.searchsorted(Y,y)-1,0,len(Y)-2)
    u = (x-X[ix])/(X[ix+1]-X[ix])
    v = (y-Y[iy])/(Y[iy+1]-Y[iy])
    def row(j):
        return waves[j,ix]*(1-u)+waves[j,ix+1]*u
    return sag(x,y)+row(iy)*(1-v)+row(iy+1)*v

def deckled(x,y):
    # A ragged, feathered edge, with stretches of intact fibre between losses.
    torn = (1.53*sin(y*.068+x*.011)+1.08*sin(.258*y+.007*x)+.71*cos(.39*y-.004*x)
            +2.6*bell(y+110,9)+2.4*bell(y-171,6))
    edges = bell(abs(x)-299,11)
    x = x-edges*np.sign(x)*(torn+1.24)
    y = y+bell(abs(y)-225,17)*(1.19*cos(x*.068)+.91*cos(x*.175)+.56*sin(x*.34))
    return x,y

def paper(high):
    if high:
        relax()
    x,y = np.meshgrid(np.linspace(-299,299,529) if high else X,np.linspace(-225,225,409) if high else Y)
    z = sheet(x,y)
    edges = bell(abs(x)-299,11)
    u,v = .014+.972*(x+299)/598,.262+.725*(y+225)/450
    if high:
        x,y = deckled(x,y)
    rng = np.random.default_rng(42)
    fibre = rng.normal(0,1,x.shape)
    crease = bell(abs(y)-75,1.52)
    line = (.5+.5*cos((x+.19*sin(y*.07))*2*pi/4.55))**4
    chain = bell((y+36+.5*sin(x*.034))%90-45,.76)
    flecks = noise(x/600*2*pi,y,46,8,47)*.073+noise(x/600*2*pi,y,8,45,46)*.085
    deckle = np.maximum(edges,bell(abs(y)-225,6))
    # Burnished creases have a narrow worn ridge beside the compressed line.
    dyestuff = (1+.72*flecks+.038*fibre+deckle*(.12+.18*fibre)
                -.45*crease+.10*bell(abs(y)-79,2.4)-.053*line-.114*chain)
    fields = (dyestuff[...,None]*[.509,.409,.272],.886-.075*line-.095*chain,0)
    if high:
        z += .041*fibre-.071*line-.112*chain+.096*edges*fibre
    top = grid('Laid paper',(x,y,z),fields if high else None,None if high else (u,v))
    if not high:
        # Spend extra samples on the torn outline without multiplying the
        # whole grid. Keep the two sides of the sheet on the same perimeter.
        import bmesh
        mesh = bmesh.new()
        mesh.from_mesh(top.data)
        border = [e for e in mesh.edges if e.is_boundary and e.calc_length()>.013]
        bmesh.ops.subdivide_edges(mesh,edges=border,cuts=2,use_grid_fill=False)
        bmesh.ops.poke(mesh,faces=[f for f in mesh.faces if len(f.verts)>4])
        mesh.to_mesh(top.data)
        mesh.free()
        uv = top.data.uv_layers.active.data
        x,y = np.array([v.co[:2] for v in top.data.vertices]).T*1000
        xx,yy = deckled(x,y)
        zz = sheet(x,y)
        for v,co in zip(top.data.vertices,np.column_stack([xx,yy,zz])*.001):
            v.co = co
        for loop in top.data.loops:
            i = loop.vertex_index
            uv[loop.index].uv = (.014+.972*(x[i]+299)/598,.262+.725*(y[i]+225)/450)
        top.data.update()
    # Solidify only after unwrapping. Compress the underside and put the edges on a
    # separate strip so a written line never bleeds through the lifted corners.
    bpy.context.view_layer.objects.active = top
    panel_faces = len(top.data.polygons)
    mod = top.modifiers.new('Two surfaces','SOLIDIFY')
    mod.thickness = .00216
    mod.offset = -1
    bpy.ops.object.modifier_apply(modifier=mod.name)
    if not high:
        me = top.data
        uv = me.uv_layers.active.data
        j = 0
        for f in me.polygons:
            if panel_faces<=f.index<2*panel_faces:
                for i in f.loop_indices:
                    a,b = uv[i].uv
                    uv[i].uv = (.285+.31*a,.013+.18*b)
            elif f.index>=2*panel_faces:
                f.use_smooth = False
                for i,(a,b) in zip(f.loop_indices,[(0,0),(1,0),(1,1),(0,1)]):
                    uv[i].uv = (.29+.0035*(j+a),.215+.022*b)
                j+=1
    return top

def lock(high):
    t,s = np.meshgrid(np.linspace(-1,1,29 if high else 4),np.linspace(0,1,131 if high else 12))
    x,y = -135+13*t+7*s,87+118*s-6*abs(t)*s**9
    z = sheet(x,y)+1.32+.81*bell(s-.8,.12)+.34*t*t
    val = 1+.08*sin(x*2)+.04*cos(y*3)
    ob = grid('Paper tongue',(x,y,z),(val[...,None]*[.278,.207,.126],.84,0) if high else None,
              None if high else (.688+t*.032,.017+s*.174))
    bpy.context.view_layer.objects.active = ob
    panel_faces = len(ob.data.polygons)
    mod = ob.modifiers.new('Folded strip','SOLIDIFY')
    mod.thickness = .00135
    bpy.ops.object.modifier_apply(modifier=mod.name)
    if not high:
        uv = ob.data.uv_layers.active.data
        j=0
        for f in ob.data.polygons:
            if panel_faces<=f.index<2*panel_faces:
                for i in f.loop_indices:
                    uv[i].uv.x += .093
            elif f.index>=2*panel_faces:
                f.use_smooth = False
                for i,(a,b) in zip(f.loop_indices,[(0,0),(1,0),(1,1),(0,1)]):
                    uv[i].uv = (.88+.0035*(j+a),.048+.025*b)
                j+=1
    return ob

def seal(high):
    outline = [(44,-.12),(51,.5),(54,2.4),(53.2,5.9),(48.4,10.3),(41,12),(34.5,11.1),
               (31,8.35),(29.7,7.4),(26.5,7.4),(18,7.4),(3.8,7.4)]
    if high:
        from turned import profile
        r,h,a = profile(outline[:9],432,True,seam=0,inside=0)
        flat = np.broadcast_to(np.linspace(29.6,.18,171)[:,None],(171,a.shape[1]))
        r = np.vstack((r,flat))
        h = np.vstack((h,np.full_like(flat,7.4)))
        a = np.broadcast_to(a[0],h.shape)
    else:
        r,h = np.array(outline,dtype=float).T
        r,h,a = np.broadcast_arrays(r[:,None],h[:,None],np.arange(64)*pi/32)
    rim = clip((r-30)/22,0,1)
    run = exp((cos(a-4.1)-1)*19)
    swell = 3.8*sin(3*a+.76)+2.2*sin(7*a-2.1)+1.06*sin(11*a)+7.4*run
    radius = r+rim*swell
    h = h+clip(h/6,0,1)*rim*(1.4*cos(3*a)+1.7*sin(a+.2)+.79*sin(11*a-.7))
    x,y = radius*cos(a)-130,radius*sin(a)+130
    fields = None
    if high:
        tool = flower(r/29.7,a)
        ripple = noise(a,r,46,1.9,45)
        bubbles = clip(noise(a,r,76,.76,22)-.59,0,1)
        h = h+2.01*tool+.16*ripple*rim-.38*bubbles
        stain = 1+.14*noise(a,r,12,8,43)+.055*ripple+.12*tool-.17*rim-.37*bubbles
        fields = (stain[...,None]*[.329,.0085,.0056],.405+.065*ripple+.06*rim-.038*tool,0)
    # Locally follow the slope of the flap. A radial chart keeps the stamp crisp.
    h = h+sheet(x,y)-.54
    obj = rings('Pressed wax',(x,y,h),high,[(0,11,.01,.01,.1,.1)],[(.92,.14,.042),(.135,.131,.008)],fields)
    if not high:
        uv = obj.data.uv_layers.active.data
        for f in obj.data.polygons[:-2]:
            for i in f.loop_indices:
                j,k = divmod(obj.data.loops[i].vertex_index,64)
                rr = [.121,.117,.111,.104,.097,.091,.083,.078,.075,.067,.046,.0095][j]
                uv[i].uv = (.136+rr*cos(a[j,k]),.131+rr*sin(a[j,k]))
    return obj

def handwriting(rgb):
    # A nib sweeps through connected loops and hairlines. Vary x-height,
    # slant, ascenders and descenders independently of the wandering baseline.
    rng = Random(87)
    n = len(rgb)
    ink = np.zeros((n,n))
    # Work in paper coordinates so the letters turn with the two folds.
    def stroke(x,y,r):
        u = n*(.014+.972*(x+299)/598)
        v = n*(.262+.725*(y+225)/450)
        i,j = int(u),int(v)
        yy,xx = j+offset[:,None],i+offset
        patch = ink[j-5:j+6,i-5:i+6]
        np.maximum(patch,clip(r+.72-np.hypot(xx-u,yy-v),0,1),out=patch)

    offset = np.arange(-5,6)
    for row,start,end in [(151,-38,169),(121,-54,214),(41,-203,238),(9,-249,228),
                          (-22,-242,211),(-111,-245,228),(-140,-237,142),(-176,38,215)]:
        def mark(x,y,r):
            stroke(x,row+y+1.6*sin(.047*x+row)+.008*x,r)

        while start<end-25:
            run = min(rng.uniform(29,102),end-start)
            pen = start
            while pen<start+run-6:
                advance = rng.uniform(5.4,13.7)
                tall = rng.random()<.21 or (pen==start and rng.random()<.54)
                height = rng.uniform(5.9,10.4)*(1.86 if tall else 1)
                depth = rng.uniform(5,9) if rng.random()<.17 else rng.uniform(0,1.8)
                curl = rng.uniform(2.4,5.1) if tall else rng.uniform(-1.9,3.8)
                slant = rng.uniform(.31,.53)
                shoulder = rng.uniform(-.31,.42)
                for t in np.linspace(0,1,136):
                    phase = 2*pi*t
                    y = (.5-.5*cos(phase))*height-depth*max(0,-sin(phase))**3
                    x = pen+t*advance+slant*y+curl*sin(phase)+shoulder*y*sin(phase*2)
                    mark(x,y,.88+1.25*max(0,-sin(phase)))
                if tall and rng.random()<.42:
                    for t in np.linspace(-1,1,24):
                        mark(pen+.85*advance+6*t,.58*height+t,.93)
                elif not tall and rng.random()<.11:
                    mark(pen+advance,height+4,1.58)
                pen += advance
            start = pen+rng.uniform(10,18)
        if row==-176:
            for t in np.linspace(0,2*pi,780):
                mark(pen-47+59*cos(t)+13*sin(t),-5+4*sin(t)+2*sin(t*2),1.2+.49*cos(t))
    assert .012 < ink.mean() < .09
    rgb *= 1-ink[...,None]*[.81,.805,.78]

def model(high):
    return [paper(high),lock(high),seal(high)]
