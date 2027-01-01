// 프롤로그 7장: 떠돌이 학자 (prologue.md "6~10장 이어지는 이야기").
// 지금 게임에 나오는 것 (2027-01-01, STORY.scholarMeet, docs/story-step1-plan.md 4번):
//   새 게임 길잡이가 끝나고 하룻밤을 지낸 뒤 낮에 성 밖에 나서면 학자가 다가와(1) 팔의 상태만 캐묻고, 약은 있지만 재료가 하나 모자란다고 한다(2).
//   영주 빈집을 사서 눌러살고, 말을 걸면 재료를 찾는 중이라는 말과 팔에 대한 물음만 한다. 무엇이 모자라는지는 말하지 않는다.
// 숲의 왕의 핵·약·십자회 입단은 2026-12-31부터 빼 두었다 (STORY.scholar). 아래는 남겨 둔 대본이다.
//
// 처음 만남 (2026-12-17 사용자 결정): 클라라를 찾던 반 친구가 주인공을 찾아와 동료가 되는 그 자리에서,
// 곁을 지나던 학자가 둘의 이야기를 옆에서 듣고 말을 건다 (prologue/classmate.ts join → scholarOverhears).
// 오른팔과 하룻밤을 지내면 성 밖 낮에 나타난다. 옛 저장의 밤은 숨기 시작한 날짜나 물린 기록으로 읽는다.
// 스스로 "뒤틀린 것을 들여다보는 학자"라 한다. 팔을 보고도 물러서지 않는다.
// 숲의 왕의 핵을 가져오면 사람 마음을 키우는 약(세계관 62번)을 달여 주겠다고 한다.
//
// 학자의 정체: 십자회의 단 하나뿐인 현자. 이 마을을 영주에게서 되찾으려는 반란자이고, 들키면 죽을 것을 만들어 낸다.
// 재질은 정하지 않았다. 화면과 대사에 정체를 드러내지 않는다(이름도 "떠돌이 학자"로만 쓴다).
// 사는 곳: 영주 소유 빈집 하나를 사서 든다(lodging.ts lordHouseForSale). 그 집 별칭은 "떠돌이 학자의 집".
//   빈집이 없으면 아무도 살지 않는 집, 그것도 없으면 정거장 숙소에 짐을 푼다.
//
// 진행 (G.scholarStage): 0 아직 → 1 다가오는 중 → 2 거래함(숲의 왕의 핵을 구하는 중) → 3 핵을 건네고 약 한 병을 받음
//   → 4 오른팔이 구운 과자를 먹고 이름을 부름(prologue/cookie.ts) → 5 학자에게 알림(G.scholarDay) → 6 이튿날 원리를 들음
//   → 7 오른팔이 존중 단계이고 낮이면 학자가 찾아옴(2026-12-17 겨울 25일 조건을 뺐다) → 8 십자회에 듦, 본편 첫 명령(마을 회관 유물 털기).
// 약을 오른팔에게 먹이는 것은 [먹을 것] 메뉴(prologue/ch6.ts feedPotion)이고, 먹였는지는 P.arm.potion이다.
// NPC 하나를 직접 만든다. mk()는 난수로 생김새·성향을 뽑으므로 쓰지 않는다(체크리스트 1: 난수 순서를 밀지 않는다).

import { tutorialOn } from './tutorial';
import { J } from '../core/korean';
import { G } from '../core/state';
import { hash01 } from '../core/random';
import { dayOf, hourOf, JDAY } from '../core/time';
import type { Building, Npc } from '../core/types';
import { CB } from '../combat/combat';
import { I, epass, houses, indoor, inWalls, lodgeH, lordH } from '../map/map';
import { cheb } from '../map/path';
import { addStoryItem, countItem, removeItem } from '../player/inventory';
import { P, pMonster } from '../player/player';
import { LORD_HOUSE_PRICE } from '../rules/lodging';
import { STORY } from '../rules/storySwitch';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { isDowned, makeBody } from '../units/body';
import { FOREST_KING_CORE, ensureForestKing } from '../units/forestKing';
import { RESPECT_COOKIES } from './cookie';
import { family, removeNpc } from '../units/people';
import { addBond } from '../units/relations';
import { addHouseLog, ensureHouseFields } from '../village/farmEconomy';
import { lordHouseForSale } from '../village/lodging';
import { rumor } from '../village/rumor';
import { companionNow } from './classmate';
import { restoreTalk } from './restore';

