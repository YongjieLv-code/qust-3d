import * as T from 'three'
import {enhanceWindow} from './shading.mjs'

// Metre-scale fittings are separate from the solid walls used for collision and
// photo picking. Batch by material within each facade, then cull by distance.
export function fittings(host,tiles,name,range=130){
  const block=new T.BoxGeometry(),pipe=new T.CylinderGeometry(1,1,1,8,1,true)
  let fan
  const finish=new T.MeshStandardMaterial({roughness:.63,metalness:.12})
  const groups=new Map(),item=new T.Object3D(),up=new T.Vector3(0,1,0)
  function add(shape,color,mat){
    const key=shape.id+':'+mat.id
    if(!groups.has(key))groups.set(key,{shape,mat,parts:[]})
    item.updateMatrix()
    groups.get(key).parts.push([item.matrix.clone(),new T.Color(color)])
  }
  function frame(x,y,z,yaw=0){
    const c=Math.cos(yaw),s=Math.sin(yaw)
    function point(u,v,d){return new T.Vector3(x+c*u+s*d,y+v,z-s*u+c*d)}
    function panel(u,v,d,w,h,depth,color,mat=finish,angle=0){
      item.position.copy(point(u,v,d))
      item.rotation.set(0,yaw,angle,'YXZ')
      item.scale.set(w,h,depth)
      add(block,color,mat)
    }
    function rod(a,b,r,color){
      const start=point(...a),end=point(...b)
      item.position.lerpVectors(start,end,.5)
      const dir=end.sub(start)
      item.scale.set(r,dir.length(),r)
      item.quaternion.setFromUnitVectors(up,dir.normalize())
      add(pipe,color,finish)
    }
    function pull(x,y,d,height=.56){
      for(const side of [-1,1]){
        const v=y+side*height*.38
        rod([x,v,d],[x,v,d+.083],.016,'#8f999d')
      }
      rod([x,y-height*.5,d+.083],[x,y+height*.5,d+.083],.022,'#d5d6ce')
    }
    function fanlight(u,v,d,radius,color,mat){
      fan??=new T.CircleGeometry(1,36,0,Math.PI)
      item.position.copy(point(u,v,d))
      item.rotation.set(0,yaw,0)
      item.scale.set(radius,radius,1)
      add(fan,color,mat)
    }
    return {panel,rod,pull,fanlight}
  }
  function finishBatch(){
    for(const {shape,mat,parts} of groups.values()){
      const mesh=new T.InstancedMesh(shape,mat,parts.length)
      mesh.name=name
      parts.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
      mesh.computeBoundingBox()
      const {min,max}=mesh.boundingBox
      mesh.layers.set(1)
      mesh.receiveShadow=true
      host.add(mesh)
      tiles.push({mesh,range,bounds:{x:(min.x+max.x)/2,z:(min.z+max.z)/2,w:max.x-min.x,d:max.z-min.z}})
    }
    groups.clear()
  }
  return {frame,finishBatch}
}

// A shallow, view-dependent lobby seen through the entry panes. A second plane
// of jambs and ceiling fixtures moves behind the exterior frame as the eye moves.
export function lobbyGlass(skyU){
  const mat=enhanceWindow(new T.MeshLambertMaterial(),skyU,{key:'entry-glass',reflBase:.31,reflFres:.57})
  const compile=mat.onBeforeCompile
  mat.onBeforeCompile=(s,r)=>{
    compile(s,r)
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
      vec3 eyeWorld=normalize(cameraPosition-vQWPos);
      vec3 side=normalize(vec3(nWorld.z,0.,-nWorld.x)+vec3(.00001,0.,0.));
      vec3 back=vQWPos-eyeWorld*min(5.,2.65/max(.21,dot(eyeWorld,nWorld)));
      vec2 grid=vec2(dot(side,back),back.y);
      float column=1.-smoothstep(.035,.056,abs(fract(grid.x*.38)-.5));
      float luminaire=1.-smoothstep(.014,.037,abs(fract(grid.y*.3)-.34));
      luminaire*=1.-smoothstep(.18,.22,abs(fract(grid.x*.38)-.06));
      outgoingLight*=1.-.27*column;
      outgoingLight+=vec3(1.,.78,.49)*(.034+.19*qGlow)*(.37+luminaire*2.)*(1.-qInc);
      #include <opaque_fragment>`)
  }
  return mat
}
