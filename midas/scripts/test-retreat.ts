import assert from 'node:assert/strict';
import { act, actor, canFlee, roll, type Battle } from '../src/game/battle-dd/engine';
import { MINDS } from '../src/game/battle-dd/roster';
import { duelOpen, joinFieldDuel, startDuel } from '../src/game/combat/duel';
import { fieldEngage, foeFieldBattle, stepFieldBattles } from '../src/game/combat/fieldRow';
import { applyRow, makeRowDuel, setRowView, type RowDuel } from '../src/game/combat/rowDuel';
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import { dayOf } from '../src/game/core/time';
import type { FamilyRelic, Foe, Npc, RelicArm } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { vaultRelics } from '../src/game/map/dungeonCrates';
import { ETERNAL_POSTS } from '../src/game/map/eternalPosts';
import { epass, guardH } from '../src/game/map/map';
import { POSTS } from '../src/game/map/southwestPosts';
import { P } from '../src/game/player/player';
import { cam } from '../src/game/render/screen';
import { GAME_RELICS, fitsJob } from '../src/game/rules/gameRelics';
import { JOB_ARM, armsOf } from '../src/game/rules/relicArms';
import { RELIC_WAIT } from '../src/game/rules/relicPrices';
import { RELIC_ARM_WEAR } from '../src/game/rules/relicWear';
import { loadGame, saveGame } from '../src/game/save';
import { logLines } from '../src/game/ui/log';
import { checkDiscovery } from '../src/game/units/awareness';
import { stepNpc } from '../src/game/units/npcAI';
import { mk, npcDie } from '../src/game/units/people';
import { PLAYER_ID } from '../src/game/units/thoughts';
import { buyWare, giveRelic, stepRelicTrade, takeVault, wares } from '../src/game/village/relicTrade';
import { makePostFoe } from '../src/game/village/southwestPosts';

const saves = new Map<string, string>();
Object.assign(globalThis, { localStorage: {
  getItem: (k: string) => saves.get(k) ?? null,
  setItem: (k: string, v: string) => saves.set(k, v),
  removeItem: (k: string) => saves.delete(k),
} });
let opened: RowDuel, done: () => void;
setRowView((row, end) => { opened = row; done = end; return { destroy() {} }; });

function fresh() {
  seedEvents(412);
  initVillage();
  Object.assign(G, { paused: false, mystery: null, mysteryEnd: 'silent', mins: 40 * 1440 + 12 * 60, foes: [], storeRelics: [] });
  Object.assign(P, { gone: false, form: 'human', story: 'free', arm: null, stress: 0, x: 20, y: 200, relicBag: [], relicArms: [], wantedLevel: 0 });
  logLines.length = 0;
}
const enemy = (kind: Foe['kind'] = 'bandit'): Foe => ({
  kind, name: '시험 상대', x: P.x + 1, y: P.y, hp: 24, max: 24, armor: 0, dmg: 3, hit: 0.55, sleep: 0, aggr: true, sight: 10, desc: '',
});
function resident(name: string, extra: Partial<Npc> = {}) {
  const n = mk('경비병', guardH, 30, { name, common: true, fightJob: 'guard', ...extra }, () => 0);
  [n.x, n.y] = [extra.x ?? P.x, extra.y ?? P.y + 1];
  return n;
}
const companion = (name: string) => resident(name, { follow: true, attitude: '우호', mateDay: dayOf() });
const rngAt = (lo: number, hi: number) => {
  for (let rng = 0; ; rng++) {
    const n = roll({ rng });
    if (n >= lo && n < hi) return rng;
  }
};
function takeTurn(row: RowDuel, rng = rngAt(0, 0.7)) {
  const b = row.battle;
  b.turn = row.hero.id;
  b.round = Math.max(1, b.round);
  b.rng = rng;
  assert.equal(actor(b), row.hero);
  return b;
}
const escape = (b: Battle) => assert.ok(act(b, { kind: 'retreat' }));
const remove = (b: Battle, id: string) => { b.heroes = b.heroes.filter((u) => u.id !== id); };

