// 반 친구의 스무 살: 각자 갈 길 (docs/classmate-paths.md, 2026-12-17 사용자 결정).
//
// 새해에 스무 살이 된 반 친구마다 한 번 갈 길을 정한다.
//   1) 전쟁 재질 → 무상 학교에서 철의 기사에게 무료로 2단계를 배워 기사가 된다 (knightSchool.ts, 2026-12-28 사용자 결정).
//      철의 기사가 없으면 배울 길이 없어 2)·3)으로 간다. 연방 유학은 없앴고, 옛 저장에서 이미 떠난 사람만 예전대로 돌아온다
//   2) 토석 재질 + 가난한 집 → 문턱을 넘으면 그날 밤 왼손을 돌로 굳혀 강꾼이 된다
//   3) 그 밖 → 부모 직업을 잇는다 (연방 직위는 물려받지 못한다)
// 반 친구는 직업이 바뀌어도 그림은 학생 그대로다(Npc.lookJob).
// 새 chance()·rpick()을 쓰지 않는다. 고르는 것은 모두 hash01(아이 id, 해, 고정 값)이다.
//
// 연방에 가 있는 아이는 G.npcs에서 빠지지만 G.students에는 남아 통째로 저장된다(save.ts st.students).

import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import { calOf, dayOf } from '../core/time';
import type { Npc, Plan } from '../core/types';
import { B, EXIT_W, OUTDOOR_H, indoor } from '../map/map';
import { cheb } from '../map/path';
import { P, pMonster } from '../player/player';
import { dialogOpen, say } from '../ui/choice';
import { log } from '../ui/log';
import { EARTH, family } from '../units/people';
import { addBond } from '../units/relations';
import { awareOf } from './awareness';
import { addChronicle } from './chronicle';
import { beginTransform } from './economy';
import { isWarMat, joinSchool, teacherOf } from './knightSchool';
import { addLifeEvent } from './lifeStories';
import { emitWitnessedRumor } from './rumor';
import { isPartyMember } from './questParty';

/** 연방에서 2단계를 배우는 날 수 (한 해 120일 × 2년) */
export const ABROAD_DAYS = 240;
/** 떠나고 돌아오는 시각 (그날 몇 분째) */
const LEAVE_AT = 8 * 60;
/** 연방 직위라 물려받지 못하는 직업 (세계관 22번) */
const NO_INHERIT = new Set(['영주', '세금 실무자', '경비대장', '교사', '기사', '영주의 딸', '당주']); // 영주의 딸은 일이 아니라 사이다 (village/lordDaughter.ts). 당주는 저택의 주인이다
/** 물려받을 직업이 없는 집 아이 */
const FALLBACK_JOB = '농사 품꾼';
/** 가난한 집 토석 재질이 강꾼이 될 문턱 (형편별) */
const RIVER_DOOR: Partial<Record<string, number>> = { 하: 0.5, 중하: 0.25 };
/**
 * 연방에서 돌아온 아이가 들고 오는 유물: 플레이어가 상점·장인·싸움으로 얻을 수 없는 희귀 유물 (docs/worldbuilding.md 유물 도감).
 * 몸에 지닐 뿐 대열 전투에서 쓰는 효과는 아직 없다
 */
export const ABROAD_RELICS = ['방벽 유리판', '약점 자', '천리 신발'] as const;

const outdoors = () => P.y < OUTDOOR_H && !indoor(P.x, P.y);

/** 연방으로 떠나는 시각 (분) */
export function leaveMins(n: Npc): number | undefined {
  return n.backDay === undefined ? undefined : (n.backDay - ABROAD_DAYS) * 1440 + LEAVE_AT;
}

