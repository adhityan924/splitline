import {at,clamp,channels,meters,series} from './compare.mjs';

const $ = id=>document.getElementById(id);
const round = n=>+n.toFixed(2);
const point = (x,y)=>round(x)+' '+round(y);
const stroke = (d,c,w,extra='')=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="none" '+extra+'/>';
const text = (x,y,msg,anchor='middle',fill='#707780',weight=450)=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="11" font-weight="'+weight+'" fill="'+fill+'">'+msg+'</text>';
const circle = (x,y,r,fill,border='none',w=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+border+'" stroke-width="'+w+'"/>';
const frame=(w,h,markup)=>'<svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 '+w+' '+h+'">'+markup+'</svg>';

function geometry(data,width,height) {
  const angle={monza:-1.16,silverstone:-1.28,spa:1.15}[data.id];
  const c=Math.cos(angle),s=Math.sin(angle);
  const coords=data.track.map(([f,x,y])=>[f,x*c-y*s,-x*s-y*c]);
  const bounds=axis=>{
    const list=coords.map(p=>p[axis]);
    const min=Math.min(...list),max=Math.max(...list);
    return [(min+max)/2,max-min];
  };
  const [cx,w]=bounds(1),[cy,h]=bounds(2);
  const scale=Math.min((width-72)/w,(height-56)/h);
  return coords.map(([f,x,y])=>[f,width/2+(x-cx)*scale,height/2+(y-cy)*scale]);
}

function circuit(session,pair,mode) {
  const svg=$('circuitSvg'),w=svg.clientWidth,h=svg.clientHeight;
  const route=geometry(session,w,h);
  const cuts=[0,...session.sectorFractions,1];
  const path='M'+route.map(([,x,y])=>point(x,y)).join('L')+'Z';
  let map=stroke(path,'white',13,'stroke-linejoin="round"')+stroke(path,'#252a31',9,'stroke-linejoin="round"');
  const segments={'var(--a)':'','var(--b)':'','#bdc1c6':''};
  for (let i=1;i<route.length;i++) {
    const [f,x,y]=route[i],p=route[i-1];
    const sector=cuts.findIndex(end=>end>=f)-1;
    const [a,b]=pair.map(d=>mode==='Sector winner' ? -d.sectors[sector] : at(d.samples,(f+p[0])/2)[2]);
    const color=a==null || b==null || a===b ? '#bdc1c6':a>b?'var(--a)':'var(--b)';
    segments[color]+='M'+point(p[1],p[2])+'L'+point(x,y);
  }
  for (const [color,d] of Object.entries(segments)) if(d) map+=stroke(d,color,5.6,'stroke-linecap="round"');
  const [,x,y]=route[0];
  map+='<g transform="translate('+round(x-7)+' '+round(y-7)+')"><rect width="14" height="14" rx="2" fill="white" stroke="#1a1c1f"/>';
  for(let j=0;j<4;j++)for(let i=0;i<4;i++)if((i+j)%2===0)
    map+='<rect x="'+i*3.5+'" y="'+j*3.5+'" width="3.5" height="3.5" fill="#191b20"/>';
  map+='</g>';
  for(let j=0;j<3;j++) {
    const f=(cuts[j]+cuts[j+1])/2;
    const [,mx,my]=at(route,f);
    let best=0, tx=mx, ty=my;
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8,u=mx+Math.cos(a)*30,v=my+Math.sin(a)*26;
      const clear=Math.min(u-9,w-u-9,v-5,h-v-5,...route.map(p=>Math.hypot(u-p[1],v-p[2])));
      if(clear>best){best=clear;tx=u;ty=v}
    }
    map+=stroke('M'+point(mx,my)+'L'+point(tx,ty),'#9198a2',1);
    map+=circle(mx,my,3,'white','#191b20',1.4);
    map+='<rect x="'+(tx-13)+'" y="'+(ty-9)+'" width="26" height="18" rx="5" fill="#fff" stroke="#d8dde2"/>';
    map+=text(tx,ty+4,'S'+(j+1),'middle','#444a54',640);
  }
  svg.setAttribute('viewBox','0 0 '+w+' '+h);
  svg.innerHTML=map+'<g id="tracker">'+circle(0,0,13,'#171a2030')+circle(0,0,9,'#16191c','white',2.5)+circle(0,0,4,'#c4f943')+'</g>';
  return route;
}

function linePath(rows,value,x,y,step=false) {
  let d='',start=true;
  for(const row of rows) {
    const v=value(row);
    if(v==null){start=true;continue}
    const px=x(row.fraction),py=y(v);
    if(!start && step) d+='H'+round(px);
    d+=(start?'M':'L')+point(px,py);
    start=false;
  }
  return d;
}

