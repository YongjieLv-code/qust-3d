import * as T from 'three'

const Q_NOISE = `
float qHash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float qNoise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(qHash(i),qHash(i+vec2(1.,0.)),f.x),mix(qHash(i+vec2(0.,1.)),qHash(i+1.),f.x),f.y);
}
`

// Adds zero-drawcall world-space masonry micro-texture, subtle ground/eave AO, and sky fill shading.
export function enhanceSurface(material, skyU, opts = {}) {
 const {
  seam = false,
  seamW = 2.4,
  seamH = 1.45,
  seamAmt = 0.13,
  grain = 0.045,
  ao = 0.15,
  eaveAO = 0.14,
  aoY = 0,
  aoSpan = 2.4,
  sheen = 0.08,
  key = 'q_surf',
  software = false
 } = opts
 if (software) return material
 material.onBeforeCompile = shader => {
  shader.uniforms.qSunDir = skyU.sunDir
  shader.uniforms.qNight = skyU.night
  shader.uniforms.qHorizon = skyU.horizon
  shader.vertexShader = 'varying vec3 vQWorldPos;\nvarying vec3 vQWorldNorm;\n' +
   shader.vertexShader.replace('#include <project_vertex>', `
    vec4 qWp=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     qWp=instanceMatrix*qWp;
    #endif
    qWp=modelMatrix*qWp;
    vQWorldPos=qWp.xyz;
    vec3 qWn=objectNormal;
    #ifdef USE_INSTANCING
     qWn=mat3(instanceMatrix)*qWn;
    #endif
    vQWorldNorm=normalize(mat3(modelMatrix)*qWn);
    #include <project_vertex>`)
  shader.fragmentShader = 'varying vec3 vQWorldPos;\nvarying vec3 vQWorldNorm;\nuniform vec3 qSunDir,qHorizon;\nuniform float qNight;\n' +
   Q_NOISE +
   shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    vec3 qN=normalize(vQWorldNorm);
    vec3 qAN=abs(qN);
    vec2 qUV=qAN.y>.6?vQWorldPos.xz:(qAN.z>qAN.x?vQWorldPos.xy:vQWorldPos.zy);
    vec2 qFw=max(fwidth(qUV),vec2(.001));
    float qNear=1.-smoothstep(.04,.55,max(qFw.x,qFw.y));
    float qG=(qNoise(qUV*2.6)-.5)*${grain.toFixed(4)}+(qNoise(qUV*13.5)-.5)*${(grain * 0.55).toFixed(4)};
    float qMod=1.+qG*qNear;
    ${seam ? `
    if(qAN.y<.45){
     vec2 qCell=vec2(qUV.x/${seamW.toFixed(3)},qUV.y/${seamH.toFixed(3)});
     vec2 qCfw=max(fwidth(qCell),vec2(.0004));
     vec2 qEdge=abs(fract(qCell+.5)-.5);
     vec2 qLn=1.-smoothstep(vec2(.004),vec2(.008)+.65*qCfw,qEdge);
     float qVis=1.-smoothstep(.02,.2,max(qCfw.x,qCfw.y));
     float qTile=(qHash(floor(qCell))-.5)*.036;
     qMod*=1.+qTile*qVis-max(qLn.x,qLn.y)*qVis*${seamAmt.toFixed(4)};
    }` : ''}
    ${ao > 0 ? `
    float qWallAO=mix(1.-${ao.toFixed(4)},1.,smoothstep(${aoY.toFixed(2)},${(aoY + aoSpan).toFixed(2)},vQWorldPos.y));
    qMod*=mix(1.,qWallAO,1.-qAN.y*.75);` : ''}
    ${eaveAO > 0 ? `
    qMod*=mix(1.,1.-${eaveAO.toFixed(4)},smoothstep(.05,-.55,qN.y));` : ''}
    diffuseColor.rgb*=qMod;
   `).replace('#include <opaque_fragment>', `
    vec3 qView=normalize(cameraPosition-vQWorldPos);
    vec3 qWnF=normalize(vQWorldNorm);
    float qNdotL=dot(qWnF,normalize(qSunDir));
    float qShade=smoothstep(.25,-.35,qNdotL);
    vec3 qCoolFill=mix(vec3(.024,.044,.072),vec3(.012,.024,.055),qNight);
    outgoingLight+=diffuseColor.rgb*qCoolFill*qShade*(.55+.45*max(0.,qWnF.y));
    ${sheen > 0 ? `
    vec3 qHalf=normalize(normalize(qSunDir)+qView);
    float qSpec=pow(max(0.,dot(qWnF,qHalf)),26.)*max(0.,qNdotL)*(1.-.82*qNight);
    outgoingLight+=vec3(1.,.95,.88)*qSpec*${sheen.toFixed(4)};` : ''}
    #include <opaque_fragment>`)
 }
 material.customProgramCacheKey = () => key + (seam ? '_s' : '') + (software ? '_sw' : '')
 return material
}

