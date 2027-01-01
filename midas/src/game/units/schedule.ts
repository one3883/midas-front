// 일과표: 직업과 시각에 따라 사람이 지금 무엇을 하고 어디로 가는지.
//
// 흐름: plan(n, 시각) → { key, label, zone } → resolve()가 zone을 실제 칸으로 바꿈 → retarget()이 길을 찾음

import { pick } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Npc, Plan, Pos } from '../core/types';
import { EXIT_E, EXIT_W, HERB_NODES, W, inWalls, bakeryH, clinicH, moatShoreT, townPatrolT, depot, doorsOut, fieldT, fishHouse, forestT, gateT, generalStore, guardH, indoor, innH, festivalJudgeT, fishingShoreT, guardFrontT, hallFrontT, lordH, marketT, squareT, millH, near, pass, patrolT, pillarField, pillarSide, porchArea, school, shopCounter, smithyH, swHuntT, tailorShopH, wasteT, B, BARN_LOTS, bidA, I, lodgeH, homeFloors, homeSleepSpot, jailT, publicFloors, teachSpot, workFloors, INN_LOFT } from '../map/map';
import { roadPath } from '../map/path';
import { POSTS } from '../map/southwestPosts';
import { P } from '../player/player';
import { SHOP_SHIFTS } from '../rules/shops';
import { theftPlanFor } from '../village/economy';
import { homeOrderLot } from '../village/homeWorks';
import { festivalPlanFor } from '../village/festival';
import { expeditionPlanFor, expeditionSpots } from '../village/expedition';
import { activeLaborJobOf, carryPlanFor, marketPlanFor, plotTilesOf } from '../village/farmEconomy';
import { feedSpotFor, twistedFeedPlanFor } from '../village/secrets';
import { isInjured, needsBedRest } from './body';
import { ESCORT_SPOTS, SELL_SPOT } from '../village/wagon';
import { CIRCLE_SPOTS, isLightningMage } from './lightningMage';
import { COOP_YARD, TELLER_SPOT } from '../map/townProps';
import { onHenDuty } from '../rules/schoolCoop';
import { DAYOFF_JOBS, FREE_KEYS, afterRoaming, choosePastime, homebound, isDayOff } from './leisure';
import { withdrawnToday } from './coping';
import { benchChoices, innSeatChoices, wantsBench } from './seats';
import { travelerPlanFor } from '../village/dishes';
import { boardSpotOf, isPartyMember, partyPlanFor, tripSpotOf } from '../village/questParty';
import { lonerPlanFor } from '../village/loner';
import { strollDay } from '../village/manorMaster';
import { supperPlanFor } from '../village/supper';
import { abroadPlan } from '../village/comingOfAge';
import { bondPlanFor, bondSpotOf, lessonPlanFor } from '../village/knightSchool';

/** 성 안의 약초가 돋는 자리 */
const townHerbs: Pos[] = HERB_NODES.filter((p) => inWalls(p.x, p.y)).map((p) => [p.x, p.y]);
/** 학자가 낮에 도는 자리: 남문에서 멀지 않은 길가의 약초. 적이 지키는 구역에는 닿지 않는다 */
const ROAD_HERB_REACH = 45;
const roadHerbs: Pos[] = HERB_NODES.filter((p) => !inWalls(p.x, p.y) && Math.max(Math.abs(p.x - gateT[0][0]), Math.abs(p.y - gateT[0][1])) <= ROAD_HERB_REACH
  && !POSTS.some(({ rect: [x0, y0, x1, y1] }) => p.x >= x0 - 3 && p.x <= x1 + 3 && p.y >= y0 - 3 && p.y <= y1 + 3)).map((p) => [p.x, p.y]);
const SLEEP: Plan = { key: 'sleep', label: '잠을 잔다', zone: 'bed' };
const NOON: Plan = { key: 'noon', label: '집에서 점심을 먹고 쉰다', zone: 'home' };
/** 가게가 열려 있는 점심때: 가게를 비우지 않고 1층 가게 방에서 끼니를 때운다 (쉬는 시간 놀거리로 빠지지 않게 noon 키를 쓰지 않는다) */
const shopNoon = (zone: string): Plan => ({ key: 'shopNoon', label: '가게를 지키며 점심을 먹는다', zone, wander: 1 });
const tavernDoor = innH.warp ? innH.warp.exit : innH.door;
const tavernFloorT = innH.floors.filter(([x, y]) => Math.abs(x - tavernDoor[0]) + Math.abs(y - tavernDoor[1]) >= 2);

/** 식구 번호 순서로 정한 제 잠자리 (침대 또는 빈 바닥). */
export function bedOf(n: Npc): Pos | undefined {
  const rank = G.npcs.reduce((k, m) => k + Number(m.home === n.home && m.id < n.id), 0);
  return homeSleepSpot(n.home, rank);
}
/** 숙소에 묵는 사람 가운데 몇째인가 */
const lodgeRank = (n: Npc) => G.npcs.reduce((k, m) => k + (m.lodger && m.id < n.id ? 1 : 0), 0);
/** 묵는 사람의 침대: 정거장 숙소부터 차고, 넘치면 중앙 여관 손님방에서 잔다 */
function guestBeds(n: Npc): Pos[] {
  const beds = [...(lodgeH?.beds ?? []), ...(innH.beds ?? []).slice(G.npcs.filter((m) => m.home.name === INN_LOFT).length)];
  return beds.length ? [beds[lodgeRank(n) % beds.length]] : lodgeH?.floors.length ? lodgeH.floors : marketT;
}

