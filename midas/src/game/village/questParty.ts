// 여관 의뢰 게시판 토벌대 네 사람 (사람과 하루 일과. 토벌의 고르기·결과·품삯은 questTrip.ts, docs/quest-board-party.md).
//
// - 네 사람은 고정 인물이다: 주인공의 동료 부르기, 연애·결혼·이사, 가게 이어받기에서 빠진다.
// - 이름은 PARTY_NAMES 한 곳에만 둔다. 여기만 고치면 게임 전체에서 바뀐다.
// - 아침 7시~8시 반 여관 게시판 앞 모임(집이 먼 사람이 먼저 나선다) → 남서 토벌(쉬는 날은 마을에서 제 할 일) → 저녁 18~21시 여관 → 밤 제 집(물·꾀는 숙소 → 골목 서쪽 집).
// - 대사는 모두 [임시] 자리표시이며 docs/text-todo.md에 올린다. 고르기는 hash01만 써서 세계 난수를 건드리지 않는다.

import { hash01 } from '../core/random';
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { Building, Npc, PartyTrip, Plan, Pos, QuestPartyRole } from '../core/types';
import { houses, innH } from '../map/map';
import { POSTS } from '../map/southwestPosts';
import { QUEST_SIGN } from '../rules/wayfinding';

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
/** 지금 토벌을 나가 있는 사람인가 (나서서 여관에 돌아올 때까지) */
export const onTrip = (n: Npc): boolean => !!n.partyRole && !!n.key?.startsWith('quest') && n.key !== 'questBoard' && !!tripToday();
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

  // 저녁 18~21시: 여관에서 함께 먹는다 (innH가 없으면 집)
  if (h >= 18 && h < 21 && innH) {
    return { key: 'tavern', label: '중앙 여관에서 동료들과 저녁을 먹는다', zone: 'inn', wander: 1 };
  }

  // 낮: 토벌을 나간다
  const trip = tripToday();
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

/** 네 사람마다 말버릇에 맞춘 [임시] 대사 (docs/text-todo.md). 원작 대사를 옮기지 않고 우리 상황에 맞춘다 */
const PARTY_LINES: Record<QuestPartyRole, readonly string[]> = {
  blast: [
    '하루에 단 한 발뿐이라서 더 값진 법이야. 부모님은 날마다 말리지만, 이 쾌감을 모르셔서 그래.',
    '검은 털 뭉치가 자꾸 발치에 걸려. 그럴듯한 이름을 붙여 주고 싶은데 아직 못 정했어.',
    '아침마다 게시판 앞에서 셋을 기다리는 시간이 제일 신나. 오늘은 어디를 날려 버릴까.',
    '연방은 하루 한 발뿐이라고 나를 안 뽑았지. 진짜 위력을 볼 줄 모르는 거야.',
  ],
  tank: [
    '영주의 딸이라고 봐주는 건 사양한다. 기사 자리는 내 몸으로 버텨 얻어낼 뿐이다.',
    '쇠로 굳히면 칼이 자꾸 빗나가지만, 앞에 서서 받아내는 일만큼은 누구에게도 지지 않는다.',
    '저 셋과 다니면 늘 소란스럽다. 그래도 등 뒤를 맡기기엔 나쁘지 않은 동료들이지.',
    '성 밖은 거칠고 험하다더군. 이 몸이 먼저 반응할 만한 강적이 기다리고 있으면 좋겠는데.',
  ],
  water: [
    '내가 원래 있던 곳에선 다들 떠받들었다고! 여신인데 왜 이 마을에선 아무도 안 믿어 주는 거야.',
    '심판관이 내 물을 그냥 물이라고 적었어. 상처가 아물어도 아무도 제대로 안 봐준다니까, 너무해.',
    '저녁엔 여관에서 꼭 따뜻한 걸 먹어야지. 돈? …저 녀석이 어떻게든 구해 오겠지.',
  ],
  wit: [
    '심판관이 보잘것없다고 적든 말든 상관없어. 기력 조금만 잘 굴려도 입에 풀칠은 한다.',
    '아침마다 여관 게시판 앞에 모이기로 했지. 이 넷 중에 제정신인 사람이 나뿐인 것 같아.',
  ],
};

/** 물과 꾀가 숙소에 묵는 동안에만 하는 말, 집을 산 뒤에만 하는 말 */
const HOME_LINES: Partial<Record<QuestPartyRole, { lodger: readonly string[]; housed: readonly string[] }>> = {
  water: {
    lodger: ['낯선 땅에 떨어져서 막일까지 하다니, 전부 저 녀석 소원 때문이야. 억울해서 눈물이 다 나.'],
    housed: ['드디어 내 침대야! 막일하던 설움이 이걸로 다 씻긴 기분이야. …청소는 저 녀석 몫이지만.'],
  },
  wit: {
    lodger: [
      '딴 세상에 떨어지자마자 방값 걱정에 막일이라니. 이럴 줄 알았으면 소원을 다시 고를 걸.',
      '옆에서 여신이라고 우기는 애가 사고 치기 전에 돈부터 모아야 해. 골목 쪽 빈집이 싸다더군.',
    ],
    housed: [
      '방값 걱정이 끝나니 이번엔 살림 걱정이군. 집만 생기면 편할 줄 알았는데.',
      '집을 사자마자 저 녀석이 제일 좋은 방부터 차지했어. 돈은 같이 벌었는데 말이지.',
    ],
  },
};

