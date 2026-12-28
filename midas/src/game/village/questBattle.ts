// 토벌대 네 사람의 실제 대열 전투 (docs/quest-board-party.md, 2026-12-28 사용자 결정).
//
// - 승패를 미리 정하거나 확률로 뽑지 않고, 이미 있는 대열 전투 규칙과 수치(battle-dd/)로 한 판을 끝까지 돌린다.
// - 주인공(P)과 G.foes·주민의 몸을 건드리지 않는다. 필요한 작은 도우미만 combat/rowDuel.ts에서 빌려 쓴다.
// - 시드는 날짜와 의뢰 자리로 hash01에서 만든다. 밝기는 낮 100으로 고정한다. 세계 난수(chance·rpick)를 부르지 않는다.
// - 순환 import를 피하려고 파일 맨 바깥에서는 다른 모듈의 값을 읽지 않는다.

import { act, actor, autoAct, canFlee, mkUnit, newBattle, type Battle, type Unit as Fighter } from '../battle-dd/engine';
import { fullTier } from '../battle-dd/growth';
import type { Profile, Skill } from '../battle-dd/roster';
import { bodyRatio, foeOf, heroOf, levelOf, likes, pickSkills, renamed, slotOf } from '../combat/rowDuel';
import { questHash } from './questHash';
import { G } from '../core/state';
import type { Foe, Npc, PartyFight, Pos, QuestPartyRole } from '../core/types';
import { POSTS } from '../map/southwestPosts';
import { isDowned } from '../units/body';
import { FOREST_KING_ANCHOR, forestKingOf, makeForestKing } from '../units/forestKing';
import { who } from '../units/people';
import { isPartyMember, PARTY_ROLES } from './questParty';
import { makePostFoe } from './southwestPosts';

/** 낮 고정 밝기. 주인공의 횃불과 위치를 읽지 않는다 */
export const QUEST_BATTLE_LIGHT = 100;
/** 무한히 도는 것을 막는 안전 한도 (행동 수) */
export const QUEST_BATTLE_MAX_STEPS = 400;

/**
 * 토벌대 네 사람이 수치를 빌리는 기존 직업 (docs/quest-board-party.md 재질 설명 기준):
 * - 다프네(tank): smith(대장장이/Leper) — 가장 높은 체력과 방어·표식(쇠처럼 버티기), 전 직업 중 가장 낮은 명중(75, 뻣뻣한 팔로 칼이 빗나감)
 * - 아리아(water): physician(의원/Vestal) — 단일·전체 치유(일행이 함께 젖는 낫게 하는 물)
 * - 카스퍼(wit): hunter(헌터/Bounty Hunter) — 표식·끌기·기절·섬광·밀치기(기력과 손재주 방해)
 * - 메이브(blast): frost(얼음 마법사/Occultist) — 약한 몸의 후열 마법사, 첫 차례 힘 모으기 → 둘째 차례 기존 전체 공격 중 가장 센 smith.swing 수치(무기 피해 × dmg, 명중, 치명) 한 방 → 이후 행동 불가
 */
const ROLE_JOB: Record<QuestPartyRole, string> = {
  tank: 'smith',
  water: 'physician',
  wit: 'hunter',
  blast: 'frost',
};

/** 네 사람의 기술 이름 ([임시], docs/text-todo.md). 수치와 효과는 기존 직업 그대로다 */
const ROLE_SKILL_NAMES: Record<QuestPartyRole, Record<string, string>> = {
  tank: {
    hammer: '[임시] 뻣뻣한 대검 베기',
    swing: '[임시] 크게 빗나가는 휘두르기',
    breathe: '[임시] 쇠살 숨 고르기',
    steel: '[임시] 맞을수록 단단해지기',
    rage: '[임시] 앞뒤 없이 받아내기',
    shoveOff: '[임시] 몸으로 밀쳐 내기',
    scowl: '[임시] 앞으로 나서 노려보기',
  },
  water: {
    mend: '[임시] 낫게 하는 물줄기',
    mendAll: '[임시] 모두 젖는 물분수',
    glare: '[임시] 물보라 눈부심',
    vial: '[임시] 물세례 뿌리기',
    cane: '[임시] 지팡이 휘두르기',
    expose: '[임시] 물안개 걷어내기',
    resolve: '[임시] 큰소리치며 치기',
  },
  wit: {
    collect: '[임시] 빈틈 찌르기',
    prey: '[임시] 기척 짚어 찍기',
    chain: '[임시] 슬쩍 끌어당기기',
    upper: '[임시] 발밑 얼려 넘어뜨리기',
    bomb: '[임시] 흙바람과 번쩍임',
    finish: '[임시] 넘어진 적 마무리',
    caltrop: '[임시] 발목 잡기',
  },
  blast: {},
};

