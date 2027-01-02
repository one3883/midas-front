// 게임 전체에서 함께 쓰는 타입 모음.
// 여기에는 "모양"만 있고 실제 동작은 없다.

import type { Attack } from '../combat/attacks';
import type { MaterialGroup } from '../rules/gathering';

/** 지도 위 한 칸의 좌표 [x, y] */
export type Pos = [number, number];

/** 유닛이 주인공 일행을 대하는 태도 */
export type Attitude = '적대' | '경계' | '중립' | '우호';

/** 색 [빨강, 초록, 파랑] (0~255) */
export type RGB = number[];

/** 마을 공급 위기 유형 (실물 경제 병목 · 동적 시세 연동) */
export type SupplyCrisisKind = 'bear' | 'bandit' | 'drought';

/** 마을에 최근 일어난 일. 며칠 동안 이야깃거리가 된다 (village/recent.ts) */
export type RecentKind = 'twistedSeen' | 'twistedKilled' | 'dogsNight' | 'goldCorpse' | 'burial' | 'cultNight' | 'crisisSolved';
export interface RecentEvent {
  kind: RecentKind;
  day: number;
  who?: string; // 이야기 속 사람 (죽은 사람, 뒤틀렸던 사람의 옛 이름)
  crisis?: SupplyCrisisKind; // crisisSolved: 어떤 위기가 풀렸나
  byPlayer?: boolean; // 주인공이 한 일인가 (뒤틀린 자를 잡음, 곰·도적을 침)
}

export interface SupplyCrisis {
  kind: SupplyCrisisKind;
  untilDay: number;
  reason: string;
  goods: string[];
}

/** 장인 변환 충동 → 희귀 유물 제작 상태 머신 */
/** 계절 축제 품평회 (village/festival.ts). 축제 날 하루만 쓰고 다음 축제가 덮어쓴다 */
export interface FestivalEntry {
  name: string; // 낸 사람 이름 (주인공이면 P.name)
  item: string; // 소지품 id
  score: number;
  player?: boolean;
}
export interface FestivalState {
  d: number; // 열린 날
  entries: FestivalEntry[];
  judged: boolean;
}

/** 쉬는 헌터·경비병의 바깥 지대 원정 (village/expedition.ts) */
export interface Expedition {
  day: number; // 떠난 날
  zone: string; // 간 곳 (산악 요새·서쪽 폐허·단풍 거석 성소·변이 지대)
  outpost: string; // 모이는 초소 (북문 초소·동쪽 철교)
  members: number[]; // 간 사람 id
  hurt: number[]; // 다쳐 돌아온 사람 id (이튿날 의원에 간다)
  done: boolean; // 17:00에 돌아와 정산했나
}

/** 토벌대 대열 전투 한 판의 입력과 결과 (village/questBattle.ts) */
export interface PartyFight {
  seed: number;
  light: number;
  crew: { role: QuestPartyRole; from: number }[];
  foeFrom: { slot: number; ratio: number }[];
  won: boolean;
  rounds: number;
  crewAfter: { role: QuestPartyRole; ratio: number }[];
  firedRound: number | null;
  /** 메이브의 한 방에 실제로 맞은 적의 slot 목록 (빗나간 적은 포함하지 않는다) */
  blastHit?: number[];
  foeAfter: { slot: number; ratio: number }[];
  capped?: true;
}

/** 토벌대 네 사람의 오늘 토벌 (village/questTrip.ts) */
export interface PartyTrip {
  day: number;
  id: string; // 의뢰 (village/questBoard.ts)
  pay: number; // 영주 금고에서 떼어 둔 품삯
  spots: Pos[]; // 네 사람이 서는 칸 (역할 순서)
  arrive: number; // 닿는 때, 돌아서는 때 (그날 몇 분째)
  back: number;
  /** 이겼다 / 졌다 / 주인공이 먼저 비워 허탕 / 크레이터 턱에서 쏘고 왔다 */
  result?: 'won' | 'lost' | 'empty' | 'rim';
  /** 바로 전날의 토벌 (말에만 쓴다) */
  was?: { id: string; result: 'won' | 'lost' | 'empty' | 'rim' };
  /** 의뢰 없이 크레이터 턱에 가는 날 */
  rim?: true;
  /** 폭발이 오늘 한 방을 쐈다 (village/questCarry.ts) */
  fired?: true;
  /** 도착 뒤 실제로 돌린 대열 전투의 입력과 결과 (village/questBattle.ts) */
  fight?: PartyFight;
  /** 그날 구역 적(slot)별 남은 체력과 적은 시각(G.mins). hp=0이면 그날 다시 서지 않는다 */
  foeState?: Record<number, { hp: number; at: number; slowHeal?: true }>;
}

/** 철의 기사와 계약한 사람들이 돌린 판의 결과 (village/knightTrip.ts). after 0 = 숨이 끊어졌다 */
export interface KnightFight { seed: number; won: boolean; rounds: number; /** 시작할 때 적의 체력 (구경할 때 다시 돌린다). 옛 저장에는 없다 */ foeFrom?: { slot: number; ratio: number }[]; crew: { id: number; from: number; after: number; /** 쥔 유물 무기로 친 횟수 */ relic?: number; /** 죽음의 문턱에서 치료해 준 일행 id */ savedBy?: number }[] }
/** 철의 기사와 계약한 사람들의 오늘 의뢰. crew의 첫째가 철의 기사이고 spots는 그 순서로 서는 칸이다. arrive·back = 닿는 때와 돌아서는 때 (그날 몇 분째) */
export interface KnightTrip {
  day: number; id: string; pay: number; crew: number[]; spots: Pos[]; arrive: number; back: number;
  /** 돌아오는 때 (그날 몇 분째). 없으면 자정 (철의 기사) */
  home?: number;
  /** crew와 같은 순서의 집 번호. 죽은 사람 몫이 갈 곳 */
  homes?: number[];
  fight?: KnightFight;
  result?: 'won' | 'lost' | 'empty';
}

/** 토벌대가 물러날 때 본 마지막 싸움. 말을 고를 때만 읽는다. */
export interface PartyTale {
  day: number;
  id: string;
  won: boolean;
  fired: boolean;
  foes: { slot: number; name: string; from: number; after: number; hit: boolean; slowHeal: boolean }[];
}

export interface ArtisanMood {
  npcId: number;
  job: '대장장이' | '재봉사';
  buildingIdx: number;
  phase: 'need' | 'crafting';
  relicId: 'excalibur' | 'skyCloak';
  relicName: string;
  trophyId: 'meat' | 'hide';
  trophyQty: number;
  specialType: 'knot' | 'matPart';
  specialMat: string;
  trophyDone: boolean;
  specialDone: boolean;
  /** 가죽·고기 대신 받는 바깥 지대 재료 한 개 (village/outerZones.ts). 옛 저장에는 없다 */
  rareId?: string;
  deadline: number;
  craftUntil?: number;
}

export interface CraftedRelic {
  id: 'excalibur' | 'skyCloak';
  name: string;
  maker: string;
  story: string;
  mat: string;
  /** 이 유물에 이르기까지의 마을 연대기 사슬 (village/chronicle.ts) */
  history?: string[];
}

export interface WholePressure {
  personId: number;
  pressers: number[];
  since?: number;
  hunger?: number;
  refused?: true;
  /** 아무도 떠밀지 않았다. 유물이 된 이 식구를 보고 스스로 마음을 먹었다 (FamilyRelic.origin.id) */
  after?: number;
  /** 주인공이 맞는 위로를 건넨 날. 그날은 괴로움을 까닭으로 치지 않는다 (easeWhole) */
  soothed?: number;
}

/** 몸을 바꾼 그날의 형편. 유물 설명에 적는다 (rules/relicOrigin.ts) */
export interface RelicWhy {
  name: string;
  job: string;
  house: string;
  day: number;
  /** 팔이면 true, 없으면 온몸 */
  arm?: true;
  /** 주인공과 함께 싸우다 긴장을 못 이겨 온몸을 바쳤다 (village/familyDevotion.ts devoteCompanion) */
  beside?: true;
  /** 스스로 바꾼 몸이 아니라 뒤틀려서 굳은 몸이다. day는 뒤틀린 날 */
  twisted?: true;
  hunger: number;
  /** 집 돈이 바닥이었을 때만 적는다 */
  money?: number;
  /** 떠민 식구들의 이름 */
  pressers?: string[];
  /** 철의 기사의 계약이 떠밀었다 */
  contract?: true;
  /** 뒤따른 식구의 이름 */
  after?: string;
  /** 식구 유물의 가공비를 구하려고 판 팔 */
  forFee?: true;
  /** 집이 영주에게 판 것: 몸 그대로(raw), 다 만든 유물(made) */
  sold?: 'raw' | 'made';
}
export interface FamilyRelic {
  /** 옛 저장에는 없다 */
  why?: RelicWhy;
  /** 바뀐 사람의 번호가 유물의 고유 번호다 */
  origin: { id: number; name: string; day: number };
  homeId: number;
  /** 전설은 가공할 때 쉰에 하나 나온다 (village/relicTrade.ts) */
  grade: '영웅' | '전설';
  /** 유물을 고르지 못하던 때의 모양. 옛 저장에만 있다 (village/oldRelics.ts가 gear로 옮긴다) */
  form?: 'sword' | 'shield' | 'bow' | 'scythe';
  /** 겁쟁이 · 욕심쟁이 · 헌신 · 원한 (battle-dd/heirloom.ts) */
  habit: 'cautious' | 'ambitious' | 'loyal' | 'grudge';
  relation?: { kind: 'grudge' | 'gratitude'; targets: number[] };
  /** 사지로 몰아넣은 상대. 관계 버릇과 별도로 굳힌다 */
  grudges: number[];
  grievance: 'family' | 'contract' | 'blocked' | 'familyAndContract';
  /** 없앤 규칙 (2026-12-31 사용자 결정). 옛 저장에만 있고 읽지 않는다 */
  silentKin?: number[];
  protectedKin?: number[];
  /** 온몸을 바꾼 그 일의 연대기 번호. 식구의 슬픔(grief)이 같은 번호를 가진다. causeId는 가공·판매 때 다음 일로 바뀐다 */
  deathId?: number;
  causeId?: number;
  /** 지금까지 쓴 힘 (combat/familyArms.ts). 다 쓰면 잠든다 */
  used?: number;
  asleep?: true;
  /** 남은 내구도. 없으면 가득이다 (rules/relicWear.ts) */
  dur?: number;
  /** 쥐려다 손을 다친 사람 */
  burned?: number[];
  /** 장신구로 만들었으면 그 종류 (rules/gameRelics.ts). 아직 몸이거나 무기면 없다 */
  relicId?: string;
  /** 무기로 만들었으면 그것. 누가 지녀도 여기 그대로 있다 (rules/relicArms.ts armsOf) */
  gear?: RelicArm;
  /** 주인공이 가공비를 치르며 고른 쓰임: 'trinket' · 무기 종류 */
  order?: string;
  /** 집이 가공비를 구할 수 있는 마지막 시각. 넘기면 영주가 산다 */
  due?: number;
  /** 가공비를 치렀다. payer는 대신 낸 사람(-1 = 주인공), 없으면 그 집이다 */
  paid?: true;
  payer?: number;
  /** 가공비를 부탁한 식구와 부탁받은 이웃 */
  asked?: number[];
  /** 외곽 주민에게도 물어보았다 */
  offered?: true;
  state:
    | { kind: 'body'; x: number; y: number; look: Corpse['look'] }
    | { kind: 'home'; makerId: number; homeId?: number } // homeId = 물려받아 원래 집을 떠났으면 지금 가진 집
    | { kind: 'held'; makerId: number; holderId: number }
    | { kind: 'sold'; makerId: number; day: number; brokerId: number } // 옛 저장: 상단이 실어 갔다
    | OnSale
    | { kind: 'spent' } // 다른 유물을 되살리는 재료로 쓰였다 (village/relicTrade.ts mendForPlayer)
    | { kind: 'vault'; makerId: number }; // 회관 던전의 유물 방 (village/hallDungeon.ts)
}

