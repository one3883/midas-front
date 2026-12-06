import assert from 'node:assert/strict';

const storage = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => storage.get(k) ?? null,
  setItem: (k: string, v: string) => { storage.set(k, v); },
  removeItem: (k: string) => { storage.delete(k); },
};

class FakeImage {
  src = '';
  complete = true;
  naturalWidth = 80;
}
(globalThis as Record<string, unknown>).Image = FakeImage;
(globalThis as Record<string, unknown>).HTMLImageElement = FakeImage;

import { initVillage } from '../src/game/initVillage';
import { G, glowers } from '../src/game/core/state';
import { seedEvents } from '../src/game/core/random';
import { advanceClock } from '../src/game/clock';
import { P } from '../src/game/player/player';
import { addItem, countItem, ITEM_NAMES, removeItem } from '../src/game/player/inventory';
import { killFoe } from '../src/game/combat/fieldCombat';
import { attacksOf } from '../src/game/combat/attacks';
import { makeBear } from '../src/game/units/foes';
import { FIGHTERS, npcDie } from '../src/game/units/people';
import { stepWorld } from '../src/game/world';
import { EXIT_W, epass, generalStore, houses, innH, lordH, shopCounter } from '../src/game/map/map';
import { CROP_IDS, CROPS, WHEAT_ID } from '../src/game/map/crops';
import { GOODS } from '../src/game/village/goods';
import { buyFoodAtMarket, eatDinnerFromPantry, marketOffersFor, pantryMealsOf } from '../src/game/village/farmEconomy';
import { stepTavernVisit } from '../src/game/village/tradeEconomy';
import { bagLines, deliverGoodToHouse, directDeliveryPrice, refreshVillageShortages, sellItem, sellPrice, sellPriceTag, shortageTierOf } from '../src/game/rules/trade';
import { equipRelic } from '../src/game/player/relics';
import { intactLimbsOf, matPartPrice, moodBlockedDoor, rescueHalfTwisted, startArtisanMood, stepArtisanMoodTick, submitMoodMaterials, takeMatPartFromNpc } from '../src/game/village/artisanMood';
import { smithyH, tailorShopH } from '../src/game/map/map';
import { hasItemIcon } from '../src/game/ui/itemIcons';
import { iconFor } from '../src/game/render/sprites';
import { clearPortraitCache, portraitOf } from '../src/game/ui/portrait';
import { IRON_KNIGHT } from '../src/game/units/dialogue';
import { stepNpc } from '../src/game/units/npcAI';
import { startChapter6 } from '../src/game/prologue/ch6';
import { saveGame, loadGame } from '../src/game/save';
import { family } from '../src/game/units/people';

seedEvents(412);
initVillage();

// 1. 새벽 2~4시 강제 귀가 워프 제거 & 시간별 수면 부족 피로 검증
P.story = 'free';
P.x = 20;
P.y = 20;
P.stamina = 100;
G.mins = 24 * 60 + 60 + 50; // 01:50
for (let i = 0; i < 80; i++) {
  for (let f = 0; f < 60; f++) advanceClock(16);
  advanceClock(40);
}
assert.equal(P.x, 20, '02~04시에도 플레이어가 집으로 워프되지 않아야 함');
assert.equal(P.y, 20);
assert.equal(G.passOut, false);
assert.ok(P.stamina <= 88, `02:00·03:00 두 차례 피로가 누적되어야 함: ${P.stamina}`);

// 2. 잡화점 3교대 근무 검증
assert.ok(G.npcs.some((n) => n.job === '잡화점 안주인' && n.shift === 'dawn'));
assert.ok(G.npcs.some((n) => n.job === '잡화점 주인' && n.shift === 'day'));
assert.ok(G.npcs.some((n) => n.job === '잡화점 아들' && n.shift === 'night'));
const dayKeeper = G.npcs.find((n) => n.job === '잡화점 주인')!;
G.mins = 24 * 60 + 13 * 60;
dayKeeper.x = shopCounter[0];
dayKeeper.y = shopCounter[1];
dayKeeper.key = 'shop';
assert.equal(atCounter(dayKeeper), true);

