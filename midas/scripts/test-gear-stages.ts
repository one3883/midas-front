// 무기·갑옷 다섯 단계의 이름·그림·만들기 (rules/gearStages.ts, 2027-01-01)
import { setGrowth } from './growth-kit';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { PNG as Png } from 'pngjs';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { W } from '../src/game/map/map';
import { addItem, countItem } from '../src/game/player/inventory';
import { P } from '../src/game/player/player';
import { armorRankNow, repairIngot, weaponRank } from '../src/game/rules/experience';
import { gearIcon, gearItemName, stageIcon, stageName } from '../src/game/rules/gearStages';
import { ARMOR } from '../src/game/rules/gearWear';
import { craft, craftRows, recipesTaughtBy } from '../src/game/rules/recipes';
import { GEAR_IDS, armorBonus, buyGear, equipGear } from '../src/game/rules/weapons';
import { loadGame, saveGame } from '../src/game/save';
import { ICONS, ICON_AT } from '../src/game/ui/manaUi';
import { hasItemIcon } from '../src/game/ui/itemIcons';
import { gearEntries } from '../src/game/village/npcStores';

const storage = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => { storage.set(k, v); }, removeItem: (k: string) => { storage.delete(k); } };
initVillage();
P.story = 'free'; P.arm = null; G.foes = []; G.money = 5000;
setGrowth(6); P.gear = {}; P.weaponTier = P.gearDur = undefined;
P.inv = P.inv.map(() => ({ id: '', n: 0 }));
const smith = G.npcs.find((n) => n.job === '대장장이')!;

// 1. 단계 이름
assert.deepEqual([0, 1, 2, 3, 4].map((r) => stageName('longsword', r)), ['나무 롱소드', '구리 롱소드', '청동 롱소드', '철 롱소드', '강철 롱소드']);
assert.deepEqual([0, 1, 2, 3, 4].map((r) => stageName('plateArmor', r)), ['가죽 갑옷', '구리 흉갑', '청동 흉갑', '철 판금 갑옷', '강철 판금 갑옷']);
assert.deepEqual([stageName('staff', 1), stageName('flail', 0), gearItemName(P, 'hoe')], ['구리 봉', '나무 도리깨', '괭이']);

// 2. 작업대를 배우기 전에는 제작 목록에 없고, 배우면 무기 여덟 가지를 안다. 가르치는 목록에는 나오지 않는다
P.knownRecipes = [];
const ARMS = GEAR_IDS.filter((id) => id !== 'plateArmor');
addItem(P.inv, 'wood', 30);
assert.ok(!craftRows(P).some((r) => GEAR_IDS.includes(r.id)) && !craft(P, 'longsword').ok);
P.knownRecipes = ['workbench'];
assert.equal(craftRows(P).filter((r) => GEAR_IDS.includes(r.id)).length, ARMS.length);
assert.ok(![...recipesTaughtBy('목수'), ...recipesTaughtBy('재봉사')].some((r) => GEAR_IDS.includes(r.id)));
assert.ok(!craft(P, 'longsword').ok, '작업대 곁이어야 한다');
G.placedMachines.push({ i: P.y * W + P.x + 1, kind: 'workbench' } as (typeof G.placedMachines)[number]);
P.weaponTier = { longsword: 3 }; P.gearDur = { longsword: 5 }; // 예전에 잃은 무기의 기록
assert.ok(craft(P, 'longsword').ok && !craft(P, 'plateArmor').ok);
assert.deepEqual([countItem(P.inv, 'wood'), weaponRank(P, 'longsword'), P.gearDur?.longsword], [20, 0, undefined]);
assert.ok(!craft(P, 'longsword').ok && countItem(P.inv, 'wood') === 20, '같은 무기를 둘 만들지 않는다');
const made = craftRows(P).find((r) => r.id === 'longsword')!;
assert.ok(!made.ready && made.count === 0 && made.lacks.length === 1 && made.lacks[0].includes('대장간'), '이미 있으면 다음 단계를 만드는 곳을 알린다');