// 보통 싸움, 기습당한 첫 라운드, 후퇴 금지 대본, 주인공이 끼어든 싸움
{
  fresh();
  const foe = enemy();
  const row = makeRowDuel(foe, [], [], null);
  const b = takeTurn(row);
  assert.ok(canFlee(b));
  b.surprised = 'hero';
  b.round = 1;
  const before = b.rng;
  assert.ok(!canFlee(b) && !act(b, { kind: 'retreat' }));
  assert.equal(b.rng, before);
  assert.equal(b.turn, row.hero.id);
  b.round++;
  assert.ok(canFlee(b));
  const script = takeTurn(makeRowDuel(foe, [], [], null, { noFlee: true }));
  assert.ok(!canFlee(script) && !act(script, { kind: 'retreat' }));
  const [x, y] = Array.from({ length: 100 }, (_, i) => [100, 50 + i] as const)
    .find(([x, y]) => [-1, 0, 1, 2].every((dx) => [-1, 0, 1].every((dy) => epass(x + dx, y + dy))))!;
  [P.x, P.y] = [x + 1, y];
  Object.assign(cam, { camX: x - 20, camY: y - 20, cols: 40, rows: 40 });
  const n = resident('끼어든 동료', { x: x - 1, y });
  const fieldFoe = Object.assign(enemy('tw'), { x, y });
  G.foes = [fieldFoe];
  assert.ok(fieldEngage(n, fieldFoe), '지도 전투를 시작한다');
  G.tick++;
  stepFieldBattles();
  assert.ok(joinFieldDuel(foeFieldBattle(fieldFoe)!), '지도 전투에 합류한다');
  assert.ok(duelOpen() && canFlee(opened.battle));
  escape(takeTurn(opened));
  assert.equal(opened.battle.outcome, 'fled');
  done();
}

// 실패는 차례만 쓰고 다음 확률이 5 오른다. 거부하면 성공할 굴림이어도 실패한다.
{
  fresh();
  const row = makeRowDuel(enemy(), [], [companion('동료')], null);
  const b = takeTurn(row, rngAt(0.7, 0.75));
  const mate = row.mates[0].unit;
  for (const u of b.heroes) { u.stress = 0; u.short = 0; u.buffs = []; u.mind = null; }
  mate.buffs.push({ buff: { stressTaken: 50 }, turns: 5, from: 'skill' });
  b.queue = [{ id: mate.id, v: 10 }];
  escape(b);
  assert.equal(b.outcome, null);
  assert.equal(b.retreats, 1);
  assert.equal(actor(b), mate);
  assert.deepEqual(b.heroes.map((u) => u.stress), [0, 0]);
  b.rng = rngAt(0.7, 0.75);
  escape(b);
  assert.equal(b.outcome, 'fled');
  assert.deepEqual([row.hero.stress, mate.stress], [20, 30]);

  const refused = makeRowDuel(enemy(), [], [companion('남은 동료')], null);
  const c = takeTurn(refused, rngAt(0, 0.33));
  refused.hero.mind = MINDS.find((m) => m.refuse?.includes('retreat'))!;
  c.queue = [{ id: refused.mates[0].unit.id, v: 10 }];
  escape(c);
  assert.equal(c.retreats, 1);
  assert.equal(c.outcome, null);
  assert.equal(actor(c), refused.mates[0].unit);
}

