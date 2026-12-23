import assert from 'node:assert/strict'
import * as T from 'three'
import {createInstanceBatches} from './instance-lod.mjs'

const cube=new T.BoxGeometry(),bark=new T.CylinderGeometry(.74,1,1,9,1,true)
const plain=new T.MeshLambertMaterial(),glass=new T.MeshLambertMaterial()
glass.userData.glazing=true
for(const small of [true,false]){
  const scene=new T.Scene()
  const {enqueue,batch,updateDistanceBands,shellMesh}=createInstanceBatches({
    small,cube,ball:new T.SphereGeometry(),cyl:new T.CylinderGeometry(),
    leaf:new T.IcosahedronGeometry(),bulbs:new T.MeshBasicMaterial(),nearTile:176,farTile:306
  })
  const add=(g,m,w,h,d,range,part)=>enqueue(scene,g,m,0xffffff,0,0,0,w,h,d,0,0,0,false,range,part)
  // The trunk has to survive the reduction even when its branch was queued first.
  add(bark,plain,.1,1,.1,Infinity,'branch')
  add(bark,plain,.2,6,.2,Infinity,'trunk')
  add(bark,plain,.21,1,.21,Infinity,'paint')
  add(cube,glass,3,1.5,.15,Infinity)
  add(cube,plain,.05,2,.06,155)
  add(cube,plain,2,.18,.32,155)
  const shape=new T.Shape([new T.Vector2(0,0),new T.Vector2(2,0),new T.Vector2(2,2),new T.Vector2(0,2)])
  for(const x of [10,20]){
    const wall=new T.Mesh(new T.ExtrudeGeometry(shape,{bevelEnabled:false}),new T.MeshLambertMaterial({color:x===10?'red':'blue'}))
    wall.position.x=x
    scene.add(shellMesh(wall))
  }
  batch()
  const tree=scene.children.find(o=>o.geometry===bark)
  const pane=scene.children.find(o=>o.material===glass)
  const trim=scene.children.find(o=>o.geometry===cube&&o.material===plain)
  const move=z=>updateDistanceBands(new T.Vector3(0,0,z))
  move(800)
  assert.equal(tree.visible,!small)
  assert.equal(trim.visible,false)
  assert.equal(pane.geometry===cube,!small)
  assert.ok(pane.visible)
  if(small){
    assert.equal(pane.geometry.drawRange.count,12)
    move(110)
    assert.equal(tree.count,1)
    assert.equal(tree.instanceMatrix.array[5],6)
    assert.equal(trim.count,1)
    move(60)
    assert.equal(tree.count,1)
    move(54)
    assert.equal(tree.count,3)
    move(60)
    assert.equal(tree.count,3)
    move(75)
    assert.equal(tree.count,1)
    const shells=scene.children.filter(o=>o.userData.photoSurface)
    assert.equal(shells.length,1)
    const colors=shells[0].geometry.attributes.color
    assert.equal(colors.getX(0),1)
    assert.equal(colors.getZ(colors.count-1),1)
    for(const x of [11,21]){
      const ray=new T.Raycaster(new T.Vector3(x,1,4),new T.Vector3(0,0,-1))
      assert.ok(ray.intersectObjects(shells).length)
    }
  }
  move(0)
  assert.equal(tree.count,3)
  assert.equal(tree.geometry,bark)
  assert.equal(pane.geometry,cube)
  assert.equal(trim.count,2)
  assert.ok(trim.visible)
  assert.equal(tree.instanceMatrix.version,0)
}
console.log('PASS: tree and facade LOD, hysteresis, full-detail return, static buffers and shell picking')
