import {car} from './car.mjs';
import {at,channels,clamp,csv,fractionAtTime,lapTime,meters,paint,signed,validate} from './compare.mjs';
import {plots,linkScrubbing} from './plots.mjs';

const $=id=>document.getElementById(id);
const symbols={
  down:'M6 9l6 6 6-6',close:'M5 5l14 14M5 19 19 5',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 16v-5m0-4v.5',
  download:'M3 15v5h18v-5M12 3v12m-5-5 5 5 5-5',
  swap:'M3 7h17l-4-4m5 14H4l4 4',play:'M6 3l14 9-14 9Z',
  pause:'M6 4h4v16H6ZM14 4h4v16h-4Z',
  start:'M5 5v14M19 5 9 12l10 7Z',end:'M19 5v14M5 5l10 7-10 7Z'
};
function icon(name) {
  const fill=['play','pause','start','end'].includes(name)?'currentColor':'none';
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+fill+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="'+symbols[name]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const events={monza:'Italian Grand Prix',silverstone:'British Grand Prix',spa:'Belgian Grand Prix'};
const flag=id=>'<span class="flag '+id+'" aria-hidden="true"></span>';
const escapeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const short=(d,i)=>'<span class="code" style="--color:var(--'+(i?'b':'a')+')">'+escapeText(d.code)+'</span>';
let session,pair,renderPlots,revision=0,channel='Speed',mode='Speed advantage';
let fraction=.41,rate=1,playing=false,frame,previous;
const params=new URLSearchParams(location.search);

function addButton(parent,html,onClick,pressed) {
  const button=document.createElement('button');
  button.innerHTML=html;
  button.onclick=onClick;
  if(pressed!==undefined)button.setAttribute('aria-pressed',pressed);
  parent.append(button);
  return button;
}

let openMenu;
function closeMenus(restoreFocus=false) {
  if (!openMenu) return;
  const {trigger,menu}=openMenu;
  menu.hidden=true;
  trigger.setAttribute('aria-expanded',false);
  if(restoreFocus) trigger.focus();
  openMenu=null;
}
function popup(id,menuId,choices) {
  const trigger=$(id),menu=$(menuId);
  trigger.onclick=()=>{
    const visible=!menu.hidden;
    closeMenus();
    if(visible)return;
    if(id!=='rate') pause();
    menu.replaceChildren();
    for(const [html,selected,select] of choices()) {
      addButton(menu,html,()=>{closeMenus(true);select()},selected);
    }
    menu.hidden=false;
    trigger.setAttribute('aria-expanded',true);
    openMenu={trigger,menu};
    (menu.querySelector('[aria-pressed=true]')||menu.firstElementChild)?.focus({preventScroll:true});
  };
  menu.onkeydown=e=>{
    if(!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    const next=e.key==='ArrowDown' ? e.target.nextElementSibling||menu.firstElementChild :
      e.target.previousElementSibling||menu.lastElementChild;
    next.focus();
  };
}
function outside(e) {
  if(openMenu && !openMenu.trigger.contains(e.target) && !openMenu.menu.contains(e.target))closeMenus();
}
document.addEventListener('pointerdown',outside);
document.addEventListener('focusin',outside);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')closeMenus(true);
  if(e.code==='Space' && session && !e.repeat && !$('workspace').hidden && !$('about').open &&
    !e.target.closest('button,a,input')){e.preventDefault();togglePlay()}
});

function pause() {
  if(!playing)return;
  playing=false;
  cancelAnimationFrame(frame);
  $('play').firstElementChild.innerHTML=icon('play');
  $('play').setAttribute('aria-label','Play');
  $('play').title='Play';
}
function tick(now) {
  const elapsed=at(pair[0].samples,fraction)[1]+(now-previous)*rate/1000;
  previous=now;
  fraction=fractionAtTime(pair[0],elapsed);
  update();
  if(fraction>=1)pause();
  else frame=requestAnimationFrame(tick);
}
function togglePlay() {
  if(playing)return pause();
  if(fraction>=1)fraction=0;
  playing=true;
  previous=performance.now();
  $('play').firstElementChild.innerHTML=icon('pause');
  $('play').setAttribute('aria-label','Pause');
  $('play').title='Pause';
  frame=requestAnimationFrame(tick);
}
function seek(f) {
  pause();
  fraction=clamp(f);
  update();
}
$('play').onclick=togglePlay;
$('restart').onclick=()=>seek(0);
$('finish').onclick=()=>seek(1);
$('distance').oninput=e=>seek(e.target.value/10000);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
linkScrubbing(()=>session,seek);
popup('rate','rates',()=>[.25,.5,1,2,4].map(n=>[n+'×',rate===n,()=>{
  rate=n;
  $('rate').firstElementChild.textContent=n+'×';
}]));

