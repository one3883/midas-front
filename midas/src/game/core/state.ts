// 게임 진행 중에 계속 바뀌는 값들을 한곳에 모은 상자.
//
// 왜 G라는 객체 하나에 모았나?
// 파일을 나누면, 다른 파일에서 `let mins`를 직접 바꿀 수 없다 (import한 변수는 읽기 전용).
// 그래서 바뀌는 값은 G 안에 넣고 `G.mins += 2`처럼 고친다.
// 배열·객체처럼 안쪽만 바뀌는 것(glowers 등)은 따로 export해도 된다.

import type { Outing } from '../combat/outing';
import type { RestoreState } from '../prologue/restore';
import type { HallDungeon } from '../village/hallDungeon';
import type { EternalState } from '../village/eternal';
import type { QuestBoard } from '../village/questBoard';
import type { QuestErrands } from '../village/questErrands';
import type { SouthwestPosts } from '../village/southwestPosts';
import type { ArtisanMood, Expedition, KnightTrip, PartyTrip, PartyTale, FestivalState, BarnSite, HomeOrder, ChronicleEntry, LifeMoment, ConstructionSite, Corpse, CraftedRelic, Dish, HomeSupper, FarmAnimal, Foe, PlacedChest, PlacedMachine, Glow, Item, LaborJob, MonthRun, MysteryState, Npc, PendingGrave, Person, RecentEvent, SupplyCrisis, VillageRumor, VillageSecret } from './types';