/** 토벌 나간 날의 말: 가는 길과 싸우는 자리 / 이긴 뒤 / 진 뒤 */
const TRIP_LINES: Record<QuestPartyRole, Record<'out' | 'won' | 'lost', string>> = {
  blast: {
    out: '오늘 의뢰 자리까지는 한참 걸어야 해. 터뜨리기도 전에 다리가 먼저 풀리겠어.',
    won: '봤지? 오늘은 우리가 이겼어. 내 한 방이 있었으니 당연한 결과지만.',
    lost: '오늘은 물러났어. 진 게 아니라 내일로 미뤄 둔 거야.',
  },
  tank: {
    out: '맨 앞은 내가 선다. 너는 뒤에서 발밑만 조심하도록 해라.',
    won: '끝까지 버텨 냈더니 상대가 먼저 무너지더군. 보람찬 하루였다.',
    lost: '온몸으로 받아냈는데도 밀렸다. 분하다. …조금은 짜릿했고.',
  },
  water: {
    out: '왜 의뢰는 늘 이렇게 먼 데 있는 거야? 여신을 이렇게 걷게 하다니, 발 아파.',
    won: '이겼어! 오늘 저녁 메뉴는 내가 고를 거야. 돈은 저 녀석 주머니에 있어.',
    lost: '졌어… 품삯도 못 받는대. 이건 다 저 녀석 작전이 엉망인 탓이야.',
  },
  wit: {
    out: '넷이 가는데 멀쩡히 싸우는 건 몇 안 돼. 말 걸 거면 짧게 해.',
    won: '이겼어. 믿기지 않겠지만 나도 얼떨떨해. 일단 품삯부터 챙겨야지.',
    lost: '하루 종일 굴러 놓고 빈손이야. 차라리 마을에서 품일을 하는 게 나았겠다.',
  },
};
const EMPTY_LINE = '가 봤더니 누가 벌써 치워 놨더라. 하루 종일 헛걸음만 했어.';

/** 크레이터에 가는 날 */
const RIM_LINES = {
  out: '오늘은 의뢰 대신 크레이터 턱에 올라 한 방만 쏘고 올 거야.',
  back: '구덩이 아래로 한 방 넣고 왔어. 그 밑에 있는 건 아직 끄떡없더라.',
};

const questName = (id: string) => POSTS.find((p) => p.id === id)?.name ?? '숲의 왕';
/** 가는 길에 하는 어제 이야기 */
const WAS_LINES: Record<'won' | 'lost' | 'empty' | 'rim', (name: string) => string> = {
  won: (name) => `어제 ${name}에서는 이기고 왔지.`,
  lost: (name) => `어제 ${name}에서는 밀려서 물러났고.`,
  empty: (name) => `어제 ${name}에는 가 보니 이미 비어 있더라.`,
  rim: () => '어제는 크레이터에 한 방 쏘고 돌아왔지.',
};

/** 오늘 토벌 이야기. 나가기 전과 쉬는 날에는 없다 */
function tripLine(n: Npc): string | null {
  const trip = tripToday();
  if (!trip || !n.partyRole) return null;
  // 가는 길에는 오늘 의뢰와 어제 일도 말해 준다
  if (!trip.result && !trip.rim && hash01(n.id, dayOf(), hourOf() + 53) < 0.5) return `오늘 의뢰는 ${questName(trip.id)}. ${trip.was ? WAS_LINES[trip.was.result](questName(trip.was.id)) : '어제는 하루 쉬었지.'}`;
  if (trip.rim) return trip.result ? RIM_LINES.back : RIM_LINES.out;
  return trip.result === 'empty' ? EMPTY_LINE : TRIP_LINES[n.partyRole][trip.result === 'won' || trip.result === 'lost' ? trip.result : 'out'];
}

/** 토벌대 네 사람에게 말을 걸었을 때의 대사 (세계 난수 미사용) */
export function partyTalkLine(n: Npc): string | null {
  if (!n.partyRole) return null;
  const trip = tripLine(n);
  if (trip && hash01(n.id, dayOf(), hourOf() + 31) < 0.6) return trip;
  const list = [...PARTY_LINES[n.partyRole], ...(HOME_LINES[n.partyRole]?.[n.lodger ? 'lodger' : 'housed'] ?? [])];
  return list[Math.floor(hash01(n.id, dayOf(), hourOf() + 17) * list.length)];
}
