// 토벌대 싸움 구경 (village/questWatch.ts, ui/fightWatch.ts): 다시 돌린 판이 적어 둔 결과와 같고, 아직 벌어지지 않은 일은 안 나오며, 세계를 바꾸지 않는다.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { seedEvents, eventRandom } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { Npc, PartyFight, PartyTrip, Pos } from '../src/game/core/types';
import { duelOpen } from '../src/game/combat/duel';
import { castSound, hitSound, swingSound } from '../src/game/battle-dd/sound';
import { initVillage } from '../src/game/initVillage';
import { epass, I, lordH } from '../src/game/map/map';
import { POSTS } from '../src/game/map/southwestPosts';
import { P } from '../src/game/player/player';
import { cam } from '../src/game/render/screen';
import { postCells } from '../src/game/units/postZones';
import { saveGame } from '../src/game/save';
import { closeFightWatch, fightWatchOpen, fightWatchTick, openFightWatch, setWatchView } from '../src/game/ui/fightWatch';
import { buildQuestFoes, partyProfile, readyPartyMembers, replayQuestFight, runQuestBattle, simulateQuestBattle } from '../src/game/village/questBattle';
import { BLAST_GATHER, isPartyMember } from '../src/game/village/questParty';
import { questTripEvents } from '../src/game/village/questTrip';
import { climaxOf, eventsBy, fightArea, roundsBy, watchableTrip, watchShow } from '../src/game/village/questWatch';
import { stepWorld } from '../src/game/world';

const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
};
const IDS = ['pitTop', 'pitMiddle', 'pitBottom', 'altar', 'yard', 'shortcut', 'rocks', 'forestKing'];
/** 저장했다 불러온 것처럼 떼어 놓은 판 */
const saved = (f: PartyFight): PartyFight => JSON.parse(JSON.stringify(f));
const strikes = (e: ReturnType<typeof eventsBy>, skill: string) => e.filter((x) => x.t === 'strike' && x.skill === skill).length;