/** 오른팔과 함께 보낸 밤이 이만큼 되면 학자를 만난다 */
export const SCHOLAR_AFTER_BITES = 1; // 2026-12-17 3번에서 당겼다
/** 연방이 서기 전에 이미 늙은 채 미다스를 받은 옛 세대다 (2027-01-01 사용자 결정. 전에는 47살의 젊은 모습이었다) */
const SCHOLAR_AGE = 437;
export const SCHOLAR_NAME = '떠돌이 학자';
export const SCHOLAR_HOUSE = '떠돌이 학자의 집';
/** 사람 마음을 키우는 약 (세계관 62번). 한 병뿐이다 */
export const MIND_POTION = 'mindPotion';
/** 이름을 불렀다고 알린 뒤 원리를 듣기까지 걸리는 날 */
export const SCHOLAR_EXPLAIN_AFTER = 1; // 이튿날 (2026-12-17 이레에서 당겼다)
/** 학자가 들고 온 돈. 집값을 치르고도 남은 몫이라 장사도 품일도 하지 않고 먹고산다 */
export const SCHOLAR_SAVINGS = 1000;
/** 살림돈이 이 아래로 내려가면 SCHOLAR_KEEP까지 지갑에서 채운다 */
const SCHOLAR_LOW = 30;
const SCHOLAR_KEEP = 60;
/** 입단을 권하러 와서 하루 중 몇 시까지 찾다가 돌아가나 */
const INVITE_GIVE_UP = 20 * 60;

/** 옛 6장은 심판 다음 날 시작했다. 이미 물린 기록이 있는 저장은 첫 만남을 계속 열어 둔다. */
function scholarNightPassed(): boolean {
  if (tutorialOn()) return false; // 새 게임 길잡이가 끝난 뒤에 나타난다 (prologue/tutorial.ts)
  const arm = P.arm;
  return !!arm && ((arm.bites ?? 0) >= SCHOLAR_AFTER_BITES
    || dayOf() - (arm.hidingSinceDay ?? JDAY + 1) >= SCHOLAR_AFTER_BITES);
}

/** 학자가 게임에 나오나 (지금 이야기든 옛 대본이든) */
const scholarOn = () => STORY.scholarMeet || STORY.scholar;

export const scholarOf = (): Npc | undefined => G.npcs.find((n) => n.scholar);

/** 학자가 살 집: 영주 소유 빈집 → 아무도 안 사는 집 → 정거장 숙소 */
function scholarHome(): { h: Building; bought: boolean } | null {
  const lord = lordHouseForSale();
  if (lord) return { h: lord, bought: true };
  const empty = houses.find((h) => h !== P.home && !h.visitor && !family(h).length);
  if (empty) return { h: empty, bought: false };
  return lodgeH ? { h: lodgeH, bought: false } : null;
}

/** 학자가 나타난 자리에서 주인공까지 걸어올 걸음 수의 한도 */
const COME_STEPS = 16;
/** 주인공에게서 걸어서 닿는 둘레 칸. 울타리나 벼랑 너머에 나타나면 영영 다가오지 못한다 */
function walkable(): Set<number> {
  const seen = new Set([I(P.x, P.y)]);
  let edge: [number, number][] = [[P.x, P.y]];
  for (let k = 0; k < COME_STEPS; k++) {
    const next: [number, number][] = [];
    for (const [ex, ey] of edge) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = ex + dx, y = ey + dy;
      if (seen.has(I(x, y)) || !epass(x, y)) continue;
      seen.add(I(x, y));
      next.push([x, y]);
    }
    edge = next;
  }
  return seen;
}

/** 주인공 둘레에서 학자가 나타날 바깥 칸 (가까운 칸부터, 난수 없이) */
function spawnSpot(): [number, number] | null {
  const near = walkable();
  for (let r = 5; r <= 9; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = P.x + dx, y = P.y + dy;
        if (near.has(I(x, y)) && !G.npcs.some((n) => n.x === x && n.y === y)) return [x, y];
      }
  return null;
}

