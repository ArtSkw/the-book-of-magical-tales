"""A seal cutter's six-petal matrix and the remains of a stick of sealing wax."""
import numpy as np
from numpy import pi,cos,sin,clip
from turned import rings,profile,noise
from small import bell,flower

def stamp(r,h,a):
    # The stamp rests on the rolled edge and the handle's belly.
    co,si = cos(.3292),sin(.3292)
    return 60+co*r*cos(a)-si*h,70+si*r*cos(a)+co*h,12.83-r*sin(a)

def die(high):
    path = [(1.3,0),(12.32,0),(12.82,.64),(12.82,1.66),(12.25,2.1),(12.5,4.76),
            (12.74,5.61),(12.14,6.6),(8.43,8.36),(7.81,10.01),(8.19,12.24),(7.89,13.2),(6.1,13.2)]
    if high:
        r,z,a = profile(path[1:],384,True,seam=0,inside=0)
        plate = np.broadcast_to(np.linspace(.05,12.28,188)[:,None],(188,a.shape[1]))
        r = np.vstack((plate,r))
        z = np.vstack((np.zeros_like(plate),z))
        a = np.broadcast_to(a[0],z.shape)
        # Reverse the wax punch so each vein catches the light on the other wall.
        tool = flower(r/12.375,-a)*(z<.05)
        filing = noise(a,r+z,113,.42,55)
        pits = noise(a,r+z,41,1.65,46)
        turned = bell(z-2.37,.19)+bell(z-4.34,.19)+bell(z-11.31,.27)
        rubbed = bell(r-12.5,.32)+bell(z-12.86,.34)
        z = z+.764*tool+.012*filing
        r = r-.138*turned+.016*pits
        val = .88+.078*filing+.124*pits-.42*turned+.18*rubbed
        fields = ((val*clip(1-.926*tool,.235,1))[...,None]*[.59,.377,.146],
                  .343+.075*filing+.096*turned+.36*tool-.096*rubbed,.824-.38*tool)
    else:
        r,z,a = profile(path,48,False,seam=0)
        fields = None
    ob = rings('Cut matrix and socket',stamp(r,z,a),high,
               [(0,1,.01,.01,.18,.18),(1,12,.493,.018,.49,.219)],
               [(.243,.245,.023),(.558,.305,.052)],fields)
    if not high:
        uv = ob.data.uv_layers.active.data
        for f in ob.data.polygons[:48]:
            for i in f.loop_indices:
                row,j = divmod(ob.data.loops[i].vertex_index,48)
                radius = .225*r[row,j]/12.32
                uv[i].uv = (.243+radius*cos(a[row,j]),.245+radius*sin(a[row,j]))
    return ob

def handle(high):
    path = [(6.33,12.75),(7.43,13.45),(7.84,14.61),(7.48,15.92),(6.29,17.1),
            (5.71,21.5),(6.84,28),(10.24,37),(12.32,43),(12.82,47.5),
            (12.31,51.61),(10.64,55.24),(7.34,58.17),(3.62,59.42)]
    r,h,a = profile(path,272 if high else 40,high)
    fields = None
    if high:
        r,h,a = [np.repeat(q,2,axis=0) for q in (r,h,a)]
        for field in (r,h):
            field[1:-1:2] = .5*(field[:-2:2]+field[2::2])
        r,h,a = r[:-1],h[:-1],a[:-1]
        cut = bell(h-18.2,.22)+bell(h-19.33,.27)+bell(h-54.1,.26)
        rings_in_wood = r*cos(a+.23)+.049*h+1.6*sin(.19*h+.76*sin(a))
        growth = sin(6.6*rings_in_wood+.84*sin(rings_in_wood*2.7))
        pore = noise(a,h,132,5.5,90)
        swirl = noise(a,h,28,12,53)
        hand = bell(h-42,14)
        val = (1+.21*pore+.15*growth+.27*swirl-.52*cut+.24*hand)
        fields = (val[...,None]*[.112,.056,.021],.503-.147*hand+.104*cut+.07*pore,0)
        r = r-.21*cut+.025*pore+.012*growth
    return rings('Turned pearwood',stamp(r,h,a),high,[(0,13,.497,.399,.487,.583)],
                 [(.662,.307,.041),(.763,.31,.05)],fields)

def stick(high):
    # The softened octagonal stick collapses along one side as it melts. The last
    # run shares its topology with the burnt end so there is no seam across the drop.
    profile_points = [(5.66,-65),(6.23,-64.23),(6.3,-59),(6.27,-44),(6.26,22),(6.3,44),
                      (6,53),(6.63,57),(5.5,60),(5.34,63),(6.81,66),(6.15,69),(4.38,71),(.8,71.8)]
    r,t,a = profile(profile_points,192 if high else 24,high,seam=-pi/2,inside=0)
    if high:
        # Densify through the recessed maker's device.
        t = np.linspace(-65,71.8,812)
        r = np.interp(t,*np.array(profile_points).T[::-1])
        r,t,a = np.broadcast_arrays(r[:,None],t[:,None],a[0])
    slump = clip((t-47)/17,0,1)
    slump = slump*slump*(3-2*slump)
    run = clip((t-56)/11,0,1)
    scorch = clip((t-36+2.6*sin(5*a)+3*cos(3*a))/19,0,1)
    fields = None
    if high:
        hand = noise(a,t,27,13,44)
        skin = noise(a,t,74,1.1,23)
        mark = flower(np.hypot(t+44,6*cos(a))/4.5,np.arctan2(6*cos(a),t+44))*(sin(a)>0)
        vein = bell(t+49.4,.221)+bell(t+38.44,.221)
        ridge = bell(abs(sin(a+.023)),.055)*(1-slump)
        # Hand wear follows the raised ribs. Soot remains in the folds of
        # the last drop, with a warmer spot where the surface flowed again.
        rub = (.54-.46*cos(8*a))*bell(t+16,42)*(1-slump)
        val = 1+.115*skin+.17*hand+.19*ridge-.67*mark-.24*vein+.28*rub
        soot = clip(scorch*(1.08+.22*skin+.14*hand)-.38*run*bell(t-67,4),0,1)
        colour = val[...,None]*([.068,.0036,.007]-(soot**1.4)[...,None]*[.064,.0012,.0047])
        fields = (colour,.54+.064*skin+.10*mark+.13*soot-.36*run-.135*rub,0)
        r = r+.054*hand+.018*skin-.36*mark-.16*vein+.056*ridge
    radial = r*(1-.021*cos(8*a)*(1-slump)+.071*slump*sin(3*a+t*.43))
    x = radial*cos(a)+.21*sin(.076*t)+2.25*run
    height = 5.19-2.85*slump+radial*sin(a)*(.838-.491*slump)
    height = np.maximum(.016,height)
    sa,ca = sin(1.95),cos(1.95)
    return rings('Cast wax',(ca*x+sa*t,sa*x-ca*t,height),high,
                 [(0,13,.014,.493,.462,.488)],[(.875,.31,.052),(.967,.313,.021)],fields)

def model(high):
    return [stick(high),die(high),handle(high)]
