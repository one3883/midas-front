// 마을 마무리 그림: 굴뚝 연기(render/chimneys.ts)와 주먹 타격 그림(render/blowArt.ts). 바깥 가로등은 test-room-lamps의 flicker를 함께 쓴다
import assert from 'node:assert/strict';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { duelNight } from '../src/game/combat/duelBackdrop';
import { B, OUTDOOR_H } from '../src/game/map/map';
import { BLOW_SIZE, blowDots } from '../src/game/render/blowArt';
import { CHIMNEYS, puffs, smoking } from '../src/game/render/chimneys';
import { family } from '../src/game/units/people';

initVillage();
const chimney = (name: string) => CHIMNEYS.find((c) => c.name === name)!;
const at = (h: number) => { G.mins = Math.floor(G.mins / 1440) * 1440 + h * 60; };

// ── 굴뚝: 문을 연 동안에만 ──
for (const [name, open, shut] of [['대장간', 10, 21], ['빵집', 8, 17]] as const) {
  const c = chimney(name), b = B.find((k) => k.name === name)!;
  assert.ok(Math.abs(c.x - b.door[0]) < 7 && c.y < b.door[1] - 6 && c.y > b.door[1] - 18, `${name} 굴뚝은 제 지붕 위에 있다`);
  at(open);
  assert.equal(smoking(c), true, `${name}은 문을 연 동안 연기가 난다`);
  const hurt = family(b).map((n) => [n, n.injuredUntil] as const);
  for (const [n] of hurt) n.injuredUntil = G.mins + 600;
  assert.equal(smoking(c), false, `${name} 식구가 모두 다친 날은 연기가 없다`);
  for (const [n, was] of hurt) n.injuredUntil = was;
  at(shut);
  assert.equal(smoking(c), false, `${name}은 문을 닫으면 연기가 멎는다`);
}
// 창고 연기는 시신을 태운다는 표시다: 소각로가 탈 때만 짙게 난다
const depotSmoke = CHIMNEYS.find((c) => c.dark)!;
delete G.crematorUntil;
assert.equal(smoking(depotSmoke), false);
G.crematorUntil = G.mins + 60;
assert.equal(smoking(depotSmoke), true);
delete G.crematorUntil;
const thick = (c: typeof depotSmoke) => Math.max(...[0, 700, 1500, 2300].flatMap((t) => puffs(c, t, false).map((p) => p.a)));
assert.ok(thick(depotSmoke) > thick(chimney('빵집')) * 1.5, '소각로 연기가 훨씬 짙다');
assert.ok(puffs(chimney('빵집'), 5000, true).reduce((n, p) => n + p.dx, 0) > puffs(chimney('빵집'), 5000, false).reduce((n, p) => n + p.dx, 0), '바람 센 날은 더 눕는다');

// ── 타격 그림: 네 장이 그림 안에 들어오고 큰 것이 더 넓다 ──
const width = (heavy: boolean) => { const xs = blowDots(1, heavy).map((d) => d[0]); return Math.max(...xs) - Math.min(...xs); };
for (const heavy of [false, true]) for (let frame = 0; frame < 4; frame++) {
  const dots = blowDots(frame, heavy);
  assert.ok(dots.length > 0 && dots.every(([x, y]) => x >= 0 && y >= 0 && x < BLOW_SIZE && y < BLOW_SIZE));
}
assert.ok(width(true) > width(false));

// ── 밤의 전투 화면: 바깥만 하늘 따라 어두워지고, 집·굴·던전 안은 늘 같다 (combat/duelBackdrop.ts duelNight) ──
{
  const weather = G.weather, out = OUTDOOR_H - 1;
  G.weather = '맑음';
  at(12); assert.equal(duelNight(out), 0, '맑은 한낮은 그대로다');
  at(19.5); const dusk = duelNight(out);
  assert.ok(dusk > 0.3 && dusk < 0.7, '저녁에는 반쯤 어둡다');
  at(23); assert.equal(duelNight(out), 1, '밤에는 다 어둡다');
  assert.equal(duelNight(OUTDOOR_H), 0, '실내는 밤에도 그대로다');
  at(12); G.weather = '비';
  assert.ok(duelNight(out) > 0 && duelNight(out) < dusk, '비 오는 낮은 조금 어둑하다');
  G.weather = weather;
}
console.log('마을 마무리 그림 확인');
