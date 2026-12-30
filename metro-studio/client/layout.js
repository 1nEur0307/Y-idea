'use strict';
function optionsFor(d){
 const a=d.layout||{},l=d.lines.find(m=>m.id===a.line)||d.lines.find(m=>m.id===active&&m.p.some(v=>v.s))||d.lines[0];
 const ids=l?.p.filter(v=>v.s).map(v=>v.s)||[];
 return {weight:Number.isFinite(a.weight)?clamp(a.weight,.3,2.5):1,side:['top','left','right'].includes(a.side)?a.side:'bottom',stream:['li','generic'].includes(a.stream)?a.stream:'off',
 sx:clamp(+a.sx||100,45,160),sy:clamp(+a.sy||100,45,160),rules:Array.isArray(a.rules)?a.rules.filter(r=>r&&d.lines.some(m=>m.id===r.line)&&d.stations[r.start]&&d.stations[r.end]&&['vertical','horizontal','auto'].includes(r.direction)).map(({line,start,end,direction,enabled})=>({line,start,end,direction,enabled:enabled!==false})):[],
 density:['compact','normal','loose'].includes(a.density)?a.density:'normal',
 axis:['soft','strict'].includes(a.axis)?a.axis:'none',
 direction:['vertical','horizontal'].includes(a.direction)?a.direction:'auto',
 line:l?.id||'',start:ids.includes(a.start)?a.start:ids[0],end:ids.includes(a.end)?a.end:ids.at(-1),
 gap:Number.isFinite(a.gap)?clamp(a.gap,0,9):1.5,legend:a.legend!==false,base:['current','geo'].includes(a.base)?a.base:'auto'}
}
function shiftAxis(opt){
 if(opt.axis==='none')return;
 const m=L(opt.line),ids=m.p.filter(v=>v.s).map(v=>v.s),a=ids.indexOf(opt.start),b=ids.indexOf(opt.end);
 if(a<0||b<0||a===b)return;
 const chain=ids.slice(Math.min(a,b),Math.max(a,b)+1).map(S);
 const first=chain[0],last=chain.at(-1),u=first.alt||first,v=last.alt||last;
 const vertical=opt.direction==='vertical'||opt.direction==='auto'&&Math.abs(v.y-u.y)>=Math.abs(v.x-u.x);
 const key=vertical?'x':'y',along=vertical?'y':'x';
 const mid=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
 const origin=mid(chain.map(p=>p[key])),sgn=Math.sign(v[along]-u[along])||Math.sign(last[along]-first[along])||1;
 const step=clamp(Math.abs(last[along]-first[along])/(chain.length-1),64,106);
 const start=mid(chain.map((p,i)=>p[along]-i*step*sgn));
 const moves=chain.map((p,i)=>({p,x:p.x,y:p.y,n:{[key]:opt.axis==='strict'?origin:origin+Math.round((p[key]-origin)/86)*30,[along]:Math.round(start+i*sgn*step)}}));
 const adjacent=new Map();
 for(const l of D.lines){
 const ps=l.p.filter(v=>v.s).map(pt);
 for(const [i,p] of ps.entries()){
 const j=chain.indexOf(p);if(j<0)continue;
 for(const k of [i-1,i+1]){
 const next=ps[l.closed?(k+ps.length)%ps.length:k];if(!next||chain.includes(next))continue;
 if(!adjacent.has(next))adjacent.set(next,[]);
 adjacent.get(next).push(moves[j])
 }
 }}
 for(const p of Object.values(D.stations)){
 if(chain.includes(p))continue;
 let nearest=null,low=245;
 for(const q of moves){const r=dist(q,p);if(r<low){low=r;nearest=q}}
 if(!nearest)continue;
 const q=adjacent.get(p)?.[0]||nearest,w=adjacent.has(p)?.55:(1-low/245)**2;
 const oldKey=p[key],oldAlong=p[along];
 p.x=Math.round(p.x+w*(q.n.x-q.x));p.y=Math.round(p.y+w*(q.n.y-q.y));
 if(adjacent.has(p)){
 if(Math.abs(oldAlong-q[along])<18)p[along]=q.n[along];
 if(Math.abs(oldKey-q[key])<15&&((oldAlong-q[along])*sgn<0&&q===moves[0]||(oldAlong-q[along])*sgn>0&&q===moves.at(-1)))p[key]=q.n[key]
 }
 const interior=(p[along]-moves[0].n[along])*sgn>=0&&(p[along]-moves.at(-1).n[along])*sgn<=0;
 if((interior&&Math.abs(p[key]-origin)<62)||moves.some(k=>dist(k.n,p)<56)){
 const ref=p.alt||p,base=q.p.alt||q.p;
 const side=Math.sign(ref[key]-base[key])||Math.sign(oldKey-q[key])||1;
 p[key]=origin+side*77;
 if(Object.values(D.stations).some(t=>t!==p&&!chain.includes(t)&&dist(t,p)<46))p[key]+=side*34
 }
 }
 for(const q of moves)Object.assign(q.p,q.n);
 for(const line of D.lines){
  const ps=line.p.filter(v=>v.s).map(pt);
  for(const rev of [ps,[...ps].reverse()]){
   let j=rev.findIndex(p=>chain.includes(p));
   if(j<3||line.closed)continue;
   const h=rev[j];
   if(rev.slice(0,j).every(p=>Math.abs(p[key]-h[key])<70))for(const p of rev.slice(0,j))p[key]=h[key]
  }
 }
}
function pack(opt){
 if(opt.axis==='soft')shiftAxis(opt);
 const pts=Object.values(D.stations);
 if(!pts.length)return;
 for(const k of ['x','y']){
 const sorted=[...new Set(pts.map(p=>p[k]))].sort((a,b)=>a-b),table=new Map();
 let x=sorted[0];
 sorted.forEach((v,i)=>{if(i){let gap=v-sorted[i-1];x+=opt.density==='compact'?Math.min(58,gap*.80):opt.density==='loose'?gap*1.24:gap}table.set(v,round(x))});
 for(const p of pts)p[k]=round(table.get(p[k])*(k==='x'?opt.sx:opt.sy)/(opt.base==='current'?(opt.previous?.[k]||100):100))
 
 }
}
function constrain(opt){
 const rules=opt.rules.slice();if(opt.axis==='strict')rules.push(opt);
 const rows=[];
 for(const r of rules){
 const ids=L(r.line)?.p.filter(v=>v.s).map(v=>v.s)||[],i=ids.indexOf(r.start),j=ids.indexOf(r.end);
 if(i<0||j<0||i===j)continue;
 const ps=ids.slice(Math.min(i,j),Math.max(i,j)+1).map(S),a=ps[0].alt||ps[0],b=ps.at(-1).alt||ps.at(-1);
 const vert=r.direction==='vertical'||r.direction==='auto'&&Math.abs(b.y-a.y)>=Math.abs(b.x-a.x);
 rows.push({ps,k:vert?'x':'y',u:vert?'y':'x',sign:Math.sign(vert?b.y-a.y:b.x-a.x)||1})
 }
 for(const k of ['x','y']){
 const groups=[];
 for(const row of rows.filter(r=>r.k===k)){
 const set=new Set(row.ps);
 for(let i=groups.length-1;i>=0;i--)if([...groups[i]].some(p=>set.has(p))){for(const p of groups.splice(i,1)[0])set.add(p)}
 groups.push(set)
 }
 for(const g of groups){const list=[...g].map(p=>p[k]).sort((a,b)=>a-b);for(const p of g)p[k]=list[Math.floor(list.length/2)]}
 for(const {ps,sign} of rows.filter(r=>r.u===k)){
 const step=(k==='x'?92*opt.sx:64*opt.sy)/100*sign*(opt.density==='compact'?.83:opt.density==='loose'?1.22:1);
 const fixed=ps.map((p,i)=>groups.some(g=>g.has(p))?i:-1).filter(i=>i>=0);
 let anchor=fixed[0]??Math.floor(ps.length/2);
 ps.forEach((p,i)=>{
 if(fixed.includes(i))return;
 const a=fixed.filter(t=>t<i).at(-1),b=fixed.find(t=>t>i),j=a??b??anchor;
 p[k]=round(a!=null&&b!=null?ps[a][k]+(ps[b][k]-ps[a][k])*(i-a)/(b-a):ps[j][k]+step*(i-j))
 })
 }
 }
 for(const p of Object.values(D.stations)){
 if(rows.some(r=>r.ps.includes(p)))continue;
 for(const {ps,k,u} of rows)if(Math.abs(p[k]-ps[0][k])<40&&p[u]>=Math.min(ps[0][u],ps.at(-1)[u])-28&&p[u]<=Math.max(ps[0][u],ps.at(-1)[u])+28)p[k]=ps[0][k]+Math.sign(p[k]-ps[0][k]||1)*65
 }
}
function streamArt(){
 const type=D.layout?.stream;if(D.geo||!type||type==='off')return '';
 const r=mapBounds(true,true),x=r.x+r.w*.55;
 const pts=type==='li'?['灵川','桂林北站','北极广场','东西巷','象山景区','安新洲','瓦窑','大圩','草坪','杨堤','兴坪','西街'].map(n=>Object.values(D.stations).find(p=>p.name===n)).filter(Boolean).map(p=>({x:p.x+(['安新洲','大圩','兴坪'].includes(p.name)?-29:32),y:p.y})):[];
 if(pts.length<2)for(let i=0;i<8;i++)pts.push({x:x+Math.sin(i*1.3)*r.w*.1,y:r.y+i*r.h/7});
 pts.sort((a,b)=>a.y-b.y);
 const a=pts[0],b=pts.at(-1);
 let path='M'+a.x+' '+r.y;
 for(let i=0;i<pts.length-1;i++){const p=pts[i],q=pts[i+1];path+=' Q'+p.x+' '+p.y+' '+(p.x+q.x)/2+' '+(p.y+q.y)/2}
 return '<path d="'+path+' Q'+b.x+' '+b.y+' '+b.x+' '+(r.y+r.h)+'" fill="none" stroke="#c5e6fa" stroke-opacity=".75" stroke-width="'+clamp(r.w*.013,10,26)+'"/>'
}
function legendBox(){
 if(D.geo||!D.layout?.legend)return null;
 const ls=D.lines.filter(m=>!m.hidden&&m.p.length);
 if(!ls.length)return null;
 const r=mapBounds(true,true),size=clamp(D.style.font,15,32);
 const side=D.layout.side,vertical=side==="left"||side==="right";const col=Math.max(9,...ls.map(m=>m.name.length+5))*size,cols=vertical?1:Math.min(ls.length,Math.max(1,Math.floor(r.w/col)));
 const h=(Math.ceil(ls.length/cols)*2.1+2.7)*size,w=vertical?col:Math.max(r.w,col);
 return {x:side==='left'?r.x-w-size*2:side==='right'?r.x+r.w+size*2:r.x,y:vertical?r.y:side==='top'?r.y-h-size*1.6:r.y+r.h+size*1.6,w,h,cols,size,ls}
}
function legendArt(){
 const b=legendBox();if(!b)return '';
 const {x,y,w,cols,size,ls}=b;
 let g='<g transform="translate('+x+' '+y+')" font-size="'+size+'" fill="'+D.style.color+'"><path d="M0 0H'+w+'" stroke="#acbbce" stroke-width="1.5"/><text y="'+size*1.55+'" font-weight="bold">线路图例</text>';
 ls.forEach((l,i)=>{
 const xx=i%cols*w/cols,yy=(3.2+2.1*Math.floor(i/cols))*size;
 g+='<g transform="translate('+xx+' '+yy+')"><rect y="'+(-size*.82)+'" width="'+size*2.5+'" height="'+size*1.58+'" fill="'+l.color+'" rx="'+size*.32+'"/><text x="'+size*1.25+'" y="'+size*.34+'" text-anchor="middle" font-size="'+size*Math.min(1,3.2/Math.max(1,l.code.length))+'" fill="white" font-weight="bold">'+esc(l.code)+'</text><text x="'+size*3+'" y="'+size*.34+'">'+esc(l.name)+'</text></g>'
 });
 return g+'</g>'
}
// Offset a complete station-to-station path perpendicular to each segment.
// Intersect adjacent offset segments so diagonal and straight tracks keep the same gap.
function offsetTrack(points,offset){
 const ns=points.slice(1).map((b,i)=>{const a=points[i],r=dist(a,b)||1;return {x:(a.y-b.y)/r,y:(b.x-a.x)/r}});
 return points.map((q,i)=>{
 const a=ns[i-1]||ns[0],b=ns[i]||ns.at(-1);
 const f=offset/Math.max(.5,1+a.x*b.x+a.y*b.y);
 return {x:round(q.x+(a.x+b.x)*f),y:round(q.y+(a.y+b.y)*f)}
 })
}
function parallelPaths(){
 const result=new Map();if(D.geo)return result;
 const edges=new Map();
 for(const m of D.lines){
 if(m.hidden)continue;
 const idx=m.p.map((v,i)=>v.s?i:-1).filter(i=>i>=0);
 if(idx.length<2)continue;
 if(m.closed)idx.push(idx[0]+m.p.length);
 for(let i=1;i<idx.length;i++){
 const from=idx[i-1],to=idx[i],a=m.p[from].s,b=m.p[to%m.p.length].s,key=[a,b].sort().join();
 if(!edges.has(key))edges.set(key,[]);
 const pts=[];for(let j=from;j<=to;j++)pts.push(pt(m.p[j%m.p.length]));
 edges.get(key).push({m,from,to,a,b,pts})
 }}
 for(const list of edges.values()){
 if(list.length<2)continue;
 const ref=list.reduce((a,b)=>a.pts.length<=b.pts.length?a:b),same=list;const gap=D.layout?.gap??1.5,scale=D.layout?.weight||1;
 let offset=-(same.reduce((s,e)=>s+e.m.width*scale,0)+(same.length-1)*gap)/2;
 for(const e of same){
 const z=offset+e.m.width*scale/2;offset+=e.m.width*scale+gap;
 if(!result.has(e.m.id))result.set(e.m.id,new Map());
 const sub=offsetTrack(ref.pts,z);
 result.get(e.m.id).set(e.from,{end:e.to,pts:e.a===ref.a?sub:sub.reverse()})
 }
 }
 return result
}
function railPath(l,parallel){
 const map=parallel.get(l.id);if(!map)return pathFor(l.p.map(pt),l.radius,l.closed);
 const n=l.p.length;
 let path='',part=[];
 const flush=()=>{if(part.length>1)path+=pathFor(part,l.radius,false);part=[]};
 let i=l.closed?l.p.findIndex(v=>v.s):0,last=i+n-(l.closed?0:1);
 while(i<=last){
 let key=i%n,v=pt(l.p[key]),e=map.get(key);part.push(v);
 if(e&&i<last){
 flush();path+=pathFor(e.pts,l.radius,false);i+=e.end-key;continue
 }
 i++
 }
 flush();return path
}

