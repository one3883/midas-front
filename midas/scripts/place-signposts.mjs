// 광장마을 갈림길마다 길 팻말을 세운다. 사용: node scripts/place-signposts.mjs [--dry]
//
// 흙길 칸 둘레(반지름 RING)를 한 바퀴 돌며 길이 몇 갈래로 끊겨 나가는지 센다. 세 갈래 이상이면 갈림길이다.
// 갈림길 가까운 풀밭에 2×2 팻말 그림(`울타리·우물·장터` 레이어, 지나갈 수 없다)을 놓고,
// `장소와 출입구`에 type="sign" 점을 더한다. 광장 앞 하나는 type="board"(광장 안내판)다.
// 팻말 글은 게임이 길찾기로 그 자리에서 계산한다(village/wayfinding.ts).
// 다시 돌리면 예전 팻말을 지우고 새로 놓는다. 끝나면 build-paper-map.mjs도 다시 돌린다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const TMX = join(here, '..', '..', '등잔주-Tiled', '등잔주-광장마을.tmx');
const dry = process.argv.includes('--dry');
let src = readFileSync(TMX, 'utf8');
const W = Number(src.match(/<map\b[^>]*\bwidth="(\d+)"/)[1]), H = Math.min(Number(src.match(/<map\b[^>]*\bheight="(\d+)"/)[1]), 240), RING = 6, MIN_GAP = 22, ARC_MIN = 3;
const L = {};
for (const m of src.matchAll(/<layer id="[0-9]+" name="([^"]+)"[^>]*><data encoding="csv">([^]*?)<\/data>/g)) {
  L[m[1]] = m[2].trim().split(/[^0-9]+/).map(Number);
}
const TOWN_PROPS = Number(src.match(/<tileset firstgid="([0-9]+)" name="Minifantasy_TownsProps"/)[1]);
const SIGN = [[0, 0, 16 + 11 * 28], [1, 0, 17 + 11 * 28], [0, 1, 16 + 12 * 28], [1, 1, 17 + 12 * 28]].map(([dx, dy, t]) => [dx, dy, TOWN_PROPS + t]);
const I = (x, y) => y * W + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const objects = [...src.matchAll(/<object id="([0-9]+)" name="([^"]*)" type="([^"]*)" x="([0-9.]+)" y="([0-9.]+)"/g)]
  .map((m) => ({ id: +m[1], name: m[2], type: m[3], x: Math.floor(+m[4] / 8), y: Math.floor(+m[5] / 8) }));

// 예전 팻말 지우기
for (const o of objects.filter((o) => o.type === 'sign' || o.type === 'board')) {
  for (const [dx, dy, g] of SIGN) if (inMap(o.x + dx, o.y + dy - 1) && L['울타리·우물·장터'][I(o.x + dx, o.y + dy - 1)] === g) L['울타리·우물·장터'][I(o.x + dx, o.y + dy - 1)] = 0;
}
src = src.replace(/<object id="[0-9]+" name="[^"]*" type="(sign|board)"[^>]*><point\/><\/object>\r?\n?/g, '');

const road = (x, y) => inMap(x, y) && L['흙길'][I(x, y)] > 0 && !L['건물과 풍차'][I(x, y)];
const court = (x, y) => inMap(x, y) && L['광장과 뜰'][I(x, y)] > 0;
const walkway = (x, y) => road(x, y) || court(x, y);
// 팻말을 놓을 수 있는 풀밭: 그림이 하나도 없고 막힌 칸도 아니다
const free = (x, y) => inMap(x, y) && x >= 8 && ['미다스 강과 강기슭', '흙길', '광장과 뜰', '경작지', '건물과 풍차', '울타리·우물·장터', '충돌', '숲 뒤줄', '숲 가운데줄', '숲 앞줄', '나무와 들꽃']
  .every((n) => !L[n][I(x, y)]);

// 1) 갈림길 찾기
const ring = [];
for (let k = -RING; k < RING; k++) ring.push([k, -RING]);
for (let k = -RING; k < RING; k++) ring.push([RING, k]);
for (let k = RING; k > -RING; k--) ring.push([k, RING]);
for (let k = RING; k > -RING; k--) ring.push([-RING, k]);
const junction = new Uint8Array(W * H);
for (let y = RING; y < H - RING; y++) for (let x = RING; x < W - RING; x++) {
  if (!road(x, y) || court(x, y)) continue;
  const on = ring.map(([dx, dy]) => walkway(x + dx, y + dy));
  // 집 앞 골목(폭 1~2칸)은 갈래로 세지 않는다. 폭이 ARC_MIN칸 이상인 길만 센다
  let arcs = 0;
  for (let k = 0; k < on.length; k++) {
    if (!on[k] || on[(k + on.length - 1) % on.length]) continue;
    let len = 0;
    while (len < on.length && on[(k + len) % on.length]) len++;
    if (len >= ARC_MIN) arcs++;
  }
  if (arcs >= 3) junction[I(x, y)] = 1;
}
const centers = [];
const seen = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) {
  if (!junction[i] || seen[i]) continue;
  const q = [i]; seen[i] = 1; let sx = 0, sy = 0;
  for (let h = 0; h < q.length; h++) {
    const c = q[h], cx = c % W, cy = (c / W) | 0; sx += cx; sy += cy;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = I(cx + dx, cy + dy);
      if (inMap(cx + dx, cy + dy) && junction[n] && !seen[n]) { seen[n] = 1; q.push(n); }
    }
  }
  centers.push({ x: Math.round(sx / q.length), y: Math.round(sy / q.length), size: q.length });
}

