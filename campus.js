import * as T from "three"
import {Reflector} from 'three/addons/objects/Reflector.js'
const $=id=>document.getElementById(id), V=T.Vector3, C=T.Color, PI=Math.PI, TAU=2*PI, sin=Math.sin,cos=Math.cos, clamp=T.MathUtils.clamp, mix=T.MathUtils.lerp
const world=$('world'), mobile=innerWidth<750, small=mobile || (navigator.deviceMemory||8)<5
const scene=new T.Scene(), camera=new T.PerspectiveCamera(44,1,.65,6500)
let renderer
try {renderer=new T.WebGLRenderer({canvas:world,antialias:true,alpha:false,powerPreference:'high-performance'})}
catch(e){$('loader').innerText='请使用支持 WebGL 2 的浏览器，并开启图形加速。';throw e}
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
const sun=new T.DirectionalLight(),hemi=new T.HemisphereLight()
scene.add(sun,hemi,sun.target);sun.castShadow=true
sun.target.position.set(-62,0,149)
const size=small?2048:4096
sun.shadow.mapSize.set(size,size);Object.assign(sun.shadow.camera,{left:-495,right:495,top:492,bottom:-492,near:5,far:2000})
sun.shadow.bias=-.00009;sun.shadow.normalBias=.31
scene.fog=new T.FogExp2(0xc5ebfa,.00145)
let seed=127821, rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),range=(lo,hi)=>mix(lo,hi,rand()),pick=a=>a[Math.floor(rand()*a.length)]
const canvas=(w,h=w)=>{let c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')}
const tex=ctx=>{let t=new T.CanvasTexture(ctx.canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t}
const mesh=(g,m,casts=true,receive=true)=>{const o=new T.Mesh(g,m);scene.add(o);o.castShadow=casts;o.receiveShadow=receive;return o}
const dimWin=new T.MeshLambertMaterial()
const lit=new T.MeshLambertMaterial(),lightWin=new T.MeshLambertMaterial(), bulbs=new T.MeshBasicMaterial()
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,28,16), rock=new T.DodecahedronGeometry(1),cyl=new T.CylinderGeometry(1,1,1,36),pine=new T.ConeGeometry(1,1,8),leaf=new T.IcosahedronGeometry(1,0)
const groups=new Map(), dummy=new T.Object3D()
function inst(g,m,color,x,y,z,w,h,d,angle=0,tilt=0,roll=0,shadow=true){
 const k=g.id+':'+m.id+':'+(shadow?1:0)
 if(!groups.has(k))groups.set(k,{g,m,shadow,items:[]})
 dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(tilt,angle,roll,'YXZ');dummy.updateMatrix()
 groups.get(k).items.push([dummy.matrix.clone(),new C(color)])
}
function batch(){
 for(const {g,m,shadow,items} of groups.values()){
 const obj=new T.InstancedMesh(g,m,items.length)
 items.forEach(([mat,col],i)=>{obj.setMatrixAt(i,mat);obj.setColorAt(i,col)})
 obj.castShadow=shadow;obj.receiveShadow=m!==bulbs && !m.transparent
 scene.add(obj)
 }groups.clear()
}
function box(x,y,z,w,h,d,c,a=0,m=lit,shadow=true){inst(cube,m,c,x,y,z,w,h,d,a,0,0,shadow)}
function disc(x,y,z,r,h,c,m=lit){inst(cyl,m,c,x,y,z,r,h,r)}
function beam(x,z,X,Z,y,width,h,col,m=lit){box((x+X)/2,y,(z+Z)/2,Math.hypot(x-X,z-Z),h,width,col,Math.atan2(z-Z,X-x),m)}
function sign(text,x,y,z,w,h,a,color='#ce332a'){
 const ctx=canvas(1024,128);ctx.font='bold 106px KaiTi,STKaiti,serif';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle=color
 Array.from(text).forEach((s,i)=>ctx.fillText(s,(i+.5)*1024/text.length,68))
 const obj=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex(ctx),transparent:true,depthWrite:false}),false,false);obj.position.set(x,y,z);obj.rotation.y=a
}
const noise=`
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){
vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=.0;float a=.52;for(int i=0;i<5;i++){v+=a*noise(p);p=mat2(1.73,1.,-1.,1.73)*p+4.3;a*=.5;}return v;}`
const skyU={horizon:{value:scene.fog.color},zenith:{value:new C()},cloud:{value:new C()},night:{value:0},sunDir:{value:new V()}}
const sky=mesh(new T.SphereGeometry(5400,40,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:skyU,vertexShader:`
varying vec3 dir;
void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
fragmentShader:`varying vec3 dir;uniform vec3 horizon,zenith,cloud,sunDir;uniform float night;
${noise}
void main(){
 vec3 v=normalize(dir);float h=max(0.,v.y);
 float s=max(0.,dot(sunDir,v));
 vec3 col=mix(horizon,zenith,1.-exp(-4.6*h));
 vec2 p=v.xz/(h+.1)*1.08;
 float c=smoothstep(.44,.72,fbm(p*vec2(.69,1.05)))*smoothstep(0.,.19,h);
 col=mix(col,cloud,c*.87);
 col+=vec3(1.,.73,.37)*(pow(s,10.)*.32+pow(s,900.)*1.6)*(1.-night);
 col+=night*step(.998,hash(floor(v.xy*600.)))*smoothstep(.08,.45,h)*.85;
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`}),false,false);sky.frustumCulled=false;sky.renderOrder=8
// Static ground artwork is baked once, including contact shadows.
const G=canvas(small?2048:4096), S=G.canvas.width/1024;G.scale(S,S);G.translate(570,370)
const rect=(x,z,w,d,c)=>{G.fillStyle=c;G.fillRect(x-w/2,z-d/2,w,d)}
function circle(x,z,r,c){G.fillStyle=c;G.beginPath();G.arc(x,z,r,0,TAU);G.fill()}
function line(points,width,color,closed=false){
 G.beginPath();points.forEach(([x,z],i)=>i?G.lineTo(x,z):G.moveTo(x,z));if(closed)G.closePath();G.strokeStyle=color;G.lineWidth=width;G.stroke()
}
function curve(points,n=60,loop=false){return new T.CatmullRomCurve3(points.map(([x,z])=>new V(x,0,z)),loop).getPoints(n).map(v=>[v.x,v.z])}
G.lineJoin='round';G.lineCap='round'
rect(-58,142,1024,1024,'#96be62')
for(let i=0;i<13000;i++)circle(range(-570,454),range(-370,654),range(1,18),pick(['#59892d12','#35652c14','#f1d76516','#c6de5524']))
function path(pts,w=5,color='#e9dfc7'){line(pts,w+1.3,'#8e9a75');line(pts,w+.64,'#faf2dd');line(pts,w,color)}
function road(pts,w=10,dash=false){
 line(pts,w+4.4,'#e0d9c6');line(pts,w+1,'#f4ecd5');line(pts,w,'#929b9f')
 if(dash){G.setLineDash([4,4]);line(pts,.36,'#fff8ca');G.setLineDash([])}
}
function shade(x,z,w,h,opacity=.45){
 G.save();G.translate(x,z);G.scale(w,h);let gradient=G.createRadialGradient(0,0,.02,0,0,1)
 gradient.addColorStop(0,'rgba(25,42,21,'+opacity+')');gradient.addColorStop(.6,'rgba(25,45,25,'+opacity*.52+')');gradient.addColorStop(1,'rgba(29,54,25,0)');G.fillStyle=gradient;G.fillRect(-1,-1,2,2);G.restore()
}
const lakePts=curve([[-37,61],[-17,49],[26,48],[49,54],[65,77],[78,131],[83,201],[80,251],[67,292],[45,316],[6,311],[-14,286],[-16,248],[-23,215],[-51,176],[-65,134],[-63,99],[-52,76]],210,true)
const coast=(scale)=>lakePts.map(([x,z])=>[10+(x-10)*scale,177+(z-177)*scale])
const west=curve([[-127,-125],[-116,-40],[-125,44],[-135,138],[-140,227],[-118,332],[-57,490]])
const east=curve([[39,-150],[71,-28],[94,61],[107,140],[113,240],[104,314],[58,472]])
const avenue=curve([[-295,36],[-295,226],[-260,391],[-201,494],[-99,535],[104,529],[195,496],[252,350],[274,156],[257,1],[221,-39],[97,-116],[-40,-162],[-231,-145],[-294,-72],[-295,36]])
road(avenue,11,true)
for(let x of [-506,321])road([[x,-375],[x,660]],26,true)
for(let z of [-230,598])road([[-572,z],[456,z]],23,true)
path(west,16);path(east,17)
for(let z of [-21,32,86,140,194,266,318,371,424,480]){
 path([[-295,z],[-119,z]],6);path([[96,z],[z>390?203:253,z]],5)
}
path([[-216,-32],[-190,232],[-155,444]],13)
path([[178,-29],[186,224],[157,440]],9)
path([[-511,228],[-141,228]],32)
for(let x=-491;x<-143;x+=6)rect(x,228,1,32,'#ccc1ab')
path([[-295,218],[-140,218]],7);path([[-295,238],[-140,238]],7)
circle(-140,228,35,'#f0e7cf');circle(-140,228,28,'#ceaf88');circle(-140,228,26,'#eee3c8');circle(-140,228,16,'#8db44d')
path(curve([[-142,228],[-101,209],[-94,147],[-88,92],[-103,54],[-92,7]]),5)
path(curve([[-140,270],[-89,258],[-54,222],[-29,213]]),5)
path(curve([[-115,346],[-70,317],[-52,291],[-59,253],[-99,210],[-75,167]]),4)
path(curve([[-150,228],[-103,177],[-68,142]]),4)
path(curve([[-96,379],[-21,343],[32,343],[93,373]]),9)
for(let z of [392,439,480])path([[-93,z],[85,z]],8)
for(let x of [-49,42])path([[x,347],[x,529]],7)
path([[-462,222],[-464,453],[-252,460]],7)
path([[-308,224],[-310,447],[-473,445]],6)
path([[-294,-76],[-130,-76],[0,-73],[169,-58]],7)
path([[0,-155],[0,0]],14)
rect(0,3,163,84,'#ede1c9')
for(let z=-38;z<45;z+=5)rect(0,z,163,.28,'#d5c8ad')
for(let x=-80;x<81;x+=6)rect(x,3,.26,84,'#d5c8ad')
path(coast(1.09),6.4)
line(lakePts,4,'#cab792');line(lakePts,1,'#93d3ba')
const shape=new T.Shape(lakePts.map(([x,z])=>new T.Vector2(x,-z)))
const lake=new Reflector(new T.ShapeGeometry(shape),{textureWidth:small?512:900,textureHeight:small?512:640,multisample:0,clipBias:.0002})
lake.rotation.x=-PI/2;lake.position.y=.32;scene.add(lake)
const lakeM=lake.material
lakeM.uniforms.water={value:new C()};lakeM.uniforms.clock={value:0}
lakeM.vertexShader='varying vec2 wp;\n'+lakeM.vertexShader.replace('vUv =','wp = position.xy;vUv =')
lakeM.fragmentShader=`varying vec2 wp;uniform vec3 water;uniform float clock;
${noise}
`+lakeM.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );',`
 vec2 p=wp*vec2(.65,2.8);
 float d=noise(p+clock*.48)+noise(p*2.1-clock*.65)-1.;
 vec2 offset=vec2(d*.0035,d*.009);
 vec4 base=texture2D(tDiffuse,vUv.xy/vUv.w+offset);
 vec3 eye=normalize(cameraPosition-vec3(wp.x,.32,-wp.y));
 float f=.35+.49*pow(1.-eye.y,3.);
 float fleck=smoothstep(.60,.92,d);
 vec3 result=mix(water*(.80+.23*noise(wp*.058)+d*.10),base.rgb,f)+fleck*vec3(.62,.83,.84)*(.12+water.g);
 `).replace('blendOverlay( base.rgb, color )','result')
const reflect=lake.onBeforeRender
let dirty=true
lake.onBeforeRender=function(...args){if(dirty){reflect.apply(this,args);dirty=false}}
const stone=['#b4a592','#e3dbc9','#a39683','#b4b5a8']
for(let i=0;i<1000;i++){
 const t=rand()*210,j=Math.floor(t),[x,z]=lakePts[j],[X,Z]=lakePts[j+1],r=range(.35,1.4)
 inst(rock,lit,pick(stone),mix(x,X,t-j)+range(-.8,.8),.38,mix(z,Z,t-j)+range(-.7,.7),r,range(.42,.93),r*.8,t,.33,0,false)
}

// Architecture. Local x runs along a facade, local z points outwards.
const ivory='#ffebce',trim='#fff5e2',red='#bd5940',blue='#266992',glass='#32789c',deep='#1e4765',roof='#bbc6ca'
function local(X,Z,a=0){
 return (x,y,z,w,h,d,c,m=lit,casts=true)=>box(X+x*cos(a)+z*sin(a),y,Z-x*sin(a)+z*cos(a),w,h,d,c,a,m,casts)
}
function pane(b,x,y,z,w,h,c=deep){
 b(x,y,z,w,h,.18,c,(u=>u<.19?lightWin:u<.43?dimWin:lit)(rand()),false)
}
function parapet(b,w,d,h,c){
 for(const i of [-1,1]){b(0,h,i*(d/2-.23),w,.95,.46,c);b(i*(w/2-.23),h,0,.46,.95,d,c)}
 b(0,h-.46,0,w-.3,.09,d-.3,roof)
}
function library(){
 shade(0,2,103,53,.64)
 for(const s of [-1,1]){
  for(let n=0;n<5;n++){
   const t=(n+.5)*6.15+10, a=-s*(t-10)*.0076
   const X=s*t, Z=-23+(t-10)**2*.0038
   const b=local(X,Z,a)
   b(0,20,0,6.65,40,17,'#518fb3')
   b(0,40,0,6.7,.98,17.6,ivory)
   b(0,40.48,0,6.7,.16,16.8,roof)
   for(const side of [1,-1]){
    const f=local(X,Z,a+(side<0?PI:0))
    for(let j=0;j<10;j++){
     for(let i=-1;i<=1;i++){
      const col=new C(pick(['#2e679a','#2d6da2','#21649c','#1e5c8a'])).lerp(new C('#68bfe9'),j*.046)
      pane(f,i*2.1,j*3.89+2,8.58,2.06,3.83,col)
     }
     f(0,j*3.89+2,8.72,6.48,.076,.08,'#a7d3df',lit,false)
     f(0,j*3.89,8.73,6.48,.115,.14,'#92bdce',lit,false)
    }
    for(let i=-1.5;i<=1.5;i++)f(i*2.1,19.7,8.71,.092,39.4,.14,'#98c0d2',lit,false)
   }
  }
  let b=local(s*42,-19,-s*.22)
  b(0,21,0,6.5,42,18.7,ivory);parapet(b,6.55,18.8,42,trim)
  for(let j=0;j<11;j++)pane(b,0,j*3.76+1.95,9.39,3.6,3.6,glass)
  b(0,21,9.54,.16,41,.24,trim)
  for(let i=-1;i<=1;i++)b(s*3.28,20,i*4,.2,38,1.6,glass)
  // Splayed reading rooms
  for(let j=0;j<3;j++){
   let X=s*(23+j*16),Z=-.6+3.2*j+1.45*j*j,a=-s*(.1+.19*j)
   b=local(X,Z,a)
   b(0,8.45,0,20,16.9,20.6,ivory)
   parapet(b,20,20.7,16.88,trim)
   for(let i=-3;i<=3;i++){
    let x=i*2.18
    for(let k=0;k<3;k++)pane(b,x,2.72+k*5.06,10.4,1.5,3.75,deep)
    b(x-.96,8.38,10.65,.44,16.72,.87,trim)
   }
   b(0,16.45,10.4,18,.88,.34,trim)
   if(j===2){
    for(let i=-1;i<2;i++){
     b(s*10.03,8.1,i*6,.28,14.15,3.78,deep)
     for(let k=0;k<8;k++)b(s*10.22,1.2+2*k,i*6,.1,.1,3.78,roof)
     b(s*10.21,8.1,i*6,.15,14.1,.13,roof)
    }
   }
   for(let i=-2;i<=2;i++)b(i*3.1,8,-10.34,1.95,13.8,.2,blue)
   b(1,17.8,1,4,1.5,4,'#dfe2da')
  }
  for(let i=0;i<4;i++){
   const a=s*(.17+i*.194),b=local(37*sin(a)+s*1,37*cos(a)-1,a)
   b(0,5.18,-6,8.1,10.36,13,ivory)
   parapet(b,8.2,1,10.18,trim)
   for(let j=0;j<3;j++)for(let k=0;k<2;k++){
    pane(b,2.42*(j-1),2.3+5.1*k,.61,2.08,3.1,glass)
    b(2.42*(j-1),2.33+5.1*k,.78,.09,3.1,.1,trim,lit,false)
   }
  }
 }
 let b=local(0,-22)
 b(0,21.25,0,23.8,42.5,21,ivory);parapet(b,23.8,21,42.5,trim)
 for(let j=0;j<10;j++)for(let i=-6;i<=6;i++){
  if(Math.abs(i)===3)continue
  pane(b,i*1.68,4.1*j+2.4,10.57,1.17,2.44)
  pane(b,i*1.68,4.1*j+2.4,-10.57,1.16,2.45)
 }
 for(let i=-7;i<=7;i++) b(i*1.65,21.65,10.78,.22,42.97,.62,trim)
 disc(0,43,-22,4.1,1.4,roof);inst(ball,lit,'#fffaf1',0,48,-22,5.25,5.25,5.25)
 disc(0,5.6,6,16.85,11.2,deep)
 for(let i=0;i<4;i++)disc(0,1+i*3.25,6,17,.38,ivory)
 // Glazed dome with panel seams and a moving highlight
 const domeGeo=new T.SphereGeometry(15.9,56,18,0,TAU,0,PI*.51)
 const domeM=new T.ShaderMaterial({uniforms:skyU,vertexShader:`
 varying vec3 N,P;varying vec2 U;
 void main(){N=normal;U=uv;P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
 fragmentShader:`
 varying vec3 N,P;varying vec2 U;
 uniform vec3 sunDir;uniform float night;
 void main(){
 vec3 v=normalize(cameraPosition-P),n=normalize(N),r=reflect(-v,n);
 vec2 cell=U*vec2(56.,18.);
 float tint=fract(sin(dot(floor(cell),vec2(77.,115.)))*534.7);
 vec2 edge=abs(fract(cell)-.5)/max(fwidth(cell),vec2(.001));
 vec2 seam=(.5-abs(fract(cell)-.5))/max(fwidth(cell),vec2(.001));
 float k=1.-smoothstep(.03,.62,min(seam.x,seam.y));
 vec3 c=mix(vec3(.008,.044,.135),vec3(.06,.45,.73),smoothstep(-.35,1.,r.y)*.72+.22*tint);
 c+=pow(max(dot(r,sunDir),0.),24.)*vec3(.22,.46,.7)+pow(max(dot(r,sunDir),0.),430.)*1.3;
 c+=pow(1.-max(dot(n,v),0.),3.)*vec3(.15,.32,.58);
 c=mix(c,vec3(.18,.38,.56),k*.47);
 gl_FragColor=vec4(c*(1.-night*.64),1.);
 #include <colorspace_fragment>
 }`})
 mesh(domeGeo,domeM).position.set(0,11.1,6)
 disc(0,11,6,16.08,.43,'#82adbe')
 box(0,3,26,9,6,10,deep)
 box(0,6.2,29,10,.56,5,trim)
 sign('图书馆',0,7.8,28.4,6.3,2.3,0,'#bf8b48')
 box(0,7.7,28.14,10.4,3.2,.32,ivory)
 for(let i=0;i<20;i++){
  let h=5.35-i*.26
  box(0,h*.5,30+i*.58,9,h,.59,trim)
  box(0,h+.035,30+i*.58,1.6,.08,.6,red)
 }
 for(let s of [-1,1])inst(cube,lit,ivory,s*4.45,3.28,35.45,.55,.95,13,.0,.42)
 for(let i=-5;i<=5;i++)box(i*1.31,2.85,21.77,.28,5.7,1,trim)
}
library()
function block(x,z,w,d,floors,apt=false,a=0){
 const h=floors*3.9,b=local(x,z,a),n=Math.round(w/(apt?5.2:5.95)),unit=w/n
 const white=pick(['#f4f4eb','#fff7ea','#f8f5ec']),accent=apt?'#bc4c3c':'#cd5a47'
 shade(x,z,w*.77,d*1.35,.62)
 b(0,h/2,0,w,h,d,white);parapet(b,w+.27,d+.28,h,'#fffcf3')
 for(let side of [-1,1]){
  const f=local(x,z,a+(side===1?0:PI))
  const front=side===1,bal=apt&&front
  const dep=d*.5
  for(let i=0;i<n;i++){
   const xx=(i+.5)*unit-w/2
   for(let j=0;j<floors;j++){
    const yy=1.87+j*3.9
    pane(f,xx,yy,dep+.062,unit*(bal?.87:.75),bal?3.34:2.36,pick(['#36576a','#335b6f','#2c5064','#50788a']))
    f(xx,yy,dep+.2,.13,2.46,.15,white,lit,false)
    if(bal){
     f(xx,yy-.99,dep+1.38,unit,.67,.13,'#8496a2',lit,false)
     f(xx,yy-.43,dep+1.39,unit,.105,.13,'#526878',lit,false)
     if(rand()<.4)f(xx+range(-1,1),yy-.86,dep+1.5,1.3,.9,.09,pick([red,trim,glass,'#fcc066']),lit,false)
    }
   }
   if(front||i%3===0)f(xx-unit*.5,h/2,dep+(bal?.75:.18),bal?.44:.38,h,bal?1.56:.54,i%4===1?accent:white)
  }
  for(let j=0;j<=floors;j++)f(0,j*3.9,dep+(bal?.74:.22),w+.6,.37,bal?1.79:.55,j===floors||(!apt&&j%2===1)?accent:white)
  f(w*.09,h/2,dep+.79,5.4,h+.75,1.8,apt?accent:'#546677')
  for(let j=0;j<floors;j++)pane(f,w*.09,1.85+j*3.9,dep+1.75,2.9,2.78,deep)
  f(w*.09,3.65,dep+2.3,7.5,.48,4.4,white)
  for(let j=0;j<3;j++)f(w*.09,.19+j*.22,dep+3.6-j*.61,7.8,.4,2.72,'#d1cabb')
  for(let j=0;j<floors;j++)f(w/2,2+j*3.9,0,.15,1.91,1.53,deep)
  f(w/2+.12,h-.56,0,.36,.64,d+.5,accent)
  f(0,h+1.84,side*(dep-1.75),w-.85,.4,.44,white)
  for(let i=0;i<=n;i++)f((w-1.25)*(i/n-.5),h+.79,side*(dep-1.75),.4,2.18,.46,white)
 }
 b(w*.09,h+.76,0,7.7,2.4,6,white)
 for(let i=0;i<4;i++){
  const X=w*(i*.115-.42);b(X,h+.21,-2,unit*.72,1,3.5,'#dee2dd');b(X,h+.78,-2,unit*.59,.13,3,'#718b99')
 }
}
for(let i=0;i<4;i++){
 let z=6+i*54
 block(143+i*1.7,z,54,16,6,true);block(210+i*1.7,z,55,16,6,true)
 box(177+i*1.7,5,z,16,3.5,5,'#e5e6e1')
}
for(let i=0;i<3;i++){
 block(148-i*8,292+i*52,53,17,6,true);block(212-i*10,292+i*52,49,17,6,true)
}
for(let i=0;i<4;i++){
 let z=6+i*54
 block(-165-i*4,z,55,18,5);block(-246+i*4,z,62,18,5)
 if(i%2==0)block(-273+i*4,z+27,37,14,5,false,PI/2)
}
for(let j=0;j<3;j++){
 let z=292+j*58
 block(-226+12*j,z,72,19,5);block(-156+12*j,z,41,17,4)
 if(j!==1)block(-255+j*12,z+26,42,14,4,false,PI/2)
}
function canteen(){
 rect(184,231,133,61,'#e1d8cb');shade(186,230,82,41,.53)
 box(185,5.18,231,109,10.36,44,ivory);box(185,5.33,231,110,9.7,44.2,'#497686',0,lightWin)
 box(185,10.8,231,117,1.2,48,trim);box(185,11.48,231,111,.25,44,roof)
 for(let s of [1,-1]){
  for(let j=-5;j<=5;j++)box(185+s*57,5.5,231+j*4,.57,11,.61,trim)
  for(let j=-17;j<=17;j++)box(185+j*3.19,5.1,231+s*22.27,.24,10.2,.44,trim)
 }
 for(let j=-4;j<=4;j++)box(185+j*11,11.79,231,5,.65,26,'#8daebb')
}
canteen()
function gate(){
 const b=local(-461,228,-PI/2)
 for(const s of [1,-1]){
  b(12*s,4,0,5,8,7,'#c8ad91');b(19*s,3.4,0,3,6.8,6,'#d6bba0')
  b(24*s,3,0,7,6,5,deep);b(24*s,6,0,8,.7,6,ivory)
  b(15*s,7,0,11.5,1,7,ivory)
  for(let i=0;i<4;i++)b(12*s,1+i*2,0,5.2,.24,7.2,trim)
 }
 b(0,9,0,27,3.1,5,ivory);b(0,7.5,0,29,.38,6,'#bdab99')
 for(let j=-4;j<5;j++)b(j*3,11.1,0,.35,1.6,3,trim)
 b(0,12,0,29,.52,8,'#ead7ba')
 sign('青岛科技大学',-463.61,9.08,228,17.5,2.9,-PI/2)
}
gate()

function sports(){
 G.save();G.translate(-385,342)
 rect(0,0,141,185,'#a7c897')
 const track=(r,fill)=>{G.beginPath();G.arc(0,41,r,0,PI);G.arc(0,-41,r,PI,TAU);G.closePath();G.lineWidth=.32;G.strokeStyle='#ffebd8';G.fillStyle=fill;G.fill();G.stroke()}
 track(54,'#cd6244')
 for(let i=1;i<=8;i++)track(54-i*1.47,i===8?'#64ae69':'#ce6046')
 for(let j=-6;j<=6;j++)rect(0,j*8,67,8,j%2?'#60b872':'#73be74')
 const field='#fffef1'
 line([[-33,-52],[33,-52],[33,52],[-33,52]],.46,field,true)
 line([[-33,0],[33,0]],.45,field);G.beginPath();G.arc(0,0,9.5,0,TAU);G.stroke()
 for(let s of [-1,1]){
  line([[-20,s*52],[-20,s*36],[20,s*36],[20,s*52]],.46,field)
  line([[-9,s*52],[-9,s*46],[9,s*46],[9,s*52]],.46,field)
  box(-385,2.5,342+s*52,8,.23,.23,trim)
  for(let a of [-4,4])box(-385+a,1.25,342+s*52,.24,2.5,.24,trim)
 }
 for(let i=0;i<8;i++)box(-442-i*1.1,.9+i*.65,342,1.22,1+i*1.2,97,i%2?glass:'#f8efe1')
 box(-449,12.7,342,16,.64,103,trim)
 for(let i=0;i<6;i++)box(-454,6.3,297+i*18,.68,12.6,.68,roof)
 G.restore()
 for(let i=0;i<6;i++)for(let j=0;j<2;j++){
  let x=-446+i*24,z=473+j*36;rect(x,z,22,35,'#cf8065');rect(x,z,16,29,'#4dafa3')
  G.strokeStyle=field;G.lineWidth=.29;G.strokeRect(x-8,z-14.5,16,29);line([[x-8,z],[x+8,z]],.31,field)
  G.beginPath();G.arc(x,z,2.34,0,TAU);G.stroke()
  for(let s of [1,-1]){rect(x,z+s*11.6,5.4,5.7,'#e59773');box(x,1.7,z+s*15,.36,3.4,.5,deep);box(x,3.5,z+s*14.6,2.2,1.38,.2,trim)}
 }
}
sports()
// Timber lookout
box(-57,1.45,120,30,.95,15,'#ad7751')
for(let i=0;i<36;i++)box(-71.75+.84*i,1.96,120,.77,.1,15,'#db9e70')
for(let s of [1,-1]){
 box(-56,3.4,120+s*7.22,28,.17,.17,'#945632')
 for(let i=0;i<12;i++)box(-69+i*2.44,2.6,120+s*7.22,.24,1.8,.24,'#ad7046')
}
for(let i=0;i<5;i++)box(-72.4-i*.53,1.6-i*.34,120,.6,.65,15,'#c4946c')
const palettes=[['#437e49','#619a43','#89b349','#afca57'],['#285e4b','#408651','#55984b','#80b34c'],['#6a9342','#94b445','#b3c949','#cfdc64'],['#c9657b','#ec8795','#ffb5bb','#ffdbcf'],['#235c44','#2d7654','#368d62','#6aa555']]
const trunk='#796049'

function tree(x,z,r=3,kind=0){

 const pal=palettes[kind],h=r*range(1.04,1.31)
 shade(x,z,r*1.38,r*1.41,.63)
 box(x,h*.66,z,r*.145,h*1.37,r*.145,trunk,0,lit,false)
 if(kind===4){
  for(let i=0;i<3;i++)inst(pine,lit,pal[i],x,h*(1.04+i*.59),z,r*(1-i*.22),r*1.96,r*(1-i*.22),i)
  return
 }
 const a=range(0,TAU)
 inst(rock,lit,pal[1],x,1.43*h,z,r*.9,r*1.14,r*.93,a,.24)
 for(let j=0;j<6;j++){
  let t=a+j*2.4,rad=j===5?.11:j%2?.61:.53
  const scale=r*range(.52,.77)
  inst(leaf,lit,pal[j===5?3:j%2?2:1],x+cos(t)*rad*r,(j===5?2.07:j%2?1.76:1.38)*h,z+sin(t)*rad*r,scale,scale*range(.94,1.42),scale,t,t*2,0,false)
 }
}
function shrub(x,z,r=1.4,c='#679739'){
 inst(rock,lit,c,x,.55*r,z,r,r*.7,r,range(0,PI),.18,0,false)
}
const lamps=[]
function lamp(x,z,h=5.4){
 lamps.push([x,h,z])
 box(x,h/2,z,.15,h,.15,'#455562',0,lit,false)
 box(x,h,z,.62,.85,.62,'#f6fbff',0,bulbs,false)
 box(x,h+.55,z,.88,.22,.88,'#354c56')
 disc(x,.36,z,.24,.72,'#506374')
}
function row(x,z,X,Z,step,r,k,lights=false){
 let n=Math.max(1,Math.round(Math.hypot(X-x,Z-z)/step))
 for(let i=0;i<n;i++){
  let a=i/n,t=mix(x,X,a),u=mix(z,Z,a)
  tree(t,u,r*range(.83,1.09),k??pick([0,1,2]))
  if(lights&&i%3===0)lamp(t+2,u+step*.44)
 }
}
for(let s of [-1,1]){
 row(-449,228+s*19,-167,228+s*19,7,3.36,0,true)
 row(-439,228+s*5,-175,228+s*5,7.5,2.33,3)
 for(let x=-451;x<-179;x+=2.5)shrub(x,228+s*6,1.3,'#94af3b')
}
for(let z of [-21,32,86,140,194,266,318,371,424]){
 let x=Math.max(-274,-296+(z-267)*.35)
 row(x,z+6,-152,z+6,8,2.75,z===86?3:null,true)
 if(z<400)row(123,z-6,z>320?213:250,z-6,8,2.85,z===140?3:1,true)
}
for(let j=1;j<59;j++){
 const [x,z]=west[j], [u,v]=east[j]
 if(z<182||z>271){tree(x+12,z,range(2.45,4.45),j%7===0?3:1);if(j%3===1)lamp(x+8,z)}
 if(j%3===0)lamp(u-7,v)
 if(v>40&&v<414)tree(u-11,v,range(2.8,3.7),j<15?3:pick([1,0,2]))
}
const around=coast(1.145),inner=coast(1.036)
for(let i=0;i<210;i++){
 let [x,z]=around[i],[xx,zz]=inner[i]
 if(i%5===0)lamp(xx,zz,4.3)
 if(i%2===0&&z>60&&(x<0||z>309)&&Math.abs(z-120)>9)tree(x,z,range(2.55,4),i%10===2||z<105?3:pick([1,2,0]))
 if(z>60&&Math.abs(z-120)>14&&i%7!==1)shrub(xx,zz,range(.96,1.95),pick(['#548338','#679739','#8caa37','#9db541']))
}
function grove(x,z,w,d,n,kinds=[0,1,2,4,1],r=4){
 for(let i=0;i<n;i++)tree(x+rand()*w,z+rand()*d,range(.64*r,1.18*r),pick(kinds))
}
grove(-112,58,30,48,42,[1,0,3,3,2]);grove(-120,137,25,38,20);grove(-113,277,47,49,50)
grove(-81,183,21,41,21,[0,3,1,3])
grove(-44,270,15,31,11,[4,1,0])
grove(-102,-36,19,79,28);grove(81,-32,13,74,22)
grove(-487,-192,169,386,640,[0,1,2,4,0],5)
grove(-288,-144,139,98,169);grove(-132,-152,108,98,131)
grove(21,-131,83,71,104)
grove(-323,22,14,158,45)
grove(274,-111,33,497,183)
grove(-290,483,61,77,76)
grove(205,426,87,118,101)
for(let i=0;i<56;i++){
 const t=i*TAU/56
 shrub(-140+14*cos(t),228+14*sin(t),1.45,i%4===0?'#fc8b62':'#a4b935')
}
disc(-140,.66,228,6,1.32,ivory)
for(let i=0;i<3;i++)inst(cube,lit,'#ce4232',-140,7.1,228,1.64,14,1.6,i*2.09,0,.43)
for(let i=0;i<3;i++){
 let r=18+i*3
 for(let j=0;j<12;j++)tree(-92+i*67+range(-6,6),362+j*9,range(2.4,4.2),i===1?3:1)
}
for(let i=0;i<62;i++){
 const x=range(-271,252),z=rand()>.5?-196:556
 tree(x,z,range(3,6),pick([1,0,4]))
}
for(let i=0;i<48;i++){
 const x=range(-263,249),z=pick([32,86,140,194])
 if(x>-130&&x<117)continue
 box(x,.82,z,4.1,1.28,1.86,pick(['#f7faf7',red,deep,blue,trim]))
 box(x,1.61,z,2.4,.69,1.74,deep)
 for(let s of [-1,1])for(let d of [-1,1])inst(rock,lit,'#34414b',x+1.32*s,.39,z+.86*d,.39,.4,.19)
}
// Distant neighbourhood
const cityMat=new T.MeshLambertMaterial({color:'#94b789'})
const outskirts=mesh(new T.PlaneGeometry(7000,7000),cityMat,false,true)
outskirts.rotation.x=-PI/2;outskirts.position.y=-.18
for(let i=0;i<700;i++){
 let x=range(-1170,1170),z=range(-1070,1190)
 if(x>-552&&x<360&&z>-282&&z<642)continue
 const h=range(9,67),w=range(18,53),d=range(12,26)
 box(x,h/2,z,w,h,d,pick(['#c2c9cd','#d8d3c5','#dfd2bd','#b8c8cf']),0,lit,false)
 box(x,h+1,z,w*.57,2,d*.82,'#cbd0d1',0,lit,false)
 for(let j=3;j<h;j+=4.85)box(x,j,z,w+.1,1.86,d+.18,'#91a4b1',0,lit,false)
}
for(let i=0;i<2800;i++){
 let x=range(-820,650),z=range(-645,845)
 if(x>-494&&x<304&&z>-202&&z<567)continue
 if(Math.abs(x+506)<17||Math.abs(x-321)<17||Math.abs(z+230)<16||Math.abs(z-598)<16)continue
 inst(leaf,lit,pick(['#327553','#599c48','#79a74d']),x,4,z,range(5,12),range(6,15),range(5,12),i,0,0,false)
}

// Walkways and low planting at the edges of the main squares
for(let s of [-1,1]){
 for(let k=0;k<3;k++){
  const x=s*(37+k*12),z=24+k*3.4
  box(x,.42,z,10,.84,3.3,trim,-s*.25)
  for(let i=-3;i<=3;i++){
   shrub(x+i*1.32,z+s*i*.34,1.46,'#688933')
   if((i+3)%2===0)shrub(x+i*1.32,z+s*i*.34+1,.79,'#e89a45')
  }
  if(k!==1)tree(x,z,2.3,k?1:0)
 }
 for(let i=0;i<3;i++){
  const x=s*(31+i*10.4),z=38
  box(x,.86,z,4.7,.32,1.05,'#a5663a')
  box(x,1.38,z-.49,4.7,.88,.16,'#c18254')
  for(let j of [-1,1])box(x+1.88*j,.49,z,.29,.98,.96,deep)
 }
}
for(let i=0;i<4;i++){
 const z=6+i*54
 for(let x of [-246+i*4,-165-i*4,143+i*1.7,210+i*1.7]){
  path([[x+5,z+11],[x+5,z+26]],4.8)
  path([[x+5,z-11],[x+5,z-27]],4.8)
  for(let j=-22;j<24;j+=2){
   if(Math.abs(j-5)<4.8)continue
   shrub(x+j,z+12.5,1.15,j<-14?'#c96942':'#88ae4a')
  }
  for(let j of [-19,-10,17])tree(x+j,z+17.7,2.14,rand()<.34?3:1)
 }
}
for(let s of [-1,1]){
 for(let j of [274,342,410]){
  let X=s*60-383;lamp(X,j,16)
  box(X,15,j,.5,3,4.95,deep)
  for(let v of [-1,1])for(let u of [-1,0,1])box(X-s*.28,15+v*.66,j+u*1.5,.22,1.12,1.33,trim,0,bulbs)
 }
}
 row(-477,262,-477,456,7.4,3.2,1)
 row(-313,254,-313,441,7.4,3.42,0)
for(let z of [312,361,424])path([[177,z],[218,z]],4)
for(let x of [-32,19]){
 row(x,353,x,487,7,3.15,0,true)
 for(let z=368;z<476;z+=3)shrub(x+4,z,1.44,'#98ab32')
}
path(curve([[-174,485],[-122,463],[-47,463],[44,462],[125,454],[199,476]]),6)
path(curve([[84,454],[104,482],[134,499],[169,486],[202,423]]),4)
grove(-163,468,55,21,24);grove(-176,502,121,19,28)
grove(130,414,43,34,33)
grove(65,493,47,26,24)
grove(-460,519,176,45,116)
grove(-20,-209,221,53,90,[0,1,2,4],5)
grove(-287,-202,247,28,63,[0,1,2,4],5)
grove(129,-144,98,63,90,[0,1,2,4],4.8)
grove(168,-65,42,35,29)
for(let j=0;j<18;j++){
 const a=j*TAU/18
 shrub(0+23*sin(a),410+23*cos(a),3.2,'#82a938')
}
circle(0,410,19,'#dfc699');circle(0,410,16,'#faf0d6');circle(0,410,12,'#c3aa85')
disc(0,.54,410,10,1.08,'#eff3f1')
disc(0,1.14,410,9.6,.14,'#4fbbca')
for(let j of [-1,1])for(let i=0;i<3;i++){
 const x=-421+i*55,z=91+j*61
 path(curve([[x,90],[x+14,z],[x-13,z+46*j],[x+10,z+87*j]]),3.5)
}
const halo=canvas(128)
let grad=halo.createRadialGradient(64,64,0,64,64,64)
grad.addColorStop(0,'#fffce0');grad.addColorStop(.1,'#ffd98bcd');grad.addColorStop(.4,'#ffc47057');grad.addColorStop(1,'#ffb65500')
halo.fillStyle=grad;halo.fillRect(0,0,128,128)
const glowMap=tex(halo)
const glowMat=new T.MeshBasicMaterial({map:glowMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
const glowGeo=new T.PlaneGeometry(1,1)
const pointGeo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lamps.flat(),3))
const glowDots=new T.Points(pointGeo,new T.PointsMaterial({size:6.6,map:glowMap,blending:T.AdditiveBlending,depthWrite:false,transparent:true}))
scene.add(glowDots)
for(const [x,y,z] of lamps)inst(glowGeo,glowMat,'#ffcd80',x,.45,z,13,13,1,0,-PI/2,0,false)
// A few water birds, trailing wakes and the floating fountain ring
const wakes=new T.MeshBasicMaterial({color:'#dbfcf9',transparent:true,opacity:.58,depthWrite:false})
for(let [x,z,a] of [[-23,99,-.2],[-19,102,-.3],[-15,100,-.14],[37,150,.38],[33,152,.3]]){
 const s=x<0?1:-1
 inst(rock,lit,trim,x, .72,z,1.13,.56,.55,a)
 box(x+s*.69,1.1,z-a*s*.69,.27,1,.28,trim,a)
 inst(leaf,lit,trim,x+s*.83,1.67,z-a*s*.83,.34,.31,.3,a)
 box(x+s*1.19,1.65,z-a*s*1.12,.43,.16,.24,'#fc8a2d',a)
 for(let j of [-1,1]){
  const ang=a+j*.32
  inst(cube,wakes,'#ffffff',x-s*2.32*cos(ang),.38,z+s*2.32*sin(ang),4.8,.02,.089,ang,0,0,false)
 }
}
const fountain=new T.BufferGeometry(), jets=12,samples=53
let coords=new Float32Array(jets*samples*3)
fountain.setAttribute('position',new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage))
const spray=new T.Points(fountain,new T.PointsMaterial({color:'#f1fcff',size:.32,transparent:true,opacity:.69,depthWrite:false}))
spray.frustumCulled=false;scene.add(spray)
function fountainFrame(t){
 for(let i=0;i<jets;i++){
  const a=i*TAU/jets,h=i%3===0?5.1:2.4
  for(let j=0;j<samples;j++){
   const u=(j/samples+t*.73+i*.17)%1,r=4.5+u*(i%3===0?3.2:4.9)
   let k=(i*samples+j)*3
   coords[k]=12+cos(a)*r+.13*sin(k)
   coords[k+1]=.39+u*(1-u)*4*h*(1+.08*sin(t*1.75+i))+.12*cos(k)
   coords[k+2]=80+sin(a)*r+.13*sin(13*k)
  }
 }
 fountain.attributes.position.needsUpdate=true
}
for(let r of [4.54,9.2,9.76]){
 const ring=mesh(new T.RingGeometry(r-.12,r+.12,64),wakes,false,false)
 ring.rotation.x=-PI/2;ring.position.set(12,.39,80)
}

