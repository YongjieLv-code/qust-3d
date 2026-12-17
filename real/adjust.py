from pathlib import Path
def edit(name,*pairs):
 p=Path(name)
 s=p.read_text(encoding='utf-8-sig')
 for old,new in pairs:
  assert old in s,old
  s=s.replace(old,new)
 p.write_text(s,encoding='utf8')
edit('exterior.part',('0===1?lit:bulbs','bulbs'),('const wires=[]','const wires=[]'),('const bank=geo(3858)','const bank=geo(3858)'))
edit('navigation.part',(" for(const b of entries)if(b.h)wall(b.p,.16)", """ for(const b of entries)if(b.h)wall(b.p,.16)
 for(const line of wires)wall(line,.07)
 for(const [x,z,a] of cyclePositions)obstacle(x,z,1.84,.48,a)
 wall(bank,.48)"""))
edit('base.part',("const treeCard=g.isPlaneGeometry||g.type==='PlaneGeometry'&&m.alphaTest>0","const treeCard=g.type==='PlaneGeometry'&&m.alphaTest>0"),('const tileSize=range<Infinity?140:265','const tileSize=range<Infinity?176:306'),(" if(range<Infinity){"," if(range<Infinity){\n  obj.castShadow=false"))
edit('ground.part',(""" box(x,h/2,z,.118,h,.118,'#405060',0,lit,false);box(x,.45,z,.25,.9,.25,'#354454')
 box(x,h,z,.44,.74,.44,'#eff6ed',0,bulbs,false);box(x,h+.445,z,.59,.16,.59,'#303c45')""",""" box(x,h/2,z,.092,h,.092,'#344349',0,lit,false)
 box(x,.4,z,.163,.8,.163,'#30383d')
 inst(lampShade,bulbs,'#ecf1e6',x,h,z,.306,.385,.306,0,0,0,false)
 inst(lampHood,lit,'#3d4948',x,h+.225,z,.419,.115,.419,0,0,0,false)
 for(let s of [-1,1])box(x+s*.222,h,z,.034,.432,.034,'#344246',0,lit,false)"""),("const lamps=[]","const lampShade=new T.CylinderGeometry(1,.38,1,12),lampHood=new T.CylinderGeometry(.62,1,1,12)\nconst lamps=[]"),("G.translate(229.5,-149.7)","G.translate(229.5,-149.7)"),("rect(0,0,105,184,'#668049')","rect(0,0,105,184,'#538cad')"),("i===8?'#518454':'#b64f3c'","i===8?'#647f42':'#ba5442'"),("rect(121,-203,104,72,'#bb7863')","rect(121,-203,104,72,'#578db9')"),("rect(137,-146,76,36,'#708e84')","rect(137,-146,76,36,'#609485')"),(" if([4093,4097].includes(id)){"," if([4093,4097,4084,3853,3852,4078,4073].includes(id)){"),("line(pts,w,'#767877')","line(pts,w,'#626567')"),("4,7]);line(pts,.16,'#e0d5a6'","4,7]);line(pts,.16,'#eae7d9'"))
edit('trees.part',('function segmentDistance' if False else 'const trunk=h*.55','const trunk=h*.55'),('    float grass=step(diffuseColor.r*1.04,diffuseColor.g);',"""    float grass=step(diffuseColor.r*1.04,diffuseColor.g);
    float asphalt=1.-smoothstep(.155,.23,diffuseColor.r);
    if(p.x>40.&&p.x<282.&&p.y< -56.&&p.y> -242.)asphalt=1.;"""),("variation*=mix(pavement+.082*grain,1.+.24*patches+.3*grit*fade+.51*grain,grass);","""variation*=mix(mix(pavement+.082*grain,1.+.24*patches+.3*grit*fade+.51*grain,grass),1.+grain*.22,asphalt);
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
    }"""))
edit('architecture.part',('windowGrid(f,xx,y,D+.072,unit*(bal?.9:old?.7:.77),F*(bal?.83:.59),c,bal?3:4)',"""windowGrid(f,xx,y,D+.072,unit*(bal?.86:older||apt?.515:old?.7:.77),F*(bal?.805:.59),c,older||apt?3:4)"""),("if((apt&&!bal||old)&&j%2===0)f(xx+unit*.4,y-.74,D+.28,.82,.55,.47,'#d5d4cd',lit,false)","""if((apt&&!bal||old||older)&&j%2===0){
     f(xx+unit*.38,y-.52,D+.28,.82,.55,.47,'#d5d4cd',lit,false)
     f(xx+unit*.38,y-.52,D+.534,.52,.42,.043,'#6e7979',lit,false)
     for(let k=-2;k<=2;k++)f(xx+unit*.38,y-.52+k*.079,D+.568,.51,.017,.03,'#c0c4bd',lit,false)
    }"""),("let accent=bal?j%4===1:old?j%4===0:j%5===1","let accent=bal?j%4===1:older?j>1&&j<bays-1:old?j%4===0:j%5===1"),("accent?.53:.25,h,bal?1.45:.49,accent?(older?'#515b62':cap)","older?.19:accent?.42:.25,h,bal?1.45:.49,accent?(older?'#bb6152':cap)"),("outer?.18:.32,bal?1.65:.47,outer?'#b7a590':(!older","outer?.18:older?.18:.32,bal?1.65:.47,outer?'#b7a590':older?'#bf6559':(!older"),("const ex=apt?w*.08:0","const ex=apt||older?w*.08:0"),("if(!bal){\n    f(ex,h*.5","if(!bal&&!older){\n    f(ex,h*.5"),("if(!old){\n    f(0,h+1.56","if(!old&&!older){\n    f(0,h+1.56"))
edit('street.part',("  entrance(x+e*cos(theta)+D*sin(theta),z-e*sin(theta)+D*cos(theta),theta,name.replace('学生公寓',''))","""  const X=x+e*cos(theta)+D*sin(theta),Z=z-e*sin(theta)+D*cos(theta)
  entrance(X,Z,theta,name.replace('学生公寓',''))
  if(kind==='dormitory'){
   const f=local(X,Z,theta)
   for(let side of [-1,1])f(side*2.24,1.47,.73,.36,2.94,1.86,'#e9e6dc')
   f(0,2.59,1.82,4.81,.6,.21,'#eee7dc')
   sign('欢迎回家',X+1.94*sin(theta),2.59,Z+1.94*cos(theta),2.81,.45,theta,'#982d1c')
  }"""))
edit('walk.part',("function segmentDistance(x,z,a,b,c,d){","function segmentDistance(x,z,a,b,c,d){"))