/** spot = 주인공 것인 굳은 몸이 놓인 칸. 들고 있으면 없다 (player/bodyCarry.ts).
 * 영주 물건으로 잡화점에 놓였다. 재료(raw)를 산 사람이 있으면 owner(-1 = 주인공)이고 대장장이 손을 기다린다. brought = 산 주민이 대장간에 가져다 놓았다 */
export type OnSale = { kind: 'raw'; at: number; owner?: number; brought?: true; spot?: Pos } | { kind: 'shelf'; at: number }
  | { kind: 'legacy'; from: string }; // 임자를 잃어 주인공에게 가는 길이다. from = 남긴 사람이나 집
/** 굳은 몸의 등급. 스스로 온몸을 바꾼 몸은 늘 영웅이고, 뒤틀린 자의 몸은 강함을 따른다 (2026-12-30 사용자 결정) */
export type BodyGrade = '일반' | '희귀' | '영웅' | '전설';
/** 몸이 되기 전 그 사람의 버릇과 원한. 유물 무기로 만들었을 때만 힘을 낸다 (battle-dd/heirloom.ts).
 * hates = 날이 피를 내는 상대, refuses = 이 무기를 쥘 수 없는 사람 */
export interface RelicSoul { habit: FamilyRelic['habit']; hates?: number[]; refuses: number[] }
/** 굳은 몸으로 만든 유물 무기 하나. of = 무기 종류, rank = 0~4 (rules/relicArms.ts) */
export interface RelicArm { key: string; of: string; grade: BodyGrade; rank: number; dur?: number; halfWear?: true; why?: RelicWhy; soul?: RelicSoul; /** 없앤 유물 갑옷에 끼웠던 장신구. 옛 저장에만 있다 (village/oldRelics.ts) */ trinket?: string }
/** 식구의 몸이 아닌 진열품: 팔, 뒤틀린 자의 굳은 몸, 처음부터 있던 유물, 주인을 잃은 유물 */
export interface StoreRelic {
  key: string;
  /** 종류를 고를 때 쓰는 번호 */
  seed: number;
  /** 뒤틀린 자의 굳은 몸이면 그 등급. 없으면 팔이다 */
  body?: BodyGrade;
  /** 뒤틀린 그 사람의 버릇. 옛 저장의 몸에는 없다 */
  soul?: RelicSoul;
  relicId?: string;
  /** 무기로 만들어 진열했다. 팔리면 산 사람의 relicArms로 옮긴다 */
  gear?: RelicArm;
  /** 가공하면 G.relicOrigins로 옮긴다. 처음부터 있던 유물에는 없다 */
  why?: RelicWhy;
  /** 팔을 판 일의 연대기 번호 */
  deathId?: number;
  state: OnSale | { kind: 'vault'; makerId: number };
}

export interface RescueNpcSnapshot {
  id: number;
  name: string;
  job: string;
  homeIdx: number;
  age: number;
  mat: string;
  tr: Traits;
  gender?: Gender;
  portraitSeed?: number;
  body: Body;
  knots: number;
  bond?: number;
  met: boolean;
  life?: LifeRecord;
  hair?: RGB;
  skin?: RGB;
  cloth?: RGB;
}

// ───────── 몸 ─────────

export type PartName = '몸통' | '머리' | '왼팔' | '오른팔' | '왼다리' | '오른다리';

/** 산 의수 한 점 (player/limbs.ts). 같은 종류를 둘 가질 수 있다(두 다리) */
export interface OwnedLimb {
  id: string; // LimbId
  dur: number; // 내구도 0~100. 0이면 기능이 멈춘다 (기름으로 되찾는다)
  broken?: boolean; // 싸움에서 그 부위를 맞아 부서졌다 (가게 수리로만 고친다)
  on?: PartName | null; // 끼운 자리. 없으면 가방에 들어 있다
}
export type LimbName = '왼팔' | '오른팔' | '왼다리' | '오른다리';

export interface Part {
  hp: number;
  max: number;
}

/** 부위별 체력. trans는 1단계 변환으로 굳은 부위 표시 (주인공과 돌손 강꾼. 굳은 부위는 맞아도 다치지 않는다) */
export type Body = Record<PartName, Part> & { trans?: Partial<Record<PartName, boolean>>; lostBy?: Partial<Record<LimbName, LimbLoss>> };
/** 팔다리를 잃은 까닭. 문장은 볼 때 조합한다 (units/limbStory.ts) */
export interface LimbLoss {
  day: number;
  hour: number;
  how: 'fight' | 'bleed' | 'hungrySale' | 'sale' | 'given' | 'punished' | 'hunt' | 'freed';
  where?: string;
  foe?: string; // 싸운 상대, 부탁하거나 벌준 사람
  kind?: Foe['kind']; // 상대가 사람이면 비어 있다
  mat?: string; // 뒤틀린 상대의 재질, 또는 판 부위의 재질
  twisted?: string; // 상대의 뒤틀린 부위
  blow?: string; // 공격 이름
}
export type PlayerBody = Body & { trans: Partial<Record<PartName, boolean>> };

// ───────── 성향 ─────────

export type TraitName = '연방신뢰' | '인정' | '자기보호' | '야망' | '의리' | '사교성';
export type Traits = Record<TraitName, number>;

// ───────── 건물 ─────────

export type LivestockKind = 'cow' | 'sheep' | 'chicken';
export type WealthTier = '최상' | '상' | '중상' | '중' | '중하' | '하';

/** 건물에 딸린 방(지하·2층): 사각형, 그 방 출구, 1층 방의 계단 칸 */
export interface SideRoom { x: number; y: number; w: number; h: number; exit: Pos; stairs: Pos }

export interface Building {
  id: number;
  name: string;
  floors: Pos[]; // 안쪽 바닥 칸들
  door: Pos;
  /** 워프 실내 방 정보 (바깥 문 → 아래쪽 Premade_Interior 방) */
  warp?: { x: number; y: number; w: number; h: number; exit: Pos };
  /** 같은 건물의 지하 방 (대장간 지하 공방). warp 방의 바닥 문 stairs에서 위로 걸으면 exit로, exit(올라가는 계단의 첫 단)에서 계단 쪽으로 걸으면 stairs로 넘어간다 (map.ts stairWay) */
  cellar?: SideRoom;
  /** 같은 건물의 2층 살림방 (가게 일가·대장장이 일가가 산다). 1층 stairs는 비스듬한 계단의 첫 단이고 2층 exit는 바닥의 내려가는 계단 구멍이다 */
  upper?: SideRoom;
  money: number; // 집의 닢 (집이 아니면 쓰지 않음)
  /** 없앤 건물의 빈자리 (map.ts goneBuilding) */
  gone?: true;
  hunger: number; // 굶은 정도 (0이면 먹고 산다)
  hungerSince?: number; // 이번 굶주림이 연대기에 오른 날
  noStone?: boolean; // 오늘 밤 보온석을 못 샀다
  stonePaidDay?: number; // 주인공이 보온석 값을 대신 낸 밤
  coldNights?: number; // 보온석 없이 보낸 밤 수
  lastName?: string; // 식구가 다 없어진 뒤 부를 이름
  beds?: Pos[];
  desks?: Pos[];
  blanket?: RGB;
  visitor?: boolean; // 장터(외지인 숙소) 표시
  householdLabel?: string; // 16가구 별칭 (예: 대농 집, 강둑집)
  /** 영주 소유 빈집: 이주민이 영주에게 값(rules/lodging.ts LORD_HOUSE_PRICE)을 치르고 들어온다 (village/lodging.ts buyLordHouse) */
  lordOwned?: boolean;
  tier?: WealthTier; // 가구 형편 등급
  livestock?: Partial<Record<LivestockKind, number>>; // 가구 보유 가축 (소·양·닭)
  pantry?: Record<string, number>; // 곳간: 작물 id → 보유 수량
  seeds?: Record<string, number>; // 씨앗 보관: seedItem → 보유 수량
  forSale?: Record<string, number>; // 장터에 내놓은 매물 (팔릴 때까지 집 소유)
  goods?: Record<string, number>; // 가축 산물·가공품·공산품 재고 (egg, milk, wool, meat, hide, flour, bread, stew, cloth, tool)
  /** 선물한 음식마다 받은 사람. 그 사람 그릇에 먼저 오른다 (village/farmEconomy.ts giftMeal) */
  giftTo?: Record<string, number>;
  fromPlayer?: Record<string, number>; // 주인공이 선물해 이 집 곳간·재고에 든 수량 (저녁에 먹히면 줄어든다. village/gifts.ts)
  mealCredit?: number; // 한 단의 남은 끼니 자투리
  lastMealInfo?: string; // 최근 저녁 식사 결과·이유
  lastGoodsInfo?: string; // 최근 가축·가공·상거래 요약
  todayLog?: string[]; // 오늘 이 집에서 일어난 생산·품일·매매 기록
  dailyEarned?: number; // 오늘 판 곡식·품삯 등 수입
  dailySpent?: number; // 오늘 쓴 품삯·씨앗·곡식 지출
  dailyLabor?: number; // 오늘 고용한 품일 칸 수
  lock?: 0 | 1 | 2; // 궤짝 자물쇠: 0 없음, 1 나무 빗장, 2 쇠 자물쇠
  chest?: { money: number; items: Record<string, number> }; // 주인공 몫 궤짝 (주인공 집만)
  hidden?: { money: number; items: Record<string, number> }; // 숨긴 자리 (주인공 집만)
  robbedLog?: { day: number; what: string; spot?: 'pantry' | 'chest' | 'hidden'; seen?: boolean }[]; // 이 집이 털린 기록 (주인공 집 아침 알림용, 최근 5개)
  barnFor?: number; // 축사면 주인 집 B 인덱스 (village/livestock.ts)
}

