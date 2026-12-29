// 등잔주 마법사 살해 미스터리 (0~4단계 꼬리물기 수사 · 판마다 달라지는 범인 · 3가지 결말).
//
// 흐름:
//   0단계(유입): 내려온 마법사의 빈집(pillarH) 근처를 지나가면 문단속이 풀린 이상 징후가 뜬다. 경비대장 대화 또는 내려온 마법사의 집 문/내부 상호작용으로 시작.
//   1단계(현장 감식): pillarH 안에서 '빛을 반사하지 않는 기이한 칼자국'과 '붉은 흙이 섞인 보온석 그을음'을 발견한다.
//   2단계(탐문·알리바이): 대장간/창고 주민에게 그을음을 물으면 '여관 뒷문 그림자' 힌트를 얻고, 17:00~21:00 중앙 여관(innH) 탐문으로 용의자 2~3명을 좁힌다.
//   3단계(범인 동요·증거 포착): 단서 2개+ 확보 후 범인이 누명을 씌우는 거짓 소문 시비(socialDrama) 또는 밤(23:00~02:00) 현장 배회. 단둘이 추궁/목격으로 물증 확보.
//   4단계(대면·3가지 결말): 물증을 쥐고 진범에게 말 걸기(전투 시 비살상 제압·설득으로 자백 가능) →
//     ① 경비대장 고발(+120닢·영주/경비대 신뢰·범인 구금)
//     ② 침묵·잿빛 하류 도주 방조(범인 가족 bond +40·LifeRecord 양면 기억)
//     ③ 약점 거래·배후 추적(이웃 주 밀정 배후 단서 플래그 개방)

import { FALLEN_HOUSE } from '../rules/shownNames';
import { PLAYER_ID } from '../units/thoughts';
import { J } from '../core/korean';
import { hash01, rpick } from '../core/random';
import { G } from '../core/state';
import { JDAY, dayOf, hourOf } from '../core/time';
import type { ChoiceOption, MysteryArchetype, MysteryState, Npc, VillageRumor } from '../core/types';
import { CB, startCombat } from '../combat/combat';
import { B, I, bidA, depot, firstOpenFloor, guardH, innH, jailSpot, pillarH, smithyH } from '../map/map';
import { cheb } from '../map/path';
import { place } from '../map/town';
import { P, pMonster } from '../player/player';
import { flashback } from '../prologue/ch1';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { plainMat } from '../rules/materials';
import { FIGHTERS, family, removeNpc } from '../units/people';
import { addBond } from '../units/relations';
import { addChronicle } from './chronicle';
import { awareOf } from './awareness';
import { addLifeEvent, recordPlayerBond } from './lifeStories';
import { emitSlander, rumor } from './rumor';

const has = (c: string) => G.clues.includes(c);
const SIGN = () => `${FALLEN_HOUSE}의 문단속이 풀려 있다. 문 앞을 살피거나 경비대장에게 사건을 물어볼 수 있다.`;
const SHADOW = () => `단서 [탐문]: 흉기는 마을 바깥 물건이고, 사건 당일 밤 ${innH.name} 뒷문으로 그림자가 드나들었다. (힌트: 17:00~21:00 ${innH.name} 탐문)`;
const alive = (n: Npc | null | undefined) => !!n && G.npcs.includes(n);
const add = (c: string) => {
  if (!has(c)) G.clues.push(c);
};

const open = () => !G.mysteryEnd;

function byId(id: number | undefined): Npc | undefined {
  return id === undefined ? undefined : G.npcs.find((n) => n.id === id);
}

function culpritNpc(): Npc | undefined {
  if (G.mystery) {
    const found = byId(G.mystery.culpritId);
    if (found) {
      G.culprit = found;
      return found;
    }
  }
  return G.culprit && G.npcs.includes(G.culprit) ? G.culprit : undefined;
}

function isCandidateCulprit(n: Npc): boolean {
  if (!n.home || n.home.visitor || n.home === P?.home) return false;
  if (n.outsider) return false;
  return !['영주', '경비대장', '교사', '학생', '현자', '현자 가문'].includes(n.job);
}

function caseDetailsFor(archetype: MysteryArchetype, n: Npc): { motive: string; weaponTrace: string; alibiGap: string } {
  if (archetype === 'grudge') {
    const motive =
      n.job === '보온석 관리인'
        ? '저택 마차에 치여 죽은 딸의 원한을, 저택에서 내려온 그 사람에게 갚으려 한 마음'
        : '저택 마법사들에게 밭과 살림을 빼앗긴 미움을, 저택에서 내려온 그 사람에게 쏟은 원한';
    return {
      motive,
      weaponTrace: '빛을 반사하지 않는 기이한 검은 칼날과 붉은 흙이 묻은 보온석 화덕 그을음',
      alibiGap: '사건 당일 밤 23:00~01:00 사이 집을 비우고 여관 뒷문 골목을 지났다',
    };
  }
  if (archetype === 'ambition') {
    return {
      motive: '담장 밖으로 나온 마법사는 지켜 줄 사람이 없다는 것을 알고, 이웃 주 밀정이 내민 이권에 눈이 먼 야망',
      weaponTrace: '대장간 일반 쇠붙이가 아닌 빛을 삼키는 밀수 단검과 붉은 흙 그을음',
      alibiGap: '사건 당일 밤 22:30~00:30 사이 장부와 창고 정리를 핑계로 홀로 자리를 비웠다',
    };
  }
  return {
    motive: '이웃 주의 사주를 받고, 저택을 나와 혼자 사는 마법사를 노린 비밀 정체',
    weaponTrace: '외부 주에서 몰래 들여온 검은 합금 흉기와 붉은 흙이 섞인 보온석 그을음',
    alibiGap: '사건 당일 밤 23:30~01:30 사이 여관 뒷문을 거쳐 서쪽 외곽으로 드나든 흔적',
  };
}

