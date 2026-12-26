"""A riveted chamberstick, cast socket, dipped pillar and the cooled overflow.
Build upright in thousandths of a desk unit. The scene supplies the living wick.
"""
import sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parent))
import numpy as np
from numpy import cos,sin,pi,clip,exp
from turned import build, rings, profile, noise
from brass import work, bell

# Keep the radius of the rolled rim, socket seat and wick fixed. The lip,
# stem and slightly hollow underside are one continuous section.
DISH = [(76,0),(117,0),(136,6),(148,16),(155,32),(154,36),(150,38),
        (146,36),(144,29),(138,22),(119,15),(91,14),(65,19),(51,25),(42,36),
        (39,46),(43,51),(39,57),(41,79),(49,88),(66,101),(71,111),(70,118),
        (64,121),(59,118),(58,106)]
PILLAR = [(57,106),(59,118),(57,123),(54,129),(54,191),
          (54,225),(54,231),(54,237),(54,258),(53.6,280),(52,294),
          (47,300),(42,296),(36,284),(21,278)]
# Caps go in a separate row below the body charts.
def caps(i):
    return [(.027+.05*j,.027,.018) for j in (2*i,2*i+1)]


def dish(high):
    r,z,a = profile(DISH,512 if high else 48,high,seam=-pi/2,inside=0)
    dent = exp((cos(a-3.23)-1)*95)*clip((r-118)/26,0,1)
    r = r-3.1*dent
    z = z-5.8*dent
    fields = None
    if high:
        bowl = np.arange(len(r))[:,None]>np.argmax(r[:,0])
        rim = bell(r-152,7)
        turn = bell(z-51,3.5)+bell(z-90,2)+bell(z-118,3)
        dark = (.13*bell(z-17,16)+bell(r-49,14)*bell(z-29,23)*.51+.38*bell(z-96,7)+
                .45*bell(z-57,4)+.48*bell(r-140,3)*bell(z-23,5)+.20*dent)
        grooves = bell(r-132,1.1)*bowl+.74*bell(r-129,1)*bowl+bell(z-84,1.2)+bell(z-47,1.3)
        (r,z),fields = work(r,z,a,.88*rim+.8*turn,dark+.68*grooves,
                             .53*turn-.38*grooves,hammer=.39-.26*bell(z-18,15))
    return rings('Pan and turned socket',(r*cos(a),r*sin(a),z),high,
                 [(0,13,.01,.063,.98,.249),(13,25,.01,.328,.476,.153)],caps(0),fields)


def wax_fields(a,z,liquid=0,film=0):
    fine = noise(a,z,94,2.1,51)
    cloud = noise(a,z,15,28,69)
    v = 1+.032*cloud+.012*fine-.88*liquid-.76*film
    colour = v[...,None]*[.61,.425,.216]
    return colour,.485+.045*fine-.29*liquid-.24*film,0


def pillar(high):
    r,z,a = profile(PILLAR,432 if high else 48,high,seam=-pi/2,inside=0)
    if not high:
        # Concentrate angular samples on the runs spilling over the rim.
        a = np.interp(np.arange(48),[0,16,19,22,24,27,30,33,36,39,48],
                      [-pi/2,1.22,1.44,1.66,1.875,2.095,2.315,2.66,2.88,3.10,1.5*pi])
        a = np.broadcast_to(a,r.shape)
    wall = np.arange(len(r))[:,None]<=np.argmax(z[:,0])
    melt = clip((z-259)/41,0,1)
    # The beads swell out of the pillar itself. Pinch the flow below a
    # shoulder of hot wax and leave a softer, wider meniscus around each run.
    profile_dip = 4+2.7*sin(2*a+.5)+1.4*cos(5*a)
    runs = 0
    for angle,stop,amp,wander in [(2.095,94,7,.046),(1.44,237,5.2,.042)]:
        path = angle+wander*sin((z-stop)*.044)*sin((z-stop)*.017)
        bulb = bell(z-stop,7.5)
        head = bell(z-289,17)
        width = .074+.064*bulb+.077*head+.012*cos(.061*z+angle)
        flow = exp(2*(cos(a-path)-1)/width**2)
        tip = clip((z-stop+10)/12,0,1)
        runs += amp*flow*(.67+.55*bulb+.24*head)*tip*tip*(3-2*tip)
        profile_dip += 4.2*exp(15*(cos(a-angle)-1))
    r = r+runs*wall*clip((300-z)/13,0,1)
    # A thin tongue of wax thickens toward the downward end of each run.
    # This rounds the bead without a lip spanning the entire drip.
    z = z-1.6*bell(z-237,10)*exp(2*(cos(a-1.44)-1)/.14**2)
    r += (.62*sin(a*5+z*.014)+.40*sin(a*8-z*.02))*clip((r-20)/25,0,1)
    z = z-(profile_dip-.7)*melt**1.65*clip((r-30)/15,0,1)
    z = z+(300-z.max())*melt**2
    fields = None
    if high:
        r = r+.24*noise(a,z,22,18,12)+.047*noise(a,z,136,3,33)
        pool = (1-clip((r-30)/12,0,1))*(~wall)
        colour,rough,metal = wax_fields(a,z,pool)
        # Fresh translucent streaks sit over older, honey-coloured layers.
        tint = clip(runs/7,0,1)*wall
        colour *= (1+.30*tint[...,None])
        fields = colour,rough-.17*tint,metal
    return rings('Dipped beeswax',(r*cos(a)+(300-z)*.011,r*sin(a),z),high,
                 [(0,14,.01,.502,.451,.487)],caps(1),fields)