// 3. 대장간에서 나무 → 구리 → 청동 → 철 → 강철. 이름과 그림과 고치는 재료가 단계를 따른다
//    갑옷은 한 벌도 없을 때 구리 흉갑부터 새로 만든다
assert.ok(equipGear(P, 'longsword').ok);
assert.equal(repairIngot(P, 'longsword'), 'wood');
assert.ok(!buyGear(P, smith, 'plateArmor').ok && gearEntries(smith, 'plateArmor')[0].key === 'temper:plateArmor');
addItem(P.inv, 'ingotCopper', 10); addItem(P.inv, 'ingotBronze', 10); addItem(P.inv, 'ingotIron', 20);
for (const id of ['longsword', 'plateArmor']) for (const rank of [1, 2, 3, 4]) {
  const line = gearEntries(smith, id).find((e) => e.key === `temper:${id}`)!;
  assert.deepEqual([line.name, line.icon], [`${stageName(id, rank)} 만들기`, stageIcon(id, rank)]);
  assert.ok(line.onTrade(1).ok);
  assert.deepEqual([gearItemName(P, id), gearIcon(P, id)], [stageName(id, rank), `${id}@${rank}`]);
  if (id === 'plateArmor' && rank === 1) {
    assert.ok(equipGear(P, id).ok);
    assert.deepEqual([armorRankNow(P), repairIngot(P, ARMOR), countItem(P.inv, 'ingotCopper')], [1, 'ingotCopper', 0]);
  }
}
assert.deepEqual([armorRankNow(P), armorBonus(P).dodge, repairIngot(P, ARMOR)], [4, -5, 'ingotIron']);
assert.equal(gearEntries(smith, 'longsword').find((e) => e.key === 'temper:longsword')!.maxQty, 0);

// 4. 저장해도 그대로이고, 등급이 적히지 않은 옛 저장의 판금 갑옷은 세기(3등급)를 잃지 않는다
saveGame(); loadGame();
assert.deepEqual([gearItemName(P, 'longsword'), gearItemName(P, 'plateArmor')], ['강철 롱소드', '강철 판금 갑옷']);
P.weaponTier = { longsword: 1 };
saveGame(); loadGame();
assert.deepEqual([gearItemName(P, 'plateArmor'), armorRankNow(P)], ['청동 흉갑', 2]);

// 5. 그림: 단계마다 칸이 있고, 묶음이 있는 PC에서는 icons.png가 지금 표와 맞는다.
//    표 중간에 한 줄을 넣고 npm run mana를 잊으면 그 뒤 아이콘이 모두 한 칸씩 밀린다 (수리 도구가 빨간 구슬로 보이던 까닭)
for (const id of GEAR_IDS) for (let r = 0; r < 5; r++) assert.ok(ICON_AT[stageIcon(id, r)] && hasItemIcon(stageIcon(id, r)), `${id} ${r}단계 그림`);
const { PNG } = createRequire(`${process.cwd()}/`)('pngjs') as typeof import('pngjs');
const sheet = 'mana-seed/place/icons.png';
if (existsSync(sheet) && existsSync('mana-seed/packs')) {
  const out = PNG.sync.read(readFileSync(sheet)), packs = new Map<string, Png>();
  const off = Object.entries(ICONS).filter(([id, src]) => {
    if (src[0] === '@' || src[0] === '@beasts' || (src as readonly unknown[])[3]) return false;
    const [file, cx, cy] = src as readonly [string, number, number];
    if (!packs.has(file)) packs.set(file, PNG.sync.read(readFileSync(`mana-seed/packs/${file}.png`)));
    const from = packs.get(file)!, [ax, ay] = ICON_AT[id];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const a = ((cy * 16 + y) * from.width + cx * 16 + x) * 4, b = ((ay + y) * out.width + ax + x) * 4;
      if (from.data[a + 3] && from.data.readUInt32LE(a) !== out.data.readUInt32LE(b)) return true;
    }
    return false;
  }).map(([id]) => id);
  assert.deepEqual(off, [], '아이콘 묶음이 표와 다르다. npm run mana를 다시 돌린다');
}
console.log('무기·갑옷 다섯 단계 통과');
