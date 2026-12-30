// 1단계 창발 서사: NPC 간 시비·편들기 · 성향 기반 비밀 누설 · 여관 표적 난동.
//
// 결정성 원칙:
// - 모든 판정·선택은 순수 해시 lot01(...)로만(core/lot.ts, 새 게임마다 다르다) 수행한다 (eventRandom/Math.random 미사용).
// - 프레임식(advanceClock)과 일괄(stepWorld --verify) 실행에서 항상 같은 결과를 보장한다.

import { isPartyMember } from './questParty';
import { fill, J } from '../core/korean';
import { leaveAftermath, reportDisturbance } from './disturbance';
import { hash01 } from '../core/random';
import { lot01 } from '../core/lot';
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { Confront, Npc, ThoughtKind, VillageSecret } from '../core/types';
import { B, I, OUTDOOR_H, W, bidA, innH, insideTownWalls, parentsH, pass } from '../map/map';
import { bfs, cheb } from '../map/path';
import { P, pMonster } from '../player/player';
import { log } from '../ui/log';
import { BRAWL_MINS, brawlFoe, faceToward, startChat } from '../units/chat';
import { copingOf, traumaBand } from '../units/coping';
import { BANDAGE_EXTRA_DAYS, isInjured, markBandage } from '../units/body';
import { addThought, gratitudeObserver, isDebtThought, PLAYER_ID, thoughtsAbout, THOUGHT_VALUES } from '../units/thoughts';
import { family, who } from '../units/people';
import { addNpcLog } from './farmEconomy';
import {
  addLifeEvent,
  addLifeTie,
  avoidingNow,
  canSocializeNow,
  ensureLifeRecords,
  ensureNpcRel,
  getNpcRelScore,
  placeLabelNear,
  recordMutualAction,
} from './lifeStories';
import { addChronicle, findRecentDispute } from './chronicle';
import { awareOf } from './awareness';
import { emitSlander, emitWitnessedRumor, rumor } from './rumor';
import { activeSecrets, addSecretClue, privateParticipant, reportSecretToCaptain, secretHouseLabel } from './secrets';
import { canContinueRepayment, deliverRepayment, planRepayment, stepPlayerRepayment } from './repay';
import { rememberAcceptedGesture, rememberDebt, rememberTracedSlander, remorseStrength } from './debtMemory';
import { chronicleById } from './chronicleStore';
import { reopenOldWound } from './oldWounds';
import { rootOf } from './traces';
import { askPlayerDue, resolveDue } from './wants';
import { dialogOpen } from '../ui/choice';
import { sleepRunning } from '../player/sleepRun';

function addDramaTrauma(n: Npc, amount: number, d: number) {
  if (n.dramaTraumaDay !== d) {
    n.dramaTraumaDay = d;
    n.dramaTraumaAmt = 0;
  }
  const used = n.dramaTraumaAmt ?? 0;
  const allow = Math.min(amount, Math.max(0, 8 - used));
  if (allow <= 0) return;
  n.dramaTraumaAmt = used + allow;
  n.trauma = Math.min(100, (n.trauma ?? 0) + allow);
}

function nonLethalHit(n: Npc, dmg: number) {
  const trunk = n.body['몸통'];
  if (trunk.hp > 2) trunk.hp = Math.max(2, trunk.hp - dmg);
}

function remember(n: Npc, target: Npc, kind: ThoughtKind, day: number, causeId?: number, strength = THOUGHT_VALUES[kind][0]) {
  n.thoughts = addThought(n.thoughts ?? [], { targetId: target.id, kind, strength, day, expires: day + THOUGHT_VALUES[kind][1], causeId }, n);
  // 기록에 남은 옛일이 함께 되살아난다 (village/oldWounds.ts). 비밀을 가진 사람은 새 기억으로 드러내지 않는다
  if (!privateParticipant(n.id) && !privateParticipant(target.id)) reopenOldWound(n, { targetId: target.id, kind, day });
}

function recordBrawlInjury(n: Npc, opponent: Npc, brawlId: number, afraid: boolean) {
  n.injuredUntil = Math.max(n.injuredUntil ?? 0, (dayOf() + 2) * 1440 + 6 * 60);
  markBandage(n, n.injuredUntil + BANDAGE_EXTRA_DAYS * 1440);
  delete n.injuryTreated;
  const injury = addChronicle({ kind: 'injury', tpl: 'injury', roles: { actor: n.id }, text: `몸싸움 끝에 ${J(n.name, '이', '가')} 다쳐 이틀 동안 일손을 놓았다.`, who: [n.id], houses: [B.indexOf(n.home)], causeId: brawlId });
  remember(n, opponent, 'injury', injury.day, injury.id);
  if (afraid) remember(n, opponent, 'fear', injury.day, injury.id);
}

function hasHostileRumorAbout(listener: Npc, actorId: number, d: number): boolean {
  return G.rumorFeed.some(
    (r) => d - r.day <= 3 && r.distortion >= 1 && r.actorId === actorId && r.heardBy.includes(listener.id),
  );
}

function relationEdgeScore(observer: Npc, target: Npc): number {
  let s = getNpcRelScore(observer, target.id);
  if (observer.home && observer.home === target.home) s += 40;
  if (observer.life?.romance.partnerId === target.id && observer.life.romance.stage !== '결별') s += 45;
  return s;
}

/** 여관·집 난동 시 아무 손님이나 치지 않고 원수·불화 대상 우선 표적화 */
export function pickBreakdownTarget(n: Npc, patrons: Npc[]): Npc | undefined {
  if (!patrons.length) return undefined;
  const scored = [...patrons].sort((a, b) => {
    const sa = relationEdgeScore(n, a);
    const sb = relationEdgeScore(n, b);
    if (sa !== sb) return sa - sb;
    return a.id - b.id;
  });
  return scored[0];
}

/** 싸움·말다툼 현장의 구경꾼이 친분/의리/치안 성향에 따라 편들기·말리기·회피 */
export function resolveBystanders(
  a: Npc,
  b: Npc,
  place: string,
  d = dayOf(),
  isBrawl = false,
): { supportersA: Npc[]; supportersB: Npc[]; mediator?: Npc } {
  const supportersA: Npc[] = [];
  const supportersB: Npc[] = [];
  let mediator: Npc | undefined;

  const nearby = [...G.npcs]
    .filter((w) => w !== a && w !== b && !w.fugitive && cheb(w, a) <= 5 && w.key !== 'sleep')
    .sort((x, y) => cheb(x, a) - cheb(y, a) || x.id - y.id)
    .slice(0, 3);
  const publicDispute = !privateParticipant(a.id) && !privateParticipant(b.id);

  for (const w of nearby) {
    const sa = relationEdgeScore(w, a);
    const sb = relationEdgeScore(w, b);
    const oldDiff = sa - sb;
    const isGuard = w.job === '경비병' || w.job === '경비대장';

    if (!mediator && (isGuard || (w.tr.연방신뢰 >= 70 && Math.abs(oldDiff) < 20))) {
      mediator = w;
      w.dramaState = { kind: 'sided', otherId: a.id, until: G.mins + 20 };
      if (w.life) {
        addNpcLog(w, `${place}에서 벌어진 ${a.name}·${b.name}의 다툼을 가로막아 말렸다`);
      }
      if (isGuard && isBrawl) {
        addDramaTrauma(a, 3, d);
      }
      w.speech = { kind: 'event', text: isGuard ? '거기, 둘 다 그만!' : '그만들 해요. 사람들 보잖아.', until: G.mins + 30 };
      continue;
    }

    let diff = oldDiff;
    if (publicDispute && w.thoughts?.length && !privateParticipant(w.id)) {
      const toA = thoughtsAbout(w.thoughts, a.id, d);
      const toB = thoughtsAbout(w.thoughts, b.id, d);
      if (toA.owe > 0 || toB.owe > 0) {
        const memoryEdge = toA.owe + toA.sum - toB.owe - toB.sum;
        diff += Math.max(-15, Math.min(15, memoryEdge));
      }
    }
    const loyal = w.tr.의리 >= 45;
    if (loyal && gratitudeObserver.record && Math.abs(oldDiff) >= 25 &&
        Math.abs(diff) < 25 && lot01(w.id, a.id + b.id, d + 31) < 0.7) gratitudeObserver.record('siding');
    if (Math.abs(diff) >= 25 && loyal && lot01(w.id, a.id + b.id, d + 31) < 0.7) {
      if (Math.abs(oldDiff) < 25 || Math.sign(diff) !== Math.sign(oldDiff)) gratitudeObserver.record?.('siding');
      const ally = diff > 0 ? a : b;
      const foe = diff > 0 ? b : a;
      if (diff > 0) supportersA.push(w);
      else supportersB.push(w);
      w.speech = { kind: 'event', text: `${ally.name} 말이 맞잖아!`, until: G.mins + 30 };
      w.dramaState = { kind: 'sided', otherId: foe.id, until: G.mins + 20 };
      if (w.life && foe.life) {
        recordMutualAction(w, foe, {
          aText: `${place}에서 ${ally.name} 편을 들어 ${foe.name}에게 맞섰다.`,
          bText: `${place} 다툼에서 ${J(w.name, '이', '가')} ${ally.name} 편만 들며 몰아세웠다.`,
          tag: 'quarrel',
          deltaA: -6,
          deltaB: -8,
        });
      }
      continue;
    }

    if (w.tr.자기보호 >= 65 && w.tr.의리 < 40) {
      addDramaTrauma(w, 4, d);
      w.speech = { kind: 'event', text: '…난 못 본 거야.', until: G.mins + 20 };
    }
  }

  // 주인공이 곁에 있으면 구경꾼들의 반응을 한 줄로 중계한다
  const awareness = fightAwareness(a, b);
  if (awareness === 'seen' && (supportersA.length || supportersB.length || mediator)) {
    const names = (xs: Npc[]) => xs.map((x) => who(x)).join(', ');
    const parts: string[] = [];
    if (supportersA.length) parts.push(`${J(names(supportersA), '이', '가')} ${who(a)} 편을 들고`);
    if (supportersB.length) parts.push(`${J(names(supportersB), '이', '가')} ${who(b)} 편에 선다`);
    if (mediator) parts.push(`${J(who(mediator), '이', '가')} 둘 사이를 가로막는다`);
    log(`${place}: ${parts.join(', ')}.`);
  } else if (!isBrawl && awareness === 'heard' && (supportersA.length || supportersB.length || mediator)) {
    log('멀리서 언성이 높아지고 누군가 말리는 소리가 들린다.');
  }

  return { supportersA, supportersB, mediator };
}

