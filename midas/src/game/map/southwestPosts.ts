// 남서 지역의 적이 지키는 자리와 그 둘레 재료 (순수 자료). 움직임·전투는 units/postFoes.ts, 나타나고 사라지는 때는 village/southwestPosts.ts.
//
//   - 적은 제 구역(rect 안에서 첫 적의 자리와 걸어서 이어진 칸)을 나가지 않고, 주인공이 구역에 들어와야 덤빈다.
//   - foes는 앞줄부터 적은 대열이다. 싸움이 나면 이 차례 그대로 1~4번 칸에 선다 (combat/rowDuel.ts).
//   - row는 대열 전투의 원작 적 자료 이름(battle-dd/monsterRows.ts), 이름·설명·그림은 우리 것이다.
import type { Foe } from '../core/types';
import type { FlowerKind, FiberKind, HerbKind, OreKind } from './map';

type Spot = readonly [x: number, y: number];
/** 쓰러뜨리면 나오는 것. core = 성한 굳은 몸 하나가 나올 확률(나머지는 부서져 못 쓴다), money = 닢 [적게, 많게] */
export interface PostLoot { money?: Spot; core?: number; items?: readonly (readonly [id: string, n: number])[] }
export interface PostFoe {
  at: Spot; kind: Foe['kind']; name: string; row: string; desc: string;
  /** 대열 전투 그림과 색 돌리기. 없으면 원작 자료에 입혀 둔 그림(battle-dd/bestiary.ts) */
  art?: string; tint?: number; skills?: Record<string, string>;
  /** 싸우다 불러내는 부하의 이름과 그림 (battle-dd/roster.ts Profile.brood) */
  brood?: { name: string; art: string; tint: number; skills: Record<string, string> };
  /** hp: 문을 지키는 자리(gate)의 적은 대열 전투의 체력도 이 값이다. 나머지는 원작 수치로 싸운다 */
  mat?: string; hp: number; boss?: true; loot: PostLoot;
}
export interface Post {
  id: string; name: string;
  /** 구역: 왼쪽, 위, 오른쪽, 아래 칸 (모두 안에 든다) */
  rect: readonly [number, number, number, number];
  /** 이긴 뒤 다시 나타나기까지의 날 */
  days: number;
  /** 그날 나와 있을 확률. 없으면 늘 있다 */
  chance?: number;
  /** 지키는 돌문 (southwestPlan.ts STONE_GATES의 id) */
  gate?: string;
  backdrop: 'hills' | 'quarry' | 'plateau' | 'forest' | 'prison' | 'sewer';
  /** 싸움이 열릴 때의 한 줄 */
  open: string;
  foes: readonly PostFoe[];
}

const same = (n: number, at: readonly Spot[], f: Omit<PostFoe, 'at'>): PostFoe[] => at.slice(0, n).map((p) => ({ ...f, at: p }));
const dog = { kind: 'dog', name: '돌무더기 들개', hp: 6, desc: '돌무더기 밑에 굴을 판 들개. 무너진 마당을 떠나지 않는다.', loot: { items: [['hide', 1]] } } as const;