function pickSuspectList(culprit: Npc, pool: Npc[]): number[] {
  const others = pool
    .filter((n) => n !== culprit && n.home !== culprit.home)
    .sort((a, b) => hash01(a.id, culprit.id, 41) - hash01(b.id, culprit.id, 41));
  const chosen: Npc[] = [];
  const usedHomes = new Set([culprit.home]);
  for (const o of others) {
    if (usedHomes.has(o.home)) continue;
    usedHomes.add(o.home);
    chosen.push(o);
    if (chosen.length >= 2) break;
  }
  return [culprit.id, ...chosen.map((c) => c.id)].sort((a, b) => a - b);
}

function pickFalseSuspect(culprit: Npc, suspectIds: number[], pool: Npc[]): number | undefined {
  const cands = pool
    .filter((n) => n !== culprit && !suspectIds.includes(n.id) && !FIGHTERS.includes(n.job))
    .sort((a, b) => a.tr.야망 - b.tr.야망 || b.tr.인정 - a.tr.인정 || a.id - b.id);
  return cands[0]?.id;
}

/** 새 게임 시작 시 판마다 달라지는 범인·동기·흉기 흔적·알리바이 공백을 배정한다 */
export function initMysteryCase() {
  const pool = G.npcs.filter(isCandidateCulprit);
  if (!pool.length) return;

  const grudgePool = pool.filter(
    (n) => n.job === '보온석 관리인' || hash01(n.id, 3, 91) < 0.35 || ['농부', '흙꾼', '운반꾼'].includes(n.job),
  );
  const ambitionPool = pool
    .filter((n) => ['세금 실무자', '상인', '방앗간 주인', '여관 주인', '대장장이', '잡화점 주인', '경비병'].includes(n.job))
    .sort((a, b) => b.tr.야망 - b.tr.의리 - (a.tr.야망 - a.tr.의리));
  const secretPool = pool.filter(
    (n) => hash01(n.id, 8, 89) < 0.25 || plainMat(n.mat) === '심판관도 몰랐다는 무언가' || ['헌터', '의원', '재봉사', '목수 겸 수레공'].includes(n.job),
  );

  const buckets: { kind: MysteryArchetype; list: Npc[] }[] = [];
  if (grudgePool.length) buckets.push({ kind: 'grudge', list: grudgePool });
  if (ambitionPool.length) buckets.push({ kind: 'ambition', list: ambitionPool.slice(0, Math.max(2, Math.ceil(ambitionPool.length / 2))) });
  if (secretPool.length) buckets.push({ kind: 'secret', list: secretPool });
  const pickedBucket = buckets.length ? rpick(buckets) : { kind: 'grudge' as MysteryArchetype, list: pool };
  const culprit = rpick(pickedBucket.list);
  G.culprit = culprit;

  const details = caseDetailsFor(pickedBucket.kind, culprit);
  const suspectIds = pickSuspectList(culprit, pool);
  const falseSuspectId = pickFalseSuspect(culprit, suspectIds, pool);

  G.mystery = {
    stage: 0,
    archetype: pickedBucket.kind,
    culpritId: culprit.id,
    motive: details.motive,
    weaponTrace: details.weaponTrace,
    alibiGap: details.alibiGap,
    suspectIds,
    falseSuspectId,
    nearNoticed: false,
    enteredPrompted: false,
    inspectedScene: false,
    askedSmithOrDepot: false,
    askedInn: false,
    agitated: false,
    foreignPlotClue: false,
  };
}

