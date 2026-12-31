'use strict';
let currentCloud=null,account=null,authToken='',cloudBusy=false;
try{authToken=sessionStorage.getItem('metro-session')||''}catch{}
const deviceKey='metro-device64';
function device64(){try{const id=localStorage.getItem(deviceKey)||'';return /^device\.[a-f0-9]{32}$/.test(id)?id:''}catch{return ''}}
authToken=authToken||device64();
let cloudContext={},autoTimer,cloudDirty=false,queue=Promise.resolve(),pending=0;
let cloudDue=0;
function planCloud(due=Date.now()+60000){
 clearTimeout(autoTimer);cloudContext.latest=null;
 if(!authToken||currentCloud&&currentCloud.name!==account&&account!=='已登录')return;
 cloudDirty=true;cloudDue=due;autoTimer=setTimeout(autoCloud,Math.max(0,due-Date.now()))
}
function autoCloud(){
 if(!cloudDirty||!authToken||pending&&cloudContext.latest)return;
 clearTimeout(autoTimer);
 if(Date.now()<cloudDue){autoTimer=setTimeout(autoCloud,cloudDue-Date.now());return}
 if(modal.open||drag||cloudBusy){autoTimer=setTimeout(autoCloud,1500);return}
 quickSave(true)
}
window.addEventListener('online',()=>{if(cloudDirty)autoCloud()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&cloudDirty&&!pending)autoCloud()});
function linkCloud(link){cloudContext.link=currentCloud=link;cloudDirty=false;clearTimeout(autoTimer);persist()}
function quickSave(auto=false){
 clearTimeout(autoTimer);
 if(!authToken){persist();show('已请求本机保存 · 登录后可同步云端');return}
 const ctx=cloudContext,token=authToken,doc=clone(D);
 cloudDirty=true;pending++;saved(false,'同步中');
 queue=queue.then(async()=>{
  if(token!==authToken)return;
  if(account==='已登录'){const info=await cloudRequest('list');rememberCloud(token,info.name)}
  const old=ctx.link;
  if(old&&old.name!==account)throw Error('此草稿来自其他账号，请另存为新工程');
  const data=await cloudRequest('save',{doc,id:old?.id,revision:old?.revision});
  ctx.link={...data,name:account};
  if(ctx===cloudContext){
   currentCloud=ctx.link;
   if(ctx.latest===serial){cloudDirty=false;clearTimeout(autoTimer)}
   persist();if(!auto)show('已同步云端 · '+slot(data,data.vip)+' · '+dateTime(data.updated))
  }
 }).catch(e=>{if(ctx===cloudContext){cloudDirty=true;persist();show('云端未同步 · '+(e instanceof TypeError?'网络连接失败，请重试':e.message),5000)}}).finally(()=>{pending--});
 const serial=ctx.latest=Symbol()
}
function dateTime(t){return new Date(t).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})}
function slot(v,vip){return vip?'版本 '+v.seq:'槽位 '+((v.seq-1)%3+1)}
let portrait='',premium=false;
const crownMark='<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M2 6l6 4 4-8 4 8 6-4-3 12H5zm3 14h14v2H5z"/></svg>';
function face(name){return '<i class="face">'+(portrait?'<img alt="" src="'+esc(portrait)+'">':esc(Array.from(name||'轨')[0].toUpperCase()))+'</i>'}
function profileHeader(name,vip,count){
 return '<div id="cloudTop" class="'+(vip?'gold':'')+'"><button id="pickFace" title="上传头像" aria-label="上传头像">'+face(name)+'</button><input hidden id="faceFile" type="file" accept="image/png,image/jpeg,image/webp"><div style="min-width:0;flex:1"><strong>'+esc(name)+'</strong>'+(vip?'<b class="vip">'+crownMark+' VIP</b>':'')+'<div><button id="editFace">更换头像</button>'+(portrait?'<button id="clearFace">恢复默认</button>':'')+'</div></div><button id="logout">退出登录</button></div><button id="mailBtn" hidden class="link">绑定邮箱</button><div class="row myCloud">我的云端工程<span class="space"></span><small>'+count+(vip?' 个 · 工程与版本不限量':' / 10 个')+'</small></div>'
}
function faceEvents(){
 const file=$('#faceFile');
 $('#editFace').onclick=$('#pickFace').onclick=()=>file.click();
 async function update(avatar){await cloudRequest('portrait',{avatar});await cloudList();show('头像已更新')}
 if($('#clearFace'))$('#clearFace').onclick=()=>cloudRun(()=>update(''));
 file.onchange=()=>{const f=file.files[0];if(!f)return;file.value='';cloudRun(async()=>{
 if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>12*1024*1024)throw Error('请选择 12 MB 以内的 JPG、PNG 或 WebP 图片');
 const im=await createImageBitmap(f),s=Math.min(im.width,im.height),cv=document.createElement('canvas');cv.width=cv.height=256;
 const ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,256,256);ctx.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,256,256);im.close();
 await update(cv.toDataURL('image/jpeg',.84))
 })}
}
const cloudBtn=$('#cloudBtn');
function rememberCloud(token,name){
 const previous=authToken,changedToken=authToken!==token;authToken=token;account=name;if(changedToken)refreshMapKey();
 try{if(token&&!token.startsWith('device.'))sessionStorage.setItem('metro-session',token);else sessionStorage.removeItem('metro-session')}catch{}
 if(changedToken){
 try{if(token.startsWith('device.'))localStorage.setItem(deviceKey,token);else if(previous&&previous===device64())localStorage.removeItem(deviceKey)}catch{}
 }
 if(!token){portrait='';premium=false}
 cloudBtn.classList.toggle('gold',premium);
 cloudBtn.setAttribute('aria-label',name?'个人主页':'登录 / 注册');
 cloudBtn.innerHTML=name?face(name)+(premium?crownMark:''):icon('CloudCheck',18)+'<span>登录 / 注册</span>';
 cloudBtn.title=name?name+' · 个人主页 (Ctrl Shift S)':'登录 / 注册'
}
async function cloudRequest(op,data={}){
 const sent=authToken;
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),30000);
 let r;try{r=await fetch('/api/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-Metro-Session':authToken},body:JSON.stringify(data),credentials:'same-origin',signal:ctrl.signal})}finally{clearTimeout(timer)}
 if(sent!==authToken&&!['features','login','register'].includes(op))throw Error('登录状态已变化，请重试');
 if(r.status===401&&op!=='login'&&sent){rememberCloud('',null);hideUser()}
 if(!r.headers.get('content-type')?.includes('application/json'))throw Error('暂时无法连接云端，请稍后再试');
 const result=await r.json();if(!r.ok)throw Error(result.error||'云端请求失败');return result
}
function cloudError(msg){const n=$('#cloudError');if(n)n.textContent=msg;else show(msg,4600)}
async function cloudRun(fn){
 if(cloudBusy)return;cloudBusy=true;cloudError('');
 const buttons=Array.from(modal.querySelectorAll('button:not(:disabled)'));
 buttons.forEach(b=>b.disabled=true);modal.classList.add('working');
 try{await fn()}catch(e){cloudError(e.name==='TimeoutError'||e instanceof TypeError?'连接失败，请检查网络后重试':e.message)}
 finally{buttons.forEach(b=>b.disabled=false);cloudBusy=false;modal.classList.remove('working')}
}
modal.addEventListener('cancel',e=>{if(cloudBusy)e.preventDefault()});
async function allowDevice64(){
 if(!$('#keep64')?.checked)return false;
 try{
 localStorage.setItem('metro-test64','1');localStorage.removeItem('metro-test64');
 await cloudRequest('deviceProbe');
 if((await cloudRequest('deviceCheck')).ok)return true
 }catch{}
 show('此浏览器无法保持登录，本次仅在当前标签页登录。',6000);return false
}
function authForm(register=false){
 const label=register?'注册并登录':'登录';
 dialog('轨绘账号','<div class="buttons" id="authTabs"><button id="loginTab" class="'+(register?'':'on')+'">登录</button><button id="registerTab" class="'+(register?'on':'')+'">注册</button></div><form id="authForm">'+
 '<label class="field">用户名<input name="username" required minlength="2" maxlength="24" autocomplete="username" placeholder="2–24 个字符，支持中文"></label>'+
 '<label class="field">密码<input type="password" name="password" required minlength="10" maxlength="128" autocomplete="'+(register?'new-password':'current-password')+'"></label>'+
 (register?'<p class="hint">10–128 位，同时包含大写字母、小写字母、数字和特殊字符。无需邮箱，请妥善保管密码，未绑定邮箱无法自助找回。</p>':'')+
 '<label class="remember64"><input type="checkbox" id="keep64" checked>在此设备保持登录 30 天</label><div id="cloudError" role="alert"></div><button class="primary full">'+label+'</button></form><button id="mailBtn" hidden class="link">忘记密码？</button>'+hint('登录后编辑会自动同步。普通账号可存 10 个工程，每个保留最近 3 次保存。游客仍可使用本机草稿。'));
 if(!register){mailButton(false);wxButton(false)}
 $('#loginTab').onclick=()=>authForm(false);$('#registerTab').onclick=()=>authForm(true);
 const form=$('#authForm');if(!matchMedia('(pointer: coarse)').matches)form.username.focus();
 form.onsubmit=e=>{e.preventDefault();cloudRun(async()=>{
 const data=await cloudRequest(register?'register':'login',{name:form.username.value,password:form.password.value,remember:await allowDevice64()});
 rememberCloud(data.token,data.name);
 try{await cloudList()}catch(err){if(!authToken&&data.token.startsWith('device.')){$('#keep64').checked=false;throw Error('未能保存登录状态，请允许本站使用 Cookie，或取消保持登录后重试。')}throw err}
 })}
}
async function cloudList(filesOnly=false){
 await queue;const {name,projects,vip,linked,avatar}=await cloudRequest('list');portrait=avatar;premium=vip;rememberCloud(authToken,name);
 const link=currentCloud?.name===name&&projects.find(q=>q.id===currentCloud.id);
 const entry=link&&link.revision===currentCloud.revision?link:null;
 const full=!vip&&projects.length>=10;
 const rows=projects.map((p,i)=>'<div class="cloudRow"><div><b>'+esc(p.title)+'</b><small>'+dateTime(p.updated)+' · '+slot(p,vip)+' · '+Math.ceil(p.bytes/1024)+' KB</small></div><button class="link" data-history="'+i+'">历史</button><button data-open="'+i+'" class="link">打开</button><button data-remove="'+i+'" class="danger" title="删除云端工程">'+icon('Trash2',16)+'</button></div>').join('');
 dialog(filesOnly===true?'云端工程':'个人主页',(filesOnly===true?'':profileHeader(name,vip,projects.length))+
 '<div class="cloudSave"><label class="field">当前工程名称<input id="cloudTitle" maxlength="80" value="'+esc(D.title)+'"></label><div class="buttons">'+
 (entry?'<button id="overwrite" class="primary">更新此工程</button>':'')+
 '<button id="newCloud" class="'+(entry?'':'primary')+'" '+(full?'disabled':'')+'>'+(entry||link?'另存为新工程':'保存到云端')+'</button></div><small>'+
 (full?'名额已满。可更新已打开的工程或删除不再需要的工程。':link&&!entry?'云端已有更新，请重新打开或另存为新工程。':'编辑停顿 60 秒后自动同步，Ctrl S 立即保存。每次最多 16 MiB。'+(vip?'保留全部版本。':'最近 3 次保存循环覆盖。')+'')+'</small></div>'+
 '<div id="cloudError" role="alert"></div><div id="cloudRows">'+(rows||hint('还没有云端工程。保存后可在其他设备登录并打开。'))+'</div>');
 if(!filesOnly)$('#newCloud').closest('.cloudSave').before(nav46(true,vip,true));$('#newCloud').onclick=()=>save(null);
 if(entry)$('#overwrite').onclick=()=>save(entry);
 function save(old){
 const title=$('#cloudTitle').value.trim();if(!title)return cloudError('请填写工程名称');
 cloudRun(async()=>{
 const doc={...D,title};const saved=await cloudRequest('save',{doc,id:old?.id,revision:old?.revision});
 D.title=title;linkCloud({...saved,name});chrome();modal.close();show('已保存到云端 · '+title)
 })
 }
 function openProject(p,v){
 confirmAction(v?'恢复历史版本':'打开云端工程','将用「'+p.title+'」'+(v?dateTime(v.updated)+' 的版本':'')+'替换当前草稿。'+(v?'保存后会生成新版本。':'打开后可撤销。'),'打开',()=>cloudRun(async()=>{
 const data=await cloudRequest('open',{id:p.id,version:v?.revision}),next=loadDoc(data.doc);
 switchDoc(next);linkCloud({name,id:p.id,revision:data.revision,seq:p.seq,vip});show(v?'已载入历史版本 · Ctrl S 保存为新版本':'已打开云端工程')
 }))
 }
 for(const b of modal.querySelectorAll('[data-open]'))b.onclick=()=>openProject(projects[b.dataset.open]);
 for(const b of modal.querySelectorAll('[data-history]'))b.onclick=()=>cloudRun(async()=>{
  const p=projects[b.dataset.history];
  dialog('版本记录','<b>'+esc(p.title)+'</b>'+hint(vip?'VIP · 保留全部版本':'按保存时间倒序，第四次保存会替换最早的版本。')+'<div id="cloudError"></div><div id="cloudRows"></div><button class="link" id="backList">返回工程</button><button class="link" id="moreVersions" hidden>加载更早版本</button>');
  $('#backList').onclick=()=>cloudRun(cloudList);
  let before;
  async function page(){
   const {versions,more}=await cloudRequest('history',{id:p.id,before});
   for(const v of versions){
    before=v.seq;
    const row=document.createElement('div');row.className='cloudRow';
    row.innerHTML='<div><b>'+slot(v,vip)+(v.revision===p.revision?' · 最新':'')+'</b><small>'+dateTime(v.updated)+' · '+Math.ceil(v.bytes/1024)+' KB</small></div><button class="link">打开</button>';
    row.querySelector('button').onclick=()=>openProject(p,v);$('#cloudRows').append(row)
   }
   $('#moreVersions').hidden=!more
  }
  $('#moreVersions').onclick=()=>cloudRun(page);await page()
 });
 for(const button of modal.querySelectorAll('[data-remove]'))button.onclick=()=>{
 const p=projects[button.dataset.remove];
 confirmAction('删除云端工程','永久删除「'+p.title+'」的所有云端版本？本机草稿不受影响。','删除',()=>cloudRun(async()=>{
 await cloudRequest('delete',{id:p.id,revision:p.revision});
 if(currentCloud?.id===p.id){linkCloud(null)}await cloudList()
 }))
 };
 if(filesOnly===true)return;faceEvents();mailButton(true);wxButton(true,linked);
 $('#logout').onclick=signOut;
}
function signOut(){
 dialog('退出登录',hint('未保存到云端的修改只在本机。共用设备建议勾选清除本机草稿。')+'<label class="row"><input type="checkbox" id="wipe" checked> 同时清除本机草稿和撤销记录</label><div id="cloudError" role="alert"></div>'+foot('退出登录'));
 $('#accept').onclick=()=>cloudRun(async()=>{
 const wipe=$('#wipe').checked;await cloudRequest('logout');clearTimeout(autoTimer);cloudDirty=false;rememberCloud('',null);modal.close();
 if(wipe){switchDoc(blank());undo=[];redo=[];historyButtons()}show('已退出登录')
 })
 }