// Upgraded architectural glazing: sky reflection, sun specular glint, and multi-kelvin night rooms.
export function enhanceWindow(material, skyU, opts = {}) {
 material.userData.glazing = true
 const {
  lit = 0,
  dim = 0,
  tint = [0.40, 0.63, 0.80],
  reflBase = 0.22,
  reflFres = 0.44,
  key = 'q_win'
 } = opts
 material.onBeforeCompile = shader => {
  shader.uniforms.qEnv = skyU.env
  shader.uniforms.qCloud = skyU.wxCloud || {value:0}
  shader.uniforms.qRain = skyU.wxRain || {value:0}
  shader.uniforms.qHorizon = skyU.horizon
  shader.uniforms.qNight = skyU.night
  shader.uniforms.qGlow = skyU.roomGlow || skyU.night
  shader.uniforms.qSunDir = skyU.sunDir
  shader.uniforms.qSunTint = skyU.sunTint || { value: new T.Color('#fff2dc') }
  shader.vertexShader = 'varying vec3 vQWPos;\n' +
   shader.vertexShader.replace('#include <project_vertex>', `
    vec4 qWp=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     qWp=instanceMatrix*qWp;
    #endif
    vQWPos=(modelMatrix*qWp).xyz;
    #include <project_vertex>`)
  shader.fragmentShader = 'varying vec3 vQWPos;\nuniform sampler2D qEnv;\nuniform float qNight,qGlow,qCloud,qRain;uniform vec3 qHorizon;\nuniform vec3 qSunDir,qSunTint;\n' +
   Q_NOISE +
   shader.fragmentShader.replace('#include <opaque_fragment>', `
    vec3 qEye=normalize(vViewPosition);
    vec3 qDir=inverseTransformDirection(reflect(-qEye,normal),viewMatrix);
    float qInc=1.-abs(dot(qEye,normal));
    // Follow the same moving sky as the dome. Small pane-to-pane variations
    // keep broad curtain walls from behaving as a single perfect mirror.
    float pane=qHash(floor(vec2((vQWPos.x+vQWPos.z)*.52,vQWPos.y*.32)));
    vec3 skyRay=normalize(qDir-vec3(.13,0.,.055)*max(qDir.y,0.)*sin(qCloud*.032));
    vec2 qUv=vec2(fract(atan(skyRay.z,skyRay.x)/6.283185+.19-qCloud*.0035),
                  .5+asin(clamp(skyRay.y,-.999,.999))/3.141592+.003*(pane-.5));
    vec3 qSky=texture2D(qEnv,qUv).rgb*vec3(${tint[0]},${tint[1]},${tint[2]});
    float qSheen=(${reflBase.toFixed(3)}+${reflFres.toFixed(3)}*pow(qInc,2.8))*(1.-.86*qNight)*smoothstep(-.15,.30,qDir.y);
    qSky=mix(qSky,qHorizon*.48,qRain*.78);
    qSky=mix(qHorizon*vec3(.48,.57,.66),qSky,smoothstep(-.12,.18,qDir.y));
    float fresnel=.055+.945*pow(qInc,5.);
    float reflection=clamp(qSheen*1.3+fresnel*.34+.11*(1.-qNight),0.,.87);
    outgoingLight=mix(outgoingLight,qSky*(.91+.17*pane),reflection);
    float qSunGlint=pow(max(0.,dot(qDir,normalize(qSunDir))),130.)*(1.-.85*qNight);
    outgoingLight+=qSunTint*qSunGlint*(.62+.93*qInc)*(1.-.91*qRain);
    ${lit > 0 || dim > 0 ? `
    vec2 qRoom=floor(vec2((vQWPos.x+vQWPos.z)*.52,vQWPos.y*.32));
    float qPick=qHash(qRoom);
    float qGrad=.68+.32*fract(vQWPos.y*.32);
    vec3 qKelvin=qPick<.54?vec3(1.,.70,.33):qPick<.80?vec3(1.,.85,.56):vec3(.82,.92,1.);
    float qRoomPow=${lit > 0 ? lit.toFixed(3) + '*(.72+.48*qHash(qRoom+3.7))' : dim.toFixed(3) + '*(.45+.55*qHash(qRoom+9.1))'};
    outgoingLight+=qKelvin*qRoomPow*qGrad*qGlow;` : ''}
    #include <opaque_fragment>`)
 }
 material.customProgramCacheKey = () => key
 return material
}

