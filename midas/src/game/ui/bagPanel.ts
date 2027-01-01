// 소지품 창 (메뉴 → 소지품): 가진 것을 칸에 아이콘으로 늘어놓는다.
// 칸을 누르면 아래에 이름·개수·설명·가게에 넘기면 받는 값을 보여 준다.
// 위 줄은 손에 드는 아이템 줄 10칸, 그 아래는 가방 20칸이다. 칸을 끌어 다른 칸에 놓으면 옮기거나 자리를 바꾼다(player/inventory.ts moveSlot).
// 아이템 줄 어느 칸에든 물건이나 유물을 둔다. 끼우지 않은 유물은 줄 옆 칸 밖에 보이고, 끌어서 아이템 줄 칸에 놓으면 끼운다.
// 끼운 유물을 가방 쪽으로 끌면 풀린다. 단검·핵·의수는 칸 밖에 따로 보인다. 사고팔기는 잡화점, 유물 끼우기는 메뉴 → 유물 칸에서도 된다.
// [장비]는 낀 것과 가방 속 무기·갑옷·장신구를 모아 보이고 거기서 끼우고 뺀다(ui/gearBag.ts).
// 창 위 [소지품]·[장비]·[제작] 탭(또는 [C] 키, 톱니 메뉴 '제작 (C)')으로 창 전체를 제작 목록으로 바꾼다. 목록 자료는 rules/recipes.ts craftRows가 만들고
// 여기서는 그리기만 한다: 배운 것은 [만들기]와 지금 만들 수 있는 수, 안 배운 것은 흐리게 누구에게 몇 닢에 배우는지. 넘치면 쪽을 넘긴다.

import { gameRelic } from '../rules/gameRelics';
import { outingBlocksEating } from '../combat/outing';
import { J } from '../core/korean';
import { G } from '../core/state';
import { CROP_IDS, CROPS } from '../map/crops';
import { FULL_PER_MEAL, TOO_FULL, eat } from '../player/hunger';
import { BAG_FIRST, BAG_FULL_MSG, BAG_SLOTS, HOTBAR_SLOTS, ITEM_NAMES, bagUsed, countItem, moveSlot, putRelicInSlot, relicOfSlot, removeItem, slotEmpty, slotKey } from '../player/inventory';
import { LIMBS, LIMB_SUPPLIES, durLabel, freeSlots, oilLimb, ownedLimbs, takeOffLimb, wearLimb, type LimbId } from '../player/limbs';
import { bagGear, putOnGear } from '../player/gearBag';
import { P } from '../player/player';
import { RELICS, equipped, lentLines } from '../player/relics';
import { relicDurLabel } from '../player/relicUse';
import { gainStamina } from '../player/stamina';
import { STAMINA_PER_MEAL } from '../rules/stamina';
import { family } from '../units/people';
import { addBond } from '../units/relations';
import { addStock, ensureHouseFields } from '../village/farmEconomy';
import { GOODS } from '../village/goods';
import { playerRaws } from '../village/relicTrade';
import { FISH_MAP, OLD_BOOT_ID, RODS } from '../village/fishing';
import { refusedWhy, sellPrice } from '../rules/trade';
import { RECIPES, craft, craftRows } from '../rules/recipes';
import { kitBlock, mendWithKit } from '../rules/experience';
import { duelOpen } from '../combat/duel';
import { CB } from '../combat/combat';
import { gearIcon } from '../rules/gearStages';
import { TOOL_TIERS, isTierTool, tieredName, toolTier } from '../rules/tools';
import { BASE_H, BASE_W, ctx } from '../render/screen';
import { corners, nine, sprite } from './assets';
import { type GrimTab, drawGrimTabs } from './grimTabs';
import { addHit, drag, setDropHandler } from './hits';
import { drawItemIcon, hasItemIcon } from './itemIcons';
import { dialogOpen } from './choice';
import { changeGear, drawGearBag } from './gearBag';
import { endingOpen } from './endings';
import { log } from './log';
import { placePortraitOverlay } from './portrait';
import { relicArtImage } from './relicArt';
import { rawIcon } from './storePanel';
import { playSfx } from './sfx';
import { DIM, GOLD, INK, clip, clipRect, text, textWidth, wrap } from './text';
import { button } from './widgets';
import { INGOT_PRICES, COMMON_PRICES, FIBER_PRICES, FLOWER_ITEMS, HERB_PRICES, LOG_PRICES, ORE_PRICES, WILD_FOOD } from '../rules/gathering';

interface Entry { id: string; name: string; n: number; desc: string }

let picked = '';
/** 가방 한 줄 칸 수 (20칸 = 10칸 × 2줄) */
const BAG_COLS = 10;

// 소지품 창의 칸끼리 끌어 놓기: 'bag-slot-<칸 번호>'에서 'bag-slot-<칸 번호>'로 옮긴다.
// 칸 밖의 끼우지 않은 유물('bag-x-<유물 id>')을 아이템 줄 칸에 놓으면 그 칸에 끼운다
setDropHandler((from, to) => {
  if (!to.startsWith('bag-slot-')) return;
  const k = Number(to.slice(9));
  if (from.startsWith('bag-x-')) {
    const id = from.slice(6);
    if (!RELICS[id] || k >= HOTBAR_SLOTS) return;
    if (putRelicInSlot(P.inv, id, k)) playSfx('click');
    else log(BAG_FULL_MSG);
    return;
  }
  if (!from.startsWith('bag-slot-')) return;
  if (moveSlot(P.inv, Number(from.slice(9)), k)) playSfx('click');
});