/** 두 주민이 마주쳤을 때 원한·분노·왜곡 소문 기반 시비/난투 판정 (hash01 결정성) */
export function maybeConflictInEncounter(a: Npc, b: Npc, place: string, d = dayOf()): 'quarrel' | 'brawl' | null {
  if (!a.life || !b.life || a.home === b.home) return null;
  if (a.lastConflictDay === d || b.lastConflictDay === d) return null;

  const sAB = getNpcRelScore(a, b.id);
  const sBA = getNpcRelScore(b, a.id);
  const grudge = sAB <= -20 || sBA <= -20;
  const angryMood =
    (copingOf(a) === '분노' && traumaBand(a) >= 1) ||
    (copingOf(b) === '분노' && traumaBand(b) >= 1);
  const rumored = hasHostileRumorAbout(a, b.id, d) || hasHostileRumorAbout(b, a.id, d);
  if (!grudge && !angryMood && !rumored) return null;

  const [lo, hi] = a.id < b.id ? [a.id, b.id] : [b.id, a.id];
  const roll = lot01(lo, hi, G.mins + 101);
  const triggerProb = grudge ? 0.48 : rumored ? 0.32 : 0.25;
  if (roll >= triggerProb) return null;

  const actor = sAB <= sBA ? a : b;
  const target = actor === a ? b : a;

  const escalate =
    grudge &&
    (actor.tr.자기보호 < 55 || actor.tr.야망 >= 65 || copingOf(actor) === '분노') &&
    lot01(actor.id, target.id, G.mins + 211) < 0.45;

  return playConflict(actor, target, place, d, escalate ? 'brawl' : 'quarrel');
}

function fightAwareness(a: Npc, b: Npc): ReturnType<typeof awareOf> {
  if (a.home === P.home || b.home === P.home || awareOf(b.x, b.y, 'sight')) return 'seen';
  return awareOf(a.x, a.y, 'sound');
}

/** 시비·난투 한 판을 실제로 치른다: 관계·트라우마·소문·구경꾼 반응 (대사는 lines로 바꿀 수 있다) */
function playConflict(
  actor: Npc,
  target: Npc,
  place: string,
  d: number,
  kind: 'quarrel' | 'brawl',
  lines: [string, string] = ['요즘 네 꼴이 영 마땅찮다니까.', '지금 말 다 했어?'],
  revenge = false,
): 'quarrel' | 'brawl' {
  actor.lastConflictDay = d;
  target.lastConflictDay = d;
  // 주먹다짐은 두 시간 동안 치고받는다. 다친 결과·소문·기록은 지금 정하고, 그 시간은 자리를 지키며 싸우는 모습을 보인다 (render/brawl.ts)
  const mins = kind === 'brawl' ? BRAWL_MINS : 30;
  startChat(actor, target, mins, kind === 'brawl'); // 하던 이야기를 먼저 닫아야 하므로 dramaState보다 앞선다
  actor.dramaState = { kind, otherId: target.id, until: G.mins + mins };
  target.dramaState = { kind, otherId: actor.id, until: G.mins + mins };

  if (kind === 'brawl') {
    nonLethalHit(target, 1);
    nonLethalHit(actor, 1);
    addDramaTrauma(target, 6, d);
    addDramaTrauma(actor, 3, d);
    recordMutualAction(actor, target, {
      aText: `${place}에서 감정이 폭발해 ${J(target.name, '과', '와')} 주먹다짐까지 벌였다.`,
      bText: `${place}에서 ${J(actor.name, '이', '가')} 멱살을 잡아 몸싸움이 났다.`,
      tag: 'brawl',
      deltaA: -10,
      deltaB: -14,
    });
    const awareness = fightAwareness(actor, target);
    const heard = '멀리서 몸싸움 소리가 들린다';
    if (awareness === 'seen') {
      log(`${place}에서 ${J(who(actor), '과', '와')} ${J(who(target), '이', '가')} 감정을 참지 못하고 멱살을 잡는다!`);
    } else if (awareness === 'heard') log(`${heard}.`);
    // 누가 다쳐 눕는지는 hash01로 정하므로 소문보다 먼저 정해 둬도 판이 바뀌지 않는다
    const hurtTarget = lot01(actor.id, target.id, G.mins + 331) < 0.5;
    const hurtActor = lot01(target.id, actor.id, G.mins + 337) < 0.25;
    const hurt = [hurtTarget && target, hurtActor && actor].filter((n): n is Npc => !!n);
    // 소문을 들은 주인공이 다친 사람을 찾아가 치료비를 대신 낼 수 있게 다친 사람 이름을 붙인다
    const hurtNote = hurt.length ? ` …그 일로 ${hurt.map((n) => n.name).join(', ')} 쪽이 다쳐 누웠다더라.` : '';
    const brawlRumor = emitWitnessedRumor({
      x: actor.x,
      y: actor.y,
      topic: 'brawl',
      actorId: actor.id,
      targetId: target.id,
      t: `${place}에서 ${J(actor.name, '과', '와')} ${J(target.name, '이', '가')} 크게 다투다 몸싸움까지 갔대.${hurtNote}`,
    });
    actor.speech = { kind: 'event', emotion: 'angry', text: lines[0], until: G.mins + 30 };
    target.speech = { kind: 'event', emotion: 'angry', text: lines[1], until: G.mins + 30 };
    const brawl = addChronicle({ kind: 'brawl', tpl: 'brawl', roles: { actor: actor.id, target: target.id }, place, text: `${place}에서 ${J(actor.name, '과', '와')} ${target.name} 사이에 몸싸움이 났다.`, who: [actor.id, target.id], houses: [B.indexOf(actor.home), B.indexOf(target.home)], witnessed: !P.gone && awareness === 'seen' });
    brawlRumor.chronicleId = brawl.id;
    if (awareness === 'heard' && !brawl.playerWitnessed) brawl.playerNoise = d; // 소리만 들었다: 이튿날 아침 한마디가 먼저 꺼낸다
    actor.dramaState.causeId = brawl.id;
    target.dramaState.causeId = brawl.id;
    remember(actor, target, 'brawl', d, brawl.id, -14);
    remember(target, actor, 'brawl', d, brawl.id);
    const remorse = remorseStrength(actor, target, d, hurtTarget ? 14 : 0);
    if (remorse > 0) rememberDebt(actor, target.id, 'remorse', d, brawl.id, remorse, 'brawl');
    if (hurtTarget) recordBrawlInjury(target, actor, brawl.id, false);
    if (hurtActor) recordBrawlInjury(actor, target, brawl.id, revenge);
    reportDisturbance('brawl', actor.x, actor.y,
      awareness === 'seen' ? `${place}에서 ${J(actor.name, '과', '와')} ${J(target.name, '이', '가')} 몸싸움을 벌인다` : heard, BRAWL_MINS); // 싸우는 동안 알림을 눌러 보러 갈 수 있다
    leaveAftermath(target.x, target.y, 'crate', 1); // 엎어진 짐과 부서진 상자가 하루 남는다
    feudSpreads(actor, target, d, 5, brawl.id);
    resolveBystanders(actor, target, place, d, true);
    return 'brawl';
  }

  addDramaTrauma(target, 4, d);
  recordMutualAction(actor, target, {
    aText: `${place}에서 마주친 ${target.name}에게 묵은 감정을 터뜨려 말다툼을 벌였다.`,
    bText: `${place}에서 ${J(actor.name, '이', '가')} 시비를 걸어 한바탕 설전을 치렀다.`,
    tag: 'quarrel',
    deltaA: -6,
    deltaB: -8,
  });
  actor.speech = { kind: 'event', emotion: 'angry', text: lines[0], until: G.mins + 30 };
  target.speech = { kind: 'event', emotion: 'angry', text: lines[1], until: G.mins + 30 };
  emitWitnessedRumor({
    x: actor.x,
    y: actor.y,
    topic: 'quarrel',
    actorId: actor.id,
    targetId: target.id,
    t: `${place}에서 ${actor.name}하고 ${J(target.name, '이', '가')} 얼굴을 붉히며 싸웠다더라.`,
  });
  resolveBystanders(actor, target, place, d, false);
  return 'quarrel';
}