const groundMat=new T.MeshLambertMaterial({map:tex(G)})
const ground=mesh(new T.PlaneGeometry(1024,1024),groundMat,false,true);ground.rotation.x=-PI/2;ground.position.set(-58,0,142)
batch()
const looks=[
 ['#fff2dc','#d1ecff','#ffe9db','#bde4f4','#4a9ee6','#fffdfa','#229ba9',2.22,1.94,[-480,650,342],0],
 ['#ffb664','#ffc0ad','#cea498','#ffcc98','#847acd','#ffecbe','#8b989c',2.06,1.57,[-640,246,135],.12],
 ['#9abcdc','#8baafb','#555d9a','#364e75','#091033','#455279','#0b4256',.87,.57,[-380,544,258],1]
]
function timeOfDay(i){
 const [a,b,c,d,e,f,g,k,j,vec,n]=looks[i]
 sun.position.copy(sun.target.position).add(new V(...vec));sun.color.set(a);sun.intensity=k
 hemi.color.set(b);hemi.groundColor.set(c);hemi.intensity=j
 skyU.zenith.value.set(e);skyU.cloud.value.set(f);skyU.night.value=n;skyU.sunDir.value.set(...vec).normalize()
 scene.fog.color.set(d);lakeM.uniforms.water.value.set(g)
 glowDots.visible=glowMat.visible=n>0;glowDots.material.opacity=n;glowMat.opacity=n*.53;
 dimWin.emissive.set('#ffb464').multiplyScalar(n*.23);lightWin.emissive.set('#ffd493').multiplyScalar(n*.88);bulbs.color.set(n>.1?'#ffdc8c':'#fff9e1')
 renderer.shadowMap.needsUpdate=true;dirty=true
 ;[...$('period').children].forEach((el,j)=>{el.classList.toggle('active',i===j);el.setAttribute('aria-pressed',i===j)})
}
;[...$('period').children].forEach((el,i)=>el.onclick=()=>timeOfDay(i))
timeOfDay(0)

