// Dev-only binding study. Streamed as the veil lifts, after the normal book is ready.
// The printed sheets, their profile and their shadows belong to book.js.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { BT, D, HT } from "./book.js";

async function surface(base, names, gltf = false) {
  const loader = new THREE.TextureLoader().setPath(base);
  const [map, normalMap, orm] = await Promise.all(names.map(name => loader.loadAsync(name + ".webp")));
  for (const t of [map, normalMap, orm]) {
    t.flipY = !gltf;
    t.anisotropy = 8;
  }
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap, aoMap: orm, roughnessMap: orm, metalnessMap: orm, metalness: 1 };
}

// The keeper lifts the tongue off its seat, then the strap swings on the
// bottom pin. The bend is confined to the leather between pin and shoe.
function clasp(mesh, reduced) {
  mesh.position.x += .008;
  mesh.position.y -= .009;
  const geo = mesh.geometry;
  const p = geo.attributes.position;
  const lifted = p.clone();
  for (let i=0; i<p.count; i++) {
    const u = THREE.MathUtils.clamp((-p.getX(i)-.007)/.079, 0, 1);
    lifted.setXY(i, p.getX(i)-.009*u, p.getY(i)+.004*Math.sin(u*Math.PI));
  }
  geo.morphAttributes.position = [lifted];
  mesh.updateMorphTargets();
  return angle => {
    // Invert the cubic ease at the start of the cover's travel. No
    // accumulated time: closing or scrubbing takes the identical path.
    const d = reduced ? Number(angle > -Math.PI) : Math.cbrt(angle + Math.PI);
    mesh.rotation.z = THREE.MathUtils.lerp(Math.PI/2, .024, THREE.MathUtils.smoothstep(d,.07,.63));
    mesh.morphTargetInfluences[0] = THREE.MathUtils.smoothstep(d,0,.099) *
      (1-THREE.MathUtils.smoothstep(d,.19,.44));
  };
}

