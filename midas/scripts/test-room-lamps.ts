// 방 안의 등불 (render/lampArt.ts·roomLamps.ts, light.ts): 방마다 어울리는 촛불이 창과 가구를 피해 놓이고, 밤에는 둘레를 밝히며, 창이 있는 방은 낮에 꺼진다
import assert from 'node:assert/strict';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { B, I, innH, LIBRARY, MANOR_DUNGEON } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { LAMP_CUTS, LAMP_KINDS, lampCut, lampStyle, type LampName } from '../src/game/render/lampArt';
import { computeLight, light, overheadTintOf } from '../src/game/render/light';
import { manaRooms, type ManaRoom } from '../src/game/render/mana';
import { ATLAS } from '../src/game/render/manaPlace';
import { wallRows } from '../src/game/render/manaRooms';
import { flicker, lampFrame, lampItem, lampsBurn, lampsOf, litRooms, windowless } from '../src/game/render/roomLamps';

initVillage();
const roomOf = (name: string) => manaRooms().find((r) => r.name === name)!;
const redIn = (r: ManaRoom, x: number, y: number) => overheadTintOf(I(r.x + x, r.y + y)) >> 16;

// ── 자리 ──
const used = new Set<LampName>();
for (const r of manaRooms()) {
  const lamps = lampsOf(r), { plan } = r, arts = lamps.flatMap((l) => (l.art ? [l.art] : []));
  if (process.env.LAMPS) console.log(r.name, r.w, r.h, arts.map((a) => `${a.kind}${a.z === undefined ? '*' : ''}@${a.left},${a.top}`).join(' '));
  if (r.name === '우리 집 지하실') continue; // 아직 들어가는 길이 없는 방
  assert.ok(arts.length > 0, `${r.name}에 촛불이 있다`);
  assert.equal(arts.filter((a) => a.z !== undefined).length >= plan.items.filter((f) => lampItem(f.n)).length, true, `${r.name} 자료의 촛불이 모두 그려진다`);
  for (const l of lamps) assert.ok(l.x >= 0 && l.y >= 0 && l.x < r.w && l.y < r.h, `${r.name} 등불은 방 안에 있다`);
  for (const a of arts) {
    used.add(a.kind);
    assert.ok(ATLAS[lampCut(a.kind, a.metal)], `${r.name} ${a.kind} 그림이 있다`);
    if (a.z !== undefined) {
      // 탁자 위 등불: 작은 책상에는 한 칸 높이만 놓는다
      const desk = plan.items.find((f) => f.z === undefined && f.y === a.z && !lampItem(f.n) && f.x <= a.left && f.x + ATLAS[`in|${f.n}`][2] > a.left);
      if (desk && !desk.n.startsWith('feast')) assert.equal(LAMP_KINDS[a.kind].h, 1, `${r.name} ${desk.n} 위에는 작은 촛불만 놓인다`);
      continue;
    }
    // 벽 등: 바닥 위로 벽이 선 칸에 걸리고, 창·벽걸이·키 큰 장과 겹치지 않는다
    const y = Math.ceil(a.top), floorAt = [1, 2, 3, 4, 5].find((d) => r.floor.has((y + d) * 64 + a.left));
    assert.ok(!r.floor.has(y * 64 + a.left) && floorAt && floorAt < wallRows(r.pack) + 1, `${r.name} 벽 등 ${a.left},${a.top}이 벽에 걸린다`);
    const row = y + floorAt!;
    const hits = (x: number, w: number) => a.left < x + w && a.left + 1 > x;
    for (const [x, gy] of plan.glass ?? []) assert.ok(gy !== row || !hits(x, 1), `${r.name} 벽 등이 창 ${x}을 가리지 않는다`);
    for (const [x, gy] of plan.gothic ?? []) assert.ok(y > gy || y < gy - 4 || !hits(x, 2), `${r.name} 벽 등이 고딕 창 ${x}을 가리지 않는다`);
    if (plan.hearth !== undefined && r.floor.has(row * 64 + plan.hearth + 1) && !r.floor.has((row - 1) * 64 + plan.hearth + 1)) assert.ok(!hits(plan.hearth, 3), `${r.name} 벽 등이 벽난로에 걸치지 않는다`);
    for (const x of plan.windows) assert.ok(!hits(x, 2), `${r.name} 벽 등이 창 ${x}을 가리지 않는다`);
    for (const [n, x, wy] of plan.wall ?? []) { const [, , w, h] = n === 'quest' ? [0, 0, 3, 2] : ATLAS[`in|${n}`] ?? [0, 0, 2, 2]; assert.ok(y > wy || y < wy - h + 1 || !hits(x, w), `${r.name} 벽 등이 ${n}과 겹치지 않는다`); }
    for (const f of plan.items) { const [, , w, h] = ATLAS[`in|${f.n}`]; assert.ok(y > f.y || y <= f.y - h || !hits(f.x, w), `${r.name} 벽 등 앞을 ${f.n}이 가리지 않는다`); }
  }
}
assert.equal(used.size, Object.keys(LAMP_KINDS).length, `팩의 촛불 열네 가지가 모두 쓰인다 (빠진 것: ${Object.keys(LAMP_KINDS).filter((k) => !used.has(k as LampName))})`);
for (const cut of Object.keys(LAMP_CUTS)) if (cut.startsWith('lamp|skull')) assert.ok(LAMP_CUTS[cut].file.endsWith('v01'), '불꽃은 모두 주황이다 (몸을 바꾸는 빛과 헷갈리지 않게)');
assert.notEqual(lampStyle('강둑집').wall, lampStyle('마을 회관').wall, '서민 집과 회관의 촛대가 다르다');