/** 칸에 그릴 아이콘 id: 끼운 유물이면 그 유물 */
const iconOf = (s: { id: string; n: number }) => relicOfSlot(s) ?? s.id;
let bagRowOffset = 0;
/** 아래 칸을 제작 목록으로 보이나 ([C] 키·[제작] 단추) */
export const bagView = { craft: false, craftPage: 0, /** [장비] 보기 (ui/gearBag.ts) */ gear: false };

/** 누른 물건이 유물이면 그림 카드에 쓸 유물 id. 마르지 않는 물뿌리개는 물뿌리개 칸이 곧 유물이다 */
export function relicCardId(item: string): string | null {
  if (item === 'wateringCan') return P.endlessCan ? 'endlessCan' : null;
  return RELICS[item] ? item : null;
}
/** 유물을 누르면 뜨는 그림 카드 (유물 id). 없으면 null */
let relicCard: string | null = null;
export function closeRelicCard() {
  relicCard = null;
  placePortraitOverlay('relic', null, 0, 0, 0, 0);
}
/** 칸을 눌러 고른다. 유물이면 그림 카드도 연다 */
function pick(item: string) {
  playSfx('click');
  picked = item;
  relicCard = relicCardId(item);
}

const RELIC_DESC: Record<string, string> = {
  dew: '한 방울이면 사흘을 잠든다. 뒤틀린 자도 잠재운다.',
  soap: '거품에 닿으면 변환과 살기가 씻겨 힘을 잃고 주저앉는다.',
  rubberBand: '팔다리를 찰나에 휘감아 움직이지 못하게 묶어 둔다.',
  bracelet: '주먹을 내지르면 공기포 한 발이 터진다. 싸움마다 한 번 쓴다.',
  wand: '끝으로 가리키면 번개가 뻗어 나간다. 싸움마다 한 번 쓴다.',
  doll: '지닌 사람이 입을 치명상을 하루에 한 번 대신 맞는다.',
  excalibur: '대장장이가 영감 끝에 벼린 성검. 방어를 가르는 일격을 꽂는다.',
  firstLadder: '붉은 금과 어금니를 박은 칼. 맞은 몸은 그 싸움 동안 방어도 이로운 힘도 잃는다. 윗사람에게 더 깊이 들고, 굶주린 사람과 도적을 베면 주인도 벤다. 휘두를 때마다 최대 기력이 영영 1 준다.',
  skyCloak: '재봉사가 바람을 엮어 지은 외투. 걸음과 회피를 크게 끌어올린다.',
  skeletonKey: '어느 집 자물쇠든 소리 없이 여는 고대 열쇠. 잠긴 금고를 소모 없이 열 수 있다.',
};

const ENDLESS_CAN_DESC = '마개를 한 번 뽑은 뒤로 맑은 물이 그치지 않는 물뿌리개. 우물에 들르지 않고 밭에 물을 준다. 팔에 드는 기력은 여느 물뿌리개와 같다.';

const rawsNamed = (id: string) => playerRaws().filter((r) => `raw:${r.name}` === id);
/** 칸 밖 소지품의 그림 */
export const outsideIcon = (id: string) => {
  if (!id.startsWith('raw:')) return id;
  const raw = rawsNamed(id)[0];
  return rawIcon(!!raw?.whole, !!raw?.twisted);
};

const seedCrop = (id: string) => CROP_IDS.map((c) => CROPS[c]).find((c) => c.seedItem === id);

