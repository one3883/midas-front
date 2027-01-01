// 세계의 한 턴 (= 게임 속 2분).
//
// stepWorld() 순서:
//  1. 시각에 맞춘 마을 사건 (기둥 살해 사건, 아침 떠남·새 식구, 상단, 결산, 들개, 밤의 궁여지책 …)
//  2. 심판
//  3. 변환·빛 정리, 도망자 플레이어
//  4. 모든 NPC 한 걸음 → 모든 적 한 걸음
//  5. 플레이어 생활 (침입, 끼니, 날씨)
//  6. 시각 알림, 작물·흔적·무덤
// 플레이어가 한 걸음 걸을 때마다, 또는 관찰 모드에서 70ms마다 한 번씩 불린다.

import { J } from './core/korean';
import { eventRandom, chance } from './core/random';
import { beginTurn, finishTurn } from './core/turn';
import { G, glowers } from './core/state';
import { TURN_MINS, calOf, dayOf, hourOf, pickWeather, seasonOf } from './core/time';
import { B, EXIT_E, I, bidA, indoor } from './map/map';
import { cheb } from './map/path';
import { growFarmOvernight, endGrowingSeason } from './rules/cropGrowth';
import { announceHour } from './ui/timeNotices';
import { decals, digGrave } from './map/traces';
import { tickFull } from './player/hunger';
import { playerNeeds } from './player/needs';
import { P, pname } from './player/player';
import { creatorOn, creatorStockFurniture } from './player/creatorMode';
import { render } from './render/render';
import { endPlayer } from './ui/endings';
import { log, quietly } from './ui/log';
import { heal } from './units/body';
import { updateFoe } from './units/foes';
import { stepFieldBattles } from './combat/fieldRow';
import { partyFighting } from './units/questFight';
import { senseTurn } from './units/perception';
import { stepSwim, updateAquatic } from './units/lakeLife';
import { checkDiscovery } from './units/awareness';
import { dropWalkingTurn, finishWalkingTurn, stepNpc } from './units/npcAI';
import { addTrauma, who } from './units/people';
import { plan } from './units/schedule';
import { finishTransform } from './village/economy';
import { checkIntrusion } from './village/federation';
import { rumor } from './village/rumor';
import { passOut } from './player/stamina';
import { flashback } from './prologue/ch1';
import { chaseTurn, storyMode } from './prologue/ch4';
import { endPrologue, hiddenLifeTurn } from './prologue/ch6';
import { stepFirstSteps } from './prologue/firstSteps';
import { corpseTurn } from './map/corpses';
import { hallDungeonTurn } from './village/hallDungeon';
import { noticeCellarKin } from './village/secrets';
import { haulTurn } from './village/bodyHaul';
import { downedTurn } from './village/downedHelp';
import { timedEvents } from './village/events';
import { stepDishes } from './village/innService';
import { stepSuppers } from './village/supperService';
import { comingOfAgeTurn } from './village/comingOfAge';
import { schoolTurn } from './village/knightSchool';
import { schoolmateTurn } from './prologue/schoolmate';
import { mateTurn } from './village/classmateCompanion';
import { southwestTurn } from './village/southwest';
import { eternalTurn } from './village/eternal';
import { questMidnight } from './village/questBoard';
import { southwestPostsTurn } from './village/southwestPosts';
import { restoreTurn } from './prologue/restore';
import { stepMysteryProximity } from './village/mystery';
import { stepRoadGuardProximity } from './combat/encounters';
import { stepOuting } from './combat/outing';
import { stepNightWitness, stepRoadsideWorldEffects } from './village/roadside';
import { stepConfidantsMidnight } from './village/confidants';
import { stepScars } from './village/chronicle';
import { expireThoughts } from './units/thoughts';
import { recentRepayments } from './village/repay';
import { stepNpcCare } from './village/npcCare';
import { stepPartyTalk } from './village/partyTalk';
import { stepArtisanMoodTick } from './village/artisanMood';
import { stepNomads } from './village/construction';
import { stepAnimals } from './village/livestock';
import { stableTurn } from './village/horses';
import { wagonTurn } from './village/wagon';
import { stepHomeOrder } from './village/homeWorks';
import { stepPlayerLife } from './village/playerLife';
import { regrowGathered } from './rules/gathering';

