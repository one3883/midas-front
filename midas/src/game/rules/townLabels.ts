// 메뉴 [지도]의 성 안 보기에 적는 이름들 (확정한 배치도 초안 22의 이름표). 화면은 ui/townMap.ts가 그린다.
// 건물 자리는 배치 자료(map/townPlan.ts)의 문 칸에서 셈하고, 광장·밭·개울 같은 자리만 여기에 칸으로 적는다.

import type { Pos } from '../core/types';
import { OTHER_DOORS, PLAN_HOUSES } from '../map/townPlan';
import { mapPlaceLabel, residentHouseLabel } from './wayfinding';

/** 이름표 색: 가게(초록)·빈집(빨강)·우리 집·물·자리·줍는 것. big = 큰 글씨, small = 작은 글씨 */
export type TownTone = 'house' | 'shop' | 'empty' | 'mine' | 'water' | 'spot' | 'gather';
export interface TownLabel { text: string; at: Pos; tone: TownTone; size?: 'big' | 'small' }

const SHOPS = new Set(['중앙 여관', '의수상점', '의원', '잡화점', '대장간', '빵집', '방앗간', '목수의 집', '직물점', '낚시꾼의 집']);
const BIG = new Set(['중앙 여관', '마을 회관', '마법사 저택']);
/** 문에서 이름표까지 올라가는 칸 수. 없으면 6 (이층집 벽 한가운데) */
const RISE: Record<string, number> = {
  '무상 학교': 9, '중앙 여관': 13, '마법사 저택': 14, 빵집: 8, 방앗간: 2, '부모님 집': 3, '주인공 집': 4,
};
/** 문패와 다르게 적는 집: 코드 이름 '수레 공방'은 상인네 살림집이고, 일터 헛간이 따로 있다 */
const SHOWN_AS: Record<string, string> = { '수레 공방': '상인의 집' };

/** 건물이 아닌 자리 */
const SPOTS: readonly TownLabel[] = [
  { text: '마을 광장', at: [138, 114.5], tone: 'spot', size: 'big' },
  { text: '호수', at: [188.2, 152.3], tone: 'water', size: 'big' },
  { text: '남문', at: [137.5, 179], tone: 'house', size: 'big' },
  { text: '수레 공방', at: [110.3, 143], tone: 'house' }, { text: '목수 공방', at: [164.7, 135.1], tone: 'shop' },
  { text: '심판 무대', at: [127, 120.4], tone: 'house' }, { text: '장터', at: [147.3, 114.5], tone: 'house' },
  { text: '분수', at: [137.9, 125.5], tone: 'house', size: 'small' }, { text: '게시판', at: [138.4, 132.5], tone: 'house', size: 'small' },
  { text: '여관 말 우리', at: [118.5, 115.3], tone: 'spot', size: 'small' },
  { text: '언덕 위 동네', at: [124, 77.6], tone: 'spot' }, { text: '놀이터', at: [101.2, 77.6], tone: 'spot', size: 'small' },
  { text: '전망 자리', at: [125, 95.6], tone: 'spot', size: 'small' }, { text: '추모 자리', at: [147.9, 80.3], tone: 'spot', size: 'small' },
  { text: '번개 마법진', at: [187, 117], tone: 'water', size: 'small' }, { text: '과수원', at: [195, 160], tone: 'spot' },
  { text: '호숫가 쉼터', at: [174.2, 148.1], tone: 'spot', size: 'small' }, { text: '샛길', at: [173.2, 157.6], tone: 'spot', size: 'small' },
  { text: '마을 우물', at: [86.9, 173], tone: 'house', size: 'small' }, { text: '우물', at: [152.7, 166.4], tone: 'house', size: 'small' },
  { text: '마을 밭', at: [92.5, 159.4], tone: 'spot' }, { text: '마을 밭', at: [102, 173.4], tone: 'spot' }, { text: '우리 밭', at: [163.8, 174.6], tone: 'spot' },
  { text: '수문', at: [166.7, 74.7], tone: 'water', size: 'small' }, { text: '폭포', at: [166.7, 92.6], tone: 'water', size: 'small' },
  { text: '물레방아', at: [175, 117.6], tone: 'water', size: 'small' }, { text: '개울', at: [174.5, 134.9], tone: 'water', size: 'small' },
  { text: '버섯', at: [76.4, 105.6], tone: 'gather', size: 'small' }, { text: '버섯 숲', at: [199.5, 112.3], tone: 'gather', size: 'small' },
  { text: '산딸기', at: [132, 82], tone: 'gather', size: 'small' }, { text: '산딸기', at: [200.5, 145], tone: 'gather', size: 'small' },
  { text: '들꽃', at: [89, 136.5], tone: 'gather', size: 'small' }, { text: '돌과 그루터기', at: [167.7, 171], tone: 'gather', size: 'small' },
];

