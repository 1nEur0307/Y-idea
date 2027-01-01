'use strict';
function dialog(title,body){
 if(modal.open)modal.close();
 modal.innerHTML='<div class="row head"><h2>'+esc(title)+'</h2>'+ib('close','X','关闭')+'</div>'+body;
 modal.showModal()
}
function foot(text){return '<div class="row foot">'+btn('close','取消','','outline')+'<button id="accept" class="primary">'+text+'</button></div>'}
function choice(k,i,n,v){return '<button class="dialogChoice" data-choice="'+k+'">'+icon(i,23)+'<span><b>'+n+'</b><small>'+v+'</small></span></button>'}
function confirmAction(t,msg,label,fn){
 dialog(t,'<p>'+esc(msg)+'</p>'+foot(label));$('#accept').onclick=()=>{modal.close();fn()}
}
function textDialog(t,label,v,fn){
 dialog(t,field(label,'value',v)+foot('确定'));let i=modal.querySelector('input');
 i.focus();i.select();i.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('#accept').click()};
 $('#accept').onclick=()=>{if(i.value.trim()){modal.close();fn(i.value.trim())}else i.focus()}
}
function fresh(){
 dialog('新建画布',field('工程名称','title','未命名线路图')+choice('blank','Grid3X3','空白示意图','按 45° 走线，手动布站和标注。')+choice('map','Map','在线地图布站','选择城市和地图范围，按地理位置绘制。')+choice('sample','Route','案例工程','选择真实城市桂林或虚拟城市江州。')+hint('将替换本机草稿，可撤销。建议先导出工程备份。')+btn('json','保存当前工程','Download','link'));
 modal.querySelectorAll('[data-choice]').forEach(el=>el.onclick=()=>{
  const c=el.dataset.choice;if(c==='sample'){examples(false);return}const d=blank(modal.querySelector('input').value.trim()||'未命名线路图');
  if(c==='map')d.geo=true;modal.close();switchDoc(d);if(d.geo)mapOptions()
 })
}
function help(){
 dialog('绘图与快捷键','<div class="helpGrid">'+[
 ['双图切换','地理图中选择城市，拖框确定出图范围。切换示意图会生成折线布局。两图共用站名和站序，各自保留坐标。反推地理位置需校准。'],
 ['V 选择','拖动车站、站名或区间。双击区间增加控制点，方向键微调。Alt 暂停吸附。'],
 ['L 线路','单击布站，Alt 单击添加拐点，Shift 切换自由走线。点击首站闭环。回车或右键完成。'],
 ['S 车站','点击已有线段插入车站，站名和编号在属性里编辑。'],
 ['T 换乘','先点车站，再点另一站或线路。交叉不自动换乘。'],
 ['A 文字','在画布上单击放置文本。'],
 ['H 平移','按空格拖动或用鼠标中键平移，滚轮缩放。F 适应画布，Tab 切换专注模式。'],
 ['编辑','Delete 删除，Ctrl Z 撤销，Ctrl Shift Z 重做，Ctrl S 保存工程，Ctrl Shift S 管理云端版本。']
 ].map(([a,b])=>'<b>'+a+'</b><span>'+b+'</span>').join('')+'</div>')
}
function saveFile(data,ext){
 const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=D.title.replace(/[\\/:*?"<>|]/g,'_')+ext;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function json(){saveFile(new Blob([JSON.stringify(D)],{type:'application/json'}),'.metro.json');show('已生成可编辑工程文件')}
function filePicker(imageOnly=false){
 let input=$('#open');input.value='';input.accept=imageOnly?'.jpg,.jpeg,.png,.webp':'.json,.metro,.png,.jpg,.jpeg,.webp';input.click()
}
$('#open').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
  if(/\.(json|metro)$/i.test(f.name)){
   const d=loadDoc(await f.text());
   confirmAction('打开工程','用「'+d.title+'」替换当前草稿？可通过撤销恢复。','打开',()=>switchDoc(d));return
  }
  if(!/^image\/(png|jpeg|webp)$/.test(f.type))throw Error();
  const img=await createImageBitmap(f),cv=document.createElement('canvas'),k=Math.min(1,4096/Math.max(img.width,img.height));cv.width=img.width*k;cv.height=img.height*k;cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);img.close();
  const w=Math.min(W*.8,H*.8*cv.width/cv.height)/unit(),h=w*cv.height/cv.width;
  change(()=>{
   D.photo={src:cv.toDataURL('image/png'),x:round(center.x-w/2),y:round(center.y-h/2),w:round(w),h:round(h),opacity:65};D.layers.image={locked:false,hidden:false};setTool('select');choose('image','image')
  })
 }catch{show('文件无法读取，请选择轨绘工程或 PNG、JPG、WebP 图片')}
};
function exportDialog(){
 dialog('导出',choice('png','FileImage','PNG 高清图片',D.geo?'含可见在线底图，按框选范围或当前视野导出。':'白底高清图片，自动裁切至完整线网。')+(!D.geo?choice('transparent','FileImage','透明 PNG','适合海报叠图')+choice('jpg','FileImage','JPEG 图片','适合压缩分享'):'')+choice('svg','FileCode','SVG 矢量图','可无损放大，保留站名文字，不含在线瓦片。')+choice('json','FileJson','可编辑工程 · JSON','保存两种布局、线路、标注、图层和底图设置。')+pick('图片倍率','mult','2',{1:'1×',2:'2× 高清',4:'4× 印刷',3508:'长边 3508 px',4961:'长边 4961 px'}));
 modal.querySelectorAll('[data-choice]').forEach(el=>el.onclick=()=>{
  const type=el.dataset.choice,m=Number(modal.querySelector('select').value);modal.close();if(type==='json')json();else exportPic(type,m)
 })
}
async function exportPic(type,m){
 try{
  let r=mapBounds();r={x:r.x-30,y:r.y-30,w:r.w+60,h:r.h+60};
  const geo=D.geo&&type==='png';
  if(geo){
   if(mapState().frame)fit();
   await new Promise(res=>setTimeout(res,290));
   r=mapState().frame||{...point(0,0),w:W/unit(),h:H/unit()}
  }
  const scale=Math.min(m>10?m/Math.max(r.w,r.h):m*(geo?unit():1),7800/Math.max(r.w,r.h),Math.sqrt(32000000/(r.w*r.h)));
  const w=Math.max(1,Math.round(r.w*scale)),h=Math.max(1,Math.round(r.h*scale));
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="'+[r.x,r.y,r.w,r.h].join(' ')+'" preserveAspectRatio="none">'+(geo||type==='transparent'?'':'<rect x="'+r.x+'" y="'+r.y+'" width="'+r.w+'" height="'+r.h+'" fill="'+D.style.bg+'"/>')+artwork(true)+'</svg>';
  const blob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'});
  if(type==='svg'){saveFile(blob,'.svg');return}
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;const ctx=cv.getContext('2d');if(type!=='transparent'){ctx.fillStyle='white';ctx.fillRect(0,0,w,h)}
  if(geo){
   if(isCN(mapState().source))return show('天地图仅供在线参考，请导出 SVG 线网或切换街道底图',4500);const imgs=$('#tiles img'),s=screen(r),ratio=scale/unit();
   if(!imgs.length||!$('#mapStatus').hidden)throw Error('tiles');
   ctx.save();ctx.globalAlpha=mapState().opacity/100;ctx.filter=mapFilter410(mapState().source);
   await Promise.all(imgs.map(img=>img.decode()));
   for(let img of imgs)ctx.drawImage(img,(parseFloat(img.style.left)-s.x)*ratio,(parseFloat(img.style.top)-s.y)*ratio,parseFloat(img.style.width)*ratio,parseFloat(img.style.height)*ratio);
   if(mapState().source==='topo'){if(!await terrainReady)throw Error('tiles');for(const c of $('#terrain canvas'))if(c.width!==300)ctx.drawImage(c,(parseFloat(c.style.left)-s.x)*ratio,(parseFloat(c.style.top)-s.y)*ratio,parseFloat(c.style.width)*ratio,parseFloat(c.style.height)*ratio)}
   ctx.restore()
  }
  const img=new Image();img.src=URL.createObjectURL(blob);await img.decode();ctx.drawImage(img,0,0);URL.revokeObjectURL(img.src);
  if(geo){
   const fs=Math.max(10,Math.min(14*(m>10?3:m),w/28));ctx.font=fs+'px Arial';const s=mapText410(mapState().source)+(mapState().source==='topo'?' · Mapzen Terrain':''),width=ctx.measureText(s).width+fs;
   ctx.fillStyle='white';ctx.fillRect(w-width,h-fs*1.7,width,fs*1.7);ctx.fillStyle='#253247';ctx.fillText(s,w-width+fs/2,h-fs*.5)
  }
  cv.toBlob(b=>{if(b)saveFile(b,type==='jpg'?'.jpg':'.png');else show('图片过大，请调低倍率')},type==='jpg'?'image/jpeg':'image/png',.95)
 }catch{show(D.geo?'底图未加载完整，请稍后重试或导出 SVG 线网':'图片生成失败，请尝试 SVG',4500)}
}
function action(a,ds={}){
 const l=L(),o=object(),id=ds.id;
 if(a==='project'){$('#fileMenu').hidden=!$('#fileMenu').hidden;return}
 $('#fileMenu').hidden=true;
 switch(a){
 case 'home46':home46(false);break;case 'themes46':themes46();break;case 'near46':if(canEdit())nearby46(sel.id);break;case 'box45':boxing=false;setTool('marquee');break;
 case 'batch45':editBatch();break;
 case 'stats45':report45();break;
 case 'cut45':case 'branch45':case 'merge45':route45(a);break;
 case 'share':share();break;case 'tidy':tidy();break;case 'close':modal.close();break;
 case 'new':fresh();break;
 case 'sample':examples(false);break;
 case 'rename':textDialog('重命名','工程名称',D.title,v=>change(()=>D.title=v));break;
 case 'undo':history(true);break;
 case 'redo':history(false);break;
 case 'import':filePicker();break;
 case 'image':filePicker(true);break;
 case 'export':exportDialog();break;
 case 'save':quickSave();break; case 'json':json();break;
 case 'size':sizeControls();break;
 case 'geo':case 'diagram':boxing=false;swapMode(a==='geo');break;
 case 'box':setTool('select');boxing=!boxing;chrome();if(boxing)show('在地图上拖出矩形，确定绘制与导出范围');break;
 case 'clearBox':change(()=>mapState().frame=null);break;
 case 'mapSettings':mapOptions();break;
 case 'plus':scaleTo(zoom*1.25);break;
 case 'minus':scaleTo(zoom/1.25);break;
 case 'resetZoom':scaleTo(1);break;
 case 'whole':{const r=mapBounds(false);base=Math.min((W-140)/Math.max(100,r.w),Math.max(100,H-200)/Math.max(100,r.h));zoom=1;fitUnit=false;center={x:r.x+r.w/2,y:r.y+r.h/2-12/base};renderArt();closePanel();break}case 'fit':fit();break;
 case 'panel':document.body.classList.toggle('drawer');break;
 case 'focus':document.body.classList.toggle('focus');break;
 case 'help':help();break;
 case 'layers':case 'props':tab=a;sidebar(true);break;
 case 'style':choose('style','style');break;
 case 'finish':setTool('select');break;
 case 'inherit':inheritTrack();break;case 'detach':change(()=>{delete l.parentTrack;l.p=clone(l.p)});show('已解除线路同步');break;case 'addLine':newLine();break;
 case 'visible':case 'lock':{
  const v=L(id)||D.layers[id];if(!v)return;
  const k=a==='visible'?'hidden':'locked';change(()=>{v[k]=!v[k];sel=null;drawing=null;first=null;preview=null;if(v===l)tool='select'});break}
 case 'direction':if(canEdit()&&!D.layers.labels.locked)change(()=>[o.dx,o.dy,o.anchor]=dirs[ds.dir]);break;
 case 'paint':if(editable())change(()=>l.color=ds.color);break;
 case 'extend':case 'fromStart':extend(a==='fromStart');break;
 case 'reverse':case 'loop':if(editable())change(()=>{if(a==='loop')l.closed=!l.closed;else l.p.reverse();sel={kind:'line',id:l.id};drawing=null});break;
 case 'insertStop':case 'insertBend':if(sel?.kind==='seg')insert(l,sel.i,sel.at,a==='insertStop');break;
 case 'split':splitLine();break;
 case 'delete':removeSelected();break;
 case 'deleteLine':deleteLine();break;
 case 'convert':if(editable())change(()=>{const p=autoStop(o);l.p[sel.i]=p;choose('stop',p.s)});break;
 case 'repairHere':repairHere();break;case 'linkFrom':{let s=sel.id;setTool('transfer');first=s;overlay();chrome();break}
 case 'attach':attach(sel.id,L($('#joinTarget').value));break;
 case 'detach':if(editable(L(id)))change(()=>{L(id).p=L(id).p.map(v=>v.s===sel.id?{x:o.x,y:o.y,...(o.alt?{alt:{x:o.alt.x,y:o.alt.y}}:{})}:v);active=linesAt(sel.id)[0]?.id});break;
 case 'unlink':change(()=>D.links.splice(Number(ds.idx),1));break;
 case 'goStop':center={x:S(id).x,y:S(id).y};fitUnit=false;camera();choose('stop',id);break;
 case 'water':change(()=>{D.water=!D.water;D.layers.water.hidden=false});break;
 case 'photo':choose('image','image');break
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!e.target.closest('.menuRoot'))$('#fileMenu').hidden=true;
 if(b?.dataset.a){action(b.dataset.a,b.dataset);return}
 if(b?.dataset.tool){boxing=false;setTool(b.dataset.tool);return}
 const row=e.target.closest('[data-layer]');
 if(row&&!e.target.closest('[data-grip]')){
  let k=row.dataset.layer;setTool('select');choose(L(k)?'line':k,k)
 }
});
window.addEventListener('keydown',e=>{
 if(e.isComposing)return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(!modal.open&&!e.repeat&&!drag){if(e.target.matches('input,textarea'))e.target.blur();e.shiftKey?cloudHome():quickSave()}return}
 if(modal.open)return;
 const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;
 if(e.target.matches('input,select,textarea')){
  if(k==='enter'||k==='escape')e.target.blur();return
 }
 if(k==='escape'){
  $('#fileMenu').hidden=true;boxing=false;box=null;
  if(drag?.old)D=drag.old.D;drag=null;setTool('select');return
 }
 if(drag)return;
 if(ctrl){
  if(['z','y','s','o'].includes(k)){e.preventDefault();action(k==='s'?'save':k==='o'?'import':k==='z'&&!e.shiftKey?'undo':'redo')}return
 }
 if(k===' '){e.preventDefault();space=true;paper.setAttribute('class','pan');return}
 if(k==='enter'&&e.target.dataset.layer){e.target.click();return}
 if(k.startsWith('arrow')&&sel&&['stop','bend','text'].includes(sel.kind)&&canEdit()){
  e.preventDefault();let p=object();change(()=>{p[['arrowleft','arrowright'].includes(k)?'x':'y']+=(e.shiftKey?10:1)*(['arrowup','arrowleft'].includes(k)?-1:1)});return
 }
 const m=toolList.find(v=>v[3].toLowerCase()===k);
 if(m){boxing=false;setTool(m[0]);return}
 let a={enter:'finish',delete:'delete',backspace:'delete',f:'fit',tab:'focus','?':'help','+':'plus','=':'plus','-':'minus','0':'resetZoom'}[k];
 if(a){e.preventDefault();action(a)}
});
window.addEventListener('keyup',e=>{if(e.key===' '){space=false;chrome()}});
window.addEventListener('blur',()=>{space=false});
start();
function span(l,a,b){
 if(!l)return;
 let i=l.p.findIndex(p=>p.s===a),j=l.p.findIndex(p=>p.s===b);
 if(i<0||j<0||i===j)return;
 return {i:Math.min(i,j),n:Math.abs(i-j)-1,rev:i>j}
}
function syncPairs(){
 for(const p of D.pairs||[]){
 const l=L(p.src),m=L(p.dest),a=span(l,p.a,p.b),b=span(m,p.a,p.b);
 if(!a||!b||m.locked)continue;
 let mid=l.p.slice(a.i+1,a.i+a.n+1);
 if(mid.some(v=>v.s)||m.p.slice(b.i+1,b.i+b.n+1).some(v=>v.s))continue;
 if(a.rev!==b.rev)mid.reverse();
 m.p.splice(b.i+1,b.n,...mid)
 }
}
function share(){
 const a=sel.id,l=linesAt(a).find(v=>v===L())||linesAt(a)[0];
 const ends=l.p.filter(v=>v.s&&v.s!==a&&span(l,a,v.s)&&!l.p.slice(span(l,a,v.s).i+1,span(l,a,v.s).i+1+span(l,a,v.s).n).some(q=>q.s));
 const other=D.lines.filter(m=>m!==l&&!m.locked);
 if(!ends.length||!other.length)return show('需要相邻两站及另一条可编辑线路');
 dialog('共线区间 · '+l.name,pick('另一端车站','end','',Object.fromEntries(ends.map(v=>[v.s,S(v.s).name])))+pick('共线线路','line','',Object.fromEntries(other.map(m=>[m.id,m.name])))+'<label><input id="joint" type="checkbox" checked> 同步修改转折点</label>'+hint('目标线未经过这两站时会追加区间。同步时请从主线增删转折点，取消勾选后重新应用即可解除同步。')+foot('应用'));
 $('#accept').onclick=()=>{
 const b=modal.querySelector('select').value,m=L(modal.querySelectorAll('select')[1].value),joint=$('#joint').checked;
 modal.close();let t=span(m,a,b);
 if(t&&m.p.slice(t.i+1,t.i+1+t.n).some(v=>v.s))return show('目标区间有其他车站，请先调整站序');
 if(!t&&[a,b].some(id=>m.p.some(v=>v.s===id)&&m.p.at(-1)?.s!==id&&m.p[0]?.s!==id))return show('请先将区间端点设为目标线首末站');
 change(()=>{
 if(!t){
 const x=[a,b].find(id=>m.p.some(v=>v.s===id));
 if(!x)m.p.push({s:a},{s:b});else m.p[m.p[0].s===x?'unshift':'push']({s:x===a?b:a})
 }
 D.pairs=(D.pairs||[]).filter(p=>!([a,b].includes(p.a)&&[a,b].includes(p.b)&&[p.src,p.dest].includes(m.id)));
 D.pairs.push({a,b,src:l.id,dest:m.id});syncPairs();
 if(!joint){D.pairs.pop();m.p=clone(m.p)}
 });show('共线区间已设置')
 }
}

function arrangeNetwork(opt){
 opt={...opt,rules:opt.rules.filter(r=>r.enabled!==false)};
 const nodes=Object.values(D.stations),n=nodes.length,edges=[],tracks=[],seen=new Set();
 const N=nodes.map((p,i)=>({p,i,gx:(p.alt||p).x,gy:(p.alt||p).y,x:(p.alt||p).x,y:(p.alt||p).y})),by=new Map(N.map(v=>[v.p,v]));
 for(const l of D.lines){
 if(!l.other){l.other=l.p.map(v=>v.s?{s:v.s}:{x:v.alt?.x??v.x,y:v.alt?.y??v.y});l.otherRadius=l.radius}
 let ps=l.p.filter(v=>v.s).map(v=>by.get(pt(v)));tracks.push(ps);
 ps.forEach((a,i)=>{if(i===ps.length-1&&!l.closed)return;let b=ps[(i+1)%ps.length],k=[a.i,b.i].sort().join();if(a===b||seen.has(k))return;seen.add(k);edges.push([a,b])})
 }
 if(opt.base!=="current"){for(const axis of ['x','y']){
 const sorted=[...N].sort((a,b)=>a[axis]-b[axis]);
 const size=Math.sqrt(n)*1.7;
 const values=sorted.map(v=>v[axis]);
 for(let i=0;i<n;i++){
 let v=sorted[i];v[axis]=v[axis+'0']=size*((i+values.indexOf(values[i]))*.5/n*.16+(values.indexOf(values[i])+values.lastIndexOf(values[i]))*.42/n);
 }
 }
 const d=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)||.001;
 for(let step=0;step<320;step++){
 const t=step/320;
 for(const a of N){a.u=(a.x0-a.x)*.048;a.v=(a.y0-a.y)*.048}
 for(const [a,b] of edges){
 const x=b.x-a.x,y=b.y-a.y,r=d(a,b);
 const angle=Math.round(Math.atan2(b.gy-a.gy,b.gx-a.gx)*4/Math.PI)*Math.PI/4;
 const q=.05+t*t*.46;
 const u=(x/r*(r-1.23))*.24+(x-r*Math.cos(angle))*q,v=(y/r*(r-1.23))*.24+(y-r*Math.sin(angle))*q;
 a.u+=u;a.v+=v;b.u-=u;b.v-=v
 }
 for(const ps of tracks)for(let j=1;j<ps.length-1;j++){
 const a=ps[j-1],b=ps[j],c=ps[j+1],k=.62*(1-t*.45);
 const X=c.x-a.x,Y=c.y-a.y,B=(X*(b.y-a.y)-Y*(b.x-a.x))/(X*X+Y*Y||1);b.u+=k*Y*B;b.v-=k*X*B
 }
 for(let i=0;i<n;i++)for(let j=0;j<i;j++){
 const a=N[i],b=N[j],r=d(a,b);if(r>1.58)continue;
 const force=(1.58-r)*.07+Math.max(0,1.02-r)*.72;
 const u=(b.x-a.x)/r*force,v=(b.y-a.y)/r*force;
 a.u-=u;a.v-=v;b.u+=u;b.v+=v
 }
 for(const [a,b] of edges){
 const x=b.x-a.x,y=b.y-a.y,r=x*x+y*y||1;
 for(const c of N){
 if(c===a||c===b)continue;
 const f=((c.x-a.x)*x+(c.y-a.y)*y)/r;if(f<=0||f>=1)continue;
 let u=c.x-a.x-x*f,v=c.y-a.y-y*f,h=Math.hypot(u,v);if(h>=.73)continue;
 let k=(.73-h)*.5/(h||1);u*=k;v*=k;c.u+=u;c.v+=v;a.u-=u*(1-f);a.v-=v*(1-f);b.u-=u*f;b.v-=v*f
 }}
 for(const a of N){a.x+=a.u*.19;a.y+=a.v*.19}
 }
 const placed=[];
 for(const a of N){
 let best=Infinity;
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
 const x=Math.round(a.x*2)+i,y=Math.round(a.y*2)+j;
 let cost=(x-a.x*2)**2+(y-a.y*2)**2;
 for(const q of placed)cost+=Math.max(0,4-(x-q.X)**2-(y-q.Y)**2)*4;
 for(const [s,t] of edges){const b=s===a?t:t===a?s:null;if(b?.X==null)continue;
 const dx=Math.abs(b.X-x),dy=Math.abs(b.Y-y);if(dx&&dy&&dx!==dy)cost+=1.1}
 if(cost<best){best=cost;a.X=x;a.Y=y}
 }
 placed.push(a);a.p.x=a.X*43;a.p.y=a.Y*43
 }
 for(let pass=0;pass<5;pass++)for(const a of N){
 let best=Infinity,pos=a.p;
 const adj=edges.filter(e=>e.includes(a)).map(e=>(e[0]===a?e[1]:e[0]).p);
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
 const p={x:a.p.x+i*43,y:a.p.y+j*43};
 if(nodes.some(q=>q!==a.p&&dist(p,q)<80))continue;
 let score=((p.x/43-a.x*2)**2+(p.y/43-a.y*2)**2)*.28;
 for(const b of adj){
 const x=p.x-b.x,y=p.y-b.y;
 if(x&&y&&Math.abs(x)!==Math.abs(y))score+=2.9;
 if(x&&y)score+=.7;
 score+=.35*(dist(p,b)/43-2.3)**2;
 for(const q of nodes)if(q!==a.p&&q!==b&&dist(project(q,b,p),q)<40)score+=8
 }
 for(const ps of tracks){
 const k=ps.indexOf(a);if(k<1||k>=ps.length-1)continue;
 const b=ps[k-1].p,c=ps[k+1].p;
 score+=dist(p,project(p,b,c))*.088
 }
 if(score<best){best=score;pos=p}
 }
 a.p.x=pos.x;a.p.y=pos.y
 }
 for(let pass=0;pass<2;pass++)for(const ps of tracks){
 const marks=ps.map((a,i)=>i===0||i===ps.length-1||isX(Object.keys(D.stations)[a.i])?i:-1).filter(i=>i>=0);
 for(let m=1;m<marks.length;m++){
 const i=marks[m-1],j=marks[m];if(j-i<2)continue;
 const chain=ps.slice(i,j+1).map(v=>v.p),a=chain[0],b=chain.at(-1),off=nodes.filter(p=>!chain.includes(p));
 let low=Infinity,result=null;
 const options=[[a,...route(a,b,!angles),b],[a,...route(b,a,!angles),b],[a,{x:a.x,y:b.y},b],[a,{x:b.x,y:a.y},b]];
 for(const sign of [1,-1]){
 for(const width of [86,129,172]){
 const x=Math.round((a.x+b.x)/2)+sign*width;
 options.push([a,{x,y:a.y+Math.sign(b.y-a.y)*43},{x,y:b.y-Math.sign(b.y-a.y)*43},b])
 }
 const midX=Math.round((a.x+b.x)/2)+sign*86,midY=Math.round((a.y+b.y)/2)+sign*86;
 options.push([a,{x:midX,y:a.y},{x:midX,y:b.y},b],[a,{x:a.x,y:midY},{x:b.x,y:midY},b]);
 }
 if(j===ps.length-1&&isX(Object.keys(D.stations)[ps[j].i])===false||i===0&&!isX(Object.keys(D.stations)[ps[i].i])){
 const orig=i===0&&!isX(Object.keys(D.stations)[ps[i].i])?b:a;
 for(let t=0;t<8;t++){
 let end={x:orig.x+Math.round(Math.cos(t*Math.PI/4))*(j-i)*86,y:orig.y+Math.round(Math.sin(t*Math.PI/4))*(j-i)*86};
 options.push(orig===b?[end,b]:[a,end])
 }}
 for(let path of options){
 path=path.filter((v,k)=>!k||dist(v,path[k-1])>0);
 let total=0;for(let k=1;k<path.length;k++)total+=dist(path[k-1],path[k]);
 if(total/(j-i)<40)continue;
 let arr=[],cost=(path.length-2)*2+Math.max(0,total/(j-i)-135)*.08;
 for(let k=1;k<path.length-1;k++){const s=path[k-1],t=path[k],u=path[k+1];if((s.x-t.x)*(u.x-t.x)+(s.y-t.y)*(u.y-t.y)>0)cost+=150}
 for(let k=0;k<chain.length;k++){
 let len=total*k/(j-i),q=1;
 while(q<path.length-1&&len>dist(path[q-1],path[q])){len-=dist(path[q-1],path[q]);q++}
 let u=path[q-1],v=path[q],t=len/dist(u,v),p={x:Math.round(u.x+t*(v.x-u.x)),y:Math.round(u.y+t*(v.y-u.y))};
 cost+=(dist(chain[k],p)/135)**2;
 if(off.some(w=>dist(w,p)<56))cost+=90;
 arr.push(p)
 }
 for(let k=1;k<path.length;k++)for(const p of off)if(dist(p,project(p,path[k-1],path[k]))<38)cost+=30;
 if(cost<low){low=cost;result=arr}
 }
 if(result&&low<65)chain.forEach((v,k)=>Object.assign(v,result[k]))
 }
 }
 const multi=p=>tracks.filter(t=>t.includes(p)).length>1;
 for(const [idx,t] of tracks.entries()){
 if(t.length<3)continue;
 if(!D.lines[idx].closed)for(const arr of [t,[...t].reverse()]){
 const j=arr.findIndex(multi);if(j<3)continue;
 const a=arr[j],b=arr[0],u=b.p.alt||b.p,v=a.p.alt||a.p;
 const dx=u.x-v.x,dy=u.y-v.y;
 if(Math.max(Math.abs(dx),Math.abs(dy))<1.55*Math.min(Math.abs(dx),Math.abs(dy)))continue;
 const x=Math.abs(dx)>Math.abs(dy)?Math.sign(dx):0,y=x?0:Math.sign(dy);
 for(const step of [80,92,70]){
 const q=arr.slice(0,j).map((_,i)=>({x:a.p.x+x*step*(j-i),y:a.p.y+y*step*(j-i)}));
 if(q.some(p=>N.some(w=>!arr.slice(0,j).includes(w)&&dist(p,w.p)<48)))continue;
 q.forEach((p,i)=>Object.assign(arr[i].p,p));break
 }}
 for(let i=1;i<t.length-1;i++){
 let a=t[i-1],b=t[i],c=t[i+1];if(multi(b)||!multi(a)&&!multi(c))continue;
 let x=(a.p.x+c.p.x)/2,y=(a.p.y+c.p.y)/2;
 if(Math.max(Math.abs(a.p.x-c.p.x),Math.abs(a.p.y-c.p.y))<80)continue;
 if(N.every(w=>w===b||dist(w.p,{x,y})>=40))Object.assign(b.p,{x,y})
 }}
 for(const [a,b] of edges){
 if(!a.p.alt||!b.p.alt)continue;
 const common=tracks.filter(t=>Math.abs(t.indexOf(a)-t.indexOf(b))===1&&t.includes(a)&&t.includes(b));
 if(common.length<2)continue;
 const dx=b.p.alt.x-a.p.alt.x,dy=b.p.alt.y-a.p.alt.y;
 if(Math.sign(dx)===Math.sign(b.p.x-a.p.x)&&Math.sign(dy)===Math.sign(b.p.y-a.p.y)||Math.abs(dx)<Math.abs(dy)||!common.some(t=>t.indexOf(a)>t.indexOf(b))||!common.some(t=>t.indexOf(a)<t.indexOf(b)))continue;
 const left=dx>0?a:b,right=left===a?b:a;
 const x=(left.p.x+right.p.x)/2,y=(left.p.y+right.p.y)/2;
 Object.assign(left.p,{x:x-37,y});Object.assign(right.p,{x:x+37,y})
 }
 }pack(opt);constrain(opt);const fixedBends=refitRuns(opt);if(opt.base!=="current"){preserveBearings(N,edges,tracks,opt,fixedBends);evenRuns49(tracks,opt,fixedBends)}const segments=[],cache=new Map();
 for(const l of D.lines){
 const ps=l.p.filter(v=>v.s);if(ps.length<2)continue;l.p=[];l.radius=14;
 ps.forEach((v,i)=>{
 l.p.push(v);if(!l.closed&&i===ps.length-1)return;
 let a=pt(v),b=pt(ps[(i+1)%ps.length]),key=[v.s,ps[(i+1)%ps.length].s].sort().join();
 const candidates=[route(a,b,!angles),route(b,a,!angles)];
 let low=Infinity,chosen=fixedBends.get(v.s+"|"+ps[(i+1)%ps.length].s);
 if(!chosen)for(const bend of candidates){
 const path=[a,...bend,b];let cost=0;
 const u=a.alt||a,z=b.alt||b,dx=z.x-u.x,dy=z.y-u.y;
 for(let j=1;j<path.length;j++){
 const X=path[j].x-path[j-1].x,Y=path[j].y-path[j-1].y;
 cost-=35*(X*dx+Y*dy)/((Math.hypot(X,Y)*Math.hypot(dx,dy))||1)
 }
 const prev=pt(l.p.at(-2)||v),next=pt(ps[i+2]||ps[(i+1)%ps.length]);
 for(const [x,y,z] of [[prev,a,path[1]],[path.at(-2),b,next]]){
 let cos=((x.x-y.x)*(z.x-y.x)+(x.y-y.y)*(z.y-y.y))/(dist(x,y)*dist(z,y)||1);
 cost+=cos>.01?65:cos*6
 }
 for(let k=1;k<path.length;k++){
 const c=path[k-1],e=path[k];
 for(const p of nodes)if(p!==a&&p!==b)cost+=Math.max(0,42-dist(p,project(p,c,e)));
 for(const [s,t] of segments)if(dist(project(c,s,t),c)<1&&dist(project(e,s,t),e)<1)cost+=60;
 }
 if(cost<low){low=cost;chosen=bend}
 }
 if(cache.has(key)){let prev=cache.get(key);chosen=prev.id===v.s?prev.bend:[...prev.bend].reverse()}else cache.set(key,{id:v.s,bend:chosen});l.p.push(...clone(chosen));let path=[a,...chosen,b];for(let j=1;j<path.length;j++)segments.push([path[j-1],path[j]])
 })
 }
 D.style.font=Math.max(18,D.style.font);D.style.station=Math.max(6,D.style.station);
 labelStations49(segments);
 sel=null;
}
const releases=[["2027-01-02","7.2.4","高清正片增强地图道路和地名边缘，逐帧导出在地图层级改变时刷新关键帧。"],["2027-01-02","7.2.3","高清片头和巡游按当前镜头取图，避免放大截图，提高街道底图视频码率。"],["2027-01-01","7.2.2","本机导出记录、输出位置与起止时间、成片重新下载和编码超时提示。"],["2027-01-01","7.2.1","影片导出与转码申请保持亮屏，兼容录制切后台暂停，回到前台继续。"],["2027-01-01","7.2","乘客查询、时刻及票价模拟，分享页面与二维码，协作空间与方案分支。"],["2027-01-01","7.1","双语示意图、导视牌、动态车厢屏、海报及票卡。"],["2027-01-01","7.0","人口图层、分时客流、选址与方案比较，历史对照、地形和立体线路。"],["2027-01-01","6.10.1","片头先准备近景与全景，缓存线路和站名，减少缩放停顿。"],["2027-01-01","6.10","影片支持指定输出文件夹、进度与剩余时间、重复下载、自动 MP4 和本机 WebM 转换。"],["2027-01-01","6.9.2","高清巡游按镜头匹配街道图层，预览与导出同源，图块完整后再写入视频。"],["2026-12-31","6.9.1","影片默认 4.35× 和高清底图，线路色卡与紧凑统计，按工程和全网镜头切换标注。"],["2026-12-31","6.9","新增线网诊断、车站排名、停运对比和可下载报告。"],["2026-12-31","6.8","列车模拟支持折返、环行、大小交路、快慢车和跨线运行。"],["2026-12-31","6.7","影片增加运镜节奏、开通卡片、片尾与字幕样式，支持高清拼图。"],["2026-12-31","6.6.5","影片导出前拼合并检查完整底图，录制时固定使用同一张地图，避免推拉镜头缺块。"],["2026-12-31","6.6.4","竖屏密集区段增加站名备用位置，减少短暂漏标。"],["2026-12-31","6.6.3","修复巡游终点漏标。密集站名固定方位并用引线对应站点，底图层级平滑过渡。"],["2026-12-31","6.6.2","兼容录制自动等待首帧、高清瓦片和解码完成，使用独立画布输出完整帧。"],["2026-12-31","6.6.1","巡游逐站提示、弯道平滑跟随，扩大自动倍率范围，修复导出末帧与底图等待。"],["2026-12-31","6.6","影片自动检测编码器。建设历史与填写草稿在本机独立保存，支持恢复。"],["2026-12-31","6.5","新增 30 / 60 帧逐帧导出，支持配乐。底图按完整图层切换，逐帧导出等待高清底图。"],["2026-12-31","6.4.2","地理巡游按年展示线网，同年聚焦新增区段。优化底图连续显示和视频帧率，建设轨道标注开通年月。"],["2026-12-31","6.4.1","巡游按路径长度匀速推进，按已开通范围取景。缩放时保持完整底图并动态避让站名。"],["2026-12-31","6.4","修复安卓触屏账号菜单闪退，支持在此设备保持登录 30 天。"],["2026-12-31","6.3","影片自动生成彩色站名、全网与年代片头。发展史和巡游可独立调节自动镜头倍率。"],["2026-12-31","6.2","影片制作新增线网编年史，按开通年月逐段点亮，支持自填介绍和本地配乐导出。"],["2026-12-31","6.1.2","放慢巡游镜头并拉近跟拍距离，换线时全网停留 3 秒。"],["2026-12-31","6.1.1","冬夜歌单新增两首原创钢琴曲，12 月至次年 2 月的夜间三首循环播放。"],["2026-12-31","6.1","地理发展巡游沿建设区段跟拍，显示开通区间和新增站数。单线巡游支持街道底图，去除站名白色底块。"],["2026-12-31","6.0","影片制作上线，支持七套模板、镜头关键帧、线路动画、动态统计与无声视频导出。建设历史自动补齐未安排的区段，保留已有项目。"],["2026-12-31","5.4.1","路径规划和等时圈支持输入站名联想，优先匹配站名开头。"],["2026-12-31","5.4","逐站估时、制式限速、停站与换乘明细，多方案规划与动态等时圈。"],["2026-12-31","5.3","地理图可仅显示主要站名，线路支持选填交通制式，线网分析统一为五个直接切换的标签页。"],["2026-12-31","5.2.1","地理历史预览按缩放避让站名，优先交通枢纽、换乘站及首末站，支持双指缩放与主要站名筛选。"],["2026-12-31","5.2","环线双向分期、暂缓开站、快捷年月、标号避让、路径与拓扑分析、等时圈及历年图表。"],["2026-12-31","5.1","线网分析、覆盖范围和问题定位。时间轴支持终版叠图、清空历史和年月联动。"],["2026-12-31","5.0","建设时间轴上线，支持自动分期、区段编辑和动态运营预览。"],["2026-12-31","4.10","新增纽约、曼彻斯特、伦敦、巴黎、柏林风格，扩充底图和跨区域比例尺，自动标注铁路与机场。"],["2026-12-31","4.9.2","重绘五城换乘符号、站码和风格预览。"],["2026-12-30","4.9.1","修复顶部风格入口。"],["2026-12-30","4.9","优化示意图站名与站点对应关系、直线站距和自动引导线，排版面板可直接开关编号。"],["2026-12-30","4.8","置顶示意图风格，左下角可查看统计，恢复独立自动整理，优化站距，置顶排版入口，支持逐段勾选锁定并补充两座城市的案例介绍。"],["2026-12-30","4.7","自动整理保留地理主方向，优化城乡站名推荐，新增个人收藏夹和作者作品编辑。"],["2026-12-30","4.6","新增创作首页、七套示意图主题、印刷与透明导出、附近地名暂命名、收藏关注、精选和授权二创。"],["2026-12-30","4.5","新增智能吸附、框选批量编辑、站名引导线、按站拆分、端点合并、支线、建设状态和地理里程统计。"],["2026-12-30","4.4","新增迷你播放器、音量记忆和月份时段歌单视图，更新作品广场入口。"],["2026-12-30","4.3","新增背景音乐《☾》· 沙皮，点击底栏音符可关闭，自动记住偏好。"],["2026-12-30","4.2","修正起点续画站序，新增头像菜单、会员占位页和作品广场。"],["2026-12-30","4.1","头像入口与个人主页上线，支持更换头像、VIP 皇冠和云端工程管理。"],["2026-12-30","4.0","新增微信绑定、解绑与扫码登录支持。微信开放平台配置完成后启用，保留密码登录。"],["2026-12-30","3.9","天地图改为浏览器直连，支持站长登录免填。"],["2026-12-30","3.8","新增天地图站点服务，保留个人浏览器密钥选项。"],["2026-12-30","3.7","街道图优先加载中心区域，等高线分块显示并缓存。新增天地图矢量、影像和地形选项，需浏览器端密钥。"],["2026-12-29","3.6","等高线跟随地图实时平移，预加载视口周边地形。"],["2026-12-29","3.5","地理图支持校园级放大、70 米与 100 米预设及户外等高线底图。"],["2026-12-29","3.4","地理图与示意图独立保存拐点，切换视图保留原有站间走向。"],["2026-12-29","3.3","手机添加拐点时保持画布可见。新增整线与区间几何继承，可同步或独立复制。"],["2026-12-29","3.2","云端自动保存改为最后一次编辑后 60 秒，本机持续保存，Ctrl S 立即同步。"],["2026-12-29","3.1","新增云端自动保存、Ctrl S 快速保存与带时间的历史版本。普通工程保留最近三个版本，VIP 不限工程和版本数量。"],["2026-12-29","3.0","新增独立账号、登录注册和个人云端工程。每个账号最多保存 10 个工程。"],["2026-12-29","2.11","首次进入可选桂林、江州案例或空白画布，已有草稿自动恢复。"],
 [
  "2026-12-29",
  "2.10",
  "更新日志按日期分组，同一天的版本合并展示。"
 ],
 [
  "2026-12-29",
  "2.9",
  "换乘站移动后重新校正区间站序，支持局部拉顺。"
 ],
 [
  "2026-12-29",
  "2.8",
  "地理图智能站名避让、远景简化，示意图共线补全和线宽调节。"
 ],
 [
  "2026-12-29",
  "2.7",
  "多段横竖约束、双向站距、图例四向布局及淡蓝河流。"
 ],
 [
  "2026-12-29",
  "2.6",
  "独立调整紧凑度和城市中轴，增加排版预览、线路图例和共线间距。"
 ],
 [
  "2026-12-29",
  "2.5",
  "修正支线方向、站序及环线共线显示。"
 ],
 [
  "2026-12-29",
  "2.4",
  "按换乘区间拉直走线，优化标注避让，修复切换视图时地理图新增拐点的问题。"
 ],
 [
  "2026-12-29",
  "2.3",
  "独立整理示意图，按相对方位重排站点，统一水平、垂直与 45° 走线。"
 ],
 [
  "2026-12-29",
  "2.2",
  "共线区间、换乘站名筛选与自动整理。"
 ],
 [
  "2026-12-29",
  "2.1",
  "地理图尺寸调节与比例尺。"
 ],
 [
  "2026-12-29",
  "2.0",
  "地理图、示意图双模式及工程导入导出。"
 ]
];