/** 비밀을 들은 청자가 6성향에 따라 밀고·은폐·소문 유포를 자율 결정 */
export function reactToLeakedSecret(
  listener: Npc,
  secret: VillageSecret,
  speaker: Npc,
  d = dayOf(),
): 'reported' | 'covered' | 'gossiped' {
  const house = B[secret.houseIdx];
  const hn = secretHouseLabel(house);
  const relSpeaker = getNpcRelScore(listener, speaker.id);
  const sameHouse = listener.home === house;

  // 1) 원칙파(연방신뢰 >= 65 & 비가족): 경비대장에게 자율 고발
  if (!sameHouse && listener.tr.연방신뢰 >= 65 && listener.tr.의리 < 70) {
    addSecretClue(secret, 'witness');
    addNpcLog(listener, `${speaker.name}에게 들은 ${hn}의 비밀을 경비 초소에 고발했다`);
    for (const m of family(house)) {
      if (m.life && listener.life) {
        recordMutualAction(listener, m, {
          aText: `법대로 ${hn}의 은닉 사실을 경비 초소에 알렸다.`,
          bText: `${J(listener.name, '이', '가')} 우리 집 사정을 경비 초소에 밀고해 원수가 됐다.`,
          tag: 'betrayal',
          deltaA: -15,
          deltaB: -40,
        });
        addLifeTie(m.life, { targetId: listener.id, name: listener.name, kind: '원수', note: '비밀 밀고' });
      }
    }
    reportSecretToCaptain(secret);
    return 'reported';
  }

  // 2) 의리파(의리 >= 60 or 친밀 >= 40): 입을 다물고 속내를 지켜줌
  if (sameHouse || listener.tr.의리 >= 60 || relSpeaker >= 40) {
    if (listener.life && speaker.life) {
      const rs = ensureNpcRel(speaker, listener.id, listener.name);
      const rl = ensureNpcRel(listener, speaker.id, speaker.name);
      if (rs) rs.score = Math.min(100, rs.score + 8);
      if (rl) rl.score = Math.min(100, rl.score + 6);
    }
    addNpcLog(listener, `${speaker.name}에게 들은 ${hn}의 비밀을 가슴에 묻어 두었다`);
    return 'covered';
  }

  // 3) 야망/입싼 성향: 국지 소문으로 흘려 전파 시작
  addSecretClue(secret, 'inn');
  const line =
    secret.kind === 'twistedKin'
      ? `${hn} 쪽에서 뒤틀린 식구를 숨기고 있다는 말이 ${listener.name} 입에서 흘러나왔대.`
      : secret.kind === 'theftRing'
        ? `${hn}의 ${J(secret.culpritName, '이', '가')} 밤마다 남의 곳간을 뒤진다는 소문이 돌기 시작했어.`
        : `${hn}에서 세관을 피해 밀수품을 쟁여 둔다는 이야기가 퍼지고 있대.`;
  const leaked = emitWitnessedRumor({
    x: listener.x,
    y: listener.y,
    topic: secret.kind === 'twistedKin' ? 'twistedKin' : secret.kind === 'theftRing' ? 'theft' : 'smuggle',
    actorId: secret.culpritId,
    houseIdx: secret.houseIdx,
    secretId: secret.id,
    seedIds: speaker.home === house || speaker.id === secret.culpritId ? [listener.id] : [speaker.id, listener.id],
    t: line,
  });
  // actorId는 출처 추적에 두고, 비밀을 간직한 집은 첫 목격자에서 뺀다.
  const keepers = new Set([secret.culpritId, ...G.npcs.filter((n) => n.home === house).map((n) => n.id)]);
  leaked.heardBy = leaked.heardBy.filter((id) => !keepers.has(id));
  if (lot01(listener.id, secret.id, d) < 0.35) {
    rumor(line);
  }
  addNpcLog(listener, `${hn}의 수상한 소문을 이웃에게 슬쩍 흘렸다`);
  return 'gossiped';
}

/** '털어놓음' 대처형 혹은 술 취한 주민이 아는 비밀을 가까운 신뢰 상대에게 1:1 누설 */
export function leakSecretToNpc(
  speaker: Npc,
  listener: Npc,
  secret: VillageSecret,
  place: string,
  d = dayOf(),
): boolean {
  if (!speaker.life || !listener.life || speaker === listener) return false;
  if (listener.job === '현자') return false;
  speaker.dramaState = { kind: 'leaked', otherId: listener.id, until: G.mins + 20 };
  startChat(speaker, listener);
  addNpcLog(speaker, `${place}에서 참지 못하고 ${listener.name}에게 ${secretHouseLabel(B[secret.houseIdx])} 이야기를 털어놓았다`);
  reactToLeakedSecret(listener, secret, speaker, d);
  return true;
}

/** 매 20분(06:00~22:00) 주민 간 시비/난투 및 비밀 누설 창발 루프 실행 */
export function stepSocialDrama(t: number) {
  if (t % 20 !== 0 || t < 6 * 60 || t > 22 * 60) return;
  ensureLifeRecords();
  const d = dayOf();
  const pool = [...G.npcs].filter((n) => canSocializeNow(n) && !brawlFoe(n)).sort((a, b) => a.id - b.id); // 싸우는 두 사람에게 지나가던 만남은 끼어들지 않는다 (앙갚음하러 온 사람은 끼어든다)
  if (pool.length < 2) return;

  tipOffDistortedRumors(d);
  const busy = new Set<number>();
  for (const n of pool) if (n.confront) busy.add(n.id); // 따지러 가는 사람은 다른 일에 끼지 않는다
  const secrets = activeSecrets();

  for (let i = 0; i < pool.length; i++) {
    const a = pool[i];
    if (busy.has(a.id)) continue;
    const partner = pool.find((b, j) => j > i && !busy.has(b.id) && cheb(a, b) <= 2);
    if (!partner) continue;

    const place = placeLabelNear(a.x, a.y);

    // 1) '털어놓음' 성향이 자기 집 또는 아는 비밀을 친밀한 친구에게 1:1 누설
    if (secrets.length && copingOf(a) === '털어놓음' && getNpcRelScore(a, partner.id) >= 25) {
      const ownOrKnown = secrets.find((s) => B[s.houseIdx] === a.home) ?? secrets[0];
      if (ownOrKnown && lot01(a.id, partner.id, G.mins + 53) < 0.22) {
        busy.add(a.id);
        busy.add(partner.id);
        leakSecretToNpc(a, partner, ownOrKnown, place, d);
        continue;
      }
    }

    // 2) 연인이 다른 집 사람과 다정하면 질투 (2단계)
    if (maybeJealousy(a, partner, d) || maybeJealousy(partner, a, d)) {
      busy.add(a.id);
      busy.add(partner.id);
      continue;
    }

    // 3) 원수·분노·악성 소문에 따른 시비·편들기
    const res = maybeConflictInEncounter(a, partner, place, d);
    // 4) 시비가 나지 않았어도 원한이 깊거나 겁이 나면 길을 비켜 간다 (6단계 2b)
    if (res || maybeAvoid(a, partner, d)) {
      busy.add(a.id);
      busy.add(partner.id);
    }
  }
  // 주인공에게 원한이나 겁이 있는 사람은 주인공이 다가와도 비켜 간다 (village/playerGrudge.ts가 남긴 기억)
  if (!P.gone && !pMonster()) {
    for (const n of pool) if (!busy.has(n.id) && cheb(n, P) <= 2 && bidA[I(n.x, n.y)] === bidA[I(P.x, P.y)]) avoidPlayer(n, d);
  }
}

// ───────── 6단계 2b: 원한 있는 두 사람이 길에서 비켜 감 ─────────
// 시비로 번지지 않은 만남에서, 상대를 향한 기억 합이 앙갚음 문턱 이하이거나 겁이 앙갚음을 막는 만큼 있으면
// 한 칸 비켜서서 등을 돌린다. 30분 동안 "비켜 감" 표시가 뜨고, 그동안 둘은 잡담을 하지 않는다(lifeStories.ts stepNpcSocial).
// 기억(원한·겁)만 읽는다. 판단과 비켜설 칸 고르기에 난수를 쓰지 않는다.

const AVOID_MINS = 30;

/** n이 상대(주민 또는 주인공 PLAYER_ID)를 피하고 싶은가: 원한 합이 앙갚음 문턱 이하이거나 겁이 앙갚음을 막는 만큼 있다 */
export function wantsToAvoid(n: Npc, otherId: number, d = dayOf()): boolean {
  if (!n.thoughts?.length) return false;
  const f = thoughtsAbout(n.thoughts, otherId, d);
  return f.fear >= REVENGE_FEAR || f.sum <= REVENGE_THRESHOLD;
}

/** 피할 상대에게서 가장 멀어지는 옆 칸으로 한 걸음 비켜서고 등을 돌린다. 같은 방 안, 다른 사람이 없는 칸만. 칸이 없으면 등만 돌린다 */
function stepAside(n: Npc, from: { x: number; y: number }) {
  const room = bidA[I(n.x, n.y)];
  let best: [number, number] | undefined;
  let bestDist = cheb(n, from);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = n.x + dx;
    const y = n.y + dy;
    if (x < 0 || x >= W || !pass(x, y) || bidA[I(x, y)] !== room) continue;
    if (G.npcs.some((m) => m.x === x && m.y === y) || (P.x === x && P.y === y)) continue;
    const dist = cheb({ x, y }, from);
    if (dist > bestDist) {
      best = [x, y];
      bestDist = dist;
    }
  }
  if (best) [n.x, n.y] = best;
  n.path = [];
  n.facing = [Math.sign(n.x - from.x), Math.sign(n.y - from.y)];
}

function startAvoid(n: Npc, otherId: number, from: { x: number; y: number }, d: number) {
  const grudge = thoughtsAbout(n.thoughts ?? [], otherId, d).grudge;
  stepAside(n, from);
  n.dramaState = { kind: 'avoid', otherId, until: G.mins + AVOID_MINS, causeId: grudge?.causeId };
}

