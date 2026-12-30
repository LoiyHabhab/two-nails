// Physics audit: hang hundreds of windings, pull a nail, and see where the picture ends up.
import { createRequire } from 'module'; const require = createRequire('/'); const { chromium } = require('playwright');
const b = await chromium.launch(); const p = await b.newPage(); p.on('pageerror',e=>console.log(e.message));
await p.goto('http://localhost:5199/tools/blank.html'); await p.evaluate(()=>import('/src/game/sim.js')).catch(()=>{}); await p.waitForTimeout(1500);
console.log(await p.evaluate(async()=>{ const {Hanging,afterPull}=await import('/src/game/sim.js'), {taut}=await import('/src/core/taut.js'), {WRAP}=await import('/src/scene/ropepath.js'), {pull,reduce}=await import('/src/core/word.js'), {cord}=await import('/src/scene/ropepath.js'), {MAX_STRING}=await import('/src/game/sim.js');
  const nails=[{id:'a',x:-1.9,y:5.9},{id:'b',x:1.9,y:5.9}], S={x:-2.6,y:3},E={x:2.6,y:3}, FLOOR=-14.2; const pre={}; let s=11; const r=()=>(s=(s*16807)%2147483647)/2147483647;
  const words=['ab','abAB','aaaabbb','aB','aab','abab','ababab','aabb','abAb','aBaB','bbaabb','abaBAb']; while(words.length<90){ let w=''; const n=1+Math.floor(r()*10); while(w.length<n) w=reduce(w+'abAB'[Math.floor(r()*4)]); if(w) words.push(w); }
  const o={level:0,byCorner:0,maxTiltDeg:0,maxSettle:0,preTilt:0,runs:0,skippedTooLong:0,belowFloor:0,maxDrop:0,maxSpeed:0,notSettled:0}, worst=[];
  for(const w of words) for(const g of 'ab'){ const L=cord(w,S,E,nails).length+.16; if(MAX_STRING&&L>MAX_STRING){o.skippedTooLong++;continue} const left=pull(w,g); if(!left&&w!=='abAB') continue; const kept=nails.filter(n=>n.id!==g);
    const h0=new Hanging(w,nails); for(let i=0;i<90;i++) h0.step(1/60); o.preTilt=Math.max(o.preTilt,Math.abs(h0.th)*57.3|0); if('ab abAB aaaabbb ababab aB'.split(' ').includes(w)) pre[w]=(h0.th*57.3).toFixed(1); const [S1,E1]=h0.eyes();
    if(!left) continue; const h=afterPull(w,g,h0,taut(w,S1,E1,nails,WRAP)).hang; let min=0,v=0,settle=0; for(let i=0;i<300;i++){h.step(1/60); const c=Math.abs(Math.cos(h.th)),q=Math.abs(Math.sin(h.th)); min=Math.min(min,h.y-2.8*c-3.5*q); const sp=Math.hypot(h.vx,h.vy)+Math.abs(h.w); v=Math.max(v,sp); if(sp>.05) settle=i/60;}
    if(!Number.isFinite(h.y+h.th)) {worst.push('NaN '+w+g);continue}
    o.runs++; if(min<FLOOR){o.belowFloor++;worst.push(w+' -'+g+' '+min.toFixed(1))} Math.abs(h.th)<.2?o.level++:o.byCorner++; o.maxTiltDeg=Math.max(o.maxTiltDeg,Math.abs(h.th)*57.3|0); o.maxSettle=Math.max(o.maxSettle,settle); if(settle>4)o.notSettled++; o.maxSpeed=Math.max(o.maxSpeed,v|0); o.maxDrop=Math.max(o.maxDrop,+(-2.8-min).toFixed(1)); }
  return JSON.stringify([o,pre,worst.slice(-3)]); })); await b.close();