/** 구 세이브 불러오기 또는 누락 시 현재 세계 상태와 맞게 미스터리 상태를 복구·동기화한다 */
export function ensureMysteryState() {
  const pool = G.npcs.filter(isCandidateCulprit);
  if (G.mystery) {
    const live = byId(G.mystery.culpritId);
    if (live) G.culprit = live;
    G.mystery.suspectIds = (G.mystery.suspectIds ?? []).filter((id) => G.npcs.some((n) => n.id === id));
    if (!G.mystery.suspectIds.length && G.culprit) {
      G.mystery.suspectIds = pickSuspectList(G.culprit, pool);
    }
    if (/현자|저택 마법사들이 돈으로|저택 마법사들에게 밭과 살림을 억울하게/.test(G.mystery.motive) && G.culprit) G.mystery.motive = caseDetailsFor(G.mystery.archetype, G.culprit).motive; // 옛 저장의 '현자 가문' 동기
    G.mystery.foreignPlotClue ??= G.mysteryEnd === 'blackmail';
    return;
  }

  const culprit = (G.culprit && G.npcs.includes(G.culprit) ? G.culprit : pool[0]) ?? G.culprit;
  if (!culprit) return;
  G.culprit = culprit;
  const archetype: MysteryArchetype =
    culprit.job === '보온석 관리인'
      ? 'grudge'
      : ['세금 실무자', '상인', '방앗간 주인', '여관 주인', '대장장이'].includes(culprit.job)
        ? 'ambition'
        : 'secret';
  const details = caseDetailsFor(archetype, culprit);
  const stage: MysteryState['stage'] = G.mysteryEnd
    ? 4
    : has('chisel')
      ? 4
      : has('grudge')
        ? 3
        : has('scene')
          ? 2
          : has('start')
            ? 1
            : 0;
  const suspectIds = pickSuspectList(culprit, pool);
  G.mystery = {
    stage,
    archetype,
    culpritId: culprit.id,
    motive: details.motive,
    weaponTrace: details.weaponTrace,
    alibiGap: details.alibiGap,
    suspectIds,
    falseSuspectId: pickFalseSuspect(culprit, suspectIds, pool),
    nearNoticed: stage >= 1 || has('start'),
    enteredPrompted: stage >= 2,
    inspectedScene: stage >= 2 || has('scene'),
    askedSmithOrDepot: stage >= 3 || has('grudge'),
    askedInn: stage >= 3 || has('grudge'),
    agitated: stage >= 4,
    evidenceName: stage >= 4 ? (archetype === 'grudge' ? '그림자 단검 조각' : '배후 밀서') : undefined,
    foreignPlotClue: G.mysteryEnd === 'blackmail',
  };
}

/** 1단계: 내려온 마법사의 빈집 내부 현장 감식 */
export function inspectPillarScene() {
  ensureMysteryState();
  const m = G.mystery;
  if (!m) return;
  add('start');
  add('scene');
  m.nearNoticed = true;
  m.enteredPrompted = true;
  m.inspectedScene = true;
  if (m.stage < 2) m.stage = 2;

  say('마법사의 방', '침대 머리맡 벽에 빛을 반사하지 않는 기이한 칼자국이 깊게 패어 있다. 보통 농기구나 경비대 검과는 결이 다르다.');
  say('마법사의 방', '화로 옆 바닥에는 붉은 흙이 섞인 보온석 그을음이 흩어져 있다. 이런 특수 합금 흉기와 그을음은 대장간이나 보온석 창고 쪽에서 다루는 물건이다. 대장장이·보온석 관리인·창고 쪽 주민에게 물어보자.');
  log('단서 [현장 감식]: 빛을 반사하지 않는 기이한 칼자국과 붉은 흙이 섞인 보온석 그을음을 발견했다. (힌트: 대장간·보온석 창고 쪽 주민에게 묻기)');
}

/** 내려온 마법사의 집 문 앞·실내 [말 걸기] 상호작용 */
export function inspectPillarMenu() {
  ensureMysteryState();
  const m = G.mystery;
  if (!m) return;
  const inside = bidA[I(P.x, P.y)] === pillarH.id;
  if (G.mysteryEnd) {
    say(FALLEN_HOUSE, '사건이 마무리된 뒤 내려온 마법사의 빈집에는 먼지만 조용히 내려앉아 있다.');
    return;
  }
  if (!m.inspectedScene) {
    if (!inside) {
      choose(`${FALLEN_HOUSE} 문빗장이 반쯤 풀려 있다. 안으로 들어가 현장을 살펴볼까?`, [
        {
          label: '안으로 들어가 방 안을 감식한다',
          fn: () => {
            if (pillarH.floors[0]) [P.x, P.y] = firstOpenFloor(pillarH);
            inspectPillarScene();
          },
        },
        { label: '그만둔다', fn: () => {} },
      ], FALLEN_HOUSE);
      return;
    }
    inspectPillarScene();
    return;
  }
  say('마법사의 방', '이미 살핀 자리다. 빛을 반사하지 않는 기이한 칼자국과 붉은 흙이 섞인 보온석 그을음 흔적이 남아 있다.');
}

