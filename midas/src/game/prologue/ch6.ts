// 프롤로그 6장: 숨어 지내는 두 달 (prologue.md 6장).
//
// 5장 탈출 뒤 새벽, 주인공은 성 안 남동쪽 제 집(주인공 집)에 숨어 산다. 부모는 집을 비우고 성 안 서쪽 작은 집(map.ts parentsH '부모님 집')으로 옮겨 갔다.
// 해가 바뀌어 스무 살이 되는 자정(world.ts 새해)까지 여기서 산다. 그 자정에 본편('main')이 열린다.
//
// 이 장에서 돌아가는 것 (P.story === 'ch6', 본편 'main'에서도 계속)
//   - 숨어 지냄: 도망자여도 기력·잠·끼니·농사가 돈다 (hiding). 식구 밥상은 없다. 거둔 작물을 먹는다
//   - 오른팔과 배부름을 공유한다. 먹은 날 수로 욕구 단계가 오른다 (생존 → 안전 → 소속 → 존중)
//   - 부모: 먼저 말을 걸지 않는다. 주인공이 말을 걸면 관계에 따라 한마디 한다. 대답은 못 한다
//   - 마을 사람: 말 걸기 시 평소처럼 대화 가능 (부모와 감시꾼만 별도 반응)
//   - 감시꾼: 철의 기사 쪽 헌터가 가끔 밤에 와서 멀리서 지켜본다. 곁에 붙으면 싸움이 된다

