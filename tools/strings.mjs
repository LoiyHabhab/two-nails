// Wind a spread of par answers (longest included) in the real game, then audit every pull.
// node tools/strings.mjs samples.json from step
import fs from 'fs'; import { createRequire } from 'module'; const require = createRequire('/'); const { chromium } = require('playwright');
const [,,file,from='0',step='1']=process.argv, samples=JSON.parse(fs.readFileSync(file));
const b = await chromium.launch({ args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] }); const p = await b.newPage({viewport:{width:300,height:300}}); p.on('pageerror',e=>console.log(e.message));
await p.addInitScript(()=>{window.__manual=true;window.__skipIntro=1;document.addEventListener('DOMContentLoaded',()=>{document.documentElement.dataset.tier='low'})}); await p.goto('http://localhost:5199/'); await p.waitForFunction('window.__tn',null,{timeout:60000});
console.log(await p.evaluate(async([samples,from,step])=>{ const g=__tn.game, {LEVELS}=await import('/src/game/levels.js'), {Hanging,afterPull}=await import('/src/game/sim.js'), {taut}=await import('/src/core/taut.js'), {WRAP}=await import('/src/scene/ropepath.js'), {pull}=await import('/src/core/word.js'); const out=[];
  g.audio.muted=true; for(let li=from;li<LEVELS.length;li+=step){ if(LEVELS[li].start) continue; const l=LEVELS[li]; let wound=0,stuck=[],floor=0,wrong=0,pulls=0,low=0; const ws=[...new Set(samples[l.rule])];
    for(const w of ws){ g.start(l); for(const c of w){ let done=false; g.autoWind(c,()=>{done=true}); for(let i=0;i<400&&g.auto;i++) g.update(1/20); if(!done) break; } if(g.word===w) wound++; else stuck.push(w+'→'+g.word);
      const h0=new Hanging(w,l.nails); for(let i=0;i<60;i++)h0.step(1/60); const [S,E]=h0.eyes(), path=taut(w,S,E,l.nails,WRAP); if(path.length>l.string) stuck.push('LONG '+w);
      for(const t of l.tests){ const left=pull(w,t.gone); pulls++; if((left==='')!==t.fall) wrong++; if(t.fall) continue; const h=afterPull(w,t.gone,h0,path).hang; let m=0; for(let i=0;i<120;i++){h.step(1/60); m=Math.min(m,h.y-2.8*Math.abs(Math.cos(h.th))-3.5*Math.abs(Math.sin(h.th)));} low=Math.min(low,m); if(!(m>-14.2)) floor++; } }
    out.push(`${l.index+1} string ${l.string.toFixed(1)}: wound ${wound}/${ws.length}, pulls ${pulls}, wrong ${wrong}, on floor ${floor}, lowest ${low.toFixed(1)} of -14.2${stuck.length?' STUCK '+stuck.slice(0,2):''}`); }
  return out.join('\n'); },[samples,+from,+step])); await b.close();
