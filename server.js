// 불교 묵주 함께 기도 채팅 서버 (의존성 없음, Node 18+)
// 실행: PORT=8080 node server.js  / 데이터: data.json (30일 자동 삭제)
const http=require('http'),fs=require('fs'),crypto=require('crypto');
const DB=__dirname+'/data.json';let db={chat:[],wishes:[],reports:{},presence:{}};
try{db=Object.assign(db,JSON.parse(fs.readFileSync(DB)))}catch(e){}
const save=()=>fs.writeFileSync(DB,JSON.stringify(db));
const DAY=864e5,now=()=>Date.now();
function prune(){const cut=now()-30*DAY;db.chat=db.chat.filter(m=>m.at>cut);db.wishes=db.wishes.filter(m=>m.at>cut);
 for(const k in db.presence)if(now()-db.presence[k]>45000)delete db.presence[k];save();}
setInterval(prune,36e5);
const bad=/(https?:\/\/|www\.|\.com|\.kr|씨발|개새끼|병신|좆|fuck|shit)/i;
const clean=(s,n)=>String(s||'').trim().slice(0,n);
const pub=m=>({id:m.id,nickname:m.nickname,message:m.message,at:m.at,deviceId:m.deviceId});
const visible=a=>a.filter(m=>!(db.reports[m.id]&&Object.keys(db.reports[m.id]).length>=3));
const hits={};
function rate(ip){const t=now();hits[ip]=(hits[ip]||[]).filter(x=>t-x<6e4);hits[ip].push(t);return hits[ip].length<=30;}
http.createServer((req,res)=>{
 res.setHeader('Access-Control-Allow-Origin','*');
 res.setHeader('Access-Control-Allow-Headers','Content-Type');
 res.setHeader('Content-Type','application/json; charset=utf-8');
 if(req.method==='OPTIONS'){res.end('{}');return;}
 let body='';req.on('data',c=>{body+=c;if(body.length>1e5)req.destroy();});
 req.on('end',()=>{
  let b={};try{b=JSON.parse(body||'{}')}catch(e){}
  const url=req.url.split('?')[0],ip=req.headers['x-forwarded-for']||req.socket.remoteAddress;
  const out=(o,c=200)=>{res.statusCode=c;res.end(JSON.stringify(o));};
  if(!rate(ip))return out({error:'too_fast'},429);
  prune();
  const device=clean(b.deviceId,64)||crypto.randomUUID();
  if(url==='/api/heartbeat'){db.presence[device]=now();save();return out({count:Object.keys(db.presence).length});}
  if(url==='/api/chat'&&req.method==='GET')return out({messages:visible(db.chat).slice(-100).map(pub)});
  if(url==='/api/wishes'&&req.method==='GET')return out({wishes:visible(db.wishes).slice(-100).map(pub)});
  if((url==='/api/chat'||url==='/api/wishes')&&req.method==='POST'){
    const nickname=clean(b.nickname,20),message=clean(b.message,300);
    if(!nickname||!message)return out({error:'empty'},400);
    if(bad.test(message)||bad.test(nickname))return out({error:'blocked_word'},400);
    const m={id:crypto.randomUUID(),nickname,message,at:now(),deviceId:device};
    (url==='/api/chat'?db.chat:db.wishes).push(m);save();return out(pub(m));}
  if(url==='/api/report'&&req.method==='POST'){
    const id=clean(b.id,64);if(!id)return out({error:'empty'},400);
    db.reports[id]=db.reports[id]||{};db.reports[id][device]=clean(b.reason,100)||'report';save();
    return out({hidden:Object.keys(db.reports[id]).length>=3});}
  if(url==='/api/health')return out({ok:true});
  out({error:'not_found'},404);
 });
}).listen(process.env.PORT||8080,()=>console.log('chat server on '+(process.env.PORT||8080)));
