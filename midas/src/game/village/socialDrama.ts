// 1단계 창발 서사: NPC 간 시비·편들기 · 성향 기반 비밀 누설 · 여관 표적 난동.
//
// 결정성 원칙:
// - 모든 판정·선택은 순수 해시 hash01(...)로만 수행한다 (eventRandom/Math.random 미사용).
// - 프레임식(advanceClock)과 일괄(stepWorld --verify) 실행에서 항상 같은 결과를 보장한다.

import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Npc, VillageSecret } from '../core/types';
import { B } from '../map/map';
import { cheb } from '../map/path';
import { P } from '../player/player';
import { log } from '../ui/log';
import { copingOf, traumaBand } from '../units/coping';
import { family, who } from '../units/people';
import { addNpcLog } from './farmEconomy';
import {
  addLifeTie,
  canSocializeNow,
  ensureLifeRecords,
  ensureNpcRel,
  getNpcRelScore,
  placeLabelNear,
  recordMutualAction,
} from './lifeStories';
import { emitWitnessedRumor, rumor } from './rumor';
import { activeSecrets, addSecretClue, reportSecretToCaptain, secretHouseLabel } from './secrets';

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
    .filter((w) => w !== a && w !== b && w.job !== '아이' && cheb(w, a) <= 5 && w.key !== 'sleep')
    .sort((x, y) => cheb(x, a) - cheb(y, a) || x.id - y.id)
    .slice(0, 3);

  for (const w of nearby) {
    const sa = relationEdgeScore(w, a);
    const sb = relationEdgeScore(w, b);
    const diff = sa - sb;
    const isGuard = w.job === '경비병' || w.job === '경비대장';

    if (!mediator && (isGuard || (w.tr.연방신뢰 >= 70 && Math.abs(diff) < 20))) {
      mediator = w;
      w.dramaState = { kind: 'sided', otherId: a.id, until: G.mins + 20 };
      if (w.life) {
        addNpcLog(w, `${place}에서 벌어진 ${a.name}·${b.name}의 다툼을 가로막아 말렸다`);
      }
      if (isGuard && isBrawl) {
        addDramaTrauma(a, 3, d);
      }
      continue;
    }

    if (Math.abs(diff) >= 25 && w.tr.의리 >= 45 && hash01(w.id, a.id + b.id, d + 31) < 0.7) {
      const ally = diff > 0 ? a : b;
      const foe = diff > 0 ? b : a;
      if (diff > 0) supportersA.push(w);
      else supportersB.push(w);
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
    }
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
  const roll = hash01(lo, hi, G.mins + 101);
  const triggerProb = grudge ? 0.48 : rumored ? 0.32 : 0.25;
  if (roll >= triggerProb) return null;

  const actor = sAB <= sBA ? a : b;
  const target = actor === a ? b : a;
  actor.lastConflictDay = d;
  target.lastConflictDay = d;

  const escalate =
    grudge &&
    (actor.tr.자기보호 < 55 || actor.tr.야망 >= 65 || copingOf(actor) === '분노') &&
    hash01(actor.id, target.id, G.mins + 211) < 0.45;

  const kind: 'quarrel' | 'brawl' = escalate ? 'brawl' : 'quarrel';
  actor.dramaState = { kind, otherId: target.id, until: G.mins + 20 };
  target.dramaState = { kind, otherId: actor.id, until: G.mins + 20 };

  if (kind === 'brawl') {
    nonLethalHit(target, 1);
    nonLethalHit(actor, 1);
    addDramaTrauma(target, 6, d);
    addDramaTrauma(actor, 3, d);
    recordMutualAction(actor, target, {
      aText: `${place}에서 감정이 폭발해 ${target.name}와 주먹다짐까지 벌였다.`,
      bText: `${place}에서 ${J(actor.name, '이', '가')} 멱살을 잡아 몸싸움이 났다.`,
      tag: 'brawl',
      deltaA: -10,
      deltaB: -14,
    });
    if (!P.gone && Math.hypot(P.x - actor.x, P.y - actor.y) <= 10) {
      log(`${place}에서 ${who(actor)}와 ${J(who(target), '이', '가')} 감정을 참지 못하고 멱살을 잡는다!`);
    }
    emitWitnessedRumor({
      x: actor.x,
      y: actor.y,
      topic: 'brawl',
      actorId: actor.id,
      targetId: target.id,
      t: `${place}에서 ${actor.name}와 ${J(target.name, '이', '가')} 크게 다투다 몸싸움까지 갔대.`,
    });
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
  actor.speech = { text: '요즘 네 꼴이 영 마땅찮다니까.', until: G.mins + 30 };
  target.speech = { text: '지금 말 다 했어?', until: G.mins + 30 };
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
  emitWitnessedRumor({
    x: listener.x,
    y: listener.y,
    topic: secret.kind === 'twistedKin' ? 'twistedKin' : secret.kind === 'theftRing' ? 'theft' : 'smuggle',
    actorId: secret.culpritId,
    houseIdx: secret.houseIdx,
    secretId: secret.id,
    seedIds: [speaker.id, listener.id],
    t: line,
  });
  if (hash01(listener.id, secret.id, d) < 0.35) {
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
  if (listener.job === '아이' || listener.job === '기둥') return false;
  speaker.dramaState = { kind: 'leaked', otherId: listener.id, until: G.mins + 20 };
  addNpcLog(speaker, `${place}에서 참지 못하고 ${listener.name}에게 ${secretHouseLabel(B[secret.houseIdx])} 이야기를 털어놓았다`);
  reactToLeakedSecret(listener, secret, speaker, d);
  return true;
}

/** 매 20분(06:00~22:00) 주민 간 시비/난투 및 비밀 누설 창발 루프 실행 */
export function stepSocialDrama(t: number) {
  if (t % 20 !== 0 || t < 6 * 60 || t > 22 * 60) return;
  ensureLifeRecords();
  const d = dayOf();
  const pool = [...G.npcs].filter(canSocializeNow).sort((a, b) => a.id - b.id);
  if (pool.length < 2) return;

  const busy = new Set<number>();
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
      if (ownOrKnown && hash01(a.id, partner.id, G.mins + 53) < 0.22) {
        busy.add(a.id);
        busy.add(partner.id);
        leakSecretToNpc(a, partner, ownOrKnown, place, d);
        continue;
      }
    }

    // 2) 원수·분노·악성 소문에 따른 시비·편들기
    const res = maybeConflictInEncounter(a, partner, place, d);
    if (res) {
      busy.add(a.id);
      busy.add(partner.id);
    }
  }
}