export interface LaborJob {
  id: number;
  employerIdx: number; // 고용주 집(B 인덱스)
  workerId: number; // 일꾼 NPC id
  tiles: number[]; // 남은 밭 칸 번호 목록
  done: number; // 완료한 칸 수
  paid: number; // 지금까지 지급한 품삯(닢)
  reserved: number; // 고용주 집에서 미리 확보해 둔 남은 예산(닢)
  rate: number; // 완료 1칸당 품삯(닢)
  day: number; // 일감이 만들어진 날
  target?: number; // 지금 작업 중인 칸 번호
  fieldLabel?: string; // 일터 설명 (예: '동쪽 밭')
}

export interface CarryBundle {
  cropId: string; // 곡식이 아니면 '' (지금 농사·장터 코드는 그대로 cropId를 쓴다)
  goodId?: string; // 물품(빵·고기 등). 있으면 이것을 든다
  cash?: number; // 돈 꾸러미
  qty: number;
  purpose: 'harvest' | 'toMarket' | 'fromMarket' | 'steal';
  targetHouseIdx: number; // harvest: 밭 주인 집, toMarket: 판 집, fromMarket·steal: 내 집
}

/** 여관에서 내는 음식 하나 (village/dishes.ts). wait = 주문만 받았다(음식은 아직 재고에), carry = 나르는 사람의 손, table = 손님 앞 */
export interface Dish {
  guestId: number;
  item: string;
  spree: boolean; // 살림이 빠듯한데도 시켰다
  at: number; // 주문한 때 (G.mins)
  stage: 'wait' | 'carry' | 'table';
  serverId?: number; // 맡은 사람
  heatFrom?: number; // 화덕에서 데우기 시작한 때
  seenAt?: number; // 맡은 사람이 마지막으로 이 일을 한 때
  cell?: Pos; // 놓인 탁자 칸. 없으면 손님이 서서 들고 먹는다
  until?: number; // 다 먹는 때
}

/** 한 집의 오늘 저녁상 (village/supper.ts). cook = 차리는 중(음식은 아직 곳간에), carry = 요리한 사람의 손, table = 식탁 위 */
export interface HomeSupper {
  houseId: number;
  day: number;
  stage: 'cook' | 'carry' | 'table';
  who: number[]; // 집에 온 차례. 앞사람부터 의자에 앉는다
  plates: { npcId: number; item: string; meals: number }[]; // 한 사람 몫씩. 모자란 집은 그릇이 식구보다 적다
  cookId?: number;
  prepFrom?: number; // 요리를 시작한 때 (G.mins)
  seenAt?: number; // 요리하는 사람이 마지막으로 이 일을 한 때
  until?: number; // 다 먹는 때
}

export interface TheftState {
  victimIdx: number; // 훔치러 가는 남의 집(B 인덱스)
  phase: 'go' | 'work' | 'return'; // go: 목표 칸으로 이동, work: 곳간·궤짝 뒤지기, return: 집으로 귀가
  startedAt: number; // 시작한 시각 (G.mins)
  target?: 'pantry' | 'chest'; // 노리는 자리 (곳간 또는 궤짝)
  workLeft?: number; // 뒤지는 데 남은 턴
  goodId?: string; // 훔친 물품 (빵·고기 등)
  cropId?: string;
  qty?: number;
  cash?: number;
  source?: 'pantry' | 'goods' | 'chest' | 'hidden'; // 어디서 훔쳤는지 (환불·아침 알림용)
  caught?: boolean; // 35% 확률 적발 예정 여부
  catchAfter?: number; // 남의 집 밖을 나선 뒤 잡히기까지 남은 턴
}

// ───────── 일과 ─────────

/** 사람이 지금 하려는 일. zone은 어디로 갈지, wander는 그 근처를 서성일지 */
export interface Plan {
  key?: string;
  label?: string;
  zone?: string;
  wander?: number;
  free?: number; // 서성일 때 처음 자리 근처에 묶이지 않음
  duty?: number; // 경비·사냥처럼 싸울 의무가 있는 일
  to?: Building; // zone이 'to'일 때 찾아갈 건물 (이웃집, 플레이어 집, 초소)
}

// ───────── 심판 ─────────

/** 철의 기사에게 배우는 사람의 기록 (village/knightSchool.ts). war = 기사 재질이라 무료, paid = 500닢, bond = 노예계약.
 *  n = 들은 수업 수, since = 시작한 날, lastDay = 마지막으로 들은 날, done = 다 배웠다(계약만 남는다) */
export interface Schooling { kind: 'war' | 'paid' | 'bond'; n: number; since: number; lastDay?: number; done?: true }

/** 오래 품는 바라는 것 (village/wants.ts). who = 상대(주인공이면 PLAYER_ID), asked = 청하거나 요구했다 물러난 횟수,
 *  hid = 식구가 굶는데 모은 돈을 숨겼다, aided = 주인공이 보탰다 */
export interface Want {
  kind: 'lesson' | 'house' | 'together' | 'free' | 'due';
  since: number;
  who?: number;
  causeId?: number;
  asked?: number;
  askedDay?: number;
  hid?: true;
  aided?: true;
}

export interface JudgeResult {
  mat: string;
  c: RGB;
  kind: string; // 'gold' | 'unknown' | 'common' | 'war' | 'sell' | 'earth'
}

// ───────── 인물 기록 · 연애 ─────────

export type TieKind = '가족' | '연인' | '친구' | '원수' | '동료';
export type QuestPartyRole = 'blast' | 'tank' | 'water' | 'wit';
export type RomanceStage = '없음' | '호감' | '연인' | '결별';

export interface LifeTie {
  targetId: number;
  name: string;
  kind: TieKind;
  note?: string;
}

export interface LifeEvent {
  day: number;
  text: string;
  tag?: string;
}

export interface LifeRomance {
  partnerId?: number;
  partnerName?: string;
  stage: RomanceStage;
  score: number;
}

export interface NpcRel {
  targetId: number;
  name: string;
  /** 내가 상대에게 느끼는 친밀감 (-50 ~ 100, 비대칭) */
  score: number;
  /** 상대에게 도움을 받았는지 (고마움 기억) */
  helped?: boolean;
  lastDay?: number;
  lastMins?: number;
  memories: string[];
  // 주인공과의 속사정 (깊이 아는 이웃만. village/innerLayers.ts). 뒤틀려도 기록과 함께 넘어간다
  layer?: number; // 털어놓은 겹 0~3
  layerDay?: number; // 마지막으로 털어놓은 날 (하루 한 겹)
  secretId?: string; // 3겹에서 털어놓은 비밀 (data/dialogue/secrets.json id)
  secretWho?: string; // 비밀 속 다른 사람 이름 (숨긴 뒤틀린 식구 등)
  secretChoice?: 'keep' | 'help' | 'betray'; // 주인공이 고른 것
  betrayShown?: boolean; // 발설 뒤 마주친 장면을 이미 보여 줬다
}

export interface LifeRecord {
  originId: number;
  humanName: string;
  gender: Gender;
  humanJob: string;
  homeName: string;
  portraitSeed: number;
  backstory: string;
  sharedTag?: string;
  sharedPartner?: string;
  ties: LifeTie[];
  events: LifeEvent[];
  romance: LifeRomance;
  rels?: Record<number, NpcRel>;
}

/** 트라우마의 원인 (units/coping.ts griefText가 말로 바꾼다) */
export type GriefCause = 'death' | 'friendDeath' | 'corpse' | 'tavern' | 'hunger' | 'cold' | 'brawl' | 'twisted' | 'twistSeen';

export interface Grief {
  cause: GriefCause;
  name?: string; // 원인이 된 사람 이름 (죽은 식구, 탕진한 식구 등)
  day: number;
  weight: number; // 그때 오른 트라우마 양. 더 큰 일이 오면 바뀐다
}

// ───────── 사람 (NPC) ─────────

export type Gender = 'M' | 'F';

export type SpeechKind = 'alarm' | 'event' | 'remark' | 'chatter';
export interface NpcSpeech {
  text: string;
  until: number;
  at?: number;
  kind?: SpeechKind;
  emotion?: 'angry'; // 시비 대사는 유효 시간 동안 화남 그림을 쓴다
  topic?: string; // 이야기의 화제 (village/chatter.ts ChatterTopic). 얼굴과 몸짓을 고를 때만 읽는다 (render/feelings.ts)
  inPassing?: true; // 밭일을 이어가며 주고받는 일상 만남의 발언
}

export type ThoughtKind = 'brawl' | 'injury' | 'kinBrawl' | 'apology' | 'reconcile' | 'revengeDone' | 'fear' | 'oldGrudge' | 'remorse' | 'apologyRejected' | 'helped' | 'robbed' | 'refused' | 'blame'
  // 상대 없는 기억 (감정 넓히기 1차, units/thoughts.ts NO_TARGET): 굶주림·식구나 가까운 사람의 죽음·냉골 밤·잔치에서 상을 탐
  | 'hunger' | 'grief' | 'cold' | 'festive' | 'shaken' | 'failed';

/** 기억에 붙은 감정 (감정 넓히기). 저장된 기억에 없으면 종류의 기본 감정으로 읽는다 (units/thoughts.ts feelOf) */
export type Feel = 'anger' | 'fear' | 'sorrow' | 'joy' | 'thanks' | 'sorry' | 'hurt' | 'relief';

export interface Thought {
  targetId: number; // 주인공은 -1
  kind: ThoughtKind;
  strength: number;
  day: number;
  expires: number;
  causeId?: number;
  /** 감정이 종류의 기본 감정과 다를 때만 남긴다 (같은 몸싸움도 겁 많은 사람에겐 두려움) */
  feel?: Feel;
  /** 이 기억이 이미 성향을 옮겼다 (units/traitShift.ts, 다음 단계 6) */
  etched?: boolean;
}

