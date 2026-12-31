'use strict';
const colors=['#ea3948','#1679df','#05a56d','#ff9418','#8952cf','#00a6be','#e54a96','#9d6347'];
const uid=()=> 'i'+Math.random().toString(36).slice(2,12);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const esc=(s='')=>String(s).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const round=v=>D.geo?Math.round(v*1e6)/1e6:Math.round(v*10)/10;
function line(n,c=colors[(n-1)%colors.length]){
  return {id:uid(),name:n+' 号线',code:String(n),color:c,width:9,radius:20,dash:'solid',p:[],closed:false,locked:false,hidden:false}
}
const layerNames={labels:['CaseSensitive','站名标注'],badges:['TrainFront','线路标识'],texts:['Type','文本标注'],water:['Waves','水系底图'],image:['Image','图片底图']};
function blank(title='未命名线路图'){
  return {version:1,title,historyId66:uid(),lines:[line(1)],stations:{},links:[],texts:[],layers:Object.fromEntries(Object.keys(layerNames).map(k=>[k,{hidden:false,locked:k==='water'}])),water:false,photo:null,style:{font:16,color:'#192539',numbers:false,english:true,transfer:'ring',station:5.5,bg:'#ffffff',grid:20}};
}
const dirs={t:[0,-21,'middle'],b:[0,22,'middle'],l:[-15,1,'end'],r:[15,1,'start'],tl:[-13,-17,'end'],tr:[13,-17,'start'],bl:[-13,18,'end'],br:[13,18,'start']};
function station(x,y,name,dir='t',icon='',en=''){
  const [dx,dy,anchor]=Array.isArray(dir)?dir:dirs[dir];
  return {x,y,name,dx,dy,anchor,en,num:'',icon,transfer:'auto',angle:0}
}
function sample(){
 const d=blank('江州市轨道交通线网图');d.water=true;d.lines=[];const ids={};
 const add=(n,points,closed=false)=>{
  const l=line(n);d.lines.push(l);l.closed=closed;
  for (let [x,y,name,dir,icon,en] of points){
   if(!name){l.p.push({x,y});continue}
   const id=ids[name]||uid();ids[name]=id;
   if(!d.stations[id])d.stations[id]=station(x,y,name,dir,icon,en);
   l.p.push({s:id});
  }
 };
 add(1,[[70,250,'西岭','t'],[140,250,'松林路','t'],[170,250],[220,300,'云溪','bl'],[270,350],[300,350,'西门','bl'],[380,350,'博物馆','tl'],[460,350,'人民广场',[-20,-25,'middle']],[540,350,'市中心','br'],[650,350,'东门','t'],[760,350,'滨江路',[15,-20,'start']],[810,350],[860,300,'新城','br'],[910,250],[940,250,'东湖','t'],[1010,250,'东湖东','t']]);
 add(2,[[460,70,'江州北站',[35,0,'start'],'rail'],[460,130],[490,160,'北苑','r'],[530,200,'鼓楼','bl'],[540,210],[540,270,'中山路','tl'],[540,350,'市中心'],[540,440,'南门','tl'],[540,460],[570,490,'文昌阁',[-14,27,'end']],[620,540,'南苑','bl'],[670,590],[700,590,'科技园','b'],[790,590,'大学城','b']]);
 add(3,[[380,200],[440,200,'北门','b'],[530,200,'鼓楼'],[610,200,'市民中心',[5,26,'start']],[680,200],[720,240,'体育中心','tr'],[760,280],[760,350,'滨江路'],[760,410],[730,440,'会展中心','br'],[680,490],[640,490,'文化宫','b'],[570,490,'文昌阁'],[460,490,'南湖','b'],[380,490],[330,440,'花园街','bl'],[300,410],[300,350,'西门'],[300,280],[320,260,'翠园',[-19,0,'end']],[360,220,'青山路',[-20,0,'end']]],true);
 add(4,[[90,510,'机场南','b','air'],[180,510,'空港新城','b'],[190,510],[230,470,'林湾','tl'],[260,440],[330,440,'花园街'],[370,440],[405,405,'老街',[-18,2,'end']],[460,350,'人民广场'],[540,270,'中山路'],[610,200,'市民中心'],[620,190],[620,130],[650,100,'朝阳路','br'],[680,70],[720,70,'云顶路','t'],[810,70,'高新园','t'],[910,70,'科学城','t']]);
 add(5,[[120,90,'西山公园','t'],[200,90,'枫林','t'],[230,90],[280,140,'植物园','tr'],[360,220,'青山路'],[380,240],[380,280,'书院路','r'],[380,350,'博物馆'],[380,380],[405,405,'老街'],[440,440],[540,440,'南门'],[630,440,'江州站','t','rail'],[730,440,'会展中心'],[804,440,'江湾','t'],[820,440],[860,480,'金融城','tr'],[910,530,'临港','tr'],[940,560],[1010,560,'滨海新城','b']]);
 return d
}
function loadDoc(raw){
 const obj=typeof raw==='string'?JSON.parse(raw):raw;
 const fail=()=>{throw Error('工程文件格式不正确')};
 if(!obj||obj.version!==1||!Array.isArray(obj.lines)||!obj.stations||!Array.isArray(obj.links)||!Array.isArray(obj.texts)||!obj.layers||!obj.style)fail();
 const str=(v,lim=80)=>String(v??'').slice(0,lim);
 const key=s=>{if(typeof s!=='string'||!/^i[a-z0-9]{1,24}$/.test(s))fail();return s};
 const color=v=>/^#[0-9a-f]{6}$/i.test(v)?v:'#2463ed';
 const numeric=(v,min=-100000,max=100000)=>{if(!Number.isFinite(v))fail();return clamp(v,min,max)};
 const xy=p=>({x:numeric(p.x),y:numeric(p.y)});
 const d=blank(str(obj.title));
 if(Array.isArray(obj.zones7))d.zones7=obj.zones7.slice(0,1500).filter(z=>z&&Number.isFinite(z.x)&&Number.isFinite(z.y)).map(z=>({x:z.x,y:z.y,geo:!!z.geo,name:str(z.name,40),kind:clamp(Math.floor(+z.kind||0),0,5),pop:clamp(+z.pop||0,0,1e8)}));
 d.exits7=Object.fromEntries(Object.entries(obj.exits7||{}).filter(([k])=>Object.hasOwn(obj.stations,k)).map(([k,v])=>[k,str(v,180)]));
 d.levels7=Object.fromEntries(Object.entries(obj.levels7||{}).filter(([k])=>/^i[a-z0-9]+$/.test(k)).map(([k,v])=>[k,clamp(+v||0,-100,100)]));
 d.historyId66=typeof obj.historyId66==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(obj.historyId66)?obj.historyId66:obj.lines?.[0]?.id||d.historyId66;
 d.origin=typeof obj.origin==="string"?obj.origin.slice(0,40):null;d.seq46=Number.isSafeInteger(obj.seq46)?obj.seq46:0;d.near46=obj.near46!==false;d.water=!!obj.water;d.lines=[];const used=new Set();
 const id=v=>{if(used.has(v))fail();used.add(v);return key(v)};
 for(let [k,v] of Object.entries(obj.stations)){
   d.stations[id(k)]={...xy(v),seq46:Number.isSafeInteger(v.seq46)?v.seq46:0,temp46:!!v.temp46,font:v.font?numeric(v.font,6,72):undefined,ink:v.ink?color(v.ink):undefined,guide49:v.guide49===true,leader:v.leader==="on"?"on":"off",name:str(v.name),en:str(v.en),num:str(v.num,16),angle:numeric(v.angle,-180,180),dx:numeric(v.dx),dy:numeric(v.dy),anchor:['start','end','middle'].includes(v.anchor)?v.anchor:'middle',icon:str(v.icon,6),transfer:str(v.transfer,8)};
 }
 const stopId=s=>{if(!d.stations[key(s)])fail();return s};
 for(const l of obj.lines){
   const p=l.p.map(v=>v.s?{s:stopId(v.s)}:xy(v));
   d.lines.push({id:id(l.id),railMode:['地铁','轻轨','市郊铁路','城际铁路','高速铁路','有轨电车','单轨','磁悬浮','其他'].includes(l.railMode)?l.railMode:'',phase:["build","plan","retired"].includes(l.phase)?l.phase:"open",p,other:l.other?.map(v=>v.s?{s:key(v.s)}:xy(v)),otherRadius:l.otherRadius==null?undefined:numeric(l.otherRadius,0,160),name:str(l.name),color:color(l.color),code:str(l.code,6),width:numeric(l.width,0.5,64),radius:numeric(l.radius,0,160),dash:str(l.dash),closed:!!l.closed&&p.length>2,locked:!!l.locked,hidden:!!l.hidden});
 }
 d.links=obj.links.map(v=>({a:stopId(v.a),b:stopId(v.b)}));
 d.texts=obj.texts.map(v=>({id:id(v.id),...xy(v),text:str(v.text,260),color:color(v.color),size:numeric(v.size,6,180),angle:numeric(v.angle,-180,180),bold:!!v.bold}));
 for(const k in d.layers)d.layers[k]={hidden:!!obj.layers[k]?.hidden,locked:!!obj.layers[k]?.locked};
 const s=obj.style;
 d.style={profile:str(s.profile||''),font:numeric(s.font,6,72),color:color(s.color),bg:color(s.bg),grid:numeric(s.grid,2,100),station:numeric(s.station,1,28),transfer:str(s.transfer),numbers:!!s.numbers,english:!!s.english};
 if(obj.photo){
  const p=obj.photo;if(!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p.src))fail();
  d.photo={...xy(p),src:p.src,w:numeric(p.w,1,50000),h:numeric(p.h,1,50000),opacity:numeric(p.opacity,0,100)}
 }
 for(const [i,l] of obj.lines.entries()){
 const t=l.parentTrack;if(t&&t.src!==l.id&&d.lines.some(m=>m.id===t.src))d.lines[i].parentTrack={src:t.src,a:t.a?stopId(t.a):null,b:t.b?stopId(t.b):null}
 }
 d.only=!!obj.only;d.pairs=(obj.pairs||[]).filter(v=>d.stations[v.a]&&d.stations[v.b]&&d.lines.some(l=>l.id===v.src)&&d.lines.some(l=>l.id===v.dest));d.major53=!!obj.major53;d.smart=d.major53||obj.smart!==false;d.geo=!!obj.geo;if(obj.layout){d.layout=obj.layout;d.layout=optionsFor(d)}
 const v=obj.sizing||{};d.sizing={auto:v.auto!==false,tiles:['small','normal','large'].includes(v.tiles)?v.tiles:'small'};
 for(const [k,min,max] of [['font',11,24],['min',11,16],['radius',2,14],['floor',2,6],['line',1,20]])if(Number.isFinite(v[k]))d.sizing[k]=clamp(v[k],min,max);
 const g=obj.map||{};
 d.map={lon:numeric(g.lon??110.295,-180,180),lat:numeric(g.lat??25.275,-85,85),z:numeric(g.z??12,2,19),place:str(g.place||'桂林',24),source:['vec','img','ter','hike','relief','night','paper','blue','lights','gpw'].includes(g.source)?g.source:g.source==='topo'?'topo':g.source==='gray'?'gray':'osm',opacity:numeric(g.opacity??74,10,100),estimated:!!g.estimated,frame:g.frame?{...xy(g.frame),w:numeric(g.frame.w,1,100000),h:numeric(g.frame.h,1,100000)}:null};
 function other(a,b){if(b.alt)a.alt={...xy(b.alt),...(b.alt.dx!=null?{dx:numeric(b.alt.dx),dy:numeric(b.alt.dy),anchor:['start','end','middle'].includes(b.alt.anchor)?b.alt.anchor:'middle',angle:numeric(b.alt.angle??0)}:{})}}
 for(let k in d.stations)other(d.stations[k],obj.stations[k]);
 d.lines.forEach((l,i)=>l.p.forEach((p,j)=>{if(!p.s)other(p,obj.lines[i].p[j])}));
 d.texts.forEach((p,i)=>other(p,obj.texts[i]));
 const movie=obj.film60;
 if(movie&&typeof movie==='object'){
 const f=(n,d,a=0,b=1)=>Number.isFinite(n)?Math.max(a,Math.min(n,b)):d,one=(v,values)=>values.includes(v)?v:values[0];
 d.film60={camera691:!!movie.camera691,design:one(movie.design,['classic','route','night']),move:f(movie.move,2.6,.5,10),hold:f(movie.hold,3,0,20),cards:movie.cards!==false,hd:movie.hd!==false,transition:one(movie.transition,['ease','linear','soft']),subtitleStyle:one(movie.subtitleStyle,['dark','light','outline']),endText:str(movie.endText,60),tagline:str(movie.tagline,50),opening:movie.opening!==false,magnify:f(movie.magnify,4.35,.25,5),intro:str(movie.intro||'',96),volume:f(movie.volume,50,0,100),kind:one(movie.kind,['grow','chronicle','tour','history','single','morph','plan','short','report']),ratio:one(movie.ratio,['wide','tall','square']),duration:f(movie.duration,24,3,36000),title:str(movie.title,64),sub:str(movie.sub,100),line:str(movie.line,80),captionAt:f(movie.captionAt,0,0,300),captionEnd:f(movie.captionEnd,5,0,300),names:movie.names!==false,stats:movie.stats!==false,tiles:!!movie.tiles,keys:(Array.isArray(movie.keys)?movie.keys:[]).slice(0,500).filter(Boolean).map(k=>({x:f(k.x,0,-100,100),y:f(k.y,0,-100,100),z:f(k.z,1,.6,10),u:f(k.u,0)})).sort((a,b)=>a.u-b.u),timing:(Array.isArray(movie.timing)?movie.timing:[]).filter(m=>m&&d.lines.some(l=>l.id===m.id)).map(m=>({id:m.id,start:f(m.start,0),span:f(m.span,1,.0001,1),effect:one(m.effect,['grow','both','reverse','fade'])}))}
 }
 d.hold52=(Array.isArray(obj.hold52)?obj.hold52:[]).filter(q=>q&&d.lines.some(l=>l.id===q.l)&&d.stations[q.s]&&Number.isInteger(q.o)&&q.o>=0&&q.o<120000).map(({l,s,o})=>({l,s,o}));
 if(Array.isArray(obj.timeline))d.timeline=obj.timeline.filter(e=>e&&d.lines.some(l=>l.id===e.l)&&d.stations[e.a]&&d.stations[e.b]&&Number.isInteger(e.o)&&e.o>=12000&&e.o<120000).map(({l,a,b,p,c,o})=>({l,a,b,p:Number.isInteger(p)&&p>0&&p<=o?p:0,c:Number.isInteger(c)&&c>0&&c<=o?c:0,o}));
 return d
}
function pathFor(points,r,closed){
 if(!points.length)return '';
 const pts=points,n=pts.length;
 if(n===1)return 'M'+pts[0].x+' '+pts[0].y+'h.01';
 let path='';
 for(let i=0;i<n;i++){
   let p=pts[i],a=pts[(i+n-1)%n],b=pts[(i+1)%n];
   let m=dist(a,p),k=dist(p,b);
   const frac=(!closed&&(i===0||i===n-1))||p.name!=null?0:Math.min(r,m*.49,k*.49);
   const x=m?frac/m:0,y=k?frac/k:0;
   path+=(i?'L':'M')+round(p.x+(a.x-p.x)*x)+' '+round(p.y+(a.y-p.y)*x);
   if(frac)path+='Q'+p.x+' '+p.y+' '+round(p.x+(b.x-p.x)*y)+' '+round(p.y+(b.y-p.y)*y)
 }
 return path+(closed?'Z':'')
}
function project(p,a,b){
 let dx=b.x-a.x,dy=b.y-a.y;
 const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
 return {x:round(a.x+t*dx),y:round(a.y+t*dy)}
}