function fittings(book, room, model, maps, reduced) {
  const binding = book.root.userData.binding;
  const alloy = new THREE.MeshStandardMaterial({
    ...maps, normalScale: new THREE.Vector2(1.18, -1.18),
    envMap: room.propEnv, envMapIntensity: 1, side: THREE.DoubleSide,
  });
  // The key's normal bias is nearly as deep as an entire inside boss.
  // Keep the near part of the cast shadow attached to the socket, on
  // the plate only, with the offset measured in the plane of the desk.
  alloy.onBeforeCompile = shader => {
    shader.uniforms.uFlame = { value: room.flamePos };
    shader.vertexShader = "uniform vec3 uFlame; varying vec4 vStud; varying float vTurn;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>", `#include <begin_vertex>
      vec3 local = position;
      vTurn = smoothstep(.1,.8,-modelMatrix[1].y)*step(.5,abs(modelMatrix[3].z));
      #ifdef OUTER_PLATE
        local /= vec3(1.25,2.,1.25);
      #endif
      vStud.xyz = vec3((mat3(modelMatrix)*(local-vec3(.028,0.,-.028))).xz, local.y);
      vStud.w = 1.-smoothstep(.05,2.1,distance(uFlame.xz,(modelMatrix*vec4(position,1.)).xz));
      // Skip both the boss and the turned rim for the centre fastenings.
      if (abs(modelMatrix[3].z)<.5) vStud.xz = vec2(1.);`);
    shader.fragmentShader = "varying vec4 vStud; varying float vTurn;\n" + shader.fragmentShader.replace(
      "#include <opaque_fragment>", `// Soften the nearby candle reflection on the broad faces.
      // The angled rims and polished heads retain a small strong glint.
      float brass = smoothstep(.3,.72,metalnessFactor);
      float patina = smoothstep(.30,.48,roughnessFactor);
      vec3 latten = outgoingLight * mix(vec3(1.,1.24,1.25),vec3(.36,.6,.7),vStud.w);
      latten /= 1. + 1.8*latten.r*patina;
      latten += diffuseColor.rgb * ambientOcclusion * vec3(.072,.112,.17);
      outgoingLight = mix(outgoingLight,mix(latten,vec3(latten.r),.061),brass);
      #ifdef OUTER_PLATE
        outgoingLight *= vec3(.97,.86,.68)*mix(.65,1.,ambientOcclusion);
      #endif
      // The deep return around each board reflects the oak below it.
      outgoingLight *= mix(vec3(1.05,.74,.62),vec3(1.),smoothstep(-.012,.001,vStud.z));
      // On the closed cover the inside skirt turns upwards. The burnished
      // arris faces the room, the lower bend sees only the dark leaf block.
      float wrap = vTurn*(1.-smoothstep(-.003,0.,vStud.z));
      float roll = smoothstep(.009,.026,-vStud.z);
      outgoingLight *= mix(vec3(1.),vec3(.19,.13,.09)+vec3(.86,1.08,1.23)*roll,wrap);
      float d = length(vStud.xy-vec2(.010,.006));
      outgoingLight *= .42+.58*max(smoothstep(.018,.028,d), smoothstep(.0036,.005,vStud.z));
      // Above the knee the hottest grazing glints approach the less
      // coloured reflection of the flame. Leave the patina untouched.
      float peak = max(outgoingLight.r,outgoingLight.g);
      float excess = max(0.,peak-.56);
      float glint = excess / (.94+excess);
      outgoingLight = mix(outgoingLight,vec3(peak),.32*glint);
      outgoingLight *= (min(.56,peak)+.94*glint)/max(.0001,peak);
      #include <opaque_fragment>`);
  };
  // The ceiling bounce is much stronger at the shallow opening angle.
  const polished = alloy.clone();
  polished.defines.OUTER_PLATE = 1;
  polished.onBeforeCompile = alloy.onBeforeCompile;
  polished.envMapIntensity = 0.89;
  const outside = new THREE.Group();
  book.leftSide.add(outside);
  function fit(type, parent, side, end = 1, outer = false) {
    const mesh = new THREE.Mesh(model.getObjectByName(type).geometry, outer ? polished : alloy);
    mesh.name = type;
    mesh.position.set(side * book.bounds.x, outer ? 0 : BT, type === "Corner" || type === "Outside" ? end * book.bounds.z : 0);
    mesh.scale.set(-side, outer ? -1 : 1, end);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  for (const end of [-1, 1]) {
    fit("Corner", book.root, 1, end);
    fit("Corner", book.leftSide, -1, end);
    fit("Outside", outside, -1, end, true);
  }
  fit("Pin", book.leftSide, -1);
  fit("Catch", outside, -1, 1, true);
  fit("Strap", book.root, 1);
  const swing = clasp(fit("Tongue", book.root, 1), reduced);
  // Only the raised front cover can show its outer face. Cull the tall
  // bosses once they face the desk, before they can cross its plane.
  binding.swing = angle => {
    outside.visible = angle < -0.064;
    swing(angle);
  };
  binding.swing(book.cover);
  book.root.traverse(o => {
    if (o.material === binding.brassMat) o.visible = false;
  });
  // The spare margin of the AO bake contains the impression of the die.
  for (const mat of [binding.innerR.material, book.coverMat]) {
    const front = mat === book.coverMat;
    mat.onBeforeCompile = shader => {
      shader.uniforms.uDie = { value: maps.aoMap };
      shader.fragmentShader = "uniform sampler2D uDie;\n" + shader.fragmentShader.replace(
        "#include <map_fragment>", `#include <map_fragment>
        vec2 p = vec2((1.0-vMapUv.x)*1058.0+6.0, abs(vMapUv.y-0.5)*1484.0);
        float edge = 748.0-p.y;
        bool corner = ${front ? "p.x+edge<283.0" : "min(p.x,edge)<53.0 && max(p.x,edge)<205.0"};
        if(corner || (p.x<${front ? "104.0" : "52.0"} && p.y<70.0)) {
          vec2 uv = corner ? ${front ? "vec2(168.+.432*(p.x-edge),241.+.36*(p.x+edge))" : "vec2(10.+p.x,10.+edge)"}
                           : ${front ? "vec2(222.,82.)" : "vec2(280.,215.)"} + p;
          float press = texture2D(uDie,vec2(uv.x/336.0,1.0-uv.y/340.0)).r;
          diffuseColor.rgb *= mix(0.16,1.0,smoothstep(0.18,0.84,press));
        }`);
      // The old gilt rule runs through the two trefoils. Leave bare
      // recessed hide in their sockets, including the specular response.
      if (!front) shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>", `vec2 leg = vec2(min(p.x,edge),max(p.x,edge));
        float socket = 1.-smoothstep(17.,25.,length(leg-vec2(22.,97.)));
        outgoingLight = mix(outgoingLight,vec3(.044,.014,.005)+.1*outgoingLight,socket);
        #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => front ? "pressed-outer" : "pressed-inner";
    mat.needsUpdate = true;
  }
}

// Three joined strips. Follow exactly the sheet's last row, then ease
// outward across the gatherings. The two end caps meet the fore-edge on
// identical vertices, but keep separate normals at the knife cuts.
function cutEdge(mesh, side, prof, slope) {
  const { xs, ys, h } = prof;
  const n = xs.length - 1;
  const folds = 14 * h / HT;
  const rows = Math.ceil(4 * folds);
  // Reuse the buffers during a riffle until a new fold row is exposed.
  const cuts = 18;
  const count = (rows + 1) * (n + cuts + 3);
  const fresh = mesh.geometry.attributes.position?.count !== count;
  if (fresh) {
    mesh.geometry.dispose();
    mesh.geometry = new THREE.BufferGeometry();
    mesh.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    mesh.geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  const geo = mesh.geometry;
  const { position, uv } = geo.attributes;
  const idx = [];
  let a = 0;
  for (const end of [-1, 0, 1]) {
    const segments = end ? n / 2 : cuts;
    for (let j = 0; j <= rows; j++) {
      const t = Math.min(1, j / (4 * folds));
      const v = t * h / HT;
      const swell = Math.sin(v * 14 * Math.PI) ** 2;
      const lean = slope * (1 - t*t);
      const taper = Math.min(1, (1-t)*folds*3, t*folds*3);
      const deckle = phase => taper * (0.00097 * swell - 0.00049 +
        0.00062 * Math.sin(phase * 13 + v * 34) + 0.00035 * Math.sin(phase * 39 - v * 62));
      for (let i = 0; i <= segments; i++, a++) {
        const k = end ? i * 2 : n;
        const u = i/segments;
        const x = xs[k];
        const z = end || (2*u-1);
        const dx = (lean + deckle(z)) * x**6;
        const dz = deckle(x) * z;
        const y = BT + (ys[k]-BT)*t;
        position.setXYZ(a, side * (x + dx), y, z * D / 2 + dz);
        uv.setXY(a, end ? x : u, v);
        if (fresh && j < rows && i < segments) {
          const b = a + segments + 1;
          if (side * (end || -1) > 0) idx.push(a, a+1, b, b, a+1, b+1);
          else idx.push(a, b, a+1, b, b+1, a+1);
        }
      }
    }
  }
  if (fresh) geo.setIndex(idx);
  position.needsUpdate = uv.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

function leaves(book, room, maps) {
  const binding = book.root.userData.binding;
  const { leftBlock, rightBlock, foreSlope } = binding;
  leftBlock.material = rightBlock.material = new THREE.MeshStandardMaterial({
    ...maps, side: THREE.DoubleSide, envMap: room.propEnv, envMapIntensity: 0.82, normalScale: new THREE.Vector2(0.92, 0.92),
    emissiveMap: maps.map, emissive: 0x806250, emissiveIntensity: 0.44,
  });
  // Average the leaf rulings before their spacing goes below two pixels.
  // Keep the larger gathering profile even at the reading camera.
  leftBlock.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_maps>",
      `vec3 foldNormal = normal;
       #include <normal_fragment_maps>
       normal = normalize(mix(normal,foldNormal,smoothstep(.34,.61,70.*fwidth(vMapUv.y))));`);
  };
  binding.rebuild = () => {
    const { profL, profR } = book.state;
    cutEdge(leftBlock, -1, profL, foreSlope(profL));
    cutEdge(rightBlock, 1, profR, foreSlope(profR));
  };
  binding.rebuild();
}

function turnIn(mat) {
  mat.roughness = 0.83;
  mat.normalScale.setScalar(0.32);
  mat.onBeforeCompile = shader => {
    shader.vertexShader = "varying vec4 vBoard;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>", "#include <begin_vertex>\nvBoard = vec4(position,sign(dot(modelMatrix[3].xyz-vec3(0.,.0825,0.),modelMatrix[0].xyz))*position.x);");
    shader.fragmentShader = "varying vec4 vBoard;\n" + shader.fragmentShader.replace(
      "#include <map_fragment>", `#include <map_fragment>
      float y = vBoard.y * 1000.0;
      vec2 uv = mat2(.8,.6,-.6,.8)*vec2(vBoard.x+vBoard.z, vBoard.y)*1.76;
      float grain = texture2D(map, fract(uv)).r;
      float tooth = texture2D(roughnessMap, fract(uv*.47)).g;
      float corner = max(.535-abs(vBoard.x),.748-abs(vBoard.z));
      float scrape = exp(-34.*abs(corner-.147+.018*(tooth-.5)));
      float worn = smoothstep(6.,15.,abs(y)+1.8*tooth)*(.09+scrape*(.37+3.*grain));
      float roll = y + .44*(tooth-.5);
      float tooling = .12*exp(-abs(roll-6.)) - .08*exp(-abs(roll-4.));
      vec3 calf = mix(vec3(.079,.022,.008),vec3(.34,.14,.042),
                      clamp(worn+tooling+scrape*tooth*.25,0.,1.));
      // The concealed hinge does not rub against the desk.
      calf *= mix(vec3(.16,.12,.1),vec3(1.),smoothstep(-.535,-.516,vBoard.w));
      float nap = .54 + grain*3.1 + tooth*.33;
      float bounce = smoothstep(6.,14.,abs(y));
      totalEmissiveRadiance = calf*nap*.26 + vec3(.008,.004,.002) + vec3(.003,.004,.004)*bounce;
      diffuseColor.rgb = calf*nap;`).replace("#include <normal_fragment_maps>",
        "#define vNormalMapUv fract(uv)\n#include <normal_fragment_maps>\n#undef vNormalMapUv");
  };
  mat.needsUpdate = true;
}

