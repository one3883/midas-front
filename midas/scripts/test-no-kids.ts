// 게임에 아이는 없다 · 스무 살 반 친구 · 관전의 고정 인물 (docs/knight-school-request.md 1단계)
import assert from 'node:assert/strict';
import { G } from '../src/game/core/state';
import { seedEvents } from '../src/game/core/random';
import { initVillage } from '../src/game/initVillage';
import { fishHouse, lordH, wizardH } from '../src/game/map/map';
import { P, PROLOGUE_NAME } from '../src/game/player/player';
import { CLASSMATE_NAME, FRIEND_NAME, IRON_KNIGHT, storyAppearance } from '../src/game/prologue/appearance';
import { startChapter6 } from '../src/game/prologue/ch6';
import { lookOf } from '../src/game/render/manaPeople';
import { loadGame, saveGame } from '../src/game/save';
import { startWatching } from '../src/game/ui/watchMode';
import { family } from '../src/game/units/people';
import { comingOfAgeTurn } from '../src/game/village/comingOfAge';
import { FUGITIVE_JOB, spawnFugitive, newcomers } from '../src/game/village/visitors';
import { dayOf } from '../src/game/core/time';

const KEY = 'midas-deungjan-v16';
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
const noKids = (when: string) => {
  assert.deepEqual(G.npcs.filter((n) => n.job === '아이').map((n) => n.name), [], `${when}: 아이가 없다`);
};
const oldFolk = () => G.npcs.filter((n) => { const l = lookOf(n as never); return 'folk' in l && /old|king|queen/.test(l.folk); });

// 1) 새 판, 도망자, 이주민
seedEvents(412);
initVillage();
noKids('새 판');
assert.ok(G.npcs.every((n) => n.job === '학생' || n.age >= 20), '학생이 아니면 모두 스무 살이 넘었다');
spawnFugitive();
const runaway = G.npcs.find((n) => n.fugitive)!;
assert.deepEqual([runaway.job, runaway.age], [FUGITIVE_JOB, 20]);
const before = G.npcs.length;
for (let i = 0; i < 40; i++) newcomers(i);
assert.ok(G.npcs.length > before, '이주민이 왔다');
noKids('이주민이 온 뒤');

// 2) 본편: 반 친구는 스무 살이고 재질이 정해졌다. 샤를로트는 동료로 찾아오기 전에 직업을 받지 않는다
seedEvents(412);
initVillage();
startChapter6();
assert.equal(P.age, 19, '주인공은 열아홉');
const mates = G.students.filter((k) => G.npcs.includes(k));
assert.ok(mates.length > 5 && mates.every((k) => k.age === 20 && !k.mat.startsWith('아직')));
comingOfAgeTurn(dayOf(), 7 * 60);
const charlotte = G.npcs.find((n) => n.name === CLASSMATE_NAME)!;
assert.ok(charlotte.plannedClassmate && charlotte.job === '학생' && charlotte.adultPath === undefined, '본편의 샤를로트는 기다린다');
assert.ok(mates.some((k) => k !== charlotte && k.adultPath !== undefined), '다른 반 친구는 갈 길이 정해진다');
const elders = oldFolk().map((n) => n.job === '영주' ? '영주' : n.home === G.npcs.find((m) => m.chaseP)?.home || n.age > 360 ? '부모' : n.name).sort();
assert.deepEqual(elders, ['부모', '부모', '영주'], '늙은 몸은 부모 둘과 영주뿐');

// 3) 관전: 다섯 사람이 제 모습으로 있고 미카는 없다
seedEvents(412);
initVillage();
startWatching();
noKids('관전');
const knight = G.npcs.find((n) => n.name === IRON_KNIGHT)!;
const clara = G.npcs.find((n) => n.name === FRIEND_NAME)!;
const mate = G.npcs.find((n) => n.name === CLASSMATE_NAME)!;
assert.ok(knight && clara && mate, '철의 기사·클라라·샤를로트가 있다');
assert.equal(storyAppearance(P.story, false, knight.name), 'ironKnight', '관전에서도 철의 기사 그림');
assert.ok(!P.arm, '클라라는 오른팔이 되지 않는다');
assert.ok(!G.npcs.some((n) => n.name === PROLOGUE_NAME), '미카는 주민으로 없다');
const parents = family(P.home).filter((n) => n.age > 360);
assert.deepEqual(parents.map((n) => n.gender).sort(), ['F', 'M'], '아버지와 어머니');
assert.equal(oldFolk().filter((n) => n.home !== lordH).length, 2);
assert.ok(G.students.every((k) => k.age === 20 && !k.mat.startsWith('아직')), '관전 반 친구의 재질이 모두 정해졌다');
comingOfAgeTurn(dayOf(), 7 * 60);
assert.ok(clara.adultPath !== undefined && mate.adultPath !== undefined, '관전에서는 두 사람도 남들처럼 갈 길이 정해진다');

// 4) 옛 저장의 아이는 어른이 된다
seedEvents(412);
initVillage();
P.story = 'main';
spawnFugitive();
saveGame();
const old = JSON.parse(store.get(KEY)!);
type Raw = { id: number; job: string; age: number; mat: string; home: number; fugitive?: boolean };
const pickOne = (f: (n: Raw) => boolean): Raw => old.npcs.find(f);
const fisher = pickOne((n) => n.job === '낚시꾼'), pupil = pickOne((n) => n.job === '마법사 제자'), farm = pickOne((n) => n.job === '농부'), flee = pickOne((n) => !!n.fugitive);
for (const n of [fisher, pupil, farm, flee]) { n.job = '아이'; n.age = 10; }
for (const n of [fisher, pupil, farm]) n.mat = '아직 모름 (심판 전)';
store.set(KEY, JSON.stringify(old));
loadGame();
noKids('옛 저장');
const now = (n: Raw) => G.npcs.find((m) => m.id === n.id)!;
assert.deepEqual([fisher, pupil, farm, flee].map((n) => now(n).job), ['낚시꾼', '마법사 제자', '농사 품꾼', FUGITIVE_JOB]);
assert.ok([fisher, pupil, farm, flee].every((n) => now(n).age === 20 && !now(n).mat.startsWith('아직')));
assert.ok(now(fisher).home === fishHouse && now(pupil).home === wizardH);
assert.ok(G.npcs.filter((n) => n.job === '학생').length > 5, '반 친구는 그대로 학생이다');
console.log('아이 없는 마을 통과');
