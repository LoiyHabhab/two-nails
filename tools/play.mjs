// Deterministic play-through: node tools/play.mjs outdir WxH dpr touch(0/1) tier script...
// script items: word=<letters by real drags> | shot=<name> | t=<seconds> | hook
import { createRequire } from 'module'; const require = createRequire('/'); const { chromium } = require('playwright');
const [,, dir, size, dpr, touch, tier, ...script] = process.argv; const [w,h] = size.split('x').map(Number);
const b = await chromium.launch({ args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport:{width:w,height:h}, deviceScaleFactor:+dpr, hasTouch: touch==='1', isMobile: touch==='1' }); const p = await c.newPage();
p.on('console', m=>['error','warning'].includes(m.type())&&!/GPU stall/.test(m.text())&&console.log(m.text().slice(0,1800))); p.on('pageerror',e=>console.log('ERR',e.stack?.slice(0,700)));
await p.addInitScript(t=>{window.__manual=true; const d=t.split(':'); if(d[1]) try{localStorage.setItem('two-nails.design',d[1])}catch{}; if(d[2]!=='intro') window.__skipIntro=1; t=d[0]; document.addEventListener('DOMContentLoaded',()=>{}); Object.defineProperty(window,'__t',{value:t}); const o=new MutationObserver(()=>{if(document.documentElement){document.documentElement.dataset.tier=t;o.disconnect()}});o.observe(document,{childList:true})}, tier);
await p.goto(process.env.URL||'http://localhost:5199/'); await p.waitForFunction('window.__tn',null,{timeout:60000}); await p.waitForTimeout(1100);
const cdp = await c.newCDPSession(p);
const pt = async (type,x,y)=> touch==='1' ? cdp.send('Input.dispatchTouchEvent',{type:{down:'touchStart',move:'touchMove',up:'touchEnd'}[type],touchPoints:type==='up'?[]:[{x,y}]}) : type==='down'?(await p.mouse.move(x,y),await p.mouse.down()):type==='move'?p.mouse.move(x,y):p.mouse.up();
const scr = (q)=>p.evaluate(q=>__tn.stage.toScreen(q.x,q.y,.9),q); const step=(s)=>p.evaluate(s=>__tn.step(s),s);
let NX={a:-1.9,b:1.9};
async function dragVia(pts, keep){ const st=await p.evaluate(()=>({end:__tn.game.end})); let a=await scr(st.end); await pt('down',a.x,a.y); let cur=st.end;
  for(const q of pts){ for(let i=1;i<=6;i++){ const m={x:cur.x+(q.x-cur.x)*i/6,y:cur.y+(q.y-cur.y)*i/6}, s=await scr(m); await pt('move',s.x,s.y);} await step(.05); cur=q; }
  if(!keep) await pt('up',0,0); await step(.02); }
const around=(l)=>{const q=NX[l.toLowerCase()],n=q.x,Y=q.y,LO=Math.min(...Object.values(NX).map(v=>v.y))-1.25,s=l===l.toLowerCase()?1:-1; const o=[{x:n-s*.95,y:LO}]; for(let i=0;i<=6;i++){const t=Math.PI*(1-i/6);o.push({x:n+s*Math.cos(t)*.95,y:Y+Math.sin(t)*.95})} o.push({x:n+s*.95,y:LO}); return o};
for(const it of script){ const [k,v]=it.split('='); NX=Object.fromEntries(await p.evaluate(()=>__tn.game.nails.map(n=>[n.id,{x:n.x,y:n.y}])));
  if(k==='word') for(const l of v) await dragVia(around(l)); if(k==='hold') await dragVia(around(v).slice(0,5),true);
  if(k==='hook') await dragVia([{x:2.6,y:4.2},{x:2.6,y:3.05}]); if(k==='t') await step(+v); if(k==='pull') await p.evaluate(v=>document.querySelectorAll('#pulls button')[+v].click(),v); if(k==='level') { await p.evaluate(v=>{document.getElementById('levels').click();document.querySelector(`#menu [data-i="${v-1}"]`).click()},+v); await p.waitForTimeout(350); await step(1.2); } if(k==='go') await p.evaluate(v=>__go(v),v); if(k==='tapnail') { const q=await p.evaluate(i=>{const n=__tn.game.nails[i];return __tn.stage.toScreen(n.x,n.y,1.45)},+v); await pt('down',q.x,q.y); await pt('up',q.x,q.y); await p.waitForTimeout(60); } if(k==='click') await p.evaluate(v=>document.getElementById(v).click(),v);
  if(k==='bend') console.log('strand sag', JSON.stringify(await p.evaluate(()=>{const g=__tn.game,f=(q)=>{const a=q.p,n=q.m*3-3,L=Math.hypot(a[n]-a[0],a[n+1]-a[1]);let d=0;const A=9,B=n-9,l=Math.hypot(a[B]-a[A],a[B+1]-a[A+1]);for(let i=A;i<B;i+=3)d=Math.max(d,Math.abs((a[B]-a[A])*(a[i+1]-a[A+1])-(a[B+1]-a[A+1])*(a[i]-a[A]))/l);return +(d/l*100).toFixed(1)+'% of its length'};return {left:f(g.pieces[0]),pullLeft:+g.sim.tl.toFixed(0),right:f(g.pieces.at(-1)),pullRight:+g.sim.tr.toFixed(0)}})));
  if(k==='log') console.log(JSON.stringify(await p.evaluate(()=>({w:__tn.game.word,m:__tn.game.mode,say:document.getElementById('say').textContent,scroll:[scrollX,scrollY,visualViewport.scale],pic:__tn.stage.picture.position.toArray().map(v=>+v.toFixed(2)),tests:[...document.querySelectorAll('#tests li')].map(l=>l.className),free:__tn.game.loose?.free}))));
  if(k==='strip'){ const [n,dt,pre]=v.split(','); for(let i=0;i<+n;i++){ await step(+dt); await p.evaluate(()=>{__tn.stage.render();__tn.stage.renderer.getContext().finish()}); await p.screenshot({path:`${dir}/${pre}${String(i).padStart(2,'0')}.png`,timeout:60000}); } }
  if(k==='shot'){ await p.evaluate(()=>{__tn.stage.render();__tn.stage.renderer.getContext().finish()}); await p.screenshot({path:`${dir}/${v}.png`,timeout:60000}); } }
await b.close();