export function describeItem(id: string): string {
  // 가진 의수 한 점: 'limb:<번호>' (P.limbs 위치). 상점 설명 + 내구도
  if (id.startsWith('limb:')) {
    const l = ownedLimbs()[Number(id.slice(5))];
    return l ? `${LIMBS[l.id as LimbId].desc} ${durLabel(l)}${l.on ? ` · ${l.on}에 끼움` : ''}.` : '';
  }
  // 대장간에 맡길 굳은 팔·굳은 몸: 'raw:<이름>'. 같은 이름끼리 한 칸이다
  if (id.startsWith('raw:')) return ['대장장이에게 맡기면 유물이 되거나, 닳은 유물을 되살린다.', ...rawsNamed(id).map((r) => r.origin)].join(' ');
  if (id === 'endlessCan' || (id === 'wateringCan' && P.endlessCan)) return `희귀 유물. ${ENDLESS_CAN_DESC}`;
  const supply = LIMB_SUPPLIES.find((s) => s.item === id);
  if (supply) return supply.desc;
  if (id === 'money') return '연방 통일화폐.';
  if (id === 'axe') return '나무를 베는 도끼. 손에 들고 나무 밑동을 바라보며 [E]를 누르면 찍는다.';
  if (id === 'pickaxe') return '바위를 깨는 곡괭이. 손에 들고 광맥을 바라보며 [E]를 누르면 캔다. 쇠 곡괭이로는 돌·구리·철을, 구리 곡괭이부터는 석탄·주석도 캔다.';
  if ((FLOWER_ITEMS as readonly string[]).includes(id)) return '성 밖 덤불에서 꺾은 꽃. 그 지역에서만 피고 겨울에는 시든다. 팔 데는 없지만 선물로 건넬 수 있다. 사람마다 좋아하는 꽃이 하나씩 있다.';
  if (id === 'wildBerry') return '성 안 덤불에서 딴 산딸기. 씻지 않고 바로 먹는다. 겨울에는 열리지 않는다.';
  if (id === 'wood') return `집 둘레 나무나 밭 그루터기에서 얻은 잡목. 목수에게 하나에 ${COMMON_PRICES.wood}닢에 팔 수 있다.`;
  if (id === 'stone') return `밭에 박힌 돌이나 큰 바위를 깨서 얻은 돌. 목수에게 하나에 ${COMMON_PRICES.stone}닢에 팔 수 있다.`;
  if (id === 'fiberGrass') return `집 둘레나 밭에서 뜯은 풀. 재봉사에게 한 줌에 ${COMMON_PRICES.fiberGrass}닢에 팔 수 있다.`;
  if (FIBER_PRICES[id]) return `성 밖에서 뜯은 섬유 식물. 그 지역에서만 자라고 겨울에는 시든다. 재봉사에게 한 줌에 ${FIBER_PRICES[id]}닢에 팔 수 있다.`;
  if (HERB_PRICES[id]) return `성 밖 풀숲에서 뜯은 약초. 그 지역에서만 돋고 겨울에는 시든다. 의원에게 하나에 ${HERB_PRICES[id]}닢에 팔 수 있다.`;
  if (ORE_PRICES[id]) return `광맥을 캐서 얻은 광석. 그 지역에서만 난다. 대장장이에게 하나에 ${ORE_PRICES[id]}닢에 팔 수 있다.`;
  if (INGOT_PRICES[id]) return `용광로에서 광석을 녹여 굳힌 주괴. 대장장이에게 하나에 ${INGOT_PRICES[id]}닢에 팔 수 있다.`;
  if (isTierTool(id) && toolTier(P, id) > 0) {
    const t = toolTier(P, id);
    const what = id === 'hoe' ? `한 번에 가는 범위가 넓다(${TOOL_TIERS[t].hoe.shape === 'line' ? `앞으로 일직선 ${TOOL_TIERS[t].hoe.len}칸` : `앞 ${TOOL_TIERS[t].hoe.size}×${TOOL_TIERS[t].hoe.size}칸`})` : `날이 단단해 적게 쳐도 된다(타격력 ${TOOL_TIERS[t].power})`;
    return `대장장이가 ${TOOL_TIERS[t].name}으로 벼린 연장. ${what}.${t < 3 ? ' 주괴 5개와 수수료를 가져가면 한 단계 더 벼린다.' : ''}`;
  }
  if (id === 'workbench') return '내가 짠 작업대. 손에 들고 집 안이나 집 둘레 빈 땅을 바라보며 [E]를 누르면 놓인다. 곁에서 용광로를 만든다.';
  if (id === 'furnace') return '돌을 쌓아 만든 용광로. 손에 들고 집 둘레 바깥 빈 땅을 바라보며 [E]를 누르면 놓인다. 광석과 석탄을 넣으면 주괴가 나온다.';
  if (LOG_PRICES[id]) return `도끼로 나무를 베어 얻은 통나무. 목수에게 하나에 ${LOG_PRICES[id]}닢에 팔 수 있다.`;
  if (id === 'dagger') return '늘 지니고 다니는 단검. 대장간에서 산 것과 직접 만든 것은 단계를 올리고 고칠 수 있다. 한손 무기. 들면 [단검 찌르기].';
  if (id === 'forestKingCore') return '바위산 꼭대기의 숲의 왕에게서 꺼낸 핵. 주먹만 하고, 다른 핵보다 무겁다. 떠돌이 학자가 찾던 것이다.';
  if (id === 'driedHerbs') return '의원이 그늘에서 말려 둔 약초 한 묶음. 떠돌이 학자에게 가져간다.';
  if (id === 'moatFish') return '낚시꾼 식구가 호수에서 건져 나눠 준 물고기. 떠돌이 학자에게 가져간다.';
  if (id === 'mooseAntler') return '가을빛 구릉에서 쓰러뜨린 큰사슴의 뿔. 떠돌이 학자에게 가져간다.';
  if (id === 'sharkTooth') return '물속에서 쓰러뜨린 상어의 이빨. 가장자리가 아직 날카롭다. 떠돌이 학자에게 가져가 볼 만하다.';
  if (id === 'potionBowl') return '대장장이가 두드려 만든 약 달일 쇠그릇. 떠돌이 학자에게 가져간다.';
  if (id === 'mindPotion') return '떠돌이 학자가 숲의 왕의 핵을 갈아 넣어 달인 약. 흐린 초록 물이 한 병. 뒤틀린 것 속에 남은 사람 마음을 키운다고 한다. [먹을 것]에서 오른팔에게 먹인다.';
  if (id === 'bakedCookie') return '작물을 빻아 반죽해 납작하게 구운 과자. 오른팔이 처음 한 말이 이것이었다. [먹을 것]에서 오른팔에게 먹인다.';
  if (id === 'knot') return '예전에 뒤틀린 자에게서 꺼낸 증표. 장터 상인이 산다.';
  if (id === 'hair') return '재질로 바꾼 머리카락. 다시 자란다.';
  if (id === 'matPart') return `마을 사람 손끝에서 떼어 온 재질 조각(${(P.matParts ?? []).join(', ') || '특수'}). 충동에 빠진 장인에게 건넬 수 있다.`;
  if (id === 'bow') return '숲 사냥꾼이 쓰는 붉은 느릅나무 활. 양손 무기. 들면 [활 쏘기].';
  if (id === 'torch') return '타오르는 횃불. 전투에서 야생동물에게 [위협 추방]으로 쓰면 놀라 달아나게 한다.';
  if (id === 'staff') return '두 손으로도 한 손으로도 휘두르는 긴 봉. 한손 무기. 들면 [봉 휘두르기]·[봉 내려치기].';
  if (id === 'longsword') return '날이 곧고 긴 롱소드. 한손 무기. 들면 [롱소드 베기].';
  if (id === 'handAxe') return '날이 짧은 손도끼. 한손 무기. 들면 [손도끼 찍기], 벤 자리에 피가 흐른다.';
  if (id === 'flail') return '사슬 끝에 뭉치를 단 도리깨. 한손 무기. 들면 [도리깨 후려치기], 맞은 자가 가끔 멍해진다.';
  if (id === 'greatsword') return '두 손으로 드는 무거운 대검. 양손 무기. [대검 내려치기]는 세지만 자주 빗나가고, [대검 휩쓸기]는 붙은 적 모두를 친다.';
  if (id === 'spear') return '자루가 긴 창. 한손 무기. [창 찌르기]는 두 칸 떨어진 적에게 닿는다.';
  if (id === 'plateArmor') return '몸통을 감싸는 갑옷. 단계가 오를수록 더 막는다. 무거워 덜 피하고 한 칸 덜 걷는다.';
  if (id === 'lockpick') return '대장간에서 맞춘 얇은 자물쇠 따개. 잠긴 남의 집 금고를 한 번 열 때 쓰인다.';
  if (id === 'armorKit') return '성 밖에서도 입은 갑옷을 고친다. 하나에 내구도 50을 채운다. 싸우는 중에는 쓰지 못한다.';
  if (id === 'woodenLock') return '집 궤짝에 다는 1단계 나무 빗장. 엉성한 밤 도둑을 막아 준다.';
  if (id === 'ironLock') return '대장장이가 벼린 2단계 쇠 자물쇠. 어지간한 도둑은 열지 못한다.';
  if (id === 'chicken') return '주인공 집 닭장에 들이는 닭. 매일 아침 달걀을 낳고 번식할 수 있다.';
  if (id === 'sheep') return '주인공 집 축사에 들이는 양. 양털을 깎아 장터나 직물점에 팔 수 있다.';
  if (id === 'cow') return '주인공 집 축사에 들이는 젖소. 매일 아침 우유를 짤 수 있다.';
  if (id === 'rareSeedBundle') return '계절을 가리지 않고 심을 수 있는 작물 씨앗과 하룻밤 밀 씨앗이 함께 든 희귀 묶음.';
  if (id === 'bait') return '낚시 미끼. 유리섬유·명품 낚싯대로 낚시할 때 입질이 빨라지고 좋은 물고기가 잘 문다.';
  if (id === 'trapBobber') return '함정 찌. 명품 낚싯대에 달면 물고기가 초록 막대 밖으로 벗어나도 쉽게 놓치지 않는다.';
  if (id === OLD_BOOT_ID) return '호수 밑바닥에서 건져 올린 낡은 장화. 쓸모가 없다.';
  const rod = RODS.find((r) => r.id === id);
  if (rod) return rod.desc;
  const fish = FISH_MAP.get(id);
  if (fish) return `물에서 낚은 ${fish.name}. 먹으면 ${fish.foodMeals}끼를 채우고, 낚시꾼의 집에 ${fish.price}닢에 팔 수 있다.`;
  if (RELICS[id]) {
    const crafted = G.craftedRelics[id], dur = relicDurLabel(id), lent = lentLines(id);
    const tail = `${lent.length ? ` 끼우고 싸우면: ${lent.join(' · ')}.` : ''}`, head = `${RELICS[id].grade} 유물${dur && ` · ${dur}`}`;
    return (crafted
      ? `${head} (${crafted.maker} 작). ${crafted.story}${crafted.history?.length ? ` 내력: ${crafted.history.join(' → ')}` : ''}`
      : `${head}. ${RELIC_DESC[id] ?? gameRelic(id)?.desc ?? ''}`) + tail;
  }
  if (id === 'overnightSeed') return '철을 가리지 않고 하룻밤에 다 자란다. 씨를 남기지 않는다.';
  const sc = seedCrop(id);
  if (sc) return `${sc.seedDesc} ${sc.sowingSeasons.length === 4 ? '아무 철에나' : `${sc.sowingSeasons.join('·')}에`} 심는다. ${sc.growthDays}일이면 ${sc.sky ? '다 자란다' : '거둔다'}.`;
  const crop = CROPS[id];
  if (crop) return `${crop.desc} ${J(`한 ${crop.unit}`, '으로', '로')} ${crop.foodMeals}끼를 먹는다.`;
  const good = GOODS[id];
  if (good) {
    if (good.desc) return good.desc;
    if (good.foodMeals > 0) return `상인이나 여관에서 구한 ${good.name}. 먹으면 배고픔을 달래고 기력을 회복한다 (${good.foodMeals}끼분).`;
    return `마을 장터에서 쓰이는 ${good.name}. 잡화점이나 거래에 쓸 수 있다.`;
  }
  return '';
}