function makeScholar(home: Building, x: number, y: number): Npc {
  const n: Npc = {
    id: G.nextId++,
    name: SCHOLAR_NAME,
    gender: 'M',
    portraitSeed: 412061,
    job: '학자',
    home,
    age: SCHOLAR_AGE,
    mat: '알 수 없음',
    tr: { 연방신뢰: 4, 인정: 45, 자기보호: 72, 야망: 88, 의리: 55, 사교성: 40 },
    met: true,
    key: null,
    path: [],
    wait: 0,
    anchor: null,
    glow: false,
    body: makeBody('normal'),
    knots: 0,
    x,
    y,
    scholar: true,
  };
  G.npcs.push(n);
  return n;
}

/** 학자가 집을 얻는다. 영주 빈집이면 집값을 치른다 (공개된 일이라 소문이 난다) */
function settle(n: Npc) {
  const got = scholarHome();
  if (!got) return;
  const { h, bought } = got;
  n.home = h;
  if (h === lodgeH) return;
  ensureHouseFields(h);
  h.householdLabel = SCHOLAR_HOUSE;
  if (bought) {
    h.lordOwned = undefined;
    lordH.money += LORD_HOUSE_PRICE;
    addHouseLog(h, `떠돌이 학자가 영주에게 집값 ${LORD_HOUSE_PRICE}닢을 치르고 들어왔다`);
    rumor(`비어 있던 ${h.name}에 떠돌이 학자가 들었대. 영주한테 집값을 치렀다나 봐. 책 보따리만 잔뜩이래.`);
  } else rumor(`비어 있던 ${h.name}에 떠돌이 학자가 짐을 풀었대.`);
}

/**
 * 학자가 지갑(Npc.purse)에서 집 살림돈을 꺼낸다 (village/events.ts, 한 시간마다).
 * 벌이가 없는 사람이라 집 돈이 0이면 장을 못 봐 굶고, 굶으면 남의 곳간에 손을 댄다.
 * 지갑이 없던 옛 저장의 학자도 첫 정시에 지갑을 얻는다. 난수를 쓰지 않는다.
 */
export function scholarUpkeep() {
  const n = scholarOf();
  if (!n) return;
  n.purse ??= SCHOLAR_SAVINGS;
  const h = n.home;
  if (h === lordH || h === lodgeH || h.money >= SCHOLAR_LOW) return;
  const add = Math.min(n.purse, SCHOLAR_KEEP - h.money);
  if (add <= 0) return;
  n.purse -= add;
  h.money += add;
  addHouseLog(h, `떠돌이 학자가 모아 둔 돈을 살림에 보탰다 (+${add}닢)`);
}

/** 이 줄기에서만 쓰는 물건: 핵, 약, 계절 주문의 재료 */
const STORY_ITEMS = [FOREST_KING_CORE, MIND_POTION, 'driedHerbs', 'moatFish', 'mooseAntler', 'sharkTooth', 'potionBowl'];

/**
 * 옛 대본을 빼 둔 동안 저장에서 그 물건을 치운다 (save.ts loadGame). 학자는 만남이 켜져 있으면 그대로 살고, 옛 대본의 진행은 '만남'으로 되돌린다.
 * 이미 자란 오른팔(P.arm의 단계·약·과자)은 그대로 둔다. 살던 집은 다시 영주 소유 빈집이 된다.
 */
export function clearScholarStory(boxes: readonly { items: Record<string, number> }[]) {
  if (STORY.scholar) return;
  const n = scholarOf();
  const stays = !!n && STORY.scholarMeet;
  if (n) n.age = SCHOLAR_AGE; // 젊은 모습이던 저장도 노인으로 맞춘다
  if (n && !stays) {
    const h = n.home;
    removeNpc(n);
    if (h.householdLabel === SCHOLAR_HOUSE) {
      const empty = h !== P.home && !family(h).length;
      h.householdLabel = empty ? '영주 소유 빈집' : undefined;
      if (empty) {
        h.lordOwned = true;
        h.hunger = 0;
        h.noStone = false;
      }
    }
  }
  G.scholarStage = stays ? Math.min(G.scholarStage, 2) : 0;
  G.scholarId = stays ? n.id : -1;
  G.scholarDay = -1;
  G.restore = null;
  G.partyCore = undefined;
  for (const id of STORY_ITEMS) {
    const have = countItem(P.inv, id);
    if (have) removeItem(P.inv, id, have);
    for (const b of boxes) delete b.items[id];
  }
}