export interface Npc {
  fieldRetreat?: true;
  /** 주인공 일행이 대열에서 물러난 뒤 다시 추격할 수 있는 시각 */
  retreatUntil?: number;
  relicBag?: string[];
  wornRelics?: string[];
  relicUseDay?: Record<string, number>;
  giftRelics?: string[]; // 주인공이 준 유물: 장신구 이름이나 유물 무기의 key. 죽으면 주인공에게 돌아간다 (village/relicTrade.ts)
  thoughts?: Thought[];
  repayHistory?: { targetId: number; day: number }[];
  isPlayer?: undefined; // 플레이어와 구별하는 표시 (NPC는 항상 비어 있다)
  id: number;
  name: string;
  job: string;
  home: Building;
  age: number;
  mat: string;
  tr: Traits;
  x: number;
  y: number;
  body: Body;
  knots: number; // 옛 저장에서 아직 집 돈이 되지 않은 핵. 이제는 늘지 않는다
  bodies?: BodyGrade[]; // 쓰러뜨리고 가져온 뒤틀린 자의 굳은 몸. 들고 잡화점까지 가야 집 돈이 된다 (village/bodyHaul.ts)
  bodySoul?: RelicSoul; // 그 몸에 남은 버릇
  relicArms?: RelicArm[]; // 지닌 유물 무기 (식구의 몸으로 만든 것은 FamilyRelic.gear에 있다: rules/relicArms.ts armsOf)
  bodyWhy?: RelicWhy; // 들고 있는 굳은 몸이 누구였나 (이름을 알 때만)
  haul?: { relic: number | string; held?: true }; // 온몸을 바꾼 이의 몸(FamilyRelic.origin.id)이나 잡화점에서 산 뒤틀린 자의 몸(StoreRelic.key)을 옮기는 일을 맡았다. held = 들고 있다 (village/bodyHaul.ts)
  met: boolean; // 플레이어가 이름을 아는지
  bond?: number; // 플레이어와의 인연 (-50 ~ 100)
  attitude?: Attitude; // 주인공 일행을 대하는 태도 (없으면 중립)
  facing?: Pos; // 바라보는 방향 [dx, dy]. 시야는 앞쪽 반만 본다

  // 움직임
  key: string | null; // 지금 일의 이름표 (Plan.key)
  label?: string; // 지금 하는 일 설명
  plan?: Plan | null;
  pastime?: { slot: string; plan: Plan } | null; // 쉬는 시간에 고른 일 (units/leisure.ts). 칸이 끝날 때까지 유지
  why?: string; // 그 일을 고른 이유 (예: '유대 82 → 이웃집에 들른다')
  otDay?: number; // 쉬는 시간에도 일한 날 (그날 품삯 +2)
  alarm?: 'foe' | 'tw' | 'corpse' | 'wary' | null; // 비상: 초소로 달려가는 중 (foe = 적이 왔다, tw = 뒤틀린 너를 봤다, corpse = 시체 발견, wary = 순한 위험을 봤다: units/npcAI.ts waryTurn)
  alarmPos?: Pos; // 초소에 알릴 위험을 마지막으로 본 자리
  alarmCorpse?: number; // 경비병에게 알리러 가는 시체 번호 (units/npcAI.ts)
  path: number[]; // 앞으로 밟을 칸 번호들
  wait: number;
  anchor: Pos | null;
  glow: boolean;

  // 겉모습
  gender?: Gender;
  portraitSeed?: number;
  hair?: RGB;
  skin?: RGB;
  cloth?: RGB;
  life?: LifeRecord;
  romanceDone?: boolean; // 플레이어와의 핵심 관계 장면 진행 여부

  // 직업별 정보
  exp?: { level: number; have: number }; // 주인공과 함께 싸워 쌓은 경험 (rules/experience.ts gainMateExp). 없으면 직업 값
  armorTier?: number; // 갑옷 단계 0~4 (village/armorer.ts). 없으면 경험 단계에 맞는 것 (combat/rowDuel.ts armorOf)
  loner?: true; // 혼자 다니는 싸움꾼 라그나 (고정 인물, village/loner.ts)
  ventureDay?: number; // 주인공과 외곽에 가기로 한 날 (village/classmateCompanion.ts)
  ventureOut?: true; // 그날 주인공과 성 밖에 나섰다
  outDay?: number; // 마지막으로 주인공을 따라 성 밖에 나선 날 (units/leisure.ts roamedToday)
  roamed?: true; // 한 번이라도 의뢰나 주인공을 따라 외곽에 나갔다 (village/venture.ts isRoamer)
  /** 서민: 누구나 죽고 뒤틀리며 그 자리를 이주민이 채운다 (village/townRoles.ts, 새 판부터) */
  common?: true;
  /** 평생 바뀌지 않는 싸움 직업 (battle-dd/roster.ts HEROES의 key). 없으면 하는 일로 정한다 (combat/duel.ts) */
  fightJob?: string;
  /** 약초꾼의 집 사람의 붙은 몸: 뱀 꼬리·버섯 머리 (village/oddHouse.ts) */
  odd?: 'tail' | 'cap';
  partyRole?: QuestPartyRole; // 여관 의뢰 게시판 토벌대 네 사람 (고정 인물, village/questParty.ts)
  shift?: 'dawn' | 'day' | 'night'; // 경비병은 day/night, 잡화점 식구는 셋 다
  item?: string;
  dew?: number;
  mode?: string; // 기사: 'tax' | 'hunt'
  departAt?: number; // 외지인이 떠날 시각

  // 상태 표시들
  outsider?: boolean;
  fugitive?: boolean;
  leaving?: boolean;
  leavingWest?: boolean;
  jailedUntil?: number;
  /** 올리버가 알림을 받은 자리. 바로 못 가면 until까지 다시 해 본다 (units/npcAI.ts answerCall) */
  rescueCall?: { x: number; y: number; until: number };
  scaredUntil?: number;
  threat?: ThreatMemory; // 알아챈 위험 (units/perception.ts). 1단계는 기억만 하고 행동은 바꾸지 않는다
  trauma?: number; // 누적 트라우마·분노 (0~100, 높으면 여관 난동·우발 뒤틀림 연쇄 위험)
  filled?: true; // 빈자리를 채우러 오거나 뽑힌 사람. 고정 인물이 아니다 (village/vacancies.ts)
  foughtBeside?: true; // 주인공과 한 번이라도 함께 싸웠다 (village/gifts.ts foughtTogether)
  tension?: number; // 주인공과 싸우며 오르고 아직 가라앉지 않은 긴장 (0~200, 다음 싸움의 시작 긴장에 더한다. combat/mateTension.ts)
  traumaCorpseDay?: number; // 시체 목격 트라우마는 하루 1회만 반영
  grief?: Grief; // 가장 크게 아픈 일 (units/people.ts addTrauma가 남긴다. 대사·인물 기록에 쓴다)
  comfortDay?: number; // 주인공이 마지막으로 위로한 날 (하루 한 번. village/comfort.ts)
  callback?: NpcCallback; // 며칠 뒤 주인공에게 먼저 꺼낼 기억 (village/callbacks.ts)
  pleaDay?: number; // 주인공이 이 사람의 청에 답한 날 (하루 한 번. village/plea.ts pleaToPlayer)
  remarkDay?: number; // 주인공에게 먼저 말을 건 날 (하루 한 번. village/npcCare.ts)
  speech?: NpcSpeech; // 고른 카드의 최근 발언과 말풍선 종류 (G.mins 기준)
  chatterToday?: { day: number; lines: string[] }; // 주민끼리 오늘 이미 띄운 대사
  // 작은 결점과 반전 (village/quirks.ts)
  keepsake?: { item: string; day: number; mentioned?: boolean; caught?: boolean }; // 퉁명한 사람이 간직한 주인공의 선물
  giverSeen?: number; // 밤에 몰래 나누는 걸 주인공이 본 날
  giverTalked?: boolean; // 들킨 뒤 둘이 이야기했다
  remorseDay?: number; // 여관 탕진을 뉘우치는 날 (탕진 다음 날)
  steppedUp?: { who: string; day: number; told?: boolean }; // 겁 많은데 앞에 섰던 일
  chat?: { withId: number; until: number; startedAt?: number; spot?: Pos; forced?: true }; // 다른 주민과 이야기하는 중 (units/chat.ts)
  overdue?: boolean; // 쉬는 일을 하는 중인데 일과는 일(또는 잠)로 바뀌었다. 새 이야기를 받지 않고 지금 이야기만 마친다 (units/npcAI.ts stepNpc, units/chat.ts)
  downSince?: number; // 머리나 몸통 체력이 0이 되어 쓰러진 날. 사흘 안에 의원이 약초로 일으키지 못하면 죽는다 (village/economy.ts stepDownedDeaths)
  carriedBy?: number; // 업혀 가는 중: 업은 주민 id (-1이면 주인공). 의원까지 데려간다 (village/downedHelp.ts)
  rescueId?: number; // 쓰러진 이 사람을 업어 의원까지 데려가는 중 (village/downedHelp.ts, units/npcAI.ts rescueDuty). 토벌대는 한 방을 쏜 폭발을 이것으로 든다 (village/questCarry.ts)
  quirkKnown?: boolean; // 주인공이 겉과 속이 다른 걸 알게 됐다 (인물 기록에 보인다)
  transforming?: { until: number; fail: boolean; isEarth: boolean; wholeBody?: { pressers: number[]; teacherId?: number }; bond?: true; forFee?: true } | null; // forFee = 식구의 몸을 유물로 만들 돈을 구한다 (village/relicTrade.ts). bond = 노예계약에서 풀려나려고 제 팔을 버린다 (village/wants.ts)
  res?: JudgeResult;
  fetch?: boolean;
  arrest?: boolean;
  asked?: boolean;
  fedByPlayer?: boolean;
  stole?: boolean;
  joinAsked?: boolean;
  glowLogged?: boolean;
  taxed?: boolean;
  graveDue?: number;