// 3. 야생동물 스폰 & 사냥꾼 활(사거리 4) + 플레이어 활·전리품(meat/hide)
for (const k of ['bear', 'snake', 'moose', 'fox', 'badger', 'squirrel'] as const) {
  assert.ok(G.foes.some((f) => f.kind === k), `${k}가 스폰되어야 함`);
}
assert.ok(FIGHTERS.includes('숲 사냥꾼'));
const fh = G.npcs.find((n) => n.job === '숲 사냥꾼')!;
const pDummy = {
  ref: P, isP: true, isFoe: false, side: 'p' as const, name: P.name,
  init: 0, speed: 5, moveMax: 4, dodge: 12, armor: 0,
  status: { bleed: [], stun: 0, sleep: 0, guard: 0 }, surprised: false, door: false, dead: false, fled: false, charge: null,
};
assert.equal(attacksOf(pDummy).some((a) => a.n === '활 쏘기'), false, '활이 없으면 활 쏘기가 없어야 함');
addItem(P.inv, 'bow', 1);
assert.ok(attacksOf(pDummy).some((a) => a.n === '활 쏘기' && a.range === 4 && a.motion === 'bow'), '사냥활 보유 시 [활 쏘기] 해금');
removeItem(P.inv, 'bow', 1);

G.mins = 24 * 60 + 9 * 60;
const sx = EXIT_W[0] + 6;
const sy = EXIT_W[1];
fh.x = sx;
fh.y = sy;
fh.path = [];
const bear = makeBear(sx + 3, sy);
assert.ok(epass(bear.x, bear.y));
bear.hp = 4;
const money0 = fh.home.money;
G.foes = [bear];
G.monthRun = false;
let killed = false;
for (let i = 0; i < 15; i++) {
  stepWorld();
  if (!G.foes.includes(bear)) { killed = true; break; }
}
assert.equal(killed, true, '숲 사냥꾼이 곰을 사냥해야 함');
assert.equal(fh.home.money - money0, 4, '곰 사냥 포상금은 균형 있게 4냥이어야 함');

const pBear = makeBear(sx + 1, sy);
G.foes.push(pBear);
killFoe(pBear, P);
assert.ok(countItem(P.inv, 'meat') >= 2 && countItem(P.inv, 'hide') >= 1, '플레이어가 곰 처치 시 고기·가죽 전리품이 인벤토리에 들어와야 함');
removeItem(P.inv, 'meat', countItem(P.inv, 'meat'));
removeItem(P.inv, 'hide', countItem(P.inv, 'hide'));

// 4. 의원 초상화 (여성 + 55세 초과여도 physician 유지)
const doc = G.npcs.find((n) => n.job === '의원')!;
assert.equal(doc.gender, 'F');
doc.age = 60;
clearPortraitCache();
const docImg = portraitOf(doc) as FakeImage | null;
assert.ok(docImg && docImg.src.includes('village_physician'));

// 5. 전 품목 아이콘 + 잡화점 수확물 매입 -> 장터 판매 -> 주민 운반/저녁식사 + 여관/상인 초기 재고
import { atCounter } from '../src/game/village/shops';
const allIds = [
  'money', 'dagger', 'knot', 'hair', 'hoe', 'wateringCan', 'sickle', 'overnightSeed', 'bow',
  'dew', 'bracelet', 'wand', 'doll', 'excalibur', 'skyCloak', 'matPart',
  ...CROP_IDS,
  ...CROP_IDS.map((c) => CROPS[c].seedItem),
  ...Object.keys(GOODS),
];
for (const id of allIds) assert.equal(hasItemIcon(id), true, `아이콘 누락: ${id}`);
assert.ok((innH.goods?.bread ?? 0) > 0, '여관 초기 빵 재고가 있어야 함');

const storeMoney0 = generalStore.money;
assert.ok(storeMoney0 >= 40 && lordH.money >= 0);
addItem(P.inv, WHEAT_ID, 3);
const wheatPrice = CROPS[WHEAT_ID].salePrice;
const sellRes = sellItem(P, WHEAT_ID, 3);
assert.equal(sellRes.ok, true);
assert.equal(generalStore.money, storeMoney0 - wheatPrice * 3);
assert.equal(generalStore.forSale?.[WHEAT_ID], 3);
assert.equal(sellPrice('bow'), 17);
assert.equal(ITEM_NAMES.bow, '사냥활');