/** 매 턴 (prologue/ch6.ts hiddenLifeTurn) */
export function scholarTurn(t: number) {
  if (!scholarOn()) return;
  if ((P.story !== 'ch6' && P.story !== 'main') || CB || G.paused || P.gone || !P.arm) return;
  const st = G.scholarStage ?? 0;
  if (st === 0) {
    if (!scholarNightPassed() || t < 7 * 60 || t >= 17 * 60) return;
    if (indoor(P.x, P.y) || inWalls(P.x, P.y) || pMonster()) return;
    const at = spawnSpot();
    if (!at) return;
    const n = makeScholar(lordH, at[0], at[1]);
    settle(n);
    n.plead = true; // 주인공 곁까지 걸어온다 (npcAI.ts pursue)
    n.label = '너의 오른팔을 보며 다가온다';
    G.scholarStage = 1;
    G.scholarId = n.id;
  } else if (st === 1) {
    const n = scholarOf();
    if (!n) G.scholarStage = 0;
    else if (cheb(n, P) <= 1) meet(n);
  } else if (!STORY.scholar) {
    return; // 만난 뒤로는 제 일과대로 산다
  } else if (st === 6) {
    // 10장: 오른팔이 말을 하게 되면 학자가 찾아온다 (해가 바뀔 때까지 기다리지 않는다)
    if ((P.arm.stage ?? 1) < 4 || t < 8 * 60 || t >= INVITE_GIVE_UP || pMonster()) return;
    const n = scholarOf();
    if (!n) return;
    n.plead = true;
    n.label = '너를 찾아 걸어온다';
    G.scholarStage = 7;
  } else if (st === 7) {
    const n = scholarOf();
    if (!n) G.scholarStage = 6;
    else if (cheb(n, P) <= 1) invite(n);
    else if (t >= INVITE_GIVE_UP) {
      // 못 만나면 돌아갔다가 이튿날 다시 온다
      n.plead = false;
      n.label = undefined;
      n.key = null;
      G.scholarStage = 6;
    }
  }
}

/** 주인공 곁 빈 칸 (가까운 칸부터, 난수 없이). 주인공과 같은 안팎이어야 한다 */
function besideSpot(): [number, number] | null {
  const inside = indoor(P.x, P.y);
  for (let r = 1; r <= 3; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = P.x + dx, y = P.y + dy;
        if (epass(x, y) && indoor(x, y) === inside && !G.npcs.some((n) => n.x === x && n.y === y) && !G.foes.some((f) => f.x === x && f.y === y)) return [x, y];
      }
  return null;
}

/**
 * 반 친구가 동료가 된 자리에서, 곁을 지나던 학자가 엿들은 이야기로 말을 건다 (prologue/classmate.ts join).
 * 아직 학자를 만나지 않았을 때만. 곁에 빈 칸이 없으면 예전 길(성 밖 낮)로 미룬다
 */
export function scholarOverhears() {
  if (!scholarOn()) return;
  if (P.story !== 'ch6' || !P.arm || (G.scholarStage ?? 0) !== 0 || pMonster() || tutorialOn()) return;
  const at = besideSpot();
  if (!at) return;
  const n = makeScholar(lordH, at[0], at[1]);
  settle(n);
  G.scholarId = n.id;
  scholarUpkeep();
  meet(n, true);
}

/** 만난 뒤에 하는 말: 재료를 찾는 중이라는 것과 팔의 상태뿐이다. 팔만 살피는 것이 복선이다 (docs/story.md "누가 무엇을 믿나") */
const ARM_TALK = [
  '“[임시] 재료는 아직 찾는 중이다. 재촉한다고 나오는 게 아니다.”',
  '“[임시] 팔부터 보자. 어제와 달라진 데가 있나? 무게는? 온기는?”',
  '“[임시] 손끝은 아직 느껴지나? 무뎌졌으면 숨기지 마라.”',
];

