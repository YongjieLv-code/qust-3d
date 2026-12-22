// Pure geometry check. No browser, network, image decoding or GPU required.
import fs from 'node:fs'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const read=f=>fs.readFileSync(f,'utf8')
const test=read('walk-inspect.mjs')
let src=read('campus.js')
const section=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)))
src=section('import * as T','const world=')+
`const small=${process.argv.includes("--small")}, software=false, renderer={shadowMap:{},capabilities:{getMaxAnisotropy:()=>4}},world=null
const stub=()=>{},ctx=new Proxy({canvas:{},createRadialGradient:()=>({addColorStop:stub})},{get:(o,k)=>o[k]||stub})
const document={createElement:()=>({getContext:()=>ctx}),getElementById:()=>({style:{},classList:{remove:stub}}),body:{classList:{remove:stub}}}
T.TextureLoader.prototype.load=()=>new T.Texture()
const matchMedia=()=>({matches:false})
`+
section('const scene=new','let renderer')+section('renderer.shadowMap.enabled','const looks=')+
section('const stops=[','let focusSpot=')+
section('const mapSpots=[]','const mapLabels=')+
section('const starts=[','const body=document.body')+
section('const stickPad=', 'function walkPointerDown')+
section('function spawn(info','function setMode')+
section('function segmentDistance','// A short surface-dependent')+
section('const walkers=[]','const crowd=')+
`let lastPose=[]
function moveToSpot(o){spawn(starts[o.n],o)}
const qa={walkers,starts,walk,moveBy,spawn,freePoint,walkwayHeight,mapSpots,moveToSpot,setMode:stub}
const run=()=>{`+test.split('const reports=await p.evaluate(()=>{')[1].split('return reports')[0]+
`return reports}
const result=run()
if(!interior(kongzi.x,kongzi.z,geo(3939))||interior(kongzi.x,kongzi.z,geo(3948)))
 throw Error('Confucius statue must be in the M1 courtyard, outside the building')
if(freePoint(kongzi.x,kongzi.z))throw Error('Missing statue collision')
for(const [v,height] of [[5,0],[4.4,.16],[4,.32],[3.7,.48],[1.3,.48]]){
 const [x,z]=m1.point(0,v)
 if(!freePoint(x,z)||Math.abs(walkwayHeight(x,z)-height)>.001)throw Error('M1 step at '+v)
}
for(const [u,v] of [[0,m1.door],[-5.1,2.96],[5.1,2.96]]){
 if(freePoint(...m1.point(u,v)))throw Error('M1 missing collision at '+[u,v])
}
const portalPoint=mapSpots.find(o=>o.id===3948)
if(stops[portalPoint.n][1]!=='M1 · MAIN ENTRANCE'||starts.length!==stops.length)throw Error('M1 tour mapping')
if(dormDoors.size!==12)throw Error("Expected 12 dormitories")
for(const [id,{main,secondary}] of dormDoors){
 const spot=mapSpots.find(o=>o.id===id)
 const [cx,cz,width,depth,a]=rectInfo(geo(id))
 const normalDistance=o=>(o.x-cx)*sin(a)+(o.z-cz)*cos(a)
 const along=o=>(o.x-cx)*cos(a)-(o.z-cz)*sin(a)
 const expectedSide=[4062,4063].includes(id)?-1:1
 const expectedEnd=[4063,4064].includes(id)?1:-1
 if(![main,secondary].every(o=>Math.abs(expectedSide*normalDistance(o)-depth/2-1.64)<.001&&
    Math.abs(cos(o.a-a)-expectedSide)<.001&&Math.abs(width/2-Math.abs(along(o))-Math.max(2.5,width/(2*Math.round(width/(id>4000?5.32:4.53)))))<.001)||
    along(main)*expectedEnd<=0||along(secondary)*expectedEnd>=0)
   throw Error(spot.name+' wrong facade, end or door role')
 if(id>=4062&&id<=4065){
  const peer=mapSpots.find(o=>o.id===({4062:4064,4063:4065,4064:4062,4065:4063})[id])
  if((peer.x-cx)*sin(main.a)+(peer.z-cz)*cos(main.a)<depth)throw Error('Not facing '+peer.name)
 }
 moveToSpot(spot)
 const dx=main.x-walk.x,dz=main.z-walk.z,L=Math.hypot(dx,dz)
 const q={x:walk.x,z:walk.z}
 moveBy(q,dx,dz)
 const gap=Math.hypot(main.x-q.x,main.z-q.z)
 const facing=(dx*sin(walk.bearing)-dz*cos(walk.bearing))/L
 const secondaryApproach=freePoint(secondary.x+sin(secondary.a)*1.82,secondary.z+cos(secondary.a)*1.82)
 console.log(spot.name,main.offset.toFixed(1),L.toFixed(1),gap.toFixed(2),facing.toFixed(3),secondaryApproach)
 if(gap>1.2||facing<.998||Math.abs(main.offset)<spot.w*.18||!secondaryApproach||freePoint(secondary.x,secondary.z))result.push(['bad',id,'doors'])
}
let count=0,instCount=0
scene.traverse(o=>{ if(o.isMesh){
 count++
 if(o.isInstancedMesh){instCount+=o.count;if(!o.instanceMatrix.array.every(Number.isFinite))throw Error('Invalid instance coordinates')}
 if(!o.geometry.attributes.position.array.every(Number.isFinite))throw Error('Invalid geometry')
}})
console.log({count,instCount,spots:mapSpots.length,actors:walkers.length})
return result`
src=src.replace('return result','globalThis.checkReports=result')
const res=await build({stdin:{contents:src,resolveDir:process.cwd()},format:'iife',bundle:true,platform:'node',write:false})
new Function(res.outputFiles[0].text)()
console.log(globalThis.checkReports)
assert.equal(globalThis.checkReports.filter(r=>r[0]==='bad').length,0)



