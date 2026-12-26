// Use the same glTF Transform installation as prototypes/book/tools/props_hd.sh.
import { realpathSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {prop, work, out, limits, small} from './limits.mjs';

const cli = createRequire(realpathSync(process.argv[2]));
const { NodeIO, getBounds } = cli('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTTextureWebP } = cli('@gltf-transform/extensions');
const { meshopt, dequantize } = cli('@gltf-transform/functions');
const { MeshoptEncoder } = cli('meshoptimizer');
const { validateBytes } = cli('gltf-validator');
const sharp = cli('sharp');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder,
});
const repo = resolve(import.meta.dirname, '../../../..');
const base = resolve(repo, 'public/assets/book3d');
const [span,triLimit,byteLimit] = limits[prop];
const filename = resolve(base, 'made/props',prop+'.glb');
const raw = await io.read(resolve(work, 'mesh.glb'));
const localBounds = prop in small && getBounds(raw.getRoot().listScenes()[0]);
const primitive = raw.getRoot().listMeshes()[0].listPrimitives()[0];
const material = primitive.getMaterial();
material.setName('made').setMetallicFactor(1).setRoughnessFactor(1).setDoubleSided(prop==='quill');
const textures = ['colour','normal','orm'].map(name => raw.createTexture(name).setMimeType('image/webp'));
material.setBaseColorTexture(textures[0]).setNormalTexture(textures[1])
  .setOcclusionTexture(textures[2]).setMetallicRoughnessTexture(textures[2]);
// Keratin scatters a little warm light through the vane and hollow wall.
if (prop==='quill') material.setEmissiveTexture(textures[0]).setEmissiveFactor([.085,.054,.03]);
raw.createExtension(EXTTextureWebP).setRequired(true);
// Derive the frame in the fragment shader for tiny stems. Tangents would
// cost more space than the colour map on these mostly subpixel sections.
const stems = prop.startsWith('lavender');
if (stems) primitive.setAttribute('TANGENT',null);
await raw.transform(meshopt({encoder: MeshoptEncoder, level:'high',
  quantizePosition:stems?14:16, quantizeTexcoord:stems?11:14}));

const input = textures.map(t => readFileSync(resolve(work,t.getName()+'.rgb')));
const width = Math.sqrt(input[0].length/3);
assert(Number.isInteger(width) && input.every(b=>b.length===width*width*3));
let binary;
// Preserve relief near the lock first. ORM needs less resolution than the tangent field.
const initial = {letter:[1376,1280,768], quill:[1344,1280,672], sealing:[800,832,512],
    key:[608,608,384]}[prop];
const sizes = stems ? [
  [384,320,192,69,55,42],[352,272,160,63,52,40],[320,240,144,61,51,39],
  [304,224,144,59,48,37],[288,192,128,56,47,36],[256,160,128,53,43,35],
] : prop in small ? [0,1,2,3,4,5,6,7,8].map(i=>[
  ...initial.map(n=>Math.round(n*(1-i*.064)/16)*16), 83-i*4,84-i*4,65-i*3
]) : prop==='chest' ? [
  [1344,1344,768,72,73,48], [1280,1280,768,72,73,48], [1216,1280,768,68,70,48],
  [1152,1216,704,65,68,47], [1088,1152,704,63,64,44], [1024,1088,640,61,62,43],
  [960,1024,640,61,61,42], [928,960,640,59,61,42], [896,896,576,54,60,40]
] : [
  ...(prop==='candle' ? [[1152,1216,768,81,80,64]] : []),
  ...(prop==='brass_pot' ? [[896,896,576,74,75,53]] : []),
  ...(prop==='goblet' ? [[1152,1280,832,84,86,72],[1088,1152,768,82,83,70]] : []),
  [1024,1024,640,80,78,62],[896,896,576,76,76,55],[832,832,512,73,73,52],
  [768,768,512,71,72,49],[704,704,448,69,69,48],[640,640,448,67,67,46],
  [576,576,384,63,66,46],[512,512,384,61,62,44]
];
for (const [colour,normal,orm,qc,qn,qo] of sizes) {
  const size = [colour,normal,orm];
  for (const [i,tex] of textures.entries()) {
    const encoded = await sharp(input[i],{raw:{width,height:width,channels:3}})
      .resize(size[i]).webp({quality:[qc,qn,qo][i],effort:5,smartSubsample:true}).toBuffer();
    tex.setImage(encoded);
  }
  binary = await io.writeBinary(raw);
  console.log('Atlas',size,'quality',qc,qn,qo,'bytes',binary.length);
  if (binary.length<=byteLimit) break;
}
assert(binary.length<=byteLimit);

