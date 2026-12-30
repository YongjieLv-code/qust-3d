import * as T from 'three'
import {streetFurniture} from './street-furniture.mjs'

const V=T.Vector3, up=new V(0,1,0)
const budgets={
  low:[12,7,5,1],standard:[21,15,9,2],high:[32,32,13,3],ultra:[42,48,17,4]
}
function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

function triangles(){
  const pos=[],colors=[]
  return {
    add(a,b,c,shade){
      for(const v of [a,b,c]){
        pos.push(v.x,v.y,v.z)
        colors.push(shade,shade,shade)
      }
    },
    finish(){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      g.computeVertexNormals()
      return g
    }
  }
}

// Tapered branch sections fan out to folded leaves. Geometry is built once in
// local crown coordinates. Rotation, scale and leaf colour vary per tree.
function crown(){
  const bark=triangles(),leaves=triangles(),rnd=random(183)
  function limb(a,b,r,end){
    const dir=b.clone().sub(a).normalize()
    const side=new V().crossVectors(dir,Math.abs(dir.y)>.95?new V(1,0,0):up).normalize()
    const axis=new V().crossVectors(dir,side)
    let lastA,lastB
    for(let j=0;j<=5;j++){
      const u=j*Math.PI*.4
      const radial=side.clone().multiplyScalar(Math.cos(u)).addScaledVector(axis,Math.sin(u))
      const A=a.clone().addScaledVector(radial,r),B=b.clone().addScaledVector(radial,end)
      if(j){
        bark.add(lastA,A,lastB,.65+rnd()*.38)
        bark.add(A,B,lastB,.73+rnd()*.34)
      }
      lastA=A;lastB=B
    }
  }
  function spray(tip){
    const size=.055+rnd()*.037
    let stem
    for(let j=0;j<45;j++){
      if(j%9===0){
        const angle=rnd()*6.283
        stem=new V(Math.cos(angle)*size,(rnd()-.32)*size,Math.sin(angle)*size)
        limb(tip,tip.clone().add(stem),.0019,.00055)
      }
      const root=tip.clone().addScaledVector(stem,(1+j%9)/9)
      const az=rnd()*6.283
      const d=az+rnd()*2-1,l=.016+rnd()*.021
      const dir=new V(Math.cos(d),rnd()-.64,Math.sin(d)).multiplyScalar(l)
      const side=new V(-dir.z,0,dir.x).multiplyScalar(.42)
      const mid=root.clone().addScaledVector(dir,.45)
      mid.y+=.004
      const end=root.clone().add(dir)
      const shade=(.63+rnd()*.65)*(.64+root.y*.5)
      leaves.add(root,mid.clone().add(side),end,shade)
      leaves.add(root,end,mid.clone().sub(side),shade*.84)
    }
  }
  let prev=new V(0,.33,0)
  for(let i=0;i<15;i++){
    const f=i/15,a=i*2.4+rnd()*.54
    const root=new V(.013*Math.sin(a),.39+.48*f,.015*Math.cos(a))
    limb(prev,root,.016-.012*f,.014-.012*f)
    prev=root
    const reach=(.28+.095*rnd())*(1-.65*f*f)
    const point=(angle,r,y)=>new V(Math.cos(angle)*r,y,Math.sin(angle)*r)
    const fork=point(a,reach*.57,root.y+.07+rnd()*.052)
    limb(root,fork,.009-.004*f,.0045)
    for(const s of [-1,0,1]){
      const tip=point(a+s*.37,reach*(.84+.21*rnd()),fork.y+.094*rnd()-.025)
      limb(fork,tip,.0046,.0014)
      spray(tip)
    }
  }
  return [bark.finish(),leaves.finish()]
}

function hedgeLeaves(){
  const canopy=triangles(),rnd=random(4139)
  for(let j=0;j<380;j++){
    const a=j*2.39996,y=1-1.85*(j+rnd())/380,r=Math.sqrt(1-y*y)
    const normal=new V(Math.sin(a)*r,y,Math.cos(a)*r)
    // Leaves lie along the clipped surface rather than pointing straight out.
    const tangent=new V(Math.cos(a),0,-Math.sin(a)).applyAxisAngle(normal,rnd()*6.283)
    const side=new V().crossVectors(normal,tangent).multiplyScalar(.046+.035*rnd())
    const center=normal.clone().multiplyScalar(1.002+.052*rnd())
    const start=center.clone().addScaledVector(tangent,-.092).addScaledVector(normal,-.052)
    const end=center.clone().addScaledVector(tangent,.073+.047*rnd()).addScaledVector(normal,-.018)
    const shade=.89+y*.22+rnd()*.61
    canopy.add(start,center.clone().add(side),end,shade)
    canopy.add(start,end,center.clone().sub(side),shade*.84)
  }
  return canopy.finish()
}

