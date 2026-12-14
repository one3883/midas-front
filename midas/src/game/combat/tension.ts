import type { FoeId } from '../battle/foes';
import type { Foe } from '../core/types';

const STRONG_FOES = new Set<Foe['kind'] | FoeId>([
  'tw', 'twisted', 'forestKing', 'bear', 'wandbandit', 'wandBandit', 'shark', 'kraken', 'tentacle',
]);

export const TENSE_ENEMY_COUNT = 3;

export const isStrongFoe = (kind: Foe['kind'] | FoeId) => STRONG_FOES.has(kind);