function tidy(){
 if(D.geo)return;
 if(!has())return show('请先绘制线路');
 const original=snapshot(),viewState={center,zoom,base,fitUnit,sel,tool,drawing,first,preview};
 const opt=optionsFor(D);const ruleKey=r=>[r.line,r.direction,...[r.start,r.end].sort()].join('|');opt.rules=Array.from(new Map(opt.rules.map(r=>[ruleKey(r),r])).values());
 // Existing artwork is the safest starting point for a new preview.
 opt.base='current';opt.axis='none';opt.density='normal';
 let done=false;
 sel=drawing=first=preview=null;tool='select';
 const radio=(k,title,items)=>'<fieldset><legend>'+title+'</legend><div class="choices">'+Object.entries(items).map(([v,s])=>'<label><input type="radio" name="'+k+'" value="'+v+'" '+(opt[k]===v?'checked':'')+'><span>'+s+'</span></label>').join('')+'</div></fieldset>';
 const select=(k,label)=>'<label class="field">'+label+'<select name="'+k+'"></select></label>';
 dialog('示意图排版','<div id="arrange">'+radio('base','排版方式',{current:'保持当前',auto:'自动整理',geo:'沿地理走向'})+'<p class="hint" id="mode48"></p>'+
 '<label class="lock48"><input type="checkbox" name="numbers" '+(D.style.numbers?'checked':'')+'>显示站名前编号</label>'+radio('density','站距与留白',{compact:'紧凑',normal:'标准',loose:'宽松'})+
 '<label class="lock48"><input type="checkbox" name="lock48">手动锁定区间</label><div id="strength48">'+radio('axis','拉直程度',{soft:'轻度拉直',strict:'完全拉直'})+'</div>'+
 '<div id="axisFields">'+pair(select('line','线路'),select('direction','方向'))+pair(select('start','起点'),select('end','终点'))+'<button type="button" id="pin" class="outline full">＋ 固定这段走向</button></div><label id="all48" class="lock48"><input id="bulk48" type="checkbox">启用全部已存区间</label><div id="rules"></div><hr>'+['sx','sy'].map((k,i)=>'<label>'+['水平站距','垂直站距'][i]+' <output id="o'+k+'"></output><input type="range" name="'+k+'" min="45" max="160" step="5" value="'+opt[k]+'"></label>').join('')+
 '<label class="row">示意图线宽<span class="space"></span><output id="weightVal"></output></label><input type="range" min=".3" max="2.5" step=".05" name="weight" value="'+opt.weight+'"><label class="row">共线净间距<span class="space"></span><output id="gapValue"></output></label><input type="range" min="0" max="9" step=".5" name="gap" value="'+opt.gap+'">'+
 '<label class="row">显示线路图例<span class="space"></span><input name="legend" type="checkbox" class="toggle" '+(opt.legend?'checked':'')+'></label>'+
 pair(select('side','图例位置'),select('stream','主要河流'))+'<p id="layoutHint" class="hint"></p></div>'+foot('应用排版'));
 modal.classList.add('layoutModal');
 $('#toast').hidden=true;const panel=$('#arrange'),input=k=>panel.querySelector('[name="'+k+'"]');
 function list(k,items){input(k).replaceChildren(...items.map(([id,text])=>new Option(text,id)));input(k).value=opt[k]}
 list('line',D.lines.filter(m=>m.p.some(v=>v.s)).map(m=>[m.id,m.name]));
 list('direction',[['auto','自动判断'],['vertical','南北 · 垂直'],['horizontal','东西 · 水平']]);
 function stations(reset){
  const items=L(opt.line)?.p.filter(v=>v.s).map(v=>[v.s,S(v.s).name])||[];
  if(reset){opt.start=items[0]?.[0];opt.end=items.at(-1)?.[0]}
  list('start',items);list('end',items)
 }
 stations(false);
 list('side',[['bottom','下栏'],['top','上栏'],['left','左栏'],['right','右栏']]);
 list('stream',[['off','关闭'],['li','漓江'],['generic','示意水系']]);
 $('#pin').onclick=()=>{opt.rules=opt.rules.filter(r=>ruleKey(r)!==ruleKey(opt));opt.rules.unshift({line:opt.line,start:opt.start,end:opt.end,direction:opt.direction});opt.axis='none';input('lock48').checked=false;update()};
 
 function update(){const bulk=$('#bulk48');$('#all48').hidden=!opt.rules.length;bulk.checked=opt.rules.every(r=>r.enabled!==false);bulk.indeterminate=!bulk.checked&&opt.rules.some(r=>r.enabled!==false);bulk.onchange=()=>{for(const r of opt.rules)r.enabled=bulk.checked;update()};
  $('#mode48').textContent={current:'保留现有站位，可单独修改图例和样式。',auto:'按站序均衡间距，压缩过长区间，保留线路主方向。',geo:'优先贴合原始方位，允许站距有所变化。'}[opt.base];
  $('#strength48').hidden=$('#axisFields').hidden=opt.axis==='none';
  $('#pin').hidden=opt.axis!=='strict';
  $('#weightVal').textContent=Math.round(opt.weight*100)+'%';$('#gapValue').textContent=opt.gap+' px';
  const invalid=opt.axis!=='none'&&(!opt.start||!opt.end||opt.start===opt.end);
  $('#pin').disabled=invalid||opt.axis!=='strict';
 $('#rules').replaceChildren(...opt.rules.map((r,i)=>{
  const row=document.createElement('div'),label=document.createElement('label'),check=document.createElement('input'),remove=document.createElement('button');
  row.className='rule48';label.className='lock48';check.type='checkbox';check.checked=r.enabled!==false;
  check.onchange=()=>{r.enabled=check.checked;update()};
  label.append(check,(r.direction==='vertical'?'竖':r.direction==='horizontal'?'横':'自动')+' · '+S(r.start).name+' — '+S(r.end).name);
  remove.textContent='×';remove.title='删除区间';remove.onclick=()=>{opt.rules.splice(i,1);update()};row.append(label,remove);return row
 }));
 for(const k of ['sx','sy'])$('#o'+k).textContent=opt[k]+'%';
 $('#accept').disabled=invalid;
  $('#layoutHint').textContent=invalid?'请选择同一线路上的两个不同车站。':opt.axis==='none'?'实时预览 · 取消可恢复原排版。':'仅拉直选中区间，环线按站序处理。';
  if(invalid)return;
  D=clone(original.D);D.style.numbers=input('numbers').checked;D.layout={...opt,rules:opt.axis==='strict'?[...opt.rules.filter(r=>ruleKey(r)!==ruleKey(opt)),{line:opt.line,start:opt.start,end:opt.end,direction:opt.direction}]:opt.rules};
  if(opt.base!=='current'||opt.axis!=='none'||opt.density!=='normal'&&opt.rules.length||JSON.stringify(opt.rules)!==JSON.stringify(original.D.layout?.rules||[])||opt.sx!==(original.D.layout?.sx||100)||opt.sy!==(original.D.layout?.sy||100))arrangeNetwork({...opt,previous:{x:original.D.layout?.sx,y:original.D.layout?.sy}});
  else if(opt.density!=='normal'){
   const ratio=opt.density==='compact'?.78:1.24;
   for(const p of new Set(allPoints())){p.x=round(p.x*ratio);p.y=round(p.y*ratio)}
  }
  renderArt();fit()
 }
 panel.oninput=e=>{
 const b=e.target,k=b.name;
 if(!k)return;
 if(k==='numbers'){update();return}if(k==='lock48'){opt.axis=b.checked?'strict':'none';panel.querySelector('[value=strict]').checked=b.checked;update();return}
 opt[k]=b.type==='checkbox'?b.checked:['gap','sx','sy','weight'].includes(k)?Number(b.value):b.value;
 if(k==='line')stations(true);
 update()
 };
 $('#accept').onclick=()=>{done=true;modal.close();tab='layers';commit(original)};
 modal.addEventListener('close',()=>{
 modal.classList.remove('layoutModal');
 if(done)return;
 D=original.D;({center,zoom,base,fitUnit,sel,tool,drawing,first,preview}=viewState);render()
 },{once:true});
 update()
}

