import * as T from "three"
import {createInstanceBatches} from '../shared/instance-lod.mjs'
import {deviceProfile,createRenderQuality} from '../shared/render-quality.mjs'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {enhanceSurface,enhanceWindow,createShadowFocuser,computeSolarPosition,formatHour} from '../shared/shading.mjs'
const $=id=>document.getElementById(id), V=T.Vector3, C=T.Color, PI=Math.PI, TAU=2*PI, sin=Math.sin,cos=Math.cos, clamp=T.MathUtils.clamp, mix=T.MathUtils.lerp
const world=$('world')
const scene=new T.Scene(), camera=new T.PerspectiveCamera(44,1,.65,6500)
let renderer,contextLost=false
try {renderer=new T.WebGLRenderer({canvas:world,antialias:true,alpha:false,powerPreference:'high-performance'})}
catch(e){$('loader').innerText='请使用支持 WebGL 2 的浏览器，并开启图形加速。';throw e}
const {small,software}=deviceProfile(renderer)
world.addEventListener('webglcontextlost',e=>{
 e.preventDefault();contextLost=true
 let tip=$('glLost');if(!tip){tip=document.createElement('div');tip.id='glLost';tip.style.cssText='position:fixed;inset:0;z-index:99;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;background:rgba(12,33,52,.86);color:#fff;font:500 15px/1.6 system-ui,sans-serif;text-align:center;padding:24px';tip.innerHTML='<div>三维画面因切换应用暂时挂起，正在尝试恢复…</div><button type="button" style="padding:8px 18px;border:0;border-radius:999px;background:#fff;color:#0c2134;font-weight:600;cursor:pointer">重新加载场景</button>';tip.querySelector('button').onclick=()=>location.reload();document.body.append(tip)}
},false)
world.addEventListener('webglcontextrestored',()=>{
 contextLost=false;$('glLost')?.remove()
 renderer.shadowMap.needsUpdate=true;dirty=true;reflectionInvalid=true;lastPose=[]
},false)
renderer.shadowMap.enabled=true
const renderQuality=createRenderQuality({small,software})
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.08
const sun=new T.DirectionalLight(),hemi=new T.HemisphereLight()
scene.add(sun,hemi,sun.target);sun.castShadow=true
sun.target.position.set(-68,0,-127)
const size=renderQuality.shadowSize
sun.shadow.mapSize.set(size,size);Object.assign(sun.shadow.camera,{left:-586,right:586,top:561,bottom:-561,near:5,far:2000})
sun.shadow.bias=-.00009;sun.shadow.normalBias=.31
const updateShadow=createShadowFocuser(sun,{cx:-68,cy:0,cz:-127,left:-586,right:586,top:561,bottom:-561},size,renderer,small)
scene.fog=new T.FogExp2(0xc5ebfa,.00145)
let seed=127821, rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),range=(lo,hi)=>mix(lo,hi,rand()),pick=a=>a[Math.floor(rand()*a.length)]
const canvas=(w,h=w)=>{let c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')}
const tex=ctx=>{let t=new T.CanvasTexture(ctx.canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(small?4:8,renderer.capabilities.getMaxAnisotropy());return t}
const mesh=(g,m,casts=true,receive=true)=>{const o=new T.Mesh(g,m);scene.add(o);o.castShadow=casts;o.receiveShadow=receive;return o}
const dimWin=new T.MeshLambertMaterial()
const lit=new T.MeshLambertMaterial(),lightWin=new T.MeshLambertMaterial(), bulbs=new T.MeshBasicMaterial()
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,28,16), rock=new T.DodecahedronGeometry(1),cyl=new T.CylinderGeometry(1,1,1,36),pine=new T.ConeGeometry(1,1,8),leaf=new T.IcosahedronGeometry(1,0)
const {groups,detailTiles,enqueue,batch,updateDistanceBands,shellMesh,facadePicker}=createInstanceBatches({small,cube,ball,cyl,leaf,bulbs,nearTile:176,farTile:306})
const dummy=new T.Object3D()
camera.layers.enable(1)
const uplights=[]
let ornament=false
function inst(g,m,color,x,y,z,w,h,d,angle=0,tilt=0,roll=0,shadow=true,part){
 const treeCard=g.type==='PlaneGeometry'&&m.alphaTest>0
 const thin=g===cube&&Math.min(w,h,d)<.18&&Math.max(w,h,d)<9&&Math.min(w*h,w*d,h*d)<.085
 const range=ornament?(small?78:119):thin?(small?115:176):g===leaf?145:treeCard&&!shadow?(small?147:222):Infinity
 enqueue(scene,g,m,color,x,y,z,w,h,d,angle,tilt,roll,shadow,range,part)
}
function box(x,y,z,w,h,d,c,a=0,m=lit,shadow=true){inst(cube,m,c,x,y,z,w,h,d,a,0,0,shadow)}
function disc(x,y,z,r,h,c,m=lit){inst(cyl,m,c,x,y,z,r,h,r)}
function beam(x,z,X,Z,y,width,h,col,m=lit){box((x+X)/2,y,(z+Z)/2,Math.hypot(x-X,z-Z),h,width,col,Math.atan2(z-Z,X-x),m)}
function sign(text,x,y,z,w,h,a,color='#ce332a'){
 const ctx=canvas(128*text.length,128);ctx.font='bold 106px KaiTi,STKaiti,serif';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle=color
 Array.from(text).forEach((s,i)=>ctx.fillText(s,(i+.5)*128,68))
 const obj=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex(ctx),transparent:true,depthWrite:false}),false,false);obj.position.set(x,y,z);obj.rotation.y=a;obj.layers.set(1);detailTiles.push({mesh:obj,range:157,bounds:{x,z,w,d:0}})
}
const noise=`
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){
vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=.0;float a=.52;for(int i=0;i<5;i++){v+=a*noise(p);p=mat2(1.73,1.,-1.,1.73)*p+4.3;a*=.5;}return v;}`
import plan from './plan.json'
const skyMap=new T.TextureLoader().load('data:image/webp;base64,__SKY__',()=>{dirty=true;lastPose=[]})
skyMap.colorSpace=T.SRGBColorSpace;skyMap.wrapS=T.RepeatWrapping
const skyU={env:{value:skyMap},horizon:{value:scene.fog.color},zenith:{value:new C()},cloud:{value:new C()},night:{value:0},roomGlow:{value:0},sunTint:{value:new C('#fff2dc')},sunDir:{value:new V()}}
enhanceSurface(lit,skyU,{grain:.04,ao:.13,eaveAO:.15,aoY:0,aoSpan:2.1,sheen:.08,key:'gm_lit',software})
const sky=mesh(new T.SphereGeometry(5400,40,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:skyU,vertexShader:`
varying vec3 dir;
void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
fragmentShader:`uniform sampler2D env;varying vec3 dir;uniform vec3 horizon,zenith,cloud,sunDir;uniform float night;
${noise}
void main(){
 vec3 v=normalize(dir);float h=max(0.,v.y);
 float s=max(0.,dot(sunDir,v));
 vec3 col=mix(horizon,zenith,1.-exp(-4.6*h));
 vec2 p=v.xz/(h+.1)*1.08;
 float c=smoothstep(.44,.72,fbm(p*vec2(.69,1.05)))*smoothstep(0.,.19,h);
 col=mix(col,cloud,c*.87);
 col+=vec3(1.,.73,.37)*(pow(s,10.)*.32+pow(s,900.)*1.6)*(1.-night);
 vec3 photo=texture2D(env,vec2(atan(v.z,v.x)/6.283185+.19,.5+asin(h)/3.141592)).rgb;
 photo=mix(horizon,photo*vec3(.97,1.24,1.48),smoothstep(-.04,.10,h));
 col=mix(col,photo,.88*(1.-smoothstep(0.,.13,night)));
 vec2 sUV=vec2(atan(v.z,v.x)*190.,asin(h)*190.);
 col+=night*step(.993,hash(floor(sUV)))*smoothstep(.22,.04,length(fract(sUV)-.5))*smoothstep(.08,.42,h)*.95;
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`}),false,false);sky.frustumCulled=false;sky.renderOrder=8
// Static ground artwork is baked once, including contact shadows.
const bakeGround=false
const noop=()=>{}
const G=bakeGround?canvas(4096):new Proxy({createRadialGradient:()=>({addColorStop:noop})},{get:(obj,k)=>obj[k]||noop}), S=4;G.scale(S,S);G.translate(580,650)
const rect=(x,z,w,d,c)=>{G.fillStyle=c;G.fillRect(x-w/2,z-d/2,w,d)}
function circle(x,z,r,c){G.fillStyle=c;G.beginPath();G.arc(x,z,r,0,TAU);G.fill()}
function line(points,width,color,closed=false){
 G.beginPath();points.forEach(([x,z],i)=>i?G.lineTo(x,z):G.moveTo(x,z));if(closed)G.closePath();G.strokeStyle=color;G.lineWidth=width;G.stroke()
}
function curve(points,n=60,loop=false){return new T.CatmullRomCurve3(points.map(([x,z])=>new V(x,0,z)),loop).getPoints(n).map(v=>[v.x,v.z])}
G.lineJoin='round';G.lineCap='round'
rect(-68,-138,1024,1024,'#8b975d')
if(bakeGround){for(let i=0;i<13000;i++)circle(range(-580,444),range(-650,374),range(1,18),pick(['#59892d12','#35652c14','#f1d76516','#c6de5524']))}else{seed=545743213}
function path(pts,w=5,color='#e9dfc7'){line(pts,w+1.3,'#8e9a75');line(pts,w+.64,'#faf2dd');line(pts,w,color)}
function road(pts,w=10,dash=false){
 line(pts,w+4.4,'#e0d9c6');line(pts,w+1,'#f4ecd5');line(pts,w,'#929b9f')
 if(dash){G.setLineDash([4,4]);line(pts,.36,'#fff8ca');G.setLineDash([])}
}
function shade(x,z,w,h,opacity=.45){
 if(!bakeGround)return
 G.save();G.translate(x,z);G.scale(w,h);let gradient=G.createRadialGradient(0,0,.02,0,0,1)
 gradient.addColorStop(0,'rgba(25,42,21,'+opacity+')');gradient.addColorStop(.6,'rgba(25,45,25,'+opacity*.52+')');gradient.addColorStop(1,'rgba(29,54,25,0)');G.fillStyle=gradient;G.fillRect(-1,-1,2,2);G.restore()
}

// Local east / south metres. OSM structure IDs are offset in plan.json.
const geo=k=>plan[k].p, entries=Object.entries(plan).map(([k,v])=>({id:+k,...v}))
const ofKind=(...types)=>entries.filter(o=>types.includes(o.kind))
const lakePts=geo(4092)
const [[statueX,statueZ]]=geo(13141951124)
const kongzi={x:statueX,z:statueZ,yaw:PI/2}
// The ninth M1 edge is the long wall facing the courtyard. Local +v points out.
const m1=(()=>{
 const edge=9,p=geo(3948),[x0,z0]=p[edge-1],[x1,z1]=p[edge]
 const x=(x0+x1)/2,z=(z0+z1)/2,a=Math.atan2(z1-z0,x0-x1),c=cos(a),s=sin(a)
 const point=(u,v)=>[x+u*c+v*s,z-u*s+v*c]
 return {edge,x,z,a,c,s,point,door:.56,landing:3.78,tread:.415,rise:.16,steps:3,half:4.55}
})()
function poly(p,col){
 G.beginPath();p.forEach(([x,z],i)=>i?G.lineTo(x,z):G.moveTo(x,z));G.closePath();G.fillStyle=col;G.fill()
}
function limits(p){
 let X=p.map(a=>a[0]),Z=p.map(a=>a[1]),l=Math.min(...X),r=Math.max(...X),t=Math.min(...Z),b=Math.max(...Z)
 return {x:(l+r)/2,z:(b+t)/2,w:r-l,d:b-t,l,r,t,b}
}
function eachLine(pts,step,fn){
 let rest=0
 for(let i=1;i<pts.length;i++){
  let [x,z]=pts[i-1],[X,Z]=pts[i],d=Math.hypot(X-x,Z-z)
  if(d<.01)continue
  while(rest<d){fn(mix(x,X,rest/d),mix(z,Z,rest/d),(X-x)/d,(Z-z)/d);rest+=step}
  rest-=d
 }
}
function interior(x,z,p){
 let hit=false
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const [a,b]=p[i],[u,v]=p[j]
  if((b>z)!=(v>z)&&x<(u-a)*(z-b)/(v-b)+a)hit=!hit
 }
 return hit
}
function lawn(p,base){
 poly(p,base)
 let {w,d,l,t}=limits(p)
 G.save();G.clip()
 for(let i=0;i<w*d*.028;i++)circle(l+rand()*w,t+rand()*d,range(1,7),pick(['#2c431616','#9a99431e','#3c71361f','#ebcf7822']))
 G.restore()
}
const paver='#c6bfb1',grass='#7e9351'
poly(geo(3981),'#93995e')
rect(-190,-385,380,283,paver)
rect(-311,-402,194,228,'#c1b9aa')
poly([[-296,-25],[-54,-24],[-72,39],[-101,155],[-114,225],[-291,225]],paver)
poly([[67,-24],[241,-27],[260,12],[274,300],[112,300],[105,92]],'#cbc2b2')
poly([[-49,-62],[31,-61],[52,-49],[78,0],[50,41],[22,52],[-18,53],[-56,33],[-76,-1]],'#cfc6b6')
rect(-103,-393,52,88,'#cfc5b4')
rect(-441,236,64,63,paver)
rect(-212,-558,74,26,'#d8d5cc')
rect(-207.6,-544,24,18,'#d0ccc2')
for(let k of [3964,1431394947]){let p=geo(k);poly(p,'#777b79');let {w,d,l,t}=limits(p);for(let i=0;i<w;i+=2.8)line([[l+i,t],[l+i,t+5]],.18,'#d8d4c7')}
for(const {p,kind} of ofKind('wood','grass','greenfield'))lawn(p,kind==='wood'?'#657744':grass)
for(const {p} of ofKind('square'))poly(p,'#c9b394')
for(let id of [264776715,510655182])road(geo(id),id===264776715?17:14,true)
road([[-489,-670],[-494,420]],14,true);road([[326,-256],[326,380]],17,true)
for(let i of [-482,-476,-470]){G.setLineDash([5,7]);line([[i,-650],[i-4,378]],.25,'#ebe8d6');G.setLineDash([])}
for(const {id,kind,p} of ofKind('service','footway')){
 const w=kind==='footway'?(id===3897?4.6:2.05):[4100,4096].includes(id)?14:[4093,4097,4098,4099,4084,3853].includes(id)?7.8:5.2
 let pts=id===4097?p.slice(14):p
 if(id===3979)continue
 if([4093,4097,4084,3853,3852,4078,4073].includes(id)){
  line(pts,w+1.7,'#b6afa2');line(pts,w,'#626567')
  G.setLineDash([4,7]);line(pts,.16,'#eae7d9');G.setLineDash([])
 }else{
  line(pts,w+.4,'#a69b86');line(pts,w,kind==='footway'?'#d4c7af':'#d2cbbc')
  if(w>8)eachLine(pts,6,(x,z,u,v)=>line([[x-v*w/2,z+u*w/2],[x+v*w/2,z-u*w/2]],.135,'#b8b5b0'))
 }
}
// Yellow no-parking crosshatch markings on Xingtan West Street directly in front of the North Gate.
{
 const xl=-217,xr=-198,zt=-575.5,zb=-569.5
 line([[xl,zt],[xr,zt],[xr,zb],[xl,zb]],.28,'#e5be48',true)
 for(let x=xl;x<=xr;x+=3.2)line([[x,zt],[Math.min(xr,x+6),zb]],.22,'#e5be48')
 for(let x=xl;x<=xr;x+=3.2)line([[Math.min(xr,x+6),zt],[x,zb]],.22,'#e5be48')
}
circle(-214.2,-199.4,10.55,'#b6a58d')
circle(-214.2,-199.4,10.25,'#d0c3b3')
circle(-214.2,-199.4,9.6,'#b9b1a4')
circle(-214.2,-199.4,9.3,'#d5caba')
for(let i=0;i<24;i++){
 const a=i*PI/12
 line([[-214.2,-199.4],[-214.2+9.34*cos(a),-199.4+9.34*sin(a)]],.094,'#baae9e')
}
path([[-430,237],[-111,237]],4,'#c5bdaf')
for(const s of [-1,1])for(const [a,b] of [[-428,-293],[-280,-116]]){
 line([[a,237+s*9.94],[b,237+s*9.94]],2.9,'#c1b2a7')
 line([[a,237+s*9.94],[b,237+s*9.94]],2.57,'#bb8571')
}
for(let x=-426;x< -118;x+=6.4){
 if(Math.abs(x+287)<8)continue
 for(const s of [1,-1])rect(x,237+s*10.61,1.28,1.02,'#7c7949')
}
for(let j=0;j<4;j++)line([[-428,224.5+j*8.2],[-120,225+j*8.5]],2.35,'#637337')
line([[-64,-47],[51,-47]],9,paver)
line([[-70,5],[-41,30],[-18,43],[8,46],[53,30],[71,13]],6,'#d5c9b5')
poly(geo(3858),'#aca392')
line(lakePts,2.9,'#aa9f8b')
for(let i=0;i<3;i++)line(geo(3897),.17,'#d9d1ba')
// Second-phase sports ground and courts, east of the curved road.
function athletics(){
 G.save();G.translate(229.5,-149.7)
 rect(0,0,105,184,'#538cad')
 const track=(r,fill)=>{G.beginPath();G.arc(0,41,r,0,PI);G.arc(0,-41,r,PI,TAU);G.closePath();G.lineWidth=.23;G.strokeStyle='#eed7bb';G.fillStyle=fill;G.fill();G.stroke()}
 for(let i=0;i<=8;i++)track(46.7-i*1.22,i===8?'#647f42':'#ba5442')
 const col='#eeeade'
 for(let j=-6;j<=6;j++)rect(0,j*8.1,67.5,8.11,j%2?'#468655':'#559062')
 line([[-33.5,-52],[33.5,-52],[33.5,52],[-33.5,52]],.32,col,true)
 line([[-33.5,0],[33.5,0]],.31,col);G.beginPath();G.arc(0,0,9.15,0,TAU);G.stroke()
 for(let s of [-1,1]){
  line([[-20,s*52],[-20,s*35.5],[20,s*35.5],[20,s*52]],.32,col)
  line([[-9,s*52],[-9,s*46],[9,s*46],[9,s*52]],.32,col)
  circle(0,41*s,.34,col)
  box(229.5,2.45,-149.7+s*52,7.32,.15,.15,col)
  for(let a of [-3.66,3.66])box(229.5+a,1.23,-149.7+s*52,.15,2.46,.15,col)
  line([[37*s,40],[46.7*s,40]],.31,col)
 }
 G.restore()
 rect(121,-203,104,72,'#578db9')
 for(let i=0;i<6;i++)for(let j=0;j<2;j++){
  let x=78.8+i*16.8,z=-220+j*34;rect(x,z,15.5,29.4,'#478579')
  G.strokeStyle=col;G.lineWidth=.23;G.strokeRect(x-7.5,z-14,15,28)
  line([[x-7.5,z],[x+7.5,z]],.23,col);G.beginPath();G.arc(x,z,1.8,0,TAU);G.stroke()
  for(let s of [-1,1]){
   G.strokeRect(x-2.43,z+s*8.25,4.86,5.75*s)
   G.beginPath();G.arc(x,z+s*12.3,6.6,s===1?PI:0,s===1?TAU:PI);G.stroke()
   box(x,1.65,z+s*14.68,.21,3.3,.36,'#266b53');box(x,3.53,z+s*13.7,1.81,1.12,.12,'#d2dbd3')
   box(x,3,z+s*14.1,.19,.21,1.25,'#266b53')
  }
 }
 rect(137,-146,76,36,'#609485')
 for(let i=0;i<5;i++){let x=107+i*15;G.strokeRect(x-5.5,-158,11,24);line([[x-6,-146],[x+6,-146]],.28,col);box(x,.6,-146,12,1.1,.07,'#56675e')}
 for(let k of [3781,3782,3784]){poly(geo(k),'#457eb1');line(geo(k),.25,'#ede9d4')}
 for(let x of [48.8,62.7]){
  G.strokeStyle=col;G.lineWidth=.19;G.strokeRect(x-4.5,-233,9,18)
  for(let z of [-227,-224,-221])line([[x-4.5,z],[x+4.5,z]],.16,col)
 }
}
athletics()
const lampShade=new T.CylinderGeometry(1,.38,1,12),lampHood=new T.CylinderGeometry(.62,1,1,12)
const lamps=[]
function lamp(x,z,h=5.1){
 box(x,h/2,z,.092,h,.092,'#344349',0,lit,false)
 box(x,.4,z,.163,.8,.163,'#30383d')
 inst(lampShade,bulbs,'#ecf1e6',x,h,z,.306,.385,.306,0,0,0,false)
 inst(lampHood,lit,'#3d4948',x,h+.225,z,.419,.115,.419,0,0,0,false)
 for(let s of [-1,1])box(x+s*.222,h,z,.034,.432,.034,'#344246',0,lit,false)
 lamps.push([x,h,z])
}
for(let id of [4093,4096,4097,4100,3897,4098,4099,4084]){
 let p=geo(id)
 if(id===4097)p=p.slice(14)
 eachLine(p,24,(x,z,u,v)=>{if(id===4084&&z<-540||(id===4098||id===4099)&&x<-425)return;let w=id===3897?2.54:id===4096?7.62:id===4100?-7.62:4.4;lamp(x-v*w,z+u*w,id===3897?3.8:5.5)})
}
for(let j of [-1,1])for(let z of [-216,-149,-81]){
 let x=229.5+j*50;box(x,8,z,.31,16,.31,'#a5a9a7')
 box(x,15.4,z,.35,2.4,4.6,'#565b60')
 for(let b of [14.85,15.95])for(let k of [-1,0,1])box(x-j*.21,b,z+k*1.43,.11,.88,1.19,'#f1e7d6',0,bulbs)
 lamps.push([x,15,z])
}
// Complete perimeter campus wall (granite plinth, limestone piers and wrought-iron railing) with gate openings.
{
 const wallGaps=[[-436.2,236.3,20.5],[-287,252.5,7.5],[-112,252.9,6],[102.9,253.3,6],[271,301,6.5]]
 const inWallGap=(x,z)=>wallGaps.some(([gx,gz,r])=>Math.hypot(x-gx,z-gz)<r)
 const buildWall=(pts)=>{
  for(let j=1;j<pts.length;j++){
   const [x1,z1]=pts[j-1],[x2,z2]=pts[j],dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz)
   if(len<1.2)continue
   const ang=Math.atan2(-dz,dx),ux=dx/len,uz=dz/len
   const n=Math.max(1,Math.round(len/5.4)),step=len/n
   for(let k=0;k<n;k++){
    const tm=(k+.5)/n,mx=x1+dx*tm,mz=z1+dz*tm
    if(inWallGap(mx,mz))continue
    // Street-view palette: light-grey plastered dwarf wall + dark-grey/black wrought-iron vertical fence.
    box(mx,.52,mz,step-.24,1.04,.34,'#b5b9be',ang)
    box(mx,1.09,mz,step-.18,.09,.44,'#d8dcdf',ang,lit,false)
    for(const y of [1.22,2.08,2.24])box(mx,y,mz,step-.38,.055,.06,'#272d33',ang,lit,false)
    const prev=ornament;ornament=true
    const pickets=Math.max(4,Math.floor((step-.6)/.44))
    for(let p=0;p<pickets;p++){
     const off=((p+.5)/pickets-.5)*(step-.58)
     box(mx+ux*off,1.73,mz+uz*off,.028,1.04,.028,'#2c3339',ang,lit,false)
    }
    ornament=prev
   }
   for(let k=0;k<=n;k++){
    const px=x1+dx*(k/n),pz=z1+dz*(k/n)
    if(inWallGap(px,pz))continue
    box(px,1.18,pz,.54,2.36,.54,'#ecebe6',ang)
    box(px,2.22,pz,.58,.08,.58,'#6a7076',ang,lit,false)
    box(px,2.42,pz,.68,.14,.68,'#5b6167',ang,lit,false)
   }
  }
 }
 buildWall(geo(3856).slice(0,12))
 buildWall([[-436.3,216.2],...geo(3857)])
 buildWall([[-436,259.9],[-436.1,256.4]])
 buildWall(geo(3983))
 buildWall([[117.2,253.3],[117.3,301.1],[248.6,301]])
 buildWall(geo(3855))
 buildWall([[-249.8,-548],[-236.2,-547.9]])
 buildWall([[-189.6,-548.3],[-175.9,-548.4]])
 buildWall(geo(4079))
}

const shape=new T.Shape(lakePts.map(([x,z])=>new T.Vector2(x,-z)))
const lake=new Reflector(new T.ShapeGeometry(shape),{textureWidth:small?544:960,textureHeight:small?384:592,multisample:0,clipBias:.0002})
lake.rotation.x=-PI/2;lake.position.y=.32;scene.add(lake)
const lakeM=lake.material
lakeM.uniforms.water={value:new C()};lakeM.uniforms.clock={value:0}
lakeM.uniforms.sunDir=skyU.sunDir;lakeM.uniforms.sunTint=skyU.sunTint;lakeM.uniforms.night=skyU.night
lakeM.vertexShader='varying vec2 wp;\n'+lakeM.vertexShader.replace('vUv =','wp = position.xy;vUv =')
lakeM.fragmentShader=`varying vec2 wp;uniform vec3 water,sunDir,sunTint;uniform float clock,night;
${noise}
`+lakeM.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );',`
 vec2 p=wp*vec2(.65,2.8);
 float w1=noise(p+clock*.46);
 float w2=noise(p*2.15-clock*.64);
 float w3=noise(wp*vec2(1.4,4.8)+vec2(clock*.32,-clock*.52));
 float d=w1+w2-1.;
 vec2 offset=vec2(d*.0019+(w3-.5)*.0012,d*.0059+(w3-.5)*.0024);
 vec4 base=texture2D(tDiffuse,vUv.xy/vUv.w+offset);
 vec3 eye=normalize(cameraPosition-vec3(wp.x,.32,-wp.y));
 vec3 wn=normalize(vec3((w1-.5)*.055+(w3-.5)*.042,1.,(w2-.5)*.075+(w3-.5)*.048));
 float f=.16+.74*pow(1.-max(0.,dot(eye,wn)),2.45);
 vec3 rw=reflect(-eye,wn);
 float sunSpec=pow(max(0.,dot(rw,normalize(sunDir))),165.)*(1.-.85*night);
 float sunTrail=pow(max(0.,dot(rw,normalize(sunDir))),24.)*smoothstep(.52,.88,w2+w3*.5)*(1.-.82*night);
 float fleck=smoothstep(.60,.92,d);
 vec3 deepWater=water*(.78+.22*noise(wp*.058)+d*.09);
 vec3 result=mix(deepWater,base.rgb,f)+fleck*vec3(.62,.83,.84)*(.04+water.g*.38)+sunTint*(sunSpec*1.55+sunTrail*.36);
 `).replace('blendOverlay( base.rgb, color )','result')
const reflect=lake.onBeforeRender
let dirty=true
// Retain the projected reflection matrix with its texture until a meaningful change.
// The water shader still animates every displayed frame.
const reflectedFrom=new V(0,-900,0),reflectedQ=new T.Quaternion()
let reflectedAt=-Infinity,reflectionInvalid=true,reflectionPending=false
lake.onBeforeRender=function(...args){
 if(!dirty&&!reflectionPending)return
 const now=performance.now(),age=now-reflectedAt
 const rotation=1-Math.abs(camera.quaternion.dot(reflectedQ))
 const delta=camera.position.distanceToSquared(reflectedFrom)
 const jump=rotation>.00017||delta>Math.max(1.4,camera.position.y*.03)**2
 const interval=camera.position.y<15?62:97
 if(reflectionInvalid||jump||age>=interval){
  reflect.apply(this,args)
  reflectedFrom.copy(camera.position);reflectedQ.copy(camera.quaternion)
  reflectedAt=now;reflectionPending=false;reflectionInvalid=false
 }else reflectionPending=true
 dirty=false
}
const stone=['#b4a592','#e3dbc9','#a39683','#b4b5a8']
// Architecture. Local x runs along a facade, local z points outwards.
const ivory='#e5dacb',trim='#f3e9db',red='#bd5940',blue='#266992',glass='#32789c',deep='#1e4765',roof='#9f9f98'
function local(X,Z,a=0){
 return (x,y,z,w,h,d,c,m=lit,casts=true)=>box(X+x*cos(a)+z*sin(a),y,Z-x*sin(a)+z*cos(a),w,h,d,c,a,m,casts)
}
// Thin exterior glazing reflects the sky, solar glint, and multi-kelvin night interiors.
const windowDay=enhanceWindow(new T.MeshLambertMaterial(),skyU,{tint:[.42,.62,.78],reflBase:.18,reflFres:.36,key:'gm_win_day'})
enhanceWindow(dimWin,skyU,{dim:.28,tint:[.42,.62,.78],reflBase:.18,reflFres:.36,key:'gm_win_dim'})
enhanceWindow(lightWin,skyU,{lit:.88,tint:[.42,.62,.78],reflBase:.18,reflFres:.36,key:'gm_win_lit'})
function pane(b,x,y,z,w,h,c=deep){
 b(x,y,z,w,h,.18,c,(u=>u<.19?lightWin:u<.43?dimWin:windowDay)(rand()),false)
}
function parapet(b,w,d,h,c){
 for(const i of [-1,1]){b(0,h,i*(d/2-.23),w,.95,.46,c);b(i*(w/2-.23),h,0,.46,.95,d,c)}
 b(0,h-.46,0,w-.3,.09,d-.3,roof)
}

// Both doors occupy the outermost bays. Offsets are measured along the building axis,
// independent of which long facade faces the shared courtyard.
const dormDoors=new Map()
function dormLayout(id,x,z,w,d,a,bays){
 const num=Number(plan[id].name.match(/\d+/)[0])
 const north=id>4000
 const wallSide=north&&num%2===0?-1:1
 const mainEnd=north&&(num===2||num===3)?1:-1
 const depth=wallSide*(d/2+1.64)
 const halfSpan=w/2-Math.max(2.5,w/(2*bays))
 const pair={wallSide}
 for(const side of [-1,1]){
  const offset=side*halfSpan
  const X=x+offset*cos(a)+depth*sin(a),Z=z-offset*sin(a)+depth*cos(a)
  const main=side===mainEnd,angle=a+(wallSide<0?PI:0)
  pair[main?'main':'secondary']={x:X,z:Z,a:angle,offset,main}
  entrances.push([X+1.9*sin(angle),Z+1.9*cos(angle)])
 }
 dormDoors.set(id,pair)
 return pair
}
function dormPortal({x,z,a,main},name){

 const b=local(x,z,a)
 const steel='#566269',frame='#aeb7b5',wall='#e9e6dc'
 if(!main){
  // Flush closed pair with metal lower panels, a transom and a single shallow sill.
  b(0,1.37,-.94,3.74,2.74,1.65,wall)
  for(const s of [-1,1])b(s*1.53,1.37,-.24,.44,2.74,.72,wall)
  b(0,1.37,-.18,2.66,2.74,.45,steel)
  for(const s of [-1,1]){
   b(.605*s,1.29,.07,1.17,2.23,.081,'#869598')
   b(.605*s,1.77,.125,.92,.86,.04,'#26383f',windowDay,false)
   b(.126*s,1.17,.174,.046,.34,.061,frame,lit,false)
   b(.605*s,.645,.129,.88,.67,.038,'#768487',lit,false)
  }
  b(0,1.29,.102,.047,2.23,.036,steel)
  b(0,2.548,.082,2.43,.18,.048,deep,windowDay,false)
  b(0,.084,.27,2.94,.168,1.12,'#aca69b')
  b(0,2.79,.23,2.94,.139,.99,wall)
  return
 }
 // Open leaves over an opaque, recessed backing. The walk stops at the threshold.
 b(0,1.466,-.76,4.14,2.935,1.57,'#12252b')
 for(const s of [-1,1]){
  b(s*1.525,1.413,.081,.939,2.127,.084,'#2f515e',windowDay,false)
  for(const t of [1.012,2.018])b(t*s,1.454,.162,.077,2.254,.13,frame)
  b(2.216*s,1.57,.59,.32,3.14,2.42,wall)
  const theta=s*1.21,hinge=s*.978
  const leafX=hinge-s*.486*cos(theta),leafZ=.158+.486*sin(theta)*s
  const door=local(x+leafX*cos(a)+leafZ*sin(a),z-leafX*sin(a)+leafZ*cos(a),a+theta)
  door(0,1.397,0,.965,2.024,.071,'#45626b',windowDay,false)
  for(let edge of [-1,1]){
   door(edge*.469,1.397,0,.055,2.055,.096,frame)
   door(0,1.397+edge*.986,0,.94,.072,.099,frame)
  }
  door(0,1.014,.044,.94,.063,.058,frame)
  door(-s*.341,1.424,.091,.046,.45,.055,frame)
 }
 b(0,2.954,1.04,4.8,.29,2.39,wall)
 b(0,2.59,1.923,4.79,.56,.365,wall)
 b(0,2.63,.097,4.04,.351,.1,steel)
 for(let i=0;i<3;i++)b(0,.063+i*.129,2.11-i*.43,4.36,.129,2.24,'#b6b2aa')
 sign('欢迎回家',x+2.13*sin(a),2.59,z+2.13*cos(a),2.55,.416,a,'#972c22')
 b(1.99,1.77,1.842,.59,.45,.091,'#234659')
 sign(name.replace('学生公寓',''),x+1.99*cos(a)+1.91*sin(a),1.77,z-1.99*sin(a)+1.91*cos(a),.558,.167,a,'#fffdf1')
}


// Map polygons are used for walls, the roof slabs and the perimeter trim.
const surface=(color)=>enhanceSurface(new T.MeshLambertMaterial({color}),skyU,{seam:true,seamW:2.2,seamH:1.35,seamAmt:.11,grain:.042,ao:.14,eaveAO:.14,aoY:0,aoSpan:2.3,sheen:.08,key:'gm_wall',software})
const blocked=[],entrances=[]
function footprint(p,y,h,color,holes=[]){
 const ring=a=>a.map(([x,z])=>new T.Vector2(x,-z)),s=new T.Shape(ring(p))
 for(const b of holes)s.holes.push(new T.Path(ring(b)))
 const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:1})
 g.rotateX(-PI/2)
 const ob=mesh(g,surface(color));ob.position.y=y;return shellMesh(ob)
}
function edges(p,fn){
 for(let i=1;i<p.length;i++){
  let [x,z]=p[i-1],[X,Z]=p[i],m=(X+x)/2,n=(Z+z)/2,w=Math.hypot(X-x,Z-z),a=Math.atan2(z-Z,X-x)
  if(interior(m+.08*sin(a),n+.08*cos(a),p))a+=PI
  fn(local(m,n,a),w,a,m,n,i)
 }
}
function roofEdge(p,h){
 edges(p,(b,w)=>{b(0,h,0,w+.12,.88,.32,'#d8d1c4');b(0,h+.47,0,w+.18,.12,.45,'#e2dfd9',lit,false)})
}
const silver='#9ba9ac',bronze='#574439',cream='#ede8da',wine='#ad4335'
function windowGrid(b,x,y,z,w,h,c='#324f5c',splits=2,thickness=.075){
 pane(b,x,y,z,w,h,c)
 for(let j=1;j<splits;j++)b(x-w/2+j*w/splits,y,z+.112,thickness,h,.09,silver,lit,false)
 b(x,y+h*.21,z+.11,w,.055,.079,silver,lit,false)
 b(x,y-h/2-.045,z+.085,w+.09,.11,.27,'#a4a5a1',lit,false)
}
function vents(b,w,d,h){
 for(let j=0;j<Math.max(2,Math.floor(w/11));j++){
  let x=-w*.5+4.5+j*9.5
  if(x>w*.5-4)break
  b(x,h+.29,-d*.14,6.9,.38,d*.49,'#555d61')
  for(let i=0;i<5;i++)b(x-2.7+i*1.35,h+.52,-d*.14,1.26,.13,d*.48,'#445969',lit,false)
  b(x,h+.54,d*.29,2.7,1.08,1.88,'#cfccc4')
  b(x,h+.61,d*.29+.96,2.35,.68,.09,'#767876',lit,false)
 }
}
// Curtain-wall reflection sampled in world space. The glass is panelized in metres.
function glazing(mode){
 return new T.ShaderMaterial({uniforms:skyU,vertexShader:`
 varying vec3 wp,N;varying vec2 st;
 void main(){
  wp=(modelMatrix*vec4(position,1.)).xyz;N=normal;st=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`,fragmentShader:`
 varying vec3 wp,N;varying vec2 st;uniform sampler2D env;uniform float night,roomGlow;uniform vec3 sunDir,sunTint,horizon;
 ${noise}
 void main(){
 vec3 v=normalize(cameraPosition-wp);
 vec2 cells=st*vec2(${mode?'52.,14.':'25.,23.'});
 vec2 id=floor(cells);
 vec3 n=normalize(N+vec3(hash(id)-.5,hash(id+2.)-.5,.0)*.023);
 vec3 R=reflect(-v,n);
 vec3 c=texture2D(env,vec2(atan(R.z,R.x)/6.283185+.19,.5+asin(clamp(R.y,-.999,.999))/3.141592)).rgb;
 float sky=smoothstep(-.20,.055,R.y);
 float fres=pow(1.-abs(dot(v,n)),3.);
 c=mix(vec3(.017,.047,.061)+noise(R.xz*52.)*.032,c*vec3(.18,.46,.72)*mix(vec3(1.),sunTint,.35),sky);
 c=c*(.73+.16*hash(id))*vec3(.58,.85,.97)+vec3(.001,.018,.029)+fres*vec3(.05,.088,.11);
 ${mode?'c=mix(c,vec3(.005,.044,.079),.35);c+=vec3(.055,.185,.255)*pow(max(0.,dot(R,normalize(vec3(-.34,.82,.51)))),10.);':''}
 c+=pow(max(0.,dot(R,sunDir)),240.)*sunTint*1.75*(1.-night*.7);
 vec2 floorBay=vec2(floor(cells.x*.5),floor(cells.y));
 float floorLit=step(.44,hash(vec2(floorBay.y,3.1)))*step(.28,hash(floorBay+1.7));
 float stripGrad=smoothstep(.08,.35,fract(cells.y))*smoothstep(.98,.58,fract(cells.y));
 vec3 roomCol=mix(vec3(1.,.76,.42),vec3(.86,.93,1.),step(.55,hash(floorBay+7.3)));
 c=mix(c,vec3(.014,.044,.095)${mode?'+vec3(.24,.18,.11)*smoothstep(.0,.5,1.-st.y)':'+floorLit*stripGrad*roomCol*.62'},clamp(roomGlow*.92,0.,.92));
 vec2 seam=(.5-abs(fract(cells)-.5))/max(fwidth(cells),vec2(.001));
 float grid=1.-smoothstep(.02,.81,min(seam.x,seam.y));
 c=mix(c,vec3(.38,.5,.56)*(1.-night*.8),grid*${mode?'.09':'.31'});
 c=mix(c,horizon,1.-exp(-.0000013*dot(wp-cameraPosition,wp-cameraPosition)));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`})
}
// The library wings have large pale stone panels and unglazed stair-side walls.
const facadeStone=new T.MeshLambertMaterial({color:'#e7ddcc'})
facadeStone.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec3 stoneP;\n'+shader.vertexShader.replace('#include <project_vertex>', 'stoneP=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>')
 shader.fragmentShader='varying vec3 stoneP;\n'+noise+'\n'+shader.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 vec3 p=stoneP;
 vec3 N=abs(normalize(cross(dFdx(p),dFdy(p))));
 vec2 coord=vec2((p.x*N.z+p.z*N.x)/1.68,p.y/1.135);
 vec2 fw=max(fwidth(coord),vec2(.0004));
 vec2 edge=abs(fract(coord+.5)-.5);
 vec2 lines=1.-smoothstep(vec2(.002),vec2(.006)+.68*fw,edge);
 float grout=max(lines.x,lines.y)*(1.-smoothstep(.009,.12,max(fw.x,fw.y)));
 float grain=hash(floor(coord*236.))-.5;
 float tile=hash(floor(coord))-.5;
 diffuseColor.rgb*=(1.-.25*grout+.062*tile+.071*grain)*(.79+.21*smoothstep(.0,2.,p.y));`)
}
facadeStone.customProgramCacheKey=()=>'gm_facade_stone'
function library(){
 for(const id of [3867,3859,3860,3865,3866]){
  const p=geo(id),h=plan[id].h===2?9.65:14.7
  footprint(p,0,h-.06,ivory).material=facadeStone;footprint(p,h+.06,.16,'#7b7c7c');roofEdge(p,h)
  edges(p,(b,w,a,x,z,i)=>{
   shade(x,z,7+w*.3,6,.27)
   if(w<2.75)return
   const front=plan[id].h===2, fl=front?2:3
   const blind=front&&(id===3865&&i===1||id===3866&&i===6)
   // Preserve the seeded sequence even for the two stone walls.
   if(blind){
    for(let j=0;j<Math.round(w/2.9)*4;j++)rand()
    b(0,.22,.055,w,.44,.15,'#878483')
    return
   }
   let n=Math.max(1,Math.round(w/(front?2.9:2.12))),step=w/n
   if(w>20){
    for(let j=-1;j<=1;j++)windowGrid(b,j*w*.283,7.07,.125,w*.169,12.86,'#234560',4)
    for(let j=1;j<9;j++)b(0,j*1.42+.65,.259,w-.4,.065,.06,silver,lit,false)
   }else{
    for(let j=0;j<n;j++){
     const xx=(j+.5)*step-w/2
     for(let l=0;l<fl;l++){
      const c=pick(['#273d4e','#294659','#223d53','#37586a'])
      windowGrid(b,xx,l*4.5+2.42,.103,step*(front?.92:.65),front?2.84:3.33,front?'#1e526b':c,front?2:1)
      if(front)b(xx-.016,l*4.5+2.42,.249,.061,2.86,.075,'#ccd3cf',lit,false)
     }
     if(!front)b(xx-step*.46,7.05,.298,j%4===0?.49:.225,14.1,.75,trim,lit,false)
    }
   }
   if(!front)b(0,14.48,.073,w,.24,.29,trim,lit,false)
   b(0,.24,.071,w,.48,.23,'#7d7770')
  })
 }
 const bx=-4.9,bz=-32.2
 box(bx,20.45,bz,83.35,40.9,16.9,'#b6a588')
 box(bx,20.45,-23.74,80,40.9,.32,'#275071')
 const curtain=glazing(false)
 for(let s of [-1,1]){
  const geoG=new T.PlaneGeometry(26.8,38.7,32,1),pos=geoG.attributes.position
  for(let i=0;i<pos.count;i++){
   const u=pos.getX(i)*s/26.8+.5
   pos.setZ(i,1.96*u*u)
  }
  geoG.computeVertexNormals()
  const g=mesh(geoG,curtain,false,false);g.position.set(bx+s*24.4,20.9,-23.49)
  g.userData.focusSurface=true
  for(let i=0;i<9;i++)box(bx+s*(12.4+3*i),40.79,-23.65+1.95*(i/8)**2,3.36,.98,1.12,trim)
  const f=local(bx+s*39.4,-31.57)
  f(0,21.3,0,5.86,42.6,19.72,ivory);parapet(f,5.9,19.76,42.6,trim)
  for(let i=0;i<11;i++)windowGrid(f,0,2.1+i*3.76,9.94,3.32,3.57,'#2d5573',3)
  for(let i=-1;i<=1;i++)f(s*2.98,20.2,i*4,.14,38,1.36,'#315779')
  for(let j=0;j<10;j++)for(let i=0;i<6;i++){
   windowGrid(local(bx,-41,PI),s*(12.42+i*4.55),2.24+j*3.93,.08,2.88,2.14,'#365167')
  }
 }
 const main=local(bx,-32.25)
 main(0,21.5,0,22.5,43,22.4,ivory);parapet(main,22.5,22.4,43,trim)
 for(let s of [-1,1]){
  const b=local(bx,-32.25,s===1?0:PI)
  for(let j=0;j<11;j++)for(let i=-8;i<=8;i++){
   if(Math.abs(i)===4)continue
   pane(b,i*1.21,2.53+3.72*j,11.29,.87,2.03,'#253e51')
  }
  for(let i=-9;i<=8;i++)b((i+.5)*1.21,21.73,11.41,.134,43.5,.48,trim)
  for(let i=1;i<38;i++)b(0,i*1.12,11.217,22.43,.027,.044,'#c3b6a3',lit,false)
 }
 for(let i of [-24,24])vents(local(bx+i,-32),24,13,40.98)
 disc(bx,43.28,-32,4,.88,silver);inst(ball,lit,'#f4f4eb',bx,47.92,-32,4.98,4.98,4.98)
 const X=-2.91,Z=-4.08
 disc(X,5.53,Z,12.54,11.06,'#1b3040')
 for(let j=0;j<4;j++)disc(X,1.05+j*3.16,Z,12.66,.18,ivory)
 const dome=new T.SphereGeometry(12.64,64,32,0,TAU,0,PI/2)
 const domeMesh=mesh(dome,glazing(true))
 domeMesh.position.set(X,10.66,Z);domeMesh.userData.focusSurface=true
 disc(X,10.67,Z,12.73,.36,'#596670')
 box(-2.56,5.62,8.4,7,10.34,1.16,'#46616b')
 box(-2.61,8.174,10.27,7.77,.32,2.94,'#d9dedf')
 for(let i=-2;i<=2;i++)box(-2.61+1.22*i,7.968,10.55,.073,.14,2.02,'#858d8e')
 for(let i=-1;i<=1;i++)box(-2.61+i*2.12,8.65,10.38,2.046,.74,.064,'#7996a1')
 for(let j=-3;j<=3;j++)box(-2.55+j*.94,6.5,9.05,.066,3.92,.117,'#a4a7a4')
 box(-2.72,8.06,9.7,7.04,.22,2.35,silver)
 for(let i=0;i<30;i++){
  const h=4.62-i*.152,w=6.5+i*.227
  const z=9.45+i*.46
  box(-2.78,h*.5,z,w,h,.465,'#b1a99c')
  box(-2.78,h+.014,z+.19,w,.033,.066,'#81796e',0,lit,false)
  box(-2.78,h+.04,z,1.53,.088,.48,i%7===0?'#975445':'#67795e')
  for(let s of [-1,1])box(-2.78+s*.88,h+.103,z,.158,.222,.49,'#dbd3c5')
 }
 for(let s of [-1,1]){
  let a=s*.243
  inst(cube,lit,'#79776e',-2.76+s*4.94,3.07,16.26,.14,.12,14.75,a,.309)
  for(let i=0;i<10;i++)box(-2.76+s*(3.24+i*.372),4.97-i*.49,9.65+i*1.46,.08,.91,.08,silver)
 }
 for(let k=3928;k<=3931;k++){
  const p=geo(k)
  footprint(p,.015,.256,'#5e312d')
  edges(p,(b,w)=>{
   b(0,.19,0,w,.383,.25,'#968478')
   b(0,.397,0,w+.07,.084,.38,'#e0d4c1')
  })
 }
 box(-2.5,.28,35.6,5,.56,1.9,'#887b6d');box(-2.5,1.1,35.6,4.36,1.43,.86,'#8e7b67')
 sign('图书馆',-2.52,1.14,36.08,2.34,.63,0,'#eddbc4')
}
library()
// Multi-storey classroom blocks and residential wings, rotated to survey headings.
function rectInfo(p){
 let {x,z}=limits(p),max=0,a=0
 edges(p,(b,w,theta)=>{if(w>max){max=w;a=theta}})
 a=Math.atan(Math.tan(a))
 const q=limits(p.map(([px,pz])=>[(px-x)*cos(a)-(pz-z)*sin(a),(px-x)*sin(a)+(pz-z)*cos(a)]))
 return [x,z,q.w,q.d,a]
}
function campusBlock(x,z,w,d,a,levels,style='m',number='',id=0){
 const apt=style==='apt',old=style==='old',outer=style==='extra',older=style==='north',F=apt||outer?3.24:older?3.45:3.78,h=levels*F
 const b=local(x,z,a),color=outer?'#c3b6a9':old?'#dddeda':'#e3e3da',cap=old?'#464f55':wine
 let bays=Math.max(3,Math.round(w/(apt?4.53:old?4.24:5.32))),unit=w/bays
 const dorm=apt||older?dormLayout(id,x,z,w,d,a,bays):null
 shade(x,z,w*.75,d*1.43,.66)
 b(0,h*.5,0,w,h,d,color);parapet(b,w,d,h,'#e6e5df')
 for(let s of [1,-1]){
  const f=local(x,z,a+(s===1?0:PI)),D=d/2,bal=apt&&s===1
  const doorSide=dorm&&s===dorm.wallSide
  for(let j=0;j<bays;j++){
   const xx=(j+.5)*unit-w/2
   for(let l=0;l<levels;l++){
    let y=l*F+.53*F
    const c=pick(['#273c44','#354c56','#3c525b','#294859','#2e424b'])
    if(outer){pane(f,xx,y,D+.06,unit*.54,F*.58,c);continue}
    if(doorSide&&l===0&&(j===0||j===bays-1)){
     rand()
     if(bal&&rand()<.55){rand();rand();rand();rand()}
     continue
    }
    windowGrid(f,xx,y,D+.072,unit*(bal?.86:older||apt?.515:old?.7:.77),F*(bal?.805:.59),c,older||apt?3:4)
    if(bal){
     for(let r=-3;r<=3;r++)f(xx+r*unit/8,y-.91,D+1.36,.029,.91,.035,'#495055',lit,false)
     f(xx,y-1.08,D+1.28,unit,.51,.17,'#7d8889',lit,false)
     for(let h of [-.43,-.7])f(xx,y+h,D+1.35,unit,.062,.08,'#3c4344',lit,false)
     if(rand()<.55)f(xx+range(-.83,.95),y-.78,D+1.38,range(.61,1.35),range(.5,.95),.055,pick(['#8d7171','#576780','#ded9d0','#aea6a1','#c6cdca']),lit,false)
    }
    if((apt&&!bal||old||older)&&j%2===0){
     f(xx+unit*.38,y-.52,D+.28,.82,.55,.47,'#d5d4cd',lit,false)
     f(xx+unit*.38,y-.52,D+.534,.52,.42,.043,'#6e7979',lit,false)
     for(let k=-2;k<=2;k++)f(xx+unit*.38,y-.52+k*.079,D+.568,.51,.017,.03,'#c0c4bd',lit,false)
    }
   }
   if(!outer){
    let accent=bal?(j%3===1||j%3===2):older?j>1&&j<bays-1:old?j%4===0:false
    f(xx-unit/2,h*.5,D+(bal?.66:.15),older?.19:bal?.342:.265,h,bal?1.49:.47,accent?(older?'#bb6152':cap):cream)
   }
  }
  for(let l=0;l<=levels;l++){
   f(0,l*F,D+(bal?.71:.21),w+.35,outer?.18:older?.18:.32,bal?1.65:.47,outer?'#b7a590':older?'#bf6559':bal?cream:(!older&&!old&&l===levels)?wine:old&&l===levels-1?'#475355':color)
  }
  for(let l=0;l<levels;l++){
   f(w/2+.01,l*F+F*.52,0,.159,F*.48,1.35,deep)
   if(!old&&!older&&!apt&&!outer)f(w/2+.07,l*F,0,.22,.2,d+.33,l>=1?wine:'#c9c7c1')
  }
  if(!outer){
   if(!dorm){
   const ex=0
   entrances.push([x+s*(ex*cos(a)+(D+3.2)*sin(a)),z+s*((D+3.2)*cos(a)-ex*sin(a))])
   if(!bal&&!older){
    f(ex,h*.5,D+.46,4.63,h+.78,1.07,old?'#53565a':wine)
    for(let l=0;l<levels;l++)windowGrid(f,ex,F*(l+.51),D+1.07,3.22,F*.71,'#344c56',3)
   }
   f(ex,1.35,D+1.12,4.1,2.7,.29,'#243940');f(ex,3.04,D+1.68,6.6,.32,3.44,cream)
   for(let i=0;i<3;i++)f(ex,.1+i*.142,D+3.25-i*.39,6.63,.15,1.4,'#b9afa1')
   }
   if(bal){
    for(let j=0;j+2<=bays;j+=3)f((j+1.5)*unit-w/2,h-.279,D+1.515,unit+.29,.49,.115,wine)
   }
   if(!old&&!older){
    f(0,h+1.56,D-1,w-.4,.36,.44,color)
    for(let j=0;j<=bays;j++)f((w-1)*(j/bays-.5),h+.8,D-1,.3,1.6,.34,color)
   }
  }
 }
 if(apt){
  b(0,h+.012,0,w-1,.14,d-1,'#92928e')
  for(let j=0;j<=bays;j++)b((w-1)*(j/bays-.5),h+1.58,0,.32,.33,d-1.8,cream)
  b(0,h+1.58,0,w-1.23,.33,.34,cream)
  b(dorm.main.offset,h+.85,0,4.18,1.68,4.2,'#dcddd8')
  // Rooftop solar water-heater arrays typical of Shandong university dormitories.
  const prevOrn=ornament;ornament=true
  for(let sx=-w*.36;sx<=w*.36;sx+=6.6){
   if(Math.abs(sx-dorm.main.offset)<4.2)continue
   for(const sz of [-d*.22,d*.22]){
    const wx=x+sx*cos(a)+sz*sin(a),wz=z-sx*sin(a)+sz*cos(a)
    inst(cube,lit,'#2a4462',wx,h+.78,wz,4.2,.09,1.85,a,.52,0,false)
    inst(cyl,lit,'#ecebe4',wx-.8*sin(a),h+1.26,wz-.8*cos(a),.24,4.2,.24,a,0,PI/2,false)
   }
  }
  ornament=prevOrn
  for(let s of [-1,1])for(let k of [-1,1])
    b(s*w*.5,h*.5,k*(d*.5-.06),.22,h+.24,.246,wine)
 }else if(!outer){
  vents(b,w,d,h);b(w*.11,h+.91,0,5.9,1.76,d*.38,'#ccc9c0')
  if(!old&&!older){
   for(let s of [-1,1]){
    b(.08*w,h+1.4,s*d*.38,.22*w,.33,.28,wine)
    for(let j=0;j<=3;j++)b(.08*w+(j-1.5)*w*.071,h+.675,s*d*.38,.29,1.46,.29,wine)
   }
   for(let j=0;j<=3;j++)b(.08*w+(j-1.5)*w*.071,h+1.42,0,.32,.31,d*.78,wine)
  }
 }
 else b(0,h+.5,0,w*.74,1,d*.34,'#aaa297')
 if(number){
  if(apt) {
   const text=number.replace('学生公寓','')
   for(let k=0;k<text.length;k++){
    const u=-w*.5-.14,v=d*.278
    sign(text[k],x+u*cos(a)+v*sin(a),h-2.34-k*1.22,z-u*sin(a)+v*cos(a),1.03,1.05,a-PI/2,'#9e4640')
   }
  }
  const t=(number.match(/\d+/)||[''])[0]
  const s=cos(a)>0?1:-1,xx=w*.5+.19,zz=-d*.27
  sign(t,x+xx*cos(a)+zz*sin(a),h-2.45,z-xx*sin(a)+zz*cos(a),2.2,1.65,a+PI/2,'#9c3830')
 }
}
for(const {id,p,h,name,kind} of entries){
 if(!h||id>=3859&&id<=3868||[3948,3982,4077,4081,4091].includes(id))continue
 const apt=kind==='dormitory'
 campusBlock(...rectInfo(p),h,apt?(id>4000?'north':'apt'):kind==='apartments'||kind==='residential'?'extra':(id>4036&&id<4084)?'old':'m',name,id)
}
function complex(id,holes=[]){
 const p=geo(id),h=plan[id].h*3.75
 footprint(p,0,h-.06,'#e2e2da',holes);footprint(p,h+.06,.18,roof,holes);roofEdge(p,h)
 for(const q of [p,...holes])edges(q,(b,w,a,x,z,i)=>{
  if(q!==p)b=local(x,z,a+PI)
  if(w<4)return
  const n=Math.round(w/4.2)
  const portal=id===3948&&i===m1.edge
  for(let j=0;j<n;j++){
   const xx=w*((j+.5)/n-.5)
   for(let l=0;l<6;l++){
    if(portal&&l<2&&Math.abs(xx)<6){rand();continue} // preserve the seeded glazing sequence
    windowGrid(b,xx,2.02+l*3.75,.09,w/n*.72,2.25,'#354954',3)
   }
  }
  for(let j=0;j<=6;j++){
   if(portal&&j<2){
    for(const side of [-1,1])b(side*(w/4+2.8),j*3.75,.18,w/2-5.6,.36,.43,j?cream:wine)
   }else b(0,j*3.75,.18,w,.36,.43,j%3===0?wine:cream)
  }
  b(-w*.38,h/2,.14,1.02,h,.52,wine)
 })
}
complex(3948);complex(4081,[geo(4080)])
for(const u of [-4,0,4])for(const v of [2,6])entrances.push(m1.point(u,v))
for(let x of [-229,-218,-207])for(let z of [51,134])box(x,23.07,z,8.4,.85,6.3,'#646968')
function hall(){
 const p=geo(4091)
 footprint(p,0,13.52,'#e1dfd8');footprint(p,13.52,.32,'#8b8880');roofEdge(p,13.92)
 edges(p,(b,w,a,x,z)=>{
  for(let i=0;i<3;i++)if(w>=4.1)windowGrid(b,0,i*4.31+2.03,.111,w*.64,1.58,'#384142',4)
 })
 for(let i=0;i<3;i++)inst(cyl,lit,['#747a79','#91948d','#525c63'][i],-297,14.25+i*.34,-382,12.8-2*i,.52,19.7-2*i)
 box(-281.6,8,-382,.58,9.69,3.67,'#383b40')
 ;[...'通德会堂'].forEach((s,i)=>sign(s,-281.27,10.97-i*2.02,-382,1.57,1.72,PI/2,'#d3b479'))
 for(const s of [1,-1])for(let j=0;j<20;j++)box(-279.4-j*.49,.1+j*.111,-382+14*s,1,.25+j*.22,3.68,'#98928d')
}
hall()
function canteen(id){
 const {x,z,w,d}=limits(geo(id)),f=local(x,z)
 shade(x,z,w*.74,d*.86,.57)
 f(0,5,0,w-4,10,d-3,'#584f45')
 f(0,5,0,w-3.86,9.36,d-2.83,'#344852',lightWin)
 for(let s of [-1,1]){
  for(let j=1;j<6;j++){
   f(s*(w/2-1.83),j*1.62,0,.14,.097,d-2.6,silver)
   f(0,j*1.62,s*(d/2-1.32),w-3.65,.097,.15,silver)
  }
 }
 f(0,10.33,0,w,1.05,d,cream);f(0,10.95,0,w-.85,.22,d-.73,'#8e8f88')
 for(let s of [-1,1]){
  for(let j=-d/2+1.7;j<d/2;j+=4.28)f(s*(w/2-.78),5.18,j,.49,10.32,.49,cream)
  for(let j=-w/2+1.4;j<w/2;j+=3.62)f(j,5.18,s*(d/2-.9),.28,10.32,.38,cream)
 }
 for(let i=-1;i<=1;i++){
  f(-w*.5+1.21,2.02,i*2,1.12,4.1,1.95,'#202935')
  f(-w*.5+1.21,4.41,i*2,4.29,.34,2.1,cream)
 }
 const south=id===3982,angle=south?PI:-PI/2
 const X=south?172.6:x-w/2,Z=south?z-d/2:z
 const door=local(X,Z,angle)
 door(0,2.52,-.48,10.95,5.04,1.38,'#29404b')
 for(let j=-5;j<=5;j++)door(j*.96,2.48,.233,.059,4.95,.082,silver)
 door(0,3.28,.24,10.95,.114,.114,silver)
 door(0,5.39,0,13,.68,5.75,cream)
 for(let i of [-1,1])door(i*5.65,2.61,1.31,.35,5.22,.35,cream)
 for(let j=-3;j<=3;j++)door(j*.937,2,.313,.064,3.95,.112,'#c8ccca')
 for(let j=-2;j<=2;j++)door(j*.937,1.51,.372,.9,.091,.09,silver)
 door(0,6.18,2.71,13.11,1.9,.42,'#efe9d9')
 sign(plan[id].name,X+2.98*sin(angle),6.2,Z+2.98*cos(angle),8.6,1.71,angle,'#a22e21')
 for(let s of [-1,1]){
  door(3.97*s,2.32,1.68,.37,4.68,.52,'#e8e3d6')
  door(3.38*s,1.61,.36,.48,.79,.15,'#276782')
  for(let j=0;j<3;j++)door(3.38*s,1.8-j*.11,.45,.34,.032,.025,cream,lit,false)
 }
 for(let j=0;j<3;j++)door(0,.069+j*.112,3.63-j*.34,10.8,.15,.94,'#b5aa96')
 if(id===3982){
  f(-30,11.13,0,61,.37,52,'#c9c2b1')
  for(let i=0;i<17;i++)f(-60+i*3.76,11.55,0,.39,.63,51,'#e6e2d9')
  for(let i=-6;i<=6;i++)f(-30,11.64,i*4,60,.52,.46,'#eae6d9')
 }else{
  f(-6,11.32,-10,26,1,33,'#6e7b7b')
  for(let k of [-1,1])inst(ball,lit,'#9aa9a5',x-6,11.6,z-10+k*7,11,2.44,6.3)
 }
}
canteen(4077);canteen(3982)
function westGate(){
 const savedSeed=seed
 const gx=-435,gz=236.3,b=local(gx,gz,-PI/2)
 const charcoal='#6e747a',charcoalDark='#5e646a',stripe='#ecebe6',metalRoof='#7a8086'
 const addGateExtrude=(shape,depth,col,x,y,z)=>{
  const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:18})
  g.translate(0,0,-depth/2);g.rotateY(-PI/2)
  const m=mesh(g,surface(col),true,true);m.position.set(x,y,z);return m
 }
 for(const s of [-1,1]){
  // Inner vehicle piers and outer pedestrian piers in charcoal-grey granite with 5 horizontal off-white bands.
  b(10*s,3.6,0,4.0,7.2,7.0,charcoal)
  b(16.2*s,3.35,0,2.6,6.7,5.8,charcoal)
  b(13.1*s,6.6,0,10.2,1.25,7.2,charcoalDark)
  // Symmetrical single-storey charcoal-grey guardhouse wings with recessed blue-tinted glass curtain walls.
  b(20.8*s,2.9,0,6.8,5.8,5.6,charcoal)
  b(20.8*s,5.96,0,7.2,.44,6.1,metalRoof)
  b(20.8*s,2.85,2.76,4.9,4.1,.24,'#1c3e56',windowDay,false)
  for(let i=-1;i<=1;i++)b(20.8*s+i*1.6,2.85,2.88,.08,4.1,.1,'#96a0a6',lit,false)
  b(20.8*s,2.85,2.88,4.9,.08,.1,'#96a0a6',lit,false)
  // Five crisp horizontal off-white stone reveal bands across piers and wing flanks.
  for(let i=0;i<5;i++){
   const y=.85+i*1.2
   b(10*s,y,0,4.14,.15,7.14,stripe,lit,false)
   b(16.2*s,y,0,2.74,.15,5.94,stripe,lit,false)
   b(24.05*s,y,0,.55,.15,5.74,stripe,lit,false)
  }
  // Low trimmed evergreen hedge along each guardhouse base.
  b(20.8*s,.38,3.25,6.8,.76,.85,'#45692a',lit,false)
  // Double-leaf silver vertical-picket metal pedestrian swing gates in both side passages.
  for(const y of [.32,2.05])b(13.1*s,y,.3,3.5,.06,.07,'#c4cbd0',lit,false)
  const prev=ornament;ornament=true
  for(let k=-6;k<=6;k++)b(13.1*s+k*.27,1.18,.3,.026,1.76,.026,'#c8cfd4',lit,false)
  ornament=prev
 }
 // South guardhouse dark-blue police fascia sign ("高密巡警 POLICE 青岛科技大学警务室").
 b(20.8,5.38,2.92,6.5,.92,.12,'#1e3e7a',lit,false)
 sign('青岛科技大学警务室',gx-3.02,5.38,gz+20.8,5.6,.48,-PI/2,'#ffffff')

 // Main charcoal-grey lintel with TWO true open-sky circular portholes + brushed silver trim rings.
 {
  const ls=new T.Shape()
  ls.moveTo(-11.4,7.2);ls.lineTo(11.4,7.2);ls.lineTo(11.4,9.85);ls.lineTo(-11.4,9.85);ls.closePath()
  for(const s of [-1,1]){
   const hole=new T.Path();hole.absarc(9.75*s,8.55,.56,0,TAU,true);ls.holes.push(hole)
  }
  addGateExtrude(ls,4.6,charcoal,gx,0,gz)
  for(const s of [-1,1]){
   for(const dx of [-2.32,2.32]){
    const ring=mesh(new T.TorusGeometry(.57,.065,10,32),surface('#e2e6ea'))
    ring.position.set(gx+dx,8.55,gz+s*9.75);ring.rotation.y=-PI/2
   }
   const sleeve=mesh(new T.CylinderGeometry(.56,.56,4.66,24,1,true).rotateZ(PI/2),new T.MeshLambertMaterial({color:'#8c9399',side:T.DoubleSide}),false,false)
   sleeve.position.set(gx,8.55,gz+s*9.75)
  }
 }
 // Lower soffit frame, 12 protruding square grey dentil blocks, and recessed ceiling lights.
 b(0,7.25,0,22.8,.22,5.1,charcoalDark)
 for(let j=0;j<12;j++)b(-8.25+j*1.5,7.38,2.42,.36,.32,.34,'#858b91',lit,false)
 for(let j=-4;j<=4;j++)b(j*2.1,7.12,0,.38,.06,2.8,'#fff4d2',bulbs,false)
 sign('青岛科技大学',gx-2.38,8.58,gz,13.6,2.1,-PI/2,'#b81816')

 // Outward-flared inverted-trapezoidal grey metal canopy lifted on 8 cylindrical struts.
 for(let k=0;k<8;k++)disc(gx,10.42,gz-9.8+k*2.8,.16,1.18,'#8c9298')
 {
  const cs=new T.Shape()
  cs.moveTo(-11.3,10.95);cs.lineTo(11.3,10.95);cs.lineTo(12.75,12.22);cs.lineTo(-12.75,12.22);cs.closePath()
  addGateExtrude(cs,6.1,metalRoof,gx,0,gz)
 }
 b(0,12.28,0,25.6,.12,6.25,'#9da3a9',lit,false)

 // Driveway hardware: north retractable gate, boom barriers, blue entry sign, interior booth, 5-globe lamps & curb bollards.
 {
  const prev=ornament;ornament=true
  for(const y of [.24,1.52])b(-5.9,y,.4,4.2,.07,.32,'#c7cdd1',lit,false)
  for(let u=-7.9;u<=-3.8;u+=.42){
   b(u,.88,.4,.05,1.28,.3,'#d4d9dc',lit,false)
   if(u+.42<=-3.8){
    inst(cube,lit,'#bcc3c7',gx-.4,.88,gz+u+.21,.04,1.32,.04,-PI/2,0,.44,false)
    inst(cube,lit,'#bcc3c7',gx-.4,.88,gz+u+.21,.04,1.32,.04,-PI/2,0,-.44,false)
   }
  }
  ornament=prev
  // Boom barriers on outer lanes (center walking line z=236.55 kept unobstructed).
  for(const s of [-1,1]){
   b(7.4*s,.54,-1.2,.36,1.08,.32,'#dce0e2',lit,false)
   b(7.4*s,1.12,-1.2,.4,.08,.36,'#24478c',lit,false)
   for(let k=0;k<5;k++)b(s*(6.8-k*.52),.88,-1.2,.46,.07,.06,k%2?'#f4f2eb':'#d13627',lit,false)
  }
  // Low center traffic divider rail (height 0.46m < walk collision floor 0.53m) and blue entry sign.
  b(1.5,.23,2.2,.08,.46,4.8,'#e8e9e5',lit,false)
  b(3.4,1.0,3.2,.06,2.0,.06,'#bcc2c6',lit,false)
  b(3.4,1.62,3.2,.76,.92,.06,'#2258a8',lit,false)
  sign('入口',gx-3.26,1.7,gz+3.4,.58,.3,-PI/2,'#ffffff')
  // Small grey-and-glass interior security booth inside the north lane.
  b(-5.8,1.35,-5.8,2.1,2.7,2.4,'#8c9298')
  b(-5.8,1.52,-5.8,2.18,1.3,1.85,'#264050',windowDay,false)
  b(-5.8,2.78,-5.8,2.55,.2,2.85,'#d6dadf',lit,false)
  // Two iconic white-shaft gold-base 5-globe streetlamps on the north and south forecourt plazas.
  for(const lz of [218.5,254.0]){
   const lx=-449.0
   disc(lx,.55,lz,.26,1.1,'#c7a64b')
   disc(lx,3.4,lz,.11,4.8,'#f0efe9')
   disc(lx,5.95,lz,.24,.45,'#c7a64b')
   inst(ball,bulbs,'#fff7dc',lx,6.55,lz,.28,.28,.28,0,0,0,false)
   for(let k=0;k<4;k++){
    const a=k*PI/2+PI/4
    inst(cube,lit,'#c7a64b',lx+.36*cos(a),6.02,lz+.36*sin(a),.72,.05,.05,a,0,0,false)
    inst(ball,bulbs,'#fff7dc',lx+.68*cos(a),6.22,lz+.68*sin(a),.23,.23,.23,0,0,0,false)
   }
   lamps.push([lx,6.4,lz])
  }
  // Cylindrical beige stone bollards along the Chang'an Ave outer forecourt curb.
  for(const [z1,z2] of [[208,224],[249,264]])for(let z=z1;z<=z2;z+=2.6)disc(-465.5,.34,z,.22,.68,'#cfc4b4')
 }
 seed=savedSeed
}
westGate()
function northGate(){
 const savedSeed=seed
 const graniteMat=surface('#757a80'),graniteDark=surface('#666b71'),whiteTrim='#ecebe6',royalBlue='#24478c'
 const addExtrude=(shape,depth,mat,x,y,z)=>{
  const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:16})
  g.translate(0,0,-depth/2)
  const m=mesh(g,mat,true,true);m.position.set(x,y,z);return m
 }
 // East (screen-left from Xingtan W. St.) tall open-top twin-blade dark-grey granite monument with concave wing wall.
 {
  const ex=-198.6,ez=-548.0
  const blade=(withWing)=>{
   const s=new T.Shape()
   s.moveTo(0,0);s.lineTo(0,9.2);s.lineTo(2.35,7.35)
   if(withWing){
    s.lineTo(2.35,4.35);s.quadraticCurveTo(2.35,2.25,4.55,2.25);s.lineTo(8.9,2.25);s.lineTo(8.9,0)
   }else{
    s.lineTo(2.35,0)
   }
   s.closePath()
   const hole=new T.Path();hole.absarc(1.22,7.15,.41,0,TAU,true);s.holes.push(hole)
   return s
  }
  addExtrude(blade(true),.58,graniteMat,ex,0,ez-.42)
  addExtrude(blade(false),.58,graniteDark,ex,0,ez+.72)
  // Solid wing wall depth cleanly behind the front blade and horizontal cross-ties inside the twin-blade slot.
  box(ex+5.6,1.12,ez+.36,6.6,2.24,.94,'#72777d')
  for(const y of [3.2,5.3,6.45])box(ex+1.18,y,ez+.15,1.8,.42,.56,'#62676d')
  // Circular white oculus liner ring on front slab and three stacked horizontal white bars protruding at the outer edge.
  const ring=mesh(new T.TorusGeometry(.42,.065,10,28),surface(whiteTrim))
  ring.position.set(ex+1.22,7.15,ez-.72)
  const sleeve=mesh(new T.CylinderGeometry(.415,.415,.6,24,1,true).rotateX(PI/2),new T.MeshLambertMaterial({color:whiteTrim,side:T.DoubleSide}),false,false)
  sleeve.position.set(ex+1.22,7.15,ez-.42)
  for(let k=0;k<3;k++)box(ex+2.05,6.28-k*.29,ez-.42,1.18,.12,.68,whiteTrim,0,lit,false)
  // Small white plaque near inner curve base.
  box(ex+1.45,1.72,ez-.74,.86,.24,.04,'#e4e3dc',0,lit,false)
 }
 // West (screen-right from Xingtan W. St.) shorter, wider double-slab granite monument with golden school-name wing wall.
 {
  const wx=-216.4,wz=-548.2
  const front=new T.Shape()
  front.moveTo(0,0);front.lineTo(0,5.95);front.lineTo(-2.55,5.25);front.lineTo(-2.55,3.75)
  front.quadraticCurveTo(-2.55,2.25,-4.45,2.25);front.lineTo(-9.4,2.25);front.lineTo(-9.4,0);front.closePath()
  const hole=new T.Path();hole.absarc(-1.28,4.88,.37,0,TAU,true);front.holes.push(hole)
  addExtrude(front,.64,graniteMat,wx,0,wz-.36)
  // Stepped rear slab slightly offset east and taller, with matching through-hole for clean daylight view.
  const rear=new T.Shape()
  rear.moveTo(.48,0);rear.lineTo(.48,6.25);rear.lineTo(-1.95,5.58);rear.lineTo(-1.95,0);rear.closePath()
  const holeR=new T.Path();holeR.absarc(-1.28,4.88,.39,0,TAU,true);rear.holes.push(holeR)
  addExtrude(rear,.58,graniteDark,wx,0,wz+.62)
  // Wing wall backing cleanly behind the front slab.
  box(wx-5.95,1.12,wz+.42,6.9,2.24,.88,'#71767c')
  // Oculus white ring + liner and three projecting horizontal white bars.
  const ring=mesh(new T.TorusGeometry(.38,.06,10,28),surface(whiteTrim))
  ring.position.set(wx-1.28,4.88,wz-.69)
  const sleeve=mesh(new T.CylinderGeometry(.375,.375,.66,24,1,true).rotateX(PI/2),new T.MeshLambertMaterial({color:whiteTrim,side:T.DoubleSide}),false,false)
  sleeve.position.set(wx-1.28,4.88,wz-.36)
  for(let k=0;k<3;k++)box(wx-2.18,4.16-k*.26,wz-.36,1.42,.11,.74,whiteTrim,0,lit,false)
  box(wx-1.38,1.55,wz-.71,.82,.22,.04,'#e4e3dc',0,lit,false)
  // Golden metallic "青岛科技大学" calligraphy mounted across the west dark-grey granite wing wall.
  box(wx-6.1,1.08,wz-.71,5.9,1.02,.07,'#212529',0,lit,false)
  sign('青岛科技大学',wx-6.1,1.09,wz-.77,5.5,.88,PI,'#e2be68')
 }
 // Single-storey white campus guardhouse / service lodge (OSM 4088) with royal-blue fascia, blue base skirt and east columned portico.
 {
  const gh=local(-228.4,-543.4,PI)
  gh(0,.38,0,15.8,.76,5.8,royalBlue)
  gh(0,2.16,0,15.8,2.8,5.8,'#efeee8')
  gh(0,3.66,0,16.8,.2,6.7,'#f3f2ed')
  gh(0,3.88,0,17.0,.26,6.85,royalBlue)
  gh(0,4.05,0,16.5,.1,6.4,'#e4e3dc')
  for(const u of [-5.5,-2.8,-.2,4.4,6.4])windowGrid(gh,u,2.18,2.94,1.4,1.58,'#2e424e',2)
  // Recessed entrance door on the western half of the north facade.
  gh(2.1,1.48,2.93,1.55,2.42,.14,'#253742')
  // Open covered portico extending east toward the gate driveway behind the west monument.
  const pt=local(-218.2,-544.0,PI)
  pt(0,3.66,0,5.2,.2,4.8,'#f3f2ed')
  pt(0,3.88,0,5.4,.26,4.95,royalBlue)
  pt(0,4.05,0,5.0,.1,4.55,'#e4e3dc')
  for(const dz of [-1.85,1.85])pt(-2.1,1.78,dz,.36,3.56,.36,'#efeee8')
 }
 // Central security sentry booth (岗亭) on median island between exit (east) and entry (west) lanes.
 {
  const sx=-206.4,sz=-545.2
  box(sx,.09,sz,2.6,.18,4.6,'#d2d3ce')
  box(sx,1.45,sz,1.9,2.55,2.3,'#e6e7e2')
  box(sx,1.62,sz,1.98,1.35,1.75,'#2c4452',0,windowDay,false)
  box(sx,1.62,sz,1.4,1.35,2.38,'#2c4452',0,windowDay,false)
  box(sx,2.84,sz,2.55,.22,2.9,'#eff0ec')
  // Dual automatic boom barriers flanking the central booth.
  for(const s of [-1,1]){
   box(sx+s*1.08,.56,sz-1.1,.34,1.12,.32,'#dce0e2')
   box(sx+s*1.08,1.15,sz-1.1,.38,.08,.36,royalBlue)
   for(let k=0;k<6;k++)box(sx+s*(1.55+k*.52),.92,sz-1.1,.46,.07,.06,k%2?'#f4f2eb':'#d13627',0,lit,false)
  }
 }
 // Silver stainless-steel retractable folding gate (伸缩门) on the east (exit) lane next to the tall east monument.
 {
  const gx1=-202.9,gx2=-198.8,gz=-547.9
  for(const y of [.22,1.42])box((gx1+gx2)*.5,y,gz,gx2-gx1,.07,.34,'#c7cdd0',0,lit,false)
  const prev=ornament;ornament=true
  for(let x=gx1;x<=gx2+.01;x+=.41){
   box(x,.82,gz,.05,1.22,.32,'#d4d9dc',0,lit,false)
   if(x+.41<=gx2+.01){
    inst(cube,lit,'#bcc3c7',x+.205,.82,gz,.04,1.26,.04,0,0,.44,false)
    inst(cube,lit,'#bcc3c7',x+.205,.82,gz,.04,1.26,.04,0,0,-.44,false)
   }
  }
  ornament=prev
 }
 // Blue entry directional sign, low white pedestrian railing, and concrete trapezoid curb blocks (隔离墩).
 {
  box(-211.0,1.05,-551.8,.06,2.1,.06,'#bcc2c6',0,lit,false)
  box(-211.0,1.65,-551.8,.78,.96,.06,'#2258a8',0,lit,false)
  sign('入口',-211.0,1.74,-551.85,.62,.32,PI,'#ffffff')
  for(const u of [-212.2,-213.6,-215.0])box(u,.45,-550.2,.05,.9,.05,'#e7e8e4',0,lit,false)
  box(-213.6,.82,-550.2,3.1,.06,.05,'#e7e8e4',0,lit,false)
  const curbBlock=(x,z,a=0)=>{
   box(x,.1,z,.64,.2,.4,'#8f3e36',a,lit,false)
   box(x,.34,z,.54,.36,.32,'#eae9e3',a,lit,false)
  }
  for(let z=-549.8;z>=-561.5;z-=2.3)curbBlock(-203.2,z,PI/2)
  for(let x=-236;x<=-215.5;x+=3.2)curbBlock(x,-558.2,0)
  for(let x=-198;x<=-182;x+=3.2)curbBlock(x,-558.2,0)
 }
 // Forecourt lighting placed cleanly outside the signage sightline and nighttime uplights.
 for(const lx of [-238.5,-187.5])lamp(lx,-557.5,5.4)
 uplights.push([-197.4,3.8,-549.3,5.5,8.2,PI,'#ffe1ad'],[-217.6,3.2,-549.4,5.5,6.2,PI,'#ffe1ad'],[-222.5,1.2,-549.5,7.8,2.8,PI,'#ffd188'])
 seed=savedSeed
}
northGate()
box(212,4.5,199,63,9,32,'#bcb4a8');box(212,9.2,199,65,.52,34,'#83847f')
eachLine(geo(3886),1.74,(x,z)=>box(x,.496,z,.22,.32,.22,'#bbbdae'))
edges(geo(3886),(b,w)=>b(0,.52,0,w,.16,.23,'#bfb8a8'))
eachLine(lakePts,.65,(x,z)=>{
 let r=range(.35,1.13)
 inst(rock,lit,pick(stone),x+range(-.7,.7),.39,z+range(-.7,.7),r,range(.34,.8),.76*r,rand()*TAU,range(-.5,.5),.19,false)
})
for(let id of [3870,3871,3874,3875]){
 const p=geo(id);footprint(p,.35,.55,'#866443')
 const {x,z,w,d}=limits(p)
 edges(p,(b,l,a,m,n)=>{
  if(m<x||n<z-5)return
  for(let y of [1.35,1.94])b(0,y,0,l,.084,.086,'#644932')
  for(let j=.35;j<l;j+=1.22)b(j-l/2,1.21,0,.122,1.63,.126,'#705033')
 })
}
for(let id of [3887,3888]){
 let {x,z}=limits(geo(id))
 box(x,.31,z,7.8,.62,7.8,'#98836d')
 for(let i of [-1,1])for(let j of [-1,1])box(x+2.9*i,2.09,z+2.9*j,.32,3.3,.32,bronze)
 box(x,3.92,z,7.95,.48,7.96,'#5a5048')
 // Warm pavilion ceiling lantern reflected in Mingjing Lake at dusk/night.
 box(x,3.58,z,.38,.26,.38,'#fff0be',0,bulbs,false)
 uplights.push([x,3.2,z,4.8,4.2,0,'#ffb85c'])
}
// Nighttime architectural uplights for Gaomi signature landmarks.
for(const sx of [-28,-10,8,26])uplights.push([sx,7.5,-22.2,14,16,0,'#ffc678'])
uplights.push([-2.9,11.2,8.9,16,10,0,'#ffd294'],[-2.5,1.6,36.6,5.5,3.2,0,'#ffbe68'])
uplights.push([-280.6,5.2,-382,11,11,PI/2,'#ffc374'],[-438.2,5.6,236.3,18,9,-PI/2,'#ffbe6b'])
for(const s of [-1,1])uplights.push([-438.2,2.4,236.3+s*10,5.5,6.5,-PI/2,'#ffbe6b'])
{
 const [mx,mz]=m1.point(0,3.8)
 uplights.push([mx,3.2,mz,9.5,5.5,m1.a,'#ffca7e'])
 uplights.push([kongzi.x+1.3*sin(kongzi.yaw),1.8,kongzi.z+1.3*cos(kongzi.yaw),4.5,4.2,kongzi.yaw,'#ffd08a'])
}


