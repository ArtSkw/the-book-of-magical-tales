// Final span, triangle ceiling and compressed size in bytes.
import {resolve} from 'node:path';

// Individual allowances add up to the three group budgets. Small pieces
// are in their final local frame, including the nib and the bow origins.
export const small = {
  letter:[null,3400,115000], sealing:[null,3200,81000], key:[null,2400,54000],
  quill:[null,2500,110000], lavender:[null,4600,61000], lavender_vase:[null,4400,59000]
};
export const limits = {
  ...small,
  chest:[.56,9000,350000], goblet:[.19,4000,140000], apple:[.20,2500,130000],
  candle:[.31,6000,200000], brass_vase:[.36,4000,140000], brass_pot:[.26,3000,100000]
};
export const prop = process.argv[3] || 'chest';
if (!Object.hasOwn(limits,prop)) throw Error('Unknown prop');
export const review = resolve(import.meta.dirname,'../../../../.plan/scene-aaa');
export const work = resolve(review,'work',prop in small?'small':['apple','goblet'].includes(prop)?'still':'light',prop);
export const out = resolve(review,'out',prop in small?'small-final':prop==='apple'?'still-final':'light-final');