// Refit only unpinned intermediate stations after junctions move.
function refitRuns(opt,selected=null){
 const bends=new Map(),pins=new Set(),all=Object.values(D.stations);
 for(const r of [...(opt.rules||[]).filter(r=>r.enabled!==false),...(opt.axis==='strict'?[opt]:[])]){
  const ids=L(r.line)?.p.filter(p=>p.s).map(p=>p.s)||[],a=ids.indexOf(r.start),b=ids.indexOf(r.end);
  if(a>=0&&b>=0)ids.slice(Math.min(a,b),Math.max(a,b)+1).forEach(id=>pins.add(id))
 }
 for(const line of D.lines){
  if(line.locked)continue;
  let st=line.p.filter(p=>p.s);
  if(selected&&!st.some(p=>p.s===selected))continue;
  const anchor=v=>isX(v.s)||pins.has(v.s);
  if(line.closed){
   const first=st.findIndex(anchor);if(first<0)continue;
   st=st.slice(first).concat(st.slice(0,first),st[first])
  }
  let start=0;
  for(let end=1;end<st.length;end++){
   if(end<st.length-1&&!anchor(st[end]))continue;
   const part=st.slice(start,end+1);start=end;
   if(part.length<3||selected&&!part.slice(1,-1).some(v=>v.s===selected))continue;
   const pts=part.map(pt),a=pts[0],b=pts.at(-1),dx=b.x-a.x,dy=b.y-a.y,n=pts.length-1;
   if(dist(a,b)<1)continue;
   const moving=pts.slice(1,-1),extra=all.filter(p=>!pts.includes(p));
   let bad=false;
   for(let i=1;i<=n;i++){
    const u=pts[i-1],v=pts[i],x=v.x-u.x,y=v.y-u.y;
    if(x*dx+y*dy<=0||x*dx<-.02*dx*dx||y*dy<-.02*dy*dy||dist(u,v)<.43*dist(a,b)/n)bad=true
   }
   if(!bad&&!selected)continue;
   // Reject actual geographic loops unless the user explicitly requests straightening.
   const geo=pts.map(q=>q.alt);if(!selected&&geo.every(Boolean)){
    let len=0;for(let i=1;i<=n;i++)len+=dist(geo[i-1],geo[i]);
    if(len>dist(geo[0],geo[n])*1.8)continue
   }
   const X=Math.abs(dx),Y=Math.abs(dy),m=Math.min(X,Y),sx=Math.sign(dx),sy=Math.sign(dy);
   const paths=[[a,...route(a,b,!angles),b],[a,...route(b,a,!angles),b]];
   if(m>0&&X!==Y)paths.push([a,{x:a.x+sx*m/2,y:a.y+sy*m/2},{x:b.x-sx*m/2,y:b.y-sy*m/2},b]);
   let best,score=Infinity;
   for(const path of paths){
    const cum=[0];for(let j=1;j<path.length;j++)cum.push(cum.at(-1)+dist(path[j],path[j-1]));
    const step=cum.at(-1)/n,coords=[a],corners=[];let penalty=path.length*3;
    for(let i=1;i<=n;i++){
     let s=step*i,j=1;while(j<path.length-1&&cum[j]<s)j++;
     const u=path[j-1],v=path[j],t=(s-cum[j-1])/(cum[j]-cum[j-1]||1);
     const q=i===n?b:{x:round(u.x+t*(v.x-u.x)),y:round(u.y+t*(v.y-u.y))};
     coords.push(q);corners.push(path.slice(1,-1).filter((c,k)=>cum[k+1]>s-step+.1&&cum[k+1]<s-.1));
     penalty+=dist(q,pts[i])*.05;
     for(const p of extra)penalty+=Math.max(0,48-dist(p,q))*3;
    }
    for(let j=1;j<path.length;j++)for(const p of extra)penalty+=Math.max(0,23-dist(project(p,path[j-1],path[j]),p))*5;
    if(penalty<score){score=penalty;best={coords,corners}}
   }
   moving.forEach((p,i)=>Object.assign(p,best.coords[i+1]));
   for(let i=0;i<n;i++)bends.set(part[i].s+'|'+part[i+1].s,best.corners[i]);
  }
 }
 return bends
}
function repairHere(){
 if(D.geo||sel?.kind!=='stop')return;
 const old=snapshot(),id=sel.id,bends=refitRuns(D.layout||{},id);
 if(!bends.size)return show('请选择两座换乘站之间未固定的普通站');
 for(const l of linesAt(id)){
  if(!l.other){l.other=l.p.map(v=>v.s?{s:v.s}:{x:v.alt?.x??v.x,y:v.alt?.y??v.y});l.otherRadius=l.radius}
  const out=[];let skip=false;
  if(l.closed&&l.p.length){const j=l.p.findIndex(v=>v.s);const end=l.p.filter(p=>p.s).at(-1);skip=bends.has(end.s+'|'+l.p[j].s)}
  for(let i=0;i<l.p.length;i++){
   const v=l.p[i];if(!v.s){if(!skip)out.push(v);continue}
   out.push(v);const next=l.p.slice(i+1).find(q=>q.s)||(l.closed?l.p[0]:null);
   const add=bends.get(v.s+'|'+next?.s);skip=!!add;if(add)out.push(...add)
  }
  l.p=out
 }
 const moved=new Set([...bends.keys()].flatMap(k=>k.split('|')).filter(k=>!isX(k)));
 const fs=D.style.font,boxes=[],rails=[];
 for(const l of D.lines)for(let i=1;i<l.p.length;i++)rails.push([pt(l.p[i-1]),pt(l.p[i])]);
 for(const k of Object.keys(D.stations).sort((a,b)=>Number(moved.has(a))-Number(moved.has(b)))){
 const p=S(k),w=fs*(p.name.length+(D.style.numbers?1.6:0))*.51;
 let best,low=Infinity;
 for(const [dx,dy,anchor] of moved.has(k)?['l','r','tl','tr','bl','br','t','b'].map(d=>dirs[d]):[[p.dx,p.dy,p.anchor]]){
 const x=p.x+dx+(anchor==='start'?w:anchor==='end'?-w:0),y=p.y+dy;
 let cost=boxes.filter(b=>Math.abs(b.x-x)<w+b.w+4&&Math.abs(b.y-y)<fs*1.32).length*500;
 for(const [a,b] of rails)for(let i=-1;i<=1;i+=.25){let z={x:x+i*w,y};if(dist(z,project(z,a,b))<fs*.7)cost++}
 if(cost<low){best={x,y,w,dx,dy,anchor};low=cost}
 }
 boxes.push(best);if(moved.has(k))Object.assign(p,{dx:best.dx,dy:best.dy,anchor:best.anchor})
 }
 commit(old);show('已按站序拉顺当前区间，可撤销')
}

