// 잃은 팔다리의 까닭 (units/limbStory.ts): 맞아서는 잃지 않고, 옛 저장에 적힌 싸움의 까닭은 그대로 읽히고, 저장을 넘어간다.
import assert from 'node:assert/strict';
import { initVillage } from '../src/game/initVillage';
import { G } from '../src/game/core/state';
import { seedEvents } from '../src/game/core/random';
import type { Foe, LimbLoss, LimbName, Npc } from '../src/game/core/types';
import { P } from '../src/game/player/player';
import { foeAttack } from '../src/game/combat/fieldCombat';
import { loadGame, saveGame } from '../src/game/save';
import { npcBodyLines } from '../src/game/ui/recordPanel';
import { hurt, makeBody, PARTS } from '../src/game/units/body';
import { IRON_KNIGHT } from '../src/game/units/dialogue';
import { TW_MATS } from '../src/game/units/foes';
import { limbLossLines, lossLine, noteLimbLoss } from '../src/game/units/limbStory';
import { finishTransform } from '../src/game/village/economy';
import { npcHistoryLines, stepScars } from '../src/game/village/chronicle';

const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
seedEvents(7);
initVillage();
P.story = null;

const foe = (more: Partial<Foe>): Foe => ({ kind: 'tw', name: '뒤틀린 자', x: 40, y: 200, hp: 40, max: 40, armor: 2, dmg: 99, hit: 2, sleep: 0, aggr: true, sight: 6, desc: '', ...more });
/** 이 부위만 남겨 두고 때린다. 맞아서는 잃지 않는다(2026-12-29 사용자 결정). 옛 저장처럼 잃은 몸과 까닭을 적어 준다 */
const maim = (n: Npc, part: LimbName, f: Foe) => {
  const kept = structuredClone(n.body);
  for (const [k] of PARTS) if (k !== part) n.body[k].hp = 0;
  foeAttack(f, n);
  assert.equal(n.body[part].hp, 1, `${part}: 아무리 세게 맞아도 1은 남는다`);
  assert.equal(n.body.lostBy?.[part], undefined);
  for (const [k] of PARTS) if (k !== part) n.body[k].hp = kept[k].hp;
  n.body[part].hp = 0;
  noteLimbLoss(n.body, part, { how: 'fight', where: '가을빛 구릉', foe: f.mat ? `${f.mat}으로 뒤틀린 자` : f.name, kind: f.kind, mat: f.mat, twisted: f.twistedPart });
};
// 성한 몸을 거듭 때려도 팔다리는 남고 머리나 몸통으로만 쓰러진다
for (let i = 0; i < 200; i++) {
  const body = makeBody();
  let hits = 0;
  while (!hurt(body, 1 + (i % 9)).dead) hits++;
  assert.ok(hits < 80 && PARTS.every(([k]) => k === '머리' || k === '몸통' || body[k].hp >= 1));
  assert.ok(body.머리.hp === 0 || body.몸통.hp === 0);
}
const adults = G.npcs.filter((n) => n.job === '농부' && n.home !== P.home && n.name !== IRON_KNIGHT);
const [a, seller, plain] = adults;
[a.x, a.y] = [40, 200];
G.mins = (Math.floor(G.mins / 1440)) * 1440 + 21 * 60;

// 뒤틀린 자와 곰: 누구와, 어디서, 무슨 공격에
maim(a, '왼팔', foe({ mat: '소금', twistedPart: '다리' }));
maim(a, '오른다리', foe({ kind: 'bear', name: '곰' }));
const lines = npcBodyLines(a);
assert.match(lines[0], /왼팔\(잃음\), 오른다리\(잃음\)/);
assert.match(lines[1], /^· .+일 밤 가을빛 구릉에서 소금으로 뒤틀린 자와 싸우다가 소금 다리에 짓밟혀 왼팔이 뭉개졌다\.$/);
assert.match(lines[2], /곰과 싸우다가 앞발에 맞아 오른다리가 찢겨 나갔다\.$/);

// 흉터에도 같은 까닭이 남고, 내력에 두 번 적히지 않는다. 다툼을 원인으로 잇지 않는다
stepScars();
assert.deepEqual(a.scars!.map((s) => `· ${s.cause}`), lines.slice(1));
assert.ok(!npcHistoryLines(a).some((l) => l.startsWith('[흉터]')));
assert.ok(G.chronicle.filter((e) => e.kind === 'scar' && e.who.includes(a.id)).every((e) => e.causeId === undefined));

// 판 팔, 기록이 없는 옛 저장, 처음부터 다리가 없던 철의 기사
seller.transforming = { until: G.mins, fail: false, isEarth: false };
finishTransform(seller);
assert.match(npcBodyLines(seller)[1], /식구를 먹이려고 .+ 굳힌 왼팔을 잘라 팔았다\.$/);
plain.body.오른팔.hp = 0;
assert.equal(npcBodyLines(plain)[1], '· 오른팔을 어쩌다 잃었는지는 남은 기록이 없다.');
const old = makeBody();
old.왼다리.hp = 0;
assert.deepEqual(limbLossLines(old, ['왼다리']), ['왼다리는 마을에 오기 전부터 없었다.']);
assert.deepEqual(npcBodyLines({ ...plain, body: makeBody() } as Npc), ['[몸 상태] 상처 없이 멀쩡하다.']);

// 저장했다 불러와도 그대로다
saveGame();
loadGame();
assert.deepEqual(npcBodyLines(G.npcs.find((n) => n.id === a.id)!), lines);

// 문장 모양: 모든 뒤틀린 부위와 공격 이름이 빈칸 없이 이어진다
const say = (l: Partial<LimbLoss>) => lossLine('왼팔', { day: 3, hour: 9, how: 'fight', foe: '도적', ...l });
for (const [mat, , twisted] of TW_MATS) assert.ok(!/[{}‘]|undefined/.test(say({ kind: 'tw', mat, twisted })), `${mat} ${twisted}`);
for (const [blow, want] of [['단검', '단검에 찔려'], ['갑옷 조각 쏘기', '갑옷 조각'], ['번개 지팡이', '번개에'], ['돌팔매', '날아온 돌'], ['칼 베기', '칼에 베여'], ['포자', '‘포자’에 당해']]) assert.ok(say({ blow }).includes(want), blow);
const b = makeBody();
noteLimbLoss(b, '머리', { how: 'hunt' });
assert.equal(b.lostBy, undefined, '머리와 몸통은 적지 않는다');
console.log(lines.slice(1).join('\n'), '\n잃은 몸의 까닭 통과');
process.exit(0);