def drop(high):
    # A true undercut beneath the hanging bead, with the upper end of
    # the trail broadening back into the hot lip.
    r,z,a = profile([(1.5,171),(4,172.5),(5.7,175),(6,178),(5.3,181),
                     (3.8,186),(3.4,202),(3.6,212),(3.8,226),(4.1,247),
                     (5.1,267),(6.1,282),(7,291),(6,296)],128 if high else 12,high)
    path = 2.90-.053*sin(.048*(z-171))+.013*sin(.082*(z-171))
    radius = np.interp(z,[171,178,186,222,267,282,291,296],[56,56,54,54,53,52,49,42])
    x = radius*cos(path)+(300-z)*.011+r*cos(a)
    y = radius*sin(path)+r*sin(a)
    return rings('Cooling drop',(x,y,z),high,[(0,13,.474,.542,.056,.446)],
                 [(.487,.518,.011),(.52,.518,.011)],wax_fields(a,z,liquid=.09) if high else None)


def spill(high):
    # A full socket and a rivulet curling over its rolled lip. The drop is
    # arrested underneath the rim. Earlier drops have pooled below it.
    r,z,a = profile([(2,73),(6,75),(7.7,81),(5.4,89),(5.9,102),(7,111),
                     (10,118),(10,122),(6,125),(2,128)],96 if high else 12,high)
    path = np.interp(z,[74,83,98,111,118,123,127],[65,66,65,67,64,58,51])
    t = 2.094+.04*sin(.089*(z-121))
    x,y = path*cos(t)+r*cos(a),path*sin(t)+r*sin(a)
    return rings('Overflow',(x,y,z),high,[(0,9,.551,.508,.149,.18)],caps(2),
                 wax_fields(a,z,film=.22) if high else None)


def puddle(high):
    r,h,a = profile([(26,-1),(29,2),(27,5.5),(24,6),(3,3.8)],256 if high else 32,high)
    r = r*(1+.095*cos(3*a+.65)+.074*sin(5*a)+.043*cos(8*a+.52))
    x,y = -32+1.21*r*cos(a),76+.87*r*sin(a)
    z = h+np.interp(np.hypot(x,y),[40,51,65,91,119,138],[38,25,19,14,15,22])
    return rings('Set wax',(x,y,z),high,[(0,4,.548,.711,.44,.126)],caps(3),
                 wax_fields(a,z,film=.95-.40*bell(r-25,4)) if high else None)


# The ring stands vertically across the rim. Its foot sits in a shallow
# riveted shoe. The plate takes the bearer's thumb.
def orient(x,y,z):
    return (174+.8660254*x-.5*y,.5*x+.8660254*y,78+z)


def ring(high):
    a,t = np.meshgrid(np.linspace(0,2*pi,288 if high else 48,endpoint=False),
                      np.linspace(0,2*pi,65 if high else 9))
    r = 46.5+8*cos(t)
    h = 9.5*sin(t)
    fields = None
    if high:
        rim = bell(h-6.8,1.1)+bell(h+6.8,1.1)
        (r,h),fields = work(r,h,a,.5+.36*cos(t),rim*.52,-.39*rim,.16)
    return rings('Finger ring',orient(r*cos(a),-h,r*sin(a)),high,
                 [(0,8,.502,.328,.486,.153)],None,fields)


def fitting(high,name,section,n,centre,aspect,chart,cap):
    r,z,a = profile(section,128 if high else n,high)
    fields = None
    if high:
        line = bell(r-19,1) if name=='Thumb rest' else 0
        (r,z),fields = work(r,z,a,.92 if cap==4 else .61,.62*line,-.58*line,.2)
    x,y,u = centre
    pts = orient(x+r*cos(a),y+aspect*r*sin(a),u+z)
    return rings(name,pts,high,[(0,len(section)-1,*chart)],caps(cap),fields)


def chamberstick(high):
    return [dish(high),pillar(high),drop(high),spill(high),puddle(high),ring(high),
            fitting(high,'Thumb rest',[(18,47),(25,49),(26,54),(22,56),(9,55)],18,
                    (0,0,0),.74,(.548,.857,.30,.13),4),
            fitting(high,'Shoe',[(18,-51),(22,-44),(19,-38)],16,
                    (-27,1,0),.97,(.72,.508,.26,.079),5),
            *[fitting(high,'Rivet '+str(i),[(5,0),(5,3),(2,5)],8,
                      (-27,y,-40),1,(.72+i*.14,.612,.11,.067),6+i)
              for i,y in enumerate((-13,14))],
            fitting(high,'Pin',[(4,0),(4,2.5),(1.7,4)],10,
                    (0,0,54),1,(.87,.86,.111,.108),8)]


if __name__=='__main__':
    build(chamberstick,None)
