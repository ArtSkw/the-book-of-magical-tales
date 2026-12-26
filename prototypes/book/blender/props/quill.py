"""A trimmed goose primary. The blade outline and splits are geometry, including the down."""
import numpy as np
from numpy import pi,cos,sin,clip
from small import grid,bell
from turned import rings,noise


def bend(t,x,y):
    # Same integral of the changing tangent as the 24-station quill in the book.
    s = np.arange(24)
    angles = .3*((s+.5)/24)**1.8
    u = np.linspace(0,1,25)
    xx = np.interp(t,u,np.r_[0,np.cumsum(sin(angles))*30])
    zz = np.interp(t,u,np.r_[0,np.cumsum(cos(angles))*30])
    return xx+x*cos(.3*t**1.8), y, zz-x*sin(.3*t**1.8)


def shaft(high):
    # A thin wall turns back inside the obliquely sliced end. Ink has wicked along the slit.
    a = np.arange(96 if high else 14)*2*pi/(96 if high else 14)
    cut = 12.5*(1+cos(a))**.81
    z = np.vstack([np.full_like(a,40),cut+5,cut+.44,cut,cut+.5,cut+3,
                   *[np.full_like(a,v) for v in np.linspace(30,720,385 if high else 19)]])
    a = np.broadcast_to(a,z.shape)
    t = z/720
    wall = np.ones_like(t)
    wall[:4] = np.array([.69,.68,.71,.83])[:,None]
    r = wall*4.6*(1-.81*t**1.14)*(1-.66*bell(t-1,.04))
    line = bell(a-pi,.062)
    x,y = r*cos(a),r*sin(a)
    fields = None
    if high:
        ink = clip((.074-t+.007*sin(a*5)+.003*cos(a*14))*105,0,1)
        slit = line*clip((.042-t)*52,0,1)
        grain = noise(a,z,38,120,14)
        val = (.79+.105*cos(2*a+.29)+.064*grain-.26*line+.091*bell(t-.192,.007))
        colour = val[...,None]*[.86,.715,.493]
        colour *= (1-.978*ink-.014*slit)[...,None]
        fields = (colour,.36+.108*t+.06*grain-.1*ink,0)
        x += .24*slit+.024*grain
    return rings('Calamus and rachis',bend(t,x,y),high,[(0,24,.838,.017,.14,.966)],
                 [(.75,.053,.022),(.79,.113,.015)],fields)


