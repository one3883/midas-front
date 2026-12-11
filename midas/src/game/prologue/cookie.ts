// 프롤로그 9장: 구운 과자 (prologue.md 6~10장)
//
// 약을 먹은 오른팔(P.arm.potion)이 처음 한 말 "가…자…"는 과자다. 클라라가 살아 있을 때 가장 좋아하던 것.
// - 굽기: 제 집이나 빵집 안에서 [먹을 것] → 작물 둘로 과자 셋을 굽는다 (기력 5).
// - 먹이기: [먹을 것] → 구운 과자를 오른팔에게. 첫 과자에 "미…카"(주인공 이름)를 부르고 소속 단계가 된다.
//   그 뒤로 학자에게 알리면 이레 뒤 원리를 듣는다 (prologue/scholar.ts, G.scholarStage 4 → 5 → 6).
// - 먹인 수는 P.arm.cookies. 학자에게 원리를 들은 뒤(G.scholarStage 6 이상) 모두 RESPECT_COOKIES개를 먹이면
//   존중 단계(10장): 간단한 대화를 하고, 살을 갉지도 곳간을 뒤지지도 않는다(ch6.ts armDay). 우연을 쓰지 않는다.
// - 존중 단계부터 [먹을 것]에 "오른팔과 이야기한다"가 붙는다(대사는 hash01로 고른다).
import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import type { ChoiceOption } from '../core/types';
import { CROP_IDS } from '../map/crops';
import { B, I, bakeryH, bidA, indoor } from '../map/map';
import { addStoryItem, countItem, removeItem } from '../player/inventory';
import { P } from '../player/player';
import { spendStamina } from '../player/stamina';
import { say } from '../ui/choice';
import { log } from '../ui/log';

export const COOKIE = 'bakedCookie';
/** 한 번 구울 때 드는 작물 수와 나오는 과자 수 */
export const COOKIE_CROPS = 2;
export const COOKIE_BATCH = 3;
/** 존중 단계(간단한 대화)에 오르는 데 필요한 먹인 과자 수 (첫 과자 포함) */
export const RESPECT_COOKIES = 5;
const BAKE_STAMINA = 5;

/** 지금 선 곳이 제 집이나 빵집 안인가 */
export function bakePlace(): 'home' | 'bakery' | null {
  if (!indoor(P.x, P.y)) return null;
  const bid = bidA[I(P.x, P.y)];
  if (P.home && bid === B.indexOf(P.home)) return 'home';
  if (bid === B.indexOf(bakeryH)) return 'bakery';
  return null;
}

const cropTotal = () => CROP_IDS.reduce((s, id) => s + countItem(P.inv, id), 0);

/** [먹을 것] 메뉴 맨 앞에 붙일 선택지 (약을 먹은 뒤에만) */
export function cookieOptions(): ChoiceOption[] {
  if (!P.arm?.potion) return [];
  const opts: ChoiceOption[] = [];
  const n = countItem(P.inv, COOKIE);
  if ((P.arm.stage ?? 1) >= 4) opts.push({ label: '오른팔과 이야기한다', fn: armChat });
  if (n > 0) opts.push({ label: `구운 과자를 오른팔에게 먹인다 (${n})`, fn: feedCookie });
  if (bakePlace()) {
    const c = cropTotal();
    opts.push({ label: `작물 ${COOKIE_CROPS}개로 과자를 굽는다 (가진 작물 ${c})`, disabled: c < COOKIE_CROPS, fn: bakeCookie });
  }
  return opts;
}

/** 작물 둘로 과자 셋을 굽는다. 작물은 목록 순서대로 쓴다 */
export function bakeCookie() {
  const place = bakePlace();
  if (!place || cropTotal() < COOKIE_CROPS) return;
  if (!spendStamina(BAKE_STAMINA, '과자 굽기')) return;
  let left = COOKIE_CROPS;
  for (const id of CROP_IDS) while (left > 0 && removeItem(P.inv, id, 1)) left--;
  addStoryItem(P.inv, COOKIE, COOKIE_BATCH);
  if (place === 'bakery') log(`빵집 화덕 귀퉁이를 빌려 작물을 빻아 반죽하고 납작하게 굽는다. 구운 과자 ${COOKIE_BATCH}개.`);
  else log(`부뚜막 불에 작물을 빻아 반죽하고 납작하게 굽는다. 모양은 엉망이지만 냄새는 그럴듯하다. 구운 과자 ${COOKIE_BATCH}개.`);
}