export const G = {
  partyCore: undefined as {
    held: number;
    stocked: number;
    playerSource?: 'bought' | 'hunted';
    scholarBought?: true;
  } | undefined,
  gameSeed: undefined as number | undefined,
  // ── 시간 ──
  mins: 2 * 1440 + 6 * 60, // 게임 시작부터 흐른 분. 1턴 = 2분
  tick: 0, // stepWorld가 불린 횟수
  lastHour: 5, // 시각 알림을 마지막으로 띄운 시

  // ── 플레이어 소지품 ──
  money: 20, // 닢
  pknots: 0, // 가진 핵
  pdew: 0, // 가진 사흘 이슬 (희귀 유물. 처음엔 없다)

  // ── 진행 상태 ──
  dead: false,
  paused: false, // 선택창·전투가 떠 있으면 세계가 멈춘다
  sel: null as Npc | Foe | null, // 지도에서 누른 대상
  inspected: null as string | null, // 지도에서 누른 칸 설명 (HTML)
  monthRun: null as MonthRun | null,

  // ── 세계에 있는 것들 ──
  npcs: [] as Npc[],
  foes: [] as Foe[],
  items: [] as Item[],
  pendingGraves: [] as PendingGrave[], // 옛 저장 호환용 (지금은 죽으면 시체가 남는다: corpses)
  corpses: [] as Corpse[], // 지도 위에 쓰러져 있는 시체 (map/corpses.ts)
  constructions: [] as ConstructionSite[], // 옛 저장에만 있다: 성 밖에 짓던 새집 (village/construction.ts)
  nextSiteId: 1,
  barns: [] as BarnSite[], // 가축 보유 가구 옆 마굿간·닭장 (village/livestock.ts)
  homeOrder: null as HomeOrder | null, // 목수에게 맡긴 주인공 집 공사 하나 (village/homeWorks.ts)
  dishes: [] as Dish[], // 여관에서 주문받아 나르고 먹는 음식 (village/dishes.ts)
  suppers: [] as HomeSupper[], // 집마다 오늘 차린 저녁상 (village/supper.ts)
  innServed: { day: -1, n: 0 }, // 그날 여관이 낸 그릇 수
  placedChests: [] as PlacedChest[], // 주인공이 놓은 나무 상자: 칸·돈·물건 (player/placeables.ts). 도둑은 노리지 않는다
  placedMachines: [] as PlacedMachine[], // 주인공이 놓은 작업대·용광로와 녹이는 중인 주괴 (player/placeables.ts, rules/smelting.ts). 도둑은 노리지 않는다
  depleted: {} as Record<number, number>, // 다 친 나무·광맥: 열쇠 칸 → 친 날. 되살아나면 지운다 (rules/gathering.ts)
  animals: [] as FarmAnimal[], // 실제 맵을 거니는 가축 (소·양·닭)
  nextAnimalId: 1,
  nextId: 0,

  // ── 자주 찾는 인물 (initPeople에서 채운다) ──
  pillar: null as unknown as Npc, // 등잔주의 기둥
  captain: null as Npc | null, // 경비대장
  students: [] as Npc[], // 플레이어와 함께 심판받는 아이 넷

  // ── 마을 형편 ──
  pillarSkip: true, // 기둥이 흙을 내지 않는다 (이미 죽었다)
  pillarDead: true, // 기둥은 심판 몇 달 전 살해당했다
  stonePrice: 2, // 보온석 하룻밤 값 (겨울에만 산다)
  weather: '맑음' as string, // 오늘 날씨 (core/time.ts Weather). 자정에 새로 정한다
  sleeping: false, // 주인공이 자는 중 (player/stamina.ts. 아침까지 시간을 흘리는 동안)
  passOut: false, // 새벽 2시에 쓰러졌다. 다음 stepWorld 맨 앞에서 처리한다
  lastCaravan: -99,
  lastTax: -99,
  lastHunt: -99,
  guardLostDay: -99,
  twDeadDay: -99,
  crematorUntil: -1, // 보온석 창고 지하 소각로가 불타고 있는 끝 시각 (G.mins)
  cmDay: -1, // 프롤로그 6장: 반 친구가 뒤틀리는 날 (prologue/classmate.ts)
  cmStage: 0, // 0 아직, 1 뒤틀려 문 앞에 있다, 2 집에 숨겼다, 3 끝
  claraDay: -1, // 프롤로그 6장: 클라라의 반 친구가 찾아오기 시작하는 날 → 동료가 된 날 (prologue/classmate.ts)
  claraStage: 0, // 0 아직, 1 찾아오는 중, 2 동료, 3 동료가 끝남 (뒤틀림)
  scholarStage: 0, // 프롤로그 7장 떠돌이 학자: 0 아직, 1 다가오는 중, 2 만남 (prologue/scholar.ts. 옛 대본에서는 숲의 왕의 핵을 구하는 중)
  scholarId: -1,
  scholarDay: -1, // 오른팔이 이름을 불렀다고 학자에게 알린 날 (이레 뒤 원리를 듣는다, prologue/scholar.ts)
  forestKingDeadDay: -99, // 숲의 왕이 마지막으로 쓰러진 날 (units/forestKing.ts, 10일 뒤 다시 선다)
  reportUntil: -1, // 이 시각까지 경비·기사가 뒤틀린 너를 멀리서도 쫓는다 (누가 초소에 신고했다)

  // ── 마법사 살해 사건 (village/mystery.ts) ──
  culprit: null as unknown as Npc, // 진범 NPC
  clues: [] as string[], // 모은 단서: start, scene, grudge, chisel, erased
  mysteryEnd: '', // 결말: told(경비대장 고발) | revenge(옛 저장에만 있다) | silent(도주 방조) | blackmail(약점 거래·배후 추적) | gone(범인이 먼저 사라짐)
  eraseDay: -1, // 이 날 아침 중앙주가 "없던 일"로 만든다
  mystery: null as MysteryState | null, // 판마다 달라지는 범인·단서·4단계 수사 상태

  // ── 깊이 아는 이웃 (village/confidants.ts) ──
  confidants: [] as number[], // 명단에 든 사람 id (시뮬레이션 자리 8개. 고정 자리 4개는 나중에 정한다)
  confidantStart: -1, // 마을 생활을 시작한 날. 이날부터 14일 동안 인연을 지켜본다
  careDay: -1, // NPC가 주인공에게 먹을 것을 쥐여 준 횟수를 센 날 (village/npcCare.ts)
  careGives: 0, // 그날 마을 전체에서 쥐여 준 횟수 (하루 2번까지)
  lastRemarkMins: -9999, // 마지막으로 누가 먼저 말을 건 시각 (너무 잦지 않게)
  morningGossipDay: -1, // 아침 한마디를 들은 날 (마을 전체 하루 한 번. village/npcCare.ts)
  lastChatterLogMins: -9999, // 주민의 평소 수다를 마지막으로 목격 기록에 남긴 시각
  lastRoadEncounterMins: -9999, // 마지막 길 위 조우 시각 (공통 24시간 쿨타임)
  lastRoadEncounterKind: '', // 직전 길 위 조우 유형 (연속 중복 금지)
  lastRoadVisitorDay: -99, // 마지막 외지인 방문객 아침 판정/배치 일차 (하루 최대 1팀)
  lastRoadTraceMins: -9999, // 마지막 외곽 물리적 흔적 발견 시각 (쿨타임)
  recent: [] as RecentEvent[], // 마을에 최근 일어난 일 (village/recent.ts). 며칠 동안 대사·말풍선이 된다
  introVisitorDone: false, // 시작 직후 소식 전하는 이웃 방문 이벤트 완료 여부 (village/events.ts)

  // ── 마을 경제 (village/farmEconomy.ts · tradeEconomy.ts) ──
  laborJobs: [] as LaborJob[],
  nextLaborId: 1,
  econInit: false,
  artisanStockSeeded: undefined as boolean | undefined,
  shortage: {} as Record<string, number>, // 품목별 품귀 단계 (0=보통, 1=부족 +50%, 2=극심 ×2)
  crisis: null as SupplyCrisis | null, // 현재 진행 중인 공급 위기 사건
  lastCrisisDay: -99,
  artisanMood: null as ArtisanMood | null, // 장인 변환 충동 · 유물 제작 상태 머신
  lastMoodDay: -99,
  craftedRelics: {} as Record<string, CraftedRelic>,
  wholePressure: {} as Record<number, import('./types').WholePressure>,
  familyRelics: [] as import('./types').FamilyRelic[],
  storeRelics: null as import('./types').StoreRelic[] | null, // 잡화점 진열품 가운데 식구의 몸이 아닌 것. null = 새 판이라 아직 첫 진열을 하지 않았다 (village/relicTrade.ts)
  relicOrigins: {} as Record<string, import('./types').RelicWhy>, // 팔로 만든 유물의 내력: 유물 종류 → 까닭 (rules/relicOrigin.ts). 옛 저장에는 없다
  teller: undefined as { day?: number; home?: { day: number; id: number } } | undefined, // 이야기꾼이 마지막으로 나선 날, 마지막으로 온몸을 바꾼 집 (village/storyBeat.ts). 새 판은 {}, 옛 저장에는 없다
  nextSettlers: undefined as number | undefined, // 다음 이주민이 오는 날 (village/visitors.ts)
  restore: null as RestoreState | null, // 본편 클라라 되돌리기: 학자의 계절 주문과 바친 개수 (prologue/restore.ts)
  hallDungeon: null as HallDungeon | null, // 회관 비밀 벽과 던전: 쓰러뜨린 적과 비운 궤짝 (village/hallDungeon.ts). 옛 저장에는 없다
  swPosts: null as SouthwestPosts | null, // 남서 구역의 적: 곁이라 살펴본 자리와 이긴 날 (village/southwestPosts.ts). 옛 저장에는 없다
  partyTrip: null as PartyTrip | null, // 토벌대 네 사람의 오늘 토벌 (village/questTrip.ts). 옛 저장에는 없다
  fieldBattles: undefined as import('../combat/fieldRow').FieldBattle[] | undefined,
  crewTrip: null as KnightTrip | null, // 주민 파티의 오늘 의뢰 (village/venture.ts). 옛 저장에는 없다
  loneTrip: null as KnightTrip | null, // 라그나의 오늘 의뢰 (village/venture.ts). 옛 저장에는 없다
  knightTrip: null as KnightTrip | null, // 철의 기사와 계약한 사람들의 오늘 의뢰 (village/knightTrip.ts). 옛 저장에는 없다
  partyTale: undefined as PartyTale | undefined, // 마지막 싸움의 대화용 기록 (village/questTrip.ts)
  questErrands: null as QuestErrands | null, // 오늘 게시판에 붙은 심부름 (village/questErrands.ts). 옛 저장에는 없다
  questBoard: null as QuestBoard | null, // 여관 게시판에서 맡은 의뢰 (village/questBoard.ts). 옛 저장에는 없다
  eternal: null as EternalState | null, // 이터널 던전: 이긴 계절, 누른 받침대, 열린 문 (village/eternal.ts). 옛 저장에는 없다
  outing: null as Outing | null, // 오늘의 외출: 도시락과 지금 자리 (combat/outing.ts). 옛 저장에는 없다
  festival: null as FestivalState | null, // 계절 축제 품평회 (village/festival.ts)
  expedition: null as Expedition | null, // 헌터·경비병 바깥 원정 (village/expedition.ts)
  lastExpeditionDay: 0,
  outerGathered: {} as Record<string, number>, // 바깥 지대별 주인공이 마지막으로 재료를 뒤진 날 (village/outerZones.ts)
  chronicle: [] as ChronicleEntry[], // 마을 연대기: 원인 → 결과 사슬 (village/chronicle.ts)
  nextChronicleId: 1,
  playerLife: [] as LifeMoment[], // 주인공 인생 연대기 (village/playerLife.ts). 옛 저장에는 없다
  chronicleArchive: [] as ChronicleEntry[], // 영구 기록: 240줄 창에서 밀려난 큰일 (village/chronicleStore.ts). 옛 저장에는 없다
  secrets: [] as VillageSecret[], // 4번: 마을 내 비밀 은닉 · 여관 소문 수사 사건
  nextSecretId: 1,
  rumorFeed: [] as VillageRumor[], // 1단계 창발: 목격자 기반 소문 전파 & 왜곡 저장소
  nextRumorId: 1,
  smuggleFavor: 0, // 은폐 조력으로 얻은 밀수·교단 특혜 횟수
  econStats: {
    harvested: 0,
    consumedMeals: 0,
    marketSold: 0,
    laborPaid: 0,
    craftedGoods: 0,
    tradedGoods: 0,
    servicePaid: 0,
    injuryFeesPaid: 0,
    exported: 0,
    taxCollected: 0,
    stipendPaid: 0,
  },

  // ── 기록용 ──
  glowLoggedDay: -1,
  envWarnAt: -999,
  lastDeadName: null as string | null,
  glowKid: null as Person | null, // 지금 심판받으며 빛나는 사람
  doorHp: {} as Record<number, number>, // 손상·파손된 건물 문 내구도 (타일 인덱스 → HP)
};

/** 지금 빛나는 사람들 (변환 중) */
export const glowers: Glow[] = [];
