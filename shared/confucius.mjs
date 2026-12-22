// Local metres. The front of the monument faces +Z. One indexed bronze mesh per LOD.
import * as T from 'three'
const {sin,cos,PI}=Math

function casting(fine,warm){
 const positions=[],colors=[],indices=[]
 const metal=warm?'#75543d':'#505754',polish=warm?'#ae895f':'#949285',shade=warm?'#48342a':'#313836'
 function add(g,tint){
  const start=positions.length/3,c=new T.Color(tint)
  const a=g.attributes.position
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
   const ox=.5+.27*sin(11*x+19*y)*cos(8*z+17*x)+.2*cos(23*x-38*z+19*y)
   const stain=.76+.36*ox
   positions.push(x,y,z)
   colors.push(c.r*stain,c.g*(.94+.07*ox),c.b*(.95+.12*ox))
  }
  for(const k of g.index.array)indices.push(start+k)
 }
 function oval(x,y,z,w,h,d,tone=metal,tilt=0,roll=0){
  const g=new T.SphereGeometry(1,fine?20:10,fine?14:7)
  add(g.scale(w,h,d).rotateX(tilt).rotateZ(roll).translate(x,y,z),tone)
 }
 // Rings describe centre, width, depth and the changing depth of the cloth folds.
 function loft(rows,pleats=0,tone=metal){
  const n=fine?(pleats?Math.max(48,pleats*6):36):16
  const pos=[],idx=[]
  for(const [j,[y,x,z,rx,rz,amplitude=0]] of rows.entries()){
   for(let i=0;i<n;i++){
    const t=2*PI*i/n,phase=t*pleats+sin(t*3+y*2)*.5
    const r=1+amplitude*(cos(phase)-.25*cos(2*phase))
    pos.push(x+rx*sin(t)*r,y,z+rz*cos(t)*r)
    const k=j*n+i,l=j*n+(i+1)%n
    if(j)idx.push(k-n,l-n,k,k,l-n,l)
   }
  }
  for(let i=1,k=pos.length/3-n;i<n-1;i++)idx.push(0,i+1,i,k,k+i,k+i+1)
  add(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3)).setIndex(idx),tone)
 }
 function ridge(points,r,tone=polish,taper=.65){
  if(!fine&&r<.019)return
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  const segments=fine?Math.max(10,points.length*4):6,sides=fine?8:5
  const g=new T.TubeGeometry(curve,segments,r,sides,false),a=g.attributes.position
  const v=new T.Vector3()
  for(let j=0;j<=segments;j++){
   const center=curve.getPointAt(j/segments),weight=1-taper*(1-sin(PI*j/segments))
   for(let i=0;i<=sides;i++){
    const k=j*(sides+1)+i
    v.fromBufferAttribute(a,k).sub(center).multiplyScalar(weight).add(center)
    a.setXYZ(k,v.x,v.y,v.z)
   }
  }
  add(g,tone)
 }
 // Flared hem, narrow waist, layered over-robe and crossed lapels.
 loft([[0,0,0,.528,.333,.025],[.05,0,0,.511,.329,.05],[.14,0,0,.442,.303,.065],
  [.34,0,0,.391,.272,.072],[.62,0,0,.349,.253,.08],[.9,0,0,.304,.228,.075],
  [1.19,0,0,.256,.194,.072],[1.37,0,0,.215,.181,.047],[1.46,0,0,.226,.19,.03],
  [1.62,0,0,.314,.211,.042],[1.76,0,-.016,.355,.204,.027],[1.84,0,-.027,.293,.175,.017],
  [1.927,0,-.02,.151,.142],[2,0,-.01,.115,.109]],18)
 loft([[1.333,0,0,.23,.196],[1.347,0,0,.238,.202],[1.422,0,0,.24,.202],[1.441,0,0,.23,.195]],0,shade)
 loft([[.245,0,.252,.022,.025],[.28,0,.253,.099,.036],[.345,0,.254,.123,.036],
  [1.305,0,.19,.073,.031],[1.361,0,.19,.083,.026]],5)
 for(const side of [-1,1]){
  const s=side
  const seam=(pts,r,c,taper)=>ridge(pts.map(([x,y,z])=>[s*x,y,z]),r,c,taper)
  for(const [y,w,d] of [[.04,.51,.337],[.3,.39,.281],[.38,.38,.278],[.49,.36,.271]]){
   seam([[0,y-.01,d],[w*.45,y,d*.91],[w*.85,y-.014,d*.53],[w,y,0],[w*.74,y+.012,-d*.69],[0,y,-d]],.012,metal,0)
  }
  for(let j=0;j<3;j++){
   const x=.09+.09*j
   seam([[x+.025,.045,.346-j*.036],[x,.16,.31-j*.024],[x*.88,.345,.28-j*.026],
    [x*.79,.66,.253-j*.021],[x*.64,1.08,.219-j*.018],[x*.56,1.35,.191-j*.016]],.012,metal)
  }
  seam([[0,.255,.293],[.088,.293,.289],[.11,.36,.284],[.076,1.34,.213]],.011,polish,.22)
  seam([[.1,1.956,.005],[.175,1.868,.086],[.155,1.782,.177],[-.116,1.53,.22],[-.182,1.426,.14]],.034,metal)
  seam([[.068,1.946,.065],[.126,1.862,.144],[.125,1.799,.193],[-.118,1.56,.24]],.009)
  // The outer sleeves sag into a rounded fold below each elbow.
  loft([[.608,s*.327,.195,.018,.025],[.645,s*.336,.189,.088,.101,.022],
   [.718,s*.364,.176,.144,.16,.035],[.83,s*.372,.141,.188,.208,.042],
   [1.015,s*.35,.138,.174,.241,.064],[1.24,s*.35,.128,.21,.262,.064],
   [1.468,s*.345,.124,.233,.274,.044],[1.592,s*.323,.082,.22,.252,.041],
   [1.73,s*.296,.004,.166,.206,.033],[1.82,s*.24,-.019,.105,.151,.014],
   [1.857,s*.21,-.035,.052,.095]],10)
  // Cuffs arch towards the folded hands, with a distinct inner edge.
  loft([[.631,s*.302,.24,.031,.031],[.687,s*.326,.256,.089,.076],[.776,s*.32,.283,.098,.098],
   [1,s*.275,.316,.109,.104],[1.26,s*.219,.335,.119,.117],[1.475,s*.179,.339,.135,.122],
   [1.589,s*.181,.338,.137,.111],[1.651,s*.183,.311,.085,.072],[1.687,s*.2,.277,.05,.051]],5)
  seam([[.127,1.637,.408],[.087,1.543,.449],[.103,1.34,.438],[.174,1.098,.407],
   [.245,.885,.375],[.28,.724,.345],[.331,.66,.31],[.421,.735,.271]],.023,polish,.28)
  seam([[.16,1.649,.4],[.135,1.56,.463],[.144,1.341,.455],[.199,1.102,.421],
   [.284,.881,.391],[.311,.731,.348],[.353,.685,.312]],.009,shade)
  seam([[.27,1.652,.348],[.327,1.509,.399],[.33,1.284,.39],[.388,1.007,.357],[.47,.813,.303]],.019,metal)
  for(let j=0;j<3;j++){
   seam([[.51-j*.047,1.61,.155+j*.068],[.541-j*.05,1.456,.231+j*.069],[.494-j*.048,1.2,.265+j*.058],[.47-j*.023,1.06,.28+j*.05]],.013,metal)
  }
  seam([[.12,1.907,-.07],[.277,1.82,-.135],[.337,1.618,-.174],[.347,1.291,-.156],[.339,.911,-.078]],.016,metal)
 }
 for(let i=0;i<2;i++)ridge([[-.139,.24-i*.08,.279],[-.083,.144-i*.061,.314],[0,.121-i*.067,.34],[.085,.151-i*.06,.319],[.139,.24-i*.08,.279]],.012)
 // Interlocking hands, visible knuckles and two opposed thumbs.
 oval(.053,1.582,.427,.107,.072,.059,metal,0,.18)
 oval(-.057,1.569,.458,.098,.061,.048,metal,0,-.25)
 for(let j=0;j<4;j++){
  const y=1.613-j*.026
  ridge([[-.121+j*.007,y+.004,.461],[-.057,y+.006,.504],[.03-j*.005,y-.021,.508],[.078-j*.012,y-.025,.485]],.015,polish,.35)
 }
 ridge([[.093,1.607,.421],[.054,1.651,.448],[.004,1.654,.459],[-.033,1.629,.461]],.024,metal,.36)
 ridge([[-.11,1.612,.436],[-.084,1.63,.464],[-.045,1.625,.484],[.021,1.601,.499]],.022,metal,.36)
 // Broad forehead, recessed eye line, high cheekbones and a slightly inclined head.
 loft([[1.893,0,.014,.092,.108],[1.977,0,.035,.092,.101],[2.008,0,.064,.107,.109],
  [2.059,0,.072,.128,.119],[2.119,0,.062,.133,.14],[2.16,0,.058,.135,.132],
  [2.191,0,.052,.137,.15],[2.246,0,.043,.142,.148],[2.285,0,.032,.132,.133],
  [2.329,0,.01,.101,.095],[2.347,0,.01,.033,.044]],0,metal)
 oval(0,2.193,-.047,.155,.169,.147,shade,.16)
 oval(0,2.362,-.068,.085,.062,.074,metal,.12)
 oval(0,2.324,-.065,.103,.021,.094,polish)
 ridge([[-.14,2.354,-.052],[0,2.342,-.056],[.14,2.33,-.062]],.012,polish,.08)
 loft([[2.065,0,.197,.018,.017],[2.082,0,.207,.032,.035],[2.105,0,.208,.028,.04],
  [2.145,0,.191,.019,.03],[2.183,0,.181,.018,.028],[2.205,0,.176,.028,.027]],0,polish)
 // Beard, the moustache sweeping into the sideburns, and the hair combed into a knot.
 loft([[1.741,0,.301,.014,.012],[1.78,0,.272,.071,.041,.083],[1.852,0,.218,.12,.07,.062],
  [1.938,0,.16,.137,.097,.051],[2.008,0,.121,.119,.082,.048],[2.063,0,.115,.102,.066,.025]],12,shade)
 for(const s of [-1,1]){
  const stroke=(points,r,c,taper)=>ridge(points.map(([x,y,z])=>[s*x,y,z]),r,c,taper)
  oval(s*.136,2.101,.019,.035,.063,.036,metal,-.12,-.09*s)
  oval(s*.077,2.111,.147,.044,.033,.021,metal,.12,.22*s)
  oval(s*.028,2.084,.211,.02,.015,.021)
  stroke([[.126,2.143,.049],[.15,2.151,.04],[.164,2.111,.044],[.145,2.07,.049]],.008)
  stroke([[.011,2.181,.202],[.043,2.19,.205],[.078,2.189,.184],[.117,2.166,.137]],.018,metal)
  stroke([[.027,2.184,.207],[.058,2.193,.198],[.088,2.19,.178],[.122,2.161,.134]],.007,shade)
  stroke([[.015,2.172,.208],[.042,2.181,.202],[.074,2.183,.188],[.116,2.169,.134]],.006)
  oval(s*.054,2.15,.181,.035,.009,.008,shade,0,.09*s)
  stroke([[.022,2.151,.194],[.052,2.159,.193],[.083,2.155,.17],[.094,2.157,.16]],.005,polish)
  stroke([[.025,2.145,.193],[.053,2.14,.188],[.096,2.147,.16]],.004,metal)
  stroke([[.036,2.077,.205],[.062,2.057,.193],[.084,2.021,.174]],.005,shade)
  stroke([[.005,2.069,.204],[.043,2.053,.223],[.07,2.024,.216],[.097,1.973,.195],[.12,1.959,.17]],.023,metal)
  stroke([[.002,2.072,.219],[.042,2.056,.24],[.069,2.033,.24],[.094,1.988,.213]],.005)
  stroke([[.128,2.197,.084],[.119,2.104,.092],[.131,2.023,.102],[.121,1.96,.156],[.143,1.906,.213]],.025,shade)
  for(let j=0;j<9;j++){
   const f=(j+.32)/9,x=.12*f,drift=.008*sin(j*1.86+s)
   stroke([[x*.66,2.01,.208-.045*f],[x+drift,1.959,.251-.062*f*f],[x*1.1,1.906,.279-.067*f*f],
     [x+drift,1.85,.293-.052*f*f],[x*.72,1.797,.316-.046*f*f],
     [x*.59+drift,1.717+.056*f+.012*sin(j*3),.324-.032*f]],.007+j%3*.0016,j%4?metal:polish,.96)
   stroke([[.129-f*.056,2.19+.088*f,.1+.06*f],[.151-f*.053,2.227+.081*f,.043],
     [.149-f*.06,2.263+.068*f,-.063],[.059,2.301,-.126]],.008,metal)
  }
 }
 for(let i=0;i<2;i++)ridge([[-.087,2.224+.023*i,.156],[0,2.217+.023*i,.199-.006*i],[.087,2.224+.023*i,.156]],.0022,metal)
 ridge([[-.046,2.025,.207],[0,2.027,.222],[.046,2.025,.207]],.006,polish)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(indices);geo.computeVertexNormals()
 return geo
}