/** 이번에 갈 길을 정할 반 친구인가 */
function due(k: Npc): boolean {
  return (
    (k !== G.students[0] || !!P.spectator) && // 클라라: 프롤로그에서 오른팔이 되었다. 관전에서는 남들처럼 산다
    !(k.plannedClassmate && P.story === 'ch6') && // 샤를로트: 동료로 다니는 6장이 끝나면(새해) 정한다
    G.npcs.includes(k) && // 뒤틀렸거나 죽었거나 떠난 아이는 없다
    k.adultPath === undefined &&
    !k.school && // 배우는 중이다. 다 배우면 기사가 된다
    k.backDay === undefined &&
    k.job === '학생' &&
    k.age >= 20 &&
    !!k.mat &&
    !k.mat.startsWith('아직') &&
    !k.fugitive &&
    !k.follow && // 지금 주인공을 따라다니는 동료는 그대로 둔다
    !k.plead &&
    !k.transforming
  );
}

/** 강꾼 문턱: 형편이 어려울수록, 식구를 아끼는 마음(의리)이 클수록 높다 */
export function riverDoor(k: Npc): number {
  const base = RIVER_DOOR[k.home?.tier ?? ''] ?? 0;
  return base > 0 ? base + ((k.tr?.의리 ?? 50) / 100) * 0.15 : 0;
}

/** 이어받을 부모 (같은 집 어른 가운데 연방 직위가 아닌 사람). 없으면 undefined */
export function heirParent(k: Npc, year: number): Npc | undefined {
  const parents = family(k.home)
    .filter((m) => m !== k && m.job !== '학생' && !m.outsider && !isPartyMember(m) && !NO_INHERIT.has(m.job))
    .sort((a, b) => a.id - b.id);
  if (!parents.length) return undefined;
  return parents[Math.floor(hash01(k.id, year, 41) * parents.length)];
}

/** 한 아이의 갈 길을 정한다. 강꾼은 집 안에 있을 때만 시작하므로 정하지 못하면 다음 정시에 다시 본다 (테스트도 부른다) */
export function decideAdultPath(k: Npc, year: number) {
  if (isWarMat(k.mat) && teacherOf()) {
    k.lookJob = '학생';
    joinSchool(k, 'war');
    return;
  }
  if (EARTH.includes(k.mat) && hash01(k.id, year, 53) < riverDoor(k)) {
    if (!indoor(k.x, k.y)) return; // 밤에 제 집 안에서 한다
    k.adultPath = year;
    k.lookJob = '학생';
    beginTransform(k, true); // 반 친구는 뒤틀리지 않는다 (village/extras.ts). 결과는 economy.ts finishTransform
    return;
  }
  const parent = heirParent(k, year);
  k.adultPath = year;
  k.lookJob = '학생';
  k.job = parent?.job ?? FALLBACK_JOB;
  if (parent?.shift) k.shift = parent.shift;
  addLifeEvent(k, parent ? `스무 살이 되어 ${parent.name}의 일(${parent.job})을 이어받았다.` : `스무 살이 되어 ${FALLBACK_JOB}으로 일손을 잡았다.`, 'adult');
}

/** 연방으로 떠나는 아이의 일과 (schedule.ts plan이 맨 먼저 부른다) */
export function abroadPlan(n: Npc): Plan | null {
  const at = leaveMins(n);
  if (at === undefined || n.backDay === undefined || G.mins < at || dayOf() >= n.backDay || n.job !== '학생') return null;
  return { key: 'abroad', label: '짐을 지고 연방 기관으로 떠난다', zone: 'exitW' };
}

/** 매 턴 (world.ts, 새해 자정 처리 바로 뒤) */
export function comingOfAgeTurn(d: number, t: number) {
  // 1) 갈 길 정하기: 정시마다 본다. 새해 자정에 모두 스무 살이 되고, 옛 저장도 불러온 뒤 첫 정시에 정한다
  if (t % 60 === 0) {
    const year = calOf(d).year;
    for (const k of G.students) if (due(k)) decideAdultPath(k, year);
  }
  for (const k of G.students) {
    if (k.backDay === undefined) continue;
    // 2) 떠나는 날 아침: 식구가 문 앞에서 배웅한다
    if (G.mins === leaveMins(k) && G.npcs.includes(k)) farewell(k);
    // 서쪽 교역로 끝에 닿으면 마을에서 빠진다 (G.students에는 남는다)
    if (k.key === 'abroad' && k.x === EXIT_W[0] && k.y === EXIT_W[1] && G.npcs.includes(k)) {
      G.npcs = G.npcs.filter((x) => x !== k);
      if (G.sel === k) G.sel = null;
      k.abroad = true;
      k.path = [];
      k.key = null;
    }
    // 3) 돌아오는 날 아침
    if (k.abroad && d >= k.backDay && t === LEAVE_AT) comeBack(k);
    // 4) 돌아온 날부터 주인공을 찾아와 먼저 말을 건다
    if (!k.abroad && k.job === '기사' && !k.greetedBack && d >= k.backDay && G.npcs.includes(k)) seekPlayer(k, t);
  }
}

