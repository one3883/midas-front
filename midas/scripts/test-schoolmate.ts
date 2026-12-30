// 새 게임 길잡이의 서민 동창 (prologue/schoolmate.ts): 맡으면 찾아와 말을 걸고, 앞장서고, 기다리고, 저장·밤·부상에도 끊기지 않는다
import assert from 'node:assert/strict';
import { combatSides, isCompanion } from '../src/game/combat/combat';
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { I, OUTDOOR_H, W, indoor, innH, warpIn, warpOut, generalStore } from '../src/game/map/map';
import { bfs, cheb } from '../src/game/map/path';
import { POSTS } from '../src/game/map/southwestPosts';
import { P } from '../src/game/player/player';
import { startChapter6 } from '../src/game/prologue/ch6';
import { LEAD_AHEAD, isSchoolmate, pickSchoolmate, schoolmate } from '../src/game/prologue/schoolmate';
import { cutAway, guideWay, startTutorial } from '../src/game/prologue/tutorial';
import { QUEST_SIGN, signFront } from '../src/game/rules/wayfinding';
import { loadGame, saveGame } from '../src/game/save';
import { dialogKey, dialogOpen } from '../src/game/ui/choice';
import { isCrafted } from '../src/game/units/crafted';
import { isExtra } from '../src/game/village/extras';
import { participant } from '../src/game/village/familyDevotion';
import { samePlayerSpace } from '../src/game/village/awareness';
import { collectPay, dropQuest, questWon, takeQuest, withClaim } from '../src/game/village/questBoard';
import { stepWorld } from '../src/game/world';

const DAY = 1440, CUT = POSTS.find((p) => p.id === 'shortcut')!;
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
const close = () => { let said = 0; while (dialogOpen() && said++ < 20) dialogKey('Enter'); G.paused = false; return said; };
const clock = (h: number) => { G.mins = Math.floor(G.mins / DAY) * DAY + h * 60; };
const board = signFront(QUEST_SIGN)!;
function fresh(seed: number) {
  seedEvents(seed);
  G.gameSeed = seed;
  initVillage();
  startChapter6();
  startTutorial();
  close();
  clock(9);
  [P.x, P.y] = board;
}
/** 말을 걸어 올 때까지 게시판 앞에 서 있는다 */
function meet(): Npc {
  for (let i = 0; i < 40 && !P.tutorialMate?.met; i++) { stepWorld(); }
  assert.ok(P.tutorialMate?.met, '찾아와 말을 건다');
  assert.ok(dialogOpen());
  close();
  return schoolmate()!;
}
/** 화살표를 따라 한 턴에 네 칸씩 걷는다 (주인공의 걸음과 비슷하다) */
let gap = 0, waited = 0;
function walkOn(stop: () => boolean, max = 400) {
  for (let i = 0; i < max && !stop(); i++) {
    for (let k = 0; k < 4 && !stop(); k++) {
      const w = guideWay();
      if (!w) break;
      const here = I(P.x, P.y), to = warpIn.get(here) ?? warpOut.get(here);
      if (to && w.mark.x === P.x && w.mark.y === P.y) { [P.x, P.y] = to; continue; }
      // 여섯 칸 앞을 가리키므로 길을 따라 한 칸만 걷는다
      const c = bfs(P.x, P.y, P.x + w.dir[0], P.y + w.dir[1])![0];
      [P.x, P.y] = [c % W, Math.floor(c / W)];
    }
    G.foes = G.foes.filter((f) => f.post); // 길에서 만나는 짐승은 이 테스트의 일이 아니다
    stepWorld();
    close();
    const n = schoolmate()!;
    if (samePlayerSpace(n.x, n.y)) gap = Math.max(gap, cheb(n, P));
    if (cheb(n, P) <= LEAD_AHEAD) waited++;
  }
}

// 고르기: 서민 품일꾼이고, 직접 만든 주민도 반 친구도 귀금속도 아니다. 같은 판이면 같은 사람이다
const names = new Set<string>();
for (const seed of [412, 7, 42, 99]) {
  fresh(seed);
  const n = pickSchoolmate()!;
  assert.ok(isExtra(n) && !isCrafted(n) && !G.students.includes(n) && !/^(금|은|백금)/.test(n.mat));
  assert.equal(pickSchoolmate(), n);
  names.add(n.name);
}
assert.ok(names.size > 1, '판마다 다르다');

fresh(412);
stepWorld();
assert.equal(P.tutorialMate, undefined, '맡기 전에는 아무도 정하지 않는다');
assert.ok(takeQuest('shortcut'));
const n = meet();
assert.ok(isSchoolmate(n) && isCompanion(n));
assert.ok(!isExtra(n) && !participant(n), '이야기꾼과 온몸 바꾸기가 데려가지 않는다');