/** 처리했으면 true (player/actions.ts talk) */
export function scholarTalk(): boolean {
  if (!scholarOn()) return false;
  const n = scholarOf();
  if (!n || cheb(n, P) > 1 || pMonster()) return false;
  if (G.scholarStage === 1) {
    meet(n);
    return true;
  }
  if (!STORY.scholar) {
    if (n.key === 'sleep' || isDowned(n.body)) return false; // 여느 주민처럼 자거나 쓰러져 있다
    say(n, ARM_TALK[Math.floor(hash01(n.id, dayOf() * 24 + Math.floor(hourOf()), 1249) * ARM_TALK.length)]);
    return true;
  }
  if (G.scholarStage === 2 && countItem(P.inv, FOREST_KING_CORE) > 0) {
    handOverCore(n);
    return true;
  }
  if (G.scholarStage === 4) {
    report(n);
    return true;
  }
  if (G.scholarStage === 5) {
    const left = SCHOLAR_EXPLAIN_AFTER - (dayOf() - G.scholarDay);
    if (left > 0) say(n, `“아직이다. ${left}일 뒤에 와라. 그동안 과자를 끊지 마라.”`);
    else explain(n);
    return true;
  }
  if (G.scholarStage === 7) {
    invite(n);
    return true;
  }
  if (restoreTalk(n)) return true;
  if (G.scholarStage >= 8) {
    say(n, '“회관 일은 서두르지 마라. 영주가 언제 자리를 비우는지부터 봐라. 들키면 너 혼자 죽는 게 아니다.”');
    return true;
  }
  if (G.scholarStage >= 6) {
    say(n, '“과자를 끊지 마라. 먹을 때마다 조금씩 자란다.”');
    return true;
  }
  if (G.scholarStage === 3) {
    if (P.arm?.potion) {
      say(n, '“말을 했다고? 무슨 말이든 잘 들어 둬라. 그 안에 남은 것이 가장 먼저 붙잡는 말이다.”');
      say(n, '“그게 무엇인지는 나보다 네가 잘 알 거다.”');
    } else if (countItem(P.inv, MIND_POTION) > 0) {
      say(n, '“아직 안 먹였나. 한 병뿐이다. 엎지르지 마라.”');
    } else say(n, '“약은 이미 건넸다. 더는 없다.”');
    return true;
  }
  if (G.scholarStage === 2) {
    say(n, '“숲의 왕의 핵은? 남서 구릉, 서쪽 길 바로 위에 따로 솟은 작은 바위산 위다. 계단이 하나 있다.”');
    say(n, '“그동안 곡식이라도 먹여 둬라. 배가 덜 고프면 덜 문다.”');
    return true;
  }
  return false;
}

/** 10장: 십자회 입단 권유와 첫 명령. 학자가 현자라는 것과 재질은 여전히 드러내지 않는다 */
function invite(n: Npc) {
  n.plead = false;
  n.key = null;
  n.label = undefined;
  G.scholarStage = 8;
  say(n, `“해가 바뀌면 너는 스무 살이다. 그 전에 할 말이 있다.”`);
  say(n, '“나는 학자이기만 한 게 아니다. 십자회라고 들어 봤나. 이 마을을 영주에게서 되찾으려는 사람들이다.”');
  say(n, '“흙은 줄고 세금은 늘었다. 영주는 회관 안에서 배를 불린다. 뒤틀린 것을 품고 사는 사람은 우리 곁에서밖에 못 산다. 들어와라.”');
  choose(`${J(n.name, '이', '가')} 대답을 기다린다.`, [
    {
      label: '들어간다',
      fn: () => {
        addBond(n, 10);
        say(n, '“좋다.”');
        order(n);
      },
    },
    {
      label: '왜 나인가 묻는다',
      fn: () => {
        say(n, G.partyCore?.scholarBought && G.partyCore.playerSource !== 'hunted'
          ? '“핵이 필요하자 싸움 대신 값을 치를 길을 찾았고, 뒤틀린 것과 한 지붕 아래 산다. 들키면 끝나는 비밀을 지키는 법을 이미 안다.”'
          : '“숲의 왕을 혼자 쓰러뜨렸고, 뒤틀린 것과 한 지붕 아래 산다. 들키면 끝나는 비밀을 지키는 법을 이미 안다.”');
        say('나레이션', '대답 대신 고개를 끄덕인다.');
        order(n);
      },
    },
  ], n);
}