const version='v'+releases[0][1];
document.querySelector('footer .space').insertAdjacentHTML('afterend','<button id="versions">'+version+' · 1nEur0</button>');
$('#versions').onclick=()=>{
 const days=new Map();
 for(const [date,id,note] of releases){
 if(!days.has(date))days.set(date,[]);
 days.get(date).push('<p><b style="color:var(--blue)">v'+esc(id)+'</b>　'+esc(note)+'</p>')
 }
 const log=[...days].map(([day,rows])=>'<h3 style="font-size:15px;border-bottom:1px solid var(--line);padding-bottom:7px"><time datetime="'+day+'">'+day.replace('-','年').replace('-','月')+'日</time></h3>'+rows.join('')).join('');
 dialog('轨绘 · '+version,'<p>作者：1nEur0<br><a href="mailto:18177322653@163.com">18177322653@163.com</a></p><details open><summary style="cursor:pointer">版本更新日志</summary>'+log+'</details>')
};
function examples(initial){
 const projects=[loadDoc(guilinExample),sample()];if(projects[0].layout)projects[0].layout.rules=projects[0].layout.rules.map(r=>({...r,enabled:false}));const descriptions=['以桂林真实地理位置为基础的个人构想。可对照漓江与城区，练习在地图和示意图之间切换。','虚构的滨江城市，中心区有多条线路交会。适合练习增设车站、编辑换乘和调整线路走向。'];
 function card(d,i){
 const pts=Object.values(d.stations),xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
 const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
 const u=Math.max(w/260,h/142);
 const drawing=d.lines.map(l=>'<path d="'+pathFor(l.p.map(p=>p.s?d.stations[p.s]:p),12*u,l.closed)+'" stroke="'+l.color+'" fill="none" stroke-width="'+4*u+'" stroke-linecap="round" stroke-linejoin="round"/>').join('');
 const dots=Object.keys(d.stations).filter(k=>d.lines.filter(l=>l.p.some(p=>p.s===k)).length>1).map(k=>'<circle cx="'+d.stations[k].x+'" cy="'+d.stations[k].y+'" r="'+3.1*u+'" fill="white" stroke="#263b54" stroke-width="'+1.4*u+'"/>').join('');
 return '<button class="example" data-example="'+i+'"><svg viewBox="'+[x-u*12,y-u*12,w+24*u,h+24*u].join(' ')+'" aria-hidden="true">'+drawing+dots+'</svg><span><b>'+(i?'虚拟城市 · 江州':'真实城市 · 桂林')+'</b><small>'+d.lines.length+' 条线路 · '+pts.length+' 座车站</small><small class="intro48">'+descriptions[i]+'</small></span></button>'
 }
 dialog(initial?'从哪里开始？':'选择案例工程','<div class="examples">'+projects.map(card).join('')+'</div>'+btn('emptyExample','从空白画布开始','FilePlus2','outline full'));
 modal.classList.add('welcome');
 modal.addEventListener('close',()=>modal.classList.remove('welcome'),{once:true});
 function use(d){
  modal.close();
  const open=()=>{switchDoc(d);if(initial){undo=[];redo=[];historyButtons()}};
  if(initial)open();else confirmAction('打开新工程','将替换当前本机草稿，可撤销。建议先导出工程备份。','打开',open)
 }
 modal.querySelectorAll('[data-example]').forEach(b=>b.onclick=()=>use(projects[Number(b.dataset.example)]));
 modal.querySelector('[data-a=emptyExample]').onclick=()=>use(blank())
}

function trackPart(path,t){
 if(!path)return;
 if(!t.a)return {i:0,n:path.length,points:path};
 const a=path.findIndex(p=>p.s===t.a),b=path.findIndex(p=>p.s===t.b);
 if(a<0||b<0||a===b)return;
 const i=Math.min(a,b),n=Math.abs(a-b)+1,points=path.slice(i,i+n);
 return {i,n,points:a>b?points.reverse():points,reverse:a>b}
}
function syncTracks(old){
 if(old.geo!==D.geo)return;for(const l of D.lines)if(l.parentTrack&&!L(l.parentTrack.src))delete l.parentTrack;
 const pending=D.lines.filter(l=>l.parentTrack),seen=new Set();
 for(const target of pending){
  if(seen.has(target.id))continue;
  const prev=old.lines.find(l=>l.id===target.id);
  if(!prev||JSON.stringify(prev.p)===JSON.stringify(target.p))continue;
  spread(target)
 }
 
 function spread(l){
  seen.add(l.id);
  for(const child of pending){
   const t=child.parentTrack;if(!t)continue;
   const src=L(t.src);if(!src){delete child.parentTrack;continue}
   const m=l===src?child:l===child?src:null;
   if(!m||seen.has(m.id)||m.locked)continue;
   const a=trackPart(l.p,t),b=trackPart(m.p,t);
   if(!a||!b){delete child.parentTrack;continue}
   const points=clone(a.points);
   m.p.splice(b.i,b.n,...(b.reverse?points.reverse():points));
   if(!t.a)m.closed=l.closed;
   m.radius=l.radius;spread(m)
  }
 }
}
function inheritTrack(){
 const lines=D.lines.filter(l=>l.p.filter(p=>p.s).length>=2);
 if(!lines.length)return show('请先绘制至少包含两站的线路');
 let n=1;while(D.lines.some(l=>l.code===String(n)))n++;
 dialog('线路几何继承','<label class="field">原线路<select id="sourceLine"></select></label><label class="field">继承范围<select id="scope"><option>整条线路</option><option>指定站点区间</option></select></label><div id="rangeStops" hidden><label class="field">起点<select id="startStop"></select></label><label class="field">终点<select id="endStop"></select></label></div><label class="field">新线路名称<input id="trackName" maxlength="60" value="'+n+' 号线"></label><label class="field">新线路颜色<input type="color" id="trackColor" value="'+line(n).color+'"></label><label class="field">编辑方式<select id="trackMode"><option>同步几何</option><option>独立复制</option></select></label>'+hint('两种方式都共用车站。同步时可从任一线路编辑拐点，独立复制后拐点各自调整。区间按站序截取，可反向。')+'<div id="trackError" role="alert"></div>'+foot('创建新线路'));
 const s=$('#sourceLine'),a=$('#startStop'),b=$('#endStop'),range=$('#scope');
 for(const l of lines)s.add(new Option(l.name,l.id,false,l.id===active));
 s.onchange=()=>{
  a.length=b.length=0;
  L(s.value).p.filter(v=>v.s).forEach((v,i)=>{for(const el of [a,b])el.add(new Option((i+1)+' · '+S(v.s).name,v.s))});
  b.selectedIndex=b.length-1;
  if($('#trackColor').value===L(s.value).color)$('#trackColor').value=line(n+1).color
 };
 s.onchange();range.onchange=()=>$('#rangeStops').hidden=!range.selectedIndex;
 $('#accept').onclick=()=>{
  const src=L(s.value),part=range.selectedIndex,t={src:src.id,a:part?a.value:null,b:part?b.value:null},seg=trackPart(src.p,t);
  if(!seg)return $('#trackError').textContent='请选两个不同的站点';
  const dest=line(n,$('#trackColor').value);
  dest.name=$('#trackName').value.trim()||dest.name;dest.p=clone(seg.points);dest.closed=!part&&src.closed;
  dest.radius=src.radius;dest.otherRadius=src.otherRadius;dest.width=src.width;
  const alt=trackPart(src.other,t);if(alt)dest.other=clone(alt.points);
  if(!$('#trackMode').selectedIndex)dest.parentTrack=t;
  modal.close();closePanel();
  change(()=>{D.lines.push(dest);active=dest.id;tool='select';drawing=preview=first=null;sel={kind:'line',id:active};tab='props'});
  show('已创建 '+dest.name+' · '+(dest.parentTrack?'同步几何':'独立复制'))
 }
}



let mode46='最新',author46='',admin46=false;
function browse46(k){mode46=k;square(k==='我的')}
function tags46(w){return esc([w.city,w.tracks?w.tracks+'线 '+w.stops+'站':'',w.featured?'精选':''].filter(Boolean).join(' · '))}
function nav46(mine,admin,profile=false){
 const row=document.createElement('div');row.className='nav46';
 for(const label of [...(profile?['我的']:[]),'热门','精选','收藏','关注',...(admin?['举报']:[])]){
 const b=document.createElement('button');b.textContent=profile&&label==='收藏'?'我的收藏':profile&&label==='我的'?'我的作品':label==='热门'?'热门榜':label;b.className=!mine&&label===mode46?'on':'';
 b.onclick=()=>!authToken&&['收藏','关注'].includes(label)?authForm():browse46(label);row.append(b)
 }
 if(!mine&&mode46==='城市')row.append(author46+' · 城市合集');if(!mine&&mode46==='作者')row.append(author46+' 的作品集');return row
}
function detail46(w,mine,offset,reports){
 const row=document.createElement('div');row.className='nav46';$('#heart').parentElement.before(row);
 function add(label,fn){let b=document.createElement('button');b.textContent=label;b.onclick=fn;row.append(b)}
 if(w.city)add(w.city+' 合集',()=>{author46=w.city;browse46('城市')});if(w.own)add('编辑作品',()=>editWork47(w,mine,offset));add(w.author+' 的作品',()=>{author46=w.author;browse46('作者')});
 const task=f=>()=>authToken?cloudRun(f):authForm();
 const act=(label,op,on,reason)=>add(label,task(async()=>{let v=reason?prompt('请输入举报原因'):'';if(reason&&!v)return;await cloudRequest(op,{id:w.id,on,reason:v});await feed(mine,offset)}));
 act(w.following?'取消关注':'关注作者','follow46',!w.following);act(w.saved?'取消收藏':'收藏','saveWork',!w.saved);
 act('举报','flagWork',true,true);
 if(admin46){act(w.featured?'移出精选':'设为精选','feature46',!w.featured);if(reports.length)act('处理完成','flagWork',false)}
 if(w.share){
 add('下载工程',task(async()=>{const {doc}=await cloudRequest('source46',{id:w.id});saveFile(new Blob([JSON.stringify(doc)],{type:'application/json'}),'.metro.json')}));
 if(!w.own&&w.share==='remix')add('二次创作',task(async()=>{let {doc}=await cloudRequest('source46',{id:w.id});let d=loadDoc(doc);d.title=('改编 · '+d.title).slice(0,80);confirmAction('二次创作','打开公开工程副本，替换当前草稿，可撤销。','打开',()=>switchDoc(d))}))
 }
 row.insertAdjacentHTML('afterend',hint(tags46(w)+(w.credit?'　原作 · '+esc(w.credit):''))+reports.map(r=>hint('举报 · '+esc(r.reason))).join(''))
}
function home46(initial){
 examples(initial);
 const list=modal.querySelector('.examples');
 modal.querySelector('h2').textContent='轨绘 · 创作中心';
 list.insertAdjacentHTML('beforebegin','<div class="hero46"><small>最近编辑</small><h2>'+esc(D.title)+'</h2><span>'+D.lines.length+' 条线路　'+Object.keys(D.stations).length+' 座车站</span><button id="resume46">继续创作 →</button></div><div class="nav46"><button id="go46">作品广场</button><button id="space46">我的空间</button><button id="news46">版本动态 · v4.6</button></div><h3>新建工程</h3>');
 $('#resume46').onclick=()=>modal.close();$('#space46').onclick=()=>{modal.close();cloudHome()};$('#news46').onclick=()=>$('#versions').click();$('#go46').onclick=()=>browse46('最新');
 modal.insertAdjacentHTML('beforeend','<label class="nav46"><input type="checkbox" id="skip46">启动时直接进入编辑器</label>');
 $('#skip46').checked=direct46();$('#skip46').onchange=e=>{try{localStorage.setItem('direct46',+e.target.checked)}catch{}}
}
function direct46(){try{return localStorage.getItem('direct46')==='1'}catch{return false}}
const styles46=[
 ['国际双语',16,6,9,15,'ring','#ffffff','#132c4b',false,true],
 ['北京',14,5,8,14,'ring','#ffffff','#15191c',false,true],
 ['上海',16,6,9,10,'circle','#ffffff','#172844',false,true],
 ['广州',16,7,10,24,'ring','#fffcf6','#142d37',true,true],
 ['港铁',18,7,13,32,'pill','#f6f9fb','#102849',false,true],
 ['东京',13,7,7,6,'circle','#fffef9','#283648',true,true],
 ['极简',14,4,5,12,'circle','#ffffff','#253653',false,false],
 ['暗夜',16,5,8,22,'ring','#101c32','#e0eaff',true,false],
 ['纽约',15,5,10,9,'circle','#f5f3ec','#111111',false,true],
 ['曼彻斯特',15,5,8,16,'circle','#fffef6','#202124',false,false],
 ['伦敦',14,5,9,15,'circle','#ffffff','#142753',false,true],
 ['巴黎',14,5,7,22,'pill','#fffdf4','#172331',false,true],
 ['柏林',15,6,8,5,'circle','#f5fafb','#20283b',false,false]
];

function cityPreview([n,f,r,w,c,t,bg,color,num,en],i){
 const a={color:'#007bbf',code:i===5?'M':'2',num:'08'},b={color:'#e44359',code:i===4?'G':'1',num:'12'};
 const mark=(x,y,rows)=>'<g transform="translate('+x+' '+y+')">'+cityMark(n,rows.length>1,r,rows,num)+'</g>';
 return '<button data-theme46="'+i+'" aria-pressed="'+(D.style.profile===n)+'" style="background:'+bg+';color:'+color+'"><svg width="100%" viewBox="0 0 210 86"><path d="M0 54H210" stroke="'+a.color+'" stroke-width="'+w+'"/><path d="M134 0V86" stroke="'+b.color+'" stroke-width="'+w+'"/>'+mark(44,54,[a])+mark(134,54,[{...a,num:"09"},b])+mark(186,54,[{...a,num:"10"}])+'<text x="44" y="19" text-anchor="middle" font-size="14" fill="'+color+'">'+(i===7?'08 ':'')+'中央公园</text>'+(en?'<text x="44" y="31" text-anchor="middle" font-size="9" fill="'+color+'">Central Park</text>':'')+'</svg><strong>'+n+'</strong><span>'+['自动生成中英文站名','双弧箭头换乘','平行反向箭头','双色站码胶囊','深蓝描边长圆站','彩环分线站码','细线空心站','深色高对比','黑点与白色换乘站','蜂黄换乘框','短刻度与黑圈','细边白点与长圆站','方站与双色换乘'][i]+'</span></button>'
}
function themes46(){
 closePanel();
 dialog('地图与风格','<div class="buttons"><button class="outline" id="geoBase">地理底图</button>'+(D.geo?'<button class="outline" id="geoStyle">地理图字号与线宽</button>':'')+'</div><h3>示意图风格</h3><button id="namesOnly52" class="outline full">仅优化站名与引导线</button>'+hint((D.geo?'选择下方卡片会切换到示意图。':'')+'参考各城市线路图绘制，保留线色、站位和单站自定义换乘符号。国际双语自动补充拼音及常用英文后缀，手填英文优先。')+'<div class="themes46">'+styles46.map(cityPreview).join('')+'</div>');

 $('#namesOnly52').disabled=!!D.geo;
 $('#namesOnly52').onclick=()=>{modal.close();change(()=>{let seg=[];for(let l of D.lines){if(l.hidden)continue;let ps=l.p.map(pt);if(l.closed)ps.push(ps[0]);for(let i=1;i<ps.length;i++)seg.push([ps[i-1],ps[i]])}labelStations49(seg)});show('已优化站名，线路和站位保持不变，可撤销')};
 $('#geoBase').onclick=()=>{modal.close();if(!D.geo)swapMode(true);mapOptions()};
 if($('#geoStyle'))$('#geoStyle').onclick=()=>{modal.close();sizeControls()};
 modal.querySelectorAll('[data-theme46]').forEach(b=>b.onclick=()=>{
 const [n,font,station,width,radius,transfer,bg,color,numbers,english]=styles46[b.dataset.theme46];
 modal.close();if(D.geo)swapMode(false);change(()=>{Object.assign(D.style,{profile:n,font,station,transfer,bg,color,numbers,english});for(const l of D.lines)if(!l.locked)Object.assign(l,{width,radius})});show('已应用'+n+'主题')
 })
}
let names46=Promise.resolve();
function nearby46(id){
 const doc=D,s=S(id),geo=D.geo?s:s.alt;if(!geo||!D.map)return;
 const {lon,lat}=unprojectPoint(geo),name=s.name,x=geo.x,y=geo.y;
 names46=names46.then(async()=>{
 if(D!==doc||S(id)!==s||s.name!==name)return;
 const opts={signal:AbortSignal.timeout(4500),referrerPolicy:'no-referrer'};
 const key=siteMapKey||browserKey();
 let component={},features=[];
 if(key)try{
 const data=await (await fetch('https://api.tianditu.gov.cn/geocoder?type=geocode&postStr='+encodeURIComponent(JSON.stringify({lon,lat,ver:1}))+'&tk='+encodeURIComponent(key),opts)).json();
 component=data.result?.addressComponent||{}
 }catch{}
 let candidate=rankPlaces47(lon,lat,component,features,s);
 if(!candidate||candidate.score<84)try{
 const u='https://photon.komoot.io/reverse?lon='+lon.toFixed(5)+'&lat='+lat.toFixed(5)+'&radius=2&limit=25';
 features=(await (await fetch(u,{signal:AbortSignal.timeout(5000),referrerPolicy:'no-referrer'})).json()).features||[];
 candidate=rankPlaces47(lon,lat,component,features,s)
 }catch{}
 candidate=candidate?.name;
 if(!candidate||D!==doc||S(id)!==s||s.name!==name||geo.x!==x||geo.y!==y||document.activeElement?.dataset.field==='name')return;
 s.name=candidate;s.temp46=true;persist(true);renderArt();if(sel?.id===id&&!pane.contains(document.activeElement))sidebar()
 }).catch(()=>{}).then(()=>new Promise(r=>setTimeout(r,700)))
}
function rankPlaces47(lon,lat,c,features,station){
 const scores=new Map(),used=new Set(Object.values(D.stations).filter(p=>p!==station).map(p=>p.name));
 function clean(v){
  if(typeof v!=='string')return '';
  return v.trim().replace(/^.*?(?:自治区|省|直辖市)/,'').replace(/^.{2,8}市(?=.{2,}县)/,'').replace(/^.{2,8}县(?=.{2,})/,'').replace(/(?:村民委员会|村委会)$/,'村').replace(/村村$/,'村').replace(/(?:人民政府|居民委员会)$/,'')
 }
 function add(v,score,meters=0){
  const name=clean(v);
  if(!name||name.length>22||used.has(name)||/小学|中心校|完小|附小|幼儿|托育|培训|教学点|服务部|便利店|商店|超市|药房|餐厅|饭店|宾馆|分店|支行|诊所|公交站|停车场|路口|收费站|号楼|校门|出入口|[东西南北]门$|[0-9]+号$/.test(name))return;
  const rank=score-Math.min(meters,3000)*.034;
  scores.set(name,Math.max(scores.get(name)??-Infinity,rank))
 }
 function consider(value,meters=0,p={}){
  const n=clean(value);if(!n)return;
  const type=p.osm_value;
  if(/小学|中心校|完小|幼儿园|附小/.test(n)){
   const area=n.replace(/(?:镇中心|乡中心|中心|第一|第二|第三|实验)?(?:小学|中心校|完小|幼儿园|附小).*$/,'');
   if(area.length>=2&&area.length<=8&&!/学校|大学|中学|附属|实验|民办|第[一二三四五六七八九十]|市$|区$|县$/.test(area))add(area,40,meters);
   return
  }
  if(/中学|高中|初中|中专|学校/.test(n)){if(p.wikidata||p.wikipedia)add(n,70,meters);return}
  if(['shop','office','craft'].includes(p.osm_key))return;
  if(/(?:大道|大街|街|路|巷)$/.test(n)){if(!['service','path','footway','track'].includes(type))add(n,53,meters);return}
  if(type==='village'||type==='hamlet'||/村$|屯$/.test(n))add(n,113,meters);
  else if(type==='town'||/[镇乡]$/.test(n))add(n,meters<650?108:83,meters);
  else if(/机场|航站楼|火车站|铁路站|高铁站|客运站|客运中心|大学|学院/.test(n)||['aerodrome','university'].includes(type)||p.osm_key==='railway'&&type==='station')add(n,116,meters);
  else if(/公园|大桥|古桥|桥$|博物馆|体育场|体育中心|体育馆|会展中心|剧院|图书馆|文化中心|广场|风景区|景区|古城|古镇|古街|湿地|水库|森林公园|遗址|名胜区|人民医院|附属医院/.test(n)||['park','castle','monument','bridge','museum','stadium'].includes(type)||p.osm_key==='historic'&&p.wikipedia)add(n,102,meters);
  else if(/社区|街道|片区/.test(n)||['suburb','neighbourhood','quarter'].includes(type))add(n,84,meters);
  
 }
 for(const v of [c.town,c.township,c.village,c.community,c.street,c.road])consider(v);
 consider(c.poi,Math.max(0,parseFloat(c.poi_distance)||0));
 const addr=clean(c.address);
 for(const match of addr.matchAll(/([^乡镇村街路号\d]{2,7}[乡镇村])/g))consider(match[1],match[1].endsWith('村')?0:700);
 for(const f of features){
  const p=f.properties||{},[x,y]=f.geometry?.coordinates||[lon,lat],d=111200*Math.hypot((x-lon)*Math.cos(lat*Math.PI/180),y-lat);
  if(!Number.isFinite(d)||d>2050)continue;
  consider(p.name,d,p);consider(p.street,d);consider(p.village,d);consider(p.town,d);
  if(p.district&&!/[区县市]$/.test(p.district))add(p.district,76,d);
  if(/[镇乡]$/.test(p.city||''))add(p.city,83,d)
 }
 return Array.from(scores,([name,score])=>({name,score})).sort((a,b)=>b.score-a.score)[0]
}