export const POSTS: readonly Post[] = [
  {
    id: 'pitTop', name: '독사 웅덩이', rect: [51, 151, 55, 159], days: 1, backdrop: 'hills', open: '우묵한 바닥에서 마른 비늘 끌리는 소리가 난다. 뱀 넷이 한꺼번에 고개를 든다.',
    foes: [
      ...same(2, [[52, 155], [53, 156]], { kind: 'snake', name: '휘감는 뱀', row: 'spider_webber_A', hp: 7, desc: '팔뚝보다 굵은 뱀. 먼저 감고, 그다음에 문다.', loot: { money: [1, 2] } }),
      ...same(2, [[51, 157], [52, 158]], { kind: 'snake', name: '독사', row: 'spider_spitter_A', hp: 7, desc: '바닥 구석에 똬리를 튼 독사. 떨어진 데서 독을 뱉는다.', loot: {} }),
    ],
  },
  {
    id: 'pitMiddle', name: '여섯다리 굴', rect: [57, 161, 60, 163], days: 1, backdrop: 'hills', open: '좁은 바닥에 뼈가 흩어져 있다. 등딱지 큰 놈이 앞을 막고, 작은 둘이 그 뒤로 붙는다.',
    foes: [
      { at: [58, 162], kind: 'sixleg', name: '늙은 여섯다리 짐승', row: 'carrion_eater_big_A', hp: 24, desc: '무리에서 가장 큰 놈. 등딱지에 오래된 칼자국이 여럿이다.', loot: { items: [['meat', 1]] } },
      ...same(2, [[57, 162], [57, 161]], { kind: 'sixleg', name: '여섯다리 짐승', row: 'carrion_eater_A', hp: 14, desc: '알둥지에서 버려진 뒤 산에 눌러앉은 짐승. 이곳에서는 고기도 먹는다.', loot: {} }),
    ],
  },
  {
    id: 'pitBottom', name: '진흙 바닥', rect: [52, 167, 55, 171], days: 1, backdrop: 'hills', open: '바닥의 진흙이 몸을 일으킨다. 둘은 앞으로 걸어 나오고, 둘은 뒤에서 목을 부풀린다.',
    foes: [
      ...same(2, [[54, 169], [53, 170]], { kind: 'tw', mat: '진흙', name: '진흙 덮인 뒤틀린 자', row: 'fungal_bloat_A', art: 'twisted/clay', tint: 0, hp: 26, desc: '진흙 갑옷이 흘러내려 두 팔이 땅에 닿는다. 배가 고프면 바닥을 더듬는다.', loot: { core: 0.15 } }),
      ...same(2, [[52, 171], [54, 171]], { kind: 'tw', mat: '소금', name: '소금 뱉는 뒤틀린 자', row: 'fungal_artillery_A', art: 'twisted/clay', tint: 180, skills: { artillery_tag: '소금 가루 묻히기', artillery_blight: '짠물 뱉기', escape_cloud: '가루 속에 숨기' }, hp: 20, desc: '허옇게 갈라진 목이 부풀었다 꺼진다. 가까이 오지 않고 뒤에서 뱉는다.', loot: { core: 0.15 } }),
    ],
  },
  {
    id: 'altar', name: '중앙 제단', rect: [106, 204, 121, 209], days: 1, backdrop: 'quarry', open: '제단 둘레에 서 있던 넷이 동시에 돌아선다. 방패 든 쪽이 앞에, 활 든 쪽이 뒤에 선다.',
    foes: [
      { at: [113, 206], kind: 'tw', mat: '쇠', name: '방패팔 뒤틀린 자', row: 'skeleton_defender_A', art: 'twisted/steel', tint: 40, hp: 28, desc: '왼팔이 문짝만 한 쇠판으로 굳었다. 제단 앞을 가장 먼저 막는다.', loot: { core: 0.15 } },
      { at: [115, 206], kind: 'tw', mat: '강철', name: '칼팔 뒤틀린 자', row: 'skeleton_militia_A', art: 'twisted/steel', tint: 0, hp: 24, desc: '오른팔이 길게 갈린 강철이다. 돌바닥에 그은 자국이 제단을 한 바퀴 돈다.', loot: { items: [['oreIron', 1]] } },
      { at: [112, 208], kind: 'tw', mat: '독', name: '가시 돋은 뒤틀린 자', row: 'skeleton_courtier_A', art: 'twisted/crystal', tint: 0, skills: { tempting_goblet: '썩은 물 끼얹기', dagger_jab: '가시로 찌르기' }, hp: 22, desc: '어깨에 돋은 가시에서 탁한 물이 떨어진다.', loot: { money: [1, 2] } },
      { at: [116, 208], kind: 'tw', mat: '뼈', name: '가시 쏘는 뒤틀린 자', row: 'skeleton_arbalist_A', art: 'twisted/crystal', tint: 290, hp: 22, desc: '갈비뼈가 활처럼 휘었다. 가장 뒤에 서서 움직이지 않는다.', loot: { core: 0.15 } },
    ],
  },
  {
    id: 'yard', name: '돌무더기 마당', rect: [139, 228, 152, 235], days: 1, backdrop: 'quarry', open: '돌 틈에서 들개들이 기어 나온다. 큰 놈 둘이 앞으로 나서고 나머지가 옆으로 벌려 선다.',
    foes: [
      { ...dog, at: [142, 229], name: '큰 돌무더기 들개', row: 'rabid_dog_B', hp: 9 },
      { ...dog, loot: {}, at: [141, 233], name: '큰 돌무더기 들개', row: 'rabid_dog_B', hp: 9 },
      ...same(2, [[150, 230], [149, 233]], { ...dog, loot: {}, row: 'rabid_dog_A' }),
    ],
  },
  {
    id: 'shortcut', name: '숲길 길목', rect: [4, 191, 16, 201], days: 1, chance: 0.5, backdrop: 'forest', open: '나무 뒤에서 넷이 나온다. 칼 든 둘이 길을 막고, 뒤의 둘은 벌써 시위를 메겼다.',
    foes: [
      ...same(2, [[9, 197], [11, 197]], { kind: 'bandit', name: '숲길 도적', row: 'brigand_cutthroat_A', hp: 12, desc: '큰길을 피해 산으로 질러가는 사람만 노린다.', loot: { money: [8, 16] } }),
      ...same(2, [[9, 194], [11, 194]], { kind: 'bandit', name: '활 든 숲길 도적', row: 'brigand_fusilier_A', hp: 12, desc: '나무 뒤에 서서 길 쪽으로 활을 겨누고 있다.', loot: { money: [8, 16] } }),
    ],
  },
  {
    id: 'rocks', name: '바위 무더기', gate: 'rocks', rect: [50, 194, 66, 201], days: 10, backdrop: 'plateau', open: '빈 갑옷 셋이 줄을 맞춰 길을 막는다. 그 뒤의 하얀 기사는 얼굴이 없다. 대신 손끝에 얹힌 눈알이 이쪽을 본다.',
    foes: [
      ...([['낮은 빈 갑옷', 'pew_small_A', [56, 199], 25, 'low'], ['빈 갑옷', 'pew_medium_A', [59, 199], 40, 'mid'], ['높은 빈 갑옷', 'pew_large_A', [62, 199], 55, 'tall']] as const).map(([name, row, at, hp, art]): PostFoe => (
        { at, kind: 'tw', mat: '화강암', name, row, hp, art: `twisted/empty-armor-${art}`, tint: 0, desc: '안에 아무도 없는 갑옷. 조각마다 떨어진 채 땅에서 한 뼘 떠 있다. 어깨에 이끼가 앉도록 자리를 비우지 않았다.', loot: { items: [['stone', 6]] } })),
      { at: [59, 196], kind: 'tw', mat: '뼈', name: '눈을 든 예언자', row: 'prophet_A', art: 'twisted/eye-prophet', tint: 0,
        skills: { prophet_mark: '눈알로 자리 짚기', prophet_attack: '짚은 자리에 바위 떨어뜨리기', eye_on_you: '눈알로 들여다보기', fulminate: '무너진다고 외치기' },
        hp: 105, boss: true, desc: '투구에 눈구멍이 없는 뒤틀린 자. 제 눈 하나를 손끝에 올려 들고 다닌다. 그 눈이 머문 자리에는 얼마 뒤 바위가 떨어진다.', loot: { core: 1, money: [60, 80], items: [['ingotIron', 3]] } },
    ],
  },
  {
    id: 'ochre', name: '황토 바위밭', gate: 'ochre', rect: [66, 215, 89, 229], days: 10, backdrop: 'hills', open: '붉은 기사가 언덕 위에서 기다리고 있었다. 한쪽 팔은 제 몸보다 크다. 나머지 손이 천천히 올라와 이쪽을 가리킨다.',
    foes: [
      { at: [76, 220], kind: 'tw', mat: '쇠', name: '지목하는 기사', row: 'swine_prince_A', art: 'twisted/verdict-hand', tint: 0,
        skills: { obliterate_marked_one: '가리킨 놈 철퇴 팔로 찍기', obliterate_marked_two: '가리킨 앞줄 철퇴 팔로 찍기', obliterate_enraged: '성나서 다 내려치기', obliterate_blind: '아무 데나 내려치기' },
        hp: 132, boss: true, desc: '오른팔이 가시 박힌 철퇴로 자란 뒤틀린 자. 종자가 가리킨 사람부터 내려친다. 종자를 건드리면 아무도 가리지 않는다.', loot: { core: 1, money: [80, 110], items: [['stone', 10], ['ingotCopper', 4]] } },
      { at: [80, 221], kind: 'tw', mat: '쇠', name: '깃발 든 종자', row: 'swine_piglet_A', art: 'twisted/banner-squire', tint: 0, skills: { squeal: '다 같이 듣는 고함', wilbur_mark_1: '한 놈 가리키기', wilbur_mark_2: '앞줄 가리키기', squeal_single: '귀에 대고 고함치기' }, hp: 17, desc: '투구가 주둥이처럼 길게 자란 작은 뒤틀린 자. 깃발을 메고 기사 곁에 붙어 칠 사람을 손가락으로 가리킨다.', loot: { items: [['stone', 2]] } },
    ],
  },
  {
    id: 'crater', name: '크레이터', gate: 'crater', rect: [13, 227, 46, 236], days: 10, backdrop: 'quarry', open: '구덩이 바닥에서 사냥개 둘이 먼저 고개를 든다. 말발굽 소리가 멎는다. 흑요석 활이 천천히 이쪽으로 돌아온다.',
    foes: [
      ...([[26, 232], [27, 234]] as const).map((at): PostFoe => (
        { at, kind: 'tw', mat: '흑요석', name: '흑요석 사냥개', row: 'errant_flesh_dog_D', art: 'twisted/obsidian-hound', tint: 0,
          skills: { errant_bite: '목덜미 물어뜯기', errant_nip: '달려들며 스쳐 물기', errant_pull: '물고 끌어내기' },
          hp: 34, desc: '네발로 엎드린 채 굳은 뒤틀린 자. 투구가 주둥이처럼 자라 사람 얼굴은 남지 않았다. 활 기사의 앞을 떠나지 않는다.', loot: {} })),
      { at: [30, 232], kind: 'tw', mat: '흑요석', name: '흑요석 활 기사', row: 'templar_ranged_mb_D', art: 'twisted/obsidian-knight', tint: 0,
        skills: { templar_pinch: '말발굽으로 앞줄 짓밟기', templar_snipe: '한 사람 겨눠 쏘기', templar_aoe: '화살 셋 흩뿌려 쏘기', darkest_eye: '활시위 끝까지 당겨 쏘기' },
        hp: 105, boss: true, desc: '말의 몸으로 자란 흑요석 갑옷 위에 사람 얼굴만 남은 뒤틀린 자. 활로 굳은 오른팔에 늘 화살 셋을 메기고 있다.', loot: { core: 1, money: [160, 200], items: [['ingotIron', 5], ['ingotCopper', 5]] } },
    ],
  },
];