/** 직업별 기본 일과. h = 지금 시각 (0~24) */
function baseplan(n: Npc, h: number): Plan {
  const alone = lonerPlanFor(n, h); // 라그나 (village/loner.ts)
  if (alone) return alone;
  const party = partyPlanFor(n, h); // 토벌대 네 사람은 직업표 대신 제 일과 (village/questParty.ts)
  if (party) return party;
  switch (n.job) {
    case '학자': // 떠돌이 학자 (prologue/scholar.ts): 낮에는 성문 밖 길가의 약초 자리를 돌고, 아침저녁에는 집에 틀어박힌다
      if (h >= 8 && h < 17) return { key: 'survey', label: '[임시] 성 밖 길가를 돌며 풀을 살핀다', zone: 'roadHerbs', wander: 1 };
      if (h >= 6 && h < 21) return { key: 'study', label: '집에서 책 보따리를 뒤적인다', zone: 'home' };
      return SLEEP;
    case '농부':
      if (h >= 5 && h < 11) return { key: 'f1', label: '밭을 간다', zone: 'field', wander: 1 };
      if (h >= 11 && h < 14) return NOON;
      if (h >= 14 && h < 19) return { key: 'f2', label: '밭을 간다', zone: 'field', wander: 1 };
      if (h >= 19 && h < 21) return { key: 'eve', label: '장터에서 이웃과 수다를 떤다', zone: 'market', wander: 1 };
      return SLEEP;
    case '흙꾼':
      // 기둥이 죽어 흙이 더 늘지 않는다. 남은 흙을 긁어모아 옮기는 일만 남았다
      if (G.pillarDead) {
        if (h >= 6 && h < 11) return { key: 'c1', label: '남은 흙을 긁어모아 수레로 옮긴다', zone: 'field', wander: 1, free: 1 };
        if (h >= 11 && h < 14) return NOON;
        if (h >= 14 && h < 17) return { key: 'idle', label: '할 일이 없어 장터를 서성인다', zone: 'market', wander: 1 };
        if (h >= 17 && h < 21) return { key: 'eve', label: '장터에서 이웃과 수다를 떤다', zone: 'market', wander: 1 };
        return SLEEP;
      }
      if (G.pillarSkip) {
        if (h >= 7 && h < 19) return { key: 'idle', label: '오늘은 흙이 없다. 장터를 서성인다', zone: 'market', wander: 1 };
        return SLEEP;
      }
      if (h >= 6 && h < 8) return { key: 'wait', label: '마법사의 흙을 기다린다', zone: 'pside', wander: 1 };
      if (h >= 8 && h < 11) return { key: 'c1', label: '기름진 흙을 수레로 나른다', zone: 'field', wander: 1, free: 1 };
      if (h >= 11 && h < 14) return NOON;
      if (h >= 14 && h < 18) return { key: 'c2', label: '기름진 흙을 수레로 나른다', zone: 'field', wander: 1, free: 1 };
      if (h >= 18 && h < 21) return { key: 'eve', label: '장터에서 이웃과 수다를 떤다', zone: 'market', wander: 1 };
      return SLEEP;
    case '강꾼':
      // 강에는 해마다 여름 끝 강 원정 날에만 간다 (village/expedition.ts). 다른 날에는 성 안에서 돌손으로 짐을 나르는 품일을 한다
      if (h >= 6 && h < 11) return { key: 'w1', label: '돌손으로 성 안 밭에 흙짐을 나르는 품일을 한다', zone: 'field', wander: 1, free: 1 };
      if (h >= 11 && h < 14) return NOON;
      if (h >= 14 && h < 18) return { key: 'w2', label: '돌손으로 성 안 밭에 흙짐을 나르는 품일을 한다', zone: 'field', wander: 1, free: 1 };
      return SLEEP;
    case '상인':
      if (n.shift) return shopPlan(n, h);
      if (h >= 6 && h < 20) return { key: 'sell', label: '장터에서 물건을 판다', zone: 'market', wander: 1 };
      return SLEEP;
    case '방앗간 주인':
    case '방앗간 일꾼':
      if (h >= 6 && h < 11) return { key: 'mill1', label: '방앗간에서 곡식을 빻는다', zone: 'mill', wander: 1 };
      if (h >= 11 && h < 14) return shopNoon('mill');
      if (h >= 14 && h < 18) return { key: 'mill2', label: '방앗간에서 자루를 정리한다', zone: 'mill', wander: 1 };
      if (h >= 18 && h < 21) return { key: 'eve', label: '장터에서 이웃과 수다를 떤다', zone: 'market', wander: 1 };
      return SLEEP;
    case '여관 주인':
    case '조리사':
      if (h >= 6 && h < 14) return { key: 'inn1', label: '여관 주방과 객실을 돌본다', zone: 'inn', wander: 1 };
      if (h >= 14 && h < 16) return { key: 'rest', label: '잠시 숨을 돌린다', zone: 'inn' };
      if (h >= 16 && h < 22) return { key: 'inn2', label: '여관 손님에게 식사를 내온다', zone: 'inn', wander: 1 };
      return SLEEP;
    case '제빵사':
      if (h >= 5 && h < 14) return { key: 'bake', label: '빵집 화덕에서 빵을 굽는다', zone: 'bakery', wander: 1 };
      if (h >= 14 && h < 18) return { key: 'rest', label: '집에서 재료 장부를 본다', zone: 'home' };
      if (h >= 18 && h < 21) return { key: 'eve', label: '여관 손님과 이야기를 나눈다', zone: 'inn', wander: 1 };
      return SLEEP;
    case '대장장이':
      if (h >= 7 && h < 12) return { key: 'forge1', label: '대장간에서 농기구와 쇠를 두드린다', zone: 'smithy', wander: 1 };
      if (h >= 12 && h < 14) return shopNoon('smithy');
      if (h >= 14 && h < 18) return { key: 'forge2', label: '대장간 모루 앞에서 수리한다', zone: 'smithy', wander: 1 };
      if (h >= 18 && h < 21) return { key: 'eve', label: '여관에서 하루를 푼다', zone: 'inn', wander: 1 };
      return SLEEP;
    case '목수 겸 수레공':
      if (h >= 7 && h < 11) return { key: 'wood1', label: '집 앞 마당에서 수레와 나무를 깎는다', zone: 'home', wander: 1 };
      if (h >= 11 && h < 14) return NOON;
      if (h >= 14 && h < 18) return { key: 'wood2', label: '마을 집과 울타리를 살펴본다', zone: 'houses', wander: 1, free: 1 };
      if (h >= 18 && h < 21) return { key: 'eve', label: '장터에서 이웃과 수다를 떤다', zone: 'market', wander: 1 };
      return SLEEP;
    case '재봉사':
      if (h >= 9 && h < 12) return { key: 'sew1', label: '직물점에서 옷과 가방을 짓는다', zone: 'tailor', wander: 1 };
      if (h >= 12 && h < 14) return shopNoon('tailor');
      if (h >= 14 && h < 18) return { key: 'sew2', label: '직물점에서 천과 가죽을 마름질한다', zone: 'tailor', wander: 1 };
      if (h >= 18 && h < 21) return { key: 'eve', label: '장터에서 이웃과 수다를 떤다', zone: 'market', wander: 1 };
      return SLEEP;
    case '숲 사냥꾼':
      if (h >= 6 && h < 12) return { key: 'forage1', label: '혼자 남서쪽 가을빛 구릉을 돌며 사나운 짐승을 사냥한다', zone: 'swHunt', wander: 1, duty: 1 };
      if (h >= 12 && h < 14) return NOON;
      if (h >= 14 && h < 18) return { key: 'forage2', label: '여관과 장터에 사냥감을 넘긴다', zone: 'market', wander: 1, duty: 1 };
      if (h >= 18 && h < 21) return { key: 'eve', label: '여관에서 이야기를 듣는다', zone: 'inn', wander: 1 };
      return SLEEP;
    case '약초꾼': // 약초꾼의 집 네 사람 (village/oddHouse.ts). 장터에는 나오지 않는다
      if (h >= 6 && h < 11) return { key: 'herb1', label: '[임시] 풀밭을 돌며 약초를 캔다', zone: 'herbs', wander: 1, free: 1 };
      if (h >= 11 && h < 14) return NOON;
      if (h >= 14 && h < 18) return { key: 'herb2', label: '[임시] 집에서 약초를 다듬는다', zone: 'home', wander: 1 };
      return h >= 18 && h < 21 ? { key: 'rest', label: '집에서 쉰다', zone: 'home' } : SLEEP;
    case '기사 견습': // 유디트 (village/townRoles.ts). 기사 일과를 따라 돌고 아침에 칼을 익힌다
      if (h >= 7 && h < 11) return { key: 'patrol', label: '[임시] 마당에서 검을 휘두른다', zone: 'home', wander: 1 };
      if (h >= 11 && h < 14) return NOON;
      if (h >= 14 && h < 18) return { key: 'patrol', label: '[임시] 기사를 따라 마을을 돈다', zone: 'townPatrol', wander: 1, free: 1, duty: 1 };
      return h >= 18 && h < 21 ? { key: 'rest', label: '집에서 쉰다', zone: 'home' } : SLEEP;
    case '의원':
      if (h >= 8 && h < 12) return { key: 'med1', label: '의원에서 약초를 달이고 환자를 본다', zone: 'clinic', wander: 1 };
      if (h >= 12 && h < 14) return shopNoon('clinic');
      if (h >= 14 && h < 20) return { key: 'med2', label: '의원 문을 열고 아픈 사람을 맞는다', zone: 'clinic', wander: 1 };
      return SLEEP;
    case '운반꾼':
      if (h >= 6 && h < 11) return { key: 'haul1', label: '방앗간과 장터 사이 짐을 나른다', zone: 'market', wander: 1 };
      if (h >= 11 && h < 14) return NOON;
      if (h >= 14 && h < 18) return { key: 'haul2', label: '들판과 가게의 짐수레를 민다', zone: 'townPatrol', wander: 1, free: 1 };
      if (h >= 18 && h < 21) return { key: 'eve', label: '장터에서 소식을 듣는다', zone: 'market', wander: 1 };
      return SLEEP;
    case '농사 품꾼':
      if (h >= 6 && h < 11) return { key: 'idle', label: '품일할 밭을 찾아 장터와 밭가를 돈다', zone: 'market', wander: 1 };
      if (h >= 11 && h < 14) return NOON;
      if (h >= 14 && h < 18) return { key: 'idle', label: '일손이 모자란 농가를 찾는다', zone: 'field', wander: 1, free: 1 };
      if (h >= 18 && h < 21) return { key: 'eve', label: '장터에서 이웃과 수다를 떤다', zone: 'market', wander: 1 };
      return SLEEP;
    case '영주':
    case '세금 실무자':
      if (h >= 8 && h < 12) return { key: 'lord1', label: n.job === '영주' ? '관저에서 주 정무를 본다' : '세금 장부와 봉급 내역을 정리한다', zone: 'lord', wander: 1 };
      if (h >= 12 && h < 14) return NOON;
      if (h >= 14 && h < 18) return { key: 'lord2', label: n.job === '영주' ? '마을을 둘러보며 민심을 살핀다' : '관저와 장터 시세를 살핀다', zone: n.job === '영주' ? 'townPatrol' : 'lord', wander: 1 };
      if (h >= 18 && h < 21) return { key: 'rest', label: '영주 집에서 저녁을 보낸다', zone: 'home' };
      return SLEEP;
    case '영주의 딸': // 셀린 (village/lordDaughter.ts). 아버지가 깨기 전에 나와 어두워져야 들어간다. 쉬는 시간 열쇠를 쓰지 않아 놀거리나 저녁상으로 빠지지 않는다
      if (h >= 5 && h < 9) return { key: 'stroll1', label: '[임시] 이른 광장을 거닌다', zone: 'square', wander: 1 };
      if (h >= 9 && h < 11) return { key: 'stroll2', label: '[임시] 직물점에서 천을 구경한다', zone: 'tailor', wander: 1 };
      if (h >= 11 && h < 13) return { key: 'stroll3', label: '[임시] 빵집에서 끼니를 때운다', zone: 'bakery', wander: 1 };
      if (h >= 13 && h < 15.5) return { key: 'stroll4', label: '[임시] 호숫가를 거닌다', zone: 'moat', wander: 1 };
      if (h >= 15.5 && h < 17) return { key: 'pause', label: '[임시] 길가에 잠깐 서 있다', zone: 'guardFront' }; // 호수에서 한 시간 남짓 걷는다. 늦게 떠나면 닿기 전에 돌아선다
      if (h >= 17 && h < 20) return { key: 'linger', label: '[임시] 회관 문 앞을 서성인다', zone: 'hallFront', wander: 1 };
      return h >= 20 && h < 21 ? { key: 'indoors', label: '[임시] 조용히 방으로 들어간다', zone: 'home' } : SLEEP;
    case '경비병':
      if (n.shift === 'day') {
        if (h >= 6 && h < 18) return { key: 'patrol', label: '분지 경계를 돈다', zone: 'patrol', wander: 1, free: 1, duty: 1 };
        if (h >= 18 && h < 22) return { key: 'rest', label: '집에서 쉰다', zone: 'home' };
        return SLEEP;
      }
      if (h >= 18 || h < 6) return { key: 'gate', label: '서쪽 길목을 지킨다', zone: 'gate', wander: 1, duty: 1 };
      if (h >= 6 && h < 7) return { key: 'rep', label: '초소에 보고한다', zone: 'guard', wander: 1 };
      if (h >= 17 && h < 18) return { key: 'rep2', label: '초소로 나간다', zone: 'guard', wander: 1 };
      return SLEEP;
    case '교사':
      if (h >= 7 && h < 15) return { key: 'teach', label: '빈 교실에서 다음 수업을 준비한다', zone: 'tdesk' };
      if (h >= 15 && h < 21) return { key: 'rest', label: '집에서 쉰다', zone: 'home' };
      return SLEEP;
    case '학생':
      if (h >= 8 && h < 14) return { key: 'study', label: !n.mat.startsWith('아직') ? '학교 뒷정리를 돕는다' : '책상에 앉아 손끝 감각을 익힌다', zone: 'desk' };
      if (onHenDuty(n.id, dayOf(), h, G.weather)) return { key: 'hens', label: '학교 닭장에서 닭들에게 모이를 뿌린다', zone: 'coop', wander: 1 };
      if (h >= 14 && h < 19) return { key: 'play', label: '집 근처를 거닌다', zone: 'play', wander: 1 };
      return SLEEP;
    case '헌터':
      if (h >= 4 && h < 17) return { key: 'hunt', label: '서쪽 황무지를 뒤진다', zone: 'waste', wander: 1, duty: 1 };
      if (h >= 17 && h < 20) return { key: 'eve', label: '장터에서 굳은 몸 값을 묻는다', zone: 'market', wander: 1 };
      return SLEEP;
    case '보온석 관리인':
      if (h >= 7 && h < 17) return { key: 'depot', label: '겨울에 쓸 보온석에 볕을 먹인다', zone: 'depot', wander: 1 };
      if (h >= 17 && h < 21) return { key: 'round', label: '집집마다 보온석을 돌린다', zone: 'houses', wander: 1, free: 1 };
      return SLEEP;
    case '현자':
      if (h >= 6 && h < 7.5 && !G.pillarSkip) return { key: 'transform', label: '세포를 기름진 흙으로 바꾼다', zone: 'pfield' };
      if ((h >= 7.5 && h < 17) || (h >= 6 && h < 7.5))
        return { key: 'rest', label: G.pillarSkip ? '내려온 마법사의 집에 누워 있다. 오늘은 흙이 나오지 않았다' : '내려온 마법사의 집에서 쉰다', zone: 'home' };
      if (h >= 17 && h < 19 && !G.pillarSkip) return { key: 'porch', label: '집 앞에 앉아 분지를 내다본다', zone: 'porch' };
      return SLEEP;
    case '상단 호위':
      if (n.departAt && G.mins >= n.departAt) return { key: 'exitW', label: '상단을 이끌고 무역주 쪽으로 돌아간다', zone: 'exitW', duty: 1 };
      return { key: 'cv', label: '상단 짐을 지킨다', zone: 'wagon', wander: 1, duty: 1 };
    case '무역주 상인':
      if (n.departAt && G.mins >= n.departAt) return { key: 'exitW', label: '무역주 쪽으로 돌아간다', zone: 'exitW' };
      if (h >= 21 || h < 6) return { key: 'cvs', label: '짐수레 곁에서 잔다', zone: 'wares' };
      return { key: 'cvt', label: '무역주 물건과 유물을 판다', zone: 'wares', wander: 1 };
    case '점술사': // 정거장 숙소에 묵는 외지인. 저녁은 여관에서 먹는다 (village/fortune.ts)
      if (h >= 21 || h < 6) return { key: 'sleep', label: '정거장 숙소에서 잔다', zone: 'lodge' };
      if (h >= 8 && h < 20) return { key: 'fortune', label: '천막 앞에서 구슬을 들여다본다', zone: 'teller' };
      return { key: 'eve', label: '광장을 거닌다', zone: 'square', wander: 1 };
    case '기사':
      if (n.departAt && G.mins >= n.departAt) return { key: 'exitW', label: '말을 몰아 중앙주 쪽으로 돌아간다', zone: 'exitW' };
      if (h >= 21 || h < 6) return n.outsider ? { key: 'sleep', label: '초소에서 밤을 보낸다', zone: 'guard' } : SLEEP; // 연방에서 돌아온 반 친구는 제 집에서 잔다
      if (n.mode === 'hunt') return { key: 'hunt', label: '뒤틀린 것을 찾아 황무지를 뒤진다', zone: 'waste', wander: 1, duty: 1 };
      return { key: 'patrol', label: '말을 타고 마을을 둘러본다', zone: 'patrol', wander: 1, free: 1, duty: 1 };
    case '연방 관리':
      // 귀금속 갑옷을 두른 시신을 거두러 왔다 (map/corpses.ts). 그 일이 끝났거나 못 하게 되면 돌아간다
      return { key: 'exitW', label: '빈 수레를 끌고 돌아간다', zone: 'exitW' };
    case '징세관':
      if (n.departAt && G.mins >= n.departAt) return { key: 'exitW', label: '장부를 들고 돌아간다', zone: 'exitW' };
      if (h >= 8 && h < 18) return { key: 'tax', label: '집집마다 주세를 걷는다', zone: 'houses', wander: 1, free: 1 };
      return { key: 'sleep', label: '초소에서 잔다', zone: 'guard' };
    case '경비대장':
      if (n.arrest) return { key: 'arrest', label: '무단 침입자를 잡으러 간다', zone: 'guard' };
      if (h >= 7 && h < 19) return { key: 'patrol', label: '경비대를 감독하며 마을을 돈다', zone: 'patrol', wander: 1, free: 1, duty: 1 };
      return SLEEP;
    case '잡화점 주인':
    case '잡화점 안주인':
    case '잡화점 아들':
      return shopPlan(n, h);
    case '현자 가문':
      if (h >= 7 && h < 11) return { key: 'heir', label: '내려온 마법사의 집을 지킨다. 아무에게도 머리를 숙이지 않는다', zone: 'home' };
      if (h >= 11 && h < 17) return NOON;
      if (h >= 17 && h < 20) return { key: 'porch', label: '할아버지가 앉던 자리에 앉아 분지를 내다본다', zone: 'porch' };
      return SLEEP;
    case '마법사':
      // 전기 재질인 쪽은 앞마당 마법진 가에서 번개를 부른다 (units/lightningMage.ts)
      if (isLightningMage(n) && h >= 6 && h < 22 && !(h >= 11 && h < 13)) return { key: 'bolt', label: '저택 앞마당 마법진에 번개를 부른다', zone: 'circle' };
      if (h >= 6 && h < 11) return { key: 'study', label: '첨탑 서재에서 낯선 재질의 기록을 들여다본다', zone: 'home' };
      if (h >= 11 && h < 13) return NOON;
      if (h >= 13 && h < 17) return { key: 'relicTalk', label: '장터에서 유물과 낯선 빛깔의 소문을 묻는다', zone: 'market', wander: 1, free: 1 };
      if (h >= 17 && h < 22) return { key: 'study', label: '저택 등불 아래에서 기록을 정리한다', zone: 'home' };
      return SLEEP;
    case '당주': { // 멜키오르 (village/manorMaster.ts). 쉬는 시간 열쇠를 쓰지 않아 놀거리로 빠지지 않는다
      if (strollDay(dayOf())) {
        if (h >= 13 && h < 15.5) return { key: 'stroll1', label: '[임시] 장터를 느긋하게 둘러본다', zone: 'market', wander: 1 };
        if (h >= 15.5 && h < 17.5) return { key: 'stroll2', label: '[임시] 회관 앞을 거닌다', zone: 'hallFront', wander: 1 };
      }
      if (h >= 8 && h < 12) return { key: 'study', label: '[임시] 저택에서 오래된 기록을 읽는다', zone: 'home' };
      if (h >= 12 && h < 18) return { key: 'manor', label: '[임시] 저택 안을 거닌다', zone: 'home', wander: 1 };
      return h >= 18 && h < 23 ? { key: 'manor2', label: '[임시] 저택에서 조용히 저녁을 보낸다', zone: 'home' } : SLEEP;
    }
    case '마법사 제자':
      if (h >= 6 && h < 12) return { key: 'study', label: '스승의 기록을 베껴 쓴다', zone: 'home' };
      if (h >= 12 && h < 13) return NOON;
      if (h >= 13 && h < 18) return { key: 'study', label: '첨탑에서 바꾼 몸을 움직이는 법을 익힌다', zone: 'home', wander: 1 };
      return SLEEP;
    case '의수 장인':
      if (h >= 7 && h < 8) return { key: 'prep', label: '의수상점 문을 열기 전에 증기 기관에 불을 넣는다', zone: 'home' };
      if (h >= 8 && h < 12) return { key: 'limb1', label: '의수상점 작업대에서 쇠 손가락 마디를 맞춘다', zone: 'home', wander: 1 };
      if (h >= 12 && h < 13) return NOON;
      if (h >= 13 && h < 19) return { key: 'limb2', label: '갑옷 받침 사이에서 쇠 팔 관절을 손본다', zone: 'home', wander: 1 };
      if (h >= 19 && h < 21) return { key: 'eve', label: '여관에서 기름 묻은 손을 닦으며 하루를 푼다', zone: 'inn', wander: 1 };
      return SLEEP;
    case '의수상점 안주인':
      if (h >= 8 && h < 12) return { key: 'limb1', label: '의수상점에서 손님을 맞고 장부를 적는다', zone: 'home', wander: 1 };
      if (h >= 12 && h < 13) return NOON;
      if (h >= 13 && h < 18) return { key: 'limb2', label: '의수상점에서 가죽 끈과 솜을 대어 꿰맨다', zone: 'home', wander: 1 };
      if (h >= 18 && h < 21) return { key: 'eve', label: '장터에서 이웃과 수다를 떤다', zone: 'market', wander: 1 };
      return SLEEP;
    case '의수 장인 제자':
      if (h >= 7 && h < 8) return { key: 'prep', label: '의수상점 바닥을 쓸고 연장을 닦는다', zone: 'home' };
      if (h >= 8 && h < 12) return { key: 'limb1', label: '의수상점에서 쇠 마디를 줄로 간다', zone: 'home', wander: 1 };
      if (h >= 12 && h < 13) return NOON;
      if (h >= 13 && h < 16) return { key: 'errand', label: '다 고친 의수를 집집마다 가져다준다', zone: 'houses', wander: 1, free: 1 };
      if (h >= 16 && h < 19) return { key: 'limb2', label: '의수상점에서 쇠 팔에 기름을 먹인다', zone: 'home', wander: 1 };
      if (h >= 19 && h < 21) return { key: 'eve', label: '여관에서 하루를 푼다', zone: 'inn', wander: 1 };
      return SLEEP;
    case '목수집 안주인':
      if (h >= 7 && h < 11) return { key: 'wood1', label: '집에서 판자를 고르고 주문을 받는다', zone: 'home', wander: 1 };
      if (h >= 11 && h < 14) return NOON;
      if (h >= 14 && h < 18) return { key: 'errand', label: '장터에서 못과 아교 값을 알아본다', zone: 'market', wander: 1 };
      if (h >= 18 && h < 21) return { key: 'eve', label: '장터에서 이웃과 수다를 떤다', zone: 'market', wander: 1 };
      return SLEEP;
    case '목수 제자':
      if (h >= 6 && h < 11) return { key: 'wood1', label: '집에서 판자를 켜고 대패질을 한다', zone: 'home', wander: 1 };
      if (h >= 11 && h < 14) return NOON;
      if (h >= 14 && h < 18) return { key: 'wood2', label: '스승을 따라 마을 집과 울타리를 고친다', zone: 'houses', wander: 1, free: 1 };
      if (h >= 18 && h < 21) return { key: 'eve', label: '여관에서 하루를 푼다', zone: 'inn', wander: 1 };
      return SLEEP;
    case '낚시꾼':
      if (h >= 6 && h < 11) return { key: 'fish1', label: '물가 잔교에서 낚싯대를 드리운다', zone: 'lakeShore', wander: 1 };
      if (h >= 11 && h < 13) return NOON;
      if (h >= 13 && h < 20) return { key: 'fishShop', label: '낚시꾼의 집에서 낚시 용품을 손보고 손님을 맞는다', zone: 'fishHouse', wander: 1 };
      return SLEEP;
  }
  return SLEEP;
}

