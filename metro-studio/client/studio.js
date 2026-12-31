'use strict';
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
function icon(name,size=18,cl=''){
 let custom={
  tracks:'<circle cx="5" cy="18" r="2.6"/><path d="M7.6 18h2.8c1.8 0 2.6-.9 2.6-2.6V8.6C13 7 14 6 15.5 6h1"/><circle cx="19" cy="6" r="2.6"/>',
  join:'<rect x="1.9" y="6.3" width="20.2" height="11.4" rx="5.7" transform="rotate(-42 12 12)"/><circle cx="8.7" cy="15" r="1.4"/><circle cx="15.3" cy="9" r="1.4"/>',
  angle:'<path d="M21 20H3L18 5M13 20a10 10 0 0 0-3-7"/>',
  rail:'<rect x="5" y="3" width="14" height="15" rx="4"/><path d="M5 11h14M9 7h6M9 18l-3 3m9-3 3 3M9 14h.1m5.9 0h.1"/>'
 };
 const parts=custom[name]||(glyphs[name]||[]).map(([t,o])=>'<'+t+' '+Object.entries(o).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('');
 return '<svg class="'+cl+'" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+parts+'</svg>'
}
$$('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i));
const art=$('#art'),paper=$('#paper'),over=$('#over'),view=$('#view'),pane=$('#pane'),modal=$('#modal');
const toolList=[['select','MousePointer2','选择','V'],['line','tracks','线路','L'],['station','CircleDot','车站','S'],['transfer','join','换乘','T'],['text','Type','文字','A'],['hand','Hand','平移','H']];
$('#tools').innerHTML=toolList.map(([k,i,n,s],j)=>(j===5?'<i class="sep"></i>':'')+'<button data-tool="'+k+'" title="'+n+' ('+s+')">'+icon(i,19,j===0?'cursor':'')+n+'</button>').join('');
$('#tools').insertAdjacentHTML('beforeend','<button id="topStyle" data-a="themes46" title="示意图风格与地图样式">'+icon('Palette',19)+'风格</button>');
const clone=v=>structuredClone(v);
let D=sample(),active=D.lines[0].id,tab='layers',tool='select',sel=null;
let center={x:540,y:325},zoom=1,base=1,fitUnit=true,W=0,H=0,grid=true,snap=true,angles=true;
let atStart=false;let drag=null,preview=null,drawing=null,first=null,space=false,undo=[],redo=[],changed=0,db=null,notice,editing=false;
const L=id=>D.lines.find(l=>l.id===(id||active)),S=id=>D.stations[id],T=id=>D.texts.find(t=>t.id===id);
const pt=p=>p.s?S(p.s):p;
const linesAt=id=>D.lines.filter(l=>l.p.some(p=>p.s===id));
const locked=id=>linesAt(id).some(l=>l.locked);
const isX=id=>linesAt(id).length>1||D.links.some(k=>k.a===id||k.b===id);
const has=()=>D.lines.some(l=>l.p.length)||D.texts.length||D.photo;
const visible=k=>!D.layers[k].hidden;
const unit=()=>base*zoom;
const point=(x,y)=>({x:(x-W/2)/unit()+center.x,y:(y-H/2)/unit()+center.y});
const screen=p=>({x:(p.x-center.x)*unit()+W/2,y:(p.y-center.y)*unit()+H/2});
const local=e=>{const r=paper.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}};
const pos=e=>{let q=local(e);return point(q.x,q.y)};
const show=(msg,time=2400)=>{clearTimeout(notice);$('#toast').textContent=msg;$('#toast').hidden=false;notice=setTimeout(()=>$('#toast').hidden=true,time)};
const btn=(a,n,i='',cl='',extra='')=>'<button type="button" class="'+cl+'" data-a="'+a+'" '+extra+'>'+(i?icon(i,16):'')+n+'</button>';
const ib=(a,i,title,extra='',cl='')=>btn(a,'',i,'ico '+cl,'aria-label="'+title+'" title="'+title+'" '+extra);
const chip=l=>'<span class="chip" style="background:'+l.color+'">'+esc(l.code||'·')+'</span>';
const data=(k,id,i='')=>'data-k="'+k+'" data-id="'+id+'" data-idx="'+i+'"';
function saved(ok,msg){$('#saved').innerHTML=icon(ok?'CloudCheck':'Clock3',17)+esc(msg)}
function persist(sync=false){if(sync)planCloud();
 changed++;const rev=changed;saved(false,'保存中');
 if(!db){saved(false,'请导出备份');return}
 try{const t=db.transaction('draft','readwrite');t.objectStore('draft').put({D,active,currentCloud,cloudDirty,cloudDue},'recent');t.oncomplete=()=>{if(rev===changed)saved(true,cloudDirty?'本机已存 · 待同步':currentCloud&&authToken?'本机与云端已存':'已保存到本机')};t.onabort=()=>saved(false,'请导出备份')}
 catch{saved(false,'请导出备份')}
}
function restore(){
 let r;try{r=indexedDB.open('guihui-v1',1)}catch{saved(false,'请导出备份');!direct46()&&home46(true);return}
 r.onupgradeneeded=()=>r.result.createObjectStore('draft');
 r.onerror=()=>{saved(false,'请导出备份');if(!changed&&!modal.open)!direct46()&&home46(true)};
 r.onsuccess=()=>{db=r.result;const q=db.transaction('draft').objectStore('draft').get('recent');
 q.onsuccess=()=>{if(changed){persist();return}
 if(!q.result){if(!modal.open)!direct46()&&home46(true);return}try{if(q.result){D=loadDoc(q.result.D);currentCloud=q.result.currentCloud||null;cloudContext.link=currentCloud;if(q.result.cloudDirty)planCloud(q.result.cloudDue||undefined);active=L(q.result.active)?.id||D.lines[0]?.id;fit();render();if(!direct46()&&!modal.open)home46(false)}saved(true,'已保存到本机')}catch{saved(false,'请导出备份')}}}
}
const snapshot=()=>({D:clone(D),active,currentCloud,cloudContext});
function commit(old){
 if(old.cloudContext===cloudContext&&JSON.stringify([old.D.timeline,old.D.hold52])!==JSON.stringify([D.timeline,D.hold52]))write66(undefined,true);
 syncTracks(old.D);syncPairs();
 undo.push(old);if(undo.length>80)undo.shift();redo=[];persist(true);render()
}
function change(fn){const old=snapshot();fn();commit(old)}
function history(back){
 $('#sizePanel').hidden=true;
 let a=back?undo:redo,b=back?redo:undo;if(!a.length)return;
 const state=a.pop();b.push(snapshot());const different=state.D.title!==D.title;
 const was66=JSON.stringify(historyData66());D=state.D;active=state.active;clearTimeout(autoTimer);cloudContext=state.cloudContext||{};currentCloud=cloudContext.link||null;if(was66!==JSON.stringify(historyData66())&&b.at(-1).cloudContext===cloudContext)write66(null,true);sel=null;first=null;preview=null;drag=null;
 if(!L(drawing)||!L(drawing).p.length)drawing=null;
 if(different||!!D.geo!==!!b.at(-1).D.geo||JSON.stringify(D.map)!==JSON.stringify(b.at(-1).D.map)){tab='layers';tool='select';drawing=null;fit()}
 persist(true);render()
}
function switchDoc(next){const prior=snapshot();clearTimeout(autoTimer);cloudDirty=false;cloudContext={};
 currentCloud=null;
 boxing=false;
 change(()=>{D=next;active=D.lines[0]?.id;sel=null;drawing=null;first=null;preview=null;tool=has()?'select':'line';tab='layers';fit();closePanel()});undo[undo.length-1]=prior;clearTimeout(autoTimer);cloudDirty=false;persist()
}
function mapBounds(withLabels=true,skipLegend=false){
 let a=Infinity,b=Infinity,c=-Infinity,e=-Infinity;
 function add(x,y,w=0,h=0){a=Math.min(a,x-w);b=Math.min(b,y-h);c=Math.max(c,x+w);e=Math.max(e,y+h)}
 const seen=new Set();
 for(let l of D.lines){
  if(l.hidden)continue;
  l.p.forEach((p,i)=>{
    const q=pt(p);add(q.x,q.y,Math.max(10,l.width),Math.max(10,l.width));
    if(withLabels&&p.s&&!seen.has(p.s)&&visible('labels')){
      seen.add(p.s);const size=D.style.font;const len=Math.max(q.name.length*size+(hub410(q)?size+3:0),D.style.english?(q.en||(D.style.profile==="国际双语"?english7(q.name):"")).length*size*.5:0)+(D.style.numbers?size*2:0);
      const w=len/2;const angle=q.angle*Math.PI/180,off=q.anchor==='middle'?0:q.anchor==='start'?w:-w;
      add(q.x+q.dx+off*Math.cos(angle),q.y+q.dy+off*Math.sin(angle),Math.abs(w*Math.cos(angle))+size*.8,Math.abs(w*Math.sin(angle))+size*(q.en?1.55:.8))
    }
  });
  if(withLabels&&visible('badges'))for(let v of badgePlaces(l))add(v.x,v.y,Math.max(15,l.code.length*6+5),15)
 }
 if(visible('texts'))for(let t of D.texts){const w=t.size*t.text.length/2,r=t.angle*Math.PI/180;add(t.x,t.y,Math.abs(w*Math.cos(r))+t.size,Math.abs(w*Math.sin(r))+t.size)}
 if(D.photo&&visible('image')){let p=D.photo;add(p.x+p.w/2,p.y+p.h/2,p.w/2,p.h/2)}
 if(withLabels&&!skipLegend){const bb=legendBox();if(bb){add(bb.x,bb.y);add(bb.x+bb.w,bb.y+bb.h)}}if(!isFinite(a))return {x:20,y:20,w:1040,h:610};
 return {x:a,y:b,w:Math.max(c-a,1),h:Math.max(e-b,1)}
}
function fit(){
 if(D.geo)return geoFit();
 let r=mapBounds(),pad=W<600?18:Math.max(28,W*.048);
 base=Math.max(.001,Math.min((W-2*pad)/Math.max(r.w,490),Math.max(H-(W<600?150:146),100)/Math.max(r.h,300),2.25));
 center={x:r.x+r.w/2,y:r.y+r.h/2-8/base};zoom=1;fitUnit=true;camera()
}
let lastUnit=0;function camera(){
 const u=unit();let tr='translate('+W/2+' '+H/2+') scale('+u+') translate('+(-center.x)+' '+(-center.y)+')';
 art.setAttribute('transform',tr);over.setAttribute('transform',tr);
 let step=D.style.grid*u;while(step<11)step*=2;
 view.style.backgroundColor=D.style.bg;
 view.style.backgroundImage=grid?'radial-gradient(circle,#97a9c14d '+(step>30?'1.1':'.9')+'px,transparent 1.25px)':'none';
 view.style.backgroundSize=step+'px '+step+'px';
 const p=screen({x:0,y:0});view.style.backgroundPosition=(p.x-step/2)+'px '+(p.y-step/2)+'px';
 if(D.geo&&lastUnit!==u)art.innerHTML=artwork();lastUnit=u;ruler();tiles();$('#percent').textContent=(zoom<.01?(zoom*100).toFixed(2):Math.round(zoom*100))+'%';overlay()
}
function scaleTo(v,anchor={x:W/2,y:H/2}){
 const q=point(anchor.x,anchor.y);zoom=clamp(v,minZoom410(),maxZoom());fitUnit=false;
 center={x:q.x-(anchor.x-W/2)/unit(),y:q.y-(anchor.y-H/2)/unit()};camera()
}
function rawBadge52(l){
 if(l.p.length<2||!l.code)return [];
 if(l.closed){
   let j=0;for(let t=1;t<l.p.length;t++){const a=pt(l.p[t]),b=pt(l.p[(t+1)%l.p.length]);if(a.y===b.y&&Math.abs(a.x-b.x)>95){j=t;break}}const p=pt(l.p[j]),q=pt(l.p[(j+1)%l.p.length]);
   return [{x:(p.x+q.x)/2,y:(p.y+q.y)/2}]
 }
 return [l.p,[...l.p].reverse()].map(arr=>{
  const a=pt(arr[0]),b=arr.map(pt).find(q=>dist(q,a)>1)||a,f=(34+Math.max(0,l.code.length-2)*4)*sizes().label/(dist(a,b)||1);
  return {x:round(a.x+(a.x-b.x)*f),y:round(a.y+(a.y-b.y)*f)}
 })
}
const river=`<g fill="none" stroke="#cde9fc" stroke-linejoin="round">
<path d="M-380 -10 C-100 -60 18 150 110 167 S235 146 297 216 S352 319 431 314 S603 314 690 382 S825 513 926 461 S1040 344 1173 398 S1410 585 1580 544" stroke-width="27"/>
<path d="M164 169 C262 167 192 320 382 315 M833 478 C921 482 944 536 983 613 S1080 770 1270 821" stroke-width="13"/>
</g>
<g fill="#67a9d4" font-size="14" letter-spacing="8" font-weight="500"><text transform="translate(53 149) rotate(26)">云江</text><text transform="translate(966 441) rotate(-34)">云江</text></g>`;
function artwork(out=false){
 const smart=D.geo&&D.smart!==false,extent=smart?coverage():1,far=extent<.4;
 const dim=sizes();if(far)dim.line*=Math.max(.18,extent/.4);
 const sty=D.geo?{...D.style,font:16,station:5.5}:D.style;let back='',strokes='',hits='',symbols='',labels='',badges='',texts='',walk='';
 const attr=(...args)=>out?'':data(...args);
 if(visible('image')&&D.photo){let p=D.photo;back+='<image x="'+p.x+'" y="'+p.y+'" width="'+p.w+'" height="'+p.h+'" opacity="'+p.opacity/100+'" href="'+p.src+'" '+(D.layers.image.locked?'':attr('image','image'))+' />'}
 if(D.layout?.stream&&D.layout.stream!=='off')back+=streamArt();else if(!D.geo&&D.water&&visible('water'))back+=river;
 const ends53=new Set();if(smart)for(const line of D.lines){if(line.closed||line.hidden)continue;const seq=line.p.filter(q=>q.s);if(seq.length){ends53.add(seq[0].s);ends53.add(seq.at(-1).s)}}
 const seen=new Map(),parallel=parallelPaths(),moved52=[];
 for(let l of [...D.lines].reverse()){
   if(l.hidden||!l.p.length)continue;
   const ps=l.p.map(pt);l={...l,width:l.width*dim.line};
   let dash=l.phase==='retired'?'opacity=".4" stroke-dasharray="'+l.width+' '+l.width+'"':l.phase==='plan'?'opacity=".7" stroke-dasharray="'+l.width*.4+' '+l.width*1.8+'"':l.phase==='build'?'stroke-dasharray="'+l.width*3+' '+l.width*1.6+'"':l.dash==='dashed'?'stroke-dasharray="'+l.width*2+' '+l.width*1.7+'"':'';
   strokes+='<path d="'+railPath(l,parallel)+'" fill="none" stroke="'+l.color+'" stroke-linejoin="round" stroke-linecap="round" stroke-width="'+l.width+'" '+dash+'/>';
   for(let i=0;i<ps.length;i++){
    const a=ps[i],b=ps[(i+1)%ps.length];
    if(l.p[i].s)seen.set(l.p[i].s,l);
    if(!out&&(i<ps.length-1||l.closed))hits+='<path d="M'+a.x+' '+a.y+'L'+b.x+' '+b.y+'" fill="none" stroke="transparent" stroke-width="'+Math.max(D.geo?16/unit():19,l.width+(D.geo?8/unit():9))+'" '+attr('seg',l.id,i)+'/>';
   }
   if(!far&&visible('badges'))for(let q of badgePlaces(l,moved52)){
    const w=Math.max(30,l.code.length*11+12);
    badges+='<g transform="translate('+q.x+' '+q.y+') scale('+dim.label+')" '+(D.layers.badges.locked?'':attr('line',l.id))+'><rect x="'+(-w/2)+'" y="-13" width="'+w+'" height="26" rx="6" fill="'+l.color+'"/><text x="0" y="6" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" font-size="17" fill="white">'+esc(l.code)+'</text></g>'
   }
 }
 for(let [i,k] of D.links.entries()){
   if(!seen.has(k.a)||!seen.has(k.b))continue;
   let a=S(k.a),b=S(k.b),v='M'+a.x+' '+a.y+'L'+b.x+' '+b.y;
   walk+='<g '+attr('walk',i)+'><path d="'+v+'" stroke="#202b3b" stroke-width="'+10*dim.dot+'"/><path d="'+v+'" stroke="white" stroke-width="'+5*dim.dot+'"/></g>'
 }
 for(let [id,l] of seen){
   const p=S(id),isTransfer=isX(id),theme=p.transfer==='auto'?sty.transfer:p.transfer;
   const r=sty.station+(D.geo?0:Math.max(0,(l.width-9)*.35)),R=Math.max(9.4,r+4);
   let shape='<circle r="'+r+'" stroke="'+l.color+'" stroke-width="3" fill="white"/>';
   if(isTransfer){
    const dark='#182333';
    shape=theme==='pill'?'<rect x="'+(-R*1.45)+'" y="'+(-R*.9)+'" rx="'+R*.9+'" width="'+R*2.9+'" height="'+R*1.8+'" fill="white" stroke="'+dark+'" stroke-width="3"/><circle cx="-4" r="2" fill="'+dark+'"/><circle cx="4" r="2" fill="'+dark+'"/>':'<circle r="'+R+'" fill="white" stroke="'+dark+'" stroke-width="3"/>'+(theme==='ring'?'<circle r="'+R*.48+'" fill="white" stroke="'+dark+'" stroke-width="2"/>':'')
   }
   const profile=!D.geo&&sty.profile,custom=isTransfer&&p.transfer&&p.transfer!=='auto';
   if(profile&&!custom&&!far)shape=cityMark(profile,isTransfer,r,cityRows(id,l,isTransfer),sty.numbers&&visible('labels')&&(!D.only||isTransfer));
   if(!far)symbols+='<g transform="translate('+p.x+' '+p.y+') scale('+dim.dot+')" '+attr('stop',id)+'>'+shape+(out?'':'<circle r="'+Math.max(D.geo?10/unit()/dim.dot:11,R)+'" fill="transparent"/>')+'</g>';
   const tier53=smart?(keyStation(p)?0:isTransfer?1:ends53.has(id)?2:3):3;
   if(!far&&visible('labels')&&(!D.only||isTransfer)&&(!D.geo||!D.major53||tier53<3)){
    let num=p.num||String(l.p.filter(v=>v.s).findIndex(v=>v.s===id)+1).padStart(2,'0');
    const en=sty.english&&(p.en||(!D.geo&&sty.profile==="国际双语"?english7(p.name):"")),fs=p.font||sty.font;
    const hub=hub410(p);let ico=hub?'<g transform="translate('+(p.anchor==='end'?-fs*(p.name.length+(sty.numbers?3.1:1.5)):p.anchor==='middle'?-fs*(p.name.length/2+(sty.numbers?2.1:1.45)):-fs*1.4)+' '+(-fs*.58)+')" color="'+sty.color+'">'+hubMark410(hub,fs)+'</g>':'';
    const txt=(x,y,size,weight,v,col=p.ink||sty.color)=>'<text text-anchor="'+p.anchor+'" font-weight="'+weight+'" x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+col+'" stroke="'+sty.bg+'" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke fill">'+v+'</text>';
    if((p.leader==='on'||!D.geo&&p.guide49)&&!smart)walk+=leader45(p.x,p.y,p.x+p.dx*dim.offset,p.y+p.dy*dim.offset);
    labels+='<g '+(p.leader==='on'?'data-leader="1" ':'')+(smart?'data-px="'+p.x+'" data-py="'+p.y+'" data-rank="'+tier53+'" ':'')+'transform="translate('+(p.x+p.dx*dim.offset)+' '+(p.y+p.dy*dim.offset)+') scale('+dim.label+') rotate('+p.angle+')" '+(D.layers.labels.locked?'':attr('label',id))+'>'+ico+txt(0,fs*.36,isTransfer?fs+.5:fs,isTransfer?700:500,(sty.numbers&&(custom||!['广州','东京'].includes(profile))?'<tspan font-size="'+fs*.78+'" fill="'+l.color+'" font-weight="700">'+esc(num)+' </tspan>':'')+esc(p.name))+(en?txt(0,fs*1.24,fs*.74,500,esc(en)):'')+'</g>'
   }
 }
 if(smart)labels=avoidGeoLabels(labels,dim);if(visible('texts'))for(let t of D.texts)texts+='<text '+(D.layers.texts.locked?'':attr('text',t.id))+' transform="translate('+t.x+' '+t.y+') rotate('+t.angle+')" text-anchor="middle" dominant-baseline="central" fill="'+t.color+'" font-size="'+t.size+'" font-weight="'+(t.bold?700:400)+'">'+esc(t.text)+'</text>';
 return '<g font-family="Segoe UI, PingFang SC, Microsoft YaHei UI, Microsoft YaHei, sans-serif">'+back+strokes+hits+walk+symbols+labels+texts+badges+legendArt()+'</g>'
}
function overlay(){
 let a='';const u=unit(),r=5/u,blue='#2463ed';
 function halo(p,radius=16){if(p)a+='<circle pointer-events="none" cx="'+p.x+'" cy="'+p.y+'" r="'+Math.max(radius*sizes().dot,12/u)+'" fill="#2664ff14" stroke="'+blue+'" stroke-width="'+1.8/u+'"/>'}
 const l=L();
 if(sel?.kind==='batch')sel.ids.forEach(id=>halo(S(id)));
 if(drag?.kind==='marquee'&&drag.to){let p=drag.p,b=drag.to;a+='<rect x="'+Math.min(p.x,b.x)+'" y="'+Math.min(p.y,b.y)+'" width="'+Math.abs(p.x-b.x)+'" height="'+Math.abs(p.y-b.y)+'" fill="#2463ed18" stroke="#2463ed" stroke-width="'+1/u+'"/>'}
 if(sel?.kind==='stop')halo(S(sel.id));
 if(first)halo(S(first));
 if(sel?.kind==='text'&&T(sel.id))halo(T(sel.id),T(sel.id).size);
 if(l&&!l.hidden&&!l.locked&&(sel?.kind==='line'||sel?.kind==='bend'||sel?.kind==='seg'||drawing)){
   if(sel?.kind==='seg'){
    const p=pt(l.p[sel.i]),q=pt(l.p[(sel.i+1)%l.p.length]);
    a+='<path pointer-events="none" d="M'+p.x+' '+p.y+'L'+q.x+' '+q.y+'" stroke="'+blue+'" opacity=".2" stroke-width="'+(l.width+10/u)+'" stroke-linecap="round"/>'
   }
   l.p.forEach((p,i)=>{if(!p.s)a+='<rect '+data('bend',l.id,i)+' x="'+(p.x-r)+'" y="'+(p.y-r)+'" width="'+r*2+'" height="'+r*2+'" rx="'+1.8/u+'" stroke="'+blue+'" stroke-width="'+1.8/u+'" fill="'+(sel?.kind==='bend'&&sel.i===i?blue:'white')+'"/>'});
   if(drawing&&l.p.length){
    const end=pt(l.p[atStart&&drawing?0:l.p.length-1]);halo(end);
    if(preview){let v=[end,...route(end,preview,preview.free),preview];a+='<path pointer-events="none" d="'+pathFor(v,l.radius,false)+'" stroke="'+l.color+'" stroke-dasharray="'+10/u+' '+7/u+'" stroke-width="'+(l.width*sizes().line)+'" opacity=".65" fill="none"/>';halo(preview,8)}
   }
 }
 if(drag?.guides)for(let d of drag.guides)a+='<path pointer-events="none" d="'+d+'" stroke="'+blue+'" stroke-width="'+1/u+'" stroke-dasharray="'+4/u+' '+4/u+'"/>';
 over.innerHTML=a
}
function renderArt(){syncPairs();art.innerHTML=artwork();camera()}
function historyButtons(){
 $('[data-a=undo]').disabled=!undo.length;$('[data-a=redo]').disabled=!redo.length;
}
function chrome(){
 geoUI();
 $('#name').textContent=D.title;document.title=D.title+' · 轨绘';
 historyButtons();
 $$('[data-tool]').forEach(el=>{el.classList.toggle('on',el.dataset.tool===tool);el.setAttribute('aria-pressed',el.dataset.tool===tool)});
 paper.setAttribute('class',space||tool==='hand'?'pan':tool!=='select'?'draw':'');
 $('#start').hidden=!!has();
 $('#start').innerHTML=tool==='line'?'<b>单击画布，落下第一站</b>继续点击布站，按住 Alt 添加转折点，按 Enter 完成':'<b>空白画布</b>选择「线路」开始绘制';
 const keys=Object.keys(D.stations);
 $('#stats').innerHTML=[['tracks',D.lines.length+' 条线路'],['CircleDot',keys.length+' 座车站'],['join',keys.filter(isX).length+' 座换乘站']].map(([ic,v])=>'<span>'+icon(ic,16)+v+'</span>').join('');
 let h='';
 if(tool==='line'&&L())h=chip(L())+'<span>'+(drawing?(atStart?'从起点续画 · 点击布站':'从末端续画 · 点击布站'):'点击画布开始绘制')+'</span>'+(drawing?btn('finish','完成','Check','primary'):btn('addLine','新线路','Plus','link'));
 if(tool==='station')h='<span>点击线路加站，或在空白处追加车站</span>'+btn('finish','完成','','primary');
 if(tool==='transfer')h='<span>'+(first?'选择另一座车站或另一条线路':'先选择一座车站')+'</span>'+btn('finish','取消');
 if(tool==='text')h='<span>点击画布放置文字</span>'+btn('finish','取消');
 if(tool==='select'&&sel?.kind==='seg')h=btn('insertStop','加车站','CirclePlus')+btn('insertBend','加转折点','Spline')+btn('split','断开','Scissors');
 if(tool==='marquee')h='<span>拖动框选车站</span>'+btn('finish','取消');
 if(sel?.kind==='batch')h='<span>已选 '+sel.ids.length+' 站</span>'+btn('batch45','批量编辑','','primary')+btn('finish','完成');
 $('#context').hidden=!h;$('#context').innerHTML=h
}
function render(){renderArt();chrome();sidebar()}
function group(title,body,more=''){return '<section class="block"><div class="groupTitle">'+title+'<span class="space"></span>'+more+'</div>'+body+'</section>'}
function toggle(k,i,n,on){return '<label class="row assist">'+(i?icon(i,17):'')+n+'<span class="space"></span><input type="checkbox" class="toggle" data-toggle="'+k+'" '+(on?'checked':'')+'></label>'}
function layerRow(k,l,isLine){
 const sym=isLine?'<span class="grip" title="拖动排序" data-grip="'+k+'">'+icon('GripVertical',16)+'</span>'+chip(l):'<span class="sym">'+icon(layerNames[k][0],18)+'</span>';
 const name=isLine?l.name+(l.phase&&l.phase!=='open'?' · '+phases[l.phase]:''):layerNames[k][1],selected=isLine?active===k:sel?.kind===k;
 return '<div data-layer="'+k+'" tabindex="0" role="button" class="row layer '+(isLine?'':'other ')+(selected?'selected ':'')+(l.hidden?'off':'')+'" title="'+esc(name)+' · 点击查看属性">'+sym+'<span class="title">'+esc(name)+'</span>'+(isLine?'<small>'+l.p.filter(p=>p.s).length+' 站</small>':'')+ib('visible',l.hidden?'EyeOff':'Eye',l.hidden?'显示':'隐藏','data-id="'+k+'"')+ib('lock',l.locked?'LockKeyhole':'LockKeyholeOpen',l.locked?'解锁':'锁定','data-id="'+k+'"',l.locked?'locked':'lock')+'</div>'
}
function layerPane(){
 return buttons(btn('box45','框选车站','Scan'))+group('线路图层 <span class="count">'+D.lines.length+'</span>',D.lines.map(l=>layerRow(l.id,l,true)).join('')+btn('inherit','线路几何继承','Copy','full'),btn('addLine','新增线路','Plus','link'))+
 group('地图元素',Object.keys(D.layers).filter(k=>k!=='water'||(D.water&&!D.geo)).filter(k=>k!=='texts'||D.texts.length).filter(k=>k!=='image'||D.photo).map(k=>layerRow(k,D.layers[k],false)).join(''),ib('image','ImagePlus','添加图片底图'))+
 group('绘图辅助',(D.geo?toggle('near46','Map','附近地名暂命名',D.near46!==false)+hint('新增站坐标将发给天地图或 Photon（© OpenStreetMap 贡献者）。'):'')+(D.geo?toggle('smart','Type','智能站名避让',D.smart!==false)+toggle('major53','Type','仅主要站名',D.major53)+hint('优先显示机场、铁路站、换乘站和首末站。')+buttons(btn('whole','全线网视野','Scan')):'')+toggle('only','Type','仅显示换乘站名',D.only)+(!D.geo?buttons(btn('export','导出示意图','Download')):'')+toggle('grid','Grid3X3','显示网格',grid)+toggle('magnet','Magnet','智能吸附 · 站点与延长线',magnet)+toggle('snap','Magnet','网格吸附',D.geo?geoSnap:snap)+toggle('angles','angle','45° 走线',D.geo?geoAngles:angles),ib('style','Settings2','画布样式与网格设置'))
}
function sidebar(reset=false){
 const top=reset?0:pane.scrollTop;
 $$('nav [data-a]').forEach(b=>b.classList.toggle('active',b.dataset.a===tab));
 pane.innerHTML=(D.geo?'':'<div class="top48">'+btn('tidy','自动整理与图例','Waypoints','primary full')+btn('themes46','示意图风格','Palette','outline full')+'</div>')+(tab==='layers'?layerPane():properties());
 pane.scrollTop=top;
}
function size(){W=view.clientWidth;H=view.clientHeight;if(fitUnit)fit();else camera()}
function start(){size();render();restore();new ResizeObserver(size).observe(view)}

function field(label,k,v,type='text',min=-99999,max=99999,step=1){
 const extra=type==='number'?'min="'+min+'" max="'+max+'" step="'+step+'"':'maxlength="'+(k==='text'?260:k==='code'?6:k==='num'?16:80)+'"';
 return '<label class="field">'+label+'<input '+extra+' type="'+type+'" data-field="'+k+'" value="'+esc(v)+'"></label>'
}
function pick(label,k,v,options){
 return '<label class="field">'+label+'<select data-field="'+k+'">'+Object.entries(options).map(([a,b])=>'<option value="'+a+'" '+(v===a?'selected':'')+'>'+esc(b)+'</option>').join('')+'</select></label>'
}
const pair=(...s)=>'<div class="fields">'+s.join('')+'</div>';
const buttons=(...s)=>'<div class="buttons">'+s.join('')+'</div>';
const del=(name='删除')=>btn('delete',name,'Trash2','danger');
const hint=s=>'<p class="hint">'+s+'</p>';
const xy=p=>pair(field('X 坐标','x',p.x,'number',-100000,100000,.1),field('Y 坐标','y',p.y,'number',-100000,100000,.1));
const themes={ring:'双环换乘站',circle:'空心圆换乘站',pill:'长圆形换乘站'};
function globalStyles(){
 if(D.geo)return group('地理图样式',buttons(btn('size','调整字号、圆点和线宽','SlidersHorizontal'))+field('站名颜色','color',D.style.color,'color')+pick('换乘符号','transfer',D.style.transfer,themes)+toggle('numbers','','显示站点编号',D.style.numbers)+toggle('english','','显示副站名',D.style.english));
 const s=D.style;
 return group('画布样式',pair(field('背景颜色','bg',s.bg,'color'),field('网格间距','grid',s.grid,'number',2,100))+pair(field('站名颜色','color',s.color,'color'),field('站名字号','font',s.font,'number',6,72))+pair(field('站点半径','station',s.station,'number',1,28,.5),pick('换乘符号','transfer',s.transfer,themes))+toggle('numbers','','显示站点编号',s.numbers)+toggle('english','','显示副站名',s.english)+hint('站名可在图上直接拖动。未填写编号时，按线路站序自动编号。'))+
 group('底图',buttons(btn('image','导入图片','ImagePlus'),btn('water',D.water?'移除水系':'添加水系','Waves'))+(D.photo?buttons(btn('photo','图片设置','SlidersHorizontal')):''))
}
function photoProperties(){
 const p=D.photo;
 return group('图片底图',xy(p)+pair(field('宽度','w',p.w,'number',1,50000),field('不透明度 %','opacity',p.opacity,'number',0,100))+hint('宽度按原图比例缩放。解锁后可拖动图片调整位置。')+buttons(btn('image','更换底图','ImagePlus'),del('移除底图')))
}
function object(){
 if(!sel)return L()||D.style;
 if(sel.kind==='stop')return S(sel.id);
 if(sel.kind==='text')return T(sel.id);
 if(sel.kind==='image')return D.photo;
 if(sel.kind==='bend')return L().p[sel.i];
 if(sel.kind==='seg'||sel.kind==='line')return L();
 return D.style
}
function properties(){
 const l=L(),p=object(),kind=sel?.kind;
 const styleBtn=btn('style','画布样式','Palette','link');
 if(!p||p===D.style&&kind!=='walk')return globalStyles();
 if(kind==='image')return photoProperties();
 if(kind==='walk')return group('站间通道',hint(esc(S(D.links[sel.id].a).name)+' － '+esc(S(D.links[sel.id].b).name))+buttons(del('取消换乘')));
 if(kind==='text')return group('文本标注',field('文字内容','text',p.text)+pair(field('颜色','color',p.color,'color'),field('字号','size',p.size,'number',6,180))+xy(p)+field('旋转角度','angle',p.angle,'number',-180,180)+toggle('bold','','加粗',p.bold)+buttons(del('删除文字')),styleBtn);
 if(kind==='stop'){
  const id=sel.id,ls=linesAt(id),x=isX(id),more=D.lines.filter(m=>!ls.includes(m)&&!m.locked&&!m.hidden);
  let lines=ls.map(m=>'<div class="row" style="gap:8px;margin:6px 0">'+chip(m)+'<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(m.name)+'</span><div class="space"></div>'+(ls.length>1?btn('detach','移出线路','','link','data-id="'+m.id+'"'):'')+'</div>').join('');
  const links=D.links.map((v,i)=>v.a===id||v.b===id?'<div class="row">'+icon('join')+esc(S(v.a===id?v.b:v.a).name)+'<div class="space"></div>'+ib('unlink','Unlink','取消通道','data-idx="'+i+'"')+'</div>':'').join('');
  return group(x?'换乘站':'车站属性',(p.seq46?hint('第 '+p.seq46+' 座新增车站'+(p.temp46?' · 暂用站名':'')):'')+field('站点名称','name',p.name)+((D.geo||p.alt)?buttons(btn('near46','重新查找附近地名')):'')+field('副站名','en',p.en)+pair(field('站点编号','num',p.num),pick('标志','icon',p.icon,{'':'自动识别',none:'不显示',rail:'铁路车站',air:'机场'}))+xy(p)+(D.geo?geoPosition(p):'')+(locked(id)?hint('所属线路已锁定，请先解锁。'):'')+(!D.geo&&!x?buttons(btn('repairHere','拉顺所在区间','Waypoints')):'')+buttons(btn('cut45','按站拆分'),btn('branch45','新建支线'))+buttons(btn('share','共线区间','Route'))+buttons(btn('linkFrom','设置换乘','join'),del('删除车站')),styleBtn)+
   group('换乘关系',lines+links+(x?pick('换乘站样式','transfer',p.transfer,{auto:'跟随画布',...themes}):'')+(more.length?'<div class="row" style="gap:5px"><select id="joinTarget" class="sel">'+more.map(m=>'<option value="'+m.id+'">'+esc(m.name)+'</option>').join('')+'</select>'+btn('attach','接入线路','Plus','outline')+'</div>'+hint('接入后，所选线路的最近一段会经过本站。'):'')+(ls.length>1?hint('移出线路后，该线路保留原走向，本站不再与其换乘。'):'')
   )+group('站名位置',pick('站名引导线','leader',(!D.geo&&p.guide49?'on':p.leader||'off'),{off:'关闭',on:'开启'})+hint('使用选择工具拖动文字可调整站名位置。')+buttons(...Object.keys(dirs).map((k,i)=>btn('direction',['上','下','左','右','左上','右上','左下','右下'][i],null,'','data-dir="'+k+'"')))+pair(field('水平偏移','dx',p.dx,'number'),field('垂直偏移','dy',p.dy,'number'))+pair(field('旋转角度','angle',p.angle,'number',-180,180),pick('对齐','anchor',p.anchor,{start:'左对齐',middle:'居中',end:'右对齐'}))+toggle('numbers','','显示站点编号',D.style.numbers))
 }
 let more='';
 if(kind==='bend')more=group('转折点',xy(p)+buttons(btn('convert','改为车站','CircleDot'),del('删除拐点')));
 if(kind==='seg')more=group('选中区间',buttons(btn('insertStop','加车站','CirclePlus'),btn('insertBend','加转折点','Spline'))+hint('拖动区间可平移两端节点，双击可插入转折点。'));
 if(!l)return globalStyles();
 let lineProps=group('线路属性',pair(pick('建设状态','phase',l.phase||'open',phases),pick('交通制式（选填）','railMode',l.railMode||'',Object.fromEntries(['','地铁','轻轨','市郊铁路','城际铁路','高速铁路','有轨电车','单轨','磁悬浮','其他'].map(x=>[x,x||'未指定']))))+buttons(btn('merge45','合并线路'))+pair(field('线路名称','name',l.name),field('线路标识','code',l.code))+pair(field('线路颜色','color',l.color,'color'),pick('线型','dash',l.dash,{solid:'实线',dashed:'虚线'}))+'<div class="swatches">'+colors.map(c=>'<button data-a="paint" data-color="'+c+'" style="background:'+c+'" title="'+c+'" class="'+(l.color===c?'active':'')+'"></button>').join('')+'</div>'+pair(field('线宽','width',l.width,'number',0.5,64,.5),field('圆角半径','radius',l.radius,'number',0,160))+
 (l.locked?buttons(btn('lock','解锁编辑','LockKeyholeOpen','','data-id="'+l.id+'"')):(l.closed?'':buttons(btn('extend','从末端续画','tracks'),...(l.p.length>1?[btn('fromStart','从起点续画')]:[]))))+
 buttons(...(l.p.length>=3?[btn('loop',l.closed?'打开环线':'闭合成环','RotateCcw')]:[]),btn('reverse','反转站序','ArrowLeftRight'))+
 btn('inherit','线路几何继承','Copy','full')+(l.parentTrack?btn('detach','解除同步 · '+esc(L(l.parentTrack.src)?.name||'原线'),'','full'):'')+hint('单击区间后，拖动方形控制点调整走向。按住 Alt 可暂时关闭吸附。')+buttons(btn('addLine','新增线路','Plus'),btn('deleteLine','删除线路','Trash2','danger')),styleBtn);
 const list=l.p.filter(q=>q.s).map((q,i)=>btn('goStop','<small>'+String(i+1).padStart(2,'0')+'</small><b>'+esc(S(q.s).name)+'</b><span class="space"></span>'+(isX(q.s)?icon('join',15):''),'','','data-id="'+q.s+'"')).join('');
 return more+lineProps+(list?group('车站列表','<div class="stoplist">'+list+'</div>'):'')
}
function closePanel(){document.body.classList.remove('drawer')}
function choose(kind,id,i,at,open=true){
 sel=kind?{kind,id,i,at}:null;
 if(['line','seg','bend'].includes(kind))active=id;
 if(kind==='stop'&&!linesAt(id).includes(L()))active=linesAt(id)[0]?.id||active;
 if(open){tab='props';if(innerWidth<=850&&kind!=='bend'&&kind!=='seg'&&kind!=='line')document.body.classList.add('drawer')}
 overlay();sidebar(true);chrome()
}
function setTool(next){
 if(next==='line'&&!L())return newLine();
 atStart=false;drawing=null;preview=null;first=null;sel=null;tool=next;closePanel();tab='layers';render()
}
function editable(l=L()){
 if(l?.hidden||l?.locked){show(l.locked?'线路已锁定，请先解锁':'请先显示该线路');return false}return !!l
}
function canEdit(){
 if(sel?.kind==='walk')return true;
 if(sel?.kind==='stop'){if(locked(sel.id)){show('所属线路已锁定');return false}return true}
 if(sel?.kind==='text'||sel?.kind==='image'){
  let k=sel.kind==='text'?'texts':'image';
  if(D.layers[k].locked){show('请先解锁图层');return false}return true
 }
 if(object()===D.style)return true;
 return editable()
}
function newLine(){
 let n=1;while(D.lines.some(l=>l.code===String(n)))n++;
 change(()=>{const l=line(n);D.lines.push(l);active=l.id;setTool('line')});
 pane.querySelector('.selected')?.scrollIntoView({block:'nearest'});show('已新增 '+L().name+'，点击画布布站')
}
function extend(reverse=false){
 let l=L();if(!editable(l)||l.closed)return;
 
 setTool('line');atStart=reverse;drawing=l.id;sel={kind:'line',id:l.id};render()
}
function clean(){
 const used=new Set(D.lines.flatMap(l=>l.p.map(p=>p.s)));
 for(let id of Object.keys(D.stations))if(!used.has(id))delete D.stations[id];
 D.links=D.links.filter(v=>S(v.a)&&S(v.b));
 for(let l of D.lines)if(l.p.length<3)l.closed=false
}
function removeSelected(){
 if(!sel||!canEdit())return;
 const {kind,id,i}=sel;
 if(kind==='line')return deleteLine();
 if(kind==='seg')return splitLine();
 if(!['stop','text','walk','image','bend'].includes(kind))return;
 change(()=>{
  if(kind==='stop')for(let m of D.lines)m.p=m.p.filter(p=>p.s!==id);
  if(kind==='text')D.texts=D.texts.filter(p=>p.id!==id);
  if(kind==='walk')D.links.splice(id,1);
  if(kind==='image')D.photo=null;
  if(kind==='bend')L().p.splice(i,1);
  sel=null;tab='layers';clean()
 })
}
function deleteLine(){
 const l=L();if(!editable(l))return;
 confirmAction('删除线路','将移除「'+l.name+'」及其独有车站。其他线路上的换乘站会保留。','删除',()=>change(()=>{
  D.lines=D.lines.filter(m=>m!==l);active=D.lines[0]?.id;clean();setTool('select')
 }))
}
function splitLine(){
 const l=L(),i=sel.i;if(!editable(l))return;
 if(l.closed){change(()=>{l.closed=false;l.p.push(...l.p.splice(0,i+1));sel={kind:'line',id:l.id}});return}
 if(i===0||i>=l.p.length-2){show('两侧各需要至少两个节点才能拆分');return}
 change(()=>{let m=clone(l);m.id=uid();m.name+=' 支线';m.p=l.p.splice(i+1);D.lines.push(m);active=m.id;sel={kind:'line',id:m.id}})
}
function nearest(l,p){
 let best={d:Infinity};
 for(let i=0;i<l.p.length-(l.closed?0:1);i++){
  const a=pt(l.p[i]),b=pt(l.p[(i+1)%l.p.length]),q=project(p,a,b),d=dist(q,p);
  if(d<best.d)best={i,q,d}
 }
 return best
}
function autoStop(p,dir='t'){
 let n=D.seq46=Math.max(D.seq46||0,Object.keys(D.stations).length)+1,id=uid();
 const nearby=Object.values(D.stations).filter(t=>!t.temp46&&!/^车站\d+$/.test(t.name)&&t.name).sort((a,b)=>dist(p,a)-dist(p,b))[0];
 let label='待命名 · '+n;
 if(nearby){let dx=p.x-nearby.x,dy=p.y-nearby.y;label=nearby.name.slice(0,18)+(Math.abs(dx)>Math.abs(dy)?dx>0?'东':'西':dy>0?'南':'北');if(Object.values(D.stations).some(v=>v.name===label))label+=' · '+n}
 D.stations[id]={...station(round(p.x),round(p.y),label,dir),seq46:n,temp46:true};
 if(D.geo&&D.near46!==false)nearby46(id);
 return {s:id}
}
function insert(l,i,p,stop){
 if(!editable(l))return;
 const a=pt(l.p[i]),b=pt(l.p[(i+1)%l.p.length]),q=project(p,a,b);
 if(Math.min(dist(q,a),dist(q,b))<(D.geo?3/unit():2)){show('请在两节点之间添加');return}
 change(()=>{
  const val=stop?autoStop(q,Math.abs(a.x-b.x)<Math.abs(a.y-b.y)?'r':'t'):q;
  l.p.splice(i+1,0,val);active=l.id;
  if(tool!=='station'){choose(stop?'stop':'bend',val.s||l.id,i+1,q)}
  else{sel={kind:'stop',id:val.s};show('已加站，选择工具可编辑站名',1200)}
 })
}
function attach(id,l,idx){
 if(!editable(l)||linesAt(id).includes(l)){show('请选另一条可编辑的线路');return}
 const j=idx??nearest(l,S(id)).i;
 change(()=>{
  const near=l.p.findIndex(p=>!p.s&&dist(p,S(id))<(D.geo?3/unit():1));
  if(near!==-1)l.p[near]={s:id};else l.p.splice(j==null?l.p.length:j+1,0,{s:id});
  tool='select';first=null;choose('stop',id)
 })
}
function transferTo(a,b){
 if(a===b){show('请选择不同车站');return}
 if(locked(a)||locked(b)){show('请先解锁关联线路');return}
 if(D.links.some(k=>[k.a,k.b].includes(a)&&[k.a,k.b].includes(b))){show('两站已连接');return}
 const overlap=linesAt(a).some(m=>linesAt(b).includes(m));
 dialog('设置换乘','<p>'+esc(S(a).name)+' 与 '+esc(S(b).name)+'</p>'+(!overlap?choice('merge','CircleDot','合并为同一站','保留第一站的名称和位置，连接两站的线路。'):'')+choice('bridge','join','建立换乘通道','保留两座车站的位置，用黑白通道连接。'));
 modal.querySelectorAll('[data-choice]').forEach(el=>el.onclick=()=>{
  modal.close();change(()=>{
   if(el.dataset.choice==='merge'){
    for(let l of D.lines)for(let p of l.p)if(p.s===b)p.s=a;
    for(let k of D.links){if(k.a===b)k.a=a;if(k.b===b)k.b=a}
    clean()
   }else D.links.push({a,b});
   first=null;tool='select';choose('stop',a)
  })
 })
}
function route(a,p,free=false){
 if(!a||(D.geo?geoAngles:angles)===free)return [];
 let x=p.x-a.x,y=p.y-a.y,dx=Math.abs(x),dy=Math.abs(y);
 if(Math.min(dx,dy,Math.abs(dx-dy))<.1)return [];
 return [dx>dy?{x:round(p.x-Math.sign(x)*dy),y:a.y}:{x:a.x,y:round(p.y-Math.sign(y)*dx)}]
}
function snapped(p,free=false){
 let g=D.style.grid;
 return (D.geo?geoSnap:snap)&&!free?{x:round(Math.round(p.x/g)*g),y:round(Math.round(p.y/g)*g)}:{x:round(p.x),y:round(p.y)}
}
function align(p,except,free){
 let q=snapped(p,free);drag.guides=[];
 if(!magnet||free)return q;const hit=magnetPoint(p,except);if(hit)q=hit.q;
 for(let key of ['x','y']){
  const tar=Array.from(new Set(D.lines.filter(l=>!l.hidden).flatMap(l=>l.p.filter(v=>v.s).map(pt)))).filter(v=>!except.includes(v)&&Math.abs(v[key]-p[key])*unit()<5).sort((a,b)=>Math.abs(a[key]-p[key])-Math.abs(b[key]-p[key]))[0];
  if(tar){q[key]=tar[key];drag.guides.push(key==='x'?'M'+q.x+' '+(Math.min(tar.y,q.y)-40)+'V'+(Math.max(tar.y,q.y)+40):'M'+(Math.min(tar.x,q.x)-40)+' '+q.y+'H'+(Math.max(tar.x,q.x)+40))}
 }
 if(hit&&!drag.guides.length)drag.guides.push(hit.path);return q
}
function target(e){
 const el=e.target.closest('[data-k]');if(!el)return null;
 const {k,id,idx}=el.dataset;return {kind:k,id,i:Number(idx),at:pos(e)}
}
function drawPoint(e,h){
 let l=L();if(!editable(l))return;
 let id=h&&['stop','label'].includes(h.kind)?h.id:null;
 if(id&&locked(id)){show('这座车站已锁定');return}
 const q=id?S(id):snapped(pos(e));
 if(!drawing&&l.p.length){
   if(!l.closed&&id&&(l.p.at(-1).s===id||l.p[0].s===id)){extend(l.p.at(-1).s!==id);return}
   if(tool==='station'&&!l.closed){drawing=l.id}
   else if(tool==='line'){l=null}
   else{show('点击已有线路加站，或选择一条非环线');return}
 }
 const end=l?.p.length?pt(l.p[atStart&&drawing?0:l.p.length-1]):null;
 if(end&&dist(end,q)<(D.geo?3/unit():1)){if(e.detail>=2)setTool('select');return}
 const closing=id&&l?.p.length>=3&&l.p[atStart&&drawing?l.p.length-1:0].s===id;
 if(id&&l?.p.some(v=>v.s===id)&&!closing){show('同一站已在线路中');return}
 change(()=>{
  if(!l){let n=1;while(D.lines.some(m=>m.code===String(n)))n++;l=line(n);D.lines.push(l);active=l.id}
  const bends=route(end,q,e.shiftKey);
  if(atStart&&drawing)l.p.unshift(...[...bends].reverse());else l.p.push(...bends);
  if(closing){l.closed=true;setTool('select');return}
  const prev=bends.at(-1)||end,dir=prev&&Math.abs(prev.y-q.y)>Math.abs(prev.x-q.x)?'r':'t';
  const v=id?{s:id}:e.altKey&&tool==='line'?q:autoStop(q,dir);
  if(atStart&&drawing)l.p.unshift(v);else{atStart=false;l.p.push(v)}drawing=l.id;preview=null;sel={kind:'line',id:l.id}
 })
}
function toolAction(e,h){
 const p=pos(e);
 if(tool==='line'||tool==='station'){
  if(tool==='station'&&h?.kind==='seg')return insert(L(h.id),h.i,p,true);
  if(tool==='station'&&h?.kind==='bend'){const m=L(h.id);if(editable(m))change(()=>m.p[h.i]=autoStop(m.p[h.i]));return}
  if(tool==='station'&&['stop','label'].includes(h?.kind)){setTool('select');choose('stop',h.id);return}
  return drawPoint(e,h)
 }
 if(tool==='transfer'){
  if(h?.kind==='stop'||h?.kind==='label'){
   if(!first){first=h.id;overlay();chrome()}else transferTo(first,h.id)
  }else if(first&&h?.kind==='seg')attach(first,L(h.id),h.i);
  else show(first?'请点击另一座车站或线路':'请先单击一座车站');
 }
 if(tool==='text'){
   if(D.layers.texts.locked){show('请先解锁文本图层');return}
   textDialog('添加文字','文字内容','',text=>change(()=>{
    let t={id:uid(),...snapped(p,e.altKey),text,size:22,angle:0,color:D.style.color,bold:true};
    D.layers.texts.hidden=false;D.texts.push(t);tool='select';choose('text',t.id)
   }))
 }
}
const pointers=new Map();let pinch=null;
paper.addEventListener('pointerdown',e=>{
 if(e.button===2||modal.open||boxStart(e))return;
 const a=local(e);pointers.set(e.pointerId,a);
 if(pointers.size>=2){
  if(drag?.old&&drag.moved)D=drag.old.D;drag=null;
  const [v,w]=[...pointers.values()];pinch={gap:dist(v,w)||1,zoom,origin:point((v.x+w.x)/2,(v.y+w.y)/2)};
  paper.setPointerCapture(e.pointerId);renderArt();return
 }
 if(e.button!==0&&e.button!==1)return;
 if(document.activeElement?.matches('input,select'))document.activeElement.blur();
 $('#fileMenu').hidden=true;
 if(document.body.classList.contains('drawer')){closePanel();return}
 const h=target(e),p=pos(e),pan=tool==='hand'||space||e.button===1;
 let kind=pan?'pan':tool==='marquee'||tool==='select'&&e.shiftKey&&!h?'marquee':tool!=='select'?'tool':h?.kind||'blank';
 const l=h?L(h.id):null;
 
 if(kind==='label'&&locked(h.id)||kind==='stop'&&locked(h.id)||kind==='seg'&&(l.locked||[l.p[h.i],l.p[(h.i+1)%l.p.length]].some(v=>v.s&&locked(v.s)))||kind==='image'&&D.layers.image.locked)kind='locked';
 drag={kind,h,start:a,p,center:{...center},moved:false,id:e.pointerId,shift:e.shiftKey};
 if(kind==='bend'||kind==='stop'||kind==='text'||kind==='seg'||kind==='label'||kind==='image'){
  drag.old=snapshot();
  const arr=kind==='stop'&&sel?.kind==='batch'&&sel.ids.includes(h.id)&&!sel.ids.some(locked)?groupPoints45(sel.ids):kind==='seg'?[pt(l.p[h.i]),pt(l.p[(h.i+1)%l.p.length])]:[kind==='bend'?l.p[h.i]:kind==='text'?T(h.id):kind==='image'?D.photo:S(h.id)];
  drag.objs=arr;drag.orig=arr.map(v=>({...v}))
 }
 if(kind==='pan')paper.setAttribute('class','moving');
 paper.setPointerCapture(e.pointerId);e.preventDefault()
});
paper.addEventListener('pointermove',e=>{
 if(boxMove(e))return;const a=local(e),p=pos(e);
 $('#coords').textContent=D.geo?locationText(p):'X  '+Math.round(p.x)+'　　 Y  '+Math.round(p.y);
 if(pointers.has(e.pointerId))pointers.set(e.pointerId,a);
 if(pinch){
  if(pointers.size<2)return;const [v,w]=[...pointers.values()];
  zoom=clamp(pinch.zoom*dist(v,w)/pinch.gap,minZoom410(),maxZoom());fitUnit=false;
  center={x:pinch.origin.x-((v.x+w.x-W)/2)/unit(),y:pinch.origin.y-((v.y+w.y-H)/2)/unit()};camera();return
 }
 if(!drag){
  if(drawing&&L()&&L().p.length){
   let h=target(e),q=h&&['stop','label'].includes(h.kind)?S(h.id):snapped(p);
   preview={...q,free:e.shiftKey};overlay()
  }
  return
 }
 if(drag.id!==e.pointerId)return;
 const d=drag;if(!d.moved&&dist(d.start,a)<3)return;
 d.moved=true;if(d.kind==='marquee'){d.to=p;overlay();return}
 if(d.kind==='pan'||d.kind==='blank'||((D.geo||e.pointerType==='touch')&&d.kind==='tool')){
   center={x:d.center.x-(a.x-d.start.x)/unit(),y:d.center.y-(a.y-d.start.y)/unit()};fitUnit=false;camera();return
 }
 if(!d.objs)return;
 let v=d.orig[0],dx=p.x-d.p.x,dy=p.y-d.p.y;
 if(d.kind==='label'){
  let o=d.objs[0];if(!D.geo)o.guide49=false;o.dx=round(v.dx+dx/sizes().offset);o.dy=round(v.dy+dy/sizes().offset)
 }else{
  const q=align({x:v.x+dx,y:v.y+dy},d.objs,e.altKey||d.kind==='image');
  dx=q.x-v.x;dy=q.y-v.y;
  if(e.shiftKey){
   const a=Math.atan2(dy,dx),ang=Math.round(a/(Math.PI/4))*Math.PI/4,r=Math.hypot(dx,dy);
   dx=Math.cos(ang)*r;dy=Math.sin(ang)*r
  }
  d.objs.forEach((o,i)=>{o.x=round(d.orig[i].x+dx);o.y=round(d.orig[i].y+dy)})
 }
 renderArt()
});
function release(e){
 if(boxEnd(e))return;
 pointers.delete(e.pointerId);
 if(pinch){if(!pointers.size)pinch=null;return}
 const d=drag;if(!d||d.id!==e.pointerId)return;drag=null;
 if(e.type==='pointercancel'){if(d.old)D=d.old.D;render();return}
 if(d.kind==='marquee'){if(e.type==='pointercancel'){render();return}batchEnd(d,pos(e));return}if(d.moved){
  if(d.old){if(d.h.kind==='seg'||d.h.kind==='bend')active=d.h.id;if(!(d.kind==='stop'&&d.objs.length>1))sel={...d.h,kind:d.kind==='label'?'stop':d.kind};commit(d.old)}else chrome();return
 }
 const h=d.h;
 if(d.kind==='tool'){
  const fake={target:e.target,clientX:e.clientX,clientY:e.clientY,altKey:e.altKey,shiftKey:e.shiftKey,detail:e.detail};
  toolAction(fake,h);return
 }
 if(d.kind==='pan'){chrome();return}
 if(!h){sel=null;tab='layers';render();return}
 if(d.kind==='locked')show('已锁定，可在图层面板中解锁');
 const k=h.kind==='label'?'stop':h.kind;
 choose(k,h.id,h.i,h.at,true)
}
paper.addEventListener('pointerup',release);paper.addEventListener('pointercancel',release);
paper.addEventListener('pointerleave',()=>{if(!drag){preview=null;overlay()}$('#coords').textContent=''});
paper.addEventListener('dblclick',e=>{
 const h=target(e);
 if(tool==='line'){setTool('select');return}
 if(tool!=='select')return;
 if(h?.kind==='seg')insert(L(h.id),h.i,pos(e),false);
 else if(['label','stop'].includes(h?.kind)){const q=pane.querySelector('[data-field=name]');q?.focus();q?.select()}
});
paper.addEventListener('wheel',e=>{e.preventDefault();if(!drag)scaleTo(zoom*Math.exp(-clamp(e.deltaY,-180,180)*.0018),local(e))},{passive:false});
paper.addEventListener('contextmenu',e=>{e.preventDefault();if(tool!=='select')setTool('select')});
let grip=null;
pane.addEventListener('pointerdown',e=>{
 const t=e.target.closest('[data-grip]');if(!t)return;
 e.preventDefault();grip={from:t.dataset.grip};pane.setPointerCapture(e.pointerId)
});
pane.addEventListener('pointermove',e=>{
 if(!grip)return;
 const q=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-layer]');
 $$('.layer.target').forEach(n=>n.classList.remove('target'));
 grip.to=q&&L(q.dataset.layer)?q.dataset.layer:null;
 if(grip.to)q.classList.add('target');
 const b=pane.getBoundingClientRect();if(e.clientY>b.bottom-28)pane.scrollTop+=12;if(e.clientY<b.top+28)pane.scrollTop-=12
});
pane.addEventListener('pointerup',()=>{
 if(!grip)return;const {from,to}=grip;grip=null;
 if(to&&to!==from)change(()=>{const ls=D.lines,j=ls.indexOf(L(to));ls.splice(j,0,...ls.splice(ls.indexOf(L(from)),1))});
 else sidebar()
});
pane.addEventListener('pointercancel',()=>{grip=null;sidebar()});
pane.addEventListener('change',e=>{
 const el=e.target,k=el.dataset.field,t=el.dataset.toggle;
 if(t==='near46'){change(()=>D.near46=el.checked);return}if(t==='magnet'){magnet=el.checked;return}if(t==='major53'){change(()=>{D.major53=el.checked;if(el.checked){D.smart=true;D.only=false}});return}if(t==='smart'){change(()=>{D.smart=el.checked;if(D.smart)D.only=false;else D.major53=false});return}if(t==='only'){change(()=>{D.only=el.checked;if(D.only)D.major53=false});return}if(t){
  if(['grid','snap','angles'].includes(t)){if(t==='grid')grid=el.checked;if(t==='snap'){if(D.geo)geoSnap=el.checked;else snap=el.checked}if(t==='angles'){if(D.geo)geoAngles=el.checked;else angles=el.checked}camera();return}
  if(t==='bold'&&!canEdit()){sidebar();return}
  change(()=>{if(t==='bold')object().bold=el.checked;else D.style[t]=el.checked});return
 }
 if(!k)return;
 let obj=object();
 if(!canEdit()||!obj){sidebar();return}
 if(sel?.kind==='stop'&&D.layers.labels.locked&&['leader','dx','dy','name','en','angle','anchor','num'].includes(k)){sidebar();show('站名图层已锁定');return}
 let val=el.type==='number'?clamp(Number(el.value),Number(el.min),Number(el.max)):el.value.trim();
 if(val===''&&['name','text'].includes(k)){sidebar();return}
 if(val===obj[k])return;
 change(()=>{
  if(k==='lon'||k==='lat'){let geo=unprojectPoint(obj);geo[k]=val;Object.assign(obj,projectPoint(geo));return}
  if(k==='w')obj.h=round(obj.h*val/obj.w);
  if(k==='num'&&val)D.style.numbers=true;
  if(k==='en'&&val)D.style.english=true;
  if(k==='leader'&&!D.geo)obj.guide49=false;if(k==='name'&&sel?.kind==='stop')obj.temp46=false;obj[k]=val
 })
});

function leader45(a,b,x,y){return '<path pointer-events="none" stroke="#71839a" stroke-width="1" vector-effect="non-scaling-stroke" d="M'+a+' '+b+'L'+x+' '+y+'"/>'}

let magnet=true;
const phases={open:'运营中',build:'建设中',plan:'规划中',retired:'已废弃'};
function magnetPoint(p,except){
 let best=7/unit(),result=null;
 for(const m of D.lines){
  if(m.hidden)continue;
  for(let i=0;i<m.p.length-(m.closed?0:1);i++){
   const a=pt(m.p[i]),b=pt(m.p[(i+1)%m.p.length]);
   if(except.includes(a)||except.includes(b))continue;
   const x=b.x-a.x,y=b.y-a.y,len=x*x+y*y;if(!len)continue;
   const t=((p.x-a.x)*x+(p.y-a.y)*y)/len;
   if((t<0?-t:t-1)*Math.sqrt(len)*unit()>85)continue;
   const q={x:a.x+t*x,y:a.y+t*y},d=dist(q,p);
   if(d<best){best=d;result={q,path:'M'+a.x+' '+a.y+'L'+b.x+' '+b.y+'L'+q.x+' '+q.y}}
  }
 }
 return result
}
function batchEnd(d,p){
 const ids=Object.keys(D.stations).filter(id=>{
 const s=S(id);return !locked(id)&&linesAt(id).some(l=>!l.hidden)&&(s.x-p.x)*(s.x-d.p.x)<=0&&(s.y-p.y)*(s.y-d.p.y)<=0});
 sel=ids.length?{kind:'batch',ids}:null;tool='select';tab='layers';render();if(!ids.length)show('未框选到可编辑车站')
}
function editBatch(){
 const ids=sel.ids,ps=ids.map(S);
 dialog('批量编辑 · '+ids.length+' 站',hint('拖动选区内任一车站可整体移动。空白项保持原值。')+
 pair(field('水平移动','bx',0,'number'),field('垂直移动','by',0,'number'))+
 pick('排列方式','axis','',{ '':'保持原位',x:'水平排齐 · 等距',y:'垂直排齐 · 等距',X:'仅横向等距',Y:'仅纵向等距'})+
 field('间距（留空均分）','gap','','number',1,9999)+
 pair(field('站名字号','font','','number',6,72),field('站名颜色','ink',D.style.color,'color'))+
 '<label><input type="checkbox" id="changeInk"> 应用颜色</label>'+foot('应用'));
 const val=k=>modal.querySelector('[data-field="'+k+'"]').value;
 modal.querySelector('[data-field=ink]').oninput=()=>$('#changeInk').checked=true;
 $('#accept').onclick=()=>{
 const axis=val('axis'),k=axis.toLowerCase(),other=k==='x'?'y':'x';
 if(ids.some(locked)||D.layers.labels.locked&&(val('font')||$('#changeInk').checked))return show('请先解锁图层');
 change(()=>{
 if(!axis)for(const b of groupPoints45(ids).slice(ids.length)){b.x=round(b.x+clamp(+val('bx'),-99999,99999));b.y=round(b.y+clamp(+val('by'),-99999,99999))}
 if(axis&&ps.length>1){
 ps.sort((a,b)=>a[k]-b[k]||a[other]-b[other]);
 const start=ps[0][k],gap=val('gap')?clamp(+val('gap'),1,9999):(ps.at(-1)[k]-start)/(ps.length-1)||D.style.grid;
 ps.forEach((s,i)=>{s[k]=round(start+gap*i);if(axis===k)s[other]=ps[0][other]})
 }
 for(const s of ps){s.x=round(s.x+clamp(+val('bx'),-99999,99999));s.y=round(s.y+clamp(+val('by'),-99999,99999));if(val('font'))s.font=clamp(+val('font'),6,72);if($('#changeInk').checked)s.ink=val('ink')}
 });modal.close()
 }
}
function km45(l){
 const path=D.geo?l.p:l.other;
 if(!path||!D.map||!D.geo&&path.filter(v=>v.s).map(v=>v.s).join()!==l.p.filter(v=>v.s).map(v=>v.s).join())return null;
 const pts=path.map(v=>v.s?(D.geo?S(v.s):S(v.s)?.alt):v);
 if(pts.length<2||pts.some(v=>!v))return null;
 if(l.closed)pts.push(pts[0]);
 let sum=0,a=unprojectPoint(pts[0]),r=Math.PI/180;
 for(const v of pts.slice(1)){const b=unprojectPoint(v);sum+=12742*Math.asin(Math.min(1,Math.sqrt(Math.sin((a.lat-b.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((a.lon-b.lon)*r/2)**2)));a=b}
 return sum
}
function report45(){
 let total=0,n=0,open=0;
 const rows=D.lines.map(l=>{
 const km=km45(l),count=l.p.filter(v=>v.s).length,segments=count-1+Number(l.closed);
 if(km!=null){total+=km;n++;if(!l.phase||l.phase==='open')open+=km}
 return '<tr><td>'+chip(l)+' '+esc(l.name)+'</td><td>'+phases[l.phase||'open']+'</td><td>'+count+'</td><td>'+(km==null?'—':km.toFixed(2))+'</td><td>'+(km!=null&&segments>0?(km/segments).toFixed(2):'—')+'</td></tr>'
 }).join('');
 const keys=Object.keys(D.stations);
 dialog('线网统计', '<p>'+D.lines.length+' 条线路　'+keys.length+' 座车站　'+keys.filter(isX).length+' 座换乘站</p><b>'+(n?'已测 '+total.toFixed(2)+' km　运营 '+open.toFixed(2)+' km':'暂无地理里程')+'</b><div style="overflow:auto"><table class="km45"><tr><th>线路</th><th>状态</th><th>站数</th><th>公里</th><th>平均站距</th></tr>'+rows+'</table></div>'+hint('按地理折线估算，含隐藏线路，共线分别计入。平均站距单位为公里。缺少对应地理路径时显示 —。'+(D.map?.estimated?'当前底图位置由示意图推算，仅供参考。':'')))
}
function route45(mode){
 const id=sel.id,baseLine=L(),split=mode==='cut45',branch=mode==='branch45';
 const candidates=(branch||split?linesAt(id):D.lines.filter(m=>m!==baseLine)).filter(m=>!m.locked&&!m.hidden&&(branch||!m.closed&&m.p.length>1));
 let opts=[];
 if(branch||split){
 for(const m of candidates){
 const i=m.p.findIndex(v=>v.s===id);
 if(split&&(!m.p.slice(0,i).some(v=>v.s)||!m.p.slice(i+1).some(v=>v.s)))continue;
 opts.push({m,i,name:m.name})
 }
 }else if(baseLine&&!baseLine.closed&&!baseLine.locked){
 for(const m of candidates)for(const rev of [false,true])for(const flip of [false,true]){
 const a=baseLine.p.at(rev?0:-1)?.s,b=m.p.at(flip?-1:0)?.s;
 if(!a||!b||m.p.some(v=>v.s&&!(v.s===a&&a===b)&&baseLine.p.some(w=>w.s===v.s)))continue;
 opts.push({m,rev,flip,name:m.name+' · '+S(a).name+' → '+S(b).name+(a===b?'（同站）':'')})
 }
 }
 opts.sort((a,b)=>Number(b.name.endsWith('（同站）'))-Number(a.name.endsWith('（同站）')));if(!opts.length)return show(split?'请选择非环线的中间车站':branch?'请先解锁线路':'需要另一条可编辑的非环线，且不能重复经过同一车站');
 dialog(branch?'从本站新建支线':split?'从本站拆分':'合并线路',pick(branch?'主线':split?'拆分线路':'接入线路与连接方向','route45','0',Object.fromEntries(opts.map((o,i)=>[i,o.name])))+hint(branch?'支线共用本站和主线配色，可独立续画。':split?'拆分后两条线共用本站。':'保留当前线路名称和样式，端点不同会直连。')+foot(branch?'开始绘制':'确定'));
 $('#accept').onclick=()=>{
 const {m,i,rev,flip}=opts[+modal.querySelector('select').value];
 const affected=branch?[]:split?[m.id]:[m.id,baseLine.id];
 if(D.lines.some(l=>l.parentTrack&&(affected.includes(l.id)||affected.includes(l.parentTrack.src)))||D.pairs?.some(t=>affected.includes(t.src)||affected.includes(t.dest))){modal.close();return show('请先解除区间或几何同步，避免覆盖线路')}
 modal.close();closePanel();
 change(()=>{
 let dest=baseLine;
 if(split||branch){
 dest={...clone(m),id:uid(),name:m.name+(branch?' 支线':' 后段'),code:(m.code.slice(0,5)+(branch?'支':'B')),closed:false,p:branch?[{s:id}]:m.p.slice(i)};
 delete dest.parentTrack;delete dest.other;
 if(split){m.p=m.p.slice(0,i+1);const j=m.other?.findIndex(v=>v.s===id);if(j>=0){dest.other=m.other.slice(j);m.other=m.other.slice(0,j+1)}}
 D.lines.push(dest)
 }else{
 function join(x,y){x=x.slice();y=y.slice();if(rev)x.reverse();if(flip)y.reverse();if(x.at(-1)?.s&&x.at(-1).s===y[0]?.s)y.shift();return x.concat(y)}
 dest.p=join(dest.p,m.p);dest.other=dest.other&&m.other?join(dest.other,m.other):undefined;D.lines=D.lines.filter(v=>v!==m)
 }
 active=dest.id;sel={kind:'line',id:active};tab='props'
 });if(branch)extend()
 }
}


function groupPoints45(ids){
 const picked=new Set(ids),points=ids.map(S);
 for(const l of D.lines){
 if(l.locked)continue;
 let path=l.p;
 if(l.closed){const i=path.findIndex(v=>v.s);if(i<0)continue;path=path.slice(i).concat(path.slice(0,i+1))}
 let last=null,bends=[];
 for(const v of path){
 if(!v.s){bends.push(v);continue}
 if(picked.has(last)&&picked.has(v.s))points.push(...bends);
 last=v.s;bends=[]
 }
 }
 return points
}

function cityMark(profile,x,r,rows,numbers){
 const a=rows[0],circle=(R,stroke,w,fill='white')=>'<circle r="'+R+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>',dark='#101820';
 const arrows='<path fill="currentColor" d="M-6 3C-7-2-4-6 1-6V-9L6-4.5 1 0V-3C-2-3-4-1-6 3Z"/>';
 
 if(profile==='纽约')return x?circle(r+3,'#101010',3):circle(r,'white',1,'#101010');
 if(profile==='曼彻斯特')return x?'<rect x="-10" y="-10" width="20" height="20" rx="5" fill="#ffcf00" stroke="#191919" stroke-width="2"/>'+circle(r,'#191919',2):circle(r,'#272727',2);
 if(profile==='伦敦')return x?circle(r+4,'black',3.6):'<path transform="rotate('+(a.angle||0)+')" d="M0 0v-'+(r+5)+'" stroke="'+a.color+'" stroke-width="5"/>';
 if(profile==='巴黎')return x?'<rect x="-13" y="-7" width="26" height="14" rx="7" fill="white" stroke="#222" stroke-width="2"/>':circle(r*.82,'#252525',1.3);
 if(profile==='柏林')return x?circle(r+4,'#172536',2)+circle(r*.72,rows[1]?.color||a.color,3):'<rect x="-5" y="-5" width="10" height="10" fill="white" stroke="'+a.color+'" stroke-width="2"/>';
 if(profile==='北京')return !x?circle(r,'#56585d',1.5):'<g color="#111" transform="scale('+((r+5)/10)+')">'+circle(10,'#111',1.9)+arrows+'<g transform="rotate(180)">'+arrows+'</g></g>';
 if(profile==='上海')return !x?circle(r,a.color,2.6):'<g transform="scale('+((r+5)/11)+')">'+circle(11,'#63676b',1.7)+'<path fill="#4d5258" d="M-8-2L-2-8V-4H6V-1H-8ZM8 2L2 8V4H-6V1H8Z"/></g>';
 if(profile==='港铁')return !x?circle(r,'#102748',2.7):'<rect x="-15" y="-9" width="30" height="18" rx="9" fill="white" stroke="#102748" stroke-width="3" transform="scale('+(r/7)+')"/>';
 if(profile==='暗夜')return circle(r+(x?5:1),'#101c32',2,a.color)+circle(x?r:r*.55,'white',1.5,'#101c32');
 if(profile==='极简')return x?circle(r+3,dark,2):circle(r,a.color,1.3);
 const tokyo=profile==='东京';
 if(!numbers)return x?circle(r+4,dark,2)+circle(r*.63,a.color,2):circle(r,a.color,2);
 const k=rows.length,w=tokyo?21:25;
 return '<g text-anchor="middle" font-weight="bold" font-family="Arial,sans-serif" transform="scale('+(r/7)+')">'+(k>1?'<rect x="'+(-w*k/2-1)+'" y="-11" width="'+(w*k+2)+'" height="22" fill="white" rx="11" stroke="#262f39" stroke-width="1.4"/>':'')+rows.map(({code,color,num},i)=>{
 const txt=(x,y,size,ink,str)=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+ink+'">'+esc(str)+'</text>';
 return '<g transform="translate('+((i-(k-1)/2)*w)+' 0)">'+(tokyo?circle(8.65,color,2.8)+txt(0,-.7,7,dark,code)+txt(0,6,7,dark,num):'<rect x="-12" y="-6.4" width="24" height="12.8" rx="6.4" fill="white" stroke="'+color+'" stroke-width="1.4"/><circle cx="-5.5" r="5.2" fill="'+color+'"/>'+txt(-5.5,2.6,code.length>1?6:8,'white',code)+txt(5,2.8,8,dark,num))+'</g>'
 }).join('')+'</g>'
}
function cityRows(id,l,x){
 return (x?linesAt(id):[l]).map(line=>({angle:tickAngle410(line,id),color:line.color,code:String(line.code).slice(0,3),num:String(S(id).num||String(line.p.filter(v=>v.s).findIndex(v=>v.s===id)+1).padStart(2,'0')).slice(0,3)}))
}


function tickAngle410(l,id){
 const i=l.p.findIndex(p=>p.s===id),q=l.p[i+1]||l.p[i-1],a=S(id),b=q?.s?S(q.s):q;
 return b?Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI:0
}
function hub410(p){
 if(p.icon==='none')return '';
 if(p.icon)return p.icon;
 if(D.geo)return '';
 if(/机场|航站楼|空港|airport|aerodrome/i.test(p.name))return 'air';
 return /火车站|高铁站|铁路站|铁路客站|动车站|railway station|train station|^(?!.*(?:汽车|公交|客运|地铁|加油|充电|总站|巴士|长途|客车|换乘|枢纽|汽车客运)).{2,8}站$/i.test(p.name)?'rail':''
}
function hubMark410(type,f){
 return '<svg width="'+f*1.13+'" height="'+f*1.13+'" viewBox="0 0 24 24"><rect x="1" y="1" width="22" height="22" rx="5" fill="#143c68" stroke="white"/>'+(type==='rail'?'<rect x="5.5" y="4" width="13" height="13" rx="3" fill="white"/><path d="M7.5 7h9v5h-9z" fill="#143c68"/><circle cx="9" cy="14.5" r="1"/><circle cx="15" cy="14.5" r="1"/><path d="M9 16l-3 4m9-4 3 4M8 19h8" stroke="white" stroke-width="1.6"/>':'<path fill="white" d="M11 5Q12 1 13 5L13.6 10 21 14V16L13.5 13.8 13 18 16 20V21L12 20 8 21V20L11 18 10.5 13.8 3 16V14L10.4 10Z"/>')+'</svg>'
}

function badgePlaces(l,used=[]){
 let ps=rawBadge52(l);if(D.geo||!ps.length)return ps;
 const obs=Object.values(D.stations).flatMap(p=>{let f=p.font||D.style.font,w=f*(p.name.length+(D.style.numbers?1.6:0)+(hub410(p)?1.5:0))/2+4;return [{x:p.x,y:p.y,w:13,h:13},{x:p.x+p.dx+(p.anchor==='start'?w:p.anchor==='end'?-w:0),y:p.y+p.dy,w,h:f*1.2}]});
 return ps.map(p=>{let w=Math.max(16,l.code.length*6+7);for(let r=0;r<=300;r+=12)for(let i=0;i<(r?16:1);i++){
 let q={x:p.x+r*Math.cos(i*Math.PI/8),y:p.y+r*Math.sin(i*Math.PI/8),w,h:14};
 if(!obs.concat(used).some(t=>Math.abs(q.x-t.x)<w+t.w+3&&Math.abs(q.y-t.y)<17+t.h)){used.push(q);return q}
 }return p})
}