for (const h of houses) h.forSale = {};
const buyerH = houses.find((h) => family(h).length > 0 && h !== P.home)!;
buyerH.pantry = {};
buyerH.goods = {};
buyerH.mealCredit = 0;
buyerH.money = 30;
const buyerNpc = family(buyerH)[0];
buyerNpc.carry = null;
assert.ok(marketOffersFor(buyerH).some((o) => o.seller === generalStore && o.cropId === WHEAT_ID));
const bought = buyFoodAtMarket(buyerH, buyerNpc, 2);
assert.ok(bought.units > 0);
assert.equal(buyerNpc.carry?.cropId, WHEAT_ID);
assert.equal(generalStore.money, storeMoney0 - wheatPrice * (3 - bought.units));
buyerH.pantry[WHEAT_ID] = bought.units;
buyerNpc.carry = null;
assert.ok(pantryMealsOf(buyerH) > 0);
eatDinnerFromPantry(buyerH);
assert.equal(buyerH.hunger, 0);

// 6. 밤 수면(Z 말풍선) 상태의 NPC는 절대 걷지 않는지 검증
G.mins = 24 * 60 + 20 * 60 + 56; // 20:56 -> 22:00까지 진행
for (let i = 0; i < 32; i++) stepWorld();
const posSnapshot = new Map(G.npcs.map((n) => [n.id, [n.x, n.y]]));
stepWorld();
for (const n of G.npcs) {
  const prev = posSnapshot.get(n.id)!;
  if (n.key === 'sleep' || iconFor(n) === 'Z') {
    assert.equal(n.path.length, 0, `${n.name}이(가) 잠든 상태(Z)인데 이동 경로가 남아 있음`);
    assert.deepEqual([n.x, n.y], prev, `${n.name}이(가) Z 말풍선 상태에서 움직임`);
  }
}

// 7. 여관 안전장치 & 성향별(생존본능·의리 낮음) 소비/갈등 검증
const cautiousH = houses.find((h) => h !== innH && h !== P.home && family(h).some((m) => m.job !== '아이'))!;
const cautiousNpc = family(cautiousH).find((m) => m.job !== '아이')!;
innH.goods = { ...innH.goods, stew: 3, bread: 3 };
cautiousH.money = 6; // 여유 부족: 겨울 보온석/비축 여유 없음
cautiousNpc.tr.자기보호 = 65;
cautiousNpc.tr.의리 = 65;
cautiousNpc.tavernSlot = undefined;
cautiousNpc.pastime = { slot: '1:eve-cautious', plan: { key: 'tavern', label: '여관 모임', zone: 'inn' } };
stepTavernVisit(cautiousNpc, 1);
assert.equal(cautiousH.money, 6, '건실한 주민은 살림 여유가 부족하면 여관에서 돈을 쓰지 않아야 함');

const recklessNpc = family(cautiousH).find((m) => m !== cautiousNpc && m.job !== '아이') ?? cautiousNpc;
const innBeforeReckless = innH.money;
cautiousH.money = 5; // 딱 stew 5냥만 있음 -> 써 버리면 빈털터리
recklessNpc.tr.자기보호 = 15;
recklessNpc.tr.의리 = 15;
recklessNpc.tavernSlot = undefined;
recklessNpc.pastime = { slot: '1:eve-reckless', plan: { key: 'tavern', label: '여관 모임', zone: 'inn' } };
stepTavernVisit(recklessNpc, 1);
assert.equal(cautiousH.money, 0, '생존본능·의리가 낮은 주민은 여유가 없어도 여관에서 돈을 탕진해야 함');
assert.equal(innH.money, innBeforeReckless + 5, '여관 금고에 매출이 들어가야 함');

// 8. 저장/불러오기 및 프롤로그 6장 전환 이상 없음 확인
saveGame();
loadGame();
startChapter6();
assert.ok(P.story === 'ch6' && bagLines(P).length >= 3);

