// 여관 의뢰 게시판 토벌대 네 사람 (사람과 하루 일과. 토벌의 고르기·결과·품삯은 questTrip.ts, docs/quest-board-party.md).
//
// - 네 사람은 고정 인물이다: 주인공의 동료 부르기, 연애·결혼·이사, 가게 이어받기에서 빠진다.
// - 이름은 PARTY_NAMES 한 곳에만 둔다. 여기만 고치면 게임 전체에서 바뀐다.
// - 아침 7시~8시 반 여관 게시판 앞 모임(집이 먼 사람이 먼저 나선다) → 남서 토벌(쉬는 날은 마을에서 제 할 일) → 저녁 18~21시 여관 → 밤 제 집(물·꾀는 숙소 → 골목 서쪽 집).
// - 대사 문장은 questPartyLines.ts에 있다. 고르기는 hash01만 써서 세계 난수를 건드리지 않는다.

import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { Building, Npc, PartyTrip, Plan, Pos, QuestPartyRole } from '../core/types';
import { houses, innH } from '../map/map';
import { POSTS } from '../map/southwestPosts';
import { QUEST_SIGN } from '../rules/wayfinding';
import { VILLAGE_CORE_PRICE } from '../rules/trade';
import { bondLabel } from '../units/relations';
import { fieldTripOf } from './fieldTrips';
import { isSpent } from './questCarry';
import { coreCourier } from './questCoreDelivery';
import { AFTER_SHOT, CARRYING, CORE_HELD, CORE_STOCKED, DAILY, EMPTY, HOME, INN, LOST, MORNING, NO_SHOT, OUT, placeLines, REST, RIM_BACK, RIM_OUT, SPENT, TODAY, WAS, WET, WON, type WetWeather } from './questPartyLines';
import { TALE_AFTER, TALE_BLAST, TALE_FADE, TALE_HEAL, TALE_OLD } from './questPartyLines';

/** 토벌대 네 사람의 역할 순서 */
export const PARTY_ROLES: readonly QuestPartyRole[] = ['blast', 'tank', 'water', 'wit'];

/** 토벌대 네 사람의 이름. 마을 사람 이름 목록(units/people.ts)에는 같은 이름을 두지 않는다 */
export const PARTY_NAMES: Record<QuestPartyRole, string> = {
  blast: '메이브',
  tank: '다프네',
  water: '아리아',
  wit: '카스퍼',
};

/** 물과 꾀가 품삯을 모아 들어가 살 집 이름 (처음부터 영주 소유 빈집 목록에서 뺀다) */
export const PARTY_HOME_NAME = '골목 서쪽 집';

/** 물과 꾀가 정거장 숙소에 함께 묵는 고정 식구 번호 */
export const PARTY_LODGE_GROUP = -41201;

/** 물과 꾀가 숙소에 묵을 때 처음 들고 있는 돈 (한 사람당, 닢). 거의 빈손으로 와서, 이긴 의뢰의 품삯을 모아 보통 엿새쯤에 집값(24닢)을 치른다 */
export const PARTY_START_PURSE = 1;

/** 물과 꾀가 토벌을 쉬는 날 품일로 버는 돈 (닢). 일반 이주민(2닢)은 방값(3닢)도 못 벌어 집을 살 수 없으므로 더 준다 */
export const PARTY_LODGER_WAGE = 4;

/** 토벌대 네 사람인가 */
export const isPartyMember = (n: { partyRole?: QuestPartyRole } | null | undefined): boolean => !!n?.partyRole;

/** 물과 꾀가 들어가 살 집 (골목 서쪽 집) */
export const partyHouse = (): Building | null => houses.find((h) => h.name === PARTY_HOME_NAME) ?? null;

/** 중앙 여관 1층 의뢰 게시판 앞 모임 자리 넷 (벽 바로 아래 줄) */
export function questBoardSpots(): Pos[] {
  const bx = QUEST_SIGN.x, by = QUEST_SIGN.y;
  return [
    [bx - 1, by + 1],
    [bx, by + 1],
    [bx + 1, by + 1],
    [bx, by + 2],
  ];
}

/** 이 사람이 게시판 앞에서 서는 칸. 사람마다 하나씩이라 겹쳐 서지 않는다 */
export const boardSpotOf = (n: Npc): Pos[] => {
  const spots = questBoardSpots();
  return n.partyRole ? [spots[PARTY_ROLES.indexOf(n.partyRole)]] : spots;
};