function evenRuns49(tracks,opt,bends){
 const frozen=new Set(),all=Object.values(D.stations);
 for(const r of [...opt.rules,...(opt.axis==='strict'?[opt]:[])]){
  const ids=L(r.line)?.p.filter(v=>v.s).map(v=>v.s)||[],i=ids.indexOf(r.start),j=ids.indexOf(r.end);
  if(i>=0&&j>=0)ids.slice(Math.min(i,j),Math.max(i,j)+1).forEach(id=>frozen.add(S(id)))
 }
 for(const [id,p] of Object.entries(D.stations))if(isX(id)||locked(id))frozen.add(p);
 const moved=new Set();
 for(const track of tracks){
  const ps=track.map(a=>a.p);
  for(let i=0;i<ps.length-2;i++){
   const a=ps[i],b=ps[i+1],dx=b.x-a.x,dy=b.y-a.y,len=dist(a,b);
   if(len<1)continue;
   let j=i+1;
   while(j+1<ps.length&&!frozen.has(ps[j])){
    const c=ps[j+1],x=c.x-a.x,y=c.y-a.y;
    if(Math.abs(x*dy-y*dx)>len*3||dist(c,a)<=dist(ps[j],a))break;
    j++
   }
   if(j-i<2)continue;
   const end=ps[j],step=dist(a,end)/(j-i),off=all.filter(p=>!ps.slice(i,j+1).includes(p));
   const pts=ps.slice(i+1,j).map((p,t)=>({x:round(a.x+(end.x-a.x)*(t+1)/(j-i)),y:round(a.y+(end.y-a.y)*(t+1)/(j-i))}));
   if(step>=32&&pts.every(q=>off.every(p=>dist(p,q)>36)))pts.forEach((q,t)=>{const p=ps[i+t+1];Object.assign(p,q);moved.add(p)});
   i=j-1
  }
 }
 for(const k of bends.keys())if(k.split('|').some(id=>moved.has(S(id))))bends.delete(k)
}
function labelStations49(segments){
 const ctx=document.createElement('canvas').getContext('2d'),links=new Map(),labels=[],nodes=[];
 for(const l of D.lines){
  if(l.hidden)continue;
  for(const p of badgePlaces(l))labels.push({...p,w:Math.max(16,l.code.length*5.5+6),h:13});
  const ps=l.p.filter(v=>v.s);
  ps.forEach(({s},i)=>{
   if(!links.has(s))links.set(s,new Set());
   for(let j of [i-1,i+1]){const other=ps[l.closed?(j+ps.length)%ps.length:j];if(other)links.get(s).add(other.s)}
  })
 }
 for(const id of links.keys())nodes.push(S(id));
 const sorted=[...links.keys()].sort((a,b)=>Number(isX(b))-Number(isX(a))||S(b).name.length-S(a).name.length);
 const boxes=new Map();
 const gap=(a,b)=>Math.hypot(Math.max(0,Math.abs(a.x-b.x)-b.w),Math.max(0,Math.abs(a.y-b.y)-b.h));
 for(const id of sorted){
  const p=S(id),f=(p.font||D.style.font)+(isX(id)?.5:0),en=D.style.english&&(p.en||(D.style.profile==="国际双语"?english7(p.name):""));
  const width=(text,size)=>{ctx.font=(isX(id)?'700 ':'500 ')+size+'px "Segoe UI","PingFang SC","Microsoft YaHei UI",sans-serif';return ctx.measureText(text).width};
  const w=Math.max(width(p.name,f)+(hub410(p)?f*2.7:0)+(D.style.numbers?width((p.num||'00')+' ',f*.78)+2:0),en?width(en,f*.74):0)/2+2;
  const h=f*(en?.98:.55)+1,drop=en?f*.43:0,pad=Math.max(10,D.style.station+(isX(id)?7:4),D.style.numbers&&["广州","东京"].includes(D.style.profile)?D.style.station*1.85*linesAt(id).length:0)+5;
  const adj=[...links.get(id)].map(S);
  const vertical=adj.every(v=>Math.abs(p.x-v.x)<Math.abs(p.y-v.y)*.45);
  const horizontal=adj.every(v=>Math.abs(p.y-v.y)<Math.abs(p.x-v.x)*.45);
  const nearby=nodes.filter(q=>q!==p&&Math.abs(p.x-q.x)<w*2+110&&Math.abs(p.y-q.y)<h*2+110);
  const rails=segments.filter(([a,b])=>Math.min(a.x,b.x)<p.x+2*w+75&&Math.max(a.x,b.x)>p.x-2*w-75&&Math.min(a.y,b.y)<p.y+2*h+75&&Math.max(a.y,b.y)>p.y-2*h-75);
  const opts=[];
  for(const extra of [0,13,29,48])for(const [sx,sy] of [[1,0],[-1,0],[0,-1],[0,1],[1,-1],[-1,-1],[1,1],[-1,1]]){
   const anchor=sx===1?'start':sx===-1?'end':'middle';
   const dx=sx*(pad+extra+(sy?-4:0)),dy=sy*(h+pad+extra-(sx?6:3))-drop;
   const x=p.x+dx+sx*w,y=p.y+dy+drop;
   const q={x,y,w,h,dx,dy,anchor,sx,sy};
   const d=gap(p,q);
   let cost=extra*5+(sx&&sy?12:0)+(vertical?(sy?24:sx<0?3:0):horizontal?(sx?30:sy>0?2:0):0);
   let ambiguous=false;
   for(const v of nearby){
    const g=gap(v,q);
    if(g<12)cost+=900;
    if(g<d+8){cost+=90+(d+8-g)*5;ambiguous=true}
    if(dist(v,q)+3<dist(p,q)){cost+=8}
    if(dist(project(v,p,{x:p.x+dx,y:p.y+dy}),v)<12)cost+=300
   }
   for(const [a,b] of rails){
    let hit=false;
    for(let i=-2;i<=2;i++){
     const z={x:x+i*w/2,y},v=project(z,a,b);
     if(gap(v,q)<6){hit=true;break}
    }
    if(hit)cost+=85
   }
   q.guide=extra>=29||ambiguous&&extra>=13;
   q.cost=cost;opts.push(q)
  }
  boxes.set(id,opts)
 }
 const placed=new Map();
 for(let pass=0;pass<3;pass++)for(const id of sorted){
  const opts=boxes.get(id);placed.delete(id);
  let low=Infinity,best;
  for(const q of opts){
   let cost=q.cost;
   if(cost>=low)continue;
   for(const box of [...labels,...placed.values()]){
    const ox=q.w+box.w+5-Math.abs(q.x-box.x),oy=q.h+box.h+4-Math.abs(q.y-box.y);
    if(ox>0&&oy>0)cost+=1500+ox*oy
   }
   for(const s of links.get(id)){
    const other=placed.get(s);if(!other)continue;
    const a=S(id),b=S(s),k=Math.abs(a.x-b.x)>Math.abs(a.y-b.y)?'x':'y';
    if((q[k]-other[k])*(a[k]-b[k])<0)cost+=125;
    if(q.sx!==other.sx||q.sy!==other.sy)cost+=6
   }
   if(cost<low){low=cost;best=q}
  }
  placed.set(id,best)
 }
 for(const [id,q] of placed)Object.assign(S(id),{dx:round(q.dx),dy:round(q.dy),anchor:q.anchor,angle:0,guide49:q.guide})
}


function historyKey66(){
 return 'gh.history66.'+(currentCloud?.id?'cloud.'+currentCloud.id:'local.'+(D.historyId66||D.lines[0]?.id))
}
function historyData66(){return {timeline:(D.timeline||[]).map(({l,a,b,p,c,o})=>({l,a,b,p,c,o})),hold52:D.hold52||[]}}
function read66(){return JSON.parse(localStorage.getItem(historyKey66())||'{}')}
function write66(form,commit=false){
 const note=$('#note66');
 try{
 const data=read66(),now=Date.now();
 if(commit){
 const value=historyData66();
 if(data.latest&&JSON.stringify(data.latest.value)!==JSON.stringify(value))data.previous=data.latest;
 data.latest={value,time:now}
 }
 if(form!==undefined)data.form=form;
 localStorage.setItem(historyKey66(),JSON.stringify(data));
 if(note)note.textContent=(data.form?'填写草稿已存':'建设历史已存')+' · 本机 '+new Date(now).toLocaleString();
 if($('#recover66'))$('#recover66').hidden=!data.previous&&JSON.stringify(data.latest?.value)===JSON.stringify(historyData66())
 }catch{if(note)note.textContent='本机独立保存失败，请导出工程备份';else show('建设历史独立保存失败，请导出工程备份')}
}
function history50(){
 const routes=D.lines.filter(l=>!l.hidden&&l.p.filter(p=>p.s).length>1);
 if(!routes.length)return show('先画一条至少包含两站的线路，再来设置建设时间');
 const stops=l=>l.p.filter(p=>p.s).map(p=>p.s), month=v=>!v?0:+v.slice(0,4)*12+Number(v.slice(5))-1, date=m=>Math.floor(m/12)+'-'+String(m%12+1).padStart(2,'0');
 const opt=(i,v)=>'<option value="'+i+'">'+esc(v)+'</option>';
 const bounds=mapBounds(true,true),pad=Math.max(bounds.w,bounds.h)*.06+20;
 let box=[bounds.x-pad,bounds.y-pad,bounds.w+2*pad,bounds.h+2*pad],timer,at,dates=[],edit=-1;
 dialog('线网发展时间轴',`<div id="hist50"><section><div class="bar50" id="zoom521"><button id="minus50" title="缩小">−</button><button id="fit50">全图</button><button id="plus50" title="放大">＋</button><span id="pct50"></span><label id="major521"><input id="major50" type="checkbox"> 仅主要站名</label></div><svg id="scene50" preserveAspectRatio="xMidYMid meet"></svg><div class="bar50"><b id="score50"></b><label><input id="compare50" type="checkbox" checked> 叠加终版</label></div><div class="bar50"><button id="prev50">◀</button><button id="play50">播放</button><button id="next50">▶</button><input type="month" id="when50"><label><input id="only50" type="checkbox"> 仅运营</label></div><input id="range50" type="range" step="1"><div id="ends50"></div><small>滚轮缩放 · 拖动画面平移 · 双击复位　灰点线为规划，彩色虚线为在建</small></section>
 <aside><b>建设历史 · 本机独立保存</b><small id="note66" role="status"></small><button id="recover66" hidden>恢复本机记录</button><hr><b>① 生成分期草案</b><p>保留已排项目，只补空缺。新增区段从最后一期之后开始开通。</p><div class="bar50"><input type="number" id="start50" value="2030"><span>至</span><input type="number" id="end50" value="2060"></div>
 <select id="mode50"><option>稳健 · 中心优先</option><option>快速 · 多线并进</option><option>枢纽 · 铁路机场优先</option></select>
 <button id="auto50" class="primary">自动补齐建设历史</button>
 <button id="clear50">清空建设历史</button><hr><b>② 手动分期</b><p>选线路和首末站，沿站序分段。未安排区段暂不显示。</p>
 <select id="line50">`+routes.map((l,i)=>opt(i,l.name)).join('')+`</select><div class="bar50"><select id="from50"></select> → <select id="to50"></select></div>
 <label>规划<input type="month" id="plan50"></label><label>开工<input type="month" id="build50"></label><label>开通<input type="month" id="open50" value="2030-09"></label><button id="add50" class="primary">添加区段</button><button id="cancel50" hidden>取消编辑</button><p id="err50"></p><b>建设项目 · 点击修改</b><div id="list50"></div></aside></div>`);
 const el=k=>document.getElementById(k+'50'),events=()=>D.timeline||[],line=()=>routes[+el('line').value],svg=el('scene');
 
 let frame521=0;
 const watch521=new ResizeObserver(()=>schedule521());
 function schedule521(){
  if(!D.geo){el('pct').textContent=Math.round(box[2]/svg.viewBox.baseVal.width*100)+'%';return}if(frame521||!svg.isConnected)return;
  frame521=requestAnimationFrame(()=>{frame521=0;if(svg.isConnected&&modal.open)draw()})
 }
 function zoom521(f,x,y){
  let b=svg.viewBox.baseVal,p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM().inverse());
  f=clamp(b.width*f,box[2]/100,box[2]*3)/b.width;
  b.x+=(p.x-b.x)*(1-f);b.y+=(p.y-b.y)*(1-f);b.width*=f;b.height*=f;schedule521()
 }
 const reset=()=>{svg.setAttribute('viewBox',box.join(' '));schedule521()};reset();svg.ondblclick=reset;
 svg.onwheel=e=>{e.preventDefault();zoom521(e.deltaY>0?1.2:1/1.2,e.clientX,e.clientY)};
 const fingers=new Map();
 function gesture521(){
  let [a,b=a]=fingers.values();return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,len:Math.hypot(a.x-b.x,a.y-b.y)}
 }
 svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})};
 svg.onpointermove=e=>{
  if(!fingers.has(e.pointerId))return;
  let prev=gesture521();fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});let next=gesture521(),b=svg.viewBox.baseVal,k=svg.getScreenCTM().a;
  b.x-=(next.x-prev.x)/k;b.y-=(next.y-prev.y)/k;
  if(prev.len&&next.len)zoom521(prev.len/next.len,next.x,next.y);
  schedule521()
 };
 svg.onpointerup=svg.onpointercancel=svg.onlostpointercapture=e=>fingers.delete(e.pointerId);
 watch521.observe(svg);
 modal.addEventListener('close',()=>{watch521.disconnect();cancelAnimationFrame(frame521)},{once:true});
 const ctx521=document.createElement('canvas').getContext('2d');
 function geographicNames521(lines,counts,k,z,radius){
  if(!visible('labels')||z<.48)return '';
  const vb=svg.viewBox.baseVal,w=svg.clientWidth,h=svg.clientHeight,left=vb.x+vb.width/2-w/2/k,top=vb.y+vb.height/2-h/2/k;
  const ends=new Set(),neighbors=new Map(),linked=new Set(D.links.flatMap(q=>[q.a,q.b]));
  for(let l of lines){
   const ss=stops(l);if(!ss.length)continue;
   const id=l.id.slice(0,l.id.lastIndexOf('_'));
   for(let s of [ss[0],ss.at(-1)]){const key=id+':'+s;if(neighbors.has(key))ends.delete(key);else ends.add(key);neighbors.set(key,true)}
  }
  const terminal=new Set([...ends].map(key=>key.slice(key.indexOf(':')+1)));
  const nodes=[],occupied=[],out=[];
  const small=w<490,baseSize=clamp((D.sizing?.font||13)*Math.pow(z,.15),11,18);
  for(let [id,ls] of counts){
   const p=S(id),x=(p.x-left)*k,y=(p.y-top)*k;
   if(x<0||y<0||x>w||y>h)continue;
   const transfer=ls.size>1||linked.has(id),rank=keyStation(p)?0:transfer?1:terminal.has(id)?2:3;
   const r=radius*(transfer?2.25:1.25)+1;
   nodes.push({p,x,y,r,rank,transfer,id});
   occupied.push([x-r,y-r,x+r,y+r])
  }
  nodes.sort((a,b)=>a.rank-b.rank||a.p.name.length-b.p.name.length);
  const font='"Microsoft YaHei UI","PingFang SC",sans-serif';
  for(let {p,x,y,r,rank,transfer,id} of nodes){
   if((D.only&&!transfer&&rank!==0)||rank===3&&(z<(small?2:1.35)||el('major').checked)||!p.name)continue;
   const fs=Math.round(baseSize+(rank===0?1:rank===3?-1:0)),weight=rank<2?700:500;
   ctx521.font=weight+' '+fs+'px '+font;
   const tw=Math.ceil(ctx521.measureText(p.name).width)+6,th=fs+7;
   let best=null;
   search: for(let gap of (rank===0?[3,10,19,26,34]:rank<3?[3,10,19]:[3]))for(let [sx,sy] of [[1,0],[-1,0],[0,-1],[0,1],[1,-1],[-1,1],[1,1],[-1,-1]]){
    let cx=x+sx*(tw/2+r+gap),cy=y+sy*(th/2+r+gap),a=cx-tw/2,b=cy-th/2,c=a+tw,d=b+th;
    if(a<2||b<2||c>w-2||d>h-2||occupied.some(t=>a<t[2]+2&&c>t[0]-2&&b<t[3]+2&&d>t[1]-2))continue;
    best={a,b,c,d,cx,cy,gap,sx,sy};break search
   }
   if(!best)continue;
   let {a,b,c,d,cx,cy,gap,sx,sy}=best;occupied.push([a,b,c,d]);
   if(gap>10)out.push('<path stroke="#74859c" stroke-width="0.9" d="M'+x+' '+y+'L'+(cx-sx*tw/2)+' '+(cy-sy*th/2)+'"/>');
   out.push('<text data-level="'+rank+'" x="'+cx+'" y="'+(cy+fs*.345)+'" font-size="'+fs+'" font-weight="'+weight+'" text-anchor="middle" stroke="'+D.style.bg+'" stroke-width="3" stroke-linejoin="round" paint-order="stroke fill" fill="'+(p.ink||D.style.color)+'">'+esc(p.name)+'</text>')
  }
  return '<g id="names521" transform="translate('+left+' '+top+') scale('+(1/k)+')" font-family="Microsoft YaHei UI,PingFang SC,sans-serif">'+out.join('')+'</g>'
 }

el('major').onchange=draw;$('#major521').style.display=D.geo?'flex':'none';el('fit').onclick=reset;
 for(const [name,f] of [['minus',1.45],['plus',1/1.45]])el(name).onclick=()=>{let b=svg.getBoundingClientRect();zoom521(f,b.left+b.width/2,b.top+b.height/2)};
 function options(){let l=line(),s=stops(l),html=s.map((id,i)=>opt(i,(i+1)+' '+S(id).name)).join('');el('from').innerHTML=html;el('to').innerHTML=html+(l.closed?opt(s.length,'回到 '+S(s[0]).name):'');el('to').selectedIndex=el('to').options.length-1}
 
 el('to').parentElement.insertAdjacentHTML('afterend','<select id="way50"></select><p id="via50"></p><details><summary>暂缓开站 · 列车通过不停</summary><select id="stop50"></select><label>另行开通<input type="month" id="later50"></label><small>留空表示一直不停。仅影响当前线路。</small><div class="bar50"><button id="hold50">应用暂缓</button><button id="normal50">恢复随线开通</button></div><p id="holds50"></p></details>');
 function holds(){
 let s=stops(line()),v=el('stop').value;el('stop').innerHTML=s.map((id,i)=>opt(i,S(id).name)).join('');if(s[v])el('stop').value=v;
 el('holds').textContent=(D.hold52||[]).filter(q=>q.l===line().id).map(q=>S(q.s)?.name+' · '+(q.o?date(q.o):'暂缓')).join('，')||'本站随线路开通';
 el('stop').onchange=()=>{let q=D.hold52?.find(q=>q.l===line().id&&q.s===stops(line())[+el('stop').value]);el('later').value=q?.o?date(q.o):''};el('stop').onchange()
 }
 function defer(on){let l=line().id,s=stops(line())[+el('stop').value],o=el('later').value?month(el('later').value):0;
 change(()=>{D.hold52=(D.hold52||[]).filter(q=>q.s!==s||q.l!==l);if(on)D.hold52.push({l,s,o})});holds();refresh(at)}
 el('hold').onclick=()=>defer(true);el('normal').onclick=()=>defer(false);
 function ring(keep=false){
 let l=line(),s=stops(l),n=s.length,a=+el('from').value,b=+el('to').value%n,len=(b-a+n)%n||n,way=el('way');
 way.hidden=!l.closed||a===b;
 let pts=s.map(id=>S(id)),clock=pts.reduce((v,p,i)=>{let q=pts[(i+1)%n];return v+p.x*q.y-p.y*q.x},0)>0;
 if(keep!=='way'){
 way.innerHTML=opt('forward',(clock?'顺时针':'逆时针')+' · '+len+' 区间')+opt('reverse',(clock?'逆时针':'顺时针')+' · '+(n-len)+' 区间');
 way.value=l.closed&&a!==b&&!keep&&len>n/2?'reverse':'forward'
 }
 let rev=l.closed?way.value==='reverse':a>b,k=l.closed?(rev?n-len:len):Math.abs(a-b);
 el('via').textContent=(k===n?'整环 · ':'')+Array.from({length:k+1},(_,i)=>S(s[(a+n+(rev?-i:i))%n]).name).join(' → ')
 }
 el('line').onchange=()=>{options();holds();ring()};el('from').onchange=()=>{if(line().closed&&+el('to').value===stops(line()).length)el('to').value='0';ring()};el('to').onchange=()=>ring();el('way').onchange=()=>ring('way');el('line').onchange();


 function indices(l,e){let s=stops(l),a=s.indexOf(e.a),b=s.indexOf(e.b);if(a<0||b<0)return [0,0];if(l.closed&&(a>b||a===b))b+=s.length;return [Math.min(a,b),Math.max(a,b)]}
 function draw(){
 const k=svg.getScreenCTM()?.a||1,z=box[2]/svg.viewBox.baseVal.width,sz=D.sizing||{},radius=clamp((sz.radius||4)*.65*z**.26,1.6,6),lw=D.geo?clamp((sz.line||5)*.59*z**.25,1.1,8)/(9*k):1;
 const draft=!events().length,lines=[],ids=new Set(),stations=new Set();let ghost='',km=0,hasKm=false;
 for(let l of routes){
 let ix=l.p.flatMap((p,i)=>p.s?[i]:[]),n=ix.length,ph=Array(n-1+Number(l.closed)).fill(draft?3:0);
 for(const e of events().filter(e=>e.l===l.id)){
 let [a,b]=indices(l,e),v=at>=e.o?3:e.c&&at>=e.c?2:e.p&&at>=e.p?1:0;
 for(let i=a;i<b;i++)ph[i%n]=v
 }
 const slice=(path,a,b)=>{let I=path.flatMap((p,i)=>p.s?[i]:[]);return b===n?[...path.slice(I[a]),...path.slice(0,I[0]+1)]:path.slice(I[a],I[b]+1)};
 for(let a=0,b;a<ph.length;a=b){
 b=a+1;while(b<ph.length&&ph[b]===ph[a])b++;
 if(!ph[a])continue;
 let p=slice(l.p,a,b);
 if(ph[a]<3){if(!el('only').checked)ghost+='<path d="'+pathFor(p.map(pt),l.radius,false)+'" stroke="'+(ph[a]===2?l.color:'#9aa8bc')+'" stroke-width="'+l.width*.78*lw+'" fill="none" stroke-dasharray="'+(ph[a]===2?18*lw+' '+9*lw:4*lw+' '+7*lw)+'"/>';continue}
 let part={...l,p,other:l.other?.length?slice(l.other,a,b):undefined,closed:false,phase:'open',dash:'solid',id:l.id+'_'+a};
 let dist=km45(part);if(dist!=null){km+=dist;hasKm=true}
 part.p=p.map(q=>!draft&&q.s&&!serves52(l.id,q.s,at)?{x:S(q.s).x,y:S(q.s).y}:q);lines.push(part);ids.add(l.id);part.p.forEach(q=>{if(q.s)stations.add(q.s)})
 }}
 let orig=D;
 try{
 D={...orig,lines,geo:orig.geo,smart:false,preview521:orig.geo?{dot:radius/(5.5*k),line:lw,offset:1,label:1}:null,links:orig.links.filter(k=>stations.has(k.a)&&stations.has(k.b)),layout:{...orig.layout,legend:false,...(orig.geo?{stream:'off'}:{})},layers:{...orig.layers,...(orig.geo?{labels:{hidden:true},texts:{hidden:true}}:{}),badges:{hidden:true}},water:false};
 const counts=new Map();for(let l of lines)for(let s of stops(l)){if(!counts.has(s))counts.set(s,new Set());counts.get(s).add(l.name+'-'+l.id.split('_').slice(0,-1).join('_'))}
 const transfers=[...stations].filter(s=>counts.get(s).size>1||D.links.some(k=>k.a===s||k.b===s)).length;
 svg.style.background=D.style.bg;
 let ref='';
 if(!draft&&el('compare').checked){
 ref='<g opacity=".23">'+routes.map(l=>'<path fill="none" stroke="'+l.color+'" stroke-width="'+l.width*lw+'" d="'+pathFor(l.p.map(pt),l.radius,l.closed)+'"/>').join('')+[...new Set(routes.flatMap(stops))].map(id=>{const q=S(id);return '<circle cx="'+q.x+'" cy="'+q.y+'" r="'+(orig.geo?radius/k:D.style.station)+'" stroke-width="'+(orig.geo?.8/k:1)+'" stroke="'+D.style.color+'" fill="white"><title>'+esc(q.name)+'</title></circle>'}).join('')+'</g>'
 }
 const art521=lines.length?artwork(true):'';
 D.layers=orig.layers;
 svg.innerHTML=ref+ghost+art521+(orig.geo?geographicNames521(lines,counts,k,z,radius):'');
 el('pct').textContent=Math.round(z*100)+'%';
 el('score').textContent=(draft?'完整线网预览 · 先生成或添加项目　':'')+ids.size+' 条运营线路　'+stations.size+' 站　'+transfers+' 换乘'+(hasKm?'　'+km.toFixed(1)+' km':'');
 }finally{D=orig}
 el('ends').innerHTML=routes.filter(l=>ids.has(l.id)||el('compare').checked).map(l=>'<span style="opacity:'+(ids.has(l.id)?1:.45)+';background:'+l.color+';color:white;border-radius:4px;padding:2px 6px;margin:2px;display:inline-block">'+esc(l.name)+'</span>').join('');for(let k of ['range','play','prev','next','when'])el(k).disabled=draft;el('range').value=at;el('when').value=date(at)
 }
 function stop(){clearInterval(timer);timer=null;el('play').textContent='播放'}
 modal.addEventListener('close',stop,{once:true});
 function go(t){at=clamp(t,+el('range').min,+el('range').max);draw()}
 el('range').oninput=e=>{stop();go(+e.target.value)};el('when').onchange=e=>{if(e.target.value)go(month(e.target.value))};el('only').onchange=()=>{if(el('only').checked)el('compare').checked=false;draw()};el('compare').onchange=draw;
 el('clear').onclick=()=>{if(events().length&&confirm('清空所有建设项目？线路和车站会保留。关闭时间轴后可撤销。'))save([])};
 const keys=['plan','build','open'];
 function syncDates(){
 for(const k of keys){
 const v=el(k).value,y=+v.slice(0,4),year=el(k+'Y');
 year.placeholder=el('start').value;
 year.value=y||'';el(k+'M').value=v?+v.slice(5):'';
 }}
 keys.forEach((k,i)=>{
 const v=el(k);v.type='hidden';v.insertAdjacentHTML('afterend','<input type="number" min="1000" max="9999" aria-label="年份" id="'+k+'Y50"><select aria-label="月份" id="'+k+'M50">'+opt('','月份')+Array.from({length:12},(_,j)=>opt(j+1,(j+1)+'月')).join('')+'</select>');
 el(k+'Y').onchange=el(k+'M').onchange=ev=>{
 let y=+el(k+'Y').value||+(el(keys[i-1])?.value||el('start').value).slice(0,4),m=+el(k+'M').value||1;
 v.value=ev.target.value?date(y*12+m-1):'';
 if(v.value)for(let j=i+1;j<3;j++){if(edit>=0&&month(el(keys[j]).value)>month(el(keys[j-1]).value))continue;el(keys[j]).value=date(month(el(keys[j-1]).value)+1)}
 syncDates()
 }
 });syncDates();
 el('plan').parentElement.insertAdjacentHTML('beforebegin','<div class="bar50"><button id="lastDate50">沿用上期</button><button id="yearAfter50">晚一年</button><button id="yearBefore50">早一年</button></div><small>直接输入年份，或点月份沿用首年。规划后自动顺推两个月。</small>');
 const shift=n=>{let t=events().at(-1),a=+el('start').value*12;
 keys.forEach((k,i)=>{let v=n?month(el(k).value):[t?.p,t?.c,t?.o][i];el(k).value=date((v||a+i)+12*n)});syncDates()};
 el('lastDate').onclick=()=>shift(0);el('yearAfter').onclick=()=>shift(1);el('yearBefore').onclick=()=>shift(-1);
 el('next').onclick=()=>go(dates.find(d=>d>at)??at);el('prev').onclick=()=>go([...dates].reverse().find(d=>d<at)??at);
 el('play').onclick=()=>{if(timer)return stop();if(at>=dates.at(-1))go(dates[0]);el('play').textContent='暂停';timer=setInterval(()=>{el('next').click();if(at>=dates.at(-1))stop()},1100)};
 function refresh(t){
 stop();let es=events();dates=[...new Set(es.flatMap(e=>[e.p,e.c,e.o]).concat((D.hold52||[]).map(q=>q.o)).filter(Boolean))].sort((a,b)=>a-b);
 if(!dates.length)dates=[24360,24720];
 let r=el('range');r.min=dates[0]-1;r.max=dates.at(-1);el('ends').textContent=date(+r.min)+' — '+date(+r.max);
 el('list').innerHTML=es.map((e,i)=>({e,i})).sort((a,b)=>a.e.o-b.e.o).map(({e,i})=>'<div><button data-edit="'+i+'">'+date(e.o)+' · '+esc(D.lines.find(l=>l.id===e.l)?.name)+'<br>'+esc(S(e.a)?.name)+' → '+esc(S(e.b)?.name)+'</button><button data-del="'+i+'" title="移除">×</button></div>').join('')||'<p>还没有项目，先点上方自动生成。</p>';
 go(t??+r.max)
 }
 function save(es,t){change(()=>{D.timeline=es;if(!es.length)D.hold52=[]});holds();el('cancel').onclick();refresh(t)}
 el('cancel').onclick=()=>{write66(null);edit=-1;el('add').textContent='添加区段';el('cancel').hidden=true;el('err').textContent=''};
 el('list').onclick=ev=>{let b=ev.target.closest('button');if(!b)return;let i=+(b.dataset.edit??b.dataset.del),e=events()[i];if(b.hasAttribute('data-del'))return save(events().filter((_,k)=>k!==i),at);
 let j=routes.findIndex(l=>l.id===e.l);if(j<0)return;
 edit=i;el('line').value=j;options();let [a,z]=indices(line(),e);el('from').value=a;el('to').value=z>stops(line()).length?z-stops(line()).length:z;ring(true);
 for(let [k,v] of [['plan',e.p],['build',e.c],['open',e.o]])el(k).value=v?date(v):'';
 syncDates();el('cancel').hidden=false;el('add').textContent='保存修改';el('line').scrollIntoView({block:'center'});stop();go(e.o)};
 const err=s=>el('err').textContent=s;
 el('add').onclick=()=>{
 let l=line(),s=stops(l),a=+el('from').value,b=+el('to').value,[p,c,o]=['plan','build','open'].map(k=>month(el(k).value)||0);
 if((a===b&&!(l.closed&&a===0))||o<12000||o>=120000||(p&&(!c||p>=c))||(c&&c>=o))return err('请选择不同的站，并按规划、开工、开通的顺序填写日期。');
 let e={l:l.id,a:s[a],b:s[b%s.length],p,c,o};if(l.closed&&el('way').value==='reverse')[e.a,e.b]=[e.b,e.a];let es=events().filter((_,i)=>i!==edit);
 const edges=q=>{let [x,y]=indices(l,q);return Array.from({length:y-x},(_,i)=>(i+x)%s.length)};
 if(es.some(q=>q.l===l.id&&edges(q).some(i=>edges(e).includes(i))))return err('区段已安排，请点击下方对应项目修改或移除。');
 save([...es,e],o)
 };
 el('auto').onclick=()=>{
 let y=+el('start').value,z=+el('end').value,mode=el('mode').selectedIndex;
 if(y<1000||z>9999||y>z)return err('请检查首末年份');
 const existing=events().slice(),last=existing.reduce((m,e)=>Math.max(m,e.o),0),firstMonth=Math.max(y*12+8,last+1),lastMonth=Math.max(z*12+8,firstMonth);
 
 const pts50=routes.flatMap(l=>stops(l).map(S)),midX=pts50.map(q=>q.x).sort((a,b)=>a-b)[pts50.length>>1],midY=pts50.map(q=>q.y).sort((a,b)=>a-b)[pts50.length>>1],jobs=[];
 for(let l of routes){let s=stops(l),n=s.length-1+Number(l.closed),m=Math.ceil(n/8);
 const taken=new Set();for(const e of existing.filter(e=>e.l===l.id)){const [u,v]=indices(l,e);for(let k=u;k<v;k++)taken.add(k%s.length)}
 for(let pos=0;pos<n;){if(taken.has(pos)){pos++;continue}let a=pos;while(pos<n&&!taken.has(pos)&&pos-a<8)pos++;let b=pos,group=[...s,s[0]].slice(a,b+1);
 let score=group.reduce((v,id)=>{let q=S(id);return v+Math.hypot(q.x-midX,q.y-midY)/Math.max(box[2],box[3])-(isX(id)?.14:0)-(hub410(q)?mode===2?2:.1:0)},0)/group.length;
 jobs.push({l:l.id,a:s[a],b:s[b%s.length],score})}}
 jobs.sort((a,b)=>a.score-b.score);
 if(!jobs.length)return err('所有区段均已安排，已有项目保持不变。');
 if(last&&firstMonth>z*12+11)return err('请将末年调至已安排的最后一期之后。');const extra=jobs.map(({score,...e},i)=>{let t=i/Math.max(1,jobs.length-1),o=firstMonth+Math.round((lastMonth-firstMonth)*(mode===1?jobs.length<=3?t:Math.floor(i/3)/Math.max(1,Math.floor((jobs.length-1)/3)):mode===0?Math.sqrt(t):t));return {...e,o,p:o-60,c:o-36}});save([...existing,...extra],extra[0].o);show("保留 "+existing.length+" 个项目，新增 "+extra.length+" 个项目")
 };
 refresh()
 const fields66=['start','end','mode','from','to','way','stop','later',...keys.flatMap(k=>[k,k+'Y',k+'M'])];
 function draft66(){
 el('cancel').hidden=false;
 const values=Object.fromEntries(fields66.map(k=>[k,el(k)?.value]));
 for(const k of keys){const y=+values[k+'Y'],m=+values[k+'M'];if(y>=1000&&y<=9999&&m)values[k]=date(y*12+m-1)}
 const ids=stops(line());values.fromId=ids[+values.from];values.toId=ids[+values.to%ids.length];values.stopId=ids[+values.stop];values.loopEnd=+values.to===ids.length;
 write66({l:line().id,values,editing:events()[edit]||null,time:Date.now()})
 }
 const panel66=$('#hist50 aside');
 for(const type of ['input','change'])panel66.addEventListener(type,e=>{if(fields66.concat('line').some(k=>el(k)===e.target))draft66()});
 panel66.addEventListener('click',e=>{if(e.target.closest('#lastDate50,#yearAfter50,#yearBefore50'))draft66()});
 function restoreForm66(f){
 let idx=routes.findIndex(l=>l.id===f.l);if(idx<0)return;
 el('line').value=idx;el('line').onchange();
 for(const k of fields66)if(el(k)&&f.values[k]!=null)el(k).value=f.values[k];
 const ids=stops(line());
 for(const k of ['from','to','stop']){
 const n=ids.indexOf(f.values[k+'Id']);if(n>=0)el(k).value=k==='to'&&f.values.loopEnd&&n===0?ids.length:n
 }
 ring('way');edit=f.editing?events().findIndex(e=>JSON.stringify(e)===JSON.stringify(f.editing)):-1;
 el('cancel').hidden=false;el('add').textContent=edit<0?'添加区段':'保存修改';
 $('#note66').textContent='已续填本机草稿 · '+new Date(f.time).toLocaleString()
 }
 function loadHistory66(){
 const data=read66(),same=JSON.stringify(data.latest?.value)===JSON.stringify(historyData66());
 const copy=same?data.previous:data.latest;
 $('#recover66').hidden=!copy;
 if(!copy)return show('当前已是本机最新记录');
 if(!confirm('恢复 '+new Date(copy.time).toLocaleString()+' 的 '+copy.value.timeline.length+' 个项目及暂缓开站安排？仅替换建设历史，关闭时间轴后可撤销。'))return;
 const valid=q=>D.lines.find(l=>l.id===q.l);
 if(copy.value.timeline.some(q=>!valid(q)||![q.a,q.b].every(id=>stops(valid(q)).includes(id)))||copy.value.hold52.some(q=>!valid(q)||!stops(valid(q)).includes(q.s)))return err('当前工程线路或车站不匹配，未覆盖。');
 change(()=>Object.assign(D,clone(copy.value)));el('cancel').onclick();holds();refresh()
 }
 $('#recover66').onclick=()=>{try{loadHistory66()}catch{err('无法读取本机记录')}};
 try{
 const data=read66(),same=JSON.stringify(data.latest?.value)===JSON.stringify(historyData66());
 $('#recover66').hidden=!data.previous&&(!data.latest||same);
 if(data.latest)$('#note66').textContent=(same?'本机已存 · ':'另有本机记录 · ')+new Date(data.latest.time).toLocaleString();
 else write66(undefined,true);
 if(data.form)restoreForm66(data.form)
 }catch{$('#note66').textContent='本机存储不可用，请导出工程备份'}
}
$('#topStyle').insertAdjacentHTML('afterend','<button id="history50" title="设置建设区段并播放发展历史">时间轴</button>');
$('#history50').onclick=history50;