  // 프롤로그 4장 추격 (prologue/ch4.ts)
  follow?: boolean; // 주인공 곁을 따라 걷는다 ({친구})
  chaseP?: boolean; // 주인공을 뒤쫓는다 (아버지)
  bribed?: boolean; // 금 손가락 하나에 마음이 바뀐 경비병 (한 번만)
  // 프롤로그 6장 (prologue/ch6.ts)
  watch?: boolean; // 멀리서 주인공을 지켜보는 감시꾼 (철의 기사 쪽 헌터)
  plannedClassmate?: boolean; // 6장: 동료가 되었다가 뒤틀리는 클라라의 반 친구 (prologue/classmate.ts)
  companionOff?: number; // 6장 동료에게 '오늘은 집에 가 있어'라고 한 날
  lookJob?: string; // 그림(초상화·걷는 모습)만 이 직업으로 그린다. 반 친구는 직업이 바뀌어도 '학생' (village/comingOfAge.ts)
  adultPath?: number; // 스무 살 갈 길을 정한 해 (village/comingOfAge.ts). 있으면 다시 정하지 않는다
  dueDay?: number; // 값을 받는 일이 마지막으로 결판난 날. 그 전의 탓으로는 다시 나서지 않는다 (village/wants.ts)
  want?: Want; // 오래 품는 바라는 것 하나 (village/wants.ts)
  school?: Schooling; // 철의 기사에게 2단계를 배우거나 노예계약에 매여 있다 (village/knightSchool.ts)
  backDay?: number; // 연방에서 2단계를 배우고 마을로 돌아올 날 (village/comingOfAge.ts)
  mateDay?: number; // 본편: 주인공과 함께 다니기로 한 날 (village/classmateCompanion.ts). 그날 저녁 8시까지 뒤를 따른다
  wagon?: true; // 광장에 짐수레를 세워 둔 무역주 상인 (village/wagon.ts). 옛 저장에는 없다
  abroad?: boolean; // 연방에 가 있다 (G.npcs에서 빠져 G.students에만 남는다)
  greetedBack?: boolean; // 연방에서 돌아와 주인공에게 인사를 마쳤다
  plead?: boolean; // 주인공을 찾아와 매달린다 (뒤틀린 반 친구의 식구, prologue/classmate.ts)
  scholar?: boolean; // 떠돌이 학자 (prologue/scholar.ts). 십자회의 숨은 현자
  // 시체 (map/corpses.ts)
  corpse?: number; // 치우러 가는 시체 번호 (식구는 끌고 가 묻고, 경비병은 소각로로 옮겨 태운다)
  inspectCorpse?: number; // 일반 주민 신고를 받고 확인하러 가는 시체 번호 (경비병·경비대장)
  buildSiteId?: number; // 옛 저장에만 있다: 새집을 기다리던 이주민 (village/construction.ts rehomeFromGone)
  nomad?: { arrivedAt: number; leaveAt: number }; // 돈 없이 정착하려다 밖을 배회 중인 이주민
  purse?: number; // 몸에 지닌 닢. 마을 사람은 바라는 것을 이루려고 따로 모은 돈 (village/wants.ts), 이주민과 떠돌이 학자는 가진 돈 전부 (집이 없어 집 돈 대신 쓴다. 정거장 숙소 방값, village/lodging.ts)
  lodger?: boolean; // 정거장 숙소에 방을 잡아 묵는 중 (밤에 거기서 잔다)
  lodgeGroup?: number; // 함께 온 이주민 식구 번호 (방값은 식구가 함께 낸다)
  seenCorpses?: number[]; // 이미 목격 반응한 시체 번호 (units/npcAI.ts)

  // 생계 농사·품일 (village/farmEconomy.ts)
  canWater?: number; // 물뿌리개 남은 물 (0 ~ CAN_CAPACITY)
  workTarget?: number; // 지금 처리하려는 밭·우물 칸 번호
  workAct?: 'harvest' | 'water' | 'clearDead' | 'sow' | 'till'; // 목적지 도착 시 할 일
  workEmployer?: number; // 현재 일하는 밭의 주인 건물(B 인덱스)
  workWait?: number; // 칸 하나 작업 대기 턴
  carry?: CarryBundle | null; // 지금 두 팔에 들고 나르는 작물 묶음
  theft?: TheftState | null; // 밤 23시 남의 집 곡식을 훔치러 갔다가 들고 오는 상태
  dailyPay?: number; // 오늘 품일·본업으로 번 돈
  todayLog?: string[]; // 오늘 이 사람이 한 실제 일 요약
  enteredAt?: number; // 마지막으로 실외에서 건물 안으로 들어선 시각 (G.mins)
  hideUntil?: number; // 위협을 피해 건물 안에 숨어 있는 최소 시각
  ateOut?: number; // 마지막으로 여관에서 끼니를 먹은 날 (그날 집 저녁 몫은 먹지 않는다. village/dishes.ts)
  tavernSlot?: string; // 마지막으로 여관 모임 소비 정산을 마친 일과 슬롯
  lastConflictDay?: number; // 1단계 창발: 하루 1회 시비·난투 쿨다운
  scars?: Scar[]; // 잃은 몸과 그 내력 (village/chronicle.ts stepScars)
  shifts?: TraitShift[]; // 겪은 일로 옮겨 간 성향의 기록 (units/traitShift.ts, 다음 단계 6)
  trBase?: Partial<Traits>; // 처음 옮겨 가기 전의 성향 값. 옮겨 갈 수 있는 한도의 기준
  injuredUntil?: number; // 몸싸움 부상으로 일할 수 없는 기한 (게임 분)
  injuryTreated?: boolean; // 이번 몸싸움 부상의 치료비를 냈는지
  bandageUntil?: number; // 머리에 붕대를 감고 다니는 기한 (게임 분). 일손을 놓는 기간보다 며칠 더 남는 흔적 (units/body.ts markBandage)
  confront?: Confront; // 2단계 창발: 따지러 가는 상대 (village/socialDrama.ts stepConfront)
  revengeDay?: number; // 4단계 창발: 마지막으로 앙갚음을 꾀한 날 (village/socialDrama.ts stepRevenge)
  revengeSlanders?: Record<number, number>; // 원수 ID별로 앙갚음 삼아 험담한 횟수
  dramaState?: DramaState; // 1단계 창발: 최근 시비/편들기/누설 감정 말풍선 표시용
  dramaTraumaDay?: number; // 1단계 창발: 소문/시비로 하루에 누적되는 트라우마 상한 추적
  dramaTraumaAmt?: number;
  roadRole?: 'peddler' | 'wounded'; // 길 위 외지인 역할 (방문자 전용)
  roadSolved?: boolean; // 길 위 부탁·거래 완료 여부
  roadAid?: boolean; // 다쳐서 마을 의원·여관까지 부축받는 중
  hurtRoad?: boolean; // 길 위 부상 상태
  witnessCooldownDay?: number; // 야간 범행·앙갚음 목격 중복 방지
}

// ───────── 플레이어 ─────────

export type FullBand = '든든함' | '보통' | '배고픔' | '몹시 배고픔' | '굶주림';