/**
 * 잡화점 세 식구의 교대. 가게는 밤낮 없이 열고, 계산대는 셋이 번갈아 지킨다.
 * 지키는 시간은 영업시간을 셋으로 나눈 SHOP_SHIFTS(rules/shops.ts)다.
 * 지금 시간표(4시~다음 날 4시)로는 안주인 새벽(dawn) 4~12시 · 주인 낮(day) 12~20시 · 아들 밤(night) 20~4시다.
 * SHOP_SLEEP = [잠드는 시각, 깨는 시각]. 제 차례가 아닐 때 잔다. 잠과 밤 교대는 자정을 넘길 수 있어서 둘레(24시간)로 잰다.
 */
const SHOP_SLEEP = {
  dawn: [20, 4],
  day: [0, 8],
  night: [8, 16],
} as const;

/** h가 [from, to) 사이인가. to가 24를 넘거나 from보다 작으면 자정을 넘긴 구간이다 */
const inSpan = (h: number, from: number, to: number) => {
  const len = (((to - from) % 24) + 24) % 24 || 24;
  return (((h - from) % 24) + 24) % 24 < len;
};

function shopPlan(n: Npc, h: number): Plan {
  const shift = n.shift ?? 'day';
  const [start, end] = SHOP_SHIFTS[shift];
  const [sleepAt, wakeAt] = SHOP_SLEEP[shift];
  if (inSpan(h, start, end)) return { key: 'shop', label: '잡화점 계산대를 지킨다', zone: 'shop', duty: 1 };
  if (inSpan(h, sleepAt, wakeAt)) return SLEEP;
  if (inSpan(h, start - 2.5, start)) return { key: 'prep', label: '교대를 앞두고 가게 안에서 쉰다', zone: 'home' };
  return { key: 'rest', label: '가게 안쪽에서 쉰다', zone: 'home' }; // rest = 쉬는 시간. 성향대로 할 일을 고른다 (leisure.ts)
}

