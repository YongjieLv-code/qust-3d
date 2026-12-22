import {chromium} from 'playwright-core'
import {pathToFileURL,fileURLToPath} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
for(const d of ['laoshan','gaomi','sifang']){
 const p=await b.newPage({viewport:{width:390,height:844},offline:true,deviceScaleFactor:2,hasTouch:true,isMobile:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(pathToFileURL(d+'/'+fs.readdirSync(d).find(x=>x.endsWith('.html')&&x!=='template.html')).href)
 await p.waitForSelector('#loader',{state:'detached'})
 const cd=await p.context().newCDPSession(p)
 const dial=()=>p.locator('#dial').evaluate(e=>e.style.transform)
 async function drag(start,end){
 for(const [type,points] of [['touchStart',start],['touchMove',end],['touchEnd',[]]])
 await cd.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 }
 const width=()=>p.locator('#world').evaluate(el=>el.width)
 const full=await width()
 const send=(type,points)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
 await send('touchStart',[[60,465],[210,465]])
 await send('touchMove',[[35,480],[265,480]])
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(r)))
 const moving=await width()
 await send('touchEnd',[])
 await p.waitForTimeout(650)
 const restored=await width()
 console.log(d,'resolution',full,moving,restored)
 assert.equal(full,restored)
 assert.ok(moving<=full)
 if(full>Math.floor(390*1.25))assert.equal(moving,Math.floor(390*1.25))
 const a=await dial()
 await drag([[80,400],[270,400]],[[100,350],[250,450]])
 const c=await dial();assert.notEqual(a,c)
 const toggle=p.locator('#orbitToggle')
 await toggle.tap();await p.waitForTimeout(450);console.log(await toggle.getAttribute('aria-pressed'))
 await drag([[90,426]],[[160,510]])
 const f=await dial();assert.notEqual(c,f)
 await toggle.tap();await p.waitForTimeout(450);console.log(await toggle.getAttribute('aria-pressed'))
 await drag([[80,370]],[[130,370]])
 assert.equal(await dial(),f)
 assert.deepEqual(errors,[])
 console.log(d,a,c,f,'PASS')
 await p.close()
}
}finally{await b.close()}