function foodInfo(id: string): { meals: number; unit: string } | null {
  if (WILD_FOOD[id]) return WILD_FOOD[id];
  const good = GOODS[id];
  if (good && good.foodMeals > 0) return { meals: good.foodMeals, unit: good.unit };
  const crop = CROPS[id];
  if (crop && crop.foodMeals > 0) return { meals: crop.foodMeals, unit: crop.unit };
  const fish = FISH_MAP.get(id);
  if (fish && fish.foodMeals > 0) return { meals: fish.foodMeals, unit: fish.unit };
  return null;
}

export function eatFromBag(it: { id: string; name: string }) {
  const info = foodInfo(it.id);
  if (!info || outingBlocksEating()) return;
  if (P.full >= TOO_FULL) {
    log('배가 불러 더 들어가지 않는다.');
    return;
  }
  if (!removeItem(P.inv, it.id, 1)) return;
  eat(info.meals * FULL_PER_MEAL, `${J(`${it.name} 1${info.unit}`, '을', '를')} 먹었다. 속이 든든하다.`);
  gainStamina(info.meals * STAMINA_PER_MEAL, '');
}

function storeAtHome(it: Entry) {
  const info = foodInfo(it.id);
  if (!info || WILD_FOOD[it.id] || P.gone || P.fugitive || !P.home || !removeItem(P.inv, it.id, 1)) return;
  ensureHouseFields(P.home);
  if (GOODS[it.id]) addStock(P.home.goods!, it.id, 1);
  else addStock(P.home.pantry!, it.id, 1);
  for (const m of family(P.home)) addBond(m, 2);
  log(`집 곳간에 ${J(`${it.name} 1${info.unit}`, '을', '를')} 두었다. 식구들과 함께 먹을 수 있다.`);
}

