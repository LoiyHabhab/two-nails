// Physics audit: hang hundreds of windings, pull a nail, and see where the picture ends up.
import { createRequire } from 'module'; const require = createRequire('/'); const { chromium } = require('playwright');
const b = await chromium.launch(); const p = await b.newPage(); p.on('pageerror',e=>console.log(e.message));
await p.goto('http://localhost:5199/tools/blank.html'); await p.evaluate(()=>import('/src/game/sim.js')).catch(()=>{}); await p.waitForTimeout(1500);
console.log(await p.evaluate(async()=>{ const {Hanging}=await import('/src/game/sim.js'), {pull,reduce}=await import('/src/core/word.js'), {cord}=await import('/src/scene/ropepath.js'), {MAX_STRING}=await import('/src/game/sim.js');
  const nails=[{id:'a',x:-1.9,y:5.9},{id:'b',x:1.9,y:5.9}], S={x:-2.6,y:3},E={x:2.6,y:3}, FLOOR=-6.6; let s=11; const r=()=>(s=(s*16807)%2147483647)/2147483647;
  const words=['ab','aab','abab','ababab','aabb','abAb','aBaB','bbaabb','abaBAb']; while(words.length<140){ let w=''; const n=1+Math.floor(r()*10); while(w.length<n) w=reduce(w+'abAB'[Math.floor(r()*4)]); if(w) words.push(w); }
  const o={runs:0,skippedTooLong:0,belowFloor:0,dropOver2:0,maxDrop:0,maxSpeed:0,notSettled:0}, worst=[];
  for(const w of words) for(const g of 'ab'){ const L=cord(w,S,E,nails).length+.16; if(MAX_STRING&&L>MAX_STRING){o.skippedTooLong++;continue} const left=pull(w,g); if(!left) continue; const kept=nails.filter(n=>n.id!==g);
    const h=new Hanging(left,kept,L,{pulled:true}); h.grip=0; h.y=-.1; let min=0,v=0; for(let i=0;i<150;i++){h.step(1/60);min=Math.min(min,h.y);v=Math.max(v,Math.hypot(h.vx,h.vy));}
    o.runs++; if(min<FLOOR)o.belowFloor++; if(min<-2)o.dropOver2++; if(Math.hypot(h.vx,h.vy)>3)o.notSettled++; o.maxSpeed=Math.max(o.maxSpeed,v); if(-min>o.maxDrop){o.maxDrop=-min;worst.push(w+' -'+g+' '+min.toFixed(1))} }
  return JSON.stringify([o,worst.slice(-3)]); })); await b.close();