/** 매 턴 world.ts에서 호출: 0단계 유입 & 1단계 진입 안내 & 3단계 심야 목격 */
export function stepMysteryProximity() {
  if (P.gone || G.dead || G.paused || CB || pMonster() || flashback()) return;
  const m = G.mystery;
  if (!m || G.mysteryEnd) return;

  const nearDoor = cheb(P, { x: pillarH.door[0], y: pillarH.door[1] }) <= 4;
  const inside = bidA[I(P.x, P.y)] === pillarH.id;

  if (m.stage === 0 && !m.nearNoticed && (nearDoor || inside)) {
    m.nearNoticed = true;
    add('start');
    log(SIGN());
    return;
  }

  // 3단계 심야(23:00~02:00) 현장·집 근처 배회 목격
  const h = hourOf();
  if (m.stage === 3 && !m.evidenceName && (h >= 23 || h < 2)) {
    const culprit = culpritNpc();
    if (culprit && !m.agitated && cheb(P, culprit) <= 4) {
      const nearSite =
        cheb(culprit, { x: pillarH.door[0], y: pillarH.door[1] }) <= 6 ||
        cheb(culprit, { x: culprit.home.door[0], y: culprit.home.door[1] }) <= 6;
      if (nearSite) {
        m.agitated = true;
        log(`한밤중 어둠 속에서 ${J(culprit.name, '이', '가')} 수상한 꾸러미를 품고 서성이는 모습을 목격했다! 말을 걸어 추궁하자.`);
      }
    }
  }
}

/** 3단계 안전장치: 단서 2개 이상 확보 후 일정 시간이 지나면 범인이 동요한다 */
function stepMysteryAgitation(d: number, t: number) {
  if (P.gone) return;
  const m = G.mystery;
  if (!m || G.mysteryEnd || m.stage !== 3 || m.evidenceName || m.agitated) return;
  if (G.mins - (m.stage3At ?? 0) < 60 || t % 60 !== 0) return;

  const culprit = culpritNpc();
  if (!culprit || (culprit.jailedUntil && culprit.jailedUntil > G.mins) || culprit.key === 'sleep') return;

  // 낮~저녁(10:00~20:00): 만만한 이웃에게 누명을 씌우는 거짓 소문을 퍼뜨려 광장 시비 유도
  if (t >= 10 * 60 && t <= 20 * 60) {
    const framed = byId(m.falseSuspectId);
    if (framed) {
      m.agitated = true;
      emitSlander(culprit, framed, `그 마법사를 해친 밤에 ${framed.name} 쪽이 그 집 뒤뜰에서 서성이는 걸 봤다더군!`, d);
      framed.confront = { targetId: culprit.id, why: 'rumor', hops: 0, until: G.mins + 180 };
      rumor(`${culprit.name} 쪽에서 ${framed.name}더러 마법사 사건 범인이라는 말을 퍼뜨려서 광장 쪽이 시끄럽대.`);
      const [x, y] = place('심판과 축제 광장');
      if (framed.home === P.home || awareOf(x, y, 'sight')) {
        log(`광장 쪽이 소란스럽다. 누군가 ${framed.name}에게 마법사 사건 누명을 씌우고 있다.`);
      }
      return;
    }
  }

  // 심야(23:00~02:00): 증거를 치우려 내려온 마법사의 빈집·집 근처로 움직인다
  if (t >= 23 * 60 || t < 2 * 60) {
    m.agitated = true;
    culprit.key = 'mysterySneak';
    culprit.label = '어두운 골목을 조심스레 살핀다';
    if (awareOf(culprit.x, culprit.y, 'sight')) {
      log('밤깊은 시각, 불안해진 누군가가 증거를 치우려 내려온 마법사의 빈집과 자기 집 근처를 서성인다는 기척이 있다.');
    } else {
      rumor(`한밤중에 ${FALLEN_HOUSE}이나 용의자들 집 근처를 살펴보라더라.`);
    }
  }
}

/** 매 턴 world.ts(timedEvents)에서 부른다. d = 며칠째, t = 그날 몇 분째 */
export function mysteryEvents(d: number, t: number) {
  // 심판 날 오후: 영주의 방
  if (d === JDAY && t === 13 * 60 && !has('start')) {
    add('start');
    log('장터 기둥에 영주의 방이 새로 나붙는다. “마법사를 해친 자를 아는 자는 경비대장에게 알려라. 상금 500닢.” 겨울에 붙었던 방 위에 또 한 장이다.');
    rumor('영주가 방을 또 붙였대. 겨울 내내 아무도 못 잡았으면서.');
    rumor('이웃 주 자객 짓이래. 마법사 하나 쓰러뜨리면 그 주는 끝이니까.');
    rumor('교단 짓이라는 사람도 있어. 근데 교단이 마법사를 죽여서 뭘 얻어?');
    rumor('저택 마법사들한테 당한 사람이 이 분지에 한둘이야? 분풀이를 엉뚱한 사람한테 한 거지. 범인은 아직 여기 있을지도 몰라.');
  }
  stepMysteryAgitation(d, t);
  // 결말 다음 날 아침: 중앙주가 지운다
  if (G.eraseDay >= 0 && d >= G.eraseDay && t === 8 * 60) {
    G.eraseDay = -1;
    add('erased');
    log('중앙주에서 전령이 다녀갔다. 경비대장이 영주의 방을 떼고 새 방을 붙인다. “등잔주 마법사는 병으로 죽었다. 이와 다른 말을 퍼뜨리는 자는 중앙주로 보낸다.”');
    if (G.mysteryEnd === 'told' && awareOf(...firstOpenFloor(guardH), 'sight')) {
      log('붙잡힌 범인은 초소 안쪽에 갇혔고, 현상금 이야기 뒤로는 아무도 사건 이름을 꺼내지 않는다.');
    }
    rumor('이상하지. 어제랑 똑같은 아침인데, 뭔가 하나가 지워진 것 같아.');
    rumor('마법사는 병으로 죽은 거래. 장부에 그렇게 적혔대. 칼 맞은 걸 본 사람이 몇인데.');
  }
}

