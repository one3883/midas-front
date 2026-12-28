// 화면 말 "현자"를 "마법사"로 (rules/shownNames.ts). 코드의 열쇠 이름은 그대로 두고, 화면에는 나오지 않는다
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { G } from '../src/game/core/state';
import { seedEvents } from '../src/game/core/random';
import { initVillage } from '../src/game/initVillage';
import { warpIn, warpOut, pillarH } from '../src/game/map/map';
import { graves } from '../src/game/map/traces';
import { P } from '../src/game/player/player';
import { LANDMARKS, mapPlaceLabel } from '../src/game/rules/wayfinding';
import { FALLEN_HOUSE, renameSavedText, shownPlace } from '../src/game/rules/shownNames';
import { loadGame, saveGame } from '../src/game/save';
import { objectiveJournal } from '../src/game/ui/objective';
import { family } from '../src/game/units/people';

const KEY_NOW = 'midas-deungjan-v16';
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
seedEvents(412);
initVillage();

// 1) 코드와 자료의 문장에 "현자"가 없다. 열쇠로 쓰는 이름, 설명 글(주석), 옛 저장을 읽는 곳은 예외다
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(`${dir}/${f}`).isDirectory() ? files(`${dir}/${f}`) : /\.(ts|json)$/.test(f) ? [`${dir}/${f}`] : []));
const KEY = /'(현자 가문|현자의 집 지하|현자의 집|현자 일가 빈집|현자)'|(?<=[\s{,])현자:/g;
for (const f of [...files('src'), ...files('data')]) {
  if (f.endsWith('rules/shownNames.ts')) continue;
  readFileSync(f, 'utf8').split(/\r?\n/).forEach((line, i) => {
    const said = line.replace(/(^|\s)(\/\/|\/?\*).*$/, '').replace(KEY, '').replace(/\/[^/]*현자[^/]*\/\.test/, '');
    assert.ok(!said.includes('현자'), `${f}:${i + 1} ${line.trim()}`);
  });
}

// 2) 보이는 이름: 지도, 팻말 자리, 목표
assert.equal(pillarH.name, '현자의 집');
assert.equal(shownPlace(pillarH.name), FALLEN_HOUSE);
assert.equal(mapPlaceLabel('기둥의 집', 'door')?.text, FALLEN_HOUSE);
assert.deepEqual(LANDMARKS.find((l) => l.name === FALLEN_HOUSE)?.pos, pillarH.door);
G.mystery!.nearNoticed = true;
G.clues = ['start'];
assert.ok(objectiveJournal().side.some((g) => g.title === `${FALLEN_HOUSE} 사건 조사하기`));
assert.ok(!/현자|가문/.test(G.mystery!.motive), G.mystery!.motive);

// 3) 혼자 살던 사람이다: 무덤은 하나, 집은 비어 있고, 문과 방은 이어진다
const magesGraves = () => [...graves.values()].filter((n) => /마법사|현자/.test(n));
assert.deepEqual(magesGraves(), [`마법사 ${G.pillar.name}`]);
assert.equal(family(pillarH).length, 0);
assert.ok([...warpIn.values()].flat().length && [...warpOut.values()].flat().length && pillarH.warp && pillarH.floors.length);

// 4) 옛 저장: 손자의 무덤이 사라지고, 기록의 옛 호칭이 바뀌며, 열쇠 이름은 그대로다
P.notes = ['한 번도 실수하지 않는 자가 마법사가 된다.'];
saveGame();
const old = JSON.parse(store.get(KEY_NOW)!);
const free = old.graves[0][0] + 1;
old.graves = [[old.graves[0][0], `현자 ${G.pillar.name}`], [free, '현자 가문 아무개'], ...old.graves.slice(1)];
old.heir = old.pillar;
old.mystery.archetype = 'grudge';
old.mystery.motive = '현자 가문에게 밭과 살림을 억울하게 빼앗기고도 호소조차 못 한 원한';
old.P.notes = ['한 번도 실수하지 않는 자가 현자가 된다.'];
store.set(KEY_NOW, JSON.stringify(old));
loadGame();
assert.deepEqual(magesGraves(), [`마법사 ${G.pillar.name}`]);
assert.equal(G.pillar.job, '현자');
assert.equal(pillarH.householdLabel, '현자 일가 빈집');
assert.deepEqual(P.notes, ['한 번도 실수하지 않는 자가 마법사가 된다.']);
assert.ok(!/현자|가문|억울하게/.test(G.mystery!.motive), G.mystery!.motive);
assert.deepEqual(renameSavedText(['현자의 빈집에', '현자', { job: '현자 가문', t: '현자 가문에게' }]), ['내려온 마법사의 빈집에', '현자', { job: '현자 가문', t: '저택 마법사들에게' }]);
console.log('화면 말 마법사 통과');