/** 메이브 전용 기술 셋: 첫 차례 모으기 → 둘째 차례 전체 한 방(기존 전체 공격 중 가장 센 smith.swing 수치) → 쏜 뒤 빈 차례(긴장 없음) */
function blastSkills(level: number): Skill[] {
  const smith = heroOf('smith', fullTier(level), '', undefined);
  const swing = smith.skills.find((s) => s.id === 'swing')!;
  return [
    { id: 'gather', name: '[임시] 빛가루 모으기', launch: [1, 2, 3, 4], side: 'self', ranks: [], acc: 0, dmg: 0, crit: 0, fx: [] },
    { id: 'blast', name: '[임시] 터지는 빛가루 한 방', launch: [1, 2, 3, 4], side: 'enemy', ranks: [1, 2, 3, 4], all: true, ranged: true, range: [...smith.dmg], acc: swing.acc, dmg: swing.dmg, crit: swing.crit, limit: 1, fx: [] },
    { id: 'spent', name: '[임시] 힘 빠져 쓰러져 있기', launch: [1, 2, 3, 4], side: 'self', ranks: [], acc: 0, dmg: 0, crit: 0, fx: [] },
  ];
}

/** 게임 시드와 날짜, 의뢰 자리로 판의 시드를 만든다 (세계 난수 미사용) */
export function questBattleSeed(day: number, at: Pos): number {
  return Math.floor(questHash(day, at[0] * 1000 + at[1], 9137) * 0x7fffffff) | 0;
}

/** 지금 싸움에 나설 수 있는 토벌대 사람 (지도 위 위치를 보지 않는다) */
export function readyPartyMembers(): Npc[] {
  return PARTY_ROLES
    .map((role) => G.npcs.find((n) => isPartyMember(n) && n.partyRole === role))
    .filter((n): n is Npc => !!n && !isDowned(n.body) && !(n.jailedUntil && G.mins < n.jailedUntil));
}

/** 의뢰 자리의 적 목록과 좌표 (G.foes에 넣지 않고 판에만 세운다. 숲의 왕은 G.foes의 현재 체력을 읽는다) */
export function buildQuestFoes(questId: string): { at: Pos; foes: { slot: number; ref: Foe; from: number }[] } | null {
  if (questId === 'forestKing') {
    const existing = forestKingOf();
    const fk = existing ?? makeForestKing();
    const from = existing ? Math.max(0, Math.min(1, existing.hp / existing.max)) : 1;
    return { at: FOREST_KING_ANCHOR, foes: [{ slot: 0, ref: fk, from }] };
  }
  const post = POSTS.find((p) => p.id === questId);
  if (!post) return null;
  const top = post.foes.find((f) => f.boss) ?? post.foes[0];
  const foes = post.foes.flatMap((_, slot) => {
    const ref = makePostFoe(post, slot);
    // makePostFoe가 오늘의 postFoeState를 읽는다.
    return ref.hp > 0 ? [{ slot, ref, from: ref.hp / ref.max }] : [];
  });
  return { at: [top.at[0], top.at[1]], foes };
}

/** 토벌대 한 사람의 대열 전투 프로필 */
export function partyProfile(n: Npc): Profile {
  const role = n.partyRole!;
  const lv = levelOf(n);
  const base = heroOf(ROLE_JOB[role], fullTier(lv), who(n), undefined);
  if (role === 'blast') return { ...base, skills: blastSkills(lv) };
  return { ...base, skills: renamed(base.skills, ROLE_SKILL_NAMES[role]) };
}

/**
 * 토벌대 대열 전투를 한 판 끝까지 돌리고 입력·결과를 돌려준다.
 * G, P, 주민의 몸을 고치지 않는다.
 */
