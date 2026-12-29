// 싸움 밖에서 하루 한 번 쓰는 새 유물 다섯 (docs/relic-economy-plan.md 4단계). 아이템 줄에 끼우고 E로 쓴다.
// 쓸 데가 없으면 까닭만 말하고 닳지 않는다. 시간과 양은 이미 있는 값을 빌린다.
import { J } from '../core/korean';
import { lot01 } from '../core/lot';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import { B, bidA, firstOpenFloor, I } from '../map/map';
import { eternalAt } from '../map/eternal';
import { inDungeon } from '../map/secretWall';
import { flashback } from '../prologue/ch1';
import { gameRelic } from '../rules/gameRelics';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { MEMORY_MINS } from '../units/perception';
import { canSponsorWarmth, sponsorWarmth } from '../village/economy';
import { glimpseMystery } from '../village/mystery';
import { activeSecrets, addSecretClue, secretHouseLabel } from '../village/secrets';
import { step } from '../world';
import { cancelFishing, fishingActive } from './fishingMini';
import { P, pMonster } from './player';
import { markDailyRelicUse, relicReady } from './relicUse';

/** 꺼지지 않는 심지를 지금 켤 수 있나. 남의 집에는 도움 대화에서 켠다 (player/actions.ts householdHelpOptions) */
export const WICK = 'use:wick';
export const wickReady = () => !!P.relicBag?.includes(WICK) && relicReady(P, WICK);
/** 보온석 값을 받지 않고 그 집의 오늘 밤을 데운다 */
export const lightWick = (h: typeof P.home) => wickReady() && canSponsorWarmth(h) && markDailyRelicUse(P, WICK) && sponsorWarmth(h, true);

/** 지도를 접지 못하는 까닭 */
function cannotFold(): string | undefined {
  if (inDungeon(P.x, P.y) || eternalAt(P.x, P.y)) return '[임시] 땅속 깊은 곳에서는 지도가 접히지 않는다.';
  if (P.carryCorpse !== undefined || P.carryDowned !== undefined) return '[임시] 누군가를 짊어진 채로는 지도를 접을 수 없다.';
  if (P.jailedUntil > G.mins || pMonster() || flashback() || P.onDeck || P.skyFrom) return '[임시] 지금은 지도가 접히지 않는다.';
  if (bidA[I(P.x, P.y)] === P.home.id) return '[임시] 이미 집이다.';
}
function goHome() {
  if (fishingActive()) cancelFishing(true);
  [P.x, P.y] = firstOpenFloor(P.home);
  P.enteredAt = G.mins;
}
/** 숨긴 비밀의 빠진 단서 하나. 집만 비치고 누구인지는 알리지 않는다. 없으면 마법사 살해 사건의 초반 단서 */
function glimpse(): string | undefined {
  const left = activeSecrets().flatMap((s) => {
    const clue = (['inn', 'witness'] as const).find((c) => !s.clues.includes(c));
    return clue ? [{ s, clue }] : [];
  });
  const hit = left[Math.floor(lot01(dayOf(), left.length, 1753) * left.length)];
  if (!hit) return glimpseMystery();
  addSecretClue(hit.s, hit.clue);
  return `[임시] 눈알 속에 ${secretHouseLabel(B[hit.s.houseIdx])}의 밤이 비친다. 그 집은 무언가를 숨기고 있다.`;
}

export function fieldRelic(id: string) {
  const name = gameRelic(id)!.name;
  if (!relicReady(P, id)) return log(`[임시] 오늘은 ${J(name, '을', '를')} 이미 썼다.`);
  let line: string | undefined;
  switch (id) {
    case WICK:
      if (!canSponsorWarmth(P.home)) return log('[임시] 지금 우리 집은 춥지 않다. 추운 집 사람에게 말을 걸면 켜 줄 수 있다.');
      lightWick(P.home);
      line = '[임시] 심지를 켜 둔다. 오늘 밤 우리 집은 춥지 않다.';
      break;
    case 'use:hush_bell':
      P.hushUntil = G.mins + MEMORY_MINS;
      line = '[임시] 방울을 흔든다. 소리가 나지 않는다. 내 발소리도 나지 않는다.';
      break;
    case 'use:scent_mask':
      P.scentUntil = G.mins + MEMORY_MINS;
      line = '[임시] 향을 피운다. 사람 냄새가 지워진다.';
      break;
    case 'use:fold_map': {
      const why = cannotFold();
      if (why) return log(why);
      goHome();
      line = '[임시] 지도를 접는다. 한 걸음 만에 집이다.';
      break;
    }
    case 'use:memory_eye':
      line = glimpse();
      if (!line) return log('[임시] 눈알에 아무것도 비치지 않는다.');
      break;
    default: return;
  }
  playSfx('relic_use');
  log(line);
  if (id !== WICK) markDailyRelicUse(P, id);
  step();
}