/** 직업 일과보다 먼저 오는 사정들 (떠남, 도망, 갇힘, 다침, 심판 날) */
export function plan(n: Npc, h: number): Plan {
  const abroad = abroadPlan(n); // 스무 살 반 친구가 연방 기관으로 떠난다 (village/comingOfAge.ts)
  if (abroad) return abroad;
  if (n.leavingWest) return { key: 'exitW', label: '짐을 지고 서쪽 길로 떠난다', zone: 'exitW' };
  if (n.roadRole) {
    if (n.departAt && G.mins >= n.departAt) return { key: 'exitW', label: '해가 저물어 서쪽 길로 돌아간다', zone: 'exitW' };
    if (n.roadRole === 'peddler') {
      return n.roadSolved
        ? { key: 'cvt', label: '수리한 수레 옆에서 도매 물건을 펼쳐 둔다', zone: 'exitW' }
        : { key: 'peddle', label: '부러진 수레 바퀴를 붙들고 곤란해한다', zone: 'exitW' };
    }
    return n.roadAid
      ? { key: 'roadAid', label: '부축을 받으며 마을 의원·여관으로 걷는다', zone: 'clinic' }
      : { key: 'roadHurt', label: '다리를 붙들고 길가에 주저앉아 있다', zone: 'exitW' };
  }
  if (n.fugitive) return { key: 'flee', label: n.fedByPlayer ? '무역주 쪽 강둑길로 숨어 간다' : '몸을 숨기며 먹을 것을 찾는다', zone: n.fedByPlayer || n.stole ? 'exitE' : 'market' };
  if (n.jailedUntil && G.mins < n.jailedUntil) return { key: 'jail', label: n === G.culprit && G.mysteryEnd === 'told' ? '마법사 살해 혐의로 초소에 갇혀 있다' : '도둑질하다 잡혀 초소에 갇혀 있다', zone: 'jail' };
  if (n.leaving) return { key: 'leave', label: '금광인으로 등록되어 떠날 채비를 한다', zone: 'home' };
  if (needsBedRest(n.body)) return { key: 'hurt', label: '다쳐서 침대에 누워 있다', zone: 'bed' };
  if (G.artisanMood && G.artisanMood.npcId === n.id) {
    return {
      key: 'mood',
      label: G.artisanMood.phase === 'crafting' ? `${G.artisanMood.relicName} 제작에 몰두하고 있다` : '영감에 사로잡혀 공방 안에서 재료를 기다린다',
      zone: 'moodSpot',
    };
  }
  // 주인공이 맡긴 외양간 공사 (village/homeWorks.ts). 열흘 걸린다
  if (n.job === '목수 겸 수레공' && h >= 6 && h < 19 && G.homeOrder?.carpenterId === n.id && homeOrderLot()) {
    return { key: 'build', label: '주인공 집 옆 축사 터에서 축사를 짓는다', zone: 'barnLot' };
  }
  if (n.nomad) {
    return { key: 'nomad', label: '집 지을 돈이 없어 마을을 배회한다', zone: h % 2 < 1 ? 'market' : 'townPatrol', wander: 1 };
  }
  const mealPlan = travelerPlanFor(n, h); // 외지인은 저녁을 여관에서 먹는다 (village/dishes.ts)
  if (mealPlan) return mealPlan;
  // 정거장 숙소에 방을 잡은 사람: 밤에는 객실에서 잔다. 떠날 때가 된 외지인은 직업표대로 길을 나선다 (village/lodging.ts)
  // 경비병은 교대(낮·밤)에 따라 자는 때가 달라 직업표가 잠잘 때만 숙소로 간다
  const lodgeNight = !!n.lodger && (n.job === '경비병' || isPartyMember(n) ? baseplan(n, h).key === 'sleep' : h >= 21 || h < 6);
  if (lodgeNight && !(n.departAt && G.mins >= n.departAt)) {
    return lodgeRank(n) < (lodgeH?.beds?.length ?? 0) ? { key: 'sleep', label: '정거장 숙소 객실에서 잔다', zone: 'lodge' } : { key: 'sleep', label: '중앙 여관 손님방에서 잔다', zone: 'innBed' };
  }
  const lodgerLesson = n.lodger ? lessonPlanFor(n, h) : null; // 기사 재질이면 이주민도 배운다
  if (lodgerLesson) return lodgerLesson;
  // 숙소에 묵는 이주민 어른(경비병 제외): 낮에는 품일을 찾아 장터와 밭을 돈다
  if (n.lodger && n.lodgeGroup !== undefined && n.job !== '경비병' && !isPartyMember(n) && !n.loner) {
    return { key: 'lodgerWork', label: '방값을 벌려고 품일을 찾아다닌다', zone: !homebound(n) && h % 2 < 1 ? 'market' : 'field', wander: 1 };
  }
  // 바깥 지대 원정 날과 이튿날 의원 걸음 (village/expedition.ts)
  const exPlan = expeditionPlanFor(n, dayOf(), h);
  if (exPlan) return exPlan;
  const theftPlan = theftPlanFor(n);
  if (theftPlan) return theftPlan;
  const d = dayOf();
  const feedPlan = twistedFeedPlanFor(n, h, d);
  if (feedPlan) return feedPlan;
  if (isInjured(n, G.mins)) {
    const base = baseplan(n, h);
    if (base.key === 'sleep') return base;
    if ((isPartyMember(n) || n.loner) && n.lodger) return { key: 'injuredRest', label: '다친 몸을 추스르며 숙소에서 쉰다', zone: 'lodge' };
    return { key: 'injuredRest', label: '다친 몸을 추스르며 집 안에서 쉰다', zone: 'home' };
  }
  // 트라우마로 틀어박힌 날: 일도 쉬는 일도 없이 집 안에만 있는다 (잠은 평소대로. units/coping.ts)
  if (withdrawnToday(n, d) && baseplan(n, h).key !== 'sleep') return { key: 'withdraw', label: '집에 틀어박혀 나오지 않는다', zone: 'home' };
  const bond = bondPlanFor(n, h); // 철의 기사를 따라 의뢰를 나간 날은 다른 일보다 먼저다
  if (bond) return bond;
  const carryPlan = carryPlanFor(n, h);
  if (carryPlan) return carryPlan;
  const lesson = lessonPlanFor(n, h); // 배우는 동안 그 시간에는 하던 일을 못 한다
  if (lesson) return lesson;
  const job = activeLaborJobOf(n);
  if (job && h >= 5 && h < 18.5) return { key: 'labor', label: `${job.fieldLabel ?? '남의 밭'} 일손을 돕는다`, zone: 'field' };
  const base = baseplan(n, h);
  const fest = festivalPlanFor(n, d, h, base);
  if (fest) return fest;
  if (isPartyMember(n) || n.loner) return base; // 저녁은 집이 아니라 여관에서 넷이 먹는다
  const inn = base.key === 'sleep' ? null : afterRoaming(n, h, d);
  if (inn) return supperPlanFor(n, h, base, inn) ?? inn;
  if (!base.duty && base.key !== 'sleep') {
    const mp = marketPlanFor(n, h);
    if (mp) return mp;
  }
  const free = withPastime(n, h, d, base);
  return supperPlanFor(n, h, base, free) ?? free; // 저녁이면 집에 가서 식구와 먹는다
}

