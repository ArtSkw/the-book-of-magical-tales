"""Dried spikes, paired calyces wound around a tapering stalk."""
from random import Random
import numpy as np
import bpy
from numpy import pi,cos,sin,clip
from small import PROP, bell
from turned import rings, noise, finish

LYING = PROP=='lavender'
TIE = .42*(460 if LYING else 550)
COUNT = 20

def orient(x,y,z):
    if not LYING:
        return x,y,z
    # Compress the underside against the desk, lifting only above the wool.
    floor = .16+3.58*clip((z-290)/35,0,1)
    return z,y,np.maximum(floor,18-x)

def stalk(high,i,rng):
    # A spiral packing at the tie. Keep the stalk ends in the neck of the vase.
    angle = i*2.399963
    root = 11.6*np.sqrt((i+.5)/COUNT)
    x0,y0 = root*cos(angle),root*sin(angle)
    turn = angle+rng.uniform(-.48,.48)
    cut = rng.uniform(-12,39) if LYING else rng.uniform(40,76)
    length = rng.uniform(125,218) if LYING else rng.uniform(152,287)-.23*root**2+19*sin(i*1.56)
    bow = rng.uniform(-6,6)
    gauge = rng.uniform(.94,1.35)
    count = 4+(i%2)
    interval = rng.uniform(12.4,16.3)
    start = length-count*interval
    tint = rng.uniform(.65,1.31)
    # Two opposed calyces at each station. Offset alternate pairs and
    # shorten them towards the head. All of them start inside the stalk.
    nodes = []
    for j in range(count):
        a = rng.uniform(-.29,.29)+1.61*j+angle
        for sign in (-1,1):
            if j<count-1 and rng.random()<.14:
                continue
            t = start+(j+rng.uniform(-.18,.15))*interval
            nodes.append((t,a+sign*pi/2,interval*rng.uniform(1.05,1.25),rng.uniform(5.35,6.48)*(1-.034*j)))
    def centre(t):
        p = clip(t/length,0,1)
        before = clip(-t/(TIE-cut),0,1)
        if LYING:
            dx = x0+before*(x0*.14+1.6)+p*(-17+x0*.34+5*sin(turn))+p*p*8
            dy = y0+before*(y0*.68+3*cos(i))+p*(y0*1.18+21*sin(turn))+p*p*(10*sin(turn))
            # The outer sprays arch just over the bit of the coffer key.
            dx -= 13*p**2*clip(-sin(turn),0,1)
            dz = t-3.1*p*p
        else:
            spread = 35+2.99*root
            dx = x0+before*4*cos(angle)+p*(x0*1.55+9*cos(turn))+p**2*spread*cos(turn)
            dy = y0+before*4*sin(angle)+p*(y0*1.55+9*sin(turn))+p**2*spread*sin(turn)
            dz = t-p**3*(10+root*1.43)
        bend = bow*(sin(pi*p)+.48*sin(pi*before))
        return dx-bend*sin(turn),dy+bend*cos(turn),TIE+dz
    x = .012+i*.0486
    # End inside the last pair, so the cut never sticks out between them.
    end = max(node[0] for node in nodes)+1.4
    section = [cut-TIE,(cut-TIE)*.5,0,.62*start,start,start+.49*(length-start),end]
    t = np.linspace(0,6,96) if high else np.array([0,1,2,3,4,6])
    y = np.interp(t,np.arange(7),section)[:,None]
    r = np.interp(t,np.arange(7),[2.7,2.51,2.38,2.28,2.14,1.9,1.34])[:,None]*gauge
    a = angle+np.linspace(0,2*pi,18 if high else 3,endpoint=False)
    y,r,a = np.broadcast_arrays(y,r,a)
    dx,dy,dz = centre(y)
    fields = None
    if high:
        veins = noise(a,y,17,5.2,32+i)
        r = r+.077*veins
        val = tint*(1+.22*veins+.14*sin(9*a))
        bract = clip((y-start+3)/interval,0,1)
        straw = [.23+.082*cos(angle),.202+.036*cos(angle),.113+.035*sin(turn)]
        fields = (val[...,None]*(straw+bract[...,None]*([.126,.099,.156]-np.array(straw))),.819,0)
    stem = rings('Stem %02d'%i,orient(dx+r*cos(a),dy+r*sin(a),dz),high,
                 [(0,5,x,.092,.037,.183)],[(x+.018,.027,.013),(x+.018,.062,.013)],fields)
    # Lose one inward-facing flower on each spike without changing the
    # random sequence that laid out the stems, or the pair at the very tip.
    away = 0 if LYING else pi/2
    lost = max(range(len(nodes)-2), key=lambda k: cos(nodes[k][1]-away))
    nodes.pop(lost)
    # Anchor to the actual straight segment between the low mesh rings.
    # This matters on the short, bowed stems at the rim of the vase.
    stations = np.r_[np.array(section)[[0,1,2,3,4,6]],length-6]
    path = centre(stations)
    def anchor(t):
        return np.array([np.interp(t,stations,c) for c in path])

    petals,faces,uv,colours,normals = [],[],[],[],[]
    details = Random(105+i)
    for base,d,h,size in nodes:
        kind = details.randrange(6)
        opened = kind==5
        size *= details.uniform(.84,1.23)
        h *= details.uniform(.82,1.04)
        d += details.uniform(-.31,.31)
        foot = anchor(base)
        tip = anchor(base+h)
        tip[2] = foot[2]+h
        tip[:2] = foot[:2]+.86*(tip[:2]-foot[:2])
        outward = np.array([cos(d),sin(d),0])
        tip += details.uniform(5.7,10.1)*outward
        # Leave gaps on the back of a spike, preserving its terminal pair.
        facing = cos(d-away) if base<end-6 else 0
        if facing>.70:
            continue
        # Turn the widest section toward the exposed side of the spray.
        axis = tip-foot
        span = np.linalg.norm(axis)
        along = axis/span
        side = np.cross(along,[-1,-.12,-.72] if LYING else [.2,-1,.16])
        side /= np.linalg.norm(side)
        front = np.cross(side,along)
        q = len(petals)
        if high:
            t = np.linspace(.001,.999,24)[:,None]
            a = np.arange(30)*pi/15
            a,t = np.broadcast_arrays(a,t)
            ix = q+np.arange(t.size).reshape(t.shape)
            nxt = np.roll(ix,-1,axis=1)
            faces.extend(np.stack([ix[:-1],nxt[:-1],nxt[1:],ix[1:]],axis=-1).reshape(-1,4).tolist())
            faces.extend([ix[0,::-1].tolist(),ix[-1].tolist()])
            t,a = t.ravel(),a.ravel()
            ridge = cos(5*a+2*t+kind)
            radius = np.sqrt(4*t*(1-t))*(1+.052*ridge)
            u,v = radius*cos(a),radius*sin(a)
            tone = (.55+.85*t+.2*ridge)*(.86+.06*kind)
            colours.extend(tone[:,None]*[.135,.121,.315])
        else:
            # Mirror the cheeks into the same chart. Save samples on the
            # underside and spend them on the two lips of an open flower.
            count = 18 if opened else 14 if size<4.96 or facing>.08 else 16
            a = 2*pi*np.arange(count)/count
            a += (.29 if opened else .19)*sin(a)
            t = np.r_[.5-.5*cos(a),.33,.68,.5]
            u = np.r_[sin(a),0,0,0]
            v = np.r_[np.zeros(count),.94,.93,-1]
            lo,hi,back = q+count,q+count+1,q+count+2
            left = int(count/4+.5)
            right = count-left
            for k in range(count):
                b,c = q+k,q+(k+1)%count
                faces.extend([(b,c,hi if left<=k<right else lo),(c,b,back)])
            faces.extend([(q+left,hi,lo),(q+right,lo,hi)])
            uv.extend(np.column_stack((.08+.16*kind+.029*u,.43+.038*t)))
        # Dry, pinched calyx, then a soft oval with a slightly parted lip.
        neck = 1-.49*bell(t-.105,.145)
        width = size*neck*(.89+.19*t)
        rise = span*t
        if opened:
            rise -= .089*span*bell(u,.25)*bell(t-1,.14)
            width *= 1+.19*bell(t-.9,.12)
            rise += .031*span*u*bell(t-.9,.21)
        radial = u[:,None]*side+v[:,None]*front
        # The calyx leaves the stalk at a steeper angle than the tip.
        p = foot+1.29*sin(pi*t)[:,None]*outward+radial*width[:,None]+rise[:,None]*along
        petals.extend(np.stack(orient(*p.T),axis=1))
        if not high:
            axial = (2*t-1)*2*size/span-.12*bell(t-.22,.19)
            normal = radial+axial[:,None]*along
            if opened:
                normal -= (.81*bell(u,.36)*bell(t-1,.13))[:,None]*front
            if LYING:
                normal = normal[:,[2,1,0]]*[1,1,-1]
            normals.extend(norm(normal))
    me = bpy.data.meshes.new('Whorls %02d'%i)
    me.from_pydata((np.array(petals)*.001).tolist(),[],faces)
    me.update()
    me.polygons.foreach_set('use_smooth',np.ones(len(faces),bool))
    flowers = bpy.data.objects.new(me.name,me)
    bpy.context.collection.objects.link(flowers)
    if high:
        finish(me,np.array(colours),.801,0)
    else:
        me.normals_split_custom_set_from_vertices(normals)
        coords = np.array(uv,dtype='f')[np.array(faces)]
        me.uv_layers.new(name='Atlas').data.foreach_set('uv',coords.ravel())
    return stem,flowers