/** 토벌을 나서는 때와 여관에 돌아오는 때 (그날 몇 분째) */
export const TRIP_START = 8 * 60 + 30, TRIP_HOME = 18 * 60;
/** 폭발이 쏘기 전에 몸이 빛나는 시간(분). 이때 나머지 셋은 물러난다 */
export const BLAST_GATHER = 20;
/** 오늘 나간 토벌. 쉬는 날이면 null */
export const tripToday = (): PartyTrip | null => (G.partyTrip?.day === dayOf() ? G.partyTrip : null);
/** 지금 의뢰를 나가 있는 사람인가 (나서서 돌아올 때까지). 철의 기사 일행, 주민 파티, 라그나도 같다 (knightSchool.ts bondPlanFor) */
export const onTrip = (n: Npc): boolean => (!!n.partyRole && !!n.key?.startsWith('quest') && n.key !== 'questBoard' && !!tripToday())
  || (!!n.key?.startsWith('bond') && !!fieldTripOf(n));
/** 토벌 자리에서 서는 칸 */
export const tripSpotOf = (n: Npc): Pos[] => {
  const s = tripToday()?.spots, k = n.partyRole ? PARTY_ROLES.indexOf(n.partyRole) : -1;
  return s?.[k] ? [s[k]] : boardSpotOf(n);
};

/** 모임이 끝나는 시각. 늦게 닿은 사람과도 잠깐은 함께 있게 7시에서 한 시간 반을 둔다 */
const MEET_END = TRIP_START / 60;
/** 모임에 나서는 시각. 7시에는 게시판 앞에 있도록 집이 먼 만큼 일찍 나선다 (저택에서 한 시간 반, 회관에서 한 시간 남짓) */
const meetFrom = (n: Npc) => (n.partyRole === 'blast' ? 5.25 : n.partyRole === 'tank' ? 5.5 : 6);

/**
 * 토벌대 네 사람의 하루 일과.
 * 7시~8시 반 여관 게시판 앞 모임 → 남서 토벌 (쉬는 날은 마을에서 제 할 일) → 18~21시 여관 저녁 → 21~6시 제 집 잠.
 */
export function partyPlanFor(n: Npc, h: number): Plan | null {
  const role = n.partyRole;
  if (!role) return null;

  // 밤: 제 집(물·꾀가 숙소 체류 중이면 숙소)에서 잔다
  if (h >= 21 || h < meetFrom(n)) {
    return n.lodger
      ? { key: 'sleep', label: '정거장 숙소 객실에서 잔다', zone: 'lodge' }
      : { key: 'sleep', label: '집에서 잔다', zone: 'bed' };
  }

  // 아침: 여관 의뢰 게시판 앞에 모인다
  if (h < MEET_END) {
    return { key: 'questBoard', label: h < 7 ? '여관 의뢰 게시판 앞으로 모이러 간다' : '여관 의뢰 게시판 앞에 모여 이야기를 나눈다', zone: 'questBoard' };
  }

  const trip = tripToday();
  if ((!trip || trip.result) && coreCourier() === n) {
    return { key: 'deliverCore', label: '잡화점에 맡길 것이 있어 들른다', zone: 'shop' };
  }

  // 저녁 18~21시: 여관에서 함께 먹는다 (innH가 없으면 집)
  if (h >= 18 && h < 21 && innH) {
    return { key: 'tavern', label: '중앙 여관에서 동료들과 저녁을 먹는다', zone: 'inn', wander: 1 };
  }

  // 낮: 토벌을 나간다
  if (trip) {
    const t = h * 60;
    if (t < trip.arrive) return { key: 'questOut', label: trip.rim ? '크레이터를 보러 남서쪽으로 걸어간다' : '의뢰를 들고 남서쪽으로 걸어간다', zone: 'questField' };
    if (t < trip.back) return { key: 'questFight', label: trip.rim ? '크레이터 턱에서 구덩이를 내려다본다' : '의뢰받은 자리에서 싸우고 있다', zone: 'questField' };
    return { key: 'questBack', label: '토벌을 마치고 여관으로 돌아간다', zone: 'questBoard' };
  }

  // 쉬는 날 낮: 각자 있는 일과와 자리에서 고른다
  switch (role) {
    case 'blast':
      if (h < 12) return { key: 'study', label: '마법사 저택 서재에서 빛가루 기록을 들여다본다', zone: 'home' };
      if (h >= 12 && h < 14) return { key: 'noon', label: '저택에서 점심을 먹으며 쉰다', zone: 'home' };
      return { key: 'eve', label: '광장과 장터를 기웃거리며 검은 고양이와 걷는다', zone: 'square', wander: 1 };
    case 'tank':
      if (h < 12) return { key: 'patrol', label: '초소와 성벽 둘레를 돌며 몸을 단련한다', zone: 'guard', wander: 1 };
      if (h >= 12 && h < 14) return { key: 'noon', label: '마을 회관에서 점심을 먹으며 쉰다', zone: 'home' };
      return { key: 'lord2', label: '마을 큰길을 돌며 기사 견습 훈련을 한다', zone: 'townPatrol', wander: 1 };
    case 'water':
      if (n.lodger) return { key: 'lodgerWork', label: '방값과 집값을 벌려고 장터와 밭가에서 품일을 한다', zone: h % 2 < 1 ? 'market' : 'field', wander: 1 };
      if (h >= 12 && h < 14) return { key: 'rest', label: '집에서 빈둥거리며 쉬고 있다', zone: 'home' };
      return { key: 'eve', label: '광장에서 사람들에게 말을 걸며 떠든다', zone: 'square', wander: 1 };
    case 'wit':
      if (n.lodger) return { key: 'lodgerWork', label: '집값을 모으려고 투덜대며 품일을 찾아다닌다', zone: h % 2 < 1 ? 'field' : 'market', wander: 1 };
      if (h >= 12 && h < 14) return { key: 'rest', label: '집에서 주머니 사정을 셈하며 쉰다', zone: 'home' };
      return { key: 'eve', label: '장터 시세와 사람 눈치를 살피며 거닌다', zone: 'market', wander: 1 };
  }
}