// Branching tree silhouettes drawn once. The crossed cards retain volume from above.
const foliageKeepOut=[]
const barkGeo=new T.CylinderGeometry(.74,1,8,9,1,true).scale(1,.125,1)
const foliageGeo=new T.PlaneGeometry(1,1)
const crowns=["data:image/webp;base64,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","data:image/webp;base64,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","data:image/webp;base64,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","data:image/webp;base64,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","data:image/webp;base64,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"]
function canopy(type){
 const t=new T.TextureLoader().load(crowns[type],()=>{renderer.shadowMap.needsUpdate=true;dirty=true;lastPose=[]})
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=2
 const m=new T.MeshLambertMaterial({map:t,side:T.DoubleSide,alphaTest:.38,shadowSide:T.DoubleSide})
 m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(mat3(viewMatrix)*vec3(-.16,.92,.04));')}
 return m
}
const woods=[0,1,2,3,4].map(canopy)
// Keep the plinth and the approach from the east clear of generated planting.
const statueApproach=(x,z)=>Math.hypot(clamp(x,kongzi.x,kongzi.x+9)-x,kongzi.z-z)<2.4
function tree(x,z,h=10,k=0){
 let a=range(0,PI),w=h*(k===4?.45:k===3?.58:range(.72,1)),c=new C().setScalar(range(.94,1.29))
 if(statueApproach(x,z))return
 if(z<-537&&x>-249&&x<-176)return
 if(z<-506&&x>-213.5&&x<-199.5)return
 if(z>=55&&z<215&&x> -33&&x<94&&geo(3897).some(([u,v],i,p)=>i&&segmentDistance(x,z,...p[i-1],u,v)<2.6))return
 if(Math.hypot(x+214.2,z+199.4)<12.4||z>-200&&z< -181&&Math.abs(x+215)<4.35)return
 if(x>160&&x<185&&z>217&&z<246)return
 if(entrances.some(([X,Z])=>Math.abs(x-X)<2.88&&Math.abs(z-Z)<3.15))return
 if(h<8)foliageKeepOut.push([x,z,w*.5+.68])
 const trunk=h*.59
 const avenue=x> -428&&x< -119&&z>221&&z<253
 if(avenue){h*=1.18;w*=1.32}
 inst(barkGeo,lit,'#584937',x,trunk*.5,z,.017*h,trunk,.017*h,a,0,0,false,'trunk')
 if(h>5){
  for(let s of [-1,1])inst(barkGeo,lit,'#5c503c',x+s*h*.048*cos(a),h*.396,z-s*h*.048*sin(a),h*.009,h*.194,h*.009,a,0,-s*.61,false,'branch')
 }
 inst(barkGeo,lit,'#c8c5b7',x,h*.067,z,.0188*h,h*.135,.0188*h,a,0,0,false,'paint')
 shade(x,z,w*.74,w*.7,.58)
 for(let i=0;i<3;i++)inst(foliageGeo,woods[k],c,x,h*.565,z,w,h*.87,1,a+PI*i/3,i%2?.16:-.16,0,i===0)
 inst(foliageGeo,woods[k],c,x,h*.674,z,w*.73,w*.72,1,a,-1.01,0,true)
}
function shrub(x,z,w=1.62,c=1){
 const a=rand()*PI,b=rand()*PI
 if(statueApproach(x,z))return
 if(z<-537&&x>-249&&x<-176)return
 if(z<-506&&x>-213.5&&x<-199.5)return
 if(z>52&&z<218&&x> -31&&x<93&&geo(3897).some(([u,v],i,p)=>i&&segmentDistance(x,z,...p[i-1],u,v)<2.38))return
 if(Math.hypot(x+214.2,z+199.4)<12.4)return
 if(entrances.some(([X,Z])=>Math.abs(x-X)<3.46&&Math.abs(z-Z)<3.46))return
 foliageKeepOut.push([x,z,w*.7+.35])
 w=Math.min(w,2.35)
 inst(leaf,lit,'#394c22',x,w*.16,z,w*.5,w*.22,w*.36,a,0,0,false)
 for(let j=0;j<3;j++)inst(foliageGeo,woods[c],'#ced2b2',x,w*.189,z,w*1.39,w*.694,1,a+j*PI/3,-.18,0,false)
 inst(foliageGeo,woods[c],'#e3e2bc',x,w*.269,z,w*1.35,w*.87,1,b,-1.11,0,false)
}
function grove(p,spacing,h){
 let {l,r,t,b}=limits(p)
 for(let z=t+1;z<b;z+=spacing)for(let x=l+1;x<r;x+=spacing){
  let X=x+range(-.43,.43)*spacing,Z=z+range(-.44,.44)*spacing
  if(!interior(X,Z,p)||interior(X,Z,lakePts))continue
  if(blocked.some(b=>X>b.l-1&&X<b.r+1&&Z>b.t-1&&Z<b.b+1&&interior(X,Z,b.p)))continue
  if(rand()>.2)tree(X,Z,h*range(.7,1.27),pick([0,1,1,2,3,4,0]))
  else shrub(X,Z,range(2.3,4.7),0)
 }
}
for(let {p,h} of entries)if(h)blocked.push({...limits(p),p})
for(let {id,p} of ofKind('wood')){
 let h=id===3989?5.4:id>=3899&&id<=3901?10.93:10.35
 grove(p,id===3989?7.32:id===3952?9.9:id===3965?6.4:5.78,h)
}
for(let {id,p} of ofKind('grass')){
 if(id>=3928&&id<=3931){
  eachLine(p,1.17,()=>{rand();rand()})
  const {x,z}=limits(p);tree(x,z,5.33,3)
 }else if(id===3885){
  eachLine(p.slice(2,21),5.8,(x,z)=>{tree(x,z,range(6.5,9.3),pick([1,0,4]))})
  eachLine(p.slice(22),1.48,(x,z)=>shrub(x,z,range(1.46,2.81)))
 }else if(id!==3933&&id!==3946&&id!==3947){
  grove(p,id===3842?6.83:9.9,6.2)
  eachLine(p,2.3,(x,z)=>shrub(x,z,range(.89,1.74),pick([0,1,2])))
 }
}
for(let h of [224.1,232.5,241.9,250.1]){
 for(let x=-426;x< -118;x+=6.4){
  tree(x,h,range(6.1,8.62),0);for(let j=0;j<4;j++){if(h===232.5||h===241.9){rand();rand()}else shrub(x+j*1.57,h,1.48,2)}
 }
}
for(let id of [4093,4100,4096,4097,4084,3853,4078]){
 let p=geo(id);if(id===4097)p=p.slice(14)
 for(let side of [-1,1])eachLine(p,6.55,(x,z,u,v)=>{
  let w=(id===4100||id===4096?9.6:5.6)*side
  if(Math.abs(x)<97&&z<40&&z>-58)return
  tree(x-v*w,z+u*w,range(6.74,9.15),id===4093?4:pick([1,0,2]))
 })
}
for(let x of [-451,-462,314]){
 for(let z=-550;z<356;z+=6){
  if(Math.abs(z-236)<31||Math.abs(z+248)<19)continue
  tree(x,z,range(8.6,13.3),4)
 }
}
for(let id of [3884,3932,3939,3941,3938]){
 const p=geo(id)
 eachLine(p,1.29,(x,z)=>shrub(x,z,1.56,0))
}
tree(-214.2,-199.4,14,3) // Retain the seeded sequence. The landmark has a custom crown.
for(let j=0;j<95;j++){
 let [x,z]=pick([[-39,150],[-35,83],[-78,123],[-190,-119],[-122,-137]])
 tree(x+range(-18,18),z+range(-17,17),range(6,12),pick([1,2,0]))
}
// Roof and fenestration rhythm for the neighbouring residential districts.
const outside=mesh(new T.PlaneGeometry(7700,7700),surface('#788355'),false,true)
outside.rotation.x=-PI/2;outside.position.y=-.3
function neighbour(x,z,w,d,h,c,a=0){
 const b=local(x,z,a)
 b(0,h*.5,0,w,h,d,c,lit,false)
 b(0,h,0,w+.21,.64,d+.18,'#afa69c',lit,false)
 b(0,h+1.31,0,w*.15,2.3,d*.7,'#b4aca5',lit,false)
 for(let i=2;i<h;i+=3.28)b(0,i,0,w+.11,1.49,d+.19,'#626e71',lit,false)
 for(let i=-w/2+.77;i<w/2;i+=4.3)b(i,h/2,0,1.82,h,d+.6,c,lit,false)
}
for(let i=0;i<6;i++)for(let j=0;j<3;j++){
 const x=39+j*62+(i%2?8:0),z=-518+i*44
 neighbour(x,z,52,14,i%2?29:21,'#b9a384',.051)
 for(let k=0;k<14;k++)tree(x+range(-31,31),z+range(10,29),range(7,11),1)
}
for(let i=0;i<14;i++)for(let x of [225,274]){
 neighbour(x,-538+i*20,44,11,6.7,'#c6b8a5')
 box(x,7,-538+i*20,45,.88,12,'#96553d',0,lit,false)
}
for(let i=0;i<3;i++)for(let j=0;j<4;j++){
 neighbour(136+j*44,333+i*40,26,11,19,'#bcaea2')
}
for(let x of [-231,-174])for(let z of [285,341,388,430])neighbour(x,z,50,16,17,'#d1cabd')
for(let j=0;j<12;j++)neighbour(-538,-499+j*66,47,18,range(20,32),'#bbab95',PI/2)
for(let j=0;j<9;j++)neighbour(-419+85*j,-630,66,16,range(14,27),'#c4b69f')
for(let j=0;j<8;j++)for(let k=0;k<28;k++){
 let x=-1260+k*94+range(-18,18),z=j%2===0?-718-j*82:540+j*84
 neighbour(x,z,range(36,75),20,range(13,49),pick(['#b4aba3','#afaba2','#b9b2a6','#c4b59e']))
}
for(let j=-7;j<8;j++)for(let i=0;i<5;i++)neighbour(i%2?-670-i*106:547+i*120,j*88-79,52,21,range(13,44),'#c4b79f')
for(let j=0;j<2100;j++){
 const x=range(-930,790),z=range(-890,850)
 if(x>-495&&x<318&&z>-603&&z<309)continue
 inst(foliageGeo,woods[0],'#bdcbb4',x,4.5,z,18,14,1,j,.32,0,false)
 inst(foliageGeo,woods[1],'#c1cfb7',x,4.6,z,15,14,1,j+1.57,-.25,0,false)
 inst(foliageGeo,woods[1],'#c1cfb7',x,6.3,z,16,16,1,j,1.48,0,false)
 shade(x,z,10,9,.58)
}
const wheelGeo=new T.CylinderGeometry(1,1,1,14).rotateX(PI/2)
for(let id of [4093,4097,4098,4099,4100,4096,3853,4084]){
 let p=id===4097?geo(id).slice(14):geo(id)
 eachLine(p,16,(x,z,u,v)=>{
  if(rand()>.35||x< -413||Math.abs(x)<82&&z> -56&&z<60)return
  let a=Math.atan2(-v,u),s=pick([-1,1]),b=local(x-1.75*v*s,z+1.75*u*s,a)
  const paint=pick(['#b3bec6','#e7eceb','#626978','#313d45','#ac9e94'])
  const X=x-1.75*v*s,Z=z+1.75*u*s
  if(x>80&&x<126&&z<223||x< -66&&x> -121&&z>12&&z<225||x>135&&x<258&&Math.abs(z-222)<3||x< -415||z< -173&&z> -227&&x< -187&&x> -236||z< -535&&x> -222&&x< -190)return
  shade(X,Z,3.28,2.38,.58)
  b(0,.69,0,4.29,.66,1.79,paint)
  b(0,.345,0,4.36,.135,1.82,'#292e31')
  b(-.19,1.222,0,2.11,.53,1.635,'#273942')
  b(-.18,1.504,0,2.16,.087,1.668,paint)
  for(let side of [-1,1]){
   b(.08,1.246,side*.826,.096,.49,.046,paint)
   b(2.161,.832,side*.59,.065,.16,.501,'#dedfd4')
   b(-2.161,.804,side*.57,.069,.18,.548,'#92221a')
   b(.76,1.1,side*.956,.24,.11,.171,paint)
   for(let k of [-1,1]){
    b(-.39+k*.54,.912,side*.9,.168,.038,.02,'#c4cbd1',lit,false)
    const tx=X+k*1.37*cos(a),tz=Z-k*1.37*sin(a)
    for(const [d,r,w,c] of [[.872,.336,.21,'#1d2023'],[.983,.213,.018,'#9fa6a6'],[.997,.079,.023,'#484e53']])
     inst(wheelGeo,lit,c,tx+side*d*sin(a),.337,tz+side*d*cos(a),r,r,w,a,0,0,false)
   }
   const xx=-.19+side*1.33
   inst(cube,lit,'#314b57',X+xx*cos(a),1.241,Z-xx*sin(a),.8,.098,1.59,a,0,-side*.712,false)
  }
  b(2.166,.577,0,.058,.223,.97,'#242728')
  b(-2.169,.702,0,.043,.145,.459,'#3d5a76')
 })
}
// Tile-size surface variation on walls and paths.
function textureDetail(mat,wall=false){
 mat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 modelP;\n'+shader.vertexShader.replace('#include <project_vertex>',`
  #ifdef USE_INSTANCING
   modelP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
  #else
   modelP=(modelMatrix*vec4(transformed,1.)).xyz;
  #endif
  #include <project_vertex>`)
  shader.uniforms.twilight=skyU.night
  shader.fragmentShader='uniform float twilight;\nvarying vec3 modelP;\n'+noise+'\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 p=modelP.xz+modelP.y*vec2(.58,.92);
   float grit=hash(floor(p*19.))-.5;
   float patches=noise(p*.65)-.5;
   float fade=1.-smoothstep(55.,250.,length(cameraPosition-modelP));
   float variation=1.+fade*(grit*.12+patches*.10);
   ${wall?'variation*=.78+.22*smoothstep(.0,3.3,modelP.y);':`
    float grass=step(diffuseColor.r*1.04,diffuseColor.g);
    float asphalt=1.-smoothstep(.155,.23,diffuseColor.r);
    if(p.x>40.&&p.x<282.&&p.y< -56.&&p.y> -242.)asphalt=1.;
    float slab=0.;
    if(p.y>15.&&p.y<216.&&abs(p.x)<122.){
     float roadX=107.-.00093*pow(max(0.,171.-p.y),2.);
     slab=1.-smoothstep(6.7,7.4,abs(abs(p.x)-roadX));
    }
    if(p.y>0.&&p.y<49.&&abs(p.x)<63.)slab=.35;
    vec2 tile=p*mix(vec2(1.33,2.66),vec2(.303,.211),slab);
    vec2 joint=abs(fract(tile)-.5);
    vec2 aa=max(fwidth(tile),vec2(.001));
    vec2 bevel=1.-smoothstep(vec2(.004),vec2(.006)+aa,joint);
    float pavement=1.+fade*((hash(floor(tile+.5))-.5)*.095-.26*max(bevel.x,bevel.y)*clamp(.26/max(aa.x,aa.y),0.,1.));
    float grain=(noise(p*32.)-.5)*smoothstep(.0,.97,fade);
    float slabEdges=1.-smoothstep(.0,.045,min(joint.x,joint.y));
    pavement-=slab*slabEdges*.085*fade;
    if(p.y>216.&&p.y<254.&&p.x< -118.&&p.x> -428.&&abs(p.x+286.)>6.5){
     float stripe=1.-smoothstep(1.28,1.42,abs(abs(p.y-237.)-9.94));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.208,.148),stripe*.88);
    }
    variation*=mix(mix(pavement+.082*grain,1.+.24*patches+.3*grit*fade+.51*grain,grass),1.+grain*.22,asphalt);
    // Analytic lane lines retain real widths even a few centimetres from the camera.
    vec2 track=p-vec2(229.5,-149.7);
    float radius=length(vec2(track.x,max(0.,abs(track.y)-41.)));
    float aaLane=clamp(fwidth(radius),.001,.22);
    if(radius>36.84&&radius<46.78){
      float lane=abs(fract((radius-36.94)/1.22+.5)-.5)*1.22;
      float stripe=1.-smoothstep(.022,.029+aaLane,lane);
      float finish=1.-smoothstep(.034,.05+min(.18,fwidth(track.y)),abs(track.y-40.));
      diffuseColor.rgb=mix(vec3(.49,.098,.065),vec3(.89,.83,.72),max(stripe,finish));
      variation=1.+grain*.35+patches*.065+grit*.11*fade;
    }
    if(radius<36.84&&radius>36.48){
      float slots=step(.4,fract((track.y+track.x)*.88));
      diffuseColor.rgb=mix(vec3(.30,.085,.05),vec3(.04,.029,.021),slots*fade);
    }`}
   diffuseColor.rgb*=variation;`)
  if(!wall)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    if(twilight>.01){
     vec2 pitchOffset=modelP.xz-vec2(229.5,-149.7);
     float x=abs(pitchOffset.x);
     float z=pitchOffset.y-clamp(round(pitchOffset.y/67.),-1.,1.)*67.;
     float light=exp(-.00155*((x-38.)*(x-38.)+z*z));
     float wash=1.-smoothstep(35.,57.,length(vec2(x,max(abs(pitchOffset.y)-41.,0.))));
     outgoingLight+=diffuseColor.rgb*twilight*vec3(.84,.9,1.)*(.31*wash+.68*light);
    }
    #include <opaque_fragment>`)
 }
 mat.customProgramCacheKey=()=>wall?'wall':'ground'
}
textureDetail(lit,true)




