// node tools/look.mjs out.png WxH dpr "query" ...
import { createRequire } from 'module'; const require = createRequire('/'); const { chromium } = require('playwright');
const [,, out, size='1280x800', dpr='1', query=''] = process.argv; const [w,h]=size.split('x').map(Number);
const b = await chromium.launch({ args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport:{width:w,height:h}, deviceScaleFactor:+dpr });
p.on('console', m=>['error','warning'].includes(m.type())&&console.log(m.text().slice(0,1500))); p.on('pageerror',e=>console.log('ERR',e.stack?.slice(0,600)));
await p.goto('http://localhost:5199/look.html?'+query); await p.waitForFunction('window.ready',null,{timeout:100000}).catch(e=>console.log('timeout'));
console.log('ms',await p.evaluate('window.ms')); await p.screenshot({path:out}); await b.close();