function tuft(){
  const blades=triangles(),rnd=random(521)
  for(let i=0;i<13;i++){
    const angle=i*2.4,dir=new V(Math.cos(angle),0,Math.sin(angle))
    const foot=dir.clone().multiplyScalar(.255*rnd())
    const side=new V(-dir.z,0,dir.x).multiplyScalar(.005+rnd()*.009)
    const height=.049+rnd()*.094
    const mid=foot.clone().addScaledVector(dir,height*.18)
    mid.y=height*.56
    const tip=foot.clone().addScaledVector(dir,height*.74)
    tip.y=height
    const a=foot.clone().sub(side),b=foot.clone().add(side)
    const c=mid.clone().sub(side),d=mid.clone().add(side)
    blades.add(a,b,c,.56);blades.add(b,d,c,.8);blades.add(c,d,tip,1.24)
  }
  return blades.finish()
}

function vegetation(scene,geometry,count,uniforms,kind){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  material.customProgramCacheKey=()=>'near-'+kind
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms)
    s.vertexShader='uniform float wxTime,wxWind,detailRange;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 root=instanceMatrix[3].xyz;
      float wave=sin(wxTime*1.58-dot(root.xz,vec2(.084,.041)));
      ${kind==='hedges'?`
        float cover=1.-smoothstep(.7,1.,distance(cameraPosition,root)/detailRange);
        transformed*=cover;
        transformed.x+=.028*wave*wxWind*max(position.y,0.);
      `:kind==='grass'?`
        float fade=1.-smoothstep(.69,1.,distance(cameraPosition,root)/detailRange);
        transformed.xz+=vec2(.21,.13)*wxWind*wave*position.y;
        transformed.y*=fade;`:`
        float reach=1.-smoothstep(.65,1.,distance(cameraPosition,root+vec3(0.,4.,0.))/detailRange);
        transformed.xz*=reach;
        transformed.y=mix(.53,position.y,reach);
        float gust=.34+.46*wave+.19*sin(wxTime*2.7+root.x*.09);
        transformed.xz+=vec2(.034,.016)*wxWind*gust*smoothstep(.38,1.,position.y);
      `}
    `)
    if(kind!=='branches')s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal=normalize(normal+.72*mat3(viewMatrix)*vec3(0.,1.,0.));
    `)
  }
  const mesh=new T.InstancedMesh(geometry,material,count)
  mesh.name='near-'+kind
  mesh.count=0;mesh.frustumCulled=false;mesh.receiveShadow=true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.layers.set(1)
  scene.add(mesh)
  return mesh
}

// Read the authored land-cover map once, without a GPU readback. The two
// ground projections have different world-space origins and extents.
function landSampler(ground){
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
  const span=ground.geometry.parameters.width
  const x0=ground.position.x-span/2,z0=ground.position.z-span/2
  const n=1536
  ctx.canvas.width=ctx.canvas.height=n
  ctx.drawImage(ground.material.map.image,0,0,n,n)
  const pixels=ctx.getImageData(0,0,n,n).data
  ctx.canvas.width=ctx.canvas.height=1
  const green=new Uint8Array(n*n)
  for(let i=0;i<green.length;i++){
    const r=pixels[i*4],g=pixels[i*4+1],b=pixels[i*4+2]
    green[i]=Number(g>48&&g>r+6&&g>b+21)
  }
  return (x,z)=>{
    const i=Math.floor((x-x0)*n/span),j=Math.floor((z-z0)*n/span)
    if(i<1||j<1||i>=n-1||j>=n-1)return false
    const at=i+j*n
    return green[at]&&green[at-1]&&green[at+1]&&green[at-n]&&green[at+n]
  }
}