function entries(): Entry[] {
  const e: Entry[] = [{ id: 'money', name: '닢', n: G.money, desc: '' }];
  if (!countItem(P.inv, 'dagger')) e.push({ id: 'dagger', name: '단검', n: 1, desc: '' }); // 산 단검이 있으면 그 칸 하나만 보인다
  if (G.pknots) e.push({ id: 'knot', name: '핵', n: G.pknots, desc: '' });
  // 굳은 몸은 가방에 들어가지 않는다. 들고 다닌다 (player/bodyCarry.ts)
  for (const name of new Set(playerRaws().filter((r) => !r.whole).map((r) => r.name))) e.push({ id: `raw:${name}`, name, n: rawsNamed(`raw:${name}`).length, desc: '' });
  for (const id of Object.keys(RELICS)) {
    const n = RELICS[id].count();
    if (n > 0) e.push({ id, name: RELICS[id].name, n, desc: '' });
  }
  if (P.hair) e.push({ id: 'hair', name: '바꾼 머리카락', n: P.hair, desc: '' });
  for (const s of P.inv) if (s.n > 0) e.push({ id: s.id, name: tieredName(P, s.id), n: s.n, desc: '' });
  // 의수는 내구도가 저마다 달라서 한 점씩 칸을 차지한다. 끼운 것도 여기서 보고 빼거나 기름을 먹인다
  ownedLimbs().forEach((l, i) => {
    e.push({ id: `limb:${i}`, name: `${LIMBS[l.id as LimbId].name}${l.on ? `(${l.on})` : ''}`, n: 1, desc: '' });
  });
  return e.map((x) => ({ ...x, desc: describeItem(x.id) }));
}