// 2) 구경할 수 있는 때와 없는 때. 여닫아도 하루가 똑같이 흐른다
const setSeen = (on: boolean) => Object.assign(cam, on ? { camX: P.x - 40, camY: P.y - 40, cols: 80, rows: 80 } : { camX: 0, camY: 0, cols: 1, rows: 1 });
function dayAtField(want: 'won' | 'lost', watch: boolean) {
  seedEvents(412);
  initVillage();
  P.story = 'main';
  P.gone = true;
  G.paused = false;
  lordH.money = 1000;
  const four = G.npcs.filter(isPartyMember);
  let d = 1;
  for (; d < 80; d++) {
    G.partyTrip = G.swPosts = null;
    G.weather = '맑음';
    G.foes = [];
    G.mins = d * 1440 + 510;
    questTripEvents(d, 510);
    const t = G.partyTrip as PartyTrip | null;
    if (t && !t.rim && ['pitTop', 'pitMiddle', 'pitBottom'].includes(t.id) && runQuestBattle(d, t.id)!.won === (want === 'won')) break;
  }
  const trip = G.partyTrip as unknown as PartyTrip, post = POSTS.find((p) => p.id === trip.id)!;
  // 싸움 자리에 먼저 놓았으므로 시작 때의 옛 일과와 목표도 버린다.
  four.forEach((n, k) => { [n.x, n.y] = trip.spots[k]; n.key = null; n.anchor = null; n.path = []; });
  P.gone = false;
  // 네 사람이 설 칸을 비켜 가까운 빈 칸에 선다
  const [sx, sy] = trip.spots[0];
  [P.x, P.y] = Array.from({ length: 81 }, (_, i) => [sx - 4 + (i % 9), sy - 4 + Math.floor(i / 9)] as Pos).find(([x, y]) => epass(x, y) && !trip.spots.some(([a, b]) => a === x && b === y) && !POSTS.some((p) => postCells(p).has(I(x, y))))!;
  setSeen(true);
  const tank = four.find((n) => n.partyRole === 'tank')!, blast = four.find((n) => n.partyRole === 'blast')!;
  G.mins = d * 1440 + trip.arrive - 2 - (trip.arrive % 2);
  assert.equal(watchableTrip(tank), null, '도착 전');
  let opened = 0;
  const ends: string[] = [];
  while (!trip.result) {
    G.paused = false;
    if (G.mins % 1440 >= trip.back - 4) P.gone = true; // 돌아서는 턴에 남은 적이 주인공에게 덤비지 않게 비켜 둔다
    stepWorld();
    const t = G.mins % 1440;
    if (trip.result) break;
    if (!watch || P.gone || t < trip.arrive + 6 || t % 10) continue;
    const foe = G.foes.find((f) => f.post === post.id)!;
    assert.ok(watchableTrip(foe) && watchableTrip(blast), `${t}분: 적도 메이브도 고를 수 있다`);
    const at = JSON.stringify([G.mins, P.stress, G.partyTrip]);
    openFightWatch(opened % 2 ? foe : tank);
    assert.ok(fightWatchOpen() && G.paused && !duelOpen(), '세계가 멈추고, 싸움으로 치지 않는다');
    const mins = G.mins;
    stepWorld();
    assert.equal(G.mins, mins, '구경하는 동안 시간이 흐르지 않는다');
    closeFightWatch();
    closeFightWatch();
    assert.ok(!fightWatchOpen() && !G.paused);
    assert.equal(JSON.stringify([G.mins, P.stress, G.partyTrip]), at);
    opened++;
  }
  function end() { return JSON.stringify(watchShow(trip, trip.back - BLAST_GATHER)!.end); }
  ends.push(end());
  P.gone = false;
  assert.equal(watchableTrip(tank), null, '돌아선 뒤');
  G.paused = false;
  saveGame();
  if (watch) {
    assert.ok(opened > 5, `여닫은 횟수 ${opened}`);
    // 다시 싸우는 중으로 돌려 놓고 안 되는 경우를 하나씩 본다
    delete trip.result;
    G.mins = d * 1440 + trip.arrive + 30;
    four.forEach((n, k) => { n.body.몸통.hp = n.body.몸통.max; [n.x, n.y] = trip.spots[k]; n.key = 'questFight'; });
    G.swPosts = null;
    setSeen(true);
    const ok = () => !!watchableTrip(tank);
    assert.ok(ok());
    setSeen(false); assert.ok(!ok(), '안 보이면'); setSeen(true);
    trip.rim = true; assert.ok(!ok(), '크레이터 날'); delete trip.rim;
    G.swPosts = { near: [], won: { [trip.id]: d } }; assert.ok(!ok(), '주인공이 먼저 비운 자리'); G.swPosts = null;
    P.spectator = true; assert.ok(!ok(), '관전'); delete P.spectator;
    P.gone = true; assert.ok(!ok(), '주인공이 없을 때'); P.gone = false;
    const other = G.npcs.find((n: Npc) => !n.partyRole)!; [other.x, other.y] = trip.spots[1];
    assert.equal(watchableTrip(other), null, '다른 주민');
    const fight = trip.fight!;
    trip.fight = { ...fight, rounds: fight.rounds + 1 }; assert.ok(!ok(), '다시 돌린 결과가 다르면');
    delete trip.fight; assert.ok(!ok(), '판이 없으면');
    trip.fight = saved(fight); assert.ok(ok(), '저장했다 불러온 판');

    // 싸움 자리에 들어서면 저절로 열리고, 닫으면 안에 있어도 다시 열리지 않는다
    const area = fightArea(trip), out: Pos = [P.x + 30, P.y], step = (p: Pos) => { [P.x, P.y] = p; fightWatchTick(); };
    assert.ok([...postCells(post)].every((i) => area.has(i)) && trip.spots.every(([x, y]) => area.has(I(x, y))) && !area.has(I(...out)));
    step(out); assert.ok(!fightWatchOpen(), '밖에서는 열리지 않는다');
    G.paused = true; step(trip.spots[1]); assert.ok(!fightWatchOpen(), '대화 중에는 기다린다');
    G.paused = false; fightWatchTick(); assert.ok(fightWatchOpen(), '들어서면 열린다');
    closeFightWatch(); fightWatchTick(); step(trip.spots[2]); assert.ok(!fightWatchOpen(), '닫고 안을 걸어도 그대로다');
    step(out); step(trip.spots[1]); assert.ok(!fightWatchOpen(), '새로 벌어진 일이 없으면 다시 들어서도 열리지 않는다');
    openFightWatch(tank); assert.ok(fightWatchOpen(), '단추로는 언제든 연다'); closeFightWatch();
    step(out); G.mins = d * 1440 + trip.back - BLAST_GATHER; step(trip.spots[1]); assert.ok(fightWatchOpen(), '새로 벌어진 일이 있으면 열린다'); closeFightWatch();
    trip.result = 'won'; step(out); step(trip.spots[1]); assert.ok(!fightWatchOpen(), '끝난 자리');
  }
  return [d, trip.id, ends, eventRandom(), [...store.values()]];
}
// 한 프로세스에서 판을 두 번 시작하면 모듈에 남은 값 때문에 하루가 달라진다. 하루마다 새 프로세스에서 돌려 견준다
const [, self, want, mode] = process.argv;
if (want === 'won' || want === 'lost') {
  let shown = 0;
  setWatchView((w) => { shown++; assert.ok(w.events.length && w.face('hero0') !== w.face('hero1') && !/\[임시\]/.test(w.end)); assert.equal(w.onJoin, undefined); return { destroy() {} }; });
  const day = dayAtField(want, mode === 'watch');
  assert.ok(mode !== 'watch' || shown > 5);
  process.stdout.write(`\n@@${createHash('sha256').update(JSON.stringify(day)).digest('hex')}`);
  process.exit(0);
}
{
  const run = promisify(execFile);
  const day = async (w: string, m: string) => (await run(process.execPath, [self, w, m])).stdout.split('@@')[1];
  const [a, b, c, d] = await Promise.all([day('won', 'quiet'), day('won', 'watch'), day('lost', 'quiet'), day('lost', 'watch')]);
  assert.ok(a && c && a !== c);
  assert.deepEqual([b, d], [a, c], '여닫은 날과 안 연 날의 저장·난수가 같다');
}