// 2) 팻말 자리: 갈림길에서 가까운 풀밭 2×2, 아래 줄이 길에 닿는 곳
const avoid = ['나무꾼 집'].map((n) => objects.find((o) => o.name === n)).filter(Boolean); // 6장 움막 둘레 버려진 밭 자리
function spotNear(cx, cy) {
  let best = null, bestD = Infinity;
  for (let y = cy - 8; y <= cy + 8; y++) for (let x = cx - 8; x <= cx + 8; x++) {
    // (x, y) = 팻말 왼쪽 아래 칸. 그림은 (x..x+1, y-1..y)
    if (![[0, -1], [1, -1], [0, 0], [1, 0]].every(([dx, dy]) => free(x + dx, y + dy))) continue;
    if (!free(x - 1, y) && !free(x + 2, y) && !walkway(x - 1, y) && !walkway(x + 2, y)) continue;
    const touches = walkway(x, y + 1) || walkway(x + 1, y + 1) || walkway(x - 1, y) || walkway(x + 2, y);
    if (!touches) continue;
    if (avoid.some((a) => Math.abs(a.x - x) + Math.abs(a.y - y) < 30)) continue;
    if (objects.some((o) => o.type === 'door' && Math.abs(o.x - x) <= 2 && Math.abs(o.y - y) <= 3)) continue;
    const d = Math.abs(x - cx) + Math.abs(y - cy);
    if (d < bestD) { bestD = d; best = [x, y]; }
  }
  return best;
}
const placed = [];
for (const c of centers.sort((a, b) => b.size - a.size)) {
  if (placed.some((p) => Math.abs(p.jx - c.x) + Math.abs(p.jy - c.y) < MIN_GAP)) continue;
  const s = spotNear(c.x, c.y);
  if (s) placed.push({ x: s[0], y: s[1], jx: c.x, jy: c.y });
}

// 3) 광장 안내판: 광장 남쪽 출입구 곁 (광장 바닥 위에도 세울 수 있다)
const freeOrCourt = (x, y) => free(x, y) || (inMap(x, y) && court(x, y) && ['미다스 강과 강기슭', '흙길', '경작지', '건물과 풍차', '울타리·우물·장터', '충돌', '숲 뒤줄', '숲 가운데줄', '숲 앞줄', '나무와 들꽃'].every((n) => !L[n][I(x, y)]));
const square = objects.find((o) => o.type === 'square');
let board = null;
for (let r = 3; r < 40 && !board; r++) for (let y = square.y + r; y >= square.y - r && !board; y--) for (let x = square.x - r; x <= square.x + r && !board; x++) {
  if (Math.abs(x - square.x) + Math.abs(y - square.y) !== r) continue;
  if ([[0, -1], [1, -1], [0, 0], [1, 0]].every(([dx, dy]) =>
    freeOrCourt(x + dx, y + dy) && !(Math.abs(x + dx - square.x) <= 1 && y + dy >= square.y - 3 && y + dy <= square.y + 1))
    && !objects.some((o) => o.type === 'door' && Math.abs(o.x - x) <= 2 && Math.abs(o.y - y) <= 3)
    && (walkway(x, y + 1) || walkway(x + 1, y + 1) || walkway(x - 1, y) || walkway(x + 2, y))) board = { x, y };
}

console.log(`갈림길 ${centers.length}곳, 팻말 ${placed.length}개, 광장 안내판 ${board ? `(${board.x},${board.y})` : '없음'}`);
for (const p of placed) console.log(`  팻말 (${p.x},${p.y}) ← 갈림길 (${p.jx},${p.jy})`);
if (dry) process.exit(0);

let nextId = Number(src.match(/nextobjectid="([0-9]+)"/)[1]);
const lines = [];
const stamp = (p, name, type) => {
  for (const [dx, dy, g] of SIGN) L['울타리·우물·장터'][I(p.x + dx, p.y + dy - 1)] = g;
  lines.push(`<object id="${nextId++}" name="${name}" type="${type}" x="${p.x * 8 + 4}" y="${p.y * 8 + 4}"><point/></object>`);
};
placed.forEach((p, k) => stamp(p, `갈림길 팻말 ${k + 1}`, 'sign'));
if (board) stamp(board, '광장 안내판', 'board');
const eol = src.includes('\r\n') ? '\r\n' : '\n';
src = src.replace(/(<objectgroup id="[0-9]+" name="장소와 출입구"[^>]*>[^]*?)(<\/objectgroup>)/, (_, body, close) => body + lines.join(eol) + eol + close);
src = src.replace(/nextobjectid="[0-9]+"/, `nextobjectid="${nextId}"`);
const name = '울타리·우물·장터';
src = src.replace(new RegExp(`(<layer id="[0-9]+" name="${name}"[^>]*><data encoding="csv">)([^]*?)(</data>)`), (_, open, body, close) => {
  let i = 0;
  return open + body.replace(/[0-9]+/g, () => String(L[name][i++])) + close;
});
writeFileSync(TMX, src);
console.log('저장했다.');
