// Render a clean still directly from the WebGL scene and inspect collisions.
import {chromium} from 'playwright-core'
import fs from 'node:fs'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {packElevationFile} from '../shared/pack-elevation.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))

const read=p=>fs.readFileSync(p,'utf8'), b64=p=>fs.readFileSync(p).toString('base64')
const source=['base','terrain','library','buildings','axis','place','facades','landscape','navigation','light','views','input','atlas','../shared/gestures','walk','../shared/walk-controls','../shared/photos']
 .map(x=>read(x+'.part')).join('\n')
 .replace('__ELEV__',()=>packElevationFile('elevation.json'))
 .replace('__CROWNS__', JSON.stringify(Array.from({length:5},(_,i)=>'data:image/webp;base64,'+b64('../shared/crown'+i+'.webp'))))

const code=source+'\nwindow.modelStudy={camera,scene,renderer,walkwayHeight,freePoint,moveBy,starts,spawn,walk,updateDistanceBands,skyMap,buildingSolids,pondFoot,interior};'
const js=(await build({stdin:{contents:code,resolveDir:process.cwd()},bundle:true,format:'iife',write:false})).outputFiles[0].text
const page=read('template.html').replace('__PHOTOS__',()=>read('../shared/photos-ui.html')).replace('__WALK__',()=>read('../shared/walk-ui.html')).replace('__STYLE__',()=>read('../shared/style.css')+read('../shared/photos.css')+read('laoshan.css')).replaceAll('__ICON__',b64('../shared/icon.png')).replace('__LOGO__',b64('../shared/logo.png')).replace('__JS__',()=>js.replace(/<\/script/gi,'<\\/script')).replace('__SKY__',b64('../shared/sky.webp'))
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1920,height:1080},offline:true})
 p.on('pageerror',e=>console.log(e.message))
 await p.setContent(page)
 await p.waitForSelector('#loader',{state:'detached'})
 const report=await p.evaluate(()=>{
  const {walkwayHeight,freePoint,moveBy,starts,spawn,walk,buildingSolids,pondFoot,interior}=modelStudy
  const failures=[]
  for(let i=0;i<starts.length;i++){
   spawn(starts[i])
   const x=walk.x,z=walk.z
   if(!freePoint(x,z))failures.push([i,'blocked'])
   moveBy(walk,3.4*Math.sin(walk.bearing),-3.4*Math.cos(walk.bearing))
   if(Math.hypot(x-walk.x,z-walk.z)<3.2)failures.push([i,'bad start'])
  }
  const route={x:493,z:108}
  moveBy(route,-169,0)
  if(Math.abs(route.x-324)>.2||Math.abs(walkwayHeight(route.x,route.z)-14)>.1)failures.push(['steps',route])
  moveBy(route,-200,0)
  if(route.x<239||route.x>247)failures.push(['Mingde wall',route])
  const hong={x:45,z:250};moveBy(hong,0,-98)
  if(hong.z>175||Math.abs(hong.x-45)>.5)failures.push(['Hongyi passage',hong])
  const pool={x:394,z:300};moveBy(pool,0,108)
  if(interior(pool.x,pool.z,pondFoot)||freePoint(399,351)||pool.z<304)failures.push(['pond bank',pool])
  const enter={x:421,z:119};moveBy(enter,-40,0)
  if(enter.x<403||enter.x>404)failures.push(['entrance',enter])
  const edge={x:493,z:108};moveBy(edge,120,0)
  if(edge.x<501||edge.x>505)failures.push(['gate limit',edge])
  return {failures,solids:buildingSolids.length,starts:starts.length}
 })
 console.log(report);assert.deepEqual(report.failures,[])
 const art=await p.evaluate(()=>{
  const {renderer,scene,camera,updateDistanceBands}=modelStudy
  camera.position.set(583,46,125)
  camera.lookAt(372,14,119);camera.updateMatrixWorld();updateDistanceBands()
  renderer.render(scene,camera)
  const sheet=document.createElement('canvas');sheet.width=1920;sheet.height=1080
  const ctx=sheet.getContext('2d')
  ctx.drawImage(renderer.domElement,0,0,1920,1080)
  ctx.fillStyle='#102a387d';ctx.fillRect(0,1036,1920,44)
  ctx.fillStyle='#fff';ctx.font='18px Microsoft YaHei';ctx.fillText('青岛科技大学 · 崂山校区   /   非官方三维漫游',32,1065)
  ctx.textAlign='right';ctx.font='16px Arial, Microsoft YaHei';ctx.fillText('© OpenStreetMap 贡献者  ·  openstreetmap.org/copyright    /    地形：Mapzen / SRTM',1888,1065)
  return sheet.toDataURL('image/jpeg',.945).split(',')[1]
 })
 fs.mkdirSync('shots',{recursive:true});fs.writeFileSync('shots/East-Gate-render.jpg',Buffer.from(art,'base64'))
 console.log('Rendered scene still')
}finally{await b.close()}