/** 두 주민이 마주쳤을 때. 비켜 갔으면 true */
function maybeAvoid(a: Npc, b: Npc, d: number): boolean {
  if (!a.life || !b.life || a.home === b.home) return false;
  if ([a, b].some((x) => x.dramaState && x.dramaState.until > G.mins)) return false; // 방금 다른 일을 겪는 중이면 그 일이 먼저 보인다
  const aWants = wantsToAvoid(a, b.id, d);
  const bWants = wantsToAvoid(b, a.id, d);
  if (!aWants && !bWants) return false;
  // 둘 다 피하고 싶으면 둘 다 비켜선다. 한쪽만이면 그 사람만
  if (aWants) startAvoid(a, b.id, b, d);
  if (bWants) startAvoid(b, a.id, a, d);
  if (playerSees(a)) {
    const [mover, other] = aWants ? [a, b] : [b, a];
    log(fill('{a:이/가} {b:을/를} 보더니 길을 비켜 간다.', { a: who(mover), b: who(other) }));
  }
  return true;
}

/** 주인공에게 원한이나 겁이 있는 사람이 곁에 온 주인공을 피한다 */
function avoidPlayer(n: Npc, d: number) {
  if (!n.life || n.home === P.home || avoidingNow(n, PLAYER_ID) || (n.dramaState && n.dramaState.until > G.mins)) return;
  if (!wantsToAvoid(n, PLAYER_ID, d)) return;
  startAvoid(n, PLAYER_ID, P, d);
  log(fill('{a:이/가} 나를 보더니 슬쩍 길을 비켜 간다.', { a: who(n) }));
}

// ───────── 2단계 창발: 집안 편가르기 · 왜곡 소문 역추적 · 질투와 삼각관계 ─────────
// 1단계와 같은 결정성 원칙: 판정은 hash01만 쓴다. 따지러 가는 걸음은 bfs로 정해진다.

const CONFRONT_MINS = 6 * 60; // 따지러 가는 일을 붙들고 있는 시간
const JEALOUS_MINS = 2 * 60;
const MAX_HOPS = 2; // 엉뚱한 사람을 찾아갔을 때 소문을 몇 번 더 거슬러 올라가나

const npcById = (id: number | undefined) => (id === undefined ? undefined : G.npcs.find((n) => n.id === id));

/** 주인공이 곁(같은 공간, 10칸 안)에서 보고 있는가 */
const playerSees = (n: Npc) => !P.gone && cheb(P, n) <= 10 && bidA[I(P.x, P.y)] === bidA[I(n.x, n.y)];

/** 관계를 바꾼다. 이번에 처음 원수가 되었으면 true */
function shiftRel(owner: Npc, other: Npc, delta: number, memory: string): boolean {
  const rel = ensureNpcRel(owner, other.id, other.name);
  if (!rel) return false;
  rel.score = Math.max(-50, Math.min(100, rel.score + delta));
  if (!rel.memories.includes(memory)) rel.memories.push(memory);
  if (rel.memories.length > 6) rel.memories.shift();
  if (rel.score <= -30 && owner.life && !owner.life.ties.some((t) => t.targetId === other.id && t.kind === '원수')) {
    addLifeTie(owner.life, { targetId: other.id, name: other.name, kind: '원수', note: '집안 다툼' });
    return true;
  }
  return false;
}

/** 몸싸움이 나면 두 집 식구들이 제 식구 편을 들며 상대 쪽을 미워하게 된다 (집안 반목의 씨앗) */
function feudSpreads(actor: Npc, target: Npc, d: number, amount: number, brawlId: number) {
  if (actor.home === target.home) return;
  let sworn = false;
  for (const m of family(target.home)) {
    if (m === target || !m.life) continue;
    remember(m, actor, 'kinBrawl', d, brawlId);
    if (shiftRel(m, actor, -amount, `${J(actor.name, '이', '가')} 우리 ${target.name}에게 손을 댔다.`)) sworn = true;
  }
  for (const m of family(actor.home)) {
    if (m === actor || !m.life) continue;
    // 제 식구가 먼저 시비를 걸었어도 식구는 대개 제 식구 편이다. 다만 원칙파는 덜 미워한다
    const k = m.tr.연방신뢰 >= 65 ? 0.4 : 1;
    remember(m, target, 'kinBrawl', d, brawlId, -16 * k);
    if (shiftRel(m, target, -Math.round(amount * 0.6 * k), `${target.name} 쪽과 우리 ${actor.name} 사이에 몸싸움이 있었다.`)) sworn = true;
  }
  const hn = (n: Npc) => n.home?.householdLabel ?? n.home?.name ?? '어느 집';
  if (sworn) {
    addChronicle({ kind: 'feud', tpl: 'feud', roles: { actor: actor.id, target: target.id }, vars: { actorHouse: hn(actor), targetHouse: hn(target) }, text: `${J(hn(actor), '과', '와')} ${J(hn(target), '이', '가')} 원수 집안이 되었다.`, who: [actor.id, target.id], houses: [B.indexOf(actor.home), B.indexOf(target.home)], causeId: brawlId });
  }
  if ((actor.home === P.home || target.home === P.home || awareOf(actor.x, actor.y, 'sight') || awareOf(target.x, target.y, 'sight')) &&
      lot01(actor.id, target.id, d + 503) < 0.5) {
    log(`이 일로 ${actor.home?.householdLabel ?? actor.home?.name ?? '두 집'}과 ${target.home?.householdLabel ?? target.home?.name ?? '상대 집'} 사이가 서먹해질 것이다.`);
  }
}

/**
 * 흉흉하게 부풀려진 소문(distortion 2)을 들은 사람 가운데 당사자와 가까운 이가 당사자에게 귀띔한다.
 * 당사자는 누구에게서 나온 말인지 짚어 보고(틀릴 수도 있다), 성향에 따라 참거나 따지러 간다.
 */
export function tipOffDistortedRumors(d = dayOf()) {
  for (const r of G.rumorFeed) {
    if (r.traced || r.distortion !== 2 || r.distortedBy === undefined || r.actorId === undefined || d - r.day > 3) continue;
    const victim = npcById(r.actorId);
    if (!victim?.life || victim.confront || !canSocializeNow(victim)) continue;
    const tipster = r.heardBy
      .map(npcById)
      .find((t): t is Npc => !!t && t !== victim && t.id !== r.distortedBy && canSocializeNow(t) && (t.home === victim.home || getNpcRelScore(t, victim.id) >= 25));
    if (!tipster) continue;
    r.traced = true;
    const source = r.toldBy?.[tipster.id];
    // 귀띔한 사람이 들은 곳이 곧 부풀린 사람이면 바로 짚는다. 아니면 반쯤은 바로 앞 사람을 출처로 오해한다
    const correct = source === r.distortedBy || lot01(victim.id, r.id, d + 41) < 0.5;
    const blamed = npcById(correct ? r.distortedBy : (source ?? r.distortedBy));
    if (!blamed || blamed === victim) continue;
    addNpcLog(victim, `${tipster.name}에게서 '${r.t}'라는 소문을 전해 듣고 ${blamed.name}을 출처로 짚었다`);
    addLifeEvent(victim, `${J(tipster.name, '이', '가')} 귀띔해 준 흉흉한 소문의 출처로 ${blamed.name}을 짚었다.`, 'rumor', d);
    if (playerSees(victim)) log(`${who(victim)}의 얼굴이 굳는다. ${J(who(tipster), '이', '가')} 무언가 귀띔해 준 모양이다.`);
    // 자기를 지키는 데 급급하고 욕심 없는 사람은 속으로 삼킨다
    if (victim.tr.자기보호 >= 70 && victim.tr.야망 < 50 && copingOf(victim) !== '분노') {
      addDramaTrauma(victim, 5, d);
      shiftRel(victim, blamed, -10, `${J(blamed.name, '이', '가')} 내 이야기를 부풀려 퍼뜨렸다. 따지지는 못했다.`);
      continue;
    }
    victim.confront = { targetId: blamed.id, why: 'rumor', rumorId: r.id, hops: 0, until: G.mins + CONFRONT_MINS };
    victim.dramaState = { kind: 'confront', otherId: blamed.id, until: G.mins + 30 };
    victim.speech = { kind: 'event', text: `${blamed.name}… 그 입을 그냥 둘 수 없지.`, until: G.mins + 30 };
  }
}

/**
 * 상대가 누구네 집 안에 있으면 쳐들어가지 않고 기다린다 (바깥·여관·같은 건물이면 간다).
 * 상대가 성 밖 야외에 있어도 기다린다. 따지려고 성문 밖까지 쫓아 나가지 않는다 (이미 성 밖에 있는 사람은 그대로 간다)
 */
function reachable(n: Npc, target: { x: number; y: number }): boolean {
  const outsideWalls = (u: { x: number; y: number }) => u.y < OUTDOOR_H && bidA[I(u.x, u.y)] < 0 && !insideTownWalls(u.x, u.y);
  if (outsideWalls(target) && !outsideWalls(n)) return false;
  const tb = bidA[I(target.x, target.y)];
  return tb < 0 || tb === bidA[I(n.x, n.y)] || B[tb] === innH;
}

export const APOLOGY_THRESHOLD = 25;
export const REFUSE_APOLOGY = -60;
const FIGHT_APOLOGY_STRENGTH = 56;

function apologyImpulse(n: Npc, target: Npc, day: number): boolean {
  if (!target.life || privateParticipant(n.id) || privateParticipant(target.id)) return false;
  const feelings = thoughtsAbout(n.thoughts ?? [], target.id, day);
  // 사과는 내가 잘못한 일(뉘우침)이 있을 때만 한다. 받은 도움만 있는 빚은 다른 갈림길이 읽는다
  return feelings.remorse > 0 && feelings.owe >= APOLOGY_THRESHOLD && feelings.owe > -feelings.sum &&
    thoughtsAbout(target.thoughts ?? [], n.id, day).sum < 0;
}

