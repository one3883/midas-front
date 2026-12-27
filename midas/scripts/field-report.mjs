// The paid sheets exist only on the owner's PC. Publish no image URLs or archives.
import fs from 'node:fs';
import {zones,packs} from './field-plan.mjs';

const labels={tf:'Time Fantasy Monsters',a1:'Time Fantasy Animals',a2:'Time Fantasy Animals 2',wolf:'Wolfpack',mana:'Mana Seed'};
const tierCode={1:'A',3:'B',5:'C'};
const csv=(path,rows)=>fs.writeFileSync(path,'\uFEFF'+rows.map(r=>r.map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(',')).join('\r\n'));
const places=x=>[x.zone,x.also].filter(Boolean).map(z=>zones[z]).join(' / ');
const safety=x=>x.win<50?'출현 보류':x.win<80||x.door>=40?'선택 도전':x.door>=15?'위험 구간':'일반 후보';

export function writeGuide(out, sheets, {units,profiles,results,total,excluded}) {
  const items=Object.values(units);
  const art=Object.fromEntries(items.map(r=>[r.sheet,sheets.get(r.sheet)]));
  const used=new Set(items.map(x=>x.sheet));
  const battles=items.filter(x=>x.base);
  const head=['승률 %','평균 라운드','평균 받은 피해','문턱 경험 %','미결 %'];
  const stats=x=>[x.win,x.rounds,x.damage,x.door,x.timeout];
  const summary=results.filter(x=>x.n===x.recommended&&!x.novice);
  csv(out+'balance.csv', [['지역','무리','배정','적 단계','앞에서부터','전투 자료','아군 의지','아군 수','권장 인원',...head],
    ...results.map(x=>[zones[x.zone],x.name,safety(summary.find(r=>r.name===x.name)),x.level,x.ids.map(id=>units[id].name).join(' / '),x.keys.join(' / '),x.novice||x.level===1?0:x.level,x.n,x.recommended,...stats(x)])]);
  csv(out+'roster.csv',[['외형 ID','검토명','갈래','전투 역할','지역','에셋팩','단계','자료 ID','체력','회피','방어 %','속도','칸','기절 저항','출혈 저항','중독 저항','이동 저항','약화 저항','기술과 피해',...head],
    ...battles.flatMap(x=>Object.entries(tierCode).map(([level,suffix])=>{
      const key=x.base+'_'+suffix, p=profiles[key];
      return [x.id,x.name,x.group,x.role,places(x),labels[x.sheet.split('/')[0]],level,key,p.hp,p.dodge,p.prot,p.spd,p.size,p.res.stun,p.res.bleed,p.res.blight,p.res.move,p.res.debuff,
        p.skills.map(s=>s.name+' '+(s.range?.join('~')??'보조')+' ('+s.id+')').join(' / '),...stats(p.solo)];
    }))]);
  csv(out+'assets.csv',[['시트','원본 경로','시트 너비','시트 높이','검토명','프레임 너비','프레임 높이','시작 열','시작 행','가로 프레임','서로 다른 모양','분류'],
    ...items.map(x=>[x.id,art[x.sheet].path,art[x.sheet].w,art[x.sheet].h,x.name,x.w,x.h,x.x,x.y,x.count,x.poses,x.group]),
    ...excluded.map(([key,reason])=>[key,sheets.get(key.split('#')[0]).path,'','','','','','','','','','제외 · '+reason])]);
  const data={units,profiles,results,total,zones,labels,tierCode,art,summary:summary.map(x=>({...x,status:safety(x)})),count:battles.length};
  const html=fs.readFileSync('scripts/field-view.html','utf8').replace('/*FIELD_DATA*/',()=>JSON.stringify(data).replaceAll('<','\\u003c'));
  fs.writeFileSync(out+'index.html',html);
  const lines=summary.map(x=>{
    const same=results.filter(r=>r.name===x.name&&!r.novice);
    const low=results.find(r=>r.name===x.name&&r.novice)??same[0];
    return '| '+[zones[x.zone],x.level,x.name,x.ids.map(id=>units[id].name).join(' → '),low.win+'%',same.map(r=>r.win).join(' / '),x.n,x.rounds,x.damage,x.door+'%',safety(x)].join(' | ')+' |';
  });
  const path='docs/field-guide.md';
  const marker='<!-- FIELD_RESULTS -->';
  const intro=fs.readFileSync(path,'utf8').split(marker)[0];
  fs.writeFileSync(path,intro+marker+'\n\n'+[
    '## 측정 결과',
    '',
    '시트 '+sheets.size+'장 중 '+used.size+'장에서 움직이는 외형 '+items.length+'개를 확인했다. 전투 후보 '+battles.length+'개에 전투 유형 '+Object.keys(profiles).length/3+'종을 연결했다. 아래 '+packs.length+'개 편성과 유형별 단독전을 합쳐 '+total.toLocaleString('en-US')+'판이다.',
    '',
    '| 지역 | 단계 | 무리 | 앞줄 → 뒷줄 | 초보 혼자 | 단계 대응 승률 1 / 2 / 3 / 4명 (%) | 권장 인원 | 라운드 | 피해 | 문턱 | 배치 제안 |',
    '| --- | ---: | --- | --- | ---: | --- | ---: | ---: | ---: | ---: | --- |', ...lines,'',
    '## 지역별 전투 외형과 자료 ID',
    '',
    '자료 ID 뒤에 A·B·C를 붙이면 순서대로 1·3·5단계가 된다. 이 목록은 지역별 후보 전체다. 위에서 따로 측정한 무리만 우선 검토하고, 나머지는 단독전 결과를 보고 편성한다.',
    '',
    '| 지역 | 검토명 | 갈래 | 역할 | 시트와 개체 번호 | 전투 자료 |',
    '| --- | --- | --- | --- | --- | --- |',
    ...Object.keys(zones).flatMap(zone=>battles.filter(x=>x.zone===zone||x.also===zone).map(x=>'| '+[zones[zone],x.name,x.group,x.role,x.id,x.base].join(' | ')+' |')),'',
  ].join('\n'));
}
