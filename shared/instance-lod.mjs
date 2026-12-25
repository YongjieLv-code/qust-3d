import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {createCameraWalls} from './camera-walls.mjs'

// Shells registered here are static, opaque extrusions. Only combine meshes in
// the same parent and tile. Keep custom stone / brick materials separate.
function mergeShells(shells){
  const tiles=new Map(),center=new T.Vector3()
  for(const [mesh,original] of shells){
    const {geometry,material,parent}=mesh
    mesh.updateMatrix()
    geometry.computeBoundingBox()
    geometry.boundingBox.getCenter(center).applyMatrix4(mesh.matrix)
    const tint=material===original
    const key=[parent.id,Math.floor(center.x/430),Math.floor(center.z/430),
      tint?'plain':material.id].join(':')
    if(!tiles.has(key))tiles.set(key,{tint,parts:[]})
    tiles.get(key).parts.push(mesh)
  }
  for(const {parts,tint} of tiles.values()){
    if(parts.length<2)continue
    const geometries=parts.map(mesh=>{
      const g=mesh.geometry.clone().applyMatrix4(mesh.matrix)
      if(tint){
        const colors=new Float32Array(g.attributes.position.count*3)
        for(let i=0;i<colors.length;i+=3)mesh.material.color.toArray(colors,i)
        g.setAttribute('color',new T.BufferAttribute(colors,3))
      }
      return g
    })
    const geometry=mergeGeometries(geometries)
    if(!geometry)continue
    const {material,parent}=parts[0]
    if(tint){
      material.color.set(0xffffff)
      material.vertexColors=true
    }
    const mesh=new T.Mesh(geometry,material)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.matrixAutoUpdate=false
    mesh.userData.photoSurface=true
    parent.add(mesh)
    for(const part of parts)part.removeFromParent()
  }
  shells.length=0
}