/** 구운 과자를 오른팔에게 먹인다. 첫 과자에 주인공 이름을 부른다 (소속 단계) */
export function feedCookie() {
  const arm = P.arm;
  if (!arm?.potion || !removeItem(P.inv, COOKIE, 1)) return;
  arm.hunger = Math.max(0, arm.hunger - 60);
  arm.cookies = (arm.cookies ?? 0) + 1;
  if (arm.cookies >= RESPECT_COOKIES && (arm.stage ?? 1) === 3 && (G.scholarStage ?? 0) >= 6) {
    respect();
    return;
  }
  if (arm.cookies > 1) {
    log(`오른팔이 과자를 받아 천천히 부숴 먹는다. 부스러기까지 핥는다. (굶주림 ${arm.hunger})`);
    return;
  }
  arm.stage = Math.max(arm.stage ?? 1, 3);
  if ((G.scholarStage ?? 0) === 3) G.scholarStage = 4;
  say('나레이션', '구운 과자를 오른팔 앞에 내민다. 늘 통째로 삼키던 것이, 이번에는 점토 틈으로 조금씩 깨문다.');
  say('나레이션', `심판 전 겨울, ${J(arm.name, '은', '는')} 빵집 앞을 지날 때마다 걸음을 늦췄다. 과자 굽는 냄새가 난다고.`);
  say('오른팔', `“${P.name.slice(0, 1)}…… ${P.name.slice(1)}……”`);
  say('나레이션', `내 이름이다. 오른팔이 내 손등에 머리를 한 번 기댄다. 먹을 것을 주는 사람을 알아본다. (소속 단계: 지시가 덜 엇나간다)`);
  log(`오른팔이 “${P.name.slice(0, 1)}…${P.name.slice(1)}”라고 내 이름을 불렀다.`);
}

/** 존중 단계 (10장): 간단한 대화가 된다. 원래 누구였는지는 모르고, 이름을 알려 줘도 돌아오지 않는다 (세계관 44번) */
function respect() {
  const arm = P.arm!;
  arm.stage = 4;
  say('나레이션', '과자를 다 먹은 오른팔이 내 쪽으로 고개를 돌린다.');
  say('오른팔', `“${P.name}. 과자. 맛있어. ……고마워.”`);
  say('나레이션', '더듬지만 말이 이어진다. 묻고, 기다리고, 대답한다. 사람만큼 생각한다.');
  say('오른팔', '“나. 누구야?”');
  say('나레이션', `${J(arm.name, '이라고', '라고')} 말해 준다. 오른팔은 그 이름을 몇 번 따라 하다 고개를 젓는다. 모르는 이름이라고.`);
  say('나레이션', '이제 내 살을 갉지 않는다. 곳간도 뒤지지 않는다. 내가 주는 것만 먹는다. (존중 단계: 무시당하면 성낸다)');
  log('오른팔과 간단한 말을 주고받게 되었다. 이제 살을 갉지도, 곳간을 뒤지지도 않는다.');
}

const CHAT: [string, string?][] = [
  ['“{p}. 오늘. 밭. 갔어?”'],
  ['“과자. 내일도?”'],
  ['“밖. 추워. 여기. 좋아.”'],
  ['“나. 누구였어?”', '대답하지 못한다. 이름을 알려 줘도 돌아오지 않는다는 걸 둘 다 안다.'],
  ['“{p}. 팔. 아파? ……미안.”', '갉은 자리를 기억하는 모양이다.'],
  ['“잠. 같이.”', '오른팔이 내 가슴께에 몸을 붙이고 조용해진다.'],
];

/** 존중 단계: 오른팔과 짧은 말을 나눈다 (대사는 hash01로 고른다) */
export function armChat() {
  const arm = P.arm;
  if (!arm || (arm.stage ?? 1) < 4) return;
  const [line, after] = CHAT[Math.floor(hash01(G.mins, arm.cookies ?? 0, 4107) * CHAT.length)];
  say('오른팔', line.replace('{p}', P.name));
  if (after) say('나레이션', after);
}