function resolveFightApology(a: Npc, b: Npc, d: number, causeId?: number | null) {
  const before = thoughtsAbout(b.thoughts ?? [], a.id, d).sum;
  const accepted = before >= REFUSE_APOLOGY;
  const witnessed = !P.gone && (awareOf(a.x, a.y, 'sight') === 'seen' || awareOf(b.x, b.y, 'sight') === 'seen');
  const event = addChronicle({
    kind: accepted ? 'apology' : 'apologyRejected',
    tpl: accepted ? 'fightApology' : 'fightApologyRejected',
    roles: { actor: a.id, target: b.id },
    text: accepted ? `${a.name} 쪽의 사과를 ${b.name} 쪽에서 받아들였다.` : `${a.name} 쪽이 내민 사과를 ${b.name} 쪽에서 물리쳤다.`,
    who: [a.id, b.id], houses: [B.indexOf(a.home), B.indexOf(b.home)], causeId: causeId ?? null, witnessed,
  });
  a.thoughts = (a.thoughts ?? []).filter((t) => t.kind !== 'remorse' || t.targetId !== b.id); // 받은 도움의 기억은 남는다
  a.speech = { kind: 'event', text: '미안하게 됐네.', until: G.mins + 30 };
  b.speech = { kind: 'event', text: accepted ? '알겠네. 이만 털지.' : '말 몇 마디로 될 일이 아니야.', until: G.mins + 30 };
  a.dramaState = { kind: accepted ? 'apology' : 'quarrel', otherId: b.id, until: G.mins + 30, causeId: event.id };
  b.dramaState = { kind: accepted ? 'reconcile' : 'quarrel', otherId: a.id, until: G.mins + 30, causeId: event.id };
  if (accepted) {
    remember(b, a, 'apology', d, event.id, FIGHT_APOLOGY_STRENGTH);
    rememberAcceptedGesture(a, b, d, event.id, 'apology');
    if (b.confront?.why === 'revenge' && b.confront.targetId === a.id && before <= REVENGE_THRESHOLD &&
        thoughtsAbout(b.thoughts ?? [], a.id, d).sum > REVENGE_THRESHOLD) {
      b.confront = undefined;
      if (b.key === 'confront') {
        b.key = null;
        b.path = [];
      }
      revengeObserver.record?.({ kind: 'repair', actorId: b.id, targetId: a.id, causeId: event.id, repair: 'apology' });
    }
  } else {
    remember(a, b, 'apologyRejected', d, event.id);
  }
  if (witnessed) log(event.text);
  revengeObserver.record?.({ kind: 'fightApology', accepted, causeId: event.id });
}

/** 정시에 가장 큰 빚을 하나 고르고, 상대의 현재 원한과 집 형편을 본다. */
export function stepSettleDebts(d = dayOf()): number {
  let started = 0;
  for (const n of G.npcs) {
    if (n.confront || !n.thoughts?.length || !canSocializeNow(n) || isInjured(n, G.mins) || privateParticipant(n.id)) continue;
    const ids = new Set(n.thoughts.filter(isDebtThought).map((t) => t.targetId));
    const choice = [...ids].flatMap((id) => {
      const target = npcById(id);
      if (id !== PLAYER_ID && (!target || target === n || privateParticipant(id))) return [];
      const feelings = thoughtsAbout(n.thoughts!, id, d);
      return feelings.strongestDebt && feelings.owe >= APOLOGY_THRESHOLD && feelings.owe > -feelings.sum
        ? [{ id, target, owe: feelings.owe, causeId: feelings.strongestDebt.causeId }] : [];
    }).sort((a, b) => b.owe - a.owe || a.id - b.id)[0];
    if (!choice) continue;
    if (choice.target && apologyImpulse(n, choice.target, d)) {
      n.confront = { targetId: choice.id, why: 'apologize', causeId: choice.causeId,
        hops: 0, until: (d + 1) * 1440 + 21 * 60 };
    } else if (!planRepayment(n, choice.id, d)) continue;
    started++;
  }
  return started;
}

/** 따지러 가는 한 걸음. 이번 턴을 이 일에 썼으면 true (units/npcAI.ts 평소 일과 앞) */
export function stepConfront(n: Npc, stepTo: (npc: Npc, cell: number) => void): boolean {
  const c = n.confront;
  if (!c) return false;
  const target = npcById(c.targetId);
  const repay = c.why === 'repay';
  const toPlayer = c.targetId === PLAYER_ID && (repay || c.why === 'revenge' || c.why === 'due');
  const h = hourOf();
  if ((!target && !toPlayer) || G.mins > c.until || (c.why === 'due' && (n.want?.kind !== 'due' || n.want.who !== c.targetId)) || (repay && !canContinueRepayment(n, c.targetId)) ||
      (c.why === 'apologize' && (!target || !apologyImpulse(n, target, dayOf())))) {
    n.confront = undefined;
    if ((repay || c.why === 'apologize') && n.key === 'confront') {
      n.key = null;
      n.path = [];
    }
    return false;
  }
  const injured = isInjured(n, G.mins);
  if (injured || !canSocializeNow(n) || h < 6 || h >= 22) {
    if (!injured && !repay && c.why !== 'revenge' && c.why !== 'apologize' && c.why !== 'due') n.confront = undefined;
    else if (n.key === 'confront') {
      n.key = null;
      n.path = [];
    }
    return false;
  }
  if (toPlayer) return repay ? stepPlayerRepayment(n, stepTo) : stepPlayerRevenge(n, c, stepTo);
  if (!target || !canSocializeNow(target) || !reachable(n, target)) return false; // 상대가 자거나 집 안이면 하던 일을 하며 기다린다
  if (cheb(n, target) <= 1 && bidA[I(n.x, n.y)] === bidA[I(target.x, target.y)]) {
    n.confront = undefined;
    n.path = [];
    if (repay) {
      deliverRepayment(n, target.id, c.causeId);
      n.key = null;
    } else resolveConfront(n, target, c);
    return true;
  }
  n.key = 'confront';
  n.label = repay ? '보답하러 가는 길' : c.why === 'due' ? `${target.name}에게 값을 받으러 간다` : c.why === 'apologize' ? '사과하러 가는 길' : c.why === 'jealous' ? `${target.name}에게 다가간다` : c.why === 'revenge' ? `${target.name}을 찾아간다` : `${target.name}에게 따지러 간다`;
  if (!n.path.length || G.tick % 4 === 0) {
    const pth = bfs(n.x, n.y, target.x, target.y) ?? [];
    pth.pop(); // 상대 바로 앞에서 멈춘다
    n.path = pth;
  }
  if (!n.path.length) return false;
  stepTo(n, n.path.shift()!);
  return true;
}

