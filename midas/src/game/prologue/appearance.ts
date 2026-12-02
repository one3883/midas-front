import type { Player } from '../core/types';

export function storyAppearance(story: Player['story'], isPlayer: boolean, job?: string) {
  if (isPlayer) return story === 'ch1' ? 'general' : 'hero';
  if (story && story !== 'free' && job === '교사') return 'ironKnight';
}
