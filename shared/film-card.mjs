// Grade only the captured frame. Leave the live renderer and album images untouched.
function develop(ctx,x,y,w,h){
  const frame=ctx.getImageData(x,y,w,h),pixels=frame.data
  // Slightly lift dark tones, warm the highlights and keep cooler shadows.
  let seed=37
  for(let row=0,i=0;row<h;row++){
    const dy=2*row/h-1
    for(let col=0;col<w;col++,i+=4){
      const r=pixels[i],g=pixels[i+1],b=pixels[i+2]
      const luma=.25*r+.65*g+.1*b
      const dx=2*col/w-1
      const radius=dx*dx+dy*dy
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const grain=((seed&255)+(seed>>>24)-255)*.032
      const base=luma*.16+grain-luma*.026*radius*radius
      pixels[i]=r*.82+base+11
      pixels[i+1]=g*.765+base+13
      pixels[i+2]=b*.69+base+21
    }
  }
  ctx.putImageData(frame,x,y)
}

export function filmCard(canvas,source,campusName,campus){
  const w=source.width,h=source.height
  const unit=Math.max(18,Math.round(Math.min(w,h*1.25)*.044))
  const border=Math.round(unit*1.12),bottom=h+border
  canvas.width=w+2*border
  canvas.height=bottom+4*unit
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.fillStyle='#faf7ef'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(source,border,border)
  develop(ctx,border,border,w,h)
  const right=border+w
  ctx.textBaseline='middle'
  ctx.textAlign='right'
  const mark=unit*.42
  ;['#506e68','#d7ab68','#af6047'].forEach((color,i)=>{
    ctx.fillStyle=color
    ctx.fillRect(right-(3-i)*mark*1.3+mark*.3,bottom+unit*1.2,mark,mark)
  })
  ctx.fillStyle='#566a65'
  ctx.font='600 '+Math.max(10,unit*.36)+'px Consolas, monospace'
  ctx.fillText('QUST-3D  /  '+campus.toUpperCase(),right,bottom+2.69*unit,w*.38)
  ctx.textAlign='left'
  ctx.font=Math.max(11,unit*.44)+'px "Microsoft YaHei", sans-serif'
  ctx.fillText('青岛科技大学   ·   '+campusName+'校区',border,bottom+2.69*unit,w*.54)

  // Editing the inscription does not require a second GPU capture or colour pass.
  return title=>{
    ctx.fillStyle='#faf7ef'
    ctx.fillRect(border,bottom+unit*.2,w*.84,unit*1.98)
    ctx.fillStyle='#243f3b'
    const family='"STKaiti","KaiTi","Kaiti SC","Songti SC",serif'
    ctx.font=unit*1.19+'px '+family
    const size=Math.max(unit*.78,unit*1.19*Math.min(1,w*.8/Math.max(1,ctx.measureText(title).width)))
    ctx.font=size+'px '+family
    ctx.fillText(title,border,bottom+unit*1.37,w*.82)
  }
}