/** 찾아간 상대와 마주쳤을 때 */
function resolveConfront(a: Npc, b: Npc, c: Confront) {
  const d = dayOf();
  const place = placeLabelNear(a.x, a.y);
  a.dramaState = { kind: 'confront', otherId: b.id, until: G.mins + 30 };
  b.dramaState = { kind: 'confront', otherId: a.id, until: G.mins + 30 };
  startChat(a, b, 30);
  if (c.why === 'jealous') {
    resolveJealousy(a, b, place, d);
    return;
  }
  if (c.why === 'due') {
    resolveDue(a, b);
    return;
  }
  if (c.why === 'revenge') {
    resolveRevenge(a, b, place, d, c);
    return;
  }
  if (c.why === 'apologize') {
    resolveFightApology(a, b, d, c.causeId);
    return;
  }
  const r = G.rumorFeed.find((x) => x.id === c.rumorId);
  const guilty = !r || r.distortedBy === b.id;
  if (guilty) {
    if (r) rememberTracedSlander(r, b);
    // 부풀린 장본인: 의리·인정이 있거나 상대가 무서우면 사과한다
    const soft = (b.tr.의리 >= 55 ? 0.3 : 0) + (b.tr.인정 >= 60 ? 0.3 : 0) + (copingOf(a) === '분노' && b.tr.자기보호 >= 65 ? 0.3 : 0);
    if (lot01(b.id, a.id, G.mins + 307) < soft) {
      b.dramaState = { kind: 'apology', otherId: a.id, until: G.mins + 20 };
      a.speech = { kind: 'event', text: '네가 내 이야기를 부풀렸다며.', until: G.mins + 30 };
      b.speech = { kind: 'event', text: '…말을 잘못 옮겼어. 미안하다.', until: G.mins + 30 };
      recordMutualAction(a, b, {
        aText: `${place}에서 ${b.name}에게 따졌고, ${J(b.name, '이', '가')} 소문을 부풀린 걸 사과했다.`,
        bText: `${place}에서 ${a.name}에게 내가 부풀린 소문을 사과했다.`,
        tag: 'apology',
        deltaA: 3,
        deltaB: 2,
      });
      if (r) {
        // 사과가 퍼지면 헛소문이 바로잡힌다: 이후 건네지는 소문은 바로잡힌 말이다
        r.distortion = 0;
        r.t = `${a.name} 이야기는 ${J(b.name, '이', '가')} 부풀린 헛소문이었대. 사과까지 했다더라.`;
        delete r.chronicleId;
      }
      const apology = addChronicle({ kind: 'apology', tpl: 'rumorApology', roles: { actor: b.id, target: a.id }, text: `${J(b.name, '이', '가')} 부풀린 소문을 ${a.name}에게 사과했다.`, who: [a.id, b.id], witnessed: playerSees(a) });
      a.dramaState.causeId = apology.id;
      b.dramaState.causeId = apology.id;
      remember(a, b, 'apology', d, apology.id);
      b.thoughts = b.thoughts?.filter((thought) => thought.kind !== 'remorse' || thought.targetId !== a.id);
      rememberAcceptedGesture(b, a, d, apology.id, 'apology');
      if (playerSees(a)) log(`${place}에서 ${J(who(b), '이', '가')} ${who(a)}에게 고개를 숙인다. 부풀린 소문을 사과하는 모양이다.`);
      return;
    }
    const brawl = (copingOf(a) === '분노' || a.tr.자기보호 < 40) && lot01(a.id, b.id, G.mins + 311) < 0.5;
    if (playerSees(a)) log(`${place}에서 ${J(who(a), '이', '가')} ${who(b)}에게 따져 묻는다. "네가 퍼뜨렸지?"`);
    playConflict(a, b, place, d, brawl ? 'brawl' : 'quarrel', ['네가 퍼뜨린 말, 다 들었어.', '증거 있어? 다들 하는 말이야.']);
    return;
  }
  // 엉뚱한 사람: 들은 대로 옮겼을 뿐이다. 억울해하고, 누구에게서 들었는지 말해 줄 수도 있다
  b.speech = { kind: 'event', text: '난 들은 대로 옮겼을 뿐이야.', until: G.mins + 30 };
  shiftRel(b, a, -8, `${J(a.name, '이', '가')} 나를 헛소문 퍼뜨린 사람으로 몰았다.`);
  const src = npcById(r?.toldBy?.[b.id]);
  const covers = src && b.tr.의리 >= 70 && getNpcRelScore(b, src.id) >= 40; // 의리 깊은 친구는 출처를 감싼다
  if (src && src !== a && !covers && c.hops < MAX_HOPS) {
    a.speech = { kind: 'event', text: `그럼 누구한테 들었는데?`, until: G.mins + 30 };
    b.speech = { kind: 'event', text: `…${src.name}한테서.`, until: G.mins + 40 };
    a.confront = { ...c, targetId: src.id, hops: c.hops + 1, until: Math.max(c.until, G.mins + 120) };
    addNpcLog(a, `${b.name}에게 따졌으나 ${src.name}에게서 들었다는 말을 듣고 다시 찾아 나섰다`);
    if (playerSees(a)) log(`${J(who(a), '이', '가')} ${who(b)}에게서 소문의 출처를 캐묻고는 다시 걸음을 옮긴다.`);
    return;
  }
  a.speech = { kind: 'event', text: covers ? '끝까지 감싸겠다 이거지.' : '…헛걸음했네.', until: G.mins + 30 };
  shiftRel(a, b, covers ? -6 : -2, covers ? `${J(b.name, '이', '가')} 소문 출처를 끝내 감쌌다.` : `${b.name}에게 소문을 따졌지만 헛걸음이었다.`);
  addNpcLog(a, `${b.name}에게 소문의 출처를 따졌지만 더 알아내지 못했다`);
}

/** 연인(호감·연인)이 다른 집 사람과 가까이 웃고 떠드는 걸 본 사람이 질투해 다가간다. 다가갔으면 true */
export function maybeJealousy(x: Npc, y: Npc, d: number): boolean {
  const rom = x.life?.romance;
  if (!rom || rom.partnerId === undefined || (rom.stage !== '호감' && rom.stage !== '연인')) return false;
  const lover = npcById(rom.partnerId);
  if (!lover?.life || lover === y || lover.confront || lover.life.romance.partnerId !== x.id) return false;
  if (y.home === x.home || y.home === lover.home || getNpcRelScore(x, y.id) < 30) return false;
  if (cheb(lover, x) > 6 || bidA[I(lover.x, lover.y)] !== bidA[I(x.x, x.y)] || !canSocializeNow(lover)) return false;
  if (lover.lastConflictDay === d) return false;
  const p = 0.08 + (lover.tr.자기보호 < 50 ? 0.06 : 0) + (lover.tr.야망 >= 60 ? 0.06 : 0) + (copingOf(lover) === '분노' ? 0.1 : 0) + (rom.stage === '연인' ? 0.04 : 0);
  if (lot01(lover.id, y.id, G.mins + 401) >= p) return false;
  lover.confront = { targetId: y.id, why: 'jealous', hops: 0, until: G.mins + JEALOUS_MINS };
  lover.dramaState = { kind: 'jealous', otherId: y.id, until: G.mins + 30 };
  lover.speech = { kind: 'event', text: `…${x.name}, 저 사람은 누구야.`, until: G.mins + 30 };
  addNpcLog(lover, `${J(x.name, '이', '가')} ${J(y.name, '과', '와')} 다정하게 이야기하는 걸 보고 속이 뒤집혔다`);
  if (playerSees(lover)) log(`${J(who(lover), '이', '가')} ${who(x)} 곁의 ${who(y)}를 노려본다.`);
  return true;
}

/** 질투한 사람이 경쟁자와 마주쳤을 때: 시비 → 연인이 누구 편을 드는가 (삼각관계) */
function resolveJealousy(jealous: Npc, rival: Npc, place: string, d: number) {
  const x = npcById(jealous.life?.romance.partnerId);
  const brawl = copingOf(jealous) === '분노' && lot01(jealous.id, rival.id, G.mins + 409) < 0.5;
  playConflict(jealous, rival, place, d, brawl ? 'brawl' : 'quarrel', [
    x ? `${x.name} 곁에서 얼쩡대지 마.` : '내 사람 곁에서 얼쩡대지 마.',
    '무슨 소리야, 이야기 좀 했을 뿐인데.',
  ]);
  if (!x?.life || !jealous.life || x.life.romance.partnerId !== jealous.id) return;
  const forLover = getNpcRelScore(x, jealous.id) + x.life.romance.score * 0.5;
  const forRival = getNpcRelScore(x, rival.id);
  if (forRival > forLover + 10) {
    // 연인이 경쟁자 편을 든다: 헤어진다. 경쟁자도 마음이 있으면 새 호감이 시작된다
    x.life.romance.stage = '결별';
    jealous.life.romance.stage = '결별';
    addLifeEvent(x, `${J(jealous.name, '이', '가')} ${rival.name}에게 시비를 거는 걸 보고 마음이 식어 헤어졌다.`, 'romance', d);
    addLifeEvent(jealous, `${rival.name} 일로 다투다 ${J(x.name, '과', '와')} 헤어졌다.`, 'romance', d);
    addChronicle({ kind: 'breakup', tpl: 'breakup', roles: { actor: jealous.id, target: rival.id, partner: x.id }, text: `${J(jealous.name, '이', '가')} ${rival.name}에게 시비를 건 일로 ${J(x.name, '과', '와')} 헤어졌다.`, who: [jealous.id, x.id, rival.id] });
    shiftRel(jealous, rival, -12, `${rival.name} 때문에 ${J(x.name, '과', '와')} 헤어졌다.`);
    addDramaTrauma(jealous, 6, d);
    if (!isPartyMember(rival) && !isPartyMember(x) && rival.life && rival.life.romance.partnerId === undefined && getNpcRelScore(rival, x.id) >= 40) {
      rival.life.romance = { partnerId: x.id, partnerName: x.name, stage: '호감', score: 30 };
      x.life.romance = { partnerId: rival.id, partnerName: rival.name, stage: '호감', score: 30 };
      addLifeEvent(rival, `${place}의 소동 뒤로 ${J(x.name, '과', '와')} 가까워졌다.`, 'romance', d);
    }
    if (playerSees(x)) log(`${J(who(x), '이', '가')} ${who(jealous)}에게서 등을 돌린다.`);
    return;
  }
  // 연인이 질투한 쪽 편을 든다: 경쟁자와는 멀어지고 둘은 오히려 단단해진다
  shiftRel(x, rival, -6, `${rival.name} 때문에 ${J(jealous.name, '과', '와')} 다툼이 났다.`);
  x.life.romance.score += 5;
  jealous.life.romance.score += 5;
  x.speech = { kind: 'event', text: `${jealous.name}, 그만해. 가자.`, until: G.mins + 30 };
}

// ───────── 4단계 창발: 앙갚음과 화해 ─────────
// 원수 인연은 그대로 굳지 않는다. 앙심을 품은 쪽은 뒤에서 험한 말을 퍼뜨리거나(→ 2단계 귀띔·역추적) 직접 찾아가고(→ 몸싸움·집안 편가르기),
// 두 사람 모두와 가까운 마음 넓은 이웃이 저녁에 둘을 불러 앉혀 원한을 풀어 주기도 한다. 판정은 hash01만 쓴다.

export const REVENGE_COOLDOWN = 3; // 한 번 앙갚음을 꾀한 사람은 사흘 동안 다시 나서지 않는다
export const REVENGE_THRESHOLD = -22;
export const REVENGE_FEAR = 20;

type RevengeObservation =
  | { kind: 'slander' | 'confront'; actorId: number; targetId: number; causeId?: number; fromKin: boolean }
  | { kind: 'repair'; actorId: number; targetId: number; causeId?: number; repair: ThoughtKind }
  | { kind: 'fightApology'; accepted: boolean; causeId: number };

/** 관찰 시뮬에서만 연결한다. 플레이 중 기록이나 소문을 더 만들지 않는다. */
export const revengeObserver: { record?: (event: RevengeObservation) => void } = {};

const SLANDERS = [
  (f: string) => `${f}네 곳간 곡식, 어디서 났는지 아무도 모른대.`,
  (f: string) => `${J(f, '이', '가')} 밤마다 경계 밖을 드나든다더라. 무슨 볼일인지는 몰라도.`,
  (f: string) => `${f}, 앞에선 웃어도 뒤에선 남의 밭 말뚝을 옮긴다던데.`,
  (f: string) => `${f}네 보온석, 값을 다 치른 게 아니라던데.`,
];

