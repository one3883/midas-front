// 주민끼리 주먹다짐하는 모습 (units/chat.ts brawlFoe가 이어지는 두 시간 동안).
// 한 사람이 달려들어 치면 맞은 쪽이 밀려나며 붉게 번쩍이고, 맞은 자리에 타격 그림(render/blowArt.ts)이 터진다.
// 그리기만 한다: 상태를 바꾸지 않고, 누가 칠지는 두 사람 id와 시각으로만 정한다 (세계 난수를 쓰지 않는다).

import { hash01 } from '../core/random';

/** 주먹 한 번에 걸리는 시간 (ms) */
export const BLOW_MS = 700;
const HIT_AT = 0.32; // 이 순간에 주먹이 닿는다
/** 칼 휘두르기(render/manaCells.ts ACTS.slash)에서 칼이 앞으로 나오는 때 */
const STRIKE_PHASE = 0.34;
const FX_LEN = 0.4; // 타격 이펙트가 떠 있는 길이

export interface BrawlPose {
  /** 상대 쪽으로 나아간 거리 (칸). 음수면 뒤로 밀렸다 */
  push: number;
  /** 치는 쪽만: 휘두르는 동작이 얼마나 나아갔나 (0~1). 주먹이나 칼이 닿는 때에 STRIKE_PHASE가 된다 */
  phase?: number;
  /** 맞아서 붉게 번쩍이는 중 */
  hurt: boolean;
  /** 맞은 사람 위에 그릴 타격 이펙트 (frame 0~3, heavy = 크게 터지는 것) */
  fx?: { frame: number; heavy: boolean };
}

/** id인 사람이 지금 취할 자세. 두 사람이 같은 박자를 읽으므로 치는 쪽과 맞는 쪽이 늘 맞물린다 */
export function brawlPose(id: number, foeId: number, now: number): BrawlPose {
  const lo = Math.min(id, foeId);
  const hi = Math.max(id, foeId);
  const clock = now / BLOW_MS + hash01(lo, hi, 1201) * 8; // 싸움마다 박자를 어긋나게
  const beat = Math.floor(clock);
  const t = clock - beat;
  const striker = hash01(lo, hi, beat + 1301) < 0.5 ? lo : hi;
  const heavy = hash01(hi, lo, beat + 1409) < 0.3;
  if (id === striker) {
    // 몸을 당겼다가 내지르고 제자리로 돌아온다
    const push = t < 0.18 ? -0.12 * (t / 0.18) : t < HIT_AT ? -0.12 + 0.5 * ((t - 0.18) / (HIT_AT - 0.18)) : 0.38 * Math.max(0, 1 - (t - HIT_AT) / 0.4);
    return { push, hurt: false, phase: t < HIT_AT ? (t / HIT_AT) * STRIKE_PHASE : STRIKE_PHASE + ((t - HIT_AT) / (1 - HIT_AT)) * (1 - STRIKE_PHASE) };
  }
  if (t < HIT_AT) return { push: 0, hurt: false };
  const since = t - HIT_AT;
  const back = Math.sin(Math.PI * Math.min(1, since / 0.55)) * (heavy ? 0.34 : 0.2);
  return {
    push: -back,
    hurt: since < 0.2,
    fx: since < FX_LEN ? { frame: Math.min(3, Math.floor((since / FX_LEN) * 4)), heavy } : undefined,
  };
}