// A tile has one immutable instance buffer. Long-lived instances are packed
// first, so changing detail only changes count and the shared geometry.
export function createInstanceBatches({small, cube, ball, cyl, leaf, bulbs, nearTile, farTile}) {
  const cameraWalls=createCameraWalls()
  const groups=new Map(), detailTiles=[], transform=new T.Object3D()
  // Some landmarks use large box facades in place of extruded footprints.
  // Keep only these matrix references for picking, without adding draw calls.
  const facades=[]
  let pickMesh
  function facadePicker(){
    if(!pickMesh&&facades.length){
      pickMesh=new T.InstancedMesh(cube,new T.MeshBasicMaterial(),facades.length)
      facades.forEach((matrix,i)=>pickMesh.setMatrixAt(i,matrix))
      facades.length=0
    }
    return pickMesh
  }
  const shells=[]
  function shellMesh(mesh,ownTint=true){
    if(small)shells.push([mesh,ownTint?mesh.material:null])
    return mesh
  }
  const glass=new T.BoxGeometry()
  // Keep the two broad faces of shallow glazing, at their original depths.
  glass.setDrawRange(24,12)
  const stem=new T.CylinderGeometry(.74,1,1,5,1,true)
  const column=new T.CylinderGeometry(1,1,1,12)
  const post=new T.CylinderGeometry(1,1,1,6)
  const orb=new T.SphereGeometry(1,10,7)
  const bead=new T.SphereGeometry(1,6,4)

  function enqueue(host,g,m,color,x,y,z,w,h,d,angle,tilt,roll,shadow,range,part){
    const card=g.type==='PlaneGeometry'&&m.alphaTest>0
    let tileSize=Number.isFinite(range)?nearTile:farTile
    let keyed=g===cube||card||g===leaf||Number.isFinite(range)
    let kind='', tier=0
    if(small){
      if(part){
        kind='tree'
        tier=part==='trunk'?0:2
        tileSize=140
        keyed=true
      }else if(g===cube&&m.userData.glazing&&d<=.25&&Math.min(w,h)>.45&&!shadow){
        kind='glass'
        tileSize=Math.min(240,farTile)
      }else if((g===cyl||g===ball)&&Math.max(w,d)<=1.6){
        kind=g===ball?'orb':'column'
        tileSize=365
        keyed=true
      }else if(Number.isFinite(range)){
        if(card){
          // Leave the shadow-casting side and overhead canopy planes intact.
          range=140
          tier=h<2?2:0
        }else if(g===leaf)range=95
        else if(g===cube){
          // Muntins and railings disappear before larger sills and fixtures.
          tileSize=136
          tier=Math.min(w*h,w*d,h*d)<.035?2:0
          range=175
          kind='trim'
        }
      }else if(g===cube&&!shadow&&m.userData.glazing!==true){
        const longest=Math.max(w,h,d)
        if(longest<1.2||(longest<3&&Math.min(w,h,d)<.24))tier=1
      }
    }
    const tile=keyed?(Math.floor(x/tileSize)+128)*512+Math.floor(z/tileSize):0
    const key=host.id+':'+g.id+':'+m.id+':'+Number(shadow)+':'+tile+':'+range+':'+kind
    let group=groups.get(key)
    if(!group){
      group={host,g,m,shadow,range,kind,items:[],maxTier:0}
      groups.set(key,group)
    }
    transform.position.set(x,y,z)
    transform.scale.set(w,h,d)
    transform.rotation.set(tilt,angle,roll,'YXZ')
    transform.updateMatrix()
    group.maxTier=Math.max(group.maxTier,tier)
    const matrix=transform.matrix.clone()
    if(g===cube&&!tilt&&!roll){
      if(h>=3&&Math.max(w,d)>=5&&y+h/2>2)facades.push(matrix)
      if((h>=2.5&&Math.max(w,d)>=4)||(h>=2&&Math.min(w,d)>=1.8)){
        cameraWalls.box(x,z,w,d,angle,y-h/2,y+h/2)
      }
    }
    group.items.push([matrix,new T.Color(color),tier])
  }

  function batch(){
    mergeShells(shells)
    for(const {host,g,m,shadow,range,kind,items,maxTier} of groups.values()){
      const mesh=new T.InstancedMesh(g,m,items.length)
      let middle=0,far=0
      if(maxTier)items.sort((a,b)=>a[2]-b[2])
      for(let i=0;i<items.length;i++){
        const [matrix,color,tier]=items[i]
        mesh.setMatrixAt(i,matrix)
        mesh.setColorAt(i,color)
        if(tier<2)middle++
        if(tier===0)far++
      }
      mesh.castShadow=shadow&&!Number.isFinite(range)
      mesh.receiveShadow=m!==bulbs&&!m.transparent&&!(m.alphaTest>0||g===leaf)
      mesh.matrixAutoUpdate=false
      if(Number.isFinite(range))mesh.layers.set(1)
      if(Number.isFinite(range)||kind||maxTier){
        // Compute once at full count, even if the first camera sees only a
        // subset. Otherwise returning to a tile can incorrectly cull its edges.
        mesh.computeBoundingBox()
        mesh.boundingSphere=mesh.boundingBox.getBoundingSphere(new T.Sphere())
        let near=85,mid=320,limit=range,mediumGeo=g,farGeo=g
        if(kind==='tree'){
          near=58;limit=380
          mediumGeo=farGeo=stem
        }else if(kind==='glass'){
          near=86;mediumGeo=farGeo=glass
        }else if(kind==='column'||kind==='orb'){
          near=32;mid=125
          if(items.length>=20)near=0
          mediumGeo=kind==='column'?column:orb
          farGeo=kind==='column'?post:bead
        }else if(kind==='trim')near=95
        detailTiles.push({mesh,box:mesh.boundingBox,near,mid,range:limit,
          counts:[items.length,middle,far],geometries:[g,mediumGeo,farGeo],level:-1})
      }
      host.add(mesh)
    }
    groups.clear()
  }

  function updateDistanceBands(position){
    for(const tile of detailTiles){
      const {mesh,range,box,bounds}=tile
      if(!box){
        // Individually placed signs keep their original campus-specific ranges.
        const dx=Math.max(0,Math.abs(position.x-bounds.x)-bounds.w*.5)
        const dz=Math.max(0,Math.abs(position.z-bounds.z)-bounds.d*.5)
        mesh.visible=dx*dx+dz*dz+Math.max(0,position.y-24)**2<(range+(mesh.visible?12:0))**2
        continue
      }
      const d=box.distanceToPoint(position)
      const previous=tile.level
      const level=d>=range+(previous>=0&&previous<3?12:0)?3
        :d<tile.near+(previous===0?10:0)?0
        :d<tile.mid+(previous>=0&&previous<=1?12:0)?1:2
      if(level===previous)continue
      tile.level=level
      mesh.visible=level<3&&tile.counts[level]>0
      if(mesh.visible){
        mesh.count=tile.counts[level]
        mesh.geometry=tile.geometries[level]
      }
    }
  }
  return {groups,detailTiles,enqueue,batch,updateDistanceBands,shellMesh,facadePicker,cameraWalls}
}