const icons={
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 sunset:'<path d="M2 17h20M5 21h14M7 17a5 5 0 1 1 10 0M12 3v6m-3-3 3 3 3-3M3 10l2 2m16-2-2 2"/>',
 moon:'<path d="M20 15A9 9 0 0 1 9 3a9.2 9.2 0 1 0 11 12Z"/><path d="M17 3v6m-3-3h6"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.4 9a2.7 2.7 0 1 1 4 2.4c-1.3.8-1.4 1.2-1.4 2.6m0 3v.1"/>',
 full:'<path d="M3 9V3h6M15 3h6v6m0 6v6h-6m-6 0H3v-6"/>',
 plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',
 target:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
 pin:'<path d="M20 10c0 5.5-8 12-8 12s-8-6.5-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
 left:'<path d="m15 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',play:'<path fill="currentColor" d="M6 4 L20 12 6 20Z"/>',pause:'<path stroke-width="4" d="M8 5v14m8-14v14"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/>',
 close:'<path d="M6 6l12 12M18 6 6 18"/>',
 library:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
 lake:'<path d="M2 7q3 3 6 0t6 0t8 0M2 12q3 3 6 0t6 0t8 0M2 17q3 3 6 0t6 0t8 0"/>',
 study:'<path d="M2 9l10-5 10 5-10 5Z M6 12v5q6 5 12 0v-5m4-3v7"/>',
 home:'<path d="M3 11l9-8 9 8v10h-7v-7h-4v7H3Z"/>',
 court:'<circle cx="12" cy="12" r="9"/><path d="M7 4q7 8 0 16M17 4q-7 8 0 16M3 12h18"/>',
 gate:'<path d="M2 21h20M3 8l9-5 9 5H3Zm2 3v7m5-7v7m4-7v7m5-7v7"/>',
 food:'<path d="M3 3v6q4 5 8 0V3M7 3v18M20 21V3q-6 3-5 11h5"/>'
}
function icon(i){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'+icons[i]+'</svg>'}
document.querySelectorAll('button[data-i]').forEach(el=>{el.insertAdjacentHTML('afterbegin',icon(el.dataset.i));el.setAttribute('aria-label',el.title)})
// x,y,z / radius / yaw / pitch. Positive z is south.
const stops=[
 ['明镜湖畔','MINGJING LAKE',[0,7,53,278,-.17,.314],['明镜湖',7,1,144,'lake','#118990']],
 ['图书馆','UNIVERSITY LIBRARY',[0,19,0,144,.35,.207],['图书馆',0,54,-22,'library','#126e77']],
 ['教学区','ACADEMIC QUARTER',[-201,4,71,210,.68,.51],['教学区',-151,22,44,'study','#4272c1']],
 ['学生公寓','STUDENT RESIDENCES',[177,7,85,201,-.69,.5],['学生公寓',128,25,45,'home','#d57743']],
 ['学生餐厅','DINING HALL',[185,5,231,169,-1.16,.44],['学生餐厅',183,13,231,'food','#b67a3b']],
 ['运动场','SPORTS FIELD',[-383,0,343,246,.46,.76],['运动场',-384,1,342,'court','#c95540']],
 ['西门','WEST GATE',[-461,6,228,64,-1.545,.125],['西门',-461,13,228,'gate','#357697']],
 ['校园全景','CAMPUS OVERVIEW',[-86,0,226,1010,-.195,1.08]]
]
let index=0,playing=false,fly=null,showPins=true,elapsed=0,paused=null
const pad=i=>String(i).padStart(2,'0')
const pins=[],buttons=[]
stops.forEach(([name,en,v,p],i)=>{
 const btn=document.createElement('button');btn.innerHTML='<small>'+pad(i+1)+'</small>'+name
 btn.onclick=()=>select(i);$('list').append(btn);buttons.push(btn)
 if(p){
 const [title,x,y,z,ic,c]=p,el=document.createElement('button')
 el.innerHTML='<span>'+icon(ic)+'</span>'+title;el.style.setProperty('--pin',c);el.onclick=()=>select(i);el.title='前往'+title
 $('labels').append(el);pins.push({el,pt:new V(x,y,z),i})
 }
})
function preset(i){
 let v=[...stops[i][2]]
 if(i===7){if(innerWidth<innerHeight)v[4]=-.055;v[3]*=clamp(1.015*innerHeight/innerWidth,1,2.48);return v}
 if(innerWidth<innerHeight){
  v[3]*=Math.min(1.75,Math.pow(innerHeight/innerWidth,.72)*1.12)
  if(!i)v[5]+=.08
  if(i===1)v[3]*=1.18
 }
 return v
}
let state=preset(0),goal=state.slice(),lastPose=[]
function setPlay(active){
 playing=active;elapsed=0
 $('play').innerHTML=active?icon('pause')+'暂停导览':icon('play')+'自动导览'
 $('play').setAttribute('aria-label',active?'暂停导览':'自动导览')
 $('play').title=active?'暂停导览':'自动导览';$('places').hidden=true
}
function stop(){
 paused=null
 if(playing)setPlay(false)
 if(fly){fly=null;goal=state.slice()}
 $('places').hidden=true
}
const shortest=a=>Math.atan2(sin(a),cos(a))
function travel(v,duration){
 const dist=Math.hypot(state[0]-v[0],state[2]-v[2])
 v[4]=state[4]+shortest(v[4]-state[4])
 fly={from:state.slice(),to:v,duration,at:0,rise:Math.min(215,dist*.56+Math.abs(v[4]-state[4])*20)}
 goal=v.slice()
}
function select(i,auto=false,init=false){
 if(!auto)stop()
 index=(i+stops.length)%stops.length;elapsed=0
 if(!init)travel(preset(index),auto?3.3:1.55)
 const [name,en]=stops[index]
 document.querySelector('h1').textContent=name;$('sub').textContent=en
 document.querySelector('#count b').textContent=pad(index+1);$('total').textContent=pad(stops.length)
 $('meter').style.setProperty('--progress',(index+1)*100/stops.length+'%')
 buttons.forEach((el,j)=>el.classList.toggle('active',index===j))
}
select(0,false,true)
$('play').onclick=()=>{
 if(playing){
  paused={fly,elapsed,goal};setPlay(false);fly=null;goal=state.slice()
 }else{
  setPlay(true)
  if(paused){({fly,elapsed,goal}=paused);paused=null}
  else travel(preset(index),1.2)
 }
}
$('prev').onclick=()=>select(index-1);$('next').onclick=()=>select(index+1)
$('reset').onclick=()=>select(index)
$('north').onclick=()=>{stop();const v=[...state];v[4]=0;travel(v,.9)}
$('pins').onclick=()=>{$('pins').setAttribute('aria-pressed',showPins=!showPins);$('labels').hidden=!showPins;lastPose=[]}
$('grid').onclick=()=>{const was=$('places').hidden;stop();$('places').hidden=!was}
$('places').querySelector('button').onclick=()=>{$('places').hidden=true}
$('help').onclick=()=>{stop();$('about').showModal()}
$('about').querySelector('button').onclick=()=>$('about').close()
$('about').onclick=e=>{const r=$('about').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('about').close()}
document.querySelectorAll('a').forEach(a=>{a.target='_blank';a.rel='noopener noreferrer'})
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('full').title='请按 F11 切换全屏'}}
document.addEventListener('fullscreenchange',()=>{$('full').title=document.fullscreenElement?'退出全屏':'全屏'})
function zoom(k){stop();goal[3]=clamp(goal[3]*k,24,Math.max(1550,preset(7)[3]))}
$('zin').onclick=()=>zoom(.78);$('zout').onclick=()=>zoom(1/.78)
world.onwheel=e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY*(e.deltaMode===1?.033:.00125),-.43,.43)))}
world.oncontextmenu=e=>e.preventDefault()
const pointers=new Map()
function span(){const [a,b]=pointers.values();return Math.max(4,Math.hypot(a.x-b.x,a.y-b.y))}
world.onpointerdown=e=>{
 stop();world.setPointerCapture(e.pointerId)
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,pan:e.button!==0||e.shiftKey})
}
function pan(dx,dy){
 const a=goal[4],s=goal[3]*.84/innerHeight
 goal[0]=clamp(goal[0]-(cos(a)*dx+sin(a)*dy)*s,-502,299)
 goal[2]=clamp(goal[2]+(sin(a)*dx-cos(a)*dy)*s,-195,550)
}
world.onpointermove=e=>{
 const p=pointers.get(e.pointerId);if(!p)return
 let dx=e.clientX-p.x,dy=e.clientY-p.y,two=pointers.size===2,s=two?span():0
 p.x=e.clientX;p.y=e.clientY
 if(two){zoom(s/span());pan(dx*.5,dy*.5)}
 else if(p.pan)pan(dx,dy)
 else{goal[4]-=dx*.006;goal[5]=clamp(goal[5]+dy*.0048,.055,1.52)}
}
world.onlostpointercapture=world.onpointercancel=world.onpointerup=e=>pointers.delete(e.pointerId)
window.onkeydown=e=>{
 if($('about').open||e.ctrlKey||e.metaKey||e.altKey)return
 const key=e.key.toLowerCase()
 if(key===' '&&e.target.closest('#places'))return
 let action=({' ':'play',arrowleft:'prev',arrowright:'next',m:'pins',r:'reset',f:'full','+':'zin','-':'zout'})[key]
 if(action){e.preventDefault();$(action).click()}
 if(key==='escape')stop()
}
const tmp=new V()
function markers(){
 if(!showPins)return
 let busy=[]
 const W=innerWidth,H=innerHeight,near=W<620
 for(const {pt,el,i} of pins){
  tmp.copy(pt).project(camera)
  const x=(tmp.x+1)*W*.5,y=(1-tmp.y)*H*.5, w=el.offsetWidth||92
  let ok=tmp.z<1&&tmp.z>0&&x>w/2+12&&x<W-w/2-10&&y>(near?112:132)&&y<H-92&&
   !busy.some(([u,v,r])=>Math.abs(y-v)<58&&Math.abs(u-x)<(r+w)*.5+12)
  if((i===index&&i!==0)||(!i&&index===1)||camera.position.distanceTo(pt)>(index===7?2950:1000))ok=false
  if(y>H-210&&(x>W-100||x<185)||y>H-122&&Math.abs(x-W*.5)<260)ok=false
  if(ok){el.style.transform='translate3d('+x.toFixed(1)+'px,'+(y-22).toFixed(1)+'px,0) translate(-50%,-100%)';busy.push([x,y,w])}
  el.style.visibility=ok?'visible':'hidden'
 }
}
let quality=1
function resize(){
 camera.aspect=innerWidth/innerHeight
 camera.fov=camera.aspect<1?50:44
 camera.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.85,Math.sqrt(3400000/(innerWidth*innerHeight)))*quality)
 renderer.setSize(innerWidth,innerHeight,false);lastPose=[]
}
window.addEventListener('resize',()=>{resize();if(!pointers.size&&!playing&&!paused)travel(preset(index),.62)})
resize()
let last=0,measure=0,frames=0,lastDraw=0
function frame(now){
 requestAnimationFrame(frame)
 let dt=Math.min(.25,(now-last)*.001);last=now
 if(document.hidden)return
 if(fly){
  fly.at+=dt;const f=clamp(fly.at/fly.duration,0,1),s=f*f*f*(f*(f*6-15)+10)
  state=fly.to.map((v,i)=>mix(fly.from[i],v,s))
  state[1]+=fly.rise*4*s*(1-s)
  if(f===1)fly=null
 }else{
  if(playing){
   elapsed+=dt;goal[4]+=.043*dt;goal[3]*=Math.exp(-.011*dt)
   if(elapsed>7.15){select(index+1,true);return}
  }
  for(let i=0;i<6;i++){let delta=goal[i]-state[i];state[i]=Math.abs(delta)<.00002?goal[i]:state[i]+delta*(1-Math.exp(-dt*15))}
 }
 const moved=state.some((v,i)=>lastPose[i]!==v)
 if(!moved&&(!dirty||!renderer.shadowMap.needsUpdate)&&now-lastDraw<(quality<.8?80:37))return
 if(moved){
  const [x,y,z,r,a,e]=state
  const near=clamp((r-120)*.075,.65,120)
  if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix()}
  camera.position.set(x+r*cos(e)*sin(a),Math.max(3.4,y+r*sin(e)),z+r*cos(e)*cos(a))
  camera.lookAt(x,y,z);camera.updateMatrixWorld();dirty=true;lastPose=state.slice()
  scene.fog.density=clamp(.0014-r*.00000116,Math.min(.00034,.36/r),.00132)
  $('dial').style.transform='rotate('+a+'rad)'
  markers()
 }
 lakeM.uniforms.clock.value=now*.001;fountainFrame(now*.001)
 renderer.render(scene,camera);lastDraw=now
 if(moved&&dt>0){measure+=dt;frames++
 if(frames>35){const fps=frames/measure;frames=measure=0
  const q=fps<34?Math.max(.68,quality-.16):fps>54?Math.min(1,quality+.07):quality
  if(q!==quality){quality=q;resize()}
 }}
 if($('loader'))$('loader').remove()
}
requestAnimationFrame(frame)