function update() {
  const readings=pair.map(d=>at(d.samples,fraction));
  const m=meters(fraction*session.length)+' m';
  $('metres').textContent=m;
  $('rail').style.setProperty('--progress',(fraction*100)+'%');
  $('distance').value=fraction*10000;
  $('distance').setAttribute('aria-valuetext',m+' of '+session.length+' m');
  const {index}=channels[channel];
  readings.forEach((r,i)=>{
    $('value'+i).textContent=r[index]==null?'N/A':index===4?(r[index]?'On':'Off'):Math.round(r[index]);
  });
  const gap=readings[1][1]-readings[0][1];
  const winner=gap>0?0:1;
  $('lead').innerHTML=Math.abs(gap)<.0005?'Even':short(pair[winner],winner)+' ahead by '+Math.abs(gap).toFixed(3)+' s';
  renderPlots(fraction,readings);
}
function redraw() {
  if(!session || $('workspace').hidden)return;
  renderPlots=plots(session,pair,channel,mode);
  update();
}
new ResizeObserver(redraw).observe($('analysis'));
popup('mapMode','modes',()=>['Speed advantage','Sector winner'].map(value=>[value,mode===value,()=>{
  mode=value;
  $('mapMode').firstElementChild.textContent=mode;
  redraw();
}]));
function setChannel(value) {
  channel=value;
  for(const btn of $('channels').children)btn.setAttribute('aria-pressed',value===btn.textContent);
  const unit=channel==='Brake'?'on/off':channels[channel].unit;
  $('readings').innerHTML='<h2>'+channel+(unit?' <small>('+unit+')</small>':'')+'</h2><div class="values">'+
    pair.map((d,i)=>'<span>'+short(d,i)+'<b id="value'+i+'"></b></span>').join('')+'</div>';
  redraw();
}
for(const metric of Object.keys(channels))addButton($('channels'),metric,()=>setChannel(metric));

function showPair() {
  const colors=paint(...pair);
  const best=Math.min(...pair.map(d=>d.time));
  pair.forEach((d,i)=>{
    document.documentElement.style.setProperty(i?'--b':'--a',colors[i]);
    const faster=d.time===best;
    const driver=$('driver'+i);
    driver.setAttribute('aria-label','Change driver '+(i+1)+', '+d.name);
    driver.innerHTML='<span><span class="name">'+escapeText(d.name)+'<i>'+icon('down')+'</i></span>'+
      '<small><span class="team">'+escapeText(d.team)+'</span>Lap '+d.lap+'</small></span>'+
      '<span class="car">'+car(d.team,d.number,'entry'+i)+'</span>'+
      '<span class="result"><b>'+lapTime(d.time)+'</b><small class="'+(faster?'win':'')+'">'+
      (faster?(pair[0].time===pair[1].time?'Equal':'Faster lap'):signed(d.time-best)+' s')+'</small></span>';
  });
  $('legend').innerHTML=pair.map(short).join('');
  const cuts=[0,...session.sectorFractions,1];
  const table=$('sectorTable');
  table.innerHTML='<div><label>Splits (s)</label>'+pair.map(short).join('')+'</div>';
  let gain=0,largest=0;
  for(let i=0;i<3;i++){
    const times=pair.map(d=>d.sectors[i]);
    const change=times[1]-times[0];
    if(Math.abs(change)>Math.abs(gain)){gain=change;largest=i}
    const timesHTML=times.map(t=>'<span class="'+(t===Math.min(...times)?'best':'')+'">'+t.toFixed(3)+'</span>').join('');
    const button=addButton(table,'<label>Sector '+(i+1)+'</label>'+timesHTML,()=>seek(cuts[i+1]));
    button.title='Jump to the end of sector '+(i+1);
    button.setAttribute('aria-label',button.title+'. '+pair.map(d=>d.code+' '+d.sectors[i]+' seconds').join(', '));
  }
  const gaps=pair[0].gapCount+pair[1].gapCount;
  $('hint').textContent=pair[gain>0?0:1].code+' gained '+Math.abs(gain).toFixed(3)+' s in sector '+(largest+1)+', the largest split.'+
    (gaps?' '+gaps+' telemetry gap'+(gaps===1?'':'s')+'.':'');
  $('rail').innerHTML=session.sectorFractions.map(f=>'<span style="left:'+f*100+'%"></span>').join('');
  $('total').textContent='/ '+meters(session.length)+' m';
  params.set('event',session.id);
  params.set('drivers',pair.map(d=>d.code).join('-'));
  history.replaceState(null,'','?'+params);
  setChannel(channel);
}

