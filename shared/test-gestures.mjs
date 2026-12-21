import {chromium} from 'playwright-core'
import {pathToFileURL,fileURLToPath} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 for(const d of ['laoshan','gaomi','sifang']){
 const p=await b.newPage({viewport:{width:1200,height:800},offline:true,hasTouch:true})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 await p.goto(pathToFileURL(d+'/'+fs.readdirSync(d).find(x=>x!=='template.html'&&x.endsWith('.html'))).href)
 await p.waitForSelector('#loader',{state:'detached',timeout:40000})
 const wait=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 const dial=()=>p.locator('#dial').evaluate(e=>e.style.transform)
 const heading=await dial()
 const scene=()=>p.locator('h1').innerText()
 const title=await scene()
 const pixels=()=>p.locator('#world').screenshot()
 const before=await pixels()
 await p.mouse.move(345,450);await p.mouse.down();await p.mouse.move(422,480,{steps:3});await p.mouse.up();await wait()
 assert.equal(await dial(),heading);assert.equal(await scene(),title)
 const moved=await pixels();assert(!before.equals(moved))
 await p.mouse.wheel(0,-310);await p.waitForTimeout(750);await wait()
 assert(!moved.equals(await pixels()))
 await p.mouse.down({button:'right'});await p.mouse.move(510,485);await p.mouse.up({button:'right'});await wait()
 assert.notEqual(await dial(),heading)
 console.log(d,'drag zoom rotate OK')
 await p.locator('#mapBtn').click()
 const target=p.locator('.sitePoint').first()
 const box=()=>target.boundingBox()
 const a=await box(),x=a.x+a.width/2,y=a.y+a.height/2
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x-34,y+12,{steps:3});await p.mouse.up()
 const c=await box();assert.ok(c&&Math.abs(c.x-a.x+34)<1)
 await p.mouse.wheel(0,-280);await wait()
 const z=await box();assert(z.width>c.width&&Math.abs(z.x+z.width/2-x+34)<1.5)
 await target.click();assert.ok(await p.locator('#atlas').isHidden())
 assert.deepEqual(errors,[])
 console.log(d,'map drag zoom click OK')
 await p.close()
 }
}finally{await b.close()}