/** 원수에게 앙심을 품은 사람이 앙갚음을 꾀한다 (events.ts 10:00·15:00). 꾀했으면 그 사람 수를 돌려준다 */
export function stepRevenge(d = dayOf()): number {
  let acted = 0;
  const pool = G.npcs.filter((n) => n.life && canSocializeNow(n) && !isInjured(n, G.mins)).sort((a, b) => a.id - b.id);
  for (const n of pool) {
    if (n.confront || (n.revengeDay !== undefined && d - n.revengeDay < REVENGE_COOLDOWN)) continue;
    // 앙심은 야망이 크거나 화로 버티는 사람이 품는다. 원칙파(연방신뢰 70 이상)는 법에 맡긴다
    if (!(n.tr.야망 >= 55 || copingOf(n) === '분노') || n.tr.연방신뢰 >= 70) continue;
    const thoughts = n.thoughts ?? [];
    const candidates = [...new Set(thoughts.map((thought) => thought.targetId))].flatMap((id) => {
      const target = npcById(id);
      if (!target?.life || target === n || target.home === n.home) return [];
      const feelings = thoughtsAbout(thoughts, id, d);
      return feelings.fear < REVENGE_FEAR ? [{ target, ...feelings }] : [];
    });
    const choice = candidates.sort((a, b) => a.sum - b.sum || a.target.id - b.target.id)[0];
    const passes = (target: { id: number }) => lot01(n.id, target.id, d * 24 + hourOf() + 601) < 0.45;
    // 주인공도 같은 문턱으로 후보가 된다 (village/playerGrudge.ts가 남긴 기억). 원한이 가장 깊은 상대가 주인공이면 주인공에게 간다
    const atPlayer = canTargetPlayer(n) ? thoughtsAbout(thoughts, PLAYER_ID, d) : undefined;
    if (atPlayer && atPlayer.fear < REVENGE_FEAR && atPlayer.sum <= REVENGE_THRESHOLD && (!choice || atPlayer.sum <= choice.sum)) {
      if (!passes({ id: PLAYER_ID })) continue;
      revengeOnPlayer(n, atPlayer.grudge?.causeId, d);
      acted++;
      continue;
    }
    if (revengeObserver.record) {
      // 같은 조건과 해시에서 사과·화해만 뺐을 때, 원래 선택됐을 상대를 다시 고른다.
      const without = [...candidates].sort((a, b) => (a.sum - a.repair) - (b.sum - b.repair) || a.target.id - b.target.id)[0];
      if (without?.strongestRepair && without.sum > REVENGE_THRESHOLD && without.sum - without.repair <= REVENGE_THRESHOLD && passes(without.target)) {
        revengeObserver.record({ kind: 'repair', actorId: n.id, targetId: without.target.id, causeId: without.strongestRepair.causeId, repair: without.strongestRepair.kind });
      }
    }
    if (!choice || choice.sum > REVENGE_THRESHOLD || !passes(choice.target)) continue;
    const foe = choice.target;
    const causeId = rootOf(n, choice.grudge);
    n.revengeDay = d;
    acted++;
    const slanders = n.revengeSlanders?.[foe.id] ?? 0;
    if (slanders < 2 && (n.tr.자기보호 >= 55 || lot01(n.id, foe.id, d + 607) < 0.35)) {
      // 몸을 사리는 사람은 뒤에서 험한 말을 퍼뜨린다
      const line = SLANDERS[Math.floor(hash01(n.id, foe.id, d + 613) * SLANDERS.length)](foe.name);
      emitSlander(n, foe, line, d);
      remember(n, foe, 'revengeDone', d);
      revengeObserver.record?.({ kind: 'slander', actorId: n.id, targetId: foe.id, causeId, fromKin: choice.grudge?.kind === 'kinBrawl' });
      (n.revengeSlanders ??= {})[foe.id] = slanders + 1;
      addNpcLog(n, `원수 ${foe.name}에 대한 험한 말을 뒤에서 퍼뜨렸다`);
      n.speech = { kind: 'event', text: line, until: G.mins + 30 };
      if (playerSees(n)) log(`${J(who(n), '이', '가')} 목소리를 낮춰 ${foe.name} 이야기를 한다.`);
      continue;
    }
    if (n.revengeSlanders) delete n.revengeSlanders[foe.id];
    n.confront = { targetId: foe.id, why: 'revenge', hops: 0, until: (dayOf() + 1) * 1440 + 21 * 60, causeId: causeId ?? null };
    n.dramaState = { kind: 'confront', otherId: foe.id, until: G.mins + 30 };
    n.speech = { kind: 'event', text: `${foe.name}… 오늘은 끝을 봐야겠다.`, until: G.mins + 30 };
    addNpcLog(n, `원수 ${foe.name}을 찾아 나섰다`);
    if (playerSees(n)) log(`${J(who(n), '이', '가')} 굳은 얼굴로 ${foe.name}을 찾아 나선다.`);
  }
  return acted;
}

/** 주인공을 앙갚음 상대로 삼을 수 있나: 마을에서 사람 모습으로 살고(자유 시작·6장·본편), 중범죄 수배로 이미 쫓기는 중이 아니다. 따로 사는 부모는 먼저 찾아와 말을 걸지 않으므로 뺀다 */
function canTargetPlayer(n: Npc): boolean {
  return !P.gone && !pMonster() && (P.story === 'free' || P.story === 'ch6' || P.story === 'main') && n.home !== P.home && n.home !== parentsH && (P.wantedLevel ?? 0) < 2;
}

function rememberPlayer(n: Npc, kind: ThoughtKind, day: number, causeId?: number) {
  n.thoughts = addThought(n.thoughts ?? [], { targetId: PLAYER_ID, kind, strength: THOUGHT_VALUES[kind][0], day, expires: day + THOUGHT_VALUES[kind][1], causeId }, n);
  if (!privateParticipant(n.id)) reopenOldWound(n, { targetId: PLAYER_ID, kind, day });
}

/** 주인공에게 앙갚음: 주민끼리와 같은 규칙으로 뒤에서 험담하거나(주인공이 엿들을 수 있다) 찾아가 따진다. 주먹질까지는 가지 않는다 */
function revengeOnPlayer(n: Npc, causeId: number | undefined, d: number) {
  n.revengeDay = d;
  const slanders = n.revengeSlanders?.[PLAYER_ID] ?? 0;
  if (slanders < 2 && (n.tr.자기보호 >= 55 || lot01(n.id, PLAYER_ID, d + 607) < 0.35)) {
    const line = SLANDERS[Math.floor(hash01(n.id, PLAYER_ID, d + 613) * SLANDERS.length)](P.name);
    emitSlander(n, { id: PLAYER_ID, name: P.name, home: P.home }, line, d);
    rememberPlayer(n, 'revengeDone', d);
    (n.revengeSlanders ??= {})[PLAYER_ID] = slanders + 1;
    addNpcLog(n, `원수 ${P.name}에 대한 험한 말을 뒤에서 퍼뜨렸다`);
    n.speech = { kind: 'event', text: line, until: G.mins + 30 };
    if (playerSees(n)) log(`${J(who(n), '이', '가')} 목소리를 낮춰 ${P.name} 이야기를 한다.`);
    return;
  }
  if (n.revengeSlanders) delete n.revengeSlanders[PLAYER_ID];
  n.confront = { targetId: PLAYER_ID, why: 'revenge', hops: 0, until: (d + 1) * 1440 + 21 * 60, causeId: causeId ?? null };
  n.speech = { kind: 'event', text: `${P.name}… 오늘은 끝을 봐야겠다.`, until: G.mins + 30 };
  addNpcLog(n, `원수 ${P.name}을 찾아 나섰다`);
  if (playerSees(n)) log(`${J(who(n), '이', '가')} 굳은 얼굴로 ${P.name}을 찾아 나선다.`);
}

/** 주인공을 찾아가는 한 걸음. 주인공이 남의 집이나 제 집 안, 성 밖에 있으면 하던 일을 하며 기다린다 */
function stepPlayerRevenge(n: Npc, c: Confront, stepTo: (npc: Npc, cell: number) => void): boolean {
  if (!canTargetPlayer(n)) {
    n.confront = undefined;
    if (n.key === 'confront') {
      n.key = null;
      n.path = [];
    }
    return false;
  }
  if (!reachable(n, P) || (c.why === 'due' && (dialogOpen() || sleepRunning()))) return false;
  if (cheb(n, P) <= 1 && bidA[I(n.x, n.y)] === bidA[I(P.x, P.y)]) {
    n.confront = undefined;
    n.path = [];
    n.key = null;
    if (c.why === 'due') askPlayerDue(n);
    else resolvePlayerRevenge(n, c);
    return true;
  }
  n.key = 'confront';
  n.label = `${P.name}을 찾아간다`;
  if (!n.path.length || G.tick % 4 === 0) {
    const pth = bfs(n.x, n.y, P.x, P.y) ?? [];
    pth.pop();
    n.path = pth;
  }
  if (!n.path.length) return false;
  stepTo(n, n.path.shift()!);
  return true;
}