// At eye level, use physical kerbs and seat slats as well as the baked aerial texture.
function kerb(points,r,width=.18,height=.115){
 for(let j=1;j<points.length;j++){
  const [x,z]=points[j-1],[X,Z]=points[j],len=Math.hypot(X-x,Z-z)
  if(len<.3)continue
  let dx=-(Z-z)*r/len,dz=(X-x)*r/len
  beam(x+dx,z+dz,X+dx,Z+dz,height*.48,width,height,'#aba898')
 }
}
for(const s of [-1,1]){
 kerb([[-428,237],[-297,237]],s*2.12,.21,.145)
 kerb([[-279,237],[-124,237]],s*2.12,.21,.145)
 kerb(geo(3897),s*2.26,.155,.104)
 kerb(geo(4096),s*7.04,.23,.135)
 kerb(geo(4100),s*7.07,.23,.135)
}
const seatPosts=[]
function bench(x,z,a){
 seatPosts.push([x,z,a])
 const b=local(x,z,a)
 for(let side of [-1,1]){
  b(side*.78,.205,0,.088,.41,.54,'#393d39')
  b(side*.78,.634,-.22,.066,.67,.07,'#343c3d')
  b(side*.78,.58,.22,.056,.29,.053,'#343c3d')
  b(side*.78,.72,0,.065,.062,.47,'#343c3d')
 }
 for(let i=0;i<5;i++)b(0,.474,-.211+i*.106,1.95,.069,.096,i%2?'#956345':'#89573a')
 for(let i=0;i<3;i++)b(0,.642+i*.124,-.17,1.95,.107,.049,i%2?'#976344':'#875639')
 b(0,.275,0,1.6,.078,.072,'#393d39')
}
for(let x of [-403,-350,-310,-256,-155])bench(x,234.37,0)
for(const [x,z,a] of [[-21.8,97,1.91],[-28.1,127,1.64],[-17.5,176,1.04],[32,215.55,PI],[58,215,PI],[80,214.9,PI],[23,29,0],[36,24,.25],[-25,26,-.46],[-178,98,-PI/2],[-177,82,-PI/2],[-268,-360,PI]])bench(x,z,a)
function roadSign(x,z,a,label,sub){
 const b=local(x,z,a)
 b(0,1.27,0,.105,2.54,.105,'#343f46')
 b(0,2.48,0,2.09,.62,.097,'#f1f1e8')
 for(let side of [-1,1]){
  b(0,2.48,side*.055,2.045,.579,.027,'#145855')
  const angle=a+(side<0?PI:0)
  sign(label,x+.08*sin(angle),2.562,z+.08*cos(angle),1.22,.318,angle,'#f5f5e9')
  const c=canvas(512,64)
  c.textAlign='center';c.textBaseline='middle';c.fillStyle='#e1f1e7';c.font='500 42px Arial';c.fillText(sub,256,34,500)
  const m=mesh(new T.PlaneGeometry(1.21,.157),new T.MeshBasicMaterial({map:tex(c),transparent:true,depthWrite:false}),false,false)
  m.position.set(x+.082*sin(angle),2.317,z+.082*cos(angle));m.rotation.y=angle
 }
}
roadSign(-421,239.59,-PI/2,'弘毅路','HONGYI ROAD')
roadSign(-296,240.6,-PI/2,'弘毅路','HONGYI ROAD')
roadSign(-281,219,0,'科苑路','KEYUAN ROAD')
roadSign(99.9,195,.03,'笃学路','DUXUE ROAD')
roadSign(-203,-527,PI,'通德路','TONGDE ROAD')
roadSign(-160,-389,0,'惠众路','HUIZHONG ROAD')
roadSign(-14.36,94.1,.29,'明镜湖','MINGJING LAKE')
roadSign(-83,40,-.39,'图书馆','LIBRARY')
// Flexible window strips, door handles, kick plates and campus building signs.
function entrance(x,z,a,name){
 const b=local(x,z,a)
 for(let j=0;j<4;j++){
  const xx=(j-1.5)*.98
  b(xx,1.511,0,.952,2.22,.048,j%2?'#34505a':'#283f4d')
  b(xx,1.02,.043,.942,.063,.069,'#bdc0ba')
  b(xx,.51,.038,.95,.205,.071,'#566369')
  b(xx+(j%2?-.33:.33),1.46,.091,.032,.56,.058,'#ccd1cb')
  b(xx-.488,1.54,.023,.04,2.32,.08,'#8c9291')
 }
 b(0,2.66,.061,4,.092,.084,'#9c9f99')
 b(0,2.96,1.94,2.65,.43,.091,'#294658')
 sign(name,x+2*sin(a),2.96,z+2*cos(a),Math.min(2.47,.39*name.length),.344,a,'#fbf1dd')
}
for(const {p,name,id,kind} of entries.filter(o=>o.name&&o.h)){
 if([3982,4077,4091,3948,4081].includes(id))continue
 if(kind==='dormitory'){
  const pair=dormDoors.get(id)
  dormPortal(pair.main,name)
  dormPortal(pair.secondary,name)
  continue
 }
 const [x,z,w,d,a]=rectInfo(p)
 for(let side of [-1,1]){
  const theta=a+(side<0?PI:0),e=0,D=d/2+1.72
  const X=x+e*cos(theta)+D*sin(theta),Z=z-e*sin(theta)+D*cos(theta)
  entrance(X,Z,theta,name.replace('学生公寓',''))

 }
}
entrance(-281.55,-382,PI/2,'通德会堂')
// East entrance of M1, looking across the courtyard at the Confucius statue.
// The portal takes the place of three window bays on the two lowest storeys.
{
 const {x,z,a,point,half,landing,tread,rise,steps,door}=m1
 const b=local(x,z,a),floor=steps*rise
 const stone='#d1c6b3',edge='#f0e9d8',red='#97392c',dark='#354451',metal='#aeb7bb',base='#696d70'
 const trim=(u,y,v,w,h,d,color,mat=lit)=>b(u,y,v,w,h,d,color,mat,false)
 function label(text,u,y,v,w,h,col){
  const [X,Z]=point(u,v)
  sign(text,X,y,Z,w,h,a,col)
 }
 function rail(u,y,v,r,h,tilt=0){
  const [X,Z]=point(u,v)
  inst(cyl,lit,'#bdc5c5',X,y,Z,r,h,r,a,tilt,0,false)
 }
 // Landing, nosings and forecourt paving. The walking surface uses the same dimensions.
 trim(0,.008,6.69,11.74,.021,5.94,'#b6b0a6')
 for(let j=-7;j<=7;j++)trim(.76*j,.02,6.69,.014,.003,5.94,'#958e83')
 for(let j=0;j<7;j++)trim(0,.02,4.51+j*.76,11.7,.003,.015,'#938d81')
 for(let j=0;j<steps;j++){
  const end=landing+(steps-j-1)*tread,top=(j+1)*rise
  b(0,top-rise/2,end/2,half*2,rise,end,j%2?'#aaa69e':'#b9b6ae')
  trim(0,top-.021,end-.06,2*half,.043,.156,'#d9d5c9')
  for(const offset of [.065,.1])trim(0,top+.002,end-offset,2*half,.005,.014,base)
 }
 for(let j=-5;j<=5;j++)trim(j*.78,floor+.002,1.99,.012,.004,3.33,'#928f85')
 for(const s of [-1,1]){
  const u=s*4.27
  for(let j=0;j<=steps;j++){
   const v=landing-.15+j*tread,h=floor-j*rise
   rail(u,h+.455,v,.025,.91)
   rail(u,h+.034,v,.074,.062)
  }
  const slope=Math.atan2(rise,tread)
  for(const h of [.53,.92]){
   rail(u,h+floor/2,landing-.15+steps*tread/2,.034,steps*Math.hypot(tread,rise)+.02,PI/2+slope)
   rail(u,h+floor,landing-.49,.034,.69,PI/2)
   rail(u,h,landing+steps*tread+.02,.034,.35,PI/2)
  }
  // Stone returns, recessed jambs and an architectural frame above the canopy.
  b(s*5.08,3.79,.4,1.35,7.58,1.05,stone)
  b(s*5.08,.345,.47,1.45,.69,1.1,base)
  for(let j=1;j<10;j++)trim(s*5.08,.705*j,.929,1.345,.017,.014,'#9d9280')
  b(s*5.82,3.8,.21,.29,7.6,.68,red)
  b(s*4.32,3.7,.32,.23,7.4,.78,dark)
  b(s*5.1,3.83,2.96,.84,6.9,.79,stone)
  b(s*5.1,.35,2.96,.99,.7,.94,base)
  b(s*5.1,6.98,2.96,.99,.19,.96,edge)
  for(let j=1;j<10;j++)trim(s*5.1,.68*j,2.96,.855,.016,.805,'#958777')
  b(s*5.1,7.12,1.7,.85,.39,3.45,stone)
  // Brushed steel and enamel building numbers are visible from the side paths.
  trim(s*5.1,2.41,3.384,.63,.87,.061,'#283b49')
  label('M1',s*5.1,2.48,3.421,.48,.334,'#fff7df')
  trim(s*5.1,2.21,3.421,.42,.025,.012,'#c9a06d')
  trim(s*5.11,.584,2.96,1.49,.062,3.12,'#ddd7ca')
  b(s*5.11,.278,2.96,1.43,.556,3.07,'#9c978d')
  // Handrails return to a short level guard beside the top step.
  rail(u,floor+.46,landing-.82,.028,.92)
 }
 b(0,7.28,1.79,11.51,.46,3.68,stone)
 b(0,7.56,1.82,11.97,.145,3.94,edge)
 b(0,7.68,1.8,12.03,.102,4.01,base)
 trim(0,7.08,3.633,11.48,.067,.05,red)
 // Full-width second-storey glazing behind the colonnade.
 b(0,5.56,.24,8.68,3.21,.26,dark)
 for(let i=0;i<8;i++){
  const u=(i-3.5)*1.049
  trim(u,5.57,.385,1.012,2.92,.067,i%2?'#46677a':'#395a70',i%3?windowDay:dimWin)
  trim(u-.524,5.58,.448,.048,3.01,.09,metal)
 }
 for(const y of [4.14,4.84,6.36,7.015])trim(0,y,.454,8.46,.061,.117,metal)
 // Continuous soffit, recessed downlights and a deep red fascia with raised lettering.
 b(0,3.824,1.98,11.76,.315,4.1,'#b6b2a6')
 trim(0,3.648,2.09,9.24,.046,3.64,'#e8e0ce')
 for(let j=-5;j<=5;j++)trim(j*.84,3.62,2.05,.016,.012,3.6,'#948d80')
 for(let j=-3;j<=3;j++){
  const [X,Z]=point(j*1.26,2.82)
  disc(X,3.611,Z,.124,.023,dark)
  disc(X,3.595,Z,.093,.017,'#fff1c9',bulbs)
 }
 b(0,3.84,3.94,11.99,.742,.31,red)
 trim(0,4.24,3.91,12.12,.093,.49,edge)
 trim(0,3.474,3.94,12.06,.056,.355,'#c7a56d')
 for(const s of [-1,1]){
  trim(s*4.01,3.855,4.102,2.61,.018,.023,'#d4b382')
  b(s*5.88,3.84,1.95,.21,.73,4,red)
 }
 label('M1 教学楼',0,3.85,4.11,3.85,.552,'#fff1c0')
 // Three pairs of doors, glazed sidelights, transom panes and push bars.
 b(0,1.99,door-.17,8.52,3.11,.31,'#1c2f38')
 for(let j=0;j<8;j++){
  const u=(j-3.5)*1.033,side=j===0||j===7
  trim(u,1.666,door,.991,2.328,.064,side?'#2a404c':j%2?'#395664':'#304c5b',side?windowDay:dimWin)
  trim(u,3.108,door,.991,.493,.069,'#405a68',dimWin)
  trim(u-.516,1.92,door+.068,.057,2.91,.105,metal)
  trim(u,.622,door+.056,1.01,.265,.084,base)
  trim(u,1.53,door+.049,1.012,.095,.034,'#dce4de')
  trim(u,1.49,door+.07,.99,.021,.016,red)
  if(!side){
   const hand=u+(j%2?.391:-.391)
   trim(hand,1.662,door+.171,.042,.675,.039,'#d3d8d9')
   for(const y of [1.384,1.94])trim(hand,y,door+.113,.047,.048,.131,metal)
   trim(u,2.735,door+.09,.32,.06,.087,dark)
  }
 }
 for(const y of [.485,.768,2.84,3.4])trim(0,y,door+.071,8.31,.069,.12,metal)
 trim(4.133,1.92,door+.068,.057,2.91,.105,metal)
 trim(0,floor+.009,1.32,6.47,.018,1.19,'#54433b')
 // A soft contact shadow keeps the covered landing legible in the campus-scale shadow map.
 const wash=canvas(128)
 for(let i=0;i<45;i++){
  wash.fillStyle='rgba(18,29,39,.016)'
  wash.fillRect(i*.26,0,128-i*.52,128-i*1.65)
 }
 const patch=mesh(new T.PlaneGeometry(9.04,3.43).rotateX(-PI/2),new T.MeshBasicMaterial({map:tex(wash),transparent:true,depthWrite:false}),false,false)
 const [X,Z]=point(0,2.003)
 patch.position.set(X,floor+.013,Z);patch.rotation.y=a
}
entrance(-341.4,-381.4,PI/2,'10号楼')
for(let s of [-1,1]){
 for(let j=0;j<3;j++){
  const x=-2.56+s*(j+.5)*.936
  box(x,6.14,9.11,.881,2.87,.045,'#293c49')
  box(x,5.58,9.152,.873,.076,.052,'#c5cbce')
  box(x-s*.32,5.91,9.205,.045,.74,.064,'#cdd0c8')
 }
}
box(-2.56,9.51,9.04,6.94,1.87,.13,'#dad6ca')



