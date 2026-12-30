import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {campusSource,offlinePage} from './campus-page.mjs'
import campuses from './campuses.json' with {type:'json'}

// Expose the scene only in this in-memory build, never in public bundles.
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  for(const [id,info] of Object.entries(campuses)){
    const page=await browser.newPage({viewport:{width:720,height:480},offline:true,hasTouch:true,reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
    page.on('console',m=>{if(/Shader Error|INVALID_OPERATION/.test(m.text()))errors.push(m.text().slice(0,300))})
    const assets=id==='gaomi'?fs.readFileSync(path.join(id,info.page),'utf8').split('<!--gaomi-offline-->')[1].split('<!--/gaomi-offline-->')[0]:''
    const contents=campusSource(id).replace('const updateNearby=nearScene({','const stations=[];const updateNearby=nearScene({')
      .replace('freePoint,obstacle,starts','freePoint,obstacle:(...a)=>{stations.push(a);obstacle(...a)},starts')+
      '\nwindow.details={stations,freePoint,scene,ground,plantedTrees,updateNearby,renderQuality,camera,climate,starts,walkwayHeight,updateDistanceBands};'
    const result=await build({stdin:{contents,resolveDir:path.resolve(id)},bundle:true,format:'iife',write:false})
    await page.setContent(offlinePage(id,result.outputFiles[0].text,assets))
    await page.waitForSelector('#loader',{state:'detached',timeout:60000})
    const landmark=await page.evaluate(id=>{
      const {scene,updateDistanceBands,walkwayHeight,freePoint}=window.details
      const [name,x,y,z]={gaomi:['gaomi-library',-3,6,15],laoshan:['laoshan-library',413,11,119],sifang:['sifang-hall',-290,6,136]}[id]
      const batches=[]
      scene.traverse(o=>{if(o.name===name)batches.push(o)})
      updateDistanceBands({x,y,z})
      const visible=batches.every(o=>o.visible&&o.count&&o.instanceMatrix.array.every(Number.isFinite))
      updateDistanceBands({x:1200,y:600,z:1200})
      const culled=batches.every(o=>!o.visible)
      const steps=[]
      if(id==='sifang'){
        const at=d=>[-290.5+Math.sin(-.4408)*d,128.2+Math.cos(-.4408)*d]
        for(let i=0;i<5;i++)steps.push(walkwayHeight(...at(4.22+i*.44)))
        if(freePoint(...at(2)))throw Error('Hall entrance collision missing')
      }
      return {count:batches.length,visible,culled,steps}
    },id)
    assert.ok(landmark.count>=3&&landmark.visible&&landmark.culled,id+' landmark geometry / distance culling')
    for(let i=1;i<landmark.steps.length;i++)assert.ok(Math.abs(landmark.steps[i-1]-landmark.steps[i]-.18)<.001)
    console.log(id,'landmark detail batches',landmark.count)
    const report=await page.evaluate(()=>{
      const {stations,freePoint,scene,ground,plantedTrees,updateNearby,renderQuality,camera,climate,starts}=window.details
      const initial=camera.position.clone()
      const count=name=>scene.getObjectByName(name)?.count||0
      const peaks={}
      for(const mode of ['low','standard','high','ultra']){
        renderQuality.choose(mode)
        const totals={}
        for(const [x,z] of starts){
          const nearest=plantedTrees.reduce((a,b)=>Math.hypot(b.x-x,b.z-z)<Math.hypot(a.x-x,a.z-z)?b:a)
          camera.position.set(nearest.x+1,nearest.y+1.7,nearest.z)
          updateNearby()
          for(const name of ['near-leaves','near-grass','near-branches','kerbs-and-seats','inspection-covers']){
            totals[name]=Math.max(totals[name]||0,count(name))
          }
        }
        peaks[mode]=totals
      }
      climate.uniforms.wxSeason.value=3
      updateNearby()
      const winterGrass=count('near-grass')
      camera.position.set(0,650,0)
      updateNearby()
      const aerial=count('near-leaves')+count('near-grass')+count('near-branches')
      camera.position.copy(initial)
      return {pbr:ground.material.isMeshStandardMaterial,peaks,aerial,winterGrass,
        benches:stations.filter(a=>a[2]>1).length,bins:stations.filter(a=>a[2]<1).length,
        blocked:stations.every(([x,z])=>!freePoint(x,z))}
    })
    console.log(id,JSON.stringify(report))
    assert.ok(report.pbr&&report.blocked&&report.benches&&report.bins)
    assert.ok(Object.values(report.peaks.ultra).every(n=>n>0))
    assert.ok(report.peaks.low['near-leaves']<=report.peaks.ultra['near-leaves'])
    assert.equal(report.aerial+report.winterGrass,0)
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