function stoneMap(canvas,tex,warm){
 const ctx=canvas(384)
 let seed=307
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 ctx.fillStyle=warm?'#95766b':'#b48c82'
 ctx.fillRect(0,0,384,384)
 for(const c of ['#382b303d','#fcebd65e','#401f1838','#f5e3d763']){
  ctx.fillStyle=c
  for(let i=0;i<13000;i++)ctx.fillRect(rnd()*384,rnd()*384,.5+rnd()*1.7,.5+rnd()*1.6)
 }
 const map=tex(ctx);map.wrapS=map.wrapT=T.RepeatWrapping
 return map
}

export function addConfucius({scene,canvas,tex,x,y,z,yaw=0,warm=false}){
 const root=new T.Group()
 root.name='孔子圣像';root.position.set(x,y,z);root.rotation.y=yaw
 scene.add(root)
 const stone=stoneMap(canvas,tex,warm)
 const granite=new T.MeshPhongMaterial({map:stone,shininess:9,specular:0x29231f})
 const trim=new T.MeshPhongMaterial({map:stone,color:0xe6ddd6})
 const cap=new T.MeshPhongMaterial({color:0x4b4945,shininess:18})
 const castingMaterial=new T.MeshPhongMaterial({vertexColors:true,specular:0x897661,shininess:31})
 // Soft sky glints on polished ridges, including the backlit face at Laoshan.
 castingMaterial.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 castPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncastPoint=position;')
  shader.fragmentShader='varying vec3 castPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 eye=normalize(vViewPosition);
    vec3 reflection=reflect(-eye,normal);
    float rim=pow(1.0-max(0.,dot(normal,eye)),2.8);
    float soft=pow(max(0.,dot(reflection,normalize(vec3(-.48,.72,.55)))),5.);
    float grain=sin(114.*castPoint.x+31.*sin(23.*castPoint.z))*sin(93.*castPoint.y);
    float occlusion=smoothstep(.0,.13,castPoint.y);
    outgoingLight*=mix(.55,1.,occlusion)*(.97+.075*grain);
    outgoingLight+=vec3(.74,.81,.84)*(.11*rim+.155*soft)+diffuseColor.rgb*.14;
    #include <opaque_fragment>`)
 }
 function block(w,h,d,at,m,front=0,side=0){
  const part=new T.Mesh(new T.BoxGeometry(w,h,d),m)
  part.position.set(side,at+h/2,front)
  part.castShadow=true;part.receiveShadow=true
  part.userData.photoSurface=true
  root.add(part)
 }
 block(2.66,.32,2.43,-.17,trim)
 block(2.54,.036,2.32,.15,granite)
 block(1.7,1.417,1.56,.186,granite)
 block(.837,1.417,.029,.186,trim,.79)
 for(const side of [-1,1])block(.023,1.417,.032,.186,granite,.791,side*.427)
 block(1.73,.038,1.595,1.603,trim)
 block(1.39,.174,1.245,1.641,cap)
 block(1.32,.026,1.19,1.815,cap)
 const ao=canvas(256)
 ao.fillStyle='rgba(38,27,23,.05)'
 for(let j=0;j<24;j++)ao.fillRect(47-j,53-j,162+j*2,150+j*2)
 const contact=new T.Mesh(new T.PlaneGeometry(3.82,3.82).rotateX(-PI/2),new T.MeshBasicMaterial({map:tex(ao),transparent:true,depthWrite:false}))
 contact.position.y=.028;root.add(contact)
 const sign=canvas(192,768)
 sign.textAlign='center';sign.textBaseline='middle'
 sign.font='bold 145px KaiTi, STKaiti, serif'
 for(const [i,glyph] of Array.from('孔子圣像').entries()){
  const v=100+i*190
  sign.fillStyle='#644338';sign.fillText(glyph,97,v+5)
  sign.fillStyle='#f6c25b';sign.fillText(glyph,96,v)
  sign.strokeStyle='#ffdc89';sign.lineWidth=1.8;sign.strokeText(glyph,96,v)
 }
 const letters=new T.Mesh(new T.PlaneGeometry(.287,1.148),new T.MeshBasicMaterial({map:tex(sign),transparent:true,depthWrite:false}))
 letters.position.set(0,.904,.807);root.add(letters)
 const lod=new T.LOD()
 lod.userData.photoSurface=true
 for(const fine of [true,false]){
  const figure=new T.Mesh(casting(fine,warm),castingMaterial)
  figure.castShadow=true
  lod.addLevel(figure,fine?0:40,.12)
 }
 lod.position.y=1.841
 root.add(lod)
 return root
}