// 1) 다시 돌린 판은 적어 둔 결과와 같다. 다친 몸·지친 적·빠진 적·그 뒤에 바뀐 세계를 가리지 않는다. 시간에 맞춰 자른 사건에는 앞일이 없다
{
  initVillage();
  P.story = 'main';
  G.mins = 5 * 1440 + 700;
  const four = G.npcs.filter(isPartyMember);
  let noShot = 0, drop = 0;
  for (const id of IDS) for (let s = 1; s <= 40; s++) {
    const hurt = s % 3 === 0, short = s % 4 === 0;
    const members = readyPartyMembers().map((npc, i) => ({ role: npc.partyRole!, npc, from: hurt ? 0.45 + i * 0.13 : 1 }));
    const all = buildQuestFoes(id)!.foes.map((f) => ({ ...f, from: hurt ? 0.6 : 1 }));
    const foes = short && all.length > 1 ? all.slice(1) : all;
    if (foes.length < all.length) drop++;
    const fight = saved(simulateQuestBattle(s * 7919, members, foes));
    // 판이 정해진 뒤 세계가 달라진다
    for (const n of four) n.body.몸통.hp = 3 + (s % 5);
    G.mins += 7;
    P.x = 100 + (s % 9);
    const before = JSON.stringify([G.foes, four.map((n) => n.body)]);
    const out = replayQuestFight(id, fight);
    assert.ok(out, `${id} ${s}: 같은 판이 나온다`);
    assert.deepEqual(saved(out.fight), fight);
    assert.equal(JSON.stringify([G.foes, four.map((n) => n.body)]), before, '다시 돌려도 세계는 그대로다');
    for (const n of four) n.body.몸통.hp = n.body.몸통.max;

    const trip = { arrive: 700, back: 900 }, glow = 900 - BLAST_GATHER, R = climaxOf(out.events);
    if (fight.firedRound === null) noShot++;
    let last = -1;
    for (let t = 700; t < glow; t += 4) {
      const n = roundsBy(trip, R, t), ev = eventsBy(out.events, n);
      assert.ok(n >= last && n < R, '보여 주는 라운드는 줄지 않고, 한 방이 나온 라운드에 못 미친다');
      last = n;
      assert.ok(ev.length && !ev.some((e) => e.t === 'end') && !strikes(ev, 'blast'), '한 방과 결말은 아직 나오지 않는다');
      assert.ok(ev.every((e) => e.snap.round <= Math.max(1, n)));
      if (n === 0) assert.ok(ev.at(-1)!.t === 'round' && !ev.some((e) => e.t === 'strike' || e.t === 'turn'), '마주 서 있을 뿐이다');
    }
    const full = eventsBy(out.events, roundsBy(trip, R, glow));
    assert.equal(full.length, out.events.length);
    if (!fight.capped) assert.equal(full.at(-1)!.t, 'end');
    assert.equal(strikes(full, 'blast'), fight.firedRound === null ? 0 : 1);
  }
  assert.ok(noShot && drop, `못 쏜 판 ${noShot}, 빠진 적 ${drop}`);
  assert.equal(roundsBy({ arrive: 700, back: 900 }, 1, 870), 0, '첫 라운드에 터지는 판은 마주 선 모습만');
}