// The lip and meniscus keep their original radii and height. More rings
// around the belly let the two depressions change the reflected silhouette.
function inkpot(room, maps) {
  const { inkwell } = room.workshop;
  const [pot, crust, run] = inkwell.children;
  inkwell.remove(crust, run);
  const profile = [
    [92, 0], [96, 1], [99, 4], [100, 8], [99, 11], [96, 13],
    [95, 16], [97, 17], [97, 19], [93, 22], [87, 25], [85, 29],
    [85, 36], [86, 43], [87, 51], [87, 59], [86, 65], [84, 69],
    [80, 74], [75, 78], [66, 82], [56, 86], [48, 90], [42, 94],
    [40, 100], [42, 105], [46, 109], [46, 112], [43, 114], [37, 115],
    [34, 114], [33, 111], [32, 102],
  ].map(([x, y]) => new THREE.Vector2(x / 1000, y / 1000));
  const segments = 80;
  const geo = new THREE.LatheGeometry(profile, segments, Math.PI);
  const { position, normal, uv } = geo.attributes;
  // Equal texture density across the shoulder, belly and tight lip rolls.
  const arc = [0];
  for (let i = 1; i < profile.length; i++) arc.push(arc[i-1]+profile[i].distanceTo(profile[i-1]));
  for (let i = 0; i < position.count; i++) {
    uv.setY(i, arc[i%profile.length]/arc.at(-1));
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const r = Math.hypot(x, z);
    const a = Math.atan2(z, x);
    let dent = 0, drop = 0;
    for (const [az, h, depth, width, tilt, down] of [[2.09, 0.058, 0.011, 0.018, 0.37, 0], [1.15, 0.071, 0.009, 0.016, -0.53, 0.59]]) {
      const t = (a - az) * r / width;
      const d = (y - h) / 0.012 - t * tilt;
      const q = t*t + d*d;
      const impact = .36 * depth * (Math.exp(-q) - 0.12*Math.exp(-((q-2)**2)));
      dent += impact;
      // The higher blow also depresses the shoulder's turned line.
      drop += impact * down;
    }
    const k = 1 - dent / r;
    const lip = Math.exp(-(((r-0.039)/0.005)**2)) * (y > 0.11 ? 1 : 0);
    const flakes = 0.00086 * Math.max(0, Math.sin(17*a)+Math.cos(39*a)*0.64);
    position.setXYZ(i, x*k, y+lip*flakes-drop, z*k);
  }
  geo.computeVertexNormals();
  for (let i = 0; i < profile.length; i++) {
    const j = i + profile.length*segments;
    const n = new THREE.Vector3().fromBufferAttribute(normal, i)
      .add(new THREE.Vector3().fromBufferAttribute(normal, j)).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
    normal.setXYZ(j, n.x, n.y, n.z);
  }
  pot.geometry.dispose();
  pot.geometry = geo;
  pot.material = new THREE.MeshStandardMaterial({
    ...maps, color: 0xe7eeff, envMap: room.propEnv, envMapIntensity: 1.04, normalScale: new THREE.Vector2(0.37, 0.37),
  });
  pot.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <metalnessmap_fragment>",
      `#include <metalnessmap_fragment>
       float tin = smoothstep(.16,.71,metalnessFactor);
       diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.236,.252,.272),tin*.84);
       roughnessFactor = mix(roughnessFactor, .385+(roughnessFactor-.5)*.67,tin);
       metalnessFactor = mix(metalnessFactor,.88,tin);`).replace(
       "#include <opaque_fragment>", `outgoingLight *= vec3(.55,.45,.36);
       outgoingLight /= 1.+max(0.,outgoingLight.r-.23)*1.6;
       #include <opaque_fragment>`);
  };
}