const questName = (id: string) => POSTS.find((p) => p.id === id)?.name ?? '숲의 왕';

/** 대사의 빈칸을 채운다. {이름|이|가}처럼 적힌 것은 조사까지 맞춘다 */
function fill(line: string, trip: PartyTrip | null, taleWords?: { place: string; when: string; foe: string }): string {
  const words: Record<string, string> = {
    ...PARTY_NAMES, price: `${VILLAGE_CORE_PRICE}`,
    place: trip ? questName(trip.id) : '', was: trip?.was ? questName(trip.was.id) : '',
    ...taleWords,
  };
  return line.replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, key: string, a?: string, b?: string) => J(words[key], a ?? '', b ?? ''));
}

/** 오늘 토벌 이야기. 나가기 전과 쉬는 날에는 없다 */
function tripLines(role: QuestPartyRole, trip: PartyTrip, roll: (salt: number) => number): readonly string[] {
  if (trip.rim) return (trip.result ? RIM_BACK : RIM_OUT)[role];
  if (trip.result === 'empty') return EMPTY[role];
  if (trip.result) {
    const won = trip.result === 'won';
    return [...(won ? WON : LOST)[role], ...((trip.fired ? AFTER_SHOT : NO_SHOT)[won ? 'won' : 'lost'][role] ?? [])];
  }
  // 가는 길에는 오늘 의뢰와 어제 일, 그 자리의 적 이야기가 고루 나오게 세 갈래에서 하나씩 고른다
  const pick = (list: readonly string[], salt: number) => list[Math.floor(roll(salt) * list.length)];
  const today = `${pick(TODAY[role], 53)} ${pick(WAS[role][trip.was?.result ?? 'off'], 71)}`;
  return [pick(OUT[role], 89), today, pick(placeLines(trip.id, role), 107)];
}

const isWet = (w: string | undefined): w is WetWeather => w === '비' || w === '눈' || w === '폭풍';
const TALE_SHARE = 0.5;

