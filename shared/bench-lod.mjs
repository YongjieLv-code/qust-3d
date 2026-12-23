// Count the main WebGL pass only. Shadow maps and water reflections use other framebuffers.
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import campuses from './campuses.json' with {type:'json'}

const shots=process.env.LOD_SHOTS
if(shots)mkdirSync(shots,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 for(const [id,info] of Object.entries(campuses)){
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,
    hasTouch:true,isMobile:true,reducedMotion:'reduce',offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  await page.addInitScript(()=>{
    const gl=WebGL2RenderingContext.prototype
    let target=null
    for(const key of ['bindFramebuffer','clear','drawElementsInstanced','drawArraysInstanced','drawElements','drawArrays']){
      const original=gl[key]
      gl[key]=function(...args){
        if(key==='bindFramebuffer'){
          if(args[0]!==this.READ_FRAMEBUFFER)target=args[1]
        }else if(!target&&key==='clear'&&(args[0]&this.COLOR_BUFFER_BIT)){
          window.stats={calls:0,triangles:0,byShape:{}}
        }else if(!target&&window.stats&&args[0]===this.TRIANGLES){
          const size=args[key.includes('Elements')?1:2]/3
          const instanced=key.endsWith('Instanced')
          const n=size*(instanced?args.at(-1):1)
          const s=window.stats
          s.calls++;s.triangles+=n
          const bucket=instanced?size:'other'
          s.byShape[bucket]=(s.byShape[bucket]||0)+n
        }
        return original.apply(this,args)
      }
    }
  })
  await page.goto(pathToFileURL(id+'/'+info.page).href)
  await page.locator('#loader').waitFor({state:'detached',timeout:60000})
  await page.addStyleTag({content:'#toast,#labels,#walkHint{display:none!important}'})
  const record=async view=>{
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    const stats=await page.evaluate(()=>window.stats)
    assert.ok(stats?.triangles>1000)
    if(!process.env.LOD_DETAIL)delete stats.byShape
    console.log(id,view,JSON.stringify(stats))
    if(shots)await page.screenshot({path:shots+'/'+id+'-'+view+'.jpg',quality:93,scale:'css'})
  }
  await record('entry')
  await page.locator('#walkMode').tap()
  await page.locator('#walkHud').waitFor()
  await record('walk')
  await page.locator('#leaveWalk').tap()
  await page.evaluate(()=>document.querySelector('#list button:last-child').click())
  await page.waitForTimeout(2400)
  await record('overview')
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
