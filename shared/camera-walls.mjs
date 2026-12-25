// All dimensions are in scene metres. A swept eye, rather than a ray from the
// orbit target, also works when the target is inside the building being viewed.
const cellSize = 64
const cell = x => Math.floor(x / cellSize)
const pad = 1.05
const key = (i,j) => i * 65536 + j

function inside(x,z,ring) {
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,az]=ring[j], [bx,bz]=ring[i]
    if((az>z)!==(bz>z) && x<ax+(z-az)*(bx-ax)/(bz-az))hit=!hit
  }
  return hit
}

// Clip a segment against the padded rectangle around a wall edge in its own
// local coordinates. End caps cover corners even on diagonal approaches.
function edgeHit(edge, a, dx, dz, first, last) {
  const {x,z,c,s,length}=edge
  const u=(a.x-x)*c+(a.z-z)*s, v=(a.z-z)*c-(a.x-x)*s
  const du=dx*c+dz*s, dv=dz*c-dx*s
  if(Math.abs(du)<1e-9){
    if(u < -pad || u > length+pad)return Infinity
  }else{
    const t0=(-pad-u)/du, t1=(length+pad-u)/du
    first=Math.max(first,Math.min(t0,t1))
    last=Math.min(last,Math.max(t0,t1))
  }
  if(first>last)return Infinity
  if(Math.abs(dv)<1e-9){
    if(Math.abs(v)>pad)return Infinity
  }else{
    const t0=(-pad-v)/dv, t1=(pad-v)/dv
    first=Math.max(first,Math.min(t0,t1))
    last=Math.min(last,Math.max(t0,t1))
  }
  return first<=last?first:Infinity
}

function entry(solid,a,b){
  const {bottom,top,rings,edges}=solid
  if(Math.min(a.y,b.y)>top||Math.max(a.y,b.y)<bottom)return Infinity
  let first=0,last=1
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
  if(Math.abs(dy)>1e-9){
    const lo=(bottom-a.y)/dy, hi=(top-a.y)/dy
    first=Math.max(0,Math.min(lo,hi))
    last=Math.min(1,Math.max(lo,hi))
  }
  const x=a.x+dx*first,z=a.z+dz*first
  if(inside(x,z,rings[0])&&!rings.some((r,i)=>i>0&&inside(x,z,r)))return first
  let t=Infinity
  for(const edge of edges){
    t=Math.min(t,edgeHit(edge,a,dx,dz,first,last))
    if(t===first)break
  }
  return t
}

export function orbitEye(v,floor){
  const [cx,cy,cz,r,yaw,pitch]=v
  const x=cx+r*Math.cos(pitch)*Math.sin(yaw),z=cz+r*Math.cos(pitch)*Math.cos(yaw)
  return {x,y:Math.max(floor(x,z),cy+r*Math.sin(pitch)),z}
}

function flightPose(flight,s){
  const v=flight.to.map((n,i)=>flight.from[i]+(n-flight.from[i])*s)
  v[1]+=flight.rise*4*s*(1-s)
  return v
}

// Preflight the curved route once per transition. If a section crosses a
// building, start climbing ahead of that section and descend on the far side.
function planFlight(flight,walls,floor){
  const count=48, lift=new Float64Array(count+1)
  let a=orbitEye(flight.from,floor)
  for(let i=1;i<=count;i++){
    const b=orbitEye(flightPose(flight,i/count),floor)
    const hit=walls.sweep(a,b)
    if(hit){
      const extra=hit.top+1-Math.min(a.y,b.y)
      for(let j=Math.max(0,i-5);j<=Math.min(count,i+4);j++){
        const distance=Math.max(0,i-1-j,j-i)/5
        lift[j]=Math.max(lift[j],extra*(1-distance*distance*(3-2*distance)))
      }
    }
    a=b
  }
  return lift
}

export function flightView(flight,s,walls,floor){
  if(s===0||s===1)return flightPose(flight,s)
  const lift=flight.lift??=planFlight(flight,walls,floor)
  const n=lift.length-1
  // Reserve a short vertical leg for takeoff/landing beside a wall.
  const start=lift[0]>.01?.09:0,end=lift[n]>.01?.91:1
  const u=Math.max(0,Math.min(1,(s-start)/(end-start)))
  const v=flightPose(flight,u),i=Math.min(n-1,Math.floor(u*n))
  const extra=lift[i]+(lift[i+1]-lift[i])*(u*n-i)
  const weight=s<start?s/start:s>end?(1-s)/(1-end):1
  if(extra>0){
    const eye=orbitEye(v,floor)
    v[1]=eye.y+extra*weight-v[3]*Math.sin(v[5])
  }
  return v
}