/** 더디게 아무는 적의 상처는 정시에 1씩 낫는다. */
function healSlowFoes(t: number) {
  if (t % 60 !== 0) return;
  for (const f of G.foes) {
    if (!f.slowHeal || partyFighting(f)) continue;
    f.hp = Math.min(f.max, f.hp + 1);
    if (f.hp >= f.max) delete f.slowHeal;
  }
}

/**
 * 전투 중의 시간 (1라운드마다 한 번).
 * 전투 중엔 G.paused라 stepWorld가 돌지 않는다. 대신 시계와 정해진 시각의 사건, 빛만 흘린다.
 * 사람들은 걷지 않는다 (전투에 선 사람이 일과대로 걸어가 버리면 안 되므로).
 * 세계의 한 걸음과 같은 2분씩 흘려야, 정각에 일어나는 사건(t === 8 * 60 등)을 건너뛰지 않는다.
 */
export function combatClock() {
  finishTurn();
  G.mins += TURN_MINS;
  G.tick++;
  const d = dayOf();
  const t = G.mins - d * 1440;
  quietly(() => {
    healSlowFoes(t);
    timedEvents(d, t);
    for (const a of G.npcs.slice()) if (a.transforming && G.mins >= a.transforming.until) finishTransform(a);
    stepArtisanMoodTick();
  });
  for (let i = glowers.length - 1; i >= 0; i--) if (G.mins >= glowers[i].until) glowers.splice(i, 1);
  if (P.arm) tickFull();
}

/** 주인공의 행동 한 번으로 도는 턴 (step). 남은 걸음을 몰아 걷지 않는다 (rules/movement.ts dropWalking) */
let quickTurn = false;

/** 지금 턴을 돌 수 있나 */
const canTurn = () => !G.dead && !G.paused && !flashback(); // 1~3장 회상: 세계 시계가 멈춘다 (prologue/ch1.ts)

/** 한 턴을 한 번에 끝까지 돈다 */
export function stepWorld() {
  finishTurn(); // 실시간 시계가 나눠 돌던 턴이 남았으면 그것부터 (core/turn.ts)
  if (!canTurn()) return;
  const turn = quietTurn();
  while (!turn.next().done);
}

/** 한 턴을 여러 장면에 나눠 돌도록 맡긴다 (clock.ts). after는 턴이 끝난 바로 뒤에 할 일. 돌 수 없으면 false */
export function startSlicedTurn(after: () => void): boolean {
  finishTurn();
  if (!canTurn()) return false;
  beginTurn((function* () {
    yield* quietTurn();
    after();
  })());
  return true;
}

/** 마을에서 저절로 일어난 일은 기록만 하고 화면 위에는 띄우지 않는다 (ui/log.ts quietly) */
function* quietTurn(): Generator<void, void> {
  const turn = worldTurn();
  while (!quietly(() => turn.next()).done) yield;
}