def stretch_charts(me):
    # The repeated charts are small in the projection mesh. Spread the
    # analytic flower finish over the free strip between stems and linen.
    layer = me.uv_layers.active.data
    coords = np.empty((len(layer),2),dtype='f')
    layer.foreach_get('uv',coords.ravel())
    x,y = coords.T
    buds = (y>.3)&(y<.69)
    mid = .08+.16*np.floor(x[buds]/.16)
    x[buds] = mid+(x[buds]-mid)*(.042/.029)
    y[buds] = .43+(y[buds]-.43)*3
    layer.foreach_set('uv',coords.ravel())


def bud_maps(rgb,normal,orm,empty):
    # Shared charts keep the five fine folds legible after minification.
    y,x = np.mgrid[:len(rgb),:len(rgb)]/len(rgb)
    chart = (y>.30)&(y<.69)
    kind = np.minimum(5,(x[chart]/.16).astype(int))
    u = clip((x[chart]-.08-.16*kind)/.042,-1.12,1.12)
    t = clip((y[chart]-.43)/.114,0,1)
    fold = (8+sin(kind))*u+.83*sin(4*t+kind)+kind+.57*u**3
    relief = bell(u,.99)*sin(pi*t)**.56
    ribs = cos(fold)
    split = bell(u-.13*sin(8*t),.17)*bell(t-.96,.24)*(kind==5)
    calyx = clip((.28-t+.083*ribs)*17,0,1)
    tone = (.69+.53*t+.31*bell(t-.89,.112))*(.82+.067*kind)
    tone *= 1+(.068+.088*relief)*ribs-.81*split+.039*cos(fold*2.7)*relief
    rgb[chart] = tone[:,None]*([.135,.121,.32]+calyx[:,None]*[.021,.009,-.182])
    rgb[chart] += (bell(t-.93,.12)*(1-split))[:,None]*[.033,.023,.021]
    normal[chart] = np.stack((.5+.105*relief*sin(fold),.5+.062*relief*ribs,.99+0*t),axis=-1)
    orm[chart] = [.91,.84,0]
    empty[chart] = False