export interface Player {
  isPlayer: true;
  name: string;
  gender?: Gender;
  age: number;
  home: Building;
  x: number;
  y: number;
  body: PlayerBody;
  mat: string | null;
  matKind: string | null;
  stage: number; // 변환 단계 (1, 2)
  skill: number; // 수련도 0~10
  form: 'human' | 'twisted';
  /** 뒤틀린 몸으로 경비의 눈에 잡혀 있고 올리버가 이미 왔다 (units/npcAI.ts guardSighting) */
  captainRescue?: 'answered';
  pilgrim: boolean;
  nameless: boolean;
  gone: boolean; // 이야기가 끝났다 (세계는 계속 돈다)
  registered: boolean; // 금광인 등록
  fugitive: boolean;
  doll: number;
  bracelet: number;
  hair: number; // 바꿔 둔 머리카락 줄 수
  hairCD: number;
  title: string;
  hiddenMat: string | null;
  revealed: boolean;
  bondTalk: Record<number, number>; // 사람 id → 마지막으로 말 건 날
  heardToday?: { day: number; lines: Record<number, string[]> }; // 오늘 토벌대 사람마다 들은 말. 다시 말을 걸면 이것을 빼고 말한다 (player/actions.ts)
  askedNews?: Record<number, number>; // 사람 id → 마지막으로 별일 없는지 물은 날 (village/askNews.ts)
  hunger: number;
  full: number; // 배부름 0~100 (player/hunger.ts). 0이면 굶주림
  ateDay: number;
  breakfastDay?: number;
  dinnerDay?: number;
  fullBandLogged?: FullBand;
  sleepRest?: { wakeAt: number; duration: number; slept: number; target: number; needed: number; why: string[] }; // 허기로 끊긴 잠을 같은 아침까지 이어 잘 때 쓰는 기력 계산
  fullMinutes?: number; // 오른팔과 배부름을 공유하는 144분 주기에서 지나간 분
  stress: number;
  affl: string | null;
  offenses: number;
  jailedUntil: number;
  murders?: number; // 발각된 살인 건수
  hiddenMurders?: number; // 목격자 없이 저지른 은밀한 살인 건수
  bounty?: number; // 걸린 벌금·현상금 (닢)
  wantedLevel?: 0 | 1 | 2; // 0 무죄, 1 수배(벌금·구금 가능), 2 중범죄 지명수배(적대·상점 거부·연방 토벌)
  seenTwisted: boolean;
  envAcc: number;
  squatLog: number;
  inv: { id: string; n: number }[];
  hand: number; // 손에 든 칸: 아이템 줄 0~7 (inv[0..7]. 물건이나 끼운 유물 표시, player/inventory.ts)
  bar?: (string | null)[]; // 옛 저장만: 도구 4칸이던 때 따로 둔 유물 칸 4개. 불러올 때 아이템 줄 5~8칸으로 옮기고 지운다 (save.ts)
  invLayout?: number; // 소지품 배치 판 (player/inventory.ts INV_LAYOUT). 없으면 도구 4칸 + 가방인 옛 배치
  // 잘린 오른팔 자리에 묶인 뒤틀린 친구 (combat/rightArm.ts). 배부름은 P.full.
  // stage = 욕구 단계 1~4 (생존·안전·소속·존중), fed = 먹인 날 수, fedDay = 마지막으로 먹인 날 (prologue/ch6.ts)
  arm: { name: string; hunger?: number; stage?: number; fed?: number; fedDay?: number; potion?: boolean; hidingSinceDay?: number; bites?: number; cookies?: number } | null; // potion: 사람 마음을 키우는 약을 먹었다(8장), hunger·bites: 옛 저장 호환용, cookies: 먹인 구운 과자 수 (prologue/cookie.ts)
  facing: Pos;
  canWater: number;
  stamina: number; // 기력 (player/stamina.ts). 손일에 들고 잠으로 찬다
  maxStamina: number;
  tiredLogDay?: number; // 기력이 바닥났다고 알린 날
  res?: JudgeResult;
  feeder?: Npc | null;
  goWithCart?: boolean; // 옛 저장 호환용. 금광인 마차는 없어졌다 (금광인은 제 집에서 산다)
  sawPilgrim?: boolean; // 2장 골목에서 손을 뒤틀린 것의 손으로 바꿨다가 되돌리는 여행자를 봤다 (prologue/ch1.ts)
  story?: 'free' | 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch4chase' | 'ch5' | 'ch6' | 'main'; // 프롤로그 어디쯤인가 (prologue/ch4.ts). 'free' = 자유 시작(없으면 옛 저장), 'main' = 프롤로그를 마친 본편
  ch4RumorTut?: 'active' | 'done'; // 새 3장(코드 4장) 소문·기록창 튜토리얼 상태 (prologue/ch4.ts). 옛 저장에는 없다
  ch6Ambush?: 'due' | 'done'; // 새 5장(코드 6장) 첫날 혼자서는 못 이기는 도적 (prologue/ambush.ts). 옛 저장에는 없다
  potionDay?: number; // 학자의 약을 먹인 날 (prologue/ch6.ts feedPotion). 옛 저장에는 없다
  chaseTurn?: number; // 4장 추격이 시작된 뒤 흐른 세계 턴 (골목 풍경 순서)
  notes?: string[]; // 수첩 '변환' 쪽: 3장 수업에서 배운 것 (prologue/ch3.ts)
  tags?: string[]; // 3장 방과 후에 고른 태그: '이론숙지'(변환 실수 ↓), '전투감각'(이니셔티브·명중 ↑)
  school?: { n: number; lastDay?: number }; // 철의 기사에게 돈을 내고 2단계를 배우는 중: 들은 수업 수와 마지막 날 (village/knightSchool.ts)
  partnerId?: number; // 플레이어의 연인 NPC id
  romanceStage?: RomanceStage;
  workDay?: number;
  workPay?: number;
  triedDay?: number;
  lastEnc?: number;
  relicBag?: string[]; // 손에 넣은 본게임 장신구·사용 유물
  wornRelics?: string[]; // 장신구 칸에 낀 유물의 번호 (rules/gameRelics.ts WORN_SLOTS)
  seenRelics?: string[]; // 직접 얻었거나 진열에서 확인한 도감 번호
  relicUseDay?: Record<string, number>; // 싸움 밖에서 쓴 날
  relicDur?: Record<string, number>; // 갈증의 낫에 남은 내구도 (rules/relicWear.ts)
  scytheHalfWear?: true; // 갈증의 낫 내구도에서 올려서 뺀 반 칸
  wand?: number; // 옛 저장과 같은 보유 값
  excalibur?: number; // 대장장이 유물 '엑스칼리버'
  skyCloak?: number; // 재봉사 유물 '하늘을 나는 옷'
  firstLadder?: number; // 회관 던전의 전설 유물 '첫 번째 사다리' (combat/firstLadder.ts)
  hushUntil?: number; // 소리 먹는 방울: 이 시각까지 발소리가 없다 (units/unnoticed.ts)
  scentUntil?: number; // 냄새 지우는 향: 이 시각까지 들짐승이 모른다
  skeletonKey?: number; // 잠긴 금고·궤짝을 소모 없이 따는 유물 '만능 열쇠'
  endlessCan?: number; // 희귀 유물 '마르지 않는 물뿌리개'. 있으면 쓰던 물뿌리개가 이것으로 바뀐 것이다 (칸을 따로 쓰지 않는다)
  soap?: number; // 변환·기세를 씻어내는 유물 '힘 씻는 비누'
  rubberBand?: number; // 상대를 묶어 두는 유물 '늘어나는 고무줄'
  limbs?: OwnedLimb[]; // 산 의수들, 한 점씩 (player/limbs.ts)
  /** 하늘섬에 올라가 있을 때, 타고 올라온 하늘줄기 옆 칸 (player/skyIsland.ts) */
  skyFrom?: Pos | null;
  fishSkill?: number; // 낚시 숙련도 (잡은 마릿수)
  knownRecipes?: string[]; // 배운 제작법 id (rules/recipes.ts RECIPES). 옛 저장에는 없어 빈 목록으로 채운다
  toolTier?: Record<'axe' | 'pickaxe' | 'hoe', 0 | 1 | 2 | 3>; // 연장 단계: 0 기본·1 구리·2 청동(옛 저장에만)·3 철 (rules/tools.ts). 옛 저장에는 없어 모두 기본
  toolUpgrade?: { tool: 'axe' | 'pickaxe' | 'hoe'; tier: 0 | 1 | 2 | 3; readyDay: number }; // 대장장이에게 맡긴 연장: readyDay(게임 날)부터 받는다 (rules/tools.ts)
  gear?: { weapon?: string }; // 든 무기 (rules/weapons.ts). 없으면 단검. 든 무기는 inv에 없다
  armorTier?: number; // 갑옷 단계 0~4. 없으면 0 = 가죽 갑옷 (village/armorer.ts)
  jobGrowth?: Record<string, { level: number; have: number; skill: number }>; // 싸움 직업마다 따로 쌓는 경험 단계(0~6)·다음 단계까지 모은 것·훈련받은 기술 등급(0~4). 없는 직업은 모두 0 (rules/experience.ts)
  exp?: { level: number; have: number }; // 옛 저장만: 직업을 가리지 않던 경험. 불러올 때 jobGrowth로 옮기고 지운다 (rules/experience.ts carryOldGrowth)
  skillTier?: number; // 옛 저장만: 직업을 가리지 않던 기술 등급. 위와 같다
  relicArms?: RelicArm[]; // 굳은 몸으로 만든 유물 무기 (rules/relicArms.ts)
  relicWorn?: { weapon?: string }; // 무기 칸에 든 유물의 열쇠. 칸에 든 보통 장비보다 앞선다
  weaponTier?: Record<string, number>; // 벼린 무기의 등급: id → 0~4. 새로 얻으면 0을 적는다. 없으면 0 (rules/experience.ts)
  rowSkills?: Record<string, string[]>; // 대열 전투에 들고 나갈 기술: 직업 열쇠 → 고른 기술 id. 없으면 자동 (combat/rowDuel.ts)
  rowOrder?: number[]; // 대열 전투에서 함께 다니는 사람들이 서는 순서, 앞부터. 주민 id이고 주인공은 PLAYER_ID. 없으면 자동 (combat/rowDuel.ts)
  knownArtisanShortages?: Record<number, MaterialGroup[]>; // 장인에게 직접 들은 품귀 (주민 id별)
  matParts?: string[]; // 주민에게서 구한 변환 재질 조각 목록
  carryBody?: string; // 지금 들고 있는 굳은 몸 (player/bodyCarry.ts). 옛 저장에는 없다
  carryCorpse?: number; // 지금 들고 나르는 시체 번호 (map/corpses.ts)
  /** 여관에서 산 말 (village/horses.ts). v = 털빛, x·y = 선 칸, day = 마지막으로 집에 돌아온 날. 옛 저장에는 없다 */
  horse?: { v: number; x: number; y: number; day: number; riding?: true };
  onDeck?: true; // 골짜기 위 나무다리에 올라서 있다 (player/deck.ts)
  carryDowned?: number; // 지금 업고 있는 쓰러진 주민 id. 의원 1층에 눕히면 의원이 본다 (village/downedHelp.ts)
  giftLog?: Record<number, number[]>; // 사람 id → 선물한 날들 (최근 7일만. village/gifts.ts)
  knownTastes?: Record<number, KnownTaste>; // 주인공이 알아낸 그 사람의 취향
  enteredAt?: number; // 마지막으로 실외에서 건물 안으로 들어선 시각 (G.mins)
  tutorial?: 'on' | 'done'; // 새 게임 길잡이 (prologue/tutorial.ts). 옛 저장에는 없고, 없으면 길잡이도 없다
  forgedArm?: true; // 굳은 몸으로 유물 무기를 한 번이라도 만들었다 (prologue/firstArm.ts)
  tutorialMate?: { id: number; met?: true }; // 길잡이의 서민 동창 (prologue/schoolmate.ts). met = 말을 나누고 앞장섰다
  cropGoal?: number; // 6장 첫 목표 '작물 4개 기르기'에서 지금까지 거둔 작물 수 (prologue/cropGoal.ts). 없으면 목표 없음
  creator?: true; // 제작자 모드로 시작한 판 (player/creatorMode.ts)
  tester?: true; // 오프닝 뒤 [테스트]로 시작한 판 (player/creatorMode.ts testOn)
  spectator?: true; // 오프닝 뒤 [관전]으로 시작한 판. 주인공이 없고 저장 자리가 다르다 (ui/watchMode.ts)
  startTools?: true; // 옛 도끼·곡괭이 보충을 건너뛸 판 (save.ts giveStartTools)
  firstSteps?: number; // 작물 목표 다음 '첫걸음 목표 사다리'의 지금 단계 번호 (prologue/firstSteps.ts). 없으면 아직 열리지 않음
  /** 진 빚 (의족 값 등, player/debt.ts). 옛 저장에는 없다 */
  debt?: { to: number; amount: number; reason?: string };
}

/** 사람이면 NPC든 플레이어든 */
export type Person = Npc | Player;

// ───────── 적 ─────────

