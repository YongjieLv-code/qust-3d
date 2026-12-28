import * as T from 'three'

// Repeatable tree shapes: revisiting winter preserves the same silhouettes.
function randomSequence(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

export function branches(kind){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=768
  const ctx=canvas.getContext('2d'),rand=randomSequence(817+kind*379)
  ctx.scale(1.5,1.5)
  ctx.lineCap='round'
  function stroke(x,y,cx,cy,X,Y,width,color){
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.quadraticCurveTo(cx,cy,X,Y)
    ctx.lineWidth=width
    ctx.strokeStyle=color
    ctx.stroke()
  }
  // A crooked leader carries smaller side shoots at staggered intervals.
  // Snow only rests on exposed stretches, with gaps between clumps.
  function shoot(x,y,angle,len,width,order){
    const count=order===0?3:6+Math.floor(rand()*3)
    const bend=(rand()-.5)*.72
    const bark=['#55473e','#605047','#594f48','#6c5e52'][Math.floor(rand()*4)]
    let side=rand()<.5?1:-1
    for(let i=0;i<count;i++){
      const f=i/count
      const step=len/count*(.76+.45*rand())
      angle=angle*.957+bend/count+(rand()-.5)*(order>2?.29:.55)
      const X=x+Math.sin(angle)*step,Y=y-Math.cos(angle)*step
      if(X<5||X>507||Y<5||Y>507)break
      const w=Math.max(1,width*(1-.87*f))
      const cx=(x+X)*.5+(rand()-.5)*step*.22,cy=(y+Y)*.5
      stroke(x,y,cx,cy,X,Y,w,bark)
      if(w>1.8&&Math.abs(angle)>.36&&rand()<.71){
        const cap=Math.max(.95,w*(.16+rand()*.29))
        stroke(x,y-w*.43,cx,cy-w*.55,X,Y-w*.42,cap,rand()<.5?'#d4dfe7':'#f3f5f6')
      }
      if(order>0&&i<count-1&&(i>0||order<3)&&rand()<.81){
        const reach=len*(.23+.22*rand())*(1-.48*f)
        shoot(X,Y,angle+side*(.35+rand()*.81),reach,Math.max(1.2,w*(.39+rand()*.23)),order-1)
        side*=-1
      }
      x=X;y=Y
    }
  }
  if(kind===5){
    // Willow sprays grow out from the shoulders, then trail towards the lake.
    for(const sign of [-1,1]){
      for(let i=0;i<5;i++){
        const x=256+sign*(45+rand()*155),y=90+rand()*99
        const cx=256+sign*(28+rand()*79),cy=y-34-rand()*39
        stroke(256,181,cx,cy,x,y,1.7+rand()*1.15,'#706253')
        stroke(256,180,cx,cy-1.3,x,y-1.2,1.1,'#c8d4dc')
        for(let j=0;j<4;j++){
          let u=x,v=y
          const length=75+rand()*227,phase=rand()*6.28
          for(let k=0;k<6;k++){
            const X=u+sign*(7-k)*rand()+Math.sin(k*.9+phase)*7
            const Y=v+length/6
            stroke(u,v,u+sign*5,v+length/12,X,Y,1.65-.19*k,'#80705d')
            if(rand()>.65)stroke(u,v,u-13,v+17,u-7,v+39,.82,'#9b8872')
            u=X;v=Y
          }
        }
      }
    }
  }else{
    const spread=[1.04,.94,1.19,.72][kind]
    shoot(256,368,(rand()-.5)*.23,301,10,3)
    for(const side of [-1,1]){
      shoot(256,362-rand()*28,side*spread*(.66+.3*rand()),213+rand()*56,7+rand()*2,3)
      shoot(256,278-rand()*42,side*spread*(.27+.26*rand()),154+rand()*50,5+rand()*2,3)
    }
  }
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=2
  return texture
}

// A small repeating field, sampled at different scales in world space. Filtering
// keeps the snow edges still when moving between ground level and aerial views.
export function snowTexture(){
  const rand=randomSequence(419)
  const data=Uint8Array.from({length:128*128},()=>Math.floor(rand()*256))
  const map=new T.DataTexture(data,128,128,T.RedFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

export const snowShader=`
  uniform sampler2D wxSnow;
  float wxDrifts(vec2 p){
    vec2 q=mat2(.86,-.51,.51,.86)*p;
    return .50*texture2D(wxSnow,p*vec2(.0018,.0031)).r
          +.32*texture2D(wxSnow,q*.0091).r
          +.18*texture2D(wxSnow,p*.045).r;
  }
  vec3 wxSnowColor(float depth){
    return mix(vec3(.48,.58,.69),vec3(.88,.925,.965),smoothstep(.08,.91,depth));
  }
`

export const groundSnow=`
  float drift=wxDrifts(roadP);
  float shelter=texture2D(wxLeafCover,roadP/1536.+.5).a;
  // Read adjoining grass from the actual ground texture. Snow collects at
  // path margins, leaving the travelled centre mostly clear.
  vec2 offset=vec2(.00135,0.);
  vec3 verge=texture2D(map,vMapUv+offset).rgb+texture2D(map,vMapUv-offset).rgb+
             texture2D(map,vMapUv+offset.yx).rgb+texture2D(map,vMapUv-offset.yx).rgb;
  float edge=smoothstep(.032,.17,verge.g-verge.r);
  float fine=texture2D(wxSnow,roadP*.196).r-.5;
  float field=drift+.33*lawn+.19*edge-.24*shelter+.09*fine*closeUp-.16*wxRain;
  float depth=smoothstep(.55,.83,field);
  float dust=.055+.075*drift+.12*lawn;
  vec3 crystals=wxSnowColor(.41*field+.41*drift-.1*shelter+.1*fine*closeUp);
  vec3 base=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.09,.85,.69),lawn);
  diffuseColor.rgb=mix(base,crystals,mix(dust,.95,depth));
`
