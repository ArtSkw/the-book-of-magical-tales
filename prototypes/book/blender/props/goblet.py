"""A cast and turned footed cup, sixteenth-century type."""
import sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parent))
import numpy as np
from numpy import cos,sin,exp
from turned import build, rings, profile, noise

SIZE = (.19,.19,.34529839157)
# Radii from the old vessel at desk scale. Roll the lip back into the hollow bowl.
SECTION = [
    (90,0),(92,2),(92,5),(88,7),(87,10),(73,19),(58,31),(56,35),
    (46,40),(46,44),(40,47),(26,64),(27,68),(23,72),(23,78),
    (14,96),(13,103),(17,111),(12,119),(11,132),(18,143),(12,153),(12,158),
    (19,165),(39,178),(56,194),(70,214),(81,239),(88.5,268),(92.3,298),
    (93,329),(93,338),(95,341),(94.5,344),(91.8,345.3),(89.5,343),
    (89.5,330),(88,292),(80,250),(63,212),(33,187)
]


def cup(high):
    r,z,a = profile(SECTION,512 if high else 48,high,inside=36)
    inner = np.arange(len(r))[:,None]>np.argmax(z[:,0])
    # Small irregularities from raising and two shallow knocks on the bowl.
    def dent(angle,at,w,h):
        return exp((cos(a-angle)-1)*2/(w*w)-((z-at)/h)**2)
    d = 2.8*dent(-2.01,275,.158,14)+1.55*dent(-.93,311,.125,8)+1.2*dent(2.8,226,.13,11)
    r = r-d+.32*sin(3*a+.012*z)*np.clip((z-184)/43,0,1)
    z = z+.27*cos(2*a+.13)*np.clip((z-285)/42,0,1)
    fields = None
    if high:
        def band(at,w):
            return exp(-((z-at)/w)**2)
        # Repeated three-lobed leaves on the cast skirt between turned fillets.
        # Measure along the rake so the relief follows the metal, even under the foot.
        p = a*18
        leaf = band(20+4*cos(p),1.25)+.88*band(20-4*cos(p),1.25)
        leaf += 1.2*band(20,1.9)*np.maximum(0,cos(2*p))**2
        lines = sum(band(edge,w) for edge,w in [(4,1),(10,.9),(30,.85),(34,.86),
                    (43,1.25),(67,1),(77,1.2),(111,1.1),(143,1.4),(164,1.2),(326,1.1),(336,1.15)])
        grooves = sum(band(edge,w) for edge,w in [(6,1),(12,1),(28,1),(37,1.6),(47,1.7),
                      (64,1.6),(72,1.2),(102,2.1),(119,1.5),(133,1.8),(156,1.7),
                      (169,1.9),(324,1.2),(333.7,1.1)])
        reeding = np.maximum(0,cos(144*a+.37))**2*band(330,3.8)
        narrow = np.clip((45-r)/26,0,1)
        mottling = (1-narrow)*noise(a,z,49,9.5,31)+narrow*noise(a,z,11,8,31)
        grain = (1-narrow)*noise(a,z,213,2.3,119)+narrow*noise(a,z,43,2.6,119)
        fleck = (1-narrow)*noise(a,z,117,4.2,68)+narrow*noise(a,z,22,3.8,68)
        pits = np.clip((-fleck-.37+.25*grain)*2.1,0,1)
        planish = (noise(a,z,32,14,79)*.27 + mottling*.14 + grain*.045)*(1-.68*narrow)
        relief = (.52*lines-.32*grooves+.52*leaf+.21*reeding)*(~inner)
        # A smooth polished bowl retains the large knocks. Keep the casting
        # texture on the stem and skirt and take it out of the hollow.
        bowl = np.clip((z-172)/27,0,1)
        texture = (1-.7*bowl)*np.where(inner,.16,1.)
        relief += (planish-.13*pits)*texture
        dr,dz = np.gradient(r,axis=0),np.gradient(z,axis=0)
        length = np.hypot(dr,dz)
        r,z = r+relief*dz/length,z-relief*dr/length
        # Tin oxide stays in the cut lines. Fingers brighten the knop and the lip.
        handling = .84*band(342,4)+.74*band(126,36)+.18*band(282,48)
        polish = np.clip(handling+.45*lines+.41*leaf+.15*grain*texture,0,1)
        polish = np.where(inner,.78*band(344,4),polish)
        tarnish = np.clip(.8*grooves*(~inner)+(.29*pits-.08*mottling)*texture,0,1)
        tarnish = np.where(inner,.79*(1-band(345,5)),tarnish)
        foot = np.clip((93-z)/42,0,1)
        tin = (.28+.06*bowl+.114*polish+(.068*mottling+.046*grain+.028*fleck)*texture)*(1-.43*foot-.13*narrow)
        colour = tin[:,:,None]*[1.,.945,.94]*(1-tarnish[:,:,None])+tarnish[:,:,None]*[.034,.025,.019]
        rough = np.maximum(.25,.46-.096*bowl+.22*tarnish-.19*polish+.05*grain*texture+.098*foot)
        metal = np.minimum(.96,.8+.083*bowl+.105*polish-.21*tarnish)
        fields = colour,rough,metal
    # Long continuous charts. Keep the outside of the cup intact over the lip.
    charts = [(0,9,.012,.012,.975,.181),(9,23,.012,.215,.38,.245),
              (23,35,.012,.594,.975,.393),(35,40,.42,.215,.566,.354)]
    caps = [(.064,.526,.045),(.154,.526,.031)]
    return [rings('Cast pewter',(r*cos(a),r*sin(a),z),high,charts,caps,fields)]


if __name__=='__main__':
    build(cup,SIZE)
