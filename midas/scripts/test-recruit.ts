// 여관 게시판 [파티 모집] (village/classmateCompanion.ts recruitState·recruit, combat/recruitSheet.ts, ui/recruitPanel.ts)
import assert from 'node:assert/strict';
import { fightJobName, recruitHp, recruitSheet } from '../src/game/combat/recruitSheet';
import { makeRowDuel } from '../src/game/combat/rowDuel';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { Foe, Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { innH, parentsH } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { moveParentsOut } from '../src/game/prologue/ch6';
import { planClassmate } from '../src/game/prologue/classmate';
import { loadGame, saveGame } from '../src/game/save';
import { recruitList } from '../src/game/ui/recruitPanel';
import { classmateSummary } from '../src/game/ui/socialPanel';
import { mindWord } from '../src/game/units/coping';
import { MATE_MAX, canDismiss, mateOptions, mateTurn, promisedMates, recruit, recruitState } from '../src/game/village/classmateCompanion';
import { canVenture, daring, refusal } from '../src/game/village/venture';
import { lordHousesForSale } from '../src/game/village/lodging';
import { newcomers } from '../src/game/village/visitors';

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
    assert.equal(fightJobName(n), s.job, '목록과 상세 정보의 직업이 같다');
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
  assert.ok(grown.filter((n) => !n.common).every((n) => recruit(n) === null && n.ventureDay === undefined), '고정 주민은 인연 0에서 부를 수 없다');
  assert.ok(grown.some((n) => !n.common && why(n) === '인연 30 필요'));
  const common = grown.find((n) => n.common && !daring(n) && why(n) === 'tomorrow')!;
  assert.ok(common, '겁 많은 서민도 인연 0에서 부를 수 있다');
  assert.ok(recruit(common) && why(common) === 'promised');
  recruit(common);
  common.bond = -1;
  assert.equal(why(common), '사이가 나쁘다');
  assert.equal(recruit(common), null);
  common.school = { kind: 'bond', n: 0, since: 5 };
  assert.equal(why(common), '철의 기사에게 매인 몸');
  delete common.school;
  common.bond = 0;
  common.injuredUntil = G.mins + 1;
  assert.equal(why(common), '다쳤거나 지쳤다');
  assert.equal(recruit(common), null);
  delete common.injuredUntil;
  G.crewTrip = { day: 5, id: 'pitTop', pay: 0, crew: [common.id], spots: [[1, 1]], arrive: 600, back: 900 };
  assert.equal(why(common), '다쳤거나 지쳤다', '이미 의뢰를 나간 사람은 부를 수 없다');
  G.crewTrip = null;

  const fixed = grown.find((n) => !n.common && why(n) === '인연 30 필요')!;
  fixed.bond = 29;
  assert.equal(why(fixed), '인연 30 필요');
  fixed.bond = 30;
  assert.equal(why(fixed), daring(fixed, 30) ? 'tomorrow' : '겁을 낸다');

  for (const n of grown) n.bond = 100;
  const open = grown.filter((n) => why(n) === 'tomorrow');
  assert.ok(open.length > MATE_MAX && open.every((n) => refusal(n) === null));
  for (const n of open.slice(0, MATE_MAX)) assert.ok(recruit(n));
  assert.equal(promisedMates().length, MATE_MAX);
  assert.equal(why(open[0]), 'promised');
  assert.equal(why(open[MATE_MAX]), '3명까지만');
  assert.equal(recruit(open[MATE_MAX]), null);
  assert.ok(recruit(open[0]) && open[0].ventureDay === undefined, '약속을 무른다');
  assert.equal(why(open[MATE_MAX]), 'tomorrow', '무르면 자리가 난다');
  // 옛 기준으로 잡힌 약속은 그대로 남는다
  const legacy = grown.find((n) => !n.common && n.ventureDay === undefined && daring(n, 10) && refusal(n) === null)!;
  legacy.bond = 10;
  assert.equal(refusal(legacy), 'stranger');
  legacy.ventureDay = 6;
  const id = legacy.id;
  saveGame(); loadGame();
  const n = G.npcs.find((m) => m.id === id)!;
  assert.equal(n.ventureDay, 6);
  assert.equal(why(n), 'promised');
  at(6, 7 * 60 - 1); mateTurn(6, 7 * 60 - 1);
  assert.ok(!n.follow);
  at(6, 7 * 60); mateTurn(6, 7 * 60);
  assert.ok(n.follow && why(n) === 'with' && canDismiss(n));
  assert.ok(recruit(n) && !n.follow, '돌려보낸다');
}

