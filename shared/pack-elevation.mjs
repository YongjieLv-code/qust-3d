import fs from 'node:fs'

function packGrid(g){
  const h=g.rows.length, w=g.rows[0].length, out=[]
  for(let y=0;y<h;y++){
    let prev=0
    for(let x=0;x<w;x++){
      const v=Math.round(g.rows[y][x]*10), d=v-prev
      prev=v
      if(d>=-126&&d<=126)out.push(d&0xff)
      else out.push(127,v&0xff,(v>>8)&0xff)
    }
  }
  return {x:g.x,z:g.z,step:g.step,w,h,d:Buffer.from(out).toString('base64')}
}

export function packElevationFile(path){
  const elev=JSON.parse(fs.readFileSync(path,'utf8'))
  return JSON.stringify({wide:packGrid(elev.wide),near:packGrid(elev.near)})
}
