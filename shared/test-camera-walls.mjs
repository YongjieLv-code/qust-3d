import assert from 'node:assert/strict'
import {createCameraWalls,orbitEye,flightView} from './camera-walls.mjs'

const flat=()=>1.7
const walls=createCameraWalls()
assert.equal(walls.ceiling,-Infinity)

// Courtyard building with a hollow interior: outer 40x40, hole 20x20, height 0..16.
walls.add([[-20,-20],[20,-20],[20,20],[-20,20]],0,16,[
  [[-10,-10],[10,-10],[10,10],[-10,10]]
])
assert.ok(walls.ceiling>16)

// Inside the hollow courtyard is clear; inside the wall wing hits at t=0.
assert.equal(walls.sweep({x:0,y:8,z:0},{x:0,y:8,z:0}),null)
const inWall=walls.sweep({x:15,y:8,z:0},{x:15,y:8,z:0})
assert.ok(inWall&&inWall.fraction===0&&inWall.top>16)

// Sweeping from outside into the east wall stops near x = 20 + pad (1.05).
const hit=walls.sweep({x:30,y:8,z:0},{x:10,y:8,z:0})
assert.ok(hit&&hit.fraction>0.4&&hit.fraction<0.5)
// Sweeping well above the roof clears cleanly.
assert.equal(walls.sweep({x:30,y:25,z:0},{x:-30,y:25,z:0}),null)

// Long jump exceeding 64 grid cells still detects obstacles via full solid scan.
const farHit=walls.sweep({x:-1000,y:8,z:-1000},{x:1000,y:8,z:1000})
assert.ok(farHit&&farHit.fraction>0&&farHit.fraction<1)

// Stacked solids: safeHeight lifts above the taller overlapping volume.
walls.box(60,0,10,10,Math.PI/4,0,10)
walls.box(60,0,6,6,0,8,22)
const lifted=walls.safeHeight({x:60,y:5,z:0})
assert.ok(lifted>23)

// constrain without previous lifts a pose whose eye starts inside a wall.
const fresh=[15,8,0,10,0,0]
assert.equal(walls.constrain(fresh,null,flat),true)
assert.ok(orbitEye(fresh,flat).y>17)

// constrain with previous stops outside the wall rather than teleporting over it.
const previous=[15,8,0,15,Math.PI/2,0] // eye at (30, 8, 0)
const blocked=[15,8,0,2,Math.PI/2,0]   // eye tries to move to (17, 8, 0) inside wall
assert.equal(walls.constrain(blocked,previous,flat),true)
const stoppedEye=orbitEye(blocked,flat)
assert.ok(stoppedEye.x>21&&stoppedEye.y<10,'camera must stop outside wall without jumping to roof')

// Clear movement returns false and leaves pose untouched.
const clearPrev=[0,8,40,10,0,0], clearNext=[0,8,38,10,0,0], copy=clearNext.slice()
assert.equal(walls.constrain(clearNext,clearPrev,flat),false)
assert.deepEqual(clearNext,copy)

// flightView climbs smoothly over the building between two low opposite viewpoints.
const flight={
  from:[0,4,35,10,0,.1],
  to:[0,4,-35,10,0,.1],
  rise:0
}
assert.deepEqual(flightView(flight,0,walls,flat),flight.from)
assert.deepEqual(flightView(flight,1,walls,flat),flight.to)
let peak=0
for(let i=1;i<40;i++){
  const eye=orbitEye(flightView(flight,i/40,walls,flat),flat)
  peak=Math.max(peak,eye.y)
}
assert.ok(peak>17,'flight route must lift above intermediate building')
console.log('PASS: camera walls, courtyard holes, safeHeight, orbit constrain and flight clearance')