// 4) 함께 나가지 않는 사람은 여관에 있어도 못 부른다
{
  at(6, 19 * 60);
  [P.x, P.y] = innH.floors[0];
  moveParentsOut(P.home!);
  const jobs = ['영주', '경비대장', '교사', '의원', '마법사', '현자', '당주', '영주의 딸'];
  const barred = G.npcs.filter((n) => n.partyRole || n.loner || n.home === parentsH || jobs.includes(n.job));
  assert.equal(barred.filter((n) => n.partyRole).length, 4);
  assert.equal(barred.filter((n) => n.home === parentsH).length, 2);
  assert.ok(barred.some((n) => n.loner));
  for (const job of jobs.filter((j) => j !== '현자')) assert.ok(barred.some((n) => n.job === job), job);
  for (const n of [...barred, G.students[0]]) {
    n.bond = 100;
    const old = [n.x, n.y] as const;
    [n.x, n.y] = innH.floors[1];
    assert.equal(recruit(n), null, n.name);
    assert.deepEqual(mateOptions(n), [], n.name);
    [n.x, n.y] = old;
  }
}

// 5) 반 친구에게 말 걸기·게시판·인연 창은 같은 인연 기준을 쓴다
{
  for (const n of G.npcs) if (n.follow || n.ventureDay !== undefined) { n.follow = false; delete n.mateDay; delete n.ventureDay; }
  at(8, 12 * 60);
  for (const common of [true, false]) {
    const kid = G.students.slice(1).find((n) => !!n.common === common && G.npcs.includes(n) && n.job === '학생')!;
    kid.key = null;
    for (const [bond, expected] of common ? [[-1, '사이가 나쁘다'], [0, 'today']] as const : [[15, '인연 30 필요'], [29, '인연 30 필요'], [30, 'today']] as const) {
      kid.bond = bond;
      const info = classmateSummary(kid), invited = expected === 'today';
      assert.equal(why(kid), expected);
      assert.equal(info.invitable, invited);
      assert.equal(info.inviteText, invited ? '동료 가능' : expected);
      assert.equal(mateOptions(kid).length, invited ? 1 : 0);
    }
    assert.ok(recruit(kid) && kid.follow && kid.mateDay === 8);
    kid.bond = -1;
    mateTurn(8, 12 * 60);
    assert.ok(kid.follow, '이미 따라가는 반 친구는 인연이 낮아져도 남는다');
  }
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

// 7) 이주민은 도착하자마자 인연 0으로 부를 수 있다
{
  at(8, 12 * 60);
  const ids = new Set(G.npcs.map((n) => n.id));
  for (const home of lordHousesForSale()) home.lordOwned = undefined; // 집을 사지 못한 경우도 확인한다
  G.npcs = G.npcs.filter((n) => !n.common || G.students.includes(n));
  G.nextSettlers = 8;
  newcomers(8);
  const arrived = G.npcs.filter((n) => !ids.has(n.id));
  assert.ok(arrived.length > 0);
  for (const n of arrived) {
    assert.ok(n.common && n.home.visitor);
    assert.equal(canVenture(n), false, '주인공이 부를 수 있어도 주민 파티에 끼는 범위는 같다');
    assert.equal(n.bond ?? 0, 0);
    assert.ok(recruitList().includes(n));
    assert.equal(why(n), 'tomorrow');
  }
  assert.ok(recruit(arrived[0]));
}
console.log('파티 모집 테스트 통과');
