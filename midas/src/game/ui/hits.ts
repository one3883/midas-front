// 누를 수 있는 곳 목록.
// 화면을 그릴 때마다 버튼이 "여기 누르면 이걸 해라"를 등록한다. 손가락을 떼는 순간 맨 위(나중에 등록된) 것부터 찾는다.

export interface Hit {
  x: number;
  y: number;
  w: number;
  h: number;
  fn: () => void;
  id: string; // 누르는 중 표시에 쓴다
}

let hits: Hit[] = [];

/** 매 화면 처음에 비운다 */
export function clearHits() {
  hits = [];
}

export function addHit(id: string, x: number, y: number, w: number, h: number, fn: () => void) {
  hits.push({ id, x, y, w, h, fn });
}

/** (x, y)를 누르면 걸리는 맨 위 영역 */
export function hitAt(x: number, y: number): Hit | undefined {
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h) return h;
  }
  return undefined;
}

/** 지금 손가락이 누르고 있는 버튼 id (그림을 눌린 모양으로) */
export const press = { id: '' };
