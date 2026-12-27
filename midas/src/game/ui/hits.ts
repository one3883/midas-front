// 누를 수 있는 곳 목록.
// 화면을 그릴 때마다 버튼이 "여기 누르면 이걸 해라"를 등록한다. 손가락을 떼는 순간 맨 위(나중에 등록된) 것부터 찾는다.

export interface Hit {
  x: number;
  y: number;
  w: number;
  h: number;
  fn: () => void;
  id: string; // 누르는 중 표시에 쓴다
  /** 끌어서 다른 곳에 놓을 수 있다 (놓으면 dropHandler(끈 id, 놓은 곳 id)) */
  drag?: boolean;
}

let hits: Hit[] = [];

/** 매 화면 처음에 비운다 */
export function clearHits() {
  hits = [];
}

/** draw가 등록하는 곳을 화면에 넣지 않고 따로 받는다 (ui/hudCache.ts) */
export function recordHits(draw: () => void): Hit[] {
  const screen = hits;
  const got: Hit[] = (hits = []);
  try {
    draw();
  } finally {
    hits = screen;
  }
  return got;
}
/** 받아 둔 곳을 이번 화면에 등록한다 */
export function replayHits(list: Hit[]) {
  hits.push(...list);
}

export function addHit(id: string, x: number, y: number, w: number, h: number, fn: () => void, drag = false) {
  hits.push({ id, x, y, w, h, fn, drag });
}

/**
 * 끌어 놓기 (마우스·손가락 같게). 끌 수 있는 곳(addHit의 drag)을 누른 채 조금 움직이면 끌기가 시작되고,
 * 떼는 곳의 영역 id와 함께 dropHandler가 불린다. 조금도 움직이지 않고 떼면 보통 누르기(fn)다.
 * on·x·y는 그리는 쪽이 끌려가는 그림을 손가락 밑에 그릴 때 쓴다
 */
export const drag = { from: '', on: false, x: 0, y: 0 };
let dropHandler: ((from: string, to: string) => void) | null = null;
export function setDropHandler(fn: (from: string, to: string) => void) {
  dropHandler = fn;
}
/** 끌기를 끝낸다. 놓은 곳이 있으면 dropHandler를 부른다 */
export function endDrag(x: number, y: number, cancel = false) {
  const { from, on } = drag;
  drag.from = '';
  drag.on = false;
  if (!on || cancel || !from) return;
  const to = hitAt(x, y);
  if (to && dropHandler) dropHandler(from, to.id);
}

/** (x, y)를 누르면 걸리는 맨 위 영역 */
export function hitAt(x: number, y: number): Hit | undefined {
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h) return h;
  }
  return undefined;
}

/** (x, y)에 걸리는 곳이 없으면 reach 안에서 가장 가까운 곳 (단추가 손끝보다 작은 화면) */
export function hitNear(x: number, y: number, reach: number): Hit | undefined {
  let best = hitAt(x, y), gap = reach;
  if (best) return best;
  for (const h of hits) {
    const d = Math.hypot(Math.max(h.x - x, 0, x - h.x - h.w), Math.max(h.y - y, 0, y - h.y - h.h));
    if (d < gap) [best, gap] = [h, d];
  }
  return best;
}

/** 지금 손가락이 누르고 있는 버튼 id (그림을 눌린 모양으로) */
export const press = { id: '' };