function tabs53(active){
 return '<nav class="tabs53">'+[['home','线网概览'],['diagnose','诊断报告'],['path','路径规划'],['iso','等时圈'],['net','网络拓扑'],['year','历年统计']].map(([k,t])=>'<button data-tab53="'+k+'" aria-pressed="'+(active===k)+'">'+t+'</button>').join('')+'</nav>'
}
function network51(){
 const ls=D.lines.filter(l=>l.p.some(q=>q.s)),ids=[...new Set(ls.flatMap(l=>l.p.filter(q=>q.s).map(q=>q.s)))];
 if(!ids.length)return show('请先添加车站');
 const issues=[],warn=(id,msg)=>issues.push({id,msg}),names=new Map(),codes=new Set(),rows=[],points=new Map(),geo=id=>D.geo?S(id):S(id).alt;
 let total=0,count=0,pairs=0,transfers=0;
 const located=!!D.map&&ids.every(id=>geo(id)),factor=located?40075016.686*Math.cos(unprojectPoint(geo(ids[0])).lat*Math.PI/180)/(256*2**D.map.z):1;
 const distM=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)*factor;
 for(let id of ids){
 const p=S(id),name=p.name.trim();points.set(id,located?geo(id):p);
 if(isX(id))transfers++;
 if(names.has(name))warn(id,'重名车站 · '+name);names.set(name,id)
 }
 for(let l of ls){
 const st=l.p.filter(v=>v.s).map(v=>v.s),km=km45(l),n=st.length-1+Number(l.closed);
 if(km!=null){total+=km;count++;pairs+=n}
 rows.push('<tr><td><b style="color:'+l.color+'">●</b> '+esc(l.name)+(l.railMode?' · '+esc(l.railMode):'')+'</td><td>'+st.length+'</td><td>'+(km==null?'—':km.toFixed(2))+'</td><td>'+(km!=null&&n?(km/n).toFixed(2):'—')+'</td></tr>');
 if(codes.has(l.code))warn(st[0],'线路编号重复 · '+l.name);codes.add(l.code);
 if(st.length<2)warn(st[0],'不足两站 · '+l.name);
 if(ls.length>1&&!st.some(isX))warn(st[0],'没有换乘 · '+l.name);
 if(km!=null&&located){
 let arr=D.geo?l.p:l.other,last=null,len=0,prev;
 for(const v of l.closed?[...arr,arr[0]]:arr){
 let p=v.s?geo(v.s):v;if(prev)len+=distM(p,prev);prev=p;
 if(v.s){if(last&&(len<350||len>5000))warn(v.s,l.name+' · '+S(last).name+' → '+S(v.s).name+' 约 '+(len/1000).toFixed(2)+' km');last=v.s;len=0}
 }
 }
 }
 if(located)for(let i=0;i<ids.length;i++)for(let j=0;j<i;j++){const a=ids[i],b=ids[j];if(distM(geo(a),geo(b))<180&&!D.links.some(k=>k.a===a&&k.b===b||k.a===b&&k.b===a))warn(a,'相距不足 180 米 · '+S(a).name+' / '+S(b).name)}
 const card=(k,v)=>'<div>'+k+'<b>'+v+'</b></div>';
 dialog('线网分析','<div id="net51">'+tabs53('home')+'<small>完整工程 · 含规划与隐藏线路，共线里程按各线分别累计</small><div id="stats51">'+card('线路 / 去重车站',ls.length+' / '+ids.length)+card('换乘站 · 占比',transfers+' · '+Math.round(transfers/ids.length*100)+'%')+card('已测里程 km',count?total.toFixed(1):'—')+card('平均站距 km',pairs?(total/pairs).toFixed(2):'—')+'</div><div id="body51"><div><p><b>车站覆盖</b>　<select id="radius51"><option>300</option><option>500</option><option selected>800</option><option>1000</option><option>1500</option></select> 米　<button id="reset51">全图</button></p><svg id="map51"></svg><p id="area51"></p><small>滚轮缩放，拖动平移。覆盖按直线半径估算，重叠区域只计一次，不代表实际步行范围。</small></div><div><p><b>例行检查 · '+issues.length+' 项</b>　点击定位</p><div id="list51">'+(issues.map((q,i)=>'<button data-issue="'+i+'">'+esc(q.msg)+'</button>').join('')||'未发现明显异常')+'</div><small>提示阈值为站距小于 350 米或大于 5 公里、独立站点间距小于 180 米。可按实际规划判断。</small></div></div><details><summary>逐线统计 · 已测 '+count+' / '+ls.length+' 条</summary><table><tr><th>线路</th><th>站数</th><th>里程 km</th><th>均距 km</th></tr>'+rows.join('')+'</table></details></div>');
 modal.querySelectorAll('[data-tab53]').forEach(b=>b.onclick=()=>{if(b.dataset.tab53!=='home')analysis52(b.dataset.tab53)});const svg=$('#map51'),pts=[...points.values()],xs=pts.map(q=>q.x),ys=pts.map(q=>q.y),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
 const paths=ls.map(l=>{let path=located&&!D.geo?l.other:l.p;if(!path||!path.length)path=l.p.filter(q=>q.s);return '<path fill="none" stroke="'+l.color+'" stroke-width="3" vector-effect="non-scaling-stroke" d="'+pathFor(path.map(q=>q.s?points.get(q.s):q).filter(Boolean),0,l.closed)+'"/>'}).join('');
 let r;
 function reset(){let pad=Math.max(1,r*1.2,w*.04,h*.04);svg.setAttribute('viewBox',[x-pad,y-pad,w+2*pad,h+2*pad].join(' '))}
 function paint(){
 r=located?+$('#radius51').value/factor:0;
 const circles=(rad,fill)=>'<g fill="'+fill+'">'+pts.map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="'+rad+'"/>').join('')+'</g>';
 svg.innerHTML=(located?circles(r,'#98e3ce'):'')+paths+circles(Math.max(w,h,r*2,1)/320,'#18375b')+'<g id="pin51"></g>';reset();
 if(!located){$('#radius51').disabled=true;$('#area51').textContent='请先在地理图中校准站位，才能计算覆盖面积和站距。';return}
 let area=0;
 for(let p of pts)for(let j=0;j<100;j++){
 let dy=(j+.5)*r/50-r,dx=Math.sqrt(r*r-dy*dy),a=p.x-dx,b=p.x+dx,parts=[[a,b]];
 for(let q of pts){if(q===p)break;if(Math.abs(q.x-p.x)>=2*r)continue;let t=r*r-(p.y+dy-q.y)**2;if(t<=0)continue;let m=q.x-Math.sqrt(t),n=q.x+Math.sqrt(t);parts=parts.flatMap(([u,v])=>[[u,Math.min(v,m)],[Math.max(u,n),v]].filter(([u,v])=>v>u));if(!parts.length)break}
 for(let [u,v] of parts)area+=(v-u)*r/50
 }
 $('#area51').textContent='去重覆盖约 '+(area*factor*factor/1e6).toFixed(2)+' km²'+(D.map.estimated?' · 坐标未经校准':'')
 }
 $('#reset51').onclick=reset;$('#radius51').onchange=paint;paint();
 svg.onwheel=e=>{e.preventDefault();let b=svg.viewBox.baseVal,f=e.deltaY>0?1.2:1/1.2,p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());b.x+=(p.x-b.x)*(1-f);b.y+=(p.y-b.y)*(1-f);b.width*=f;b.height*=f};
 svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);let a=e.clientX,b=e.clientY;svg.onpointermove=v=>{let box=svg.viewBox.baseVal,k=svg.getScreenCTM().a;box.x-=(v.clientX-a)/k;box.y-=(v.clientY-b)/k;a=v.clientX;b=v.clientY}};svg.onlostpointercapture=()=>svg.onpointermove=null;
 $('#list51').onclick=e=>{let q=issues[e.target.dataset.issue];if(!q)return;let p=points.get(q.id),d=Math.max(r*3,w/24,h/24,1);svg.setAttribute('viewBox',[p.x-d,p.y-d,2*d,2*d].join(' '));$('#pin51').innerHTML='<circle cx="'+p.x+'" cy="'+p.y+'" r="'+d*.09+'" fill="none" stroke="#ed4537" stroke-width="'+d*.02+'"/><text x="'+p.x+'" y="'+(p.y-d*.14)+'" font-size="'+d*.11+'" text-anchor="middle" stroke="white" stroke-width="'+d*.02+'" paint-order="stroke">'+esc(S(q.id).name)+'</text>'}
}
$('#history50').insertAdjacentHTML('afterend','<button id="analysis51">线网分析</button>');
$('#analysis51').onclick=network51;