function farewell(k: Npc) {
  const homeIdx = B.indexOf(k.home);
  const text = `${J(k.name, '이', '가')} 2단계를 배우러 연방 기관으로 떠났다.`;
  const witnessed = k.home === P.home || awareOf(k.x, k.y, 'sight') === 'seen';
  addChronicle({ kind: 'abroadLeave', text, who: [k.id], houses: [homeIdx] });
  if (witnessed) log(`${k.name}네 식구가 문 앞까지 나와 ${J(k.name, '을', '를')} 배웅한다. ${J(k.name, '은', '는')} 서쪽 교역로로 멀어져 간다.`);
  else emitWitnessedRumor({ x: k.x, y: k.y, topic: 'other', houseIdx: homeIdx, seedIds: family(k.home).map((m) => m.id), t: `${J(k.name, '이', '가')} 2단계를 배우러 연방으로 떠났다더군.` });
}

function comeBack(k: Npc) {
  k.abroad = false;
  [k.x, k.y] = EXIT_W;
  k.path = [];
  k.key = null;
  k.plan = null;
  k.job = '기사';
  k.lookJob = '학생';
  if (!k.mat.includes('2단계')) k.mat = `${k.mat} (2단계)`;
  k.item = ABROAD_RELICS[Math.floor(hash01(k.id, k.backDay ?? 0, 61) * ABROAD_RELICS.length)];
  G.npcs.push(k);
  addChronicle({ kind: 'abroadBack', text: `${J(k.name, '이', '가')} 연방 기관에서 2단계를 마치고 기사가 되어 돌아왔다.`, who: [k.id], houses: [B.indexOf(k.home)] });
  addLifeEvent(k, `연방 기관에서 2단계를 익히고 기사가 되어 돌아왔다. ${J(k.item!, '을', '를')} 받아 왔다.`, 'abroad');
}

function stopSeeking(k: Npc) {
  k.plead = false;
  k.label = undefined;
  k.path = [];
  k.key = null;
}

function seekPlayer(k: Npc, t: number) {
  if (P.gone || pMonster()) return;
  const night = t >= 21 * 60 || t < 6 * 60;
  if (night) {
    if (k.plead) stopSeeking(k);
    return;
  }
  if (!k.plead) {
    if (!outdoors() || dialogOpen()) return;
    k.plead = true; // npcAI가 주인공 쪽으로 걸어오게 한다 (prologue/classmate.ts와 같은 방식)
    k.met = true;
    k.label = '너를 찾아온다';
    return;
  }
  if (cheb(k, P) <= 1 && !dialogOpen()) greet(k);
}

function greet(k: Npc) {
  stopSeeking(k);
  k.greetedBack = true;
  addBond(k, 5);
  say(k, `“${P.name}, 오랜만이야. 2년 만에 돌아왔어.”`);
  say(k, `“연방 기관에서 2단계를 마쳤어. 이제 기사로 임명됐어.”`);
  say(k, `“이건 거기서 받은 ${J(k.item!, '이야', '야')}. 밖에서는 이런 걸 지니고 다녀.”`);
}

/** 처리했으면 true (player/actions.ts talk: 찾아오는 아이에게 먼저 말을 걸었을 때) */
export function comingOfAgeTalk(): boolean {
  if (pMonster()) return false;
  const k = G.students.find((s) => s.plead && s.job === '기사' && !s.greetedBack && G.npcs.includes(s) && cheb(s, P) <= 1);
  if (!k) return false;
  greet(k);
  return true;
}
