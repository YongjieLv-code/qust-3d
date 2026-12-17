from pathlib import Path
import json
def edit(name,*pairs):
 p=Path(name);s=p.read_text(encoding='utf-8-sig')
 for old,new in pairs:
  assert old in s,old
  s=s.replace(old,new)
 p.write_text(s,encoding='utf8')
for name in ['views.part','walk.part','plan.json']:
 edit(name,('思源食堂','惠众餐厅'),('南苑食堂','思源餐厅'))
edit('study/export.py',("def area(p):","data[4077]['name']='惠众餐厅'\ndata[3982]['name']='思源餐厅'\ndef area(p):"))
edit('views.part',("SIYUAN DINING HALL","HUIZHONG DINING HALL"),("SOUTH DINING HALL","SIYUAN DINING HALL"),(" ['校园全景'", """ ['许愿树','WISHING TREE',[-214.2,5,-199.4,56,.62,.225],['许愿树',-214.2,15,-199.4,'pin','#42764e']],
 ['校园全景'"""))
edit('walk.part',(" [-417.2,237"," [-215,-182,.04,.194,'许愿树'],\n [-417.2,237"),("[106.2,222,2.08,.037","[108.5,225,2.58,.156"),("const mini=$('mini').getContext('2d')","const mini=$('mini').getContext('2d')"),("trace(geo(3780),'#78a46c')","""trace(geo(3780),'#78a46c')
 mini.fillStyle='#38735b';mini.beginPath();mini.arc(wishX,wishZ,4,0,TAU);mini.fill()
 for(const loc of mapSpots){
  if(Math.abs(loc.x-w.x)>65||Math.abs(loc.z-w.z)>65||Math.hypot(loc.x-w.x,loc.z-w.z)<15)continue
  const label=loc.name.replace('学生公寓','').replace('号楼','')
  mini.font='bold 8.6px "Microsoft Yahei",sans-serif';mini.textAlign='center';mini.lineJoin='round'
  mini.lineWidth=1.95;mini.strokeStyle='#ffffffed';mini.fillStyle='#183938'
  mini.strokeText(label,loc.x,loc.z+2);mini.fillText(label,loc.x,loc.z+2)
 }"""),("const filters=[wood?195:134,wood?1100:1820]", """const track=Math.hypot(walk.x-229.5,Math.max(0,Math.abs(walk.z+149.7)-41))
 const rubber=track>36.5&&track<47
 const lawn=!rubber&&nearMap.some(b=>['grass','wood'].includes(b.kind)&&walk.x>b.l&&walk.x<b.r&&walk.z>b.t&&walk.z<b.b&&interior(walk.x,walk.z,b.p))
 const filters=wood?[195,1100]:rubber?[114,760]:lawn?[92,2900]:[134,1820]"""),("(i?.045:.49)*(running?1.16:1)","(i?.045:.49)*(running?1.16:1)*(lawn?.62:rubber?.78:1)"))
edit('atlas.part',("[[3867,1,'图书馆'","[[9001,12,'许愿树',-214.2,-199.4],[3867,1,'图书馆'"))
edit('navigation.part',(" wall(bank,.48)",""" wall(bank,.48)
 obstacle(wishX,wishZ,6.5,6.5,0,true)
 for(const [x,z] of [[-25.2,88.8],[8,43.1]])obstacle(x,z,3.12,3.12)"""),("""  // Preserve the tangent component on contact with a wall.
  if(allowed(w.x+dx,w.z))w.x+=dx
  if(allowed(w.x,w.z+dz))w.z+=dz""","""  // Project the remaining displacement onto a local edge, including angled facades.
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
  }"""))
edit('ground.part',("for(let k of [3781,3782,3784]){poly(geo(k),'#ab7259');line(geo(k),.25,'#ede9d4')}","""for(let k of [3781,3782,3784]){poly(geo(k),'#457eb1');line(geo(k),.25,'#ede9d4')}
 for(let x of [48.8,62.7]){
  G.strokeStyle=col;G.lineWidth=.19;G.strokeRect(x-4.5,-233,9,18)
  for(let z of [-227,-224,-221])line([[x-4.5,z],[x+4.5,z]],.16,col)
 }"""))
edit('exterior.part',("fence(175,-237,67,-237)\nfence(67,-237,67,-210)\nfence(67,-205,67,-168)","fence(175,-237,40,-237)\nfence(40,-237,40,-212)\nfence(40,-211,53,-211)\nfence(57,-211,70,-211)\nfence(70,-211,70,-168)"),("const bank=geo(3858)","const bank=geo(3858).slice(0,7)"))
edit('architecture.part',(" f(0,10.33,0,w,1.05,d,cream);",""" for(let s of [-1,1]){
  for(let j=1;j<6;j++){
   f(s*(w/2-1.83),j*1.62,0,.14,.097,d-2.6,silver)
   f(0,j*1.62,s*(d/2-1.32),w-3.65,.097,.15,silver)
  }
 }
 f(0,10.33,0,w,1.05,d,cream);"""),(" if(id===3982){\n  f(-30", """ const door=local(x-w/2,z,-PI/2)
 door(0,5.39,0,13,.68,5.75,cream)
 for(let i of [-1,1])door(i*5.65,2.61,1.31,.35,5.22,.35,cream)
 for(let j=-3;j<=3;j++)door(j*.937,2,.006,.064,3.95,.112,'#c8ccca')
 for(let j=-2;j<=2;j++)door(j*.937,1.51,.067,.9,.091,.09,silver)
 door(0,5.95,.1,14.1,1.7,.42,'#efe9d9')
 sign(plan[id].name,x-w/2-.36,5.97,z,8.6,1.44,-PI/2,'#b83928')
 if(id===3982){
  f(-30"""))
edit('verify.mjs',('[12,11,6,2,3,4,5,7,8,9,10]','[13,12,11,6,2,3,4,5,7,8,9,10]'))
edit('controls.mjs',("shot('scene12')","shot('scene13')"),("await shot('scene11');await p.click('#next');await p.click('#next');","await shot('scene11');await p.click('#next');await p.click('#next');await p.click('#next');"))
edit('template.html',('<div id="refs">','''<div id="refs"><a href="https://gmxq.qust.edu.cn/info/1076/11355.htm">校园跑步周 ↗</a><a href="https://gmxq.qust.edu.cn/info/1064/11541.htm">道路与公寓改造 ↗</a><a href="https://gmxq.qust.edu.cn/info/1064/11683.htm">明镜湖畔实景 ↗</a><a href="https://xinwen.qust.edu.cn/info/1019/36871.htm">一期惠众餐厅 ↗</a><a href="https://gmxq.qust.edu.cn/info/1064/11850.htm">二期思源餐厅 ↗</a>'''))
edit('walk-inspect.mjs',("const scenes=[","const scenes=[[-111,-410,1.57,.12],[105,225,2.58,.16],[-215,-182,.04,.194],[104,115,-.03,.01],[21,43,2.92,.021],[45,200,-.19,.04],"))