// 동료가 동시에 200에 닿아도 모두 답한 뒤 후퇴한다. 적의 차례와 다음 라운드는 없다.
{
  fresh();
  const killed = companion('죽인 동료'), twisted = companion('뒤틀린 동료');
  const foe = enemy();
  G.foes = [foe];
  startDuel(foe, killed, [], undefined, undefined, null, [twisted]);
  const b = takeTurn(opened);
  for (const { unit } of opened.mates) {
    assert.ok(unit.into);
    unit.stress = 195;
  }
  const [first, second] = b.heroes.filter((u) => u.into);
  const round = b.round, foeActs = b.foes[0].acts;
  const firstRelic = GAME_RELICS.find((r) => r.gear && !r.weapon)!.id;
  const secondRelic = GAME_RELICS.find((r) => r.gear && !r.weapon && r.id !== firstRelic)!.id;
  killed.relicBag = [firstRelic];
  twisted.relicBag = [secondRelic];
  killed.giftRelics = [firstRelic];
  twisted.giftRelics = [secondRelic];
  escape(b);
  assert.equal(b.plea, first.id);
  assert.ok(!b.outcome && !act(b, { kind: 'pass' }));
  assert.ok(act(b, { kind: 'mercy', kill: true }));
  assert.equal(b.plea, second.id);
  assert.equal(b.outcome, null);
  assert.ok(act(b, { kind: 'mercy', kill: false }));
  assert.deepEqual(b.mercy, [first.id]);
  assert.ok(b.turned?.[second.id]);
  assert.equal(b.outcome, 'fled');
  assert.equal(b.round, round);
  assert.equal(b.foes.find((u) => u.id === 'foe0')!.acts, foeActs);
  done();
  assert.ok(!G.npcs.includes(killed) && !G.npcs.includes(twisted));
  assert.ok(G.foes.some((u) => u.origin === twisted.name && u.sleep > 0));
  assert.ok(P.relicBag?.includes(firstRelic) && P.relicBag.includes(secondRelic));
  assert.equal(logLines.filter((line) => line.t.startsWith('[임시] 동료의 유물')).length, 1);
}

// 물을 사람이 없으면 그냥 뒤틀린다. 아무도 살아서 빠져나갈 수 없으면 진다.
for (const allLost of [false, true]) {
  fresh();
  const row = makeRowDuel(enemy(), [], [companion('동료')], null);
  const b = takeTurn(row);
  const mate = row.mates[0].unit;
  b.judge = undefined;
  mate.stress = 195;
  if (allLost) remove(b, row.hero.id);
  b.turn = mate.id;
  escape(b);
  assert.ok(!b.plea && b.turned?.[mate.id]);
  assert.equal(b.outcome, allLost ? 'lose' : 'fled');
}

// 고정된 자리의 적은 체력을 회복하고 떠도는 적은 상처를 지닌다. 곧바로 발견되어 다시 싸우지 않는다.
for (const post of [ETERNAL_POSTS[0], POSTS.find((p) => p.id === 'pitMiddle')!, POSTS.find((p) => p.id === 'rocks')!, null]) {
  fresh();
  const foe = post ? makePostFoe(post, post.foes.findIndex((f) => f.boss) === -1 ? 0 : post.foes.findIndex((f) => f.boss)) : enemy('tw');
  foe.hp = Math.floor(foe.max / 2);
  if (post) [P.x, P.y] = [foe.x, foe.y];
  G.foes = [foe];
  startDuel(foe);
  escape(takeTurn(opened));
  done();
  assert.ok(foe.sleep > 0);
  assert.equal(foe.hp, post && !foe.slowHeal ? foe.max : Math.floor(foe.max / 2));
  checkDiscovery();
  assert.ok(!duelOpen());
}
{
  fresh();
  const n = resident('수배자를 쫓는 경비병', { attitude: '적대', facing: [0, 0] });
  P.wantedLevel = 2;
  startDuel(n);
  escape(takeTurn(opened));
  done();
  // 물러설 자리가 좁아 경비병 코앞에 남은 경우도 확인한다.
  [P.x, P.y] = [n.x, n.y];
  checkDiscovery();
  stepNpc(n, 12);
  assert.ok(!duelOpen());
  G.mins = n.retreatUntil!;
  checkDiscovery();
  assert.ok(duelOpen());
  escape(takeTurn(opened));
  done();
}

const trinket = GAME_RELICS.find((r) => r.gear && !r.weapon && fitsJob(r.id, ['guard']) && r.grade !== '전설')!.id;
const why = { name: '시험 유물의 주인', job: '경비병', house: '초소', day: 8, hunger: 0 };
const makeArm = (key: string, grade: RelicArm['grade'] = '영웅'): RelicArm => ({
  key, of: JOB_ARM.guard, grade, rank: 2, dur: 73, why, soul: { habit: 'loyal', hates: [99], refuses: [] },
});
const countArm = (key: string) => armsOf(P).filter((a) => a.key === key).length +
  G.npcs.flatMap((n) => armsOf(n)).filter((a) => a.key === key).length +
  (G.storeRelics ?? []).filter((r) => r.gear?.key === key).length +
  G.familyRelics.filter((r) => r.gear?.key === key && r.state.kind !== 'held').length;

