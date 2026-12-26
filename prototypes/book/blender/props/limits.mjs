// Final span, triangle ceiling and compressed size in bytes.
import {resolve} from 'node:path';

export const limits = {
  chest:[.56,9000,350000], goblet:[.19,4000,140000], apple:[.20,2500,130000],
  candle:[.31,6000,200000], brass_vase:[.36,4000,140000], brass_pot:[.26,3000,100000]
};
export const prop = process.argv[3] || 'chest';
if (!Object.hasOwn(limits,prop)) throw Error('Unknown prop');
export const review = resolve(import.meta.dirname,'../../../../.plan/scene-aaa');
export const work = resolve(review,'work',['apple','goblet'].includes(prop)?'still':'light',prop);
export const out = resolve(review,'out',prop==='apple'?'still-final':'light-final');
