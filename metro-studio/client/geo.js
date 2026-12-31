'use strict';
let geoAngles=false,geoSnap=false,boxing=false,box=null,tileJob;
const mapState=()=>D.map??={lon:110.295,lat:25.275,z:12,place:'桂林',source:'osm',opacity:74,estimated:false,frame:null};
function merc(lon,lat,z){
 const n=256*2**z;
 return {x:(lon+180)/360*n,y:(1-Math.asinh(Math.tan(clamp(lat,-85,85)*Math.PI/180))/Math.PI)/2*n}
}
function unprojectPoint(p){
 const g=mapState(),c=merc(g.lon,g.lat,g.z),n=256*2**g.z;
 return {lon:(c.x+p.x-540)*360/n-180,lat:Math.atan(Math.sinh(Math.PI*(1-2*(c.y+p.y-325)/n)))*180/Math.PI}
}
function projectPoint(v){
 const g=mapState(),c=merc(g.lon,g.lat,g.z),a=merc(v.lon,v.lat,g.z);
 return {x:a.x-c.x+540,y:a.y-c.y+325}
}
function locationText(p){let v=unprojectPoint(p);return Math.abs(v.lon).toFixed(5)+(v.lon>=0?'° E　':'° W　')+Math.abs(v.lat).toFixed(5)+(v.lat>=0?'° N':'° S')}
function geoPosition(p){let v=unprojectPoint(p);return pair(field('经度', 'lon',v.lon.toFixed(6),'number',-180,180,.000001),field('纬度','lat',v.lat.toFixed(6),'number',-85,85,.000001))}
function geoFit(){
 const g=mapState();let r=g.frame||{x:0,y:0,w:1080,h:650};
 if(!g.frame&&has()){
  const b=mapBounds();
  if(b.x<0||b.y<0||b.x+b.w>1080||b.y+b.h>650)r={x:b.x-30,y:b.y-30,w:b.w+60,h:b.h+60}
 }
 base=Math.max(.001,Math.min((W-40)/r.w,Math.max(100,H-150)/r.h));zoom=1;fitUnit=true;
 center={x:r.x+r.w/2,y:r.y+r.h/2-10/base};camera()
}
function geoUI(){
 if(!D.geo)$('#sizePanel').hidden=true;
 const g=mapState();
 $('#modes [data-a=geo]').classList.toggle('active',!!D.geo);
 $('#modes [data-a=diagram]').classList.toggle('active',!D.geo);
 view.classList.toggle('geo',!!D.geo);
 $('#geoTools').hidden=$('#credit').hidden=!D.geo;
 $('#geoTools').innerHTML=btn('mapSettings',esc(g.place.slice(0,8))+' · 底图','MapPin')+btn('box',boxing?'取消框选':'框选范围','SquareDashed',boxing?'on':'')+btn('size','尺寸','SlidersHorizontal')+(g.frame?ib('clearBox','X','清除范围'):'');
 $('#credit').innerHTML=mapCredit410(g.source)|| (isCN(g.source)?'<a href="https://www.tianditu.gov.cn/" target="_blank" rel="noopener">© 天地图 · 国家地理信息公共服务平台</a>':'<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>'+(g.source==='topo'?' · <a id="terrainInfo" href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Mapzen 高程</a>':''))
 if(boxing)paper.setAttribute('class','box');
 if(D.geo&&tool==='line'&&!drawing&&L())$('#context').innerHTML=chip(L())+'<span>点击地图布站 · 拖空白处平移</span>'+btn('finish','完成','','primary')
}
function tiles(){
 const boxEl=$('#tiles');clearTimeout(tileJob);if(!D.geo||mapState().source!=='topo'){terrainRun++;$('#terrain')?.remove();terrainReady=null;terrainView=null}
 if(!D.geo){$('#frame').hidden=true;boxEl.replaceChildren();$('#mapStatus').hidden=true;return}
 const g=mapState(),cn=isCN(g.source),z=clamp(Math.round(g.z+Math.log2(unit())+(D.sizing?.tiles==='normal'?0:D.sizing?.tiles==='large'?-.45:.35)),2,cn?(g.source==='ter'?14:18):g.source==='gpw'?7:g.source==='lights'?8:['hike','relief'].includes(g.source)?17:19),n=2**z,c=merc(g.lon,g.lat,g.z),sz=unit()*2**(g.z-z)*256;
 const origin=screen({x:540-c.x,y:325-c.y});
 boxEl.style.opacity=g.opacity/100;boxEl.style.filter=mapFilter410(g.source);
 paintTiles(boxEl,g,origin,z,n,sz,cn);
 const r=g.frame;
 const frame=$('#frame');
 if(r){const a=screen(r);frame.style.cssText='pointer-events:none;position:absolute;border:1.5px dashed #2666ef;box-shadow:0 0 0 9999px #17314922;left:'+a.x+'px;top:'+a.y+'px;width:'+r.w*unit()+'px;height:'+r.h*unit()+'px'}
 frame.hidden=!r;
 if(g.source==='topo')moveTerrain(g,origin);
}
let siteMapKey='',mapKeyPending=false,mapKeyChecked=false;
function refreshMapKey(){
 siteMapKey='';mapKeyPending=false;mapKeyChecked=false;streetCache.clear();$('#tiles').replaceChildren();if(D.geo)tiles()
}
async function getMapKey(){
 if(mapKeyPending||mapKeyChecked)return;
 const session=authToken;mapKeyPending=true;
 try{
 const result=await cloudRequest('mapKey');
 if(session!==authToken)return;
 siteMapKey=result.key;mapKeyChecked=true
 }catch{if(session===authToken){$('#mapStatus').textContent='地图服务连接失败，请重新选择底图';$('#mapStatus').hidden=false}return}
 finally{if(session===authToken)mapKeyPending=false}
 if(D.geo)tiles()
}
const streetCache=new Map();
const isCN=s=>['vec','img','ter'].includes(s);
function browserKey(){try{return localStorage.getItem('tdtBrowserKey')||''}catch{return ''}}
function visibleTiles(origin,sz,n,pad=0){
 const list=[];
 for(let x=Math.max(0,Math.floor((-origin.x-pad)/sz));x<Math.min(n,(W+pad-origin.x)/sz);x++)
 for(let y=Math.max(0,Math.floor((-origin.y-pad)/sz));y<Math.min(n,(H+pad-origin.y)/sz);y++){
 const dx=origin.x+(x+.5)*sz-W/2,dy=origin.y+(y+.5)*sz-H/2;
 list.push({x,y,d:dx*dx+dy*dy,outer:Math.abs(dx)>(W+sz)/2||Math.abs(dy)>(H+sz)/2})}
 return list.sort((a,b)=>a.d-b.d)
}
function paintTiles(boxEl,g,origin,z,n,sz,cn){
 const status=$('#mapStatus'),key=cn?(browserKey()||siteMapKey):'';
 if(cn&&!key){status.hidden=false;status.textContent=mapKeyChecked?'请在底图设置中填写个人密钥':'正在连接天地图…';if(authToken)getMapKey();else status.textContent='请登录授权账号或在底图设置中填写个人密钥';return}
 status.hidden=true;
 if(sz<95){status.hidden=false;status.textContent='请放大查看地图';return}
 const layers=cn?[g.source,{vec:'cva',img:'cia',ter:'cta'}[g.source]]:['hike','relief','lights','gpw'].includes(g.source)?[g.source]:['osm'],need=new Set();
 const visible=visibleTiles(origin,sz,n);
 for(const {x,y} of visible)for(const [rank,type] of layers.entries()){
 const id=[type,z,x,y].join('-');need.add(id);
 let img=streetCache.get(id);
 if(!img){
 img=new Image();img.id=id;img.decoding='async';img.fetchPriority=need.size<=6?'high':'auto';
 if(!cn)img.crossOrigin='anonymous';
 img.referrerPolicy='strict-origin-when-cross-origin';
 img.onerror=()=>{streetCache.delete(id);if(img.isConnected){img.remove();status.hidden=false;status.textContent=cn?'天地图加载失败，请核对密钥、域名授权与网络':'底图加载失败，请切换图源或检查网络'}};
 img.src=cn?'https://t'+((x+y)%4)+'.tianditu.gov.cn/'+type+'_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER='+type+'&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILEMATRIX='+z+'&TILEROW='+y+'&TILECOL='+x+'&tk='+encodeURIComponent(key):type==='gpw'?'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/GPW_Population_Density_2020/default/2020-05-14T00:00:00Z/GoogleMapsCompatible_Level7/'+z+'/'+y+'/'+x+'.png':type==='lights'?'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_CityLights_2012/default/2012-01-01/GoogleMapsCompatible_Level8/'+z+'/'+y+'/'+x+'.jpg':['hike','relief'].includes(type)?'https://tile.openmaps.fr/'+(type==='hike'?'openhikingmap':'opentopomap')+'/'+z+'/'+x+'/'+y+'.png':'https://tile.openstreetmap.org/'+z+'/'+x+'/'+y+'.png'
 }
 streetCache.delete(id);streetCache.set(id,img);
 if(!img.isConnected)boxEl.append(img);
 img.style.cssText='left:'+(origin.x+x*sz)+'px;top:'+(origin.y+y*sz)+'px;width:'+(sz+.45)+'px;height:'+(sz+.45)+'px;z-index:'+rank
 }
 for(const img of boxEl.querySelectorAll('img'))if(!need.has(img.id))img.remove();
 while(streetCache.size>Math.max(120,need.size))streetCache.delete(streetCache.keys().next().value)
}
function allPoints(){
 return [...Object.values(D.stations),...D.lines.flatMap(m=>m.p.filter(p=>!p.s)),...D.texts]
}
function positionOf(p){
 return {x:p.x,y:p.y,...(p.dx!=null?{dx:p.dx,dy:p.dy,anchor:p.anchor,angle:p.angle}:{})}
}
function swapMode(geo,reflow=false){
 if(!!D.geo===geo&&!reflow)return;
 const g=mapState(),pts=allPoints(),had=pts.some(p=>p.alt);
 let estimated=false;
 change(()=>{
  let r=mapBounds(false),f=Math.min(908/Math.max(1,r.w),502/Math.max(1,r.h),5);
  const previous=D.lines.map(l=>l.p.map(v=>v.s?{s:v.s}:{x:v.x,y:v.y}));
  const occupied=[],fresh=new Set(pts.filter(p=>!p.alt));
  for(const p of pts){
   let old=positionOf(p),dest=p.alt;
   if(!dest||reflow){
    if(geo){estimated=true;dest={x:p.x,y:p.y}}
    else{
     let x=Math.round((!had||reflow?(p.x-r.x-r.w/2)*f+540:p.x)/20)*20;
     let y=Math.round((!had||reflow?(p.y-r.y-r.h/2)*f+320:p.y)/20)*20;
     if(p.name!=null){let i=0;while(occupied.some(v=>Math.hypot(x-v.x,y-v.y)<39)&&i++<50)y+=40;occupied.push({x,y})}
     dest={x,y}
    }
   }
   Object.assign(p,dest);if(!reflow)p.alt=old
  }
  if(!geo){
   for(const l of D.lines){
    if(l.other)continue;const out=[];
    for(let i=0;i<l.p.length;i++){
     let v=l.p[i],w=l.p[(i+1)%l.p.length];out.push(v);
     if(!l.closed&&i===l.p.length-1)continue;
     const a=pt(v),b=pt(w);
     
     if(!reflow&&had&&!fresh.has(a)&&!fresh.has(b))continue;
     if(Math.min(Math.abs(a.x-b.x),Math.abs(a.y-b.y),Math.abs(Math.abs(a.y-b.y)-Math.abs(a.x-b.x)))<1)continue;
     const m=route(a,b,!geoAngles)[0];if(m){if(a.alt&&b.alt)m.alt={x:(a.alt.x+b.alt.x)/2,y:(a.alt.y+b.alt.y)/2};out.push(m)}
    }
    l.p=out
   }
  }
  for(const l of D.lines){

 if(reflow)continue;
 const current=previous[D.lines.indexOf(l)],prior=l.other;
 const seq=a=>a.filter(v=>v.s).map(v=>v.s).join(',');
 if(prior&&seq(current)===seq(prior))l.p=prior;
 else if(prior||(!geo&&had)){
  const stops=current.filter(v=>v.s),out=[];
  for(let k=0;k<stops.length;k++){
   const u=stops[k],v=stops[k+1]||(l.closed?stops[0]:null);out.push(u);
   if(!v)continue;
   const seg=prior&&trackPart(prior,{a:u.s,b:v.s});
   if(seg&&!seg.points.slice(1,-1).some(q=>q.s))out.push(...seg.points.slice(1,-1));
   else if(!geo){
    const a=pt(u),b=pt(v),dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);
    if(Math.min(dx,dy,Math.abs(dx-dy))>1)out.push(...route(a,b,true).slice(0,1))
   }
  }
  if(stops.length>=2)l.p=out
 }
 l.other=current;[l.radius,l.otherRadius]=[l.otherRadius??l.radius,l.radius]
 }
 D.geo=geo;g.estimated=estimated||g.estimated;boxing=false;setTool('select');fit()
 });
 if(geo&&g.estimated)show('示意图站位为估算位置，请在底图上校准。可在「底图」中切换城市。',4700);
 else show(geo?'已切换至地理图':had?'已恢复示意图排版':'已生成示意图，可拖动微调')
}
function boxStart(e){
 if(!boxing||!D.geo)return false;
 box={a:local(e)};paper.setPointerCapture(e.pointerId);e.preventDefault();return true
}
function boxMove(e){
 if(!box)return false;const p=local(e),a=box.a;
 const el=$('#frame');el.hidden=false;
 el.style.cssText='pointer-events:none;position:absolute;border:2px dashed #2666ef;background:#2666ef1a;left:'+Math.min(a.x,p.x)+'px;top:'+Math.min(a.y,p.y)+'px;width:'+Math.abs(a.x-p.x)+'px;height:'+Math.abs(a.y-p.y)+'px';
 return true
}
function boxEnd(e){
 if(!box)return false;
 const p=local(e),a=box.a;box=null;
 if(e.type==='pointercancel'||Math.abs(a.x-p.x)<26||Math.abs(a.y-p.y)<26){camera();show('按住鼠标拖出矩形范围');return true}
 const top=point(Math.min(a.x,p.x),Math.min(a.y,p.y));
 const r={...top,w:Math.abs(a.x-p.x)/unit(),h:Math.abs(a.y-p.y)/unit()};
 boxing=false;
 change(()=>{
  const g=mapState();
  if(!has()){
   let v=unprojectPoint({x:r.x+r.w/2,y:r.y+r.h/2}),f=Math.min(1000/r.w,600/r.h);
   const next=clamp(g.z+Math.log2(f),2,19);f=2**(next-g.z);
   Object.assign(g,v,{z:next});r.w*=f;r.h*=f;r.x=540-r.w/2;r.y=325-r.h/2
  }
  g.frame=r;fit();if(!has())setTool('line')
 });show('已框选地理图范围，导出时将按此裁切');return true
}
const cities={'桂林':[110.295,25.275],'南宁':[108.366,22.817],'柳州':[109.415,24.325],'北京':[116.397,39.905],'广州':[113.264,23.13],'深圳':[114.058,22.543],'上海':[121.474,31.23],'杭州':[120.16,30.27],'成都':[104.066,30.572],'重庆':[106.55,29.56],'武汉':[114.305,30.59],'香港':[114.17,22.316],'南京':[118.797,32.06],'西安':[108.94,34.265],'长沙':[112.94,28.23]};
function mapOptions(){
 const g=mapState();
 dialog('在线底图','<div class="fields"><label class="field">搜索城市或输入经度,纬度<input id="city" placeholder="桂林 或 110.295,25.275"></label>'+btn('lookup','查找','','outline','style="margin-top:25px"')+'</div><div id="searchResults"></div><div class="buttons">'+Object.keys(cities).slice(0,6).map(n=>btn('city',n,'','','data-city="'+n+'"')).join('')+'</div>'+pick('地图样式','source',g.source,{osm:'OpenStreetMap · 标准街道',gray:'OpenStreetMap · 浅灰街道',night:'街道 · 暗夜',paper:'街道 · 复古纸张',blue:'街道 · 冰蓝',hike:'OpenMaps · 徒步路径',relief:'OpenMaps · 山地地形',gpw:'人口密度 · GPW 2020（区域级）',lights:'NASA · 2012 全球夜光（区域级）',topo:'户外地形 · 等高线与街道',vec:'天地图 · 矢量街道',img:'天地图 · 卫星影像',ter:'天地图 · 地形'})+'<div id="cnSetup" hidden><label class="field">自备浏览器密钥（可选）<input id="tdtKey" type="password" autocomplete="off"></label><small>站长账号登录后可留空，其他用户请填写个人密钥。自备密钥仅保存在本浏览器。<a target="_blank" rel="noopener" href="https://lbs.tianditu.gov.cn/">申请密钥</a> · <a target="_blank" rel="noopener" href="https://bzdt.ch.mnr.gov.cn/">自然资源部标准地图</a>。仅供在线参考，发布请核对审图要求。</small></div>'+field('底图不透明度 (%)','opacity',g.opacity,'number',10,100)+hint('选择城市会将当前线网套入该城市，站位须手动校准。只调整地图样式不会移动站点。')+'<small>城市检索 · <a target="_blank" href="https://open-meteo.com/">Open-Meteo</a> / GeoNames</small>'+'<label class="field">查看范围<select id="mapScale"><option value="0">保持当前比例尺</option><option value="300000">约 1 厘米代表 300 公里</option><option value="100000">约 1 厘米代表 100 公里</option><option value="10000">约 1 厘米代表 10 公里</option><option value="100">约 1 厘米代表 100 米</option><option value="70">约 1 厘米代表 70 米</option></select></label>'+hint('比例按浏览器标准厘米估算，以图上标尺为准。地形仅供规划参考。')+foot('应用底图'));
 let place=null;
 function select(n,lon,lat){place={place:n,lon,lat};$('#city').value=n;$('#searchResults').textContent='已选　'+n+'　'+lon.toFixed(4)+', '+lat.toFixed(4)}
 modal.querySelectorAll('[data-city]').forEach(b=>b.onclick=()=>select(b.dataset.city,...cities[b.dataset.city]));
 async function lookup(){
  const q=$('#city').value.trim().replace(/市$/,''),out=$('#searchResults');
  if(!q)return;
  if(Object.hasOwn(cities,q))return select(q,...cities[q]);
  let [lon,lat]=q.split(/[,，\s]+/).map(Number);
  if(Math.abs(lon)<=180&&Math.abs(lat)<=85)return select('指定位置',lon,lat);
  out.textContent='检索中…';
  try{
   const data=await (await fetch('https://geocoding-api.open-meteo.com/v1/search?language=zh&count=6&name='+encodeURIComponent(q),{signal:AbortSignal.timeout(6500)})).json();
   const rs=data.results||[];out.textContent=rs.length?'':'未找到城市，可输入经纬度';
   rs.forEach(r=>{let b=document.createElement('button');b.textContent=[r.name,r.admin1,r.country].filter(Boolean).join(' · ');b.onclick=()=>select(r.name,r.longitude,r.latitude);out.append(b)})
  }catch{out.textContent='联网查询失败，可选常用城市或输入经纬度'}
 }
 $('#city').oninput=()=>{place=null};
 $('#city').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();lookup()}};
 const sourceMenu=modal.querySelector('[data-field=source]');
 $('#tdtKey').value=browserKey();sourceMenu.onchange=()=>$('#cnSetup').hidden=!isCN(sourceMenu.value);sourceMenu.onchange();
 modal.querySelector('[data-a=lookup]').onclick=lookup;
 $('#accept').onclick=async()=>{
  if($('#city').value.trim()&&!place){await lookup();if(!place)return}
  const source=modal.querySelector('[data-field=source]').value,opacity=clamp(Number(modal.querySelector('[data-field=opacity]').value),10,100);
  const tk=$('#tdtKey').value.trim();
  if(browserKey()!==tk){try{localStorage.setItem('tdtBrowserKey',tk)}catch{return show('请允许本地存储')}streetCache.clear();$('#tiles').replaceChildren()}
  modal.close();change(()=>{
   Object.assign(g,{source,opacity});
   if(place){Object.assign(g,place,{z:12,frame:null,estimated:!!has()});fit()}
  });const metres=Number($('#mapScale').value);if(metres)scaleTo(40075016.686*Math.cos(unprojectPoint(center).lat*Math.PI/180)*96/(2.54*metres*256*2**g.z*base));if(place&&has())show('站位已套入新城市，请手动校准，撤销可恢复')
 }
}
view.insertAdjacentHTML('beforeend','<div id="frame" hidden></div>');

