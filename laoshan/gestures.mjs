// Render a clean still directly from the WebGL scene and inspect collisions.
import {chromium} from 'playwright-core'
import fs from 'node:fs'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))

const read=p=>fs.readFileSync(p,'utf8'), b64=p=>fs.readFileSync(p).toString('base64')
const source=['base','terrain','library','buildings','axis','place','facades','landscape','navigation','light','views','input','atlas','../shared/gestures','walk','../shared/walk-controls','../shared/photos']
 .map(x=>read(x+'.part')).join('\n').replace('__CROWNS__', JSON.stringify(Array.from({length:5},(_,i)=>'data:image/webp;base64,'+b64('../shared/crown'+i+'.webp'))))

const code=source+'\nwindow.modelStudy={anchorAt,camera,scene,renderer,walkwayHeight,freePoint,moveBy,starts,spawn,walk,updateDistanceBands,skyMap,buildingSolids,pondFoot,interior};'
const js=(await build({stdin:{contents:code,resolveDir:process.cwd()},bundle:true,format:'iife',write:false})).outputFiles[0].text
const page=read('template.html').replace('__PHOTOS__',()=>read('../shared/photos-ui.html')).replace('__WALK__',()=>read('../shared/walk-ui.html')).replace('__STYLE__',()=>read('../shared/style.css')+read('../shared/photos.css')+read('laoshan.css')).replace('__LOGO__',b64('../shared/logo.png')).replace('__JS__',()=>js.replace(/<\/script/gi,'<\\/script')).replace('__SKY__',b64('../shared/sky.webp'))
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1200,height:800},hasTouch:true,offline:true})
 p.on('pageerror',e=>console.log(e.message))
 await p.setContent(page)
 await p.waitForSelector('#loader',{state:'detached'})
 const wait=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 const project=()=>p.evaluate(()=>{
  const v=window.selected.clone().project(modelStudy.camera)
  return [(1+v.x)*600,(1-v.y)*400]
 })
 await p.evaluate(()=>{window.selected=modelStudy.anchorAt(370,510)})
 await p.mouse.move(370,510);await p.mouse.wheel(0,-320);await p.waitForTimeout(1100);await wait()
 let [x,y]=await project()
 console.log('wheel',x,y);assert.ok(Math.hypot(x-370,y-510)<1)
 await p.mouse.down();await p.mouse.move(450,540,{steps:4});await p.mouse.up();await wait()
 ;[x,y]=await project()
 console.log('drag',x,y);assert.ok(Math.hypot(x-450,y-540)<1)
 const dial=()=>p.locator('#dial').evaluate(el=>el.style.transform)
 const start=await dial()
 await p.mouse.down({button:'right'});await p.mouse.move(500,570);await p.mouse.up({button:'right'});await wait()
 assert.notEqual(await dial(),start)
 await p.locator('#mapBtn').click()
 const spot=p.locator('[data-key="3"]')
 const pos=()=>spot.boundingBox()
 const a=await pos(),u=a.x+a.width/2,v=a.y+a.height/2
 await p.mouse.move(u,v);await p.mouse.down();await p.mouse.move(u+60,v+12,{steps:3});await p.mouse.up()
 const c=await pos();console.log('atlas drag',c.x-a.x,c.y-a.y)
 assert.ok(Math.abs(c.x-a.x-60)<1)
 await p.mouse.wheel(0,-320);await p.waitForTimeout(500)
 const d=await pos();console.log('atlas wheel',d.x+d.width/2-u-60,d.y+d.height/2-v-12)
 assert.ok(Math.abs(d.x+d.width/2-u-60)<1)
 await spot.click();assert.ok(await p.locator('#atlas').isHidden())
 await p.waitForTimeout(1900);await wait()
 const cd=await p.context().newCDPSession(p)
 const send=(type,points)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
 await p.evaluate(()=>{window.selected=modelStudy.anchorAt(405,460)})
 await send('touchStart',[[300,460],[510,460]])
 for(let i=1;i<=5;i++){
  await send('touchMove',[[300-6*i,460-6*i],[510+14*i,460+10*i]])
  await wait()
  const [px,py]=await project()
  const error=Math.hypot(px-405-4*i,py-460-2*i)
  console.log('pinch + twist error px',error)
  assert.ok(error<1)
 }
 await send('touchEnd',[])
 await wait()
 const [px,py]=await project()
 assert.ok(Math.hypot(px-425,py-470)<1)
 console.log('PASS')
}finally{await b.close()}
