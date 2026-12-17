from pathlib import Path
def edit(name,*pairs):
 p=Path(name)
 s=p.read_text(encoding='utf-8-sig')
 for old,new in pairs:
  assert old in s,old
  s=s.replace(old,new)
 p.write_text(s,encoding='utf8')
edit('base.part',("const groups=new Map(), dummy=new T.Object3D()", """const groups=new Map(), dummy=new T.Object3D()
camera.layers.enable(1)
const detailTiles=[]
let ornament=false
function updateDistanceBands(){
 const p=camera.position
 for(const {mesh,range,bounds} of detailTiles){
  const dx=Math.max(0,Math.abs(p.x-bounds.x)-bounds.w*.5),dz=Math.max(0,Math.abs(p.z-bounds.z)-bounds.d*.5)
  const dist=dx*dx+dz*dz+Math.max(0,p.y-24)**2
  mesh.visible=dist<(range+(mesh.visible?12:0))**2
 }
}"""),(""" const tile=Math.floor((x+120)/260)+10*Math.floor((z+124)/270);const k=g.id+':'+m.id+':'+(shadow?1:0)+':'+(g===cube||g===leaf?tile:0)
 if(!groups.has(k))groups.set(k,{g,m,shadow,items:[]})""",""" const treeCard=g.isPlaneGeometry||g.type==='PlaneGeometry'&&m.alphaTest>0
 const thin=g===cube&&Math.min(w,h,d)<.18&&Math.max(w,h,d)<9&&Math.min(w*h,w*d,h*d)<.085
 const range=ornament?155:thin?186:g===leaf?154:treeCard&&!shadow?230:Infinity
 const tileSize=range<Infinity?140:265
 const tile=(Math.floor(x/tileSize)+128)*512+Math.floor(z/tileSize)
 const keyTile=g===cube||treeCard||g===leaf||range<Infinity?tile:0
 const k=g.id+':'+m.id+':'+(shadow?1:0)+':'+keyTile+':'+range
 if(!groups.has(k))groups.set(k,{g,m,shadow,range,items:[]})"""),("for(const {g,m,shadow,items} of groups.values())","for(const {g,m,shadow,items,range} of groups.values())"),(" scene.add(obj)\n }groups.clear()", """ if(range<Infinity){
  obj.layers.set(1)
  const bounds=limits(items.map(([mat])=>[mat.elements[12],mat.elements[14]]))
  detailTiles.push({mesh:obj,range,bounds})
 }
 if(m.alphaTest>0||g===leaf)obj.receiveShadow=false
 obj.matrixAutoUpdate=false
 scene.add(obj)
 }groups.clear()"""),("obj.position.set(x,y,z);obj.rotation.y=a","obj.position.set(x,y,z);obj.rotation.y=a;obj.layers.set(1);detailTiles.push({mesh:obj,range:157,bounds:{x,z,w,d:0}})"))
edit('water.part',("textureWidth:small?608:1152,textureHeight:small?480:768","textureWidth:small?544:960,textureHeight:small?384:592"),("""lake.onBeforeRender=function(...args){if(dirty){reflect.apply(this,args);dirty=false}}""","""// Retain the projected reflection matrix with its texture until a meaningful change.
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
}"""))
edit('input.part',("let quality=1","let quality=1,stableWindows=0"),(" renderer.setPixelRatio("," reflectionInvalid=true\n renderer.setPixelRatio("),("  frustum.setFromProjectionMatrix","  updateDistanceBands()\n  frustum.setFromProjectionMatrix"),(" if(moved&&dt>0){measure+=dt;frames++"," if(moved&&dt>0&&dt<.15&&!$('loader')){measure+=dt;frames++"),("if(frames>35)","if(frames>=55)"),("  const q=fps<39?Math.max(.68,quality-.16):fps>54?Math.min(1,quality+.07):quality","""  stableWindows=fps>=57?stableWindows+1:0
  const q=fps<36?Math.max(.73,quality-.09):stableWindows>=3?Math.min(1,quality+.045):quality"""),("if(q!==quality){quality=q;resize()}","if(q!==quality){quality=q;stableWindows=0;resize()}"))
edit('light.part',(" renderer.shadowMap.needsUpdate=true;dirty=true"," reflectionInvalid=true;renderer.shadowMap.needsUpdate=true;dirty=true"))
edit('walk.part',("function segmentDistance(x,z,a,b,c,d){","function segmentDistance(x,z,a,b,c,d){"),("const nearMap=","const nearMap="))
edit('build.mjs',("'street','navigation'","'street','exterior','navigation'"))