// 9. 철의 기사(한쪽 다리 결손 포함) 곰 교전·승리, 사냥꾼 비번 중 곰 추적, 철의 기사 art/portraits 기사 초상화 무작위 배정 검증
seedEvents(412);
G.dead = false;
G.paused = false;
G.npcs = [];
G.foes = [];
G.corpses = [];
G.mins = 24 * 60 + 12 * 60;
initVillage();
G.monthRun = false;
P.x = 1;
P.y = 1;
const ik = G.npcs.find((n) => n.job === '교사')!;
ik.name = IRON_KNIGHT;
ik.body.왼다리.hp = 0; // 프롤로그 4장~6장과 똑같이 한쪽 다리가 없는 상태에서도 맞서 이겨야 함
ik.x = sx;
ik.y = sy;
ik.path = [];
const bearForIk = makeBear(sx + 1, sy);
G.foes = [bearForIk];
for (let i = 0; i < 15; i++) {
  stepWorld();
  assert.notEqual(
    ik.key,
    'flee2',
    `철의 기사는 곰을 피해 도망치지 않고 싸워야 함 (i=${i}, bearHp=${bearForIk.hp}, head=${ik.body.머리.hp}, torso=${ik.body.몸통.hp}, arms=${ik.body.왼팔.hp}/${ik.body.오른팔.hp}, legs=${ik.body.왼다리.hp}/${ik.body.오른다리.hp})`,
  );
  if (!G.foes.includes(bearForIk)) break;
}
assert.equal(
  G.foes.includes(bearForIk),
  false,
  `철의 기사가 곰과의 싸움에서 이겨야 함 (key=${ik.key}, hp=${bearForIk.hp}, body=${ik.body.몸통.hp}, leg=${ik.body.왼다리.hp}/${ik.body.오른다리.hp}, arm=${ik.body.왼팔.hp}/${ik.body.오른팔.hp}, ikPos=${ik.x},${ik.y}, bearPos=${bearForIk.x},${bearForIk.y})`,
);

const offDutyHunter = G.npcs.find((n) => n.job === '숲 사냥꾼')!;
offDutyHunter.x = sx;
offDutyHunter.y = sy;
offDutyHunter.path = [];
const farBear = makeBear(sx + 20, sy);
G.foes = [farBear];
stepNpc(offDutyHunter, 20); // 비번 시간에도 스폰된 곰을 찾아가야 함
assert.equal(offDutyHunter.key, 'fight', '숲 사냥꾼은 스폰된 곰을 비번에도 찾아 나서야 함');

for (const job of ['대장장이', '농부', '강꾼']) {
  const civ = G.npcs.find((n) => n.job === job) ?? G.npcs.find((n) => n.job === '농부')!;
  const origJob = civ.job;
  civ.job = job;
  civ.tr.자기보호 = 15;
  civ.tr.의리 = 85;
  civ.x = sx;
  civ.y = sy;
  civ.path = [];
  const nearBear = makeBear(sx + 1, sy);
  G.foes = [nearBear];
  stepNpc(civ, 12);
  assert.notEqual(civ.key, 'fight', `${job}은 곰과 맞서 싸우지 않고 도망/대피해야 함`);
  assert.ok(civ.key === 'flee2' || civ.key === 'alarm' || civ.key === 'hide', `${job} 위험 회피 상태 확인 (key=${civ.key})`);
  civ.job = origJob;
}

const ikPortraits = new Set<string>();
for (const seed of [1, 7, 13, 29, 53, 97]) {
  clearPortraitCache();
  ik.portraitSeed = seed;
  const img = portraitOf(ik) as unknown as { src: string } | null;
  assert.ok(img && img.src && !img.src.includes('iron-knight-portrait'), '철의 기사 초상화는 전용 고정 PNG가 아니라 기사 풀에서 뽑아야 함');
  ikPortraits.add(img.src);
}
assert.ok(ikPortraits.size >= 2, `철의 기사 초상화가 art/portraits 기사 풀에서 무작위로 나와야 함 (추출=${ikPortraits.size})`);