const left=42,right=13;
function drawGraph(id,rows,session,channel) {
  const el=$(id),w=el.clientWidth,h=el.clientHeight;
  const main=id==='primary',top=main?23:9,bottom=h-(main?11:25);
  const {index,max,ticks}=channels[channel];
  const values=rows.map(r=>r.gap).filter(Number.isFinite);
  const step=Math.max(.05,Math.ceil((Math.max(...values)-Math.min(...values))*5)/10);
  const low=main?0:Math.floor(Math.min(...values)/step)*step;
  const high=main?max:Math.max(step,Math.ceil(Math.max(...values)/step)*step);
  const x=f=>left+f*(w-left-right);
  const y=v=>bottom-(bottom-top)*(v-low)/(high-low);
  const labelValues=main?ticks:Array.from({length:Math.round((high-low)/step)+1},(_,i)=>low+i*step);
  let body='';
  for(const v of labelValues){
    const label=main?v:Math.abs(v)<.001?'0':(v>0?'+':'')+v.toFixed(step<.1?2:1);
    body+=text(left-10,y(v)+4,label,'end');
    body+=stroke('M'+point(left,y(v))+'H'+x(1),!main&&Math.abs(v)<.001?'#9299a2':'#e7e9ec',1);
  }
  for(let i=0;i<session.length;i+=w<520?2000:1000){
    const px=x(i/session.length);
    if(i>0)body+=stroke('M'+point(px,top)+'V'+bottom,'#eef0f2',1);
    if(!main && x(1)-px>68)body+=text(px,h-4,i===0?'0':meters(i));
  }
  if(!main)body+=text(x(1)+7,h-4,meters(session.length)+' m','end');
  const ends=[0,...session.sectorFractions,1];
  for(let j=0;j<3;j++){
    if(j)body+=stroke('M'+point(x(ends[j]),top)+'V'+bottom,'#bbc0c8',1,'stroke-dasharray="4 4"');
    if(main)body+=text(x((ends[j]+ends[j+1])/2),13,'S'+(j+1),'middle','#747c86',580);
  }
  if(main){
    for(const key of ['b','a']) {
      const d=linePath(rows,r=>r[key][index],x,y,index>=4);
      body+=stroke(d,'var(--'+key+')',2.1,'stroke-linejoin="round" stroke-linecap="round" opacity=".94"');
    }
  }else{
    const zero=y(0);
    const d=linePath(rows,r=>r.gap,x,y);
    for(const [key,from,size] of [['a',top-2,zero-top+2],['b',zero,bottom-zero+2]]) {
      body+='<clipPath id="clip'+key+'"><rect x="0" y="'+from+'" width="'+w+'" height="'+size+'"/></clipPath>';
      body+='<g clip-path="url(#clip'+key+')"><path d="'+d+'L'+x(1)+' '+zero+'H'+x(0)+'Z" fill="var(--'+key+')" opacity=".12"/>';
      body+=stroke(d,'var(--'+key+')',2.1)+'</g>';
    }
  }
  el.innerHTML=frame(w,h,body+'<g class="cursor"></g>');
  const cursor=el.querySelector('.cursor');
  return (fraction,readings)=>{
    const px=x(fraction);
    let markup=stroke('M'+point(px,main?14:1)+'V'+bottom,'#202226',1.25);
    if(main){
      const tx=Math.max(34,Math.min(w-34,px));
      markup+='<rect x="'+(tx-32)+'" width="64" height="19" rx="5" fill="#1b1d21"/>';
      markup+=text(tx,13,meters(fraction*session.length)+' m','middle','white',590);
      readings.forEach((p,i)=>{
        if(p[index]!=null)markup+=circle(px,y(p[index]),4.2,'white',i?'var(--b)':'var(--a)',2.4);
      });
    }else{
      const gap=readings[1][1]-readings[0][1];
      markup+=circle(px,y(gap),4.8,gap>=0?'var(--a)':'var(--b)','white',2);
    }
    cursor.innerHTML=markup;
  };
}

export function plots(session,pair,channel,mode) {
  const route=circuit(session,pair,mode);
  const rows=series(pair,900);
  const graph=drawGraph('primary',rows,session,channel);
  const gap=drawGraph('secondary',rows,session,channel);
  return (fraction,readings)=>{
    const [,x,y]=at(route,fraction);
    $('tracker').setAttribute('transform','translate('+point(x,y)+')');
    graph(fraction,readings);
    gap(fraction,readings);
  };
}

export function linkScrubbing(getSession,seek) {
  for(const id of ['primary','secondary','circuitSvg']){
    const el=$(id);
    const move=e=>{
      const rect=el.getBoundingClientRect(),x=e.clientX-rect.left;
      if(id!=='circuitSvg') return seek(clamp((x-left)/(rect.width-left-right)));
      const y=e.clientY-rect.top;
      const path=geometry(getSession(),rect.width,rect.height);
      const distance=p=>Math.hypot(x-p[1],y-p[2]);
      seek(path.reduce((a,b)=>distance(b)<distance(a)?b:a)[0]);
    };
    el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);move(e)};
    el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)) move(e)};
  }
}
