// 집마다 하는 일·싸움 직업·서민·괴인의 집 (2026-12-31 사용자 결정, docs/gear-village-plan.md)
import assert from 'node:assert/strict';
const store = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { homeAt, houses, I, INN_LOFT, innH } from '../src/game/map/map';
import { startChapter6 } from '../src/game/prologue/ch6';
import { loadGame, saveGame } from '../src/game/save';
import { fightKey, fightLine, levelOf, mateProfile } from '../src/game/combat/rowDuel';
import { HEROES } from '../src/game/battle-dd/roster';
import { isCrafted } from '../src/game/units/crafted';
import { npcDie } from '../src/game/units/people';
import { newcomers } from '../src/game/village/visitors';
import { stepTradeEconomy } from '../src/game/village/tradeEconomy';
import { COMMON_FIGHTS, COMMON_TOTAL, commonRoom } from '../src/game/village/townRoles';
import { plotTilesOf } from '../src/game/village/farmEconomy';
import { initNpcPlans } from '../src/game/units/schedule';
import { hourOf } from '../src/game/core/time';
import { houseSpots } from '../src/game/village/storage';
import { lookOf } from '../src/game/render/manaPeople';

seedEvents(412);
initVillage();
const at = (name: string) => G.npcs.filter((n) => n.home.name === name);
const by = (name: string) => G.npcs.find((n) => n.name === name)!;

// 1) 집마다 하는 일
assert.equal(at('의원').filter((n) => n.job === '의원').length, 2);
assert.equal(at('경비 초소').filter((n) => n.job === '경비병').length, 4, '경비병은 넷 모두 초소에 산다');
assert.ok(at('경비 초소').some((n) => n.shift === 'day') && at('경비 초소').some((n) => n.shift === 'night'));
assert.equal(at('골목 동쪽 집').filter((n) => n.job === '숲 사냥꾼').length, 3);
assert.equal(at(INN_LOFT).length, 9);
assert.ok(at(INN_LOFT).every((n) => n.common && n.job === '농부'));
assert.ok(houses.some((h) => h.name === INN_LOFT) && houses.every((h) => h !== innH), '여관 2층은 여관과 다른 살림이다');

assert.equal(at('대장간').filter((n) => n.job === '대장장이').length, 2);
assert.equal(by('유디트').job, '기사 견습');
assert.deepEqual(houses.filter((h) => h.lordOwned).map((h) => h.name).sort(), ['개울가 집', '남쪽 이층집', '수레 마당 집', '재봉사 집'], '영주 빈집 넷');
// 여관 2층 농부 아홉은 옛 여섯 집이 부치던 밭 70칸으로 출근한다. 마을 밭은 재편 전과 같은 182칸이다
const farm = houses.find((h) => h.name === INN_LOFT)!;
assert.equal(plotTilesOf(farm).length, 70);
assert.equal(houses.reduce((sum, h) => sum + plotTilesOf(h).length, 0), 182);
initNpcPlans(8);
for (const n of at(farm.name)) assert.ok(plotTilesOf(farm).includes(I(...n.anchor!)), `${n.name}은 농부들 몫 밭으로 출근한다`);
initNpcPlans(hourOf());

// 2) 서민: 서른셋(클라라 자리까지. 클라라는 세지 않는다), 직업 열셋에 둘셋씩, 경험 0단계, 누구나 죽는다
const common = G.npcs.filter((n) => n.common);
assert.equal(common.length, COMMON_TOTAL - 1);
for (const job of COMMON_FIGHTS) assert.ok([2, 3].includes(common.filter((n) => n.fightJob === job).length), job);
assert.ok(common.every((n) => levelOf(n) === 0 && (!isCrafted(n) || n === G.culprit)));

// 3) 고정 인물: 직업이 있고, 싸우는 일은 3단계 나머지는 2단계, 죽지 않는다
const fixed = G.npcs.filter((n) => !n.common && n.fightJob);
assert.ok(fixed.length > 30);
assert.ok(fixed.every((n) => isCrafted(n) && [2, 3].includes(n.exp!.level)));
assert.ok(at('경비 초소').filter((n) => n.job === '경비병').every((n) => n.exp!.level === 3));
assert.equal(npcDie(by('미라'), '굶주려'), undefined);
assert.ok(G.npcs.includes(by('미라')));
for (const n of G.npcs) assert.ok(HEROES.some((h) => h.key === fightKey(n)), n.name);