export function drawBag(close: () => void, onTab?: (tab: GrimTab) => void) {
  const x = 6;
  const y = 14;
  const W = BASE_W - 12;
  const H = BASE_H - 18;
  addHit('bag-bg', 0, 0, BASE_W, BASE_H, () => {});

  // Grim 상단 탭 ([내 정보] · [인연] · [기록] · [연대기] · [소지품])
  if (onTab) drawGrimTabs(x, y, 'bag', onTab);

  nine('grimPanel', x, y, W, H);
  // 창 안 탭: [소지품] [장비] [제작]
  const show = (craft: boolean, gear: boolean) => () => { playSfx('click'); bagView.craft = craft; bagView.gear = gear; };
  button('bag-view-items', x + 10, y + 4, '소지품', show(false, false), { on: !bagView.craft && !bagView.gear }, 46);
  button('bag-view-gear', x + 59, y + 4, '장비', show(false, true), { on: !bagView.craft && bagView.gear }, 40);
  button('bag-view-craft', x + 102, y + 4, '제작', show(true, false), { on: bagView.craft }, 40);
  const cashTxt = `${G.money}닢`;
  const cw = textWidth(cashTxt, 9);
  sprite('iconPurse', x + W - cw - 24, y + 8);
  text(cashTxt, x + W - cw - 12, y + 7, 9, GOLD);

  // 가로 점선 구분선 (Grim_UI 스타일)
  ctx.fillStyle = '#524034';
  for (let dx = x + 10; dx < x + W - 12; dx += 4) ctx.fillRect(dx, y + 20, 2, 1);

  if (bagView.craft) {
    drawCraftList(x + 12, y + 26, W - 24, H - 52, x + 12, y + H - 22);
    button('bag-close', x + W - 50, y + H - 22, '닫기', close, {}, 40);
    return;
  }

  if (bagView.gear) {
    drawGearBag(x + 12, y + 26, W - 24, y + H - 22);
    button('bag-close', x + W - 50, y + H - 22, '닫기', close, {}, 40);
    return;
  }

  const list = entries();
  // 유물 그림은 창을 열 때 미리 읽어 둔다 (누르고 나서 읽으면 처음 한 번은 아이콘이 먼저 보인다)
  for (const e of list) {
    const relic = relicCardId(e.id);
    if (relic) relicArtImage(relic);
  }
  const S = 20; // 칸 크기
  const GAP = 1; // 10칸 옆에 칸 밖 소지품 자리가 남게 붙여 둔다
  const barW = 14;
  const cols = BAG_COLS;
  const used = bagUsed(P.inv);
  const totalRows = Math.max(2, Math.ceil(Math.max(BAG_SLOTS, used) / cols));
  const visRows = 2;
  const maxOffset = Math.max(0, totalRows - visRows);
  if (bagRowOffset > maxOffset) bagRowOffset = maxOffset;

  const gx = x + 12 + barW;
  const hy = y + 24; // 핫바 줄
  const gy = hy + S + 8; // 가방 칸

  // 한 칸 그리기. k = 칸 번호(0~9 아이템 줄, 10~ 가방). 끌고 있는 칸은 흐리게 두고 그림은 손가락 밑에 그린다
  const slot = (k: number, sx: number, sy: number) => {
    nine('grimSlot', sx, sy, S, S);
    const s = P.inv[k];
    const id = `bag-slot-${k}`;
    if (!slotEmpty(s)) {
      const relic = relicOfSlot(s);
      const icon = iconOf(s!);
      const n = relic ? RELICS[relic]?.count() ?? 0 : s!.n;
      const dragging = drag.on && drag.from === id;
      if (dragging || (relic && n <= 0)) ctx.globalAlpha = 0.3; // 다 쓴 유물도 흐리게
      if (hasItemIcon(icon)) drawItemIcon(gearIcon(P, icon), sx + 6, sy + 6);
      else text((relic ? RELICS[relic]?.name : ITEM_NAMES[icon] ?? icon)?.slice(0, 1) ?? '', sx + 6, sy + 5, 9, INK); // 그림이 없는 물건은 첫 글자
      if (n !== 1) {
        const c = n > 999 ? '999+' : String(n);
        text(c, sx + S - 1 - textWidth(c, 7), sy + S - 10, 7, INK, '#000000');
      }
      ctx.globalAlpha = 1;
      if (picked === icon) {
        nine('selectWhite', sx - 1, sy - 1, S + 2, S + 2);
        corners('White', sx, sy, S, S);
      }
    }
    addHit(id, sx, sy, S, S, () => {
      if (slotEmpty(P.inv[k])) return;
      pick(iconOf(P.inv[k]!));
    }, !slotEmpty(s));
    if (drag.on && drag.from && drag.from !== id) {
      const over = drag.x >= sx && drag.y >= sy && drag.x < sx + S && drag.y < sy + S;
      if (over) corners('White', sx, sy, S, S);
    }
  };

  // 아이템 줄 10칸 (손에 드는 칸). 숫자 키 1~9, 0으로 든다
  text('손', x + 12, hy + 6, 7, DIM);
  for (let k = 0; k < HOTBAR_SLOTS; k++) {
    const sx = gx + k * (S + GAP);
    slot(k, sx, hy);
    text(slotKey(k), sx + 2, hy + 1, 7, INK, '#000000');
  }

  // 칸 밖 소지품: 단검·핵·굳은 몸·끼우지 않은 유물·바꾼 머리카락·의수 (가방 칸을 쓰지 않는다). 오른쪽에 세 줄로 놓는다. 유물만 끌어서 아이템 줄에 끼운다
  const outside = list.filter((e) => e.id !== 'money' && !P.inv.some((st) => st.id === e.id) && !(RELICS[e.id] && equipped(e.id)));
  const ox0 = gx + HOTBAR_SLOTS * (S + GAP) + 6;
  const outCols = Math.max(0, Math.floor((x + W - 12 - ox0 + 2) / 18));
  const rowY = [hy, gy, gy + S + GAP];
  outside.slice(0, outCols * rowY.length).forEach((e, i) => {
    const ox = ox0 + (i % outCols) * 18;
    const oy = rowY[Math.floor(i / outCols)] + 2;
    nine('grimSlot', ox, oy, 16, 16);
    const icon = outsideIcon(e.id);
    if (hasItemIcon(icon)) drawItemIcon(icon, ox + 4, oy + 4);
    else text(e.name.slice(0, 1), ox + 4, oy + 3, 7, INK);
    if (e.n !== 1) {
      const c = e.n > 99 ? '99+' : String(e.n);
      text(c, ox + 15 - textWidth(c, 7), oy + 8, 7, INK, '#000000');
    }
    if (picked === e.id) corners('White', ox, oy, 16, 16);
    addHit(`bag-x-${e.id}`, ox, oy, 16, 16, () => pick(e.id), !!RELICS[e.id]);
  });

  // 가방 칸 수
  const cnt = `가방 ${used}/${BAG_SLOTS}`;
  text(cnt, x + W - 12 - textWidth(cnt, 7), gy - 8, 7, used >= BAG_SLOTS ? '#ff9070' : DIM);

  // 왼쪽 세로 스크롤 바 (옛 저장에 20칸이 넘게 든 때만 움직인다)
  const sbX = x + 12;
  const sbY = gy + 2;
  const sbH = visRows * (S + GAP) - GAP - 4;
  ctx.fillStyle = '#47362b';
  ctx.fillRect(sbX + 3, sbY + 4, 1, sbH - 8);
  ctx.fillStyle = '#9c8a78';
  ctx.fillRect(sbX + 2, sbY + 1, 3, 1);
  ctx.fillRect(sbX + 1, sbY + 2, 5, 1);
  ctx.fillRect(sbX + 1, sbY + sbH - 3, 5, 1);
  ctx.fillRect(sbX + 2, sbY + sbH - 2, 3, 1);
  const knobY = maxOffset > 0 ? sbY + 7 + Math.round(((sbH - 18) * bagRowOffset) / maxOffset) : sbY + 7;
  ctx.fillStyle = '#d4c3aa';
  ctx.fillRect(sbX + 2, knobY, 3, 4);
  if (maxOffset > 0) {
    addHit('bag-up', sbX - 2, sbY - 2, 12, Math.floor(sbH / 2), () => { bagRowOffset = Math.max(0, bagRowOffset - 1); });
    addHit('bag-dn', sbX - 2, sbY + Math.floor(sbH / 2), 12, Math.ceil(sbH / 2), () => { bagRowOffset = Math.min(maxOffset, bagRowOffset + 1); });
  }

  for (let r = 0; r < visRows; r++) {
    for (let c = 0; c < cols; c++) {
      const k = BAG_FIRST + (bagRowOffset + r) * cols + c;
      slot(k, gx + c * (S + GAP), gy + r * (S + GAP));
    }
  }

  // 끌고 있는 물건은 손가락 밑에
  if (drag.on && drag.from.startsWith('bag-slot-')) {
    const s = P.inv[Number(drag.from.slice(9))];
    if (!slotEmpty(s) && hasItemIcon(iconOf(s!))) drawItemIcon(gearIcon(P, iconOf(s!)), Math.round(drag.x) - 4, Math.round(drag.y) - 4);
  } else if (drag.on && drag.from.startsWith('bag-x-') && hasItemIcon(drag.from.slice(6))) {
    drawItemIcon(drag.from.slice(6), Math.round(drag.x) - 4, Math.round(drag.y) - 4);
  }

  // 고른 칸 설명
  const dy = gy + visRows * (S + GAP) + 5;
  const it = list.find((e) => e.id === picked);
  if (it) {
    const p = it.id === 'money' ? null : sellPrice(it.id);
    const sale = it.id === 'money' ? '' : p !== null ? ` · 잡화점에 넘기면 하나에 ${p}닢` : ` · ${refusedWhy(it.id) === '값을 쳐줄 수 없는 물건이다' ? '가게에 팔 수 없다' : refusedWhy(it.id)}`;
    const head = clip(`${it.name} ×${it.n}${sale}`, 9, W - 24);
    clipRect(x + 8, dy - 1, W - 16, Math.max(0, y + H - 24 - dy), () => {
      text(head, x + 12, dy, 9, GOLD);
      wrap(it.desc, 7, W - 24).slice(0, 3).forEach((l, i) => text(l, x + 12, dy + 12 + i * 9, 7, DIM));
    });
    const limb = it.id.startsWith('limb:') ? ownedLimbs()[Number(it.id.slice(5))] : null;
    if (limb) {
      // 의수: 끼우기(잃은 자리가 있을 때)·빼기, 의수 기름 먹이기
      if (limb.on) button('bag-limb-off', x + W - 98, y + H - 22, '빼기', () => takeOffLimb(limb), {}, 42);
      else button('bag-limb-on', x + W - 98, y + H - 22, '끼우기', () => { const why = wearLimb(limb); if (why) log(why); }, { disabled: !freeSlots(limb).length }, 42);
      button('bag-limb-oil', x + W - 170, y + H - 22, '기름 먹이기', () => { const why = oilLimb(limb); if (why) log(why); }, { disabled: countItem(P.inv, 'limbOil') <= 0 }, 68);
    }
    const gear = bagGear().find((g) => g.kind === 'gear' && g.id === it.id);
    if (gear) button('bag-wear', x + W - 98, y + H - 22, '끼우기', () => changeGear(gear.slot, () => putOnGear(gear, !!CB || duelOpen())), {}, 42);
    if (it.id === 'armorKit') {
      const busy = !!CB || duelOpen();
      button('bag-armor-kit', x + W - 118, y + H - 22, '갑옷 고치기', () => log(mendWithKit(P, !!CB || duelOpen()).msg), { disabled: !!kitBlock(P, busy) }, 62);
    }
    if (foodInfo(it.id)) {
      button('bag-eat', x + W - 98, y + H - 22, '먹기', () => eatFromBag(it), {}, 42);
      if (!P.gone && !P.fugitive && P.home && !WILD_FOOD[it.id]) {
        button('bag-store', x + W - 158, y + H - 22, '집에 두기', () => storeAtHome(it), {}, 56);
      }
    }
  } else {
    text('칸을 누르면 설명이 나온다.', x + 12, dy, 7, DIM);
  }

  button('bag-close', x + W - 50, y + H - 22, '닫기', close, {}, 40);
  if (relicCard) drawRelicCard(relicCard);
}