// 10. 실물 경제 동적 시세·공급 위기·여관 직거래 납품·저장/불러오기 검증
for (const b of [...houses, generalStore, innH]) {
  if (b.goods) delete b.goods.meat;
  if (b.forSale) delete b.forSale.meat;
}
refreshVillageShortages();
assert.equal(shortageTierOf('meat'), 2, '마을에 고기가 바닥나면 극심한 품귀(2단계)여야 함');
assert.equal(sellPriceTag('meat'), '급구 ×2');
assert.equal(sellPrice('meat'), 4, '고기가 급구 상태일 때 잡화점 매입가가 2배(2->4냥)여야 함');
assert.equal(directDeliveryPrice('meat'), 7, '고기가 급구 상태일 때 여관 직납가는 7냥이어야 함');

G.crisis = { kind: 'bear', untilDay: 20, reason: '사나운 곰으로 사냥길 막힘', goods: ['meat', 'hide'] };
innH.goods = { ...innH.goods, meat: 1 };
refreshVillageShortages();
assert.ok(shortageTierOf('meat') >= 1, '곰 위기 중에는 고기 품귀 시세가 유지되어야 함');

saveGame();
G.crisis = null;
G.shortage = {};
loadGame();
assert.equal(G.crisis?.kind, 'bear', '저장/불러오기 후 공급 위기 상태가 유지되어야 함');

const innMoneyBefore = innH.money;
const playerMoneyBefore = G.money;
addItem(P.inv, 'meat', 1);
const delivRes = deliverGoodToHouse(P, innH, 'meat', 1);
assert.equal(delivRes.ok, true, '여관에 고기를 직접 납품할 수 있어야 함');
assert.equal(innH.money, innMoneyBefore - delivRes.money);
assert.equal(G.money, playerMoneyBefore + delivRes.money);
assert.equal(innH.goods?.meat, 2);

const crisisBear = makeBear(sx + 1, sy);
G.foes = [crisisBear];
killFoe(crisisBear, P);
assert.equal(G.crisis, null, '곰을 처치해 곰이 남아 있지 않으면 공급 위기가 즉시 해소되어야 함');

// 11. 트라우마 누적·여관 난동·우발 뒤틀림 연쇄 검증
const tHouse = houses.find((h) => h !== innH && h !== P.home && family(h).length >= 2)!;
const [tVictim, tKin] = family(tHouse);
tKin.trauma = 0;
npcDie(tVictim, '실험용 사고로');
assert.ok((tKin.trauma ?? 0) >= 35, '가족 사망 시 남은 식구 트라우마가 크게 쌓여야 함');

tKin.trauma = 78;
const innPatron = G.npcs.find((n) => n !== tKin && n.home !== innH && n.job !== '아이')!;
innPatron.trauma = 0;
innPatron.x = innH.floors[0][0];
innPatron.y = innH.floors[0][1];
tKin.x = innH.floors[0][0];
tKin.y = innH.floors[0][1];
tKin.tavernSlot = undefined;
tKin.pastime = { slot: '2:eve-brawl', plan: { key: 'tavern', label: '여관 모임', zone: 'inn' } };
stepTavernVisit(tKin, 2);
assert.ok((innPatron.trauma ?? 0) >= 12, '여관 난동 피해자도 트라우마가 전염되어야 함');
assert.ok((tKin.trauma ?? 0) < 78, '여관 난동으로 분노를 터뜨리면 일시적으로 트라우마가 내려가야 함');

const spiralNpc = G.npcs.find((n) => n !== tKin && n !== innPatron && n.home !== innH && n.job !== '아이')!;
spiralNpc.trauma = 96;
spiralNpc.x = innH.floors[0][0];
spiralNpc.y = innH.floors[0][1];
spiralNpc.tavernSlot = undefined;
spiralNpc.pastime = { slot: '2:eve-spiral', plan: { key: 'tavern', label: '여관 모임', zone: 'inn' } };
G.foes = [];
stepTavernVisit(spiralNpc, 2);
assert.equal(G.npcs.includes(spiralNpc), false, '트라우마 임계 주민은 여관 난동 중 우발적으로 뒤틀려야 함');
const spiralTw = G.foes.find((f) => f.kind === 'tw' && f.origin === spiralNpc.name);
assert.ok(spiralTw && spiralTw.aggr === true, '우발 뒤틀림으로 선공 뒤틀린 자가 여관 안에 나타나야 함');

