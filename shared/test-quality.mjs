import assert from 'node:assert/strict'
import {createRenderQuality} from './render-quality.mjs'

const normal=createRenderQuality({small:false,software:false})
const lite=createRenderQuality({small:true,software:false})
const cpu=createRenderQuality({small:true,software:true})
assert.deepEqual([normal.shadowSize,lite.shadowSize,cpu.shadowSize],[4096,2048,1024])
for(const [profile,dpr,limit] of [[normal,1.85,3400000],[lite,1.5,2200000],[cpu,.55,2200000]]){
  assert.equal(profile.ratio(390,844,3,false),dpr)
  assert.equal(profile.ratio(390,844,3,true),Math.min(dpr,1.25))
  const scale=profile.ratio(3840,2160,2,false)
  assert.ok(Math.floor(3840*scale)*Math.floor(2160*scale)<=limit)
  assert.ok(!profile.animationDue(10000,false,false))
  assert.ok(profile.animationDue(100,true,false))
  assert.ok(profile.animationDue(100,false,true))
}

let now=0
const run=(profile,n,ms,moving=true)=>{
  let changes=0
  for(let i=0;i<n;i++)if(profile.sample(now+=ms,moving))changes++
  return changes
}
const scale=()=>lite.ratio(390,844,1,false)
assert.equal(run(lite,26,40),1)
assert.equal(scale(),.91)
assert.equal(run(lite,300,16,false),0)
assert.equal(run(lite,100,1000),0)
lite.resetSamples()
assert.equal(run(lite,126,16),0)
assert.equal(run(lite,65,16),1)
assert.ok(Math.abs(scale()-.955)<1e-6)
run(lite,300,50)
assert.equal(scale(),.73)
run(lite,1500,16)
assert.equal(scale(),1)
assert.equal(run(cpu,200,60),0)
console.log('PASS: pixel budgets, motion cap, frame sampling, hysteresis, pause and software rendering')