function order(n: Npc) {
  say(n, '“첫 일이다. 마을 회관, 영주 저택 깊은 곳에 영주가 숨겨 둔 유물이 있다. 해가 바뀌면 그것을 가져와라.”');
  say(n, '“서두르지 마라. 들키면 너 혼자 죽는 게 아니다.”');
  log('십자회에 들었다. 해가 바뀌면 마을 회관(영주 저택)에서 영주가 숨긴 유물을 가져와야 한다.');
}

/** 서브 [목표]: 십자회 첫 명령 (ui/objective.ts). 해당 없으면 null */
export function heistObjective(): string | null {
  if (!STORY.scholar || (G.scholarStage ?? 0) < 8 || (P.story !== 'ch6' && P.story !== 'main')) return null;
  return `십자회 명령: ${P.story === 'ch6' ? '해가 바뀌면 ' : ''}마을 회관(영주 저택)에서 영주가 숨긴 유물을 가져온다`;
}

/** 오른팔이 이름을 불렀다고 알린다 (9장) */
function report(n: Npc) {
  G.scholarStage = 5;
  G.scholarDay = dayOf();
  addBond(n, 5);
  say('나레이션', '오른팔이 과자를 먹고 내 이름을 불렀다고 말한다. 학자의 손이 한동안 멈춘다.');
  say(n, '“이름을…… 벌써.”');
  say(n, `“내일 다시 와라. 내가 아는 걸 그때 말해 주지. 그동안 과자를 끊지 마라.”`);
  log('떠돌이 학자가 내일 다시 오라고 했다.');
}

/** 이튿날: 약의 원리 (세계관 62번). 학자의 정체와 재질은 드러내지 않는다 */
function explain(n: Npc) {
  G.scholarStage = 6;
  say(n, '“약은 그것의 힘을 누르는 게 아니다. 뒤틀린 몸 속에는 사람 마음이 티끌만큼 남아 있다. 약은 그 티끌을 깨운다.”');
  say(n, '“깨어난 마음은 가장 먼저, 살아 있을 때 가장 좋아하던 것을 붙잡는다. 그래서 처음 한 말이 과자였던 거다.”');
  say(n, '“그걸 먹이면 마음이 자란다. 자란 마음은 곁에 있는 사람을 붙잡는다. 네 이름을 부른 건 그래서다.”');
  say(n, '“계속 먹여라. 언젠가 말을 주고받게 된다. 사람으로 돌아오느냐고? 그건 나도 모른다.”');
  say(n, '“이 약도, 이 이야기도 나만 안다. 어디서 들었다고 하면 너도 나도 끝이다.”');
  say('나레이션', '무엇으로 약을 만드는지는 끝내 말하지 않는다.');
  log('떠돌이 학자에게 약의 원리를 들었다. 과자를 먹이면 오른팔의 마음이 자란다.');
}

/** 숲의 왕의 핵을 건네고 사람 마음을 키우는 약 한 병을 받는다 (프롤로그 7장 끝 → 8장) */
function handOverCore(n: Npc) {
  const bought = G.partyCore?.playerSource === 'bought';
  if (bought) G.partyCore!.scholarBought = true;
  removeItem(P.inv, FOREST_KING_CORE, 1);
  addStoryItem(P.inv, MIND_POTION, 1);
  G.scholarStage = 3;
  addBond(n, 10);
  say('나레이션', '핵을 내민다. 학자는 장갑 낀 손으로 받아 빛에 비춰 본다. 이끼 빛깔이 안에서 천천히 돈다.');
  say(n, bought ? '“틀림없다. 네 손으로 꺼낸 건 아니군. ……상관없다. 핵은 핵이다.”' : '“틀림없다. 다치진 않았나. ……됐다.”');
  say('나레이션', '학자가 품에서 작은 절구를 꺼내 핵 모서리를 긁어낸다. 가루를 미리 달여 둔 병에 털어 넣고 흔든다. 병 속 물이 흐린 초록으로 가라앉는다.');
  say(n, '“한 병뿐이다. 더 만들 핵도, 시간도 없다. 오른팔 입에 다 흘려 넣어라.”');
  say(n, '“먹이고 나서 그것이 무슨 말을 하는지 잘 들어 둬라.”');
  log('사람 마음을 키우는 약을 받았다. [먹을 것]에서 오른팔에게 먹일 수 있다.');
}

