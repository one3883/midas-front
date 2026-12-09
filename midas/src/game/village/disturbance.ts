// 마을의 소란: 싸움·도둑질 발각·장인 폭주처럼 주인공이 알아챌 만한 일.
// 여기서는 "어디서 무슨 일이 났는지"만 기록하고, 화면 테두리 표시와 관전 카메라는 ui/disturbanceAlert.ts가 그린다.
// 일이 끝난 뒤에도 남는 물리적 흔적(부서진 상자·수리 흔적)은 map/traces.ts의 흔적(decal)으로 남긴다.

import { G } from '../core/state';
import { addDecal, type DecalKind } from '../map/traces';

export type DisturbKind = 'brawl' | 'theft' | 'artisan';

export interface Disturbance {
  id: number;
  kind: DisturbKind;
  x: number;
  y: number;
  text: string; // 표시를 눌렀을 때 짧게 보여 줄 말
  until: number; // 이 시각(G.mins)까지 알림이 떠 있다
}

/** 지금 떠 있는 소란 (저장하지 않는다: 불러오면 지난 소란은 이미 끝난 일이다) */
export const disturbances: Disturbance[] = [];
let nextId = 1;

/** 소란 하나를 알린다. 같은 자리 같은 종류가 이미 떠 있으면 시간만 늘린다 */
export function reportDisturbance(kind: DisturbKind, x: number, y: number, text: string, mins = 90) {
  const same = disturbances.find((d) => d.kind === kind && Math.abs(d.x - x) + Math.abs(d.y - y) <= 3);
  if (same) {
    same.until = Math.max(same.until, G.mins + mins);
    same.text = text;
    return;
  }
  disturbances.push({ id: nextId++, kind, x, y, text, until: G.mins + mins });
  if (disturbances.length > 6) disturbances.shift(); // 오래된 것부터 지운다
}

/** 아직 끝나지 않은 소란. 끝난 것은 이때 치운다 */
export function activeDisturbances(): Disturbance[] {
  for (let k = disturbances.length - 1; k >= 0; k--) if (disturbances[k].until <= G.mins) disturbances.splice(k, 1);
  return disturbances;
}

/**
 * 소란이 지나간 자리에 남는 흔적. 밤사이 일이라도 아침에 그대로 보이도록 이틀 남긴다.
 * crate = 부서진 상자·쏟아진 짐, repair = 부서진 문을 판자로 덧댄 자국
 */
export function leaveAftermath(x: number, y: number, k: Extract<DecalKind, 'crate' | 'repair'>, days = 2) {
  addDecal(x, y, k, 1440 * days);
}
