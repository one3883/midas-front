// 새로 짠 실내 방(roomPlan.ts)이 지도에서 자리를 옮겼을 때, 옛 저장 속 사람과 물건을 새 방으로 옮긴다 (save.ts가 저장 글을 읽자마자 한 번 부른다).
// 저장할 때 그때의 방 네모를 함께 적어 두므로(roomRects), 나중에 방을 또 옮겨도 같은 방식으로 따라간다.
import type { Box } from './roomPlan';
import { NEW_ROOMS } from './roomPlan';
import { I, pass, tile } from './map';
import { FLOOR } from './tiles';
import { W } from './town';

/** 방 네모를 적지 않던 저장(2026-12-27 전)의 방 자리 */
const FIRST: Readonly<Record<string, Box>> = {
  '골목 동쪽 집': [282, 339, 20, 11], '중앙 여관': [131, 308, 23, 18], 잡화점: [158, 308, 12, 13], 의원: [158, 248, 15, 12], 빵집: [62, 339, 15, 12], '빵집 2층': [87, 339, 22, 12],
  방앗간: [236, 248, 17, 13], 직물점: [54, 308, 15, 12], 의수상점: [205, 308, 18, 13], 대장간: [286, 248, 19, 19], '대장간 지하': [8, 308, 11, 14],
  '현자의 집': [109, 248, 17, 13], '의원 2층': [183, 248, 20, 11], '방앗간 2층': [263, 248, 20, 11], '대장간 2층': [29, 308, 22, 12], '직물점 2층': [79, 308, 22, 12],
  '철의 기사 집': [104, 308, 24, 13], '잡화점 2층': [180, 308, 22, 12], '목수의 집': [249, 308, 22, 12], '수레 공방': [274, 308, 22, 12], '과수원지기 집': [8, 339, 24, 13],
  '남쪽 이층집': [35, 339, 24, 13], '골목 서쪽 집': [136, 339, 20, 11], '약초꾼의 집': [159, 339, 20, 11], 농가: [182, 339, 22, 12], '남문 농가': [207, 339, 22, 12],
  '재봉사 집': [232, 339, 22, 12], '창고지기의 집': [257, 339, 22, 12], 강둑집: [8, 368, 20, 11], '주인공 집': [31, 368, 10, 8], '낚시꾼의 집': [100, 368, 20, 11],
  '마법사 저택': [32, 248, 67, 46], '마을 회관': [8, 248, 19, 18], '경비 초소': [136, 248, 18, 13], '무상 학교': [206, 248, 20, 17], '정거장 숙소': [227, 308, 18, 18], '보온석 창고': [112, 339, 14, 15],
  '나무꾼 집': [123, 368, 17, 17], '부모님 집': [150, 368, 20, 11],
};
/** 지금 방 네모들: 저장에 함께 적는다 */
export const roomRects = (): Record<string, Box> => Object.fromEntries(Object.entries(NEW_ROOMS).map(([name, r]) => [name, [r.at[0], r.at[1], r.w, r.h] as const]));

/* eslint-disable @typescript-eslint/no-explicit-any -- 저장 파일은 모양을 믿고 읽는다 */
export function moveSavedRooms(st: any) {
  const now = roomRects();
  const moved = Object.entries(now).flatMap(([name, to]) => {
    const from: Box | undefined = st.rooms?.[name] ?? FIRST[name];
    if (!from) return [];
    return [{ from, to, same: !!st.rooms?.[name] && !from.some((v, k) => v !== to[k]) }];
  });
  if (!moved.length) return;
  /** 옛 방 안의 칸이면 새 방에서 가장 가까운 빈 바닥 (ok = 더 따질 것) */
  const spot = (x: number, y: number, ok?: (a: number, b: number) => boolean): [number, number] | undefined => {
    const m = moved.find(({ from: [ax, ay, w, h] }) => x >= ax && x < ax + w && y >= ay && y < ay + h);
    if (!m) return undefined;
    // 자리가 그대로인 방에서는 새로 놓인 가구나 계단에 묻힌 것만 비켜 준다
    if (m.same && (ok || pass(x, y))) return undefined;
    const [x0, y0, w, h] = m.to, gx = x0 + x - m.from[0], gy = y0 + y - m.from[1];
    let best: [number, number] | undefined, near = Infinity;
    for (let b = y0; b < y0 + h; b++) for (let a = x0; a < x0 + w; a++) {
      const far = Math.hypot(a - gx, b - gy);
      if (far < near && tile[I(a, b)] === FLOOR && pass(a, b) && (!ok || ok(a, b))) { near = far; best = [a, b]; }
    }
    return best;
  };
  const move = (u: any) => { const p = u && typeof u.x === 'number' ? spot(u.x, u.y) : undefined; if (p) [u.x, u.y] = p; };
  const me = spot(st.px, st.py);
  if (me) [st.px, st.py] = me;
  for (const list of [st.npcs, st.students, st.foes, st.corpses, st.items]) for (const u of list ?? []) move(u);
  for (const u of [st.captain, st.pillar, st.heir, st.culprit]) move(u);
  // 바닥 흔적은 칸 번호로 적혀 있다
  if (Array.isArray(st.decals)) st.decals = st.decals.map(([i, d]: [number, unknown]) => { const p = spot(i % W, Math.floor(i / W)); return [p ? I(p[0], p[1]) : i, d]; });
  // 주인공이 놓은 작업대(세 칸)와 상자: 서로 겹치지 않고, 침대·출구·문 앞을 막지 않는 빈 바닥으로 옮긴다. 자리를 넓게 먹는 작업대가 먼저다
  const taken = new Set<number>();
  for (const { at: [x0, y0], exit: [ex, ey], beds, doors } of Object.values(NEW_ROOMS)) {
    const keep = (x: number, y: number, w: number, h: number) => { for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) taken.add(I(x0 + a, y0 + b)); };
    keep(ex - 1, ey - 2, 3, 3);
    for (const [x, y] of beds ?? []) keep(x, y - 1, 3, 3);
    for (const [x, y, w, h] of doors) keep(x - 1, y, w + 2, h);
  }
  const put = (thing: { i: number }, cells: readonly number[]) => {
    const clear = (a: number, b: number) => cells.every((d) => tile[I(a + d, b)] === FLOOR && pass(a + d, b) && !taken.has(I(a + d, b)));
    const p = spot(thing.i % W, Math.floor(thing.i / W), clear);
    if (!p) return;
    thing.i = I(p[0], p[1]);
    for (const d of cells) taken.add(thing.i + d);
  };
  for (const m of st.placedMachines ?? []) put(m, [-1, 0, 1]);
  for (const c of st.placedChests ?? []) put(c, [0]);
}