// Details based on the campus sports, autumn recruitment and running-week photos.
const meshGreen='#285e52',aluminium='#c1c7c5'
const netCtx=canvas(128)
netCtx.strokeStyle='#ffffff';netCtx.lineWidth=2.8;netCtx.beginPath()
for(let i=-128;i<=256;i+=32){
 netCtx.moveTo(i,0);netCtx.lineTo(i+128,128)
 netCtx.moveTo(i,0);netCtx.lineTo(i-128,128)
}
netCtx.stroke()
const wireMap=tex(netCtx);wireMap.wrapS=wireMap.wrapT=T.RepeatWrapping
wireMap.repeat.set(7.5,8.7)
const netGeo=new T.PlaneGeometry(1,1)
const netMat=new T.MeshBasicMaterial({map:wireMap,side:T.DoubleSide,transparent:true,opacity:.79,depthWrite:false})
const wires=[]
function fence(x,z,X,Z,h=3.7){
 const L=Math.hypot(X-x,Z-z),a=Math.atan2(z-Z,X-x),n=Math.ceil(L/3.35),pitch=L/n
 const b=local(x,z,a)
 for(let j=0;j<=n;j++){
  b(j*pitch,h/2,0,.096,h+.13,.096,meshGreen)
  b(j*pitch,.1,0,.25,.2,.25,'#898b82')
  if(j===n)break
  const f=(j+.5)/n
  inst(netGeo,netMat,'#164f42',mix(x,X,f),h/2,mix(z,Z,f),pitch,h-.12,1,a,0,0,false)
 }
 for(let y of [.14,h*.5,h])b(L*.5,y,0,L,.065,.09,meshGreen)
 wires.push([[x,z],[X,Z]])
}
fence(175,-237,175,-203)
fence(175,-199,175,-149)
fence(175,-145,175,-95)
fence(175,-237,40,-237)
fence(40,-237,40,-212)
fence(40,-211,53,-211)
fence(57,-211,70,-211)
fence(70,-211,70,-168)
fence(67,-168,109,-168);fence(114,-168,175,-168)
fence(98,-165,98,-129);fence(98,-129,129,-129);fence(133,-129,175,-129)
for(let s of [-1,1]){
 const z=-149.7+52*s
 for(let i of [-1,1]){
  const x=229.5+i*3.66
  box(x,.066,z+s*1.07,.11,.12,2.14,cream)
  box(x,.59,z+s*2.09,.092,1.16,.095,cream)
  inst(cube,lit,cream,x,1.8,z+s*1.05,.092,.1,2.47,0,s*.557,0,false)
 }
 box(229.5,1.19,z+s*2.09,7.32,.103,.103,cream)
 inst(netGeo,netMat,'#f6efe6',229.5,.6,z+2.08*s,7.29,1.17,1,0,0,0,false)
 inst(netGeo,netMat,'#f6efe6',229.5,1.805,z+1.05*s,7.29,2.46,1,0,-s*1.02,0,false)
}
const hoop=new T.TorusGeometry(.224,.023,5,20)
for(let i=0;i<6;i++)for(let j=0;j<2;j++)for(let s of [-1,1]){
 const x=78.8+i*16.8,z=-220+j*34+13.7*s
 inst(hoop,lit,'#ce5528',x,3.05,z-.36*s,1,1,1,0,PI/2)
 for(let y of [3.11,3.6])box(x,y,z-s*.071,.71,.042,.031,meshGreen)
 for(let k of [-1,1])box(x+k*.342,3.35,z-s*.071,.04,.5,.031,meshGreen)
}
for(let x of [74,120,166])for(let z of [-239,-166,-125]){
 box(x,4.3,z,.134,8.6,.134,aluminium)
 box(x,8.56,z,2.1,.111,.11,aluminium)
 for(let i of [-1,1]){
  box(x+i*.74,8.68,z,.56,.22,.61,'#485452')
  box(x+i*.74,8.56,z,.54,.032,.58,'#e3e5e1',0,bulbs)
 }
 lamps.push([x,8.5,z])
}
// A low granite edge in front of the library. The other shores remain rocky.
const bank=geo(3858).slice(0,7)
for(let i=1;i<bank.length;i++){
 const [x,z]=bank[i-1],[X,Z]=bank[i]
 beam(x,z,X,Z,.24,.46,.48,'#827e79')
 beam(x,z,X,Z,.499,.59,.102,'#c6bfb0')
}
for(let [x,z] of [[22,49.6],[40,44.1],[54,37.3]]){
 const b=local(x,z,0)
 b(0,1.8,0,.27,3.6,.27,'#87908c')
 b(0,3.87,0,.48,.68,.48,'#faf4d6',bulbs)
 for(let j=0;j<=6;j++)disc(x,3.55+j*.11,z,.29+.019*j,.044,'#676e6d')
 disc(x,4.28,z,.48,.107,'#6d716e')
 lamps.push([x,3.89,z])
}
const stopsAtRoads=[[-206.6,-515,0],[-248,-394.7,.12],[-166,-418,-.18],[-194,-277,0],[-286,38,0],[-286,171,0],[-421,230.8,PI/2]]
for(let [x,z,a] of stopsAtRoads){
 for(let i of [-2,-1,1,2]){
  const X=x+i*1.47*cos(a),Z=z-i*1.47*sin(a)
  box(X,.344,Z,.107,.687,.107,'#d54330')
  for(let y of [.18,.486])box(X,y,Z,.113,.123,.113,'#f8f5eb')
  box(X,.69,Z,.117,.035,.117,'#f6c7ab')
 }
}
// Thin profile lamps and the blue-backed solar modules over the western avenue.
for(let x=-411;x<-117;x+=40){
 for(let s of [-1,1]){
  const z=237+s*11.3
  box(x,2.87,z,.124,5.74,.124,aluminium)
  box(x,5.36,z+s*.61,.093,.075,1.26,aluminium)
  box(x,5.32,z+s*1.22,.39,.103,.73,'#6d7575')
  box(x,5.25,z+s*1.22,.36,.058,.67,'#fbf8ee',0,bulbs)
  inst(cube,lit,'#bcc5c3',x,6.13,z,1.1,.086,1.53,0,.74)
  inst(cube,lit,'#3d587b',x,6.17,z+.04,1.01,.047,1.43,0,.74)
  lamps.push([x,5.08,z+s*1.22])
 }
}
// A few parked bicycles outside residential blocks, off the walking line.
const tyre=new T.TorusGeometry(.338,.026,5,24),rim=new T.TorusGeometry(.313,.011,4,20)
const cyclePositions=[]
function cycle(x,z,a,col){
 const b=local(x,z,a)
 cyclePositions.push([x,z,a])
 for(const i of [-1,1]){
  const X=x+i*.523*cos(a),Z=z-i*.523*sin(a)
  inst(tyre,lit,'#242827',X,.35,Z,1,1,1,a,0,0,false)
  inst(rim,lit,'#c5c8c6',X,.35,Z,1,1,1,a,0,0,false)
  for(let j=0;j<6;j++)inst(cube,lit,'#838987',X,.35,Z,.006,.625,.006,a,0,j*PI/6,false)
 }
 const tube=(x1,y1,x2,y2,c=col,w=.039)=>{
  const r=(x1+x2)*.5
  inst(cube,lit,c,x+r*cos(a),(y1+y2)/2,z-r*sin(a),Math.hypot(x2-x1,y2-y1),w,w,a,0,Math.atan2(y2-y1,x2-x1),false)
 }
 tube(-.52,.35,-.17,.79);tube(-.52,.35,0,.3);tube(0,.3,-.2,.89);tube(0,.3,.389,.772)
 tube(.39,.765,-.18,.774);tube(.52,.35,.329,1.02,'#596260');tube(.325,1.01,.43,1.06)
 b(-.2,.91,0,.26,.065,.152,'#272526',lit,false)
 b(.416,1.042,0,.04,.039,.5,'#333539',lit,false)
 b(0,.32,0,.24,.18,.04,'#4c5153',lit,false)
 b(.601,.833,0,.244,.187,.32,'#505653',lit,false)
}
ornament=true
for(let [x,z,count,angle] of [[118,106,6,0],[129,136,7,0],[105,52,7,0],[15,43,2,.21],[-132,-324,6,PI/2],[-265,-370,4,PI/2],[-173,53,5,PI/2]]){
 for(let j=0;j<count;j++)cycle(x+j*.79*sin(angle),z+j*.79*cos(angle),angle+.29+.13*sin(j*7),['#333c48','#c8cdd0','#2e6263','#c6a44b','#374251'][j%5])
}
ornament=false


// Willow crowns around the shoreline and raised stone tree seats.
function willowMaterial(){
 const g=canvas(384,512)
 let state=72539
 function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
 for(let i=0;i<108;i++){
  const x=random()*358+13,y=60+random()*89+Math.abs(x-192)*.33
  const end=y+(140+random()*168)*(1-Math.abs(x-192)*.001)
  const tilt=(x-194)*.00026,phase=random()*TAU
  g.beginPath();g.moveTo(192,129);g.quadraticCurveTo(x,32,x,y)
  g.strokeStyle='#5d6034';g.lineWidth=1.1;g.stroke()
  let last=x
  const hue=78+random()*18,l=23+random()*15
  for(let v=y;v<end;v+=4.4){
   const u=x+(v-y)*tilt+sin(v*.04+phase)*2
   g.strokeStyle='hsl('+hue+',41%,'+l+'%)';g.beginPath();g.moveTo(last,v-5);g.lineTo(u,v+1);g.stroke()
   g.fillStyle='hsl('+hue+',46%,'+(l+random()*10)+'%)'
   g.beginPath();g.ellipse(u+random()*6-3,v,1.52,6.2,random()-.5,0,TAU);g.fill()
   last=u
  }
 }
 const m=woods[2].clone();m.map=tex(g);m.map.anisotropy=2;m.alphaTest=.24
 m.onBeforeCompile=woods[2].onBeforeCompile
 return m
}
const willowMat=willowMaterial()
for(const [x,z,h] of [[-10.2,93,7.8],[-15.8,128.6,8],[-16.3,144.2,7.25],[-4.7,174.8,8.4],[4.1,182,7.25],[17.3,201.9,8.6],[48,54,7.5],[69.5,86.1,8.35],[85.5,143,8.7],[91,177,7.4]]){
 if(interior(x,z,lakePts))continue
 const H=h*.61
 inst(barkGeo,lit,'#645039',x,H/2,z,.255,H,.255,0,0,0,true)
 for(let j=0;j<5;j++){
  const a=j*TAU/5,dx=cos(a),dz=-sin(a)
  inst(barkGeo,lit,'#625139',x+dx*.79,H*.91,z+dz*.79,.105,2.94,.105,a,0,-.63,true)
  inst(foliageGeo,woods[1],'#a0b864',x+dx*1.34,h*.75,z+dz*1.34,4.52,3.8,1,a,-.51,0,j%2===0)
  inst(foliageGeo,willowMat,'#cbdab4',x+dx*1.76,h*.519,z+dz*1.76,5.41,h*.91,1,a+PI/2,0,0,j%2===0)
 }
}
// M1 courtyard. Coordinates come from the projected sculpture node in plan.json.
import {addConfucius} from '../shared/confucius.mjs'
addConfucius({scene,canvas,tex,...kongzi,y:0,warm:true})
for(const [x,z] of [[-25.2,88.8],[8,43.1]]){
 for(const s of [-1,1]){
  box(x,.21,z+s*1.22,3.08,.42,.56,'#c8bba2')
  box(x,.46,z+s*1.22,3.18,.11,.63,'#e3d9bf')
  box(x+s*1.26,.21,z,.53,.42,1.9,'#c8bba2')
  box(x+s*1.26,.46,z,.64,.11,1.9,'#e3d9bf')
 }
 box(x,.34,z,2,.15,1.92,'#6a5134')
 inst(barkGeo,lit,'#635041',x,2.3,z,.167,4.4,.167,0,0,0,true)
 for(let j=0;j<3;j++)inst(foliageGeo,woods[0],'#d1dd99',x,4.79,z,5.46,5.12,1,j*PI/3,-.22,0,true)
}
// The wishing tree on the north-south path, with a low circular stone surround.
const wishX=-214.2,wishZ=-199.4
inst(barkGeo,lit,'#6f5037',wishX,5.86,wishZ,.46,11.65,.46,0,0,0,true)
for(let j=0;j<21;j++){
 const a=j*2.39996,r=2.3-j*.079
 inst(barkGeo,lit,'#5f4734',wishX+cos(a)*r*.65,3.9+j*.397,wishZ-sin(a)*r*.65,.118,1.68*r,.118,a,0,-1.08,true)
}
disc(wishX,.128,wishZ,3.22,.25,'#a59c91')
disc(wishX,.28,wishZ,3.34,.1,'#c3c1b7')
disc(wishX,.351,wishZ,2.91,.08,'#68523d')
for(let i=0;i<6;i++)for(let j=0;j<5;j++){
 const a=j*1.257+i*.87,r=3.24-i*.46
 inst(foliageGeo,woods[3],'#aac99f',wishX+cos(a)*r*.66,4.95+i*1.57,wishZ-sin(a)*r*.66,r*1.35,3.67,1,a+.3,-.4,0,i%2===0)
}
for(let i=0;i<2;i++){
 const x=48.8+i*13.9,z=-224
 for(let s of [-1,1])box(x+s*5.07,1.34,z,.102,2.68,.102,meshGreen)
 inst(netGeo,netMat,'#1c2a23',x,1.96,z,10.13,.93,1,0,0,0,false)
 box(x,2.45,z,10.14,.073,.055,cream)
 wires.push([[x-5.1,z],[x+5.1,z]])
}