function mapSizes(){
 const v=D.sizing||{},u=unit(),f=v.auto===false?1:clamp(zoom**.22,.65,1.35);
 const font=clamp((v.font||13)*f,v.min||11,28),radius=clamp((v.radius||4)*f,v.floor||2,17);
 return {font,radius,label:font/(16*u),dot:radius/(5.5*u),line:clamp((v.line||5)*f,1,24)/(9*u),offset:Math.max(font/16,radius/6)/u}
}
function sizes(){return D.preview521||(D.geo?mapSizes():{label:1,dot:1,line:D.layout?.weight||1,offset:1})}
function coverage(){
 const ps=D.lines.filter(l=>!l.hidden).flatMap(l=>l.p.map(pt));
 if(!ps.length)return 1;
 let x=Infinity,y=Infinity,r=-Infinity,b=-Infinity;
 for(const p of ps){x=Math.min(x,p.x);y=Math.min(y,p.y);r=Math.max(r,p.x);b=Math.max(b,p.y)}
 return Math.max((r-x)*unit()/W,(b-y)*unit()/H)||1
}
function keyStation(p){
 return p.icon==='air'||p.icon==='rail'||/机场|航站楼|火车站|高铁站|铁路站|站$/.test(p.name)
}
function avoidGeoLabels(str,dim){
 if(!str)return '';
 const probe=document.createElementNS('http://www.w3.org/2000/svg','svg');
 probe.style.cssText='position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;overflow:visible;width:1px;height:1px';
 probe.innerHTML='<g font-family="Segoe UI, PingFang SC, Microsoft YaHei UI, Microsoft YaHei, sans-serif" transform="scale('+unit()+')">'+str+'</g>';
 document.body.appendChild(probe);
 const occupied=[],nodes=[...probe.firstChild.children].map(el=>({el,box:el.getBoundingClientRect(),rank:+el.dataset.rank})).sort((a,b)=>a.rank-b.rank);
 const out=[];
 for(const {el,box,rank} of nodes){
 const w=box.width,h=box.height;
 let placed=false;
 const choices=[[0,0]];
 for(let n=1;n<=(rank===0?5:rank<=2?2:1);n++){
 const j=(h+6)*n;
 choices.push([0,-j],[0,j],[w*.56,-j],[-w*.56,j],[-w*.56,-j],[w*.56,j])
 }
 for(const [dx,dy] of choices){
 let x=box.left+dx,y=box.top+dy;
 if(occupied.some(q=>x<q.x+q.w+5&&x+w+5>q.x&&y<q.y+q.h+4&&y+h+4>q.y))continue;
 occupied.push({x,y,w,h});el.removeAttribute('data-rank');
 let leader='';
 if(dx||dy){
 const m=el.transform.baseVal.consolidate().matrix;
 const a=+el.dataset.px,b=+el.dataset.py;
 m.e+=dx/unit();m.f+=dy/unit();
 el.setAttribute('transform','matrix('+[m.a,m.b,m.c,m.d,m.e,m.f].join(' ')+')');
 if(Math.hypot(dx,dy)>24)leader='<path pointer-events="none" d="M'+a+' '+b+'L'+m.e+' '+m.f+'" stroke="#52627b" opacity=".55" stroke-width="'+(.8/unit())+'"/>'
 }
 if(el.dataset.leader){const t=el.transform.baseVal.consolidate().matrix;leader=leader45(+el.dataset.px,+el.dataset.py,t.e,t.f)}el.removeAttribute('data-px');el.removeAttribute('data-py');out.push(leader+el.outerHTML);placed=true;break
 }
 }
 probe.remove();return out.join('')
}
function sizeControls(){
 const v=D.sizing??={};
 const panel=$('#sizePanel');panel.hidden=!panel.hidden;
 if(panel.hidden)return;
 const range=(k,t,min,max,step,def)=>'<label>'+t+'<input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+(v[k]??def)+'" data-key="'+k+'"><output>'+(v[k]??def)+'</output></label>';
 panel.innerHTML='<div class="row"><b>地理图尺寸 · px</b><div class="space"></div><button id="defaultSize" class="link">恢复默认</button>'+ib('size','X','关闭')+'</div>'+
 '<label>仅主要站名<div class="space"></div><input type="checkbox" id="important53" class="toggle" '+(D.major53?'checked':'')+'></label>'+
 range('font','站名字号',11,24,1,13)+range('radius','站点半径',2,14,.5,4)+range('line','线路粗细',1,20,.5,5)+
 '<label>随地图缩放<div class="space"></div><input type="checkbox" class="toggle" data-key="auto" '+(v.auto===false?'':'checked')+'></label>'+
 range('min','最小字号',11,16,1,11)+range('floor','最小半径',2,6,.5,2)+
 '<hr><label>底图地名<select class="sel" data-key="tiles"><option value="small">紧凑</option><option value="normal">标准</option><option value="large">放大</option></select></label><small>底图地名与街道细节随瓦片层级一起变化。</small>';
 panel.querySelector('select').value=v.tiles||'small';
 let prev=snapshot();
 panel.oninput=e=>{
  const b=e.target,k=b.dataset.key;if(b.id==='important53'){D.major53=b.checked;if(b.checked){D.only=false;D.smart=true}renderArt();return}if(!k)return;
  v[k]=b.type==='checkbox'?b.checked:b.tagName==='SELECT'?b.value:Number(b.value);
  if(b.type==='range')b.nextElementSibling.textContent=b.value;
  renderArt()
 };
 panel.onchange=()=>{commit(prev);prev=snapshot()};
 $('#defaultSize').onclick=()=>{change(()=>D.sizing={});panel.hidden=true;sizeControls()}
}
function ruler(){
 const el=$('#ruler');el.hidden=!D.geo;if(!D.geo)return;
 const m=40075016.686*Math.cos(unprojectPoint(center).lat*Math.PI/180)/(256*2**mapState().z*unit());
 const pow=10**Math.floor(Math.log10(m*110)),val=[5,2,1].find(n=>n*pow<=m*110)*pow;
 el.style.width=val/m+'px';el.textContent=val>=1000?round(val/1000)+' km':Number(val.toPrecision(3))+' m'
}
view.insertAdjacentHTML('beforeend','<div id="sizePanel" hidden></div><div id="ruler" hidden></div>');
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#sizePanel,[data-a=size]'))$('#sizePanel').hidden=true});