function fabricGeometry(pos, idx, attr, data) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute(attr, new THREE.Float32BufferAttribute(data, attr === "uv" ? 2 : 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// A rolled selvedge on either side. Compress the wool under the board
// and props, leaving the full section at the edge facing the reader.
function runnerBody() {
  const pos = [], uv = [], idx = [];
  const hem = [[310, 0], [312, 4], [312, 9], [310, 12], [306, 13], [301, 10], [298, 8], [294, 10]];
  const rows = [...hem.map(([z,y]) => [-z,y]), [-190,10], [0,11], [190,10], ...hem.slice().reverse()];
  const columns = [-1.85,-1.84,-1.8,-1.74,-1.66,-1.55,-1.48,-1.42,-1.35,-1.2,-1,-0.5,0,0.5,1,1.14,1.17];
  for (let i = 0; i <= 23; i++) columns.push(1.19+i*0.028);
  columns.push(1.846,1.85);
  for (let j = 0; j < rows.length; j++) {
    const [mm, rise] = rows[j];
    for (let i = 0; i < columns.length; i++) {
      const x = columns[i];
      const z = mm/1000 + 0.0014*Math.sin(16*x+mm*0.007) + 0.00072*Math.cos(x*47);
      const well = Math.hypot(x-1.275, z-0.212);
      const lift = THREE.MathUtils.smoothstep(x < 0 ? -x - 0.43 : x, 1.19, 1.42) * THREE.MathUtils.smoothstep(well, 0.112, 0.17);
      const y = rise/1000 * (0.214+lift*(0.78+0.07*Math.sin(26*x+z*13)));
      const a = pos.length/3, b = a + columns.length;
      pos.push(x,y,z);
      uv.push((x+1.85)/3.7, 0.5 - mm/660 - Math.sign(mm) * (10-rise) / 830);
      if (i && j < rows.length-1) idx.push(a-1,b-1,a,a,b-1,b);
    }
  }
  return fabricGeometry(pos,idx,"uv",uv);
}

// The same two maps cover the wrap (left half) and the loose yarn (right).
// Split the knots at the UV seam. Each end is a single draw plus its shadow.
function fringe(runner, rng, sign, linen, twist) {
  const pos = [], colors = [], idx = [], uv = [];
  const shade = [], shadowIdx = [], shadowUV = [];
  function vertex(x, y, z, k, u, v) {
    pos.push(sign * (1.85 + x), y, z);
    colors.push(k, k, k);
    uv.push(u, v);
  }
  const join = (i, ids) => ids.push(i-2, i-1, i, i-1, i+1, i);
  for (let b = 0; b < 38; b++) {
    const start = (b - 18.5) * 0.016 + (rng()-0.5) * 0.003;
    const angle = THREE.MathUtils.degToRad(20*rng()-10);
    const len = 0.10 + rng() * 0.012;
    const bow = (rng()-.5)*.021;
    const tone = 0.5 + 0.30*rng();
    const root = 0.013 + 0.004*rng();
    const width = 0.85 + rng()*0.22;
    const tilt = 0.004*(rng()-0.5);
    for (const [j, rad] of [5, 7.5, 6.8, 4].entries()) {
      for (let k = 0; k <= 6; k++) {
        const a = k*Math.PI/3 + 0.23*j + b;
        const i = pos.length/3;
        const x = (root+0.007)*j/3 - 0.005 + tilt*Math.sin(a);
        vertex(x, 0.0065+rad*0.0008*Math.sin(a), start+width*rad*0.001*Math.cos(a),
          tone*(0.62+0.11*j), 0.025+j*0.15, k/6);
        if (j && k) idx.push(i-1, i, i-7, i-7, i-8, i-1);
      }
    }
    const curve = t => start + Math.tan(angle)*len*t + 4*bow*t*(1-t);
    for (let ply = -1; ply <= 1; ply++) {
      const end = len+rng()*0.011;
      const fan = (rng()-0.5)*0.022;
      for (let j = 0; j <= 5; j++) {
        const t = j/5, x = root-0.003+(end-root+0.003)*t;
        const z = curve(t)+ply*(0.002+t*t*0.005)+fan*t**3 + 0.003*t*Math.sin(b+ply*4+j*1.1);
        const y = 0.0025 + 0.0047*(1-t)**6 + 0.001*Math.sin(b+j+ply) + (b%2)*.002*Math.sin(Math.PI*t);
        const w = (j===5 ? 0.00032 : 0.00235) * (1+0.16*Math.sin(b+j));
        const i = pos.length/3;
        if (j) join(i,idx);
        const v = t*(2.5+0.5*Math.cos(b+ply)) + 0.47*ply + b*0.31;
        vertex(x,y,z-w,tone*(0.81+rng()*0.4),0.52,v);
        vertex(x,y+0.0003,z+w,tone*(0.8+rng()*0.4),0.98,v);
        if (j === 5) {
          // A single fibre peels off before the pointed end. Reuse
          // the penultimate row so the split never floats off the ply.
          const q = Math.sin(17*b+ply*4);
          const tip = z + Math.sign(q)*.004 + fan*.46;
          vertex(x-.004*q, y, tip-.00028, tone*.88, .61, v);
          vertex(x-.004*q, y, tip+.00028, tone*.92, .91, v);
          idx.push(i-2,i-1,i+2,i-1,i+3,i+2);
        }
      }
    }
    for (let j = 0; j <= 4; j++) {
      const t = j/4;
      const x = sign*(1.85+root*(1-t)+(len+0.007)*t);
      if (j) join(shade.length/3,shadowIdx);
      for (const k of [-1,1]) {
        shade.push(x,0.0011,curve(t)+k*0.01);
        shadowUV.push(t,k);
      }
    }
  }
  const geo = fabricGeometry(pos,idx,"uv",uv);
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors,3));
  const tassels = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.97, side: THREE.DoubleSide,
    map: linen, normalMap: twist, normalScale: new THREE.Vector2(0.64, 0.64),
  }));
  const contact = new THREE.BufferGeometry();
  contact.setAttribute("position",new THREE.Float32BufferAttribute(shade,3));
  contact.setAttribute("uv",new THREE.Float32BufferAttribute(shadowUV,2));
  contact.setIndex(shadowIdx);
  const shadow = new THREE.Mesh(contact, new THREE.ShaderMaterial({
    vertexShader: `varying vec2 v;
      void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 v;
      void main(){ gl_FragColor=vec4(.06,.03,.01,.57*(1.-v.y*v.y)*(1.-smoothstep(.72,1.,v.x))); }`,
    depthWrite: false, transparent: true, side: THREE.DoubleSide, forceSinglePass: true,
  }));
  runner.add(tassels,shadow);
}

