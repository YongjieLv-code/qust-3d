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
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 await p.goto(pathToFileURL(d+'/'+fs.readdirSync(d).find(x=>x.endsWith('.html')&&x!=='template.html')).href)
 await p.waitForSelector('#loader',{state:'detached'})
 await p.tap('#walkMode')
 const cd=await p.context().newCDPSession(p)
 const send=(type,...touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints})
 const stick=p.locator('#stick'), rect=await stick.boundingBox()
 const left={id:1,x:rect.x+rect.width/2,y:rect.y+rect.height/2}
 const right={id:2,x:206,y:390}
 const direction=()=>p.textContent('#direction')
 const position=async()=>{
  await p.tap('#walkMap')
  const xy=await p.locator('#site>g:last-child').getAttribute('transform')
  await p.tap('#atlasClose')
  return xy.match(/-?[\d.]+/g).slice(0,2).map(Number)
 }
 const origin=await position()
 // Right thumb can start looking first. A second thumb on empty space owns the floating stick.
 const floating={id:3,x:148,y:548}
 await send('touchStart',right)
 await send('touchStart',right,floating)
 const base=await stick.boundingBox()
 assert.ok(Math.abs(base.x+base.width/2-floating.x)<1&&Math.abs(base.y+base.height/2-floating.y)<1)
 await send('touchMove',{...right,x:right.x+20},{...floating,y:floating.y-70})
 await p.waitForTimeout(100)
 assert.ok(await stick.evaluate(el=>el.classList.contains('running')))
 await send('touchCancel')
 await p.waitForTimeout(150)
 assert.equal(await stick.evaluate(el=>el.style.transform),'')
 assert.deepEqual(await stick.boundingBox(),rect)
 await p.keyboard.press('r')
 await p.waitForTimeout(300)
 await send('touchStart',left)
 await send('touchMove',{...left,x:left.x+2})
 await p.waitForTimeout(260)
 await send('touchEnd')
 assert.deepEqual(await position(),origin)
 const a=await direction()
 const step={...left,y:left.y-34}
 const bufferSize=()=>p.locator('#world').evaluate(el=>[el.width,el.height])
 const before=await bufferSize()
 await send('touchStart',step)
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 assert.deepEqual(await bufferSize(),before,'Touching the joystick must not resize the canvas')
 await send('touchStart',step,right)
 for(let j=1;j<=5;j++)await send('touchMove',step,{...right,x:right.x+j*19})
 await p.waitForTimeout(480)
 assert.notEqual(await direction(),a)
 const turned=await direction()
 await send('touchEnd',{...right,x:301})
 await p.waitForTimeout(300)
 assert(await stick.evaluate(el=>el.classList.contains('steering')))
 await send('touchStart',step,right)
 await send('touchMove',step,{...right,x:146})
 await p.waitForTimeout(400)
 assert.notEqual(await direction(),turned)
 const run={...left,y:left.y-75}
 await send('touchMove',run,{...right,x:146})
 await p.waitForTimeout(200);assert(await stick.evaluate(el=>el.classList.contains('running')))
 await send('touchMove',step,{...right,x:146})
 await p.waitForTimeout(200);assert(!await stick.evaluate(el=>el.classList.contains('running')))
 await send('touchEnd')
 await p.waitForTimeout(650)
 assert.equal(await p.locator('#knob').evaluate(el=>el.style.transform),'')
 const end=await position()
 assert(Math.hypot(end[0]-origin[0],end[1]-origin[1])>.1)
 await p.tap('#leaveWalk')
 assert.deepEqual(errors,[])
 console.log(d,'PASS',origin,end,a,await direction())
 await p.close()
}
}finally{await b.close()}
