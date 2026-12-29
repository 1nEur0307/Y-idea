function validPassword(p){return !(typeof p!=='string'||p.length<10||p.length>128||!/[a-z]/.test(p)||!/[A-Z]/.test(p)||!/[0-9]/.test(p)||!/[\p{P}\p{S}]/u.test(p))}
async function recovery(op,input,req,env,sql,now){
 const enabled=!!(env.RESEND_API_KEY&&env.MAIL_FROM);
 if(op==='features')return json({email:enabled});
 if(!enabled)return error('邮件服务尚未启用',503);
 const bind=op.startsWith('bind'),finish=op.endsWith('Confirm');
 const email=String(input.email||'').trim().toLowerCase();
 if(email.length>254||!/^[-a-z0-9_+.]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email))return error('请检查邮箱格式');
 const login=String(input.name||'').normalize('NFKC').trim().toLowerCase();
 const ip=req.headers.get('cf-connecting-ip')||'shared',window=Math.floor(now/600000);
 for(const [k,limit] of [['ip'+ip,30],['email'+email,finish?10:4],...(!bind?[['login'+login,finish?10:4]]:[])]){
  const key=await hash('mail:'+finish+':'+window+':'+k);
  const count=await sql('INSERT INTO attempts VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits',key,(window+1)*600000).first();
  if(count.hits>limit)return error('操作频繁，请稍后重试',429)
 }
 const m=bind?await sql('SELECT members.* FROM members JOIN sessions ON members.id=sessions.owner WHERE sessions.digest=? AND sessions.expires>?',await hash(req.headers.get('X-Metro-Session')||''),now).first():
 await sql('SELECT members.* FROM members JOIN recovery_email ON members.id=recovery_email.owner WHERE login=? AND email=?',login,email).first();
 const invalid=()=>error('验证码无效或已过期');
 if(!m)return bind?error('请重新登录',401):finish?invalid():json({ok:true});
 const p=String(input.password||'');
 if(!finish){
  if(bind){
   const secret=await env.BUCKET.get('auth/v1');
   if(!secret||!same(await derive(p,m.salt,await secret.text()),m.verifier))return error('当前密码不正确')
  }
  const code=random().slice(0,24);
  await sql('INSERT OR REPLACE INTO challenges VALUES (?,?,?,?,?)',m.id,bind?'bind':'reset',email,await hash(code),now+600000).run();
  const purpose=bind?'绑定邮箱':'重置密码';
  const res=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:env.MAIL_FROM,to:[email],subject:'轨绘 · '+purpose,text:'账号 '+m.display+' 正在申请'+purpose+'。请在 10 分钟内粘贴验证码：\n'+code+'\n请勿转发。如非本人操作，请忽略此邮件。'})});
  if(!res.ok&&bind)return error('邮件发送失败，请稍后重试',503);
  return json({ok:true})
 }
 if(!bind&&!validPassword(p))return error('密码需为 10–128 位，包含大小写字母、数字及特殊字符');
 const args=[m.id,bind?'bind':'reset',email,await hash(String(input.code||'').trim()),now];
 const where='owner=? AND kind=? AND email=? AND digest=? AND expires>?';
 if(!await sql('SELECT owner FROM challenges WHERE '+where,...args).first())return invalid();
 const guard=' EXISTS(SELECT 1 FROM challenges WHERE '+where+')';
 const steps=[];
 if(bind)steps.push(sql('INSERT OR REPLACE INTO recovery_email SELECT ?,? WHERE'+guard,m.id,email,...args));
 else{
  const secret=await env.BUCKET.get('auth/v1'),salt=random();
  if(!secret)return error('服务暂不可用',503);
  const verifier=await derive(p,salt,await secret.text());
  steps.push(sql('UPDATE members SET verifier=?,salt=? WHERE id=? AND'+guard,verifier,salt,m.id,...args),sql('DELETE FROM sessions WHERE owner=? AND'+guard,m.id,...args))
 }
 steps.push(sql('DELETE FROM challenges WHERE '+where+' RETURNING owner',...args));
 const result=await env.DB.batch(steps);
 return result.at(-1).results.length?json({ok:true}):invalid()
}
const encoder=new TextEncoder();
const hex=a=>Array.from(new Uint8Array(a),v=>v.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const hash=async v=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(v)));
const max=16*1024*1024;
async function derive(password,salt,secret){
 const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encoder.encode(salt+secret),iterations:100000},key,256))
}
function same(a,b){let diff=a.length^b.length;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const error=(msg,status=400)=>json({error:msg},status);
async function api(req,env,url){
 const db=env.DB,bucket=env.BUCKET,now=Date.now(),op=url.pathname.slice(5);
 const sql=(s,...values)=>db.prepare(s).bind(...values);
 if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json')||req.headers.get('sec-fetch-site')==='cross-site')return error('无效请求',403);
 const limit=op==='save'?max:4096;
 if(+req.headers.get('content-length')>limit)return error('工程超过 16 MiB，请压缩图片底图',413);
 const body=await req.text();
 if(encoder.encode(body).length>limit)return error('请求过大',413);
 let input;try{input=JSON.parse(body)}catch{return error('数据格式无效')}
 if(!input||typeof input!=='object')return error('请求无效');
 if(['features','bindSend','bindConfirm','resetSend','resetConfirm'].includes(op))return recovery(op,input,req,env,sql,now);
 if(op==='register'||op==='login'){
  const display=typeof input.name==='string'?input.name.normalize('NFKC').trim():'',login=display.toLowerCase(),p=input.password;
  if(!/^[\p{L}\p{N}_-]{2,24}$/u.test(display))return error('用户名限 2–24 个字，支持中文、字母、数字、下划线和短横线');
  if(typeof p!=='string'||p.length<10||p.length>128||!/[a-z]/.test(p)||!/[A-Z]/.test(p)||!/[0-9]/.test(p)||!/[\p{P}\p{S}]/u.test(p))return error('密码需为 10–128 位，含大写字母、小写字母、数字和特殊字符');
  const period=600000,window=Math.floor(now/period),ip=req.headers.get('cf-connecting-ip')||'shared';
  const counters=await Promise.all([op+':ip:'+ip,op+':user:'+login].map(k=>hash(window+':'+k)));
  const counts=await db.batch(counters.map(k=>sql('INSERT INTO attempts VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits',k,(window+1)*period)));
  if(counts[0].results[0].hits>(op==='register'?12:60)||counts[1].results[0].hits>12)return error('尝试次数过多，请在 10 分钟后重试',429);
  await db.batch([sql('DELETE FROM attempts WHERE until_at<=?',now),sql('DELETE FROM sessions WHERE expires<=?',now)]);
  const register=op==='register';
  let user=await sql('SELECT * FROM members WHERE login=?',login).first();
  const salt=user?.salt||random();
  let secret=await bucket.get('auth/v1');
  if(!secret&&register){
   await bucket.put('auth/v1',random(),{onlyIf:{etagDoesNotMatch:'*'}});
   secret=await bucket.get('auth/v1')
  }
  const verifier=await derive(p,salt,secret?await secret.text():random());
  if(register){
   if(!secret)return error('暂时无法注册',503);
   user=await sql('INSERT OR IGNORE INTO members VALUES (?,?,?,?,?,?) RETURNING id,display',crypto.randomUUID(),login,display,salt,verifier,now).first();
   if(!user)return error('该用户名已被使用',409)
  }else if(!user||!same(verifier,user.verifier))return error('用户名或密码错误',401);
  const token=random();
  await sql('INSERT INTO sessions VALUES (?,?,?)',await hash(token),user.id,now+7*86400000).run();
  return json({token,name:user.display})
 }
 const token=req.headers.get('X-Metro-Session')||'';
 if(!/^[a-f0-9]{64}$/.test(token))return error('请先登录',401);
 const digest=await hash(token);
 const user=await sql('SELECT members.id,display FROM sessions JOIN members ON sessions.owner=members.id WHERE digest=? AND expires>?',digest,now).first();
 if(!user)return error('登录已过期，请重新登录',401);
 const owner=user.id,vip=await hash(owner)==='502d7fd2b5b340ef8c7ce4465b6279d49e6a55f14199d355c0a66d9519ee1d5f';
 if(op==='logout'){await sql('DELETE FROM sessions WHERE digest=?',digest).run();return json({ok:true})}
 if(op==='list'){
  const rows=await sql('SELECT id,title,revision,bytes,updated,seq FROM projects WHERE owner=? ORDER BY updated DESC',owner).all();
  return json({name:user.display,vip,projects:rows.results})
 }
 const {id,revision}=input;
 const creating=op==='save'&&id==null;
 if(!creating&&(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id)))return error('缺少工程编号');
 const row=creating?null:await sql('SELECT revision,seq,updated,bytes FROM projects WHERE owner=? AND id=?',owner,id).first();
 if(!creating&&!row)return error('未找到该工程',404);
 const path=rev=>'files/'+owner+'/'+rev;
 if(op==='history'){
  const before=Number.isSafeInteger(input.before)?input.before:row.seq+1;
  const list=await sql('SELECT revision,seq,updated,bytes FROM history WHERE owner=? AND id=? AND seq<? ORDER BY seq DESC LIMIT 30',owner,id,before).all();
  return json({versions:before>row.seq?[row,...list.results]:list.results,more:list.results.length===30})
 }
 if(op==='open'){
  const rev=input.version||row.revision;
  if(rev!==row.revision&&!await sql('SELECT seq FROM history WHERE owner=? AND id=? AND revision=?',owner,id,rev).first())return error('该版本已被轮换',404);
  const file=await bucket.get(path(rev));if(!file)return error('请刷新列表重试',409);
  if(rev!==row.revision)return json({...await file.json(),revision:row.revision});
  return new Response(file.body,{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
 }
 if(!creating&&row.revision!==revision)return error('工程已在其他窗口修改。请另存或刷新列表。',409);
 if(op==='delete'){
  const [past,del]=await db.batch([
   sql('DELETE FROM history WHERE owner=? AND id=? AND EXISTS(SELECT 1 FROM projects WHERE owner=? AND id=? AND revision=?) RETURNING revision',owner,id,owner,id,revision),
   sql('DELETE FROM projects WHERE owner=? AND id=? AND revision=? RETURNING id',owner,id,revision)]);
  if(!del.results.length)return error('工程版本已变化，请刷新',409);
  for(const v of [...past.results,{revision}])await bucket.delete(path(v.revision));
  return json({ok:true})
 }
 if(op!=='save')return error('未知操作',404);
 const d=input.doc;
 if(d?.version!==1||typeof d.title!=='string'||!d.title.trim()||d.title.length>80||!Array.isArray(d.lines)||!d.stations)return error('工程格式无效');
 const key=creating?crypto.randomUUID():id,rev=crypto.randomUUID(),raw=JSON.stringify({doc:d,id:key,revision:rev}),size=encoder.encode(raw).length;
 if(!vip&&creating&&(await sql('SELECT COUNT(*) AS n FROM projects WHERE owner=?',owner).first()).n>=10)return error('云端已满，每个账号最多 10 个工程',409);
 await bucket.put(path(rev),raw);
 let saved,expired=[];
 if(creating){
  saved=await sql('INSERT INTO projects (owner,id,title,revision,updated,bytes) SELECT ?,?,?,?,?,? WHERE ?=1 OR (SELECT COUNT(*) FROM projects WHERE owner=?)<10 RETURNING seq',owner,key,d.title,rev,now,size,+vip,owner).first()
 }else{
  const batch=await db.batch([
   sql('INSERT INTO history(owner,id,revision,seq,updated,bytes) SELECT owner,id,revision,seq,updated,bytes FROM projects WHERE owner=? AND id=? AND revision=?',owner,id,revision),
   sql('UPDATE projects SET title=?,revision=?,updated=?,bytes=?,seq=seq+1 WHERE owner=? AND id=? AND revision=? RETURNING seq',d.title,rev,now,size,owner,id,revision),
   sql('DELETE FROM history WHERE owner=? AND id=? AND seq<=? AND ?=0 RETURNING revision',owner,id,row.seq-2,+vip)]);
  saved=batch[1].results[0];expired=batch[2].results
 }
 if(!saved){await bucket.delete(path(rev));return error(creating?'最多保存 10 个工程':'工程版本已变化，请重新打开或另存',409)}
 for(const v of expired)await bucket.delete(path(v.revision));
 return json({id:key,revision:rev,seq:saved.seq,updated:now,vip})
}
export default {async fetch(req,env){
 const url=new URL(req.url);

 if(url.pathname.startsWith('/tdt/')){
  const match=/^\/tdt\/(vec|cva|img|cia|ter|cta)\/(\d{1,2})\/(\d{1,6})\/(\d{1,6})$/.exec(url.pathname);
  if(!match||req.method!=='GET'||url.search||['cross-site','same-site'].includes(req.headers.get('Sec-Fetch-Site')))return error('无效请求',403);
  const [,layer,z,x,y]=match;
  if(+z<2||+z>(['ter','cta'].includes(layer)?14:18)||+x>=2**z||+y>=2**z)return error('超出范围',400);
  if(!env.TIANDITU_KEY)return error('未配置地图服务',503);
  try{
   const host='https://t'+((+x + +y)%4)+'.tianditu.gov.cn/';
   const res=await fetch(host+layer+'_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER='+layer+'&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILEMATRIX='+z+'&TILEROW='+y+'&TILECOL='+x+'&tk='+encodeURIComponent(env.TIANDITU_KEY),{redirect:'manual',signal:AbortSignal.timeout(12000)});
   const mime=res.headers.get('content-type')||'';
   if(!res.ok||!/^image\/(png|jpeg|webp|gif)/i.test(mime))return error('地图服务未返回图像 '+res.status,502);
   return new Response(res.body,{headers:{'Content-Type':mime,'Cross-Origin-Resource-Policy':'same-origin','Cache-Control':res.headers.get('cache-control')||'private, max-age=300','X-Content-Type-Options':'nosniff'}})
  }catch{return error('地图服务连接失败',504)}
 }
 if(url.pathname.startsWith('/api/')){
  try{return await api(req,env,url)}catch{return error('云端服务暂时不可用，请保留本机草稿并重试',503)}
 }
 const key=url.pathname==='/'?'/index.html':url.pathname;
 if(!Object.hasOwn(assets,key))return new Response('Not found',{status:404});
 const type={js:'text/javascript',css:'text/css',html:'text/html',svg:'image/svg+xml'}[key.split('.').pop()]||'text/plain';
 return new Response(assets[key],{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.tianditu.gov.cn https://tile.openstreetmap.org https://s3.amazonaws.com; connect-src 'self' https://geocoding-api.open-meteo.com; object-src 'none'; base-uri 'none'; form-action 'self'"}})
}}

