// 토벌대 네 사람의 실제 대열 전투 (docs/quest-board-party.md, 2026-12-28 사용자 결정).
//
// - 승패를 미리 정하거나 확률로 뽑지 않고, 이미 있는 대열 전투 규칙과 수치(battle-dd/)로 한 판을 끝까지 돌린다.
// - 주인공(P)과 G.foes·주민의 몸을 건드리지 않는다. 필요한 작은 도우미만 combat/rowDuel.ts에서 빌려 쓴다.
// - 시드는 날짜와 의뢰 자리로 hash01에서 만든다. 밝기는 낮 100으로 고정한다. 세계 난수(chance·rpick)를 부르지 않는다.
// - 순환 import를 피하려고 파일 맨 바깥에서는 다른 모듈의 값을 읽지 않는다.

import { watery } from '../battle-dd/elements';
import { act, actor, autoAct, canFlee, mkUnit, newBattle, whyNot, type Battle, type BattleEvent, type Outcome, type Unit as Fighter } from '../battle-dd/engine';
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

/** 대열 전투 화면에 서는 그림. 네 사람만의 그림이다 (battle/cast.json의 id) */
const ROLE_ART: Record<QuestPartyRole, string> = {
  tank: 'partyTank-f-01',
  water: 'partyWater-f-01',
  wit: 'partyWit-m-01',
  blast: 'partyBlast-f-01',
};

/** 네 사람의 기술 이름. 수치와 효과는 기존 직업 그대로다. 소리는 이 이름을 읽어 고른다 (battle-dd/sound.ts) */
const ROLE_SKILL_NAMES: Record<QuestPartyRole, Record<string, string>> = {
  tank: {
    hammer: '뻣뻣한 대검 베기',
    swing: '대검 마구 휘두르기',
    breathe: '이 악물고 버티기',
    steel: '맞을수록 단단하게',
    rage: '더 때려 보라 하기',
    shoveOff: '어깨로 밀어내기',
    scowl: '맨 앞으로 나서기',
  },
  water: {
    mend: '낫는 물 끼얹기',
    mendAll: '다 같이 젖기',
    glare: '눈에 물 뿌리기',
    vial: '물벼락 쏟기',
    cane: '빛나는 주먹으로 때리기',
    expose: '흠뻑 적셔 놓기',
    resolve: '큰소리치고 때리기',
  },
  wit: {
    collect: '빈틈 쏘기',
    prey: '약한 데 봐 두기',
    chain: '밧줄 걸어 당기기',
    upper: '발밑 얼리기',
    bomb: '흙바람에 불씨 섞기',
    finish: '넘어진 놈 찌르기',
    caltrop: '얼음 조각 깔기',
  },
  blast: {},
};

/**
 * 메이브 전용 기술 셋: 첫 차례 모으기 → 둘째 차례 전체 한 방(기존 전체 공격 중 가장 센 smith.swing 수치) → 쏜 뒤 빈 차례(긴장 없음).
 * 지팡이로 후리기는 의원의 지팡이 치기(cane) 그대로다. 앞 두 칸에서만 닿고 약한데 메이브는 체력이 적어 앞에 세울 까닭이 없다.
 * 그래서 늘 맨 뒤에 서고, 스스로 이 기술을 고르지 않는다. 사실상 한 방뿐인 것이 매력이다 (2026-12-28 사용자 결정)
 */
