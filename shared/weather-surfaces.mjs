import {branches,snowTexture,snowShader,groundSnow} from './winter.mjs'
import * as T from 'three'
import {surfaceGrain,patina,paving,finishPaving} from './surface-detail.mjs'

// Keep the campus-specific lighting, maps and normal corrections intact.
function extend(material,key,patch){
  const base=material.onBeforeCompile,cache=material.customProgramCacheKey()
  material.onBeforeCompile=function(shader,renderer){
    base.call(this,shader,renderer)
    patch(shader)
  }
  material.customProgramCacheKey=()=>cache+'-weather-'+key
}

// One soft footprint per deciduous crown. Ground UVs use the same campus
// coordinates as the tree instances, independent of camera distance and LOD.
function leafCover(scene,woods){
  const size=768,span=1536
  const canvas=document.createElement('canvas'),brush=document.createElement('canvas')
  canvas.width=canvas.height=size
  brush.width=brush.height=64
  const ctx=canvas.getContext('2d'),pen=brush.getContext('2d')
  const gradient=pen.createRadialGradient(32,32,0,32,32,32)
  gradient.addColorStop(0,'#fff')
  gradient.addColorStop(.42,'rgba(255,255,255,.76)')
  gradient.addColorStop(1,'rgba(255,255,255,0)')
  pen.fillStyle=gradient;pen.fillRect(0,0,64,64)
  ctx.translate(size/2,size/2);ctx.scale(size/span,size/span)
  const visited=new Set()
  scene.traverse(mesh=>{
    const type=woods.indexOf(mesh.material)
    if(!mesh.isInstancedMesh||type<0||type===4)return
    const a=mesh.instanceMatrix.array
    for(let i=0;i<a.length;i+=16){
      const h=Math.abs(a[i+5]),x=a[i+12],z=a[i+14]
      if(h<3.2)continue
      const key=Math.round(x*10)*20000+Math.round(z*10)
      if(visited.has(key))continue
      visited.add(key)
      const r=Math.min(14,h*.81+1.9)
      ctx.drawImage(brush,x-r+1.1,z-r+.48,r*2,r*2)
    }
  })
  const texture=new T.CanvasTexture(canvas)
  texture.flipY=false
  return texture
}

const rings=`
float wxHash(vec2 p){
 vec3 t=fract(p.xyx*vec3(.1031,.11369,.13787));
 t+=dot(t,t.yzx+19.19);
 return fract((t.x+t.y)*t.z);
}
float wxRings(vec2 p,float t){
 if(t<0.)return 0.;
 vec2 id=floor(p);
 float seed=wxHash(id);
 float age=fract(t*1.34+seed*11.);
 vec2 d=fract(p)-.28-.44*vec2(seed,wxHash(id+12.));
 float r=length(d)-.25*age;
 return (1.-smoothstep(.004,.018,abs(r)))*(1.-age)*smoothstep(0.,.12,age);
}`

