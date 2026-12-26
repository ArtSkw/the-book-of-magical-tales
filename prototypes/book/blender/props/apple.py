"""An uneven russet apple. All skin fields are periodic about the stem axis."""
import sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parent))
import numpy as np
from numpy import cos,sin,exp,clip
from turned import build, rings, profile, noise

SIZE = (.20,.19660634175,.17504806665)
BODY = [(3,15),(10,12),(21,4),(32,1),(45,2),(58,7),(70,15),(81,27),
        (91,44),(97,64),(100,84),(99,103),(95,120),(88,136),(77,151),
        (64,163),(51,170),(38,173),(28,171),(19,165),(12,157),(8,146),(3,141)]


def blend(a,b,t):
    return a+(np.asarray(b)-a)*t[:,:,None]


def lenticels(a,h):
    # Jittered cork pores with a mix of small pinpricks and larger flecks.
    rng = np.random.default_rng(814)
    u,v = (a/np.pi)*32,h/8
    i,j = np.floor(u).astype(int)%64,np.floor(v).astype(int)
    offsets = rng.uniform(.14,.86,(2,64,j.max()+1))
    size = rng.uniform(.052,.126,(64,j.max()+1))[i,j]
    du,dv = u%1-offsets[0,i,j],v%1-offsets[1,i,j]
    return exp(-(du*du+dv*dv*1.35)/size**2)*rng.uniform(.0,.54,(64,j.max()+1))[i,j]


def skin(r,z,a,bruise):
    # Work in distance along each meridian, through both shoulders and into the eye.
    arc = np.hypot(np.diff(r,axis=0),np.diff(z,axis=0))
    h = np.vstack([np.zeros_like(r[0]),np.cumsum(arc,axis=0)])
    warp = a+.022*sin(4*a+h*.047)+.029*noise(a,h,8,51,2)
    pulp = noise(a,h,18,19,3)
    mottling = noise(a,h,69,6.8,53)
    fine = noise(a,h,175,2.4,51)
    stripe = .58*noise(warp,h,64,52,4)+.5*noise(warp,h,114,37,5)
    side = cos(a+.84)+.14*cos(3*a+.26)
    blush = clip(.76-.70*side+.41*stripe+.24*pulp+.29*mottling+.16*fine,0,1)
    blush = blush*blush*(3-2*blush)
    # Amber ground, vermilion blush, deep red streaks and a dry russet shoulder.
    colour = blend([.55,.269,.038],[.31,.021,.01],blush)
    colour = blend(colour,[.14,.006,.003],clip(stripe+.48*pulp-.09,0,.84)*blush)
    rough_cap = clip((53-r+12*pulp+10*mottling+8*fine)/26,0,1)
    rust = clip(rough_cap+.41*np.maximum(0,mottling+fine-.56),0,1)
    colour = blend(colour,[.24,.103,.025],rust)
    colour = blend(colour,[.084,.026,.008],clip(bruise*(.97+.19*mottling),0,1))
    colour *= (1+.23*pulp+.34*mottling+.26*fine)[:,:,None]
    dots = lenticels(a,h)*clip((r-12)/32,0,1)
    colour = blend(colour,[.65,.39,.135],dots)
    rough = .455+.21*rust+.055*fine+.081*bruise+.025*pulp
    relief = .08*mottling+.047*fine+.105*dots+rust*(.13*fine+.18*mottling)
    return relief,(colour,rough,0)


def fruit(high):
    r,z,a = profile(BODY,624 if high else 48,high,seam=np.pi/4)
    crown = exp(-((z-169)/26)**2)
    heel = exp(-((z-2)/23)**2)
    flutes = cos(5*a+.28*sin(3*a)+.005*z)
    bruise = exp(2*(cos(a+3.06)-1)/.18**2-((z-106-11*sin(4*a))/13)**2)
    radial = clip(r/29,0,1)
    r = r+radial*((.89+1.16*(crown+heel))*flutes+.98*sin(3*a+.83)+
                  .59*cos(2*a+.021*z)-1.46*bruise)
    z = z+radial*(crown*(1.8*flutes+2.18*cos(a-.46))-heel*1.82*flutes)
    fields = None
    if high:
        relief,fields = skin(r,z,a,bruise)
        # Compare the same meridian at both sides of the wrap. A non-periodic
        # octave would show as a vertical line from the stalk to the blossom.
        pair = [np.repeat(v[:,:1],2,axis=1) for v in (r,z,a,bruise)]
        pair[2][:,1] += 2*np.pi
        test, (pigment,rough,_) = skin(*pair)
        for field in (test,pigment,rough):
            assert np.allclose(field[:,0],field[:,1]), 'Discontinuous apple skin'
        dr,dz = np.gradient(r,axis=0),np.gradient(z,axis=0)
        length = np.hypot(dr,dz)
        r,z = r+relief*dz/length,z-relief*dr/length
    x = r*cos(a)+.013*(z-135)
    y = r*sin(a)-.009*(z-135)
    body = rings('Renette',(x,y,z),high,[(0,22,.012,.124,.976,.864)],
                 [(.65,.052,.026),(.72,.052,.026)],fields)
    # A bent woody stalk with a swollen seat and a lighter broken end.
    r,z,a = profile([(4.7,137),(5,146),(3.9,151),(3,163),(2.95,174),
                    (4.35,181),(3.8,183)],72 if high else 9,high)
    t = (z-137)/46
    if high:
        fibre = noise(a,z,19,9,47)
        r = r+.24*fibre
        bark = (1+.52*fibre+.25*noise(a,z,9,6,7))[:,:,None]*[.196,.104,.038]
        fields = blend(bark,[.51,.27,.11],clip(z-182,0,1)),.65,0
    bend = 16*t**1.8-2.6*sin(np.pi*t)
    top = z+(.73*sin(3*a)-1.5*cos(a))*t**4
    stem = rings('Stalk',(r*cos(a)+bend,r*sin(a)-11*t*t,top),
                 high,[(0,6,.012,.012,.192,.094)],[(.25,.05,.024),(.315,.05,.024)],fields)
    # The five dried sepals nest inside the blossom end, clear of the desk.
    r,z,a = profile([(2,5),(6,7),(9,10),(5,16)],120 if high else 20,high)
    lobe = ((1+cos(5*a))*.5)**4
    r = r+(4.5*lobe-1)*exp(-((z-10)/2.4)**2)
    z = z-2.25*lobe
    if high:
        fields = (.77+.53*lobe+.19*noise(a,z,18,3,13))[:,:,None]*[.065,.024,.009],.79,0
    eye = rings('Calyx',(r*cos(a)-1.65,r*sin(a)+1.15,z),high,[(0,3,.37,.012,.23,.09)],
                [(.8,.05,.023),(.87,.05,.023)],fields)
    return [body,stem,eye]


if __name__=='__main__':
    build(fruit,SIZE)