function cloudHome(){
 if(!authToken)return authForm();
 dialog('个人主页','<div id="cloudError"></div>'+hint('正在加载工程列表…'));
 cloudRun(async()=>{try{await cloudList()}catch(e){if(!authToken)authForm();throw e}})
}
cloudBtn.onclick=cloudHome;
rememberCloud(authToken,authToken?'已登录':null);

async function mailButton(bind){
 const btn=$('#mailBtn');if(!btn)return;
 try{if(!(await cloudRequest('features')).email)return}catch{return}
 btn.hidden=false;btn.onclick=()=>mailForm(bind)
}
function mailForm(bind){
 const label=bind?'绑定或更换邮箱':'找回密码';
 dialog(label,'<form id="mailForm">'+(bind?'':'<label class="field">用户名<input required name="username" autocomplete="username"></label>')+
 '<label class="field">邮箱<input type="email" required name="email" autocomplete="email"></label>'+
 '<label class="field" id="passField">'+(bind?'当前密码':'新密码')+'<input required type="password" name="password" autocomplete="'+(bind?'current-password':'new-password')+'"></label>'+
 '<label class="field" id="codeField">邮件验证码<input name="code" autocomplete="one-time-code"></label><p class="hint" id="mailHint">仅用于验证和找回账号。邮件由 Resend 发送。</p><div id="cloudError" role="alert"></div><button class="primary full">发送验证码</button></form>');
 const f=$('#mailForm'),pass=$('#passField'),code=$('#codeField');
 let finish=false;
 function refresh(){
  pass.style.display=bind!==finish?'':'none';f.password.disabled=bind===finish;
  code.style.display=finish?'':'none';f.code.required=finish
 }
 refresh();
 f.onsubmit=e=>{e.preventDefault();cloudRun(async()=>{
  await cloudRequest((bind?'bind':'reset')+(finish?'Confirm':'Send'),{name:f.username?.value,email:f.email.value,password:f.password.value,code:f.code.value});
  if(finish){modal.close();show(bind?'邮箱已验证并绑定':'重置成功，请重新登录');if(!bind)authForm();return}
  finish=true;f.password.value='';f.email.readOnly=true;if(!bind)f.username.readOnly=true;refresh();
  $('#mailHint').textContent=bind?'请在 10 分钟内粘贴邮件验证码。':'如账号与邮箱匹配，将收到有效期 10 分钟的验证码。新密码需 10–128 位并包含大小写字母、数字和特殊字符。';
  f.querySelector('button').textContent=bind?'确认绑定':'重置密码'
 })}
}