/** 이 사람의 평소 일 (쉬는 시간에도 일할 때 쓴다). 일이 없으면 null */
function workPlanOf(n: Npc): Plan | null {
  if (n.job === '교사') return { key: 'teach', label: '빈 교실에서 다음 수업을 준비한다', zone: 'school' };
  if (n.job.startsWith('잡화점')) return null; // 계산대 칸은 하나라 교대 밖에서 거들러 나오지 않는다
  const w = baseplan(n, 9);
  return w.key && w.key !== 'sleep' && !FREE_KEYS.includes(w.key) ? w : null;
}

/**
 * 직업표가 쉬는 시간을 내놓았으면(또는 쉬는 날이면) 성향으로 할 일을 고른다 (units/leisure.ts).
 * 외지인·기둥은 직업표 그대로 움직인다.
 */
function withPastime(n: Npc, h: number, d: number, base: Plan): Plan {
  if (n.job === '학생' && homebound(n) && base.key === 'play') return { key: 'rest', label: '집에서 쉰다', zone: 'home' };
  if (n.job === '학생' || n.job === '현자' || n.home.visitor || n.outsider || isPartyMember(n)) return base;
  const key = base.key ?? '';
  const off = isDayOff(d) && DAYOFF_JOBS.includes(n.job) && key !== 'sleep' && !FREE_KEYS.includes(key);
  if (!off && !FREE_KEYS.includes(key)) return base;
  const free: Plan = off ? { key: 'idle', label: '쉬는 날이라 집 근처를 거닌다', zone: 'play', wander: 1 } : base;
  return choosePastime(n, h, d, `${d}:${off ? 'off-' : ''}${key}`, free, off ? base : workPlanOf(n), off);
}