function blastSkills(level: number): Skill[] {
  const smith = heroOf('smith', fullTier(level), '', undefined);
  const swing = smith.skills.find((s) => s.id === 'swing')!;
  const cane = heroOf('physician', fullTier(level), '', undefined).skills.find((s) => s.id === 'cane')!;
  return [
    { id: 'gather', name: '빛가루 모으기', launch: [1, 2, 3, 4], side: 'self', ranks: [], acc: 0, dmg: 0, crit: 0, fx: [] },
    { id: 'blast', name: '하루치 빛가루 한 방', launch: [1, 2, 3, 4], side: 'enemy', ranks: [1, 2, 3, 4], all: true, ranged: true, range: [...smith.dmg], acc: swing.acc, dmg: swing.dmg, crit: swing.crit, limit: 1, power: true, fx: [] },
    { ...cane, name: '지팡이로 후리기' },
    { id: 'spent', name: '엎어져 있기', launch: [1, 2, 3, 4], side: 'self', ranks: [], acc: 0, dmg: 0, crit: 0, fx: [] },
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

/** 아리아의 물(우리 편을 낫게 하는 물도 적신다)과 카스퍼의 얼음 (battle-dd/elements.ts) */
/** 무기가 아니라 제 재질로 치는 기술. 재질 갑옷을 뚫는다 (핵심 규칙 78번). 메이브의 한 방은 blastSkills에 있다 */
const ROLE_POWER: Partial<Record<QuestPartyRole, readonly string[]>> = { water: ['glare', 'vial', 'cane'], wit: ['upper', 'bomb', 'caltrop'] };
const WETS = ['mend', 'mendAll', 'glare', 'vial', 'expose'], ICY = ['upper', 'caltrop'];
/** 토벌대 한 사람의 대열 전투 프로필 */
export function partyProfile(n: Npc): Profile {
  const role = n.partyRole!;
  const lv = levelOf(n);
  const base = { ...heroOf(ROLE_JOB[role], fullTier(lv), who(n), ROLE_ART[role]), power: true as const }; // 기본 유물 무기 (rowDuel.ts ownsRelicArm)
  if (role === 'blast') return { ...base, skills: blastSkills(lv) };
  const skills = renamed(base.skills, ROLE_SKILL_NAMES[role]).map((s) => (ROLE_POWER[role]?.includes(s.id) ? { ...s, power: true as const } : s)).map((s) => (WETS.includes(s.id) && role === 'water' ? watery(s) : ICY.includes(s.id) && role === 'wit' ? { ...s, el: 'cold' as const } : s));
  // 카스퍼는 이 기술에 활을 쏜다. 수치는 그대로이고, 먼 공격 표시는 소리와 기술 그림에만 쓰인다(토벌대는 장신구가 없다)
  if (role === 'wit') return { ...base, skills: skills.map((s) => (s.id === 'collect' ? { ...s, ranged: true } : s)) };
  // 아리아의 주먹은 셋째 칸에서도 뛰쳐나가 치고, 친 뒤 한 칸 앞에 선다. 피해와 명중은 그대로다 (2026-12-28 사용자 결정)
  if (role === 'water') return { ...base, skills: skills.map((s) => (s.id === 'cane' ? { ...s, launch: [1, 2, 3], step: -1 } : s)) };
  return { ...base, skills };
}

/** 서는 차례: 다프네 → 카스퍼 → 아리아 → 메이브 (2026-12-28 사용자 결정. 빠진 사람이 있으면 앞으로 당긴다) */
const LINE: readonly QuestPartyRole[] = ['tank', 'wit', 'water', 'blast'];
/** 아리아가 들고 나가는 기술: 회복 둘, 눈에 물 뿌리기, 주먹 */
const WATER_KIT = ['mend', 'mendAll', 'glare', 'cane'];
const kitOf = (role: QuestPartyRole, p: Profile, rank: number) => (role === 'blast' ? p.skills : role === 'water' ? p.skills.filter((s) => WATER_KIT.includes(s.id)) : pickSkills(p, rank));

/**
 * 아리아의 회복. 크게 다친 사람(autoAct와 같은 기준인 체력 40% 아래)이 둘 이상이거나, 한 사람을 고치는 물을 못 쓰는 칸이면 다 같이 젖는다.
 * 한 사람만 다쳤고 mend를 쓸 수 있으면 autoAct가 그것을 쓴다
 */
function wetAll(b: Battle, u: Fighter): boolean {
  const weak = b.heroes.filter((x) => x.hp < x.max * 0.4).length;
  const can = (id: string) => u.skills.some((s) => s.id === id && !whyNot(b, u, s));
  return weak > 0 && (weak > 1 || !can('mend')) && can('mendAll') && act(b, { kind: 'skill', skill: 'mendAll', target: u.id });
}

type Member = { role: QuestPartyRole; npc: Npc; from: number };
type Rival = { slot: number; ref: Foe; from: number };
/** 끝까지 돌린 판: 적어 둘 결과와, 화면이 다시 보여 줄 사건 */
export interface FoughtOut { fight: PartyFight; events: BattleEvent[]; outcome: Outcome | null }

/**
 * 토벌대 대열 전투를 한 판 끝까지 돌리고 입력·결과를 돌려준다.
 * G, P, 주민의 몸을 고치지 않는다.
 */
export const simulateQuestBattle = (seed: number, members: readonly Member[], rawFoes: readonly Rival[], light = QUEST_BATTLE_LIGHT): PartyFight =>
  fightOut(seed, members, rawFoes, light).fight;

/** 의뢰 자리의 적을 대열에 세운다: 자리 순서, 네 칸을 넘으면 한 칸씩, 직업으로 싸우는 적은 칸에 맞는 기술 넷 (knightTrip.ts도 쓴다) */
export function foeLine(rawFoes: readonly Rival[]): (Rival & { p: Profile })[] {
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
  return foes;
}

/** 결과를 정할 때(simulateQuestBattle)도 다시 볼 때(replayQuestFight)도 이 하나로 돌린다 */
function fightOut(seed: number, members: readonly Member[], rawFoes: readonly Rival[], light: number): FoughtOut {
  const crewInput = members.map((m) => ({ role: m.role, from: m.from }));
  const foeInput = rawFoes.map((f) => ({ slot: f.slot, ratio: f.from }));

  if (!members.length || !rawFoes.length) {
    return { events: [], outcome: null, fight: {
      seed, light, crew: crewInput, foeFrom: foeInput,
      won: rawFoes.length === 0, rounds: 0,
      crewAfter: crewInput.map((c) => ({ role: c.role, ratio: c.from })),
      firedRound: null,
      blastHit: [],
      foeAfter: foeInput.map((f) => ({ slot: f.slot, ratio: f.ratio })),
    } };
  }

  const line = members
    .map((m, i) => ({ ...m, i, p: partyProfile(m.npc) }))
    .sort((x, y) => LINE.indexOf(x.role) - LINE.indexOf(y.role) || x.i - y.i);

  const party: Fighter[] = line.map((c, at) => {
    const skills = kitOf(c.role, c.p, at + 1);
    const u = mkUnit(c.p, 'hero', c.i, skills);
    u.hp = Math.max(1, Math.round(u.max * c.from));
    return u;
  });
  const allHeroes = [...party];
  const heroByRole = new Map<QuestPartyRole, Fighter>();
  line.forEach((c) => heroByRole.set(c.role, allHeroes.find((u) => u.id === `hero${c.i}`)!));
  const blastUnit = heroByRole.get('blast') ?? null;

  const foes = foeLine(rawFoes);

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

    if (u.id === heroByRole.get('water')?.id && wetAll(b, u)) continue;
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

  return { events: b.events, outcome: b.outcome, fight: {
    seed, light, crew: crewInput, foeFrom: foeInput,
    won, rounds: b.round, crewAfter, firedRound, blastHit, foeAfter,
    ...(capped ? { capped } : {}),
  } };
}

/** 결과에서 견줄 것만 (입력은 그대로 넣었으므로 볼 필요가 없다) */
const resultOf = (f: PartyFight, hits: boolean) => JSON.stringify([
  f.won, f.rounds, f.firedRound, f.crewAfter.map((c) => [c.role, c.ratio]), f.foeAfter.map((x) => [x.slot, x.ratio]), hits && f.blastHit,
]);

/** 적어 둔 시작 체력으로 다시 세운 적. 그사이 자료가 바뀌었으면 null (crewTrip.ts도 쓴다) */
export function replayFoes(questId: string, from: PartyFight['foeFrom']): Rival[] | null {
  const post = POSTS.find((p) => p.id === questId);
  if (!from.length || (!post && questId !== 'forestKing') || (post && from.some((f) => !post.foes[f.slot]))) return null;
  return from.map(({ slot, ratio }) => ({ slot, ref: post ? makePostFoe(post, slot) : makeForestKing(), from: ratio }));
}

/**
 * 적어 둔 판을 다시 돌린다 (구경 화면). fight에 적힌 시드·밝기·시작 체력만 쓰고, 지금 몸·적의 체력·시각·주인공은 읽지 않는다.
 * 그사이 규칙이 바뀌어 결과가 달라졌으면 null: 거짓 장면을 보여 주지 않는다.
 */
export function replayQuestFight(questId: string, fight: PartyFight): FoughtOut | null {
  const members = fight.crew.flatMap(({ role, from }) => {
    const npc = G.npcs.find((n) => isPartyMember(n) && n.partyRole === role);
    return npc ? [{ role, npc, from }] : [];
  });
  const foes = replayFoes(questId, fight.foeFrom);
  if (!members.length || !foes || members.length !== fight.crew.length) return null;
  const out = fightOut(fight.seed, members, foes, fight.light);
  const hits = !!fight.blastHit; // 1단계 때 적은 판에는 없다
  return resultOf(out.fight, hits) === resultOf(fight, hits) ? out : null;
}

/** 현재 마을 상태와 날짜·의뢰로 토벌대 대열 전투를 한 번 돌린다 */
export function runQuestBattle(day: number, questId: string): PartyFight | null {
  const built = buildQuestFoes(questId);
  if (!built) return null;
  const members = readyPartyMembers().map((npc) => ({ role: npc.partyRole!, npc, from: bodyRatio(npc.body) }));
  return simulateQuestBattle(questBattleSeed(day, built.at), members, built.foes, QUEST_BATTLE_LIGHT);
}