// 12. 장인 변환 충동(대장장이 엑스칼리버 · 재봉사 하늘을 나는 옷 · 형광빛 · 기한 초과 폭주 및 인간 구출) 검증
G.artisanMood = null;
G.lastMoodDay = -99;
G.craftedRelics = {};
const smith = G.npcs.find((n) => n.job === '대장장이')!;
const mood1 = startArtisanMood(smith, 5, 'matPart');
assert.equal(mood1.relicId, 'excalibur');
assert.equal(moodBlockedDoor(smithyH), smith, '충동 중 대장간 문에서 장인이 외부 진입을 막아야 함');
assert.equal(matPartPrice('금'), 600);
assert.equal(matPartPrice('화강암'), 300);
const donor = G.npcs.find((n) => n !== smith && n.mat === mood1.specialMat && n.job !== '아이' && n.job !== '학생' && intactLimbsOf(n).length === 4)!;
donor.bond = 60;
const severedLimb = takeMatPartFromNpc(donor, 0);
assert.ok(severedLimb && donor.body[severedLimb].hp === 0 && intactLimbsOf(donor).length === 3, '인연이 높은 주민에게서 무작위 팔다리 1곳을 실제로 떼어 와야 함');
addItem(P.inv, mood1.trophyId, mood1.trophyQty);
const sub1 = submitMoodMaterials(smith);
assert.equal(sub1.startedCrafting, true, '재료를 모두 건네면 crafting 단계로 넘어가야 함');
glowers.length = 0;
G.tick = 4;
stepArtisanMoodTick();
assert.ok(glowers.some((g) => g.n === smith), '제작 중 장인 위치에서 재질 형광빛이 나와야 함');
G.mins = mood1.craftUntil!;
stepArtisanMoodTick();
assert.equal(P.excalibur, 1, '대장장이 제작 완료 시 엑스칼리버를 받아야 함');
assert.ok(G.craftedRelics.excalibur?.maker === smith.name);
assert.ok(attacksOf(pDummy).some((a) => a.n === '엑스칼리버 일격'), '엑스칼리버 장착 시 전용 전투 스킬 해금');

const tailor = G.npcs.find((n) => n.job === '재봉사')!;
const mood2 = startArtisanMood(tailor, 20, 'knot');
assert.equal(mood2.relicId, 'skyCloak');
assert.equal(moodBlockedDoor(tailorShopH), tailor, '재봉사 충동 시 직물점 문 응대가 열려야 함');
G.mins = mood2.deadline;
G.foes = [];
stepArtisanMoodTick();
assert.equal(G.npcs.includes(tailor), false, '기한 초과 시 장인이 공방 안에서 반쯤 뒤틀려야 함');
const twistedTailor = G.foes.find((f) => f.origin === tailor.name && !!f.rescueNpc)!;
assert.ok(twistedTailor, '실패한 장인에게 인간 복귀 스냅샷(rescueNpc)이 남아야 함');
const rescued = rescueHalfTwisted(twistedTailor);
assert.ok(rescued && G.npcs.includes(rescued) && rescued.job === '재봉사', '진정 구출 시 원래 인간 NPC로 G.npcs에 복귀해야 함');

P.skyCloak = 1;
equipRelic('skyCloak');
assert.ok(attacksOf(pDummy).some((a) => a.n === '바람 도약'), '하늘을 나는 옷 장착 시 전용 전투 스킬 해금');

console.log('TEST SUITE PASSED:', {
  iconsChecked: allIds.length,
  boughtFromStore: bought.units,
  knightPortraits: ikPortraits.size,
  meatDelivPay: delivRes.money,
  spiralOrigin: spiralTw.origin,
  craftedExcalibur: G.craftedRelics.excalibur?.name,
});
