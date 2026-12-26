"""Planished tapering flower vase with a rolled neck and a chased shoulder."""
import sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parent))
import numpy as np
from numpy import cos,sin,exp,clip
from turned import build, rings, profile
from brass import work, bell

SIZE = (.14824305,.14824305,.36)
SECTION = [
    (59,0),(62,2),(63,6),(62,11),(56,15),(49,20),(32,28),(25,33),
    (24,38),(22,41),(22,61),(24,69),(31,77),(47,90),(57,104),
    (62,122),(66,154),(70,187),(72,198),(74,202),(73,206),(74,229),
    (75,237),(74,247),(71,258),(63,270),(46,284),(34,295),
    (29,305),(29,320),(33,328),(45,338),(52,344),(53,351),(55,355),
    (54,359),(50,360),(48,356),(46,346),(24,325),(23,298)
]


def vase(high):
    r,z,a = profile(SECTION,512 if high else 48,high,inside=35)
    inside = np.arange(len(r))[:,None]>np.argmax(z[:,0])
    def knock(angle,height,w,h):
        return exp((cos(a-angle)-1)*2/(w*w))*bell(z-height,h)
    r = r-2.7*knock(-2.31,155,.16,13)-1.9*knock(-1.11,254,.18,12)
    r += .44*cos(3*a+.021*z)*clip((r-35)/24,0,1)
    z = z+.38*sin(2*a+.22)*clip((z-331)/20,0,1)
    fields = None
    if high:
        def line(at,width=1.2):
            return bell(z-at,width)
        # Repeated almond punches follow two overlapping arcs between
        # scored borders. Leave the lower body open for the firelight.
        p = 18*a+.21
        arcs = line(219+10*cos(p),1.25)+line(219-10*cos(p),1.25)
        seed = line(219,4)*np.maximum(0,cos(2*p))**3
        wire = line(202)+line(236)+.82*line(349)+.67*line(40)
        flute = (line(23+9*cos(p),1.45)+line(23-9*cos(p),1.45))*line(22,9)
        border = line(199)+line(205)+line(233)+line(239)+line(346)+line(37)+line(67)
        turn = line(8,3)+line(355,5)+line(71,3)+line(303,3)
        joint = a+1.02+.006*sin(.063*z)
        seam = exp((cos(joint)-1)*3600)*clip((z-88)/12,0,1)*clip((299-z)/15,0,1)
        bead = exp((cos(joint-.028)-1)*4400)*line(185,84)
        relief = (.52*wire+.72*seed+.16*bead-.29*seam-.44*arcs-.29*flute-.45*border)*(~inside)
        wear = (.76*turn+.55*wire+.38*seed+.22*line(164,51)+.38*line(274,22))*(~inside)
        oxide = .64*border+.39*arcs+.33*flute+.39*seam+.39*line(314,12)+.4*line(49,12)
        oxide = np.where(inside,.93*clip((359-z)/10,0,1),oxide)
        (r,z),fields = work(r,z,a,wear,oxide,relief,.74)
        # Keep the gilded glint on the rolled edges. The closed neck and the
        # foot between the chased flutes retain the darker patina.
        colour,rough,metal = fields
        base = .46*line(23,14)
        neck = .55*inside*clip((359-z)/8,0,1)
        colour *= (1-base-neck)[...,None]
        colour *= [.94,1.,1.]
        rough -= .065*line(24,12)+.047*line(269,17)
    charts = [(0,13,.012,.014,.743,.251),(13,27,.012,.286,.976,.487),
              (27,37,.012,.794,.733,.191),(37,40,.777,.014,.211,.251)]
    caps = [(.825,.889,.064),(.942,.889,.035)]
    return [rings('Raised vase',(r*cos(a),r*sin(a),z),high,charts,caps,fields)]


if __name__=='__main__':
    build(vase,SIZE)