/** 현재 목표 한 줄 / [목표] 창 ③번 단계별 안내 */
export function mysteryObjective(): string | null {
  if (!open()) return null;
  const m = G.mystery;
  if (!m) {
    if (!has('start')) return null;
    if (!has('scene')) return `${FALLEN_HOUSE} 안을 감식하라`;
    if (!has('grudge')) return '대장간·창고 주민과 저녁 여관에서 단서를 모아라';
    return '증거를 확보해 진범을 추궁하라';
  }
  if (m.stage === 0) {
    if (!has('start') && !m.nearNoticed) return null;
    return `0단계: ${FALLEN_HOUSE} 문 앞 이상 징후를 살피거나 경비대장에게 사건을 물어라`;
  }
  if (m.stage === 1) {
    return `1단계: ${FALLEN_HOUSE} 안으로 들어가 [말 걸기]로 현장을 감식하라`;
  }
  if (m.stage === 2) {
    if (!m.askedSmithOrDepot) {
      return '2단계: 대장간(대장장이)이나 보온석 창고 쪽 주민에게 붉은 흙 그을음을 물어라';
    }
    return `2단계: 저녁 17:00~21:00 사이 ${innH.name}에서 단골·주인에게 그날 밤 그림자를 물어라`;
  }
  if (m.stage === 3) {
    const names = m.suspectIds
      .map((id) => byId(id)?.name)
      .filter((x): x is string => !!x)
      .join('·');
    return `3단계: 용의자(${names || '목록'})와 단둘이 있을 때 추궁하거나, 밤(23:00~02:00) ${FALLEN_HOUSE}·용의자 집 근처를 살펴라`;
  }
  const culprit = culpritNpc();
  return `4단계: 물증(${m.evidenceName ?? '결정적 증거'}) 확보. ${culprit ? `${culprit.name}에게 [말 걸기]로` : '진범에게'} 진실을 대면하라`;
}

function isSmithOrDepotNpc(n: Npc): boolean {
  const bId = bidA[I(n.x, n.y)];
  return (
    ['대장장이', '보온석 관리인', '운반꾼', '흙꾼'].includes(n.job) ||
    n.home?.name === '대장간' ||
    n.home?.name === '창고지기의 집' ||
    bId === smithyH.id ||
    bId === depot.id
  );
}

function isInnNpcOrInside(n: Npc): boolean {
  const nBid = bidA[I(n.x, n.y)];
  const pBid = bidA[I(P.x, P.y)];
  return nBid === innH.id || pBid === innH.id || ['여관 주인', '조리사', '제빵사'].includes(n.job);
}

function interrogateSuspect(n: Npc) {
  const m = G.mystery;
  const culprit = culpritNpc();
  if (!m || !culprit) return;
  n.met = true;

  const alone = !G.npcs.some((other) => other !== n && other.key !== 'sleep' && cheb(other, P) <= 5);
  const h = hourOf();
  const nightCatch =
    (h >= 23 || h < 2) &&
    (cheb(n, { x: pillarH.door[0], y: pillarH.door[1] }) <= 6 || cheb(n, { x: n.home.door[0], y: n.home.door[1] }) <= 6);

  if (!alone && !nightCatch) {
    say(n, '“사람 눈이 이렇게 많은 데서 무슨 헛소리야. 할 말 있으면 단둘이 있을 때 해.”');
    return;
  }

  if (n.id !== m.culpritId) {
    m.suspectIds = m.suspectIds.filter((id) => id !== n.id);
    addBond(n, 2);
    say(n, `“그날 밤 내가 집을 비웠던 건 사실이지만 그 마법사 일과는 무관해! 오히려 ${J(culprit.name, '이', '가')} 그 시간대에 여관 뒷문 쪽을 드나드는 걸 봤다는 말이 돌았어.”`);
    log(`단서: ${J(n.name, '은', '는')} 알리바이를 소명했다. 남은 용의선상이 ${culprit.name} 쪽으로 좁혀졌다.`);
    return;
  }

  // 진범에게 물증 확보
  const evidence = m.archetype === 'grudge' ? '그림자 단검 조각' : '배후 밀서';
  m.evidenceName = evidence;
  m.stage = 4;
  add('chisel');
  say(
    n,
    nightCatch
      ? `어둠 속에서 숨기려던 품에서 ${J(evidence, '이', '가')} 떨어졌다! ${J(n.name, '이', '가')} 황급히 뒷걸음친다.`
      : `단둘이 마주 서서 ${m.alibiGap} 점을 추궁하자 ${J(n.name, '이', '가')} 말문을 더듬는다. 소매 끝에서 ${J(evidence, '이', '가')} 드러났다!`,
  );
  log(`결정적 물증 [${evidence}]을(를) 확보했다! ${culprit.name}에게 [말 걸기]로 진실을 추궁할 수 있다.`);
  confrontCulprit(n);
}

