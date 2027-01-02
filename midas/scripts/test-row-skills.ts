// 주인공이 싸움 기술 넷을 직접 고른다 (combat/rowDuel.ts, docs/skill-choice-plan.md)
import { setGrowth } from './growth-kit';
import assert from 'node:assert/strict';
import { autoAct, skillsOf } from '../src/game/battle-dd/engine';
import { fullTier, grown } from '../src/game/battle-dd/growth';
import { HEROES } from '../src/game/battle-dd/roster';
import { ROW_SKILLS, likes, makeRowDuel, pickSkills, resetRowOrder, resetRowSkills, rowLoadout, rowParty, swapRow, toggleRowSkill } from '../src/game/combat/rowDuel';
import { G } from '../src/game/core/state';
import { dayOf } from '../src/game/core/time';
import type { Foe } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { P } from '../src/game/player/player';
import { gainExp } from '../src/game/rules/experience';
import { ARM_KINDS } from '../src/game/rules/relicArms';
import { SCYTHE } from '../src/game/rules/gameRelics';
import { loadGame, saveGame } from '../src/game/save';
import { PLAYER_ID } from '../src/game/units/thoughts';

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

// 처음에는 넷만 알고, 그 직업의 경험 1·2·3단계에 하나씩 배운다 (2027-01-01). 무기를 바꾸면 그 직업은 0부터다
assert.deepEqual(P.jobGrowth, {});
wield('longsword');
assert.deepEqual([rowLoadout().job, rowLoadout().locked], ['knight', { brace: 1, cheer: 2, lance: 3 }]);
P.rowSkills = { knight: ['slash', 'lance'] };
assert.deepEqual(carried(), ['slash'], '배우지 못한 기술은 골라 두었어도 들고 나가지 못한다');
assert.ok(!toggleRowSkill('brace') && rowLoadout().picked.length === 1);
P.rowSkills = undefined;
assert.ok(gainExp(P, 4)?.includes('새 기술: 버텨 서기'));
assert.deepEqual(rowLoadout().locked, { cheer: 2, lance: 3 });
assert.ok(toggleRowSkill('slash') && toggleRowSkill('brace') && carried().includes('brace'));
P.rowSkills = undefined;
wield('spear');
assert.equal(Object.keys(rowLoadout().locked).length, 3, '다른 직업은 따로 배운다');
for (const kind of ARM_KINDS) { wield(kind); assert.equal(carried().length, ROW_SKILLS, kind); }
setGrowth(3);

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
wield(SCYTHE);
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
assert.deepEqual(skillsOf(makeRowDuel(foe(), [], [], null).hero).filter((s) => !s.item).map((s) => s.id), ['hammer', 'wake', 'hold']);
// 오른팔은 무기의 경험·등급·훈련과 상관없이 제 경험을 따르고 0단계에서 시작한다 (2027-01-02)
const first = grown(HEROES.find((h) => h.key === 'mika')!, fullTier(0));
for (const [level, tier] of [[0, 0], [2, 4], [6, 0]]) {
  setGrowth(level, tier);
  P.weaponTier = { greatsword: tier };
  const claw = makeRowDuel(foe(), [], [], null).hero.skills.find((s) => s.id === 'smash')!;
  assert.equal(claw.mode, 'awake', '오른팔을 깨운 동안에만 쓴다');
  assert.deepEqual([claw.range, claw.acc, claw.fullCost], [first.dmg, first.skills.find((s) => s.id === 'smash')!.acc, 10]);
}
setGrowth(3);
P.weaponTier = {};

// ───────── 서는 순서 ─────────
P.arm = null;
P.rowSkills = undefined;
wield('greatsword');
const fighters = ['경비병', '숲 사냥꾼', '헌터', '대장장이'].map((job) => G.npcs.find((n) => n.job === job)!);
assert.ok(fighters.every(Boolean));
const [a, b, c, stranger] = fighters;
for (const n of [a, b, c]) Object.assign(n, { follow: true, mateDay: dayOf(), attitude: '우호' });
const names = (mates: typeof fighters, script?: object) => makeRowDuel(foe(), [], mates, null, script).battle.heroes.map((u) => (u.id === 'hero0' ? PLAYER_ID : mates[Number(u.id.slice(4)) - 1].id));
const ids = (mates: typeof fighters) => rowParty(mates).map((x) => x.id);

// 정하지 않으면 서기 좋은 칸 순서이고, 창에 보이는 순서와 싸움의 순서가 같다
const auto = ids([a, b, c]);
assert.equal(auto.length, 4);
assert.deepEqual(names([a, b, c]), auto);

// 한 번 누르면 이웃한 두 사람이 자리를 바꾸고, 어떤 순서든 만들 수 있다
assert.ok(swapRow([a, b, c], 0));
assert.deepEqual(names([a, b, c]), [auto[1], auto[0], auto[2], auto[3]]);
assert.equal(swapRow([a, b, c], 3), false);
P.rowOrder = [...auto].reverse();
assert.deepEqual(ids([a, b, c]), [...auto].reverse());
assert.deepEqual(names([c, a, b]), [...auto].reverse(), '데려온 차례와 상관없다');

// 곁에 없는 사람의 자리는 남는다
const back = [...auto].reverse();
P.rowOrder = back.slice();
const away = fighters.find((n) => n.id === back.find((id, i) => i > 0 && i < 3 && id !== PLAYER_ID))!;
const near = [a, b, c].filter((n) => n !== away);
assert.deepEqual(names(near), back.filter((id) => id !== away.id));
swapRow(near, 0);
assert.equal(P.rowOrder.indexOf(away.id), back.indexOf(away.id));
assert.equal(new Set(P.rowOrder).size, 4);

// 우연히 곁에서 싸운 주민은 정한 순서를 흔들지 않고 제 자리에 선다. 동료를 그만둔 사람도 같다
P.rowOrder = back.slice();
const mixed = names([a, b, stranger]);
assert.deepEqual(mixed.filter((id) => id !== stranger.id), back.filter((id) => id !== c.id));
Object.assign(c, { follow: false });
const without = names([c]);
P.rowOrder = undefined;
assert.deepEqual(without, names([c]));
Object.assign(c, { follow: true });

// 대본 싸움은 정한 순서를 보지 않는다
const scripted = names([a, b, c], {});
P.rowOrder = scripted.slice().reverse();
assert.deepEqual(names([a, b, c], {}), scripted);

// 자동 기술 넷은 정한 칸에 맞춰 고르고, 창에 보이는 것과 같다
for (const at of [0, 3]) {
  const others = auto.filter((id) => id !== PLAYER_ID);
  P.rowOrder = [...others.slice(0, at), PLAYER_ID, ...others.slice(at)];
  assert.deepEqual(makeRowDuel(foe(), [], [a, b, c], null).hero.skills.filter((s) => !s.item).map((s) => s.id), rowLoadout([a, b, c]).picked);
}

// 새로 켠 게임에서 불러와도 남고, 되돌리면 자동이다
const saved = P.rowOrder!.slice();
P.rowSkills = { smith: ['hammer'] };
saveGame();
delete P.rowOrder;
delete P.rowSkills;
loadGame();
assert.deepEqual(P.rowOrder, saved);
assert.deepEqual(P.rowSkills, { smith: ['hammer'] });
P.rowSkills = undefined;
resetRowOrder();
assert.equal(P.rowOrder, undefined);
console.log('싸움 기술과 서는 순서 통과');
