// NPC가 먼저 알아보고 챙겨 준다 (설계: docs/npc-ai.md "NPC가 먼저 챙겨 주기").
// 주인공이 3칸 안을 지나가면, 주인공을 아는 사람(인연 10 이상)이 하루 한 번 먼저 말을 건다.
// 먼저 꺼낼 순서: ① 며칠 전 도움받은 기억(callbacks.ts) ② 지친 주인공에게 먹을 것 쥐여 주기 ③ 상황 한마디 ④ 마을에 난 일(recent.ts).
// 화면 위에 스치는 글(ui/log.ts speak)로 나온다. 창을 띄우지 않으므로 걷는 흐름을 끊지 않는다.
// 대사: data/dialogue/remarks.json, care.json

import careData from '../../../data/dialogue/care.json';
import remarkData from '../../../data/dialogue/remarks.json';
import { fill, J } from '../core/korean';
import { rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { Npc } from '../core/types';
import { CROPS } from '../map/crops';
import { bidA, EXIT_W, I, parentsH } from '../map/map';
import { cheb } from '../map/path';
import { P, pMonster } from '../player/player';
import { dialogOpen } from '../ui/choice';
import { log, speak } from '../ui/log';
import { lostParts } from '../units/body';
import { bondLabel } from '../units/relations';
import { plan } from '../units/schedule';
import { CARE_RANGE } from '../units/speech';
import { ownHardshipLine } from './askNews';
import { callbackDue, takeCallbackLine } from './callbacks';
import { villageLifeStarted } from './confidants';
import { itemName, toneOf, type Tone } from './gifts';
import { passBy } from './partyTalk';
import { villageLine } from './recent';
import { pleaToPlayer } from './plea';
import { pleaScene } from './scenes';
import { morningGossipFor, notePlayerHeard, type RumorSelection } from './rumor';
import { receive } from '../player/pickup';
import { hasRoom, heldItemId } from '../player/inventory';
import { sleepRunning } from '../player/sleepRun';

/** 아침 한마디를 꺼내는 시각 [시작, 끝) */
export const MORNING_GOSSIP_HOURS = [5, 10] as const;

type Situation = 'hurt' | 'playerHungry' | 'tired' | 'toWasteland' | 'carryingCrop' | 'rainSnow' | 'lateNight' | 'morning';
type Stage = '아는 사이' | '친한 사이' | '가까운 사람';
const REMARKS = remarkData as unknown as Record<Situation, Record<Stage, string[]>>;
const CARE = careData as unknown as { giveFood: Record<Tone, string[]>; nothingToGive: string[] };

/** 말풍선이 떠 있는 시간 (게임 분) */
export const SPEECH_MINS = 60;
/** 마을 전체에서 누가 먼저 말을 건 뒤 다음 사람까지 쉬는 시간 (게임 분). 줄줄이 말을 걸면 귀찮다 */
const REMARK_GAP = 20;
/** 마을 전체에서 하루에 먹을 것을 쥐여 주는 횟수 */
export const CARE_GIVES_PER_DAY = 2;
/** 먹을 것을 쥐여 줄 만큼 친한 사이 */
const GIVE_BOND = 30;
/** 먼저 말을 걸 만큼 아는 사이 */
const REMARK_BOND = 10;

const BUSY_KEYS = new Set(['sleep', 'transform', 'jail', 'withdraw', 'hurt', 'flee', 'flee2', 'fight', 'alarm', 'corpse']);

/** 이 사람이 지금 주인공에게 먼저 말을 걸 수 있나 (거리·같은 방·한가함·하루 한 번) */
function canApproach(n: Npc, d: number): boolean {
  if (n.home === parentsH) return false; // 부모님 집 부모는 먼저 말을 걸지 않는다. 주인공이 걸면 대답만 한다
  if ((n.bond ?? 0) < REMARK_BOND || !n.met || n.remarkDay === d) return false;
  if (n.fugitive || n.outsider || n.glow || BUSY_KEYS.has(n.key ?? '')) return false;
  if (cheb(n, P) > CARE_RANGE || bidA[I(n.x, n.y)] !== bidA[I(P.x, P.y)]) return false;
  return !plan(n, hourOf()).duty; // 경비·사냥처럼 지키는 일 중에는 자리를 뜨지 않는다
}

const handId = () => heldItemId(P);
const outdoors = () => bidA[I(P.x, P.y)] < 0;
const lowStamina = (ratio: number) => P.stamina <= P.maxStamina * ratio;

/** 지금 주인공을 보고 떠올릴 상황 (위에서부터 먼저 본다) */
export function situationOf(n: Npc): Situation | null {
  const h = hourOf();
  if (lostParts(P.body).length || Object.values(P.body).some((p) => typeof p === 'object' && p && 'hp' in p && p.hp < p.max)) return 'hurt';
  if ((P.home.hunger >= 1 || P.full < 30) && n.home !== P.home && n.tr['인정'] >= 60) return 'playerHungry';
  if (lowStamina(0.3)) return 'tired';
  if (handId() === 'bow' && P.x <= EXIT_W[0] + 15) return 'toWasteland';
  const held = handId();
  if (held && CROPS[held]) return 'carryingCrop';
  if (outdoors() && (G.weather === '비' || G.weather === '폭풍' || G.weather === '눈')) return 'rainSnow';
  if (outdoors() && (h >= 22 || h < 4)) return 'lateNight';
  if (h >= 5 && h < 8) return 'morning';
  return null;
}

function stageOf(n: Npc): Stage {
  const l = bondLabel(n.bond);
  return l === '가까운 사람' || l === '친한 사이' ? l : '아는 사이';
}

/** 그 사람 집에 남은 빵·따뜻한 식사 (집이 가난하면 없다) */
const spareFood = (n: Npc) => (['stew', 'bread'] as const).find((id) => (n.home?.goods?.[id] ?? 0) > 0);

/** 지친 주인공에게 제 집 먹을 것을 쥐여 준다. 줄 것이 없으면 인정 많은 사람만 미안해한다 */
function careLine(n: Npc, d: number): string | null {
  if ((n.bond ?? 0) < GIVE_BOND || !lowStamina(0.2) || n.home === P.home) return null;
  if (G.careDay !== d) {
    G.careDay = d;
    G.careGives = 0;
  }
  const food = spareFood(n);
  if (food && G.careGives < CARE_GIVES_PER_DAY) {
    if (!hasRoom(P.inv, food)) {
      // 가방이 차서 받지 못한다. 내미는 말은 주었을 때와 똑같이 하고(rpick 호출 수가 같다: 결정성), 그 집 먹을 것만 그대로 둔다
      G.careGives++;
      log(`${J(n.name, '이', '가')} ${itemName(food)} 하나를 내민다. 가방이 가득 차서 받지 못했다.`);
      return fill(rpick(CARE.giveFood[toneOf(n)]), { item: itemName(food), player: P.name });
    }
    const goods = n.home.goods!;
    goods[food] -= 1;
    if (goods[food] <= 0) delete goods[food];
    receive(food);
    G.careGives++;
    log(`${J(n.name, '이', '가')} 다가와 ${itemName(food)} 하나를 손에 쥐여 준다.`);
    return fill(rpick(CARE.giveFood[toneOf(n)]), { item: itemName(food), player: P.name });
  }
  if (!food && n.tr['인정'] >= 60) return fill(rpick(CARE.nothingToGive), { player: P.name });
  return null;
}

/**
 * 매 몇 틱 world.ts가 부른다. 조건이 맞는 사람 하나만 말을 건다.
 * 마을 생활이 시작된 뒤에만, 대화창이 열려 있지 않을 때만.
 */
export function stepNpcCare() {
  // 숨어 지내는 6장에서도 아는 사람은 말을 건다
  if ((!villageLifeStarted() && P.story !== 'ch6') || P.gone || pMonster() || dialogOpen() || P.carryCorpse !== undefined) return;
  const d = dayOf();
  // 청하러 온 이웃과 마주치면 그 자리에서 답을 고른다. 이것만은 창을 띄운다: 주인공을 찾아온 사람이다
  const asker = sleepRunning() ? undefined : G.npcs.find((n) => pleaToPlayer(n, d) && !BUSY_KEYS.has(n.key ?? '') && !n.glow
    && cheb(n, P) <= CARE_RANGE && bidA[I(n.x, n.y)] === bidA[I(P.x, P.y)]);
  if (asker && pleaScene.open) {
    G.lastRemarkMins = G.mins;
    asker.remarkDay = d;
    pleaScene.open(asker);
    return;
  }
  if (G.mins - G.lastRemarkMins < REMARK_GAP) return;
  const near = G.npcs.filter((n) => canApproach(n, d)).sort((a, b) => (b.bond ?? 0) - (a.bond ?? 0) || a.id - b.id);
  const morning = hourOf() >= MORNING_GOSSIP_HOURS[0] && hourOf() < MORNING_GOSSIP_HOURS[1];
  for (const n of near) {
    let line: string | null = null;
    let gossip: RumorSelection | null = null;
    if (callbackDue(n)) line = takeCallbackLine(n);
    // 제 집이 위태로운 이웃은 제 사정부터 꺼낸다. 말을 걸면 도울 수 있다 (player/actions.ts openHouseholdHelp)
    const plea = line ? undefined : ownHardshipLine(n, d);
    if (plea) line = plea.text;
    // 아침 한마디: 마을 전체에서 하루 한 번, 어제 난 큰일 가운데 주인공이 못 들은 것 (village/rumor.ts)
    if (!line && morning && G.morningGossipDay !== d) {
      gossip = morningGossipFor(n, d);
      if (gossip) line = gossip.text;
    }
    line ??= careLine(n, d);
    if (!line) {
      const s = situationOf(n);
      if (s) line = fill(rpick(REMARKS[s][stageOf(n)]), { item: itemName(handId() ?? '') });
    }
    line ??= villageLine(n); // 떠올릴 상황이 없으면 마을에 난 일 이야기 (village/recent.ts)
    if (!line) continue;
    n.remarkDay = d;
    const noted = !!gossip || (!!plea?.chronicle && !plea.chronicle.playerHeard);
    n.speech = { kind: 'remark', text: line, until: G.mins + SPEECH_MINS };
    G.lastRemarkMins = G.mins;
    if (gossip) {
      G.morningGossipDay = d;
      notePlayerHeard(gossip, n); // 기록창에는 "소문 · ○○에게서"로 한 번만 남는다
    } else if (plea?.chronicle && !plea.chronicle.playerHeard) notePlayerHeard(plea, n); // 처음 듣는 사정이면 들은 일로 남긴다
    speak(n.name, line, 0, !noted); // 화면 위에 스친다. 소문으로 남은 말은 기록에 두 번 적지 않는다
    return;
  }
  // 아무도 할 말이 없으면 스쳐 가는 한마디. 하루 한 번의 말(remarkDay)을 쓰지 않아, 나중에 할 중요한 말을 막지 않는다
  const passer = near.find((n) => !n.follow);
  if (passer) passBy(passer, stageOf(passer));
}