import { J } from '../core/korean';
import { chance, rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { Building, ChoiceOption, Npc } from '../core/types';
import { CB } from '../combat/combat';
import { unitAt } from '../combat/grid';
import { outingBlocksEating } from '../combat/outing';
import { bindFriend } from '../combat/rightArm';
import { CROP_IDS, CROPS, clearPlant } from '../map/crops';
import { B, epass, homePlotDebris, houses, parentsH, tile } from '../map/map';
import { cheb } from '../map/path';
import { BARE, farmSoil, fieldOwner } from '../map/traces';
import { countItem, padHotbar, removeItem } from '../player/inventory';
import { newGear } from '../rules/weapons';
import { P } from '../player/player';
import { FULL_PER_MEAL, TOO_FULL, eat, warnArmFull } from '../player/hunger';
import { gainStamina } from '../player/stamina';
import { STAMINA_PER_MEAL } from '../rules/stamina';
import { render } from '../render/render';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { sidestep } from '../units/npcAI';
import { family, removeNpc } from '../units/people';
import { initNpcPlans } from '../units/schedule';
import { settleClassmates, startMorningAfter } from '../village/judgment';
import { rumor } from '../village/rumor';
import { skipChapter3 } from './ch3';
import { GOLD_RES, friendOf, setupPrologue } from './ch4';
import { MIND_POTION, scholarTurn } from './scholar';
import { cookieOptions } from './cookie';
import { classmateTurn, planClassmate } from './classmate';
import { startCropGoal } from './cropGoal';

/** 숨어 지내는 중인가 (6장, 그리고 본편에서도 도망자로 계속 숨어 산다) */
export const hiding = () => P.story === 'ch6' || P.story === 'main';

/** 주인공네 집 (h6, 성 안 남동쪽 '주인공 집'). 숨어 지내는 동안에도 주인공은 여기 산다 */
const oldHome = () => houses[5];
/**
 * 부모가 사는 집. 그날 밤 뒤로 부모는 집을 비우고 성 안 서쪽 부모님 집(map.ts parentsH)으로 옮겨 간다 (moveParentsOut).
 * 옮기기 전에는 원래 집(주인공 집)이다.
 */
export const parentsHome = () =>
  family(parentsH).length && P.home !== parentsH ? parentsH : oldHome();
const parents = () => family(parentsHome());

/**
 * 부모가 집을 비우고 부모님 집으로 옮긴다. 집 살림(돈·곳간·씨앗·물건)과 부모 몫 밭도 함께 가져간다.
 * 주인공 집에는 집 앞 밭(homePlot)만 남는다(축사는 목수에게 맡겨 짓는다, village/livestock.ts). 숨어 지내는 동안 식구 밥상은 없다
 */
export function moveParentsOut(home: Building) {
  const out = family(home);
  if (!out.length) return;
  const to = parentsH;
  for (const n of out) {
    n.home = to;
    const floors = to.floors.filter(([x, y]) => epass(x, y) && !unitAt(x, y));
    [n.x, n.y] = floors.length ? rpick(floors) : to.floors[0];
    n.path = [];
  }
  to.money = home.money;
  to.hunger = 0;
  to.tier = home.tier;
  to.householdLabel = '주인공 부모가 사는 작은 집';
  to.pantry = home.pantry ?? {};
  to.seeds = home.seeds ?? {};
  to.goods = home.goods ?? {};
  to.forSale = home.forSale ?? {};
  home.money = 0;
  home.hunger = 0;
  home.pantry = {};
  home.seeds = {};
  home.goods = {};
  home.forSale = {};
  const fromId = B.indexOf(home), toId = B.indexOf(to);
  for (let i = 0; i < fieldOwner.length; i++) if (fieldOwner[i] === fromId) fieldOwner[i] = toId;
}

// ───────── 시작 ─────────

/** 5장을 빠져나온 직후 (prologue/ch5.ts afterFight). afterOpening = 오프닝(ui/opening.ts)에서 바로 왔나: 버려진 집에 숨어든 이야기를 이미 봤다 */
export function startHiding(afterOpening = false) {
  P.story = 'ch6';
  const home = oldHome();
  P.home = home;
  moveParentsOut(home);
  initNpcPlans(hourOf());
  const bed = home.beds?.[1] ?? home.floors[0];
  [P.x, P.y] = bed;
  if (P.arm) {
    P.arm.hidingSinceDay ??= dayOf();
    P.arm.stage ??= 1;
    P.arm.fed ??= 0;
  }
  if (!afterOpening) {
    say('나레이션', '새벽, 성 안 남동쪽 우리 집. 문이 열려 있다. 부엌의 솥도, 곳간의 자루도 비었다.');
    say('나레이션', '부모님은 그날 밤 뒤로 집을 비우고 성 안 서쪽 끝 작은 집으로 옮겨 갔다고 한다. 팔에 뒤틀린 것을 단 자식과 한 지붕 아래 있을 수 없다고.');
  }
  // 이 단계에서는 기존 농사 목표를 장부에 남긴다.
  startCropGoal(); // 목표 장부에 '작물 4개 기르기'가 생긴다 (prologue/cropGoal.ts)
  rumor('학교 선생 집 벽이 무너졌대. 금 나온 그 애가 거기서 달아났다나. 팔에 뭘 달고 다닌대.');
  planClassmate(); // 클라라의 반 친구를 정해 둔다. 첫날 도적·반 친구·학자 장면은 열지 않는다 (prologue/classmate.ts, 2026-12-30)
}

/**
 * 새 게임은 늘 여기서 시작한다: 오프닝(ui/opening.ts)이 끝나면 6장(화면 5장, 농사 시작 시점)이 바로 열린다 (main.ts).
 * 1~5장과 심판이 끝난 상태의 플래그·날짜·도구·밭을 세팅한 뒤 startHiding()으로 들어간다.
 */
export function startChapter6() {
  setupPrologue();
  P.sawPilgrim = true;
  skipChapter3();

  const f = friendOf();
  const friendName = f?.name ?? '친구';
  P.res = GOLD_RES;
  P.age = 19;
  P.mat = '금';
  P.matKind = 'gold';
  P.registered = false;
  P.fugitive = true;
  P.chaseTurn = 0;

  settleClassmates(G.students.filter((kid) => kid !== f));
  if (!G.clues.includes('start')) G.clues.push('start');

  if (f) {
    f.follow = false;
    removeNpc(f);
  }
  bindFriend(friendName);

  startMorningAfter();

  P.inv = padHotbar([]);
  // 가방에 나무 롱소드 하나가 들어 있다. 끼우면 첫 싸움 직업이 기사(원작의 성전사)다. 처음 받은 장비는 모두 가방에서 끼운다 (2027-01-01 사용자 결정)
  newGear(P, 'longsword');
  P.startTools = true; // 옛 저장 보충용 도구를 불러올 때 지급하지 않는다
  G.money = 0;
  P.hand = 0;
  P.canWater = 0;
  P.stamina = P.maxStamina;
  P.full = 30;
  P.fullMinutes = 0;
  P.hunger = 0;
  P.ateDay = -1;
  P.stress = 0;

  for (const [i, kind] of homePlotDebris) {
    tile[i] = kind;
    farmSoil[i] = BARE;
    clearPlant(i);
  }

  initNpcPlans(hourOf());

  startHiding(true);
  warnArmFull(Infinity);
  render();
}

// ───────── 먹을 것 (메뉴: ui/panels.ts) ─────────

/** 가진 작물 종류들 */
const cropsHeld = () => CROP_IDS.filter((id) => countItem(P.inv, id) > 0);

function takeCrop(id: string) {
  const st = P.inv.find((it) => it.id === id);
  if (!st || st.n <= 0) return false;
  st.n--;
  return true;
}

/** 메뉴에 [먹을 것]을 보일까: 오른팔이 있거나 작물을 가졌을 때 */
export const showFoodMenu = () => !!P.arm || cropsHeld().length > 0;

export function foodMenu() {
  if (outingBlocksEating()) return;
  const today = dayOf();
  const opts: ChoiceOption[] = [];
  for (const id of cropsHeld()) {
    const c = CROPS[id];
    const n = countItem(P.inv, id);
    opts.push({
      label: `${c.name} 한 ${J(c.unit, '을', '를')} 먹는다 (${n})${P.ateDay === today ? ' — 오늘은 먹었다' : ''}`,
      fn: () => eatCrop(id),
    });
  }
  opts.unshift(...cookieOptions());
  if (P.arm && !P.arm.potion && countItem(P.inv, MIND_POTION) > 0)
    opts.unshift({ label: '사람 마음을 키우는 약을 오른팔에게 먹인다 (한 병뿐)', fn: feedPotion });
  if (!opts.length) {
    log('먹을 것이 없다. 밭에서 거두거나 장터에서 산다.');
    return;
  }
  opts.push({ label: '그만둔다', fn: () => {} });
  const armLine = P.arm ? ` 오른팔의 ${P.arm.name}: ${STAGE_NAME[(P.arm.stage ?? 1) - 1]} 단계.` : '';
  choose(`무엇을 먹을까?${armLine}`, opts, '나레이션');
}

function eatCrop(id: string) {
  if (P.full >= TOO_FULL) {
    log('배가 불러 더 들어가지 않는다.');
    return;
  }
  if (!takeCrop(id)) return;
  eat(CROPS[id].foodMeals * FULL_PER_MEAL, `${J(CROPS[id].name, '을', '를')} 씹어 삼킨다. 배가 조금 찬다.`);
  gainStamina(CROPS[id].foodMeals * STAMINA_PER_MEAL, '');
}

/** 욕구 단계 이름 (세계관 3장: 생존 → 안전 → 소속 → 존중. 5단계 자아실현은 아직 정하지 않았다. 옛 이름으로는 사람으로 돌아오지 않는다) */
const STAGE_NAME = ['생존', '안전', '소속', '존중'];
/** 학자의 약을 먹인다 (프롤로그 8장): 떨림이 멎고 처음으로 말을 한다. 안전 단계 */
export function feedPotion() {
  const arm = P.arm;
  if (!arm || arm.potion || !removeItem(P.inv, MIND_POTION, 1)) return;
  arm.potion = true;
  P.potionDay = dayOf();
  arm.stage = Math.max(arm.stage ?? 1, 2);
  say('나레이션', '마개를 뽑아 오른팔의 점토 틈에 병 주둥이를 댄다. 흐린 초록 물이 한 방울도 남김없이 빨려 들어간다.');
  say('나레이션', '손끝까지 늘 차 있던 떨림이 멎는다. 오른팔이 처음으로 가만히 있다. 숨소리 같은 것이 들린다.');
  say('오른팔', '“가…… 자……”');
  say('나레이션', `쉬고 갈라졌지만 ${arm.name}의 목소리다. 같은 말을 한 번 더 하고 조용해진다. 거적 밑에 흙을 긁어모으고 그 위에 몸을 붙인다. (안전 단계)`);
  log('오른팔이 “가…자…”라고 말했다. 처음 하는 말이다.');
}

/** 오른팔이 말을 얼마나 안 듣나에 곱하는 값 (combat/rightArm.ts disobeyChance). 소속부터 덜 엇나간다 */
export const armObey = () => {
  const s = P.arm?.stage ?? 1;
  return s >= 4 ? 0.25 : s >= 3 ? 0.5 : 1;
};

/** 숨어 지내는 동안 매 턴: 길을 비키는 마을 사람. 부모는 마주쳐도 먼저 말을 걸지 않는다 (hidingTalk에서 대답만 한다) */
export function hidingTurn() {
  if (P.story !== 'ch6' || CB || G.paused || P.gone) return;

  // 마을 사람: 가까이 오면 눈을 피하고 비켜선다
  for (const n of G.npcs) {
    if (n.outsider || n.watch || n.plead || n.follow || n.scholar || n === G.sel || parents().includes(n) || cheb(n, P) > 1) continue; // 곁을 따르는 동료와 주인공이 고른 사람(찾아간 사람)은 비켜서지 않는다
    if (['경비병', '경비대장', '상인', '기사'].includes(n.job)) continue;
    sidestep(n);
  }

  // 밤의 감시꾼(팔을 노리는 헌터)은 없앴다 (2026-12-27 사용자 결정). 옛 저장에 서 있던 사람만 치운다
  const w = G.npcs.find((n) => n.watch);
  if (w) removeNpc(w);
}

/**
 * 말을 걸었을 때 부모의 한마디: 원망 또는 변명, 가끔은 소문.
 * 도끼를 든 그날 밤 뒤라 인연이 높아도 "돌아와라"처럼 갑자기 다정해지지 않는다
 */
function parentLine(pa: Npc): string {
  const b = pa.bond ?? 0;
  if (chance(0.3)) return rpick(['“네 선생이 네 얘길 묻고 다닌다더라. 조심해라.”', '“네 팔 값으로 겨울 날 곡식을 들였다.”', '“학교 앞에서 사람들이 네 팔 얘기만 한다.”']);
  if (b < 0) return rpick(['“팔 하나면 끝날 일이었다. 달아나긴 왜 달아나.”', '“금이 나왔으면 집을 살려야지. 넌 식구를 버렸다.”']);
  return rpick(['“그날 밤엔… 다들 들떠 있었다. 네 얼굴을 볼 생각을 못 했어.”', '“팔 하나면 다 같이 살 줄 알았다. 정말이다.”']);
}

/** 숨어 지내는 동안 말 걸기 (player/actions.ts talk). 처리했으면 true */
export function hidingTalk(n: Npc): boolean {
  if (P.story !== 'ch6') return false;
  if (parents().includes(n)) {
    say(n, parentLine(n));
    log('대답이 목에서 걸려 나오지 않는다.');
    return true;
  }
  return false;
}

// ───────── 본편으로 (world.ts 새해 자정) ─────────

export function endPrologue() {
  if (P.story !== 'ch6') return;
  P.story = 'main';
  const name = P.arm?.name ?? '친구';
  say('나레이션', `해가 바뀌었다. 스무 살이다. 이제 주 경계를 넘을 수 있다. 오른팔의 ${J(name, '은', '는')} 오늘도 배가 고프다.`);
  say('나레이션', '프롤로그가 끝났다. 여기서부터는 네 인생이다.');
  log(`(지금 시각 ${Math.floor(hourOf())}시. 엠버리를 떠날지, 남을지는 네가 정한다.)`);
}

export function hiddenLifeTurn(day: number, minute: number) {
  hidingTurn();
  classmateTurn(day, minute);
  scholarTurn(minute);
}
