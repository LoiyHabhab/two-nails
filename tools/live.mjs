// Real-time smoke test with the keyboard, no manual stepping.
import { createRequire } from 'module'; const require = createRequire('/'); const { chromium } = require('playwright');
const b = await chromium.launch({ args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] }); const p = await b.newPage({viewport:{width:480,height:360},reducedMotion:'reduce'});
let errs=0; p.on('pageerror',e=>{errs++;console.log(e.message)}); p.on('request',r=>{ if(/^https?:/.test(r.url())) console.log('NETWORK',r.url()); });
await p.addInitScript(()=>{try{localStorage.setItem('two-nails.learned','1')}catch{}}); await p.goto(process.argv[2]); await p.waitForFunction('window.__tn',null,{timeout:60000}); 
await p.waitForFunction(()=>!document.getElementById('load'),null,{timeout:30000}); await p.click('#goTrap'); await p.focus('#view');
// level 1 starts partly wound: one turn is left
for(const [k,w] of [['Shift+B','abAB']]){ await p.keyboard.press(k); await p.waitForFunction(w=>__tn.game.word===w&&!__tn.game.auto,w,{timeout:30000}); }
await p.keyboard.press('Enter'); await p.waitForFunction("__tn.game.mode==='won'",null,{timeout:60000});
console.log('won, errors',errs,'scale',await p.evaluate('__tn.stage.scale'),'calm',await p.evaluate('__tn.game.calm')); console.log(await p.evaluate(()=>{const f=__frames.slice(-20).sort((a,b)=>a-b);return 'recent median frame ms '+f[10].toFixed(0)+', dof '+!!__tn.stage.post.dof}));await b.close();