export function weatherSurfaces({scene,sky,skyU,ground,woods,water,uniforms}){
  const originals=woods.map(m=>m.map),bare=[]
  const grain={value:surfaceGrain()}
  const cover={value:null},snow={value:null}
  const bind=s=>Object.assign(s.uniforms,uniforms)
  woods.forEach((m,k)=>extend(m,'tree'+k,s=>{
    bind(s)
    s.uniforms.wxNeedles={value:originals[k]}
    s.uniforms.wxSnow=snow
    // All crossed planes of a crown share a seed, including the overhead plane.
    s.vertexShader='uniform float wxTime,wxWind; varying vec2 wxTree;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      wxTree=vec2(.5,1.);
      #ifdef USE_INSTANCING
        vec2 root=instanceMatrix[3].xz;
        vec3 hash3=fract(root.xyx*vec3(.1031,.11369,.13787));
        hash3+=dot(hash3,hash3.yzx+19.19);
        wxTree.x=fract((hash3.x+hash3.y)*hash3.z);
        wxTree.y=smoothstep(2.1,3.2,length(instanceMatrix[1].xyz));
        // Travelling gusts move neighbouring crowns together. Anchor the lower edge.
        float phase=wxTime*1.58-dot(root,vec2(.084,.041));
        float sway=.34+.46*sin(phase)+.21*sin(phase*1.7+wxTree.x*3.);
        vec2 windOffset=vec2(1.,.42)*sway+vec2(.075,-.14)*sin(wxTime*3.4+wxTree.x*16.+uv.x);
        float flex=${k===5?'(1.-uv.y)*(1.-uv.y)':'uv.y*uv.y'};
        vec3 bend=vec3(windOffset.x,0.,windOffset.y)*wxWind*flex*length(instanceMatrix[1].xyz)*.038;
        // Convert world displacement back into the scaled card's local axes.
        mat3 basis=mat3(instanceMatrix);
        transformed+=(bend*basis)/max(vec3(.0001),vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
      #endif
    `)
    s.fragmentShader='varying vec2 wxTree; uniform float wxSeason; uniform sampler2D wxNeedles,wxSnow;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      // Shrubs share the tall tree material but keep their foliage in winter.
      if(wxSeason>2.5&&wxTree.y<.5)diffuseColor=texture2D(wxNeedles,vMapUv);
    `).replace('#include <color_fragment>',`
      #include <color_fragment>
      float lightness=dot(diffuseColor.rgb,vec3(.27,.62,.11));
      if(wxSeason<.5){
        ${k===0||k===3?`
          vec3 blossom=mix(vec3(.57,.13,.23),vec3(1.,.79,.83),smoothstep(.018,.38,lightness));
          diffuseColor.rgb=mix(diffuseColor.rgb*.66,blossom,.58+.38*smoothstep(.12,.42,lightness));`:
          'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.87,1.45,.31)*lightness,.66)*1.25;'}
      }else if(wxSeason>1.5&&wxSeason<2.5){
        float treeSeed=wxTree.x;
        float glow=smoothstep(.025,.37,lightness);
        float sunlit=clamp(.66*glow+.21*vMapUv.y+.13*fract(treeSeed*13.),0.,1.);
        vec3 gold=mix(vec3(.76,.422,.034),vec3(1.,.826,.196),sunlit);
        vec3 ochre=mix(vec3(.54,.238,.032),vec3(1.,.545,.096),sunlit);
        vec3 maple=mix(vec3(.41,.057,.021),vec3(.88,.193,.054),sunlit);
        vec3 autumn=mix(ochre,gold,smoothstep(.13,.59,treeSeed));
        if(treeSeed<${k===1?'.24':'.035'})autumn=maple;
        if(treeSeed>.90)autumn=mix(gold,vec3(.39,.43,.092),.7-.4*glow);
        autumn*=clamp(.12+lightness*2.56,.09,1.13);
        vec3 evergreen=diffuseColor.rgb*vec3(1.04,.94,.92);
        ${k===4?'autumn=evergreen;':k===5?'autumn=mix(evergreen,gold*(.09+lightness*1.76),.68);':''}
        diffuseColor.rgb=mix(evergreen,autumn,wxTree.y);
      }else if(wxSeason>2.5){
        if(${k===4?'true':'wxTree.y<.5'}){
          float tip=smoothstep(.22,.86,vMapUv.y);
          float clumps=texture2D(wxSnow,vMapUv*vec2(.085,.17)+wxTree.x).r;
          float ice=smoothstep(.18,.40,lightness+tip*.10+clumps*.19);
          vec3 pine=diffuseColor.rgb*vec3(.62,.77,1.03);
          diffuseColor.rgb=mix(pine,vec3(.67,.76,.83),ice*(.24+.55*tip));
        }else{
          // Remove the green instance tint from bare wood and snowy boughs.
          float bark=dot(diffuseColor.rgb,vec3(.3,.56,.14));
          diffuseColor.rgb=mix(vec3(1.07,.91,.82),vec3(.94,1.,1.06),smoothstep(.13,.47,bark))*bark;
        }
      }
    `)
  }))
  const surfaces=new Set(),vines=new Set()
  scene.traverse(obj=>{
    const m=obj.material
    if(m?.userData?.deciduous){vines.add(m);return}
    if(obj!==ground&&(m?.isMeshLambertMaterial||m?.isMeshStandardMaterial)&&!m.alphaTest&&!m.transparent&&!m.userData.glazing)surfaces.add(m)
  })
  for(const m of surfaces)extend(m,'snow',s=>{
    // Some plaza materials delegate to another material's compilation hook.
    if(s.vertexShader.includes('varying vec3 wxSurface;'))return
    bind(s)
    s.uniforms.wxSnow=snow
    s.uniforms.wxGrain=grain
    const varying='varying float wxWall,wxBase,wxUp; varying vec3 wxSurface;\n'
    s.vertexShader=varying+s.vertexShader.replace('#include <defaultnormal_vertex>',`
      #include <defaultnormal_vertex>
      wxUp=inverseTransformDirection(normalize(transformedNormal),viewMatrix).y;
      #ifdef DOUBLE_SIDED
        wxUp=abs(wxUp);
      #endif
    `).replace('#include <project_vertex>',`
      vec4 surfacePoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        surfacePoint=instanceMatrix*surfacePoint;
      #endif
      wxSurface=(modelMatrix*surfacePoint).xyz;
      wxWall=1.-smoothstep(.045,.29,abs(wxUp));
      wxBase=max(0.,wxSurface.y);
      #ifdef USE_INSTANCING
        float pieceHeight=length(instanceMatrix[1].xyz);
        wxWall*=smoothstep(1.25,2.85,pieceHeight)*smoothstep(.8,2.,max(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz)));
        wxBase=max(0.,(position.y+.5)*pieceHeight);
      #endif
      #include <project_vertex>
    `)
    s.fragmentShader=varying+snowShader+'uniform sampler2D wxGrain; uniform float wxSeason,wxRain;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`
      #include <alphatest_fragment>
      ${patina}
      if(wxSeason>2.5&&wxUp>.43){
        float mound=wxDrifts(wxSurface.xz+wxSurface.y*.13);
        float retention=smoothstep(.50,.91,wxUp+.23*(mound-.5));
        float amount=retention*(.29+.68*smoothstep(.19,.53,mound-.19*wxRain));
        diffuseColor.rgb=mix(diffuseColor.rgb,wxSnowColor(.22+.68*mound),amount);
      }
    `)
  })

  extend(ground.material,'terrain',s=>{
    bind(s)
    s.uniforms.wxHorizon=skyU.horizon
    s.uniforms.wxGrain=grain
    s.uniforms.wxLeafCover=cover
    s.uniforms.wxSnow=snow
    s.vertexShader='varying vec3 wxWorld;\n'+s.vertexShader.replace('#include <project_vertex>',`
      wxWorld=(modelMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>`)
    s.fragmentShader=`
      varying vec3 wxWorld;
      uniform float wxSeason,wxRain,wxClock;
      uniform vec3 wxHorizon;
      uniform sampler2D wxMirror,wxLeafCover,wxGrain;
      uniform mat4 wxProjection;
      ${rings}
      ${snowShader}
    `+s.fragmentShader.replace('#include <alphatest_fragment>',`
      #include <alphatest_fragment>
      vec2 roadP=wxWorld.xz;
      float lawn=smoothstep(.008,.048,diffuseColor.g-diffuseColor.r);
      float closeUp=1.-smoothstep(25.,105.,distance(wxWorld,cameraPosition));
      ${paving}
      if(wxSeason<.5)diffuseColor.rgb*=mix(vec3(1.),vec3(1.21,1.29,.86),lawn);
      if(wxSeason>2.5){
        ${groundSnow}
      }
      if(wxSeason>1.5&&wxSeason<2.5){
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.19,.96,.79),lawn);
        vec2 grid=mat2(.8,-.6,.6,.8)*roadP*2.9;
        float underTree=texture2D(wxLeafCover,roadP/1536.+.5).a;
        float drift=.5+.25*sin(roadP.x*2.4+sin(roadP.y))+.25*cos(roadP.y*1.6+roadP.x);
        float density=.025+underTree*(.17+.68*drift);
        float seed=wxHash(floor(grid));
        vec2 d=fract(grid)-.24-.52*vec2(seed,wxHash(floor(grid)+9.));
        float a=seed*39.;
        d=mat2(cos(a),sin(a),-sin(a),cos(a))*d;
        float angle=atan(d.y,d.x);
        float leafShape=seed>.73 ? length(d)+.036*cos(5.*angle)+.016*cos(10.*angle)
                                 : length(d*vec2(1.,1.55))+.024*cos(angle);
        float size=.11+.074*fract(seed*37.);
        float mask=(1.-smoothstep(size*.68,size,leafShape))*step(1.-density,seed)*closeUp;
        vec3 fallen=mix(vec3(.37,.135,.022),vec3(.89,.571,.076),fract(seed*21.));
        diffuseColor.rgb=mix(diffuseColor.rgb,fallen,mask*.88);
      }
      float wet=wxRain*(1.-lawn*.97);
      diffuseColor.rgb*=1.-wet*.42;
    `).replace('#include <opaque_fragment>',`
      if(wet>.01){
        vec4 mirrored=wxProjection*vec4(roadP.x,0.,roadP.y,1.);
        float rings=wxRings(roadP*1.46,wxClock)*closeUp;
        vec2 uv=mirrored.xy/max(.001,mirrored.w);
        uv.y+=.0018*sin(roadP.y*36.+wxClock*2.)+.009*rings;
        vec3 reflection=wxHorizon*.72;
        if(mirrored.w>0.&&all(greaterThan(uv,vec2(.0)))&&all(lessThan(uv,vec2(1.))))
          reflection=texture2D(wxMirror,uv).rgb;
        float grazing=1.-abs(normalize(cameraPosition-wxWorld).y);
        float puddle=smoothstep(-.35,1.25,sin(roadP.x*1.25+sin(roadP.y))+sin(roadP.y*1.73+roadP.x*.48));
        outgoingLight=mix(outgoingLight,reflection,wet*(.055+.21*grazing+.235*puddle));
        outgoingLight+=wet*rings*(.18+.2*wxHorizon);
      }
      #include <opaque_fragment>`)
    finishPaving(s)
  })

  bind(sky.material)
  sky.material.fragmentShader='uniform float wxRain,wxSeason;\n'+sky.material.fragmentShader.replace('gl_FragColor=vec4(col,1.);',`
    if(wxSeason>2.5)col=mix(col,horizon*1.12,.39);
    if(wxRain>.0)col=mix(col,horizon*(.37+.42*fbm(v.xz*4.1-wxCloud*vec2(.033,.014))),.91);
    gl_FragColor=vec4(col,1.);`)
  if(water){
    const m=water.material
    bind(m)
    const point=water.isReflector?'wp':'wp.xz'
    m.fragmentShader='uniform float wxRain,wxSeason,wxClock;\n'+rings+'\n'+m.fragmentShader.replace('#include <tonemapping_fragment>',`
      vec2 wxP=${point};
      if(wxRain>.0)gl_FragColor.rgb+=vec3(.33,.42,.47)*wxRings(wxP*.95,wxClock)*(1.-.8*night);
      else if(wxSeason==1.){
        // Reuse the three moving wave fields so specular flecks follow the
        // ripples instead of forming periodic bands in aerial photographs.
        float glint=.26*w1+.33*w2+.41*w3;
        float resolved=1.-smoothstep(.085,.72,length(fwidth(wxP)));
        gl_FragColor.rgb+=vec3(.27,.25,.17)*smoothstep(.745,.96,glint)*(1.-night)*resolved;
      }
      #include <tonemapping_fragment>`)
  }
  return season=>{
    if((season===2||season===3)&&!cover.value)cover.value=leafCover(scene,woods)
    if(season===3&&!snow.value)snow.value=snowTexture()
    for(const material of vines)material.visible=season!==3
    woods.forEach((m,k)=>{
      if(k<5)m.alphaTest=season===1 ? .27 : season===3 ? .22 : .38
      m.map=season===3&&k!==4?(bare[k]??=branches(k)):originals[k]
    })
  }
}