async function wxButton(bind,linked=false){
 const host=bind?$('#cloudTop'):$('#authForm');if(!host)return;
 try{if(!(await cloudRequest('features')).wechat)return}catch{return}
 const b=document.createElement('button');b.className='full outline';b.style.cssText='margin:10px 0;color:#087e48;min-height:40px';
 b.textContent=bind?(linked?'解除微信绑定':'绑定微信'):'微信扫码登录';
 host.after(b);
 const start=password=>cloudRun(async()=>{
  const data=await cloudRequest(linked?'wxUnlink':'wxStart',{bind,password});
  if(linked){await cloudList();show('已解绑，其他设备已退出');return}
  sessionStorage.setItem('wx-flow',JSON.stringify({state:data.state,proof:data.proof,remember:!bind&&await allowDevice64()}));
  location.assign(data.url)
 });
 b.onclick=()=>{
  if(!bind)return start();
  dialog(b.textContent,hint(linked?'解绑后其他设备会退出，请保管好账号密码。':'将前往微信扫码授权，一个微信只能绑定一个轨绘账号。')+'<label class="field">当前密码<input type="password" autocomplete="current-password" id="wxPassword"></label><div id="cloudError"></div>'+foot(linked?'确认解绑':'前往扫码'));
  $('#accept').onclick=()=>start($('#wxPassword').value)
 }
}
async function wxReturn(){
 if(location.pathname!=='/wechat/callback')return;
 const params=new URLSearchParams(location.search);window.history.replaceState(null,'','/');
 try{
  const flow=JSON.parse(sessionStorage.getItem('wx-flow')||'null');
  if(!flow||flow.state!==params.get('state'))throw Error('授权窗口不匹配，请在原浏览器重新扫码');
  sessionStorage.removeItem('wx-flow');
  if(!params.get('code'))throw Error('已取消微信授权');
  const data=await cloudRequest('wxFinish',{...flow,code:params.get('code')});
  if(data.token)rememberCloud(data.token,data.name);
  await cloudList();show(data.bound?'微信绑定成功':'微信登录成功')
 }catch(e){dialog('微信授权',hint(esc(e.message))+btn('close','返回','','primary full'))}
}
window.addEventListener('load',wxReturn);