// 2-1) 서는 차례는 다프네·카스퍼·아리아·메이브. 아리아는 주먹을 쓰면 한 칸 앞에 서고, 크게 다친 사람이 있으면 고친다
{
  const members = readyPartyMembers().map((npc) => ({ role: npc.partyRole!, npc, from: 1 })), foes = buildQuestFoes('pitBottom')!.foes;
  const id = (role: string) => `hero${members.findIndex((m) => m.role === role)}`, water = id('water');
  let fists = 0, wet = 0, mixed = 0;
  for (let s = 1; s <= 150; s++) {
    const ev = replayQuestFight('pitBottom', simulateQuestBattle(s * 7919, members, foes))!.events;
    // 기습당한 판은 싸움 규칙대로 대열이 뒤섞인 채 시작한다
    if (ev.some((e) => e.t === 'surprise' && e.side === 'hero')) mixed++; else assert.deepEqual(ev[0].snap.heroes.map((u) => u.id), ['tank', 'wit', 'water', 'blast'].map(id));
    ev.forEach((e, i) => {
      if (e.t !== 'strike' || e.actor !== water || !i) return;
      const was = ev[i - 1].snap.heroes, at = was.findIndex((u) => u.id === water);
      if (e.skill === 'cane') { fists++; assert.ok(at <= 2); const next = ev.slice(i).find((x) => x.t === 'turn') ?? ev.at(-1)!; const now = next.snap.heroes.findIndex((u) => u.id === water); if (now >= 0 && next.snap.heroes.length === was.length) assert.equal(now, Math.max(0, at - 1), '주먹을 쓰면 한 칸 앞으로'); }
      if (e.skill === 'mendAll') { wet++; assert.ok(was.some((u) => u.hp < u.max * 0.4), '크게 다친 사람이 있을 때만 다 같이 젖는다'); }
    });
  }
  assert.ok(fists && wet && mixed < 75, `주먹 ${fists}, 회복 ${wet}, 기습 ${mixed}`);
}

// 3) 기술 이름은 모두 채웠고, 이름에 맞는 소리가 난다
{
  for (const n of G.npcs.filter(isPartyMember)) for (const s of partyProfile(n).skills) assert.ok(!/\[임시\]|변환|마법|스킬|살/.test(s.name), s.name);
  const tank = { art: 'knight-f-01' }, foe = { art: 'snake' };
  assert.deepEqual([swingSound('뻣뻣한 대검 베기', false, tank), hitSound('뻣뻣한 대검 베기', tank, foe)], ['blade', 'hit_slash']);
  assert.equal(castSound('하루치 빛가루 한 방', tank), 'cast_burst');
  assert.equal(castSound('발밑 얼리기', tank), 'cast_ice');
}
console.log('싸움 구경 통과');