function serves52(l,s,t){let q=D.hold52?.find(q=>q.l===l&&q.s===s);return !q||!!q.o&&q.o<=t}
function edges52(){
 const out=[];
 for(const l of D.lines){
 const ss=l.p.filter(p=>p.s).map(p=>p.s),n=ss.length;
 if(n<2)continue;
 const path=D.geo?l.p:l.other,ok=path&&path.filter(p=>p.s).map(p=>p.s).join()===ss.join()&&D.map;
 const idx=ok?path.flatMap((v,i)=>v.s?[i]:[]):[];
 for(let i=0;i<n-1+Number(l.closed);i++){
 let a=ss[i],b=ss[(i+1)%n],km=null;
 if(ok){let p=i+1===n?[...path.slice(idx[i]),...path.slice(0,idx[0]+1)]:path.slice(idx[i],idx[i+1]+1);km=km45({...l,p,other:p,closed:false})}
 let event=D.timeline?.find(e=>{if(e.l!==l.id)return false;let x=ss.indexOf(e.a),y=ss.indexOf(e.b);if(x<0||y<0)return false;return l.closed&&x>=y?i>=x||i<y:i>=Math.min(x,y)&&i<Math.max(x,y)});
 out.push({l,a,b,km,o:event?.o})
 }
 }
 return out
}
function analysis52(initial='path'){
 const edges=edges52(),epochs=[...new Set([...edges.map(e=>e.o),...(D.hold52||[]).map(q=>q.o)].filter(Boolean))].sort((a,b)=>a-b);
 const name=id=>esc(S(id)?.name),fmt=t=>Math.floor(t/12)+'-'+String(t%12+1).padStart(2,'0');
 dialog('线网分析','<div id="a52">'+tabs53(initial)+'<div id="period52">分析范围 <select id="at52"><option value="full">完整规划</option><option value="live">当前运营标记</option>'+epochs.map(t=>'<option value="'+t+'">'+fmt(t)+' 已开通</option>').join('')+'</select></div><div id="out52"></div></div>');
 
 let mode=initial,holder=$('#out52'),source='',target='',speed=35,penalty=4,metric='best';
 function build(t){
 let adj=new Map(),by=new Map(),ls=new Set(),km=0,miss=0,arcs=[];
 function add(a,b,line,k,walk=false){
 if(!adj.has(a))adj.set(a,[]);
 adj.get(a).push({to:b,line,k,walk})
 }
 function stop(id,l){if(!by.has(id))by.set(id,new Set());by.get(id).add(l)}
 for(let e of edges){
 if(t==='live'?e.l.phase&&e.l.phase!=='open':t!=='full'&&(!e.o||e.o>t))continue;
 const l=e.l.id,a=l+'|'+e.a,b=l+'|'+e.b;
 for(let id of [e.a,e.b])if(t==='full'||serves52(l,id,t==='live'?0:t))stop(id,l);
 add(a,b,l,e.km);add(b,a,l,e.km);ls.add(l);arcs.push(e);km+=e.km||0;if(e.km==null)miss++
 }
 for(let [id,set] of by)for(let a of set)for(let b of set)if(a!==b)add(a+'|'+id,b+'|'+id,b,0,true);
 for(let q of D.links)for(let a of by.get(q.a)||[])for(let b of by.get(q.b)||[]){add(a+'|'+q.a,b+'|'+q.b,b,0,true);add(b+'|'+q.b,a+'|'+q.a,a,0,true)}
 return {adj,by,ls,km,miss,arcs}
 }
 function run(){
 modal.querySelectorAll('[data-tab53]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab53===mode));
 $('#period52').hidden=mode==='year';
 if(mode==='year'){
 if(!epochs.length){holder.innerHTML='<p>请先在时间轴添加建设项目。</p>';return}
 let a=Math.floor(epochs[0]/12),b=Math.floor(epochs.at(-1)/12),last=0,max=build(epochs.at(-1)).km||1;
 let years=b-a<300?Array.from({length:b-a+1},(_,i)=>a+i):[...new Set(epochs.map(t=>Math.floor(t/12)))];
 holder.innerHTML='<p>按年末统计 · 共线里程分线累计，未安排开通的区段不计。</p><table><tr><th>年份</th><th>线路</th><th>车站</th><th>新增 km</th><th>累计 km</th></tr>'+years.map(y=>{let g=build(y*12+11),inc=g.km-last;last=g.km;return '<tr><td>'+y+'</td><td>'+g.ls.size+'</td><td>'+g.by.size+'</td><td>'+(g.miss?'—':inc.toFixed(1))+'</td><td>'+(g.miss?'—':g.km.toFixed(1)+' <i style="width:'+Math.round(g.km/max*55)+'%"></i>')+'</td></tr>'}).join('')+'</table>';return
 }
 let g=build($('#at52').value),ids=[...g.by.keys()];
 if(!ids.length){holder.textContent='此范围没有开放车站，请切换分析范围。';return}
 if(mode==='diagnose')return diagnose69(g,ids,holder);
 if(mode==='net'){
 const G=new Map(ids.map(id=>[id,new Set()]));
 for(let id of ids)for(let l of g.by.get(id)){
 let queue=[l+'|'+id],seen=new Set(queue);
 for(let u of queue)for(let e of g.adj.get(u)||[]){if(seen.has(e.to))continue;seen.add(e.to);let s=e.to.split('|')[1];if(g.by.get(s)?.has(e.line))G.get(id).add(s);else queue.push(e.to)}
 }
 
 let totalX=0,nX=0;
 for(let id of ids){let costs=new Map(),todo=[];for(let l of g.by.get(id)){let k=l+'|'+id;costs.set(k,0);todo.push(k)}
 for(let u of todo)for(let e of g.adj.get(u)||[]){let c=costs.get(u)+Number(e.walk);if(c<(costs.get(e.to)??Infinity)){costs.set(e.to,c);todo.push(e.to)}}
 for(let dest of ids)if(dest!==id){let c=Math.min(...[...g.by.get(dest)].map(l=>costs.get(l+'|'+dest)??Infinity));if(isFinite(c)){totalX+=c;nX++}}}
 let scores=new Map(ids.map(id=>[id,0])),diam=0,unseen=new Set(ids),parts=0,stats=[];
 for(let id of ids){
 const d=new Map([[id,0]]),ways=new Map([[id,1]]),pred=new Map(),q=[id],dep=new Map();
 if(unseen.has(id))parts++;
 for(let v of q){unseen.delete(v);for(let w of G.get(v)){if(!d.has(w)){q.push(w);d.set(w,d.get(v)+1);ways.set(w,0);pred.set(w,[])}if(d.get(w)===d.get(v)+1){ways.set(w,ways.get(w)+ways.get(v));pred.get(w).push(v)}}}
 for(let w of q.reverse()){for(let v of pred.get(w)||[])dep.set(v,(dep.get(v)||0)+ways.get(v)/ways.get(w)*(1+(dep.get(w)||0)));if(w!==id)scores.set(w,scores.get(w)+(dep.get(w)||0));diam=Math.max(diam,d.get(w))}
 stats.push({id,c:(q.length-1)**2/((ids.length-1)*[...d.values()].reduce((a,b)=>a+b,0)||1)})
 }
 holder.innerHTML='<p>'+parts+' 个连通分量　可达站对平均最少换乘 '+(nX?(totalX/nX).toFixed(2):'—')+' 次　最长可达最短路 '+diam+' 区间</p><small>按站间连接计算，步行换乘计一条边。介数按最短路径分摊，不代表客流。</small><table><tr><th>车站</th><th>连接度</th><th>介数</th><th>接近度</th></tr>'+stats.sort((a,b)=>scores.get(b.id)-scores.get(a.id)).map(({id,c})=>'<tr><td>'+name(id)+'</td><td>'+G.get(id).size+'</td><td>'+(scores.get(id)/2).toFixed(1)+'</td><td>'+c.toFixed(3)+'</td></tr>').join('')+'</table>';return
 }
 if(!ids.includes(source))source=ids[0];if(!ids.includes(target))target=ids.at(-1);
 const opts=v=>ids.map(id=>'<option value="'+esc(id)+'" '+(v===id?'selected':'')+'>'+name(id)+'</option>').join('');
 holder.innerHTML='<div class="row52">从 <select id="src52">'+opts(source)+'</select><span '+(mode==='iso'?'hidden':'')+'> 到 <select id="dst52">'+opts(target)+'</select> <select id="sort52"><option value="best">综合推荐</option><option value="time">时间最短</option><option value="x">换乘最少</option><option value="km">距离最短</option></select></span></div><div class="row52">自动估时 · 每次换乘 <input id="cost52" type="number" min="0" max="60" value="'+penalty+'"> 分钟</div><div id="result52"></div>';
 
 $('#sort52').value=metric;
 for(const key of ['src','dst']){
 const sel=$('#'+key+'52'),title=key==='src'?'出发站':'到达站';
 sel.hidden=true;sel.style.display='none';
 const wrap=document.createElement('span');wrap.className='station541';sel.after(wrap);
 wrap.innerHTML='<input role="combobox" aria-label="'+title+'" aria-expanded="false" aria-autocomplete="list" autocomplete="off" placeholder="输入站名" aria-controls="'+key+'List541"><button type="button" tabindex="-1" aria-label="展开'+title+'">⌄</button><span hidden role="listbox" id="'+key+'List541"></span>';
 const input=wrap.firstChild,list=wrap.lastChild,arrow=wrap.children[1],label=id=>S(id).name;
 let matches=[],index=0;
 const close=()=>{list.hidden=true;input.value=label(sel.value);input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant')};
 function highlight(){Array.from(list.children).forEach((o,i)=>o.setAttribute('aria-selected',i===index?'true':'false'));if(matches.length){let o=list.children[index];input.setAttribute('aria-activedescendant',o.id);list.scrollTop=Math.max(0,o.offsetTop-list.offsetTop-68)}else input.removeAttribute('aria-activedescendant')}
 function populate(query=''){
 const q=query.trim().toLowerCase(),first=[],rest=[];
 for(let id of ids){let pos=label(id).toLowerCase().indexOf(q);if(pos===0)first.push(id);else if(pos>0)rest.push(id)}
 matches=first.concat(rest);index=0;
 list.innerHTML=matches.map((id,i)=>'<span role="option" id="'+key+'Opt'+i+'" data-pos="'+i+'">'+name(id)+'<small>'+[...g.by.get(id)].map(l=>esc(D.lines.find(v=>v.id===l)?.name)).join(' · ')+'</small></span>').join('')||'<span>没有匹配的车站</span>';
 list.hidden=false;input.setAttribute('aria-expanded','true');highlight()
 }
 function choose(i){if(!matches[i])return;sel.value=matches[i];close();calc();input.blur()}
 input.onfocus=()=>{input.select();populate()};
 input.onclick=()=>{if(input.value===label(sel.value)){input.select();populate()}};
 input.oninput=()=>populate(input.value);
 input.onkeydown=e=>{if(e.isComposing||e.keyCode===229)return;
 if(!['Escape','ArrowDown','ArrowUp','Enter'].includes(e.key))return;
 e.preventDefault();e.stopPropagation();if(e.key==='Escape'){close();input.blur();return}
 if(list.hidden)return populate();if(e.key==='Enter')return choose(index);
 index=clamp(index+(e.key==='ArrowDown'?1:-1),0,Math.max(0,matches.length-1));highlight()};
 arrow.onmousedown=e=>e.preventDefault();arrow.onclick=()=>{if(!list.hidden){close();input.blur()}else{input.focus();input.select();populate()}};
 list.onmousedown=e=>e.preventDefault();list.onclick=e=>{let row=e.target.closest('[data-pos]');if(row)choose(+row.dataset.pos)};
 input.onblur=()=>setTimeout(()=>{if(document.activeElement!==input)close()},180);close()
 }

 function calc(){
 source=$('#src52').value;target=$('#dst52').value;metric=$('#sort52').value;penalty=clamp(+$('#cost52').value,0,60);
 const output=$('#result52');
 if(g.miss){output.textContent='存在未定位的区段。请先在地理图校准线路后查询距离和时间。';return}

 const adj=new Map(),modes=new Map(D.lines.map(l=>[l.id,l.railMode]));
 const station=u=>u.split('|')[1],open=u=>g.by.get(station(u))?.has(u.split('|')[0]);
 function physics(k,line){
 const m=modes.get(line),[cap,a,b]=({'地铁':[80,.82,.95],'轻轨':[70,.8,.9],'有轨电车':[50,.7,.85],'市郊铁路':[120,.65,.8],'城际铁路':[160,.55,.75],'高速铁路':[250,.45,.65],'单轨':[75,.8,.9],'磁悬浮':[120,.9,1]})[m]||[k>=6?120:k>=3?100:80,.8,.95];
 const v=Math.min(cap/3.6,Math.sqrt(2000*k/(1/a+1/b))),run=v/a+v/b+Math.max(0,k*1000-v*v*(1/a+1/b)/2)/(v||1);
 return {time:run*1.08/60,peak:Math.round(v*3.6)}
 }
 for(let u of g.adj.keys()){
 if(!open(u))continue;
 let next=[];adj.set(u,next);
 for(let e of g.adj.get(u)){
 if(e.walk){next.push({...e,time:penalty});continue}
 let q=e.to,k=e.k,prev=u,visited=new Set([u]);
 while(!open(q)&&!visited.has(q)){
 visited.add(q);let f=g.adj.get(q)?.find(v=>!v.walk&&v.to!==prev);if(!f)break;
 prev=q;q=f.to;k+=f.k
 }
 if(q!==u&&open(q))next.push({...e,to:q,k,...physics(k,e.line)})
 }}
 const compare=(a,b,key)=>(key==="best"?a.time+3*a.x-b.time-3*b.x:a[key]-b[key])||a.time-b.time||a.x-b.x||a.km-b.km;
 function route(key,ban=''){
 let best=new Map(),todo=new Set(),cmp=(a,b)=>compare(a,b,key);
 for(let l of g.by.get(source)){let u=l+'|'+source;todo.add(u);best.set(u,{time:0,x:0,km:0,u,ride:0,wait:0,n:0})}
 while(todo.size){
 let u=[...todo].reduce((a,b)=>cmp(best.get(a),best.get(b))<=0?a:b);todo.delete(u);
 let p=best.get(u);
 for(let e of adj.get(u)||[]){
 let edge=u+'>'+e.to;if(edge===ban)continue;
 let dwell=!e.walk&&p.e&&!p.e.walk?(g.by.get(station(u)).size>1?.75:.5):0;
 let n={time:p.time+e.time+dwell,km:p.km+e.k,x:p.x+Number(e.walk),ride:p.ride+(e.walk?0:e.time),wait:p.wait+dwell,n:p.n+Number(!e.walk),u:e.to,prev:p,e,edge};
 if(!best.has(e.to)||cmp(n,best.get(e.to))<0){best.set(e.to,n);todo.add(e.to)}
 }}
 return id=>[...g.by.get(id)].map(l=>best.get(l+'|'+id)).filter(Boolean).sort(cmp)[0]
 }
 const fastest=route('time');
 const note='<small>沿地理线路逐段估算，计入加速、巡航、制动及 8% 运行余量。中间普通站停 30 秒，换乘站停 45 秒。换乘用时含站内步行和候车，不含起点候车。未填制式时按站距估计限速。'+(D.map?.estimated?'坐标未经校准，里程和用时仅供参考。':'')+'</small>';
 if(mode==='path'){
 const candidates=new Map();
 function add54(p){
 if(!p)return;
 let steps=[];for(let q=p;q;q=q.prev)steps.unshift(q);
 let seq=steps.map(q=>station(q.u)).filter((v,i,a)=>v!==a[i-1]);
 if(new Set(seq).size!==seq.length||steps.some((q,i)=>q.e?.walk&&steps[i-1]?.e?.walk))return;
 let id=steps.filter(q=>q.e&&!q.e.walk).map(q=>q.edge).join('/');
 if(!candidates.has(id))candidates.set(id,{...p,steps})
 }
 add54(fastest(target));add54(route('x')(target));add54(route('km')(target));
 const sort=()=>[...candidates.values()].sort((a,b)=>compare(a,b,metric));
 let tried=new Set();
 for(let i=0;i<3;i++){
 let a=sort()[i];if(!a)break;
 for(let q of a.steps.slice(1)){if(tried.has(q.edge))continue;tried.add(q.edge);add54(route(metric,q.edge)(target))}
 if(candidates.size>=5)break
 }
 const plans=sort().slice(0,3),dur=t=>Math.floor(Math.round(t*60)/60)+'分'+String(Math.round(t*60)%60).padStart(2,'0')+'秒';
 output.innerHTML=(!plans.length?'暂无可达路线':plans.map((p,i)=>{
 let rows='',legs=[],last;
 for(let q of p.steps.slice(1)){
 let u=station(q.u),l=D.lines.find(l=>l.id===q.e.line);
 if(q.e.walk){last=null;continue}
 if(last!==l.id){legs.push('<strong style="color:'+l.color+'">'+esc(l.name)+(l.railMode?' · '+esc(l.railMode):'')+'</strong> '+name(station(q.prev.u)));last=l.id}
 rows+='<tr><td>'+name(station(q.prev.u))+' → '+name(u)+'</td><td>'+q.e.k.toFixed(2)+'</td><td>'+q.e.peak+'</td><td>'+dur(q.e.time)+'</td></tr>'
 }
 return '<details class="plan54" '+(!i?'open':'')+'><summary><b>'+(i?'备选 '+i:({time:'最快',km:'最短',x:'少换乘',best:'推荐'})[metric])+'　约 '+Math.ceil(p.time)+' 分钟</b>　'+p.n+' 站 · '+p.x+' 次换乘 · '+p.km.toFixed(2)+' km<br>'+legs.join(' → ')+' → '+name(target)+'</summary><p>行驶 '+dur(p.ride)+'　停站 '+dur(p.wait)+'　换乘 '+dur(p.x*penalty)+'</p><details><summary>逐段里程与峰值速度</summary><table><tr><th>区间</th><th>km</th><th>km/h</th><th>行驶</th></tr>'+rows+'</table></details></details>'
 }).join(''))+note;
 return
 }

 let pts=ids.map(S),minX=Math.min(...pts.map(p=>p.x)),minY=Math.min(...pts.map(p=>p.y)),w=Math.max(...pts.map(p=>p.x))-minX,h=Math.max(...pts.map(p=>p.y))-minY,r=Math.max(w,h,1)/110;

 let map='<svg viewBox="'+[minX-r*3,minY-r*3,w+r*6,h+r*6].join(' ')+'">'+g.arcs.map(e=>'<line stroke="#abbccb" stroke-width="'+r*.5+'" x1="'+S(e.a).x+'" y1="'+S(e.a).y+'" x2="'+S(e.b).x+'" y2="'+S(e.b).y+'"/>').join('')+ids.map(id=>{let t=fastest(id)?.time??Infinity;return '<circle cx="'+S(id).x+'" cy="'+S(id).y+'" r="'+r+'" fill="'+(t<=15?'#009669':t<=30?'#2575ee':t<=45?'#e2a113':t<=60?'#d45443':'#afb9c4')+'"><title>'+name(id)+' '+(isFinite(t)?Math.ceil(t)+' 分钟':'不可达')+'</title></circle>'}).join('')+'</svg>';
 output.innerHTML='<b>从 '+name(source)+' 出发 · 站点等时圈</b><p>🟢 15　🔵 30　🟡 45　🔴 60 分钟内　灰色超时或不可达</p>'+map+note
 }
 for(let k of ['src','dst','sort','cost'])$('#'+k+'52').onchange=calc;calc()
 }
 modal.querySelectorAll('[data-tab53]').forEach(b=>b.onclick=()=>{if(b.dataset.tab53==='home')return network51();mode=b.dataset.tab53;run()});$('#at52').onchange=run;run()
}


$('#tools').insertAdjacentHTML('afterbegin','<button id="film60" title="模板、镜头和视频导出">▶ 影片制作</button>');
$('#film60').onclick=film60;
$('#film60').insertAdjacentHTML('afterend','<button id="trains68" title="模拟列车运行与配车">列车模拟</button>');
$('#trains68').onclick=trains68;
function film60(){
 const ls=D.lines.filter(l=>!l.hidden&&l.p.filter(q=>q.s).length>=2),routes=new Set(ls.map(l=>l.id));
 if(!ls.length)return show('请先画一条至少包含两站的线路，或打开示例工程');
 const edges=edges52().filter(e=>routes.has(e.l.id)),stationIds=[...new Set(edges.flatMap(e=>[e.a,e.b]))],dual=stationIds.every(id=>S(id).alt),geoOK=!!D.map&&(D.geo||dual);
 const events=[...new Set(edges.map(e=>e.o).concat((D.hold52||[]).map(q=>q.o)).filter(Boolean))].sort((a,b)=>a-b);
 const opts=(arr)=>arr.map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('');
 const templates=[['chronicle','线网编年史'],['tour','地理发展巡游'],['grow','全网逐线展开'],['history','城市发展史'],['morph','地理图转示意图'],['single','单线巡游'],['plan','远期规划展示'],['short','竖屏快览'],['report','建设成果报告']];
 const defaults={move:2.6,hold:3,transition:'ease',cards:true,hd:true,endText:'',tagline:'',subtitleStyle:'dark',design:'classic',opening:true,magnify:4.35,intro:'',volume:50,kind:'chronicle',duration:Math.max(24,6*((D.timeline||[]).length||ls.length)),ratio:'wide',title:D.title,sub:'',line:ls[0].id,stats:true,names:true,tiles:false,keys:[],timing:[],captionAt:0,captionEnd:5};
 let cfg={...defaults,...D.film60};
 if(!cfg.camera691){if(cfg.magnify===1.6)cfg.magnify=4.35;cfg.hd=true;cfg.camera691=true}if(!routes.has(cfg.line))cfg.line=ls[0].id;
 const initial=JSON.stringify(cfg);
 dialog('影片制作',`<div id="studio60">
 <div class="left60"><div id="stage60"><canvas id="screen60"></canvas></div>
 <div class="controls60"><button id="rew60" title="回到开头">↺</button><button id="play60">▶ 播放</button><input type="range" step=".01" value="0" min="0" id="seek60" aria-label="播放进度"><output id="time60"></output></div>
 <div id="tracks60"></div><small>点击轨道跳转，点彩色区段编辑线路动画。拖动画面平移，滚轮缩放。</small></div>
 <aside><b>① 选择模板</b><select id="kind60">`+opts(templates)+`</select><p id="help60"></p>
 <div id="openBox60"><label><input type="checkbox" id="opening60"> 自动片头 · 9 秒</label>
 <button id="watch60">▶ 预览片头</button>
 <label>自动镜头倍率　<output id="magText60"></output><input id="magnify60" type="range" min="0.25" max="5" step="0.05"></label>
 <small>1× 为原倍率，手动关键帧优先。片头另计，字幕按正片时间填写。</small></div>
 <div class="duo60"><label>正片时长（秒）<input type="number" min="3" max="300" id="duration60"></label><label>画面比例<select id="ratio60"><option value="wide">横屏 16:9</option><option value="tall">竖屏 9:16</option><option value="square">方形 1:1</option></select></label></div>
 <details open><summary>镜头与包装</summary>
 <div id="pace60"><div class="duo60"><label>推拉秒数<input type="number" min=".5" max="10" step=".1" id="move60"></label><label>停留秒数<input type="number" min="0" max="20" step=".5" id="hold60"></label></div>
 <label>转场<select id="transition60"><option value="ease">平滑推拉</option><option value="linear">匀速过渡</option><option value="soft">柔和缓入缓出</option></select></label></div>
 <label id="cardLabel60"><input id="cards60" type="checkbox"> 开通介绍卡 · 区段与里程</label>
 <label id="hdLabel60"><input id="hd60" type="checkbox"> 高清街道底图<small>正片按镜头加载地图并增强道路和地名。推荐逐帧导出，切换地图层级时刷新关键帧。</small></label>
 <label>片头与片尾风格<select id="design60"><option value="classic">经典深蓝</option><option value="route">线路主题色</option><option value="night">午夜蓝绿</option></select></label>
 <label>片头副标题<input id="tagline60" maxlength="50" placeholder="留空自动生成"></label>
 <label>片尾文字<input id="endText60" maxlength="60" placeholder="留空关闭，占用最后 3 秒"></label>
 <label>字幕样式<select id="subtitleStyle60"><option value="dark">深蓝底 · 白字</option><option value="light">浅色底 · 深蓝字</option><option value="outline">透明 · 描边</option></select></label></details>
 <label>主标题<input id="title60" maxlength="64"></label>
 <label>片头介绍（选填）<textarea style="width:100%;resize:vertical;padding:8px;border:1px solid #ccd7e7;border-radius:8px" rows="2" id="intro60" maxlength="96" placeholder="输入介绍，开场显示约 5 秒"></textarea></label>
 <label>背景音乐（可选）<input type="file" accept="audio/*" style="max-width:100%" id="music60"></label>
 <div id="mix60" hidden><label>配乐音量 <output id="level60"></output><input type="range" min="0" max="100" id="volume60"></label><button id="clear60">移除音乐</button></div>
 <p id="sound60">本地循环播放并随视频导出。音乐不上传，重新打开需再选。</p>
 <label>定时字幕<input id="sub60" maxlength="100" placeholder="例如 一期工程开通"></label>
 <div class="duo60"><label>字幕开始（秒）<input id="captionAt60" type="number" min="0" step=".5"></label><label>结束（秒）<input id="captionEnd60" type="number" min="0" step=".5"></label></div>
 <label><input id="stats60" type="checkbox"> 动态统计</label> <label><input id="names60" type="checkbox"> 站名</label>
 <label id="tileWrap60"><input id="tiles60" type="checkbox"> 地理阶段叠加 OSM 街道底图<small>关闭高清后导出使用整幅底图，近景会模糊。</small></label>
 <hr><b>② 线路动画</b><select id="line60">`+opts(ls.map(l=>[l.id,l.name]))+`</select>
 <div id="timing60"><div class="duo60"><label>开始（秒）<input type="number" id="start60" min="0" step=".1"></label><label>持续（秒）<input type="number" id="span60" min=".1" step=".1"></label></div><select id="effect60"><option value="grow">从起点生长</option><option value="reverse">从终点生长</option><option value="both">双向展开</option><option value="fade">淡入</option></select><button id="resetLine60">还原此线时间</button></div>
 <hr><b>③ 镜头关键帧</b><p>暂停在想要的时间，拖动预览、调整缩放，再记录镜头。两个镜头之间自动过渡。</p>
 <label>缩放<input id="zoom60" type="range" min=".6" max="10" step=".01"></label>
 <div class="duo60"><button id="key60">记录镜头</button><button id="resetCam60">恢复自动</button></div>
 <hr><label>视频导出<select id="mode60"><option value="30">自动选择编码 · 30 FPS</option><option value="60">自动选择编码 · 60 FPS</option><option value="0">兼容录制 · 实时播放</option></select></label><label>输出文件名<input id="filename60" maxlength="90"></label>
 <div class="duo60"><button id="folder60">选择保存文件夹</button><button id="defaultDir60" hidden>恢复默认下载</button></div>
 <small id="location60">浏览器下载目录 · Ctrl+J 查看</small>
 <label><input type="checkbox" checked id="mp460"> 自动输出 MP4</label>
 <button class="primary" id="export60">导出无声视频</button><div id="meter60" hidden><progress id="bar60" max="1" style="width:100%;accent-color:#176de0"></progress><strong id="eta60" style="font-size:13px;color:#174582"></strong></div><p id="status60">逐帧生成无需播放。请保持页面打开，长片建议使用电脑。</p><div id="files60"></div><label>已有 WebM 转 MP4<input id="existing60" type="file" accept="video/webm,.webm"></label><small>本机转换，不上传。关闭窗口前请保存文件。</small>
 </aside></div>`);
 const ui=k=>document.getElementById(k+'60'),cv=ui('screen'),c=cv.getContext('2d'),seek=ui('seek'),mix=(a,b,f)=>a+(b-a)*f,lim=x=>clamp(x,0,1),smooth=x=>lim(x)**2*(3-2*lim(x)),ptAt=(id,geo)=>!!D.geo===geo?S(id):S(id).alt||S(id);
 let t=cfg.duration,raf=0,playing=false,record=null,manual=null,dragging=null,begin=0,W,H,F,proj,segments,tiles=[],tileKey='',ended=false;
 const chron=()=>cfg.kind==='chronicle',staged=()=>chron()||cfg.kind==='tour';
 const supported=()=>staged()||['single','history'].includes(cfg.kind),pre=()=>supported()&&cfg.opening?9:0;
 let ac,gain,buffer,source,loadId=0,busy=false;
 document.dispatchEvent(new Event('filmOpen62'));
 function hush(){if(source){source.stop();source.disconnect();source=null}}
 function listen(){
 hush();if(!buffer||!playing)return;
 ac.resume();source=ac.createBufferSource();source.buffer=buffer;source.loop=true;source.connect(gain);source.start(0,(t+pre())%buffer.duration)
 }
 function clearMusic(){
 pause();loadId++;buffer=null;busy=false;ui('mix').hidden=true;ui('export').textContent='导出无声视频';
 ui('sound').textContent='音乐不上传，重新打开需再选。'
 }
 ui('clear').onclick=()=>{clearMusic();ui('music').value=''};
 ui('volume').oninput=()=>{cfg.volume=+ui('volume').value;ui('level').textContent=cfg.volume+'%';if(gain)gain.gain.value=cfg.volume/100};
 ui('music').onchange=async()=>{
 const file=ui('music').files[0];if(!file)return;
 clearMusic();const id=loadId;busy=true;ui('sound').textContent='正在读取配乐…';
 try{
 if(!ac){ac=new AudioContext();gain=ac.createGain();gain.connect(ac.destination)}
 await ac.resume();const decoded=await ac.decodeAudioData(await file.arrayBuffer());if(id!==loadId)return;
 buffer=decoded;busy=false;ui('mix').hidden=false;ui('volume').oninput();ui('export').textContent='导出配乐视频';
 ui('sound').textContent='已加载 '+Math.ceil(buffer.duration)+' 秒，自动循环。仅本次有效。'
 }catch{if(id===loadId){clearMusic();ui('music').value='';ui('sound').textContent='无法读取，请换用 MP3 或 WAV 文件。'}}
 };
 const history=()=>cfg.kind==='history'&&events.length>0;
 function timing(l){
 let m=cfg.timing.find(a=>a.id===l.id),i=ls.indexOf(l),n=ls.length;
 if(m)return m;
 let start=i*.84/n,span=.84/n;
 if(cfg.kind==='single'){start=.05;span=.8}
 if(cfg.kind==='plan'||cfg.kind==='morph'){start=0;span=.001}
 if(cfg.kind==='short'){start=i*.55/n;span=.36}
 return {id:l.id,start,span,effect:'grow'}
 }
 function bounds(geo){
 const ps=stationIds.map(id=>ptAt(id,geo)),xs=ps.map(p=>p.x),ys=ps.map(p=>p.y),minX=Math.min(...xs),minY=Math.min(...ys),w=Math.max(...xs)-minX,h=Math.max(...ys)-minY;
 return {x:minX+w/2,y:minY+h/2,k:Math.min(W*.84/Math.max(1,w),H*.68/Math.max(1,h))}
 }
 
 const pins663=new Map(),ordinal663=new Map(stationIds.map((id,i)=>[id,i]));let labelScene663='',lastLabel663=-1;
 let clips=[],cache61=new Map(),pending61=false,wait61=0,failed61=false;
 function tour61(){
 clips=[];
 const plans=(D.timeline||[]).filter(q=>routes.has(q.l)).sort((a,b)=>a.o-b.o);
 const tasks=cfg.kind==='single'?[{l:cfg.line}]:plans.length?plans:ls.map(l=>({l:l.id}));
 let known=new Set();
 for(const q of tasks){
 const l=ls.find(l=>l.id===q.l),ss=l.p.filter(p=>p.s).map(p=>p.s),parts=segments.filter(e=>e.l===l);
 let i=q.a?ss.indexOf(q.a):0,j=q.b?ss.indexOf(q.b):parts.length;
 if(i<0||j<0)continue;
 if(l.closed&&j<=i)j+=ss.length;
 let rev=i>j;if(rev)[i,j]=[j,i];
 let seq=Array.from({length:j-i},(_,k)=>parts[(i+k)%parts.length]);
 if(!seq.length)continue;
 if(q.a&&known.has(q.b)&&!known.has(q.a))rev=true;
 if(cfg.kind==='single')rev=timing(l).effect==='reverse';
 if(rev)seq.reverse();
 let total=0,stops=0,path=[],legs=[];
 for(let e of seq){
 let points=e.pts.map(p=>geoOK&&(!chron()||(!dual&&D.geo))?p.a:p.b);if(rev)points.reverse();
 let start=total,prev=points[0];
 for(const p of points){total+=dist(prev,p);path.push({...p,d:total});prev=p}
 let a=rev?e.b:e.a,b=rev?e.a:e.b;
 for(let id of [a,b])if(!known.has(id)&&(!q.o||serves52(l.id,id,q.o))){known.add(id);stops++}
 legs.push({a,b,start,end:total});
 e.clip61={index:clips.length,start,end:total,rev}
 }
 clips.push({length:seq.every(e=>e.km!=null)?seq.reduce((n,e)=>n+e.km,0):null,l,path,legs,total,stops,order:new Map([legs[0].a,...legs.map(e=>e.b)].map((id,i)=>[id,i])),from:S(rev?seq[0].b:seq[0].a).name,to:S(rev?seq.at(-1).a:seq.at(-1).b).name,o:q.o})
 }

 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity,elapsed=0;
 const sum=clips.reduce((a,p)=>a+p.total,0),fixed=chron()?1:cfg.kind==='tour'?2*cfg.move+cfg.hold:cfg.kind==='single'?Math.min(cfg.hold,cfg.duration*.25):0;
 const floor=cfg.kind==='tour'?.68:chron()?.45:0;
 const available=cfg.duration-fixed*clips.length-floor*clips.reduce((n,p)=>n+p.legs.length,0);
 for(const [idx,p] of clips.entries()){
 const next=clips[idx+1];
 p.yearEnd=!next||!!p.o&&Math.floor(p.o/12)!==Math.floor(next.o/12);
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(const q of p.path){x0=Math.min(x0,q.x);x1=Math.max(x1,q.x);y0=Math.min(y0,q.y);y1=Math.max(y1,q.y)}
 for(const q of p.path){left=Math.min(left,q.x);right=Math.max(right,q.x);top=Math.min(top,q.y);bottom=Math.max(bottom,q.y)}
 const z=Math.min(48,(W-190)/Math.max(1,right-left),(H-460)/Math.max(1,bottom-top));
 p.view={z,x:-(left+right)*z/(2*W),y:.015-(top+bottom)*z/(2*H)};
 if(!p.yearEnd&&cfg.kind==='tour'){
 const z=Math.min(48,(W-190)/Math.max(1,x1-x0),(H-460)/Math.max(1,y1-y0));
 p.view={z,x:-(x0+x1)*z/(2*W),y:.015-(y0+y1)*z/(2*H)}
 }
 p.start=elapsed;p.span=fixed+floor*p.legs.length+Math.max(0,available)*(sum?p.total/sum:1/clips.length);elapsed+=p.span;
 let clock=0;
 for(const leg of p.legs){
 leg.begin=clock;clock+=floor+(p.span-fixed-floor*p.legs.length)*(p.total?(leg.end-leg.start)/p.total:1/p.legs.length);leg.until=clock
 }
 }
 }
 function shot61(u){
 if(!clips.length)return null;
 let index=clips.findIndex(p=>u*cfg.duration<p.start+p.span);if(index<0)index=clips.length-1;
 let p=clips[index],slot=p.span,sec=clamp(u*cfg.duration-p.start,0,slot),phase=sec/slot;
 const hold=cfg.kind==='tour'?cfg.hold:cfg.kind==='single'?Math.min(cfg.hold,slot*.25):0,move=cfg.kind==='tour'?cfg.move:Math.min(cfg.move,(slot-hold)*.25);
 const run=slot-2*move-hold;
 let progress=lim((sec-move)/run);
 if(chron())progress=lim(sec/Math.max(.000001,slot-1));
 if(cfg.kind==='single'){let m=timing(p.l);progress=lim((u-m.start)/m.span)}
 const clock=progress*(p.legs.at(-1).until),leg=p.legs.find(e=>clock<e.until)||p.legs.at(-1);
 const local=lim((clock-leg.begin)/(leg.until-leg.begin||1));
 const station=local<.5?leg.a:leg.b;
 let d=progress>=1?p.total:mix(leg.start,leg.end,local),path=p.path,i=path.findIndex(q=>q.d>=d);if(i<0)i=path.length-1;
 let a=path[Math.max(0,i-1)],b=path[i],f=(d-a.d)/(b.d-a.d||1),head={x:mix(a.x,b.x,f),y:mix(a.y,b.y,f)};
 const ease=cfg.transition==='linear'?lim:cfg.transition==='soft'?x=>smooth(smooth(x)):smooth;
 const zoom=8*cfg.magnify,focus=ease(sec/move)*ease((slot-hold-sec)/move);
 const base=sec<move&&index?clips[index-1].view:p.view;
 const z=base.z*(zoom/base.z)**focus;
 function sample(r){
 const u=clamp(r,0,p.total);let j=path.findIndex(q=>q.d>=u);if(j<=0)return j===0?path[0]:path.at(-1);
 let a=path[j-1],b=path[j],f=(u-a.d)/(b.d-a.d||1);return {x:mix(a.x,b.x,f),y:mix(a.y,b.y,f)}
 }
 const radius=Math.min(115/zoom,d,p.total-d),ahead=sample(d+radius),behind=sample(d-radius);
 const cx=(head.x*2+ahead.x+behind.x)/4,cy=(head.y*2+ahead.y+behind.y)/4;
 const camera={x:mix(base.x/base.z,-cx/W,focus)*z,y:mix(base.y/base.z,-cy/H,focus)*z,z};
 const wide=chron()?smooth((sec-slot+1)/.55):progress>=.99999?smooth(1-focus):0;
 return {index,p,head,camera,d,phase,wide,station:!p.o||serves52(p.l.id,station,p.o)?station:null}
 }
 let repaint642=0,lastUI642=-1;
 const overview642=new Map(),width642=new Map();
 function tile642(z,x,y,base){
 const key=z+'/'+x+'/'+y,bank=base?overview642:cache61;
 let img=bank.get(key)||cache61.get(key)||overview642.get(key);
 if(!img||img.retryAt&&Date.now()>img.retryAt){
 const retry=!!img;img=new Image();img.retried692=retry;img.crossOrigin='anonymous';img.referrerPolicy='strict-origin-when-cross-origin';
 img.onload=async()=>{
 try{if(img.decode)await img.decode();img.ready662=true}
 catch{img.retryAt=Date.now()+1800;return}
 if(!strict662&&!offline65&&!playing&&!ended&&!repaint642)repaint642=requestAnimationFrame(()=>{repaint642=0;if(!ended&&!playing&&!strict662&&!offline65)draw()})
 };
 img.onerror=()=>{img.retryAt=Date.now()+3500;if(cfg.hd&&!playing&&!record&&(!img.retried692))setTimeout(()=>{if(!playing&&!ended&&!record&&cfg.hd&&cfg.tiles)draw()},3700)};
 img.src='https://tile.openstreetmap.org/'+key+'.png';
 }
 bank.delete(key);bank.set(key,img);if(bank.size>(base?48:220))bank.delete(bank.keys().next().value);
 return img
 }
 let output662=null,strict662=false;
 let mapFrame65=[],offline65=false,allowLower=false,usedLower=false;
 // Export uses one raster for the whole camera envelope. Never swap individual
 // online tiles into a running recording, even when the browser evicts images.
 let atlas665=null;
 function extent665(){
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
 function view({x,y,z}){
 const l=-W*(.5+x)/z,b=-H*(.51+y)/z;
 left=Math.min(left,l);right=Math.max(right,l+W/z);
 top=Math.min(top,b);bottom=Math.max(bottom,b+H/z)
 }
 const center=(p,z)=>view({x:-p.x*z/W,y:-p.y*z/H,z});
 const full={x:0,y:0,z:1};
 if(pre()){
 view(full);
 const part=cfg.kind==='single'?segments.filter(e=>e.l.id===cfg.line):segments;
 center(part[Math.floor(part.length/2)]?.pts[0].a||{x:0,y:0},5*cfg.magnify)
 }
 // The camera center follows a convex combination of these positions.
 // The reciprocal of its geometric zoom is bounded by linear interpolation.
 if(!cfg.keys.length&&['tour','single'].includes(cfg.kind)&&clips.length){
 for(const p of clips){view(p.view);for(const q of p.path)center(q,8*cfg.magnify)}
 }else{view(full);cfg.keys.forEach(view)}
 return {left,right,top,bottom}
 }
 async function lock665(cancel){
 atlas665=null;usedLower=false;
 if(cfg.hd)return;
 if(!cfg.tiles||!geoOK||(!['tour','single','morph'].includes(cfg.kind)&&!(pre()&&(!chron()||D.geo&&!dual))))return;
 const g=D.map,o=merc(g.lon,g.lat,g.z),b=extent665(),status=ui('status');
 const X=o.x+proj.x-540,Y=o.y+proj.y-325;
 function plan(z){
 const ratio=2**(z-g.z),scale=ratio/proj.k,n=2**z;
 const x0=Math.floor((X*ratio+b.left*scale-2)/256),y0=Math.floor((Y*ratio+b.top*scale-2)/256);
 const cols=Math.ceil((X*ratio+b.right*scale+2)/256)-x0,rows=Math.ceil((Y*ratio+b.bottom*scale+2)/256)-y0;
 return {z,n,x0,y0,cols,rows,scale,ox:X*ratio-x0*256,oy:Y*ratio-y0*256}
 }
 let z=18;const side=16,cap=96;
 while(z>1){const {cols,rows}=plan(z);if(cols<=side&&rows<=side&&cols*rows<=cap)break;z--}
 const deadline=performance.now()+42000;
 for(let attempt=0;attempt<3&&z>=0&&!cancel();attempt++,z--){
 const m=plan(z),{x0,y0,n,cols,rows}=m;
 if(!(cols>0&&rows>0&&cols<=side&&rows<=side&&cols*rows<=cap))break;
 const canvas=document.createElement('canvas');canvas.width=cols*256;canvas.height=rows*256;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(!ctx)continue;
 const jobs=[];
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
 if(y0+j>=0&&y0+j<n)jobs.push([i,j,((x0+i)%n+n)%n,y0+j]);
 else{ctx.fillStyle='#e8eff3';ctx.fillRect(i*256,j*256,256,256)}
 }
 if(!jobs.length)break;
 let done=0,next=0,fail=false;
 function progress(){status.textContent=(attempt?'正在重试较低分辨率底图':'正在拼合完整底图')+' · '+done+' / '+jobs.length+'，完成后自动开始'}
 progress();
 async function worker(){
 while(!fail&&!cancel()&&next<jobs.length){
 const [i,j,x,y]=jobs[next++],until=Math.min(deadline,performance.now()+10500);
 let img=tile642(z,x,y,false),retry=false;
 while(!img.ready662&&!fail&&!cancel()){
 if(performance.now()>until||img.retryAt&&retry){fail=true;return}
 if(img.retryAt&&Date.now()>img.retryAt){retry=true;img=tile642(z,x,y,false)}
 await new Promise(r=>setTimeout(r,80))
 }
 if(fail||cancel())return;
 if(!img.complete||img.naturalWidth!==256||img.naturalHeight!==256){fail=true;return}
 try{ctx.drawImage(img,i*256,j*256);
 // Check the actual composited pixels, not just the image load event.
 const data=ctx.getImageData(i*256,j*256,256,256).data;
 let blank=true;
 for(let k=3;k<data.length;k+=4){
 if(data[k]!==255){fail=true;return}
 if(data[k-3]!==255||data[k-2]!==255||data[k-1]!==255)blank=false
 }
 if(blank){fail=true;return}
 }catch{fail=true;return}
 done++;progress()
 }
 }
 await Promise.all(Array.from({length:4},worker));
 if(cancel()){canvas.width=0;status.textContent='已取消准备';return}
 if(!fail&&done===jobs.length&&!ctx.isContextLost?.()){
 atlas665={...m,canvas,ctx};usedLower=attempt>0;return
 }
 canvas.width=0;
 if(performance.now()>deadline)break
 }
 if(!cancel())throw Error('未能拼好完整底图，已停止导出。请检查地图网络连接后重试，或取消勾选街道底图。')
 }
 // Assemble only the current HD viewport at native tile resolution. Retain
 // the last verified canvas until the next level and viewport are complete.
 let viewport692=null;
 const checked692=new WeakSet(),detail724=new WeakMap();
 // A bounded luminance correction on the native map, before camera resampling.
 // Never filter the intro, vector routes, labels or UI.
 function native724(tile){
 const d=tile.data,lum=new Uint16Array(65536);
 for(let i=0,j=0;i<65536;i++,j+=4)lum[i]=d[j]+2*d[j+1]+d[j+2];
 for(let y=1;y<255;y++)for(let i=y*256+1,end=i+254;i<end;i++){
 const edge=4*lum[i]-lum[i-1]-lum[i+1]-lum[i-256]-lum[i+256];
 if(edge>-40&&edge<40)continue;
 const delta=Math.max(-23,Math.min(18,edge*.043)),j=i*4;
 d[j]+=delta;d[j+1]+=delta;d[j+2]+=delta
 }
 return tile
 }
 function hd692(v,check,target=c,opening=false){
 const g=D.map,k=proj.k*v.z,z=clamp(Math.ceil(g.z+Math.log2(k)-1e-9),0,19),n=2**z;
 const ratio=n/2**g.z,scale=ratio/k,o=merc(g.lon,g.lat,z);
 const x=o.x+(proj.x-540)*ratio-W*(.5+v.x)*scale,y=o.y+(proj.y-325)*ratio-H*(.51+v.y)*scale;
 const w=W*scale,h=H*scale;
 if(!check){
 const m=viewport692;
 target.save();target.imageSmoothingEnabled=true;target.imageSmoothingQuality='high';
 target.globalAlpha=(opening ? .96 : 1)*(!opening&&cfg.kind==='morph'?1-smooth((t/cfg.duration-.15)/.68):1);
 target.drawImage(m.canvas,x-m.left,y-m.top,w,h,0,0,W,H);target.restore();return true
 }
 if(c.isContextLost?.())throw Error('影片画布失效，请重新打开影片制作。');
 const old=viewport692,detail=!opening;
 if(old&&old.detail===detail&&old.z===z&&!old.ctx.isContextLost?.()&&x>=old.left&&y>=old.top&&x+w<=old.left+old.canvas.width&&y+h<=old.top+old.canvas.height){pending61=false;return true}
 const i0=Math.floor(x/256),j0=Math.floor(y/256),cols=Math.ceil((x+w)/256)-i0,rows=Math.ceil((y+h)/256)-j0;
 if(!(cols>0&&rows>0&&cols*rows<=180))throw Error('镜头范围过大，请调近镜头。');
 const batch=[];let missing=false;
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
 const a=((i+i0)%n+n)%n,b=j+j0;
 if(b<0||b>=n)continue;
 const img=tile642(z,a,b,false);
 if(!img.ready662||!img.complete||img.naturalWidth!==256||img.naturalHeight!==256)missing=true;
 else batch.push([img,i*256,j*256])
 }
 pending61=true;
 if(missing||!batch.length)return false;
 const canvas=document.createElement('canvas');canvas.width=cols*256;canvas.height=rows*256;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(!ctx)throw Error('高清画布内存不足，请关闭其他页面重试。');
 for(const [img,i,j] of batch){
 const cached=detail&&detail724.get(img);
 if(cached){ctx.putImageData(cached,i,j);continue}
 ctx.drawImage(img,i,j);
 if(!detail&&checked692.has(img))continue;
 const raw=ctx.getImageData(i,j,256,256),data=raw.data;
 let opaque=true,blank=true;
 for(let p=3;p<data.length;p+=4){
 if(data[p]!==255){opaque=false;break}
 if(data[p-3]!==255||data[p-2]!==255||data[p-1]!==255)blank=false
 }
 if(!opaque||blank){img.ready662=false;img.retryAt=Date.now()+1500;canvas.width=0;return false}
 checked692.add(img);
 if(detail){
 const sharp=native724(raw);
 detail724.set(img,sharp);ctx.putImageData(sharp,i,j)
 }
 }
 if(ctx.isContextLost?.())return false;
 viewport692={canvas,ctx,z,detail,left:i0*256,top:j0*256};
 if(old)old.canvas.width=0;
 pending61=false;return true
 }
 function street61(v,check=false,target=c){
 if(cfg.hd)return hd692(v,check);
 if(atlas665){
 const {scale,ox,oy,canvas,ctx}=atlas665,k=scale/v.z;
 const x=ox-W*(.5+v.x)*k,y=oy-H*(.51+v.y)*k,w=W*k,h=H*k;
 if(ctx.isContextLost?.()||target.isContextLost?.()||!(x>=0&&y>=0&&x+w<=canvas.width&&y+h<=canvas.height))throw Error('底图画布失效，已停止导出。请重新生成。');
 pending61=false;if(check)return true;
 target.save();target.imageSmoothingEnabled=true;target.imageSmoothingQuality='high';
 target.globalAlpha=.68*(cfg.kind==='morph'?1-smooth((t/cfg.duration-.15)/.68):1);
 target.drawImage(canvas,x,y,w,h,0,0,W,H);target.restore();return true
 }
 if(!check){
 // Composite the two complete zoom levels at the same map coordinates.
 const opacity=.68*(cfg.kind==='morph'?1-smooth((t/cfg.duration-.15)/.68):1);
 c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 const upper=mapFrame65[1]?.weight||0;
 for(const [i,layer] of mapFrame65.entries()){
 c.globalAlpha=i?opacity*upper:opacity*(1-upper)/(1-opacity*upper);
 for(const [img,x,y,size] of layer.frame)c.drawImage(img,x,y,size+.45,size+.45)
 }
 c.restore();return true
 }
 const g=D.map,k=proj.k*v.z,origin=merc(g.lon,g.lat,g.z);
 const zoom=clamp(g.z+Math.log2(k/1.65),1,18),lo=Math.floor(zoom),blend=smooth((zoom-lo-.22)/.56);
 const base=clamp(Math.floor(g.z+Math.log2(proj.k/2)),1,lo);
 const ox=(origin.x+proj.x-540)*k-W*(.5+v.x),oy=(origin.y+proj.y-325)*k-H*(.51+v.y);
 function layer(level,weight,request=true){
 const size=256*k*2**(g.z-level),frame=[];
 let ready=true;
 for(let x=Math.floor(ox/size);x<Math.ceil((ox+W)/size);x++)for(let y=Math.floor(oy/size);y<Math.ceil((oy+H)/size);y++){
 const n=2**level;if(y<0||y>=n)continue;
 const a=((x%n)+n)%n,key=level+'/'+a+'/'+y;
 const img=request?tile642(level,a,y,level===base):cache61.get(key)||overview642.get(key);
 if(!img?.complete||!img.naturalWidth||!img.ready662)ready=false;
 else frame.push([img,x*size-ox,y*size-oy,size])
 }
 return ready&&frame.length?{frame,weight,level}:null
 }
 const layers=[];
 if(blend<1)layers.push(layer(lo,1-blend));
 if(blend>0)layers.push(layer(lo+1,blend));
 if(layers.every(Boolean)){mapFrame65=layers;pending61=false;return true}
 // Freeze the previous complete frame while moving instead of alternating zoom levels.
 if(!strict662&&(offline65?allowLower:!playing||wait61&&performance.now()-wait61>3500)){
 let fallback=layers.find(Boolean);
 for(let level=lo;!fallback&&level>=base;level--)fallback=layer(level,1,level===base);
 if(fallback){if(offline65)usedLower=true;mapFrame65=[fallback];pending61=false;return true}
 }
 pending61=true;return false
 }
function prepare(){
 introCache611=null;pins663.clear();
 W=cv.width=cfg.ratio==='tall'?1080:cfg.ratio==='square'?1080:1920;H=cv.height=cfg.ratio==='tall'?1920:1080;F=Math.min(W,H)/1080;
 cv.style.aspectRatio=W+'/'+H;
 const geo=bounds(true),diagram=bounds(false);proj=geo;
 function part(l,i,real,a,b){
 let path=(!!D.geo===real?l.p:l.other)||[],idx=path.flatMap((v,j)=>v.s?[j]:[]);
 if(path[idx[i]]?.s!==a||path[idx[(i+1)%idx.length]]?.s!==b){
 const j=idx.findIndex((v,k)=>path[v].s===a&&path[idx[(k+1)%idx.length]].s===b);if(j>=0)i=j
 }
 let ps=path[idx[i]]?.s===a&&path[idx[(i+1)%idx.length]]?.s===b?(i+1===idx.length?[...path.slice(idx[i]),...path.slice(0,idx[0]+1)]:path.slice(idx[i],idx[i+1]+1)):[{s:a},{s:b}];
 let view=real?geo:diagram,acc=0,last;
 if(real&&ps.length>2){
 const points=ps.map(v=>v.s?ptAt(v.s,true):v),curve=[points[0]];
 for(let j=1;j<points.length-1;j++){
 const a=points[j-1],b=points[j],d=points[j+1],r=Math.min(dist(a,b)*.28,dist(b,d)*.28,3/view.k);
 if(!r){curve.push(b);continue}
 const side=q=>({x:mix(b.x,q.x,r/dist(b,q)),y:mix(b.y,q.y,r/dist(b,q))}),u=side(a),w=side(d);
 for(let n=0;n<=6;n++){const t=n/6,h=1-t;curve.push({x:h*h*u.x+2*t*h*b.x+t*t*w.x,y:h*h*u.y+2*t*h*b.y+t*t*w.y})}
 }
 curve.push(points.at(-1));ps=curve
 }
 return ps.map(v=>{let p=v.s?ptAt(v.s,real):v,q={x:(p.x-view.x)*view.k,y:(p.y-view.y)*view.k};if(last)acc+=dist(last,q);last=q;return {...q,d:acc}})
 }
 function at(ps,f){let d=f*ps.at(-1).d,i=ps.findIndex(q=>q.d>=d);if(i<0)return ps.at(-1);if(i===0)return ps[0];let a=ps[i-1],b=ps[i],u=(d-a.d)/(b.d-a.d||1);return {x:mix(a.x,b.x,u),y:mix(a.y,b.y,u)}}
 let counts=new Map();
 segments=edges.map(e=>{
 let i=counts.get(e.l.id)||0;counts.set(e.l.id,i+1);
 let a=part(e.l,i,true,e.a,e.b),b=part(e.l,i,false,e.a,e.b);
 const fractions=[...new Set([0,1,...[a,b].flatMap(ps=>ps.map(q=>q.d/(ps.at(-1).d||1)))])].sort((a,b)=>a-b);
 return {...e,i,pts:fractions.map(f=>({a:at(a,f),b:at(b,f),f}))}
 });
 for(let e of segments)e.n=counts.get(e.l.id);tour61();
 setupTiles()
 }
 function setupTiles(){tiles=[];tileKey=''}
 function cam(u){
 if(manual)return manual;
 if(!cfg.keys.length)return {x:0,y:0,z:cfg.kind==='plan'?1.36-.36*smooth(u):cfg.kind==='report'?1+.1*smooth(u):1};
 let a=[...cfg.keys].reverse().find(k=>k.u<=u)||{x:0,y:0,z:1,u:0},b=cfg.keys.find(k=>k.u>u)||a,f=smooth((u-a.u)/(b.u-a.u||1));
 return {x:mix(a.x,b.x,f),y:mix(a.y,b.y,f),z:mix(a.z,b.z,f)}
 }
 function text6(s,x,y,size,color='#162945',weight=600,max=W-100,align='left'){
 c.font=Math.round(weight/100)*100+' '+size+'px "Microsoft YaHei UI",sans-serif';c.fillStyle=color;c.textAlign=align;c.fillText(s,x,y,max)
 }
 function clock63(z,u){
 if(playing&&Math.abs(t-lastUI642)<.1)return;lastUI642=t;
 ui('zoom').value=z;if(!playing&&!offline65)ui('play').textContent=t>=cfg.duration-.01?'▶ 从头播放':'▶ 播放';
 ui('time').textContent=(t+pre()).toFixed(1)+' / '+(cfg.duration+pre())+'s';seek.value=t+pre();ui('tracks').style.setProperty('--played',(u*100)+'%')
 }
 let introCache611=null,nextIntro611=0;
 function intro611(real){
 const key=[cfg.kind,cfg.line,cfg.magnify,cfg.tiles,cfg.hd,!!atlas665,cfg.names,real,W,H].join('|');
 if(!introCache611||introCache611.key!==key){
 const part=cfg.kind==='single'?segments.filter(e=>e.l.id===cfg.line):segments;
 const a=real?'a':'b',focus=part[Math.floor(part.length/2)]?.pts[0][a]||{x:0,y:0};
 const paths=new Map(),nodes=new Map();
 for(const e of part){
 let path=paths.get(e.l);if(!path){path=new Path2D();paths.set(e.l,path)}
 for(let i=0;i<e.pts.length;i++){const q=e.pts[i][a];if(i)path.lineTo(q.x,q.y);else path.moveTo(q.x,q.y)}
 nodes.set(e.a,{q:e.pts[0][a],color:e.l.color});nodes.set(e.b,{q:e.pts.at(-1)[a],color:e.l.color})
 }
 const start=5*cfg.magnify;
 const view=z=>({z,x:-focus.x*(z-1)*start/(start-1)/W,y:-focus.y*(z-1)*start/(start-1)/H});
 introCache611={key,paths,nodes,lines:[...paths.keys()],view,start,maps:[{z:1}],sprites:new Map()};
 if(start>1.8)introCache611.maps.push({z:start/1.4})
 }
 const scene=introCache611;
 if(real&&cfg.tiles&&!cfg.hd){
 for(const m of scene.maps){
 if(m.canvas&&!m.ctx.isContextLost?.())continue;
 const v=scene.view(m.z);
 const drawBase=atlas665?street61:hd692;
 if(!drawBase(v,true))return null;
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('片头画布内存不足');
 drawBase(v,false,ctx);m.canvas=canvas;m.ctx=ctx
 }
 }
 pending61=false;return scene
 }
 function opening63(){
 const sec=9+t,real=geoOK&&!chron()||D.geo&&!dual;
 const scene=intro611(real);if(!scene)return;
 const {maps,lines,nodes,paths,view,start,sprites}=scene;
 const pull=smooth(sec/5.6),z=start**(1-pull),v=view(z);
 const live723=real&&cfg.tiles&&cfg.hd;
 if(live723&&!(scene.still&&sec>=5.6)&&!hd692(v,true,c,true))return;
 const px=W*(.5+v.x),py=H*(.51+v.y);
 c.save();c.fillStyle='#f6fafb';c.fillRect(0,0,W,H);
 if(scene.still&&sec>=5.6)c.drawImage(scene.still,0,0);
 else{
 if(live723)hd692(v,false,c,true);
 else if(real&&cfg.tiles){
 // Pan and zoom both snapshots in map coordinates. Between scales,
 // let the vector network carry the transition instead of upscaling tiles.
 for(const m of maps){
 const k=z/m.z,source=view(m.z);
 if((m.z>1&&k<1.01)||(m.z===1&&k>1.85))continue;
 const dx=px-W*(.5+source.x)*k,dy=py-H*(.51+source.y)*k;
 c.globalAlpha=m.z===1?1-smooth((k-1.06)/.79):smooth((k-1.01)/.31);

 c.drawImage(m.canvas,dx,dy,W*k,H*k)
 }
 }
 c.save();c.translate(px,py);c.scale(z,z);c.lineJoin=c.lineCap='round';
 c.globalAlpha=.22+.78*smooth((sec-.35)/3.2);c.lineWidth=1+4/z;
 for(const [l,path] of paths){c.strokeStyle=l.color;c.stroke(path)}
 c.restore();
 const boxes=[],size=13+72*(1-pull),nameAlpha=1-.72*smooth((sec-4)/1.5);
 for(const [id,{q,color}] of nodes){
 const x=px+q.x*z,y=py+q.y*z;
 if(x< -100||x>W+100||y< -100||y>H+100)continue;
 c.globalAlpha=pull;c.fillStyle='white';c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fill();c.stroke();
 if(!cfg.names)continue;
 const name=S(id).name,w=Math.min(W*.48,size*name.length);
 if(boxes.some(b=>Math.abs(x-b.x)<(w+b.w)*.51&&Math.abs(y-b.y)<size*1.18))continue;
 boxes.push({x,y,w});
 const em=size>38?88:40,key=id+'|'+em;
 let img=sprites.get(key);
 if(!img){
 img=document.createElement('canvas');img.width=Math.min(1400,Math.ceil(em*name.length+16));img.height=em*1.5;
 const ctx=img.getContext('2d');ctx.font='800 '+em+'px "Microsoft YaHei UI",sans-serif';ctx.textAlign='center';ctx.lineJoin='round';
 ctx.strokeStyle='#ffffffed';ctx.lineWidth=em*.105;ctx.strokeText(name,img.width/2,em*1.09,img.width-16);
 ctx.fillStyle=color;ctx.fillText(name,img.width/2,em*1.09,img.width-16);
 if(sprites.size>=360)sprites.delete(sprites.keys().next().value);
 sprites.set(key,img)
 }
 const width=w+16*size/em;c.globalAlpha=nameAlpha;c.drawImage(img,x-width/2,y-9-size*1.09,width,size*1.5)
 }
 if(sec>=5.6&&!scene.still){
 const still=document.createElement('canvas');still.width=W;still.height=H;still.getContext('2d').drawImage(cv,0,0);scene.still=still
 }
 }
 c.globalAlpha=1;

 const reveal=smooth((sec-5)/.85),right=W-65+(1-reveal)*W*.38;
 const night=cfg.design==='night',accent=cfg.design==='route'?lines[0].color:night?'#85f2dc':'#172f61';
 c.globalAlpha=reveal;c.fillStyle=night?'#102645f5':'#fffffff2';c.fillRect(0,0,W,275);
 const years=cfg.kind!=='single'&&events.length?[...new Set([Math.floor(events[0]/12),Math.floor(events.at(-1)/12)])].join(' — '):'';
 const title=cfg.title||D.title||'轨道交通';
 text6(title,right,147,116,accent,950,W-130,'right');
 text6(cfg.tagline||(cfg.kind==='single'?lines[0].name+' · 线路巡游':'轨道交通发展史')+'   '+years,right,226,44,night?'white':'#24447a',750,W-130,'right');
 let cols=Math.min(lines.length,Math.floor((W-96)/56)),step=Math.min(82,(W-96)/cols),rows=Math.ceil(lines.length/cols);
 c.fillStyle='#ffffffea';c.fillRect(0,H-52-rows*61,W,52+rows*61);
 lines.forEach((l,i)=>{let x=48+i%cols*step,y=H-28-(rows-Math.floor(i/cols))*61;c.globalAlpha=smooth((sec-5.4-i/lines.length*.85)/.4);c.fillStyle=l.color;c.beginPath();c.roundRect(x,y,step-6,52,9);c.fill();text6(l.code||l.name,x+step/2-3,y+37,31,'white',850,step-12,'center')});
 c.globalAlpha=smooth((sec-8.15)/.85);c.fillStyle='#f5f8fc';c.fillRect(0,0,W,H);
 c.restore();if(real&&cfg.tiles)text6('© OpenStreetMap contributors',30,H-6,17);
 clock63(1,0)
 }
 function draw(){
 if(t<0&&pre())return opening63();
 let u=t/cfg.duration,v=cam(u),fade=cfg.kind==='morph'?smooth((u-.15)/.68):D.geo?0:1;
 if(!dual&&cfg.kind==='morph')fade=D.geo?0:1;
 const tour=staged(),shot=tour||cfg.kind==='single'?shot61(u):null;
 if(chron()){fade=dual||!D.geo?1:0;
 if(shot&&!manual&&!cfg.keys.length){
 const z=cfg.magnify>1?1+(cfg.magnify-1)*smooth(shot.phase/.18)*smooth((.94-shot.phase)/.24):cfg.magnify;
 v={z,x:-shot.head.x*Math.max(0,z-1)/W,y:-shot.head.y*Math.max(0,z-1)/H}
 }
 }else if(cfg.kind==='history'&&!manual&&!cfg.keys.length){v.z=1+(cfg.magnify-1)*smooth((1-u)/.12)}else if(shot){fade=geoOK?0:1;if(!manual&&!cfg.keys.length)v=shot.camera}
 const px=W*(.5+v.x),py=H*(.51+v.y),lineW=clamp(7*v.z**.4,6,16),seen=new Map(),activeLines=new Set(),heads=[],labels=[],eventIndex=Math.min(events.length-1,Math.floor(u*.999999*events.length)),epoch=events[eventIndex];
 let km=0,missing=false,lead=null;
 pending61=false;if((shot&&!chron()||cfg.kind==='morph'&&fade<1)&&geoOK&&cfg.tiles&&!street61(v,true))return;
 c.fillStyle='#f5f8fc';c.fillRect(0,0,W,H);
 pending61=false;if((shot&&!chron()||cfg.kind==='morph'&&fade<1)&&geoOK&&cfg.tiles){street61(v);}if(tiles.length&&fade<1){c.globalAlpha=.52*(1-fade);for(let q of tiles)if(q.img.naturalWidth)c.drawImage(q.img,px+q.x*v.z,py+q.y*v.z,q.size*v.z+1,q.size*v.z+1);c.globalAlpha=1}
 let pathData=[];
 for(let e of segments){
 if(cfg.kind==='single'&&cfg.line!==e.l.id)continue;
 let m=timing(e.l),f=lim((u-m.start)/m.span),lo=0,hi=1,alpha=1;
 if(cfg.kind==='plan'||cfg.kind==='morph')f=1;
 if(tour||cfg.kind==='single'&&['grow','reverse'].includes(m.effect)){
 let a=e.clip61;if(!shot||!a||a.index>shot.index)continue;
 if(chron()&&a.index<shot.index&&shot.phase<.67)alpha=.64+.36*smooth(shot.phase/.67);if(a.index===shot.index){let f=lim((shot.d-a.start)/(a.end-a.start||1));if(a.rev)lo=1-f;else hi=f}
 }else if(history()){if(!e.o||e.o>epoch)continue;f=e.o===epoch?lim((u*events.length-eventIndex)*1.4):1;if(u>=.995)f=1;hi=f}
 else if(m.effect==='reverse')lo=lim((1-f)*e.n-e.i);
 else if(m.effect==='both'){lo=lim((1-f)*e.n/2-e.i);hi=lim((1+f)*e.n/2-e.i)}
 else if(m.effect==='fade')alpha=f;
 else hi=lim(f*e.n-e.i);
 if(hi<=lo||!alpha){if(!shot||e.clip61?.index!==shot.index||shot.d!==0||e.clip61.start!==0)continue}
 const pts=(fade===0||fade===1)&&cfg.kind!=='morph'?(e.cached642??=e.pts.map(p=>({... (fade?p.b:p.a),f:p.f}))):e.pts.map(p=>({f:p.f,x:mix(p.a.x,p.b.x,fade),y:mix(p.a.y,p.b.y,fade)}));
 function interp(q){let j=pts.findIndex(p=>p.f>=q);if(j<=0)return pts[0];let a=pts[j-1],b=pts[j],k=(q-a.f)/(b.f-a.f||1);return {x:mix(a.x,b.x,k),y:mix(a.y,b.y,k),f:q}}
 let first=interp(lo),last=interp(hi);
 if(cfg.kind==='single'&&!cfg.keys.length&&!manual&&(m.effect!=='reverse'||lo>0))lead=lo>0?first:last;
 pathData.push({e,ps:lo===0&&hi===1?pts:[first,...pts.filter(p=>p.f>lo&&p.f<hi),last],alpha});
 activeLines.add(e.l.id);km+=(e.km||0)*(hi-lo);if(e.km==null)missing=true;
 function add(id,p){if(tour&&shot?.p.o&&!serves52(e.l.id,id,shot.p.o))return;if(history()&&!serves52(e.l.id,id,epoch))return;if(!seen.has(id))seen.set(id,{id,p,lines:new Set(),color:e.l.color});seen.get(id).lines.add(e.l.id)}
 if(lo===0)add(e.a,first);if(hi===1)add(e.b,last);
 if(hi<1||lo>0)heads.push({p:lo>0?first:last,color:e.l.color})
 }
 if(lead&&!shot){let k=smooth(u/.11)*(1-smooth((u-.78)/.22));v={z:1+1.65*k,x:-lead.x*k*(1+1.65*k)/W,y:-lead.y*k*(1+1.65*k)/H}}
 let X=p=>W*(.5+v.x)+p.x*v.z,Y=p=>H*(.51+v.y)+p.y*v.z;
 c.lineCap=c.lineJoin='round';
 for(let {e,ps,alpha} of pathData){c.globalAlpha=alpha;c.beginPath();ps.forEach((p,i)=>i?c.lineTo(X(p),Y(p)):c.moveTo(X(p),Y(p)));c.lineWidth=lineW*clamp(e.l.width/9,.65,2);c.strokeStyle=e.l.color;c.stroke()}
 c.globalAlpha=1;
 function dot(x,y,r,color,width=2){c.fillStyle='white';c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.strokeStyle=color;c.lineWidth=width;c.stroke()}
 const overview=!!shot&&shot.wide>.5&&(shot.p.yearEnd||cfg.kind==='single');
 const degree=new Map(),ends=new Set();
 if(overview){
 for(const {e} of pathData)for(const id of [e.a,e.b]){
 const key=e.l.id+'|'+id;degree.set(key,(degree.get(key)||0)+1)
 }
 for(const [key,n] of degree)if(n===1)ends.add(key.split('|')[1])
 }
 let swaps=0;
 for(let q of seen.values()){
 let transfer=q.lines.size>1||D.links.some(a=>a.a===q.id&&seen.has(a.b)||a.b===q.id&&seen.has(a.a));if(transfer)swaps++;
 if(shot&&!overview&&!shot.p.order.has(q.id))continue;
 let x=X(q.p),y=Y(q.p);if(x< -15||x>W+15||y< -15||y>H+15)continue;dot(x,y,transfer?10:5.3,transfer?'#162945':q.color,transfer?3:2);
 if(transfer)dot(x,y,4,'#162945');
 const end=overview?ends.has(q.id):shot&&(q.id===shot.p.legs[0].a||q.id===shot.p.legs.at(-1).b);
 const silent=overview&&!end&&!transfer&&!keyStation(S(q.id));
 const order=shot?.p.order.get(q.id)??(10000+ordinal663.get(q.id));
 labels.push({x,y,id:q.id,end,order,silent,color:q.color,s:S(q.id).name,rank:end?-3:overview?(keyStation(S(q.id))?0:1):order<10000?-1:keyStation(S(q.id))?0:transfer?1:2})
 }
 if(!chron()&&shot&&shot.d<shot.p.total){let hx=X(shot.head),hy=Y(shot.head);c.beginPath();c.arc(hx,hy,24+5*Math.sin(t*7),0,Math.PI*2);c.globalAlpha=.24;c.fillStyle=shot.p.l.color;c.fill();c.globalAlpha=1;dot(hx,hy,14,shot.p.l.color,7)}
 else for(let q of heads)dot(X(q.p),Y(q.p),10,q.color,6);
 // Keep a label on the same side of its station during camera travel.
 const stationName=cfg.names&&!overview&&shot?.station?S(shot.station)?.name:'';
 const topLabel=shot&&!chron()?208:135,bottomLabel=H-(cfg.sub&&t>=cfg.captionAt&&t<=cfg.captionEnd?222:30);
 const occupied=labels.map(q=>[q.x-13,q.y-13,q.x+13,q.y+13]);
 if(cfg.stats||chron()&&shot)occupied.push([24,H-104,Math.min(712,W-20),H-22]);
 if(shot&&cfg.cards&&t-shot.p.start<Math.min(3,shot.p.span*.45))occupied.push([28,chron()?209:282,684,chron()?348:420]);
 if(stationName)occupied.push([30,chron()?136:210,Math.min(610,stationName.length*39+128),chron()?204:278]);
 if(cfg.intro.trim()&&t<Math.min(5,cfg.duration*.6))occupied.push([36,H-202-45*Math.ceil(cfg.intro.length/24),Math.min(W-36,916),H-150]);
 const stamp663=cfg.kind;
 if(stamp663!==labelScene663||t<lastLabel663||t-lastLabel663>.45){pins663.clear();labelScene663=stamp663}
 lastLabel663=t;
 const leaders=[],painted=[];
 const intersects=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
 const blocks=(r,x,y,u,v)=>{
 let lo=0,hi=1;
 for(const [start,delta,min,max] of [[x,u-x,r[0],r[2]],[y,v-y,r[1],r[3]]]){
 if(Math.abs(delta)<.001){if(start<min||start>max)return false;continue}
 const p=(min-start)/delta,q=(max-start)/delta;
 lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q));if(lo>hi)return false
 }
 return true
 };
 const cross=(a,b,c,d,e,f)=>(c-a)*(f-b)-(d-b)*(e-a);
 if(cfg.names)for(const q of labels.slice().sort((a,b)=>a.rank-b.rank||a.order-b.order)){
 const {x,y,s,id,end,order}=q;if(q.silent)continue;
 if(x<0||x>W||y<topLabel-12||y>bottomLabel+12)continue;
 const old=pins663.get(id);
 const baseSize=shot?clamp(17+3.9*Math.log2(v.z),16,39):clamp(22+5*Math.log2(v.z),21,43);
 const size=Math.round(4*(baseSize*(1-.12*(shot?.wide||0))))/4+(end?3:keyStation(S(id))?2:0);
 c.font='600 '+size+'px "Microsoft YaHei UI",sans-serif';
 const key=size+'|'+s;if(width642.size>8000)width642.clear();if(!width642.has(key))width642.set(key,(c.measureText(s)?.width||size*s.length)+18);
 const w=Math.min(W*.55,width642.get(key)),h=size+16;
 let nearest=Infinity,nx=0,ny=0;
 for(const other of labels)if(other!==q){
 const dx=other.x-x,dy=other.y-y,d=dx*dx+dy*dy;
 if(d<nearest){nearest=d;nx=dx;ny=dy}
 }
 const dense=nearest<Math.max(w+36,135)**2;
 const vertical=Math.abs(nx)>Math.abs(ny);
 const sides=vertical?[0,1,2,3]:[2,3,0,1];
 if(order%2)sides.splice(0,4,sides[1],sides[0],sides[3],sides[2]);
 const choices=old?[old]:[];
 for(const gap of [24,56,104,158,210,252]){
 for(const side of sides)choices.push({side,gap});
 for(const shift of [-.42,.42])for(const side of sides)choices.push({side,gap,shift});
 if(gap>=104&&!end&&q.rank>1)break
 }
 if(labels.length<75||q.rank<1){
 for(const gap of [46,104,170,236])for(const shift of [-1,1,-1.6,1.6])for(const side of [0,1])choices.push({side,gap,shift});
 if(old||end)choices.push(null);
 }
 let best=null;
 for(const pin of choices){
 if(!pin){
 if(best)break;
 for(const gap of [34,74,125,190,266,310])for(const shift of [-.8,.8,-1.25,1.25,-2,2,-2.5,2.5])for(const side of sides)choices.push({side,gap,shift});
 continue
 }
 const {side,gap,shift=0}=pin;
 let a=side<2?x-w/2+w*shift:side===2?x+gap:x-w-gap;
 let b=side>=2?y-h/2+h*shift:side===0?y-h-gap:y+gap;
 if(side<2)a=clamp(a,11,W-w-11);else b=clamp(b,topLabel+1,bottomLabel-h-1);
 const r=[a,b,a+w,b+h];
 if(a<10||b<topLabel||a+w>W-10||b+h>bottomLabel||occupied.some(o=>intersects(o,r)))continue;
 const u=clamp(x,a+5,a+w-5),v1=clamp(y,b+4,b+h-4),len=Math.hypot(u-x,v1-y);
 const ax=x+(u-x)*12/len,ay=y+(v1-y)*12/len;
 const line=[ax,ay,u,v1];
 if(leaders.some(l=>blocks(r,...l)))continue;
 const conflict=occupied.some((o,i)=>labels[i]!==q&&blocks(o,...line))||leaders.some(([j,k,m,n])=>cross(...line,j,k)*cross(...line,m,n)<0&&cross(j,k,m,n,ax,ay)*cross(j,k,m,n,u,v1)<0);
 if(conflict&&best)continue;
 best={r,line,pin,link:dense||gap>24||!!shift||end||!!old?.link||len>35};
 if(!conflict||pin===old)break
 }
 if(!best)continue;
 let {r,line,pin,link}=best;
 // Scroll with the map. Ease a placement change only through clear space.
 const changed=old&&old!==pin;
 const since=changed?t:old?.since??t-.2;
 if(old&&t-old.time<.15&&t-since<.22){
 const f=1-Math.exp(-Math.max(0,t-old.time)*21);
 const x0=mix(x+old.dx,r[0],f),y0=mix(y+old.dy,r[1],f);
 const next=[x0,y0,x0+w,y0+h];
 if(x0>=10&&y0>=topLabel&&x0+w<W-10&&y0+h<bottomLabel&&!occupied.some(o=>intersects(o,next))&&!leaders.some(l=>blocks(next,...l))){
 const tx=clamp(x,x0+5,x0+w-5),ty=clamp(y,y0+4,y0+h-4),dist=Math.hypot(tx-x,ty-y);
 if(dist>20){
 const nextLine=[x+(tx-x)*12/dist,y+(ty-y)*12/dist,tx,ty];
 if(!occupied.some((o,i)=>labels[i]!==q&&blocks(o,...nextLine))){
 r=next;line=nextLine;link=true
 }
 }
 }
 }
 pins663.set(id,{side:pin.side,gap:pin.gap,shift:pin.shift,link:!!link,since,time:t,dx:r[0]-x,dy:r[1]-y});
 occupied.push(r);if(link)leaders.push(line);
 painted.push({s,size,r,id})
 }
 for(const [x,y,u,w] of leaders){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,w);
 c.lineWidth=5;c.strokeStyle='#ffffffec';c.stroke();c.lineWidth=2;c.strokeStyle='#45556f';c.stroke()
 }
 for(const {s,size,r:[a,b,right]} of painted){
 c.font='600 '+size+'px "Microsoft YaHei UI",sans-serif';c.textAlign='left';c.lineJoin='round';c.lineWidth=6;c.strokeStyle='rgba(255,255,255,.98)';
 c.strokeText(s,a+9,b+size+3,right-a-18);text6(s,a+9,b+size+3,size,'#162945',600,right-a-18)
 }
 c.globalAlpha=1;
 function badge691(l,x,y,w,h){
 const code=String(l.code||l.name),color=l.color;
 const rgb=parseInt(color.slice(1),16),ink=((rgb>>16)*.299+((rgb>>8)&255)*.587+(rgb&255)*.114)>162?'#10213a':'#fff';
 c.save();c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,12);c.fill();
 c.lineWidth=1.5;c.strokeStyle='#ffffff80';c.stroke();
 const simple=/^[a-z0-9]{1,4}$/i.test(code),tag=simple&&l.name.replace(/\s/g,'')===code+'号线'?'号线':l.name===code?'':l.name;
 text6(code,x+w*(tag?.29:.5),y+h*.75,h*.72,ink,900,w*(tag?.46:.87),'center');
 if(tag)text6(tag,x+w*.53,y+h*.66,h*.39,ink,750,w*.42);
 c.restore()
 }
 function compact691(){
 if(!cfg.stats&&!(chron()&&shot))return;
 const values=cfg.stats?[activeLines.size+' 线',seen.size+' 站',swaps+' 换乘',missing?'里程待校准':km.toFixed(1)+' km']:[(shot.index+1)+' / '+clips.length];
 const x=34,y=H-95,w=cfg.stats?654:156,h=60;
 c.save();c.fillStyle='#ffffffed';c.beginPath();c.roundRect(x,y,w,h,16);c.fill();c.lineWidth=1.5;c.strokeStyle='#c6d5e2';c.stroke();
 const col=shot?.p.l.color||'#2761b5';
 c.fillStyle=col;c.beginPath();c.roundRect(x+12,y+12,6,36,3);c.fill();
 let start=x+24;
 values.forEach((v,i)=>{const span=cfg.stats?[122,134,160,206][i]:120;
 if(i){c.fillStyle='#d0dce6';c.fillRect(start,y+14,1,30)}
 text6(v,start+span/2,y+39,26,'#19324a',720,span-18,'center');start+=span});
 if(chron()){c.fillStyle=col;c.fillRect(x+20,y+h-4,(w-40)*u,4)}
 c.restore()
 }
 if(chron()&&shot){
 const {p,index,phase}=shot,ink='#102940',col=p.l.color;
 c.fillStyle='white';c.fillRect(0,0,W,128);c.fillStyle=col;c.fillRect(0,0,16,128);
 text6(p.o?String(Math.floor(p.o/12)):'第 '+(index+1)+' 期',42,90,76,ink,850,205);
 if(p.o)text6(String(p.o%12+1).padStart(2,'0')+' 月',252,87,32,ink,700,94);
 text6(cfg.title,375,49,28,'#536779',600,W-435);
 badge691(p.l,372,60,130,56);
 text6(p.from+' → '+p.to,522,102,36,ink,780,W-782);
 text6('新增 '+p.stops+' 站',W-46,98,32,ink,700,210,'right');
 }else{
 c.fillStyle='#f5f8fcf5';c.fillRect(0,0,W,125);
 text6(cfg.title,50,66,48,'#152944',750,W-380);
 text6(history()?Math.floor(epoch/12)+' 年 '+(epoch%12+1)+' 月':cfg.kind==='single'?ls.find(l=>l.id===cfg.line).name:templates.find(x=>x[0]===cfg.kind)[1],W-50,65,32,'#2162d0',700,320,'right');
 if(shot){let p=shot.p,stamp=p.o?Math.floor(p.o/12)+'年'+(p.o%12+1)+'月  ':'';
 c.fillStyle='#112843ed';c.beginPath();c.roundRect(35,128,W-70,72,15);c.fill();
 badge691(p.l,44,136,136,56);
 text6(stamp+(tour&&overview?'年度全网 · ':'')+p.from+' → '+p.to,201,175,31,'white',650,W-505);
 text6((tour?'本期新增 ':'全线 ')+p.stops+' 站',W-62,175,29,'#80e4db',650,220,'right')}
 if(cfg.kind==='report'){
 const max=Math.max(1,...ls.map(l=>segments.filter(e=>e.l===l).reduce((n,e)=>n+(e.km||1),0)));
 const list=ls.filter(l=>activeLines.has(l.id)).map(l=>({l,k:pathData.filter(p=>p.e.l===l).reduce((n,p)=>n+(p.e.km||0)*(p.ps.at(-1).f??1),0)})).sort((a,b)=>b.k-a.k).slice(0,5);
 let x=50,y=165;
 if(list.length&&!missing){c.fillStyle='#ffffffed';c.fillRect(x-12,y-10,350,58+list.length*54);text6('各线里程 · km',x,y+22,25);list.forEach(({l,k},i)=>{let row=y+68+i*54;text6(l.name,x,row,21,'#142b4d',600,96);c.fillStyle=l.color;c.fillRect(x+101,row-16,k/max*142,15);text6(k.toFixed(1),x+316,row,20,'#152944',600,70,'right')})}
 }
 let xx=50;for(let l of ls)if(activeLines.has(l.id)){c.fillStyle=l.color;c.fillRect(xx,94,Math.min(86,(W-120)/ls.length)-5,8);xx+=Math.min(86,(W-120)/ls.length)}
 }
 compact691();
 if(stationName){
 const y=chron()?139:212,w=Math.min(570,stationName.length*39+82);
 c.fillStyle='#102741ed';c.beginPath();c.roundRect(36,y,w,60,14);c.fill();
 dot(66,y+30,10,shot.p.l.color,5);text6(stationName,91,y+43,36,'white',750,w-70)
 }
 const introSpan=Math.min(5,cfg.duration*.6);
 if(cfg.intro.trim()&&t<introSpan){
 c.save();c.globalAlpha=smooth((introSpan-t)/.55);
 const rows=cfg.intro.trim().replace(/\s+/g," ").match(/.{1,24}/gu)||[],h=rows.length*45+42;
 c.fillStyle='#102940ed';c.fillRect(36,H-150-h,Math.min(W-72,880),h);
 rows.forEach((s,i)=>text6(s,65,H-150-h+53+i*45,31,'white',550,W-135));c.restore()
 }
 if(cfg.sub&&t>=cfg.captionAt&&t<=cfg.captionEnd){c.save();if(cfg.intro.trim()&&t<introSpan)c.translate(0,-250);const light=cfg.subtitleStyle==='light';
 if(cfg.subtitleStyle==='outline'){c.font='600 33px "Microsoft YaHei UI",sans-serif';c.textAlign='center';c.strokeStyle='#132c50';c.lineWidth=7;c.strokeText(cfg.sub,W/2,H-169,W*.72)}
 else{c.fillStyle=light?'#fffffff0':'#132c50ee';c.fillRect(W*.12,H-214,W*.76,66)}
 text6(cfg.sub,W/2,H-169,33,light?'#132c50':'white',600,W*.72,'center');c.restore()}
 if(shot&&cfg.cards){
 const p=shot.p,sec=t-p.start,span=Math.min(3,p.span*.45);
 if(sec<span){
 const y=chron()?218:290,w=Math.min(W-96,640);
 c.save();c.globalAlpha=smooth((span-sec)/.45);c.fillStyle='#ffffffef';c.beginPath();c.roundRect(36,y,w,122,16);c.fill();
 c.fillStyle=p.l.color;c.fillRect(36,y+13,9,96);
 badge691(p.l,60,y+12,112,48);
 text6(p.from+' → '+p.to,188,y+49,32,'#172f51',800,w-168);
 text6((cfg.kind==='single'?'全线 ':'新增 ')+p.stops+' 站'+(p.length==null?'':'    '+p.length.toFixed(1)+' km'),63,y+96,28,'#426188',650,w-48);c.restore()
 }}
 if(cfg.endText&&t>cfg.duration-Math.min(3,cfg.duration*.22)){
 c.save();c.globalAlpha=smooth((t-cfg.duration+Math.min(3,cfg.duration*.22))/.55);
 c.fillStyle='#102645ed';c.fillRect(0,H*.39,W,H*.22);if(cfg.design==='route'){c.fillStyle=(shot?.p.l||ls[0]).color;c.fillRect(0,H*.39,W,12)}text6(cfg.endText,W/2,H*.52,60,cfg.design==='night'?'#85f2dc':'white',800,W*.89,'center');c.restore()
 }
 if((cfg.kind==='morph'&&cfg.tiles&&geoOK&&fade<1)||(shot&&geoOK&&cfg.tiles))text6('© OpenStreetMap contributors',36,H-8,18);
 clock63(v.z,u)
 }


 function tracks(){
 let rail=(title,html)=>'<div class="track60"><span>'+title+'</span><div>'+html+'</div></div>';
 const block=(x,w,color,label,attr='')=>'<button '+attr+' style="left:'+x*100+'%;width:'+Math.max(.6,w*100)+'%;background:'+color+'" title="'+esc(label)+'">'+esc(label)+'</button>';
 let line=ls.find(l=>l.id===cfg.line),m=timing(line);
 ui('tracks').innerHTML=rail('镜头',cfg.keys.map((q,i)=>block(Math.min(.97,q.u),.032,'#7946c9','◆','data-k="'+i+'"')).join('')||'<em>自动镜头</em>')+
 rail(history()||staged()?'建设':'线路',staged()?clips.map((p,i)=>block(p.start/cfg.duration,p.span/cfg.duration,p.l.color,(p.o?Math.floor(p.o/12)+'年'+(p.o%12+1)+'月 ':'')+p.from+' → '+p.to,'data-t="'+p.start/cfg.duration+'"')).join(''):history()?events.map((e,i)=>block(i/events.length,1/events.length,'#227868',Math.floor(e/12)+'年','data-t="'+i/events.length+'"')).join(''):ls.filter(l=>cfg.kind!=='single'||l===line).map(l=>{let m=timing(l);return block(m.start,m.span,l.color,l.name,'data-l="'+esc(l.id)+'"')}).join(''))+
 rail('字幕',cfg.sub?block(cfg.captionAt/cfg.duration,(cfg.captionEnd-cfg.captionAt)/cfg.duration,'#265bab',cfg.sub):'<em>填写字幕后显示</em>');
 ui('start').value=(m.start*cfg.duration).toFixed(2);ui('span').value=(m.span*cfg.duration).toFixed(2);ui('effect').value=m.effect;
 ui('timing').hidden=staged()||history()||['morph','plan'].includes(cfg.kind);ui('line').hidden=ui('timing').hidden;
 ui('tileWrap').style.display=['tour','single','morph'].includes(cfg.kind)&&geoOK?'block':'none';
 ui('openBox').hidden=!supported();ui('watch').hidden=!pre();ui('magText').textContent=cfg.magnify.toFixed(2)+'×';
 ui('help').textContent=({chronicle:D.timeline?.length?'按年月推近新增区段，再拉回全景。点建设轨道可跳转。':'暂按线路顺序播放。在建设历史填写开通月份即可显示年月。',tour:(geoOK?'推近和拉远各 '+cfg.move+' 秒，年内展示新增区段，年末展示全网，停留 '+cfg.hold+' 秒。':'尚未建立地理坐标，暂按示意图巡游。')+(D.timeline?.length?'按已排建设项目播放。':'无建设项目，按线路顺序播放。'),history:history()?'沿用时间轴，按开通事件播放。未安排的区段不显示。':'尚无开通项目，先用逐线动画预览。请在时间轴安排开通月份。',morph:dual?'同一车站从真实位置平滑移到示意图位置。可选街道底图。':'缺少另一套坐标。请先在编辑器切换一次地图模式，完成排版后再使用。',single:'选择一条线路，镜头自动跟随延伸方向。',grow:'直接点播放。想改节奏，可选择线路调整开始时间。',plan:'从局部拉远到全网，适合展示最终规划。',short:'竖屏，多条线路依次交叠出现。',report:'按线路累计展示站数、换乘和里程。'})[cfg.kind]+(D.map?.estimated?' 地理里程为估算值。':'');
 draw()
 }
 function sync(){
 const n=(D.timeline||[]).filter(q=>routes.has(q.l)).length||ls.length;
 const min=cfg.kind==='tour'?Math.max(16*n,Math.ceil((2*cfg.move+cfg.hold)*n+.68*Math.max(edges.length,(D.timeline||[]).reduce((sum,q)=>{
 const l=ls.find(l=>l.id===q.l);if(!l)return sum;
 const ss=l.p.filter(p=>p.s).map(p=>p.s),i=ss.indexOf(q.a),j=ss.indexOf(q.b);
 return sum+(l.closed&&j<=i?ss.length+j-i:Math.abs(j-i))
 },0)))):chron()?Math.max(3,3*n,Math.ceil(n+.45*edges.length)):3;
 ui('duration').min=min;ui('duration').max=staged()?Math.max(300,20*n,min):300;
 if(cfg.duration<min){if(t===cfg.duration)t=min;cfg.duration=min}
 ui('pace').hidden=!['tour','single'].includes(cfg.kind);
 ui('cardLabel').hidden=!(staged()||cfg.kind==='single');
 ui('hdLabel').hidden=!cfg.tiles||!geoOK;
 for(let k of ['move','hold','transition','cards','hd','endText','tagline','subtitleStyle','design','kind','duration','ratio','line','title','opening','magnify','intro','volume','sub','stats','names','tiles','captionAt','captionEnd'])ui(k)[typeof cfg[k]==='boolean'?'checked':'value']=cfg[k];
 seek.max=cfg.duration+pre();prepare();tracks()
 }
 function pause(){nextIntro611=0;wait61=0;hush();cancelAnimationFrame(raf);playing=false;ui('play').textContent='▶ 播放'}
 function jump(x){if(record)return;pause();manual=null;t=clamp(x,-pre(),cfg.duration);draw()}
 function tick(now){if(!playing)return;
 if(t<0&&pre()){
 if(now<nextIntro611-1){raf=requestAnimationFrame(tick);return}
 nextIntro611=(nextIntro611>now-10?nextIntro611:now)+(wait61?65:1000/60)
 }else nextIntro611=0;
 if(!wait61)t=clamp((now-begin)/1000,-pre(),cfg.duration);
 try{draw();if(output662?.isContextLost?.())throw Error('录制画布失效，请重新生成。')}
 catch(e){pause();failed61=true;record?.stop();ui('status').textContent=e.message;return}
 if(pending61){
 if(output662)meter610('等待底图',(t+pre())/(cfg.duration+pre()),cfg.duration-t);if(!wait61){hush();wait61=now;if(record?.state==='recording')record.pause();ui('status').textContent=t<0?'正在加载片头当前镜头的地图细节…':'正在补齐底图，影片暂时停留在上一帧…'}
 if(now-wait61>(strict662||t<0?45000:15000)){pause();failed61=true;wait61=0;record?.stop();ui('status').textContent='底图加载超时。请检查网络或关闭底图后重试。';return}
 raf=requestAnimationFrame(tick);return
 }
 if(wait61){begin+=now-wait61;wait61=0;if(record?.state==='paused')record.resume();listen();ui('status').textContent=record?'正在录制，请保持窗口在前台。':'底图已就绪'}
 if(output662){output662.drawImage(cv,0,0);meter610('兼容录制',(t+pre())/(cfg.duration+pre()),cfg.duration-t)}
 if(t>=cfg.duration){pause();const end=record;if(end)setTimeout(()=>{if(end.state==='recording')end.stop()},120)}else raf=requestAnimationFrame(tick)}
 function play(){if(t>=cfg.duration-.01)t=-pre();manual=null;playing=true;listen();begin=performance.now()-1000*t;ui('play').textContent='Ⅱ 暂停';raf=requestAnimationFrame(tick)}
 ui('play').onclick=()=>{if(!record)playing?pause():play()};ui('rew').onclick=()=>jump(-pre());seek.oninput=()=>jump(+seek.value-pre());
 ui('watch').onclick=()=>{if(record)return;pause();manual=null;t=-pre();play()};
 ui('opening').onchange=()=>{pause();cfg.opening=ui('opening').checked;t=cfg.duration;sync()};
 ui('magnify').oninput=()=>{cfg.magnify=+ui('magnify').value;manual=null;ui('magText').textContent=cfg.magnify.toFixed(2)+'×';
 if(!playing&&t>=0&&!cfg.keys.length&&t>=cfg.duration-.01)t=staged()?cfg.duration*.45/Math.max(1,clips.length):cfg.duration*.45;draw()};

 ui('kind').onchange=()=>{pause();if((cfg.keys.length||cfg.timing.length)&&!confirm('更换模板会重置当前镜头和线路时间。继续吗？')){ui('kind').value=cfg.kind;return}cfg.kind=ui('kind').value;cfg.ratio=cfg.kind==='short'?'tall':'wide';cfg.duration=({chronicle:Math.max(24,6*((D.timeline||[]).length||ls.length)),tour:Math.max(30,((D.timeline||[]).filter(q=>routes.has(q.l)).length||ls.length)*20),single:28,short:15,morph:10,history:45,plan:12})[cfg.kind]||24;cfg.keys=[];cfg.timing=[];cfg.tiles=['tour','single','morph'].includes(cfg.kind)&&geoOK;manual=null;t=cfg.duration;sync()};
 for(let k of ['move','hold','transition','cards','hd','subtitleStyle','design','ratio','line','duration','captionAt','captionEnd','tiles','names','stats'])ui(k).onchange=()=>{
 pause();let b=ui(k);cfg[k]=b.type==='checkbox'?b.checked:b.type==='number'?+b.value:b.value;
 cfg.move=clamp(cfg.move,.5,10);cfg.hold=clamp(cfg.hold,0,20);cfg.duration=clamp(cfg.duration,3,+ui('duration').max);cfg.captionAt=clamp(cfg.captionAt,0,cfg.duration-.1);cfg.captionEnd=clamp(cfg.captionEnd,cfg.captionAt+.1,cfg.duration);t=Math.min(t,cfg.duration);sync()
 };
 for(let k of ['endText','tagline','title','sub','intro'])ui(k).oninput=()=>{cfg[k]=ui(k).value;if(k==='intro'&&!playing&&(t>5||t<0))t=0;tracks()};
 function untime(){cfg.timing=cfg.timing.filter(m=>m.id!==cfg.line)}
 ui('resetLine').onclick=()=>{untime();tracks()};
 for(let k of ['start','span','effect'])ui(k).onchange=()=>{pause();untime();let start=clamp(+ui('start').value,0,cfg.duration-.1);cfg.timing.push({id:cfg.line,start:start/cfg.duration,span:clamp(+ui('span').value,.1,cfg.duration-start)/cfg.duration,effect:ui('effect').value});prepare();tracks()};
 ui('tracks').onclick=e=>{
 if(record)return;let b=e.target.closest('button'),r=e.target.closest('.track60>div');if(!r)return;
 let u=lim((e.clientX-r.getBoundingClientRect().left)/r.clientWidth);
 if(b?.dataset.t!=null)u=+b.dataset.t;if(b?.dataset.k!=null)u=cfg.keys[+b.dataset.k].u;
 if(b?.dataset.l){cfg.line=b.dataset.l;ui('line').value=cfg.line}
 jump(u*cfg.duration);tracks()
 };
 cv.onpointerdown=e=>{if(record)return;pause();cv.setPointerCapture(e.pointerId);dragging={x:e.clientX,y:e.clientY,...{cam:{...cam(t/cfg.duration)}}}};
 cv.onpointermove=e=>{if(!dragging)return;manual={...dragging.cam,x:dragging.cam.x+(e.clientX-dragging.x)/cv.clientWidth,y:dragging.cam.y+(e.clientY-dragging.y)/cv.clientHeight};draw()};
 cv.onlostpointercapture=()=>dragging=null;
 function zoom(z){if(record)return;pause();manual={...cam(t/cfg.duration),z:clamp(z,.6,10)};draw()}
 cv.onwheel=e=>{e.preventDefault();zoom(cam(t/cfg.duration).z*(e.deltaY>0?.91:1.1))};ui('zoom').oninput=()=>zoom(+ui('zoom').value);
 ui('key').onclick=()=>{if(t<0)return ui('status').textContent='请在正片中记录镜头。';pause();let u=t/cfg.duration;let nowCam=cam(u);cfg.keys=cfg.keys.filter(k=>Math.abs(k.u-u)>.003);cfg.keys.push({...nowCam,u});cfg.keys.sort((a,b)=>a.u-b.u);manual=null;tracks()};
 ui('resetCam').onclick=()=>{manual=null;cfg.keys=[];tracks()};
 let directory610=null,started610=0,stop610=false,finishing610=false;
 const links610=[];
 function close610(callback){
 function handle(){if(modal.open&&cv.isConnected)return;modal.removeEventListener('close',handle);callback()}
 modal.addEventListener('close',handle)
 }
 const guard610=e=>{if((record||finishing610)&&(e.type==='cancel'||e.target.closest?.('[data-a="close"]'))){e.preventDefault();e.stopImmediatePropagation();ui('status').textContent='请先结束录制或取消生成，避免丢失文件。';ui('export').scrollIntoView({block:'nearest'})}};
 modal.addEventListener('cancel',guard610);modal.addEventListener('click',guard610,true);
 close610(()=>{modal.removeEventListener('cancel',guard610);modal.removeEventListener('click',guard610,true)});
 const time610=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+' 分 '+s%60+' 秒'};
 const history722=document.createElement('details'),head722=document.createElement('summary'),list722=document.createElement('div');
 history722.open=true;history722.style.cssText='background:#f3f7fc;border-radius:12px;padding:12px;font-size:13px;line-height:1.65;color:#263954;overflow-wrap:anywhere';
 head722.style.cssText='cursor:pointer;font-weight:700';list722.style.cssText='max-height:235px;overflow:auto';
 history722.append(head722,list722);ui('files').after(history722);
 const key722='gh.movie.log.2',stamp722=n=>new Date(n).toLocaleString('zh-CN',{hour12:false});
 let job722=null,mem722=[],volatile722=false;
 function rows722(){try{return volatile722?mem722:JSON.parse(localStorage.getItem(key722)||'[]')}catch{return mem722}}
 function save722(row){
 mem722=[row,...rows722().filter(x=>x.id!==row.id)].sort((a,b)=>b.start-a.start).slice(0,50);
 try{localStorage.setItem(key722,JSON.stringify(mem722))}catch{volatile722=true}
 }
 function db722(id,blob){
 return deadline722(new Promise((resolve,reject)=>{
 const q=indexedDB.open('gh.movie.files.2',1);
 q.onupgradeneeded=()=>q.result.createObjectStore('videos');
 q.onerror=()=>reject(q.error);
 q.onsuccess=()=>{
 const db=q.result;
 try{
 const tx=db.transaction('videos',blob?'readwrite':'readonly'),store=tx.objectStore('videos');
 const op=blob?store.put(blob,id):store.get(id);
 if(blob){const keys=store.getAllKeys();keys.onsuccess=()=>keys.result.filter(k=>k!==id).sort().slice(0,-2).forEach(k=>store.delete(k))}
 tx.oncomplete=()=>resolve(op.result);tx.onabort=()=>reject(tx.error)
 }catch(e){reject(e)}finally{db.close()}
 }
 }),30000)
 }
 function show722(){
 const rows=rows722();
 head722.textContent='导出记录 · 本机 '+rows.length+(volatile722?'（存储受限，仅本页）':'');
 list722.replaceChildren();
 const hint=document.createElement('div');hint.textContent='保留近 50 条记录，空间允许时缓存最近 3 个视频。浏览器下载请按 Ctrl+J，在下载记录中打开所在文件夹。';list722.append(hint);
 for(const row of rows){
 const card=document.createElement('div');card.style.cssText='border-top:1px solid #d6e1ef;padding:9px 0;white-space:pre-line';
 const stale=!row.end&&Date.now()-row.last>90000;
 const state=row.end?row.result:stale?'可能已中断 · 最后响应 '+stamp722(row.last):row.phase;
 card.textContent=state+'\n'+row.dir+' / '+row.name+'\n开始 '+stamp722(row.start)+(row.end?'\n结束 '+stamp722(row.end)+' · 耗时 '+time610((row.end-row.start)/1000):'')+(row.detail?'\n'+row.detail:'');
 if(row.cached&&rows.filter(x=>x.cached).slice(0,3).includes(row)){
 const b=document.createElement('button');b.type='button';b.textContent='重新下载';b.style.cssText='display:block;color:#145ccb;margin-top:6px';
 b.onclick=async()=>{try{const blob=await db722(row.id);if(!blob)throw Error();link610(blob,row.name,'下载副本').click()}catch{b.textContent='缓存不可用，请查看原保存位置'}};
 card.append(b)
 }
 list722.append(card)
 }
 }
 function start722(name){
 const now=Date.now();
 job722={id:now+'-'+Math.random(),start:now,last:now,phase:'准备导出',name:clean610(name||ui('filename').value),dir:directory610?directory610.name:'浏览器下载目录'};
 save722(job722);show722()
 }
 function finish722(result,detail=ui('status').textContent){
 if(!job722)return;
 Object.assign(job722,{end:Date.now(),result,detail});save722(job722);job722=null;show722()
 }
 async function cache722(blob,name){
 const row=job722;if(!row)return;
 row.name=name;row.phase='缓存成片';save722(row);show722();
 try{await db722(row.id,blob);row.cached=true}catch{row.cached=false}
 save722(row);show722()
 }
 const heartbeat722=setInterval(()=>{if(job722){job722.last=Date.now();save722(job722);show722()}},5000);
 function lost722(){finish722('页面离开 · 导出中断','请检查下载记录或缓存')}
 window.addEventListener('pagehide',lost722);
 close610(()=>{clearInterval(heartbeat722);window.removeEventListener('pagehide',lost722);lost722()});show722();
 function meter610(title,f,eta){
 if(job722)job722.phase=title+' · '+Math.floor(f*100)+'%';
 const elapsed=(performance.now()-started610)/1000;
 ui('meter').hidden=false;ui('bar').value=clamp(f,0,1);
 const remain=eta??(f>.005?elapsed*(1-f)/f:null);
 ui('eta').textContent=title+' · '+Math.floor(f*100)+'%'+(f>=1?'':remain==null?' · 正在估算':' · 预计剩余 '+time610(remain))
 }
 function begin610(){start722();
 started610=performance.now();stop610=false;meter610('准备导出',0,+ui('mode').value?null:cfg.duration+pre())
 }
 const clean610=name=>name.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').trim().slice(0,90)||'轨绘';
 ui('filename').value=cfg.title||'轨绘';
 ui('folder').onclick=async()=>{
 if(!window.showDirectoryPicker||record||finishing610)return;
 try{const d=await window.showDirectoryPicker({mode:'readwrite',id:'guihui-movies'});
 directory610=d;ui('location').textContent='保存到 '+d.name+' 文件夹';ui('defaultDir').hidden=false}
 catch(e){if(e.name!=='AbortError')ui('location').textContent='无法选择文件夹，将使用浏览器下载。'}
 };
 ui('defaultDir').onclick=()=>{directory610=null;ui('location').textContent='浏览器下载目录 · Ctrl+J 查看';ui('defaultDir').hidden=true};
 if(!window.showDirectoryPicker){ui('folder').hidden=true;ui('location').textContent='使用浏览器下载目录。可在浏览器下载设置中更改位置。'}
 function link610(blob,name,label){
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);links610.push(a.href);
 a.textContent=label+' · '+name+' ('+(blob.size/1048576).toFixed(1)+' MB)';a.style.cssText='display:block;overflow-wrap:anywhere;padding:6px 0;color:#1555b8';
 ui('files').prepend(a);return a
 }
 let screen721=null,active721=false,waiting721=false,held721=false;
 const notice721=document.createElement('div');
 notice721.style.cssText='font-size:13px;line-height:1.5;color:#97500a;margin:6px 0';
 notice721.setAttribute('role','status');ui('status').before(notice721);
 function warn721(){notice721.textContent='无法保持亮屏，请临时延长系统休眠时间，并保持本页在前台。'}
 async function acquire721(){
 if(!active721||document.hidden||waiting721||screen721)return;
 waiting721=true;
 try{
 const lock=await navigator.wakeLock.request('screen');
 if(!active721||document.hidden){await lock.release();return}
 if(lock.released){warn721();return}
 screen721=lock;notice721.textContent='已开启防息屏 · 请保持本页在前台，完成后自动解除。';
 lock.addEventListener('release',()=>{if(screen721!==lock)return;screen721=null;if(active721&&!document.hidden)warn721()},{once:true})
 }catch{if(active721)warn721()}finally{waiting721=false}
 }
 function leave721(e){e.preventDefault();e.returnValue=true}
 function guard721(){
 if(active721||ended)return;
 active721=true;window.addEventListener('beforeunload',leave721);
 notice721.textContent='正在申请保持亮屏…';acquire721()
 }
 function done721(){
 active721=held721=false;window.removeEventListener('beforeunload',leave721);
 const old=screen721;screen721=null;old?.release().catch(()=>{});notice721.textContent=''
 }
 function visibility721(){
 if(!active721)return;
 if(document.hidden){
 const old=screen721;screen721=null;old?.release().catch(()=>{});
 if(playing&&output662&&t<cfg.duration&&['recording','paused'].includes(record?.state)){
 held721=true;pause();if(record.state==='recording')record.pause();
 ui('status').textContent='兼容录制暂停，回到本页后继续。'
 }
 }else{
 acquire721();
 if(held721&&record?.state==='paused'){
 held721=false;record.resume();playing=true;listen();begin=performance.now()-1000*t;raf=requestAnimationFrame(tick);
 ui('status').textContent='已从暂停位置继续录制。'
 }
 }
 }
 document.addEventListener('visibilitychange',visibility721);
 close610(()=>{done721();document.removeEventListener('visibilitychange',visibility721)});
 async function deliver610(blob,ext,title=ui('filename').value,partial=false){
 if(!blob?.size){ui('status').textContent='没有收到视频数据，请重试。';finish722('失败');return}
 guard721();finishing610=true;stop610=false;
 const button=ui('export'),oldLabel=button.textContent;
 const prefix=clean610(title)+(partial?'_未完成':'')+'_'+new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().replace(/[-:.TZ]/g,'').slice(0,17);
 try{
 button.textContent='取消转换';
 let a;
 if(ext==='webm'){
 a=link610(blob,prefix+'.webm','下载 WebM 原片');
 if(ui('mp4').checked){
 await cache722(blob,prefix+'.webm');
 started610=performance.now();meter610('转换 MP4',0);
 ui('status').textContent='正在本机转为 MP4，原片可随时下载。';
 try{const mp4=await convert610(blob,f=>meter610('转换 MP4',f),()=>stop610||ended);
 if(stop610||ended||!mp4){ui('status').textContent='转换已取消，原片仍可下载。';ui('meter').hidden=true;return}
 blob=mp4;ext='mp4';a=null
 }catch(e){ui('status').textContent='MP4 转换未完成 · '+e.message+' 请点击下方原片链接。';ui('meter').hidden=true;return}
 }
 }
 const name=prefix+'.'+ext;
 if(!a)a=link610(blob,name,'再次下载');
 await cache722(blob,name);
 button.disabled=true;meter610('正在保存',.99,1);
 const note=partial?'仅保留了中断前的片段。':'';
 if(directory610){
 let stream;
 try{
 const handle=await deadline722(directory610.getFileHandle(name,{create:true}),90000);stream=await deadline722(handle.createWritable(),90000);
 await deadline722(stream.write(blob),90000);await deadline722(stream.close(),90000);stream=null;
 const file=await deadline722(handle.getFile(),90000);if(file.size!==blob.size)throw Error('文件大小不匹配');
 ui('status').textContent=note+'已保存至 '+directory610.name+' / '+name;meter610('保存完成',1);finish722(partial?'片段已写入':'已写入并核对大小');return
 }catch(e){if(stream)await deadline722(stream.abort(),90000).catch(()=>{});ui('status').textContent=note+'目录写入失败，已改用浏览器下载。可点击下方链接重试。'}
 }else ui('status').textContent=note+'已请求下载 '+name+'。在浏览器下载记录中查看，未出现时点击下方链接。';
 if(job722)job722.dir='浏览器下载目录';a.click();meter610('文件已生成',1);finish722(partial?'片段已生成 · 已请求下载':'已生成 · 已请求下载')
 }catch(e){ui('status').textContent='输出异常 · '+e.message}finally{finish722(stop610?'转换取消':job722?.name.endsWith('.webm')?'仅生成 WebM':'输出异常');done721();finishing610=false;button.disabled=false;button.textContent=oldLabel;if(!ended)ui('files').scrollIntoView({block:'nearest'})}
 }
 ui('title').addEventListener('input',()=>{if(!ui('filename').dataset.edited)ui('filename').value=cfg.title});ui('filename').oninput=()=>ui('filename').dataset.edited='1';
 ui('existing').onchange=async()=>{
 const file=ui('existing').files[0];ui('existing').value='';
 if(!file||record||finishing610)return;
 pause();start722(file.name);ui('mp4').checked=true;await deliver610(file,'webm',file.name.replace(/\.webm$/i,''))
 };
 close610(()=>{setTimeout(()=>links610.forEach(u=>URL.revokeObjectURL(u)),60000)});

 async function render65(){
 if(busy)return ui('status').textContent='请等配乐读取完毕。';
 pause();manual=null;dragging=null;let cancelled=false;
 const old=t,button=ui('export'),status=ui('status'),label=button.textContent;
 const controls=[...ui('studio').querySelectorAll('input,select,textarea,button')].filter(b=>b!==button&&!b.disabled);
 controls.forEach(b=>b.disabled=true);button.textContent='取消生成';offline65=true;usedLower=false;
 guard721();record={state:'encoding',stop(){cancelled=true}};ui('studio').classList.add('record60');
 try{
 status.textContent='正在试编码，检测当前分辨率和配乐支持…';
 const choice=await deadline722(choose66(cv,+ui('mode').value,buffer,ui('mp4').checked,cfg.hd&&cfg.tiles));
 if(cancelled||ended)return;
 if(!choice){
 ui('mode').value='0';
 if(window.MediaRecorder&&cv.captureStream){status.textContent='当前设备不支持本次逐帧编码，已切换到兼容录制。再次点击导出开始实时播放。';return}
 throw Error('浏览器没有可用的视频编码功能。')
 }
 await lock665(()=>cancelled||ended);if(cancelled||ended)return;
 let lastLevel724=null;
 const blob=await encode65(cv,cfg.duration+pre(),+ui('mode').value,buffer,cfg.volume/100,async(sec,i,n)=>{
 t=sec-pre();const start=performance.now();
 for(;;){
 if(cancelled||ended)return;
 allowLower=performance.now()-start>3500;draw();
 if(!pending61&&!tiles.some(q=>!q.img.complete||!q.img.naturalWidth))break;
 status.textContent='等待高清底图 · 第 '+(i+1)+' / '+n+' 帧';
 if(performance.now()-start>30000)throw Error('底图等待超时，未输出缺图视频。请重试或关闭街道底图。');
 await new Promise(r=>setTimeout(r,100))
 }
 if(i%5===0)meter610('逐帧生成',i/n);if(i%5===0)status.textContent=choice.label+' · 正在逐帧生成 '+(100*i/n).toFixed(1)+'% · '+(i+1)+' / '+n
 const level=t>=0&&cfg.hd&&cfg.tiles&&viewport692?.detail?viewport692.z:null;
 const refresh=level!==null&&level!==lastLevel724;
 lastLevel724=level;return refresh
 },()=>cancelled||ended,choice);
 if(cancelled||ended||!blob){status.textContent='已取消生成';return}
 await deliver610(blob,choice.ext);
 }catch(e){status.textContent=e.message||'编码失败，请改用兼容录制。'}
 finally{done721();if(ui('bar').value<1)ui('meter').hidden=true;atlas665=null;record=null;offline65=false;controls.forEach(b=>b.disabled=false);button.textContent=label;ui('studio').classList.remove('record60');t=old;if(!ended)draw()}
 }
 ui('export').onclick=async()=>{try{await execute722()}catch(e){ui('status').textContent='导出失败 · '+e.message;finish722('失败')}finally{if(!record&&!finishing610)finish722(/取消/.test(ui('status').textContent)?'已取消':'未完成')}};async function execute722(){
 if(finishing610){stop610=true;return}if(!record&&!busy&&!ended){begin610();ui('meter').scrollIntoView({block:'nearest'})}
 if(offline65){ui('status').textContent='已取消生成';record.stop();ui('meter').hidden=true;return}if(ended)return;if(!record&&+ui('mode').value)return render65();
 if(record){held721=false;pause();wait61=0;if(record.state!=='inactive')record.stop();return}failed61=false;
 pause();t=-pre();manual=null;dragging=null;
 if(busy)return ui('status').textContent='请等配乐读取完毕。';if(!cv.captureStream||!window.MediaRecorder)return ui('status').textContent='当前浏览器不支持录制，请使用新版 Chrome 或 Edge。';
 let stream,dest,chunks=[];let abort=false;guard721();strict662=true;record={state:'preparing',stop(){abort=true}};
 const button=ui('export'),original=button.textContent;
 const frozen=[...ui('studio').querySelectorAll('input,textarea,select,button')].filter(x=>x!==button&&!x.disabled);
 frozen.forEach(x=>x.disabled=true);button.textContent='取消准备';ui('studio').classList.add('record60');
 try{await lock665(()=>abort||ended)}catch(e){unlock();ui('status').textContent=e.message;return}
 const started=performance.now();
 while(!abort&&!ended){
 try{draw()}catch(e){unlock();ui('status').textContent=e.message;return}
 if(!pending61&&tiles.every(q=>q.img.complete&&q.img.naturalWidth))break;
 ui('status').textContent='正在准备高清底图，完成后自动开始录制…';
 if(performance.now()-started>45000){abort=true;ui('status').textContent='首帧底图未能完整加载，请检查网络后重试。';break}
 await new Promise(r=>setTimeout(r,100))
 }
 if(abort||ended){unlock();button.textContent=original;if(!ended&&performance.now()-started<=45000)ui('status').textContent='已取消准备';return}
 function unlock(keep=false){if(!keep)done721();ui('meter').hidden=true;atlas665=null;output662=null;strict662=false;frozen.forEach(x=>x.disabled=false);ui('intro').disabled=false;if(dest)gain.disconnect(dest);stream?.getTracks().forEach(l=>l.stop());record=null;ui('studio').classList.remove('record60');ui('export').textContent=buffer?'导出配乐视频':'导出无声视频'}
 try{
 const type=[...(ui('mp4').checked?[buffer?'video/mp4;codecs=avc1.42E02A,mp4a.40.2':'video/mp4;codecs=avc1.42E02A','video/mp4']:[]),buffer?'video/webm;codecs=vp9,opus':'video/webm;codecs=vp9',buffer?'video/webm;codecs=vp8,opus':'video/webm;codecs=vp8','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));
 if(!type)throw Error();
 const stage=document.createElement('canvas');stage.width=W;stage.height=H;
 output662=stage.getContext('2d',{alpha:false});output662.drawImage(cv,0,0);
 stream=stage.captureStream(60);if(buffer){dest=ac.createMediaStreamDestination();gain.connect(dest);stream.addTrack(dest.stream.getAudioTracks()[0])}record=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:cfg.hd&&cfg.tiles?20000000:12500000});
 record.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
 record.onerror=()=>{failed61=true;pause();ui('status').textContent='录制中断，正在检查可用片段。'};
 const active722=record;let settled722=false;const watch722=setInterval(()=>{if(active722.state==='inactive'){clearInterval(watch722);setTimeout(()=>{if(!settled722){failed61=true;active722.onstop()}},10000)}},1000);record.onstop=async()=>{if(settled722)return;settled722=true;clearInterval(watch722);
 const mime=chunks[0]?.type||record.mimeType||type,partial=failed61;
 unlock(chunks.length&&!ended);if(ended)return;
 if(!chunks.length){ui('meter').hidden=true;ui('status').textContent='录制器没有返回视频，请尝试逐帧导出。';finish722('失败');return}
 await deliver610(new Blob(chunks,{type:mime}),mime.includes('mp4')?'mp4':'webm',ui('filename').value,partial)
 };
 record.start(2000);output662.drawImage(cv,0,0);ui('intro').disabled=true;ui('studio').classList.add('record60');ui('export').textContent='结束并导出当前片段';ui('status').textContent=(atlas665?(usedLower?'已锁定低分辨率底图 · ':'完整底图已锁定 · '):'')+'正在录制，请保持窗口在前台。';play();if(document.hidden)visibility721()
 }catch{unlock();ui('status').textContent='录制失败，请关闭街道底图或更换浏览器重试。'}
 };
 close610(()=>{ended=true;pause();loadId++;ac?.close();document.dispatchEvent(new Event("filmClose62"));if(record&&record.state!=='inactive')record.stop();if(initial!==JSON.stringify(cfg))change(()=>D.film60=cfg)});
 sync()
}


 // ISO BMFF, one sample per chunk. AVC is configured for realtime baseline
 // (no B frames). Offsets point into mdat, so moov can be written last.
