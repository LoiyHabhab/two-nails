// Where does the picture end up? Drops it from many starts and reports how it lands.
import { createRequire } from 'module'; const require = createRequire('/'); const { chromium } = require('playwright');
const b = await chromium.launch(); const p = await b.newPage(); p.on('pageerror',e=>console.log(e.message));
await p.goto('http://localhost:5199/tools/blank.html'); await p.evaluate(()=>import('/src/game/sim.js')).catch(()=>{}); await p.waitForTimeout(1500);
console.log(await p.evaluate(async()=>{ const {Falling}=await import('/src/game/sim.js');
  let s=7; const r=()=>((s=(s*16807)%2147483647)/2147483647)*2-1; const out={lean:0,down:0,up:0,other:0,slow:0,hits:0}, bad=[];
  for(let i=0;i<300;i++){ const a={x:r()*1.2,y:-.15+r()*.2,th:r()*.22,vx:r()*3,vy:r()*2,w:r()*1.5}; if(i<5) Object.assign(a,{x:0,y:-.02*i,th:0,vx:0,vy:0,w:0}); let hits=0; const f=new Falling(a,()=>hits++); let t=0; while(!f.rest&&t<5){f.step(1/60);t+=1/60;}
    const v={x:0,y:0,z:1}, q=f.q; const face=1-2*(q.x*q.x+q.y*q.y), upy=1-2*(q.x*q.x+q.z*q.z); // face·z, up·y
    const k= face>.75&&Math.abs(upy)>.75?'lean':(face<.4?'down':'other'); out[k]++; if(k!=='lean'&&bad.length<4) bad.push([face.toFixed(2),upy.toFixed(2),JSON.stringify(a)]); if(t>=5) out.slow++; out.hits+=hits/300; }
  return JSON.stringify([out,bad]); })); await b.close();
