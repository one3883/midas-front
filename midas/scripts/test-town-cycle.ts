// 마을의 순환: 식구가 끊긴 집이 영주의 빈집으로 돌아오고, 이주민이 들어와 다시 찬다 (village/wants.ts reclaimEmptyHouses, village/visitors.ts)
import assert from 'node:assert/strict';
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { FamilyRelic, Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { B, houses, lordH } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { family } from '../src/game/units/people';
import { stepLodging } from '../src/game/village/lodging';
import { partyHouse } from '../src/game/village/questParty';
import { newcomers } from '../src/game/village/visitors';
import { reclaimEmptyHouses } from '../src/game/village/wants';

const settlers = () => G.npcs.filter((n) => !n.outsider && n.home !== lordH && houses.includes(n.home));
const empty = (h: Npc['home']) => { G.npcs = G.npcs.filter((n) => n.home !== h); };
const house = (name: string) => houses.find((h) => h.name === name)!;

function start(seed: number) {
  seedEvents(seed);
  initVillage();
  P.gone = true;
  G.paused = false;
  G.familyRelics = [];
  G.wholePressure = {};
  G.foes = [];
}

// 끊긴 살림집은 돈·유물과 함께 영주에게 돌아가고, 가게·주인공 집·토벌대가 살 집은 그대로다
{
  start(412);
  const h = house('창고지기의 집'), shop = house('대장간') ?? house('의원');
  const relic = (id: number, state: FamilyRelic['state']): FamilyRelic => ({
    origin: { id, name: '옛 식구', day: 1 }, homeId: h.id, grade: '영웅', form: 'sword', habit: 'loyal',
    grudges: [], grievance: 'blocked', silentKin: [], protectedKin: [], state,
  });
  const keeper = G.npcs.find((n) => n.home === house('농가'))!;
  G.familyRelics = [relic(9001, { kind: 'home', makerId: 1 }), relic(9002, { kind: 'held', makerId: 1, holderId: 9003 }),
    relic(9004, { kind: 'held', makerId: 1, holderId: keeper.id })];
  h.money = 30;
  h.hunger = 6;
  const held = lordH.money;
  reclaimEmptyHouses();
  assert.ok(!h.lordOwned, '식구가 있으면 남의 집이다');
  empty(h);
  empty(shop);
  const [x, y] = h.floors[0];
  G.foes = [{ kind: 'tw', x, y } as (typeof G.foes)[number]];
  reclaimEmptyHouses();
  assert.ok(!h.lordOwned, '뒤틀린 것이 안에 있으면 기다린다');
  G.foes = [];
  reclaimEmptyHouses();
  assert.ok(h.lordOwned && h.money === 0 && h.hunger === 0);
  assert.equal(lordH.money, held + 30);
  assert.deepEqual(G.familyRelics.map((r) => [r.homeId, r.state.kind]), [[h.id, 'shelf'], [h.id, 'shelf'], [h.id, 'held']]);
  assert.ok(!shop.lordOwned && !partyHouse()!.lordOwned && !house('주인공 집').lordOwned);
  reclaimEmptyHouses();
  assert.equal(lordH.money, held + 30, '두 번 걷지 않는다');
}

// 사흘마다 한 집씩 끊겨도 빈집이 다시 찬다. 고치기 전에는 끊긴 집이 영영 비었다
for (const seed of [1, 2, 3, 4]) {
  start(seed);
  const before = settlers().length, line: number[] = [];
  let lost = 0;
  const plain = ['창고지기의 집', '농가', '강둑집', '골목 동쪽 집', '과수원지기 집', '남문 농가'].map(house);
  for (let d = 1; d <= 60; d++) {
    G.mins = d * 1440 + 7 * 60;
    if (d % 3 === 0) {
      const h = plain[(d / 3) % plain.length];
      lost += family(h).length;
      empty(h);
    }
    reclaimEmptyHouses();
    newcomers(d);
    G.mins = d * 1440 + 21 * 60;
    stepLodging();
    G.npcs = G.npcs.filter((n) => !n.nomad); // 거리로 나선 이는 떠난 것으로 친다
    if (d % 10 === 0) line.push(settlers().length);
  }
  const vacant = houses.filter((h) => h.lordOwned && !family(h).length).length;
  console.log(`순환 ${seed}: 처음 ${before}명, 10일마다 ${line.join('·')}명, 잃은 사람 ${lost}명, 남은 빈집 ${vacant}채`);
  assert.ok(G.npcs.every((n) => B.includes(n.home) || n.lodger), '집 없는 사람이 남지 않는다');
  assert.ok(plain.some((h) => family(h).length && family(h).every((n) => n.age >= 20)), '끊긴 집에 새 식구가 든다');
}
console.log('마을 순환: 빈집 되돌리기·유물 넘기기·이주민 정착 확인');
