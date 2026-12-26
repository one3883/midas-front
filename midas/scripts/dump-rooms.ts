// 워프 방의 칸 지도를 글자로 뽑는다 (방 그림 자료 render/manaRooms.ts를 적을 때 본다). 돌리는 법: node scripts/dump-rooms.mjs [방 이름 일부]
// # 벽, . 바닥, T 막힌 칸(가구 자리), D 나가는 칸, ^ 계단, B 침대, s 곳간 자루, K 금고 궤짝, 나머지 글자는 그 밖의 가구
const storage = new Map<string, string>();
class FakeImage { src = ''; complete = true; naturalWidth = 80 }
Object.assign(globalThis, { localStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem() {}, removeItem() {} }, Image: FakeImage, HTMLImageElement: FakeImage });
const { initVillage } = await import('../src/game/initVillage');
initVillage(412);
const { B, I, tile, warpIn } = await import('../src/game/map/map');
const { F_BED, F_BIGBED, F_CHEST, F_SACK, furn } = await import('../src/game/map/furniture');
const { DOOR, FLOOR, STALL, WALL } = await import('../src/game/map/tiles');
const want = process.argv[2] ?? '';
type Room = { x: number; y: number; w: number; h: number; exit: readonly number[] };
const mark = (i: number) => {
  const f = furn[i], t = tile[i];
  if (f) return f === F_SACK ? 's' : f === F_CHEST ? 'K' : f === F_BED || f === F_BIGBED ? 'B' : 'f';
  return warpIn.has(i) ? '^' : t === WALL ? '#' : t === DOOR ? 'D' : t === FLOOR ? '.' : t === STALL ? 'T' : '?';
};
const show = (name: string, r: Room, beds: readonly (readonly number[])[]) => {
  if (!name.includes(want)) return;
  const at = ([x, y]: readonly number[]) => `${x - r.x},${y - r.y}`;
  const here = beds.filter(([x, y]) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h);
  console.log(`## ${name} · 자리 ${r.x},${r.y} · ${r.w}×${r.h}칸 · 나가는 칸 ${at(r.exit)}${here.length ? ` · 자는 칸 ${here.map(at).join(' ')}` : ''}`);
  for (let y = 0; y < r.h; y++) console.log(String(y).padStart(2), Array.from({ length: r.w }, (_, x) => mark(I(r.x + x, r.y + y))).join(''));
};
for (const b of B) {
  const beds = b.beds ?? [];
  if (b.warp) show(b.name, b.warp, beds);
  if (b.cellar) show(`${b.name} 지하`, b.cellar, beds);
  if (b.upper) show(`${b.name} 2층`, b.upper, beds);
}
export {};
