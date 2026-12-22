import { DatabaseSync } from 'node:sqlite'
import { randomUUID, createHash } from 'node:crypto'
import {readFileSync} from 'node:fs'
import campuses from '../shared/campuses.json' with {type:'json'}

const borders=new Map(Object.entries(campuses).map(([id,config])=>{
  const plan=JSON.parse(readFileSync(new URL('../'+id+'/plan.json',import.meta.url),'utf8'))
  return [id,plan[config.border].p]
}))
export function campusId(id){
  check(borders.has(id),'校区无效')
  return id
}

export function check(condition,message,status=400){
  if(!condition) throw Object.assign(new Error(message),{status})
}
export function field(value,max,required=true){
  check(typeof value==='string'&&value.trim().length<=max&&(!required||value.trim()),'请检查文字长度和必填项')
  return value.trim()
}
export const digest=value=>createHash('sha256').update(value).digest('hex')

function inside(campus,x,z){
  const p=borders.get(campus)
  let hit=false
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [a,b]=p[i],[u,v]=p[j]
    if((b>z)!=(v>z)&&x<(u-a)*(z-b)/(v-b)+a)hit=!hit
  }
  return hit
}
function location(campus,{position:p,view:v}){
  const vector=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite)
  const [low,high]=campus==='gaomi'?[-2,150]:[-60,350]
  check(vector(p,3)&&inside(campus,p[0],p[2])&&p[1]>=low&&p[1]<=high,'请在'+campuses[campus].name+'校区内重新选点')
  check(vector(v,6)&&v.slice(0,3).every(x=>Math.abs(x)<5000)&&v[3]>=3&&v[3]<=4500&&
    Math.abs(v[4])<10000&&Math.abs(v[5])<=1.6,'视角超出范围，请重置后重试')
  return JSON.stringify({position:p,view:v})
}