// 4) 전투: 정해 둔 직업의 기술로 싸운다. 괴인은 미카의 수치에 이름만 다르고, 레이프는 번개다
const base = (key: string) => HEROES.find((h) => h.key === key)!;
assert.deepEqual(mateProfile(by('라라')).skills.slice(0, 7).map((s) => s.id), base('keeper').skills.map((s) => s.id));
const tail = mateProfile(by('네리사'));
assert.deepEqual(tail.skills.slice(0, base('mika').skills.length).map((s) => s.id), base('mika').skills.map((s) => s.id));
assert.ok(tail.skills.slice(0, base('mika').skills.length).every((s) => s.name.startsWith('[임시]')));
assert.notEqual(tail.art, 'mika', '주인공의 오른팔 그림을 쓰지 않는다');
assert.ok(mateProfile(by('레이프')).skills.some((s) => s.el === 'spark'));
assert.ok(mateProfile(by('레아')).skills.every((s) => s.el !== 'cold'));
assert.ok(mateProfile(by('벨라')).skills.some((s) => s.el === 'cold'));
assert.match(fightLine(by('네리사')), /^괴인 · 경험 2단계$/);

// 5) 괴인의 집: 꼬리 셋과 버섯 하나, 약초를 캐어 의원에 넘긴다
const odd = at('약초꾼의 집');
assert.deepEqual(odd.map((n) => [n.gender, n.odd]), [['F', 'tail'], ['M', 'tail'], ['F', 'tail'], ['M', 'cap']]);
const wear = (n: typeof odd[number]) => (lookOf(n as any) as { wear: [string][] }).wear.map(([p]) => p);
assert.ok(wear(odd[0]).includes('tail') && !wear(odd[0]).some((p) => ['body', 'pants', 'shoes', 'skirt'].includes(p)));
assert.ok(wear(odd[3]).includes('mushroom') && wear(odd[3]).includes('body'));
const clinic = at('의원')[0].home;
assert.equal(clinic.money, 5000);
const before = [odd[0].home.money, clinic.money, clinic.goods?.herbHenbane ?? 0];
stepTradeEconomy(1, 11 * 60);
const sold = (clinic.goods?.herbHenbane ?? 0) - before[2];
assert.equal(sold, 6, '재고가 차 있어도 하루 12닢어치, 여섯 포기까지 산다');
assert.equal(before[1] - clinic.money, 12);
assert.equal(odd[0].home.money - before[0], before[1] - clinic.money, '의원이 낸 만큼 받는다');
assert.ok(by('마리아').life!.rels![odd[0].id].score < 0, '마을 사람은 꺼린다');

// 여관 2층 궤짝은 1층 여관이 아니라 거기 사는 품꾼들의 것이다
const loftChest = houseSpots(houses.find((h) => h.name === INN_LOFT)!).chest;
assert.equal(homeAt(...loftChest)?.name, INN_LOFT);
assert.equal(homeAt(...houseSpots(innH).chest), innH);

// 6) 이주민: 서민 자리가 비어야 오고, 와도 정한 수를 넘지 않는다. 모두 서민이고 0단계다
const guard = by('도라');
guard.common = true; // 빈 한 자리(클라라가 비운 자리)를 채워 본다
const ids = new Set(G.npcs.map((n) => n.id));
G.nextSettlers = 0;
newcomers(5);
assert.ok(G.npcs.every((n) => ids.has(n.id)), '서민이 다 차 있으면 오지 않는다');
delete guard.common;
for (const n of common.filter((c) => c !== G.culprit).slice(0, 2)) assert.ok(npcDie(n, '굶주려') !== undefined || !G.npcs.includes(n), '서민은 죽는다');
assert.equal(commonRoom(), 3);
newcomers(6);
const fresh = G.npcs.filter((n) => !ids.has(n.id));
assert.ok(fresh.length >= 1 && fresh.length <= 3);
assert.ok(fresh.every((n) => n.common && !n.exp && (COMMON_FIGHTS as readonly string[]).includes(n.fightJob!)));

// 새 게임을 다시 시작하면 지난 판의 굶주림이 남지 않는다
houses.find((h) => h.name === INN_LOFT)!.hunger = 5;
// 7) 저장: 여관 2층과 직업이 그대로 돌아오고, 서민 표시가 없던 옛 판은 불러올 때 채운다
seedEvents(412);
initVillage();
startChapter6();
assert.equal(houses.find((h) => h.name === INN_LOFT)!.hunger, 0);
const count = G.npcs.length;
saveGame();
loadGame();
assert.equal(G.npcs.length, count);
assert.equal(at(INN_LOFT).length, 9);
assert.equal(by('네리사').odd, 'tail');
assert.equal(at('의원')[0].fightJob, at('의원')[0].job === '의원' ? 'physician' : undefined);
for (const n of G.npcs) delete n.common;
saveGame();
loadGame();
assert.ok(by('아델').common && at('의원').every((n) => !n.common));
console.log('집마다 하는 일과 싸움 직업 통과');
