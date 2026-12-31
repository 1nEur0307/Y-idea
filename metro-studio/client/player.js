(()=>{
const audio=new Audio(),q=id=>document.getElementById(id),dock=q('bgm'),panel=q('soundPanel'),quick=q('quickPlay');
const symbols={play:'<path fill="currentColor" stroke="none" d="M6 3.8v16.4L20 12Z"/>',pause:'<path stroke-width="4" d="M8 5v14M16 5v14"/>',prev:'<path d="M5 5v14M19 5L8 12l11 7Z"/>',next:'<path d="M19 5v14M5 5l11 7-11 7Z"/>',sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14"/>',mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',close:'<path d="M6 6l12 12M18 6L6 18"/>',note:'<path d="M9 18V6l11-3v12M9 10l11-3"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="17" cy="15" rx="3" ry="2.5"/>',morning:'<path d="M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M12 3v4M4 8l2 2M20 8l-2 2"/>',day:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',night:'<path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z"/>'};
const ico=k=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+symbols[k]+'</svg>';
const btn=(id,k,label)=>'<button id="'+id+'" aria-label="'+label+'" title="'+label+'">'+ico(k)+'</button>';
const read=(k,d)=>{try{return localStorage.getItem('guihui-'+k)??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem('guihui-'+k,v)}catch{}};
let enabled=read('music','on')!=='off',vol=Math.max(0,Math.min(100,Number(read('volume','22'))||0)),last=vol||22,starting=false;
const parts=['清晨','午后','夜晚'],tracks=[{name:'☾',artist:'沙皮',url:'/music-43.mp3',duration:215}],lists={};
const winter=[tracks[0],{name:'候车室的雨',artist:'轨绘 · 原创',url:'/winter0.ogg',duration:96},{name:'冬江微光',artist:'轨绘 · 原创',url:'/winter1.ogg',duration:96}];
for(const m of [12,1,2])lists[m+'-2']=winter;
let follow=true,period=0,list=tracks,idx=0;
audio.preload='none';audio.volume=vol/100;audio.loop=true;
panel.innerHTML='<div class="playerBar"><b>随听歌单</b><span id="localTime"></span>'+btn('dismissMusic','close','收起播放器')+'</div>'+
'<div class="nowPlaying"><div class="moonCover"><svg viewBox="0 0 96 96"><circle fill="#fff4cf" cx="61" cy="29" r="15"/><path fill="#475baa" d="M0 49L20 36 39 46 49 39 85 57 96 46V96H0Z"/><path fill="#162856" d="M0 60L27 47 52 57 81 49 96 54V96H0Z"/><path stroke="#091836" stroke-width="4" d="M0 80L96 60M14 77v19m54-31v31"/><g transform="rotate(-12 45 66)"><rect x="4" y="61" width="74" height="10" rx="4" fill="#e7efff"/><path stroke="#ec7356" stroke-width="2" d="M4 69h73"/><path stroke="#294378" stroke-width="4" stroke-dasharray="5 2" d="M9 65h64"/></g></svg></div><div class="trackInfo"><strong id="songName"></strong><span id="artist"></span><div class="transport">'+btn('prevSong','prev','上一首')+btn('toggleSong','play','播放')+btn('nextSong','next','下一首')+'</div></div></div>'+
'<div class="playerBar"><small id="elapsed"></small><input type="range" id="songSeek" aria-label="播放进度" min="0" step=".1" value="0"><small id="duration"></small></div>'+
'<div class="playerBar">'+btn('muteSong','sound','静音')+'<input type="range" id="songVolume" aria-label="背景音乐音量" min="0" max="100"><small id="volText"></small></div>'+
'<div class="playerBar season"><select id="monthList" aria-label="歌单月份">'+Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+' 月歌单</option>').join('')+'</select><button id="followClock">跟随时间</button></div>'+
'<div class="periods">'+parts.map((s,i)=>'<button>'+ico(['morning','day','night'][i])+s+'</button>').join('')+'</div><div id="songList"></div>';
const seek=q('songSeek'),slider=q('songVolume'),month=q('monthList'),tabs=[...panel.querySelectorAll('.periods button')];
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
function progress(){let d=audio.duration||list[idx].duration;seek.max=d;seek.value=audio.currentTime;q('elapsed').textContent=clock(audio.currentTime);q('duration').textContent=clock(d)}
function paint(){
 const on=enabled&&(starting||!audio.paused);
 for(const b of [quick,q('toggleSong')]){b.innerHTML=ico(on?'pause':'play');b.title=on?'暂停背景音乐':'播放背景音乐';b.setAttribute('aria-label',b.title)}
 dock.setAttribute('aria-pressed',String(on));dock.innerHTML=ico('note')+'<span>'+list[idx].name+' · '+list[idx].artist+'</span>';
 q('songName').textContent=list[idx].name;q('artist').textContent=list[idx].artist;
 q('prevSong').disabled=q('nextSong').disabled=list.length<2;
 q('songList').innerHTML=(list===winter?'<small>冬夜 · 三首循环</small>':'')+list.map((t,i)=>'<button data-song="'+i+'">'+(idx===i?ico(on?'pause':'play'):i+1)+'<span>'+t.name+' · '+t.artist+'</span><small>'+clock(t.duration)+'</small></button>').join('')+(list===tracks?'<small>通用曲目 · 暂无本时段专属歌曲</small>':'');
 progress()
}
let filmOpen=false;
document.addEventListener('filmOpen62',()=>{filmOpen=true;audio.muted=true});
document.addEventListener('filmClose62',()=>{filmOpen=false;audio.muted=false});
async function play(){
if(filmOpen)return;
 if(!enabled||starting||!audio.paused)return;
 if(!audio.src)audio.src=list[idx].url;
 starting=true;paint();try{await audio.play()}catch(e){if(e.name==='NotSupportedError')show('背景音乐加载失败，请重试')}finally{starting=false;paint()}
}
function toggle(){enabled=audio.paused&&!starting;save('music',enabled?'on':'off');if(enabled)play();else{audio.pause();paint()}}
function volume(v){vol=v;if(v)last=v;audio.volume=v/100;slider.value=v;save('volume',String(v));q('volText').textContent=v+'%';const m=q('muteSong');m.innerHTML=ico(v?'sound':'mute');m.title=v?'静音':'恢复音量';m.setAttribute('aria-label',m.title)}
function switchSong(i){starting=false;idx=(i+list.length)%list.length;audio.src=list[idx].url;audio.loop=list.length===1;paint();if(enabled)play()}
function schedule(){
 const now=new Date(),h=now.getHours();q('localTime').textContent=now.toTimeString().slice(0,5);
 if(follow){month.value=now.getMonth()+1;period=h<6||h>=18?2:h<12?0:1}
 tabs.forEach((b,i)=>b.classList.toggle('on',i===period));q('followClock').classList.toggle('on',follow);
 const next=lists[month.value+'-'+period]||tracks;
 if(next!==list){const current=list[idx];list=next;if(audio.src&&list.includes(current)){idx=list.indexOf(current);audio.loop=list.length===1;paint()}else switchSong(0)}
}
month.onchange=()=>{follow=false;schedule()};tabs.forEach((b,i)=>b.onclick=()=>{follow=false;period=i;schedule()});
q('followClock').onclick=()=>{follow=true;schedule()};
q('songList').onclick=e=>{const b=e.target.closest('[data-song]');if(!b)return;if(+b.dataset.song===idx)toggle();else{enabled=true;save('music','on');switchSong(+b.dataset.song)}};
quick.onclick=q('toggleSong').onclick=toggle;q('prevSong').onclick=()=>switchSong(idx-1);q('nextSong').onclick=()=>switchSong(idx+1);
audio.onended=()=>switchSong(idx+1);slider.oninput=()=>volume(+slider.value);q('muteSong').onclick=()=>volume(vol?0:last);
seek.oninput=()=>{if(!audio.src)audio.src=list[idx].url;audio.currentTime=+seek.value;q('elapsed').textContent=clock(+seek.value)};
audio.ontimeupdate=audio.onloadedmetadata=progress;audio.onpause=paint;
function begin(e){if(e.target.closest?.('#soundPanel,#musicDock')||!enabled)return;play()}
for(const ev of ['click','keydown'])document.addEventListener(ev,begin,true);
audio.onplaying=()=>{for(const ev of ['click','keydown'])document.removeEventListener(ev,begin,true);paint()};
function openPanel(open){panel.hidden=!open;dock.setAttribute('aria-expanded',String(open));if(open)schedule()}
dock.onclick=()=>openPanel(panel.hidden);q('dismissMusic').onclick=()=>openPanel(false);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#musicDock,#soundPanel'))openPanel(false)});
document.addEventListener('keydown',e=>{if(!panel.hidden&&(e.key==='Escape'||panel.contains(e.target))){e.stopPropagation();if(e.key==='Escape'){openPanel(false);dock.focus()}}},true);
volume(vol);schedule();paint();setInterval(schedule,30000)
})();
