"""Brass box with an overlapping rolled lid and a blackened finial."""
import sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parent))
import numpy as np
from numpy import cos,sin,exp,clip
from turned import build, rings, profile
from brass import work, bell

SIZE = (.26,.25977783,.2505417)
BODY = [(103,0),(114,3),(120,14),(122,38),(124,73),(123,104),(125,148),
        (127,153),(127,158),(123,161),(121,163),(121,170)]
LID = [(118,162),(126,162),(129,164),(130,168),(130,172),(128,175),(124,176),
       (121,179),(111,185),(86,193),(51,200),(26,203),(23,207),(22,217),
       (14,228),(12,236),(16,245),(13,249),(2.8,251)]


def pot(high):
    parts = []
    for lid,section in enumerate((BODY,LID)):
        r,z,a = profile(section,512 if high else 48,high,inside=0)
        # A small pinch on the wall under a knock in the lid.
        dent = exp(92*(cos(a+1.93)-1))
        r = r-dent*(bell(z-166,13)*2.1+bell(z-132,20)*2.65)
        z = z-.97*dent*bell(z-175,19)
        fields = None
        if high:
            def at(h,w=1.35):
                return bell(z-h,w)
            if lid:
                polished = .72*at(174,5)+.57*at(248,3)
                # Interrupted fine lines left by spinning the lid.
                groove = bell(r-110,1.3)+.82*bell(r-106,1.1)+bell(r-33,1.2)+at(210)
                collar = bell(r-38,1.8)+at(168,2.2)
                oxide = .74*groove+.61*at(162,3)+.8*at(206,4)+.38*at(230,19)+.17*at(193,12)
                relief = -.48*groove+.3*collar
                polished += .34*collar
            else:
                groove = at(145)+at(141)+at(18)+.9*at(28)
                oxide = .76*groove+.54*at(7,7)+.62*at(161,6)
                relief = -.39*groove+.31*at(23)+.48*at(156)
                polished = .42*at(156,4)+.28*at(24,5)+.22*at(114,39)
            thumb = exp(5*(cos(a+1.34)-1))
            polished = polished*(.76+.43*thumb)+.21*thumb*at(151,21)
            # Tool marks become finer on the small turned finial. Do not
            # carry the lid's hammer facets onto its nearly flat top.
            fine = clip((27-r)/13,0,1)
            (rr,zz),fields = work(r,z,a,polished,oxide,relief,.75-.65*fine)
            r,z = r+(rr-r)*(1-.88*fine),z+(zz-z)*(1-.88*fine)
            if lid:
                colour,rough,metal = fields
                black = clip((z-203)/9,0,1)*(1-.68*at(248,2.4))
                colour *= (1-.65*black[...,None])
                rough += .037*black
                top = clip((z-243)/6,0,1)[...,None]
                colour += (colour.mean(axis=1,keepdims=True)-colour)*top*.9
        if lid:
            charts = [(0,11,.012,.452,.976,.352),(11,18,.012,.829,.383,.159)]
            caps = [(.761,.907,.064),(.91,.907,.042)]
        else:
            charts = [(0,11,.012,.012,.976,.419)]
            caps = [(.488,.907,.062),(.618,.907,.05)]
        parts.append(rings('Lid' if lid else 'Body',(r*cos(a),r*sin(a),z),high,charts,caps,fields))
    return parts


if __name__=='__main__':
    build(pot,SIZE)