function overtake() {
  const cars=[...document.querySelectorAll('#pair .car')];
  const boxes=cars.map(car=>car.getBoundingClientRect());
  cars.forEach((car,i)=>{
    const from=boxes[1-i],to=boxes[i];
    const dx=from.left-to.left+(from.width-to.width)/2;
    const dy=from.top-to.top+(from.height-to.height)/2;
    const stacked=Math.abs(dy)>Math.abs(dx);
    const lane=i?-1:1;
    const x=dx/2+(stacked?lane*to.width*.75:0);
    const y=dy/2+(stacked?0:lane*to.height*.55);
    car.classList.add('passing');
    const pass=car.animate([
      {transform:`translate(${dx}px,${dy}px)`},
      {transform:`translate(${x}px,${y}px) scale(.76)`},
      {transform:'translate(0,0)'}
    ],{duration:610,easing:'cubic-bezier(.43,0,.25,1)'});
    pass.onfinish=()=>car.classList.remove('passing');
  });
}
function select(d,i) {
  pause();
  const swap=pair[1-i]===d;
  if(swap)pair.reverse();
  else pair[i]=d;
  if($('workspace').hidden)switchPage(false);
  showPair();
  if(swap&&!matchMedia('(prefers-reduced-motion:reduce)').matches)overtake();
}
for(const i of [0,1])popup('driver'+i,'menu'+i,()=>session.drivers.map(d=>[
  '<span>'+escapeText(d.name)+'</span><small>'+lapTime(d.time)+'</small>',pair[i]===d,()=>select(d,i)
]));
$('swap').onclick=()=>select(pair[1],0);

function ranking() {
  const rows=session.drivers.map(d=>'<tr><td>P'+d.position+'</td><td>'+escapeText(d.name)+'</td><td>'+escapeText(d.team)+
    '</td><td>'+d.lap+'</td><td>'+escapeText(d.compound||'Unknown')+'</td><td><b>'+lapTime(d.time)+'</b></td><td>'+
    (d.position===1?'Fastest':signed(d.time-session.drivers[0].time))+'</td><td></td></tr>');
  $('coverage').textContent=session.drivers.length+' selected Q3 drivers · Official qualifying order';
  $('table').innerHTML='<table><thead><tr>'+['Pos','Driver','Team','Lap','Tyre','Time','Gap (s)','Compare'].map(s=>'<th>'+s+'</th>').join('')+
    '</tr></thead><tbody>'+rows.join('')+'</tbody></table>';
  $('table').querySelectorAll('tbody tr').forEach((row,j)=>{
    for(const i of [0,1]) {
      const btn=addButton(row.lastElementChild,'Driver '+(i+1),()=>select(session.drivers[j],i));
      btn.setAttribute('aria-label','Select '+session.drivers[j].name+' as driver '+(i+1));
    }
  });
}
function switchPage(results) {
  pause();
  $(results?'results':'compare').setAttribute('aria-current','page');
  $(results?'compare':'results').removeAttribute('aria-current');
  $('ranking').hidden=!results;
  $('workspace').hidden=results;
  if(results)ranking();
  else redraw();
}
$('back').onclick=$('compare').onclick=()=>{if(session)switchPage(false)};
$('results').onclick=()=>{if(session)switchPage(true)};

async function load(id,codes=[]) {
  const request=++revision;
  pause();
  $('status').hidden=false;
  $('status').firstElementChild.textContent='Loading '+events[id]+'…';
  $('retry').hidden=true;
  try{
    const res=await fetch('data/'+id+'.json');
    if(!res.ok)throw new Error('Session not found');
    const data=validate(await res.json());
    if(request!==revision)return;
    session=data;
    const driver=code=>session.drivers.find(d=>d.code===code);
    const a=driver(codes[0]) || session.drivers[0];
    const b=driver(codes[1]) || driver(id==='spa'?'LEC':'VER');
    pair=[a,b && a!==b ? b : session.drivers.find(d=>d!==a)];
    fraction=id==='spa' ? .55 : .41;
    $('eventName').textContent=session.event;
    $('flag').className='flag '+id;
    $('circuit').textContent=session.circuit;
    $('status').hidden=true;
    $('export').disabled=false;
    if($('ranking').hidden)$('workspace').hidden=false;
    else ranking();
    showPair();
  }catch(error){
    if(request!==revision)return;
    console.error(error);
    $('status').hidden=false;
    $('status').firstElementChild.textContent='Cannot open '+events[id]+'. '+(session?'Previous session kept.':'Check the session files.');
    $('retry').hidden=false;
    $('retry').onclick=()=>load(id,codes);
  }
}
popup('event','events',()=>Object.entries(events).map(([id,name])=>[flag(id)+name,session?.id===id,()=>load(id)]));
$('notes').onclick=()=>{
  pause();
  $('aboutEvent').textContent=session?session.event+' · '+session.date+' · fastest recorded Q3 laps for selected teams.':'Historical qualifying data';
  $('quality').textContent=session?pair.map(d=>d.code+' · '+d.gapCount+' gaps over 0.8 s · '+meters(d.rawLength)+' m integrated').join(' / '):'';
  const link=document.createElement('a');
  link.href='https://openf1.org/docs/';
  link.target='_blank';link.rel='noopener';link.textContent='OpenF1 documentation';
  $('source').replaceChildren(link,session?' · Session '+session.sessionKey:'');
  $('about').showModal();
};
$('export').onclick=()=>{
  const a=document.createElement('a');
  const file=new Blob([csv(session,pair)],{type:'text/csv;charset=utf-8'});
  a.href=URL.createObjectURL(file);
  a.download=[session.id,...pair.map(d=>d.code)].join('-')+'.csv';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
const id=params.get('event');
load(Object.hasOwn(events,id)?id:'monza',params.get('drivers')?.split('-'));