export interface Foe {
  fieldBattleKey?: string;
  /** 경비의 눈에 잡혀 있고 올리버가 이미 왔다. 모두 놓치면 지운다 (units/npcAI.ts guardSighting) */
  captainRescue?: 'answered';
  /** 이 돌문 안을 지키는 적 (map/southwestPlan.ts StoneGate.id). 살아 있으면 안에서 문이 열리지 않는다 */
  gate?: string;
  // tw = 뒤틀린 자, sixleg = 여섯다리 짐승(무리, 경계), wandbandit = 번개 지팡이 도적(원거리)
  // bear/snake = 선공 야생동물, moose/fox/badger/squirrel = 비선공 야생동물
  // shark·kraken·tentacle·frogfolk·dolphin·otter = 호수 생물 (units/lakeLife.ts, 호수 밖으로 못 나온다)
  kind: 'dog' | 'tw' | 'bandit' | 'beast' | 'sixleg' | 'wandbandit' | 'bear' | 'snake' | 'moose' | 'fox' | 'badger' | 'squirrel' | 'shark' | 'kraken' | 'tentacle' | 'frogfolk' | 'dolphin' | 'otter';
  name: string;
  x: number;
  y: number;
  hp: number;
  max: number;
  armor: number;
  dmg: number;
  hit: number;
  sleep: number;
  aggr: boolean; // 먼저 덤비는지
  sight: number; // 시야 (칸)
  desc: string;
  attitude?: Attitude; // 정해 두면 이 값을 쓴다. 없으면 aggr·provoked 등으로 정한다 (awareness.ts)
  facing?: Pos;
  charges?: number; // 번개 지팡이에 남은 번개
  mat?: string;
  twistedPart?: string; // 알려진 뒤틀린 부위. 옛 저장에는 없을 수 있다
  color?: RGB;
  slow?: boolean;
  leaveAt?: number;
  settled?: boolean;
  hidden?: boolean;
  nameless?: boolean;
  origin?: string; // 마을 사람이 뒤틀렸다면 그 이름
  originHome?: Building | null;
  /** 주인공을 따라나섰다가 뒤틀렸다. 식구와의 인연은 그때 이미 내려갔다 (village/traces.ts lostOnMyWatch) */
  ledOut?: true;
  soul?: RelicSoul; // 뒤틀리던 순간의 버릇과 원한 (village/familyDevotion.ts twistedSoul)
  originJob?: string; // 뒤틀리기 전의 일 (옛 저장에는 없다)
  bodyGrade?: BodyGrade; // 굳은 몸의 등급을 따로 정했을 때만 (village/bodySpoils.ts)
  born?: number;
  life?: LifeRecord;
  tr?: Traits; // 도적·적대 인물 6성향 (협상·항복 판정용)
  calmUntil?: number; // 먹이 투척·위협 추방으로 잠시 공격하지 않는 시각 (G.mins)
  scares?: number; // 위협 추방 누적 횟수
  wounds?: string[]; // 전투 중 누적된 부위·갑옷 손상 메모
  den?: Pos; // 곰의 굴 자리 (영역 곰 전용, 저장 호환 선택 필드)
  denRange?: number; // 곰의 영역 반경 (칸, 생략 시 기본값)
  warnedAt?: number; // 영역 안에서 주인공에게 처음 경고한 시각 (G.mins)
  post?: string; // 남서 구역을 지키는 적: 자리 이름 (map/southwestPosts.ts POSTS). 구역을 나가지 않는다
  slot?: number; // 그 자리의 대열에서 몇째인가 (post와 함께)
  slowHeal?: true; // 메이브의 한 방에 맞아 상처가 더디게 아문다 (시간당 1 회복, 다 나으면 풀린다)
  dungeon?: number; // 회관 던전의 적 번호 (map/dungeonPlan.ts DUNGEON_FOES). 주인공이 던전에 있는 동안만 있다
  swWild?: boolean; // 남서 가을빛 구릉 출현표 몫 (선택 필드)
  follow?: boolean;
  provoked?: boolean;
  fleeing?: boolean;
  attacks?: Attack[]; // 정해 두면 종류별 기본 공격 대신 이것을 쓴다 (프롤로그 헌터 같은 특별한 적)
  move?: number; // 한 차례에 걸을 칸 수 (정하면 종류 기본값 대신. 돌 팔 헌터처럼 느린 적)
  devote?: boolean; // 전신 헌신을 할 수 있다 (불·전기·폭약 같은 재질. docs/combat.md 4번)
  loyal?: number; // 동료가 "헌신해!" 외칠 때 따를 확률 0~1 (세뇌된 정도)
  shouted?: boolean; // 이번 싸움에서 이미 헌신하라는 말을 들었다
  finisher?: Attack; // 궁지에 몰리면 한 번 쓰는 팔 내리치기 (쓰고 나면 그 팔은 무기 팔이 된다)
  weaponArm?: Attack; // 팔 내리치기 뒤에 생기는 무기 팔 공격
  hunted?: boolean;
  hunters?: number[]; // 이 맹수를 잡으러 나선 숲 사냥꾼 번호. 한번 나서면 거리로 포기하지 않는다 (units/npcAI.ts)
  ambusher?: boolean; // 새 5장 첫날 길을 막는 대본 도적 (prologue/ambush.ts). 서 있기만 한다
  classmate?: boolean; // 6장에 뒤틀린 반 친구 (prologue/classmate.ts)
  needTier?: number; // 뒤틀린 마을 사람 길들이기 단계 (0~3, 먹이·이름 부르기로 진정)
  rescueNpc?: RescueNpcSnapshot; // 미완성 폭주 상태 장인: 진정시키면 인간 NPC로 복귀 구출
  lastVisitMeal?: number; // 황무지에서 마지막으로 작물을 받아먹은 날
  homeHidden?: boolean; // 주인공 집 안에 숨겨 둔 뒤틀린 반 친구 (prologue/classmate.ts)
  anchor?: Pos; // 이 칸 곁(2칸)을 떠나지 않는다 (마당에 웅크린 뒤틀린 반 친구)
  forestKing?: boolean; // 바위산 꼭대기의 숲의 왕 (units/forestKing.ts). 황무지 뒤틀린 자 규칙에서 빠진다
  reported?: boolean;
  targetKey?: string; // 지금 쫓는 대상 식별키 ('P' 또는 'N:' + id)
  targetPos?: Pos; // 마지막으로 본 대상 위치 (또는 들어간 문)
  chaseUntil?: number; // 놓친 뒤에도 계속 추적·수색할 시각 (G.mins)
  path?: number[]; // 적 추격용 짧은 경로 캐시
  aquatic?: boolean; // 호수 생물: 호수(LAKE) 칸만 다닌다. 주인공이 물에 들어와야만 싸움이 난다 (units/lakeLife.ts)
  roadGuard?: boolean; // 길 위 로드사이드 조우: 거리 6~7칸에 닿으면 전투 전 선제 선택창을 띄운다
  roadPrompted?: boolean; // 이미 거리 선제 선택을 마쳤는지
  outing?: boolean; // 외출 길목을 막고 선 무리: 제자리를 지키고, 먼저 덤비지 않고 거리 7칸에서 고르게 한다 (combat/outing.ts)
  feedingSecretId?: number; // 뒤틀린 식구 야간 배식 중 잠깐 모습을 드러낸 비밀 번호
  feedRevealUntil?: number; // 배식 후 다시 은신처로 숨는 시각
  seen?: PersonSighting; // 마지막으로 알아챈 사람 (units/perception.ts). units/foes.ts seenLead가 읽어 찾아가거나 비켜 간다
  shoutedAt?: number; // 이 위험을 보고 누가 마지막으로 외친 때 (기록창에 고함을 남기는 간격, units/perception.ts)
}

/** 알아챈 방법: 눈으로 봤다 / 아주 가까워 기척으로 느꼈다 / 본 사람이 외쳐서 전해 들었다 (units/perception.ts) */
export type SenseHow = 'sight' | 'near' | 'told';

/** 주민이 알아챈 위험 (units/perception.ts). 적을 가리키는 번호가 없어서 종류·이름·자리로 기억한다 */
export interface ThreatMemory {
  kind: Foe['kind'];
  name: string; // 화면에 쓰는 이름 ("뒤틀린 자", "들개")
  hostile: boolean; // 알아챈 그때 사나웠나 (aggr·provoked)
  x: number;
  y: number;
  at: number; // 마지막으로 알아챈 때 (G.mins)
  until: number; // 이때까지 기억한다
  how: SenseHow;
}

/** 적이 알아챈 사람 (units/perception.ts) */
export interface PersonSighting {
  key: string; // 'P' 또는 'N:' + 주민 id
  x: number;
  y: number;
  at: number;
  until: number;
  how: SenseHow;
}

/**
 * 시체 (map/corpses.ts). 사람이 죽으면 그 자리에 쓰러진 채 남는다.
 * 식구가 끌고 가 묻거나, 연고가 없으면 경비병이 태운다. 아무도 오지 않으면 그대로 썩는다.
 */
export interface Corpse {
  id: number;
  x: number;
  y: number;
  name: string;
  job: string;
  cause: string; // "보온석 없는 겨울밤에" 같은 죽은 까닭
  at: number; // 죽은 시각 (G.mins)
  kind: 'person' | 'twisted'; // twisted = 죽은 뒤틀린 자의 갑옷과 그 속의 몸
  home: Building | null; // 식구가 사는 집 (치우러 올 사람)
  known: boolean; // 주인공이 이름을 아는 사람인지
  plan: 'bury' | 'burn' | 'guardBury' | 'collect' | 'none'; // 누가 어떻게 치울지 (bury = 식구가 묻는다, burn = 경비병이 태운다, guardBury = 성 안에서 연고 없이 죽은 뒤틀린 자를 경비병이 갑옷째 묻는다(갑옷은 타지 않는다), collect = 연방 관리가 실어 간다(귀금속 갑옷), none = 아무도 안 온다)
  claimAt: number; // 이 시각부터 치우러 온다
  look: { id: number; job: string; age: number; skin?: RGB; hair?: RGB; cloth?: RGB }; // 그림
  mat?: string; // 뒤틀린 자의 재질
  color?: RGB;
  handler?: number; // 치우러 오는 NPC id
  carrier?: number; // 끌고 가는 NPC id (-1이면 주인공이 들고 있음)
  dest?: Pos; // 끌고 갈 무덤 자리
  purse: number; // 품에 남은 돈 (뒤지면 나온다)
  searched?: boolean;
  gnawed?: boolean; // 들개가 뜯었다
  smeltDay?: number; // 주인공이 마지막으로 냄새를 맡은 날
  reportedAt?: number; // 일반 주민이 경비병에게 발견을 알린 시각 (G.mins)
}

export interface ConstructionSite {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  doorX: number;
  doorY: number;
  name: string;
  forGuard?: boolean;
  settlerIds: number[];
  startedAt: number;
  finishAt: number;
  carpenterId?: number;
  status: 'building' | 'done';
  houseIdx?: number;
}

/** 지도에 떨어진 물건 */
export interface Item {
  x: number;
  y: number;
  kind: 'coin' | 'knot' | 'good';
  id?: string;
  qty?: number;
  amt?: number;
  mat?: string;
}

/** 묻힐 차례를 기다리는 죽은 사람 */
export interface PendingGrave {
  name: string;
  job: string;
  graveDue?: number;
}

/** 변환 빛 (잠깐 동안 그 사람 주변이 빛난다) */
export interface Glow {
  n: Person | Foe; // 빛나는 사람 (적도 변환하면 빛난다)
  c: RGB;
  until: number; // 이 시각(G.mins)이 되면 꺼진다. 변환을 모으는 중이면 Infinity (끝날 때 직접 끈다)
  flash?: number; // 숙련자의 "잠깐 반짝": 이 실제 시각(performance.now) 뒤로는 그리지 않는다
}

/** 선택지 하나 */
export interface ChoiceOption {
  label: string;
  fn?: () => void;
  disabled?: boolean;
}

/** 한 달 보내기 진행 상황 */
export interface MonthRun {
  plan: string[];
  day: number;
  startDay: number;
  earned: number;
  knots: number;
  hurt: number;
  met: number;
}

/** 4번: 마을 내 비밀 은닉 · 여관 소문 수사 사건 */
export type SecretKind = 'twistedKin' | 'theftRing' | 'smuggle';
export type SecretClue = 'inn' | 'witness';
export type SecretStatus = 'hidden' | 'extorted' | 'covered' | 'reported';