// Decode the actual stream with the book's Meshopt decoder. Check the fit after applying
// the node transforms that undo position quantization, as poseProp does.
const game = await io.readBinary(binary);
const root = game.getRoot();

const after = getBounds(root.listScenes()[0]);
const extents = b=>b.max.map((v,i)=>v-b.min[i]);
let expected;
if (prop in small) {
  for (const edge of ['min','max']) {
    assert(after[edge].every((v,i)=>Math.abs(v-localBounds[edge][i])<.00003));
  }
} else if (prop==='candle') {
  // The handle extends only to the right. Keep the centre under the wick.
  // The knock shortens the negative X radius. Z still spans the entire dish.
  assert(after.min[0] >= -span/2-.00003 && after.min[0] < -.152 && after.max[0]>.21);
  assert(Math.abs(extents(after)[2]-span)<.00003 && Math.abs(after.max[1]-.30)<.001);
} else {
  const old = await io.read(resolve(base,prop==='brass_pot'?'models':'models/hd',prop+'.glb'));
  const dims = extents(getBounds(old.getRoot().listScenes()[0]));
  const scale = span/(prop==='brass_vase'?dims[1]:Math.max(dims[0],dims[2]));
  expected = dims.map(v=>v*scale);
  assert(extents(after).every((v,i)=>Math.abs(v-expected[i])<.00003),JSON.stringify({expected,after}));
  assert([0,2].every(i=>Math.abs(after.min[i]+after.max[i])<.00003));
}
const tris = root.listMeshes().flatMap(m=>m.listPrimitives()).reduce((a,p)=>a+p.getIndices().getCount()/3,0);
const required = root.listExtensionsRequired().map(e=>e.extensionName);
assert.equal(root.listMeshes().length,1);
assert.equal(root.listMaterials().length,1);
assert.equal(root.listMeshes()[0].listPrimitives().length,1);
assert.equal(root.listTextures().length,3);
assert(root.listTextures().every(t=>t.getMimeType()==='image/webp'));
assert(['EXT_meshopt_compression','KHR_mesh_quantization','EXT_texture_webp'].every(name=>required.includes(name)));
assert(tris<=triLimit && tris>0);
if (!(prop in small)) assert(Math.abs(after.min[1])<.00002);
assert.equal(root.listMaterials()[0].getName(),'made');
const maps = root.listTextures().map(t=>({name:t.getName(),pixels:t.getSize(),bytes:t.getImage().length}));
const stats = {triangles:tris,bytes:binary.length,meshes:1,materials:1,maps,required,
  referenceAtDeskScale:expected,decodedBounds:after};
console.log(JSON.stringify(stats,null,2));

// Lossless interchange copy for Cycles and Khronos validation. Do not rely on the
// local Blender importer's handling of the EXT compressed glTF extensions.
for (const t of root.listTextures()) {
  t.setImage(await sharp(t.getImage()).png().toBuffer()).setMimeType('image/png');
}
for (const ext of root.listExtensionsUsed()) {
  if (['EXT_meshopt_compression','EXT_texture_webp'].includes(ext.extensionName)) ext.dispose();
}
await game.transform(dequantize());
const proof = await io.writeBinary(game);
const check = await validateBytes(proof,{maxIssues:12});
console.log('Decoded validation',check.issues);
assert.equal(check.issues.numErrors,0);
mkdirSync(out,{recursive:true});
mkdirSync(resolve(base,'made/props'),{recursive:true});
writeFileSync(resolve(work,'proof.glb'),proof);
writeFileSync(resolve(out,prop+'-metrics.json'),JSON.stringify(stats,null,2)+'\n');
writeFileSync(filename,binary);