/** 앙갚음하러 온 사람이 주인공 앞에 섰다. 주인공 일이라 늘 본 것으로 남는다 */
function resolvePlayerRevenge(n: Npc, c: Confront) {
  const d = dayOf();
  const place = placeLabelNear(n.x, n.y);
  const revenge = addChronicle({
    kind: 'revenge',
    tpl: 'revenge',
    roles: { actor: n.id, target: PLAYER_ID },
    place,
    text: `${J(n.name, '이', '가')} 묵은 원한으로 ${place}에서 ${J(P.name, '을', '를')} 찾아갔다.`,
    who: [n.id],
    houses: [B.indexOf(n.home)],
    causeId: c.causeId ?? undefined,
    witnessed: true,
  });
  rememberPlayer(n, 'revengeDone', d, revenge.id);
  n.speech = { kind: 'event', text: '지난 일, 잊은 줄 알았냐.', until: G.mins + 30 };
  addNpcLog(n, `${place}에서 ${P.name}에게 지난 일을 따졌다`);
  log(revenge.text);
}

/** 앙갚음하러 간 사람이 원수와 마주쳤을 때 */
function resolveRevenge(a: Npc, b: Npc, place: string, d: number, c: Confront) {
  const causeId = c.causeId === undefined ? findRecentDispute(['feud', 'brawl'], a, b.id)?.id : c.causeId;
  const revenge = addChronicle({
    kind: 'revenge',
    tpl: 'revenge',
    roles: { actor: a.id, target: b.id },
    place,
    text: `${J(a.name, '이', '가')} 묵은 원한으로 ${place}에서 ${J(b.name, '을', '를')} 찾아갔다.`,
    who: [a.id, b.id],
    houses: [B.indexOf(a.home), B.indexOf(b.home)],
    causeId, witnessed: playerSees(a),
  });
  remember(a, b, 'revengeDone', d, revenge.id);
  if (revengeObserver.record) {
    const source = chronicleById(causeId ?? undefined);
    revengeObserver.record({ kind: 'confront', actorId: a.id, targetId: b.id, causeId: causeId ?? undefined,
      fromKin: source?.kind === 'brawl' && !source.who.includes(a.id) });
  }
  // 상대가 겁 많고 마음 약하면 먼저 고개를 숙인다. 그래도 원한은 조금밖에 풀리지 않는다
  if (b.tr.자기보호 >= 70 && b.tr.인정 >= 55 && lot01(b.id, a.id, d + 617) < 0.5) {
    a.dramaState = { kind: 'confront', otherId: b.id, until: G.mins + 30, causeId: revenge.id };
    b.dramaState = { kind: 'apology', otherId: a.id, until: G.mins + 30, causeId: revenge.id };
    startChat(a, b, 30);
    a.speech = { kind: 'event', text: '지난 일, 잊은 줄 알았어?', until: G.mins + 30 };
    b.speech = { kind: 'event', text: '…내가 잘못했다. 그만하자.', until: G.mins + 30 };
    shiftRel(a, b, 8, `${J(b.name, '이', '가')} 내 앞에서 고개를 숙였다.`);
    remember(a, b, 'apology', d, revenge.id);
    addDramaTrauma(b, 4, d);
    if (playerSees(a)) log(`${place}에서 ${J(who(b), '이', '가')} ${who(a)} 앞에서 고개를 숙인다.`);
    return;
  }
  const brawl = (copingOf(a) === '분노' || a.tr.자기보호 < 40) && lot01(a.id, b.id, d + 619) < 0.6;
  if (playerSees(a)) log(`${place}에서 ${J(who(a), '이', '가')} ${who(b)}의 앞을 막아선다.`);
  playConflict(a, b, place, d, brawl ? 'brawl' : 'quarrel', ['지난 일, 잊은 줄 알았냐.', '또 그 얘기야? 끝났잖아.'], true);
}

/** 원수 사이를 두 사람 모두와 가까운 이웃이 저녁에 불러 앉힌다 (events.ts 18:00). 화해시킨 쌍의 수 */
export function stepReconcile(d = dayOf()): number {
  let made = 0;
  const live = G.npcs.filter((n) => n.life && canSocializeNow(n)).sort((a, b) => a.id - b.id);
  const used = new Set<number>();
  for (const a of live) {
    if (used.has(a.id) || a.confront) continue;
    for (const tie of a.life!.ties) {
      if (tie.kind !== '원수') continue;
      const b = live.find((x) => x.id === tie.targetId);
      if (!b || used.has(b.id) || b.confront || a.lastConflictDay === d || b.lastConflictDay === d) continue; // 오늘 싸운 사이는 아직 이르다
      const available = (x: Npc) => x !== a && x !== b && !used.has(x.id) && !x.confront && x.tr.인정 >= 65;
      const familiar = live.find((x) => available(x) && getNpcRelScore(x, a.id) >= 25 && getNpcRelScore(x, b.id) >= 25);
      const fallback = !familiar && !privateParticipant(a.id) && !privateParticipant(b.id)
        ? live.find((x) => available(x) && !!x.thoughts?.length && !privateParticipant(x.id) &&
          [a, b].every((person) => {
            const { owe, sum } = thoughtsAbout(x.thoughts!, person.id, d);
            return owe >= 20 && owe + sum >= 20;
          }))
        : undefined;
      const m = familiar ?? fallback;
      if (!m) continue;
      const p = 0.3 + (a.tr.의리 >= 60 ? 0.1 : 0) + (b.tr.의리 >= 60 ? 0.1 : 0) - (copingOf(a) === '분노' || copingOf(b) === '분노' ? 0.15 : 0);
      if (lot01(a.id, b.id, d + 701) >= p) continue;
      used.add(a.id).add(b.id).add(m.id);
      reconcile(a, b, m, d);
      if (fallback) gratitudeObserver.record?.('mediation');
      made++;
      break;
    }
  }
  return made;
}

/** 관계가 -10 위로 올라왔으면 원수 인연을 지운다 */
function dropFoeTie(owner: Npc, other: Npc) {
  if (!owner.life || getNpcRelScore(owner, other.id) <= -10) return;
  owner.life.ties = owner.life.ties.filter((t) => !(t.targetId === other.id && t.kind === '원수'));
  if (owner.revengeSlanders) delete owner.revengeSlanders[other.id];
}

function reconcile(a: Npc, b: Npc, m: Npc, d: number) {
  shiftRel(a, b, 15, `${m.name}의 주선으로 ${J(b.name, '과', '와')} 마주 앉아 묵은 일을 털었다.`);
  shiftRel(b, a, 15, `${m.name}의 주선으로 ${J(a.name, '과', '와')} 마주 앉아 묵은 일을 털었다.`);
  shiftRel(a, m, 4, `${J(m.name, '이', '가')} ${J(b.name, '과', '와')}의 일을 풀어 주려 애썼다.`);
  shiftRel(b, m, 4, `${J(m.name, '이', '가')} ${J(a.name, '과', '와')}의 일을 풀어 주려 애썼다.`);
  dropFoeTie(a, b);
  dropFoeTie(b, a);
  // 양쪽 모두 원수 인연이 지워져야 원한을 푼 것이다. 한쪽만 풀리면 앙금은 남은 쪽에 남는다
  const isFoe = (x: Npc, y: Npc) => !!x.life?.ties.some((t) => t.targetId === y.id && t.kind === '원수');
  const freed = !isFoe(a, b) && !isFoe(b, a);
  for (const n of [a, b, m]) n.dramaState = { kind: 'reconcile', otherId: n === m ? a.id : n === a ? b.id : a.id, until: G.mins + 40 };
  startChat(a, b, 40);
  faceToward(m, a); // 주선한 사람은 먼저 말을 꺼낸 쪽을 본다
  m.speech = { kind: 'event', text: '한 마을 사는 사람끼리 언제까지 이럴 거야.', until: G.mins + 40 };
  a.speech = { kind: 'event', text: freed ? '…그래, 지난 일이다.' : '이번 한 번만 넘어가지.', until: G.mins + 40 };
  addLifeEvent(a, `${m.name}의 주선으로 ${J(b.name, '과', '와')} ${freed ? '원한을 풀었다' : '한 발씩 물러섰다'}.`, 'reconcile', d);
  addLifeEvent(b, `${m.name}의 주선으로 ${J(a.name, '과', '와')} ${freed ? '원한을 풀었다' : '한 발씩 물러섰다'}.`, 'reconcile', d);
  addLifeEvent(m, `${J(a.name, '과', '와')} ${b.name} 사이의 원한을 풀어 주려 두 사람을 불러 앉혔다.`, 'reconcile', d);
  const peace = addChronicle({
    kind: 'reconcile',
    tpl: freed ? 'reconcile' : 'reconcileUneasy',
    roles: { actor: a.id, target: b.id, mediator: m.id },
    text: freed
      ? `${m.name}의 주선으로 ${J(a.name, '과', '와')} ${J(b.name, '이', '가')} 원한을 풀었다.`
      : `${m.name}의 주선으로 ${J(a.name, '과', '와')} ${J(b.name, '이', '가')} 마주 앉았지만 앙금은 남았다.`,
    who: [a.id, b.id, m.id],
    houses: [B.indexOf(a.home), B.indexOf(b.home)],
    causeId: findRecentDispute(['feud', 'revenge', 'brawl'], a, b.id)?.id,
    witnessed: playerSees(a) || playerSees(b) || playerSees(m),
  });
  for (const n of [a, b, m]) if (n.dramaState) n.dramaState.causeId = peace.id;
  remember(a, b, 'reconcile', d, peace.id);
  remember(b, a, 'reconcile', d, peace.id);
  rememberAcceptedGesture(a, m, d, peace.id, 'mediation');
  rememberAcceptedGesture(b, m, d, peace.id, 'mediation');
  if (playerSees(a) || playerSees(b) || playerSees(m)) log(`${J(who(m), '이', '가')} ${J(who(a), '과', '와')} ${who(b)}를 불러 앉힌다. 오래 묵은 일을 풀 모양이다.`);
}
