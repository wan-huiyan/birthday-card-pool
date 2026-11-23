import { chromium } from 'playwright'; // npm i -D playwright (or run from a folder where it is installed)
import fs from 'fs';
const [,,mode,out,fps='30',dpr='2'] = process.argv;   // mode: "keys" or "all"
fs.mkdirSync(out,{recursive:true});
const b = await chromium.launch(); const p = await b.newPage({viewport:{width:960,height:540}, deviceScaleFactor:+dpr});
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('requestfailed',r=>errs.push('fail '+r.url().slice(0,80)));
await p.goto('file://'+process.cwd()+'/intro.html?record'); await p.evaluate(()=>document.fonts.ready); await p.waitForTimeout(1500);
console.log('fonts', await p.evaluate(()=>[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family).join(',')));
const times = mode==='keys' ? [2.6,4.8,6.4,10.5,13.0,14.6,16.5,19.5,21.0,23.5,26.5,29.0,32.5,34.0,36.6,38.6] : Array.from({length:Math.round(41*+fps)},(_,i)=>i/ +fps);
let i=0; for (const t of times){ await p.evaluate(ms=>window.__seek(ms), t*1000); await p.screenshot({path:`${out}/f${String(i++).padStart(5,'0')}.png`}); }
console.log('frames',i,'errors',errs);
await b.close();
