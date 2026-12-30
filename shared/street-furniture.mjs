import * as T from 'three'

// Distances in local campus metres. All fixed objects are registered before
// walking starts; changing the graphics preset never changes collision data.
export function streetFurniture({scene,roads,level,walkwayHeight,freePoint,obstacle,starts,insideField,weather}){
  const segments=[],items=[]
  for(const road of roads){
    for(let i=1;i<road.p.length;i++){
      const [x,z]=road.p[i-1],[X,Z]=road.p[i],length=Math.hypot(X-x,Z-z)
      if(length<.1)continue
      segments.push({x,z,length,u:(X-x)/length,v:(Z-z)/length,w:road.w,kind:road.kind})
    }
  }
  function crossing(x,z,skip,margin){
    for(const s of segments){
      if(s===skip)continue
      const dx=x-s.x,dz=z-s.z,pad=s.w*.5+margin
      const d=dx*s.u+dz*s.v
      if(d>=-pad&&d<s.length+pad&&Math.abs(dx*s.v-dz*s.u)<pad)return true
    }
    return false
  }
  const stations=[]
  function station(x,z,a,bin){
    const length=bin ? .67 : 1.94
    if(insideField(x,z)||starts.some(([X,Z])=>Math.hypot(x-X,z-Z)<4)||
      stations.some(([X,Z])=>Math.hypot(x-X,z-Z)<21))return
    const y=level(x,z)
    for(const i of [-1,-.5,0,.5,1])for(const j of [-.4,.4,1.1]){
      const X=x+Math.cos(a)*i*length*.5+Math.sin(a)*j,Z=z-Math.sin(a)*i*length*.5+Math.cos(a)*j
      if(!freePoint(X,Z)||Math.abs(walkwayHeight(X,Z)-y)>.105)return
    }
    stations.push([x,z])
    obstacle(x,z,length,.62,a)
    items.push({x,z,y,a,type:bin?'bin':'bench'})
  }
  for(const s of segments){
    const {u,v,length,w}=s
    const a=Math.atan2(-v,u)
    if(length<7)continue
    for(let d=5;d<length-2;d+=32){
      const side=(stations.length%2?1:-1),offset=side*(w*.5+.96)
      const x=s.x+u*d-v*offset,z=s.z+v*d+u*offset
      if(!crossing(x,z,s,1.35))station(x,z,a+(side===1?Math.PI:0),stations.length%3===1)
    }
    if(s.kind!=='service')continue
    for(let d=6;d<length-3;d+=38){
      const x=s.x+d*u-v*w*.24,z=s.z+d*v+u*w*.24
      if(!freePoint(x,z)||Math.abs(walkwayHeight(x,z)-level(x,z))>=.05)continue
      // Fit the rim and grate to the same tangent plane on sloping roads.
      const y=level(x,z)
      const dx=(level(x+.36,z)-level(x-.36,z))/.72
      const dz=(level(x,z+.36)-level(x,z-.36))/.72
      if(Math.hypot(dx,dz)>.32)continue
      const normal=new T.Vector3(-dx,1,-dz).normalize()
      const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),normal)
      rotation.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),a))
      items.push({x,z,y,a,type:'cover',rotation})
    }
    for(const side of [-1,1])for(let d=1.4;d<length-1;d+=1.5){
      const offset=(w*.5+.09)*side
      const x=s.x+d*u-v*offset,z=s.z+d*v+u*offset
      if(crossing(x,z,s,.85)||insideField(x,z))continue
      const y=level(x,z)
      if(Math.abs(walkwayHeight(x,z)-y)>.08)continue
      const rise=level(x+u*.75,z+v*.75)-level(x-u*.75,z-v*.75)
      if(Math.abs(rise)<.26)items.push({x,z,y,a,roll:Math.atan2(rise,1.5),type:'curb'})
    }
  }
  const material=new T.MeshStandardMaterial({roughness:.77})
  const create=(geometry,capacity,name)=>{
    const m=new T.InstancedMesh(geometry,material,capacity)
    m.name=name;m.receiveShadow=true;m.castShadow=name==='kerbs-and-seats';m.frustumCulled=false;m.layers.set(1)
    m.count=0;scene.add(m)
    return m
  }
  const boxes=create(new T.BoxGeometry(),1800,'kerbs-and-seats')
  const lids=create(new T.CylinderGeometry(1,1,1,24),100,'inspection-covers')
  const dummy=new T.Object3D(),color=new T.Color()
  const steel=0x374246,oak=0xa16a42
  return (point,mode)=>{
    const radius={low:23,standard:36,high:52,ultra:68}[mode]
    boxes.count=lids.count=0
    for(const item of items){
      const {x,z,y,a,type,roll=0}=item
      if((point.x-x)**2+(point.z-z)**2+(point.y-y)**2>radius**2)continue
      const c=Math.cos(a),s=Math.sin(a)
      function part(dx,dy,dz,w,h,d,paint,m=boxes){
        if(m.count>=m.instanceMatrix.count)return
        if(item.rotation){
          dummy.quaternion.copy(item.rotation)
          dummy.position.set(dx,dy,dz).applyQuaternion(item.rotation)
          dummy.position.x+=x;dummy.position.y+=y;dummy.position.z+=z
        }else{
          dummy.rotation.set(0,a,roll,'YXZ')
          dummy.position.set(x+dx*c+dz*s,y+dy,z-dx*s+dz*c)
        }
        dummy.scale.set(w,h,d);dummy.updateMatrix()
        m.setMatrixAt(m.count,dummy.matrix)
        m.setColorAt(m.count++,color.setHex(paint))
      }
      const snow=weather.wxSeason.value===3
      if(type==='curb'){
        part(0,.013,0,1.483,.16,.18,snow?0xd1d6da:0xaba89e)
      }else if(type==='cover'){
        part(0,-.021,0,.36,.072,.36,steel,lids)
        part(0,.015,0,.319,.012,.319,0x58605e,lids)
        for(let i=-4;i<=4;i++)part(0,.024,i*.06,Math.sqrt(.09-i*i*.0036)*2,.008,.017,steel)
      }else if(type==='bench'){
        for(const x of [-.75,.75]){
          for(const z of [-.21,.21])part(x,.185,z,.07,.55,.065,steel)
          part(x,.39,0,.075,.062,.61,steel)
          part(x,.64,-.25,.052,.53,.05,steel)
        }
        for(let i=-2;i<=2;i++)part(0,.445,i*.118,1.92,.052,.103,snow?0xdde2e6:oak)
        for(let i=0;i<3;i++)part(0,.60+i*.13,-.21,1.92,.106,.04,oak)
      }else{
        part(0,.43,0,.63,.95,.5,steel)
        part(0,.995,0,.68,.055,.55,snow?0xe1e6ea:0x293634)
        for(const sign of [-1,1]){
          part(sign*.30,.93,0,.032,.11,.48,steel)
          part(sign*.15,.43,.255,.262,.65,.02,sign<0?0x21695f:0x426683)
          part(sign*.15,.68,.271,.132,.025,.012,0xedeae2)
        }
      }
    }
    for(const m of [boxes,lids]){
      m.visible=m.count>0
      if(m.visible){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
    }
  }
}