// Public film: the four granite beds, clipped hedging and red understory by the dome.
function leafySurface(){
 const m=new T.MeshLambertMaterial()
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 gardenPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
  gardenPos=(instanceMatrix*vec4(transformed,1.)).xyz;
  #include <project_vertex>`)
  shader.fragmentShader='varying vec3 gardenPos;\n'+noise+'\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 at=gardenPos.xz+gardenPos.y*vec2(.62,.87);
    float d=length(gardenPos-cameraPosition);
    float a=noise(at*2.9);
    float b=noise(at*21.);
    diffuseColor.rgb*=(.74+.42*a+.24*b)*(.67+.39*smoothstep(.1,.74,gardenPos.y));
    diffuseColor.rgb*=1.+(1.-smoothstep(3.,37.,d))*(hash(floor(at*42.))-.47)*.69;`)
 }
 return m
}
const hedgeMat=leafySurface()
function hedge(path,h,d,c,base=0){
 for(let j=1;j<path.length;j++){
  const [x,z]=path[j-1],[X,Z]=path[j],L=Math.hypot(X-x,Z-z)
  if(L<.12)continue
  const a=Math.atan2(z-Z,X-x)
  box(.5*(x+X),base+h*.49,.5*(z+Z),L+.17,h,d,c,a,hedgeMat,false)
 }
 const prev=ornament;ornament=true
 eachLine(path,.81,(x,z,u,v)=>{
  const a=Math.atan2(-v,u),r=.46+.05*sin(x*17+z*8)
  inst(leaf,hedgeMat,c,x,base+h*.91,z,.57,r*.28,d*.61,a,0,0,false)
  inst(foliageGeo,woods[0],'#dbe8ad',x,base+h*.46,z,1.28,h*1.33,1,a,.26,0,false)
 })
 ornament=prev
}
for(let k=3928;k<=3931;k++){
 const p=geo(k),{x,z}=limits(p)
 const inset=s=>p.map(([X,Z])=>[x+(X-x)*s,z+(Z-z)*s])
 hedge(inset(.86),.53,.74,'#6d8e26',.325)
 hedge(inset(.58),.47,.85,'#862e37',.27)
 const stemX=x-.23
 for(let i=0;i<3;i++){
  const a=i*TAU/3+.38
  inst(barkGeo,lit,'#837254',stemX+.49*sin(a),1.48,z+.49*cos(a),.052,2.61,.052,a,-.39,0,false)
 }
}
function offsetLine(pts,d){
 return pts.map(([x,z],i)=>{
  const [a,b]=pts[Math.max(0,i-1)],[u,v]=pts[Math.min(i+1,pts.length-1)],len=Math.hypot(v-b,u-a)||1
  return [x-(v-b)*d/len,z+(u-a)*d/len]
 })
}
for(let [p,l,r,h,c] of [
 [4096,11,16,.65,'#748934'],[4096,17,19,.72,'#637d2a'],
 [4100,10,14,.72,'#6c8628'],[4100,15,18,.67,'#627d28']]){
 const pts=geo(p).slice(l,r+1)
 for(const side of [-1,1]){
  const line=offsetLine(pts,side*7.68)
  const openings=p===4096?[63,114,175,211]:[55,114,169,193]
  for(let j=1;j<line.length;j++){
   const [x,z]=line[j-1],[X,Z]=line[j]
   const at=y=>[mix(x,X,(y-z)/(Z-z)),y]
   let start=z
   for(const mid of openings){
    if(mid+4<start||mid-4>Z)continue
    if(mid-4>start+.5)hedge([at(start),at(mid-4)],h,.8,c)
    start=mid+4
   }
   if(Z>start+.5)hedge([at(start),at(Z)],h,.8,c)
  }
 }
}
for(let z of [232.97,241.11]){
 for(let [x,X] of [[-425,-297],[-278,-217],[-209,-127]])hedge([[x,z],[X,z]],.87,.92,'#557426')
}
for(let [x,z,h] of [[-32,72,7.8],[-23,102,6.9],[-43,59,6.6],[-9,184,6.8],[-42,136,7.3],[-90,80,7.3],[88,98,6.8],[95,165,6.55]]){
 inst(barkGeo,lit,'#4f4437',x,h*.25,z,.148,h*.5,.148,0,0,0,false)
 for(let j=0;j<4;j++)inst(foliageGeo,woods[2],j%2?'#ff7a94':'#e84d87',x,h*.61,z,h*.82,h*.82,1,j*.79,j%2?.25:-.2,0,j===0)
}
// Zebra crossings and the speed sign visible on the east and west boulevards.
for(let [x,z,a] of [[93.1,63,.254],[107.9,175,.084],[-104.3,114,-.083],[-110.8,193,-.034]]){
 const b=local(x,z,a)
 for(let j=-9;j<=9;j++)b(j*.705,.024,0,.367,.034,3.72,'#f6f5e8',lit,false)
 for(let s of [-1,1]){
  b(0,.019,s*5.6,13.2,.035,.19,'#faf3e3',lit,false)
  for(let j=-10;j<=10;j++)b(j*.603,.045,s*8.8,.59,.09,.39,(j+10)%3?'#343837':'#eac360',lit,false)
 }
}
function speedSign(x,z,a){
 box(x,1.37,z,.079,2.74,.079,'#a9b0b3',a)
 const panel=canvas(256)
 panel.fillStyle='#b92b19';panel.beginPath();panel.arc(128,128,126,0,TAU);panel.fill()
 panel.fillStyle='#f8f7f1';panel.beginPath();panel.arc(128,128,104,0,TAU);panel.fill()
 panel.font='bold 128px Arial';panel.textAlign='center';panel.fillStyle='#222528';panel.fillText('15',128,172)
 const obj=mesh(new T.PlaneGeometry(.78,.78),new T.MeshLambertMaterial({map:tex(panel),alphaTest:.42}),false)
 obj.position.set(x+.086*sin(a),2.52,z+.086*cos(a));obj.rotation.y=a
 inst(cyl,lit,'#b9bdbd',x,2.52,z,.38,.08,.38,a,PI/2,0,false)
}
speedSign(115.6,164,.02);speedSign(-117.3,172,PI)
for(let x=-415;x< -128;x+=24){
 if(Math.abs(x+287)<16)continue
 for(const s of [-1,1]){
  const z=s===-1?227.41:247.15
  box(x,.434,z,2.04,.129,.51,'#d3ccc2')
  for(let v of [-.8,.8])box(x+v,.192,z,.139,.39,.48,'#b4ada3')
  seatPosts.push([x,z,0])
 }
}
// Narrow, dark metal balustrade on the east shore.
const rail=offsetLine(lakePts.slice(4,14),-2.05)
for(let j=1;j<rail.length;j++){
 const [x,z]=rail[j-1],[X,Z]=rail[j]
 for(let h of [.28,1.075])beam(x,z,X,Z,h,.072,.072,'#544e42')
}
eachLine(rail,1.8,(x,z)=>box(x,.57,z,.099,1.14,.099,'#4a493f'))
ornament=true
eachLine(rail,.194,(x,z)=>box(x,.68,z,.027,.8,.027,'#514d45',0,lit,false))
ornament=false
// The white rectangular floating lake bed holds sparse emergent vegetation.
for(let k=0;k<260;k++){
 const u=(k*.61803398875)%1,v=(k*.754877666)%1
 if(u<.12+.095*sin(v*15))continue
 const x=17.15+u*27.46+v*1.65,z=77.42-4.24*u+v*10.48
 const r=.25+.21*sin(k*2.04)**2
 inst(leaf,lit,k%4?'#79803f':'#9d9348',x,.381,z,r,.065+.101*v,r*.65,k,.04,0,false)
}
// Narrow service block in the south-east corner of the aerial view.
for(const side of [-1,1]){
 const b=local(212,199,side===1?0:PI)
 for(let j=-7;j<=7;j++){
  if(j===0){
   b(0,1.64,16.12,3.2,3.28,.35,deep)
   b(0,3.61,16.68,5,.24,2.46,cream)
  }else b(j*4.08,2.31,16.09,2.44,1.94,.195,'#466675',windowDay,false)
  b(j*4.08,6.45,16.09,2.44,1.94,.195,'#466675',windowDay,false)
  if(Math.abs(j)<=6)b(j*4.08,10.94,-side*7+1.33,2.02,1.51,.21,'#324959',windowDay,false)
 }
 b(0,4.6,16.14,63,.28,.32,trim)
}
box(212,10.92,192,54,3.25,2.56,'#dfdfd6')
box(212,12.65,192,54.61,.23,2.9,'#a5a6a1')


// Inset grates set along the red side walks, leaving the cross street open.
ornament=true
for(let x=-426;x< -118;x+=6.4){
 if(Math.abs(x+287)<8)continue
 for(const sign of [-1,1]){
  const z=237+sign*10.61
  box(x,.012,z,1.25,.025,.93,'#66634e',0,lit,false)
  for(let i=-3;i<=3;i++)box(x+i*.163,.031,z,.055,.02,.93,'#484a42',0,lit,false)
 }
}
// Campus cultural display showcases (bulletin boards) along key walkways, clear of entrances.
function showcase(x,z,a){
 const b=local(x,z,a)
 for(const s of [-1,1])b(s*1.52,1.15,0,.11,2.3,.11,'#3e4b52')
 b(0,1.45,0,3.14,1.28,.18,'#2c414d')
 b(0,1.45,.1,2.92,1.08,.04,'#f4f0e4',lit,false)
 b(-.72,1.48,.13,1.26,.78,.02,'#c8523d',lit,false)
 b(.72,1.48,.13,1.26,.78,.02,'#286d78',lit,false)
 b(0,2.24,.06,3.46,.14,.74,'#4d5a60')
 b(0,2.14,.14,2.7,.04,.06,'#fff4cf',bulbs,false)
 uplights.push([x+.28*sin(a),1.45,z+.28*cos(a),3.6,2.2,a,'#ffd998'])
}
for(const [x,z,a] of [[-29.5,112,PI/2],[-180,101,-PI/2],[-315,227.5,0],[-170,227.5,0],[-256,-364,PI]])showcase(x,z,a)
ornament=false
// Athletics field high-mast stadium floodlight towers (4 corners outside track).
for(const [x,z] of [[182,-206],[276,-206],[182,-93],[276,-93]]){
 const a=Math.atan2(229.5-x,-149.7-z)
 const b=local(x,z,a)
 b(0,9.2,0,.36,18.4,.36,'#b8bec0')
 b(0,.55,0,.78,1.1,.78,'#7c8284')
 b(0,18.4,.35,4.2,1.8,.42,'#4c565c')
 for(let i=-2;i<=2;i++)for(let j of [-.38,.38])b(i*.74,18.4+j,.58,.58,.46,.14,'#fff8df',bulbs,false)
 lamps.push([x,18.4,z])
}

// Static walk surfaces and upright colliders in the same metre grid as the scene.
const collisions=new Map(), cellKey=(x,z)=>Math.floor(x/10)+Math.floor(z/10)*2048
function obstacle(x,z,w,d,a=0,round=false){
 const c=cos(a),s=sin(a),rx=w/2,rz=d/2
 const l=Math.abs(c)*rx+Math.abs(s)*rz+.55,t=Math.abs(s)*rx+Math.abs(c)*rz+.55
 const item={x,z,c,s,rx,rz,round}
 for(let j=Math.floor((x-l)/10);j<=Math.floor((x+l)/10);j++)
 for(let k=Math.floor((z-t)/10);k<=Math.floor((z+t)/10);k++){
  const key=j+2048*k
  if(!collisions.has(key))collisions.set(key,[])
  collisions.get(key).push(item)
 }
}
function onDeck(x,z){
 if(x< -24||x>22||z<56||z>202)return false
 return [3870,3871,3874,3875].some(k=>interior(x,z,geo(k)))
}
function walkwayHeight(x,z){
 if(Math.abs(x-m1.x)<6&&Math.abs(z-m1.z)<6){
  const u=(x-m1.x)*m1.c-(z-m1.z)*m1.s,v=(x-m1.x)*m1.s+(z-m1.z)*m1.c
  if(v>=0&&Math.abs(u)<=m1.half){
   const down=Math.ceil(Math.max(0,v-m1.landing)/m1.tread)
   return Math.max(0,m1.steps-down)*m1.rise
  }
 }
 if(z>=9.05&&z<=23.26&&Math.abs(x+2.78)<3.3+(z-9.05)*.248)
  return clamp((23.26-z)*.331,0,4.69)
 for(const {main,secondary} of dormDoors.values()){
  if(Math.abs(x-main.x)<4&&Math.abs(z-main.z)<4){
   const u=(x-main.x)*cos(main.a)-(z-main.z)*sin(main.a)
   const v=(x-main.x)*sin(main.a)+(z-main.z)*cos(main.a)
   if(Math.abs(u)<2.18&&v>=0&&v<=3.23)return .129*(1+(v<2.8)+(v<2.37))
  }
  if(Math.abs(x-secondary.x)<2&&Math.abs(z-secondary.z)<2){
   const u=(x-secondary.x)*cos(secondary.a)-(z-secondary.z)*sin(secondary.a)
   const v=(x-secondary.x)*sin(secondary.a)+(z-secondary.z)*cos(secondary.a)
   if(Math.abs(u)<1.47&&v>=0&&v<=.83)return .168
  }
 }
 if(onDeck(x,z))return .9
 if(Math.abs(x+40.5)<3.9&&Math.abs(z-230.6)<3.9||Math.abs(x+59.85)<3.9&&Math.abs(z-96.3)<3.9)return .62
 return 0
}
function wall(p,thickness){
 for(let j=1;j<p.length;j++){
  const [x,z]=p[j-1],[X,Z]=p[j]
  obstacle((x+X)/2,(z+Z)/2,Math.hypot(X-x,Z-z),thickness,Math.atan2(z-Z,X-x))
 }
}
function collectModel(){
 for(const b of entries)if(b.h)wall(b.p,.16)
 for(const line of wires)wall(line,.07)
 for(const [x,z,a] of cyclePositions)obstacle(x,z,1.84,.48,a)
 wall(bank,.48)
 wall(rail,.11)
 obstacle(wishX,wishZ,6.5,6.5,0,true)
 obstacle(kongzi.x,kongzi.z,2.66,2.43,kongzi.yaw)
 for(const [x,z] of [[-25.2,88.8],[8,43.1]])obstacle(x,z,3.12,3.12)
 // Include columns, doors, tree trunks, lamps, vehicles and railings. No hits on overhead beams.
 for(const {g,items} of groups.values()){
  if(g===barkGeo){
   for(const [matrix] of items){
    const m=matrix.elements
    if(m[13]<.8||Math.abs(m[4])>.001||Math.abs(m[6])>.001)continue
    const w=Math.hypot(m[0],m[2])*2
    obstacle(m[12],m[14],w,w,0,true)
   }
  }
  if(g!==cube)continue
  for(const [matrix] of items){
   const m=matrix.elements,x=m[12],z=m[14],y=m[13],h=Math.abs(m[5])
   if(x< -473||x>310||z< -565||z>312||y-h/2>1.89||y+h/2<.53||Math.abs(m[6])>.02)continue
   if(z>=9&&z<23.25&&Math.abs(x+2.78)<6.95&&h<5)continue
   const w=Math.hypot(m[0],m[2]),d=Math.hypot(m[8],m[10])
   if(w<.03||d<.03)continue
   obstacle(x,z,w,d,Math.atan2(-m[2],m[0]),w<.48&&d<.48)
  }
 }
 obstacle(-2.55,9.04,7,.31)
 for(const [x,z,a] of seatPosts)obstacle(x,z,1.99,.6,a)
 for(let s of [-1,1])obstacle(-2.76+s*4.94,16.26,.14,14.75,s*.243)
 // Guard the edge of the lake, including the riprap along the bank.
 for(let j=1;j<lakePts.length;j++){
  const [x,z]=lakePts[j-1],[X,Z]=lakePts[j]
  obstacle((x+X)/2,(z+Z)/2,Math.hypot(X-x,Z-z),1.46,Math.atan2(z-Z,X-x))
 }
}
const bodyRadius=.36
function freePoint(x,z){
 if(!interior(x,z,geo(3981))&&!(x>=-457&&x<=-435&&z>=217&&z<=255))return false
 if(x>=-14&&x<=86&&z>43&&z<211&&interior(x,z,lakePts))return false
 if(blocked.some(b=>x>b.l&&x<b.r&&z>b.t&&z<b.b&&interior(x,z,b.p)))return false
 const nearby=collisions.get(cellKey(x,z))
 if(!nearby)return true
 for(const o of nearby){
  let dx=x-o.x,dz=z-o.z
  if(o.round){
   if(dx*dx+dz*dz<(Math.max(o.rx,o.rz)+bodyRadius)**2)return false
  }else{
   const u=Math.max(0,Math.abs(dx*o.c-dz*o.s)-o.rx)
   if(u>=bodyRadius)continue
   const v=Math.max(0,Math.abs(dx*o.s+dz*o.c)-o.rz)
   if(u*u+v*v<bodyRadius*bodyRadius)return false
  }
 }
 return true
}
function clearSpawn(x,z,toward=null){
 const nearby=foliageKeepOut.filter(([a,b])=>Math.abs(x-a)<56&&Math.abs(z-b)<56)
 const plantFree=(X,Z)=>!nearby.some(([a,b,r])=>(X-a)**2+(Z-b)**2<r*r)

 for(let radius=0;radius<=42;radius+=.72){
  const samples=Math.max(1,Math.ceil(radius*7))
  for(let i=0;i<samples;i++){
   const X=x+radius*sin(i*TAU/samples),Z=z+radius*cos(i*TAU/samples)
   if(!plantFree(X,Z))continue
   if(toward){
    const len=Math.hypot(toward[0]-X,toward[1]-Z)||1
    const u=(toward[0]-X)/len,v=(toward[1]-Z)/len
    if(![1.2,2.3,3.4].every(t=>plantFree(X+t*u,Z+t*v)&&freePoint(X+t*u,Z+t*v)))continue
   }
   if(freePoint(X,Z)&&freePoint(X+.38,Z)&&freePoint(X-.38,Z)&&freePoint(X,Z+.38)&&freePoint(X,Z-.38))return [X,Z]
  }
 }
 return null
}
function moveBy(w,dx,dz){
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.14))
 dx/=steps;dz/=steps
 const allowed=(x,z)=>freePoint(x,z)&&Math.abs(walkwayHeight(x,z)-walkwayHeight(w.x,w.z))<=.94
 for(let i=0;i<steps;i++){
  if(allowed(w.x+dx,w.z+dz)){w.x+=dx;w.z+=dz;continue}
  // Project the remaining displacement onto a local edge, including angled facades.
  const targetX=w.x+dx,targetZ=w.z+dz
  let slid=false
  for(const o of collisions.get(cellKey(targetX,targetZ))||[]){
   const X=targetX-o.x,Z=targetZ-o.z
   let u=X*o.c-Z*o.s,v=X*o.s+Z*o.c
   if(!o.round){u-=clamp(u,-o.rx,o.rx);v-=clamp(v,-o.rz,o.rz)}
   const len=Math.hypot(u,v)
   if(len<1e-6||len>bodyRadius+(o.round?Math.max(o.rx,o.rz):0))continue
   const nx=(u*o.c+v*o.s)/len,nz=(v*o.c-u*o.s)/len
   const overlap=dx*nx+dz*nz
   if(overlap>=0)continue
   const sx=targetX-nx*(overlap-.0001),sz=targetZ-nz*(overlap-.0001)
   if(allowed(sx,sz)){w.x=sx;w.z=sz;slid=true;break}
  }
  if(!slid){
   if(allowed(w.x+dx,w.z))w.x+=dx
   if(allowed(w.x,w.z+dz))w.z+=dz
  }
 }
}

const halo=canvas(128)
let grad=halo.createRadialGradient(64,64,0,64,64,64)
grad.addColorStop(0,'#fffce0');grad.addColorStop(.1,'#ffd98bcd');grad.addColorStop(.4,'#ffc47057');grad.addColorStop(1,'#ffb65500')
halo.fillStyle=grad;halo.fillRect(0,0,128,128)
const glowMap=tex(halo)
const glowMat=new T.MeshBasicMaterial({map:glowMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
const uplightMat=new T.MeshBasicMaterial({map:glowMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide})
const glowGeo=new T.PlaneGeometry(1,1)
const pointGeo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lamps.flat(),3))
const glowDots=new T.Points(pointGeo,new T.PointsMaterial({size:6.8,map:glowMap,blending:T.AdditiveBlending,depthWrite:false,transparent:true}))
scene.add(glowDots)
for(const [x,y,z] of lamps)inst(glowGeo,glowMat,'#ffcd80',x,.036,z,y>8?23:13,y>8?23:13,1,0,-PI/2,0,false)
for(const [x,y,z,w,h,a=0,c='#ffbe6b'] of uplights)inst(glowGeo,uplightMat,c,x,y,z,w,h,1,a,0,0,false)
const embeddedGround=$('groundData')?.textContent
const groundUrl=embeddedGround?'data:image/webp;base64,'+embeddedGround:small?'/gaomi/ground-lite.webp':'/gaomi/ground.webp'
function groundReady(texture){
 if(small&&texture.image.width>2048){
  const ctx=canvas(2048)
  ctx.drawImage(texture.image,0,0,2048,2048)
  texture.image=ctx.canvas
 }
 texture.needsUpdate=true;dirty=true;lastPose=[]
}
const groundTex=new T.TextureLoader().load(groundUrl,groundReady,undefined,()=>{
 // A missing mobile texture must not leave the entire scene behind the loader.
 if(!embeddedGround&&small){
  new T.ImageLoader().load('/gaomi/ground.webp',image=>{
   groundTex.image=image;groundReady(groundTex)
  },undefined,groundError)
 }else groundError()
})
function groundError(){
 const loader=$('loader')
 if(loader)loader.textContent='地面贴图加载失败，请检查网络后刷新页面。'
}
groundTex.colorSpace=T.SRGBColorSpace;groundTex.anisotropy=Math.min(small?4:8,renderer.capabilities.getMaxAnisotropy())
const groundMat=new T.MeshLambertMaterial({map:groundTex})
textureDetail(groundMat)
const ground=mesh(new T.PlaneGeometry(1024,1024),groundMat,false,true);ground.rotation.x=-PI/2;ground.position.set(-68,0,-138)
collectModel()
batch()
const looks=[
 [5.5,'#ff9b62','#8eb2dc','#8d7c7c','#cfa99e','#3c558e','#f7c8aa','#2d504a',1.1,1.02,.38,.24,2850,1.02],
 [6.6,'#ffba78','#a3c6ea','#c8ab96','#ecc9aa','#587dc0','#ffe8cc','#31594e',2.05,1.4,.1,.07,3300,1.05],
 [9.8,'#fff1db','#cce0f6','#dfd2c0','#b8cedd','#3a82c4','#fff9f0','#335b4c',2.65,1.64,0,0,5000,1.08],
 [13.5,'#fff5e4','#d1e3fb','#e6d8c7','#bdd4e4','#3983c7','#fffdfa','#355d4c',2.82,1.72,0,0,5550,1.10],
 [16.2,'#ffdfba','#c6cef0','#d9bda9','#ddbba8','#4e78bf','#fff1dc','#4d645b',2.45,1.56,.04,.06,4350,1.07],
 [17.75,'#ff9a48','#9a8fd1','#c59283','#f2b68b','#5b5faa','#ffdca9','#797f82',2.25,1.45,.20,.36,2900,1.05],
 [19.2,'#8da2e2','#4c66b2','#3f4a79','#2f4475','#16295e','#546499','#183c52',.92,.82,.76,.78,7600,1.02],
 [20.65,'#8eb2e0','#3b5aa4','#2d3a6b','#1f3560','#09153a','#384b7a','#0c3b50',.96,.68,.98,.96,9000,1.03],
 [22.0,'#82a4d6','#304b8c','#25305a','#162749','#060f2b','#2b3d64','#093145',.90,.58,1,.92,9500,1.01]
]
const presetHours=[13.5,17.75,20.65]
const cTmp=new C(),lerpC=(a,b,t,d)=>d.set(a).lerp(cTmp.set(b),t)
const sstep=(a,b,t)=>{const f=clamp((t-a)/(b-a),0,1);return f*f*(3-2*f)}
let currentLook=0,sunState={hour:13.5,night:0,roomGlow:0}
function setSunHour(hour){
 hour=clamp(hour,5.5,22)
 let idx=0
 while(idx<looks.length-2&&hour>looks[idx+1][0])idx++
 const A=looks[idx],B=looks[idx+1],t=clamp((hour-A[0])/(B[0]-A[0]||1),0,1)
 const sol=computeSolarPosition(hour,36.38,14.8)
 const night=mix(A[10],B[10],t),roomGlow=mix(A[11],B[11],t)
 const kelvin=Math.round(mix(A[12],B[12],t)),exposure=mix(A[13],B[13],t)
 const effAlt=sol.alt>.09?sol.alt:mix(.11,.62,sstep(0,-.18,sol.alt))
 const effAz=sol.alt>-.05?sol.az:mix(sol.az,3.72,sstep(-.05,-.22,sol.alt))
 const R=860,vx=R*cos(effAlt)*sin(effAz),vy=R*sin(effAlt),vz=-R*cos(effAlt)*cos(effAz)
 sun.position.copy(sun.target.position).add(new V(vx,vy,vz))
 lerpC(A[1],B[1],t,sun.color);sun.intensity=mix(A[8],B[8],t)
 lerpC(A[2],B[2],t,hemi.color);lerpC(A[3],B[3],t,hemi.groundColor);hemi.intensity=mix(A[9],B[9],t)
 lerpC(A[4],B[4],t,scene.fog.color)
 lerpC(A[5],B[5],t,skyU.zenith.value);lerpC(A[6],B[6],t,skyU.cloud.value)
 lerpC(A[7],B[7],t,lakeM.uniforms.water.value)
 skyU.sunTint.value.copy(sun.color)
 skyU.night.value=night;skyU.roomGlow.value=roomGlow
 skyU.sunDir.value.set(vx,vy,vz).normalize()
 renderer.toneMappingExposure=exposure
 glowDots.visible=glowMat.visible=uplightMat.visible=roomGlow>.10
 glowDots.material.opacity=clamp(roomGlow*1.05,0,1);glowMat.opacity=clamp(roomGlow*.55,0,.58);uplightMat.opacity=clamp(roomGlow*.46,0,.48)
 dimWin.emissive.set('#ffb464').multiplyScalar(roomGlow*.08);lightWin.emissive.set('#ffd493').multiplyScalar(roomGlow*.22);bulbs.color.set(roomGlow>.15?'#ffe7ae':'#cdd2cb')
 reflectionInvalid=true;renderer.shadowMap.needsUpdate=true;dirty=true
 currentLook=hour>=19.0?2:hour>=16.4?1:0
 sunState={hour,night,roomGlow}
 ;[...$('period').children].forEach((el,j)=>{el.classList.toggle('active',currentLook===j);el.setAttribute('aria-pressed',currentLook===j)})
 const sl=$('sunSlider'),lb=$('sunLabel'),ph=$('sunPhase'),meta=$('sunMeta')
 if(sl&&Math.abs(Number(sl.value)-hour)>.03)sl.value=hour.toFixed(2)
 if(lb)lb.textContent=formatHour(hour)
 if(ph)ph.textContent=hour<8.8?'清晨':hour<16.4?'晴昼':hour<19.0?'黄昏':'蓝调夜景'
 const azCard=sol.azDeg<112?'东偏北':sol.azDeg<162?'东南':sol.azDeg<202?'正南':sol.azDeg<252?'西南':'西偏北'
 if(meta)meta.textContent=(sol.altDeg>=0?'仰角 '+Math.round(sol.altDeg)+'° · '+azCard:'暮光 '+Math.round(sol.altDeg)+'°')+' · '+(roomGlow>.6?'2700K/9000K':kelvin+'K')
}
function timeOfDay(i){setSunHour(presetHours[clamp(i,0,2)]??13.5)}
;[...$('period').children].forEach((el,i)=>el.onclick=()=>timeOfDay(i))
if($('sunSlider'))$('sunSlider').oninput=e=>setSunHour(Number(e.target.value))
timeOfDay(0)

const icons={
 people:'<circle cx="9" cy="8" r="3.4"/><path d="M2 20v-1a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v1M16 5a3 3 0 0 1 0 6m2 3q4 1 4 6"/>',
 walk:'<circle cx="14" cy="4" r="2"/><path d="m6 13 2-5 5-1 3 5 4 1m-7-6-2 8 5 3 1 4M11 15l-3 6-3 1"/>',
 run:'<circle cx="16" cy="4" r="2"/><path d="M5 10l4-3 5 1 3 5 4-2M14 8l-4 6 6 2 2 5m-8-7-3 4H2"/>',
 air:'<path d="m3 11 9-7 9 7-9 6-9-6Zm0 5 9 6 9-6"/>',
 volume:'<path d="M3 9h4l5-4v14l-5-4H3Z"/><path d="m16 10 5 5m0-5-5 5"/><path d="M16 8q4 4 0 8m3-11q6 7 0 14"/>',
 motion:'<path d="M2 12h5l3-8 4 16 3-8h5"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 sunset:'<path d="M2 17h20M5 21h14M7 17a5 5 0 1 1 10 0M12 3v6m-3-3 3 3 3-3M3 10l2 2m16-2-2 2"/>',
 moon:'<path d="M20 15A9 9 0 0 1 9 3a9.2 9.2 0 1 0 11 12Z"/><path d="M17 3v6m-3-3h6"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.4 9a2.7 2.7 0 1 1 4 2.4c-1.3.8-1.4 1.2-1.4 2.6m0 3v.1"/>',
 full:'<path d="M3 9V3h6M15 3h6v6m0 6v6h-6m-6 0H3v-6"/>',
 plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',
 target:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
 share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4m0-11-6.8 4"/>',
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
 ['明镜湖畔','MINGJING LAKE',[8,7,26,239,.079,.205],['明镜湖',41,1,115,'lake','#21716b']],
 ['图书馆','UNIVERSITY LIBRARY',[-3,18,-5,143,.27,.107],['图书馆',-5,53,-30,'library','#156676']],
 ['二期教学区','ACADEMIC BUILDINGS · M1 – M7',[-191,6,92,238,.72,.585],['二期教学区',-227,24,90,'study','#385790']],
 ['南苑公寓','SOUTH RESIDENCES',[176,7,69,205,-.68,.47],['南苑公寓',143,22,45,'home','#a66543']],
 ['思源餐厅','SIYUAN DINING HALL',[182,4,269,166,-.95,.48],['思源餐厅',183,12,271,'food','#9d7536']],
 ['田径场','ATHLETICS FIELD',[192,0,-162,249,-.48,.83],['田径场',228,0,-149,'court','#a74b39']],
 ['西门','WEST GATE',[-435,5.8,236,52,-1.56,.047],['西门',-435,12,236,'gate','#39768b']],
 ['北苑公寓','NORTH RESIDENCES',[-89,7,-313,174,.32,.45],['北苑公寓',-76,22,-283,'home','#a66543']],
 ['惠众餐厅','HUIZHONG DINING HALL',[-57,5,-412,142,-1.04,.44],['惠众餐厅',-54,12,-412,'food','#9d7536']],
 ['通德会堂','TONGDE AUDITORIUM',[-298,5.8,-382,103,1.26,.318],['通德会堂',-297,17,-382,'gate','#39768b']],
 ['一期教学区','ACADEMIC BUILDINGS · NORTH',[-321,5,-381,314,1.27,.659],['一期教学区',-335,18,-460,'study','#385790']],
 ['湖岸平视','AT THE WATER’S EDGE',[-3,16,-8,219,.197,-.065]],
 ['许愿树','WISHING TREE',[-214.2,5,-199.4,56,.62,.225],['许愿树',-214.2,15,-199.4,'pin','#42764e']],
 ['孔子圣像','CONFUCIUS STATUE',[kongzi.x,2.08,kongzi.z,8.7,kongzi.yaw+.18,.025],['孔子圣像',kongzi.x,4.75,kongzi.z,'pin','#7e6240']],
 ['M1 教学楼正门','M1 · MAIN ENTRANCE',[m1.x+1.2,3.78,m1.z,16.4,m1.a-.12,.052],['M1 正门',m1.x+4,8.4,m1.z,'study','#884535']],
 ['校园全景','GAOMI CAMPUS',[-65,0,-88,1190,-.045,1.095]]
]

let focusSpot=null,focusView=null,index=0,playing=false,fly=null,showPins=true,elapsed=0,paused=null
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
 if(focusView&&i===index&&i!==stops.length-1)return [...focusView]
 let v=[...stops[i][2]]
 if(stops[i][1]==='CONFUCIUS STATUE')return v
 if(i===stops.length-1){if(innerWidth<innerHeight)v[4]=-.055;v[3]*=clamp(1.05*innerHeight/innerWidth,1,2.68);return v}
 if(innerWidth<innerHeight){
  v[3]*=Math.min(1.75,Math.pow(innerHeight/innerWidth,.72)*1.12)
  if(!i)v[5]+=.05
  if(i===1)v[3]*=1.3
  if(i===11){v[3]=203;v[5]=-.069}
 }
 return v
}
const linkedView={'#confucius':'CONFUCIUS STATUE','#m1':'M1 · MAIN ENTRANCE'}[location.hash]
const initialStop=Math.max(0,stops.findIndex(s=>s[1]===linkedView))
const sharedView=(()=>{
 const m=location.hash.match(/^#v=([-\d.,]+)$/)
 if(!m)return null
 const a=m[1].split(',').map(Number)
 if(a.length<6||a.slice(0,6).some(n=>!Number.isFinite(n)))return null
 if(Math.abs(a[0])>3000||Math.abs(a[2])>3000||a[3]<3||a[3]>4500||a[5]<-.2||a[5]>1.55)return null
 if(a.length>=7&&Number.isFinite(a[6])){
  if(a[6]>=5&&a[6]<=23)setSunHour(a[6])
  else timeOfDay(clamp(Math.round(a[6]),0,2))
 }
 return a.slice(0,6)
})()
let state=sharedView||preset(initialStop),goal=state.slice(),lastPose=[]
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
 focusSpot=null;focusView=null
 if(!auto)stop()
 index=(i+stops.length)%stops.length;elapsed=0
 if(!init)travel(preset(index),auto?3.3:1.55)
 const [name,en]=stops[index]
 document.querySelector('h1').textContent=name;$('sub').textContent=en
 document.querySelector('#count b').textContent=pad(index+1);$('total').textContent=pad(stops.length)
 $('meter').style.setProperty('--progress',(index+1)*100/stops.length+'%')
 buttons.forEach((el,j)=>el.classList.toggle('active',index===j))
}
select(initialStop,false,true)
if(sharedView)focusView=sharedView.slice()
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
$('reset').onclick=()=>{if(focusView){stop();travel([...focusView],1)}else select(index)}
$('north').onclick=()=>{stop();const v=[...state];v[4]=0;travel(v,.9)}
$('pins').onclick=()=>{$('pins').setAttribute('aria-pressed',showPins=!showPins);$('labels').hidden=!showPins;lastPose=[]}
$('grid').onclick=()=>{const was=$('places').hidden;stop();$('places').hidden=!was}
$('places').querySelector('button').onclick=()=>{$('places').hidden=true}
const modalOpen=()=>$('atlas').open||$('about').open||$('project').open||$('album').open
function bindModal(id,btn){
 const d=$(id);$(btn).onclick=()=>{if(walk.active)releaseCursor();stop();d.showModal()}
 d.querySelector('button').onclick=()=>d.close()
 d.onclick=e=>{const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}
}
bindModal('about','help');bindModal('project','infoBtn')
document.querySelectorAll('a:not(#campus a):not(.jump):not([href^="mailto:"])').forEach(a=>{a.target='_blank';a.rel='noopener noreferrer'})
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('full').title='请按 F11 切换全屏'}}
document.addEventListener('fullscreenchange',()=>{$('full').title=document.fullscreenElement?'退出全屏':'全屏'})
window.onkeydown=e=>{
 if(walk.active||e.code==='KeyP')return walkKey(e)
 if(modalOpen()||e.ctrlKey||e.metaKey||e.altKey)return
 const key=e.key.toLowerCase()
 if(key===' '&&e.target.closest('#places'))return
 if(key==='h'&&!e.repeat){$('peopleBtn').click();return}
 let action=({' ':'play',arrowleft:'prev',arrowright:'next',m:'pins',r:'reset',f:'full','+':'zin','=':'zin','-':'zout'})[key]
 if(action){e.preventDefault();$(action).click()}
 if(['1','2','3'].includes(key)){e.preventDefault();timeOfDay(Number(key)-1)}
 if(key==='escape')stop()
}
const blockers=entries.filter(b=>b.h).map(b=>({...b,...limits(b.p)}))
function occluded(to){
 const from=camera.position
 for(const b of blockers){
  let roof=b.h*(b.h>6?3.95:3.78)
  if(Math.min(to.y,from.y)>roof)continue
  let t0=0,t1=.975
  for(const [o,delta,min,max] of [[from.x,to.x-from.x,b.l,b.r],[from.z,to.z-from.z,b.t,b.b]]){
   let t=(min-o)/(delta||.00001),T=(max-o)/(delta||.00001)
   t0=Math.max(t0,Math.min(t,T));t1=Math.min(t1,Math.max(t,T))
  }
  if(t1>t0&&mix(from.y,to.y,t1)<roof)return true
 }
 return false
}
const tmp=new V()
let pinWidthsReset=true
function markers(){
 if(!showPins)return photoMarkers([])
 let busy=[]
 const W=innerWidth,H=innerHeight,near=W<620
 if(pinWidthsReset){for(const {el} of pins)pinWidths.set(el,el.offsetWidth||92);pinWidthsReset=false}
 for(const {pt,el,i} of pins){
  tmp.copy(pt).project(camera)
  const x=(tmp.x+1)*W*.5,y=(1-tmp.y)*H*.5, w=pinWidths.get(el)||92
  let ok=tmp.z<1&&tmp.z>0&&x>w/2+12&&x<W-w/2-10&&y>(near?112:132)&&y<H-92&&
   !busy.some(([u,v,r])=>Math.abs(y-v)<58&&Math.abs(u-x)<(r+w)*.5+12)
  const dist=camera.position.distanceTo(pt)
  if(index===11&&state[5]<.04||dist>state[3]*1.78+24)ok=false
  if((i===index&&i!==0)||(!i&&index===1)||camera.position.distanceTo(pt)>(index===stops.length-1?2950:1000))ok=false
  if(ok&&index!==stops.length-1&&occluded(pt))ok=false
  if(y>H-210&&(x>W-100||x<185)||y>H-122&&Math.abs(x-W*.5)<260)ok=false
  if(ok){el.style.transform='translate3d('+x.toFixed(1)+'px,'+(y-22).toFixed(1)+'px,0) translate(-50%,-100%)';busy.push([x,y,w])}
  el.style.visibility=ok?'visible':'hidden'
 }
 photoMarkers(busy)
}
const viewFloor=(x,z)=>1.7
function resize(){
 pinWidthsReset=true
 camera.aspect=innerWidth/innerHeight
 camera.fov=walk.active?(camera.aspect<1?77:clamp(2*Math.atan(1.047/camera.aspect)*180/PI,55,74)):(camera.aspect<1?50:44)
 camera.updateProjectionMatrix()
 reflectionInvalid=true
 renderQuality.resetSamples()
 renderQuality.resize(renderer,world)
 lastPose=[]
}
window.addEventListener('resize',()=>{cancelView();resize()})
const frustum=new T.Frustum(),pv=new T.Matrix4()
let lakeInView=true
let last=0,lastDraw=0
function frame(now){
 requestAnimationFrame(frame)
 let dt=last?Math.min(software?.54:.25,(now-last)*.001):0;last=now
 if(document.hidden||modalOpen()||contextLost){renderQuality.resetSamples();return}
 if(!walk.active)advanceGesture(now)
 let moved
 if(walk.active)moved=updateWalk(dt,now)
 else{
 if(fly){
  fly.at+=dt;const f=clamp(fly.at/fly.duration,0,1),s=f*f*f*(f*(f*6-15)+10)
  state=fly.to.map((v,i)=>mix(fly.from[i],v,s))
  state[1]+=fly.rise*4*s*(1-s)
  if(f===1)fly=null
 }else{
  if(playing){
   elapsed+=dt;goal[4]+=(index===11?.006:.036)*dt;goal[3]*=Math.exp(-.011*dt)
   if(elapsed>7.15){select(index+1,true);return}
  }
  for(let i=0;i<6;i++){let delta=goal[i]-state[i];state[i]=Math.abs(delta)<.00002?goal[i]:state[i]+delta*(1-Math.exp(-dt*15))}
 }
 moved=state.some((v,i)=>lastPose[i]!==v)
 }
 const loading=$('loader')
 if(renderQuality.sample(now,moved&&!loading&&canSampleMotion()))renderQuality.resize(renderer,world)
 if(!moved&&!renderer.shadowMap.needsUpdate&&!loading&&!renderQuality.animationDue(now-lastDraw,lakeInView,peopleVisible))return
 if(moved){
  if(!walk.active){
  const [x,y,z,r,a,e]=state
  const near=clamp((r-175)*.05,.45,115)
  if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix()}
  viewPose(camera,state);dirty=true;lastPose=state.slice()

  scene.fog.density=clamp(.00116-r*.00000085,Math.min(.00036,.32/r),.0011)
  $('dial').style.transform='rotate('+a+'rad)'
  markers()
  }
  updateDistanceBands(camera.position)
  if(walk.active)updateShadow(true,walk.x,walk.floor,walk.z,0)
  else updateShadow(false,state[0],state[1],state[2],state[3])
  frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  lake.updateMatrixWorld();lakeInView=frustum.intersectsObject(lake)
 }
 animatePeople(Math.min(.105,(now-lastDraw)*.001))
 lakeM.uniforms.clock.value=now*.001;
 if(!woods.every(m=>m.map.image)||!skyMap.image||!groundTex.image)return
 renderer.render(scene,camera);lastDraw=now
 loading?.remove()
}
requestAnimationFrame(frame)


// North-up site index. Plan coordinates and the 3D scene share a metre grid.
const atlas=$('atlas'),layer=$('site'),ns='http://www.w3.org/2000/svg'
function svg(tag,attrs={},parent=layer){
 const node=document.createElementNS(ns,tag)
 for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v)
 parent.append(node);return node
}
function drawArea(p,col,edge='none',w=0,host=layer){
 return svg('polygon',{points:p.map(q=>q.join(',')).join(' '),fill:col,stroke:edge,'stroke-width':w},host)
}
function drawLine(p,col,w,host=layer){
 return svg('polyline',{points:p.map(q=>q.join(',')).join(' '),fill:'none',stroke:col,'stroke-width':w,'stroke-linejoin':'round'},host)
}
function mapText(s,x,y,sz=17,color='#354e52',host=layer){
 const t=svg('text',{x,y,'font-size':sz,fill:color,'text-anchor':'middle','dominant-baseline':'middle','font-weight':600,'pointer-events':'none'},host)
 t.textContent=s;return t
}
const boundary=geo(3981)
drawArea(boundary,'#e3ebd7','#738b79',2)
svg('clipPath',{id:'border'})
drawArea(boundary,'#fff','none',0,$('border'))
const inside=svg('g',{'clip-path':'url(#border)'})
for(let {p,kind} of ofKind('wood','grass'))drawArea(p,kind==='wood'?'#c0d7b8':'#cfdcb5','none',0,inside)
for(let {p,kind} of ofKind('service','footway'))drawLine(p,kind==='service'?'#fffdf5':'#f8f7ea',kind==='service'?7.6:2.3,inside)
drawArea(geo(3779),'#c0775e');drawArea(geo(3780),'#89b28a','#fff',1.3)
drawArea(geo(3783),'#97b9a5','#fff',2);drawArea(geo(3785),'#97b9a5','#fff',2)
drawArea(lakePts,'#72b8c7','#509caf',1.6)
for(let {id,p,h} of entries.filter(o=>o.h))drawArea(p,'#a0b1ad','#647b78',1)
drawArea(geo(4080),'#e3ebd7')
mapText('昌 安 大 道',-459,-133,16,'#66807e').setAttribute('transform','rotate(-90 -459 -133)')
mapText('弘 毅 路',-254,237,15)
mapText('北苑',-115,-381,19);mapText('南苑',178,183,19)
mapText('球场',122,-202,17)
mapText('北',249,-490,19)
drawArea([[249,-473],[237,-432],[249,-442],[261,-432]],'#244348')
drawLine([[151,-381],[151,-371],[251,-371],[251,-381]],'#314c51',3)
mapText('100 米',201,-395,16)
mapText('0',151,-356,14)
mapText('© OpenStreetMap 贡献者',-288,296,14,'#60736a')
const mapSpots=[]
for(let {id,name,h,p,kind} of entries.filter(b=>b.name&&b.h)){
 let n=kind==='dormitory'?(id>4000?7:3):id===3982?4:id===4077?8:id===4091?9:name[0]==='M'?2:10
 const {x,z,w,d}=limits(p)
 let short=name.replace(/.*公寓/,'').replace('号楼','')
 if(id===4086)n=10
 if(id===3948)n=stops.findIndex(s=>s[1]==='M1 · MAIN ENTRANCE')
 mapSpots.push({name,short,x,z,n,id,h,w,d})
}
for(let [id,n,name,x,z] of [[9001,12,'许愿树',-214.2,-199.4],[3867,1,'图书馆',-3,-10],[4092,0,'明镜湖',40,135],[3779,5,'田径场',229,-150],[0,6,'西门',-419,237]])mapSpots.push({name,short:name,x,z,n,id,h:null,w:0,d:0})
mapSpots.push({name:'孔子圣像',short:'孔子圣像',x:kongzi.x,z:kongzi.z,n:13,id:9002,h:null,w:0,d:0})
const mapLabels=svg('g'),mapBtns=svg('g')
for(let {name,short,x,z,n,id,h,w,d} of mapSpots){
 const wide=short.length>3,dx=wide?82:Math.max(39,short.length*19+9)
 const g=svg('g',{role:'button',tabindex:'0','aria-label':name,'data-key':id,class:'sitePoint'},mapBtns)
 if(id&&h)drawArea(geo(id),n===3||n===7?'#b56b48':'#568080','#fff',1,mapLabels)
 const title=svg('title',{},g)
 title.textContent=name+(h?' · '+h+' 层':'')
 if(id===4082)z+=40
 if(id===9002){
  // Offset the label only. Keep the marker and walking destination at the sculpture.
  svg('circle',{cx:x,cy:z,r:4,fill:'#955a32',stroke:'#fff','stroke-width':1.4},mapLabels)
  svg('path',{d:'M'+x+' '+z+'l17 -18h10',stroke:'#955a32','stroke-width':2,fill:'none'},mapLabels)
  x+=68;z-=18
 }
 svg('rect',{x:x-dx/2,y:z-13,width:dx,height:26,rx:6,fill:[7,3].includes(n)?'#9d583b':'#155853'},g)
 mapText(short,x,z+.4,17,'#fff',g)
 const go=()=>{
  atlas.close()
  if(walk.active){moveToSpot({name,x,z,n,id,h,w,d});return}
  select(n)
  if(h&&id!==3948&&n!==4&&n!==8&&n!==9){
   const r=Math.max(79,Math.max(w,d)*1.66)*Math.max(1,Math.min(2.28,.95*innerHeight/innerWidth))
   focusSpot=mapSpots.find(o=>o.id===id)
   focusView=[x,h*1.5,z,r,id===4082?1.28:n===3?-.39:.42,.53]
   travel(focusView,1.6)
   document.querySelector('h1').textContent=name.replace('学生公寓','')
   $('sub').textContent=h+' 层  ·  '+stops[n][1]
  }
 }
 g.addEventListener('click',go)
 g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}})
}
$('mapBtn').onclick=()=>openAtlas()
$('atlasClose').onclick=()=>atlas.close()
atlas.onclick=e=>{const r=atlas.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)atlas.close()}

import {pairMotion,flick} from '../shared/touch-motion.mjs'
// Use the solid shells and sampled ground, never raycast all tree/window instances.
const pickRay=new T.Raycaster(),pointers=new Map()
const pickShells=[],focusSurfaces=[]
scene.traverse(o=>{
 if(o.userData.photoSurface||o.geometry?.type==='ExtrudeGeometry'&&!o.isInstancedMesh)pickShells.push(o)
 else if(o.userData.focusSurface)focusSurfaces.push(o)
})
const minOrbitRadius=()=>stops[index][1]==='CONFUCIUS STATUE'?3:12
function anchorAt(x,y,view=camera,requireHit=false,buildingOnly=false){
 pickRay.setFromCamera({x:x*2/innerWidth-1,y:1-y*2/innerHeight},view)
 const {ray}=pickRay,hits=pickRay.intersectObjects(pickShells,false)
 if(buildingOnly){
  pickRay.intersectObjects(focusSurfaces,false,hits)
  const facades=facadePicker()
  if(facades)pickRay.intersectObject(facades,false,hits)
 }
 const hit=hits[0]
 const max=Math.min(hit?.distance??Infinity,state[3]*2.7),pt=new V()
 let prev=0
 for(let d=1;d<max;d+=Math.max(1,d*.012)){
  ray.at(d,pt)
  if(Math.max(Math.abs(pt.x),Math.abs(pt.z))<=640&&pt.y<=walkwayHeight(pt.x,pt.z)){
   if(buildingOnly)return null
   let lo=prev,hi=d
   for(let j=0;j<10;j++){
    const mid=(lo+hi)/2
    ray.at(mid,pt)
    if(pt.y>walkwayHeight(pt.x,pt.z))lo=mid
    else hi=mid
   }
   return ray.at(hi,pt)
  }
  prev=d
 }
 if(hit&&hit.distance<=max)return buildingOnly?hit:hit.point
 if(requireHit)return null
 // Sky and distant hills use the plane through the orbit centre.
 return ray.at(state[3]/-ray.direction.clone().applyQuaternion(view.quaternion.clone().invert()).z,pt)
}
function wheelFactor(e){
 return Math.exp(clamp(e.deltaY*(e.deltaMode===1?.033:e.deltaMode===2?.4:.00125),-.43,.43))
}
function zoom(k,anchor){
 stop()
 const r=clamp(goal[3]*k,minOrbitRadius(),Math.max(1550,preset(stops.length-1)[3]))
 if(anchor){
  const f=r/goal[3]
  for(let i=0;i<3;i++)goal[i]=mix(anchor.getComponent(i),goal[i],f)
 }
 goal[3]=r
}
$('zin').onclick=()=>zoom(.78);$('zout').onclick=()=>zoom(1/.78)
const orbitToggle=document.createElement('button')
orbitToggle.id='orbitToggle'
orbitToggle.className='glass'
orbitToggle.textContent='旋转'
orbitToggle.setAttribute('aria-label','单指旋转视角')
orbitToggle.setAttribute('aria-pressed','false')
let touchOrbit=false,orbitPress=null
function toggleOrbit(force){
 touchOrbit=typeof force==='boolean'?force:!touchOrbit
 orbitToggle.setAttribute('aria-pressed',String(touchOrbit))
 orbitToggle.textContent=touchOrbit?'✓ 旋转':'旋转'
 // Discard pending deltas and re-anchor any finger still on the scene.
 // Neither the previous gesture nor a later two-to-one handoff owns the mode.
 pendingMotion=false;coast=null;lastTap=null
 if(pointers.size){
  dragged=true
  startGesture(true)
 }
}
$('north').after(orbitToggle)
orbitToggle.onpointerdown=e=>{
 if(e.button!==0||orbitPress)return
 orbitPress={id:e.pointerId,x:e.clientX,y:e.clientY}
 orbitToggle.setPointerCapture(e.pointerId)
}
function validOrbitPress(e){
 return orbitPress?.id===e.pointerId&&Math.hypot(e.clientX-orbitPress.x,e.clientY-orbitPress.y)<=9
}
orbitToggle.onpointermove=e=>{
 if(orbitPress?.id===e.pointerId&&!validOrbitPress(e))orbitPress=null
}
orbitToggle.onpointerup=e=>{
 if(orbitPress?.id!==e.pointerId)return
 const tap=validOrbitPress(e)
 orbitPress=null
 if(tap)toggleOrbit()
}
orbitToggle.onpointercancel=orbitToggle.onlostpointercapture=e=>{
 if(e.pointerId===orbitPress?.id)orbitPress=null
}
// Pointer activation is handled once on release, including a second thumb.
orbitToggle.onclick=e=>{if(e.detail===0&&!e.pointerType)toggleOrbit()}
function midSpan(points){
 const [a,b]=points.values()
 return b?{angle:Math.atan2(b.y-a.y,b.x-a.x),x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(4,Math.hypot(a.x-b.x,a.y-b.y))}:{x:a.x,y:a.y,d:1}
}
// Solve from the original pose, even when several pointer events arrive per frame.
const gestureView=camera.clone(),offset3=new V(),pinWidths=new WeakMap()
let gesture=null,dragged=false,pendingMotion=false,coast=null,lastTap=null
const activeTouches=new Set()
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
window.addEventListener('pointerdown',e=>{
 coast=null
 if(e.pointerType==='touch'){
  activeTouches.add(e.pointerId)
  renderQuality.resetSamples()
 }
 if(e.target!==world||activeTouches.size>1)lastTap=null
},true)
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>activeTouches.delete(e.pointerId),true)
for(const type of ['keydown','wheel'])window.addEventListener(type,()=>{coast=null;lastTap=null},true)
function canSampleMotion(){
 return !activeTouches.size&&!coast&&!fly?.touchFocus
}
function viewPose(view,v){
 const [x,y,z,r,a,e]=v
 const X=x+r*cos(e)*sin(a),Z=z+r*cos(e)*cos(a)
 view.position.set(X,Math.max(viewFloor(X,Z),y+r*sin(e)),Z)
 view.lookAt(x,y,z)
 view.updateMatrixWorld()
}
function startGesture(resumed=false){
 gesture=null
 if(!pointers.size)return
 const start=midSpan(pointers),[first,second]=pointers.values()
 gestureView.copy(camera,false)
 viewPose(gestureView,state)
 const anchor=anchorAt(start.x,start.y,gestureView)
 const depth=-offset3.copy(anchor).applyMatrix4(gestureView.matrixWorldInverse).z
 gesture={start,anchor,depth,pose:state.slice(),rotate:first.mouseRotate,touch:first.touch,resumed,
  leftY:first.y,rightY:second?.y,lastSpan:start.d,lastAngle:start.angle,turn:0,
  unit:2*Math.tan(camera.fov*PI/360)/innerHeight}
}
function applyGesture(g,m,pair){
 const v=g.pose.slice()
 const dx=m.x-g.start.x,dy=m.y-g.start.y
 if(pair?.tilt!==undefined){
  const gain=clamp(2.2/Math.min(innerHeight,innerWidth),.003,.006)
  v[5]=clamp(v[5]+pair.tilt*gain,.025,1.52)
 }else if(!pair&&(g.touch?touchOrbit:g.rotate)){
  const gain=g.touch?clamp(3.1/Math.min(innerHeight,innerWidth),.004,.008):.006
  v[4]-=dx*gain
  v[5]=clamp(v[5]+dy*gain*.8,.025,1.52)
 }else{
  if(pair){
   v[4]+=pair.rotation
   v[3]=clamp(g.pose[3]*pair.zoom,minOrbitRadius(),Math.max(1550,preset(stops.length-1)[3]))
  }
  const depth=g.depth*v[3]/g.pose[3]
  // Reconstruct the focus from the screen ray at the new angle and depth.
  offset3.set((m.x-innerWidth/2)*g.unit*depth,(innerHeight/2-m.y)*g.unit*depth,v[3]-depth)
  offset3.applyAxisAngle(axisRight,-v[5]).applyAxisAngle(axisUp,v[4])
  v[0]=g.anchor.x-offset3.x;v[1]=g.anchor.y-offset3.y;v[2]=g.anchor.z-offset3.z
 }
 const X=v[0]+v[3]*cos(v[5])*sin(v[4]),Z=v[2]+v[3]*cos(v[5])*cos(v[4])
 v[1]=Math.max(viewFloor(X,Z)-v[3]*sin(v[5]),v[1])
 state=v;goal=v.slice()
}
function flushGesture(){
 if(!pendingMotion||!gesture)return
 pendingMotion=false
 const g=gesture,m=midSpan(pointers)
 if(pointers.size===2){
  const [a,b]=pointers.values()
  const motion=pairMotion(g,m,a,b)
  if(!motion)return
  if(motion.rebase){startGesture();gesture.intent='transform';return}
  applyGesture(g,m,motion)
 }else{
  if(g.moving){m.x-=g.resumeX;m.y-=g.resumeY}
  applyGesture(g,m)
 }
}
function advanceGesture(now){
 flushGesture()
 if(!coast)return
 if(fly||playing||reduceMotion.matches){coast=null;return}
 const {g,x,y,dx,dy,start,duration}=coast
 const t=clamp((now-start)/duration,0,1),u=1-(1-t)**3
 applyGesture(g,{x:x+dx*u,y:y+dy*u})
 if(t===1)coast=null
}
function focusBuilding(x,y){
 const hit=anchorAt(x,y,camera,true,true)
 if(!hit)return
 // A merged mobile mesh may span an entire district. Resolve the individual
 // footprint just behind the selected face instead of using the batch bounds.
 const point=hit.point,inside=point.clone().addScaledVector(pickRay.ray.direction,.18)
 const building=blockers.find(b=>inside.x>=b.l&&inside.x<=b.r&&inside.z>=b.t&&inside.z<=b.b&&interior(inside.x,inside.z,b.p))
 const size=building?Math.max(building.w,building.d):24
 const radius=Math.max(minOrbitRadius(),Math.min(hit.distance*.64,state[3]*.78,
   Math.max(18,size*.95/Math.min(1,camera.aspect))))
 if(hit.distance<=radius+1)return
 const offset=camera.position.clone().sub(point)
 const pitch=clamp(Math.atan2(offset.y,Math.hypot(offset.x,offset.z)),.08,1.48)
 const pose=[point.x,point.y,point.z,radius,Math.atan2(offset.x,offset.z),pitch]
 stop()
 if(reduceMotion.matches){state=pose;goal=state.slice();return}
 travel(pose,.52)
 fly.rise=0
 fly.touchFocus=true
}
function touchTap(e){
 const x=e.clientX,y=e.clientY,time=e.timeStamp
 if(lastTap&&time-lastTap.time<=330&&Math.hypot(x-lastTap.x,y-lastTap.y)<=26){
  lastTap=null
  focusBuilding(x,y)
 }else lastTap={x,y,time}
}
const axisRight=new V(1,0,0),axisUp=new V(0,1,0)
function beginView(e){
 if(walk.active)return walkPointerDown(e)
 const touch=e.pointerType==='touch'
 // A fresh primary contact cannot belong to a previous touch sequence.
 if(touch&&e.isPrimary&&pointers.size)cancelView()
 if(pointers.size>=2)return
 flushGesture()
 if(!pointers.size){stop();goal=state.slice();dragged=false}
 else {dragged=true;lastTap=null}
 e.currentTarget.setPointerCapture(e.pointerId)
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,touch,down:e.timeStamp,
  samples:[{x:e.clientX,y:e.clientY,time:e.timeStamp}],
  mouseRotate:!touch&&(e.button===2||e.shiftKey)})
 startGesture()
}
function cancelView(){pointers.clear();gesture=null;pendingMotion=false;coast=null;lastTap=null}
function cancelTouches(){activeTouches.clear();orbitPress=null;cancelView()}
window.addEventListener('blur',cancelTouches)
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelTouches()})
function moveView(e){
 if(walk.active)return walkPointerMove(e)
 const p=pointers.get(e.pointerId);if(!p)return
 p.x=e.clientX;p.y=e.clientY
 const distance=Math.hypot(p.x-gesture.start.x,p.y-gesture.start.y)
 if(gesture.resumed&&!gesture.moving){
  if(distance<8)return
  // Ignore release wobble and consume the dead zone without a visible jump.
  gesture.resumeX=(p.x-gesture.start.x)*8/distance
  gesture.resumeY=(p.y-gesture.start.y)*8/distance
  gesture.moving=true
 }
 if(!dragged&&distance<(p.touch?5:2))return
 lastTap=null
 if(p.touch&&pointers.size===1&&!touchOrbit&&!gesture.resumed){
  p.samples.push({x:p.x,y:p.y,time:e.timeStamp})
  while(p.samples.length>2&&p.samples[1].time<e.timeStamp-100)p.samples.shift()
 }
 dragged=true;pendingMotion=true
}
let onSceneTap=null
function endView(e){
 if(walk.active)return walkPointerEnd(e)
 if(!pointers.has(e.pointerId))return
 flushGesture()
 const p=pointers.get(e.pointerId)
 const tap=e.type==='pointerup'&&e.currentTarget===world&&e.button===0&&
  pointers.size===1&&!dragged&&!p.mouseRotate
 const picking=document.body.classList.contains('photoPicking')
 if(p.touch&&dragged&&pointers.size===1&&!gesture.resumed&&!touchOrbit&&
    !picking&&!reduceMotion.matches&&e.type==='pointerup'){
  const velocity=flick(p.samples,e.timeStamp,Math.min(innerWidth,innerHeight))
  if(velocity)coast={...velocity,g:gesture,x:p.x,y:p.y,start:performance.now()}
 }
 pointers.delete(e.pointerId)
 startGesture(true)
 if(tap&&picking){lastTap=null;onSceneTap?.(e.clientX,e.clientY)}
 else if(tap&&p.touch&&e.timeStamp-p.down<260)touchTap(e)
 else lastTap=null
}
for(const el of [world,...pins.map(p=>p.el)]){
 el.onwheel=e=>{
  e.preventDefault()
  if(!walk.active)zoom(wheelFactor(e),anchorAt(e.clientX,e.clientY))
 }
 el.oncontextmenu=e=>e.preventDefault()
 el.onpointerdown=beginView
 el.onpointermove=moveView
 el.onlostpointercapture=el.onpointercancel=el.onpointerup=endView
 if(el!==world)el.addEventListener('click',e=>{if(dragged&&e.detail)e.stopImmediatePropagation()},true)
}
const [atlasLeft,atlasTop,atlasWidth,atlasHeight]=layer.getAttribute("viewBox").trim().split(/[ ,]+/).map(Number)
const atlasX=atlasLeft+atlasWidth/2,atlasY=atlasTop+atlasHeight/2
let scale=1,ox=0,oy=0
function mapZoom(f,x,y,dx=0,dy=0){
 const old=scale
 scale=clamp(scale*f,1,6)
 if(x!=null){
  const r=layer.getBoundingClientRect(),unit=Math.max(atlasWidth/r.width,atlasHeight/r.height)
  ox+=unit*((x-r.left-r.width/2)*(1/old-1/scale)-dx/scale)
  oy+=unit*((y-r.top-r.height/2)*(1/old-1/scale)-dy/scale)
 }else if(scale===1)ox=oy=0
 updateMap()
}
function updateMap(){
 const w=atlasWidth/scale,h=atlasHeight/scale
 ox=clamp(ox,-atlasWidth/2,atlasWidth/2);oy=clamp(oy,-atlasHeight/2,atlasHeight/2)
 layer.setAttribute('viewBox',[atlasX-w/2+ox,atlasY-h/2+oy,w,h].join(' '))
}
$('mapPlus').onclick=()=>mapZoom(1.45);$('mapMinus').onclick=()=>mapZoom(1/1.45)
const mapFingers=new Map()
let mapDragged=false
layer.onpointerdown=e=>{
 if(mapFingers.size>=2)return
 mapDragged=mapFingers.size>0
 mapFingers.set(e.pointerId,{x:e.clientX,y:e.clientY,travel:0})
 e.target.setPointerCapture(e.pointerId)
}
layer.onpointermove=e=>{
 const p=mapFingers.get(e.pointerId)
 if(!p)return
 const a=midSpan(mapFingers)
 p.travel+=Math.hypot(e.clientX-p.x,e.clientY-p.y)
 if(p.travel>4)mapDragged=true
 p.x=e.clientX;p.y=e.clientY
 const b=midSpan(mapFingers)
 mapZoom(b.d/a.d,a.x,a.y,b.x-a.x,b.y-a.y)
}
layer.onpointerup=layer.onpointercancel=layer.onlostpointercapture=e=>mapFingers.delete(e.pointerId)
layer.addEventListener('click',e=>{if(mapDragged&&e.detail)e.stopImmediatePropagation()},true)
layer.onwheel=e=>{e.preventDefault();mapZoom(1/wheelFactor(e),e.clientX,e.clientY)}


// [east, south, heading clockwise from north, vertical look, landmark].
const starts=[
 [-19.25,99.7,.327,.053,'明镜湖 · 西岸步道'],
 [2.6,44,-.13,.265,'图书馆广场'],
 [-183.4,109,-.09,.013,'二期教学区'],
 [181.1,118,-.102,.014,'南苑公寓'],
 [172.7,217.5,PI,.147,'思源餐厅'],
 [186.7,-105,.21,.013,'田径场'],
 [-455.2,236.55,PI/2,.16,'西门'],
 [-106.6,-312,.19,.116,'北苑公寓'],
 [-111.2,-410,PI/2,.074,'惠众餐厅'],
 [-250.8,-382,-PI/2,.125,'通德会堂'],
 [-320,-459,2.88,.013,'一期教学区'],
 [43,212.8,-.209,.068,'明镜湖 · 南岸步道'],
 [-215,-182,.04,.194,'许愿树'],
 [kongzi.x+6.2*sin(kongzi.yaw),kongzi.z+6.2*cos(kongzi.yaw),-kongzi.yaw,.08,'孔子圣像'],
 [...m1.point(0,12.6),-m1.a,.147,'M1 教学楼正门'],
 [-417.2,237,PI/2,.012,'弘毅路']
]
const walk={active:false,x:0,z:0,bearing:0,pitch:0,vx:0,vz:0,floor:0,phase:0,weight:0,home:null,keys:new Set(),
 bob:!matchMedia('(prefers-reduced-motion: reduce)').matches,stickX:0,stickY:0,stickID:null,drag:null,
 yawTarget:0,pitchTarget:0,source:null,mapAt:0,step:0,sound:false,touch:matchMedia('(pointer:coarse)').matches}
const body=document.body
const locked=()=>document.pointerLockElement===world
const setHint=(text,delay=3700)=>{
 const el=$('walkHint')
 clearTimeout(walk.hintTimer);el.textContent=text;el.classList.add('show')
 if(delay)walk.hintTimer=setTimeout(()=>el.classList.remove('show'),delay)
}
function releaseCursor(){
 clearControls()
 if(locked())document.exitPointerLock()
}
let ignoreWarpUntil=0
function grabCursor(){
 if(!walk.active||walk.touch||locked()||modalOpen())return
 const fallback=()=>{if(walk.active&&!locked())setHint('按住左键拖动环视 · WASD 行走 · P 返回航拍')}
 if(!world.requestPointerLock){fallback();return}
 ignoreWarpUntil=performance.now()+220
 try{world.requestPointerLock()?.catch(fallback)}catch{fallback()}
}
document.addEventListener('pointerlockchange',()=>{
 if(locked()&&!walk.active){document.exitPointerLock();return}
 body.classList.toggle('captured',locked())
 if(!walk.active)return
 walk.drag=null
 if(locked()){
  ignoreWarpUntil=performance.now()+220
  setHint('WASD 行走　 Shift 跑步　 M 地图　 Esc 释放鼠标　 P 航拍',5500)
 }else{
  clearControls()
  if(!modalOpen())setHint('点击画面继续环视 · P 返回航拍')
 }
})
function aim(dx,dy,k){
 walk.yawTarget+=dx*k
 walk.pitchTarget=clamp(walk.pitchTarget-dy*k,-1.4,1.41)
}
document.addEventListener('mousemove',e=>{
 if(!walk.active||!locked()||modalOpen())return
 // Do not rotate when the browser merely warps the pointer on acquisition.
 if(performance.now()<ignoreWarpUntil&&Math.max(Math.abs(e.movementX),Math.abs(e.movementY))>115)return
 aim(e.movementX,e.movementY,.00223)
})
function spawn(info,spot=null){
 const w=walk
 let [x,z,yaw,pitch,place]=info
 const mainDoor=dormDoors.get(spot?.id)?.main
 if(mainDoor){
  const door=mainDoor
  const launch=clearSpawn(door.x+sin(door.a)*9,door.z+cos(door.a)*9,[door.x,door.z])
  if(launch){
   ;[x,z]=launch
   yaw=Math.atan2(door.x-x,z-door.z);pitch=.095;place=spot.name
  }
 }else if(spot?.id===3948){
  place=spot.name
 }else if(spot?.h&&![3982,4077,4091].includes(spot.id)){
  const {x:bx,z:bz,id}=spot
  const [cx,cz,,depth,angle]=rectInfo(geo(id))
  const candidates=id===4081?[[-333,-380]]:id===4082?[[-389,-421]]:[]
  const D=depth/2+15
  for(let side of [1,-1])candidates.push([cx+side*sin(angle)*D,cz+side*cos(angle)*D])
  for(const [X,Z] of candidates){
   const match=clearSpawn(X,Z,[bx,bz])
   if(!match||Math.hypot(match[0]-X,match[1]-Z)>9)continue
   x=match[0];z=match[1];yaw=Math.atan2(bx-x,z-bz);pitch=.238;place=spot.name;break
  }
 }
 const safe=clearSpawn(x,z)||clearSpawn(43,212.8)
 clearControls()
 w.home=[safe[0],safe[1],yaw,pitch,place]
 w.x=safe[0];w.z=safe[1];w.bearing=w.yawTarget=yaw;w.pitch=w.pitchTarget=pitch
 w.floor=walkwayHeight(w.x,w.z);w.phase=w.step=w.mapAt=0
 w.source=place;w.startX=w.x;w.startZ=w.z
 w.draw=true
 $('walkName').textContent=place
 lastPose=[];dirty=true
}
function setMode(on){
 if($('loader'))return
 if(on===walk.active)return
 if(on)cancelPhotoPick()
 stop();cancelView();toggleOrbit(false);clearControls()
 walk.active=on;body.classList.toggle('onFoot',on);body.classList.toggle('useTouch',walk.touch)
 $('walkMode').setAttribute('aria-pressed',on)
 $('labels').hidden=on||!showPins
 if(on){
  if(focusView)spawn(starts[index],focusSpot)
  else spawn(starts[index])
  $('walkHud').hidden=false
  setHint(walk.touch?'左下按住推杆行走 · 推出圆圈跑步 · 右手滑动转向':'WASD 行走 · 鼠标环视 · Shift 跑步 · P 航拍')
  grabCursor()
 }else{
  releaseCursor();body.classList.remove('captured')
  $('walkHud').hidden=true;lastPose=[];dirty=true;state=goal.slice()
  if(walk.sound)setSound(false)
 }
 camera.near=on?.075:.65;resize()
}
function openAtlas(){
 stop()
 if(walk.active){
  releaseCursor();scale=1;ox=oy=0;updateMap()
  mapWalker.setAttribute('transform','translate('+walk.x+' '+walk.z+') rotate('+(walk.bearing*180/PI)+')')
 }
 mapWalker.style.display=walk.active?'':'none'
 atlas.showModal()
}
function moveToSpot(s){
 spawn(starts[s.n],s)
 setHint(walk.source+' · '+(walk.touch?'滑动环视':'点击画面继续环视'))
}
$('walkMode').onclick=()=>setMode(true)
$('leaveWalk').onclick=()=>setMode(false)
$('walkMap').onclick=openAtlas
$('walkMode').addEventListener('pointerdown',e=>{walk.touch=e.pointerType==='touch'})
$('bob').setAttribute('aria-pressed',walk.bob)
$('bob').onclick=()=>{$('bob').setAttribute('aria-pressed',walk.bob=!walk.bob);walk.draw=true;setHint(walk.bob?'步行起伏已开启':'平稳视角已开启',1600)}
$('audioBtn').onclick=()=>setSound(!walk.sound)
window.addEventListener('blur',()=>{if(walk.active)releaseCursor()})
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearControls()})
window.addEventListener('keyup',e=>walk.keys.delete(e.code))
function walkKey(e){
 if(e.altKey||e.ctrlKey||e.metaKey||modalOpen())return
 if(e.code==='KeyP'&&!e.repeat){setMode(!walk.active);e.preventDefault();return}
 if(!walk.active)return
 if(['KeyW','KeyA','KeyS','KeyD','ShiftRight','ShiftLeft','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){
  walk.keys.add(e.code);e.preventDefault();return
 }
 if(e.repeat)return
 switch(e.code){
  case 'Escape':releaseCursor();break
  case 'KeyM':openAtlas();break
  case 'KeyR':spawn(walk.home);setHint('已回到'+walk.source);break
  case 'KeyB':$('bob').click();break
  case 'KeyH':$('peopleBtn').click();break
  case 'KeyV':$('audioBtn').click();break
  case 'KeyF':$('full').click();break
  case 'Digit1':case 'Digit2':case 'Digit3':timeOfDay(Number(e.code.at(-1))-1);break
  default:return
 }
 e.preventDefault()
}
const mapWalker=svg('g',{'pointer-events':'none',style:'display:none'})
svg('circle',{r:10,fill:'#125cbc',stroke:'#fff','stroke-width':3},mapWalker)
svg('path',{d:'M0 -28L-8 -14L0 -17L8 -14Z',fill:'#125cbc',stroke:'#fff','stroke-width':2},mapWalker)
const mini=$('mini').getContext('2d')
function showLocalMap(){
 const w=walk,s=2.32
 mini.setTransform(1,0,0,1,0,0);mini.clearRect(0,0,320,320)
 mini.fillStyle='#b8cca8';mini.fillRect(0,0,320,320)
 mini.save();mini.translate(160,160);mini.scale(s,s);mini.translate(-w.x,-w.z)
 function trace(p,c,width){
  mini.beginPath();p.forEach(([x,z],i)=>i?mini.lineTo(x,z):mini.moveTo(x,z))
  if(width){mini.strokeStyle=c;mini.lineWidth=width;mini.stroke()}else{mini.fillStyle=c;mini.fill()}
 }
 trace(boundary,'#e6e7d7')
 for(let o of nearMap){
  if(o.l>w.x+82||o.r<w.x-82||o.t>w.z+82||o.b<w.z-82)continue
  if(o.kind==='wood'||o.kind==='grass')trace(o.p,o.kind==='wood'?'#97ba8d':'#b4ce99')
  else if(o.h){trace(o.p,'#728488');trace(o.p,'#596f6f',.72)}
  else if(o.kind==='service'||o.kind==='footway')trace(o.p,'#fffdf6',o.kind==='service'?6.8:2.5)
 }
 trace(lakePts,'#65b8cd')
 trace(geo(3779),'#b7725b',8.3);trace(geo(3780),'#78a46c')
 mini.fillStyle='#38735b';mini.beginPath();mini.arc(wishX,wishZ,4,0,TAU);mini.fill()
 for(const loc of mapSpots){
  const radial=Math.hypot(loc.x-w.x,loc.z-w.z)
  if(radial>53||radial<15)continue
  const label=loc.name.replace('学生公寓','').replace('号楼','')
  if(radial+label.length*4.45>65)continue
  mini.font='bold 8.6px "Microsoft Yahei",sans-serif';mini.textAlign='center';mini.lineJoin='round'
  mini.lineWidth=1.95;mini.strokeStyle='#ffffffed';mini.fillStyle='#183938'
  mini.strokeText(label,loc.x,loc.z+2);mini.fillText(label,loc.x,loc.z+2)
 }
 mini.restore();mini.save();mini.translate(160,160);mini.rotate(w.bearing)
 const beam=mini.createRadialGradient(0,0,0,0,0,87)
 beam.addColorStop(0,'#067aedd6');beam.addColorStop(1,'#067aed00')
 mini.beginPath();mini.moveTo(0,0);mini.arc(0,0,87,-2.19,-.95);mini.fillStyle=beam;mini.fill()
 mini.beginPath();mini.moveTo(0,-25);mini.lineTo(16,15);mini.lineTo(0,9);mini.lineTo(-16,15);mini.closePath()
 mini.fillStyle='#0861c9';mini.lineWidth=5;mini.strokeStyle='white';mini.stroke();mini.fill();mini.restore()
 mini.fillStyle='#203e44';mini.font='bold 24px Arial';mini.textAlign='center';mini.fillText('N',160,33)
 const degrees=(Math.round(w.bearing*180/PI)%360+360)%360
 $('direction').textContent=['北','东北','东','东南','南','西南','西','西北'][Math.round(degrees/45)%8]+'  '+String(degrees).padStart(3,'0')+'°'
 const dist=Math.hypot(w.x-w.startX,w.z-w.startZ)
 let name=w.source
 if(dist>26){
  let best=Infinity
  for(const p of mapSpots){
   let d=Math.hypot(p.x-w.x,p.z-w.z)
   if(d<best){best=d;name=p.name.replace('学生公寓','')+'附近'}
  }
  for(const route of namedRoads){
   if(route.p.some(([x,z],i)=>i>0&&segmentDistance(w.x,w.z,...route.p[i-1],x,z)<7)){name=route.name;break}
  }
  if(w.x> -27&&w.x<96&&w.z>45&&w.z<218)name='明镜湖畔'
 }
 $('walkName').textContent=name
 $('walkMap').title='校区地图 · '+name+' · '+degrees+'°'
}
const nearMap=['wood','grass','service','footway'].flatMap(kind=>ofKind(kind)).concat(entries.filter(o=>o.h)).map(o=>({...o,...limits(o.p)}))
const namedRoads=ofKind('service').filter(o=>o.name)
function segmentDistance(x,z,a,b,c,d){
 const u=c-a,v=d-b,t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1),0,1)
 return Math.hypot(x-a-u*t,z-b-v*t)
}
// A short surface-dependent footfall, synthesized locally only after opt-in.
let audioCtx,noiseBuffer
function setSound(on){
 if(on){
  try{
   if(!audioCtx){
    audioCtx=new AudioContext()
    noiseBuffer=audioCtx.createBuffer(1,Math.floor(.22*audioCtx.sampleRate),audioCtx.sampleRate)
    const buf=noiseBuffer.getChannelData(0)
    for(let i=0;i<buf.length;i++)buf[i]=Math.random()*2-1
   }
   audioCtx.resume()
  }catch{setHint('当前浏览器无法启用音效');return}
 }
 walk.sound=on;$('audioBtn').setAttribute('aria-pressed',on)
 if(walk.active)setHint(on?'脚步声已开启':'脚步声已关闭',1700)
}
function footfall(running){
 if(!walk.sound||audioCtx?.state!=='running')return
 const ctx=audioCtx,t=ctx.currentTime,wood=onDeck(walk.x,walk.z)
 const track=Math.hypot(walk.x-229.5,Math.max(0,Math.abs(walk.z+149.7)-41))
 const rubber=track>36.5&&track<47
 const lawn=!rubber&&nearMap.some(b=>['grass','wood'].includes(b.kind)&&walk.x>b.l&&walk.x<b.r&&walk.z>b.t&&walk.z<b.b&&interior(walk.x,walk.z,b.p))
 const filters=wood?[195,1100]:rubber?[114,760]:lawn?[92,2900]:[134,1820]
 filters.forEach((f,i)=>{
  const source=ctx.createBufferSource(),eq=ctx.createBiquadFilter(),amp=ctx.createGain()
  source.buffer=noiseBuffer;eq.type=i?'bandpass':'lowpass';eq.frequency.value=f*(.92+Math.random()*.16)
  const a=t+i*.044
  amp.gain.setValueAtTime(0,a);amp.gain.linearRampToValueAtTime((i?.045:.49)*(running?1.16:1)*(lawn?.62:rubber?.78:1),a+.009)
  amp.gain.exponentialRampToValueAtTime(.0001,a+.19)
  source.connect(eq).connect(amp).connect(ctx.destination);source.start(a);source.stop(a+.21)
 })
}
function updateWalk(dt,now){
 const w=walk,keys=w.keys,held=k=>Number(keys.has(k))
 dt=Math.min(dt,.095)
 w.yawTarget+=(held('ArrowRight')-held('ArrowLeft'))*1.75*dt
 w.pitchTarget=clamp(w.pitchTarget+(held('ArrowUp')-held('ArrowDown'))*1.4*dt,-1.4,1.41)
 const smooth=(a,b,k)=>Math.abs(a-b)<.00002?b:mix(a,b,1-Math.exp(-dt*k))
 const prevX=w.x,prevZ=w.z
 const running=advanceWalker(w,dt,held,smooth),a=w.bearing
 const dist=Math.hypot(w.x-prevX,w.z-prevZ)
 w.floor=smooth(w.floor,walkwayHeight(w.x,w.z),17)
 w.weight=smooth(w.weight,clamp(dist/(dt||1)/1.72,0,1.55),14)
 w.phase+=dist*PI/(running?1.48:.86)
 if(w.step!==Math.floor(w.phase/PI)){w.step=Math.floor(w.phase/PI);footfall(running)}
 const bob=w.bob?w.weight*(w.touch?.56:1):0,y=w.floor+1.64-.024*cos(w.phase*2)*bob,sway=.021*sin(w.phase)*bob
 const pose=[w.x+sway*cos(a),y,w.z+sway*sin(a),a,w.pitch,bob*sin(w.phase)*.0016]
 const moved=w.draw||pose.some((n,i)=>n!==lastPose[i])
 if(!moved){if(w.mapAt>0&&now>w.mapAt){showLocalMap();w.mapAt=0}return false}
 w.draw=false;lastPose=pose
 camera.position.set(pose[0],y,pose[2]);camera.rotation.set(w.pitch,-a,pose[5],'YXZ')
 camera.updateMatrixWorld();scene.fog.density=.00148;dirty=true
 if(now>w.mapAt||w.mapAt===0){showLocalMap();w.mapAt=now+(w.touch?100:66)}
 return true
}

resize()

// Pointer ownership is independent for the stick, look surface and sprint button.
const stickPad=$('stick'),thumbKnob=$('knob'),runButton=$('sprint')
let stickLayout=null,runPointer=null,stickRun=false
function resetStick(){
 walk.stickID=null;walk.stickX=walk.stickY=0
 stickLayout=null;stickRun=false
 stickPad.style.transform=''
 thumbKnob.style.transform=''
 stickPad.classList.remove('running','steering')
}
function clearControls(){
 walk.keys.clear();walk.drag=null;runPointer=null
 walk.vx=walk.vz=walk.weight=walk.forwardSpeed=walk.sideSpeed=0
 walk.yawTarget=walk.bearing;walk.pitchTarget=walk.pitch
 resetStick()
}
function walkPointerDown(e){
 if(locked()||e.button!==0)return
 const touch=e.pointerType==='touch'
 if(touch){walk.touch=true;body.classList.add('useTouch')}
 if(touch&&e.clientX<innerWidth*.5&&e.clientY>=innerHeight*.5){
  startStick(e,true)
  return
 }
 if(walk.drag)return
 const gain=touch?clamp(2.55/Math.min(innerWidth,innerHeight),.004,.0075):.0036
 walk.drag={id:e.pointerId,x:e.clientX,y:e.clientY,travel:0,gain,touch}
 world.setPointerCapture(e.pointerId)
}
function walkPointerMove(e){
 const p=walk.drag
 if(locked()||!p||p.id!==e.pointerId)return
 const dx=e.clientX-p.x,dy=e.clientY-p.y
 // Ignore initial contact jitter. Keep pitch less sensitive than heading.
 if(p.touch&&!p.travel&&dx*dx+dy*dy<4)return
 aim(dx,dy*(p.touch?.72:1),p.gain)
 p.travel+=Math.abs(dx)+Math.abs(dy);p.x=e.clientX;p.y=e.clientY
}
function walkPointerEnd(e){
 if(e.pointerId!==walk.drag?.id)return
 if(e.type==='pointerup'&&walk.drag.travel<5&&e.pointerType==='mouse')grabCursor()
 walk.drag=null
}
function stickMove(e){
 if(e.pointerId!==walk.stickID||!stickLayout)return
 const {cx,cy,r}=stickLayout,x=e.clientX-cx,y=e.clientY-cy
 const length=Math.hypot(x,y),unit=1/Math.max(.001,length)
 const amount=clamp((length/r-.12)/.88,0,1)
 const speed=amount*(.54+.46*amount)
 walk.stickX=x*unit*speed;walk.stickY=y*unit*speed
 // Beyond the rim, use separate engage/release thresholds to avoid speed chatter.
 const run=-y>r*(stickRun?1.22:1.68)&&-y*unit>(stickRun?.61:.8)
 if(run!==stickRun){stickRun=run;stickPad.classList.toggle('running',run)}
 const travel=unit*r*amount
 thumbKnob.style.transform='translate3d('+x*travel+'px,'+y*travel+'px,0)'
}
function startStick(e,floating){
 if(walk.stickID!==null)return
 const rect=stickPad.getBoundingClientRect()
 const x=rect.left+rect.width/2,y=rect.top+rect.height/2
 if(floating){
  // Move the base under the thumb. Contact itself never starts walking.
  stickPad.style.transform='translate3d('+(e.clientX-x)+'px,'+(e.clientY-y)+'px,0)'
 }
 stickLayout={cx:floating?e.clientX:x,cy:floating?e.clientY:y,r:rect.width*.31}
 walk.stickID=e.pointerId;stickPad.setPointerCapture(e.pointerId)
 stickPad.classList.add('steering');stickMove(e)
}
stickPad.onpointerdown=e=>startStick(e,false)
stickPad.onpointermove=stickMove
stickPad.onpointerup=stickPad.onpointercancel=stickPad.onlostpointercapture=e=>{
 if(e.pointerId===walk.stickID)resetStick()
}
runButton.onpointerdown=e=>{
 if(runPointer!==null)return
 runPointer=e.pointerId;runButton.setPointerCapture(e.pointerId)
}
runButton.onpointerup=runButton.onpointercancel=runButton.onlostpointercapture=e=>{
 if(e.pointerId===runPointer)runPointer=null
}
window.addEventListener('resize',()=>{if(walk.active&&walk.touch)clearControls()})

// Filter thumb speed in camera-local axes. Turning no longer creates sideways drift.
function advanceWalker(w,dt,held,smooth){
 const start=w.bearing
 w.bearing=smooth(start,w.yawTarget,w.touch?32:43)
 w.pitch=smooth(w.pitch,w.pitchTarget,w.touch?28:43)
 const u=held('KeyD')-held('KeyA')+w.stickX,v=held('KeyW')-held('KeyS')-w.stickY
 const running=stickRun||runPointer!==null||held('ShiftLeft')||held('ShiftRight')
 const factor=(running?4.65:1.72)/Math.max(1,Math.hypot(u,v))
 if(w.touch){
  const rate=u||v?12:24
  const n=Math.max(1,Math.ceil(dt*50)),step=dt/n
  for(let j=0;j<n;j++){
   const heading=mix(start,w.bearing,(j+.5)/n)
   w.sideSpeed=smooth(w.sideSpeed,u*factor,rate/n)
   w.forwardSpeed=smooth(w.forwardSpeed,v*factor,rate/n)
   w.vx=w.sideSpeed*cos(heading)+w.forwardSpeed*sin(heading)
   w.vz=w.sideSpeed*sin(heading)-w.forwardSpeed*cos(heading)
   if(w.vx||w.vz)moveBy(w,w.vx*step,w.vz*step)
  }
 }else{
  const a=w.bearing
  w.vx=smooth(w.vx,(u*cos(a)+v*sin(a))*factor,u||v?8:16)
  w.vz=smooth(w.vz,(u*sin(a)-v*cos(a))*factor,u||v?8:16)
  if(w.vx||w.vz)moveBy(w,w.vx*dt,w.vz*dt)
 }
 return running
}


// Synthetic, anonymous passers-by rendered with stylized anime VRoid campus students.
// Positions follow the map polylines and the oval, never the camera.
// Stride phase derives from distance so feet plant cleanly at any fps.
import {createStudentSystem} from '../shared/students.mjs'
const walkers=[]
function walkingPath(points,people){
 const pts=points.map(([x,z])=>new V(x,0,z))
 const route=new T.CatmullRomCurve3(pts,false,'centripetal')
 const len=route.getLength()
 for(const [d,offset,speed] of people)walkers.push({route,len,d,offset,speed})
}
walkingPath(geo(3897).slice(0,10),[[19,.86,1.29],[20,-.01,1.34],[74,-.96,-1.15],[104,.53,1.48]])
walkingPath([[-429,237],[-286,237],[-117,237]],[[46,.72,1.32],[44.9,-.09,1.29],[87,-1.07,-1.3],[143,.46,-1.44],[254,.63,1.31]])
walkingPath(geo(4096).slice(8,19),[[41,-1.7,-1.26],[43,-.7,-1.29],[87,2.8,1.5],[142,-2.3,1.2],[188,1.8,-1.35]])
walkingPath(geo(3974).slice(2,8),[[42,1.03,-1.46],[82,-.78,1.15]])
walkingPath(geo(4100).slice(9,18),[[43,3.4,-1.21],[108,-3.1,1.24],[197,.14,1.16]])
walkingPath([[-123,-411],[-105,-411],[-85,-411]],[[21,-1.35,.98],[21.7,-2.16,1.01]])
walkingPath([[-250,-382],[-262,-382],[-277,-382]],[[17,2,1.25]])
walkingPath([[144,222],[205,222],[251,222]],[[38,.86,1.27],[74,1.95,-1.35]])
walkingPath([[42,34],[32,38.7],[23,42],[14,47],[6,47],[-8,44],[-24,42],[-41,36.8],[-49,32]],[[57,1.28,-1.41],[58,.29,-1.38],[28,-1,1.3]])
for(let [lane,d,speed] of [[1,23,3.07],[2,21,2.92],[5,63,3.17],[1,149,2.56],[3,263,2.99],[4,265,3.03],[7,353,3.04],[6,360,3.11]]){
 const radius=36.94+(lane-.5)*1.22
 walkers.push({radius,d,speed,len:TAU*radius+164})
}
const crowd=createStudentSystem({scene,capacity:walkers.length,small,software,skyU,onReady:()=>{dirty=true;lastPose=[];renderer.shadowMap.needsUpdate=true}})
const feetCtx=canvas(64),footGradient=feetCtx.createRadialGradient(32,32,1,32,32,32)
footGradient.addColorStop(0,small||software?'#171514a8':'#17151468');footGradient.addColorStop(.48,small||software?'#211c1660':'#211c1638');footGradient.addColorStop(1,'#15140800')
feetCtx.fillStyle=footGradient;feetCtx.fillRect(0,0,64,64)
const footShadows=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:tex(feetCtx),transparent:true,depthWrite:false}),walkers.length)
footShadows.frustumCulled=false;footShadows.layers.set(1)
scene.add(footShadows)
const pOffset=new V(),pTangent=new V()
let peopleOn=!matchMedia('(prefers-reduced-motion: reduce)').matches,lifeTime=0,peopleVisible=false,shadowCount=0
function animatePeople(dt){
 lifeTime+=dt
 shadowCount=0
 crowd.beginFrame()
 if(peopleOn&&camera.position.y<140){
  const maxDistSq=(small?115:155)**2
  for(let i=0;i<walkers.length;i++){
   const a=walkers[i],r=a.radius,d=a.d+a.speed*lifeTime
   let x,z,angle
   if(r){
    const l=d%a.len,j=PI*r
    if(l<82){x=229.5-r;z=-108.7-l;angle=PI}
    else if(l<82+j){let b=(l-82)/r;x=229.5-r*cos(b);z=-190.7-r*sin(b);angle=PI-b}
    else if(l<164+j){x=229.5+r;z=-190.7+l-82-j;angle=0}
    else{let b=(l-164-j)/r;x=229.5+r*cos(b);z=-108.7+r*sin(b);angle=-b}
   }else{
    const u=((d/a.len)%2+2)%2,f=1-Math.abs(1-u),dir=Math.sign(a.speed)*(u>1?-1:1)
    a.route.getPointAt(f,pOffset);a.route.getTangentAt(f,pTangent)
    x=pOffset.x+pTangent.z*a.offset;z=pOffset.z-pTangent.x*a.offset
    angle=Math.atan2(pTangent.x*dir,pTangent.z*dir)
   }
   const dist=(x-camera.position.x)**2+(z-camera.position.z)**2+camera.position.y**2
   if(dist>maxDistSq||Math.hypot(x-camera.position.x,z-camera.position.z)<.78||!frustum.containsPoint(pOffset.set(x,1,z)))continue
   const localY=walkwayHeight(x,z)
   const phase=(Math.abs(a.speed)*lifeTime/(r?2.17:1.42)+i*.39)%1
   crowd.updateWalker(i,x,localY,z,angle,phase,!!r,dist)
   dummy.position.set(x,localY+.02,z)
   dummy.rotation.set(-PI/2,angle,0,'YXZ')
   dummy.scale.set(.56,.64,1)
   dummy.updateMatrix()
   footShadows.setMatrixAt(shadowCount++,dummy.matrix)
  }
 }
 crowd.endFrame(!$('loader')&&!fly&&!gesture?.touch)
 footShadows.count=shadowCount
 if(shadowCount)footShadows.instanceMatrix.needsUpdate=true
 peopleVisible=shadowCount>0
}
$('peopleBtn').setAttribute('aria-pressed',peopleOn)
$('peopleBtn').onclick=()=>{
 peopleOn=!peopleOn
 $('peopleBtn').setAttribute('aria-pressed',peopleOn)
 if(walk.active)setHint(peopleOn?'已显示校园行人':'已隐藏校园行人',1500)
 lastPose=[]
}

// Shared real-photo layer. It has its own visibility and never changes the tour stops.
import photoCampuses from '../shared/campuses.json'
const {photoMarkers,cancelPhotoPick}=(()=>{
 const campus=document.body.dataset.campus
 const {name:campusName,example}=photoCampuses[campus]
 const receiptKey=campus+'.latestSubmission'
 const reviewLink=location.hash.match(/^#review(?:\/(\w+)\/([a-f0-9-]{36}))?$/)
 const spotLink=location.hash.match(/^#spot=([a-f0-9-]{36})$/)
 let filter=Object.hasOwn(photoCampuses,reviewLink?.[1])?reviewLink[1]:'all'
 let requestedPost=reviewLink?.[2]
 const dialog=$('album'),host=$('albumBody'),bar=$('pickBar'),layer=$('photoLayer')
 const online=location.protocol==='http:'||location.protocol==='https:'
 const cameraIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/></svg>'
 const create=(tag,cls='',text='')=>{
  const el=document.createElement(tag)
  el.className=cls;el.textContent=text
  return el
 }
 const button=(text,fn,cls='soft')=>{
  const el=create('button',cls,text)
  el.type='button';el.onclick=fn
  return el
 }
 const line=(...els)=>{const row=create('div','photoRow');row.append(...els);return row}
 const pic=(id,thumb=true)=>{
  const img=create('img')
  img.alt=thumb?'照片缩略图':'实景照片'
  img.loading=thumb?'lazy':'eager'
  img.src='/api/photos/'+id+(thumb?'/thumb':'')
  return img
 }
 let toastTimer
 function showToast(text,ms=2800){
  let el=$('toast')
  if(!el){el=create('output');el.id='toast';el.setAttribute('role','status')}
  ;(dialog.open?dialog:document.body).append(el)
  el.textContent=text
  el.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>el.classList.remove('show'),ms)
 }
 async function copyText(text,okMsg){
  try{await navigator.clipboard.writeText(text);showToast(okMsg);return true}
  catch{
   const ta=create('textarea');ta.value=text;ta.style.cssText='position:fixed;opacity:0'
   ;(dialog.open?dialog:document.body).append(ta);ta.select()
   let ok=false
   try{ok=document.execCommand('copy')}catch{}
   ta.remove()
   showToast(ok?okMsg:'请长按或手动复制地址栏链接')
   return ok
  }
 }
 function askConfirm(message,confirmLabel,onConfirm,anchorEl){
  host.querySelector('.photoPrompt')?.remove()
  const box=create('div','photoPrompt')
  box.append(create('strong','',message),line(
   button('取消',()=>box.remove()),
   button(confirmLabel,async()=>{box.remove();await onConfirm()},'danger')
  ))
  if(anchorEl)anchorEl.after(box);else host.append(box)
  box.scrollIntoView({block:'nearest'})
 }
 function askReason(message,placeholder,submitLabel,onSubmit,anchorEl){
  host.querySelector('.photoPrompt')?.remove()
  const box=create('div','photoPrompt')
  const area=create('textarea');area.maxLength=180;area.placeholder=placeholder;area.setAttribute('aria-label',message)
  box.append(create('strong','',message),area,line(
   button('取消',()=>box.remove()),
   button(submitLabel,async()=>{
    const val=area.value.trim()
    if(!val){error('请先填写说明内容');area.focus();return}
    error('');box.remove();await onSubmit(val)
   },'primary')
  ))
  if(anchorEl)anchorEl.after(box);else host.append(box)
  box.scrollIntoView({block:'nearest'});area.focus()
 }
 {
  const home=document.createElement('a')
  home.href=online?'/':'../index.html';home.id='homeLink';home.title='返回首页';home.setAttribute('aria-label',home.title)
  home.innerHTML='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z"/></svg>'
  $('campus').prepend(home)
  if(online&&!reviewLink)try{localStorage.setItem('qust.lastCampus',campus)}catch{}
 }
 const error=msg=>{$('albumError').textContent=msg}
 const entry=button('',list,'glass')
 entry.id='photoBtn';entry.innerHTML=cameraIcon+'<span>实景</span>'
 entry.title=campusName+'校区实景相册';entry.setAttribute('aria-label','实景相册')
 $('mapBtn').before(entry)
 let spots=[],visible=true,active='',draft=null,picking=false,sending=false,sequence=0
 let pins3d=[],previews=[],returnTo=null
 const vec=new V()
 function photoMarkers(busy){
  const W=innerWidth,H=innerHeight
  for(const {el,pt,id} of pins3d){
   vec.copy(pt).project(camera)
   const x=(1+vec.x)*W/2,y=(1-vec.y)*H/2-24
   const focus=id===active||!id
   const ok=(visible||focus)&&vec.z<1&&vec.z>0&&x>18&&x<W-18&&y>18&&y<H-16&&
    (focus||(y>(W<780?117:105)&&y<H-95&&!(x>W-100&&y>H-480)&&
    !busy.some(([u,v,r])=>Math.abs(y-v)<43&&Math.abs(x-u)<r/2+24)&&!occluded(pt)))
   el.hidden=!ok
   if(ok){
    el.style.transform='translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0) translate(-50%,-50%)'
    busy.push([x,y,34])
   }
  }
 }
 function paint(){
  layer.replaceChildren()
  const items=(draft?[{...draft,title:'当前选点',id:null}]:[]).concat(spots)
  pins3d=items.map(s=>{
   const el=button('',()=>detail(s),'cameraPin')
   el.title=s.title;el.setAttribute('aria-label',s.title+' · 实景');el.innerHTML=cameraIcon
   if(!s.id){el.disabled=true;el.classList.add('pendingPin')}
   if(s.id===active)el.classList.add('focusedPin')
   layer.append(el)
   return {el,pt:new V(...s.position),id:s.id}
  })
  pins3d.sort((a,b)=>Number(!b.id||b.id===active)-Number(!a.id||a.id===active))
  if(!walk.active)markers()
 }
 function clearPreviews(){
  previews.forEach(url=>URL.revokeObjectURL(url));previews=[]
 }
 function close(){
  if(sending)return
  sequence++;dialog.close();draft=null;clearPreviews();paint()
 }
 $('albumClose').onclick=close
 dialog.oncancel=e=>{
  e.preventDefault()
  if(dialog.classList.contains('expanded')){dialog.classList.remove('expanded');return}
  close()
 }
 function page(title,cls=''){
  sequence++
  if($('archCard')&&!$('archCard').hidden)$('archClose').click()
  clearPreviews()
  stop();goal=state.slice()
  $('albumTitle').textContent=title;host.replaceChildren();error('')
  dialog.className='glass '+cls
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
  return sequence
 }
 async function api(path,data){
  const options=data?{method:'POST',headers:{'X-QUST':campus,'Content-Type':'application/json'},body:JSON.stringify(data)}:{}
  const res=await fetch('/api/'+path,options)
  if(res.status===401)throw Object.assign(new Error((await res.json()).error),{login:true})
  if(!res.headers.get('content-type')?.includes('application/json'))throw new Error('实景服务未连接，请通过项目服务访问')
  const result=await res.json()
  if(!res.ok)throw Error(result.error)
  return result
 }
 const getSpots=()=>api('spots?campus='+campus)
 function cancelPhotoPick(){
  picking=false;bar.hidden=true
  document.body.classList.remove('photoPicking')
  draft=null;returnTo=null;paint()
 }
 function pick(fn,back){
  close();active='';picking=true;returnTo=fn
  if(typeof toggleOrbit==='function')toggleOrbit(false)
  document.body.classList.add('photoPicking')
  bar.hidden=false;bar.firstChild.textContent='点选校内建筑或地面'
  $('endPick').textContent='取消'
  $('endPick').onclick=()=>{cancelPhotoPick();back()}
 }
 onSceneTap=(x,y)=>{
  if(!picking)return
  const pt=anchorAt(x,y,camera,true)
  if(!pt||!interior(pt.x,pt.z,boundary)){
   bar.firstChild.textContent='请点选校内建筑或地面';return
  }
  const done=returnTo
  cancelPhotoPick()
  draft={position:pt.toArray(),view:state.slice()}
  paint();done(draft)
  dialog.classList.toggle('albumLeft',x>innerWidth/2)
 }
 window.addEventListener('keydown',e=>{
  if(!bar.hidden&&!dialog.open){
   if(e.key==='Escape'){$('endPick').click();e.preventDefault()}
   e.stopImmediatePropagation()
  }
 },true)
 function spotPose(s){
  // A landscape selection can fall outside the narrower portrait view.
  const pose=[...s.view],test=camera.clone()
  viewPose(test,pose)
  const dest=new V(...s.position),projected=dest.clone().project(test)
  if(Math.abs(projected.x)>.85||Math.abs(projected.y)>.7||projected.z>1){
   const offset=test.position.clone().sub(dest)
   pose.splice(0,6,...s.position,Math.max(12,offset.length()),Math.atan2(offset.x,offset.z),
    Math.atan2(offset.y,Math.hypot(offset.x,offset.z)))
  }
  return pose
 }
 function locate(s,back){
  close();active=s.id||'';visible=true
  if(back){
   draft=s;bar.hidden=false;bar.firstChild.textContent='核对投稿位置'
   $('endPick').textContent='返回审核'
   $('endPick').onclick=()=>{cancelPhotoPick();back()}
  }
  paint();travel(spotPose(s),1.1)
 }
 function rowFor(s,open){
  const b=button('',open,'albumItem')
  b.append(pic(s.photos[0]),create('strong','',s.title),create('small','',s.photos.length+' 张'))
  return b
 }
 async function list(){
  cancelPhotoPick()
  const n=page(campusName+' · 实景相册')
  if(!online){
   host.append(create('p','','离线版可继续漫游。请先在项目目录运行 npm start，再进入在线版查看和投稿。'))
   const link=create('a','','进入本机实景相册 →');link.href='http://127.0.0.1:3310/'+campus+'#photos';host.append(link)
   return
  }
  const msg=create('p','','正在读取实景照片…')
  host.append(msg)
  try{
   const data=await getSpots()
   if(n!==sequence)return
   spots=data;paint();msg.remove()
   const toggle=button('',()=>{visible=!visible;active='';setToggle();paint()})
   function setToggle(){toggle.textContent=visible?'隐藏图标':'显示图标'}
   setToggle()
   host.append(line(button('＋ 新增地点',()=>pick(pos=>compose(pos),list),'primary'),toggle,button('刷新',list)))
   if(!spots.length){
    const empty=create('div','emptyAlbum')
    empty.innerHTML=cameraIcon
    empty.append(create('strong','','还没有公开的实景照片'),create('p','','点「新增地点」，在校园里标出你拍照的位置。审核通过后，大家就能看到照片。'))
    host.append(empty)
   }else{
    const listBox=create('div','albumList')
    const draw=q=>{
     const term=q.trim().toLowerCase()
     listBox.replaceChildren()
     const matched=term?spots.filter(s=>(s.title+' '+(s.description||'')).toLowerCase().includes(term)):spots
     if(!matched.length)listBox.append(create('p','','没有匹配的实景地点'))
     for(const s of matched)listBox.append(rowFor(s,()=>detail(s)))
    }
    if(spots.length>=3){
     const search=create('input','photoSearch')
     search.type='search';search.placeholder='搜索地点名称或说明…';search.setAttribute('aria-label','搜索实景地点')
     search.oninput=()=>draw(search.value)
     host.append(search)
    }
    draw('')
    host.append(listBox)
   }
   host.append(line(button('查询投稿',()=>statusPage(),'link'),button('管理审核',admin,'link')))
  }catch(e){msg.textContent='请通过 npm start 启动的'+campusName+'校区页面访问实景相册。';host.append(button('重试',list));error(e.message)}
 }
 function gallery(ids,start=0,onChange=null){
  const photo=pic(ids[start],false),count=create('b'),strip=create('div','strip')
  const box=create('div','photoGallery')
  let current=start,swipedAt=0
  function show(i){
   current=(i+ids.length)%ids.length
   photo.src='/api/photos/'+ids[current]
   count.textContent=(current+1)+' / '+ids.length
   Array.from(strip.children).forEach((el,k)=>el.classList.toggle('chosen',k===current))
   onChange?.(ids[current],current)
  }
  ids.forEach((id,i)=>{const b=button('',()=>show(i));b.append(pic(id));strip.append(b)})
  show(start)
  photo.onclick=()=>{if(performance.now()-swipedAt>260)dialog.classList.toggle('expanded')}
  photo.title='点击放大或还原'
  let swipeX=null
  photo.addEventListener('touchstart',e=>{if(e.touches.length===1)swipeX=e.touches[0].clientX;else swipeX=null},{passive:true})
  photo.addEventListener('touchcancel',()=>{swipeX=null},{passive:true})
  photo.addEventListener('touchend',e=>{
   if(swipeX===null||ids.length<2){swipeX=null;return}
   const dx=e.changedTouches[0].clientX-swipeX;swipeX=null
   if(Math.abs(dx)>45){swipedAt=performance.now();show(current+(dx<0?1:-1))}
  },{passive:true})
  box.dataset.nav='1'
  box.addEventListener('photo-step',e=>show(current+e.detail))
  box.append(photo)
  if(ids.length>1)box.append(line(button('上一张',()=>show(current-1)),count,button('下一张',()=>show(current+1))),strip)
  host.append(box)
  return ()=>ids[current]
 }
 dialog.addEventListener('keydown',e=>{
  if(e.target.matches('input,textarea,select'))return
  const g=host.querySelector('.photoGallery[data-nav]')
  if(!g)return
  if(e.key==='ArrowLeft'){e.preventDefault();g.dispatchEvent(new CustomEvent('photo-step',{detail:-1}))}
  else if(e.key==='ArrowRight'){e.preventDefault();g.dispatchEvent(new CustomEvent('photo-step',{detail:1}))}
 })
 function editPublished(s){
  const draftSpot={id:s.id,campus:s.campus,title:s.title,description:s.description||'',position:s.position.slice(),view:s.view.slice()}
  let moved=false
  const render=()=>{
   page(photoCampuses[s.campus].name+' · 编辑公开地点','moderation')
   const title=input('公开标题',draftSpot.title,45)
   title.oninput=()=>draftSpot.title=title.value
   const note=input('公开说明',draftSpot.description,300,'textarea')
   note.oninput=()=>draftSpot.description=note.value
   if(s.campus===campus){
    host.append(line(
     create('small','',moved?'已更新校内落点':'当前使用原落点'),
     button('修正落点',()=>pick(p=>{Object.assign(draftSpot,p);moved=true;render()},render),'link')
    ))
   }else{
    host.append(create('small','','如需修正落点，请切换到'+photoCampuses[s.campus].name+'校区后台操作。'))
   }
   host.append(line(
    button('返回',()=>detail(s,true)),
    button('保存修改',async()=>{
     if(!draftSpot.title.trim())return error('请填写公开标题')
     const payload={id:draftSpot.id,campus:draftSpot.campus,title:draftSpot.title,description:draftSpot.description}
     if(moved){payload.position=draftSpot.position;payload.view=draftSpot.view}
     await action('edit-spot',payload)
    },'primary')
   ))
  }
  render()
 }
 function detail(s,manage=false){
  if(picking||walk.active)return
  page(manage?photoCampuses[s.campus].name+' · '+s.title:s.title)
  let coverBtn=null
  const syncCover=id=>{
   if(!coverBtn)return
   const isCover=id===s.photos[0]
   coverBtn.textContent=isCover?'✓ 当前封面':'设为封面'
   coverBtn.disabled=isCover
  }
  const current=gallery(s.photos,0,manage?syncCover:null)
  if(s.description)host.append(create('p','',s.description))
  if(manage){
   const hide=whole=>askConfirm(
    whole?'确认下架整个相册并删除全部照片？':'确认下架并删除这一张照片？',
    whole?'确认下架相册':'确认下架此图',
    ()=>action('hide',{whole,id:whole?s.id:current()})
   )
   coverBtn=button('',()=>action('edit-spot',{id:s.id,campus:s.campus,cover:current()}))
   syncCover(current())
   host.append(
    line(button('返回',admin),button('编辑信息',()=>editPublished(s)),coverBtn),
    line(button('下架此图',()=>hide(false),'danger'),button('下架相册',()=>hide(true),'danger'))
   )
  }else{
   const shareSpot=()=>{
    const link=(online?location.origin+'/'+campus:location.href.split('#')[0])+'#spot='+s.id
    try{history.replaceState(null,'','#spot='+s.id)}catch{}
    copyText(link,'已复制「'+s.title+'」分享链接')
   }
   host.append(line(button('定位视角',()=>locate(s)),button('补充照片',()=>compose(null,s),'primary')),
    line(button('全部地点',list,'link'),button('分享地点',shareSpot,'link'),button('反馈此图',()=>{
     askReason('请说明这张照片的问题（180 字以内）','例如：地点不符、含车牌或隐私信息…','提交反馈',async reason=>{
      try{await api('report',{id:current(),reason});error('已提交反馈，感谢提醒')}catch(e){error(e.message)}
     })
    },'link')))
  }
 }
 function input(label,value,max,kind='input'){
  const container=create('label','photoField',label)
  const control=create(kind)
  control.value=value;control.maxLength=max;control.setAttribute('aria-label',label)
  container.append(control);host.append(container)
  return control
 }
 async function shrinkPhoto(file){
  if(file.size<360000||typeof createImageBitmap!=='function')return file
  let bmp
  try{
   try{bmp=await createImageBitmap(file,{imageOrientation:'from-image'})}
   catch{bmp=await createImageBitmap(file)}
   const long=Math.max(bmp.width,bmp.height)
   const scale=long>1920?1920/long:1
   const w=Math.max(1,Math.round(bmp.width*scale)),h=Math.max(1,Math.round(bmp.height*scale))
   const cv=document.createElement('canvas');cv.width=w;cv.height=h
   const ctx=cv.getContext('2d')
   ctx.drawImage(bmp,0,0,w,h)
   const encode=type=>new Promise(r=>cv.toBlob(r,type,.85))
   let out=await encode('image/webp')
   if(!out||out.type!=='image/webp'){
    if(file.type==='image/png'||file.type==='image/webp'){
     ctx.fillStyle='#ffffff';ctx.fillRect(0,0,w,h);ctx.drawImage(bmp,0,0,w,h)
    }
    out=await encode('image/jpeg')
   }
   if(out&&out.size>0&&(out.size<file.size*.95||file.size>10485760)){
    const ext=out.type==='image/webp'?'.webp':'.jpg'
    return new File([out],file.name.replace(/\.[^.]+$/,'')+ext,{type:out.type})
   }
  }catch{}finally{bmp?.close?.()}
  return file
 }
 function upload(form,progress){
  return new Promise((resolve,reject)=>{
   const xhr=new XMLHttpRequest()
   xhr.open('POST','/api/submissions')
   xhr.setRequestHeader('X-QUST',campus)
   xhr.responseType='json';xhr.timeout=120000
   xhr.upload.onprogress=e=>{
    if(e.lengthComputable)progress.textContent=e.loaded===e.total?'正在处理照片…':'上传中 '+Math.floor(100*e.loaded/e.total)+'%'
   }
   xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve(xhr.response):reject(Error(xhr.response?.error||'提交失败，请重试'))
   xhr.onerror=xhr.ontimeout=()=>reject(Error('连接中断，请重试'))
   xhr.send(form)
  })
 }
 function compose(pos,target,form={title:'',description:'',files:[],consent:false}){
  page(campusName+' · '+(target?'补充照片':'新建实景标注'))
  if(pos){
   draft=pos;paint()
   host.append(line(create('small','','已选定校内位置'),button('重新选点',()=>pick(p=>compose(p,null,form),()=>compose(pos,null,form)),'link')))
   const nearby=spots.find(s=>new V(...s.position).distanceTo(new V(...pos.position))<12)
   if(nearby)host.append(button('附近已有「'+nearby.title+'」，改为补图',()=>{draft=null;paint();compose(null,nearby,form)},'nearby'))
   const title=input('地点名称',form.title,45)
   title.placeholder='例如，'+example
   title.oninput=()=>form.title=title.value
  }else host.append(create('strong','',target.title))
  const note=input(target?'给审核员的说明（选填）':'地点说明（选填）',form.description,300,'textarea')
  note.oninput=()=>form.description=note.value
  const file=create('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';file.multiple=true
  file.hidden=true;file.id='photoFiles'
  const tray=create('div','strip')
  const choose=button('＋ 选择照片',()=>file.click(),'fileChoice')
  function preview(){
   tray.replaceChildren();clearPreviews()
   form.files.forEach((f,i)=>{
    const url=URL.createObjectURL(f);previews.push(url)
    const b=button('',()=>{form.files.splice(i,1);preview()})
    const img=create('img');img.src=url;img.alt=f.name
    b.title='移除 '+f.name;b.append(img,create('span','','×'));tray.append(b)
   })
   choose.textContent=form.files.length?'＋ 继续添加（'+form.files.length+'/6）':'＋ 选择照片'
   choose.disabled=form.files.length>=6
  }
  file.onchange=()=>{
   const all=[...form.files,...file.files]
   file.value=''
   if(all.length>6)return error('最多上传 6 张照片')
   const huge=all.findIndex(f=>f.size>26214400)
   if(huge>=0)return error('第 '+(huge+1)+' 张原图超过 25 MB，请缩小后重试')
   error('');form.files=all;preview()
  }
  preview()
  const consent=create('input');consent.type='checkbox';consent.checked=form.consent
  consent.onchange=()=>form.consent=consent.checked
  const agree=create('label','agree')
  agree.append(consent,'我有权公开这些照片，已检查人脸、车牌等隐私信息。')
  const submit=button('提交审核',async()=>{
   if(sending)return
   if(!target&&!form.title.trim())return error('请填写地点名称')
   if(!form.files.length)return error('请先选择照片')
   if(!consent.checked)return error('请先确认分享授权')
   form.key??=Array.from(crypto.getRandomValues(new Uint8Array(24)),v=>v.toString(16).padStart(2,'0')).join('')
   sending=true;error('')
   const controls=[...dialog.querySelectorAll('button:not(:disabled),input,textarea')]
   controls.forEach(c=>c.disabled=true)
   try{
    submit.textContent='正在准备照片…'
    const prepared=[]
    for(const f of form.files)prepared.push(await shrinkPhoto(f))
    const over=prepared.findIndex(f=>f.size>10485760)
    if(over>=0)throw Error('第 '+(over+1)+' 张照片压缩后仍超过 10 MB，请更换较小的图片')
    if(prepared.reduce((n,f)=>n+f.size,0)>31457280)throw Error('照片总大小超过 30 MB，请减少张数后重试')
    const body=new FormData()
    body.append('receipt',form.key)
    body.append('meta',JSON.stringify({...pos,target:target?.id,title:form.title,description:form.description,campus,consent:true}))
    for(const f of prepared)body.append('photos',f)
    const row=await upload(body,submit)
    try{localStorage.setItem(receiptKey,form.key)}catch{}
    draft=null;paint();statusPage(form.key,row)
   }catch(e){error(e.message);submit.textContent='重试提交'}
   finally{sending=false;controls.forEach(c=>c.disabled=false)}
  },'primary')
  host.append(file,choose,tray,create('small','','JPEG、PNG、WebP · 最多 6 张，每张 10 MB，合计 30 MB'),agree,
   line(button('取消',list),submit))
 }
 function statusPage(key='',row=null){
  page(row?'投稿状态':'查询投稿')
  if(!key)try{key=localStorage.getItem(receiptKey)||''}catch{}
  if(row){
   host.append(create('strong','statusLabel',{pending:'已提交，等待审核',approved:'已通过审核',withdrawn:'已撤回',rejected:'未通过审核'}[row.status]),
    create('p','',photoCampuses[row.campus].name+'校区 · '+row.title+(row.reason?' · '+row.reason:'')))
  }
  const code=input('私密查询凭证',key,48,'textarea')
  code.className='receipt';code.onfocus=()=>code.select()
  host.append(create('p','','请保存凭证，勿与他人分享。此浏览器按校区记住最近一次投稿的凭证。'))
  const checkStatus=async withdraw=>{
   try{
    const k=withdraw?key:code.value.trim()
    statusPage(k,await api(withdraw?'withdraw':'status',{key:k}))
   }catch(e){error(e.message)}
  }
  const actions=line(button('返回相册',list),button('查询状态',()=>checkStatus(false),'primary'))
  if(row?.status==='pending')actions.append(button('撤回',()=>askConfirm('确认撤回这次投稿并删除照片？','确认撤回',()=>checkStatus(true)),'danger'))
  host.append(actions)
 }
 async function action(path,data){
  try{await api('admin/'+path,data);admin()}
  catch(e){if(e.login)login();error(e.message)}
 }
 function login(){
  page('三校区 · 管理员登录')
  const key=input('审核口令','',256);key.type='password';key.autocomplete='current-password'
  const submit=button('登录',async()=>{
   try{await api('admin/login',{secret:key.value});admin()}catch(e){error(e.message)}
  },'primary')
  key.onkeydown=e=>{if(e.key==='Enter')submit.click()}
  host.append(line(button('返回相册',list),submit))
 }
 async function admin(){
  const n=page('三校区 · 实景审核','moderation')
  try{
   const queue=await api('admin/queue')
   if(n!==sequence)return
   spots=queue.spots.filter(s=>s.campus===campus);paint()
   renderQueue(queue)
   if(requestedPost){
    const post=queue.posts.find(p=>p.id===requestedPost&&p.campus===campus)
    requestedPost=null
    history.replaceState(null,'','#review')
    if(post)review(post)
    else error('该投稿已处理或不在当前校区')
   }
  }catch(e){if(n===sequence){if(e.login)login();else error(e.message)}}
 }
 function renderQueue(queue){
  host.replaceChildren();error('');dialog.scrollTop=0
  const tabs=create('div','campusFilters')
  tabs.setAttribute('role','group');tabs.setAttribute('aria-label','按校区筛选')
  for(const id of ['all',...Object.keys(photoCampuses)]){
   const name=id==='all'?'全部':photoCampuses[id].name
   const count=queue.posts.filter(p=>id==='all'||p.campus===id).length
   const tab=button(name,()=>{filter=id;renderQueue(queue)},'campusFilter')
   tab.append(create('b','',count));tab.setAttribute('aria-pressed',id===filter)
   tab.setAttribute('aria-label',name+'校区');tab.title=count+' 项待审'
   tabs.append(tab)
  }
  const matches=s=>filter==='all'||s.campus===filter
  const posts=queue.posts.filter(matches),reports=queue.reports.filter(matches),albums=queue.spots.filter(matches)
  const label=s=>photoCampuses[s.campus].name+'校区'
  const tagged=(s,open)=>rowFor({...s,title:label(s)+' · '+s.title},open)
  host.append(tabs,line(create('h3','','待审核 · '+posts.length),button('刷新',admin,'link'),button('退出登录',async()=>{
   try{await api('admin/logout',{});filter='all';list()}catch(e){error(e.message)}
  },'link')))
  for(const post of posts){
   const row=tagged(post,()=>{
    if(post.campus===campus)return review(post)
    // Load the correct model before enabling location edits. The login cookie is shared.
    location.assign('/'+post.campus+'/'+photoCampuses[post.campus].page+'#review/'+filter+'/'+post.id)
   })
   row.title=new Date(post.created).toLocaleString()
   host.append(row,create('small','reviewMeta',(post.target?'补充照片':'新地点')+' · '+row.title))
  }
  if(!posts.length)host.append(create('p','','暂时没有待审投稿。'))
  host.append(create('h3','','照片反馈 · '+reports.length))
  for(const report of reports){
   const actions=line(button('已处理',()=>action('resolve',{id:report.id})),button('下架照片',()=>{
    askConfirm('确认下架并删除被反馈的照片？','确认下架',()=>action('hide',{id:report.photo}),actions)
   },'danger'))
   host.append(create('strong','',label(report)+' · '+report.title),pic(report.photo),create('p','',report.reason),actions)
  }
  host.append(create('h3','','已公开 · '+albums.length))
  const pubBox=create('div','albumList')
  const drawPub=q=>{
   const term=q.trim().toLowerCase()
   pubBox.replaceChildren()
   const matched=term?albums.filter(s=>(label(s)+' '+s.title+' '+(s.description||'')).toLowerCase().includes(term)):albums
   if(!matched.length)pubBox.append(create('p','',albums.length?'没有匹配的已公开地点':'暂时没有已公开地点。'))
   for(const s of matched)pubBox.append(tagged(s,()=>detail(s,true)))
  }
  if(albums.length>=3){
   const search=create('input','photoSearch')
   search.type='search';search.placeholder='筛选已公开地点…';search.setAttribute('aria-label','筛选已公开地点')
   search.oninput=()=>drawPub(search.value)
   host.append(search)
  }
  drawPub('')
  host.append(pubBox)
 }
 function review(post,selected=new Set(post.photos)){
  page(campusName+'校区 · '+(post.target?'审核补图':'审核新地点'))
  const back=()=>review(post,selected)
  host.append(line(button('查看落点',()=>locate(post,back)),button('返回队列',admin)))
  const keep=button('',()=>{
   const id=current()
   if(selected.has(id))selected.delete(id);else selected.add(id)
   sync()
  })
  let current=()=>post.photos[0]
  function sync(){
   keep.textContent=(selected.has(current())?'✓ 已选此图，点击排除':'选中这张照片')+'（'+selected.size+'/'+post.photos.length+'）'
   keep.className=selected.has(current())?'picked':'soft'
  }
  current=gallery(post.photos,0,()=>sync())
  sync()
  host.append(keep)
  let target
  if(post.target){
   host.append(create('h3','',post.title),create('p','',post.description||'投稿人未填写说明'))
  }else{
   const title=input('公开标题',post.title,45),note=input('公开说明',post.description,300,'textarea')
   title.oninput=()=>post.title=title.value;note.oninput=()=>post.description=note.value
   host.append(button('修正落点',()=>pick(p=>{Object.assign(post,p);back()},back),'link'))
   target=create('select')
   target.add(new Option('创建独立相册',''))
   for(const s of spots)target.add(new Option('合并至 '+s.title,s.id))
   target.setAttribute('aria-label','发布到');host.append(target)
  }
  host.append(create('small','','只公开选中的照片。其余图片将在处理后删除。'))
  const decisions=line(button('驳回',()=>{
   askReason('请填写驳回原因（180 字以内）','请填写简明原因，便于投稿人修改','确认驳回',reason=>action('review',{id:post.id,reject:true,reason}))
  },'danger'),button('通过并公开',()=>{
   if(!selected.size)return error('请至少选择一张照片')
   action('review',{...post,target:post.target||target.value,photos:[...selected]})
  },'primary'))
  decisions.classList.add('reviewActions')
  host.append(decisions)
 }
 if($('shareView'))$('shareView').onclick=()=>{
  const look=typeof sunState!=='undefined'?Number(sunState.hour.toFixed(2)):(typeof currentLook!=='undefined'?currentLook:0)
  const hash='#v='+state.map((n,i)=>Number(n.toFixed(i<4?1:3))).join(',')+','+look
  const link=(online?location.origin+'/'+campus:location.href.split('#')[0])+hash
  try{history.replaceState(null,'',hash)}catch{}
  copyText(link,'已复制当前视角链接，发给校友可直达同款机位')
 }
 if(matchMedia('(pointer:coarse)').matches&&!reviewLink&&!spotLink){
  let seen=false
  try{seen=Boolean(localStorage.getItem('qust.touchTip'))}catch{}
  if(!seen){
   const showTip=()=>{
    if($('loader'))return requestAnimationFrame(showTip)
    if(modalOpen()||walk.active)return
    try{localStorage.setItem('qust.touchTip','1')}catch{}
    showToast('双击建筑拉近，双指上下滑调俯仰。捏合缩放，扭转转向',5000)
    world.addEventListener('pointerdown',()=>{$('toast')?.classList.remove('show')},{once:true})
   }
   requestAnimationFrame(showTip)
  }
 }
 if(online){
  getSpots().then(data=>{
   if(!sequence){
    spots=data;paint()
    if(spotLink){
     const found=spots.find(s=>s.id===spotLink[1])
     if(found){
      const openSpot=()=>{
       if($('loader'))return requestAnimationFrame(openSpot)
       active=found.id;visible=true
       // Let the regular frame update clipping, shadows, detail levels and markers
       // before the album dialog pauses rendering.
       stop()
       state=spotPose(found);goal=state.slice();lastPose=[]
       paint()
       requestAnimationFrame(()=>{if(!sequence)detail(found)})
      }
      requestAnimationFrame(openSpot)
     }else{
      const miss=()=>{
       if($('loader'))return requestAnimationFrame(miss)
       showToast('该实景地点已下架或不存在',3600)
      }
      requestAnimationFrame(miss)
     }
    }
   }
  }).catch(()=>{})
  if(reviewLink||location.hash==='#photos'){
   const ready=()=>{
    if($('loader'))return requestAnimationFrame(ready)
    if(reviewLink)admin();else list()
   }
   requestAnimationFrame(ready)
  }
 }
 return {photoMarkers,cancelPhotoPick}
})()