if(authToken){const initialSession=authToken;cloudRequest('list').then(info=>{if(authToken===initialSession){portrait=info.avatar;premium=info.vip;rememberCloud(authToken,info.name)}}).catch(()=>{})}

const userWrap=document.createElement('div');
userWrap.id='userWrap';cloudBtn.before(userWrap);userWrap.append(cloudBtn);
userWrap.insertAdjacentHTML('beforeend','<div id="userMenu" hidden><button id="myAccount">个人主页</button><button id="myFiles">云端工程</button><button id="fav47">我的收藏</button><button id="myWorks">我的作品</button><button id="upgrade">充值会员</button><button id="signOut">退出登录</button></div>');
const userMenu=$('#userMenu');
let menuDelay,pinned64=false,lastPointer64='';
cloudBtn.setAttribute('aria-controls','userMenu');
cloudBtn.setAttribute('aria-expanded','false');
function hideUser(){clearTimeout(menuDelay);pinned64=false;userMenu.hidden=true;cloudBtn.setAttribute('aria-expanded','false')}
function openUser64(pin){
 clearTimeout(menuDelay);pinned64=pin;userMenu.hidden=false;cloudBtn.setAttribute('aria-expanded','true');
 const rect=cloudBtn.getBoundingClientRect();
 userMenu.style.setProperty('--menuLeft',Math.max(8,Math.min(innerWidth-userMenu.offsetWidth-8,rect.right-userMenu.offsetWidth))+'px');
 userMenu.style.setProperty('--menuTop',(rect.bottom+6)+'px')
}
cloudBtn.onpointerdown=e=>{lastPointer64=e.pointerType;clearTimeout(menuDelay)};
userWrap.onpointerenter=e=>{clearTimeout(menuDelay);if(authToken&&!pinned64&&e.pointerType==='mouse'&&matchMedia('(hover:hover)').matches)openUser64(false)};
userWrap.onpointerleave=e=>{if(e.pointerType==='mouse'&&!pinned64)menuDelay=setTimeout(hideUser,200)};
userMenu.onclick=hideUser;
cloudBtn.onclick=e=>{
 const pointer=e.pointerType||lastPointer64;lastPointer64='';
 if(authToken&&(pointer==='touch'||pointer==='pen'||matchMedia('(hover:none)').matches||!e.detail)){
 if(pinned64)hideUser();else openUser64(true)
 }else{hideUser();cloudHome()}
};
window.addEventListener('resize',()=>{if(!userMenu.hidden)openUser64(pinned64)});
window.addEventListener('storage',e=>{
 if((e.key===deviceKey||e.key===null)&&authToken.startsWith('device.')&&authToken!==device64()){
 clearTimeout(autoTimer);hideUser();rememberCloud('',null);if(modal.open&&modal.querySelector('#cloudTop,#cloudRows'))modal.close();show('其他页面已更改登录状态，请刷新后继续')
 }
});
document.addEventListener('pointerdown',e=>{if(!userWrap.contains(e.target))hideUser()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideUser()});
$('#myAccount').onclick=cloudHome;
$('#myFiles').onclick=()=>{if(cloudBusy)return;dialog('云端工程','<div id="cloudError"></div>'+hint('正在加载工程列表…'));cloudRun(async()=>{try{await cloudList(true)}catch(e){if(!authToken)authForm();throw e}})};
$('#fav47').onclick=()=>browse46('收藏');$('#myWorks').onclick=()=>square(true);
$('#upgrade').onclick=()=>dialog('充值会员','<div class="memberCard">'+crownMark+' 轨绘 VIP</div>'+hint('暂未开放充值'));
$('#signOut').onclick=signOut;
$('#plaza').onclick=()=>browse46('最新');
function square(mine=false,offset=0){
 dialog('作品广场','<div id="cloudError"></div>'+hint('正在加载作品…'));
 cloudRun(()=>feed(mine,offset))
}
async function feed(mine=false,offset=0){
 const {items,more,admin}=await cloudRequest('gallery',{mine,offset,mode:mine?'':mode46,author:author46});admin46=admin;
 const saved47=!mine&&mode46==='收藏';dialog(mine?'我的作品':saved47?'我的收藏夹':'作品广场','<div class="row"><button id="allWorks" class="'+(!mine&&mode46==='最新'?'on':'')+'">最新作品</button><button id="mineOnly" class="'+(mine?'on':'')+'">我的作品</button><span class="space"></span><button id="publish" class="primary">发布作品</button></div><div id="cloudError"></div><div id="board">'+items.map((w,i)=>'<div class="card47"><button style="width:100%" data-work="'+i+'"><img loading="lazy" src="/art/'+encodeURIComponent(w.id)+'"><b>'+esc(w.title)+'</b><small>'+esc(w.author)+' · '+tags46(w)+' ♡ '+w.hearts+' · '+w.comments+' 条评论</small></button>'+(mine?'<div class="nav46"><button data-edit47="'+i+'">编辑作品</button><button data-view47="'+i+'">查看评论</button></div>':saved47?'<button class="link" data-unsave47="'+i+'">取消收藏</button>':'')+'</div>').join('')+'</div>'+(!items.length?hint(saved47?'这里仅自己可见。在作品详情点击「收藏」即可添加。':mine?'你还没有发布作品。':'还没有作品，欢迎分享你的第一张线路图。'):'')+'<div class="row">'+(offset?'<button id="newer">上一页</button>':'')+(more?'<button id="older">下一页</button>':'')+'</div>');
 $('#allWorks').onclick=()=>browse46('最新');
 $('#allWorks').parentElement.after(nav46(mine,admin));$('#mineOnly').onclick=()=>authToken?square(true):authForm();
 if($('#older'))$('#older').onclick=()=>square(mine,offset+12);
 if($('#newer'))$('#newer').onclick=()=>square(mine,offset-12);
 $('#publish').onclick=()=>authToken?cloudRun(composeWork):authForm();
 for(const b of modal.querySelectorAll('[data-edit47]'))b.onclick=()=>editWork47(items[b.dataset.edit47],true,offset);
 for(const b of modal.querySelectorAll('[data-view47]'))b.onclick=()=>cloudRun(()=>discussion(items[b.dataset.view47],mine,offset));
 for(const b of modal.querySelectorAll('[data-unsave47]'))b.onclick=()=>cloudRun(async()=>{await cloudRequest('saveWork',{id:items[b.dataset.unsave47].id,on:false});await feed(false,items.length===1?Math.max(0,offset-12):offset)});
 for(const b of modal.querySelectorAll('[data-work]'))b.onclick=()=>mine?editWork47(items[b.dataset.work],true,offset):cloudRun(()=>discussion(items[b.dataset.work],mine,offset))
}
async function composeWork(work=null){
 if(D.geo)throw Error('请先切换至示意图，确认画面后再发布。');
 if(!D.lines.some(l=>l.p.length>1))throw Error('请先绘制一条线路');
 const r=mapBounds(),w=r.w+60,h=r.h+60,k=Math.min(3,2400/Math.max(w,h)),cv=document.createElement('canvas');
 cv.width=Math.max(1,Math.round(w*k));cv.height=Math.max(1,Math.round(h*k));
 const src='<svg xmlns="http://www.w3.org/2000/svg" width="'+cv.width+'" height="'+cv.height+'" viewBox="'+[r.x-30,r.y-30,w,h].join(' ')+'">'+artwork(true)+'</svg>';
 const pic=new Image();pic.src=URL.createObjectURL(new Blob([src],{type:'image/svg+xml'}));
 try{await pic.decode();const ctx=cv.getContext('2d');ctx.fillStyle=D.style.bg||'#fff';ctx.fillRect(0,0,cv.width,cv.height);ctx.drawImage(pic,0,0)}finally{URL.revokeObjectURL(pic.src)}
 const image=cv.toDataURL('image/jpeg',.9);
 const doc=clone(D);doc.photo=null;
 dialog(work?'用当前画布更新作品':'发布作品',field('城市','city46',work?.city||D.map?.place||'')+pick('工程权限','share46',work?.share||'',{'':'仅展示图片',download:'允许下载',remix:'允许下载与二次创作'})+'<img class="workPic" src="'+image+'"><label class="field">作品名<input id="workTitle" maxlength="60" value="'+esc(work?.title||D.title.slice(0,60))+'"></label><label class="field">设计说明<textarea maxlength="240" id="workNote">'+esc(work?.note||'')+'</textarea></label>'+hint('所有访客可查看这张图片、用户名和说明。请检查图中隐私信息。默认只分享图片。若开放工程，所有站点坐标及隐藏图层也会公开，不含图片底图。')+'<div id="cloudError"></div>'+foot(work?'确认替换已发布作品':'确认公开发布'));
 $('#accept').onclick=()=>cloudRun(async()=>{await cloudRequest('publish',{id:work?.id,title:$('#workTitle').value,note:$('#workNote').value,image,city:$('[data-field=city46]').value,share:$('[data-field=share46]').value,doc:$('[data-field=share46]').value?doc:{origin:doc.origin},tracks:doc.lines.length,stops:Object.keys(doc.stations).length});await feed(true)})
}
async function discussion(w,mine,offset){
 const id=w.id,{items,reports}=await cloudRequest('discussion',{id});
 dialog('作品详情','<button id="backWorks" class="link">返回广场</button><a href="/art/'+id+'" target="_blank" rel="noopener"><img class="workPic" src="/art/'+id+'"></a><h3>'+esc(w.title)+'</h3><small>'+esc(w.author)+' · '+dateTime(w.created)+'</small><p>'+esc(w.note)+'</p><div class="row"><button id="heart">'+(w.liked?'♥':'♡')+' '+w.hearts+'</button><span class="space"></span>'+(w.canDelete?'<button id="delWork" class="danger">删除作品</button>':'')+'</div><div id="cloudError"></div><div class="row"><input id="replyText" maxlength="300" placeholder="聊聊你的想法"><button id="replyNow" class="primary">评论</button></div>'+items.map((v,i)=>'<p class="reply"><b>'+esc(v.author)+'</b> <small>'+dateTime(v.created)+'</small>'+(v.canDelete?'<button class="link" data-removecomment="'+i+'">删除</button>':'')+'<br>'+esc(v.body)+'</p>').join(''));
 detail46(w,mine,offset,reports);$('#backWorks').onclick=()=>square(mine,offset);
 $('#heart').onclick=()=>authToken?cloudRun(async()=>{await cloudRequest('heart',{id,like:!w.liked});w.liked=!w.liked;w.hearts+=w.liked?1:-1;$('#heart').textContent=(w.liked?'♥ ':'♡ ')+w.hearts}):authForm();
 $('#replyNow').onclick=()=>authToken?cloudRun(async()=>{await cloudRequest('reply',{id,body:$('#replyText').value});await discussion(w,mine,offset)}):authForm();
 for(const b of modal.querySelectorAll('[data-removecomment]'))b.onclick=()=>cloudRun(async()=>{await cloudRequest('removeReply',{id,reply:items[b.dataset.removecomment].id});await discussion(w,mine,offset)});
 if($('#delWork'))$('#delWork').onclick=()=>confirmAction('删除作品','删除这张公开图片及全部评论？私人工程会保留。','删除',()=>cloudRun(async()=>{await cloudRequest('removeWork',{id});await feed(mine)}))
}

