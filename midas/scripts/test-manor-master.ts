// 마법사 저택 당주 멜키오르 (village/manorMaster.ts, 2027-01-01): 집·침대·하루·절·대사·비밀, 그리고 다른 주민을 밀지 않는지 본다
import assert from 'node:assert/strict';
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
import linesData from '../data/dialogue/lines.json';
import { foeOf, mateProfile } from '../src/game/combat/rowDuel';
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { initVillage } from '../src/game/initVillage';
import { bidA, I, indoor, lordH, pass, wizardH } from '../src/game/map/map';
import { roadPath } from '../src/game/map/path';
import { startChapter6 } from '../src/game/prologue/ch6';
import { materialLore } from '../src/game/rules/materials';
import { loadGame, saveGame } from '../src/game/save';
import { isCrafted } from '../src/game/units/crafted';
import { BELLA_ASKS, talkLine } from '../src/game/units/dialogue';
import { family } from '../src/game/units/people';
import { bedOf, plan, retarget } from '../src/game/units/schedule';
import { canBeConfidant } from '../src/game/village/confidants';
import { isFreeForLabor } from '../src/game/village/farmEconomy';
import { bowsToMaster, manorMaster, strollDay } from '../src/game/village/manorMaster';
import { canVenture } from '../src/game/village/venture';

seedEvents(412);
initVillage();
const home = wizardH!, master = () => manorMaster()!;

// 1) 맨 끝에 한 사람만 더해, 먼저 만든 주민의 번호·이름·자리를 밀지 않는다
assert.equal(G.npcs.filter((n) => n.name === '멜키오르').length, 1);
assert.ok(G.npcs.every((n) => n === master() || n.id < master().id));
assert.deepEqual([master().home, master().gender, master().mat], [home, 'M', '허물 (3단계)']);
assert.ok(isCrafted(master()) && !master().common);
assert.equal(master().exp?.level, 3);
for (const side of [mateProfile, (n: ReturnType<typeof master>) => foeOf(n)]) assert.equal(side(master()).art, 'manorMaster-m-01', '어느 편에 서든 제 그림이다');

// 2) 저택 식구는 저마다 제 침대가 있고 걸어서 닿는다. 당주는 제자들과 다른 방에서 잔다
const beds = family(home).map((n) => bedOf(n)!);
assert.equal(new Set(beds.map(String)).size, family(home).length);
assert.ok(beds.every(([x, y]) => home.beds!.some((b) => b[0] === x && b[1] === y) && roadPath(...home.door, x, y)));
const mine = bedOf(master())!;
assert.ok(beds.every((b) => b === beds[family(home).indexOf(master())] || Math.abs(b[1] - mine[1]) > 8), '제 방이 따로 있다');

// 3) 레이프·레아와는 가족이 아니다
const leif = G.npcs.find((n) => n.name === '레이프')!, bella = G.npcs.find((n) => n.name === '벨라')!;
assert.equal(leif.life!.ties.find((t) => t.targetId === master().id)?.kind, '동료');
assert.ok(!JSON.stringify(master().life).includes('동생'));

// 4) 하루: 여느 날은 저택을 나서지 않고, 나흘에 하루만 장터와 회관 앞을 걷는다. 시간 안에 닿는다
const out = [0, 1, 2, 3, 4, 5, 6, 7].filter(strollDay);
assert.deepEqual(out, [2, 6]);
for (const day of [1, 2]) for (const [h, far] of [[7, 0], [9, 0], [13, 150], [15.5, 120], [17.5, 0], [20, 0], [23.5, 0]] as const) {
  const n = master();
  G.mins = day * 1440 + h * 60;
  n.plan = plan(n, h);
  const away = day === 2 && far > 0;
  assert.equal(['market', 'hallFront'].includes(n.plan.zone!), away, `${day}일 ${h}시 ${n.plan.zone}`);
  retarget(n, false);
  const [x, y] = n.anchor!;
  assert.ok(pass(x, y) && (n.path.length || (n.x === x && n.y === y)), `${h}시에 갈 길이 있다`);
  if (away) {
    console.log(`${h}시 ${n.plan.zone} ${n.path.length}칸`);
    assert.ok(!indoor(x, y) && n.path.length < far * 2, '다음 일과가 오기 전에 닿는다 (1분에 두 칸)');
    if (n.plan.zone === 'hallFront') assert.ok(Math.max(Math.abs(x - lordH.door[0]), Math.abs(y - lordH.door[1])) <= 6);
  } else assert.equal(bidA[I(x, y)], home.id);
  [n.x, n.y] = [x, y];
}
// 의뢰·품일·깊이 아는 이웃에 들지 않는다
assert.ok(!canVenture(master()) && !canBeConfidant(master()));
for (let t = 0; t < 24; t++) assert.ok(!isFreeForLabor(master(), t, 3));

// 5) 당주가 곁을 지나가면 레이프가 고개를 숙인다. 서 있거나, 멀거나, 제자이거나, 자고 있으면 아니다
const m = master(), [cx, cy] = [187, 122];
Object.assign(leif, { x: cx, y: cy, path: [], key: 'bolt' });
Object.assign(bella, { x: cx, y: cy, path: [], key: 'study' });
Object.assign(m, { x: cx + 2, y: cy, path: [[cx + 3, cy]] });
assert.ok(bowsToMaster(leif) && !bowsToMaster(bella) && !bowsToMaster(m));
leif.key = 'sleep';
assert.ok(!bowsToMaster(leif));
leif.key = 'bolt';
m.x = cx + 4;
assert.ok(!bowsToMaster(leif));
Object.assign(m, { x: cx + 2, path: [] });
assert.ok(!bowsToMaster(leif));

// 6) 대사: 사용자가 쓴 세 마디만 한다. 벨라는 당주를 궁금해한다
const lines = (linesData as Record<string, string[]>)['당주'];
Object.assign(m, { key: 'stroll1', met: true });
const said = new Set(Array.from({ length: 200 }, () => talkLine(m)));
assert.deepEqual([...said].sort(), [...lines].sort());
Object.assign(bella, { key: 'study', met: true });
const asks = () => Array.from({ length: 400 }, (_, k) => { G.mins = 1440 + 600 + (k % 60); return talkLine(bella); }).includes(BELLA_ASKS);
assert.ok(asks());
m.job = '마법사';
assert.ok(!asks(), '당주가 없는 옛 판에서는 꺼내지 않는다');
m.job = '당주';

// 7) 비밀은 화면 글에 없다
const shown = JSON.stringify([m.life, materialLore('허물'), lines, mateProfile(m).job, mateProfile(m).skills.map((s) => s.name)]);
assert.ok(!/회춘|제물|젊어|노인|늙|거래|20,?000|변환|현자|기둥/.test(shown), shown);
assert.ok(!/유리|냉기|얼음/.test(JSON.stringify([mateProfile(m).job, mateProfile(m).skills.map((s) => s.name)])), '유리 마법사의 이름을 빌리지 않는다');

// 8) 저장하고 불러와도 한 사람 그대로다
startChapter6();
saveGame();
loadGame();
assert.equal(G.npcs.filter((n) => n.name === '멜키오르').length, 1);
assert.deepEqual([master().home, master().job, master().mat], [home, '당주', '허물 (3단계)']);
console.log('당주 멜키오르 통과');
