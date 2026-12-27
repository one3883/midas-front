// Run from midas. All art stays in the ignored local report.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import { runnerImport } from 'vite';
import { roster, zones, packs } from './field-plan.mjs';
import { writeGuide } from './field-report.mjs';

const out = 'field-guide.local/';
fs.mkdirSync(out, {recursive:true});
const raw = JSON.parse(execFileSync('powershell.exe', ['-NoProfile','-NonInteractive','-Command',
  fs.readFileSync('scripts/field-sheets.ps1','utf8')], { encoding:'utf8', maxBuffer: 48*1024*1024 }));
const sheets = new Map(raw.map(x=>[x.key,x]));
assert.equal(raw.length,sheets.size);
const decoded = new Map(), excluded = [], units = {};
const grid = /^(tf\/(elemental|monster[1-4]|orc[12]|wizard)|a1\/.*|a2\/.*8sheet)$/;
for (const r of roster) {
  const {sheet, slot, strip} = r;
  const src = sheets.get(sheet);
  assert.ok(src, sheet);
  if (!decoded.has(sheet)) decoded.set(sheet, PNG.sync.read(Buffer.from(src.png,'base64')));
  const im = decoded.get(sheet);
  const many = grid.test(sheet);
  const [w,h,y,count] = strip ?? (sheet.startsWith('mini/') ? [32,32,0,im.width/32] :
    [im.width/(many?12:3), im.height/(many?8:4), (sheet==='a2/monkey_8sheet'?0:1)+4*Math.floor(slot/4),3]);
  const x = (slot%4)*3;
  const id = sheet+(slot?'#'+slot:'');
  assert.ok(!units[id] && [x,y,w,h,count].every(Number.isInteger) && (x+count)*w<=im.width && (y+1)*h<=im.height,id);
  // Compare actual visible pixels, stripping empty margins to reject a still translated across the sheet.
  const poses = [];
  for (let i=0;i<count;i++) {
    let left=w, top=h;
    const pixels=[];
    for(let v=0;v<h;v++) for(let u=0;u<w;u++){
      const at=((y*h+v)*im.width+(x+i)*w+u)*4;
      if(im.data[at+3]<32) continue;
      pixels.push([u,v,im.data.readUInt32BE(at)]);
      left=Math.min(left,u);top=Math.min(top,v);
    }
    poses.push(pixels.map(([u,v,c])=>[u-left,v-top,c].join('/')).join(','));
  }
  if(poses.includes('') || new Set(poses).size<2){
    excluded.push([id,poses.includes('')?'빈 프레임':'정지']); continue;
  }
  units[id]={...r,id,x,y,w,h,count,poses:new Set(poses).size,sequence:count===3?[0,1,2,1]:Array.from({length:count},(_,i)=>i)};
}
console.log('검토',raw.length,'시트, 유효',Object.keys(units).length,'제외',excluded);
for(const s of raw)if(!decoded.has(s.key))excluded.push([s.key,'보조 동작·중복·가축·사람 또는 효과 전용']);
const load = async file => (await runnerImport('./src/game/battle-dd/'+file+'.ts')).module;
const { FOES } = await load('monsters');
const { HEROES } = await load('roster');
const { fullTier, grown } = await load('growth');
const { newBattle, mkUnit, autoAct, drain } = await load('engine');
const tiers = {1:'A',3:'B',5:'C'};
const profiles = {};
const pool = new Set(Object.values(units).map(x=>x.base).filter(Boolean));
for (const base of pool) for(const [level,letter] of Object.entries(tiers)) {
  const p=FOES[base+'_'+letter];
  assert.ok(p,base+letter);
  profiles[p.key]={hp:p.hp,spd:p.spd,dodge:p.dodge,prot:p.prot,size:p.size,res:p.res,
    skills:p.skills.map(s=>({id:s.id,name:s.name,range:s.range,heal:s.heal,acc:s.acc,crit:s.crit,from:s.launch,to:s.ranks,side:s.side,all:s.all,fx:s.fx.map(f=>f.do)}))};
}
const lineups=[[],['scout'],['guard','scout'],['guard','scout','physician'],['guard','scout','archer','physician']];
const parties={};
function team(n,tier) {
  const k = n+'-'+tier;
  if(!parties[k]) parties[k]=lineups[n].map((key,i)=>{
    const p=grown(HEROES.find(h=>h.key===key),fullTier(tier===1?0:tier));
    const ready=s=>Number(s.launch.includes(i+1));
    return [p,[...p.skills].sort((a,b)=>ready(b)-ready(a)).slice(0,4)];
  });
  return parties[k].map(([p,skills],i)=>mkUnit(p,'hero',i,skills));
}
const trials=100, start=412;
function trial(seed,n,level,keys){
  const party=team(n,level);
  const b=newBattle(seed,party,keys,{light:100,surprise:false});
  let damage=0, doors=0;
  for(let step=0;step<=160;step++) {
    for(const e of drain(b)){
      if(e.t==='strike') for(const h of e.hits) if(h.id.startsWith('hero')) damage+=h.dmg??0;
      if(e.t==='dot' && e.id.startsWith('hero')) damage+=e.dmg;
      if(e.t==='door' && e.id.startsWith('hero')) doors++;
    }
    if(b.outcome || b.round>30 || step===160) break;
    autoAct(b);
  }
  return {win:b.outcome==='win' && b.heroes.some(x=>x.profile.key==='scout'), rounds:b.round, damage, door:doors>0, timeout:!b.outcome};
}
function measure(n,level,keys){
  const sample=Array.from({length:trials},(_,i)=>trial(start+i,n,level,keys));
  assert.deepEqual(trial(start,n,level,keys),sample[0]);
  const mean=prop=>+(sample.reduce((sum,t)=>sum+Number(t[prop]),0)/trials).toFixed(2);
  const percent=prop=>Math.round(mean(prop)*100);
  return {win:percent('win'),rounds:mean('rounds'),damage:mean('damage'),door:percent('door'),timeout:percent('timeout')};
}
for(const [key,p] of Object.entries(profiles)){
  const tier=Number(Object.keys(tiers).find(n=>tiers[n]===key.at(-1)));
  p.solo=measure(1,tier,[key]);
}
const results=[];
for(const [zone,level,recommended,name,...ids] of packs) {
  const keys=ids.map(id=>{
    const u=units[id];
    assert.ok(u?.base && u.zone===zone,id+' '+zone);
    return u.base+'_'+tiers[level];
  });
  let rank=1;
  for(const key of keys) {
    const p=FOES[key];
    assert.ok(p.skills.some(s=>s.launch.some(r=>r>=rank&&r<rank+p.size)),name+' '+key+' '+rank);
    rank+=p.size;
  }
  assert.ok(rank<=5,name);
  for (const n of [1,2,3,4]) results.push({zone,level,name,ids,keys,n,recommended,...measure(n,level,keys)});
  if (level>1) results.push({zone,level,name,ids,keys,n:1,recommended,novice:true,...measure(1,1,keys)});
}
console.table(results.filter(x=>x.n===x.recommended).map(({name,level,n,win,rounds,damage,door,timeout})=>({name,level,n,win,rounds,damage,door,timeout})));
const total=(results.length+Object.keys(profiles).length)*trials;
console.log({ total, timeouts: [...results,...Object.values(profiles).map(p=>p.solo)].reduce((sum,x)=>sum+x.timeout,0) });
const report={units,profiles,results,excluded,total};
assert.equal(new Set(packs.map(p=>p[3])).size,packs.length);
assert.equal(results.filter(x=>x.n===x.recommended&&!x.novice).length,packs.length);
assert.ok(results.every(r=>r.win>=0&&r.win<=100&&r.rounds>=1&&Number.isFinite(r.damage)));
assert.ok(Object.values(units).every(x=>x.poses>=2 && zones[x.zone]));
fs.writeFileSync(out+'results.json',JSON.stringify(report));
writeGuide(out,sheets,report);