/** 한 턴의 순서. yield는 다음 장면으로 미뤄도 되는 자리일 뿐, 하는 일과 순서는 바꾸지 않는다 */
function* worldTurn(): Generator<void, void> {
  if (G.passOut) {
    G.passOut = false;
    passOut();
  }
  if (quickTurn) dropWalkingTurn();
  else finishWalkingTurn();
  G.mins += TURN_MINS;
  G.tick++;
  const h = hourOf();
  const d = dayOf();
  const t = G.mins - d * 1440;

  healSlowFoes(t);
  timedEvents(d, t);
  stepSuppers(); // 집 저녁상 치우기. 21시 결산(timedEvents)이 상에서 먹은 몫을 읽은 뒤여야 한다 (village/supperService.ts)
  stepDishes(); // 여관 상 치우기와 멈춘 서빙 정리 (village/innService.ts)

  // 심판관이 몰랐던 재질이 수련으로 드러난다
  if (P.hiddenMat && !P.revealed && P.skill >= 6) {
    P.revealed = true;
    P.mat = P.hiddenMat;
    P.matKind = 'rare';
    log(`수련하던 손끝에 낯선 감각이 또렷하게 잡힌다. 심판관이 몰랐던 네 재질은 ‘${P.mat}’이다. 쓸모없음이 아니었다.`);
    rumor('심판관이 쓸모없다던 애가 뭔가 대단한 재질이었대. 유물 공방이 눈독 들인다나.');
  }
  for (const a of G.npcs.slice()) if (a.transforming && G.mins >= a.transforming.until) finishTransform(a);
  stepArtisanMoodTick();
  for (let i = glowers.length - 1; i >= 0; i--) if (G.mins >= glowers[i].until) glowers.splice(i, 1);
  yield;

  // 도망자 플레이어: 동쪽 강둑길 끝에 닿으면 탈출, 경비병에게 붙잡히면 끝
  chaseTurn(); // 프롤로그 4장 밤 추격 (추격 중일 때만 무언가 한다)
  if (P.fugitive && !P.gone && !storyMode()) {
    if (P.x === EXIT_E[0] && P.y === EXIT_E[1]) {
      endPlayer(`강둑길 너머로 빠져나왔다. 잿빛 하류 어딘가에서 이름을 바꾸고 살게 될 것이다. 몸을 바꾸는 순간의 금빛이 곧 사형선고다. ${J(pname(), '은', '는')} 평생 능력을 쓰지 않는다.`);
    } else {
      const g = G.npcs.find((x) => x.job === '경비병' && plan(x, h).duty && cheb(x, P) <= 1);
      if (g && chance(0.4) && !creatorOn()) endPlayer(`${J(who(g), '이', '가')} 네 팔을 붙잡는다. 등록된 금광인의 도주다. 연방이 내릴 것은 헌신 명령, 온몸을 바꾸라는 명령이다. 바꾸는 건 네 손으로 해야 한다. 식구의 배급이 거기 걸려 있다.`);
    }
  } else if ((P.wantedLevel ?? 0) >= 2 && !P.gone && !storyMode() && P.x === EXIT_E[0] && P.y === EXIT_E[1]) {
    endPlayer(`피가 마르지 않은 손을 감춘 채 동쪽 강둑길 너머로 달아났다. 등잔주에 걸린 현상금 ${P.bounty ?? 0}닢과 죄명은 강물 너머 소문으로 남았다.`);
  }

  // 모두 한 걸음씩
  // 앞사람 차례에 죽거나 뒤틀려 빠진 사람은 건너뛴다 (난동·싸움으로 같은 틱에 빠질 수 있다)
  senseTurn(); // 주민은 둘레 위험을, 위험은 둘레 사람을 알아채고 잠깐 기억한다 (units/perception.ts)
  yield;
  for (const n of G.npcs.slice()) {
    if (!G.npcs.includes(n)) continue;
    stepNpc(n, h);
    yield;
  }
  if (G.tick % 3 === 0) stepNpcCare(); // 아는 사람이 지나가는 주인공에게 먼저 말을 건다 (village/npcCare.ts)
  stepPartyTalk(); // 함께 걷는 사람이 심심해서 한마디 한다 (village/partyTalk.ts)
  for (const f of G.foes.slice()) {
    (f.aquatic ? updateAquatic : updateFoe)(f, G.tick); // 호수 생물은 호수 안에서만 (units/lakeLife.ts)
    yield;
  }
  stepFieldBattles();
  stepSwim(); // 헤엄치면 기력이 든다
  stepOuting(); // 외출: 길목의 무리·갈림목·돌아옴 (combat/outing.ts)
  stepRoadGuardProximity(); // 길 위 로드사이드 조우 6~7칸 선제 선택 (combat/encounters.ts)
  checkDiscovery(); // 적대 유닛이 주인공 일행을 보면 전투 (발견)
  if (G.tick % 30 === 0 && P.hunger < 3 && P.full > 0) heal(P.body);
  checkIntrusion();
  stepNightWitness();
  stepRoadsideWorldEffects();
  stepMysteryProximity();
  playerNeeds(h, d, t);
  if (G.dead) return;
  hiddenLifeTurn(d, t);
  schoolmateTurn(); // 새 게임 길잡이의 동창 (prologue/schoolmate.ts)
  stepFirstSteps(); // 첫걸음 목표 사다리: 마친 단계를 넘기고 보상 (prologue/firstSteps.ts)
  hallDungeonTurn(); // 회관 던전: 들어오면 적을 풀고, 회관을 나서면 벽을 닫는다 (village/hallDungeon.ts)
  noticeCellarKin(); // 남의 집 지하실에서 숨긴 식구를 보면 단서가 된다 (village/secrets.ts)
  creatorStockFurniture(); // 제작자 모드: 가구를 하나씩 늘 채워 둔다 (player/creatorMode.ts)
  corpseTurn(t); // 시체: 거두러 올 사람 정하기, 썩는 냄새 (map/corpses.ts)
  downedTurn(t, h); // 쓰러진 사람: 업어 의원까지 데려갈 사람 정하기 (village/downedHelp.ts)
  haulTurn(t, h); // 굳은 몸: 대장간·잡화점으로 들고 갈 사람 정하기 (village/bodyHaul.ts)
  stepHomeOrder(); // 목수에게 맡긴 주인공 집 공사 완공 (village/homeWorks.ts)
  stepPlayerLife(); // 주인공의 몸·처지가 달라졌으면 인생 연대기에 적는다 (village/playerLife.ts)
  stepNomads(); // 집 못 지은 이주민 배회·이탈/뒤틀림 (village/construction.ts)
  wagonTurn(); // 상단 짐수레가 서고 떠난다 (village/wagon.ts)
  stableTurn(); // 말 우리와 주인공의 말 (village/horses.ts)
  stepAnimals(); // 마굿간 가축 배회 (village/livestock.ts)

  announceHour(h, d);
  // 아침 7시: 주변에 사나운 적이 없으면 부서지거나 금 간 건물 문을 고친다
  if (t === 7 * 60 && Object.keys(G.doorHp).length > 0) {
    for (const b of B) {
      const idx = I(b.door[0], b.door[1]);
      if (G.doorHp[idx] === undefined) continue;
      const nearby = G.foes.some((f) => (f.aggr || f.provoked) && (cheb(f, { x: b.door[0], y: b.door[1] }) <= 5 || (indoor(f.x, f.y) && bidA[I(f.x, f.y)] === b.id))); // 안에 든 채로 문이 서면 갇힌다
      if (!nearby) delete G.doorHp[idx];
    }
  }
  // 자정: 오늘 날씨를 정한다. 계절이 바뀌는 날엔 알린다
  if (t === 0) {
    G.weather = pickWeather(d, eventRandom());
    stepConfidantsMidnight(d); // 깊이 아는 이웃 명단: 사라진 사람 자리 비우기, 빈자리 채우기
    stepScars(); // 새로 잃은 몸을 흉터와 사연으로 남긴다 (village/chronicle.ts)
    for (const n of G.npcs) if (n.thoughts?.length) n.thoughts = expireThoughts(n.thoughts, d);
    for (const n of G.npcs) if (n.repayHistory?.length) n.repayHistory = recentRepayments(n.repayHistory, d);
    questMidnight(); // 기한이 지난 의뢰 (village/questBoard.ts)
    regrowGathered(); // 벤 지 오래된 나무가 다시 자라고, 캔 광맥이 다시 드러난다 (rules/gathering.ts)
    // 하룻밤 자고 나면 괴로움이 조금 가라앉는다 (괴로움이 한없이 쌓여 마을이 무너지는 것을 막는다)
    for (const n of G.npcs) if ((n.trauma ?? 0) > 0 || n.tension) addTrauma(n, -3);
    const { wilted, died, merged } = growFarmOvernight(G.weather);
    if (!G.monthRun) {
      if (merged) log(merged > 1 ? `밤사이 한몸박이 넷씩 살을 맞대고 큰 박 ${merged}개가 되었다.` : '밤사이 한몸박 넷이 살을 맞대고 큰 박 하나가 되었다.');
      if (died) log(`물을 받지 못한 고랑 ${died}칸의 작물이 말라 죽었다. 낫으로 걷어내야 다시 심을 수 있다.`);
      if (wilted) log(`고랑 ${wilted}칸의 작물이 누렇게 시들었다. 오늘 물을 주면 되살아난다.`);
    }
    if (d > 0 && seasonOf(d) !== seasonOf(d - 1)) {
      const ended = endGrowingSeason(seasonOf(d));
      if (!G.monthRun) {
        log(`${seasonOf(d)}이 왔다. 사철원 마법사의 막 아래, 연방 어디나 같은 날 같은 계절이 온다.`);
        if (ended) log(`철이 지나 덜 자란 작물 ${ended}칸이 말라 죽었다.`);
      }
    }
  }
  // 새해 첫날 자정: 모두 함께 한 살 먹는다. 심판받은 열아홉은 곧 스물이 된다
  if (t === 0 && d > 0) {
    const c = calOf(d);
    if (c.month === 1 && c.day === 1) {
      for (const n of G.npcs) n.age++;
      P.age++;
      log(`해가 바뀌었다. 미다스 ${c.year}년. ${P.age === 20 ? '너는 스무 살이 되었다. 이제 주 경계를 넘고, 계약을 맺고, 연방 직위에 응시할 수 있다.' : `너는 ${P.age}살이 되었다.`}`);
      endPrologue(); // 프롤로그 6장이었으면 본편이 열린다
    }
  }
  schoolTurn(d, t); // 철의 기사의 2단계 수업과 노예계약 (village/knightSchool.ts)
  comingOfAgeTurn(d, t); // 스무 살이 된 반 친구마다 갈 길 (village/comingOfAge.ts)
  mateTurn(d, t); // 함께 다니는 반 친구 (village/classmateCompanion.ts)
  southwestPostsTurn(); // 남서 구역의 적: 다가가면 세우고 멀어지면 거둔다 (village/southwestPosts.ts)
  eternalTurn(); // 이터널 던전: 들어오면 보스를 세우고 나가면 거둔다 (village/eternal.ts)
  southwestTurn(); // 헤어져 산속 굴에 남은 사람을 내려보낸다 (village/southwest.ts)
  restoreTurn(d, t); // 클라라 되돌리기: 계절 끝 판정과 되찾는 장면 (prologue/restore.ts)
  // 정시: 오래된 흔적이 사라진다
  if (t % 60 === 0) for (const [i, dd] of decals) if (dd.until <= G.mins) decals.delete(i);
  // 옛 저장의 '묻힐 차례를 기다리는 사람' (지금은 죽으면 시체가 남는다: map/corpses.ts)
  for (const n of G.pendingGraves.slice()) {
    if (n.graveDue !== undefined && G.mins >= n.graveDue) {
      G.pendingGraves.splice(G.pendingGraves.indexOf(n), 1);
      digGrave(`${n.job} ${n.name}`);
      log(`${n.job} ${J(n.name, '이', '가')} 마법사의 흙에 묻혔다. 분지 서쪽에 무덤이 하나 늘었다.`);
    }
  }
}

/** 한 턴 돌리고 화면 그리기 */
export function step() {
  quickTurn = true;
  try {
    stepWorld();
  } finally {
    quickTurn = false;
  }
  render();
}