function textile(room, pile, linen, twist) {
  const { runner, rng, inkwell } = room.workshop;
  const [rug, left, right] = runner.children;
  runner.remove(left,right);
  rug.geometry.dispose();
  rug.geometry = runnerBody();
  pile.wrapS = pile.wrapT = THREE.RepeatWrapping;
  pile.repeat.set(37,6.32);
  pile.anisotropy = 8;
  rug.material.normalMap = pile;
  rug.material.normalScale.setScalar(0.66);
  rug.material.color.set(0x857669);
  rug.material.onBeforeCompile = shader => {
    // At the hem the pile can rise above the flat shadow receiver.
    // Carry the foot contact across those fibres on the cloth itself.
    shader.uniforms.uFoot = { value: inkwell.position };
    shader.vertexShader = "uniform vec3 uFoot; varying vec2 vFoot;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>", "#include <begin_vertex>\nvFoot = (modelMatrix*vec4(position,1.)).xz-uFoot.xz;");
    shader.fragmentShader = "varying vec2 vFoot;\n" + shader.fragmentShader.replace("#include <map_fragment>",
      `#include <map_fragment>
       vec3 yarn = texture2D(normalMap, vNormalMapUv).rgb;
       diffuseColor.rgb *= 1.0 + (yarn.y-0.5)*.81 + (yarn.z-.9)*.74;
       totalEmissiveRadiance = diffuseColor.rgb*.036;`).replace("#include <opaque_fragment>",
       `outgoingLight *= mix(.15,1.,smoothstep(.098,.115,length(vFoot)));
        #include <opaque_fragment>`);
  };
  for (const t of [linen, twist]) {
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
  }
  linen.colorSpace = THREE.SRGBColorSpace;
  rug.material.needsUpdate = true;
  const random = rng(391);
  for (const sign of [-1,1]) fringe(runner, random, sign, linen, twist);
}

