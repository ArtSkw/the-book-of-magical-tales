"""Lighting-independent calf and forged iron. Dimensions follow the model before fitting."""
import bpy


def finish(m):
    # All fields use object coordinates: separated projection pairs must not change the finish.
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bs = nodes.get('Principled BSDF')

    def node(kind, **args):
        n = nodes.new('ShaderNode'+kind)
        for k, v in args.items():
            setattr(n,k,v)
        return n

    def plug(s, v):
        if isinstance(v,bpy.types.NodeSocket):
            links.new(v,s)
        else:
            s.default_value = v

    def math(op, a, b=0):
        n = node('Math',operation=op)
        plug(n.inputs[0], a)
        plug(n.inputs[1], b)
        return n.outputs[0]

    def mul(a,b): return math('MULTIPLY',a,b)
    def sub(a,b): return math('SUBTRACT',a,b)
    def add(a,b): return math('ADD',a,b)
    def dist(a,b): return math('ABSOLUTE',sub(a,b))
    def band(a,c,w): return math('MAXIMUM',0,sub(1,mul(dist(a,c),1/w)))

    def mix(t, a, b):
        n = node('MixRGB')
        plug(n.inputs[0],t)
        plug(n.inputs[1],(*a,1) if isinstance(a,tuple) else a)
        plug(n.inputs[2],(*b,1) if isinstance(b,tuple) else b)
        return n.outputs[0]

    def grain(freq, stretch=(1,1,1), detail=3, warp=0):
        scale = node('VectorMath',operation='MULTIPLY')
        plug(scale.inputs[0],p)
        plug(scale.inputs[1],stretch)
        n = node('TexNoise')
        plug(n.inputs['Vector'],scale.outputs[0])
        plug(n.inputs['Scale'],freq)
        plug(n.inputs['Detail'],detail)
        plug(n.inputs['Roughness'],.59)
        plug(n.inputs['Distortion'],warp)
        return n.outputs[0]

    p = node('TexCoord').outputs['Object']
    xyz = node('SeparateXYZ')
    plug(xyz.inputs[0],p)
    x,y,z = xyz.outputs
    point = node('NewGeometry').outputs['Pointiness']
    # Preserve the convexity signal at full precision for the working map.
    cv = math('MINIMUM',1,math('MAXIMUM',0,add(.5,mul(sub(point,.5),4))))
    cv.node.label = 'Curvature'
    if m.name.startswith('Oiled'):
        mottling = grain(22,(.69,1,1.08),5,.27)
        nap = grain(134,(.5,1.1,1.5),4,.31)
        pore = grain(525,(.84,1,1.1),2,.15)
        # Loose grain over the staves, folds where the skin is turned in over the lip.
        crease = grain(155,(.26,1,2.7),2,.66)
        lip = band(z,.229,.024)
        # Two thumb-polished patches at the front lift, either side of the lock.
        rub = mul(lip,mul(band(dist(x,-.006),.065,.044),band(y,-.138,.018)))
        rub = mul(rub,add(.12,mul(1.7,nap)))
        corner = band(dist(x,0),.244,.053)
        gather = math('SINE',add(mul(431,z),add(mul(3,sub(nap,.5)),mul(183,dist(x,0)))))
        fold = add(mul(band(z,.218,.012),add(.5,crease)),mul(corner,mul(.48,gather)))
        # A pair of blind lines at the turned edge of each leather panel.
        stop = add(z,mul(.003,sub(nap,.5)))
        def lines(at):
            return add(band(stop,at,.0027),band(stop,at+.006,.0018))
        rule = add(add(lines(.033),lines(.178)),lines(.238))
        # A small lozenge wheel follows the crown and each ruled panel.
        def repeat(a,step):
            return dist(math('FLOORED_MODULO',add(a,step*.5),step),step*.5)
        rolls = math('MINIMUM',dist(stop,.053),dist(stop,.164))
        arc = math('MINIMUM',rolls,dist(stop,.316))
        tool = band(add(arc,mul(.80,repeat(x,.024))),.006,.0021)
        rule = add(rule,mul(tool,.66))
        # Broken, compressed creases and pores where the leather is stretched.
        cell = node('TexVoronoi',feature='DISTANCE_TO_EDGE')
        plug(cell.inputs['Vector'],p)
        plug(cell.inputs['Scale'],294)
        grain_edge = band(cell.outputs['Distance'],0,.17)
        patina = add(mul(1.16,sub(mottling,.5)),mul(.93,sub(nap,.5)))
        shade = sub(add(.48,patina),mul(.67,fold))
        shade = sub(shade,add(mul(.46,rule),mul(.11,grain_edge)))
        colour = mix(shade,(.020,.010,.006),(.123,.078,.042))
        colour = mix(mul(rub,math('MAXIMUM',0,sub(mul(2,pore),.38))),colour,(.263,.155,.076))
        rough = sub(add(.49,mul(.23,pore)),mul(.20,rub))
        relief = add(add(mul(.64,nap),mul(.47,pore)),mul(crease,add(.21,mul(.84,lip))))
        relief = sub(relief,mul(1.45,fold))
        relief = sub(relief,add(mul(1.65,rule),mul(.24,grain_edge)))
        metal, height = 0, .0011
    else:
        nail = m.name.startswith('Peened')
        bright = nail or m.name.startswith('Burnished')
        # Planishing marks, dark forge scale and isolated cuts from draw filing.
        hammer = grain(102,(1,1,.85),1,.38)
        scale = grain(275,(1,.86,.97),3,.25)
        cut = grain(630,(.13,1,1),1,.21)
        rub = add(mul(.52 if bright else .19,hammer),mul(1.24,sub(cv,.49)))
        # Only the keyway and the hand grips are handled frequently.
        if bright:
            rub = add(rub,mul(.42,mul(band(x,0,.019),band(z,.164,.037))))
        dark = (.021,.012,.009)
        clean = (.31,.248,.199) if bright else (.237,.169,.133)
        colour = mix(add(rub,mul(.34,sub(scale,.5))),dark,clean)
        rough = sub(add(.47,mul(.24,scale)),mul(.34,rub))
        metal = add(.69,mul(.28,scale))
        relief = add(add(hammer,mul(.36,scale)),mul(.17,cut))
        if m.name.startswith('Drawn'):
            # Scribed with a fence while drawing the straps. The line stops at the nail beds.
            centre = dist(x,0)
            offset = math('MINIMUM',dist(centre,.124),math('MINIMUM',centre,dist(centre,.246)))
            tool = band(offset,add(.0057,mul(.001,sub(hammer,.5))),.0013)
            rail = add(band(z,.011,.012),band(z,.206,.014))
            tool = mul(tool,sub(1,math('MINIMUM',1,mul(rail,1.8))))
            stop = add(band(z,.108,.028),band(z,.325,.025))
            tool = mul(tool,sub(1,math('MINIMUM',1,mul(stop,1.65))))
            colour = mix(mul(.51,tool),colour,(.027,.017,.011))
            relief = sub(relief,mul(.68,tool))
        height = .00058 if bright else .0011
        if nail:
            # Small domes take a broader, softer glint than the rubbed faceplate.
            metal = .76
            rough = add(.32,mul(.18,scale))
            colour = mix(scale,(.22,.195,.16),(.49,.459,.418))
            height = .00015
    bump = node('Bump')
    plug(bump.inputs['Distance'],height)
    plug(bump.inputs['Height'],relief)
    for k,v in [('Normal',bump.outputs[0]),('Base Color',colour),('Metallic',metal),('Roughness',rough)]:
        plug(bs.inputs[k],v)
