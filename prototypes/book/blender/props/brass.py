"""Planished sheet, cast mouldings and turned fillets in one yellow alloy."""
import numpy as np
from numpy import exp, sin, cos, clip
from turned import noise


def bell(d, w):
    return exp(-(d/w)**2)


def work(r,z,a,rub,oxide,engraving=0,hammer=1):
    """Press the tool into the master in the local normal direction. The two
    noise scales keep the hammer marks small even on a broad dish or lid."""
    dr,dz = np.gradient(r,axis=0),np.gradient(z,axis=0)
    length = np.maximum(.001,np.hypot(dr,dz))
    travel = np.cumsum(length.mean(axis=1))[:,None]
    wide = clip((r-35)/74,0,1)
    def grain(n,h,seed):
        return wide*noise(a,travel,n,h,seed)+(1-wide)*noise(a,travel,n//2,h,seed)
    blows = grain(72,10,26)
    scale = grain(30,18,17)
    spots = grain(177,3.8,73)
    tooth = grain(352,1.9,37)
    pit = clip((-spots-.51-.22*tooth)*2.1,0,1)
    lathe = sin(travel*3.1+.3*sin(7*a))*.026
    wear = clip(rub*(.95+.13*scale+.12*spots),0,1)
    relief = (.21*blows*hammer+.041*spots+.018*tooth-.095*pit+.52*lathe)*(1-.68*wear)
    relief += engraving
    dark = clip(oxide+.15*pit-.055*scale-.025*spots-.32*wear,0,.96)
    value = (1+.062*scale+.038*spots+.051*tooth+.25*wear)*(1-.85*dark)
    # The same yellow brass as the binding. Tarnish collects in the cuts,
    # while the broad planished faces hold a continuous reflection.
    colour = value[...,None]*[.426,.202,.041]
    rough = clip(.315+.19*dark-.106*wear+.021*spots+.015*tooth,.20,.63)
    metal = .966+.028*wear-.094*dark
    return (r+relief*dz/length,z-relief*dr/length),(colour,rough,metal)
