// turns: does the tune stay when the word changes? share of a section's tune steps/pitches kept from the first section, up to transposition and rhythm
import { newSpec, render } from './wt/tools/gen-lib.mjs';
import fs from 'node:fs';
const T=fs.readFileSync('jobs.jsonl','utf8').trim().split('\n').map(JSON.parse).filter(j=>j.set==='turns'); const P={};
for(const j of T)(P[j.piece]||=[]).push(j);
let same=[],deg=[],bpm=[],spb=0,n=0; const sim=(a,b)=>{const L=Math.min(a.length,b.length);let s=0;for(let i=0;i<L;i++)s+=a[i]===b[i];return L?s/L:0};
for(const v of Object.values(P)){const R=v.map(j=>{const s=newSpec(j.seed,j.request),p=render(s);return{s,d:p.tracks.melody.slice(0,24).map(n=>n.step+':'+n.degree)}});
 for(let i=1;i<R.length;i++){n++;same.push(sim(R[i-1].d,R[i].d));bpm.push(Math.max(R[i].s.bpm,R[i-1].s.bpm)/Math.min(R[i].s.bpm,R[i-1].s.bpm));spb+=R[i].s.stepsPerBar!==R[i-1].s.stepsPerBar}}
const m=a=>a.slice().sort((x,y)=>x-y)[a.length>>1]; console.log({joins:n,tuneSameMedian:m(same),tuneMostlySame:same.filter(x=>x>.7).length/n,tempoRatioMedian:m(bpm),metreChanges:spb/n});