function movie610(samples,width,height,codec,config,channels=0,aac=null,fps=30){
 const bytes=(...a)=>Uint8Array.from(a),u16=x=>bytes(x>>>8,x),u32=x=>bytes(x>>>24,x>>>16,x>>>8,x);
 const zero=n=>new Uint8Array(n),box=(name,...parts)=>{const b=new Blob(parts);return new Blob([u32(b.size+8),name,b])};
 const full=(name,flags,...p)=>box(name,u32(flags),...p);
 const identity=[u32(65536),u32(0),u32(0),u32(0),u32(65536),u32(0),u32(0),u32(0),u32(1073741824)];
 const ftyp=box('ftyp','isom',u32(512),'isomiso6mp41');
 let off=ftyp.size+8,duration=0;const payload=[];
 for(const s of samples){s.offset=off;off+=s.data.length;payload.push(s.data)}
 if(off>4294967295)throw Error('视频超过 4 GB，请分段导出。');
 const tracks=[];
 for(const id of [1,2]){
 const video=id===1,rows=samples.filter(s=>s.track===id);
 if(!rows.length){if(video||channels)throw Error('缺少编码数据');continue}
 const runs=[],keys=[],sizes=new Uint8Array(rows.length*4),pos=new Uint8Array(rows.length*4),sv=new DataView(sizes.buffer),pv=new DataView(pos.buffer);
 let total=0;
 for(let i=0;i<rows.length;i++){
 const s=rows[i],next=rows[i+1],d=next?Math.round((next.time-s.time)*90):Math.round(video?90000/fps:aac?1920:1800);
 if(d<=0)throw Error('时间戳顺序异常，保留原片。');
 if(s.key)keys.push(u32(i+1));total+=d;
 if(runs.at(-1)?.d===d)runs.at(-1).n++;else runs.push({n:1,d});
 sv.setUint32(i*4,s.data.length);pv.setUint32(i*4,s.offset)
 }
 if(total>=4294967296)throw Error('影片过长，请分段。');
 const ms=Math.ceil(total/90);duration=Math.max(duration,ms);
 const tkhd=full('tkhd',7,zero(8),u32(id),zero(4),u32(ms),zero(12),u16(video?0:256),zero(2),...identity,u32(video?width*65536:0),u32(video?height*65536:0));
 const mdhd=full('mdhd',0,zero(8),u32(90000),u32(total),u16(0x55c4),zero(2));
 const hdlr=full('hdlr',0,zero(4),video?'vide':'soun',zero(12),video?'Video':'Audio',zero(1));
 const dinf=box('dinf',full('dref',0,u32(1),full('url ',1)));
 let entry;
 if(video){
 const avc=codec==='avc1';
 if(avc&&!config)throw Error('缺少 H.264 参数');
 entry=box(codec,zero(6),u16(1),zero(16),u16(width),u16(height),u32(0x480000),u32(0x480000),zero(4),u16(1),zero(32),u16(24),u16(65535),avc?box('avcC',config):full('vpcC',0x1000000,bytes(0,42,0x82,2,2,2,0,0)))
 }else{
 const desc=(tag,...p)=>{const b=new Blob(p);return new Blob([bytes(tag,b.size),b])};
 const es=aac?full('esds',0,desc(3,u16(2),zero(1),desc(4,bytes(64,21),zero(3),u32(128000),u32(128000),desc(5,aac)),desc(6,bytes(2)))):box('dOps',bytes(0,channels),u16(312),u32(48000),zero(3));
 entry=box(aac?'mp4a':'Opus',zero(6),u16(1),zero(8),u16(channels),u16(16),zero(4),u32(48000*65536),es)
 }
 const times=new Uint8Array(runs.length*8),tv=new DataView(times.buffer);
 runs.forEach((r,i)=>{tv.setUint32(i*8,r.n);tv.setUint32(i*8+4,r.d)});
 const stbl=box('stbl',full('stsd',0,u32(1),entry),full('stts',0,u32(runs.length),times),full('stsc',0,u32(1),u32(1),u32(1),u32(1)),full('stsz',0,u32(0),u32(rows.length),sizes),full('stco',0,u32(rows.length),pos),video?full('stss',0,u32(keys.length),new Blob(keys)):zero(0));
 const minf=box('minf',video?full('vmhd',1,zero(8)):full('smhd',0,zero(4)),dinf,stbl);
 tracks.push(box('trak',tkhd,box('mdia',mdhd,hdlr,minf)))
 }
 const mvhd=full('mvhd',0,zero(8),u32(1000),u32(duration),u32(65536),u16(256),zero(10),...identity,zero(24),u32(3));
 return new Blob([ftyp,box('mdat',new Blob(payload)),box('moov',mvhd,...tracks)],{type:'video/mp4'})
}

