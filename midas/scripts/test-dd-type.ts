// 대열 전투의 글씨 크기(battle-dd/type.ts)와 먹선 창틀(battle-dd/frames)
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { STEPS, snapType } from '../src/game/battle-dd/type';

const DOTS: Record<string, number> = { Galmuri9: 10, Galmuri11: 12, Galmuri14: 15 };
for (let want = 6; want <= 200; want += 0.5) {
  const t = snapType(want);
  assert.equal(t.px % DOTS[t.name], 0, `${want}: 점이 딱 떨어지는 크기여야 한다`);
  if (want >= 10) assert.ok(Math.abs(t.px / want - 1) < 0.21, `${want} → ${t.px}: 바라던 크기에서 크게 벗어나지 않는다`);
}
assert.deepEqual([snapType(15), snapType(24), snapType(30)], [{ name: 'Galmuri14', px: 15 }, { name: 'Galmuri11', px: 24 }, { name: 'Galmuri14', px: 30 }]);

const dir = 'src/game/battle-dd/';
const css = readFileSync(`${dir}battle-dd.css`, 'utf8');
for (const [, n] of css.matchAll(/var\(--f(\d+)\)/g)) assert.ok(STEPS.includes(Number(n)), `--f${n}은 STEPS에 있어야 한다`);
assert.doesNotMatch(css, /serif/, '글꼴 이름은 type.ts에서만 정한다');
const frames = [...css.matchAll(/url\('\.\/(frames\/[^']+)'\)/g)].map((m) => m[1]);
assert.ok(new Set(frames).size === 4 && frames.every((f) => existsSync(dir + f)), '먹선 창틀 그림 넷이 있다');
console.log('전투 글씨·창틀 통과');