// ── 일렁임 ──
const inn = roomOf(innH.name), lamps = lampsOf(inn);
for (const l of lamps) {
  const seen = Array.from({ length: 200 }, (_, k) => flicker(l, k * 37));
  assert.ok(seen.every((v) => v <= 1 + 1e-9 && v >= 1 - l.sway - 1e-9), '일렁임이 폭 안에 있다');
  assert.ok(Math.max(...seen) - Math.min(...seen) > l.sway / 2, '눈에 보일 만큼 일렁인다');
  assert.equal(lampFrame(l, false, 500), 0, '꺼지면 꺼진 그림이다');
  assert.deepEqual([...new Set(Array.from({ length: 40 }, (_, k) => lampFrame(l, true, k * 35)))].sort(), [1, 2, 3, 4], '불꽃 네 장이 모두 돈다');
}
assert.equal(flicker(lamps[0], 1234), flicker(lamps[0], 1234));

// ── 밤 ──
G.npcs = [];
[P.x, P.y] = [inn.x + 20, inn.y + 10]; // 주인공이 들어 있어 불이 켜진다
light.DL = 0;
light.room = inn;
computeLight(P, 0);
const [fx, fy] = inn.plan.fireplace!;
const red = (x: number, y: number) => redIn(inn, x, y);
const hearth = red(fx + 1, fy + 1), table = red(3, 8), corner = red(9, 16);
assert.ok(hearth > corner + 60 && table > corner + 40, `난로 앞과 촛불 곁이 구석보다 밝다 (${hearth}, ${table}, ${corner})`);
assert.ok(corner > 130, `구석도 알아볼 만큼은 밝다 (${corner})`);
const sample = () => [2, 3, 4, 5].map((dy) => overheadTintOf(I(inn.x + fx + 1, inn.y + fy + dy)));
const before = sample();
computeLight(P, 0);
assert.deepEqual(sample(), before, '같은 시각이면 같은 밝기다');
computeLight(P, 400);
assert.notDeepEqual(sample(), before, '시간이 지나면 일렁인다');
assert.ok(litRooms.has(inn) && lampsBurn(inn, 1), '사람이 든 집은 촛불이 켜진다');
const empty = manaRooms().find((r) => B.some((b) => b.name === r.name) && !litRooms.has(r) && !windowless(r))!;
assert.ok(empty && !windowless(empty) && !lampsBurn(empty, 1), '아무도 없는 집은 밤에도 꺼져 있다');

// 건물 번호가 없는 도서관과 회관 던전도 주인공이 들면 등불이 밝힌다
for (const r of [LIBRARY, MANOR_DUNGEON!]) {
  [P.x, P.y] = r.exit;
  light.room = r;
  computeLight(P, 0);
  const room = manaRooms().find((m) => m.x === r.x && m.y === r.y)!, l = lampsOf(room)[0];
  assert.ok(litRooms.has(room) && redIn(room, Math.round(l.x), Math.round(l.y)) > 200, `${room.name}의 촛불 곁이 밝다`);
}

// 창이 없는 던전은 아무도 없어도 등불이 탄다 (관전으로 들여다볼 때)
[P.x, P.y] = [inn.x + 20, inn.y + 10];
light.room = MANOR_DUNGEON!;
computeLight(P, 0);
const deep = roomOf('영주 저택 지하');
assert.ok(lampsBurn(deep, 1) && redIn(deep, Math.round(lampsOf(deep)[0].x), Math.round(lampsOf(deep)[0].y)) > 200, '던전의 촛불 곁이 밝다');

// ── 낮 ──
light.DL = 1;
computeLight(P, 0);
assert.equal(overheadTintOf(I(inn.x + 9, inn.y + 16)), 0xffffff, '낮에는 색조가 없다');
assert.ok(!windowless(inn) && !lampsBurn(inn, 0), '창으로 볕이 드는 방은 낮에 촛불을 켜지 않는다');
for (const name of ['농가 지하', '영주 저택 지하']) assert.ok(windowless(roomOf(name)) && lampsBurn(roomOf(name), 0), `창이 없는 ${name}은 낮에도 켜 둔다`);
console.log('방 등불 테스트 통과');