/** NPC 대화 메뉴에 자연스럽게 얹을 마법사 살해 미스터리 선택지 목록 */
/**
 * 소문 ⑤: 주인공이 부풀린 소문의 출처를 거슬러 올라 퍼뜨린 사람을 찾았다(village/rumorTruth.ts).
 * 그 소문이 마법사 사건 누명(범인이 엉뚱한 사람에게 씌운 말)이면 단서 하나를 남긴다.
 * 미스터리 진행 단계·범인 판정은 바꾸지 않는다. 단서를 남겼으면 true.
 */
export function noteSlanderTraced(r: VillageRumor, source: Npc): boolean {
  const m = G.mystery;
  if (!open() || !m || source.id !== m.culpritId || r.actorId === undefined || r.actorId !== m.falseSuspectId) return false;
  m.slanderSourceId = source.id;
  add('slander');
  const framed = byId(r.actorId);
  log(`단서 [소문]: 마법사 사건 누명을 ${framed ? `${framed.name}에게` : '엉뚱한 사람에게'} 씌운 말은 ${J(source.name, '이', '가')} 처음 퍼뜨렸다.`);
  return true;
}

export function mysteryOptions(n: Npc): ChoiceOption[] {
  if (!open() || P.gone || pMonster()) return [];
  ensureMysteryState();
  const m = G.mystery;
  if (!m) return [];

  // 0단계: 경비대장에게 사건 시작 묻기
  if (m.stage === 0 && n.job === '경비대장') {
    return [
      {
        label: '내려온 마법사의 빈집 사건을 묻는다',
        fn: () => {
          n.met = true;
          m.stage = 1;
          m.nearNoticed = true;
          add('start');
          say(n, '“그 마법사 사건? 영주님은 방만 붙이고 손 놓고 계시지. 정 신경 쓰이면 내가 모른 척해 줄 테니 내려온 마법사의 집 안으로 들어가 직접 살펴보게.”');
          log('단서: 경비대장이 내려온 마법사의 집 내부 조사를 허락했다. 내려온 마법사의 집 안을 감식해 보자.');
        },
      },
    ];
  }

  // 2단계a: 대장간·창고 관련 주민에게 그을음 묻기
  if (m.stage === 2 && !m.askedSmithOrDepot && isSmithOrDepotNpc(n)) {
    return [
      {
        label: '기이한 칼자국과 보온석 그을음을 묻는다',
        fn: () => {
          n.met = true;
          m.askedSmithOrDepot = true;
          addBond(n, 2);
          say(
            n,
            `“빛을 안 받는 검은 칼자국에 붉은 흙 섞인 보온석 그을음이라고? 마을 대장간 쇠로는 그런 자국이 안 나와. 그보다 사건 당일 밤 ${innH.name} 뒷문으로 급히 들어가던 그림자가 있었다는 얘길 들었어. 저녁(17:00~21:00) 여관 단골들에게 물어봐.”`,
          );
          log(SHADOW());
        },
      },
    ];
  }

  // 2단계b: 저녁 여관(17:00~21:00)에서 단골·여관 주인에게 알리바이 묻기
  if (m.stage === 2 && m.askedSmithOrDepot && !m.askedInn && isInnNpcOrInside(n)) {
    return [
      {
        label: '그날 밤 여관 뒷문 그림자를 묻는다',
        fn: () => {
          n.met = true;
          const h = hourOf();
          if (h < 17 || h >= 21) {
            say(n, `“그날 밤 이야기를 똑똑히 본 단골들은 저녁 무렵(17:00~21:00)에야 ${innH.name}에 모여. 그때 다시 와서 물어보게.”`);
            return;
          }
          m.askedInn = true;
          m.stage = 3;
          m.stage3At = G.mins;
          add('grudge');
          addBond(n, 3);
          const names = m.suspectIds
            .map((id) => byId(id)?.name)
            .filter((x): x is string => !!x)
            .join(', ');
          say(
            n,
            `“그날 밤? 마침 그 시간대에 자리를 비우고 여관 뒷문 쪽을 오간 걸로 의심되는 사람은 셋뿐이야. ${names}. 다들 그 밤 행적이 깔끔하지 못했지.”`,
          );
          log(`단서 [여관 알리바이]: 용의자가 ${names}(으)로 좁혀졌다. 단둘이 있을 때 추궁하거나 심야(23:00~02:00) 동향을 살피자.`);
        },
      },
    ];
  }

  // 3단계: 용의자 추궁 & 누명 쓰인 이웃 대화
  if (m.stage === 3 && !m.evidenceName) {
    const opts: ChoiceOption[] = [];
    if (m.suspectIds.includes(n.id)) {
      opts.push({
        label: '마법사 사건의 알리바이를 추궁한다',
        fn: () => interrogateSuspect(n),
      });
    }
    if (m.agitated && n.id === m.falseSuspectId) {
      opts.push({
        label: '광장에 퍼진 누명 소문을 묻는다',
        fn: () => {
          n.met = true;
          const culprit = culpritNpc();
          say(
            n,
            `“말도 안 되는 누명이야! ${culprit ? `${J(culprit.name, '이', '가')} 제 발 저려서 나한테 뒤집어씌우는 거라고. 그날 밤 진짜 수상한 건 ${culprit.name} 쪽이야!` : '누군가 제 발 저려 헛소문을 퍼뜨리고 있어!'}”`,
          );
          log(`단서: 누명을 쓴 ${J(n.name, '이', '가')} ${culprit ? culprit.name : '진범'}의 수상한 동요를 지목했다.`);
        },
      });
    }
    return opts;
  }

  return [];
}

