// 길잡이의 2대4 싸움 (prologue/schoolmate.ts schoolmateFight, battle-dd/engine.ts breakDown):
// 도적은 동창만 노리고, 동창은 긴장 180으로 시작해 200에 닿거나 체력이 다하면 뒤틀려 수정 날개의 몸(thing_from_the_stars_A)으로 도적과 싸우다 주인공에게 달려든다. 그때 올리버가 와서 대신 맞고 함께 싸운다.
// 잘 싸워도 마지막 도적이 쓰러지기 직전에 꼭 뒤틀린다.
// RATE=1(잘 두는 손)이나 RATE=random(되는 기술을 아무거나 고르는 손)을 주면 여러 씨앗으로 판이 어떻게 끝나는지 센다
import { playerRaws } from '../src/game/village/relicTrade';
import assert from 'node:assert/strict';
import { act, actor, autoAct, canRetry, retry, skillsOf, targetsOf, whyNot, type Battle } from '../src/game/battle-dd/engine';
import { startCombat } from '../src/game/combat/combat';
import { duelOpen, startDuel } from '../src/game/combat/duel';
import { scriptEnding, setRowView, type RowDuel } from '../src/game/combat/rowDuel';
import { hash01, seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { Foe, Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { POSTS } from '../src/game/map/southwestPosts';
import { signFront, QUEST_SIGN } from '../src/game/rules/wayfinding';
import { P } from '../src/game/player/player';
import { startChapter6 } from '../src/game/prologue/ch6';
import { classmateFriend } from '../src/game/prologue/classmate';
import { isOliver } from '../src/game/units/people';
import { schoolmate, schoolmateFight } from '../src/game/prologue/schoolmate';
import { firstArmEntry } from '../src/game/prologue/firstArm';
import { startTutorial } from '../src/game/prologue/tutorial';
import { dialogKey, dialogOpen, frontChoiceLabels, frontSpeakerName, frontText } from '../src/game/ui/choice';
import { collectPay, takeQuest } from '../src/game/village/questBoard';
import { makePostFoe, postLoot } from '../src/game/village/southwestPosts';
import { stepWorld } from '../src/game/world';

const CUT = POSTS.find((p) => p.id === 'shortcut')!;
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
const close = () => { for (let i = 0; i < 20 && dialogOpen(); i++) dialogKey('Enter'); G.paused = false; };
const PURSE: number[] = [];
let ROW: RowDuel, done: () => void;
setRowView((row, onDone) => { ROW = row; done = onDone; return { destroy() {} }; });

/** 맡고, 동창을 만나고, 둘이 길목에 선다 */
function ready(seed: number): { mate: Npc; foes: Foe[] } {
  seedEvents(seed);
  G.gameSeed = seed;
  initVillage();
  startChapter6();
  startTutorial();
  close();
  G.mins = Math.floor(G.mins / 1440) * 1440 + 9 * 60;
  [P.x, P.y] = signFront(QUEST_SIGN)!;
  assert.ok(takeQuest('shortcut'));
  for (let i = 0; i < 40 && !P.tutorialMate?.met; i++) stepWorld();
  close();
  const mate = schoolmate()!;
  G.captain!.name = '올리버'; // 한 프로세스에서 마을을 거듭 만들면 쓴 이름이 뒤로 밀린다
  assert.ok(isOliver(G.captain!));
  [P.x, P.y, mate.x, mate.y] = [10, 203, 10, 202];
  G.foes = CUT.foes.map((_, i) => makePostFoe(CUT, i));
  return { mate, foes: [...G.foes] };
}
/** 끝까지 둔다. 볼 때마다 도적이 노릴 수 있는 사람을 살핀다 */
function playOut(b: Battle, turn: (b: Battle) => void) {
  for (let i = 0; i < 400 && !b.outcome && !b.save; i++) {
    if (b.heroes.some((u) => u.id === 'hero1')) for (const f of b.foes) if (!f.corpse) for (const s of f.skills) if (s.side === 'enemy') assert.ok(targetsOf(b, f, s).every((t) => t.id === 'hero1'), `${s.name}: 동창만 노린다`);
    turn(b);
  }
  assert.ok(b.outcome || b.save, '끝나거나 올리버가 온다');
}
const oliverOf = () => G.captain!;
/** 구하러 온 뒤를 끝까지 둔다. 지면 그 순간부터 다시 한다 */
function finishUp(b: Battle): number {
  let again = 0;
  for (; again < 200; again++) {
    for (let i = 0; i < 400 && !b.outcome; i++) autoAct(b);
    if (b.outcome === 'win') return again;
    assert.ok(canRetry(b), '져도 거기서 다시 한다');
    assert.ok(retry(b));
    assert.ok(!b.slain[b.broke!] && b.foes[0].id === b.broke && b.foes[0].hp === b.save!.foe[1].hp);
  }
  throw new Error('이기지 못한다');
}
const anySkill = (b: Battle) => {
  const u = actor(b);
  const list = u ? skillsOf(u).filter((s) => !whyNot(b, u, s)).flatMap((s) => targetsOf(b, u, s).map((t) => ({ s, t }))) : [];
  const c = list[Math.floor(hash01(b.round, b.rng, G.tick) * list.length)];
  if (c) act(b, { kind: 'skill', skill: c.s.id, target: c.t.id }); else autoAct(b);
};
const pass = (b: Battle) => { act(b, { kind: 'pass' }); };

if (process.env.RATE) {
  const n = 400, seeds = [412, 7, 42, 99, 5, 61];
  const tally: Record<string, number> = {}, who: string[] = [];
  let won = 0, all = 0, tries = 0, forced = 0, snapped = 0;
  const when: Record<number, number> = {}, left: Record<number, number> = {};
  /** 뒤틀린 동창이 도적을 다 죽였나, 달려들 때 남은 체력, 막타를 누가 넣었나 */
  let swept = 0, hp = 0, mine = 0;
  const slew: Record<number, [number, number]> = {};
  for (const s of seeds) {
    const { mate, foes } = ready(s), mins = G.mins;
    let w = 0;
    for (let i = 0; i < n; i++) {
      G.mins = mins; G.tick = i;
      const plan = schoolmateFight(foes[0])!;
      startDuel(foes[0], plan.mate, foes.slice(1), undefined, plan.script);
      const b = ROW.battle, play = process.env.RATE === 'random' ? anySkill : autoAct;
      for (let k = 0; k < 400 && !b.outcome; k++) play(b);
      assert.ok(b.save, '꼭 뒤틀리고 올리버가 온다');
      const fell = b.events.find((e) => e.t === 'plead')!, foesLeft = fell.snap.foes.filter((u) => !u.corpse).length;
      if (fell.snap.heroes.find((u) => u.id === 'hero1')!.hp > 0) { if (foesLeft > 1) snapped++; else forced++; } // 체력이 남은 채 긴장만으로 200에 닿았거나, 마지막 도적 앞에서 무너졌다
      when[fell.snap.round] = (when[fell.snap.round] ?? 0) + 1; left[foesLeft] = (left[foesLeft] ?? 0) + 1;
      const ran = Object.values(b.left).filter((x) => x === 'ran').length, at = b.events.find((e) => e.t === 'change')!;
      swept += Number(!ran); hp += at.snap.foes[0].hp;
      const row = (slew[foesLeft] ??= [0, 0]); row[0] += Number(!ran); row[1]++;
      let again = 0;
      while (retry(b) && again < 60) { again++; for (let k = 0; k < 400 && !b.outcome; k++) play(b); }
      mine += Number(b.slain[b.broke!] === 'hero0');
      const end = b.outcome !== 'win' ? '예순 번 져도 못 이김' : again ? `다시 ${again > 9 ? '열 번 넘게' : again > 2 ? '3~9번' : `${again}번`} 만에 이김` : '한 번에 이김';
      tally[end] = (tally[end] ?? 0) + 1; all++; tries += again + 1;
      if (end === '한 번에 이김') { w++; won++; }
      ROW.script!.noWriteBack = true; // 세계에는 적지 않는다
      done();
    }
    who.push(`${mate.name}(${mate.job}) ${((w / n) * 100).toFixed(1)}%`);
  }
  console.log(`판 ${all}: 마지막 싸움을 한 번에 이긴 비율 ${((won / all) * 100).toFixed(1)}%, 평균 ${(tries / all).toFixed(1)}번. 체력이 남은 채 긴장으로 무너진 판 ${snapped}, 마지막 도적 앞에서 무너진 판 ${forced}, 무너진 라운드`, when, '남은 도적', left, tally, who.join(', '));
  console.log(`뒤틀린 동창이 도적을 다 죽인 판 ${((swept / all) * 100).toFixed(1)}%, 달려들 때 체력 평균 ${(hp / all).toFixed(1)}, 주인공이 막타 ${((mine / all) * 100).toFixed(1)}%, 남은 도적마다 [다 죽임, 판]`, slew);
  process.exit(0);
}

const HUSKS = { called: 0, blown: 0 };
// ── 뒤틀리는 판: 아무도 손을 쓰지 않으면 동창이 먼저 무너진다 ──
for (const seed of [412, 7, 42]) {
  const { mate, foes } = ready(seed);
  const bystander = G.npcs.find((n) => n !== mate && n.home !== mate.home && !n.partyRole)!;
  Object.assign(bystander, { x: 11, y: 203, follow: true, attitude: '우호', mateDay: Math.floor(G.mins / 1440) });
  startCombat([foes[0]], '발견');
  assert.ok(duelOpen());
  const b = ROW.battle;
  // 첫 차례 전에 도적이 먼저 때려 자리가 밀릴 수 있어, 판을 연 순간의 순서를 본다
  const opened = b.events.find((e) => e.t === 'round')!.snap!;
  assert.deepEqual(opened.heroes.map((u) => u.id), ['hero1', 'hero0'], '동창이 1열, 주인공이 2열이고 다른 동료는 끼지 않는다');
  assert.equal(ROW.mates[0].ref, mate);
  assert.equal(opened.heroes[0].stress, 180, '동창은 긴장 180을 안고 시작한다');
  assert.equal(opened.heroes[1].stress, Math.min(99, P.stress || 0), '주인공의 긴장은 그대로다');
  assert.equal(b.foes.length, 4);
  assert.deepEqual(b.foes.map((u) => u.profile.key).sort(), ['brigand_cutthroat_B', 'brigand_cutthroat_B', 'brigand_fusilier_C', 'brigand_fusilier_C'], '길잡이의 도적은 여느 날보다 세다');
  assert.equal(b.talk, null, '협상은 없다');
  assert.equal(b.surprised, null);
  if (actor(b)) assert.equal(act(b, { kind: 'retreat' }), false, '도망은 없다');
  const before = ROW.hero.hp;
  let swapped = false, killed = 0;
  playOut(b, (x) => {
    // 한 번 자리를 바꿔도 도적은 동창을 따라간다
    if (!swapped && actor(x)?.id === 'hero0' && act(x, { kind: 'move', target: 'hero1' })) { swapped = true; return; }
    if (!x.broke && b.heroes.length === 2) assert.equal(ROW.hero.hp, before, '그 전에는 주인공이 다치지 않는다');
    pass(x);
  });
  assert.ok(swapped && b.broke);
  const kinds = b.events.map((e) => e.t);
  const plead = b.events.findIndex((e) => e.t === 'plead');
  assert.equal((b.events[plead] as { text: string }).text, '이젠 싫어…');
  assert.ok(plead > 0 && plead < kinds.indexOf('twist'));
  assert.equal(b.events[plead].snap.heroes.find((u) => u.id === 'hero1')!.stress, 200, '체력이 다해도 긴장이 끝까지 차서 무너진다');
  assert.ok(!b.events.some((e) => e.t === 'mind' && e.id === 'hero1'), '붕괴도 각성도 하지 않는다');
  assert.ok(!kinds.slice(0, plead).includes('door'), '동창은 문턱에 서지 않는다');
  assert.ok(!b.events.some((e) => e.t === 'death' && e.id === 'hero1'), '동창은 죽은 것으로 나오지 않는다');
  const came = b.events.findIndex((e) => e.t === 'rescue');
  assert.ok(came > plead && !b.outcome, '판은 끝나지 않고 올리버가 온다');
  // 뒤틀린 동창: 수정 날개의 몸으로 우리 줄에서 일어나 도적과 실제로 싸운다
  const twist = b.events.find((e) => e.t === 'twist')!, wild = twist.snap.heroes.find((u) => u.id === 'hero1')!;
  assert.deepEqual([wild.profile.key, wild.hp, wild.profile.size], ['thing_from_the_stars_A', 106, 2]);
  assert.deepEqual([wild.profile.name, wild.profile.art], ['뒤틀린 자', 'twisted/blade-wing'], '누가 뒤틀려도 같은 그림이다');
  assert.deepEqual(twist.snap.heroes.map((u) => u.id), ['hero1', 'hero0'], '뒤틀리면 맨 앞에 선다');
  assert.deepEqual(wild.profile.skills.map((x) => x.id), ['vorpal_strike', 'phase_gnaw', 'paralysing_shard', 'weakening_shard', 'transfixing_shard', 'return_to_the_stars']);
  const between = b.events.slice(plead, came);
  // 우리 줄에서 불러낸 깃은 우리 줄에 서서 도적에게 터지고, 돌아설 때 함께 사라진다
  for (const e of between) {
    const husks = [...e.snap.heroes, ...e.snap.foes].filter((u) => u.profile.base === 'crystalline_aberration');
    assert.ok(husks.every((u) => !u.hero && e.snap.heroes.some((x) => x.id === u.id)) && e.snap.heroes.reduce((n, u) => n + u.profile.size, 0) <= 4);
    if (e.t === 'strike' && (e.skill === 'unstable_resonance' || e.skill === 'explosive_undoing')) { HUSKS.blown++; assert.ok(e.hits.every((h) => foes.some((_, i) => h.id === `foe${i}`)), '깃은 도적에게만 터진다'); }
    if (e.t === 'strike' && e.skill === 'return_to_the_stars') HUSKS.called++;
  }
  assert.ok(b.heroes.every((u) => u.hero));
  // 쉬어야 하는 기술은 잇달아 쓰지 않는다
  // 자리만 옮긴 차례도 쉰 차례다. 제 차례마다 무엇을 썼는지 적어 바로 앞 차례와 견준다
  const used: (string | undefined)[] = [];
  for (const e of between) if (e.t === 'turn' && e.id === 'hero1') used.push(undefined); else if (e.t === 'strike' && e.actor === 'hero1' && e.skill !== 'return_to_the_stars') used[used.length - 1] = e.skill;
  assert.ok(used.some(Boolean) && used.every((x, i) => !x?.endsWith('_shard') || x !== used[i - 1]), '깃 셋은 쉬었다 쓴다');
  const spoke = between.flatMap((e) => (e.t === 'speak' ? [e.text] : []));
  assert.equal(spoke[0], '저 녀석, 뒤틀렸어!');
  assert.equal(new Set(between.slice(0, 5).flatMap((e) => (e.t === 'speak' ? [e.id] : []))).size, between.slice(0, 5).filter((e) => e.t === 'speak').length, '한 도적이 잇달아 말하지 않는다');
  for (const e of between) {
    if (e.t === 'turn') assert.notEqual(e.id, 'hero0', '그동안 주인공은 차례가 없다');
    if (e.t === 'strike' && e.actor === 'hero1') for (const h of e.hits) assert.ok(h.miss || (h.dmg ?? 0) <= 20, '정해진 한 방이 아니라 제 피해로 친다'); // 9에 40%가 붙어 13, 치명타면 20
    if (e.t === 'stress') assert.ok(e.list.every((x) => x.id !== 'hero1'), '뒤틀린 몸은 긴장하지 않는다');
  }
  const dead = foes.filter((_, i) => `foe${i}` in b.slain).length, ran = Object.values(b.left).filter((x) => x === 'ran').length;
  assert.equal(dead + ran, 4, '도적은 죽었거나 달아났다');
  // 올리버가 1열에서 대신 맞는다
  const blow = b.events.slice(came).find((e) => e.t === 'strike')!;
  assert.ok(blow.t === 'strike' && blow.actor === b.broke && blow.hits[0].id === 'hero2' && blow.hits[0].notes.includes('막아 줌'));
  const shout = b.events.slice(came).find((e) => e.t === 'speak');
  assert.equal(!!shout, ran > 0, '남은 도적이 있을 때만 소리친다');
  if (shout?.t === 'speak') assert.equal(shout.text, '경비대장이다! 튀어!');
  const change = b.events.find((e) => e.t === 'change')!, hurtHp = change.snap.foes[0].hp;
  assert.ok(ran ? hurtHp === 1 : hurtHp <= 106, '도적에게 입은 상처를 안고 돌아선다');
  assert.equal(b.save!.foe[1].hp, hurtHp);
  const snap = blow.snap;
  // 올리버가 막은 그 순간을 본다. 뒤틀린 몸이 빨라서 판이 멎기 전에 다음 라운드를 먼저 칠 수 있다
  assert.equal(snap.heroes.find((u) => u.id === 'hero0')!.hp, before, '올리버가 올 때까지 주인공은 다치지 않는다');
  assert.ok(!ROW.hero.door);
  assert.deepEqual(b.events[came].snap.heroes.map((u) => u.id), ['hero2', 'hero0'], '올리버가 1열, 주인공이 2열'); // 대신 맞고 나면 한 칸 밀릴 수 있다
  assert.ok(ROW.helper!.ref === oliverOf() && !b.events.some((e) => e.t !== 'end' && e.snap.heroes.some((u) => u.profile.name.includes(classmateFriend()!.name))), '샤를로트는 나오지 않는다');
  assert.deepEqual(snap.foes.map((u) => u.id), [b.broke], '뒤틀린 동창만 적 쪽에 남는다');
  assert.equal(b.script!.prey, undefined);
  if (actor(b)) assert.equal(act(b, { kind: 'retreat' }), false, '이 싸움에서도 도망은 없다');
  // 지면 그 순간부터 다시 한다 (올리버가 세서 저절로는 거의 지지 않으므로 억지로 눕힌다)
  for (const u of b.heroes) Object.assign(u, { hp: 0, door: true, stress: 199 });
  for (const u of b.foes) u.hp = u.max;
  for (let i = 0; i < 4000 && !b.outcome; i++) { for (const u of b.heroes) u.stress = 199; for (const u of b.foes) u.hp = u.max; pass(b); }
  assert.ok(canRetry(b), '지면 다시 할 수 있다');
  assert.ok(scriptEnding(ROW)!.title === '쓰러졌다' && scriptEnding(ROW)!.note.includes('올리버'));
  assert.ok(retry(b) && !b.outcome && b.heroes.includes(ROW.hero));
  assert.equal(b.events[0].t, 'round');
  assert.deepEqual([b.events[0].snap.heroes.length, ROW.hero.door, ROW.hero.hp > 0], [2, false, true]);
  finishUp(b);
  assert.ok(!retry(b), '이긴 판은 되돌리지 않는다');

  const friend = oliverOf(), core = G.pknots, raws = playerRaws().length, bond = friend.bond ?? 0, money0 = G.money;
  assert.notEqual(friend.home, mate.home, '경비대장네 식구는 동창으로 뽑지 않는다');
  const post = [friend.x, friend.y], charlotte = classmateFriend()!, met = charlotte.met, kin = G.npcs.filter((n) => n.home === mate.home && n !== mate), kinBond = kin.map((n) => n.bond ?? 0);
  const byMe = b.slain[b.broke!] === 'hero0', mineKills = foes.filter((f) => b.slain[ROW.foes.find((x) => x.ref === f)!.unit.id] === 'hero0');
  const coins = mineKills.reduce((n, f) => { const m = G.money; postLoot(f); const got = G.money - m; G.money = m; return n + got; }, 0);
  done();
  assert.ok(!duelOpen() && !G.dead && !G.paused);
  assert.ok(!G.npcs.includes(mate), '동창은 이제 사람이 아니다');
  assert.ok(!foes.some((f) => G.foes.includes(f)), '도적은 죽었거나 달아나 자리에 없다');
  assert.ok(!G.foes.some((f) => f.origin === mate.name), '뒤틀린 동창도 죽었다');
  assert.equal(G.corpses.filter((c) => c.name === mate.name).length, 1, '몸은 하나 남는다');
  assert.equal(G.money, money0 + coins, '주인공이 직접 죽인 도적의 돈만 들어온다');
  // 올리버가 말을 남기고 떠난 뒤에 몸을 고른다
  const said: string[] = [];
  for (let i = 0; i < 40 && !frontChoiceLabels().length; i++) { said.push(`${frontSpeakerName()}: ${frontText()}`); dialogKey('Enter'); }
  const uniq = [...new Set(said)];
  assert.equal(uniq.length, 10);
  assert.ok(uniq[1].includes('내가 더 빨리 왔다면…') && uniq[8].includes('훈련이 필요하면 나한테 와라.'));
  assert.deepEqual([friend.x, friend.y], post, '올리버는 왔던 자리로 돌아간다');
  assert.ok(frontText().startsWith(`${mate.name}의 굳은 몸. 가져가면`));
  assert.deepEqual(frontChoiceLabels(), ['가져간다', '두고 간다']);
  dialogKey('1');
  assert.equal(frontText(), '무겁다. 아까까지 앞장서서 걷던 사람이다.');
  assert.deepEqual([G.pknots, playerRaws().length, playerRaws().at(-1)!.name], [core, raws + 1, '굳은 몸 (영웅)'], '이름 있는 사람이라 영웅 등급의 굳은 몸 하나');
  assert.ok(playerRaws().at(-1)!.origin.includes(`${mate.job} ${mate.name}`), '누구였는지 남는다');
  assert.equal(G.corpses.filter((c) => c.name === mate.name).length, 0, '가져가면 묻을 몸이 없다');
  assert.equal(G.chronicle!.filter((e) => e.kind === 'twist' && e.roles?.actor === mate.id).length, 1, '연대기에 한 번 남는다');
  assert.ok(G.npcs.includes(friend) && friend.met && (friend.bond ?? 0) >= bond + 5 && friend.body.몸통.hp > 0, '올리버는 살아 있다');
  assert.equal(charlotte.met, met, '샤를로트를 만난 적이 없다');
  assert.deepEqual(kin.map((n) => n.bond ?? 0), kinBond.map((x) => (byMe ? Math.max(-100, x - 40) : x)), '올리버가 끝냈으면 식구가 주인공을 원망하지 않는다');
  const news = G.rumorFeed!.filter((r) => JSON.stringify(r).includes(`${mate.name}`) && JSON.stringify(r).includes('칼에')).map((r) => JSON.stringify(r));
  assert.ok(news.length && news.every((r) => r.includes(byMe ? P.name : '올리버')), '끝낸 사람의 이름으로 소문이 난다');
  assert.ok(P.y < 240, '주인공은 그 자리에 서 있다');
  assert.ok(G.npcs.includes(bystander));
  assert.ok(G.questBoard!.taken?.won, '의뢰는 끝난 것이 된다');
  assert.equal(firstArmEntry(), null, '품삯을 받기 전에는 의뢰 목표만 보인다');
  close();
  const money = G.money;
  collectPay();
  assert.equal(G.money, money + 20);
  assert.equal(P.tutorial, 'done');
  assert.ok(firstArmEntry()?.next.includes('대장간'), '동창의 몸을 대장간에 맡기라고 알린다');
  PURSE.push(G.money);
  collectPay();
  assert.equal(G.money, money + 20, '두 번 받지 않는다');
  close();
  stepWorld();
  assert.equal(P.tutorialMate, undefined);
  for (let i = 0; i < 30; i++) stepWorld();
  assert.ok(!G.foes.some((f) => f.ambusher) && G.claraStage === 3, '예전 첫날 장면은 켜지지 않는다');
}

assert.ok(HUSKS.called && HUSKS.blown, '우리 줄에서도 깃을 떨군다');

// ── 올리버가 올 수 없으면 거기서 지고 집에서 깨어난다 ──
{
  const { mate, foes } = ready(412);
  G.captain!.body.몸통.hp = 0;
  startCombat([foes[0]], '발견');
  const b = ROW.battle;
  playOut(b, pass);
  assert.ok(b.broke && b.outcome === 'lose' && !canRetry(b) && !b.heroes.some((u) => u.id === 'hero2'));
  done();
  assert.ok(!G.dead && G.questBoard!.taken?.won && !G.npcs.includes(mate));
  close();
}

// ── 잘 싸운 판도 꼭 뒤틀린다 (2026-12-30 사용자 결정. 전에는 버텨서 이기면 사람으로 남았다) ──
for (const one of [true, false]) {
  const { mate, foes } = ready(412);
  startCombat([foes[0]], '발견');
  const b = ROW.battle;
  if (one) for (const f of b.foes) f.hp = 1;
  playOut(b, autoAct);
  assert.ok(b.broke && b.save);
  const plead = b.events.find((e) => e.t === 'plead')!;
  assert.ok(plead.snap.foes.some((u) => !u.corpse && u.hp >= 1), '마지막 도적이 쓰러지기 전이다');
  assert.equal(plead.snap.heroes.find((u) => u.id === 'hero1')!.stress, 200, '이기고 있어도 긴장이 200까지 찬다');
  assert.equal([...Object.keys(b.slain), ...Object.keys(b.left)].filter((id) => foes.some((_, i) => id === `foe${i}`)).length, 4, '도적은 저마다 한 번씩만 빠진다');
  finishUp(b);
  done();
  assert.ok(!G.dead && !G.npcs.includes(mate) && G.questBoard!.taken?.won);
  close();
  collectPay();
  assert.equal(P.tutorial, 'done');
}

// ── 체력이 남아도 긴장이 200에 닿으면 뒤틀린다. 각성해서 긴장이 가라앉는 일은 없다 (2027-01-02 사용자 결정) ──
for (const seed of [412, 7, 42, 99, 5, 61]) {
  const { foes } = ready(seed);
  startCombat([foes[0]], '발견');
  const b = ROW.battle, u = b.heroes.find((x) => x.id === 'hero1')!;
  u.profile = { ...u.profile, hp: 9999 };
  u.hp = u.max = 9999;
  for (let i = 0; i < 400 && !b.broke && !b.outcome; i++) pass(b);
  const plead = b.events.find((e) => e.t === 'plead')!, fell = plead.snap.heroes.find((x) => x.id === 'hero1')!;
  assert.ok(fell.hp > 0 && fell.stress === 200 && plead.snap.foes.filter((x) => !x.corpse).length > 1, '쓰러지지도 이기지도 않았는데 긴장만으로 무너진다');
  assert.ok(!b.events.some((e) => (e.t === 'mind' || e.t === 'devote' || e.t === 'door') && e.id === 'hero1'), '각성·헌신·문턱을 거치지 않는다');
  assert.ok(b.save, '올리버가 온다');
  finishUp(b);
  ROW.script!.noWriteBack = true;
  done();
  close();
}

// ── 이 싸움에만 걸린다 ──
{
  const { mate, foes } = ready(412);
  assert.equal(schoolmateFight({ ...foes[0], post: 'rocks' }), null);
  delete P.tutorialMate;
  startCombat([foes[0]], '발견');
  assert.equal(ROW.battle.script, null, '동창이 없으면 여느 싸움이다');
  assert.ok(ROW.battle.foes.every((u) => u.profile.key.endsWith('_A')), '여느 날의 도적은 그대로다');
  assert.ok(G.npcs.includes(mate));
}
console.log('길잡이를 마친 지갑(가공비 30닢)', PURSE);
console.log('길잡이의 2대4 싸움 통과');
process.exit(0);
