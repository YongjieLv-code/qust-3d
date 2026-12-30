import * as T from 'three'
import {presets} from './render-quality.mjs'

// Integrate a linear HDR sky over the sphere into nine SH coefficients.
// The broad solar aureole supplies directional fill, direct sun stays separate.
function skyProbe(scene,sun,hemi,sky){
  const probe=new T.LightProbe()
  scene.add(probe)
  const count=192,dir=new T.Vector3(),radiance=new T.Color(),basis=new Float32Array(9)
  return ()=>{
    const strength=hemi.intensity
    const night=sky.night.value
    const sunGlow=(sun.userData.rain ? .18 : 1)*(1-night)
    probe.sh.zero()
    for(let i=0;i<count;i++){
      const y=1-2*(i+.5)/count,a=i*2.39996323,r=Math.sqrt(1-y*y)
      dir.set(Math.cos(a)*r,y,Math.sin(a)*r)
      const dot=Math.max(0,dir.dot(sky.sunDir.value))
      if(y>0){
        radiance.copy(sky.horizon.value).lerp(hemi.color,Math.sqrt(y)).lerp(sky.zenith.value,y*.21)
        radiance.multiplyScalar(strength*1.19/Math.PI)
        const halo=sunGlow*(.36*dot**6+2.9*dot**42)
        radiance.r+=sun.color.r*halo
        radiance.g+=sun.color.g*halo
        radiance.b+=sun.color.b*halo
      }else radiance.copy(hemi.groundColor).multiplyScalar(strength*.75/Math.PI)
      T.SphericalHarmonics3.getBasisAt(dir,basis)
      for(let j=0;j<9;j++){
        const k=4*Math.PI/count*basis[j],v=probe.sh.coefficients[j]
        v.x+=radiance.r*k;v.y+=radiance.g*k;v.z+=radiance.b*k
      }
    }
    // Split the original diffuse light budget rather than doubling it.
    hemi.intensity=strength*.38
    probe.intensity=.62
  }
}