/** 4단계: 물증을 확보한 뒤 진범에게 말 걸었을 때 */
export function mysteryTalk(n: Npc): boolean {
  if (!open() || P.gone || pMonster()) return false;
  ensureMysteryState();
  const m = G.mystery;
  if (!m || m.stage < 4 || !m.evidenceName) return false;
  if (n.id !== m.culpritId) return false;
  n.met = true;
  confrontCulprit(n);
  return true;
}

/** 범인이 사건이 풀리기 전에 죽거나 떠났다 */
function culpritGone() {
  G.mysteryEnd = 'gone';
  G.eraseDay = dayOf() + 1;
  if (G.mystery) G.mystery.stage = 4;
  log('진범이 이미 등잔주에 없다. 물어볼 사람이 사라졌다. 진실은 그 사람과 함께 묻혔다.');
}

/** 매 턴: 마지막 단서를 쥔 뒤 범인이 사라졌는지 */
export function checkCulprit() {
  const c = culpritNpc();
  if (open() && G.mystery?.stage === 4 && !alive(c)) culpritGone();
}

function confrontCulprit(k: Npc) {
  const m = G.mystery!;
  say(k, `${J(k.name, '이', '가')} 품에 쥔 [${m.evidenceName ?? '물증'}]을(를) 내려다보며 낮게 숨을 삼킨다. “…여기까지 파고들 줄은 몰랐군.”`);
  say(k, `“그래, 내가 했다. ${m.motive}. ${m.weaponTrace}까지 맞춰 들었을 테니 변명은 안 하지.”`);

  if (!m.confessedInCombat && (m.archetype === 'ambition' || k.tr.야망 >= 60)) {
    choose(`“입 다물고 물러서. 여기서 끝낼 순 없어.” ${J(k.name, '이', '가')} 품에서 날붙이를 내비친다.`, [
      {
        label: `물증(${m.evidenceName ?? '증거'})을 들이대며 끝까지 자백을 받아낸다`,
        fn: () => {
          m.confessedInCombat = true;
          openMysteryResolution(k);
        },
      },
      {
        label: '맞서 싸워 제압한다 (전투 · 비살상 제압·설득 가능)',
        fn: () => {
          k.attitude = '적대';
          startCombat([k], '선제공격');
        },
      },
    ], k);
    return;
  }
  openMysteryResolution(k);
}

/** 전투 중 비살상 제압·설득으로 진범을 살려서 자백을 들었을 때 (combat/pacify.ts hook) */
export function onMysteryCombatResolved(n: Npc) {
  const m = G.mystery;
  if (!m || G.mysteryEnd || m.stage < 4 || n.id !== m.culpritId) return;
  m.confessedInCombat = true;
  n.attitude = '중립';
  n.key = null;
  n.path = [];
  say(n, '“…졌어. 살려 둔 채로 들을 말은 다 했으니, 이제 네 뜻대로 처분해.”');
  openMysteryResolution(n);
}

