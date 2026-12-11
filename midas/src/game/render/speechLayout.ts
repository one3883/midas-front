import type { SpeechKind } from '../core/types';

export const MAX_SPEECH_ON_SCREEN = 4;
export const MIN_SPEECH_MS = 2500;

const priority: Record<SpeechKind, number> = { alarm: 0, event: 1, remark: 2, chatter: 3 };
const GAP = 2;

interface SpeechItem {
  kind?: SpeechKind;
  distance: number;
  started: number;
  headX: number;
  headY: number;
  width: number;
  height: number;
}

/** 높은 순위부터 자리를 잡고 아래 순위는 이미 놓인 상자 위로 옮긴다. */
export function layoutSpeech<T extends SpeechItem>(
  items: readonly T[],
  bounds: { width: number; height: number; top: number },
): { item: T; x: number; y: number; lifted: boolean }[] {
  const ordered = [...items].sort((a, b) =>
    priority[a.kind ?? 'event'] - priority[b.kind ?? 'event'] ||
    a.distance - b.distance || a.started - b.started);
  const placed: ReturnType<typeof layoutSpeech<T>> = [];
  for (const item of ordered) {
    if (placed.length === MAX_SPEECH_ON_SCREEN) break;
    const right = bounds.width - item.width - GAP;
    const naturalY = item.headY - item.height - 6;
    if (right < GAP || naturalY + item.height > bounds.height) continue;
    const x = Math.max(GAP, Math.min(right, Math.round(item.headX - item.width / 2)));
    let y = naturalY;
    while (y >= bounds.top) {
      const overlap = placed.find((p) =>
        x < p.x + p.item.width + GAP && x + item.width + GAP > p.x &&
        y < p.y + p.item.height + GAP && y + item.height + GAP > p.y);
      if (!overlap) {
        placed.push({ item, x, y, lifted: y !== naturalY });
        break;
      }
      y = overlap.y - item.height - GAP;
    }
  }
  return placed;
}