// 이김, 후퇴, 주인공이 쓰러진 뒤 동료가 이김, 전멸, 고정 인물의 큰 부상.
for (const result of ['win', 'fled', 'heroDown', 'lose', 'protected'] as const) {
  fresh();
  const kin = resident('남은 식구');
  const mate = result === 'protected' ? resident('클라라', { common: false }) : companion('유물을 가진 동료');
  const other = companion('살아남을 동료');
  const gifted = makeArm('arm:test:gift');
  const looseLegend = makeArm('arm:test:legend', '전설');
  P.relicArms = [gifted];
  assert.ok(giveRelic(mate, gifted.key));
  if (result === 'lose') (mate.relicArms ??= []).push(looseLegend);
  const family: FamilyRelic = {
    origin: { id: -88, name: '온몸 주인', day: dayOf() }, homeId: mate.home.id, grade: '전설', habit: 'loyal',
    grudges: [], grievance: 'family', gear: makeArm('arm:test:family', '전설'),
    state: { kind: 'held', makerId: mate.id, holderId: mate.id },
  };
  G.familyRelics.push(family);
  mate.relicBag = [trinket];
  G.relicOrigins[trinket] = why;
  // 셋 다 주인공이 준 것으로 본다. 원래 그 사람 것은 아래에서 따로 본다
  mate.giftRelics!.push(trinket, family.gear!.key, looseLegend.key);
  if (result === 'win') P.relicBag = [trinket];

  const foe = enemy(), row = makeRowDuel(foe, [], [mate, other], null);
  const b = takeTurn(row);
  const unit = row.mates.find((m) => m.ref === mate)!.unit;
  if (result === 'fled') unit.used[`arm:${gifted.key}`] = 1;
  remove(b, unit.id);
  if (result === 'lose' || result === 'heroDown') remove(b, row.hero.id);
  if (result === 'lose') remove(b, row.mates.find((m) => m.ref === other)!.unit.id);
  if (result === 'fled') escape(b);
  else b.outcome = result === 'lose' ? 'lose' : 'win';
  applyRow(row);
  assert.ok(!kin.relicBag?.length && !kin.relicArms?.length);
  assert.equal(countArm(gifted.key), 1);
  assert.equal(countArm(family.gear!.key), 1);

  if (result === 'protected') {
    assert.ok(G.npcs.includes(mate) && mate.relicArms?.includes(gifted) && mate.relicBag?.includes(trinket));
    assert.equal(family.state.kind === 'held' && family.state.holderId, mate.id);
  } else if (result === 'lose') {
    assert.ok(!G.npcs.includes(mate) && !P.relicArms?.length && !P.relicBag?.length);
    const giftWare = wares().find((w) => w.item.gear === gifted)!;
    assert.ok(wares().some((w) => w.item.relicId === trinket));
    assert.equal(family.state.kind, 'shelf');
    assert.ok(wares().some((w) => w.item.gear === looseLegend && w.price === undefined));
    G.money = 10_000;
    assert.ok(giftWare.price! > 0 && buyWare(giftWare.key).ok && G.money < 10_000);
    G.mins += RELIC_WAIT;
    stepRelicTrade(dayOf(), 8 * 60);
    assert.ok(vaultRelics().includes(family) && vaultRelics().some((r) => r.gear === looseLegend));
    assert.equal(takeVault().length, 2);
    assert.equal(countArm(family.gear!.key), 1);
    assert.equal(countArm(looseLegend.key), 1);
  } else {
    assert.ok(!G.npcs.includes(mate));
    const expected = makeArm(gifted.key);
    if (result === 'fled') {
      expected.dur = Math.floor(expected.dur! - RELIC_ARM_WEAR);
      expected.halfWear = true;
    }
    assert.deepEqual(P.relicArms?.find((a) => a.key === gifted.key), expected);
    assert.equal(family.state.kind === 'held' && family.state.holderId, PLAYER_ID);
    assert.deepEqual(P.relicBag, [trinket]);
    const pending = G.storeRelics?.filter((r) => r.relicId === trinket);
    assert.equal(pending?.length, result === 'win' ? 1 : 0);
    if (result === 'win') {
      assert.equal(pending![0].state.kind, 'legacy');
      assert.deepEqual(pending![0].why, why);
    }
    saveGame();
    assert.ok(saves.has('midas-deungjan-v16'));
    loadGame();
    assert.equal(countArm(gifted.key), 1);
    assert.deepEqual(P.relicArms?.find((a) => a.key === gifted.key), expected);
    assert.equal(countArm(family.gear!.key), 1);
    assert.equal(P.relicBag?.filter((id) => id === trinket).length, 1);
  }
}