const within = ([ax, ay, w, h]: readonly [number, number, number, number], x: number, y: number) => x >= ax && y >= ay && x < ax + w && y < ay + h;
/** 모이 당번이 서는 닭장 마당 */
const COOP_CELLS = Array.from({ length: COOP_YARD[2] * COOP_YARD[3] }, (_, n): Pos => [COOP_YARD[0] + (n % COOP_YARD[2]), COOP_YARD[1] + Math.floor(n / COOP_YARD[2])]);
/**
 * 일과의 zone(구역 이름)을 실제로 갈 칸 하나로 바꾼다.
 * again = 이미 그 일을 하는 중에 자리만 옮길 때. free가 아니면 처음 자리 근처(5칸)에서 고른다.
 */
function resolve(n: Npc, p: Plan, again: boolean): Pos {
  const Z: Record<string, Pos[]> = {
    home: homeFloors(n.home),
    innBed: guestBeds(n),
    field: fieldT,
    market: marketT,
    wagon: ESCORT_SPOTS,
    wares: [SELL_SPOT],
    circle: CIRCLE_SPOTS,
    teller: [[...TELLER_SPOT]],
    square: squareT.length ? squareT : marketT,
    expRally: (() => {
      const s = expeditionSpots('expRally');
      return s.length ? s : gateT;
    })(),
    expField: (() => {
      const s = expeditionSpots('expField');
      return s.length ? s : gateT;
    })(),
    festJudge: festivalJudgeT.length ? festivalJudgeT : squareT.length ? squareT : marketT,
    school: school.floors,
    desk: school.desks!,
    coop: COOP_CELLS,
    tdesk: [teachSpot],
    depot: depot.floors,
    guard: publicFloors(guardH),
    jail: jailT.length ? jailT : guardH.floors,
    gate: gateT,
    patrol: patrolT,
    townPatrol: townPatrolT.length ? townPatrolT : marketT,
    // 쉬는 시간에 멀리 바라보는 자리: 성 안에서 걸어서 닿는 호숫가 (성 밖 강둑으로 나가지 않는다)
    moat: moatShoreT.length ? moatShoreT : squareT.length ? squareT : marketT,
    waste: wasteT,
    herbs: townHerbs.length ? townHerbs : townPatrolT,
    roadHerbs: roadHerbs.length ? roadHerbs : townPatrolT,
    forest: forestT.length ? forestT : wasteT,
    swHunt: swHuntT.length ? swHuntT : forestT.length ? forestT : wasteT,
    houses: doorsOut,
    pside: pillarSide,
    pfield: [pillarField],
    porch: porchArea,
    porchArea,
    // 옛 저장에 남은 '강둑 바라보기'(zone bank)도 성 안 호숫가로 보낸다
    bank: moatShoreT.length ? moatShoreT : squareT.length ? squareT : marketT,
    exitW: [EXIT_W],
    exitE: [EXIT_E],
    shop: [shopCounter],
    // 일터는 1층 가게 방(대장간은 지하 공방 포함)만. 2층 살림방은 집(home·bed)일 때만 간다
    mill: workFloors(millH),
    inn: tavernFloorT.length ? tavernFloorT : innH.floors,
    questBoard: boardSpotOf(n),
    questField: tripSpotOf(n),
    bondField: bondSpotOf(n),
    lodge: p.key === 'sleep' ? guestBeds(n) : lodgeH?.floors.length ? publicFloors(lodgeH) : marketT,
    bakery: workFloors(bakeryH),
    smithy: workFloors(smithyH),
    tailor: workFloors(tailorShopH),
    clinic: workFloors(clinicH),
    lord: publicFloors(lordH),
    hallFront: hallFrontT,
    guardFront: guardFrontT,
    feedSpot: (() => {
      const fp = feedSpotFor(n);
      return fp ? [fp] : forestT.length ? forestT : [n.home.door];
    })(),
    fishHouse: fishHouse?.floors ?? marketT,
    lakeShore: fishingShoreT.length ? fishingShoreT : marketT,
    moodSpot: G.artisanMood ? (B[G.artisanMood.buildingIdx]?.floors ?? n.home.floors) : n.home.floors,
    // 축사 공사장 앞줄 (공사 그림 앞에서 망치질한다, render.ts)
    barnLot: (homeOrderLot() ?? BARN_LOTS[0]) ? (() => {
      const l = (homeOrderLot() ?? BARN_LOTS[0])!;
      const cx = l.x + (l.w >> 1);
      return [[cx, l.y + l.h], [cx - 1, l.y + l.h], [cx + 1, l.y + l.h]] as Pos[];
    })() : marketT,
  };
  const zone = p.zone ?? 'home';
  const ownField = zone === 'field' && n.job === '농부' ? plotTilesOf(n.home).map((i): Pos => [i % W, (i / W) | 0]) : [];
  const bed = zone === 'bed' ? bedOf(n) : undefined;
  const rawList: Pos[] = (bed ? [bed] : zone === 'to' && p.to ? publicFloors(p.to) : ownField.length ? ownField : Z[zone]) ?? n.home.floors;
  const needOpen = zone !== 'pfield' && zone !== 'exitW' && zone !== 'exitE' && zone !== 'shop';
  const openList = needOpen ? rawList.filter(([x, y]) => pass(x, y)) : rawList;
  const list = openList.length ? openList : rawList;
  if (zone === 'to' && p.to) return pick(list); // 이웃집·플레이어 집·초소 안 빈 바닥 칸
  // 여관 손님은 탁자 옆 의자에 앉는다(units/seats.ts). 의자가 다 찼으면 예전처럼 홀 바닥에 선다. 고르는 pick은 한 번 그대로다
  if (zone === 'inn' && (p.key === 'tavern' || p.key === 'eve')) {
    const seats = innSeatChoices(n, G.npcs);
    if (seats.length) return pick(seats);
  }
  // 광장과 장터에서 쉬는 사람은 빈 벤치에 앉는다. 다 찼으면 전처럼 선다. 여기서도 pick은 한 번이다
  if (wantsBench(p)) {
    const seats = benchChoices(n, zone, G.npcs);
    if (seats.length) return pick(seats);
  }
  // 교실에서는 빈 걸상에 앉는다. 다 찼으면 전처럼 아무 자리다
  if (zone === 'desk') {
    const free = list.filter(([x, y]) => !G.npcs.some((o) => o !== n && ((o.x === x && o.y === y) || (o.plan?.zone === 'desk' && o.anchor?.[0] === x && o.anchor[1] === y))) && !(P?.x === x && P.y === y));
    if (free.length) return pick(free);
  }
  if (again && !p.free && n.anchor) {
    const c = near(list, n.anchor[0], n.anchor[1], 5);
    if (c.length) return pick(c);
  }
  return pick(list);
}