// Preserve geographic bearings after compaction. A shared station has one position.
function preserveBearings(N,edges,tracks,opt,bends){
 const pinned=new Set();
 for(const r of [...opt.rules,...(opt.axis==='strict'?[opt]:[])]){
  const ids=L(r.line)?.p.filter(v=>v.s).map(v=>v.s)||[],a=ids.indexOf(r.start),b=ids.indexOf(r.end);
  if(a>=0&&b>=0)ids.slice(Math.min(a,b),Math.max(a,b)+1).forEach(id=>pinned.add(S(id)))
 }
 const old=new Map(N.map(({p})=>[p,{x:p.x,y:p.y}]));
 const constraints=[];
 function add(a,b,count){
  const dx=b.gx-a.gx,dy=b.gy-a.gy;
  if(!dx&&!dy)return;
  const vertical=Math.abs(dy)>=Math.abs(dx),u=vertical?'y':'x',v=vertical?'x':'y';
  const major=vertical?dy:dx,minor=vertical?dx:dy;
  const ratio=Math.abs(minor/major);
  if(count>1&&ratio>.65)return;
  constraints.push({a:a.p,b:b.p,u,v,sign:Math.sign(major),side:Math.sign(minor),ratio,count})
 }
 for(const t of tracks)for(let i=0;i<t.length;i++){
  for(let j=i+2;j<t.length;){
   add(t[i],t[j],j-i);if(j===t.length-1)break;j=Math.min(t.length-1,i+2*(j-i))
  }
 }
 for(const [a,b] of edges)add(a,b,1);
 function move(a,b,k,amount){
  const A=pinned.has(a),B=pinned.has(b);
  if(!A)a[k]-=amount*(B?1:.5);
  if(!B)b[k]+=amount*(A?1:.5)
 }
 const balanced=opt.base==='auto';
 const scale=(opt.density==='compact'?.82:opt.density==='loose'?1.22:1);
 const minGap=43*scale*Math.min(1,opt.sx/100,opt.sy/100);
 for(let pass=0;pass<180;pass++){
  if(pass<178)for(let i=0;i<N.length;i++)for(let j=0;j<i;j++){
   const a=N[i].p,b=N[j].p,x=b.x-a.x,y=b.y-a.y;
   if(Math.abs(x)>minGap||Math.abs(y)>minGap)continue;
   const d=Math.hypot(x,y);
   if(d<minGap){const f=(minGap-d)/(d||1);move(a,b,'x',d?x*f:minGap);move(a,b,'y',y*f)}
  }
  for(const {a,b,u,v,sign,side,ratio,count} of constraints){
   const main=(b[u]-a[u])*sign,cross=b[v]-a[v],k=count===1,step=scale*(u==='y'?opt.sy*(balanced?.62:.68):opt.sx*(balanced?.76:.83));
   const lower=k?step*.73:step*Math.sqrt(count)*.64;
   let along=Math.max(lower,main);
   if(k&&pass<62)along+=(step-along)*(balanced?.24:.09);
   if(k&&pass<162){const max=step*(balanced?1.46:2.05);if(along>max)along+=(max-along)*.55}
   let lateral=clamp(cross,side<0?-along:0,side>0?along:0);
   if(pass>=62){
    if(k){
     const over=Math.max(0,Math.abs(cross)-along);
     along+=over*.5;
     lateral=clamp(cross,side<0?-along:0,side>0?along:0);
     if(ratio<.28&&Math.abs(cross)<10)lateral=0;
    }else continue
   }else if(ratio<.414)lateral*=k?.15:.55;
   else if(k&&ratio>.68)lateral=side*along;
   else if(k)lateral=Math.abs(lateral)<along*.5?0:side*along;
   const f=pass>=62?1:k?.86:.24;
   move(a,b,u,(along-main)*sign*f);move(a,b,v,(lateral-cross)*f)
  }
 }
 for(const {p} of N){p.x=round(p.x);p.y=round(p.y)}
 for(const key of bends.keys())if(key.split('|').some(id=>dist(S(id),old.get(S(id)))>.001))bends.delete(key)
}