export function simulateQuestBattle(
  seed: number,
  members: readonly { role: QuestPartyRole; npc: Npc; from: number }[],
  rawFoes: readonly { slot: number; ref: Foe; from: number }[],
  light = QUEST_BATTLE_LIGHT,
): PartyFight {
  const crewInput = members.map((m) => ({ role: m.role, from: m.from }));
  const foeInput = rawFoes.map((f) => ({ slot: f.slot, ratio: f.from }));

  if (!members.length || !rawFoes.length) {
    return {
      seed, light, crew: crewInput, foeFrom: foeInput,
      won: rawFoes.length === 0, rounds: 0,
      crewAfter: crewInput.map((c) => ({ role: c.role, ratio: c.from })),
      firedRound: null,
      blastHit: [],
      foeAfter: foeInput.map((f) => ({ slot: f.slot, ratio: f.ratio })),
    };
  }

  const line = members
    .map((m, i) => ({ ...m, i, p: partyProfile(m.npc) }))
    .sort((x, y) => likes(x.p) - likes(y.p) || x.i - y.i);

  const party: Fighter[] = line.map((c, at) => {
    const skills = c.role === 'blast' ? c.p.skills : pickSkills(c.p, at + 1);
    const u = mkUnit(c.p, 'hero', c.i, skills);
    u.hp = Math.max(1, Math.round(u.max * c.from));
    return u;
  });
  const allHeroes = [...party];
  const heroByRole = new Map<QuestPartyRole, Fighter>();
  line.forEach((c) => heroByRole.set(c.role, allHeroes.find((u) => u.id === `hero${c.i}`)!));
  const blastUnit = heroByRole.get('blast') ?? null;

  const bandits = rawFoes.filter((f) => f.ref.kind === 'bandit');
  let foes = rawFoes
    .map((f, i) => ({ ...f, p: foeOf(f.ref, undefined, i, Math.max(0, bandits.indexOf(f))) }))
    .sort((x, y) => slotOf(x.ref) - slotOf(y.ref) || likes(x.p) - likes(y.p));
  if (foes.reduce((n, f) => n + f.p.size, 0) > 4) foes = foes.map((f) => ({ ...f, p: { ...f.p, size: 1 } }));

  let rank = 1;
  for (const f of foes) {
    if (f.p.foe?.job) f.p = { ...f.p, skills: pickSkills(f.p, rank) };
    rank += f.p.size;
  }

  const b: Battle = newBattle(seed, party, foes.map((f) => f.p), {
    light,
    foeHp: foes.map((f) => f.from),
  });
  // 판에서 적이 선 순서(foe0, foe1...)와 원래 slot 번호를 짝지어 둔다
  const foeUnits = foes.map((f, i) => ({ slot: f.slot, unit: b.foes.find((u) => u.id === `foe${i}`)! }));

  let gathered = false;
  let firedRound: number | null = null;
  let steps = 0;

  while (!b.outcome && steps < QUEST_BATTLE_MAX_STEPS) {
    steps++;
    if (b.ask) {
      autoAct(b);
      continue;
    }
    const u = actor(b);
    if (!u) break;

    // 우리 편 누구라도 문턱(door)에 서 있으면 후퇴를 시도한다 (autoAct는 고치지 않고 여기서 감싼다)
    if (b.heroes.some((h) => h.door) && canFlee(b)) {
      act(b, { kind: 'retreat' });
      continue;
    }

    // 메이브: 첫 차례 모으기 → 둘째 차례 전체 한 방 → 그 뒤로는 빈 차례(pass 긴장 없음)
    if (blastUnit && u.id === blastUnit.id) {
      if (!gathered) {
        gathered = true;
        act(b, { kind: 'skill', skill: 'gather', target: u.id });
      } else if (firedRound === null) {
        const target = b.foes.find((f) => !f.corpse);
        if (target && act(b, { kind: 'skill', skill: 'blast', target: target.id })) {
          firedRound = b.round;
        } else {
          act(b, { kind: 'skill', skill: 'spent', target: u.id });
        }
      } else {
        act(b, { kind: 'skill', skill: 'spent', target: u.id });
      }
      continue;
    }

    autoAct(b);
  }

  const capped = !b.outcome ? true : undefined;
  const won = b.outcome === 'win';
  const crewAfter = members.map((m) => {
    const u = heroByRole.get(m.role)!;
    const alive = b.heroes.includes(u);
    return { role: m.role, ratio: alive ? u.hp / u.max : 0 };
  });
  const foeAfter = [...foeUnits]
    .sort((a, z) => a.slot - z.slot)
    .map(({ slot, unit }) => {
      const alive = b.foes.includes(unit) && !unit.corpse && unit.hp > 0;
      return { slot, ratio: alive ? unit.hp / unit.max : 0 };
    });

  // 판의 사건(strike)에서 메이브의 한 방에 실제로 맞은 적(miss가 아닌 것)의 slot만 적는다
  const blastHitSet = new Set<number>();
  if (blastUnit) {
    const slotById = new Map(foeUnits.map(({ slot, unit }) => [unit.id, slot]));
    for (const ev of b.events) {
      if (ev.t === 'strike' && ev.actor === blastUnit.id && ev.skill === 'blast') {
        for (const h of ev.hits) {
          if (!h.miss) {
            const slot = slotById.get(h.id);
            if (slot !== undefined) blastHitSet.add(slot);
          }
        }
      }
    }
  }
  const blastHit = [...blastHitSet].sort((a, z) => a - z);

  return {
    seed, light, crew: crewInput, foeFrom: foeInput,
    won, rounds: b.round, crewAfter, firedRound, blastHit, foeAfter,
    ...(capped ? { capped } : {}),
  };
}

/** 현재 마을 상태와 날짜·의뢰로 토벌대 대열 전투를 한 번 돌린다 */
export function runQuestBattle(day: number, questId: string): PartyFight | null {
  const built = buildQuestFoes(questId);
  if (!built) return null;
  const members = readyPartyMembers().map((npc) => ({ role: npc.partyRole!, npc, from: bodyRatio(npc.body) }));
  return simulateQuestBattle(questBattleSeed(day, built.at), members, built.foes, QUEST_BATTLE_LIGHT);
}
