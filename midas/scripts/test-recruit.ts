// 여관 게시판 [파티 모집] (village/classmateCompanion.ts recruitState·recruit, combat/recruitSheet.ts, ui/recruitPanel.ts)
import assert from 'node:assert/strict';
import { recruitHp, recruitSheet } from '../src/game/combat/recruitSheet';
import { makeRowDuel } from '../src/game/combat/rowDuel';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { Foe, Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { P } from '../src/game/player/player';
import { planClassmate } from '../src/game/prologue/classmate';
import { loadGame, saveGame } from '../src/game/save';
import { recruitList } from '../src/game/ui/recruitPanel';
import { mindWord } from '../src/game/units/coping';
import { MATE_MAX, canDismiss, canInvite, mateTurn, promisedMates, recruit, recruitState } from '../src/game/village/classmateCompanion';
import { canVenture, refusal } from '../src/game/village/venture';

const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
seedEvents(412);
initVillage();
P.story = 'main';
G.foes = [];
G.paused = false;
const at = (d: number, t: number) => { G.mins = d * 1440 + t; };
const why = (n: Npc) => { const s = recruitState(n); return s.kind === 'no' ? s.why : s.kind; };
at(5, 12 * 60);

// 1) 목록과 상세 정보는 읽기만 한다: 난수도 사람도 그대로다
{
  seedEvents(7);
  const next = eventRandom();
  seedEvents(7);
  const before = JSON.stringify(G.npcs.map((n) => [n.id, n.body, n.bond, n.trauma, n.ventureDay, n.mateDay]));
  const list = recruitList();
  assert.ok(list.length > 30, '마을 사람이 나온다');
  for (const n of list) {
    const s = recruitSheet(n);
    assert.ok(s.max > 0 && s.hp >= 0 && s.hp <= s.max && s.job && s.skills.length && s.worn.length >= 2, n.name);
    assert.ok(s.skills.some((x) => x.picked), n.name);
  }
  assert.ok(list.every((n) => !n.outsider && n.home !== P.home && n !== G.students[0]));
  const ranks = list.map((n) => ['with', 'promised', 'today', 'tomorrow', 'no'].indexOf(recruitState(n).kind));
  assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b), '부를 수 있는 사람이 앞에 온다');
  assert.equal(eventRandom(), next);
  assert.equal(JSON.stringify(G.npcs.map((n) => [n.id, n.body, n.bond, n.trauma, n.ventureDay, n.mateDay])), before);
}

// 2) 다친 만큼 체력이 줄고, 싸움에 동료로 설 때와 같은 수치다
{
  const n = recruitList().find((m) => canVenture(m))!, full = recruitHp(n);
  assert.equal(full.hp, full.max);
  n.body.왼팔.hp = 1;
  const hurt = recruitHp(n), dog = { kind: 'dog', name: '들개', x: P.x + 1, y: P.y, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.5, sleep: 0, aggr: true, sight: 9, desc: '' } as Foe;
  assert.ok(hurt.hp < hurt.max);
  const unit = makeRowDuel(dog, [], [n], null).mates[0].unit;
  assert.deepEqual([unit.hp, unit.max], [hurt.hp, hurt.max]);
  n.body.몸통.hp = 0;
  assert.equal(recruitHp(n).hp, 0);
  for (const part of Object.values(n.body)) if (part && typeof part === 'object' && 'max' in part) (part as { hp: number; max: number }).hp = (part as { max: number }).max;
  assert.deepEqual([0, 39, 40, 50, 75, 95].map(mindWord), ['안정', '안정', '불안 누적', '버티는 중', '격분 임계', '무너지기 직전']);
}

// 3) 어른은 낮에도, 어디 있든 내일 약속을 잡는다. 거절하는 까닭은 말을 걸 때와 같다
const grown = G.npcs.filter((n) => canVenture(n) && !G.students.includes(n));
{
  for (const n of grown) n.bond = 0;
  assert.ok(grown.every((n) => recruit(n) === null && n.ventureDay === undefined), '모르는 사이면 부를 수 없다');
  assert.ok(grown.some((n) => why(n) === '인연 10 필요'));
  for (const n of grown) n.bond = 100;
  const open = grown.filter((n) => why(n) === 'tomorrow');
  assert.ok(open.length > MATE_MAX && open.every((n) => refusal(n, true) === null));
  for (const n of open.slice(0, MATE_MAX)) assert.ok(recruit(n));
  assert.equal(promisedMates().length, MATE_MAX);
  assert.equal(why(open[0]), 'promised');
  assert.equal(why(open[MATE_MAX]), '3명까지만');
  assert.equal(recruit(open[MATE_MAX]), null);
  assert.ok(recruit(open[0]) && open[0].ventureDay === undefined, '약속을 무른다');
  assert.equal(why(open[MATE_MAX]), 'tomorrow', '무르면 자리가 난다');
  // 약속은 저장되고 이튿날 아침 곁으로 온다
  const id = open[1].id;
  saveGame(); loadGame();
  const n = G.npcs.find((m) => m.id === id)!;
  assert.equal(n.ventureDay, 6);
  at(6, 7 * 60); mateTurn(6, 7 * 60);
  assert.ok(n.follow && why(n) === 'with' && canDismiss(n));
  assert.ok(recruit(n) && !n.follow, '돌려보낸다');
}

// 4) 함께 나가지 않는 사람은 게시판에서도 못 부른다
for (const n of G.npcs.filter((m) => m.partyRole || m.loner || ['영주', '경비대장', '의원', '마법사'].includes(m.job))) { n.bond = 100; assert.equal(recruit(n), null, n.name); }

// 5) 반 친구는 오늘 바로
{
  for (const n of G.npcs) if (n.follow || n.ventureDay !== undefined) { n.follow = false; delete n.mateDay; delete n.ventureDay; }
  at(8, 12 * 60);
  const kid = G.students.slice(1).find((n) => canInvite(n))!;
  assert.ok(kid, '부를 수 있는 반 친구가 있다');
  assert.equal(why(kid), 'today');
  assert.ok(recruit(kid) && kid.follow && kid.mateDay === 8);
}
// 6) 새 판(ch6)에서도 부를 수 있다. 동료 대본이 도는 옛 저장에서만 막힌다
{
  const n = grown.map((m) => G.npcs.find((x) => x.id === m.id)!).find((m) => m && why(m) === 'tomorrow')!;
  P.story = 'ch6';
  G.claraStage = 0;
  assert.equal(why(n), '지금은 부를 수 없다');
  planClassmate(); // 새 판을 열 때 부르는 것 (prologue/ch6.ts)
  assert.equal(why(n), 'tomorrow');
}
console.log('파티 모집 테스트 통과');