/** overheard: 반 친구와의 이야기를 옆에서 듣고 말을 거는 첫 만남 (scholarOverhears) */
function meet(n: Npc, overheard = false) {
  n.plead = false;
  n.key = null;
  n.label = undefined;
  G.scholarStage = 2;
  const kid = P.arm?.name ?? '그것';
  if (overheard) {
    say('나레이션', '언제부터 있었는지 모를 낯선 사람이 반 친구 뒤에 서 있다. 시선이 내 소매 끝에 머물러 있다.');
    say(n, `“미안하다. 지나가다 옆에서 들었다. 사라진 아이를 찾는다고. 그 아이, 네 소매 속에 있지?”`);
  } else say(n, '“그 팔. 소매로 가려도 냄새는 못 가린다.”');
  say('나레이션', '보통 사람이면 소리를 지르고 경비를 불렀을 것이다. 이 사람은 한 걸음도 물러서지 않는다. 오히려 몸을 숙여 들여다본다.');
  say(n, '“놀라지 마라. 나는 뒤틀린 것을 들여다보는 사람이다. 학자라고 해 두지.”');
  if (!STORY.scholar) return askArm(n, kid);
  ensureForestKing(); // 쓰러진 지 열흘이 안 됐으면 그대로 둔다
  say(n, '“너와 그 팔은 한 배로 먹고산다. 배부름이 바닥나면 그것은 가장 가까운 것부터 먹는다. 너 말이다.”');
  say(n, '“그 힘을 독으로 누르는 약은 없다. 대신 그 안에 티끌만큼 남은 사람 마음을 키우는 약은 있다. 그러면 스스로 사람을 해치지 못한다.”');
  say(n, '“재료가 하나 모자라. 남서 구릉, 서쪽 길 바로 위에 따로 솟은 작은 바위산 위에 뒤틀린 자 하나가 산다. 다들 숲의 왕이라 부르지. 그것의 핵을 가져와라. 약을 달여 주마.”');
  choose(`${J(n.name, '이', '가')} 대답을 기다린다. 오른팔의 ${J(kid, '이', '가')} 그 사람 쪽으로 머리를 들고 있다.`, [
    {
      label: '가져오겠다',
      fn: () => {
        addBond(n, 10);
        say(n, `“좋다. 나는 성 안에 머문다. ${J(SCHOLAR_NAME, '을', '를')} 찾으면 된다.”`);
      },
    },
    {
      label: '왜 도와주는지 묻는다',
      fn: () => {
        say(n, '“뒤틀린 것이 사람 곁에서 산 걸 본 적이 없어서다. 너는 좋은 기록이 될 거다.”');
        say('나레이션', '그 말이 전부는 아닌 것 같다. 그래도 지금은 다른 길이 없다.');
        say(n, `“핵을 가져오면 그때 또 묻든가. 나는 성 안에 머문다. ${J(SCHOLAR_NAME, '을', '를')} 찾으면 된다.”`);
      },
    },
  ], n);
  const mate = companionNow();
  if (mate) {
    say(mate, `“숲의 왕… 나도 갈게. ${J(kid, '을', '를')} 되돌릴 수 있다면.”`);
  }
  log('숲의 왕의 핵을 구해 떠돌이 학자에게 가져가야 한다. (남서 구릉, 서쪽 길 위 작은 바위산)');
}

