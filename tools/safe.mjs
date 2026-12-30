// Safe Hands audit: many runs, every order of pulls, right and wrong, in the real game, every frame watched.
// node tools/safe.mjs firstSeed runs
import { createRequire } from 'module'; const require = createRequire('/'); const { chromium } = require('playwright');
const [,,from='1',runs='6']=process.argv; const b = await chromium.launch({ args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] }); const p = await b.newPage({viewport:{width:300,height:300}}); p.on('pageerror',e=>console.log('PAGE',e.stack.slice(0,500)));
await p.addInitScript(()=>{window.__manual=true;window.__skipIntro=1;const o=new MutationObserver(()=>{if(document.documentElement){document.documentElement.dataset.tier='low';o.disconnect()}});o.observe(document,{childList:true})}); await p.goto('http://localhost:5199/'); await p.waitForFunction('window.__tn',null,{timeout:60000});
console.log(await p.evaluate(async([from,runs])=>{ const g=__tn.game,{makeRun}=await import('/src/game/safe.js'),{pull}=await import('/src/core/word.js'),{resample}=await import('/src/game/sim.js'); g.audio.muted=true;
  const T={pictures:0,orders:0,pulls:0,again:0,wrong:0,bad:0,floor1:0,floor2:0,stuck:0,restart:0,jump:0,low:0,moving:0,stretch:0}, worst={}; const note=(k,v,w)=>{T[k]++; if(!(worst[k]?.[0]>=v)) worst[k]=[+v.toFixed(2),w]};
  const ui=__tn.ui, end=ui.safeEnd; let ended=null; ui.safeEnd=(ok)=>{ended=ok}; ui.pips=()=>{}; ui.safeLevel=()=>{}; ui.safePulled=()=>{}; ui.pulled=()=>{};
  const orders=(ids,k)=>k?[...ids].flatMap(c=>orders([...ids].filter(x=>x!==c).join(''),k-1).map(r=>c+r)):[''];
  for(let s=from;s<from+runs;s++) for(const l of makeRun(s,s%4===0)){ T.pictures++; for(const ord of orders(l.ids,l.take)){ T.orders++; ended=null; g.start(l); let same=0,left=l.word,k=0,prev=null,out='',jit=0; const tag=l.word+' -'+ord;
    for(let i=0;i<2600&&ended===null;i++){ if(g.pullNail&&k<ord.length&&i>20){ if(g.sim&&!g.fallBody&&k){const v=Math.hypot(g.sim.vx,g.sim.vy); if(v>1.5) note('moving',v,tag)} out+=ord[k]; T.pulls++; if(k)T.again++; left=pull(left,ord[k++]); g.pullNail(out.at(-1)); }
      const dt=1/60*(.6+.9*((i*7919%97)/97)); const was=g.gone; g.update(dt); await 0;await 0;await 0;await 0;await 0;
      const c=g.last, now=resample(c.points,c.count,160); if(prev){ let far=0; for(let a=0;a<480;a+=3){ if(!isFinite(now[a]+now[a+1]+now[a+2])){T.bad++;i=9e9;break} let d=1e9; for(let q=0;q<480;q+=3){const e=(now[a]-prev[q])**2+(now[a+1]-prev[q+1])**2; if(e<d)d=e} far=Math.max(far,Math.sqrt(d)); } if(far>95*dt+.6) note(was!==g.gone||g.since<.03?'restart':'jump',far,tag+' @'+i); } prev=now;
      if(g.sim&&!g.fallBody&&g.gone){ const y=g.sim.y-2.8*Math.abs(Math.cos(g.sim.th))-3.5*Math.abs(Math.sin(g.sim.th)); if(y<-13.9) note(k>1?'floor2':'floor1',-y,tag); if(y<(worst.y??0)) worst.y=y; for(const q of g.pieces??[]) if(q.stretch>1.15) {note('stretch',q.stretch,tag);break} }
      same=g.gone===out&&out?same+1:0; if(same>25&&(left==='')!==!!g.fallBody) {T.wrong++; worst.wrong=[tag,left,!!g.fallBody,g.gone]; break} if(left===''&&g.fallBody) k=9; }
    if(ended===null) {T.stuck++; worst.stuck=tag} else if(ended!==(pull(l.word,ord)!==''&&true)) {T.wrong++; worst.wrong=tag} } }
  return JSON.stringify({T,worst}); },[+from,+runs])); await b.close();
