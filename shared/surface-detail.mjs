import * as T from 'three'

// Tileable aggregate, roughness and shallow relief. Mipmaps suppress sparkling
// on roads as the camera lifts above the campus.
export function surfaceGrain(){
  const n=256,bytes=new Uint8Array(n*n*4)
  let seed=94387
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<bytes.length;i+=4){
    const grit=random(),stone=random()
    bytes[i]=grit*255
    bytes[i+1]=stone*255
    bytes[i+2]=(grit*.52+stone*.28+random()*.2)*255
    bytes[i+3]=255
  }
  const tex=new T.DataTexture(bytes,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return tex
}

export const paving=`
  float chroma=max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b)-min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b);
  float stoneMask=(1.-lawn)*(1.-smoothstep(.235,.38,chroma));
  float slab=stoneMask*smoothstep(.21,.44,diffuseColor.r);
  vec2 paveUV=roadP*vec2(1.333333,2.666667);
  vec2 jointWidth=max(fwidth(paveUV),vec2(.0001));
  vec2 groove=abs(fract(paveUV)-.5);
  vec2 bevel=1.-smoothstep(vec2(.002),vec2(.012)+jointWidth,groove);
  float joint=max(bevel.x,bevel.y)*(1.-smoothstep(.08,.4,max(jointWidth.x,jointWidth.y)));
  vec3 grit=texture2D(wxGrain,roadP*.43).rgb-.5;
  float patches=texture2D(wxGrain,roadP*.0037).b-.5;
  float flecks=texture2D(wxGrain,roadP*.175).b-.5;
  float pavingDetail=closeUp*stoneMask*(1.-.64*step(2.5,wxSeason));
  float grout=slab*joint*pavingDetail;
  float stoneTone=wxHash(floor(paveUV+.5))-.5;
  diffuseColor.rgb*=1.+pavingDetail*(.18*patches+.21*flecks+mix(.34,.13,slab)*grit.b+.08*slab*stoneTone)-.39*grout-.055*pavingDetail;
  float pavementRelief=pavingDetail*(.0024*grit.b+.0018*flecks+.0015*slab*stoneTone)-grout*.004;
`

// Bump derivatives in view space follow each campus's terrain slope.
export function finishPaving(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=mix(.94,mix(.81,.65,slab)+grit.r*.15,pavingDetail);
    roughnessFactor=mix(roughnessFactor,.32,wet*.82);
    roughnessFactor+=.08*grout;
  `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 sx=dFdx(-vViewPosition),sz=dFdy(-vViewPosition);
    vec3 rx=cross(sz,normal),rz=cross(normal,sx);
    float det=dot(sx,rx);
    vec3 incline=sign(det)*(dFdx(pavementRelief)*rx+dFdy(pavementRelief)*rz)/max(abs(det),.000001);
    normal=normalize(normal-clamp(incline,vec3(-.28),vec3(.28)));
  `)
}

// Vertical mineral streaks, splash marks at the foot of walls and faint
// differences between neighbouring masonry courses. Leave glass untouched.
export const patina=`
  float wallFade=(1.-smoothstep(16.,95.,distance(cameraPosition,wxSurface)))*wxWall;
  if(wallFade>.001){
    vec2 face=vec2(wxSurface.x*.91+wxSurface.z*1.13,wxSurface.y);
    float stains=texture2D(wxGrain,face*vec2(.026,.0015)).g;
    float mineral=texture2D(wxGrain,face*.003).r;
    float pinholes=texture2D(wxGrain,face*.52).b-.5;
    float trails=smoothstep(.54,.9,stains)*smoothstep(.28,.79,mineral);
    float splash=1.-smoothstep(.07,.95,wxBase+.33*(mineral-.5));
    float strength=(.115*trails+.095*splash)*(1.+.48*wxRain);
    diffuseColor.rgb*=1.+wallFade*(.10*pinholes+.061*(mineral-.5)-strength*vec3(.94,1.,1.14));
  }
`
