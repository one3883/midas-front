// 주인공이 싸움 기술 넷을 직접 고른다 (combat/rowDuel.ts, docs/skill-choice-plan.md)
import assert from 'node:assert/strict';
import { autoAct, skillsOf } from '../src/game/battle-dd/engine';
import { HEROES } from '../src/game/battle-dd/roster';
import { ROW_SKILLS, likes, makeRowDuel, pickSkills, resetRowSkills, rowLoadout, toggleRowSkill } from '../src/game/combat/rowDuel';
import { G } from '../src/game/core/state';
import type { Foe } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { P } from '../src/game/player/player';
import { loadGame, saveGame } from '../src/game/save';

const storage = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => { storage.set(k, v); }, removeItem: (k: string) => { storage.delete(k); } };

initVillage();
P.story = 'free';
P.arm = null;
G.paused = false;
const foe = (): Foe => ({ kind: 'dog', name: '들개', x: P.x + 1, y: P.y, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.5, sleep: 0, aggr: true, sight: 9, desc: '' });
const wield = (id?: string) => { P.gear = { ...P.gear, weapon: id }; };
const carried = () => makeRowDuel(foe(), [], [], null).hero.skills.filter((s) => !s.item).map((s) => s.id);
const played = () => { const { battle } = makeRowDuel(foe(), [], [], null); for (let i = 0; i < 500 && !battle.outcome; i++) autoAct(battle); return JSON.stringify([battle.outcome, battle.round, battle.heroes.map((u) => u.hp)]); };

// 고르지 않으면 전처럼 1번 칸에서 쓸 수 있는 것부터 넷이다
wield('greatsword');
const before = played();
assert.ok(rowLoadout().auto);
assert.deepEqual(carried(), pickSkills(rowLoadout().profile, 1).map((s) => s.id));
assert.ok(!carried().includes('shoveOff'));

// 넷이 차면 더 못 넣고, 하나를 빼면 자동에서 빠지던 기술을 넣는다
assert.equal(toggleRowSkill('shoveOff'), false);
assert.ok(rowLoadout().auto, '실패한 누르기는 아무것도 저장하지 않는다');
assert.ok(toggleRowSkill('breathe') && toggleRowSkill('shoveOff'));
assert.equal(toggleRowSkill('없는 기술'), false);
assert.deepEqual(new Set(carried()), new Set(['hammer', 'swing', 'steel', 'shoveOff']));
const smith = [...carried()];

// 싸우는 방식마다 따로 기억하고, 같은 직업의 무기끼리는 함께 쓴다
wield('handAxe');
assert.ok(rowLoadout().auto);
for (const id of [...rowLoadout().picked].slice(0, 3)) assert.ok(toggleRowSkill(id));
assert.equal(toggleRowSkill(rowLoadout().picked[0]), false, '마지막 하나는 뺄 수 없다');
wield('spear');
assert.ok(toggleRowSkill('shout'));
wield('battleAxe');
assert.equal(rowLoadout().picked.length, ROW_SKILLS - 1);
wield('greatsword');
assert.deepEqual(carried(), smith);

// 저장해도 남고, 사라진 기술은 버린다
saveGame();
P.rowSkills = undefined;
loadGame();
wield('greatsword');
assert.deepEqual(carried(), smith);
P.rowSkills = { smith: ['옛 기술'] };
assert.ok(rowLoadout().auto);
P.rowSkills = { smith: ['옛 기술', 'hammer'] };
assert.deepEqual(carried(), ['hammer']);

// 뒤에서 쓰는 기술만 고르면 동료 뒤에 선다: 서는 칸은 고른 기술로 셈한다
wield('handAxe');
P.rowSkills = { hunter: ['bomb', 'caltrop'] };
const mate = G.npcs.find((n) => n.job === '경비병' && !n.dead)!;
const { battle, hero } = makeRowDuel(foe(), [], [mate], null);
assert.equal(battle.heroes.indexOf(hero), 1);
assert.ok(likes(hero.profile) > 2.5);

// 되돌리면 처음과 한 수도 다르지 않다. 다른 무기의 것은 남는다
wield('greatsword');
P.rowSkills = { smith: ['hammer'], hunter: ['bomb'] };
resetRowSkills();
assert.deepEqual(P.rowSkills, { hunter: ['bomb'] });
assert.equal(played(), before);

// 대본 싸움의 맨손과 오른팔은 고른 것과 상관없다
P.rowSkills = { scout: ['shot'], smith: ['hammer'] };
P.arm = { name: '친구' };
assert.equal(makeRowDuel(foe(), [], [], null, { bareHands: true }).hero.skills.length, 4);
assert.equal(makeRowDuel(foe(), [], [], null, {}).hero.skills.filter((s) => !s.item).length, 10);
// 무기 기술과 오른팔 기술의 id가 겹치면 쓴 횟수가 섞인다
const arm = new Set(HEROES.find((h) => h.key === 'mika')!.skills.map((s) => s.id));
for (const key of ['scout', 'captain', 'hunter', 'knight', 'guard', 'smith']) assert.ok(HEROES.find((h) => h.key === key)!.skills.every((s) => !arm.has(s.id)), key);
[P.x, P.y] = [137, 200];
assert.deepEqual(skillsOf(makeRowDuel(foe(), [], [], null).hero).filter((s) => !s.item).map((s) => s.id), ['hammer', 'wake']);
console.log('싸움 기술 고르기 통과');