// Read browser WebM recordings locally. Unsupported containers stay downloadable.
async function deadline722(p,ms=60000){
 let timer;try{return await Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('等待超时，请检查存储空间或降低分辨率后重试。')),ms)})])}finally{clearTimeout(timer)}
}
async function convert610(blob,progress,cancel){
 if(blob.size>800*1024*1024)throw Error('原片较大，已保留 WebM，请分段转码。');
 const data=new Uint8Array(await blob.arrayBuffer());
 let scale=1,w=0,h=0,video=0,audio=0,channels=0,codec='',samples=[];
 function uint(i,end){let v=0;while(i<end)v=v*256+data[i++];return v}
 function vint(i,id=false){
 let mask=128,j=i+1;while(mask&&!(data[i]&mask)){mask>>=1;j++}
 if(!mask||j>data.length)throw Error('WebM 文件不完整');
 return [id?uint(i,j):(data[i]-mask)*256**(j-i-1)+uint(i+1,j),j]
 }
 function walk(i,end,base=0,track={},depth=0){
 if(depth>8)throw Error('容器结构异常');
 while(i<end){
 const [id,j]=vint(i,true),[size,k]=vint(j),stop=Math.min(end,k+size);
 if(stop<=i)throw Error('无效 WebM');
 const num=()=>uint(k,stop);
 if([0x18538067,0x1549a966,0x1654ae6b,0xe0,0xe1,0xa0,0x1f43b675].includes(id))walk(k,stop,base,track,depth+1);
 else if(id===0xae){
 const t={};walk(k,stop,0,t,depth+1);
 if(t.kind===1){video=t.id;codec=t.codec}
 if(t.kind===2){if(t.codec!=='A_OPUS')throw Error('暂不支持此音轨');audio=t.id;channels=t.ch||1}
 }else if(id===0x2ad7b1)scale=num()/1e6;
 else if(id===0xe7)base=num();
 else if(id===0xd7)track.id=num();
 else if(id===0x83)track.kind=num();
 else if(id===0x86)track.codec=new TextDecoder().decode(data.subarray(k,stop));
 else if(id===0x9f)track.ch=num();
 else if(id===0xb0)w=num();
 else if(id===0xba)h=num();
 else if(id===0xa3||id===0xa1){
 const [n,p]=vint(k),flags=data[p+2];
 if(flags&6)throw Error('不支持合并帧');
 const time=(base+((uint(p,p+2)<<16)>>16))*scale;
 if(n===video||n===audio)samples.push({time,track:n===video?1:2,key:!!(flags&128),data:data.subarray(p+3,stop)})
 }
 i=stop
 }
 }
 walk(0,data.length);
 if(!['V_VP8','V_VP9'].includes(codec)||!w||!h||channels>2)throw Error('需要 VP8 或 VP9 视频及单声道或立体声 Opus');
 const frames=samples.filter(s=>s.track===1);
 if(!frames.length)throw Error('未找到视频帧');
 const fps=frames.length>1?clamp(Math.round(1000*(frames.length-1)/(frames.at(-1).time-frames[0].time)),1,60):30;
 const fallback=()=>{if(codec!=='V_VP9')throw Error('此设备不支持 H.264 转码，已保留原片。');return movie610(samples,w,h,'vp09',null,channels,null,fps)};
 if(!window.VideoDecoder||!window.VideoEncoder)return fallback();
 let dec,enc,error,config;const out=samples.filter(s=>s.track===2),fail=e=>error=e;
 try{
 enc=new VideoEncoder({error:fail,output:(q,m)=>{if(m?.decoderConfig?.description)config=new Uint8Array(m.decoderConfig.description);const a=new Uint8Array(q.byteLength);q.copyTo(a);out.push({track:1,key:q.type==='key',data:a,time:q.timestamp/1000})}});
 enc.configure({codec:'avc1.42E02A',width:w,height:h,framerate:fps,bitrate:fps>=50?20000000:13000000,latencyMode:'realtime',avc:{format:'avc'}});
 let i=0;
 dec=new VideoDecoder({error:fail,output:f=>{try{enc.encode(f,{keyFrame:i++%(fps*2)===0})}catch(e){fail(e)}finally{f.close()}}});
 dec.configure({codec:codec==='V_VP8'?'vp8':'vp09.00.41.08',codedWidth:w,codedHeight:h});
 for(const [j,s] of frames.entries()){
 if(cancel())return;
 if(error)throw error;
 dec.decode(new EncodedVideoChunk({type:s.key?'key':'delta',timestamp:Math.round(s.time*1000),data:s.data}));
 if(j%10===0)progress(j/frames.length);
 const wait722=Date.now();while(dec.decodeQueueSize>12||enc.encodeQueueSize>10){if(Date.now()-wait722>60000)throw Error('编码器无响应，请降低帧率或改用兼容录制。');if(error)throw error;if(cancel())return;await new Promise(r=>setTimeout(r,8))}
 }
 await deadline722(dec.flush());await deadline722(enc.flush());if(error)throw error;
 if(i!==frames.length)throw Error('帧数不符');
 out.sort((a,b)=>a.time-b.time);
 return movie610(out,w,h,'avc1',config,channels,null,fps)
 }catch(e){if(cancel())return;return fallback()}finally{for(const e of [dec,enc])if(e&&e.state!=='closed')e.close()}
}