// 서 있으면 앞에서 기다린다. 혼자 가 버리지 않는다
for (let i = 0; i < 20; i++) stepWorld();
assert.ok(P.y >= OUTDOOR_H);
if (samePlayerSpace(n.x, n.y)) assert.ok(cheb(n, P) <= LEAD_AHEAD + 1, `${cheb(n, P)}칸`);
else assert.ok(cheb(n, { x: innH.door[0], y: innH.door[1] }) <= 4, '먼저 나갔으면 문 앞에 있다');

// 따라 나선다. 앞장선 사람이 늘 곁에 있다
walkOn(() => P.y < OUTDOOR_H && P.y > innH.door[1] + 15);
assert.ok(!indoor(n.x, n.y) && cheb(n, P) <= 10, `나란히 걷는다 (${cheb(n, P)}칸)`);
for (let i = 0; i < 12; i++) stepWorld();
const [px, py] = [P.x, P.y];
const goal = CUT.foes[0].at;
const dist = (u: { x: number; y: number }) => Math.abs(u.x - goal[0]) + Math.abs(u.y - goal[1]);
assert.ok(dist(n) < dist(P) && cheb(n, P) >= LEAD_AHEAD, '앞에 서서 기다린다');
assert.deepEqual([P.x, P.y], [px, py]);

// 가게에 들렀다 나와도 다시 앞장선다
const shop = generalStore!.floors[0];
[P.x, P.y] = shop;
for (let i = 0; i < 10; i++) stepWorld();
[P.x, P.y] = [generalStore!.door[0], generalStore!.door[1] + 1];
for (let i = 0; i < 12; i++) { stepWorld(); close(); }
assert.ok(cheb(n, P) <= 10 && !indoor(n.x, n.y), `다시 만난다 (${cheb(n, P)}칸)`);

// 저장했다 불러와도 이어진다
saveGame();
loadGame();
G.paused = false;
let m = schoolmate()!;
assert.ok(m && m !== n && m.id === n.id && P.tutorialMate?.met && isSchoolmate(m));

// 밤에 집에 들어가면 돌아가 자고, 아침에 나서면 다시 온다
clock(21);
[P.x, P.y] = P.home.floors[0];
stepWorld();
close();
assert.ok(!m.follow && P.tutorialMate?.id === m.id);
G.mins += 11 * 60;
[P.x, P.y] = [P.home.door[0], P.home.door[1] + 1];
for (let i = 0; i < 15; i++) { stepWorld(); close(); }
assert.ok(m.follow && cheb(m, P) <= 10, `아침에 다시 온다 (${cheb(m, P)}칸)`);

// 의뢰를 놓으면 제 일로 돌아가고, 다시 맡으면 같은 사람이 온다
assert.ok(dropQuest());
stepWorld();
assert.ok(!m.follow && !isCompanion(m));
[P.x, P.y] = board;
assert.ok(takeQuest('shortcut'));
for (let i = 0; i < 6; i++) { stepWorld(); close(); }
assert.equal(P.tutorialMate?.id, m.id);
assert.ok(m.follow);

// 크게 다치면 다른 동창이 온다
m.body.몸통.hp = 0;
stepWorld();
stepWorld();
assert.ok(P.tutorialMate && P.tutorialMate.id !== m.id && !P.tutorialMate.met && !m.follow);
m = meet();

// 지름길까지 함께 간다. 도적 앞에서는 곁에 있고 우리 편에 선다
walkOn(() => cutAway() <= 30);
assert.ok(dist(m) < dist(P), '가게나 집에 들러 뒤처졌어도 다시 앞장선다');
walkOn(() => cutAway() <= 2);
assert.ok(cutAway() <= 2, `길목에 닿는다 (${P.x}, ${P.y})`);
stepWorld();
assert.ok(cheb(m, P) <= LEAD_AHEAD, `싸움 앞에서는 곁에 있다 (${cheb(m, P)}칸)`);
const foes = G.foes.filter((f) => f.post === 'shortcut');
assert.equal(foes.length, 4);
assert.ok(combatSides([foes[0]]).allies.includes(m));

// 이기면 품삯 20닢은 그대로 주인공 몫이고, 동창은 제 일로 돌아간다
withClaim({ mates: [m], loner: false, killer: m }, () => questWon('shortcut'));
stepWorld();
assert.ok(!m.follow && P.tutorialMate === undefined && isExtra(m));
assert.equal(collectPay(), 20);
assert.equal(P.tutorial, 'done');

// 올 사람이 아무도 없어도 막히지 않는다
fresh(7);
G.npcs = G.npcs.filter((o) => !isExtra(o));
takeQuest('shortcut');
for (let i = 0; i < 5; i++) stepWorld();
assert.equal(P.tutorialMate, undefined);
assert.ok(guideWay());
console.log(`길잡이 동창 통과 (가장 벌어진 거리 ${gap}칸, 곁에 있던 턴 ${waited})`);
