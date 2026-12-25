import assert from 'node:assert/strict'
import {pairMotion,flick,tapDragZoom} from './touch-motion.mjs'

const pair=()=>({
  start:{x:100,y:100,d:160},leftY:100,rightY:100,
  lastAngle:0,lastSpan:160,turn:0
})
const move=(g,y,d,angle)=>{
  const radians=angle*Math.PI/180,offset=Math.sin(radians)*d/2
  return pairMotion(g,{x:100,y,d,angle:radians},{y:y-offset},{y:y+offset})
}
const pinch=pair()
assert.equal(move(pinch,101,161,1),null)
assert.deepEqual(move(pinch,103,200,4),{rotation:0,zoom:.8})
const combo=move(pinch,104,220,18)
assert.ok(combo.rotation>0&&combo.zoom<.8)
const twist=pair()
assert.equal(move(twist,100,160,4.9),null)
assert.equal(move(twist,100,162,7).zoom,1)
const tilt=pair()
assert.equal(move(tilt,140,163,1).tilt,34)
assert.equal(move(tilt,80,158,-1).tilt,-14)
assert.ok(move(tilt,80,205,0).rebase)
const swipe=[{x:0,y:0,time:0},{x:15,y:0,time:55},{x:60,y:10,time:85}]
const drift=flick(swipe,100,390)
assert.ok(drift.dx>0&&drift.dy>0&&drift.duration>=200&&drift.duration<=320)
assert.ok(Math.hypot(drift.dx,drift.dy)<=390*.22)
assert.equal(flick(swipe,200,390),null)
assert.equal(flick(swipe.slice(0,2),55,390),null)

// Tap-drag-zoom: dead zone below 8px, axis lock once decided, origin restores scale.
const vZoom={quick:'pending'}
assert.equal(tapDragZoom(vZoom,0,7,844),null)
assert.equal(vZoom.quick,'pending')
const zoomedIn=tapDragZoom(vZoom,2,90,844)
assert.equal(vZoom.quick,'zoom')
assert.ok(zoomedIn<1)
assert.ok(tapDragZoom(vZoom,2,-90,844)>1)
assert.equal(tapDragZoom(vZoom,0,0,844),1)
const hDrag={quick:'pending'}
assert.equal(tapDragZoom(hDrag,14,4,844),null)
assert.equal(hDrag.quick,'drag')
assert.equal(tapDragZoom(hDrag,14,120,844),null)

console.log('PASS: pinch, rotation threshold, tilt, mixed gestures, tap-drag-zoom and flick decay')
