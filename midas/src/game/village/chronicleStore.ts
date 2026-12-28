// 영구 기록 (다음 단계 5): 연대기 240줄 창에서 밀려난 줄 가운데 오래 남길 것을 따로 보관한다.
// 드워프 전설 모드처럼 죽음·흉터·원수 집안·앙갚음 같은 큰일과, 사람 사이에 잘못을 남긴 일(몸싸움·도둑질),
// 아직 창 안의 줄이 원인으로 가리키는 이야기의 시작은 밀려나도 지우지 않는다.
// 굶주림·도움 같은 작은 일은 창에서 밀리면 사라진다(나중에 묶음으로 줄여 남길 자리).
// 난수를 쓰지 않는다. 다른 village 모듈을 import하지 않는다(units/mood.ts도 이 파일로 기록을 찾는다).

import { G } from '../core/state';
import type { ChronicleEntry } from '../core/types';
import { PLAYER_ID } from '../units/thoughts';

/** 보관소 한도. 넘치면 영구 종류가 아닌 가장 오래된 줄부터 덜어 낸다 */
export const ARCHIVE_LIMIT = 600;
/** 한도가 차도 끝까지 남기는 종류 */
const PERMANENT = new Set(['death', 'scar', 'twist', 'feud', 'relic', 'mystery']);
/** 밀려날 때 보관하는 종류: 영구 종류 + 오래 묵은 원한의 근거가 되는 일 (village/oldWounds.ts가 다시 읽는다) */
const KEEP = new Set([...PERMANENT, 'revenge', 'brawl', 'theft', 'breakup', 'armSold', 'stoneHand', 'bondSigned']);

/** 창 밖으로 밀려나는 줄을 남길지: 큰일·잘못을 남긴 일·주인공이 얽힌 일·창 안 줄의 원인 */
function worthKeeping(e: ChronicleEntry): boolean {
  if (KEEP.has(e.kind)) return true;
  if (e.roles && Object.values(e.roles).includes(PLAYER_ID)) return true;
  return G.chronicle.some((c) => c.causeId === e.id);
}

/** 연대기 창에서 밀려난 줄을 받는다 (village/chronicle.ts addChronicle) */
export function archiveShifted(e: ChronicleEntry) {
  if (!worthKeeping(e)) return;
  G.chronicleArchive ??= [];
  G.chronicleArchive.push(e);
  if (G.chronicleArchive.length <= ARCHIVE_LIMIT) return;
  const drop = G.chronicleArchive.findIndex((c) => !PERMANENT.has(c.kind));
  G.chronicleArchive.splice(drop >= 0 ? drop : 0, 1);
}

/** 창 안과 보관소를 함께 본 연대기 한 줄 (id로) */
export function chronicleById(id: number | undefined): ChronicleEntry | undefined {
  if (id === undefined) return undefined;
  return G.chronicle.find((c) => c.id === id) ?? G.chronicleArchive?.find((c) => c.id === id);
}

/** 보관소 + 창 안의 모든 줄 (오래된 것부터) */
export const allChronicle = (): ChronicleEntry[] => [...(G.chronicleArchive ?? []), ...G.chronicle];
