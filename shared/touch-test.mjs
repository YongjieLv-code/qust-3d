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
 await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{}}}))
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
 const send=(type,points,timestamp)=>cd.send('Input.dispatchTouchEvent',{type,timestamp,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
 const waitFrame=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 const pose=()=>p.evaluate(()=>{
  document.querySelector('#shareView').click()
  return location.hash.slice(3).split(',').map(Number).slice(0,6)
 })
 await p.evaluate(()=>document.querySelector('#pins').click())
 const initial=await pose()
 // Keep the two taps 150 ms apart even on a busy software renderer.
 const time=Date.now()/1000-.25
 for(const t of [time,time+.15]){
  await send('touchStart',[[179,360]],t)
  await send('touchEnd',[],t+.045)
 }
 await p.waitForTimeout(800)
 const focused=await pose()
 assert.ok(focused[3]<initial[3],d+' double tap on building')
 await send('touchStart',[[95,365],[265,365]])
 // Keep moving past the adaptive quality sampling interval.
 for(let i=1;i<=18;i++){
  await send('touchMove',[[96,365+i*4],[267,366+i*4]])
  await p.waitForTimeout(60)
 }
 await waitFrame()
 const tilted=await pose()
 assert.equal(await width(),full,d+' sustained movement must keep resolution')
 assert.deepEqual(tilted.slice(0,5),focused.slice(0,5))
 assert.ok(tilted[5]>focused[5]+.2)
 await send('touchEnd',[[96,437]])
 await send('touchMove',[[99,438]])
 await waitFrame()
 assert.deepEqual(await pose(),tilted,'Lifting one finger must not move the view')
 await send('touchMove',[[145,438]])
 await waitFrame()
 assert.notDeepEqual(await pose(),tilted)
 await send('touchEnd',[])
 const beforePinch=await pose()
 await send('touchStart',[[60,465],[210,465]])
 await send('touchMove',[[35,475],[265,486]])
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(r)))
 const moving=await width()
 await send('touchEnd',[])
 await p.waitForTimeout(650)
 const restored=await width()
 const pinched=await pose()
 assert.equal(pinched[4],beforePinch[4],d+' pinch with a small twist must keep heading')
 assert.ok(pinched[3]<beforePinch[3])
 console.log(d,'resolution',full,moving,restored)
 assert.equal(full,restored)
 assert.equal(moving,full)
 const a=await dial()
 await drag([[80,400],[270,400]],[[100,350],[250,450]])
 const c=await dial();assert.notEqual(a,c)
 const toggle=p.locator('#orbitToggle')
 const mode=async active=>assert.equal(await toggle.getAttribute('aria-pressed'),String(active),d+' rotate button')
 const panOnly=(before,after)=>{
  assert.notDeepEqual(after.slice(0,3),before.slice(0,3),d+' must actually move')
  assert.deepEqual(after.slice(3),before.slice(3),d+' pan must keep radius, heading and pitch')
 }
 await toggle.tap();await mode(true)
 await drag([[90,426]],[[160,510]])
 const f=await dial();assert.notEqual(c,f)
 await toggle.tap();await mode(false)
 const afterRotation=await pose()
 await drag([[80,370]],[[130,398]])
 panOnly(afterRotation,await pose())
 assert.equal(await dial(),f)
 // Switch with the other thumb while the first finger is still on the scene.
 await toggle.tap();await mode(true)
 const box=await toggle.boundingBox()
 const button={id:1,x:box.x+box.width/2,y:box.y+box.height/2}
 await send('touchStart',[[90,430]])
 await send('touchMove',[[121,452]])
 await waitFrame()
 const held=await pose()
 await send('touchStart',[[121,452],[button.x,button.y]])
 await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[button]})
 await mode(false)
 await send('touchMove',[[177,415]])
 await send('touchEnd',[])
 await waitFrame()
 panOnly(held,await pose())
 // Returning from first person must start in pan mode.
 await toggle.tap();await mode(true)
 await p.tap('#walkMode')
 await p.tap('#leaveWalk')
 await waitFrame()
 await mode(false)
 const back=await pose()
 await drag([[100,434]],[[158,466]])
 panOnly(back,await pose())
 assert.equal(await width(),full,'Panning must not resize the canvas')
 assert.deepEqual(errors,[])
 console.log(d,a,c,f,'PASS')
 await p.close()
}
}finally{await b.close()}
