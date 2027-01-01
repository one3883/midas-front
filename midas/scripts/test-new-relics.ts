// 새 유물 아홉 (docs/relic-economy-plan.md 4단계)
import assert from 'node:assert/strict';
import { act, damageRange, hitChance, stat, targetsOf, type Unit } from '../src/game/battle-dd/engine';
import { applyRow, makeRowDuel } from '../src/game/combat/rowDuel';
import { playerRelicStrikes } from '../src/game/combat/attacks';
import { LADDER_FLOOR, rungOf, spared } from '../src/game/combat/firstLadder';
import { G } from '../src/game/core/state';
import type { Foe, Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { VAULT } from '../src/game/map/dungeonCrates';
import { DUNGEON_ROOM } from '../src/game/map/dungeonPlan';
import { B, houses, indoor, lordH, MANOR_DUNGEON, pillarH, wizardH } from '../src/game/map/map';
import { fireHeldRelic, equipped, legendGear, placeRelicQuietly, RELICS } from '../src/game/player/relics';
import { lightWick, wickReady } from '../src/game/player/fieldRelics';
import { DINNER } from '../src/game/player/hunger';
import { relicMark } from '../src/game/player/inventory';
import { P } from '../src/game/player/player';
import { STAMINA_DINNER } from '../src/game/rules/stamina';
import { GAME_RELICS, gameRelic, receiveGameRelic, SCYTHE } from '../src/game/rules/gameRelics';
import { equipGear, equippedIn, GEAR, GEAR_IDS, spareGear, unequipGear, weaponAttacks } from '../src/game/rules/weapons';
import { loadGame, saveGame } from '../src/game/save';
import { relicBookEntries } from '../src/game/ui/relicBook';
import { logLines } from '../src/game/ui/log';
import { canSee } from '../src/game/units/awareness';
import { family } from '../src/game/units/people';
import { MEMORY_MINS, senseOf } from '../src/game/units/perception';
import { canSponsorWarmth } from '../src/game/village/economy';
import { LOOT, touchDungeonThing } from '../src/game/village/hallDungeon';
import { buyWare, stepRelicTrade, wares } from '../src/game/village/relicTrade';
import { addSecretClue, activeSecrets, createSecret } from '../src/game/village/secrets';

const storage = new Map<string, string>();
Object.assign(globalThis, { localStorage: { setItem: (k: string, v: string) => storage.set(k, v), getItem: (k: string) => storage.get(k) ?? null, removeItem: (k: string) => storage.delete(k) } });
initVillage();
Object.assign(P, { story: 'main', gone: false, creator: undefined, tester: undefined });
Object.assign(G, { paused: false, foes: [], monthRun: null, dead: false });
P.arm = null;
const free = () => { P.relicUseDay = {}; P.relicDur = {}; };
const hold = (id: string) => { P.inv[0] = relicMark(id); P.hand = 0; };
/** 손에 들고 쓴다. 닳은 만큼 돌려준다 */
const fire = (id: string) => { const was = P.relicDur?.[id] ?? 100; G.paused = false; hold(id); fireHeldRelic(); return was - (P.relicDur?.[id] ?? 100); };
const street = B.find((b) => b === pillarH)!.door;
const outside = () => { [P.x, P.y] = [street[0], street[1] + 3]; };
const beast = (kind: Foe['kind']): Foe => ({ kind, name: '것', x: P.x, y: P.y + 2, hp: 10, max: 10, armor: 0, dmg: 1, hit: 1, sleep: 0, aggr: true, sight: 8, facing: [0, -1] } as unknown as Foe);

// ── 목록 ──
const fresh = ['use:wick', 'use:hush_bell', 'use:scent_mask', 'use:dazzle', 'use:cold_bone', 'use:fold_map', 'use:memory_eye', SCYTHE];
assert.deepEqual(GAME_RELICS.slice(-fresh.length).map((r) => r.id), fresh, '아이콘 묶음의 자리가 밀리지 않게 맨 뒤에 있다');
assert.equal(new Set(relicBookEntries().map((r) => r.id)).size, relicBookEntries().length, '도감에 같은 유물이 두 번 나오지 않는다');

// ── 진열과 구입 ──
G.storeRelics = [{ key: 'x', seed: 1, relicId: 'use:hush_bell', state: { kind: 'shelf', at: G.mins } }];
P.inv[0] = { id: '', n: 0 };
stepRelicTrade(1, 8 * 60);
stepRelicTrade(2, 8 * 60);
assert.deepEqual(wares().filter((w) => w.item.relicId === SCYTHE).map((w) => w.price), [350], '낫은 세상에 하나만 놓인다');
G.money = 1000;
assert.ok(buyWare('x').ok && equipped('use:hush_bell'), '산 유물은 빈 칸에 끼워진다');
assert.ok(buyWare(`stock:${SCYTHE}`).ok);
stepRelicTrade(3, 8 * 60);
assert.ok(!wares().some((w) => w.item.relicId === SCYTHE), '주인이 있으면 다시 놓이지 않는다');
for (const id of fresh) receiveGameRelic(P, id);

// ── 방울과 향 ──
free(); outside();
const back: Npc = { ...G.npcs[0], x: P.x, y: P.y + 2, facing: [0, 1], key: 'work', downSince: undefined } as Npc;
assert.equal(senseOf(back, P), 'near', '등 뒤에 붙으면 기척을 안다');
assert.equal(fire('use:hush_bell'), 5);
assert.equal(senseOf(back, P), null, '방울을 흔들면 모른다');
assert.equal(senseOf({ ...back, facing: [0, -1] } as Npc, P), 'sight', '눈앞에서는 보인다');
G.paused = false;
assert.equal(fire('use:hush_bell'), 0, '하루 한 번');
const mins = G.mins;
G.mins = P.hushUntil!;
assert.equal(senseOf(back, P), 'near', '한 시간이 지나면 풀린다');
G.mins = mins; P.hushUntil = undefined;
outside();
const [dog, bandit, tw] = (['dog', 'bandit', 'tw'] as const).map(beast);
assert.ok(canSee(dog, P));
fire('use:scent_mask');
assert.ok(P.scentUntil! > G.mins && P.scentUntil! <= G.mins + MEMORY_MINS);
outside();
for (const f of [dog, bandit, tw]) [f.x, f.y] = [P.x, P.y + 2];
assert.ok(!canSee(dog, P) && senseOf(dog, P) === null && canSee(bandit, P) && canSee(tw, P), '들짐승만 속는다');
P.scentUntil = undefined;

// ── 길 접는 지도 ──
[P.x, P.y] = [MANOR_DUNGEON!.x + 27, MANOR_DUNGEON!.y + 52];
const [dx, dy] = [P.x, P.y];
assert.equal(fire('use:fold_map'), 0, '던전에서는 접히지 않고 닳지도 않는다');
assert.deepEqual([P.x, P.y], [dx, dy]);
outside();
P.carryDowned = 1;
assert.equal(fire('use:fold_map'), 0, '사람을 업고는 못 쓴다');
P.carryDowned = undefined;
outside();
assert.equal(fire('use:fold_map'), 5);
assert.ok(indoor(P.x, P.y) && P.home.floors.some(([x, y]) => x === P.x && y === P.y), '집 안에 선다');

// ── 눈알 ──
free(); outside();
G.secrets = [];
const m = G.mystery!;
Object.assign(m, { stage: 0, nearNoticed: false }); G.mysteryEnd = undefined as never; G.clues = [];
assert.equal(fire('use:memory_eye'), 5);
assert.ok(G.clues.includes('start') && m.stage === 0 && !m.evidenceName, '살해 사건은 첫 단서까지만 비친다');
free(); outside();
assert.equal(fire('use:memory_eye'), 0, '비출 것이 없으면 닳지 않는다');
const house = houses.find((h) => h !== P.home && h !== lordH && h !== wizardH && family(h).length > 1 && family(h).every((n) => !n.job.includes('상인')))!, culprit = family(house)[0];
const secret = createSecret({ kind: 'smuggle', house, culprit })!;
assert.ok(secret && activeSecrets().length === 1);
free(); outside();
fire('use:memory_eye');
assert.deepEqual(secret.clues, ['inn'], '단서는 하나만 는다');
const seen = logLines.find((l) => l.t.includes('눈알 속'))!.t;
assert.ok(!seen.includes(culprit.name), '누구인지는 비치지 않는다');
addSecretClue(secret, 'witness');
G.secrets = [];

// ── 심지 ──
free();
const day = G.mins, winter = Array.from({ length: 130 }, (_, d) => d).find((d) => { G.mins = d * 1440 + 600; P.home.noStone = true; return canSponsorWarmth(P.home); })!;
G.mins = winter * 1440 + 600;
Object.assign(house, { noStone: true, coldNights: 2 });
const money = G.money;
assert.ok(wickReady() && lightWick(house) && !house.noStone && house.coldNights === 0 && G.money === money, '돈 없이 하룻밤을 데운다');
assert.ok(!wickReady() && !lightWick(P.home) && P.home.noStone, '하루 한 집이다');
P.home.noStone = false; free();
assert.equal(fire('use:wick'), 0, '춥지 않으면 켜지 않는다');
G.mins = day;

// ── 싸움용 둘 ──
const wolf = () => ({ kind: 'dog', hp: 10, max: 10, name: '들개', x: P.x + 1, y: P.y } as Foe);
const turn = (row: ReturnType<typeof makeRowDuel>, u: Unit) => { row.battle.turn = u.id; u.now = 0; u.stunned = false; };
free();
for (const id of ['use:dazzle', 'use:cold_bone']) {
  let stunned = false;
  for (let k = 0; k < 40 && !stunned; k++) {
    G.mins++;
    const row = makeRowDuel(wolf(), [], [], null), b = row.battle, u = row.hero, t = b.foes[0], hp = t.hp;
    t.profile = { ...t.profile, res: { ...t.profile.res, stun: 0 }, dodge: 0 };
    turn(row, u); b.events.length = 0;
    assert.ok(act(b, { kind: 'skill', skill: id, target: t.id }), id);
    const e = b.events.find((x) => x.t === 'strike' && x.skill === id)!;
    stunned = e.t === 'strike' && !e.hits[0].miss && !!e.snap.foes[0].stunned;
    assert.ok(e.snap.foes[0].hp === hp, '다치게 하지는 않는다');
    if (id === 'use:cold_bone' && stunned) {
      assert.equal(u.vigor, STAMINA_DINNER);
      P.stamina = 50; b.outcome = 'fled'; b.round = 0;
      applyRow(row);
      assert.equal(P.stamina, 50 + STAMINA_DINNER, '빼앗은 온기만큼 기력이 찬다');
      assert.equal(P.relicDur![id], 95);
    }
  }
  assert.ok(stunned, `${id}: 한 차례 쉰다`);
}

// ── 갈증의 낫 ──
assert.ok(!GEAR_IDS.includes(SCYTHE), '대장간에서 팔지 않는다');
const inv = JSON.stringify(P.inv);
assert.ok(spareGear(P, 'weapon').includes(SCYTHE) && equipGear(P, SCYTHE).ok && equippedIn(P, 'weapon') === SCYTHE);
assert.deepEqual(weaponAttacks(P, 2)![0].dmg, [11, 15]);
assert.ok(!spareGear(P, 'weapon').includes(SCYTHE) && JSON.stringify(P.inv) === inv, '가방 칸을 쓰지 않는다');
{
  let done = false;
  for (let k = 0; k < 40 && !done; k++) {
    G.mins++;
    const row = makeRowDuel(wolf(), [], [], null), b = row.battle, u = row.hero, t = b.foes[0];
    const s = u.skills.find((x) => x.side === 'enemy' && !x.item && !x.id.includes('heirloom') && x.dmg > -100 && !x.all && targetsOf(b, u, x).includes(t) && x.launch.includes(1));
    assert.ok(s);
    const hp = t.hp;
    turn(row, u); b.events.length = 0;
    act(b, { kind: 'skill', skill: s.id, target: t.id });
    const e = b.events.find((x) => x.t === 'strike' && x.skill === s.id)!;
    if (e.t !== 'strike' || e.hits[0].miss) { assert.ok(!u.drank); continue; }
    done = true;
    assert.equal(u.vigor, Math.min(hp, e.hits[0].dmg!), '남은 체력보다 많이 마시지 못한다');
    P.stamina = 20; P.full = 80; b.outcome = 'fled'; b.round = 0;
    const got = u.vigor!;
    applyRow(row);
    assert.deepEqual([P.stamina, P.full], [20 + got, 80 - DINNER], '기력이 차고 크게 배고프다');
  }
  assert.ok(done);
}
assert.equal(P.relicDur?.[SCYTHE], 95, '때린 만큼 닳는다 (2026-12-31 사용자 결정: 모든 장비에 내구도)');
// 기본 주인공(오른팔이 있는 몸)도 낫의 힘을 쓴다. 오른팔은 성 밖에서만 걷는다
const inTownAt = [P.x, P.y];
[P.x, P.y] = [137, 200];
P.arm = { name: '클라라', hunger: 10 };
{
  let drank = false;
  for (let k = 0; k < 40 && !drank; k++) {
    G.mins++;
    const row = makeRowDuel(wolf(), [], [], null), b = row.battle, u = row.hero;
    turn(row, u);
    assert.ok(act(b, { kind: 'skill', skill: 'wake', target: u.id }));
    turn(row, u);
    act(b, { kind: 'skill', skill: 'smash', target: b.foes[0].id });
    drank = !!u.drank && u.vigor! > 0;
  }
  assert.ok(drank);
}
P.arm = null;
[P.x, P.y] = inTownAt;
assert.ok(unequipGear(P, 'weapon').ok && JSON.stringify(P.inv) === inv && P.relicBag!.includes(SCYTHE));

// ── 첫 번째 사다리: 궤짝 ──
assert.deepEqual([LOOT[4], LOOT[VAULT]], [{ relic: 'doll' }, { relic: 'firstLadder' }]);
const crate = (k: number) => DUNGEON_ROOM.items.find((f) => f.loot === k)!;
assert.ok(crate(4).x < 10 && crate(VAULT).x >= 44, '인형은 보물 방, 칼은 유물 방');
G.hallDungeon = { dead: [], taken: [4] }; // 옛 저장에서 인형을 이미 꺼냈다
const dolls = P.doll;
[P.x, P.y] = [MANOR_DUNGEON!.x + crate(VAULT).x, MANOR_DUNGEON!.y + crate(VAULT).y + 1];
P.inv[0] = { id: '', n: 0 };
assert.ok(touchDungeonThing() && P.firstLadder === 1 && P.doll === dolls && !equipped('firstLadder'), '옛 저장에서도 칼을 얻어 가방에 넣고 인형은 겹치지 않는다');
assert.ok(placeRelicQuietly('firstLadder') >= 0 && equipped('firstLadder'), '가방에서 끼운다');
assert.deepEqual(legendGear().find((x) => x.id === 'firstLadder')!.fx, gameRelic('ancestors_signet_ring')!.gear!.fx, '능력치는 전설 장신구 하나를 빌린다');

// ── 첫 번째 사다리: 싸움 ──
outside(); placeRelicQuietly('firstLadder');
const lord = G.npcs.find((n) => n.job === '영주')!, mage = G.npcs.find((n) => n.home === wizardH)!, poor = G.npcs.find((n) => n.home === house)!;
house.hunger = 0;
assert.deepEqual([rungOf(lord), rungOf(mage), rungOf(poor), rungOf(bandit), rungOf(tw), rungOf(dog)], [50, 50, undefined, -50, undefined, undefined]);
house.hunger = 2;
assert.equal(rungOf(poor), -50);
const ladder = playerRelicStrikes().find((a) => a.relic === 'firstLadder')!;
assert.deepEqual([ladder.dmg, ladder.acc], [GEAR.greatsword.attacks![0].dmg, GEAR.greatsword.attacks![0].acc]);
const LADDER = 'item:firstLadder';
const swing = (foe: Foe | Npc) => {
  for (let k = 0; k < 60; k++) {
    G.mins++;
    const row = makeRowDuel(foe, [], [], null), b = row.battle, u = row.hero, t = b.foes[0];
    const s = u.skills.find((x) => x.id === LADDER)!;
    t.hp = t.max = 200;
    t.buffs.push({ buff: { prot: 30, dodge: 5 }, turns: 9, from: 'skill' }, { buff: { acc: -10 }, turns: 9, from: 'skill' });
    t.riposte = 0;
    const range = damageRange(u, t, s), before = u.hp;
    assert.ok(stat(t, 'prot') >= 30 && hitChance(u, t, s) > 0);
    turn(row, u); b.events.length = 0;
    assert.ok(act(b, { kind: 'skill', skill: LADDER, target: t.id }));
    const e = b.events.find((x) => x.t === 'strike' && x.skill === LADDER)!;
    assert.ok(b.events.some((x) => x.t === 'say' && x.text === '칼등에서 쉰 숨소리가 난다'));
    if (e.t !== 'strike' || e.hits[0].miss || e.hits[0].crit) continue;
    return { row, b, u, t, range, dmg: e.hits[0].dmg!, after: b.events.find((x) => x.t === 'say' && x.text.includes('주인도'))?.snap.heroes.find((x) => x.id === u.id)?.hp, before, bare: e.snap.foes[0] };
  }
  throw Error('한 번도 맞지 않았다');
};
const man = { ...poor, home: { ...house, hunger: 0 } } as Npc;
const plain = swing(man), high = swing({ ...man, job: '무역주 상인' } as Npc), low = swing({ ...man, home: { ...house, hunger: 2 } } as Npc);
assert.ok(high.range[1] > plain.range[1] && plain.range[1] > low.range[1], '윗사람에게 깊고 아랫사람에게 얕다');
const { t, b } = plain;
assert.ok(t.bare && stat(t, 'prot') <= 0 && !t.buffs.some((x) => x.from === 'skill' && (x.buff.prot ?? 0) > 0), '방어와 이로운 힘이 벗겨진다');
assert.ok(t.buffs.some((x) => x.buff.acc === -10), '해로운 것은 남는다');
assert.equal(plain.row.hero.hp <= plain.before && plain.b.events.some((x) => x.t === 'say' && x.text.includes('주인도')), false, '여느 사람을 벨 때는 주인이 다치지 않는다');
assert.ok(low.b.events.some((x) => x.t === 'say' && x.text.includes(`(-${low.dmg})`)), '굶주린 사람을 베면 들어간 만큼 주인도 다친다');
assert.ok(!act(b, { kind: 'skill', skill: LADDER, target: t.id }), '싸움마다 한 번');
const twisted = swing({ ...beast('tw'), mat: '화강암' } as Foe);
assert.ok(twisted.t.bare && twisted.b.foes.length, '뒤틀린 몸은 갑옷만 벗겨지고 그대로 적이다');

// 클라라에게는 쓰지 못한다
const clara = { ...beast('tw'), mat: '화강암', name: '클라라' } as Foe;
assert.ok(spared(clara));
const cr = makeRowDuel(clara, [], [], null);
turn(cr, cr.hero);
assert.deepEqual(targetsOf(cr.battle, cr.hero, cr.hero.skills.find((x) => x.id === LADDER)!), []);
assert.ok(!act(cr.battle, { kind: 'skill', skill: LADDER, target: cr.battle.foes[0].id }));

// 휘두를 때마다 최대 기력이 준다
Object.assign(P, { maxStamina: LADDER_FLOOR + 1, stamina: LADDER_FLOOR + 1 });
const last = swing(man);
last.b.outcome = 'fled'; last.b.round = 0;
applyRow(last.row);
assert.deepEqual([P.maxStamina, P.stamina, P.relicDur!.firstLadder], [LADDER_FLOOR, LADDER_FLOOR, 95]);
assert.ok(!playerRelicStrikes().some((a) => a.relic === 'firstLadder') && !makeRowDuel(wolf(), [], [], null).hero.skills.some((s) => s.id === LADDER), '50에서는 휘두르지 못한다');

// ── 저장 ──
G.paused = false; P.hushUntil = G.mins + 10;
saveGame(); loadGame();
assert.ok(P.firstLadder === 1 && P.maxStamina === LADDER_FLOOR && P.hushUntil && RELICS['use:wick'].count() === 1);
const key = 'midas-deungjan-v16', old = JSON.parse(storage.get(key)!);
for (const k of ['firstLadder', 'hushUntil', 'scentUntil', 'relicBag', 'relicDur']) delete old.P[k];
storage.set(key, JSON.stringify(old));
loadGame();
assert.ok(!P.firstLadder && !P.hushUntil && RELICS['use:wick'].count() === 0 && senseOf(back, P) !== undefined);
console.log('새 유물: 심지·방울·향·가루·뼈조각·지도·눈알·낫·사다리·궤짝·옛 저장 확인');
