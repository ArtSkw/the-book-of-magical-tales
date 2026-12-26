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
    r = wall*4.6*(1-.76*t**1.3)*(1-.66*bell(t-1,.04))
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
    cuts = [(0.261,.58),(.289,.31),(.335,.27),(.407,.19),(.498,.39),(.521,.13),
            (.685,.17),(.779,.31),(.864,.27),(.918,.54),(.961,.31)] if side==1 else [
            (.257,.5),(.292,.44),(.382,.14),(.589,.27),(.623,.12),(.815,.24),(.89,.43),(.951,.21)]
    knots = [.223,.231,.241,.247,.276,.308,.32,.36,.391,.43,.475,.55,.57,.65,.71,.75,.80,
             .841,.878,.9,.935,.972,.982,.989,.995,.999]
    for k,_ in cuts:
        knots.extend([k-.0029,k,k+.0036])
    start = np.array(sorted(knots))
    limits = 1+.013*sin(379*start)+.008*cos(229*start)
    for k,d in cuts:
        limits[start==k] -= d
    u = np.unique(np.r_[start,np.linspace(start[0],start[-1],1080)]) if high else start
    v = np.linspace(0,1,92 if high else 8)
    base,f = np.meshgrid(u,v,indexing='ij')
    ratio = np.interp(base,start,limits)
    p = (base-.221)/.78
    width = np.maximum(.001,sin(p*pi))**.49*(61 if side==1 else 40)
    width *= (.96+.12*sin(2*pi*p-.18)+.049*sin(6*pi*p+.9))
    width += bell(base-.296,.055)*6
    sweep = (1.01+.31*p)*width*f**.92
    # The slot is cut along a barb. Its tip is closer both to the spine and to the nib.
    t = base+np.minimum(sweep/720,.86*(1-base)*f)*ratio
    w = width*f*ratio
    y = side*(w+.36)
    x = -(w*.255-w*f*.169+y*sin(.25*t*t))+1.28*sin(23*t)*f*f
    fields = uv = None
    if high:
        phase = base*290+.82*sin(12*base)+.11*sin(f*7+base*81)
        glint = sin(phase*2*pi)
        barb = noise(base*2*pi,w,344,18,53)
        wisps = noise(base*2*pi,w,89,13,16)
        x += .057*glint+.18*barb+.26*wisps
        fleck = clip(.48+.48*sin(45*base-.37*f+1.4*sin(10*base))+.13*wisps,0,1)
        edge = bell(f-1,.112)
        vale = (.72+.16*glint+.19*barb+.14*wisps+.84*fleck**2+1.12*edge+.16*f-.25*bell(w,6))
        down = clip((.52-base)*3.95,0,1)
        pigment = np.array([.24,.172,.12]) if side==1 else np.array([.161,.113,.083])
        colour = (pigment+down[...,None]*[.444,.389,.325])*vale[...,None]
        fields = (colour,.724+.074*barb+.09*f,0)
    else:
        uv = (.015+(.445 if side<0 else 0)+(.425 if side>0 else .261)*f,.014+(base-.223)*1.25)
    xyz = bend(t,x,y)
    # Both surfaces have the same front normal. The exported material covers the reverse.
    if side==1:
        xyz = [q[:,::-1] for q in xyz]
        if high:
            fields = (fields[0][:,::-1],fields[1][:,::-1],0)
        else:
            uv = [q[:,::-1] for q in uv]
    return grid('Inner web' if side==1 else 'Outer web',xyz,fields,uv)


def down(high,side,i):
    # The barbs left by trimming taper to fine points. No texture alpha or colour fringe.
    base = .196+.006*i+.003*side
    f,p = np.meshgrid(np.linspace(0,1,84 if high else 9),np.linspace(-1,1,8 if high else 2),indexing='ij')
    w = f*(14+i*2.96+7*sin(4.4*i+.93*side))
    tip = 1-.962*f**1.4
    y = side*(w+1.32+f*sin(f*9+i))
    t = base+(f*(13+i*2+5*cos(3*i))+f**2*(10+3*sin(i))+1.51*p*tip)/720
    x = -w*.17+sin(5*f+i)*f*4.1
    fields = uv = None
    if high:
        val = .86+.14*f+.08*cos(4*p+i)
        fields = (val[...,None]*[.64,.52,.39],.76,0)
    else:
        uv = (.741+.077*f,.164+.047*(i+(9 if side==1 else 0))+.011*p)
    return grid('Down %d %d'%(side,i),bend(t,x,y),fields,uv)


def model(high):
    return [shaft(high),vane(high,1),vane(high,-1)]+[
        down(high,side,i) for side in (-1,1) for i in range(9)]