def norm(v):
    return v/np.linalg.norm(v,axis=1)[:,None]

def linen(high,i,path,radius):
    # Sweep twisted linen around the bundle and through the knot.
    if high:
        p = np.pad(path,((1,1),(0,0)),mode='edge')
        t = np.arange(8)[:,None]/8
        pieces = [b+(c-b)*t*t*(3-2*t)+.5*t*(1-t)*((c-a)*(1-t)-(d-b)*t)
                  for a,b,c,d in zip(p,p[1:],p[2:],p[3:])]
        path = np.vstack([*pieces,path[-1]])
    axis = norm(np.gradient(path,axis=0))
    ref = (0,0,1) if i==0 else (1,0,0)
    normal = norm(np.cross(axis,ref))
    side = np.cross(axis,normal)
    angle = np.linspace(0,2*pi,24 if high else 4,endpoint=False)
    travel = np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]
    twist = cos(3*angle+travel[:,None]*2.33)
    rad = radius*(1+.092*twist if high else np.ones_like(twist))
    p = path[:,None,:]+rad[...,None]*(normal[:,None,:]*cos(angle)[:,None]+side[:,None,:]*sin(angle)[:,None])
    xyz = p.transpose(2,0,1)
    if not LYING:
        xyz = (-xyz[1],xyz[0],xyz[2])
    fields = ((1+.128*twist)[...,None]*[.584,.469,.32],.776,0) if high else None
    x = .012+i*.16
    return rings('Linen %d'%i,orient(*xyz),high,[(0,len(path)-1,x,.73,.141,.196)],
                 [(x+.038,.964,.019),(x+.105,.964,.019)],fields)

def tie(high):
    t = np.linspace(0,1,29)
    turn = pi+t*4*pi
    wrap = np.column_stack((14.31*cos(turn),14.31*sin(turn),TIE-12.14+11.7*t))
    out=[linen(high,0,wrap,2.71)]
    for j,side in enumerate((-1,1)):
        a = np.linspace(0,2*pi,11)
        reach = 10.64+2.42*j
        loop = np.column_stack((-16.95-2.29*sin(a),side*reach*(1-cos(a)),TIE-6+6.6*sin(a)+side*2*cos(a)))
        out.append(linen(high,1+j,loop,1.54))
        u = np.linspace(0,1,6)
        tail = np.column_stack((-17.5-2.2*sin(5*u),side*(2.2+u*(11+j*5.5)+3.28*sin(6*u)),TIE-6-u*(42-j*9)))
        out.append(linen(high,3+j,tail,1.63))
    a = np.linspace(-1.1,4.7,9)
    knot = np.column_stack((-17-3.26*cos(a),3.25*sin(a),TIE-6+.33*a))
    out.append(linen(high,5,knot,2.42))
    return out

def model(high):
    rng = Random(21 if LYING else 38)
    return [ob for i in range(COUNT) for ob in stalk(high,i,rng)]+tie(high)