/** 이름표를 정하는 데 쓰는 지금 형편 */
export interface TownNow {
  myHome?: string;
  /** 부모가 따로 나와 사는 집 */
  parentsHome?: string;
  /** 그 집에 사는 사람들 */
  residents: (house: string) => readonly { job: string }[];
  /** 아직 영주가 팔지 않은 빈집인가 */
  forSale: (house: string) => boolean;
  /** 우리 축사 터 둘에 외양간이 섰는가 [왼쪽, 오른쪽] */
  barns: readonly [boolean, boolean];
  /** 언덕의 마을 축사가 섰는가 */
  villageBarn: boolean;
  /** 상단의 짐수레가 광장에 서 있는가 */
  wagon: boolean;
  /** 관전 모드: 주인공이 없으니 '우리 밭'·'부모님 집' 대신 사는 사람과 마을 이름으로 적는다 */
  watch?: boolean;
}
/** 이름에 주인공이 들어가는 집 둘 */
const HERO_HOUSES = new Set(['주인공 집', '부모님 집']);
/** 처음에 빈집인 넷. 이주민이 들면 옛 이름 대신 사는 사람의 직업으로 부른다 */
const OLD_EMPTY = new Set(PLAN_HOUSES.filter((h) => h.lord).map((h) => h.name));

/** 성 안의 모든 건물과 자리 이름. 자리는 야외 지도 칸이다. 건물이 먼저 자리를 잡는다 */
export function townLabels(now: TownNow): TownLabel[] {
  const doors = [...PLAN_HOUSES.map((h) => [h.name, h.door] as const), ...OTHER_DOORS];
  const houses = doors.map(([name, [x, y]]): TownLabel => {
    const at: Pos = [x + 0.5, y + 0.5 - (RISE[name] ?? 6)];
    const size = BIG.has(name) ? 'big' as const : undefined;
    if (now.watch && HERO_HOUSES.has(name)) {
      const living = residentHouseLabel(now.residents(name));
      return { text: living ?? '빈집', at, tone: living ? 'house' : 'empty' };
    }
    const known = mapPlaceLabel(name, 'door', { myHomeName: now.myHome, parentsHomeName: now.parentsHome });
    if (known?.kind === 'mine') return { text: known.text, at, tone: 'mine' };
    if (OLD_EMPTY.has(name)) {
      const living = now.residents(name);
      if (now.forSale(name) && !living.length) return { text: '빈집', at, tone: 'empty' };
      return { text: residentHouseLabel(living) ?? name, at, tone: 'house' };
    }
    return { text: SHOWN_AS[name] ?? known?.text ?? name, at, tone: SHOPS.has(name) ? 'shop' : 'house', size };
  });
  const more: TownLabel[] = [
    { text: now.barns[0] ? '우리 축사 1' : '축사 터', at: [150.5, 173], tone: 'spot', size: 'small' },
    { text: now.barns[1] ? '우리 축사 2' : '축사 터', at: [169.5, 164], tone: 'spot', size: 'small' },
  ];
  if (now.villageBarn) more.push({ text: '마을 축사', at: [123.5, 82], tone: 'spot', size: 'small' });
  if (now.wagon) more.push({ text: '다른 주 상인', at: [147, 130], tone: 'spot', size: 'small' });
  const spots = now.watch ? SPOTS.map((s) => (s.text === '우리 밭' ? { ...s, text: '마을 밭' } : s)) : SPOTS;
  return [...houses, ...spots.filter((s) => s.size === 'big'), ...spots.filter((s) => s.size !== 'big'), ...more];
}