// 주인공이 준 것만 거둔다. 원래 그 사람 것은 이기든 달아나든 전멸하든 식구에게, 식구가 없으면 유품으로 남는다.
for (const result of ['win', 'fled', 'lose'] as const) for (const kinless of [false, true]) {
  fresh();
  const kin = resident('남은 식구');
  const mate = companion('제 유물을 지닌 동료'), other = companion('살아남을 동료');
  const own = makeArm('arm:test:own'), gifted = makeArm('arm:test:gift');
  P.relicArms = [gifted];
  assert.ok(giveRelic(mate, gifted.key));
  mate.relicArms!.push(own);
  mate.relicBag = [trinket];
  const family: FamilyRelic = {
    origin: { id: -88, name: '온몸 주인', day: dayOf() }, homeId: mate.home.id, grade: '영웅', habit: 'loyal',
    grudges: [], grievance: 'family', gear: makeArm('arm:test:family'),
    state: { kind: 'held', makerId: mate.id, holderId: mate.id },
  };
  G.familyRelics.push(family);
  const row = makeRowDuel(enemy(), [], [mate, other], null), b = takeTurn(row);
  if (kinless) G.npcs = G.npcs.filter((n) => n === mate || n === other || n.home !== mate.home);
  if (kinless) other.home = G.npcs.find((n) => n.home !== mate.home)!.home;
  remove(b, row.mates[0].unit.id);
  if (result === 'lose') { remove(b, row.hero.id); remove(b, row.mates[1].unit.id); }
  if (result === 'fled') escape(b);
  else b.outcome = result;
  applyRow(row);
  assert.ok(!G.npcs.includes(mate));
  for (const key of [own.key, gifted.key, family.gear!.key]) assert.equal(countArm(key), 1, `${key}는 하나뿐이다`);
  assert.deepEqual(P.relicArms?.map((a) => a.key) ?? [], result === 'lose' ? [] : [gifted.key]);
  if (result === 'lose') assert.ok(wares().some((w) => w.item.gear === gifted));
  assert.ok(!P.relicBag?.length);
  const line = logLines.filter((l) => l.t.startsWith('[임시] 동료의 유물'));
  assert.equal(line.length, result === 'lose' ? 0 : 1);
  if (kinless) {
    for (const r of [family, ...G.storeRelics!.filter((r) => r.gear === own || r.relicId === trinket)]) assert.equal(r.state.kind, 'legacy');
    assert.equal(G.storeRelics!.filter((r) => r.gear === own || r.relicId === trinket).length, 2);
  } else {
    const heirs = G.npcs.filter((n) => n.home === kin.home);
    assert.ok(heirs.some((n) => n.relicArms?.includes(own)) && heirs.some((n) => n.relicBag?.includes(trinket)));
    assert.ok(family.state.kind === 'home' && family.state.homeId === kin.home.id);
  }
}

// 마을에서 숨이 멎으면 식구가 여전히 물려받는다.
{
  fresh();
  const mate = resident('마을에서 죽은 주민');
  mate.relicArms = [makeArm('arm:village')];
  npcDie(mate, '시험');
  assert.ok(G.npcs.some((n) => n.home === mate.home && n.relicArms?.some((a) => a.key === 'arm:village')));
  assert.ok(!P.relicArms?.length);
}
console.log('후퇴 확률·거부·뒤틀림 선택·재교전·유물 회수·진열·저장 확인');