async function choose66(canvas,fps,music,mp4=true,sharp=false){
 const {width,height}=canvas;
 if(!window.VideoEncoder||!window.VideoFrame)return null;
 const formats=[['vp09.00.41.08','V_VP9','VP9'],['vp8','V_VP8','VP8']];
 if(mp4)formats.unshift(['avc1.42E02A','V_MPEG4/ISO/AVC','H.264']);
 for(const [codec,id,label] of formats){
 if(music){
 try{if(!window.AudioEncoder||!window.AudioData||!(await AudioEncoder.isConfigSupported({codec:label==='H.264'?'mp4a.40.2':'opus',sampleRate:48000,numberOfChannels:Math.min(2,music.numberOfChannels),bitrate:128000})).supported)continue}catch{continue}
 }
 const avc=label==='H.264',cfg={codec,width,height,framerate:fps,bitrate:sharp?(fps>=50?20000000:13000000):(fps===60?9000000:6000000),latencyMode:avc?'realtime':'quality',...(avc?{avc:{format:'avc'}}:{})};
 let encoder,frame,ok=false;
 try{
 if(!(await VideoEncoder.isConfigSupported(cfg)).supported)continue;
 encoder=new VideoEncoder({output:(c,m)=>{ok=!!c.byteLength&&(!avc||!!m?.decoderConfig?.description)},error:()=>{ok=false}});
 encoder.configure(cfg);frame=new VideoFrame(canvas,{timestamp:0});encoder.encode(frame,{keyFrame:true});
 await Promise.race([encoder.flush(),new Promise((_,reject)=>setTimeout(reject,4000))]);
 if(ok)return {cfg,id,label,avc,ext:avc?'mp4':'webm'}
 }catch{}finally{frame?.close();if(encoder&&encoder.state!=='closed')encoder.close()}
 }
 return null
}
async function encode65(canvas,seconds,fps,music,volume,paint,cancelled,choice){
 const {cfg,avc,id}=choice;let privateData,aacData;const mp4samples=[];
 const bytes=(...v)=>new Uint8Array(v),num=(n,w=1)=>{while(n>=256**w)w++;let a=new Uint8Array(w);while(w){a[--w]=n%256;n=Math.floor(n/256)}return a};
 const float=n=>{let a=new Uint8Array(8);new DataView(a.buffer).setFloat64(0,n);return a};
 const el=(id,...data)=>{let body=new Blob(data),n=body.size,w=1;while(n>=128**w-1)w++;return new Blob([num(id),num(128**w+n,w),body])};
 const header=el(0x1a45dfa3,el(0x4286,num(1)),el(0x42f7,num(1)),el(0x42f2,num(4)),el(0x42f3,num(8)),el(0x4282,avc?'matroska':'webm'),el(0x4287,num(4)),el(0x4285,num(2)));
 const info=el(0x1549a966,el(0x2ad7b1,num(1000000)),el(0x4489,float(seconds*1000)),el(0x4d80,'Guihui'),el(0x5741,'Guihui'));
 const {width,height}=canvas,tracks=[el(0xae,el(0xd7,num(1)),el(0x73c5,num(1)),el(0x83,num(1)),el(0x86,id),el(0x23e383,num(Math.round(1e9/fps))),el(0xe0,el(0xb0,num(width)),el(0xba,num(height))))];
 let error,video,audio,sample=0,clusters=[],blocks=[],channels=music?Math.min(2,music.numberOfChannels):0;
 const fail=e=>error=e,output=track=>(chunk,meta)=>{
 if(track===1&&avc&&meta?.decoderConfig?.description)privateData??=new Uint8Array(meta.decoderConfig.description);
 const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);
 if(avc){
 if(track===2&&meta?.decoderConfig?.description)aacData??=new Uint8Array(meta.decoderConfig.description);
 mp4samples.push({track,time:chunk.timestamp/1000,key:chunk.type==='key',data});return
 }
 blocks.push({track,time:Math.max(0,Math.round(chunk.timestamp/1000)),key:chunk.type==='key',data})
 };
 try{
 video=new VideoEncoder({output:output(1),error:fail});video.configure(cfg);
 if(music){
 const options={codec:avc?'mp4a.40.2':'opus',sampleRate:48000,numberOfChannels:channels,bitrate:128000};
 if(!window.AudioEncoder||!(await AudioEncoder.isConfigSupported(options)).supported)throw Error('当前浏览器不支持 Opus，请移除音乐或选择兼容录制。');
 audio=new AudioEncoder({output:output(2),error:fail});audio.configure(options);
 tracks.push(el(0xae,el(0xd7,num(2)),el(0x73c5,num(2)),el(0x83,num(2)),el(0x86,'A_OPUS'),el(0x63a2,'OpusHead',bytes(1,channels,56,1,128,187,0,0,0,0,0)),el(0x56aa,num(6500000)),el(0x56bb,num(80000000)),el(0xe1,el(0xb5,float(48000)),el(0x9f,num(channels)))))
 }
 const count=Math.ceil(seconds*fps);
 for(let i=0;i<count;i++){
 if(cancelled())return;
 if(error)throw error;
 const refresh724=await paint(i===count-1?seconds:i/fps,i,count);
 if(cancelled())return;
 const frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});
 try{video.encode(frame,{keyFrame:refresh724===true||i%(fps*2)===0})}finally{frame.close()}
 if(audio)while(sample<Math.min(seconds,(i+1)/fps)*48000){
 const data=new Float32Array(960*channels);
 for(let ch=0;ch<channels;ch++){
 const src=music.getChannelData(ch);
 for(let j=0;j<960;j++){
 let pos=(sample+j)*music.sampleRate/48000%src.length,k=Math.floor(pos);
 data[ch*960+j]=(src[k]+(src[(k+1)%src.length]-src[k])*(pos-k))*volume
 }}
 const a=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:960,numberOfChannels:channels,timestamp:Math.round(sample*1e6/48000),data});
 try{audio.encode(a)}finally{a.close()}sample+=960
 }
 const wait722=Date.now();while(video.encodeQueueSize>5||audio?.encodeQueueSize>16){if(Date.now()-wait722>60000)throw Error('编码器无响应，请降低帧率或改用兼容录制。');if(error)throw error;if(cancelled())return;await new Promise(r=>setTimeout(r,5))}
 if(i%6===0)await new Promise(r=>setTimeout(r,0));
 if((i+1)%(fps*2)===0||i===count-1){
 await deadline722(video.flush());if(audio&&i===count-1)await deadline722(audio.flush());if(error)throw error;
 if(avc)continue;const start=Math.floor(i/(fps*2))*2000;
 blocks.sort((a,b)=>a.time-b.time||a.track-b.track);
 clusters.push(el(0x1f43b675,el(0xe7,num(start)),...blocks.map(b=>{const d=b.time-start;return el(0xa3,bytes(128+b.track,d>>8,d,b.key?128:0),b.data)})));blocks=[]
 }
 }
 if(avc)return movie610(mp4samples,width,height,'avc1',privateData,channels,channels?(aacData||bytes(17,channels<<3)):null,fps);
 return new Blob([header,el(0x18538067,info,el(0x1654ae6b,...tracks),...clusters)],{type:avc?'video/x-matroska':'video/webm'})
 }finally{for(const e of [video,audio])if(e&&e.state!=='closed')e.close()}
}

function service68(legs,express,loop,opt){
 const stages=[],stops=[legs[0].a];let time=0,km=0,estimated=false;
 const add=(kind,duration,data)=>{stages.push({kind,start:time,end:time+duration,...data});time+=duration};
 function trip(list){
 let run=[];
 for(const [i,e] of list.entries()){
 run.push(e);
 if(express&&(list===legs?i+1:list.length-i-1)%2===1&&i<list.length-1&&!isX(e.b)&&!keyStation(S(e.b)))continue;
 const meters=run.reduce((a,q)=>a+q.m,0),v=Math.min(opt.speed/3.6,Math.sqrt(meters)),duration=meters/v+v;
 add('行驶',duration,{run,v,meters,a:run[0].a,b:e.b});
 if(list===legs){km+=meters/1000;estimated||=run.some(q=>q.estimate);stops.push(e.b)}
 run=[];
 if(i<list.length-1)add('停站',opt.dwell,{a:e.b,b:list[i+1].b})
 }
 }
 trip(legs);const one=time,back=legs.at(-1).b;
 add(loop?'停站':'折返',loop?opt.dwell:opt.turn,{a:back,b:loop?legs[0].b:legs.at(-1).a});
 if(!loop){
 trip(legs.slice().reverse().map(e=>({...e,a:e.b,b:e.a,points:e.points.slice().reverse()})));
 add('折返',opt.turn,{a:legs[0].a,b:legs[0].b})
 }
 const count=Math.max(1,Math.ceil(time/opt.interval));
 // Pad the terminal wait so departures stay exactly one headway apart.
 stages.at(-1).end=time=count*opt.interval;
 function position(sec){
 sec=((sec%time)+time)%time;
 let lo=0,hi=stages.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(sec<stages[mid].end)hi=mid;else lo=mid+1}const s=stages[lo];
 if(!s.run)return {...S(s.a),a:s.a,b:s.b,kind:s.kind,speed:0,angle:Math.atan2(S(s.b).y-S(s.a).y,S(s.b).x-S(s.a).x)};
 const dt=sec-s.start,left=s.end-sec,v=s.v;
 let m=dt<v?dt*dt/2:left<v?s.meters-left*left/2:v*(dt-v/2),e=s.run[0];
 for(const q of s.run){e=q;if(m<=q.m)break;m-=q.m}
 let d=m/e.m*e.px;
 for(let i=1;i<e.points.length;i++){
 const a=e.points[i-1],b=e.points[i],n=dist(a,b);
 if(d<=n||i===e.points.length-1){const f=clamp(d/(n||1),0,1);return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,a:s.a,b:s.b,angle:Math.atan2(b.y-a.y,b.x-a.x),speed:3.6*Math.min(dt,left,v),kind:s.kind}}
 d-=n
 }
 }
 return {one,time,count,position,stops,km,estimated,legs,opt}
}
function trains68(){
 const edges=edges52(),lines=D.lines.filter(l=>edges.some(e=>e.l===l));
 if(!lines.length)return show('请先连接至少两座车站');
 const tracks=lines.map(l=>{
 const pts=l.p,idx=pts.flatMap((p,i)=>p.s?[i]:[]);
 return edges.filter(e=>e.l===l).map((e,i)=>{
 const points=(idx[i+1]==null?[...pts.slice(idx[i]),...pts.slice(0,idx[0]+1)]:pts.slice(idx[i],idx[i+1]+1)).map(p=>p.s?S(p.s):p);
 return {...e,points,px:points.slice(1).reduce((v,p,j)=>v+dist(points[j],p),0),estimate:!e.km,m:Math.max(1,(e.km||1.5)*1000)}
 })
 });
 const options=a=>a.map((s,i)=>'<option value="'+i+'">'+esc(s)+'</option>').join('');
 dialog('列车模拟','<div id="sim68"><div><canvas id="map68"></canvas><div class="bar68"><button id="play68" class="primary">暂停</button><button id="reset68">回到起点</button><select id="rate68" aria-label="时间倍率"><option>1</option><option>5</option><option selected>15</option><option>30</option><option>60</option></select> 倍 <output id="clock68"></output></div><p id="now68"></p><div id="results68"></div></div><aside><b>运行方案</b><label>线路<select id="route68">'+options(lines.map(l=>l.name).concat('全网运行'))+'</select></label><label>交路<select id="type68">'+options(['全程各站停','大小交路交替','快慢车交替','跨线直通'])+'</select></label><div id="custom68"></div>'+[['gap','发车间隔 · 分钟',4,1,60],['speed','最高速度 · km/h',80,15,350],['dwell','停站 · 秒',30,0,300],['turn','折返 · 秒',120,10,900]].map(([k,s,v,a,b])=>'<label>'+s+'<input type="number" id="'+k+'68" min="'+a+'" max="'+b+'" value="'+v+'"></label>').join('')+'<small>箭头指向运行方向，停站显示圆点，折返显示方块。采用 1 m/s² 加减速，按发车间隔补齐终点等待。模拟不含信号限速、会车和越行冲突。</small></aside></div>');
 const el=k=>$('#'+k+'68'),cv=el('map'),c=cv.getContext('2d'),field=(k,s,a)=>'<label>'+s+'<select id="'+k+'68">'+options(a)+'</select></label>';
 let runs=[],choices=[],follow=0,playing=true,sec=0,last=performance.now(),raf,base=document.createElement('canvas'),project;
 function menus(){
 const i=+el('route').value,l=lines[i],a=tracks[i],type=el('type');type.disabled=!l;
 if(!l)type.value='0';
 let body='';
 if(+type.value===1){
 const names=[a[0].a,...a.map(e=>e.b)].map(id=>S(id).name);
 body=field('from','小交路起点',names)+field('to','小交路终点',names)
 }
 if(+type.value===3){
 choices=[];
 const nodes=t=>[t[0].a,...t.map(e=>e.b)],branch=(t,j)=>[t.slice(j),t.slice(0,j).reverse().map(e=>({...e,a:e.b,b:e.a,points:e.points.slice().reverse()}))].filter(q=>q.length);
 tracks.forEach((t,k)=>{if(i===k)return;nodes(a).forEach((s,u)=>nodes(t).forEach((v,j)=>{
 if(s!==v)return;
 for(const x of branch(a,u))for(const y of branch(t,j)){
 if(x[0].b===y[0].b)continue;
 const start=x.slice().reverse().map(e=>({...e,a:e.b,b:e.a,points:e.points.slice().reverse()}));
 choices.push({legs:start.concat(y),name:lines[k].name+' · '+[start[0].a,s,y.at(-1).b].map(id=>S(id).name).join(' → ')})
 }
 }))});
 body=choices.length?field('via','接续线路与方向',choices.map(q=>q.name)):'<p>请先让两条线共用一个车站，再选择直通方向。</p>'
 }
 el('custom').innerHTML=body;
 if(+type.value===1)el('to').value=String(Math.max(1,Math.ceil(a.length*.6)));
 rebuild()
 }
 function rebuild(){
 sec=0;follow=0;runs=[];const i=+el('route').value,mode=+el('type').value,l=lines[i],a=tracks[i];
 const val=k=>{let q=el(k);return + (q.value=clamp(+q.value,+q.min,+q.max))};
 el('now').textContent='';
 const opt={speed:val('speed'),dwell:val('dwell'),turn:val('turn'),interval:val('gap')*60};
 function push(t,name,loop,fast=false,offset=0){
 const interval=opt.interval*([1,2].includes(mode)?2:1);
 runs.push({...service68(t,fast,loop,{...opt,interval}),name,offset,color:t[0].l.color});
 if(loop)runs.push({...service68(t.slice().reverse().map(e=>({...e,a:e.b,b:e.a,points:e.points.slice().reverse()})),fast,true,{...opt,interval}),name:name+' · 反向',offset,color:t[0].l.color})
 }
 if(!l)tracks.forEach((t,k)=>push(t,lines[k].name,lines[k].closed));
 else if(mode===3){if(choices.length)push(choices[+el('via').value].legs,'直通',false)}
 else{
 if(mode===1){
 if(a.length<2){el('results').textContent='大小交路需要至少三个车站。';return}
 let u=+el('from').value,v=+el('to').value;
 if(u>=v||v-u===a.length){el('results').textContent='小交路起点须在终点前，且区段短于全线。';return}
 push(a.slice(u,v),'小交路',false,false,opt.interval)
 }
 push(a,mode===2?'慢车':l.name,l.closed);
 if(mode===2)push(a,'快车',l.closed,true,opt.interval)
 }
 if(!runs.length){el('results').textContent='暂无可运行的交路';return}
 if(mode===2||mode===1)for(const r of runs)if(r.name.startsWith('快车')||r.name==='小交路')r.color=r.color.toLowerCase()==='#7c3aed'?'#df6029':'#7c3aed';
 el('results').innerHTML=(runs.length>1?field('follow','跟踪列车',runs.map(r=>r.name)):'')+'<b>预计配车 '+runs.reduce((n,r)=>n+r.count,0)+' 列</b> · 单程含中间停站'+(runs.some(r=>r.estimated)?'<p>部分区间没有地理里程，按每段 1.5 km 估算。</p>':'')+runs.map(r=>'<details><summary><span style="color:'+r.color+'">●</span> '+esc(r.name)+'　'+r.km.toFixed(1)+' km · '+(r.one/60).toFixed(1)+' 分 · '+r.count+' 列</summary>'+r.stops.map(id=>esc(S(id).name)).join(' → ')+'</details>').join('');
 background()
 }
 function background(){
 if(!runs.length)return;
 const rect=cv.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),w=rect.width,h=rect.height;
 cv.width=base.width=w*dpr;cv.height=base.height=h*dpr;
 const b=base.getContext('2d');b.scale(dpr,dpr);b.fillStyle='#f1f6fc';b.fillRect(0,0,w,h);
 const pts=runs.flatMap(r=>r.legs.flatMap(e=>e.points)),xs=pts.map(p=>p.x),ys=pts.map(p=>p.y),x=Math.min(...xs),y=Math.min(...ys),dx=Math.max(...xs)-x,dy=Math.max(...ys)-y,k=Math.min((w-76)/(dx||1),(h-60)/(dy||1));
 project=p=>[w/2+(p.x-x-dx/2)*k,h/2+(p.y-y-dy/2)*k];
 const stops=new Set();
 for(const r of runs)for(const e of r.legs){
 b.strokeStyle=e.l.color;b.lineWidth=5;b.beginPath();e.points.forEach(p=>b.lineTo(...project(p)));b.stroke();stops.add(e.a);stops.add(e.b)
 }
 const boxes=[];b.font='bold 12px sans-serif';b.textAlign='center';
 for(const id of stops){let [u,v]=project(S(id));b.beginPath();b.arc(u,v,4,0,Math.PI*2);b.fillStyle='white';b.fill();b.lineWidth=1.5;b.strokeStyle='#374967';b.stroke();
 const s=S(id).name,z=b.measureText(s).width/2;u=clamp(u,z+2,w-z-2);
 for(const a of [v-10,v+19])if(!boxes.some(([i,j,t])=>Math.abs(i-u)<z+t+4&&Math.abs(a-j)<16)){
 boxes.push([u,a,z]);b.lineWidth=4;b.strokeStyle='white';b.strokeText(s,u,a);b.fillStyle='#243452';b.fillText(s,u,a);break}
 }
 }
 function frame(now){
 if(!cv.isConnected||!modal.open)return;
 if(now-last<32){raf=requestAnimationFrame(frame);return}
 if(playing)sec+=(now-last)*.001*+el('rate').value;last=now;
 c.clearRect(0,0,cv.width,cv.height);
 if(runs.length){
 c.drawImage(base,0,0);c.save();const ratio=cv.width/cv.getBoundingClientRect().width;c.scale(ratio,ratio);
 for(const r of runs)for(let j=0;j<r.count;j++){
 const p=r.position(sec-r.offset-j*r.opt.interval);c.save();c.translate(...project(p));c.rotate(p.angle);c.translate(0,4);c.beginPath();
 if(p.kind==='行驶'){c.moveTo(9,0);c.lineTo(-6,-5);c.lineTo(-6,5);c.closePath()}else if(p.kind==='折返')c.rect(-5,-5,10,10);else c.arc(0,0,5,0,2*Math.PI);
 c.strokeStyle='white';c.lineWidth=3;c.stroke();c.fillStyle=r===runs[follow]&&!j?'#11182a':r.color;c.fill();c.restore()
 }
 c.restore();const p=runs[follow].position(sec-runs[follow].offset);
 el('now').textContent='黑色标记 · '+runs[follow].name+'　'+S(p.a).name+' → '+S(p.b).name+'　'+p.kind+' '+Math.round(p.speed)+' km/h'
 }else el('now').textContent='';
 el('clock').textContent=[Math.floor(sec/3600),Math.floor(sec/60)%60,Math.floor(sec)%60].map(v=>String(v).padStart(2,'0')).join(':');
 raf=requestAnimationFrame(frame)
 }
 el('play').onclick=()=>{playing=!playing;el('play').textContent=playing?'暂停':'继续'};
 el('reset').onclick=()=>sec=0;
 el('sim').onchange=e=>{if(e.target===el('rate'))return;if(e.target===el('follow')){follow=+e.target.value;return}if([el('route'),el('type')].includes(e.target))menus();else rebuild()};
 menus();const obs=new ResizeObserver(background);obs.observe(cv);raf=requestAnimationFrame(frame);
 modal.addEventListener('close',()=>{obs.disconnect();cancelAnimationFrame(raf)},{once:true})
}

function graph69(g,ids,off){
 const index=new Map(ids.map((s,i)=>[s,i]));
 return ids.map(id=>{
 const adjacent=new Set();
 for(const line of g.by.get(id)){
 if(line===off)continue;
 const queue=[line+'|'+id],seen=new Set(queue);
 for(const k of queue)for(const e of g.adj.get(k)||[]){
 if(e.line===off||seen.has(e.to))continue;
 seen.add(e.to);const j=e.to.split('|')[1];
 if(g.by.get(j)?.has(e.line)){if(id!==j)adjacent.add(index.get(j))}
 else queue.push(e.to)
 }
 }
 return [...adjacent]
 })
}
function study69(G,sources,rank){
 const n=G.length,scores=new Float64Array(n),rows=[];
 for(const source of sources){
 const d=new Int32Array(n).fill(-1),q=[source],ways=new Float64Array(n),dep=new Float64Array(n);
 d[source]=0;ways[source]=1;
 for(const a of q)for(const b of G[a]){
 if(d[b]<0){d[b]=d[a]+1;q.push(b)}
 if(d[b]===d[a]+1)ways[b]+=ways[a]
 }
 if(rank)for(const a of q.reverse()){
 for(const b of G[a])if(d[b]===d[a]-1)dep[b]+=ways[b]/ways[a]*(1+dep[a]);
 if(a!==source)scores[a]+=dep[a]
 }
 rows.push(d)
 }
 return {scores,rows}
}
function direct69(a,b){
 if(!D.map)return null;
 const geo=id=>D.geo?S(id):S(id).alt;
 if(!geo(a)||!geo(b))return null;
 const p=unprojectPoint(geo(a)),q=unprojectPoint(geo(b)),k=Math.PI/180;
 return 12742*Math.asin(Math.min(1,Math.hypot(Math.sin((p.lat-q.lat)*k/2),Math.cos((p.lat+q.lat)*k/2)*Math.sin((p.lon-q.lon)*k/2))))
}
function diagnose69(g,ids,holder){
 const lines=D.lines.filter(l=>g.ls.has(l.id)),name=id=>esc(S(id).name),n=ids.length;
 const sources=Array.from({length:Math.min(n,800)},(_,i)=>Math.floor(i*n/Math.min(n,800)));
 const G=graph69(g,ids),before=study69(G,sources,true),sample=n>sources.length;
 const near=[],common=new Map(),bends=[],parallel=new Map();
 const pair=(a,b)=>[a,b].sort().join('|');
 for(const e of g.arcs){
 const k=pair(e.a,e.b);
 if(!common.has(k))common.set(k,new Set());
 common.get(k).add(e.l.name)
 }
 for(const [k,set] of common)if(set.size>1)parallel.set(k,k.split('|').map(name).join(' — ')+'　'+[...set].map(esc).join(' / '));
 for(const l of lines){
 const edges=g.arcs.filter(e=>e.l===l),full=edges.length===l.p.filter(p=>p.s).length-1+Number(l.closed);
 if(edges.some(e=>!e.km))continue;
 let best=null;
 for(let i=0;i<edges.length;i++){
 let km=0;
 for(let j=i;j<Math.min(i+10,l.closed&&full?i+Math.floor(edges.length/2):edges.length);j++){
 const e=edges[j%edges.length];if(j>i&&edges[(j-1)%edges.length].b!==e.a)break;
 km+=e.km;const d=direct69(edges[i].a,e.b);
 if(d>=.5&&(!best||km/d>best.r))best={r:km/d,km,d,a:edges[i].a,b:e.b}
 }
 }
 if(best)bends.push({...best,l})
 }
 const geos=ids.map(s=>D.map&&(D.geo?S(s):S(s).alt)?unprojectPoint(D.geo?S(s):S(s).alt):null);
 const order=ids.map((_,i)=>i).filter(i=>geos[i]).sort((a,b)=>geos[a].lat-geos[b].lat);
 for(let u=0;u<order.length;u++){
 const i=order[u],a=ids[i];
 for(let v=u+1;v<order.length;v++){
 const j=order[v],b=ids[j];if(geos[j].lat-geos[i].lat>.006)break;
 if([...g.by.get(a)].some(l=>g.by.get(b).has(l)))continue;
 const d=direct69(a,b);
 if(d<=.6&&!G[i].includes(j)&&!G[i].some(k=>G[k].includes(j)))near.push({a,b,d})
 }
 }
 const list=(items,empty)=>items.length?'<ol>'+items.map(s=>'<li>'+s+'</li>').join('')+'</ol>':'<p>'+empty+'</p>';
 const table=(heads,rows)=>'<table><thead><tr>'+heads.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
 const ranking=ids.map((s,i)=>({s,i,b:before.scores[i]})).sort((a,b)=>b.b-a.b||G[b.i].length-G[a.i].length);
 holder.innerHTML='<div class="bar68"><label>模拟停运 <select id="off69">'+lines.map((l,i)=>'<option value="'+i+'">'+esc(l.name)+'</option>').join('')+'</select></label><button class="primary" id="report69">下载分析报告</button></div><article id="diagnosis69"></article>';
 function update(){
 const off=lines[+$('#off69').value],after=study69(graph69(g,ids,off.id),sources,false);
 let broken=0,longer=0,total=0,extra=0;
 const lost=ids.filter(id=>g.by.get(id).size===1&&g.by.get(id).has(off.id)),examples=[];
 before.rows.forEach((row,i)=>row.forEach((d,j)=>{
 const a=sources[i];if(d<1||!sample&&j<a)return;
 total++;const t=after.rows[i][j];
 if(t<0)broken++;else if(t>d){longer++;extra+=t-d;if(examples.length<5)examples.push(name(ids[a])+' → '+name(ids[j])+'　'+d+' → '+t+' 段')}
 }));
 const title=esc(D.title)+' · '+esc($('#at52').selectedOptions[0].textContent);
 const article=$('#diagnosis69');
 article.innerHTML='<h3>'+title+'</h3><p>'+lines.length+' 条线路　'+n+' 站　'+(g.miss?'部分里程未校准':g.km.toFixed(1)+' km')+'</p><h3>'+esc(off.name)+' 停运推演</h3><div class="tiles69">'+[['失去服务的站',lost.length],['不再可达的站对',broken],['需绕行的站对',longer]].map(([s,v])=>'<div>'+s+'<strong>'+v+'</strong></div>').join('')+'</div><p>原可达 '+total+' 对，绕行平均增加 '+(longer?(extra/longer).toFixed(1):0)+' 段。'+(sample?'抽样 800 个出发站，按方向统计。':'每对站只计算一次。')+'按最短区间数比较，步行换乘算一段，未计候车时间。</p>'+(lost.length?'<p>失去服务　'+lost.map(name).join('、')+'</p>':'')+list(examples,'')+
 '<h3>建议核查的换乘点</h3><small>相距 600 米内，分属不同线路且两段内不能互达。须另查步行条件。</small>'+list(near.sort((a,b)=>a.d-b.d).map(q=>name(q.a)+' ↔ '+name(q.b)+'　约 '+Math.round(q.d*1000)+' m'),order.length?'未发现符合条件的站对。':'需要地理坐标。')+
 '<h3>共线与重复建设核查</h3><small>按相同相邻车站识别，规划中的有意共线也会列出，不判定为浪费。</small>'+list([...parallel.values()],'未发现重复站间连接。')+
 '<h3>各线绕行程度</h3><small>选取每线绕行比最高的连续区段，最多 10 段，环线不超过半圈，直线距离至少 500 米。</small>'+(bends.length?table(['线路','区段','沿线 / 直线 km','绕行比'],bends.sort((a,b)=>b.r-a.r).map(q=>[esc(q.l.name),name(q.a)+' → '+name(q.b),q.km.toFixed(1)+' / '+q.d.toFixed(1),q.r.toFixed(2)])):'<p>没有可计算的地理区段。</p>')+
 '<h3>车站重要性 · 停运前</h3><small>按最短路径介数排序，多条等长路径按比例分配。结果反映结构重要性，不代表实际客流。</small>'+table(['排名','站名','服务线路','介数'+(sample?'（抽样）':'')],ranking.map(({s,b},i)=>[i+1,name(s),g.by.get(s).size,(b/(sample?1:2)).toFixed(1)]))
 }
 $('#off69').onchange=update;update();
 $('#report69').onclick=()=>saveFile(new Blob(['<!doctype html><html lang="zh"><meta charset="utf-8"><title>线网分析报告</title><style>body{margin:auto;max-width:900px;padding:28px;font:16px/1.7 sans-serif;color:#163050}table{border-collapse:collapse;width:100%}td,th{padding:8px;border-bottom:1px solid #ccd5e0;text-align:left}.tiles69{display:flex;gap:24px}strong{display:block;font-size:25px}tr{break-inside:avoid}</style><h1>线网分析报告</h1>'+$('#diagnosis69').innerHTML+'</html>'],{type:'text/html;charset=utf-8'}),'-线网报告.html')
}