export interface VillageSecret {
  id: number;
  kind: SecretKind;
  houseIdx: number; // 혐의 가구 (B 인덱스)
  culpritId: number; // 주동자 NPC id (도둑·밀수꾼·가장)
  culpritName: string;
  hiddenName?: string; // 숨겨진 식구 이름 (twistedKin)
  lootWhat?: string; // 훔친 품목 (theftRing)
  day: number; // 사건 발생 일차
  clues: SecretClue[]; // 모은 단서 ('inn' = 여관 소문, 'witness' = 집 앞·대화 추궁)
  status: SecretStatus;
  fedMeat: number; // 밤마다 몰래 먹인 고기 누적 수
  starveNights: number; // 고기가 떨어져 굶긴 밤 수
  feedPos?: [number, number]; // 뒤틀린 식구 야간 배식 외곽 은신처 좌표
  lastFeedDay?: number; // 마지막 야간 배식일 (사흘 주기)
  traceHint?: boolean; // 외곽에서 피 묻은 고기 보자기·발자국 흔적 발견 여부
}

/** 며칠 뒤 그 사람이 주인공에게 먼저 꺼낼 기억. kind는 data/dialogue 대사 묶음 이름 */
export type CallbackKind = 'dinner' | 'gift' | 'comfort' | 'hungerHelp' | 'coldHelp' | 'moneyHelp' | 'revived' | 'injuryAid';
export interface NpcCallback {
  kind: CallbackKind;
  item?: string; // 물건 id (선물·저녁·먹을 것)
  who?: string; // 괴로움의 원인이 된 사람 (위로)
  day: number; // 그 일이 있었던 날
  after: number; // 이 날부터 꺼낸다
}

/** 주인공이 알아낸 취향. 선물 반응과 식구의 귀띔으로 채워진다 */
export interface KnownTaste {
  loved?: string;
  liked: string[];
  disliked: string[];
}


/** 주인공이 만들어 놓은 나무 상자 (player/placeables.ts). 칸을 막고, 비어 있을 때만 다시 든다 */
export interface PlacedChest {
  i: number; // 놓인 칸 번호
  money: number;
  items: Record<string, number>;
}

/** 주인공이 놓은 작업 자리: 작업대·용광로 (player/placeables.ts, rules/smelting.ts).
 *  i는 가운데 칸이고, 양옆 한 칸씩 세 칸을 막는다. job은 용광로에 넣어 녹이는 중이거나 다 녹은 주괴:
 *  out = 나올 주괴 id, readyAt = 다 녹는 때(G.mins). 다 녹았는지는 G.mins와 readyAt만 비교해 안다 */
export interface PlacedMachine {
  i: number;
  kind: 'workbench' | 'furnace';
  job?: { out: string; readyAt: number };
}

/** 가축 보유 가구 옆에 지어지는 마굿간·닭장 구역 */
export interface BarnSite {
  homeIdx: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 소/양이 있으면 큰 마굿간, 닭만 있으면 작은 닭장 */
  big: boolean;
  /** 축사 건물의 B 인덱스 (저장 불러오기 때 같은 순서로 다시 세운다) */
  bid?: number;
  /** 목수가 지어 준 주인공 축사: 문이 Farm 헛간 워프 방(map.ts BARN_ROOM)으로 이어진다 */
  warp?: boolean;
  /** 마을 집 축사가 쓰는 헛간 방 번호 (map.ts VILLAGE_BARN_ROOMS). 방이 모자라 벽 상자로 섰으면 없다 */
  room?: number;
  /** 주인공 외양간의 쪽 (village/homeWorks.ts). 없으면 왼쪽(BARN_LOTS[0]). 'R'은 오른쪽(BARN_LOTS[1]) */
  side?: 'L' | 'R';
}

/** 목수에게 맡길 수 있는 주인공 집 공사 (village/homeWorks.ts HOME_WORKS) */
export type HomeWorkKind = 'barnLeft' | 'barnRight';
/** 주인공이 목수에게 맡긴 집 공사 하나 (village/homeWorks.ts orderHomeWork). 옛 저장의 barnOrder는 barnLeft로 읽는다 */
export interface HomeOrder {
  kind: HomeWorkKind;
  /** 같은 공사를 여러 곳에 하는 경우의 자리 (외양간 증축의 왼쪽·오른쪽 등, 뒤 단계) */
  slot?: number;
  startedAt: number;
  finishAt: number;
  carpenterId: number;
}

/** 마을에 실제로 배치되어 거닐고 번식하며 산물을 내는 가축 한 마리 */
export interface FarmAnimal {
  id: number;
  homeIdx: number;
  kind: LivestockKind;
  x: number;
  y: number;
  facing: 1 | -1;
  bornDay: number;
  readyDay: number;
  hasProduct: boolean;
  fedDay?: number;
  /** 주인공 외양간 가운데 어느 쪽에 사는지. 없으면 왼쪽 */
  barnSide?: 'L' | 'R';
}

export type DramaKind = 'quarrel' | 'brawl' | 'leaked' | 'sided' | 'confront' | 'jealous' | 'apology' | 'reconcile' | 'avoid';
/** 잃은 몸 한 군데와 그렇게 된 사연 */
/** 강한 기억 하나가 성향 하나를 옮긴 기록. 드워프의 핵심 기억처럼 어느 값이 몇에서 몇으로 갔는지 남긴다 */
export interface TraitShift {
  trait: TraitName;
  from: number;
  to: number;
  day: number;
  feel: Feel;
  causeId?: number;
}

export interface Scar {
  part: string;
  day: number;
  cause?: string;
}

/** 마을 연대기 한 줄. causeId로 앞선 일과 이어져 원인 → 결과 사슬이 된다 */
/** 연대기 역할: 한 쪽·상대·주선한 사람·얽힌 다른 사람 (village/chronicleText.ts) */
export type ChronicleRole = 'actor' | 'target' | 'mediator' | 'partner';

export interface ChronicleEntry {
  id: number;
  day: number;
  kind: string;
  text: string;
  who: number[];
  houses: number[];
  causeId?: number;
  /** 사건 구조화(village/chronicleText.ts): 문장 틀 이름. 있으면 볼 때 roles·place를 틀에 끼운다. 없으면 text 그대로 */
  tpl?: string;
  /** 역할별 사람 id (주인공은 PLAYER_ID) */
  roles?: Partial<Record<ChronicleRole, number>>;
  /** 틀의 사람 아닌 빈칸(집 이름·물건·직업·부위 등)과, 기록할 때의 역할 이름(지도에서 빠진 사람을 위해) */
  vars?: Record<string, string>;
  /** 일이 난 곳의 이름 (rules/wayfinding placeLabelNear 등) */
  place?: string;
  playerHeard?: { day: number; from?: number };
  playerWitnessed?: true;
  /** 주인공이 소리만 들은 날(누가 왜인지는 모른다). 연대기 창에 이름 없는 줄로 보인다 (village/chronicleText.ts) */
  playerNoise?: number;
}

/** 주인공 인생 연대기 한 줄 (village/playerLife.ts). 마을 연대기에 없는 주인공만의 일 */
export interface LifeMoment {
  day: number;
  kind: 'self' | 'body' | 'bond' | 'refuse' | 'fight' | 'home' | 'loss' | 'end';
  /** 빈 글이면 보이지 않는다 (이 기록이 생기기 전 저장의 옛일) */
  text: string;
  /** 평생 한 번만 적는 일의 이름 */
  key?: string;
  /** 글 대신 보여 줄 마을 연대기 줄 (가까운 사람의 죽음) */
  ref?: number;
  /** 이 일을 부른 연대기 줄과, 그때 다음에 쓸 연대기 번호: 그 뒤에 이어진 줄만 뒷일로 붙인다 */
  causeId?: number;
  since?: number;
}

/** 따지러 가는 일: 왜곡 소문의 출처(rumor)나 연인 곁의 경쟁자(jealous) */
export interface Confront {
  targetId: number;
  why: 'rumor' | 'jealous' | 'revenge' | 'apologize' | 'repay' | 'due'; // due = 죽은 사람의 값을 받으러 간다 (village/wants.ts)
  rumorId?: number;
  causeId?: number | null; // 기억에서 찾은 원인. null이면 기록이 없는 기억이다
  /** 소문을 거슬러 올라간 횟수 (엉뚱한 사람을 찾아가면 한 칸 더 거슬러 간다) */
  hops: number;
  until: number;
}

export interface DramaState {
  kind: DramaKind;
  otherId: number;
  until: number;
  causeId?: number;
}

export type MysteryArchetype = 'grudge' | 'ambition' | 'secret';

export interface MysteryState {
  stage: 0 | 1 | 2 | 3 | 4;
  archetype: MysteryArchetype;
  culpritId: number;
  motive: string;
  weaponTrace: string;
  alibiGap: string;
  suspectIds: number[];
  falseSuspectId?: number;
  nearNoticed: boolean;
  enteredPrompted?: boolean;
  inspectedScene: boolean;
  askedSmithOrDepot: boolean;
  askedInn: boolean;
  stage3At?: number;
  agitated: boolean;
  evidenceName?: string;
  /** 마법사 사건 누명 소문을 주인공이 거슬러 올라 찾아낸 퍼뜨린 사람 (village/rumorTruth.ts). 진행 단계는 바꾸지 않는다 */
  slanderSourceId?: number;
  foreignPlotClue: boolean;
  confessedInCombat?: boolean;
}

export type RumorTopic = 'brawl' | 'quarrel' | 'secretLeak' | 'theft' | 'twistedKin' | 'smuggle' | 'other';
export interface VillageRumor {
  chronicleId?: number;
  id: number;
  day: number;
  mins: number;
  topic: RumorTopic;
  actorId?: number;
  targetId?: number;
  houseIdx?: number;
  secretId?: number;
  distortion: 0 | 1 | 2;
  /** 누가 누구에게서 들었나: 듣는 이 id → 건넨 이 id (2단계: 왜곡 역추적) */
  toldBy?: Record<number, number>;
  /** 이 소문을 흉흉하게 부풀린 사람 */
  distortedBy?: number;
  /** 당사자가 이미 귀띔을 받아 출처를 캐기 시작했다 */
  traced?: boolean;
  heardBy: number[];
  playerHeard?: { day: number; from?: number };
  /** 소문 ⑤: 당사자나 처음 본 사람이 주인공에게 아니라고 했다 (village/rumorTruth.ts) */
  refuted?: { by: number; day: number };
  /** 소문 ⑤: 주인공이 출처를 거슬러 오르는 중. ask = 다음에 물을 사람, found = 부풀린 사람, deadEnd = 더 못 오름 */
  playerTrace?: { ask?: number; found?: number; deadEnd?: boolean; hops: number };
  t: string;
}
