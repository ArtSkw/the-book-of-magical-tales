"""Dried spikes, paired calyces wound around a tapering stalk."""
from random import Random
import numpy as np
import bpy
from numpy import pi,cos,sin,clip
from small import PROP, bell
from turned import rings, noise, finish

LYING = PROP=='lavender'
TIE = .42*(460 if LYING else 550)
COUNT = 30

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
    u,v = root*cos(angle),root*sin(angle)
    turn = angle+rng.uniform(-.48,.48)
    cut = rng.uniform(-12,39) if LYING else rng.uniform(40,76)
    length = rng.uniform(125,231) if LYING else rng.uniform(144,281)-.16*root**2
    count = 4+(i%3!=1)
    interval = rng.uniform(12.1,17.4)
    start = length-count*interval
    tint = rng.uniform(.72,1.12)
    # Two opposed calyces at each station. Offset alternate pairs and
    # shorten them towards the head. All of them start inside the stalk.
    nodes = []
    for j in range(count):
        a = rng.uniform(-.29,.29)+1.61*j+angle
        for sign in (-1,1):
            t = start+(j+rng.uniform(-.18,.15))*interval
            nodes.append((t,a+sign*pi/2,interval*rng.uniform(.91,1.22),rng.uniform(3.12,4.36)*(1-.05*j)))
    def centre(t):
        p = clip(t/length,0,1)
        before = clip(-t/(TIE-cut),0,1)
        if LYING:
            dx = u+before*(u*.14+1.6)+p*(-14+u*.44+6*sin(turn))+p*p*6
            dy = v+before*(v*.68+3*cos(i))+p*(v*1.12+23*sin(turn))+p*p*(8*sin(turn))
            dz = t-3.1*p*p
        else:
            dx = u+before*4*cos(angle)+p*(u*1.7+6*cos(turn))+p**2*(57*cos(turn))
            dy = v+before*4*sin(angle)+p*(v*1.7+6*sin(turn))+p**2*(57*sin(turn))
            dz = t-p**3*(10+root*1.43)
        return dx,dy,TIE+dz
    x = .012+i*.0326
    section = [cut-TIE,0,.59*start,start,start+.44*(length-start),length-3]
    t = np.linspace(0,5,96 if high else 6)
    y = np.interp(t,np.arange(6),section)[:,None]
    r = np.interp(t,np.arange(6),[2.26,2.1,1.98,1.89,1.62,1.24])[:,None]
    a = angle+np.linspace(0,2*pi,18 if high else 4,endpoint=False)
    y,r,a = np.broadcast_arrays(y,r,a)
    dx,dy,dz = centre(y)
    fields = None
    if high:
        veins = noise(a,y,17,5.2,32+i)
        r = r+.077*veins
        val = tint*(1+.22*veins+.14*sin(9*a))
        bract = clip((y-start+3)/interval,0,1)
        fields = (val[...,None]*([.228,.191,.087]-bract[...,None]*[.141,.124,-.023]),.819,0)
    stem = rings('Stem %02d'%i,orient(dx+r*cos(a),dy+r*sin(a),dz),high,
                 [(0,5,x,.092,.022,.183)],[(x+.01,.027,.0091),(x+.01,.062,.0091)],fields)
    petals = []
    faces = []
    uv = []
    colours = []
    for j,(base,d,h,size) in enumerate(nodes):
        if high:
            t = np.linspace(.002,.998,18)[:,None]
            a = np.arange(20)*pi/10
            a,t = np.broadcast_arrays(a,t)
            r = size*sin(pi*t**1.19)**.81*(.98+.092*cos(4*a+2*t))
            run = 1+.21*cos(4*a+t*3)+.19*sin(d+j)+.21*cos(9*a-2*t)
            tone = (.37+1.16*t+.24*bell(t-.78,.13))*tint*run
            colours.extend((tone[...,None]*[.119,.081,.249]).reshape(-1,3))
            start_id = len(petals)
            ix = start_id+np.arange(t.size).reshape(t.shape)
            nxt = np.roll(ix,-1,axis=1)
            faces.extend(np.stack([ix[:-1],nxt[:-1],nxt[1:],ix[1:]],axis=-1).reshape(-1,4).tolist())
            faces.extend([ix[0,::-1].tolist(),ix[-1].tolist()])
        else:
            t = np.array([0,.53,.63,.54,.49,1])
            r = size*np.array([0,1.04,1.08,.88,.94,0])
            a = np.arange(-1,5)*pi/2
            q = len(petals)
            y0 = .299+j*.04
            for k in range(4):
                cur,nex = q+1+k,q+1+(k+1)%4
                faces.extend([(q,nex,cur),(q+5,cur,nex)])
                mid = x+.011
                left,right = x+.0055*k,x+.0055*(k+1)
                uv.extend([(mid,y0),(right,y0+.018),(left,y0+.018),
                           (mid,y0+.036),(left,y0+.018),(right,y0+.018)])
        dx,dy,dz = centre(base+t*h)
        reach = t*6.19+.44+1.2*sin(pi*t)
        px,py,pz = orient(dx+reach*cos(d)+r*cos(a+d),dy+reach*sin(d)+r*sin(a+d),dz-.23*r*cos(a))
        petals.extend(np.stack([px,py,pz],axis=-1).reshape(-1,3).tolist())
    me = bpy.data.meshes.new('Whorls %02d'%i)
    me.from_pydata((np.array(petals)*.001).tolist(),[],faces)
    me.update()
    me.polygons.foreach_set('use_smooth',np.ones(len(faces),bool))
    flowers = bpy.data.objects.new(me.name,me)
    bpy.context.collection.objects.link(flowers)
    if high:
        finish(me,np.array(colours),.801,0)
    else:
        me.uv_layers.new(name='Atlas').data.foreach_set('uv',np.array(uv,dtype='f').ravel())
    return stem,flowers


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
    rng = Random(21 if LYING else 44)
    return [ob for i in range(COUNT) for ob in stalk(high,i,rng)]+tie(high)
