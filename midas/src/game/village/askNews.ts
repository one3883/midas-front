// "요즘 별일 없는지 묻는다": 물으면 답이 나온다.
//
// 평소 대화(units/dialogue.ts talkLine)는 확률로 소문을 꺼내서, 이웃이 안 보여 궁금해도 물을 길이 없었다.
// 여기서는 하루에 한 사람에게 한 번, 주인공이 모르는 일 하나를 반드시 듣는다. 차례는
//   ① 제 집 사정(굶주림·냉골·다친 식구) → ② 주인공이 아는 사람 가운데 지금 어렵거나 안 보이는 사람 → ③ 며칠 안의 마을 일.
// 아는 것만 말한다: 제 비밀이 있는 사람은 제 사정을 꺼내지 않고, 비밀에 얽힌 사람 일은 남도 꺼내지 않는다.
// 들은 일은 연대기에 '들은 일'로 남는다(notePlayerHeard). 난수를 쓰지 않는다.

import { G } from '../core/state';
import { hash01 } from '../core/random';
import { dayOf } from '../core/time';
import type { ChronicleEntry, Npc } from '../core/types';
import { B, parentsH } from '../map/map';
import { P } from '../player/player';
import { HARD_COLD, hardUp } from '../rules/hardship';
import { isDowned, isInjured } from '../units/body';
import { withdrawnToday } from '../units/coping';
import { chronicleById } from './chronicleStore';
import { findHouseChronicle, hungerCause } from './chronicle';
import { ownHardshipCause, type PleaNeed } from './plea';
import { gossipOf, notePlayerHeard, type RumorSelection } from './rumor';
import { privateParticipant } from './secrets';

/** 아는 사람의 일은 이만큼 지난 것까지 들려준다 */
const FRIEND_DAYS = 10;
/** 그 밖의 마을 일 */
const NEWS_DAYS = 3;
/** 주인공이 아는 사람으로 치는 인연 */
const KNOWN_BOND = 10;

const HUNGRY = ['솔직히 말하면 곳간이 비었어. 며칠째 멀건 국물로 버텨.', '집에 먹을 게 떨어졌어. 며칠 됐어.'] as const;
const COLD = ['보온석을 못 샀어. 밤이면 식구들이 한데 붙어서 자.', '돌 값이 모자라. 아침에 일어나면 물그릇이 얼어 있어.'] as const;
const NOTHING = ['별일 없어. 그게 제일 좋은 거지.', '조용해. 요즘 같은 때엔 그것도 고맙지.'] as const;

/** 주인공에게 청하는 말 (player/actions.ts openPlea) */
const ASK: Record<PleaNeed, readonly string[]> = {
  food: ['염치없지만, 남는 게 있으면 조금만 나눠 줄 수 있어?', '먹을 걸 조금만 보태 줘. 이 말 꺼내기까지 한참 걸었어.'],
  stone: ['하룻밤 돌 값만 빌려줄 수 있어?', '오늘 밤만 넘기게 해 줘. 돌 하나면 돼.'],
};

const pickLine = (lines: readonly string[], n: Npc, d: number) => lines[Math.floor(hash01(n.id, d, 1663) * lines.length)];

/** 오늘 이 사람에게 아직 묻지 않았나 */
export const canAskNews = (n: Npc, d = dayOf()): boolean => P.askedNews?.[n.id] !== d && !n.outsider && n.home !== P.home;

/** 제 집이 어려운 사람이 제 입으로 하는 말. 비밀을 가진 사람과 형편이 멀쩡한 사람은 undefined */
export function ownHardshipLine(n: Npc, d = dayOf()): RumorSelection | undefined {
  if (!hardUp(n.home) || n.home === P.home || n.home === parentsH || privateParticipant(n.id)) return undefined;
  const cold = !!n.home.noStone;
  const entry = (cold ? findHouseChronicle(B.indexOf(n.home), 'noStone') : hungerCause(n.home)) ?? chronicleById(ownHardshipCause(n));
  return { text: pickLine(cold ? COLD : HUNGRY, n, d), chronicle: entry };
}

/** 찾아온 이웃의 첫마디: 제 사정 한 줄과 청하는 말. 처음 듣는 사정이면 부르는 쪽이 들은 일로 남긴다 */
export function pleaLine(n: Npc, need: PleaNeed, d = dayOf()): RumorSelection {
  const h = n.home;
  if (need === 'food' && G.wholePressure[h.id]?.personId === n.id && !G.wholePressure[h.id].refused && !privateParticipant(n.id)) {
    return {
      text: '[임시] 끼니만 넘기면 돼요. 더는 온몸을 바꾸는 얘기를 꺼내지 않아도 되게요.',
      chronicle: findHouseChronicle(h.id, 'wholePressure'),
    };
  }
  const entry = (need === 'stone' ? findHouseChronicle(B.indexOf(h), 'noStone') : hungerCause(h)) ?? chronicleById(ownHardshipCause(n));
  const own = need === 'food' ? pickLine(HUNGRY, n, d) : (h.coldNights ?? 0) >= HARD_COLD ? pickLine(COLD, n, d) : '';
  return { text: [own, pickLine(ASK[need], n, d)].filter(Boolean).join(' '), chronicle: entry };
}

/** 늘 있던 자리에 없을 만한 사람: 다침·쓰러짐·갇힘·틀어박힘, 또는 집이 위태로움 */
const inTrouble = (m: Npc, d: number) =>
  isInjured(m, G.mins) || isDowned(m.body) || (m.jailedUntil ?? 0) > G.mins || withdrawnToday(m, d) || hardUp(m.home);

function unheard(n: Npc, e: ChronicleEntry): boolean {
  if (e.playerHeard || e.playerWitnessed || e.kind === 'scar') return false;
  if (e.who.includes(n.id) || e.houses.includes(B.indexOf(n.home))) return false; // 제 집 일을 남의 소문처럼 하지 않는다
  return !e.who.some(privateParticipant);
}

/** 이 사람이 지금 들려줄 이야기. 상태를 바꾸지 않는다 */
export function newsFrom(n: Npc, d = dayOf()): RumorSelection {
  const own = ownHardshipLine(n, d);
  if (own) return own;
  const friends = G.npcs.filter((m) => m !== n && m.home !== n.home && m.home !== P.home && (m.bond ?? 0) >= KNOWN_BOND && inTrouble(m, d))
    .sort((a, b) => (b.bond ?? 0) - (a.bond ?? 0) || a.id - b.id);
  const recent: ChronicleEntry[] = [];
  for (let i = G.chronicle.length - 1; i >= 0 && d - G.chronicle[i].day <= FRIEND_DAYS; i--) if (unheard(n, G.chronicle[i])) recent.push(G.chronicle[i]);
  for (const m of friends) {
    const home = B.indexOf(m.home);
    const about = recent.find((e) => e.who.includes(m.id)) ?? recent.find((e) => e.houses.includes(home));
    if (about) return gossipOf(about, d, n);
  }
  const news = recent.find((e) => d - e.day <= NEWS_DAYS);
  return news ? gossipOf(news, d, n) : { text: pickLine(NOTHING, n, d) };
}

/** 주인공이 물었다. 들은 말을 돌려주고 기록에 남긴다 */
export function askNews(n: Npc): string {
  const d = dayOf();
  const told = newsFrom(n, d);
  (P.askedNews ??= {})[n.id] = d;
  notePlayerHeard(told, n);
  return told.text;
}