/** 갈 곳을 새로 정하고 길을 찾는다 */
export function retarget(n: Npc, again: boolean) {
  const p = n.plan!;
  const [tx, ty] = resolve(n, p, again);
  if (!again) n.anchor = [tx, ty];
  let path = roadPath(n.x, n.y, tx, ty);
  if (!path) {
    // 첫 목표 칸이 막혔으면 같은 구역의 다른 칸을 두 번 더 시도해 제자리에 굳지 않게 한다
    for (let k = 0; k < 2; k++) {
      const [fx, fy] = resolve(n, p, false);
      const fp = roadPath(n.x, n.y, fx, fy);
      if (fp) {
        if (!again) n.anchor = [fx, fy];
        path = fp;
        break;
      }
    }
  }
  n.path = path || [];
}

/** 목적지 건물로 걸어가는 중이면 도착 상태 문구 대신 이동 중 문구를 돌려준다 */
export function activePlanLabel(n: Npc, p: Plan): string {
  const bId = indoor(n.x, n.y) ? bidA[I(n.x, n.y)] : -1;
  const targetB =
    p.zone === 'inn' || p.zone === 'innBed' ? innH
    : p.zone === 'lodge' && lodgeH ? lodgeH
    : p.zone === 'home' || p.zone === 'bed' ? n.home
    : p.zone === 'to' ? p.to
    : p.zone === 'guard' || p.zone === 'jail' ? guardH
    : p.zone === 'lord' ? lordH
    : p.zone === 'smithy' ? smithyH
    : p.zone === 'tailor' ? tailorShopH
    : p.zone === 'clinic' ? clinicH
    : p.zone === 'bakery' ? bakeryH
    : p.zone === 'mill' ? millH
    : p.zone === 'shop' ? generalStore
    : p.zone === 'school' || p.zone === 'desk' || p.zone === 'tdesk' ? school
    : p.zone === 'depot' ? depot
    : p.zone === 'moodSpot' && G.artisanMood ? B[G.artisanMood.buildingIdx]
    : undefined;
  if (targetB && targetB.floors.length && bId !== B.indexOf(targetB)) {
    const dest =
      targetB === n.home ? '집'
      : targetB === innH ? '여관'
      : targetB === lordH ? '관저'
      : targetB.name;
    return `${dest}으로 걸어가고 있다`;
  }
  if (p.zone === 'market' && n.path.length > 0 && !marketT.some(([mx, my]) => Math.max(Math.abs(mx - n.x), Math.abs(my - n.y)) <= 2)) {
    return '장터로 걸어가고 있다';
  }
  if ((p.zone === 'moat' || p.zone === 'bank') && n.path.length > 0 && !moatShoreT.some(([bx, by]) => Math.max(Math.abs(bx - n.x), Math.abs(by - n.y)) <= 2)) {
    return '호숫가로 걸어가고 있다';
  }
  if (p.zone === 'coop' && n.path.length > 0 && !within(COOP_YARD, n.x, n.y)) return '학교 닭장으로 걸어가고 있다';
  return p.label ?? '';
}

/** 모든 주민의 현재 시각 일과와 목표·경로를 초기화한다 (마을 시작·장 전환 시 사용) */
export function initNpcPlans(h: number) {
  for (const n of G.npcs) {
    n.plan = plan(n, h);
    n.key = n.plan.key ?? null;
    retarget(n, false);
    n.label = activePlanLabel(n, n.plan);
  }
}