function editWork47(w,mine,offset){
 dialog('编辑作品','<img class="workPic" style="max-height:185px;object-fit:contain" src="/art/'+encodeURIComponent(w.id)+'">'+field('作品名称','title47',w.title)+field('城市','city47',w.city||'')+'<label class="field">设计说明<textarea id="note47" maxlength="240">'+esc(w.note)+'</textarea></label><div class="nav46">'+(w.share?'<button id="load47">打开已发布工程绘图</button>':'')+'<button id="replace47">用当前画布替换图片与工程</button></div>'+hint(w.share?'修改线路后，返回「我的作品」选择替换，保留原点赞和评论。':'仅发布过图片。若要改线路，请先打开本机或云端原工程，再用画布替换。')+'<div id="cloudError"></div>'+foot('保存作品信息'));
 const field47=k=>modal.querySelector('[data-field="'+k+'47"]');
 field47('title').maxLength=60;field47('city').maxLength=32;
 const info=()=>({id:w.id,title:field47('title').value,note:$('#note47').value,city:field47('city').value});
 $('#accept').onclick=()=>cloudRun(async()=>{await cloudRequest('edit47',info());await feed(mine,offset)});
 $('#replace47').onclick=()=>cloudRun(()=>composeWork({...w,...info()}));
 if($('#load47'))$('#load47').onclick=()=>cloudRun(async()=>{const d=loadDoc((await cloudRequest('source46',{id:w.id})).doc);confirmAction('打开作品','将替换当前画布，可撤销。编辑不会自动公开。','打开',()=>switchDoc(d))})
}