function contact(room) {
  // At grazing angles a multiplicative contact decal on already shaded
  // wood used to erase the oak. Keep some warm bounce in that crease.
  const desk = room.desk.material;
  const oak = desk.onBeforeCompile;
  desk.onBeforeCompile = shader => {
    oak(shader);
    shader.fragmentShader = shader.fragmentShader.replace("#include <colorspace_fragment>",
      `vec2 board = abs(vDeskW.xz) - vec2(1.07,.748);
       float rim = (1.-smoothstep(.013,.036,max(board.x,board.y))) * smoothstep(-.05,.0,vDeskW.x);
       rim *= 1.-smoothstep(.65,.94,dot(geometryViewDir,geometryNormal));
       gl_FragColor.rgb = max(gl_FragColor.rgb,vec3(.023,.0084,.0041)*rim+gl_FragColor.rgb*vec3(.49,.26,.18));
       #include <colorspace_fragment>`);
  };
  desk.customProgramCacheKey = () => "made-oak";
  desk.needsUpdate = true;
  const { runner, inkwell, deskShadows, bookLeft, hemShade, inkShade, woodShade, clothShade } = room.workshop;
  deskShadows.set(hemShade, { x: runner.position.x, z: runner.position.z, hx: 1.86, hz: 0.31, r: 0.004,
    rot: runner.rotation.y, near: 0.012, far: 0.012, core: 0.46 });
  deskShadows.set(inkShade, { x: inkwell.position.x, z: inkwell.position.z, hx: 0.101, hz: 0.101,
    h: 0.115, near: 0.012, far: 0.015, core: 0.5, tail: 0.38, surface: "cloth" });
  deskShadows.set(woodShade, { x: 0.495, z: 0, hx: 0.575, hz: 0.75, r: 0.012, near: 0.01, far: 0.024, core: 0.32 });
  deskShadows.set(clothShade, { x: 1.065, z: 0.02, hx: 0.005, hz: 0.33, r: 0.002, near: 0.02, far: 0.02, core: 0.37, surface: "cloth" });
  bookLeft.forEach(spec => spec.core = 0.35);
}

export async function installMade(book, room, base, ribbons, reduced) {
  const [glb, alloy, paper, pewter, pile, linen, twist] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + "binding.glb"),
    surface(base, ["latten", "relief", "alloy"], true),
    surface(base, ["gilt", "leaves", "rub"]),
    surface(base, ["pewter", "casting", "oxide"]),
    ...["pile","linen","twist"].map(name => new THREE.TextureLoader().loadAsync(base + name + ".webp")),
  ]);
  fittings(book, room, glb.scene, alloy, reduced);
  tooledCover(book.coverMat);
  boundSpine(book);
  if (ribbons) silk(ribbons);
  leaves(book, room, paper);
  turnIn(book.root.userData.binding.leftBoard.material);
  inkpot(room, pewter);
  textile(room, pile, linen, twist);
  contact(room);
}

