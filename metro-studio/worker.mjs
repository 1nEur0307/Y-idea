async function gallery(op,input,sql,bucket,owner,admin,now){
 const id=String(input.id||''),tidy=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
 if(op==='gallery'){
 const offset=Math.max(0,Math.min(1000000,parseInt(input.offset)||0));
 const mode=input.mode||'',filter=input.mine?'w.author=?':mode==='收藏'?"EXISTS(SELECT 1 FROM social46 WHERE work=w.id AND who=? AND kind='saveWork')":mode==='关注'?'EXISTS(SELECT 1 FROM follows46 WHERE who=? AND creator=w.author)':mode==='精选'?'i.featured=1':mode==='举报'&&admin?"EXISTS(SELECT 1 FROM social46 WHERE work=w.id AND kind='flagWork')":mode==='城市'?'i.city=?':mode==='作者'?'m.display=?':'1';
 const sort=mode==='热门'?'hearts DESC,comments DESC,':'';
 const rows=await sql(`SELECT w.id,w.title,w.note,w.created,m.display AS author,(w.author=?) AS own,(w.author=? OR ?=1) AS canDelete,(SELECT COUNT(*) FROM likes WHERE work=w.id) AS hearts,(SELECT COUNT(*) FROM replies WHERE work=w.id) AS comments,EXISTS(SELECT 1 FROM likes WHERE work=w.id AND author=?) AS liked,
 EXISTS(SELECT 1 FROM social46 WHERE work=w.id AND who=? AND kind='saveWork') AS saved,
 EXISTS(SELECT 1 FROM follows46 WHERE who=? AND creator=w.author) AS following,
 i.city,i.tracks,i.stops,i.share,i.credit,i.featured
 FROM works w JOIN members m ON w.author=m.id LEFT JOIN info46 i ON i.work=w.id WHERE ${filter} ORDER BY ${sort}w.created DESC,w.id LIMIT 13 OFFSET ?`,owner,owner,+admin,owner,owner,owner,...(filter.includes('?')?[['城市','作者'].includes(mode)?tidy(input.author,80):owner]:[]),offset).all();
 return json({admin,items:rows.results.slice(0,12),more:rows.results.length>12})
 }
 if(['publish','reply'].includes(op)){
 const k=await hash('forum'+op+owner+Math.floor(now/600000));
 const hits=await sql('INSERT INTO attempts VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits',k,now+600000).first();
 if(hits.hits>(op==='publish'?5:35))return error('操作频繁，请稍后再试',429)
 }
 if(op==='publish'){
 if(id){
 const row=await sql('SELECT author FROM works WHERE id=?',id).first();
 if(!row||row.author!==owner)return error('仅作者可以更新作品',403)
 }
 const title=tidy(input.title,60),note=tidy(input.note,240),data=input.image;
 if(!title||typeof data!=='string'||!/^data:image[/]jpeg;base64,[/]9j[/][A-Za-z0-9+/]+={0,2}$/.test(data))return error('请填写标题并检查图片');
 const key=id||crypto.randomUUID(),bytes=Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0));
 const share=['download','remix'].includes(input.share)?input.share:'',doc=input.doc;
 let credit='';
 if(doc?.origin){const src=await sql('SELECT m.display AS author,w.title FROM works w JOIN members m ON m.id=w.author JOIN info46 i ON i.work=w.id WHERE w.id=? AND i.share=?',String(doc.origin),'remix').first();if(src)credit=src.author+' · '+src.title}
 if(share){if(!doc||doc.version!==1||!Array.isArray(doc.lines)||doc.photo)return error('请检查公开工程');await bucket.put('public46/'+key,JSON.stringify(doc))}
 await bucket.put('gallery/'+key,bytes);
 if(id){
 await sql('UPDATE works SET title=?,note=? WHERE id=? AND author=?',title,note,id,owner).run();
 await sql('INSERT INTO info46(work,city,tracks,stops,share,credit) VALUES(?,?,?,?,?,?) ON CONFLICT(work) DO UPDATE SET city=excluded.city,tracks=excluded.tracks,stops=excluded.stops,share=excluded.share,credit=excluded.credit,featured=0',id,tidy(input.city,32),parseInt(input.tracks)||0,parseInt(input.stops)||0,share,credit).run();
 if(!share)await bucket.delete('public46/'+id);
 return json({id})
 }
 try{await sql('INSERT INTO works VALUES (?,?,?,?,?)',key,owner,title,note,now).run()}catch(e){await bucket.delete('gallery/'+key);throw e}
 await sql('INSERT INTO info46(work,city,tracks,stops,share,credit) VALUES(?,?,?,?,?,?)',key,tidy(input.city,32),parseInt(input.tracks)||0,parseInt(input.stops)||0,share,credit).run();
 return json({id:key})
 }
 const w=await sql('SELECT author FROM works WHERE id=?',id).first();
 if(!w)return error('作品已移除',404);
 const manage=admin||w.author===owner;
 if(op==='edit47'){
 if(w.author!==owner)return error('仅作者可以编辑',403);
 const title=tidy(input.title,60);if(!title)return error('请填写作品名');
 await sql('UPDATE works SET title=?,note=? WHERE id=? AND author=?',title,tidy(input.note,240),id,owner).run();
 await sql('INSERT INTO info46(work,city) VALUES(?,?) ON CONFLICT(work) DO UPDATE SET city=excluded.city,featured=0',id,tidy(input.city,32)).run();
 return json({ok:true})
 }
 if(op==='source46'){
 const info=await sql('SELECT share FROM info46 WHERE work=?',id).first();
 if(!info?.share)return error('作者未公开工程',403);
 const file=await bucket.get('public46/'+id);if(!file)return error('工程不存在',404);
 const doc=JSON.parse(await file.text());if(w.author!==owner)doc.origin=info.share==='remix'?id:null;return json({doc})
 }
 if(op==='saveWork'||op==='flagWork'){
 if(input.on)await sql('INSERT OR REPLACE INTO social46 VALUES(?,?,?,?)',id,owner,op,tidy(input.reason,180)).run();
 else if(op==='flagWork'&&admin)await sql('DELETE FROM social46 WHERE work=? AND kind=?',id,op).run();
 else await sql('DELETE FROM social46 WHERE work=? AND who=? AND kind=?',id,owner,op).run()
 }
 if(op==='follow46')await sql(input.on?'INSERT OR IGNORE INTO follows46 VALUES(?,?)':'DELETE FROM follows46 WHERE who=? AND creator=?',owner,w.author).run();
 if(op==='feature46'&&admin)await sql('INSERT INTO info46(work,featured) VALUES(?,?) ON CONFLICT(work) DO UPDATE SET featured=excluded.featured',id,+!!input.on).run();
 if(op==='discussion'){
 const rows=await sql('SELECT r.id,r.body,r.created,m.display AS author,(r.author=? OR ?=1) AS canDelete FROM replies r JOIN members m ON r.author=m.id WHERE r.work=? ORDER BY r.created DESC LIMIT 100',owner,+manage,id).all();
 return json({items:rows.results,reports:admin?(await sql('SELECT reason FROM social46 WHERE work=? AND kind=? LIMIT 50',id,'flagWork').all()).results:[]})
 }
 if(op==='removeWork'){
 if(!manage)return error('无权删除',403);
 await sql('DELETE FROM works WHERE id=?',id).run();await bucket.delete('gallery/'+id);await bucket.delete('public46/'+id)
 }else if(op==='removeReply'){
 await sql('DELETE FROM replies WHERE work=? AND id=? AND (author=? OR ?=1)',id,String(input.reply),owner,+manage).run()
 }else if(op==='heart'){
 await sql(input.like?'INSERT OR IGNORE INTO likes VALUES (?,?)':'DELETE FROM likes WHERE work=? AND author=?',id,owner).run()
 }else if(op==='reply'){
 const body=tidy(input.body,300);if(!body)return error('请填写评论');
 await sql('INSERT INTO replies VALUES (?,?,?,?,?)',crypto.randomUUID(),id,owner,body,now).run()
 }
 return json({ok:true})
}
const wxEnabled=env=>!!(env.WECHAT_APP_ID&&env.WECHAT_APP_SECRET);
async function wechat(op,input,req,env,sql,now){
 if(!wxEnabled(env))return error('尚未配置微信开放平台',503);
 const appid=env.WECHAT_APP_ID,token=sessionToken(req),digest=await hash(token);
 const member=()=>sql('SELECT members.* FROM members JOIN sessions ON members.id=sessions.owner WHERE sessions.digest=? AND sessions.expires>?',digest,now).first();
 if(op==='wxStart'||op==='wxUnlink'){
  const k=await hash('wechat:'+Math.floor(now/600000)+':'+(req.headers.get('cf-connecting-ip')||'shared'));
  const count=await sql('INSERT INTO attempts VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits',k,now+600000).first();
  if(count.hits>40)return error('请求频繁，请稍后重试',429);
  const bind=input.bind===true||op==='wxUnlink';
  if(bind){
   const m=await member();if(!m)return error('请重新登录',401);
   const pepper=await env.BUCKET.get('auth/v1');
   if(!pepper||!same(await derive(String(input.password||''),m.salt,await pepper.text()),m.verifier))return error('当前密码错误');
   if(op==='wxUnlink'){
    await env.DB.batch([sql('DELETE FROM wechat_links WHERE owner=?',m.id),sql('DELETE FROM wechat_flow WHERE session IN (SELECT digest FROM sessions WHERE owner=?)',m.id),sql('DELETE FROM sessions WHERE owner=? AND digest<>?',m.id,digest)]);
    return json({ok:true})
   }
  }else if(token)return error('请先退出当前账号');
  const state=random(),proof=random();
  await env.DB.batch([sql('DELETE FROM wechat_flow WHERE expires<=?',now),sql('INSERT INTO wechat_flow VALUES (?,?,?,?)',state,await hash(proof),bind?digest:'',now+600000)]);
  const redirect_uri='https://metro-atlas-studio.mapledeck256.chatgpt.site/wechat/callback';
  return json({state,proof,url:'https://open.weixin.qq.com/connect/qrconnect?'+new URLSearchParams({appid,redirect_uri,response_type:'code',scope:'snsapi_login',state})+'#wechat_redirect'})
 }
 const {state,code,proof}=input;
 if(!/^[a-f0-9]{64}$/.test(state)||!code||typeof code!=='string'||code.length>512||typeof proof!=='string')return error('微信授权未完成');
 const flow=await sql('DELETE FROM wechat_flow WHERE state=? AND proof=? AND expires>? RETURNING session',state,await hash(proof),now).first();
 if(!flow||flow.session!==(token?digest:''))return error('授权已过期或已使用，请重新扫码');
 const r=await fetch('https://api.weixin.qq.com/sns/oauth2/access_token?'+new URLSearchParams({appid,secret:env.WECHAT_APP_SECRET,code,grant_type:'authorization_code'}),{redirect:'error',signal:AbortSignal.timeout(10000)});
 const result=await r.json();
 if(!r.ok||!result.access_token||!result.openid||result.errcode)return error('微信未确认授权，请重新扫码');
 const subject=await hash(appid+':'+result.openid);
 if(flow.session){
  const m=await member();if(!m)return error('请重新登录',401);
  if(!await sql('INSERT OR IGNORE INTO wechat_links VALUES (?,?) RETURNING owner',m.id,subject).first())return error('该微信或轨绘账号已有绑定，请先解绑',409);
  return json({bound:true})
 }
 const m=await sql('SELECT members.id,display FROM members JOIN wechat_links ON members.id=wechat_links.owner WHERE subject=?',subject).first();
 if(!m)return error('此微信尚未绑定。请先注册或登录轨绘，在云端工程中绑定微信。');
 return issueSession(sql,m.id,m.display,now,input.remember===true)
}
function validPassword(p){return !(typeof p!=='string'||p.length<10||p.length>128||!/[a-z]/.test(p)||!/[A-Z]/.test(p)||!/[0-9]/.test(p)||!/[\p{P}\p{S}]/u.test(p))}
async function recovery(op,input,req,env,sql,now){
 const enabled=!!(env.RESEND_API_KEY&&env.MAIL_FROM);
 if(op==='features')return json({email:enabled,wechat:wxEnabled(env)});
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
 const m=bind?await sql('SELECT members.* FROM members JOIN sessions ON members.id=sessions.owner WHERE sessions.digest=? AND sessions.expires>?',await hash(sessionToken(req)),now).first():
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
const deviceCookie='__Host-gh64';
function sessionToken(req){
 const key=req.headers.get('X-Metro-Session')||'';
 if(!key.startsWith('device.'))return key;
 const cookie=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(deviceCookie+'='));
 const [id,secret]=(cookie||'').slice(deviceCookie.length+1).split('.');
 return id&&key==='device.'+id&&/^[a-f0-9]{64}$/.test(secret||'')?secret:''
}
function deviceHeader(value,ttl){
 return deviceCookie+'='+value+'; Path=/; Max-Age='+ttl+'; Secure; HttpOnly; SameSite=Lax'
}
async function issueSession(sql,owner,name,now,remember){
 const token=random(),days=remember?30:7;
 await sql('INSERT INTO sessions VALUES (?,?,?)',await hash(token),owner,now+days*86400000).run();
 if(!remember)return json({name,token});
 const id=random().slice(0,32),reply=json({name,token:'device.'+id});
 reply.headers.set('Set-Cookie',deviceHeader(id+'.'+token,days*86400));
 return reply
}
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
 const limit=op==='send7'?max:op==='publish'?max:op==='save'?max:op==='portrait'?180000:4096;
 if(+req.headers.get('content-length')>limit)return error('工程超过 16 MiB，请压缩图片底图',413);
 const body=await req.text();
 if(encoder.encode(body).length>limit)return error('请求过大',413);
 let input;try{input=JSON.parse(body)}catch{return error('数据格式无效')}
 if(!input||typeof input!=='object')return error('请求无效');
 if(op==='deviceProbe'){
  const reply=json({ok:true});
  reply.headers.set('Set-Cookie','__Host-ghTest=1; Max-Age=120; Path=/; Secure; HttpOnly; SameSite=Lax');
  return reply
 }
 if(op==='deviceCheck')return json({ok:/(?:^|;\s*)__Host-ghTest=1(?:;|$)/.test(req.headers.get('cookie')||'')});
 if(['wxStart','wxUnlink','wxFinish'].includes(op))return wechat(op,input,req,env,sql,now);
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
  return issueSession(sql,user.id,user.display,now,input.remember===true)
 }
 if(op==='read7'){
 if(!/^[a-f0-9-]{36}$/.test(input.key))return error('链接无效');
 const file=await bucket.get('share7/'+input.key);if(!file)return error('该链接已失效',404);
 return json({data:await file.json(),revision:file.etag})
 }
 const token=sessionToken(req);
 if(!token&&['gallery','discussion'].includes(op))return gallery(op,input,sql,bucket,'',false,now);
 if(!/^[a-f0-9]{64}$/.test(token))return error('请先登录',401);
 const digest=await hash(token);
 const user=await sql('SELECT members.id,display FROM sessions JOIN members ON sessions.owner=members.id WHERE digest=? AND expires>?',digest,now).first();
 if(!user)return error('登录已过期，请重新登录',401);
 const owner=user.id,vip=await hash(owner)==='502d7fd2b5b340ef8c7ce4465b6279d49e6a55f14199d355c0a66d9519ee1d5f';
 const avatarPath='profiles/'+owner+'/avatar';
 if(op==='portrait'){
  const v=input.avatar;
  if(v==='')await bucket.delete(avatarPath);
  else{
   if(typeof v!=='string'||!/^data:image[/]jpeg;base64,[/]9j[/][A-Za-z0-9+/]+={0,2}$/.test(v))return error('头像格式错误');
   await bucket.put(avatarPath,v)
  }
  return json({ok:true})
 }
 if(op==='send7'){
 const key=input.key||crypto.randomUUID(),data=input.data;
 if(!/^[a-f0-9-]{36}$/.test(key)||!['room','ride'].includes(data?.kind)||!Array.isArray(data?.doc?.lines))return error('工程无效');
 const path='share7/'+key,old=input.key?await bucket.head(path):null;
 if(input.key&&(!old||data.kind!=='room'||old.customMetadata?.kind!=='room'||old.etag!==input.revision))return error('已有新版本，请备份后重新拉取',409);
 const saved=await bucket.put(path,JSON.stringify(data),{customMetadata:{owner:old?.customMetadata?.owner||owner,kind:data.kind},...(old?{onlyIf:{etagMatches:old.etag}}:{})});
 if(!saved)return error('协作版本冲突，请重新拉取',409);
 return json({key,revision:saved.etag})
 }
 if(op==='revoke7'){
 if(!/^[a-f0-9-]{36}$/.test(input.key))return error('链接无效');
 const path='share7/'+input.key;if((await bucket.head(path))?.customMetadata?.owner!==owner)return error('仅创建者可撤销',403);
 await bucket.delete(path);return json({ok:true})
 }
 if(['publish','gallery','discussion','heart','reply','removeWork','removeReply','saveWork','flagWork','follow46','feature46','source46','edit47'].includes(op))return gallery(op,input,sql,bucket,owner,vip,now);
 if(op==='mapKey')return json({key:(vip)?env.TIANDITU_KEY||'':''});
 if(op==='logout'){
  await sql('DELETE FROM sessions WHERE digest=?',digest).run();
  const reply=json({ok:true});
  if(req.headers.get('X-Metro-Session')?.startsWith('device.'))reply.headers.set('Set-Cookie',deviceHeader('',0));
  return reply
 }
 if(op==='list'){
  const rows=await sql('SELECT id,title,revision,bytes,updated,seq FROM projects WHERE owner=? ORDER BY updated DESC',owner).all();
  return json({name:user.display,vip,avatar:(await (await bucket.get(avatarPath))?.text())||'',linked:wxEnabled(env)&&!!await sql('SELECT owner FROM wechat_links WHERE owner=?',owner).first(),projects:rows.results})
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
 const winterTrack=winterAudio[url.pathname];
 if(winterTrack||url.pathname==='/music-43.mp3'&&soundtrack){
  const dataTrack=winterTrack||soundtrack;
  const size=dataTrack.length/4*3-(dataTrack.endsWith('==')?2:dataTrack.endsWith('=')?1:0);
  const range=/^bytes=([0-9]+)-([0-9]*)$/.exec(req.headers.get('Range')||'');
  const start=range?Number(range[1]):0,end=range&&range[2]?Math.min(size-1,Number(range[2])):size-1;
  if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  const headers={'Content-Type':winterTrack?'audio/ogg':'audio/mpeg','Cache-Control':'public, max-age=604800','Content-Length':String(end-start+1),'Accept-Ranges':'bytes'};
  if(range)headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
  const raw=atob(dataTrack.slice(Math.floor(start/3)*4,Math.ceil((end+1)/3)*4)),bytes=new Uint8Array(end-start+1);
  for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i+start%3);
  return new Response(req.method==='HEAD'?null:bytes,{status:range?206:200,headers})
 }

 if(/^[/]art[/][a-f0-9-]{36}$/.test(url.pathname)){
 const id=url.pathname.slice(5);
 const img=await env.DB.prepare('SELECT id FROM works WHERE id=?').bind(id).first()&&await env.BUCKET.get('gallery/'+id);
 return img?new Response(img.body,{headers:{'Content-Type':'image/jpeg','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}}):new Response(null,{status:404})
 }
 if(url.pathname.startsWith('/api/')){
  try{return await api(req,env,url)}catch{return error('云端服务暂时不可用，请保留本机草稿并重试',503)}
 }
 const key=url.pathname==='/'||url.pathname==='/wechat/callback'?'/index.html':url.pathname;
 if(!Object.hasOwn(assets,key))return new Response('Not found',{status:404});
 const type={js:'text/javascript',css:'text/css',html:'text/html',svg:'image/svg+xml'}[key.split('.').pop()]||'text/plain';
 return new Response(assets[key],{headers:{'Content-Type':type+'; charset=utf-8','Referrer-Policy':'no-referrer','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.tianditu.gov.cn https://tile.openstreetmap.org https://tile.openmaps.fr https://gibs.earthdata.nasa.gov https://s3.amazonaws.com; connect-src 'self' https://photon.komoot.io https://api.tianditu.gov.cn https://geocoding-api.open-meteo.com; object-src 'none'; base-uri 'none'; form-action 'self'"}})
}}