export function createCameraWalls(){
  const grid=new Map(), solids=[]
  let ceiling=-Infinity,serial=0
  function add(outline,base,roof,holes=[]){
    const rings=[outline,...holes],edges=[]
    let left=Infinity,right=-Infinity,back=Infinity,front=-Infinity
    for(const ring of rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [x,z]=ring[j], dx=ring[i][0]-x,dz=ring[i][1]-z
      const length=Math.hypot(dx,dz)
      if(length<1e-6)continue
      edges.push({x,z,c:dx/length,s:dz/length,length})
      left=Math.min(left,x-2*pad);right=Math.max(right,x+2*pad)
      back=Math.min(back,z-2*pad);front=Math.max(front,z+2*pad)
    }
    const solid={rings,edges,left,right,back,front,bottom:base-pad,top:roof+pad,seen:0}
    ceiling=Math.max(ceiling,solid.top)
    solids.push(solid)
    for(let i=cell(left);i<=cell(right);i++)for(let j=cell(back);j<=cell(front);j++){
      const k=key(i,j)
      if(!grid.has(k))grid.set(k,[])
      grid.get(k).push(solid)
    }
  }
  function box(x,z,w,d,angle,base,roof){
    const c=Math.cos(angle),s=Math.sin(angle)
    add([[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>
      [x+(u*w*c+v*d*s)/2,z+(v*d*c-u*w*s)/2]),base,roof)
  }
  // Local queries are confined to nearby grid cells. A long jump must never
  // iterate across an unbounded grid, even for a distant shared view.
  function sweep(a,b){
    if(Math.min(a.y,b.y)>ceiling)return null
    const l=Math.min(a.x,b.x),r=Math.max(a.x,b.x),t=Math.min(a.z,b.z),f=Math.max(a.z,b.z)
    let fraction=Infinity,top=-Infinity
    const id=++serial
    function scan(items){
      if(!items)return
      for(const o of items){
        if(o.seen===id||l>o.right||r<o.left||t>o.front||f<o.back)continue
        o.seen=id
        const hit=entry(o,a,b)
        if(hit!==Infinity){fraction=Math.min(fraction,hit);top=Math.max(top,o.top)}
      }
    }
    if((cell(r)-cell(l)+1)*(cell(f)-cell(t)+1)>64)scan(solids)
    else for(let i=cell(l);i<=cell(r);i++)for(let j=cell(t);j<=cell(f);j++)scan(grid.get(key(i,j)))
    return fraction===Infinity?null:{fraction,top}
  }
  function safeHeight(eye){
    // Shared links can start inside a solid. Lift through overlapping volumes
    // (e.g. a roof on a plinth) until the eye is clear.
    for(;;){
      const hit=sweep(eye,eye)
      if(!hit)return eye.y
      eye.y=hit.top+.1
    }
  }
  function constrain(v,previous,floor){
    const end=orbitEye(v,floor)
    if(!previous){
      const y=end.y
      if(safeHeight(end)>y)v[1]=end.y-v[3]*Math.sin(v[5])
      return end.y!==y
    }
    const start=orbitEye(previous,floor),hit=sweep(start,end)
    if(!hit)return false
    const dx=end.x-start.x,dy=end.y-start.y,dz=end.z-start.z
    const t=Math.max(0,hit.fraction-.025/Math.max(.025,Math.hypot(dx,dy,dz)))
    for(let i=3;i<6;i++)v[i]=previous[i]+(v[i]-previous[i])*t
    // Reconstruct the pivot so the rendered eye and the saved orbit agree.
    const x=start.x+dx*t,z=start.z+dz*t,y=Math.max(floor(x,z),start.y+dy*t)
    const horizontal=v[3]*Math.cos(v[5])
    v[0]=x-horizontal*Math.sin(v[4])
    v[1]=safeHeight({x,y,z})-v[3]*Math.sin(v[5])
    v[2]=z-horizontal*Math.cos(v[4])
    return true
  }
  return {add,box,sweep,constrain,safeHeight,get ceiling(){return ceiling}}
}
