// 서민과 약초꾼의 집 네 사람은 일터와 집만 오가고, 파티로 외곽에 나간 날 저녁에만 여관에 들른다 (units/leisure.ts homebound, 2027-01-01 사용자 결정)
import assert from 'node:assert/strict';
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { KnightTrip, Npc, Plan } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { insideTownWalls, W, pass, indoor } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { loadGame, saveGame } from '../src/game/save';
import { choosePastime, homebound, roamedToday } from '../src/game/units/leisure';
import { plan } from '../src/game/units/schedule';
import { mateTurn, recruit } from '../src/game/village/classmateCompanion';
import { canVenture } from '../src/game/village/venture';

const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
seedEvents(412);
initVillage();
P.story = 'main';
G.foes = [];
const at = (d: number, h: number) => { G.mins = d * 1440 + h * 60; };
const PLEASURE = ['square', 'inn', 'moat'], ERRAND = new Set(['sellCrop', 'buySeed', 'buyFood', 'reclaimFood', 'scrounge', 'borrow', 'care', 'festival']);
const folk = G.npcs.filter(homebound);
assert.ok(folk.length >= 36 && folk.some((n) => n.odd) && folk.some((n) => n.common));

// 1) 이레 동안(쉬는 날도) 놀러 나가지 않는다. 볼일로 나가는 걸음만 남는다
let others = 0;
for (let d = 7; d < 14; d++) for (let h = 5; h < 21; h++) {
  at(d, h);
  for (const n of folk) {
    const p = plan(n, h);
    if (ERRAND.has(p.key ?? '')) continue;
    if (n.job === '운반꾼' && p.key === 'haul1' && h < 11 && !p.label.startsWith('쉬는')) continue; // 장터 짐 나르기가 일이다
    assert.ok(!PLEASURE.includes(p.zone) && p.zone !== 'market' && p.zone !== 'play', `${n.name}(${n.job}) ${d}일 ${h}시 ${p.label}`);
  }
  others += G.npcs.filter((n) => !homebound(n) && !n.outsider && PLEASURE.includes(plan(n, h).zone)).length;
}
assert.ok(others > 0, '고정 인물은 전처럼 광장과 여관에 나온다');

// 2) 굶으면 먹을 것을 구하러 나간다. 돈이나 팔 곡식이 있으면 장터에 먼저 가므로 쉬는 시간의 선택만 본다
{
  const n = folk.find((m) => m.job === '흙꾼')!, was = n.home.hunger;
  const noon: Plan = { key: 'noon', label: '', zone: 'home' };
  at(14, 12);
  n.home.hunger = 9;
  assert.equal(choosePastime(n, 12, 14, '14:hungry', noon, null, false).key, 'scrounge');
  n.home.hunger = was; n.pastime = null;
}

// 3) 의뢰를 들고 나간 날 저녁에만 여관에 들른다
const inn = (n: Npc, d: number, h: number) => { at(d, h); return plan(n, h).zone === 'inn'; };
{
  const n = folk.find((m) => m.job === '농부' && canVenture(m))!;
  G.crewTrip = { day: 15, id: 'x', pay: 0, crew: [n.id], spots: [[1, 1]], arrive: 600, back: 900, home: 18 * 60, result: 'won' } as KnightTrip;
  assert.ok(inn(n, 15, 18) && inn(n, 15, 19));
  assert.ok(!inn(n, 15, 22), '밤에는 잔다');
  assert.ok(!inn(n, 16, 18) && !inn(n, 16, 20), '이튿날은 다시 집이다');
  G.crewTrip = null;
}

// 4) 주인공을 따라 성 밖에 나간 날도 같다. 마을 안에서만 다닌 날은 아니다
{
  at(17, 12);
  const n = folk.find((m) => canVenture(m) && m.job === '농부' && m.common && (m.bond ?? 0) === 0 && recruit(m))!;
  assert.ok(n, '인연 0인 농부가 게시판에서 약속한다');
  at(18, 7); mateTurn(18, 7 * 60);
  assert.ok(n.follow && !roamedToday(n, 18));
  const [hx, hy] = [P.x, P.y];
  let out = -1;
  for (let i = 0; i < pass.length && out < 0; i++) if (pass[i] && !indoor(i % W, Math.floor(i / W)) && !insideTownWalls(i % W, Math.floor(i / W))) out = i;
  [P.x, P.y] = [out % W, Math.floor(out / W)];
  mateTurn(18, 9 * 60);
  assert.equal(n.outDay, 18);
  [P.x, P.y] = [hx, hy];
  at(18, 17); recruit(n);
  assert.ok(!n.follow && inn(n, 18, 18), '헤어진 뒤에도 그날 저녁은 여관이다');
  saveGame(); loadGame();
  const again = G.npcs.find((m) => m.id === n.id)!;
  assert.ok(inn(again, 18, 19) && !inn(again, 19, 19));
}
console.log('일터와 집만 오가는 사람 테스트 통과');
