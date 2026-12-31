'use strict';
(()=>{
const $7=s=>document.querySelector('#hub7 '+s),names=['客流规划','视觉设计','乘客查询','历史对照','地形与 3D','方案与协作'],kinds=['住宅区','商业区','学校','景区','交通枢纽','工业园'];
const opts=(arr,i=0)=>arr.map((a,j)=>'<option value="'+j+'" '+(j===i?'selected':'')+'>'+esc(a)+'</option>').join('');
const field=(name,key,value)=>'<label>'+name+'<input id="'+key+'" value="'+esc(value)+'"></label>',select=(name,key,arr,i)=>'<label>'+name+'<select id="'+key+'">'+opts(arr,i)+'</select></label>';
const btn=(id,name)=>'<button id="'+id+'">'+name+'</button>',fmt=s=>String(Math.floor(s/60)%24).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0');
const h=(s)=>$7('#'+s),val=s=>h(s).value,put=(s,t)=>h(s).innerHTML=t;
let roomDoc='',doc,lines,ids,E,A,by,xy,dist7,physical,box,tab,period=0,chosen=0,room=null,roomRev='',timer,shared=false,branchKey='guihui.branches7';
function setup(d,edges){
 doc=d;lines=d.lines.filter(l=>l.p.filter(p=>p.s).length>1);E=edges;ids=[...new Set(E.flatMap(e=>[e.a,e.b]))];by=id=>doc.stations[id];
 A=new Map(ids.map(i=>[i,[]]));
 for(const e of E){for(const [i,j] of [[e.a,e.b],[e.b,e.a]])A.get(i).push({to:j,e})}
 for(const q of d.links||[])if(A.has(q.a)&&A.has(q.b)){A.get(q.a).push({to:q.b,e:{km:0}});A.get(q.b).push({to:q.a,e:{km:0}})}
 physical=!!doc.map&&ids.every(i=>doc.geo||by(i).alt);xy=i=>physical&&!doc.geo?by(i).alt:by(i);
 const m=physical?40075016.68*Math.cos(doc.map.lat*Math.PI/180)/(256*2**doc.map.z):1500/(E.reduce((n,e)=>n+dist(xy(e.a),xy(e.b)),0)/E.length||1);
 dist7=(a,b)=>dist(a,b)*m;
 const pts=ids.map(xy).concat((d.zones7||[]).filter(z=>z.geo===physical)),xs=pts.map(p=>p.x),ys=pts.map(p=>p.y),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,b=Math.max(...ys)-y,k=Math.min(910/(w||1),500/(b||1));
 box={x,y,k,w,b,m,to:p=>[500+(p.x-x-w/2)*k,290+(p.y-y-b/2)*k],from:(u,v)=>({x:x+w/2+(u-500)/k,y:y+b/2+(v-290)/k})}
}
function tree(src){
 const cost=new Map([[src,0]]),prev=new Map(),q=[src];
 for(let i=0;i<q.length;i++){
 const u=q[i];
 for(const {to,e} of A.get(u)){
 const t=cost.get(u)+(e.l?Math.max(1,(e.km??1.5)*1.4+.6):4)+(e.l&&prev.get(u)?.e.l&&prev.get(u).e.l!==e.l?4:0);
 if(t<(cost.get(to)??Infinity)){cost.set(to,t);prev.set(to,{u,e});q.push(to)}
 }}
 return {cost,route(dest){let a=[];while(prev.has(dest)){const {u,e}=prev.get(dest);a.push({from:u,to:dest,e});dest=u}return a.reverse()}}
}
function calc(){
 const zones=(doc.zones7||[]).filter(z=>z.geo===physical),orig=new Map(),dest=new Map(),loads=new Map(),gaps=[];
 let people=0,covered=0,trips=0;
 const weight=[[1,.13,.17,.08,.45,.1],[.12,1,.8,.18,.65,.92],[.35,.72,.38,.58,.72,.45],[.6,.95,.1,1.6,1,.12]];
 const source=weight[period],target=weight[period===0?1:period===1?0:period];
 const add=(id,k,p)=>{orig.set(id,(orig.get(id)||0)+p*source[k]);dest.set(id,(dest.get(id)||0)+p*target[k])};
 if(!zones.length)for(const id of ids){const n=by(id).name;add(id,/机场|车站|站$/.test(n)?4:/大学|学校/.test(n)?2:/公园|景区/.test(n)?3:/广场|中心|商场/.test(n)?1:0,5000)}
 for(const z of zones){
 let best=Infinity,id;for(const i of ids){let m=dist7(xy(i),z);if(m<best){best=m;id=i}}
 people+=z.pop;if(best>800){gaps.push({...z,best});continue}covered+=z.pop;add(id,z.kind,z.pop)
 }
 for(const [src,count] of orig){
 const t=tree(src),targets=[...dest].filter(([id])=>src!==id&&t.cost.has(id)).map(([id,n])=>[id,n*Math.exp(-t.cost.get(id)/30)]),sum=targets.reduce((a,b)=>a+b[1],0);
 if(!sum)continue;
 for(const [id,n] of targets){const flow=count*n/sum*[.16,.16,.05,.09][period];trips+=flow;for(const {e} of t.route(id))if(e.l)loads.set(e,(loads.get(e)||0)+flow)}
 }
 return {zones,loads,gaps:gaps.sort((a,b)=>b.pop-a.pop),trips:Math.round(trips),coverage:people?Math.round(100*covered/people)+'%':'—'}
}
function canvas(){const cv=h('plot7'),c=cv.getContext('2d');c.fillStyle='#f3f7fb';c.fillRect(0,0,1000,580);c.lineCap='round';return c}
function stroke(c,a,b,color,w){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()}
function dot(c,p,r,color){c.fillStyle=color;c.beginPath();c.arc(...p,r,0,7);c.fill()}
function network(c,edges=E,color=e=>e.l.color){
 for(const e of edges)stroke(c,box.to(xy(e.a)),box.to(xy(e.b)),color(e),6);
 const set=new Set(edges.flatMap(e=>[e.a,e.b]));for(const i of set){let p=box.to(xy(i));dot(c,p,5,'#253f5c');dot(c,p,3,'white')}
 const boxes=[];c.font='bold 14px sans-serif';c.fillStyle='#173553';
 for(const i of [...set].sort((a,b)=>A.get(b).length-A.get(a).length)){
 let [x,y]=box.to(xy(i)),n=by(i).name,w=c.measureText(n).width;x=clamp(x-w/2,4,996-w);
 if(!boxes.some(([a,b,l])=>Math.abs(b-y)<21&&x<a+l+6&&a<x+w+6)){boxes.push([x,y,w]);c.fillText(n,x,y-10)}
 }
}
const plot='<canvas id="plot7" width="1000" height="580"></canvas>',note=t=>'<small>'+t+'</small>';
function body(html){put('inside7',html)}
function bar(html){return '<div class="actions7">'+html+'</div>'}
function split(left,right){body('<div class="split7"><div>'+left+'</div><div>'+right+'</div></div>')}
function go(i){
 clearInterval(timer);tab=i;
 if(!shared){const es=edges52();if(!es.length)return show('请先连接至少两站');setup(D,es)}
 if(chosen>=lines.length)chosen=0;
 document.querySelectorAll('#hub7 nav button').forEach((b,j)=>b.classList.toggle('on7',i===j));
 [plan,art,ride,history7,terrain,branches][i]()
}
function plan(){
 split(bar(select('时段','period7',['早高峰','晚高峰','平峰','节假日'],period)+field('双向运能 / 人次每小时','cap7',18000)+btn('gpw7','公开人口热力图'))+plot+'<div id="metrics7"></div>'+note('绿 < 60%　黄 60–90%　红 ≥ 90% · 双向估算负荷。按 800 米最近站、出行吸引力和时间阻抗分配。各时段出行比例假设 16%、16%、5%、9%。'),
 '<h3>虚拟片区</h3>'+note('填写后点地图放置。无片区时按站名推测功能并假设每站 5000 人。公开人口栅格仅供对照。')+field('名称','zn7','新区')+select('用地','kind7',kinds)+field('人口或岗位','pop7',10000)+'<label>批量导入 CSV · 经度,纬度,人数,名称,类型<input type="file" id="csv7" accept=".csv"></label><div id="zones7"></div><div id="gap7"></div>');
 h('gpw7').onclick=()=>{if(!physical){modal.close();mapOptions();return}modal.close();if(!D.geo)swapMode(true);change(()=>D.map.source='gpw');tiles();show('GPW 2020 区域人口密度 · 可在底图切回街道')};
 function paint(){
 period=+val('period7');const {zones,loads,gaps,trips,coverage}=calc(),c=canvas(),cap=Math.max(1,+val('cap7')||18000);
 for(const z of zones){
 const [x,y]=box.to(z),r=clamp(Math.sqrt(z.pop)*.45,20,145),g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#ff6245cc');g.addColorStop(.5,'#ffcf4388');g.addColorStop(1,'#ffcf4300');dot(c,[x,y],r,g);c.fillStyle='#563333';c.fillText(z.name,x+4,y+16)
 }
 network(c,E,e=>{const k=(loads.get(e)||0)/cap;return k<.6?'#00a887':k<.9?'#ecac22':'#eb4358'});
 const hot=[...loads].sort((a,b)=>b[1]-a[1]).slice(0,4);
 put('metrics7','<b>估算 '+trips.toLocaleString()+' 人次 / 小时　覆盖 '+coverage+'</b><p>'+hot.map(([e,n])=>esc(by(e.a).name)+' → '+esc(by(e.b).name)+'　'+Math.round(n)).join(' · ')+'</p>'+note(physical?'按地理坐标估算':'无地理坐标，平均站距假设为 1.5 km'));
 put('gap7','<h3>建议设站</h3>'+ (gaps.slice(0,6).map(z=>esc(z.name)+' · 距站 '+Math.round(z.best)+' m').join('<br>')||'无未覆盖片区'));
 put('zones7',zones.map((z,i)=>'<button data-z="'+i+'">'+esc(z.name)+' · '+kinds[z.kind]+' '+z.pop+' ✎</button>').join(''));
 h('zones7').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{const z=zones[i],p=prompt('修改人数，填 0 删除',z.pop);if(p===null||!Number.isFinite(+p))return;change(()=>{if(+p>0)z.pop=Math.min(1e8,+p);else D.zones7.splice(D.zones7.indexOf(z),1)});paint()})
 }
 h('period7').onchange=h('cap7').onchange=paint;paint();
 h('plot7').onclick=e=>{const r=e.target.getBoundingClientRect(),p=box.from((e.clientX-r.left)*1000/r.width,(e.clientY-r.top)*580/r.height);if(D.zones7?.length>=1500)return show('片区已满');change(()=>(D.zones7??=[]).push({...p,geo:physical,kind:+val('kind7'),pop:clamp(+val('pop7')||1,1,1e8),name:val('zn7').slice(0,40)}));paint()};
 h('csv7').onchange=async e=>{if(!physical)return show('请先校准地理图');const f=e.target.files[0];if(!f)return;const rows=(await f.text()).split(/\r?\n/).map(s=>s.split(',')).filter(([x,y,p])=>Math.abs(+x)<=180&&Math.abs(+y)<85&&+p>0).slice(0,1500-(D.zones7?.length||0));change(()=>{for(const [x,y,p,n,k] of rows)(D.zones7??=[]).push({...projectPoint({lon:+x,lat:+y}),geo:true,pop:Math.min(+p,1e8),name:(n||'片区').slice(0,40),kind:Math.max(0,kinds.indexOf(k))})});go(0);show('已导入 '+rows.length+' 个片区')}
}
const stops=l=>l.p.filter(q=>q.s).map(q=>q.s),en=p=>p.en||english7(p.name),lineSelect=()=>select('线路','line7',lines.map(l=>l.name),chosen);
function art(){
 let n=0,ss=stops(lines[chosen]);
 split(plot+bar(btn('play7','播放报站')+btn('save7','下载 PNG')+btn('bi7','应用双语示意图')),
 select('设计','design7',['站台站名牌','车厢 LCD','换乘指示牌','开通海报','纪念票卡'])+lineSelect()+select('车站','st7',ss.map(i=>by(i).name))+select('版式','style7',['北京 · 白底横带','香港 · 深色','伦敦 · 圆环'])+field('英文标注','en7',en(by(ss[0])))+btn('write7','保存英文站名')+field('宣传语','slogan7','全线开通 · 与城市同行')+note('自动拼音及英文后缀可手动校正。锁定英文后双语图沿用该名称。'));
 const draw=()=>{
 const c=canvas(),l=lines[chosen],mode=+val('design7'),style=+val('style7'),bg=style===1?'#102546':'#fbfcff',ink=style===1?'#fff':'#122949',col=l.color;
 n=+val('st7');const id=ss[n],name=by(id).name;
 function text(t,x,y,f,color=ink,max=900){c.fillStyle=color;c.font='bold '+f+'px sans-serif';c.textAlign='center';c.fillText(t,x,y,max)}
 c.fillStyle=bg;c.fillRect(0,0,1000,580);c.fillStyle=col;c.fillRect(0,0,1000,16);
 if(style===2){dot(c,[83,79],40,col);dot(c,[83,79],27,bg);c.fillStyle='#193779';c.fillRect(28,62,110,34);text(l.code,83,88,24,'white',98)}
 text(doc.title,style===2?315:240,88,29,ink,340);text(l.name,835,88,39,ink,260);
 if(mode===3||mode===4){
 c.fillStyle=col;c.fillRect(0,130,1000,315);
 for(let i=0;i<8;i++){stroke(c,[0,430-i*8],[1000,250-i*22],'#ffffff20',4)}
 text(mode===3?val('slogan7'):'城市轨道 · 纪念票',500,260,66,'white');text(by(ss[0]).name+'  —  '+by(ss.at(-1)).name,500,368,40,'white');
 text(mode===3?ss.length+' 座车站   /   '+l.name:'METRO PASS     •     '+l.code+'   '+String(n+1).padStart(3,'0'),500,526,36);return
 }
 text(name,500,232,92);text(val('en7'),500,296,38);
 if(mode===0){
 stroke(c,[0,360],[1000,360],col,26);dot(c,[500,360],32,col);dot(c,[500,360],18,bg);
 for(const d of [-1,1]){const j=n+d,i=ss[l.closed?(j+ss.length)%ss.length:j],x=500+d*255;text(i?(d<0?'← ':'')+by(i).name+(d>0?' →':''):d<0?'起点站':'终点站',x,468,42,ink,440);text(i?en(by(i)):d<0?'Origin':'Terminus',x,518,24,ink,440)}
 }else if(mode===1){
 const first=clamp(n-3,0,Math.max(0,ss.length-7)),visible=ss.slice(first,first+7);
 visible.forEach((i,j)=>{let x=83+139*j;if(j)stroke(c,[x-139,406],[x,406],first+j<=n?'#99a5b5':col,12);dot(c,[x,406],i===id?24:13,i===id?'#ef4e42':col);text(by(i).name,x,480,23,ink,130);text(en(by(i)),x,514,14,ink,130)})
 }else{
 const transfer=lines.filter(a=>a!==l&&stops(a).some(s=>s===id||doc.links.some(q=>q.a===s&&q.b===id||q.b===s&&q.a===id)));
 text(transfer.length?'换乘  Transfer →':'出口  Exit →',500,398,50);
 transfer.forEach((a,i)=>{let w=880/transfer.length;c.fillStyle=a.color;c.fillRect(62+w*i,442,w-6,80);text(a.name,60+w*(i+.5),497,40,'white',w-18)})
 }
 };
 h('inside7').oninput=e=>{if(e.target===h('line7')){chosen=+val('line7');ss=stops(lines[chosen]);put('st7',opts(ss.map(i=>by(i).name)))}
 if(['line7','st7'].includes(e.target.id))h('en7').value=en(by(ss[+val('st7')]));draw()};
 h('write7').onclick=()=>{change(()=>{by(ss[n]).en=val('en7').slice(0,80);D.style.english=true});show('已保存英文站名')};
 h('bi7').onclick=()=>{modal.close();themes46();$('[data-theme46="0"]').click()};
 h('save7').onclick=()=>h('plot7').toBlob(b=>saveFile(b,'-'+h('design7').selectedOptions[0].text+'.png'));
 h('play7').onclick=()=>{if(timer){clearInterval(timer);timer=null;h('play7').textContent='播放报站';return}h('design7').value=1;draw();h('play7').textContent='暂停';timer=setInterval(()=>{h('st7').value=(n+1)%ss.length;h('en7').value=en(by(ss[+val('st7')]));draw()},2400)};draw()
}
function qr(url){
 const q=new QR7(0,1);q.addData(url);q.make();const n=q.getModuleCount(),cv=h('qr7');cv.width=cv.height=(n+8)*5;
 const c=cv.getContext('2d');c.fillStyle='white';c.fillRect(0,0,cv.width,cv.width);c.fillStyle='#123';
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(q.isDark(i,j))c.fillRect((j+4)*5,(i+4)*5,5,5)
}
function ride(){
 const labels=ids.map(i=>by(i).name);
 split(bar(select('出发','from7',labels)+btn('flip7','⇄')+select('到达','to7',labels,ids.length-1))+'<div id="journey7"></div>'+plot,
 '<h3>车站服务</h3><div id="service7"></div>'+(shared?'':field('出口信息','exit7','')+btn('store7','保存本站出口')+btn('public7','生成乘客链接与二维码')+'<div id="link7"></div>')+note('虚拟运营 · 始发 06:00 至 23:00，每 5 分钟一班，单段约 0.6 分钟加每公里 1.4 分钟。起步 2 元含 4 km，其后每 4 km 加 1 元。无坐标按每站 1.5 km。'));
 function run(){
 const a=ids[+val('from7')],b=ids[+val('to7')],t=tree(a),path=t.route(b),km=path.reduce((n,p)=>n+(p.e.km??1.5),0);
 const groups=[];for(const p of path){if(!groups.length||groups.at(-1).l!==p.e.l)groups.push({l:p.e.l,from:p.from});groups.at(-1).to=p.to}
 put('journey7',!path.length?a===b?'已在此站':'两站未连通':'<h3>'+Math.ceil(t.cost.get(b))+' 分钟 · '+km.toFixed(1)+' km · ¥'+(2+Math.max(0,Math.ceil((km-4)/4)))+'</h3>'+groups.map(p=>'<p><b style="color:'+(p.l?.color||'#345')+'">'+esc(p.l?.name||'步行换乘')+'</b>　'+esc(by(p.from).name)+' → '+esc(by(p.to).name)+'</p>').join(''));
 network(canvas(),E,e=>path.some(p=>p.e===e)?e.l.color:'#ccd8e5');
 if(!shared)h('exit7').value=doc.exits7?.[a]||'';
 clearInterval(timer);
 function clock(){
 const now=new Date(),sec=((now.getUTCHours()+8)%24)*3600+now.getUTCMinutes()*60+now.getUTCSeconds();
 let html='<b>'+esc(by(a).name)+'</b> · '+esc(en(by(a)))+'<p>'+esc(doc.exits7?.[a]||'暂无出口资料')+'</p>';
 for(const l of lines){const ss=stops(l),j=ss.indexOf(a);if(j<0)continue;
 const parts=E.filter(e=>e.l===l),span=es=>Math.round(es.reduce((v,e)=>v+Math.max(1,(e.km??1.5)*1.4+.6),0));
 for(const rev of [false,true]){
 if(!l.closed&&(rev?j===0:j===ss.length-1))continue;
 const delta=rev?(l.closed&&j===0?0:span(parts.slice(j))):span(parts.slice(0,j)),first=360+delta,last=1380+delta,cur=sec<14400?sec+86400:sec,left=first*60+Math.max(0,Math.ceil((cur-first*60)/300))*300-cur;
 html+='<p>'+esc(l.name)+' · '+(l.closed?(rev?'逆站序':'顺站序'):'往 '+esc(by(rev?ss[0]:ss.at(-1)).name))+'<br>'+fmt(first)+' — '+fmt(last)+'　<b>'+(cur>last*60?'已收班':cur<first*60?'未发车':Math.floor(left/60)+'分'+left%60+'秒')+'</b></p>'
 }}
 put('service7',html)
 }
 clock();timer=setInterval(clock,1000)
 }
 h('from7').onchange=h('to7').onchange=run;h('flip7').onclick=()=>{const f=val('from7');h('from7').value=val('to7');h('to7').value=f;run()};
 if(!shared){
 h('store7').onclick=()=>{change(()=>{(D.exits7??={})[ids[+val('from7')]]=val('exit7').slice(0,180)});run()};
 h('public7').onclick=()=>send('ride');const prev=localStorage.getItem('last7ride'+doc.historyId66);if(prev)link7(prev,'ride')
 }
 run()
}
function history7(){
 const times=[...new Set(E.map(e=>e.o).filter(Boolean))].sort((a,b)=>a-b);
 if(!times.length)return body('请先在「建设历史」添加开通记录。');
 const opts7=times.map(t=>Math.floor(t/12)+' 年 '+(t%12+1)+' 月').concat('最终规划');
 body(bar(select('左侧','then7',opts7)+select('右侧','now7',opts7,times.length))+plot+'<label>拖动分界<input id="split7" type="range" min="0" max="100" value="50"></label><p id="compare7"></p>');
 function paint(){const c=canvas(),x=+val('split7')*10,stats=[];
 for(const [k,left] of [['then7',true],['now7',false]]){const t=times[+val(k)],es=E.filter(e=>!t||e.o&&e.o<=t);c.save();c.beginPath();c.rect(left?0:x,0,left?x:1000-x,580);c.clip();network(c,es);c.restore();stats.push(new Set(es.map(e=>e.l)).size+' 线 · '+es.length+' 区间')}
 stroke(c,[x,0],[x,580],'#16489c',4);put('compare7',stats.join('　/　'))}
 h('inside7').oninput=paint;paint()
}
function terrain(){
 const heights=new Map(),river=[];let tracing=false;
 split(plot+note('拖动旋转 · 虚线为地面投影，竖线连接站点和地面。高程来自 Mapzen Terrarium，垂直方向夸张显示。')+'<div id="slope7"></div>',lineSelect()+field('线路相对地面高度（米）','level7',doc.levels7?.[lines[chosen].id]??0)+bar(btn('set7','应用高度')+btn('elev7','读取沿线地形'))+'<label>旋转<input id="angle7" type="range" min="-180" max="180" value="18"></label><label>俯视角<input id="pitch7" type="range" min="10" max="90" value="42"></label>'+note('负数表示地下，正数表示高架。坡度按两站地面高差估算。')+btn('water7','对照水系与等高线')+bar(btn('trace7','标记河道')+btn('clear7','清除河道'))+note('俯视图上依次点击河道折点，估算哪些站间直线跨河。仅本次分析有效。')+'<div id="cross7"></div>');
 function paint(){
 const c=canvas(),a=+val('angle7')*Math.PI/180,p=+val('pitch7')*Math.PI/180;
 const floor=heights.size?Math.min(...heights.values()):0;
 function point(id,z=0){let [x,y]=box.to(xy(id));x-=500;y-=290;
 return [500+.48*(x*Math.cos(a)-y*Math.sin(a)),325+.48*(x*Math.sin(a)+y*Math.cos(a))*Math.sin(p)-Math.cos(p)*(z*1.45+Math.min(120,((heights.get(id)??floor)-floor)*.3))]}
 const grades=[],crossings=new Set();
 function side(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])}
 for(let i=0;i<river.length;i++){
 const u=river[i],v=river[i-1];dot(c,u,5,'#0799cb');if(!v)continue;
 stroke(c,v,u,'#7ddaff',8);
 for(const e of E){const a=point(e.a),b=point(e.b);if(side(u,v,a)*side(u,v,b)<0&&side(a,b,u)*side(a,b,v)<0)crossings.add(esc(e.l.name)+' · '+esc(by(e.a).name)+' — '+esc(by(e.b).name))}
 }
 put('cross7',river.length>1?([...crossings].join('<br>')||'未检测到交叉'):'');
 for(const e of E){
 const z=doc.levels7?.[e.l.id]||0,u=point(e.a,z),v=point(e.b,z);
 c.setLineDash([4,3]);stroke(c,point(e.a),point(e.b),'#9badc2',1);c.setLineDash([]);
 for(const id of [e.a,e.b])stroke(c,point(id),point(id,z),'#9aa8b6',1);
 stroke(c,u,v,e.l.color,e.l===lines[chosen]?6:2);dot(c,u,3,'white');dot(c,v,3,'white');
 if(e.l===lines[chosen]&&heights.has(e.a)&&heights.has(e.b)&&e.km)grades.push({e,s:Math.abs(heights.get(e.b)-heights.get(e.a))/e.km})
 }
 const ss=stops(lines[chosen]);c.fillStyle='#193654';c.font='bold 16px sans-serif';
 for(let i=0;i<ss.length;i++)if(!i||i===ss.length-1||i%5===0){const id=ss[i],[x,y]=point(id,doc.levels7?.[lines[chosen].id]||0);c.fillText(by(id).name,x+6,y-7)}
 if(heights.size)put('slope7','已采样 '+heights.size+' 站 · 高差较大区间<br>'+grades.sort((a,b)=>b.s-a.s).slice(0,6).map(({e,s})=>esc(by(e.a).name)+' — '+esc(by(e.b).name)+'　'+s.toFixed(1)+'‰').join('<br>'))
 }
 h('line7').onchange=()=>{chosen=+val('line7');h('level7').value=doc.levels7?.[lines[chosen].id]||0;paint()};
 h('angle7').oninput=h('pitch7').oninput=paint;h('set7').onclick=()=>{change(()=>(D.levels7??={})[lines[chosen].id]=clamp(+val('level7')||0,-100,100));paint()};
 h('trace7').onclick=()=>{tracing=!tracing;h('trace7').textContent=tracing?'结束标记':'标记河道';h('angle7').value=0;h('pitch7').value=90;h('angle7').disabled=h('pitch7').disabled=true;paint()};
 h('clear7').onclick=()=>{river.length=0;tracing=false;h('trace7').textContent='标记河道';h('angle7').disabled=h('pitch7').disabled=false;paint()};
 h('plot7').style.touchAction='none';h('plot7').onpointerdown=e=>{if(tracing){const r=e.target.getBoundingClientRect();river.push([(e.clientX-r.left)*1000/r.width,(e.clientY-r.top)*580/r.height]);paint();return}if(river.length)return;const x=e.clientX,b=+val('angle7'),cv=e.target;cv.setPointerCapture(e.pointerId);cv.onpointermove=q=>{h('angle7').value=b+q.clientX-x;paint()};cv.onlostpointercapture=()=>cv.onpointermove=null};
 h('water7').onclick=()=>{if(!physical)return show('请先校准地理图');modal.close();if(!D.geo)swapMode(true);change(()=>D.map.source='topo');tiles()};
 h('elev7').onclick=async e=>{
 if(!physical)return show('需要地理坐标');const target=e.target;target.disabled=true;target.textContent='读取中…';
 try{
 const c=document.createElement('canvas').getContext('2d');c.canvas.height=c.canvas.width=256;
 for(const i of stops(lines[chosen])){
 if(!target.isConnected)return;
 const g=unprojectPoint(xy(i)),q=merc(g.lon,g.lat,11),img=await terrainTile(11,Math.floor(q.x/256),Math.floor(q.y/256),false);
 if(!target.isConnected)return;if(!img)continue;c.drawImage(img,0,0);const [r,b,a]=c.getImageData(Math.floor(q.x%256),Math.floor(q.y%256),1,1).data;heights.set(i,r*256+b+a/256-32768)
 }
 paint()
 }finally{target.disabled=false;target.textContent=heights.size?'读取沿线地形':'读取失败，重试'}
 };paint()
}
const branches7=()=>JSON.parse(localStorage.getItem(branchKey)||'[]');
function efficiency(){
 let sum=0,count=0;
 for(let i=0;i<ids.length;i+=Math.max(1,Math.ceil(ids.length/120))){
 const t=tree(ids[i]);
 for(const j of ids)if(j!==ids[i]&&t.cost.has(j)){
 let line=null;
 for(const {e} of t.route(j)){if(!e.l||line&&line!==e.l)sum++;line=e.l}
 count++
 }}
 return count?(sum/count).toFixed(2):'—'
}
function backup(label){
 const entries=branches7(),{coverage,trips}=calc();entries.unshift({efficiency:efficiency(),name:label,doc:clone(doc),coverage,trips,period,transfers:ids.filter(i=>new Set(A.get(i).map(q=>q.e.l)).size>1).length});
 try{localStorage.setItem(branchKey,JSON.stringify(entries));return true}catch{show('本机空间不足，请先导出工程');return false}
}
function link7(key,kind){
 const url=location.origin+(kind==='ride'?'/ride.html#':'/#room=')+key;
 put('link7','<canvas id="qr7"></canvas><input readonly id="url7" value="'+esc(url)+'">'+bar(btn('copy7','复制链接')+btn('revoke7','撤销分享')));
 qr(url);h('copy7').onclick=async()=>{h('url7').select();try{await navigator.clipboard.writeText(url);show('已复制')}catch{show('已选中，请手动复制')}};
 h('revoke7').onclick=async()=>{try{await cloudRequest('revoke7',{key});if(room===key)room=null;localStorage.removeItem('last7'+kind+doc.historyId66);put('link7','已撤销')}catch(e){show(e.message)}}
}
async function send(kind,update=false){
 if(!authToken)return show('请先登录后再生成分享链接');
 if(!confirm(kind==='ride'?'公开当前线网快照、车站、出口和线路信息（含隐藏线路）供持链接者查询？':'将完整工程（不含图片底图）分享给持链接者，登录用户可提交修改。请只邀请可信成员。'))return;
 const d=clone(doc);d.photo=null;
 if(kind==='ride'){
 const minimal=blank(d.title);minimal.lines=d.lines.map(l=>({...line(1,l.color),id:l.id,name:l.name,code:l.code,closed:l.closed,p:l.p.filter(p=>p.s).map(({s})=>({s}))}));minimal.links=d.links;minimal.exits7={};
 for(const l of minimal.lines)for(const {s} of l.p){const p=by(s);if(d.exits7?.[s])minimal.exits7[s]=d.exits7[s];minimal.stations[s]=station(p.x,p.y,p.name,'t','',en(p))}
 minimal.links=minimal.links.filter(q=>minimal.stations[q.a]&&minimal.stations[q.b]);
 try{const res=await cloudRequest('send7',{data:{kind,doc:minimal,km:E.map(e=>e.km)}});localStorage.setItem('last7ride'+doc.historyId66,res.key);if(h('link7'))link7(res.key,kind)}catch(e){show(e.message)}return
 }
 try{
 const res=await cloudRequest('send7',{key:update?room:null,revision:roomRev,data:{kind,doc:d}});room=res.key;roomRev=res.revision;roomDoc=doc.historyId66;localStorage.setItem('last7room'+doc.historyId66,room);if(h('link7'))link7(room,kind);show('协作版本已提交')
 }catch(e){show(e.message)}
}
async function pull(key){
 try{
 const res=await cloudRequest('read7',{key});if(res.data.kind!=='room')throw Error('无效协作链接');
 const next=loadDoc(res.data.doc);
 if(!confirm('拉取协作工程「'+next.title+'」？将先保留本机分支，再替换当前画布。'))return;
 if(has()){setup(D,edges52());if(!backup('拉取前 · '+D.title))return}
 room=key;roomRev=res.revision;roomDoc=next.historyId66;modal.close();switchDoc(next);open(5)
 }catch(e){show(e.message)}
}
function branches(){
 const entries=branches7(),stats=calc();
 split('<h3>本机方案分支</h3>'+bar(field('方案名','bn7',doc.title+' · '+(entries.length+1))+btn('branch7','保存当前方案'))+'<p>当前 · '+stats.coverage+' 覆盖 · 平均换乘 '+efficiency()+' 次 · '+stats.trips+' 人次 / 时</p>'+entries.map((b,i)=>'<div class="row7"><b>'+esc(b.name)+'</b><p>'+['早高峰','晚高峰','平峰','节假日'][b.period]+' · '+b.coverage+' 覆盖 · '+b.transfers+' 换乘站 · 平均换乘 '+esc(b.efficiency||'—')+' 次 · '+b.trips+' 人次 / 时</p>'+btn('restore7'+i,'从此分支继续')+btn('del7'+i,'删除')+'</div>').join('')+note('分支保存在本浏览器。请在相同时段比较。平均换乘按推荐路径取样，最多 120 个起点。'),
 '<h3>多人协作</h3>'+note('创建链接后发给协作者。协作者打开链接后登录，拉取最新工程，修改后提交。多人同时提交会提示冲突。')+bar(btn('room7','创建协作空间')+btn('pull7','拉取最新')+btn('push7','提交版本'))+'<div id="link7"></div><h3>智能排线助手</h3>'+note('本机比较三种站距方案，按站名冲突和线网面积选出较优布局。应用前保留分支。')+btn('smart7','比较并应用排版'));
 const key=room||localStorage.getItem('last7room'+doc.historyId66);
 if(key)link7(key,'room');h('pull7').disabled=!key;h('push7').disabled=!room;
 h('room7').onclick=async()=>{await send('room');if(h('room7')&&room)branches()};h('pull7').onclick=()=>pull(key);h('push7').onclick=()=>send('room',true);
 h('branch7').onclick=()=>{if(backup(val('bn7')))branches()};
 entries.forEach((b,i)=>{
 h('restore7'+i).onclick=()=>{if(!backup('切换前 · '+doc.title))return;let d=loadDoc(b.doc);d.historyId66=uid();room=null;modal.close();switchDoc(d)};
 h('del7'+i).onclick=()=>{if(confirm('删除此本机分支？')){entries.splice(i,1);localStorage.setItem(branchKey,JSON.stringify(entries));branches()}}
 });
 h('smart7').onclick=()=>{
 if(D.geo)return show('请先切到示意图');if(!backup('排版前 · '+D.title))return;
 const initial=D;let best=Infinity,winner;
 try{for(const density of ['normal','compact','loose']){
 D=clone(initial);const opt={...optionsFor(D),density,base:'auto'};arrangeNetwork(opt);
 const pts=Object.values(D.stations);let score=0;
 for(const [i,p] of pts.entries())for(let j=0;j<i;j++){const q=pts[j];if(Math.abs(p.y+p.dy-q.y-q.dy)<28&&Math.abs(p.x+p.dx-q.x-q.dx)<(p.name.length+q.name.length)*9)score+=100}
 const r=mapBounds();score+=Math.sqrt(r.w*r.h)/100;if(score<best){winner=D;best=score}
 }}finally{D=initial}
 if(winner){modal.close();change(()=>{D=winner;fit()});show('已选用三套候选中评分最佳的方案，可撤销')}
 }
}
function open(i=0){
 if(room&&roomDoc!==D.historyId66){room=null;roomRev=''}
 if(!D.lines.some(l=>stops(l).length>1))return show('请先绘制线路或打开示例');
 dialog('城市工作台','<div id="hub7"><nav>'+names.map((n,j)=>btn('tab7'+j,n)).join('')+'</nav><div id="inside7"></div></div>');
 names.forEach((_,j)=>h('tab7'+j).onclick=()=>{h('inside7').oninput=null;timer=clearInterval(timer);go(j)});
 modal.addEventListener('close',()=>{clearInterval(timer);timer=null},{once:true});go(i)
}
if(document.getElementById('passenger7')){
 shared=true;
 (async()=>{try{
 const data=(await cloudRequest('read7',{key:location.hash.slice(1)})).data;if(data.kind!=='ride')throw Error('无效链接');
 const d=loadDoc(data.doc),edges=[];let j=0;
 for(const l of d.lines){const ss=stops(l);if(ss.length<2)continue;for(let i=0;i<ss.length-1+Number(l.closed);i++){const km=data.km[j++];edges.push({l,a:ss[i],b:ss[(i+1)%ss.length],km:Number.isFinite(km)&&km>0?km:null})}}
 setup(d,edges);document.title=d.title+' · 乘客查询';document.querySelector('h1').textContent=document.title;ride()
 }catch(e){h('inside7').textContent=e.message}})()
}else{
 $('#tools').insertAdjacentHTML('afterbegin',btn('open7','城市工作台'));$('#open7').onclick=()=>open();
 if(/^#room=[a-f0-9-]{36}$/.test(location.hash))setTimeout(()=>pull(location.hash.slice(6)),700)
}
})();
