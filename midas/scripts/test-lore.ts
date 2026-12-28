// 인물 창의 [재질]·[유물] 탭 자료 (rules/materials.ts, rules/relicLore.ts, ui/recordPanel.ts)
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { initVillage } from '../src/game/initVillage';
import { G } from '../src/game/core/state';
import { seedEvents } from '../src/game/core/random';
import type { Foe } from '../src/game/core/types';
import { RELICS } from '../src/game/player/relics';
import { materialLines, materialLore, materialPower } from '../src/game/rules/materials';
import { heldFamilyRelic } from '../src/game/combat/familyArms';
import { RELIC_LORE, relicLines, relicsOf } from '../src/game/rules/relicLore';
import { hasItemIcon } from '../src/game/ui/itemIcons';
import { closeRecord, openRecord, recordKey, recordOpen, recordTabs } from '../src/game/ui/recordPanel';
import { MATS } from '../src/game/units/people';
import { RESIDENT_MATS } from '../src/game/units/residentMats';
import { ABROAD_RELICS } from '../src/game/village/comingOfAge';

seedEvents(7);
initVillage();
const read = (f: string) => readFileSync(`data/lore/${f}.json`, 'utf8');
const mats = JSON.parse(read('materials')) as Record<string, { art: string; kind: string; line: string; cost?: string; more?: string[][]; borrowed?: boolean }>;

// 글: 화면에 쓰지 않는 말이 없다. 자리표시 [임시]도 남아 있지 않다
for (const f of ['materials', 'relics']) assert.ok(!/변환|기둥|\[임시\]/.test(read(f)), f);
const tableMats = new Set(Object.values(RESIDENT_MATS).map((r) => r.mat));
for (const mat of tableMats) if (mats[mat]?.borrowed) assert.ok(mats[mat].cost && mats[mat].more?.some(([head]) => head === '바꾸는 자리'), `${mat}: 약점과 바꾸는 자리를 적는다`);
// 그림 이름은 겹치지 않는다. 빌린 것(borrowed)은 제 그림이 있는 재질의 것이어야 한다
const own = Object.values(mats).filter((m) => !m.borrowed).map((m) => m.art);
assert.equal(new Set(own).size, own.length);
for (const [name, m] of Object.entries(mats)) assert.ok(own.includes(m.art), name);
for (const m of Object.values(mats)) for (const row of m.more ?? []) assert.ok(row.length === 2 && row.every(Boolean));
// 넣어 둔 그림은 모두 주인이 있다 (이름을 잘못 적으면 여기서 걸린다)
const arts = new Set(Object.values(mats).map((m) => m.art));
for (const f of readdirSync('art/materials')) if (f !== 'README.md') assert.ok(arts.has(f.replace(/\.\w+$/, '')), `주인 없는 재질 그림: ${f}`);

// 재질: 주민이 타고나는 재질은 모두 설명이 있고, 모르는 재질은 모른다고만 한다
for (const m of MATS) if (m !== '심판관도 몰랐다는 무언가') assert.ok(materialLore(m), m);
assert.deepEqual(materialLines('심판관도 몰랐다는 무언가'), ['바뀌기는 하는데 무엇인지 아무도 모른다.']);
assert.deepEqual(materialLines('아직 모름 (심판 전)'), ['아직 몸을 바꿔 본 적이 없다.']);
assert.equal(materialPower('전기 (2단계)'), '몸에서 번개가 튄다');
assert.ok(materialLines('뼈').some((l) => l.startsWith('[사회의 평가]')));
const party = G.npcs.filter((n) => n.partyRole);
assert.equal(party.length, 4);
for (const n of party) assert.ok(materialLines(n.mat).length >= 6 && materialLines(n.mat)[1].startsWith('[대가·약점]'), n.name);
const seer = G.npcs.find((n) => n.job === '점술사')!;
assert.ok(materialLore(seer.mat)?.light && materialLines(seer.mat).length >= 6, '점술사의 재질도 자세한 글이 있다');
for (const n of [...party, seer]) assert.ok(materialLines(n.mat).some((l) => l.startsWith('[바꾸는 자리]')), `${n.mat}: 어느 부위를 바꾸느냐를 적는다`);

// 유물: 주민이 지닐 수 있는 것은 모두 설명과 그림(또는 아이콘)이 있고, 소지품의 같은 유물과 이름·등급이 같다
for (const name of ABROAD_RELICS) assert.ok(RELIC_LORE.some((r) => r.name === name), name);
for (const r of RELIC_LORE) {
  assert.ok(hasItemIcon(r.id), r.id);
  if (RELICS[r.id]) assert.deepEqual([r.name, r.grade], [RELICS[r.id].name, RELICS[r.id].grade]);
  assert.equal(relicLines(r).length, 3);
}
for (const n of G.npcs) if (n.item) assert.equal(relicsOf(n).length, heldFamilyRelic(n) ? 2 : 1, `${n.name}: ${n.item}`); // 사무엘은 어머니의 검도 쥐고 있다
const foe = (more: Partial<Foe>): Foe => ({ kind: 'dog', name: '들개', x: 0, y: 0, hp: 1, max: 1, armor: 0, dmg: 1, hit: 1, sleep: 0, aggr: true, sight: 5, desc: '', ...more });
assert.deepEqual(recordTabs(foe({})).map((t) => t.id), ['info']);
assert.deepEqual(recordTabs(foe({ kind: 'tw', mat: '뼈' })).map((t) => t.id), ['info', 'mat']);
assert.deepEqual(recordTabs(foe({ kind: 'wandbandit' })).map((t) => t.id), ['info', 'relic']);
assert.deepEqual(recordTabs(party[0]).map((t) => t.id), ['info', 'mat', 'relic']);

// 창: 열고 탭을 바꿔도 사람과 세계는 그대로다
openRecord(party[0]); // 처음 여는 때에 생기는 인생 기록은 전부터 있던 일이다
const before = JSON.stringify([G.npcs.map((n) => [n.id, n.item, n.mat, n.met]), G.mins]);
for (const k of ['2', 'ArrowRight', '3', '1', '9']) assert.equal(recordKey(k), true);
assert.equal(JSON.stringify([G.npcs.map((n) => [n.id, n.item, n.mat, n.met]), G.mins]), before);
closeRecord();
assert.equal(recordOpen(), false);
console.log('재질·유물 탭 자료 통과');