const terrainCache=new Map();
let terrainRun=0,terrainReady;
function maxZoom(){return D.geo?Math.max(1,2**(20-mapState().z)/base):32}
function terrainTile(z,x,y,outer){
 const k=z+'/'+x+'/'+y;
 if(!terrainCache.has(k)){
  const img=new Image();img.crossOrigin='anonymous';
  img.fetchPriority=outer?'low':'auto';img.src='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+k+'.png';
  terrainCache.set(k,img.decode().then(()=>img).catch(()=>{terrainCache.delete(k);return null}));
  if(terrainCache.size>96)terrainCache.delete(terrainCache.keys().next().value)
 }
 return terrainCache.get(k)
}

let terrainView=null;
const contours=new Map();
function moveTerrain(g,origin){
 const level=g.z+Math.log2(unit()),z=clamp(Math.floor(level),2,14),sz=256*2**(level-z);
 const step=level>=15?10:level>=13?20:level>=11?50:level>=9?100:250;
 const size=level>=16?768:384;
 let layer=$('#terrain');
 if(!layer){layer=document.createElement('div');layer.id='terrain';layer.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:2';$('#tiles').append(layer)}
 const need=new Set(),jobs=[];
 if($('#terrainInfo'))$('#terrainInfo').textContent='等高距 '+step+' m · Mapzen';
 for(const {x,y,outer} of visibleTiles(origin,sz,2**z,96)){
 const id=[z,x,y,step,size].join('_');need.add(id);
 let cv=contours.get(id);
 if(!cv){
 cv=document.createElement('canvas');cv.dataset.tile=id;
 cv.ready=terrainTile(z,x,y,outer).then(async img=>{
 if(!img){contours.delete(id);cv.remove();return false}
 await new Promise(r=>setTimeout(r,0));renderContour(cv,img,size,step);return true
 });
 }
 contours.delete(id);contours.set(id,cv);
 if(!cv.isConnected)layer.append(cv);
 cv.style.cssText='position:absolute;left:'+(origin.x+x*sz)+'px;top:'+(origin.y+y*sz)+'px;width:'+(sz+.4)+'px;height:'+(sz+.4)+'px';
 if(!outer)jobs.push(cv.ready)
 }
 for(const cv of [...layer.children])if(!need.has(cv.dataset.tile))cv.remove();
 while(contours.size>Math.max(40,need.size))contours.delete(contours.keys().next().value);
 terrainReady=Promise.all(jobs).then(ok=>{if(ok.includes(false)&&layer.isConnected){$('#mapStatus').hidden=false;$('#mapStatus').textContent='部分等高线暂未加载，移动地图可重试'}return !ok.includes(false)})
}
function renderContour(cv,img,sz,step){
 const raw=document.createElement('canvas');raw.width=raw.height=256;
 const rc=raw.getContext('2d');rc.drawImage(img,0,0);
 const w=sz,h=sz;cv.width=w;cv.height=h;
 const data=rc.getImageData(0,0,raw.width,raw.height).data;
 const ctx=cv.getContext('2d'),im=ctx.createImageData(w,h),dst=im.data;
 const heights=new Float32Array(data.length/4);
 for(let i=0;i<heights.length;i++)heights[i]=data[i*4+3]?data[i*4]*256+data[i*4+1]+data[i*4+2]/256-32768:NaN;
 const prev=new Float32Array(w).fill(NaN);
 for(let y=0;y<h;y++){
  const v=clamp((y+.5)*256/sz-.5,0,254.999),j=Math.floor(v),b=v-j;
  if(j<0||j>=raw.height-1)continue;
  let left=NaN;
  for(let x=0;x<w;x++){
   const u=clamp((x+.5)*256/sz-.5,0,254.999),i=Math.floor(u),a=u-i;
   if(i<0||i>=raw.width-1)continue;
   const k=j*raw.width+i,m=k+raw.width;
   const alt=(heights[k]*(1-a)+heights[k+1]*a)*(1-b)+(heights[m]*(1-a)+heights[m+1]*a)*b;
   const up=prev[x],d=(left-alt)+(up-alt),n=Math.floor(alt/step);
   const edge=Number.isFinite(d)&&(Math.floor(left/step)!==n||Math.floor(up/step)!==n);
   prev[x]=alt;
   if(Number.isFinite(d)){
    const t=(y*w+x)*4;
    dst[t]=edge?122:58;dst[t+1]=edge?72:100;dst[t+2]=edge?30:56;
    dst[t+3]=edge?(Math.round(alt/step)%5===0?210:125):clamp(15+d*1500/sz,0,70)
   }
   left=alt
  }
 }
 ctx.putImageData(im,0,0);}

function minZoom410(){
 if(!D.geo)return .08;
 const z=mapState().z,lat=unprojectPoint(center).lat;
 return Math.max(4,40075016.686*Math.cos(lat*Math.PI/180)*96/(2.54*300000*256))/(2**z*base)
}
function mapFilter410(s){return ({gray:'grayscale(1)',paper:'sepia(.73) saturate(.76)',blue:'grayscale(1) sepia(.44) hue-rotate(160deg) saturate(1.9)',night:'invert(.93) hue-rotate(180deg) brightness(.86)'})[s]||'none'}
function mapText410(s){return s==='lights'?'NASA EOSDIS GIBS · VIIRS 2012':(s==='hike'?'© OpenHikingMap · openmaps.fr/donate · ':s==='relief'?'© OpenTopoMap-R · openmaps.fr/donate · ':'')+'© OpenStreetMap contributors'}
function mapCredit410(s){if(s==='gpw')return 'NASA GIBS · GPW 2020 人口密度（区域级）';
 if(s==='lights')return '<a href="https://www.earthdata.nasa.gov/" target="_blank" rel="noopener">NASA EOSDIS GIBS · VIIRS 2012</a>';
 if(!['hike','relief'].includes(s))return '';
 return (s==='hike'?'<a href="https://wiki.openstreetmap.org/wiki/OpenHikingMap">© OpenHikingMap</a>':'<a href="https://github.com/sletuffe/OpenTopoMap">© OpenTopoMap-R</a>')+' <a href="https://openmaps.fr/donate">❤️ Donation</a> <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>'
}