export function nearScene(options){
  const {scene,camera,trees,ground,quality,weather,level,insideField}=options
  const fixtures=streetFurniture(options)
  const range={value:0},grassRange={value:0}
  const treeUniforms={wxTime:weather.wxTime,wxWind:weather.wxWind,detailRange:range}
  const last=new V(Infinity,Infinity,Infinity),dummy=new T.Object3D(),tint=new T.Color()
  let mode,season,grass,limbs,sprays,hedges,isLawn
  const shrubs=[],frost=new T.Color(0xa4b5af)
  scene.traverse(m=>{
    if(m.isInstancedMesh&&(m.geometry===options.leaf||m.geometry===options.ball)&&m.instanceColor)shrubs.push(m)
  })
  function build(){
    const [branches,leaves]=crown()
    limbs=vegetation(scene,branches,48,treeUniforms,'branches')
    sprays=vegetation(scene,leaves,48,treeUniforms,'leaves')
    grass=vegetation(scene,tuft(),6000,{...treeUniforms,detailRange:grassRange},'grass')
    hedges=vegetation(scene,hedgeLeaves(),192,treeUniforms,'hedges')
    isLawn=landSampler(ground)
  }
  function add(mesh,color){
    const i=mesh.count++
    mesh.setMatrixAt(i,dummy.matrix)
    mesh.setColorAt(i,color)
  }
  function update(){
    const pos=camera.position
    if(mode===quality.mode&&season===weather.wxSeason.value&&last.distanceToSquared(pos)<2.25)return
    mode=quality.mode;season=weather.wxSeason.value;last.copy(pos)
    const [radius,max,reach,density]=budgets[mode]
    range.value=radius;grassRange.value=reach
    fixtures(pos,mode)
    const near=pos.y-level(pos.x,pos.z)<radius+12
    if(!near&&!limbs)return
    if(!limbs)build()
    limbs.count=sprays.count=grass.count=hedges.count=0
    if(near){
      for(const m of shrubs){
        if(!m.material.visible)continue
        const a=m.instanceMatrix.array
        for(let j=0;j<m.count&&hedges.count<hedges.instanceMatrix.count;j++){
          const i=j*16
          if((a[i+12]-pos.x)**2+(a[i+13]-pos.y)**2+(a[i+14]-pos.z)**2>radius**2)continue
          m.getColorAt(j,tint)
          if(tint.g<tint.r*1.04||tint.g<tint.b)continue
          m.getMatrixAt(j,dummy.matrix)
          if(season===3)tint.lerp(frost,.42)
          add(hedges,tint)
        }
      }
      const nearby=[]
      for(const t of trees){
        const d=(t.x-pos.x)**2+(t.z-pos.z)**2+(t.y+t.h*.58-pos.y)**2
        if(d<(radius+2)**2)nearby.push({t,d})
      }
      nearby.sort((a,b)=>a.d-b.d)
      for(const {t} of nearby.slice(0,max)){
        dummy.position.set(t.x,t.y,t.z)
        dummy.rotation.set(0,t.a,0)
        dummy.scale.set(t.w,t.h,t.w)
        dummy.updateMatrix()
        add(limbs,tint.setHex(0x635044))
        if(season===3&&t.k!==4)continue
        let color=[0x719436,0x527733,0x679444,0x64832d,0x386044][t.k]
        if(season===0)color=[0xefafc4,0x89b856,0x96ba56,0xfabed2,0x54794a][t.k]
        if(season===2&&t.k!==4)color=t.k===1&&t.a<.62?0xb54825:t.a<1.35?0xd58a33:0xeebc42
        if(season===3)color=0x7e9585
        add(sprays,tint.setHex(color))
      }
      if(season!==3&&pos.y-level(pos.x,pos.z)<reach+1){
        const minX=Math.floor(pos.x-reach-2),minZ=Math.floor(pos.z-reach-2)
        for(let x=minX;x<pos.x+reach+2;x++)for(let z=minZ;z<pos.z+reach+2;z++){
          if((x-pos.x)**2+(z-pos.z)**2>(reach+2)**2||insideField(x,z))continue
          const rnd=random(Math.imul(x,73856093)^Math.imul(z,19349663))
          for(let j=0;j<density;j++){
            const X=x+rnd(),Z=z+rnd()
            if(!isLawn(X,Z)||grass.count>=6000)continue
            dummy.position.set(X,level(X,Z)-.015,Z)
            dummy.rotation.set(0,rnd()*6.283,0)
            dummy.scale.setScalar(.65+rnd()*.62)
            dummy.updateMatrix()
            add(grass,tint.setHex([0x99bb54,0x93a85b,0xb39a57][season]).multiplyScalar(.64+rnd()*.68))
          }
        }
      }
    }
    for(const m of [grass,limbs,sprays,hedges]){
      m.visible=m.count>0
      if(m.visible){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
    }
  }
  return update
}
