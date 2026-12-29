'use strict';
let currentCloud=null,account=null,authToken='',cloudBusy=false;
try{authToken=sessionStorage.getItem('metro-session')||''}catch{}
const cloudBtn=$('#cloudBtn');
function rememberCloud(token,name){
 authToken=token;account=name;
 try{if(token)sessionStorage.setItem('metro-session',token);else sessionStorage.removeItem('metro-session')}catch{}
 cloudBtn.innerHTML=icon('CloudCheck',18)+'<span>'+(name?'云端工程':'登录 / 注册')+'</span>';
 cloudBtn.title=name?name+' · 云端工程 (Ctrl Shift S)':'登录 / 注册'
}
async function cloudRequest(op,data={}){
 const r=await fetch('/api/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-Metro-Session':authToken},body:JSON.stringify(data),signal:AbortSignal.timeout(30000)});
 if(r.status===401&&op!=='login')rememberCloud('',null);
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
function authForm(register=false){
 const label=register?'注册并登录':'登录';
 dialog('轨绘账号','<div class="buttons" id="authTabs"><button id="loginTab" class="'+(register?'':'on')+'">登录</button><button id="registerTab" class="'+(register?'on':'')+'">注册</button></div><form id="authForm">'+
 '<label class="field">用户名<input name="username" required minlength="2" maxlength="24" autocomplete="username" placeholder="2–24 个字符，支持中文"></label>'+
 '<label class="field">密码<input type="password" name="password" required minlength="10" maxlength="128" autocomplete="'+(register?'new-password':'current-password')+'"></label>'+
 (register?'<p class="hint">10–128 位，同时包含大写字母、小写字母、数字和特殊字符。无需邮箱，请妥善保管密码，目前无法自助找回。</p>':'')+
 '<div id="cloudError" role="alert"></div><button class="primary full">'+label+'</button></form>'+hint('登录后可手动保存 10 个云端工程。游客仍可使用本机草稿。'));
 $('#loginTab').onclick=()=>authForm(false);$('#registerTab').onclick=()=>authForm(true);
 const form=$('#authForm');form.username.focus();
 form.onsubmit=e=>{e.preventDefault();cloudRun(async()=>{
 const data=await cloudRequest(register?'register':'login',{name:form.username.value,password:form.password.value});
 rememberCloud(data.token,data.name);await cloudList()
 })}
}
async function cloudList(){
 const {name,projects}=await cloudRequest('list');rememberCloud(authToken,name);
 const link=currentCloud?.name===name&&projects.find(q=>q.id===currentCloud.id);
 const entry=link&&link.revision===currentCloud.revision?link:null;
 const full=projects.length>=10;
 const rows=projects.map((p,i)=>'<div class="cloudRow"><div><b>'+esc(p.title)+'</b><small>'+new Date(p.updated).toLocaleString('zh-CN',{hour12:false})+' · '+Math.ceil(p.bytes/1024)+' KB</small></div><button data-open="'+i+'" class="link">打开</button><button data-remove="'+i+'" class="danger" title="删除云端工程">'+icon('Trash2',16)+'</button></div>').join('');
 dialog('云端工程','<div id="cloudTop" class="row">'+icon('CloudCheck',18)+'<b>'+esc(name)+'</b><span class="space"></span>'+projects.length+' / 10<button id="logout" class="link">退出登录</button></div>'+
 '<div class="cloudSave"><label class="field">当前工程名称<input id="cloudTitle" maxlength="80" value="'+esc(D.title)+'"></label><div class="buttons">'+
 (entry?'<button id="overwrite" class="primary">更新此工程</button>':'')+
 '<button id="newCloud" class="'+(entry?'':'primary')+'" '+(full?'disabled':'')+'>'+(entry||link?'另存为新工程':'保存到云端')+'</button></div><small>'+
 (full?'名额已满。可更新已打开的工程或删除不再需要的工程。':link&&!entry?'云端已有更新，请重新打开或另存为新工程。':'每个工程最大 16 MiB。本机修改不会自动上传。')+'</small></div>'+
 '<div id="cloudError" role="alert"></div><div id="cloudRows">'+(rows||hint('还没有云端工程。保存后可在其他设备登录并打开。'))+'</div>');
 $('#newCloud').onclick=()=>save(null);
 if(entry)$('#overwrite').onclick=()=>save(entry);
 function save(old){
 const title=$('#cloudTitle').value.trim();if(!title)return cloudError('请填写工程名称');
 cloudRun(async()=>{
 const doc={...D,title};const saved=await cloudRequest('save',{doc,id:old?.id,revision:old?.revision});
 D.title=title;currentCloud={...saved,name};persist();chrome();modal.close();show('已保存到云端 · '+title)
 })
 }
 for(const button of modal.querySelectorAll('[data-open]'))button.onclick=()=>{
 const p=projects[button.dataset.open];
 confirmAction('打开云端工程','将用「'+p.title+'」替换当前本机草稿。打开后可撤销。','打开',()=>cloudRun(async()=>{
 const data=await cloudRequest('open',{id:p.id}),next=loadDoc(data.doc);
 switchDoc(next);currentCloud={name,id:data.id,revision:data.revision};persist();show('已打开云端工程')
 }))
 };
 for(const button of modal.querySelectorAll('[data-remove]'))button.onclick=()=>{
 const p=projects[button.dataset.remove];
 confirmAction('删除云端工程','永久删除「'+p.title+'」的云端副本？本机草稿不受影响。','删除',()=>cloudRun(async()=>{
 await cloudRequest('delete',{id:p.id,revision:p.revision});
 if(currentCloud?.id===p.id){currentCloud=null;persist()}await cloudList()
 }))
 };
 $('#logout').onclick=()=>{
 dialog('退出登录',hint('未保存到云端的修改只在本机。共用设备建议勾选清除本机草稿。')+'<label class="row"><input type="checkbox" id="wipe" checked> 同时清除本机草稿和撤销记录</label><div id="cloudError" role="alert"></div>'+foot('退出登录'));
 $('#accept').onclick=()=>cloudRun(async()=>{
 const wipe=$('#wipe').checked;await cloudRequest('logout');rememberCloud('',null);modal.close();
 if(wipe){switchDoc(blank());undo=[];redo=[];historyButtons()}show('已退出登录')
 })
 }
}
function cloudHome(){
 if(!authToken)return authForm();
 dialog('云端工程','<div id="cloudError"></div>'+hint('正在加载工程列表…'));
 cloudRun(async()=>{try{await cloudList()}catch(e){if(!authToken)authForm();throw e}})
}
cloudBtn.onclick=cloudHome;
rememberCloud(authToken,authToken?'已登录':null);