// Texel-snapped focused shadow frustum for sharp walking and close-up architectural shadows.
export function createShadowFocuser(sun, full, shadowSize, renderer, isSmall) {
 const fullSpan = Math.max(full.right - full.left, full.top - full.bottom) * 0.5
 const last = { cx: full.cx, cy: full.cy, cz: full.cz, span: fullSpan, mode: 'full' }
 const dir = new T.Vector3(), offset = new T.Vector3()
 return function updateShadow(walkActive, x, y, z, radius, force = false) {
  let mode = 'full', span = fullSpan, tx = full.cx, ty = full.cy, tz = full.cz
  if (walkActive) {
   mode = 'walk'
   span = isSmall ? 68 : 92
   tx = x; ty = y; tz = z
  } else if (radius < 260) {
   mode = 'near'
   span = T.MathUtils.clamp(radius * 1.12 + 32, isSmall ? 84 : 96, fullSpan)
   tx = x; ty = y; tz = z
  }
  const moved = Math.hypot(tx - last.cx, tz - last.cz)
  const spanDiff = Math.abs(span - last.span) / Math.max(1, last.span)
  if (!force && last.size === sun.shadow.mapSize.x && mode === last.mode && spanDiff < 0.14 && moved < span * 0.16) return false
  // Snap target to shadow-map texel grid to suppress edge swimming.
  const texel = (span * 2) / Math.max(512, sun.shadow.mapSize.x || shadowSize)
  const sx = mode === 'full' ? full.cx : Math.round(tx / texel) * texel
  const sy = mode === 'full' ? full.cy : ty
  const sz = mode === 'full' ? full.cz : Math.round(tz / texel) * texel
  offset.copy(sun.position).sub(sun.target.position)
  if (offset.lengthSq() < 1) offset.set(-400, 600, 400)
  sun.target.position.set(sx, sy, sz)
  sun.position.copy(sun.target.position).add(offset)
  const cam = sun.shadow.camera
  if (mode === 'full') {
   cam.left = full.left; cam.right = full.right
   cam.top = full.top; cam.bottom = full.bottom
  } else {
   cam.left = -span; cam.right = span
   cam.top = span; cam.bottom = -span
  }
  cam.updateProjectionMatrix()
  sun.target.updateMatrixWorld()
  // Tighter shadow bias when frustum is zoomed in so thin balusters and eaves cast crisp shadows.
  const ratio = span / fullSpan
  sun.shadow.normalBias = T.MathUtils.clamp(.045 + texel*.48, .055, .36)
  sun.shadow.bias = -.000035 - .000077 * ratio
  renderer.shadowMap.needsUpdate = true
  last.size = sun.shadow.mapSize.x; last.cx = sx; last.cy = sy; last.cz = sz; last.span = span; last.mode = mode
  return true
 }
}

// Continuous solar position at latitude ~36.1N (Qingdao / Gaomi).
export function computeSolarPosition(hour, latDeg = 36.15, declDeg = 14.8) {
 const PI = Math.PI, TAU = PI * 2
 const lat = latDeg * PI / 180, decl = declDeg * PI / 180
 const omega = ((hour + 0.025) - 12) * 15 * PI / 180
 const sinAlt = T.MathUtils.clamp(Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(omega), -0.98, 0.99)
 const alt = Math.asin(sinAlt)
 const cosAz = T.MathUtils.clamp((Math.sin(decl) - sinAlt * Math.sin(lat)) / Math.max(0.001, Math.cos(alt) * Math.cos(lat)), -1, 1)
 let az = Math.acos(cosAz)
 if (omega > 0) az = TAU - az
 return { alt, az, altDeg: alt * 180 / PI, azDeg: az * 180 / PI }
}

export function formatHour(hour) {
 let hh = Math.floor(hour), mm = Math.round((hour - hh) * 60)
 if (mm === 60) { hh++; mm = 0 }
 return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0')
}