// Depth reconstruction avoids a second geometry pass for the campus.
function composite(){
  return new T.ShaderMaterial({
    uniforms:{image:{value:null},depthMap:{value:null},inv:{value:null},
      viewport:{value:new T.Vector2()},smoothEdges:{value:false},samplesAO:{value:8},amount:{value:.82}},
    depthWrite:false,depthTest:false,
    vertexShader:`
      varying vec2 screenUV;
      void main(){screenUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 screenUV;
      uniform sampler2D image,depthMap;
      uniform mat4 inv;
      uniform vec2 viewport;
      uniform int samplesAO;
      uniform bool smoothEdges;
      uniform float amount;
      vec3 viewAt(vec2 uv,float depth){
        vec4 v=inv*vec4(uv*2.-1.,depth*2.-1.,1.);
        return v.xyz/v.w;
      }
      float visibility(vec2 uv){
        float depth=texture2D(depthMap,uv).r;
        vec3 pos=viewAt(uv,depth);
        vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
        float distanceZ=-pos.z;
        if(depth>=.999999||distanceZ>540.)return 1.;
        float radius=clamp(distanceZ*.034,.55,5.);
        float reach=clamp(.5*radius*viewport.y/(distanceZ*inv[1][1]),3.,45.);
        // Paired spiral samples cover contact shadows and broader recesses.
        vec2 axis=vec2(.92388,.38268);
        float occlusion=0.;
        for(int i=0;i<16;i++){
          if(i>=samplesAO)break;
          float f=(float(i)+.5)/float(samplesAO);
          vec2 at=uv+axis*(1.4+reach*f*f)/viewport;
          axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
          vec3 delta=viewAt(at,texture2D(depthMap,at).r)-pos;
          float len=max(length(delta),.0001);
          float facing=max(0.,(dot(n,delta)-radius*.009)/len-.065);
          occlusion+=facing*(1.-smoothstep(.18,1.,len/radius));
        }
        float fade=1.-smoothstep(180.,540.,distanceZ);
        return 1.-fade*min(.38,amount*occlusion/float(samplesAO));
      }
      void main(){
        vec3 color=texture2D(image,screenUV).rgb;
        // Large render targets avoid the multisample buffer. Filter only
        // high-contrast edges along their tangent, preserving texture detail.
        if(smoothEdges){
          vec2 px=1./viewport;
          vec3 luma=vec3(.2126,.7152,.0722);
          float l=dot(texture2D(image,screenUV-vec2(px.x,0.)).rgb,luma);
          float r=dot(texture2D(image,screenUV+vec2(px.x,0.)).rgb,luma);
          float b=dot(texture2D(image,screenUV-vec2(0.,px.y)).rgb,luma);
          float t=dot(texture2D(image,screenUV+vec2(0.,px.y)).rgb,luma);
          vec2 tangent=vec2(b-t,r-l);
          float contrast=length(tangent);
          if(contrast>max(.07,.28*dot(color,luma))){
            vec2 stepUV=px*tangent*(.78/contrast);
            color=.50*color+.25*(texture2D(image,screenUV+stepUV).rgb+texture2D(image,screenUV-stepUV).rgb);
          }
        }
        color*=visibility(screenUV);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
}

export function mountLighting({renderer,scene,camera,skyU,sun,hemi,quality,world,refresh}){
  const key='qust.quality.v1'
  const gl=renderer.getContext()
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  const limit=Math.min(renderer.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE))
  const updateProbe=skyProbe(scene,sun,hemi,skyU)
  const output=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const mat=composite(),u=mat.uniforms
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  quad.frustumCulled=false
  output.add(quad)
  const modes=document.getElementById('qualityModes'),note=document.getElementById('qualityNote')
  let target,failed=false
  function release(){
    target?.dispose()
    target=null
    u.image.value=u.depthMap.value=null
  }
  function status(){
    const ao=quality.profile.ao
    note.textContent='阴影 '+sun.shadow.mapSize.x+' px · '+(!ao?'直接渲染':!hdr||failed?'设备回退至直接渲染':'HDR · '+ao+' 点环境光遮蔽')
  }
  function select(name){
    if(!quality.choose(name))return
    release()
    failed=false
    const size=Math.min(limit,quality.shadowSize)
    if(size!==sun.shadow.mapSize.x){
      sun.shadow.map?.dispose()
      sun.shadow.map=null
      sun.shadow.mapSize.set(size,size)
    }
    renderer.shadowMap.type=T.PCFShadowMap
    sun.shadow.radius=quality.profile.radius
    renderer.shadowMap.needsUpdate=true
    quality.resize(renderer,world)
    u.samplesAO.value=quality.profile.ao
    u.amount.value=name==='ultra'?1.48:1.24
    for(const button of modes.children)button.setAttribute('aria-pressed',String(button.dataset.mode===name))
    status()
    refresh()
  }
  for(const [name,{title}] of Object.entries(presets)){
    const button=document.createElement('button')
    button.textContent=title
    button.dataset.mode=name
    button.onclick=()=>{
      if(name===quality.mode)return
      select(name)
      try{localStorage.setItem(key,name)}catch{}
    }
    modes.append(button)
  }
  document.getElementById('recommend').textContent='本机推荐 · '+presets[quality.recommended].title
  let initial=quality.recommended
  try{const value=localStorage.getItem(key);if(Object.hasOwn(presets,value))initial=value}catch{}
  select(initial)
  world.addEventListener('webglcontextrestored',()=>{release();failed=false;status()})
  function allocate(w,h){
    release()
    target=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,
      depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType),
      samples:w*h<=1600000?Math.min(4,renderer.capabilities.maxSamples):0})
    u.smoothEdges.value=!target.samples
    u.viewport.value.set(w,h)
    u.image.value=target.texture
    u.depthMap.value=target.depthTexture
    renderer.setRenderTarget(target)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
      renderer.setRenderTarget(null)
      release();failed=true;status()
    }
  }
  function draw(){
    if(!quality.profile.ao||!hdr||failed)return renderer.render(scene,camera)
    if(target?.width!==world.width||target?.height!==world.height)allocate(world.width,world.height)
    if(!target)return renderer.render(scene,camera)
    renderer.setRenderTarget(target)
    try{renderer.render(scene,camera)}
    finally{renderer.setRenderTarget(null)}
    u.inv.value=camera.projectionMatrixInverse
    renderer.render(output,ortho)
  }
  return {draw,updateProbe}
}