/** 유물 그림 카드: 왼쪽에 큰 그림, 오른쪽에 이름·등급·설명. 아무 데나 누르면 닫힌다 */
function drawRelicCard(id: string) {
  const w = 264;
  const h = 124;
  const x = Math.round((BASE_W - w) / 2);
  const y = Math.round((BASE_H - h) / 2) + 4;
  const shut = () => { playSfx('click'); closeRelicCard(); };
  addHit('relic-card', 0, 0, BASE_W, BASE_H, shut);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.fillRect(0, 0, BASE_W, BASE_H);
  nine('grimPanel', x, y, w, h);
  // 어두운 쇠 그림이 묻히지 않게 밝은 종이색 바탕을 깐다
  const ps = h - 20;
  const px = x + 10;
  const py = y + 10;
  ctx.fillStyle = '#c9b994';
  ctx.fillRect(px, py, ps, ps);
  corners('White', px, py, ps, ps);
  const shown = !dialogOpen() && !endingOpen() && placePortraitOverlay('relic', relicArtImage(id), px + 3, py + 3, ps - 6, ps - 6, 6);
  if (!shown) {
    // 그림이 없는 유물(또는 읽는 중): 아이콘을 여섯 배로
    placePortraitOverlay('relic', null, 0, 0, 0, 0);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(px + ps / 2 - 24, py + ps / 2 - 24);
    ctx.scale(6, 6);
    drawItemIcon(id, 0, 0);
    ctx.restore();
  }
  const tx = px + ps + 10;
  const tw = x + w - 10 - tx;
  const crafted = G.craftedRelics[id];
  const names = wrap(crafted?.name ?? RELICS[id]?.name ?? ITEM_NAMES[id] ?? id, 9, tw).slice(0, 2);
  names.forEach((l, i) => text(l, tx, py + 2 + i * 12, 9, GOLD));
  const ty = py + 6 + names.length * 12;
  wrap(describeItem(id), 7, tw).slice(0, Math.floor((y + h - 28 - ty) / 10)).forEach((l, i) => text(l, tx, ty + i * 10, 7, INK));
  button('relic-card-close', x + w - 50, y + h - 24, '닫기', shut, {}, 40);
}