function taleLine(n: Npc, role: QuestPartyRole, roll: (salt: number) => number): string | null {
  const tale = G.partyTale;
  const bond = bondLabel(n.bond);
  if (!tale || (bond !== '친한 사이' && bond !== '가까운 사람')) return null;
  const king = tale.id === 'forestKing';
  if (king) {
    // 토벌대가 직접 쓰러뜨린 날은 승리로 기억한다. 패배 뒤 누군가 왕을 잡았다면 그 이야기는 끝났다.
    if (G.forestKingDeadDay > tale.day || (!tale.won && (!G.foes.some((f) => f.forestKing) || G.forestKingDeadDay === tale.day))) return null;
  } else if ((G.swPosts?.won[tale.id] ?? -Infinity) >= tale.day) return null;

  const age = dayOf() - tale.day;
  const when = age === 0 ? '오늘' : age === 1 ? '어제' : '며칠 전';
  const place = questName(tale.id);
  const pick = (lines: readonly string[], salt: number) => lines[Math.floor(roll(salt) * lines.length)];
  if (tale.won) return fill(pick(TALE_AFTER.won[role], 127), null, { place, when, foe: '' });

  const foe = tale.foes.filter((f) => f.after > 0)
    .sort((a, b) => Number(b.slowHeal) - Number(a.slowHeal) || a.after - b.after || a.slot - b.slot)[0];
  if (!foe) return null;
  const after = foe.after >= foe.from ? 'steady' : foe.after <= 0.4 ? 'weary' : 'hurt';
  const blast = foe.hit ? (foe.slowHeal ? 'hit' : 'glance') : foe.slowHeal ? 'old' : tale.fired ? 'miss' : 'unfired';
  const lines = [pick(TALE_AFTER[after][role], 127), pick(TALE_BLAST[blast][role], 149)];
  if (foe.slowHeal && (king || (G.partyTrip?.id === tale.id && G.partyTrip.day === tale.day)) && roll(167) < TALE_SHARE) {
    lines.push(pick(TALE_HEAL[role], 181));
  }
  if (!foe.slowHeal && !foe.hit && after !== 'steady' && roll(167) < TALE_SHARE) lines.push(pick(TALE_FADE[role], 181));
  if (age > 2) lines.push(TALE_OLD[role]);
  return fill(lines.join(' '), null, { when, place, foe: foe.name });
}

/** 이미 들은 문장이 하나라도 들어 있나. 여러 문장을 이어 붙인 말이 반쪽만 바뀌어 되풀이되는 것을 막는다 */
export const heardBefore = (line: string, said: readonly string[]) => line.split(/(?<=[.!?…]) /).some((s) => said.some((x) => x.includes(s)));

/**
 * 토벌대 네 사람에게 말을 걸었을 때의 대사 (세계 난수 미사용. 문장은 questPartyLines.ts).
 * 지금 겪는 일을 먼저 꺼낼 때가 많고, 나머지는 평소 하는 말이다. 어느 하나가 다른 말을 모두 막지 않는다.
 * said는 오늘 이 사람에게서 이미 들은 말이다. 거기 나온 문장이 하나라도 든 말은 빼고 고른다.
 */
export function partyTalkLine(n: Npc, said: readonly string[] = []): string | null {
  const role = n.partyRole;
  if (!role) return null;
  const h = hourOf(), trip = tripToday();
  // 몇 번째 말인지도 섞어, 같은 시각에 다시 말을 걸면 다른 갈래와 다른 문장이 나온다. 첫말은 0이라 예전 그대로다
  const roll = (salt: number) => hash01(n.id, dayOf(), h + salt + said.length * 1000);
  const tale = taleLine(n, role, roll);
  // 기존 대사 후보의 해시를 유지하고 마지막 싸움에만 새 소금값을 쓴다.
  const now: [on: boolean, share: number, salt: number, lines: readonly string[]][] = [
    [isSpent(n), 0.6, 31, SPENT],
    [n.rescueId !== undefined && G.npcs.some((m) => m.id === n.rescueId && isSpent(m)), 0.6, 32, CARRYING[role] ?? []],
    [!!tale, TALE_SHARE, 40, tale ? [tale] : []],
    [!!G.partyCore?.held, 0.4, 33, CORE_HELD[role]],
    [!!G.partyCore?.stocked, 0.2, 34, CORE_STOCKED[role]],
    [!!trip, 0.6, 35, trip ? tripLines(role, trip, roll) : []],
    [h >= 6 && h < MEET_END, 0.5, 36, MORNING[role]],
    [h >= 18 && h < 21, 0.4, 37, INN[role]],
    [isWet(G.weather), 0.2, 38, isWet(G.weather) ? WET[G.weather][role] : []],
    [!trip && h >= MEET_END && h < 18, 0.3, 39, REST[role]],
  ];
  const fresh = (list: readonly string[]) => (said.length ? list.map((l) => fill(l, trip)).filter((l) => !heardBefore(l, said)) : list);
  const daily = [...DAILY[role], ...(HOME[role]?.[n.lodger ? 'lodger' : 'housed'] ?? [])];
  let lines: readonly string[] = [];
  for (const [on, share, salt, list] of now) if (!lines.length && on && roll(salt) < share) lines = fresh(list);
  if (!lines.length) lines = fresh(daily);
  if (!lines.length) lines = daily; // 하루에 모든 말을 다 들었다
  return fill(lines[Math.floor(roll(17) * lines.length)], trip);
}