/** 구역 안과 둘레의 재료. 광맥은 칸을 막고 나머지는 막지 않는다 (캐고 뜯는 규칙은 rules/gathering.ts 그대로) */
export const POST_ORES: readonly { x: number; y: number; ore: OreKind }[] = ([
  [55, 153, 'copper'], [51, 156, 'copper'], [53, 159, 'stone'], [45, 157, 'copper'], [59, 155, 'stone'], // 위 웅덩이와 그 둘레
  [60, 163, 'copper'], [60, 162, 'stone'], [59, 149, 'copper'], // 가운데
  [53, 169, 'copper'], [55, 171, 'copper'], [58, 170, 'stone'], [50, 166, 'copper'], // 아래
  [106, 204, 'stone'], [121, 209, 'copper'], [106, 209, 'copper'], // 제단
  [139, 230, 'stone'], [152, 229, 'copper'], [152, 232, 'copper'], [141, 235, 'stone'], // 돌무더기 마당
] as const).map(([x, y, ore]) => ({ x, y, ore }));
export const POST_HERBS: readonly { x: number; y: number; herb: HerbKind }[] = ([[52, 153], [47, 161], [58, 152], [54, 167], [58, 167], [108, 207], [110, 205], [118, 205], [120, 207]] as const).map(([x, y]) => ({ x, y, herb: 'poppy' }));
export const POST_FLOWERS: readonly { x: number; y: number; flower: FlowerKind }[] = ([[109, 208], [119, 208], [145, 235]] as const).map(([x, y]) => ({ x, y, flower: 'marigold' }));
export const POST_FIBERS: readonly { x: number; y: number; fiber: FiberKind }[] = ([[59, 168], [46, 170], [143, 234], [150, 234], [148, 235]] as const).map(([x, y]) => ({ x, y, fiber: 'cotton' }));