def vane(high,side):
    # Separate groups of barbs by pulling their free ends apart, while keeping
    # every root on the rachis. The long half faces the spine.
    cuts = [(.224,.54),(.253,.43),(.284,.26),(.376,.17),(.485,.43),(.519,.13),
            (.681,.14),(.799,.36),(.882,.19),(.927,.49),(.96,.22)] if side==1 else [
            (.221,.47),(.24,.38),(.291,.24),(.398,.13),(.581,.23),(.814,.19),(.898,.28),(.955,.23)]
    knots = [.17,.178,.189,.196,.206,.214,.234,.266,.3,.323,.351,.39,.43,.475,.54,.572,.65,
             .71,.75,.811,.844,.878,.9,.935,.95,.972,.982,.989,.993,.996,.998,.999]
    for k,d in cuts:
        gap = .0045 if d>.29 else .002
        knots.extend([k-gap,k,k+.62*gap])
    start = np.array(sorted(knots))
    limits = 1+.017*sin(379*start)+.012*cos(229*start)
    for k,d in cuts:
        limits[start==k] -= d
    u = np.unique(np.r_[start,np.linspace(start[0],start[-1],1080)]) if high else start
    v = np.linspace(0,1,92 if high else 6)
    base,f = np.meshgrid(u,v,indexing='ij')
    ratio = np.interp(base,start,limits)
    p = (base-.17)/.83
    width = np.interp(base,[.17,.196,.234,.30,.42,.55,.69,.79,.87,.94,.98,.993,.998,.999],
                      [2,9,38,70,83,89,90,83,72,48,29,17,8,.35] if side==1 else
                      [2,8,24,44,54,55,48,41,34,19,9,4,1,.35])
    w = width*f*ratio
    sweep = (.62+.17*p)*width*f**.96
    t = base+np.minimum(sweep/720,.57*(1-base)*f)*ratio
    # In the book the long web is at negative Z. Blender +Y becomes
    # glTF -Z, so a positive twist raises that edge towards local +X.
    twist = (0 if side==1 else .13)+.195*t**2
    y = side*(w+.36)*cos(twist)
    x = w*(-.244+f*ratio*(.109+.019*sin(23*t))+side*sin(twist))
    fields = uv = None
    if high:
        phase = base*171+.92*sin(14*base)+.13*sin(f*5+base*81)
        glint = sin(phase*2*pi)
        mottling = noise(base*2*pi,w,346,5.6,9)
        barb = noise(base*2*pi,w,258,20,53)
        wisps = noise(base*2*pi,w,91,16,16)
        x += .04*glint+.08*barb+.18*wisps
        stripe = sin(56*base+.31*f+1.21*sin(12*base)+.56*wisps+.23*mottling)
        dark = clip(.38+stripe*.83+.17*barb,0,1)*clip((base-.22)*7,0,1)
        down = clip((.56-base)*3.1,0,1)
        pigment = np.array([.221,.155,.106]) if side==1 else np.array([.102,.078,.064])
        value = (1+.33*glint+.32*barb+.19*wisps+.29*mottling)*(1-.69*dark)*(1-.37*bell(w,9))
        colour = (pigment+down[...,None]*[.24,.197,.15])*value[...,None]
        # Sparse pale tips, and a narrow rim of unpigmented barbs.
        speck = clip((mottling+.5*barb-.82)*3,0,1)
        rim = bell(f-1,.072)*(.76+.33*barb+.21*glint)
        colour += (rim+.85*speck)[...,None]*[.245,.174,.12]
        fields = (colour,.792+.054*barb+.064*f,0)
    else:
        uv = (.015+(.445 if side<0 else 0)+(.425 if side>0 else .261)*f,.014+(base-.17)*1.17)
    xyz = bend(t,x,y)
    # Both surfaces have the same front normal. The exported material covers the reverse.
    if side==1:
        xyz = [q[:,::-1] for q in xyz]
        if high:
            fields = (fields[0][:,::-1],fields[1][:,::-1],0)
        else:
            uv = [q[:,::-1] for q in uv]
    return grid('Inner web' if side==1 else 'Outer web',xyz,fields,uv)


DOWN_COUNT = 29


def down(high,side,i):
    # The barbs left by trimming taper to fine points. No texture alpha or colour fringe.
    u = i/(DOWN_COUNT-1)
    base = .157+.092*u+.002*side+.0012*sin(3.43*i)
    f,p = np.meshgrid(np.linspace(0,1,84 if high else 6),np.linspace(-1,1,8 if high else 2),indexing='ij')
    w = f*((11+44*u+10*sin(4.4*i+.93*side))*(1+.226*side))
    tip = 1-.989*f**1.08
    y = side*(w+1.32+3.1*f*sin(f*8+i))
    t = base+(f*(6+22*u+8*cos(3*i))+f**2*(14+9*sin(i))+2.09*p*tip)/720
    x = -w*.14+y*.15+sin(5*f+i)*f*4.6
    fields = uv = None
    if high:
        val = .84+.17*f+.18*cos(4*p+i)
        fields = (val[...,None]*[.43,.34,.25],.76,0)
    else:
        uv = (.741+.077*f,.163+.0143*(i+(DOWN_COUNT if side==1 else 0))+.0042*p)
    return grid('Down %d %d'%(side,i),bend(t,x,y),fields,uv)


def model(high):
    return [shaft(high),vane(high,1),vane(high,-1)]+[
        down(high,side,i) for side in (-1,1) for i in range(DOWN_COUNT)]
