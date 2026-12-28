// 숲 사냥꾼은 한번 나선 맹수를 끝까지 쫓는다 (units/npcAI.ts, Foe.hunters)
import assert from 'node:assert/strict';
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { bfs, cheb } from '../src/game/map/path';
import { makeBear } from '../src/game/units/foes';
import { stepNpc } from '../src/game/units/npcAI';
import { P } from '../src/game/player/player';

seedEvents(1); initVillage();
P.gone = true;
G.mins = 10 * 60;
const hunter = G.npcs.find((n) => n.job === '숲 사냥꾼')!;
G.npcs = [hunter];

/** 남문 밖에서 남서 곰까지: 직선으로는 가까운데 길은 멀리 돌아간다 */
const chaseFrom = (hurt: boolean) => {
  [hunter.x, hunter.y] = [77, 185];
  hunter.key = null; hunter.path = [];
  const bear = makeBear(15, 187, [1, 0]);
  G.foes = [bear];
  const steps = bfs(hunter.x, hunter.y, bear.x, bear.y)!.length;
  assert.ok(cheb(hunter, bear) <= 65 && steps > 150, '돌아가는 길이어야 시험이 된다');
  let far = 0;
  for (let i = 0; i < steps * 2 && G.foes.includes(bear) && bear.hp > 0 && cheb(hunter, bear) > 4; i++) {
    stepNpc(hunter);
    G.mins += 2;
    far = Math.max(far, cheb(hunter, bear));
    if (hurt) hunter.body.몸통.hp = 5; // 걷는 동안 아물지 않게 붙들어 둔다
  }
  return { bear, far };
};

// 1) 도중에 직선 거리가 65칸을 넘어도 돌아서지 않고 닿는다
const { bear, far } = chaseFrom(false);
assert.ok(far > 65, '길이 65칸 밖으로 돌아간다');
assert.ok(bear.hp <= 0 || !G.foes.includes(bear) || cheb(hunter, bear) <= 4, '끝까지 쫓아 활이 닿는 데까지 간다');
assert.deepEqual(bear.hunters, [hunter.id]);

// 2) 침대에 누울 만큼 다치면 멀어진 맹수를 놓는다
G.mins = 10 * 60;
const worn = chaseFrom(true);
assert.ok(cheb(hunter, worn.bear) > 4, '크게 다치면 쫓기를 그만둔다');

// 3) 저장에 남는다
assert.deepEqual(JSON.parse(JSON.stringify(bear)).hunters, [hunter.id]);
console.log('사냥꾼 끝까지 쫓기 통과');