/**
 * 제작 목록 (rules/recipes.ts craftRows): 줄마다 그림·이름·오른쪽 [만들기](배운 것) 또는 배우는 곳(안 배운 것), 아래 줄에 재료.
 * 넘치면 (bx, by) 자리에 ◀ ▶ 쪽 넘기기. 가구를 하나라도 알면 놓는 법 한 줄을 목록 아래에 둔다
 */
function drawCraftList(x: number, y: number, w: number, h: number, bx: number, by: number) {
  const rows = craftRows(P);
  const placeHint = rows.some((r) => r.known && RECIPES[r.id]?.placeable);
  const ROW = 19;
  const per = Math.max(1, Math.floor((h - (placeHint ? 10 : 0)) / ROW));
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const page = Math.min(bagView.craftPage, pages - 1);
  clipRect(x - 4, y - 1, w + 8, Math.max(0, h + 2), () => {
    rows.slice(page * per, page * per + per).forEach((r, i) => {
      const ry = y + i * ROW;
      if (!r.ready) ctx.globalAlpha = r.known ? 0.6 : 0.4;
      if (hasItemIcon(r.item)) drawItemIcon(r.item, x + 4, ry + 5);
      text(r.name, x + 20, ry, 9, r.ready ? GOLD : INK);
      const side = r.known ? (r.count > 0 ? `지금 ${r.count}개 만들 수 있다` : '') : r.learn[0];
      if (side) text(clip(side, 7, w - 60 - textWidth(r.name, 9) - 26), x + 26 + textWidth(r.name, 9), ry + 1, 7, r.known ? DIM : INK);
      const tail = r.known ? r.lacks : r.learn.slice(1);
      text(clip(r.parts.join(', ') + (tail.length ? ` · ${tail.join(', ')}` : ''), 7, w - 68), x + 20, ry + 11, 7, r.known && r.lacks.length ? '#ff9070' : DIM);
      ctx.globalAlpha = 1;
      if (r.known) {
        button(`bag-make-${r.id}`, x + w - 44, ry + 1, '만들기', () => {
          const res = craft(P, r.id);
          playSfx('click');
          log(res.msg);
        }, { disabled: !r.ready }, 44);
      }
    });
  });
  if (placeHint) text('만든 가구는 손에 들고, 놓을 곳을 바라보며 [E]를 누른다', x, y + h - 8, 7, DIM);
  if (pages > 1) {
    button('bag-craft-prev', bx, by, '◀', () => { playSfx('click'); bagView.craftPage = Math.max(0, page - 1); }, { disabled: page === 0 }, 20);
    text(`${page + 1}/${pages}`, bx + 25, by + 4, 7, DIM);
    button('bag-craft-next', bx + 46, by, '▶', () => { playSfx('click'); bagView.craftPage = Math.min(pages - 1, page + 1); }, { disabled: page >= pages - 1 }, 20);
  }
}