// Both the grain and the foil relief follow the approved art. The title
// is stamped into these same maps on each language change by coverMaps.
function tooledCover(mat) {
  const press = mat.onBeforeCompile;
  mat.normalScale.setScalar(1.12);
  mat.onBeforeCompile = shader => {
    press(shader);
    shader.vertexShader = "varying vec3 vAcross;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>", "#include <begin_vertex>\nvAcross = -modelViewMatrix[0].xyz;");
    shader.fragmentShader = "varying vec3 vAcross;\n" + shader.fragmentShader.replace(
      "#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
      float foil = smoothstep(.07,.88,metalnessFactor);
      float title = 1.-smoothstep(.97,1.08,length((vMapUv-vec2(.5,.545))/vec2(.24,.109)));
      float coat = texelMetalness.r;
      float petal = (1.-foil)*smoothstep(.064,.22,max(diffuseColor.b,diffuseColor.r));
      diffuseColor.rgb *= mix(vec3(.69,.88,1.04),vec3(1.),foil);`).replace(
      "#include <opaque_fragment>", `
      // The foil folds over the sloping walls of each impression. One
      // broad lobe along the grain, a finer reflection on the bottom.
      vec3 candle = normalize(pointLights[0].position-geometryPosition);
      vec3 halfRay = normalize(candle+geometryViewDir);
      float facet = dot(normal-nonPerturbedNormal,vAcross);
      float slope = dot(halfRay,vAcross)-.16*facet;
      float lip = (slope+.664)/(.029+.045*roughnessFactor);
      float bottom = slope/.18;
      float reflection = (exp(-lip*lip)+.74*exp(-bottom*bottom))*pointLights[0].color.r*.24;
      float shine = mix(.079+1.16*reflection,.94+.27*reflection,title);
      vec3 leaf = vec3(1.,.486,.124)*shine*mix(.10,1.,diffuseColor.r);
      leaf *= clamp(1.38-roughnessFactor,.54,1.2);
      outgoingLight /= 1.+outgoingLight.r*.56;
      outgoingLight = outgoingLight*(1.-.42*foil)+leaf*foil;
      // Recolour only the foliage between the inner fillet and the
      // stamped title. Keep the beaded border in its original alloy.
      vec2 inset = min(vMapUv,1.-vMapUv)*vec2(1058.,1484.);
      vec2 type = abs(vMapUv-vec2(.5,.545))/vec2(.23,.11);
      float field = smoothstep(64.,73.,min(inset.x,inset.y))*smoothstep(1.,1.09,max(type.x,type.y));
      outgoingLight *= mix(vec3(1.),vec3(.53,.395,.27),field*smoothstep(.03,.6,foil));
      outgoingLight += diffuseColor.rgb*petal*.35*field;
      outgoingLight *= coat;
      outgoingLight /= 1.+max(0.,outgoingLight.r-1.)*.39;
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => "tooled-cover";
  mat.needsUpdate = true;
}

function boundSpine(book) {
  const binding = book.root.userData.binding;
  const { spine, spineN, bump, zRows, bands } = binding;
  const mat = spine.material;
  const lining = mat.onBeforeCompile;
  // The calf is on the reverse of the sheet. Keep the tool marks
  // recessed when Three flips the tangent frame to face the camera.
  mat.normalScale.setScalar(-1.06);
  mat.onBeforeCompile = shader => {
    lining(shader);
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
      if (!gl_FrontFacing) diffuseColor.rgb = sampledDiffuseColor.rgb;`).replace("#include <opaque_fragment>",
      `if (gl_FrontFacing) {
        outgoingLight *= .11;
      } else {
        // The reflection crosses the rounded back as the board lifts.
        // Foil in the bed and on the lip sees a different half-angle.
        vec3 candle = normalize(pointLights[0].position-geometryPosition);
        vec3 halfRay = normalize(candle+geometryViewDir);
        float spec = max(0.,dot(halfRay,normal));
        float glint = pow(spec,46.)*pointLights[0].color.r*.135;
        vec3 leaf = vec3(1.,.486,.124)*(.185+glint)*(1.36-roughnessFactor);
        outgoingLight *= mix(vec3(.59,.68,1.12),vec3(.49),metalnessFactor);
        // A little of the oak's bounce reaches the underside of the calf.
        outgoingLight += diffuseColor.rgb*(1.-metalnessFactor)*.108;
        outgoingLight /= 1.+outgoingLight.r*.83;
        outgoingLight = (outgoingLight+leaf*metalnessFactor)*texelMetalness.r;
      }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => "cords";
  mat.needsUpdate = true;
  // Redistribute the existing rows around the cords. Matching slopes
  // on either side keep the mesh normals continuous as the back flexes.
  const profile = [[-25,0],[-19,-1.2],[-15,1],[-10,8.2],[-3,12.4],
                   [3,12.4],[10,8.2],[15,1],[19,-1.2],[25,0]];
  const rows = [.012,.024];
  const depth = 2000*book.bounds.z;
  bump.fill(0);
  let previous = 0;
  for (const centre of bands) {
    rows.push((previous+centre)/2);
    for (const [offset,height] of profile) {
      bump[rows.length] = height/7.5;
      rows.push(centre+offset/depth);
    }
    previous = centre;
  }
  rows.push((previous+1)/2,.976,.988);
  if (rows.length !== zRows.length) throw new Error("Spine profile does not fit the binding grid");
  zRows.splice(0,zRows.length,...rows);

  // Extend the deforming spine over both ends. Each lip rolls over
  // a cord, then the leather turns back into the hollow by the leaves.
  const roll = [[13,1],[9,4],[5,4.6],[2,3],[.6,0],[1,-4],[4,-9],[9,-11],[25,-12],[56,-12]];
  const geo = spine.geometry;
  const stride = spineN+1;
  const length = zRows.length;
  const count = (length+2*roll.length)*stride;
  const pos = new THREE.BufferAttribute(new Float32Array(count*3),3);
  const uv = new THREE.BufferAttribute(new Float32Array(count*2),2);
  const indices = Array.from(geo.index.array);
  uv.array.set(geo.attributes.uv.array);
  const half = book.bounds.z;
  for (let j=0;j<length;j++) {
    for (let i=0;i<stride;i++) uv.setY(j*stride+i,1-zRows[j]);
  }
  for (const end of [-1,1]) {
    const base = end < 0 ? 0 : length-1;
    let last = base*stride;
    for (let j=0;j<roll.length;j++) {
      const row = (length+(end<0 ? 0 : roll.length)+j)*stride;
      for (let i=0;i<=spineN;i++) {
        // End the return inside the first fillet so it stays plain.
        const inset = j<5 ? .009-.002*j : (2+.4*roll[j][0])/depth;
        uv.setXY(row+i,i/spineN,.5-end*(.5-inset));
        if (i===spineN) continue;
        const a = i+(end<0 ? row : last), b = i+(end<0 ? last : row);
        indices.push(a,a+1,b,a+1,b+1,b);
      }
      last = row;
    }
  }
  geo.dispose();
  geo.setAttribute("position",pos);
  geo.setAttribute("uv",uv);
  geo.setIndex(indices);
  binding.turnBack = (p, closed) => {
    const flat = 1-THREE.MathUtils.smoothstep(closed,0,.19);
    for (const end of [-1,1]) {
      const start = (end<0 ? 0 : length-1)*stride;
      const offset = (length+(end<0 ? 0 : roll.length))*stride;
      for (let i=0;i<=spineN;i++) {
        const a = 3*(start+Math.max(i-1,0)), b = 3*(start+Math.min(i+1,spineN));
        const dx = p[b]-p[a], dy = p[b+1]-p[a+1];
        const k = 3*(start+i);
        const crown = Math.sin(i/spineN*Math.PI);
        for (let j=0;j<roll.length;j++) {
          const [depth,height] = roll[j];
          const rise = height*(1-flat) - flat*(BT*1000-5+4.9*crown)*Math.min(1,j/6);
          // Keep the turn-in grain at the same scale as the hollow
          // contracts to the width of the open joint.
          uv.setX(offset+j*stride+i,.5+(i/spineN-.5)*(1-flat*.9));
          const s = .001*rise/Math.hypot(dx,dy);
          pos.setXYZ(offset+j*stride+i,p[k]-dy*s,Math.max(.0004,p[k+1]+dx*s),end*(half-.001*depth));
        }
      }
    }
    uv.needsUpdate = true;
  };
  book.setCover(book.cover);
}

// The four registers leave different gatherings. Fan them out before
// they bend around the board, preserving the pickup and shadow paths.
function fan(P, last, seg, open) {
  const lip = last+seg.B+seg.C;
  const foot = lip+seg.D;
  const start = P[last].x;
  const lane = this.lane*.61+.037*(1-open);
  const end = P.at(-1).x*.83;
  for (let i=last+1;i<=foot;i++) {
    P[i].x = THREE.MathUtils.lerp(start,lane,THREE.MathUtils.smoothstep(i,last,lip));
  }
  for (let i=foot+1;i<P.length;i++) {
    const t = (i-foot)/seg.E;
    P[i].x = THREE.MathUtils.lerp(lane,end,t*t*(2.68-1.68*t));
    const outer = Math.abs(this.lane)/.075;
    P[i].z += t*(.011*outer + (this.lane<0 ? .012*(1-outer) : 0));
  }
}

// Across the rounded edge the weft runs parallel to the board. On the
// desk it follows the free end again, with a loose fold in the silk.
function drape(P, pa, n, last, seg, board, desk, width) {
  const lip = last+seg.B+seg.C;
  const foot = lip+seg.D;
  for (let i=last+1;i<P.length;i++) {
    const p = P[i];
    const enter = THREE.MathUtils.smoothstep(i-last,0,seg.B);
    const tail = THREE.MathUtils.smoothstep(i-foot,0,6);
    const roll = Math.sin(Math.PI*THREE.MathUtils.clamp((i-lip)/seg.D,0,1));
    const bend = .00135*Math.sin((i-foot)*.35+this.seed);
    const dx = P[Math.min(i+1,P.length-1)].x-P[i-1].x;
    const dz = P[Math.min(i+1,P.length-1)].z-P[i-1].z;
    const angle = tail*Math.atan2(dx,dz);
    for (let c=0;c<n;c++) {
      const k = 3*(n*i+c);
      const side = c/(n-1)*2-1;
      const hem = .00062*side*side-.00081*side**10;
      const offset = side*width*.5;
      const crown = (.0015+bend*side+hem)*(1-roll);
      pa[k] = THREE.MathUtils.lerp(pa[k],p.x-offset*Math.cos(angle),enter);
      pa[k+1] = Math.max(i<=lip ? board : desk,THREE.MathUtils.lerp(pa[k+1],p.y+crown,enter));
      pa[k+2] = THREE.MathUtils.lerp(pa[k+2],p.z+offset*Math.sin(angle)+roll*(.0012+hem+side*bend*.43),enter);
    }
  }
}

function silk({ ribbons }) {
  for (const r of ribbons) {
    const { mat, seed, tale } = r;
    r.fan = fan;
    r.finish = drape;
    const c = mat.map.image;
    const g = c.getContext("2d");
    const satin = mat.roughnessMap.image.getContext("2d");
    // Leave the silk inside the book matte. Its UVs clamp to row zero.
    satin.fillStyle = "rgba(255,73,0,.26)";
    satin.fillRect(0,32,c.width,c.height-32);
    for (let x=1;x<c.width;x+=7) {
      satin.fillStyle = "rgba(255,50,0,.25)";
      satin.fillRect(x,32,2,c.height-32);
    }
    g.globalCompositeOperation = "source-atop";
    for (let y=32;y<c.height;y+=5) {
      g.fillStyle = "rgba(34,12,4,.16)";
      g.fillRect(0,y,c.width,1.5);
      g.fillStyle = "rgba(255,215,154,.09)";
      g.fillRect(0,y+2,c.width,1);
    }
    // Double the outer warp threads and tuck each pick around them,
    // preserving the cut and the bound run.
    const dye = new THREE.Color(tale.ribbon.color);
    const tint = value => dye.clone().multiplyScalar(value).getStyle();
    const light = tint(1.43), dark = tint(.7);
    for (const edge of [0,c.width]) {
      g.save();
      g.translate(edge,0);
      g.scale(edge ? -1 : 1,1);
      satin.fillStyle = "rgb(255,154,0)";
      satin.fillRect(edge ? edge-10 : 0,32,10,c.height-32);
      for (const [x,tone] of [.52,1.09,1.28,.77,.94,1.14,1.02,.68,1.21,.98].entries()) {
        g.fillStyle = tint(tone);
        g.fillRect(x,32,1,c.height-32);
      }
      g.lineWidth = 1.4;
      for (let y=33;y<c.height;y+=5) {
        g.beginPath();
        g.moveTo(6,y);
        g.quadraticCurveTo(0,y+.6,1,y+3);
        g.strokeStyle = light;
        g.stroke();
        g.fillStyle = dark;
        g.fillRect(1,y+3,5,1.2);
      }
      g.restore();
    }
    g.globalCompositeOperation = "source-over";
    g.lineCap = "round";
    for (let x=4;x<95;x+=4.5+2*Math.cos(x+seed)) {
      const t = Math.sin(x*5.7+seed);
      const y = 640-75*(1-Math.abs(x/48-1));
      const length = 6+18*Math.sin(x*1.1+seed)**4;
      g.strokeStyle = new THREE.Color(tale.ribbon.color).multiplyScalar(1.34+.67*Math.cos(x)).getStyle();
      g.lineWidth = 2.9+1.15*t;
      g.beginPath();
      g.moveTo(x,y-4);
      g.quadraticCurveTo(x+t*6,y+length*.55,x+t*4,y+length);
      g.stroke();
    }
    mat.map.needsUpdate = true;
    mat.roughnessMap.needsUpdate = true;
  }
}
