// 영주의 딸 셀린 (village/lordDaughter.ts, 2027-01-01): 집·침대·하루·대사, 그리고 다른 주민을 밀지 않는지 본다
import assert from 'node:assert/strict';
const store = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
import linesData from '../data/dialogue/lines.json';
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { bidA, guardH, I, indoor, lordH, pass } from '../src/game/map/map';
import { roadPath } from '../src/game/map/path';
import { initVillage } from '../src/game/initVillage';
import { startChapter6 } from '../src/game/prologue/ch6';
import { lookOf } from '../src/game/render/manaPeople';
import { loadGame, saveGame } from '../src/game/save';
import { isCrafted } from '../src/game/units/crafted';
import { talkLine } from '../src/game/units/dialogue';
import { family } from '../src/game/units/people';
import { bedOf, plan, retarget } from '../src/game/units/schedule';
import { canStudyForPay } from '../src/game/village/knightSchool';
import * as PARTY_LINES from '../src/game/village/questPartyLines';
import { canVenture } from '../src/game/village/venture';

seedEvents(412);
initVillage();
const all = () => G.npcs.filter((n) => n.name === '셀린');
const celine = () => all()[0];

// 1) 맨 끝에 한 사람만 더해, 먼저 만든 주민의 번호·이름·자리를 밀지 않는다
assert.equal(all().length, 1);
assert.ok(G.npcs.every((n) => n === celine() || n.job === '당주' || n.id < celine().id));
assert.deepEqual([celine().home, celine().gender, celine().mat], [lordH, 'F', '거울 유리']);
assert.ok(isCrafted(celine()) && !celine().common);

// 2) 회관 식구는 저마다 제 침대가 있고, 걸어서 닿는다
const beds = family(lordH).map((n) => bedOf(n)!);
assert.equal(new Set(beds.map(String)).size, family(lordH).length, '침대가 겹치지 않는다');
assert.ok(beds.every(([x, y]) => lordH.beds!.some((b) => b[0] === x && b[1] === y)), '바닥에서 자는 식구가 없다');
assert.ok(beds.every(([x, y]) => roadPath(...lordH.door, x, y)), '문에서 침대까지 길이 있다');

// 3) 영주와는 가족이고, 회관에서 일하는 사이로 적히지 않는다
const lord = G.npcs.find((n) => n.job === '영주')!;
assert.equal(celine().life!.ties.find((t) => t.targetId === lord.id)?.kind, '가족');
assert.equal(lord.life!.ties.find((t) => t.targetId === celine().id)?.kind, '가족');
assert.ok(!JSON.stringify(celine().life).includes('함께 일한다'));

// 4) 하루: 일찍 나와 돌아다니다 초소 몇 칸 앞에 서고, 회관 문 앞에서 서성이다 어두워야 들어간다
const day: [number, string][] = [[6, 'square'], [10, 'tailor'], [12, 'bakery'], [14, 'moat'], [16.5, 'guardFront'], [18, 'hallFront'], [20.5, 'home'], [23, 'bed']];
for (const [h, zone] of day) {
  const n = celine();
  G.mins = h * 60;
  n.plan = plan(n, h);
  assert.equal(n.plan.zone, zone, `${h}시`);
  retarget(n, false);
  const [x, y] = n.anchor!;
  if (zone === 'guardFront') assert.ok(n.path.length < 90 * 2, '17시 전에 초소 앞에 닿는다 (1분에 두 칸)');
  assert.ok(pass(x, y) && (n.path.length || (n.x === x && n.y === y)), `${h}시에 갈 길이 있다`);
  if (zone === 'guardFront' || zone === 'hallFront') {
    const [dx, dy] = (zone === 'guardFront' ? guardH : lordH).door, far = Math.max(Math.abs(x - dx), Math.abs(y - dy));
    assert.ok(!indoor(x, y) && far >= 2 && far <= 6, `${zone}: 문에서 몇 칸 떨어진 바깥이다`);
  }
  if (zone === 'home' || zone === 'bed') assert.equal(bidA[I(x, y)], lordH.id);
  [n.x, n.y] = [x, y];
}

// 5) 의뢰를 나가지 않고, 2단계를 배우러 가지 않는다
assert.ok(!canVenture(celine()) && !canStudyForPay(celine()));

// 6) 대사: 사용자가 쓴 평소 말만 한다. 지하 이야기는 인연이 쌓인 뒤로 미뤘다
const lines = (linesData as Record<string, string[]>)['영주의 딸'];
assert.equal(lines.length, 3);
assert.ok(!lines.some((l) => /아래층|지하|바닥 밑/.test(l)));
Object.assign(celine(), { key: 'stroll1', met: true });
const said = new Set(Array.from({ length: 300 }, () => talkLine(celine())));
assert.ok(lines.every((l) => said.has(l)), '제 대사가 모두 나온다');
assert.equal(JSON.stringify(PARTY_LINES).split('셀린').length - 1, 2, '다프네가 벗의 이름을 부른다');

// 7) 은빛 긴 머리
assert.ok((lookOf(celine() as any) as { wear: [string, number][] }).wear.some(([part, tone]) => part === 'longlush' && tone < 2));

// 8) 저장하고 불러와도 한 사람 그대로다
startChapter6();
saveGame();
loadGame();
assert.equal(all().length, 1);
assert.deepEqual([celine().home, celine().job, celine().mat], [lordH, '영주의 딸', '거울 유리']);
console.log('영주의 딸 셀린 통과');
