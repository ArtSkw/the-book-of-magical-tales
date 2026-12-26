// The texture area a model really uses: every triangle of its UVs, as JSON on stdout.
//   node prototypes/book/tools/uv_islands.mjs <model.glb>      (a model without embedded textures)
import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

const file = readFileSync(process.argv[2]);
const { scene } = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), "");
const uvs = [];
scene.traverse((o) => {
  if (!o.isMesh) return;
  const { index, attributes } = o.geometry;
  for (const i of index.array) uvs.push([attributes.uv.getX(i), attributes.uv.getY(i)]);
});
process.stdout.write(JSON.stringify(uvs));