export function openStore(path){
  const db=new DatabaseSync(path)
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    PRAGMA auto_vacuum=INCREMENTAL;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS spots(
      id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT, pose TEXT NOT NULL,
      campus TEXT DEFAULT 'gaomi', sceneVersion INTEGER DEFAULT 1, cover TEXT
    );
    CREATE TABLE IF NOT EXISTS posts(
      id TEXT PRIMARY KEY, receipt TEXT UNIQUE NOT NULL, title TEXT NOT NULL, description TEXT,
      pose TEXT NOT NULL, target TEXT REFERENCES spots(id), status TEXT DEFAULT 'pending',
      reason TEXT DEFAULT '', created INTEGER NOT NULL, resolved INTEGER, campus TEXT NOT NULL DEFAULT 'gaomi'
    );
    CREATE TABLE IF NOT EXISTS photos(
      id TEXT PRIMARY KEY, post TEXT NOT NULL REFERENCES posts(id), spot TEXT REFERENCES spots(id),
      thumb BLOB, full BLOB, visible INTEGER DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS photoPost ON photos(post);
    CREATE INDEX IF NOT EXISTS photoSpot ON photos(spot,visible);
    CREATE TABLE IF NOT EXISTS log(action TEXT, entity TEXT, note TEXT, time INTEGER);
    CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY, photo TEXT REFERENCES photos(id), reason TEXT, created INTEGER, closed INTEGER);
    CREATE INDEX IF NOT EXISTS reportOpen ON reports(closed,photo);
  `)
  const get=(sql,...params)=>db.prepare(sql).get(...params)
  const all=(sql,...params)=>db.prepare(sql).all(...params)
  const run=(sql,...params)=>db.prepare(sql).run(...params)
  const reclaim=()=>{try{db.exec('PRAGMA incremental_vacuum(64)')}catch{}}
  // The original database only accepted Gaomi submissions and had no explicit cover column.
  if(!all('PRAGMA table_info(posts)').some(col=>col.name==='campus')){
    db.exec("ALTER TABLE posts ADD COLUMN campus TEXT NOT NULL DEFAULT 'gaomi'")
  }
  if(!all('PRAGMA table_info(spots)').some(col=>col.name==='cover')){
    db.exec('ALTER TABLE spots ADD COLUMN cover TEXT')
  }
  db.exec('CREATE INDEX IF NOT EXISTS spotCampus ON spots(campus); CREATE INDEX IF NOT EXISTS pendingPosts ON posts(status,created)')
  function transaction(fn){
    db.exec('BEGIN IMMEDIATE')
    try { const result=fn(); db.exec('COMMIT'); return result }
    catch(e){ db.exec('ROLLBACK'); throw e }
  }
  const record=(action,id,note='')=>run('INSERT INTO log VALUES (?,?,?,?)',action,id,note,Date.now())
  function spot(id,campus){
    check(typeof id==='string','地点无效')
    const row=get('SELECT * FROM spots WHERE id=? AND EXISTS(SELECT 1 FROM photos WHERE spot=? AND visible=1)',id,id)
    check(row,'地点已下架，请重新选择',409)
    check(row.campus===campus,'不能跨校区补图或合并地点',409)
    return row
  }
  function pending(id){
    check(typeof id==='string','投稿编号无效')
    const post=get('SELECT * FROM posts WHERE id=?',id)
    check(post?.status==='pending','该投稿已处理，请刷新',409)
    return post
  }
  function prepare(data){
    const campus=campusId(data?.campus)
    check(data.consent===true,'请确认分享授权')
    const parent=data.target?spot(data.target,campus):null
    return {title:parent?.title??field(data.title,45),description:field(data.description,300,false),
      pose:parent?.pose??location(campus,data),target:parent?.id??null,campus}
  }
  function receipt(key){
    check(typeof key==='string'&&/^[a-f0-9]{48}$/.test(key),'查询凭证格式不正确')
    return get('SELECT id,campus,title,status,reason,created FROM posts WHERE receipt=?',digest(key))
  }
  function finishReview(id,status,reason){
    run('UPDATE posts SET status=?,reason=?,resolved=? WHERE id=?',status,reason,Date.now(),id)
    run('UPDATE photos SET full=NULL,thumb=NULL WHERE post=? AND visible=0',id)
    record(status,id,reason)
  }
  return {
    close:()=>db.close(),prepare,receipt,
    add:(key,data,images)=>transaction(()=>{
      if(receipt(key))return receipt(key)
      const {title,description,pose,target,campus}=prepare(data)
      const id=randomUUID()
      run('INSERT INTO posts(id,receipt,title,description,pose,target,created,campus) VALUES(?,?,?,?,?,?,?,?)',
        id,digest(key),title,description,pose,target,Date.now(),campus)
      for(const {thumb,full} of images)
        run('INSERT INTO photos(id,post,thumb,full) VALUES(?,?,?,?)',randomUUID(),id,thumb,full)
      return receipt(key)
    }),
    withdraw:key=>{
      const result=transaction(()=>{
        const row=receipt(key)
        check(row,'未找到该投稿',404)
        finishReview(pending(row.id).id,'withdrawn','')
        return receipt(key)
      })
      reclaim()
      return result
    },
    healthy:()=>Boolean(get('SELECT 1 AS ok')?.ok),
    counts:()=>{
      const totals=Object.fromEntries(Object.keys(campuses).map(id=>[id,0]))
      for(const row of all('SELECT s.campus,COUNT(*) AS n FROM photos p JOIN spots s ON s.id=p.spot WHERE p.visible=1 GROUP BY s.campus')){
        totals[row.campus]=row.n
      }
      return totals
    },
    list:campus=>{
      const id=campusId(campus)
      const bySpot=new Map()
      for(const p of all('SELECT p.id,p.spot FROM photos p JOIN spots s ON s.id=p.spot WHERE s.campus=? AND p.visible=1 ORDER BY p.rowid',id)){
        if(!bySpot.has(p.spot))bySpot.set(p.spot,[])
        bySpot.get(p.spot).push(p.id)
      }
      return all('SELECT * FROM spots WHERE campus=? AND EXISTS(SELECT 1 FROM photos WHERE spot=spots.id AND visible=1) ORDER BY rowid DESC',id)
        .map(({pose,cover,...row})=>{
          const photos=bySpot.get(row.id)||[]
          if(cover){
            const idx=photos.indexOf(cover)
            if(idx>0){photos.splice(idx,1);photos.unshift(cover)}
          }
          return {...row,...JSON.parse(pose),cover:photos[0]||null,photos}
        })
    },
    image:(id,small,admin)=>{
      const row=get('SELECT '+(small?'thumb':'full')+' AS bytes, visible FROM photos WHERE id=? AND (visible=1 OR ?=1)',id,+admin)
      return row?.bytes?{bytes:row.bytes,visible:row.visible===1}:null
    },
    queue:()=>{
      const byPost=new Map()
      for(const p of all("SELECT p.id,p.post FROM photos p JOIN posts o ON o.id=p.post WHERE o.status='pending' ORDER BY p.rowid")){
        if(!byPost.has(p.post))byPost.set(p.post,[])
        byPost.get(p.post).push(p.id)
      }
      return {
        posts:all("SELECT id,campus,title,description,pose,target,created FROM posts WHERE status='pending' ORDER BY created")
          .map(({pose,...row})=>({...row,...JSON.parse(pose),photos:byPost.get(row.id)||[]})),
        reports:all('SELECT r.*,s.campus,s.title FROM reports r JOIN photos p ON r.photo=p.id JOIN spots s ON p.spot=s.id WHERE r.closed IS NULL ORDER BY r.created')
      }
    },
    review:data=>{
      transaction(()=>{
        const row=pending(data.id)
        check(data.campus===undefined||data.campus===row.campus,'投稿所属校区不一致',409)
        if(data.reject===true){
          finishReview(row.id,'rejected',field(data.reason,180))
          return
        }
        const selected=data.photos
        const ids=all('SELECT id FROM photos WHERE post=?',row.id).map(p=>p.id)
        check(Array.isArray(selected)&&selected.length&&selected.length<=ids.length&&new Set(selected).size===selected.length&&selected.every(id=>ids.includes(id)),'至少选中一张本次投稿的照片')
        const target=data.target||row.target
        const id=target?spot(target,row.campus).id:randomUUID()
        if(!target){
          const pose=data.position?location(row.campus,data):row.pose
          run('INSERT INTO spots(id,title,description,pose,campus) VALUES(?,?,?,?,?)',id,field(data.title??row.title,45),
            field(data.description??row.description,300,false),pose,row.campus)
        }
        for(const photo of selected)run('UPDATE photos SET spot=?, visible=1 WHERE id=?',id,photo)
        finishReview(row.id,'approved',selected.length===ids.length?'':'部分照片通过审核')
        run('UPDATE posts SET target=? WHERE id=?',id,row.id)
      })
      reclaim()
    },
    editSpot:data=>{
      transaction(()=>{
        check(typeof data?.id==='string','地点无效')
        const row=get('SELECT * FROM spots WHERE id=? AND EXISTS(SELECT 1 FROM photos WHERE spot=? AND visible=1)',data.id,data.id)
        check(row,'地点已下架或不存在',404)
        check(data.campus===undefined||data.campus===row.campus,'地点所属校区不一致',409)
        const title=data.title!==undefined?field(data.title,45):row.title
        const description=data.description!==undefined?field(data.description,300,false):row.description
        const pose=data.position?location(row.campus,data):row.pose
        let cover=row.cover
        if(data.cover!==undefined){
          check(typeof data.cover==='string'&&get('SELECT 1 FROM photos WHERE id=? AND spot=? AND visible=1',data.cover,row.id),'封面照片无效',400)
          cover=data.cover
        }
        run('UPDATE spots SET title=?,description=?,pose=?,cover=? WHERE id=?',title,description,pose,cover,row.id)
        record('editSpot',row.id,title)
      })
    },
    hide:({id,whole})=>{
      transaction(()=>{
        check(typeof id==='string','编号无效')
        const col=whole?'spot':'id'
        check(run('UPDATE photos SET visible=0,thumb=NULL,full=NULL WHERE visible=1 AND '+col+'=?',id).changes,'照片已下架',409)
        if(whole){
          run('UPDATE reports SET closed=? WHERE closed IS NULL AND photo IN (SELECT id FROM photos WHERE spot=?)',Date.now(),id)
          run('UPDATE spots SET cover=NULL WHERE id=?',id)
        }else{
          run('UPDATE reports SET closed=? WHERE closed IS NULL AND photo=?',Date.now(),id)
          run('UPDATE spots SET cover=NULL WHERE cover=?',id)
        }
        record(whole?'hideSpot':'hidePhoto',id)
      })
      reclaim()
    },
    report:({id,reason})=>{
      check(typeof id==='string'&&get('SELECT id FROM photos WHERE id=? AND visible=1',id),'照片不可用',404)
      run('INSERT INTO reports VALUES(?,?,?,?,NULL)',randomUUID(),id,field(reason,180),Date.now())
    },
    resolve:({id})=>{
      check(typeof id==='string'&&run('UPDATE reports SET closed=? WHERE id=? AND closed IS NULL',Date.now(),id).changes,'反馈已处理',409)
      record('resolve',id)
    }
  }
}
