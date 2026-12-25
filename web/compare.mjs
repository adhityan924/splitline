export const channels = {
  Speed: {index:2,unit:'km/h',ticks:[0,100,200,300],max:360},
  Throttle: {index:3,unit:'%',ticks:[0,50,100],max:100},
  Brake: {index:4,unit:'%',ticks:[0,100],max:100},
  Gear: {index:5,unit:'',ticks:[1,4,8],max:8}
};

export const clamp = value => Math.min(1, Math.max(0,value));
export const meters = x => Math.round(x).toLocaleString('en-US');
export function lapTime(s) {
  const ms = Math.round(s*1000);
  return Math.floor(ms/60000)+':'+((ms%60000)/1000).toFixed(3).padStart(6,'0');
}
export function signed(seconds) {
  const ms = Math.round(seconds*1000);
  return (ms>0?'+':ms<0?'−':'')+(Math.abs(ms)/1000).toFixed(3);
}
export function paint(a,b) {
  const teams = {McLaren:'#f4770a', 'Red Bull':'#265ce7', Ferrari:'#e42a3c', Mercedes:'#008982'};
  const first = teams[a.team] || '#f4770a';
  if (a.team===b.team || [a.team,b.team].every(t=>['McLaren','Ferrari'].includes(t)))
    return [first,first===teams['Red Bull'] ? '#d94d89' : '#265ce7'];
  return [first,teams[b.team] || '#265ce7'];
}

function bracket(rows, value, axis) {
  let lo=0, hi=rows.length-1;
  while (hi-lo>1) {
    const mid=(lo+hi)>>1;
    if (rows[mid][axis]<=value) lo=mid;
    else hi=mid;
  }
  const a=rows[lo], b=rows[hi];
  return [a,b,clamp((value-a[axis])/(b[axis]-a[axis]) || 0)];
}

const mix=(a,b,t)=>a+(b-a)*t;

export function at(rows,fraction) {
  const [a,b,t]=bracket(rows,fraction,0);
  if (t===0) return a;
  if (t===1) return b;
  return a.map((v,i)=>{
    if (v==null || b[i]==null) return null;
    if (i>=4) return v;
    return mix(v,b[i],t);
  });
}

export function fractionAtTime(driver,time) {
  const [a,b,t]=bracket(driver.samples,time,1);
  return mix(a[0],b[0],t);
}

export function delta(pair,fraction) {
  const [a,b]=pair.map(driver=>at(driver.samples,fraction)[1]);
  return a==null || b==null ? null : b-a;
}

export function series(pair, count=600) {
  return Array.from({length:count+1},(_,i)=>{
    const fraction=i/count;
    const [a,b]=pair.map(driver=>at(driver.samples,fraction));
    const gap=a[1]==null || b[1]==null ? null : b[1]-a[1];
    return {fraction,a,b,gap};
  });
}

export function csv(session,pair) {
  const header=['distance_m'];
  for(const driver of pair) {
    for(const field of ['time_s','speed_kmh','throttle_pct','brake_pct','gear']) header.push(driver.code+'_'+field);
  }
  header.push(pair[1].code+'_minus_'+pair[0].code+'_s');
  const rows=series(pair,Math.ceil(session.length/10)).map(({fraction,a,b,gap})=>
    [fraction*session.length,...a.slice(1),...b.slice(1),gap]
      .map(n=>n==null?'':+n.toFixed(4)).join(','));
  return [header.join(','),...rows].join('\r\n')+'\r\n';
}

export function validate(session) {
  const {drivers,track,length,sectorFractions:cuts}=session;
  const ordered = rows => Array.isArray(rows) && rows.length>1 && rows[0][0]===0 &&
    rows.at(-1)[0]===1 && rows.every((r,i)=>!i || r[0]>rows[i-1][0]);
  if (!(Number.isFinite(length) && length>0 && cuts.length===2 && cuts[0]>0 && cuts[1]>cuts[0] && cuts[1]<1 &&
      ordered(track) && track.every(p=>p.length===3 && p.every(Number.isFinite)) && drivers.length>=2 &&
      new Set(drivers.map(d=>d.code)).size===drivers.length)) throw new Error('Incomplete session');
  for(const driver of drivers) {
    if(!ordered(driver.samples) || !driver.samples.every((p,i)=>p.length===6 && Number.isFinite(p[1]) &&
       (!i ? p[1]===0 : p[1]>driver.samples[i-1][1])) || !Number.isFinite(driver.time) ||
       driver.sectors.length!==3 || !driver.sectors.every(t=>Number.isFinite(t) && t>0) ||
       Math.abs(driver.sectors.reduce((a,b)=>a+b)-driver.time)>.0011 ||
       Math.abs(driver.samples.at(-1)[1]-driver.time)>.002) throw new Error('Invalid lap for '+driver.code);
  }
  return session;
}
