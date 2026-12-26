"""Three sprung panels, a torn paper lock and the family seal."""
from random import Random
import bpy
import numpy as np
from numpy import sin,cos,pi,clip,exp
from turned import rings, noise
from small import grid, bell, flower, WORK

# At the two folds keep the compressed fibres and the small rebound on either side.
Y = np.array([-225,-213,-194,-169,-151,-133,-122,-109,-92,-81,-77,-75,-72,-66,
              -54,-34,-16,3,27,42,58,68,72,75,78,82,91,105,117,129,148,171,193,211,225])
X = np.array([-299,-291,-266,-208,-129,-46,43,123,201,253,288,299])

def sag(x,y):
    d = abs(y)-75
    lifted = np.maximum(0,d)
    return (3.3+lifted*(.161+.023*sin(.019*x+.01*y))+.00016*lifted**2+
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

def paper(high):
    if high:
        relax()
    x,y = np.meshgrid(np.linspace(-299,299,529) if high else X,np.linspace(-225,225,409) if high else Y)
    z = sheet(x,y)
    # A ragged, feathered edge, with stretches of intact fibre between losses.
    torn = (1.22*sin(y*.054+x*.011)+.69*sin(.128*y+.007*x)+.42*cos(.29*y-.004*x)
            +2.6*bell(y+110,9)+2.4*bell(y-171,6))
    edges = bell(abs(x)-299,11)
    u,v = .014+.972*(x+299)/598,.262+.725*(y+225)/450
    x = x-edges*np.sign(x)*(torn+1.24)
    y = y+bell(abs(y)-225,17)*(.81*cos(x*.068)+.49*cos(x*.152))
    rng = np.random.default_rng(42)
    fibre = rng.normal(0,1,x.shape)
    crease = bell(abs(y)-75,1.52)
    line = (.5+.5*cos((x+.19*sin(y*.07))*2*pi/4.55))**4
    chain = bell((y+36+.5*sin(x*.034))%90-45,.76)
    flecks = noise(x/600*2*pi,y,46,8,47)*.073+noise(x/600*2*pi,y,8,45,46)*.085
    dyestuff = (1+flecks+.048*fibre-.086*edges-.235*crease-.039*line-.114*chain)
    fields = (dyestuff[...,None]*[.328,.259,.175],.886-.075*line-.095*chain,0)
    if high:
        z += .041*fibre-.071*line-.112*chain+.096*edges*fibre
    top = grid('Laid paper',(x,y,z),fields if high else None,None if high else (u,v))
    # Solidify only after unwrapping. Compress the underside and put the edges on a
    # separate strip so a written line never bleeds through the lifted corners.
    bpy.context.view_layer.objects.active = top
    mod = top.modifiers.new('Two surfaces','SOLIDIFY')
    mod.thickness = .00216
    mod.offset = -1
    bpy.ops.object.modifier_apply(modifier=mod.name)
    if not high:
        me = top.data
        uv = me.uv_layers.active.data
        j = 0
        for f in me.polygons:
            if f.normal.z<-.5:
                for i in f.loop_indices:
                    a,b = uv[i].uv
                    uv[i].uv = (.285+.31*a,.013+.18*b)
            elif abs(f.normal.z)<.5:
                f.use_smooth = False
                for i,(a,b) in zip(f.loop_indices,[(0,0),(1,0),(1,1),(0,1)]):
                    uv[i].uv = (.29+.0069*(j+a),.215+.022*b)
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
    mod = ob.modifiers.new('Folded strip','SOLIDIFY')
    mod.thickness = .00135
    bpy.ops.object.modifier_apply(modifier=mod.name)
    if not high:
        uv = ob.data.uv_layers.active.data
        j=0
        for f in ob.data.polygons:
            if f.normal.z<-.5:
                for i in f.loop_indices:
                    uv[i].uv.x += .093
            elif abs(f.normal.z)<.5:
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
    # Disconnected quill gestures with varying pressure. No alphabet or word shapes.
    rng = Random(87)
    n = len(rgb)
    for row in (13,32,51,-105,-129,-153):
        start = rng.uniform(-234,-207)
        end = rng.uniform(77,226)
        while start<end:
            span = rng.uniform(19,77)
            amp = rng.uniform(2.2,4.7)
            phase = rng.uniform(0,pi)
            for t in np.arange(0,span,.21):
                x = t+start+1.41*sin(t*.71+phase)
                y = row+amp*sin(t*.71+phase)*(.65+.45*cos(t*.21))+1.68*sin(x*.083)+.006*x
                px = round(n*(.014+.972*(x+299)/598))
                py = round(n*(.262+.725*(y+225)/450))
                pressure = (.47+.25*sin(.71*t)**2)*min(1,(span-t)/5)
                rgb[py-1:py+2,px-1:px+2] *= 1-pressure*np.array(
                    [[.018,.084,.013],[.048,.221,.042],[.021,.096,.018]])[:,:,None]
            start += span+rng.uniform(8,21)

def model(high):
    return [paper(high),lock(high),seal(high)]
