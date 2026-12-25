import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {at,csv,delta,fractionAtTime,lapTime,paint,series,validate} from './web/compare.mjs';

const races=['monza','silverstone','spa'].map(id=>validate(JSON.parse(readFileSync(new URL('./web/data/'+id+'.json',import.meta.url)))));
const monza=races[0];
const pair=['NOR','VER'].map(code=>monza.drivers.find(d=>d.code===code));
const near=(a,b,tolerance=1e-5)=>assert.ok(Math.abs(a-b)<tolerance,a+' differs from '+b);

test('Monza leader switches between S1 and S2 and wins by 695 ms',()=>{
  assert.equal(lapTime(pair[0].time),'1:19.327');
  assert.equal(lapTime(pair[1].time),'1:20.022');
  [0,...monza.sectorFractions,1].forEach((f,i)=>near(delta(pair,f),[0,-.100,.268,.695][i]));
});

test('all driver clocks are invertible and stop at lap boundaries',()=>{
  for(const s of races) for(const driver of s.drivers) {
    for(let i=0;i<=100;i++) near(fractionAtTime(driver,at(driver.samples,i/100)[1]),i/100);
    assert.equal(fractionAtTime(driver,-1),0);
    assert.equal(fractionAtTime(driver,driver.time+1),1);
  }
});

test('each pair preserves the recorded gap at every sector and reverses the sign on swap',()=>{
  for(const s of races) for(const a of s.drivers) for(const b of s.drivers){
    if(a===b)continue;
    assert.notEqual(...paint(a,b));
    [0,...s.sectorFractions,1].forEach((f,i)=>{
      const cumulative=d=>d.sectors.slice(0,i).reduce((x,y)=>x+y,0);
      near(delta([a,b],f),cumulative(b)-cumulative(a),.0011);
      near(delta([a,b],f),-delta([b,a],f));
    });
  }
});

test('a null sample leaves a break instead of a zero-speed reading',()=>{
  const driver=monza.drivers.find(d=>d.code==='PIA');
  const k=driver.samples.findIndex(row=>row[2]===null);
  const gap=driver.samples[k];
  assert.equal(at(driver.samples,gap[0])[2],null);
  assert.equal(at(driver.samples,(gap[0]+driver.samples[k+1][0])/2)[2],null);
  assert.ok(series([driver,pair[0]]).some(row=>row.a[2]==null));
});

test('CSV uses SI distance, explicit reference, missing cells and exact endpoints',()=>{
  const spa=races[2], drivers=[spa.drivers[0],spa.drivers[4]];
  const lines=csv(spa,drivers).trim().split('\r\n');
  assert.equal(lines.length,703);
  assert.ok(lines[0].endsWith('NOR_minus_VER_s'));
  assert.equal(lines.at(-1).split(',')[0],'7004');
  assert.equal(lines.at(-1).split(',').at(-1),'0.822');
  assert.ok(lines.some(line=>line.includes(',,')));
  assert.ok(lines.every(line=>line.split(',').length===12));
});

test('invalid ordering and missing drivers cannot become a plotted comparison',()=>{
  assert.throws(()=>validate({...monza,drivers:[]}));
  assert.throws(()=>validate({...monza,drivers:[pair[0],pair[0]]}));
  assert.throws(()=>validate({...monza,track:monza.track.slice().reverse()}));
  assert.throws(()=>validate({...monza,drivers:[pair[0],{...pair[1],time:12}]}));
});

test('incomplete timing and track coordinates fail before rendering',()=>{
  for(const field of ['time','sectors','samples','track']){
    const session=structuredClone(monza);
    const driver=session.drivers[0];
    if(field==='time')delete driver.time;
    if(field==='sectors')driver.sectors[1]+=1;
    if(field==='samples')driver.samples[0][1]=-.1;
    if(field==='track')session.track[1][2]=null;
    assert.throws(()=>validate(session),/Invalid lap|Incomplete session/);
  }
});
