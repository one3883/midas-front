// 길잡이의 2대4 싸움 (prologue/schoolmate.ts schoolmateFight, battle-dd/engine.ts breakDown):
// 도적은 동창만 노리고, 동창은 체력이 다하면 뒤틀려 도적을 모두 죽이고 주인공을 눕힌다. 잘 싸워도 마지막 도적이 쓰러지기 직전에 꼭 뒤틀린다.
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
import { schoolmate, schoolmateFight } from '../src/game/prologue/schoolmate';
import { startTutorial } from '../src/game/prologue/tutorial';
import { dialogKey, dialogOpen, frontChoiceLabels } from '../src/game/ui/choice';
import { collectPay, takeQuest } from '../src/game/village/questBoard';
import { morningGossipFor } from '../src/game/village/rumor';
import { makePostFoe } from '../src/game/village/southwestPosts';
import { stepWorld } from '../src/game/world';

const CUT = POSTS.find((p) => p.id === 'shortcut')!;
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
const close = () => { for (let i = 0; i < 20 && dialogOpen(); i++) dialogKey('Enter'); G.paused = false; };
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
  assert.ok(b.outcome || b.save, '끝나거나 샤를로트가 온다');
}
/** 구하러 온 뒤를 끝까지 둔다. 지면 그 순간부터 다시 한다 */
function finishUp(b: Battle): number {
  let again = 0;
  for (; again < 200; again++) {
    for (let i = 0; i < 400 && !b.outcome; i++) autoAct(b);
    if (b.outcome === 'win') return again;
    assert.ok(canRetry(b), '져도 거기서 다시 한다');
    assert.ok(retry(b));
    assert.ok(!b.slain[b.broke!] && b.foes[0].id === b.broke && b.foes[0].hp === b.foes[0].max);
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
  let won = 0, all = 0, tries = 0, forced = 0;
  const when: Record<number, number> = {}, left: Record<number, number> = {};
  for (const s of seeds) {
    const { mate, foes } = ready(s), mins = G.mins;
    let w = 0;
    for (let i = 0; i < n; i++) {
      G.mins = mins; G.tick = i;
      const plan = schoolmateFight(foes[0])!;
      startDuel(foes[0], plan.mate, foes.slice(1), undefined, plan.script);
      const b = ROW.battle, play = process.env.RATE === 'random' ? anySkill : autoAct;
      for (let k = 0; k < 400 && !b.outcome; k++) play(b);
      assert.ok(b.save, '꼭 뒤틀리고 샤를로트가 온다');
      const fell = b.events.find((e) => e.t === 'plead')!, foesLeft = fell.snap.foes.filter((u) => !u.corpse).length;
      if (fell.snap.heroes.find((u) => u.id === 'hero1')!.hp > 0) forced++; // 맞아서가 아니라 마지막 도적 앞에서 무너졌다
      when[fell.snap.round] = (when[fell.snap.round] ?? 0) + 1; left[foesLeft] = (left[foesLeft] ?? 0) + 1;
      let again = 0;
      while (retry(b) && again < 60) { again++; for (let k = 0; k < 400 && !b.outcome; k++) play(b); }
      const end = b.outcome !== 'win' ? '예순 번 져도 못 이김' : again ? `다시 ${again > 9 ? '열 번 넘게' : again > 2 ? '3~9번' : `${again}번`} 만에 이김` : '한 번에 이김';
      tally[end] = (tally[end] ?? 0) + 1; all++; tries += again + 1;
      if (end === '한 번에 이김') { w++; won++; }
      ROW.script!.noWriteBack = true; // 세계에는 적지 않는다
      done();
    }
    who.push(`${mate.name}(${mate.job}) ${((w / n) * 100).toFixed(1)}%`);
  }
  console.log(`판 ${all}: 마지막 싸움을 한 번에 이긴 비율 ${((won / all) * 100).toFixed(1)}%, 평균 ${(tries / all).toFixed(1)}번. 대본으로 무너진 판 ${forced}, 무너진 라운드`, when, '남은 도적', left, tally, who.join(', '));
  process.exit(0);
}

// ── 뒤틀리는 판: 아무도 손을 쓰지 않으면 동창이 먼저 무너진다 ──
for (const seed of [412, 7, 42]) {
  const { mate, foes } = ready(seed);
  const bystander = G.npcs.find((n) => n !== mate && n.home !== mate.home && !n.partyRole)!;
  Object.assign(bystander, { x: 11, y: 203, follow: true, attitude: '우호', mateDay: Math.floor(G.mins / 1440) });
  startCombat([foes[0]], '발견');
  assert.ok(duelOpen());
  const b = ROW.battle;
  assert.deepEqual(b.heroes.map((u) => u.id), ['hero1', 'hero0'], '동창이 1열, 주인공이 2열이고 다른 동료는 끼지 않는다');
  assert.equal(ROW.mates[0].ref, mate);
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
  assert.ok(!kinds.slice(0, plead).includes('door'), '동창은 문턱에 서지 않는다');
  assert.ok(!b.events.some((e) => e.t === 'death' && e.id === 'hero1'), '동창은 죽은 것으로 나오지 않는다');
  const came = b.events.findIndex((e) => e.t === 'rescue');
  assert.ok(came > plead && !b.outcome, '판은 끝나지 않고 샤를로트가 온다');
  const after = b.events.slice(plead, came);
  for (const e of after) if (e.t === 'strike') for (const h of e.hits) killed += Number(h.id.startsWith('foe'));
  assert.equal(killed, 4, '도적 넷을 모두 죽인다');
  const last = after.filter((e) => e.t === 'strike').at(-1)!;
  assert.deepEqual(last.t === 'strike' && last.hits.map((h) => h.id), ['hero0'], '마지막 한 대는 주인공이다');
  const snap = b.events[came].snap;
  assert.ok(snap.heroes.find((u) => u.id === 'hero0')!.door && snap.heroes.find((u) => u.id === 'hero0')!.hp === 0, '문턱에 섰지만 죽지 않았다');
  assert.deepEqual(snap.heroes.map((u) => u.id).sort(), ['hero0', 'hero2']);
  assert.deepEqual(snap.foes.map((u) => u.id), [b.broke], '뒤틀린 동창이 적 쪽에 섰다');
  assert.equal(b.script!.prey, undefined);
  if (actor(b)) assert.equal(act(b, { kind: 'retreat' }), false, '이 싸움에서도 도망은 없다');
  // 지면 그 순간부터 다시 한다
  for (let i = 0; i < 400 && !b.outcome; i++) pass(b);
  assert.ok(canRetry(b), '손을 놓고 있으면 진다');
  assert.ok(scriptEnding(ROW)!.title.startsWith('[임시]'));
  assert.ok(retry(b) && !b.outcome && b.heroes.includes(ROW.hero));
  assert.equal(b.events[0].t, 'round');
  assert.ok(b.events[0].snap.heroes.length === 2 && b.events[0].snap.heroes.some((u) => u.door && u.hp === 0));
  finishUp(b);
  assert.ok(!retry(b), '이긴 판은 되돌리지 않는다');

  assert.notEqual(classmateFriend()!.home, mate.home, '샤를로트네 식구는 동창으로 뽑지 않는다');
  const friend = classmateFriend()!, core = G.pknots, raws = playerRaws().length, bond = friend.bond ?? 0;
  done();
  assert.ok(!duelOpen() && !G.dead && !G.paused);
  assert.ok(!G.npcs.includes(mate), '동창은 이제 사람이 아니다');
  assert.ok(!foes.some((f) => G.foes.includes(f)), '도적은 모두 죽었다');
  assert.ok(!G.foes.some((f) => f.origin === mate.name), '뒤틀린 동창도 죽었다');
  assert.equal(G.corpses.filter((c) => c.name === mate.name).length, 1, '몸은 하나 남는다');
  assert.deepEqual(frontChoiceLabels(), ['가져간다', '두고 간다']);
  dialogKey('1');
  assert.deepEqual([G.pknots, playerRaws().length, playerRaws().at(-1)!.name], [core, raws + 1, '굳은 몸 (일반)'], '핵 대신 가장 낮은 등급의 굳은 몸 하나');
  assert.ok(playerRaws().at(-1)!.origin.includes(`${mate.job} ${mate.name}`), '누구였는지 남는다');
  assert.equal(G.corpses.filter((c) => c.name === mate.name).length, 0, '가져가면 묻을 몸이 없다');
  assert.equal(G.chronicle!.filter((e) => e.kind === 'twist' && e.roles?.actor === mate.id).length, 1, '연대기에 한 번 남는다');
  assert.equal(morningGossipFor(friend)?.chronicle?.kind === 'twist', false, '함께 본 일을 소문처럼 꺼내지 않는다');
  assert.ok(G.npcs.includes(friend) && friend.met && (friend.bond ?? 0) >= bond + 5 && friend.body.몸통.hp > 0, '샤를로트는 살아 있다');
  assert.ok(Math.max(Math.abs(friend.x - P.x), Math.abs(friend.y - P.y)) <= 1, '곁에 서 있다');
  assert.ok(P.y < 240, '주인공은 그 자리에 서 있다');
  assert.ok(G.npcs.includes(bystander));
  assert.ok(G.questBoard!.taken?.won, '의뢰는 끝난 것이 된다');
  close();
  const money = G.money;
  collectPay();
  assert.equal(G.money, money + 20);
  assert.equal(P.tutorial, 'done');
  collectPay();
  assert.equal(G.money, money + 20, '두 번 받지 않는다');
  close();
  stepWorld();
  assert.equal(P.tutorialMate, undefined);
  for (let i = 0; i < 30; i++) stepWorld();
  assert.ok(!G.foes.some((f) => f.ambusher) && G.claraStage === 3, '예전 첫날 장면은 켜지지 않는다');
}

// ── 샤를로트가 올 수 없으면 거기서 지고 집에서 깨어난다 ──
{
  const { mate, foes } = ready(412);
  const friend = classmateFriend()!;
  G.npcs = G.npcs.filter((n) => n !== friend);
  startCombat([foes[0]], '발견');
  const b = ROW.battle;
  playOut(b, pass);
  assert.ok(b.broke && b.outcome === 'lose' && !canRetry(b));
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
  assert.equal(Object.keys(b.slain).length, 4, '도적은 저마다 한 번씩만 죽는다');
  assert.ok(Object.values(b.slain).includes('hero1'));
  finishUp(b);
  done();
  assert.ok(!G.dead && !G.npcs.includes(mate) && G.questBoard!.taken?.won);
  close();
  collectPay();
  assert.equal(P.tutorial, 'done');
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
console.log('길잡이의 2대4 싸움 통과');
process.exit(0);
