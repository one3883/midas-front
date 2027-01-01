// 빈자리 채우기: 이주민 기술자·연방 임명·경비병 모집 (2027-01-01 사용자 결정, village/vacancies.ts)
import assert from 'node:assert/strict';
const store = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
import { eventRandom, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { generalStore, guardH, houses } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { startChapter6 } from '../src/game/prologue/ch6';
import { loadGame, saveGame } from '../src/game/save';
import { isCrafted } from '../src/game/units/crafted';
import { family, isOliver, npcDie, removeNpc } from '../src/game/units/people';
import { initNpcPlans } from '../src/game/units/schedule';
import { spawnKnight } from '../src/game/village/federation';
import { settleSchool, teacherLabel, teacherOf } from '../src/game/village/knightSchool';
import { stepSuccession } from '../src/game/village/succession';
import { commonRoom } from '../src/game/village/townRoles';
import { appointOfficials, emptyTrade, GUARD_TOTAL, recruitGuards } from '../src/game/village/vacancies';
import { newcomers } from '../src/game/village/visitors';
import { reclaimEmptyHouses } from '../src/game/village/wants';

seedEvents(412);
initVillage();
startChapter6();
initNpcPlans();
P.gone = true;
const house = (name: string) => houses.find((h) => h.name === name)!;
const of = (job: string) => G.npcs.filter((n) => n.job === job && !n.outsider);
const clear = (name: string) => { for (const n of [...family(house(name))]) removeNpc(n); };

// 1) 빈자리가 없으면 아무 일도 없고 난수도 밀지 않는다
{
  assert.equal(of('경비병').length, GUARD_TOTAL, '새 판의 경비병 수가 기준이다');
  const people = G.npcs.length;
  seedEvents(7);
  const next = eventRandom();
  seedEvents(7);
  assert.equal(emptyTrade(), undefined);
  assert.deepEqual([appointOfficials(), recruitGuards()], [[], []]);
  assert.equal(eventRandom(), next);
  assert.equal(G.npcs.length, people);
}

// 2) 식구가 끊긴 의원: 기술을 가진 한 가족이 이주민이 오는 차례에 와서 의원에 산다
{
  clear('의원');
  stepSuccession();
  reclaimEmptyHouses();
  assert.ok(!house('의원').lordOwned, '가게는 영주의 빈집이 되지 않는다');
  assert.equal(emptyTrade()?.job, '의원');
  const [x, y] = house('의원').floors[0];
  const foes = G.foes;
  G.foes = [{ kind: 'tw', x, y } as (typeof G.foes)[number]];
  assert.equal(emptyTrade(), undefined, '뒤틀린 것이 안에 있으면 기다린다');
  G.foes = foes;
  const common = G.npcs.filter((n) => n.common).length;
  G.nextSettlers = 9;
  G.mins = 8 * 1440 + 7 * 60;
  newcomers(8);
  assert.equal(of('의원').length, 0, '올 날이 아니면 오지 않는다');
  newcomers(9);
  const docs = of('의원');
  assert.equal(docs.length, 2, '새 판의 의원처럼 둘이 온다');
  for (const n of docs) {
    assert.ok(n.home === house('의원') && n.age >= 20 && n.fightJob === 'physician' && n.exp?.level === 2);
    assert.ok(!n.common && n.filled && !isCrafted(n), '서민 자리를 쓰지 않고, 고정 인물도 아니다');
  }
  assert.equal(G.npcs.filter((n) => n.common).length, common);
  assert.ok(Object.values(house('의원').pantry ?? {}).some((q) => q > 0), '며칠 먹을 밀을 들고 온다');
  assert.equal(emptyTrade(), undefined);
  npcDie(docs[0], '병으로');
  assert.ok(!G.npcs.includes(docs[0]), '새로 온 의원은 죽는다');
  stepSuccession();
  assert.equal(emptyTrade(), undefined, '식구가 남아 있으면 또 오지 않는다');
  npcDie(docs[1], '병으로');
  assert.equal(emptyTrade()?.job, '의원', '또 비면 또 온다');
  newcomers(G.nextSettlers!);
  assert.equal(of('의원').length, 2);
}

// 2-1) 가게마다 새 판과 같은 구성의 가족이 온다. 남아 일하는 사람의 몫은 빼고 온다
{
  const jobs = (name: string) => family(house(name)).filter((n) => n.job !== '학생').map((n) => n.job).sort();
  for (const name of ['의수상점', '목수의 집', '대장간', '직물점', '방앗간', '빵집']) {
    const before = jobs(name);
    clear(name);
    stepSuccession();
    assert.equal(emptyTrade()?.shop, house(name));
    newcomers(G.nextSettlers!);
    assert.deepEqual(jobs(name), before, name);
    assert.equal(emptyTrade(), undefined, `${name}: 한 번에 찬다`);
  }
  const baker = of('제빵사')[0];
  for (const n of family(house('빵집'))) if (n !== baker) removeNpc(n);
  newcomers(G.nextSettlers!);
  assert.deepEqual(jobs('빵집'), ['여관 주인', '제빵사', '조리사']);
  assert.equal(of('제빵사')[0], baker, '남은 제빵사는 그대로 일한다');
}

// 3) 잡화점: 한 사람이라도 남아 있으면 그대로고, 모두 없어지면 새 식구 셋이 온다
{
  const [first, ...rest] = family(generalStore);
  for (const n of rest) removeNpc(n);
  assert.equal(emptyTrade(), undefined);
  removeNpc(first);
  assert.equal(emptyTrade()?.job, '잡화점 주인');
  newcomers(G.nextSettlers!);
  assert.deepEqual(family(generalStore).map((n) => [n.job, n.shift, n.gender, n.fightJob]), [
    ['잡화점 주인', 'day', 'M', 'merchant'], ['잡화점 안주인', 'dawn', 'F', 'merchant'], ['잡화점 아들', 'night', 'M', 'merchant']], '낮·새벽·밤을 나눠 본다');
}

// 4) 연방 임명: 징세관이 오는 날 함께 온다. 먼저 있던 사람의 이름과 능력은 이어받지 않는다
{
  const oliver = G.captain!, knight = teacherOf()!;
  assert.ok(isOliver(oliver));
  removeNpc(oliver);
  removeNpc(knight);
  settleSchool();
  stepSuccession();
  assert.ok(!of('경비대장').length && !teacherOf(), '아침 이어받기는 연방 직위를 채우지 않는다');
  spawnKnight('hunt');
  assert.ok(!of('경비대장').length, '사냥하러 온 기사는 사람을 데려오지 않는다');
  spawnKnight('tax');
  const captain = G.captain!, teacher = teacherOf()!;
  assert.ok(of('경비대장').length === 1 && captain === of('경비대장')[0] && captain !== oliver && !isOliver(captain));
  assert.ok(captain.home === guardH && captain.mat.includes('2단계') && captain.exp?.level === 3);
  assert.ok(teacher !== knight && teacher.home.name !== '철의 기사 집' && teacher.home.householdLabel === '교사 관사' && !teacher.home.lordOwned);
  assert.equal(teacherLabel(), teacher.name);
  assert.deepEqual(appointOfficials(), [], '두 번 오지 않는다');

  // 저장하고 불러와도 새 교사는 철의 기사가 되지 않고, 대장도 그 사람이다
  const names = [captain.name, teacher.name];
  saveGame();
  loadGame();
  assert.deepEqual([G.captain!.name, teacherOf()!.name], names);
  assert.ok(G.captain === of('경비대장')[0] && teacherOf()!.filled && !isCrafted(G.captain!) && !isCrafted(teacherOf()!));
  P.gone = true;
}

// 5) 경비병 모집: 모자란 만큼 가난한 집 서민이 나선다. 그 자리는 이주민 몫이 된다
{
  for (const n of of('경비병').slice(0, 2)) removeNpc(n);
  const room = commonRoom();
  const poorest = Math.min(...G.npcs.filter((n) => n.common && n.job !== '학생' && n.home !== P.home).map((n) => n.home.money));
  const hired = recruitGuards();
  assert.equal(hired.length, 2);
  assert.equal(of('경비병').length, GUARD_TOTAL);
  assert.equal(hired[0].home.money, poorest, '가난한 집부터');
  assert.ok(hired.every((n) => !n.common && n.filled && n.shift && n.home !== guardH && !isCrafted(n)), '제 집에서 다닌다');
  assert.equal(commonRoom(), room + 2);
  assert.ok(of('경비병').some((n) => n.shift === 'day') && of('경비병').some((n) => n.shift === 'night'), '낮과 밤을 나눈다');
}
console.log('빈자리 채우기: 이주민 기술자·연방 임명·경비병 모집·저장 확인');
