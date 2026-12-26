// Final span, triangle ceiling and compressed size in bytes.
import {resolve} from 'node:path';

// All six allowances share the opening download budget. Small pieces
// are in their final local frame, including the nib and the bow origins.
export const small = {
  letter:[null,3400,79000], sealing:[null,3200,55500], key:[null,2400,50400],
  quill:[null,2500,56100], lavender:[null,6000,49500], lavender_vase:[null,6000,49500]
};
if (Object.values(small).reduce((sum, [, , bytes]) => sum + bytes, 0) > 340000)
  throw Error('Small props exceed the opening budget');
export const limits = {
  ...small,
  chest:[.56,9000,350000], goblet:[.19,4000,140000], apple:[.20,2500,130000],
  candle:[.31,6000,200000], brass_vase:[.36,4000,140000], brass_pot:[.26,3000,100000]
};
export const prop = process.argv[3] || 'chest';
if (!Object.hasOwn(limits,prop)) throw Error('Unknown prop');
if (!process.env.SCENE_REVIEW) throw Error('Set SCENE_REVIEW to the review directory');
export const review = resolve(process.env.SCENE_REVIEW);
export const work = resolve(review,'work',prop in small?'small':['apple','goblet'].includes(prop)?'still':'light',prop);
export const out = resolve(review,'out',prop.startsWith('lavender')?'buds-final':prop in small?'small2-final':prop==='apple'?'still-final':'light-final');