/** 4단계 결말 3갈래 선택 */
export function openMysteryResolution(k: Npc) {
  const m = G.mystery!;
  choose(`진범 ${J(k.name, '이', '가')} 고개를 숙였다. 이 사건을 어떻게 마무리할까?`, [
    {
      label: '① 경비대장에게 고발한다 (+120닢 · 영주/경비대 신뢰 · 범인 구금)',
      fn: () => {
        G.mysteryEnd = 'told';
        m.stage = 4;
        G.eraseDay = dayOf() + 1;
        G.money += 120;
        playSfx('coin');
        k.jailedUntil = G.mins + 1440 * 365;
        k.key = 'jail';
        k.label = '마법사 살해 혐의로 초소에 구금되었다';
        k.path = [];
        k.attitude = '경계';
        if (guardH.floors[0]) {
          const f = jailSpot();
          k.x = f[0];
          k.y = f[1];
        }
        for (const n of G.npcs) {
          if (n.job === '영주' || n.job === '경비대장') addBond(n, 20);
          else if (n.job === '경비병') addBond(n, 10);
        }
        addLifeEvent(k, `마법사 살해 진범으로 고발되어 경비 초소에 무기한 구금되었다.`, 'mystery');
        const entry = addChronicle({
          kind: 'mystery',
          tpl: 'mysteryCaught',
          roles: { actor: PLAYER_ID, target: k.id },
          text: `${J(P.name, '이', '가')} 마법사 살해 진범 ${J(k.name, '을', '를')} 밝혀 경비대에 넘겼다.`,
          who: [k.id],
          houses: [B.indexOf(k.home)],
        });
        log(`경비병들이 ${J(k.name, '을', '를')} 초소에 구금했다. 경비대장이 포상금 120닢을 건네며 고개를 끄덕였다.`);
        rumor(`${J(k.name, '이', '가')} 마법사를 죽였대. ${J(P.name, '이', '가')} 잡아 넘겨서 초소에 갇혔다더라.`, undefined, entry.id);
      },
    },
    {
      label: '② 침묵하고 잿빛 하류로 도주를 방조한다 (가족 인연 +40 · 양면 기억)',
      fn: () => {
        G.mysteryEnd = 'silent';
        m.stage = 4;
        G.eraseDay = dayOf() + 1;
        const famList = family(k.home).filter((f) => f !== k);
        for (const fam of famList) {
          addBond(fam, 40);
          recordPlayerBond(
            fam,
            `${J(P.name, '이', '가')} ${J(k.name, '을', '를')} 고발하지 않고 잿빛 하류로 도망칠 수 있게 눈감아 주었다.`,
            undefined,
            true,
          );
          addLifeEvent(fam, `${J(k.name, '이', '가')} 마법사 사건 뒤 ${P.name}의 묵인 아래 잿빛 하류로 피신했다.`, 'mystery');
        }
        addLifeEvent(k, `${P.name}의 침묵 속에 잿빛 하류로 도피했다.`, 'mystery');
        removeNpc(k);
        addChronicle({
          kind: 'mystery',
          tpl: 'mysteryFled',
          roles: { actor: k.id },
          vars: { actor: k.name },
          text: `마법사 사건의 진범으로 몰리던 ${J(k.name, '이', '가')} 잿빛 하류로 자취를 감췄다.`,
          who: [k.id],
          houses: [B.indexOf(k.home)],
        });
        log(`${J(k.name, '은', '는')} 잿빛 하류로 몸을 숨겼다. 남은 식구들이 말없이 깊은 빚을 진 눈빛으로 너를 본다.`);
        rumor(`${J(k.name, '이', '가')} 밤사이 잿빛 하류로 떠났대. 무슨 사정이 있었던 걸까.`);
      },
    },
    {
      label: '③ 약점 거래 및 배후를 추적한다 (+60닢 · 이웃 주 밀정 단서 확보)',
      fn: () => {
        G.mysteryEnd = 'blackmail';
        m.stage = 4;
        m.foreignPlotClue = true;
        G.eraseDay = dayOf() + 1;
        G.money += 60;
        playSfx('coin');
        addBond(k, 10);
        const spyNote = '이웃 주 밀정이 등잔주 마법사를 치려 검은 흉기를 몰래 대주었다는 배후 단서를 손에 넣었다.';
        P.notes ??= [];
        if (!P.notes.includes(spyNote)) P.notes.push(spyNote);
        addLifeEvent(k, `약점을 잡힌 끝에 ${P.name}에게 이웃 주 밀정 배후 단서를 털어놓았다.`, 'mystery');
        addChronicle({
          kind: 'mystery',
          tpl: 'mysterySpy',
          roles: { actor: k.id },
          vars: { house: FALLEN_HOUSE },
          text: `${FALLEN_HOUSE} 사건의 진실 뒤편에서 이웃 주 밀정의 그림자가 드러났다.`,
          who: [k.id],
          houses: [B.indexOf(k.home)],
        });
        say(k, '“목숨만 붙어 있게 두겠다면 다 불지… 그 검은 흉기는 서쪽 무역로 너머 이웃 주 밀정이 밤마다 몰래 대준 거야. 등잔주 마법사가 사라져야 연방 균형이 무너진다더군.”');
        log('입막음 값 60닢과 함께 [이웃 주 밀정 배후 단서]를 확보했다! (수첩과 [내 정보]에 기록됨)');
        rumor('마법사 사건 뒤에서 이웃 주 밀정이 움직였다는 흉흉한 귓속말이 돌기 시작했다.');
      },
    },
  ], k);
}

/** 기억을 비추는 눈알이 비추는 초반 단서 하나 (player/fieldRelics.ts). 용의자·물증·범인은 비추지 않는다 */
export function glimpseMystery(): string | undefined {
  const m = G.mystery;
  if (!m || G.mysteryEnd) return undefined;
  if (m.stage === 0 && !m.nearNoticed) {
    m.nearNoticed = true;
    add('start');
    return SIGN();
  }
  if (m.stage === 2 && !m.askedSmithOrDepot) {
    m.askedSmithOrDepot = true;
    return SHADOW();
  }
  return undefined;
}
