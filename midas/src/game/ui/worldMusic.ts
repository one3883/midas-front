import { CB } from '../combat/combat';
import { duelTension } from '../combat/duel';
import { isStrongFoe, TENSE_ENEMY_COUNT } from '../combat/tension';
import { G } from '../core/state';
import { cheb } from '../map/path';
import { P } from '../player/player';
import { isFoeUnit } from '../units/awareness';
import { IRON_KNIGHT } from '../units/dialogue';
import { FIGHTERS } from '../units/people';
import { awareOf } from '../village/awareness';
import { fightWatchOpen } from './fightWatch';
import type { MusicTrack } from './music';
import { openingOpen } from './opening';

/** 지금 틀 곡. null = 틀지 않는다 (오프닝은 음악 없이 간다. 2026-12-25 사용자 결정) */
export function worldMusicTrack(): MusicTrack | null {
  if (openingOpen()) return null;
  if (G.dead || P.gone) return 'town';
  if (CB) {
    const enemies = CB.fighters.filter((f) => f.side === 'e');
    const tense = CB.reason === '대본' || enemies.length >= TENSE_ENEMY_COUNT || enemies.some(({ ref }) =>
      isFoeUnit(ref) ? ref.forestKing || isStrongFoe(ref.kind)
        : 'job' in ref && (FIGHTERS.includes(ref.job) || ref.name === IRON_KNIGHT));
    return tense ? 'threat' : 'battle';
  }
  const duel = duelTension();
  if (duel !== null) return duel ? 'threat' : 'battle';
  if (fightWatchOpen()) return 'battle';
  if (P.story === 'ch4chase') return 'threat';

  // 주인공이 보는 추격과 이미 발견한 길 위 조우만 음악에 반영한다.
  const visible = ({ x, y }: { x: number; y: number }) => awareOf(x, y, 'sight') === 'seen';
  const danger = G.foes.some((f) => !f.hidden && !f.follow && !f.fleeing && f.sleep <= 0 && (f.calmUntil ?? 0) <= G.mins && (
    (f.targetKey === 'P' && (f.chaseUntil ?? -1) >= G.mins && visible(f)) ||
    (f.roadGuard && f.roadPrompted && cheb(f, P) <= 7)
  )) || G.npcs.some((n) => n.key === 'arrest' && cheb(n, P) <= 10 && visible(n));
  return danger ? 'threat' : 'town';
}
