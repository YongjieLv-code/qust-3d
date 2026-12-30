import {ambience} from './ambience.mjs'
import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {weatherSurfaces} from './weather-surfaces.mjs'

// Camera-local volume with world-anchored coordinates. Recycle particles on
// the GPU, without allocating a new position buffer on each animation frame.
function precipitation(small,uniforms){
  const geometry=new T.BufferGeometry()
  const seeds=new Float32Array((small?2300:4150)*3)
  for(let i=0;i<seeds.length;i++)seeds[i]=Math.random()
  geometry.setAttribute('position',new T.BufferAttribute(seeds,3))
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float wxClock,wxKind,wxScale;
      varying float seed,alpha;
      void main(){
        float t=wxClock;
        seed=position.x*93.+position.y*37.;
        bool rain=wxKind==3.;
        float speed=rain?15.:wxKind==2.?1.55:.93;
        float phase=t*1.5+seed;
        vec3 drift=vec3(t*(rain?2.4:.67),-speed*t*(.79+position.z*.39),.28*t);
        if(!rain)drift+=vec3(sin(phase)*.48,.21*cos(phase),cos(phase*.8)*.31);
        if(wxKind==2.){
          float flutter=sin(.53*t+seed);
          drift+=vec3(.63*sin(.79*t+seed),.08*flutter,.26*cos(.37*t+seed));
        }
        if(wxKind==4.){
          drift+=vec3(.83*sin(phase*.61),.14*sin(phase*2.),.49*cos(phase));
        }
        vec3 delta=mod(position*32.+drift-cameraPosition+16.,32.)-16.;
        vec4 eye=viewMatrix*vec4(cameraPosition+delta,1.);
        gl_Position=projectionMatrix*eye;
        alpha=(1.-smoothstep(11.,16.,length(delta)))*smoothstep(.42,1.6,-eye.z);
        float diameter=wxKind==2.?mix(15.,33.,fract(seed*31.)):rain?120.:48.;
        gl_PointSize=wxScale*clamp(diameter/max(1.,-eye.z),2.,rain?20.:11.);
      }`,
    fragmentShader:`
      varying float seed,alpha;
      uniform float wxKind,wxClock,wxNight;
      void main(){
        vec2 p=gl_PointCoord-.5;
        vec3 tint=vec3(.98,.99,1.);
        float opacity=alpha;
        if(wxKind==3.){
          opacity*=.55*(1.-smoothstep(.011,.105,abs(p.x-p.y*.19)))*(1.-smoothstep(.16,.5,abs(p.y)));
          tint=vec3(.74,.84,.93);
        }else{
          if(wxKind!=2.){
            float a=seed+wxClock*1.7;
            p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;
            p.x*=1.26+.44*abs(sin(a));
            tint=wxKind==1.?mix(vec3(1.,.52,.72),vec3(1.,.96,.91),fract(seed)):
              mix(vec3(.72,.39,.098),vec3(1.,.82,.29),fract(seed));
            if(wxKind==4.){
              p.x*=1.+.43*sin(a*1.43);
              p.y+=.14*p.x*p.x;
              if(fract(seed)<.08)tint=vec3(.77,.28,.11);
            }
          }
          if(wxKind==2.){
            opacity*=mix(.49,.91,fract(seed*13.))*(1.-smoothstep(.09,.50,length(p)));
          }else opacity*=1.-smoothstep(.28,.5,length(p));
        }
        gl_FragColor=vec4(tint*(1.-.38*wxNight),opacity);
      }`
  })
  const points=new T.Points(geometry,material)
  points.frustumCulled=false
  points.renderOrder=20
  points.layers.set(1)
  return points
}

// Short pulses of band-limited noise, gated by daylight and user consent.
// No microphone, downloads or audio context before the visitor opts in.
function cicadas(){
  const button=document.getElementById('cicadas')
  let ctx,gain,enabled=false
  async function toggle(){
    try{
      if(!ctx){
        ctx=new AudioContext()
        gain=ctx.createGain();gain.gain.value=0;gain.connect(ctx.destination)
        const buffer=ctx.createBuffer(1,ctx.sampleRate*7,ctx.sampleRate)
        const data=buffer.getChannelData(0)
        for(let i=0;i<data.length;i++){
          const t=i/ctx.sampleRate
          const chirr=Math.pow(.5+.5*Math.sin(2*Math.PI*49*t+2*Math.sin(6.283*t)),3)
          const call=Math.pow(Math.sin(Math.PI*t/7),2)*(.61+.39*Math.sin(4*Math.PI*t/7))
          data[i]=(Math.random()*2-1)*call*(.16+.84*chirr)
        }
        for(const [hz,rate] of [[4250,1],[5400,.934]]){
          const voice=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
          voice.buffer=buffer;voice.loop=true;voice.playbackRate.value=rate
          filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=11
          voice.connect(filter);filter.connect(gain);voice.start(0,rate===1?1:4)
        }
      }
      if(!enabled)await ctx.resume()
      enabled=!enabled
      button.setAttribute('aria-pressed',String(enabled))
      update()
    }catch{button.textContent='音效不可用';button.disabled=true}
  }
  let available=false
  function update(){
    if(gain)gain.gain.setTargetAtTime(enabled&&available&&!document.hidden ? .095 : 0,ctx.currentTime,.08)
  }
  button.onclick=toggle
  document.addEventListener('visibilitychange',update)
  return active=>{
    if(active===available)return
    available=active;update()
  }
}

export function mountWeather(options){
  const {renderer,scene,camera,ground,skyU,water,small,level,refresh}=options
  const toMirror=new T.Matrix4().makeRotationX(Math.PI/2)
  const wxSeason={value:1},wxRain={value:0},wxKind={value:0},wxClock={value:0}
  const wxProjection={value:new T.Matrix4()},wxMirror={value:null},wxScale={value:1}
  const wxWind={value:0},wxTime={value:0},wxCloud={value:0}
  const uniforms={wxWind,wxTime,wxCloud,wxSeason,wxRain,wxKind,wxClock,wxScale,wxProjection,wxMirror,wxNight:skyU.night}
  const foliage=weatherSurfaces({...options,uniforms})
  const sound=cicadas()
  const environment=ambience(camera,options.shore,options.elevation)
  const wind=document.getElementById('windMotion')
  let previous=0
  const panel=document.getElementById('climate')
  const open=document.getElementById('weatherBtn')
  const seasons=['spring','summer','autumn','winter']
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  let season='summer',weather='clear',flakes,mirror,reflected=-Infinity
  const params=new URLSearchParams(location.hash.slice(1))
  if(seasons.includes(params.get('season')))season=params.get('season')
  if(['rain','clear','snow'].includes(params.get('weather')))weather=params.get('weather')
  if(weather==='snow')season='winter'
  const fall=document.getElementById('fallMotion')
  wind.checked=fall.checked=!motion.matches
  function apply(){
    wxSeason.value=seasons.indexOf(season)
    wxRain.value=Number(weather==='rain')
    wxKind.value=weather==='rain'?3:weather==='snow'?2:season==='spring'?1:season==='autumn'?4:0
    foliage(wxSeason.value)
    for(const button of panel.querySelectorAll('[data-season],[data-weather]')){
      button.setAttribute('aria-pressed',String(button.dataset.season===season||button.dataset.weather===weather))
    }
    document.getElementById('cicadas').parentElement.hidden=season!=='summer'||weather!=='clear'
    document.getElementById('weatherSummary').textContent=panel.querySelector('[data-season][aria-pressed=true]').textContent+' · '+panel.querySelector('[data-weather][aria-pressed=true]').textContent
    open.dataset.season=season
    open.dataset.weather=weather
    if(wxKind.value&&!flakes){
      flakes=precipitation(small,uniforms)
      scene.add(flakes)
    }
    if(flakes){
      flakes.visible=!!wxKind.value&&fall.checked
      flakes.geometry.setDrawRange(0,Math.floor(flakes.geometry.attributes.position.count*([0,.32,.79,1,.17][wxKind.value])))
    }
    if(!wxRain.value&&mirror){
      mirror.dispose();mirror.geometry.dispose();mirror=null;wxMirror.value=null
    }
    reflected=-Infinity
    refresh(wxRain.value)
    sound(season==='summer'&&weather==='clear'&&skyU.night.value<.32)
  }
  open.onclick=()=>{
    options.prepare()
    panel.showModal()
  }
  panel.querySelector('[data-close]').onclick=()=>panel.close()
  panel.onclick=e=>{
    if(e.target===panel){
      const r=panel.getBoundingClientRect()
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close()
    }
  }
  for(const button of panel.querySelectorAll('[data-season]'))button.onclick=()=>{
    season=button.dataset.season
    weather=season==='winter'?'snow':'clear'
    apply()
  }
  for(const button of panel.querySelectorAll('[data-weather]'))button.onclick=()=>{
    weather=button.dataset.weather
    if(weather==='snow')season='winter'
    apply()
  }
  wind.onchange=fall.onchange=apply
  motion.addEventListener('change',()=>{
    wind.checked=fall.checked=!motion.matches
    apply()
  })
  apply()

  // Sample a single low-resolution plane at the local ground elevation.
  // Skip the terrain and the lake to avoid recursive reflections.
  function reflect(now,moved){
    if(!mirror){
      mirror=new Reflector(new T.PlaneGeometry(1,1),{textureWidth:small?320:576,textureHeight:small?224:384,multisample:0})
      mirror.rotation.x=-Math.PI/2
      wxMirror.value=mirror.getRenderTarget().texture
    }
    if(now-reflected<(small?210:105)||(!moved&&now-reflected<900))return
    const {x,y,z}=camera.position
    const height=Math.min(y-.1,level(x,z))
    mirror.position.y=height;mirror.updateMatrixWorld()
    const hidden=water?.isReflector?[ground,water]:[ground]
    const visible=hidden.map(o=>o.visible)
    try{
      hidden.forEach(o=>o.visible=false)
      mirror.onBeforeRender(renderer,scene,camera)
      wxProjection.value.copy(mirror.material.uniforms.textureMatrix.value)
        .multiply(toMirror)
      reflected=now
    }finally{hidden.forEach((o,i)=>o.visible=visible[i])}
  }
  return {
    uniforms,
    get suffix(){return season==='summer'&&weather==='clear'?'':'&season='+season+'&weather='+weather},
    due(ms){return (wind.checked&&ms>=(small?80:50))||(fall.checked&&wxKind.value!==0&&ms>=(small?50:33))},
    tick(now,moved){
      const dt=Math.min(.18,(now-previous)*.001)
      previous=now
      const breeze=weather==='rain'?1.65:weather==='snow' ? .82 : 1
      wxWind.value=wind.checked?breeze:0
      if(wind.checked){
        wxTime.value+=dt
        wxCloud.value+=dt*breeze
      }
      environment(season,weather,skyU.night.value<.32)
      wxClock.value=fall.checked?now*.001:-1
      wxScale.value=Math.max(.8,Math.min(1.8,renderer.getPixelRatio()))
      sound(season==='summer'&&weather==='clear'&&skyU.night.value<.32)
      if(wxRain.value)reflect(now,moved)
    }
  }
}
