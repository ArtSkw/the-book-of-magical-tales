// From the repository root, against the scene review relay and the same CLI as props_hd.sh:
// node prototypes/book/blender/props/rebuild.mjs /path/to/gltf-transform chest
// Substitute any name in limits.mjs. Pass stages after the name to rerun only those passes.
import { createRequire } from 'node:module';
import { realpathSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import {prop, review, work, out, small} from './limits.mjs';

const cli = createRequire(realpathSync(process.argv[2]));
const sharp = cli('sharp');
const run = Date.now();
async function blender(stage) {
  const name = `${prop in small?'sm':'lt'}-${prop}-${run}-${stage}`;
  const job = prop in small ?
    {scene:'props',blender:'prototypes/book/blender/props/small.py',args:[prop,stage],timeout:90} :
    {blender:`prototypes/book/blender/props/${prop}.py`,args:[stage],timeout:95};
  const tmp = resolve(work,name+'.tmp');
  await writeFile(tmp,JSON.stringify(job));
  await rename(tmp,resolve(review,'jobs',name+'.json'));
  const limit = Date.now()+300000;
  while (Date.now()<limit) {
    await sleep(1000);
    try {
      const result = JSON.parse(await readFile(resolve(review,'out',name+'.json'),'utf8'));
      const log = await readFile(resolve(review,'out',name+'.log'),'utf8');
      if (result.code!==0 || log.includes('Traceback') || /^(\w+Error|Exception):/m.test(log))
        throw Error(log.slice(-2600));
      console.log(name,result.seconds,'s');
      return;
    } catch (e) {
      if (e.code!=='ENOENT') throw e;
    }
  }
  throw Error('Missing relay response for '+name);
}

await mkdir(work,{recursive:true});
await mkdir(out,{recursive:true});
const studio = ['chest','goblet','apple'].includes(prop) ? ['high','low','sheet'] : [];
const stages = process.argv.length>4 ? process.argv.slice(4) :
  ['sculpt','unwrap','normal','colour','curvature','ao','thickness','export','pack',...studio];
for (const stage of stages) {
  if (stage==='pack') await import('./pack.mjs');
  else if (stage==='sheet') await sheet();
  else await blender(stage);
}
async function sheet() {
  const high = resolve(work,'high.png');
  const low = resolve(work,'low.png');
  const {width,height} = await sharp(high).metadata();
  const right = await sharp(low).metadata();
  if (right.width!==width || right.height!==height) throw Error('Inconsistent comparison framing');
  await sharp({create:{width:width*2,height,channels:3,background:'#100906'}})
    .composite([{input:high,top:0,left:0},{input:low,top:0,left:width}])
    .png().toFile(resolve(out,prop+'-high-low.png'));
}