/** 첫 만남의 나머지: 클라라의 안부는 제쳐 두고 팔만 캐묻는다. 모자란 재료가 무엇이고 누가 가졌는지는 말하지 않는다 */
function askArm(n: Npc, kid: string) {
  say(n, '“[임시] 언제 붙었지? 무는 건 밤인가, 낮인가. 손가락은 아직 네 뜻대로 굽나?”');
  const rest = () => {
    say(n, '“너와 그 팔은 한 배로 먹고산다. 배부름이 바닥나면 그것은 가장 가까운 것부터 먹는다. 너 말이다.”');
    say(n, '“그 힘을 독으로 누르는 약은 없다. 대신 그 안에 티끌만큼 남은 사람 마음을 키우는 약은 있다. 그러면 스스로 사람을 해치지 못한다.”');
    say(n, '“[임시] 재료가 하나 모자라. 그게 무엇인지는 아직 몰라도 된다. 구할 길이 보이면 내가 말하마.”');
    say(n, `“나는 성 안에 머문다. ${J(SCHOLAR_NAME, '을', '를')} 찾으면 된다.”`,
      () => log('[임시] 떠돌이 학자를 만났다. 오른팔에 쓸 약이 있지만 재료가 하나 모자란다고 한다.')); // 말을 다 들은 뒤에 남긴다
  };
  choose(`${J(n.name, '이', '가')} 대답을 기다린다. 오른팔의 ${J(kid, '이', '가')} 그 사람 쪽으로 머리를 들고 있다.`, [
    {
      label: '[임시] 아는 대로 대답한다',
      fn: () => {
        say(n, '“[임시] 손끝이 저리지는 않나? 어깨까지 올라온 적은? 다음에는 날짜까지 기억해 둬라.”');
        rest();
      },
    },
    {
      label: `[임시] ${J(kid, '은', '는')} 괜찮은 거냐고 묻는다`,
      fn: () => {
        say(n, '“[임시] 팔부터 보자. 여기를 누르면 네가 아픈가, 그쪽이 아픈가?”');
        rest();
      },
    },
  ], n);
}

/** 메인 [목표]의 다음 행동 한 줄: 프롤로그와, 계절 주문이 열리기 전의 본편 (ui/objective.ts). 해당 없으면 null */
export function scholarObjective(): string | null {
  if (!scholarOn() || (P.story !== 'ch6' && P.story !== 'main') || !P.arm) return null;
  const st = G.scholarStage ?? 0;
  if (!STORY.scholar && st > 0) return null; // 만난 뒤에는 할 수 있는 일이 없으므로 띄우지 않는다
  const fed = P.arm.cookies ?? 0;
  if (st >= 8 && (P.arm.stage ?? 1) >= 4) return `해가 바뀌면 ${SCHOLAR_HOUSE}에 가서 약 재료를 묻는다`;
  if (st === 7) return '떠돌이 학자가 너를 찾아온다';
  if (st >= 6 && (P.arm.stage ?? 1) < 4) return `과자를 계속 구워 먹인다 (${fed}/${RESPECT_COOKIES})`;
  if (st === 6) return '오른팔이 말을 하게 되었다. 떠돌이 학자가 찾아오기를 기다린다';
  if (st === 3 && P.arm.potion && !fed) return '오른팔이 처음 한 말 “가…자…”. 과자일까. 집이나 빵집 안에서 작물 둘로 과자를 구워 먹여 본다 ([먹을 것])';
  if (st === 4) return `오른팔이 내 이름을 불렀다. ${SCHOLAR_NAME}에게 알린다`;
  if (st === 5) {
    const left = SCHOLAR_EXPLAIN_AFTER - (dayOf() - G.scholarDay);
    return left > 0 ? '떠돌이 학자가 내일 오라고 했다. 그동안 과자를 먹인다' : '떠돌이 학자에게 간다. 약의 원리를 듣기로 했다';
  }
  if (st === 3 && !P.arm.potion && countItem(P.inv, MIND_POTION) > 0) return '사람 마음을 키우는 약을 오른팔에게 먹여라 ([먹을 것])';
  if (st === 2 && countItem(P.inv, FOREST_KING_CORE) > 0) return `숲의 왕의 핵을 ${SCHOLAR_HOUSE}으로 가져가라`;
  if (st === 2) return '숲의 왕의 핵을 떠돌이 학자에게 가져가라 (남서 구릉, 서쪽 길 위 작은 바위산)';
  if (st === 0 && scholarNightPassed()) return '낮에 성 밖에서 오른팔을 봐 줄 학자를 찾는다';
  return null;
}
