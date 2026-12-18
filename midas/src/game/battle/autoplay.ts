// 대치 전투 자동 플레이: 난이도를 숫자로 재는 데 쓴다 (테스트·밸런스 확인용, 화면에서는 안 쓴다).
//
// - 아무렇게나: 쓸 수 있는 행동 가운데 아무거나 누른다
// - 예고 읽기: 큰 공격(내려찍기·물어뜯기·내려베기) 예고를 보면 물러서고, 긴장이 높으면 숨을 고른다. 노리는 곳은 몸통뿐
// - 달래기: 예고를 읽으며 막고 버티다가, 지치면 먹이를 던진다
// - 부위 부수기: 예고 읽기에 더해, 나무 관(이끼 덮기 회복)을 먼저 꺾은 뒤 몸통을 친다
// - 부위표 읽기(linkPolicy): 예고 읽기에 더해, 예고된 기술을 막는 적 부위를 친다 (foes.ts needs)
import { ARM, ARM_SKILLS, KING_MOVES, act, actor, foeDist, foeMoveCatalog, foeRank, gapOf, heroActions, isHeroTurn, lineOf, memberOf, newBattle, rankOf, standingFoes, type Battle, type Who, type BattleOptions, type HeroActId, type Outcome, type PartKey } from './engine';
import { FIGHTER_PROFILES } from './fighters';

export type Policy = (b: Battle, coin: () => number) => [HeroActId, PartKey];

const can = (b: Battle, id: HeroActId) => heroActions(b).some((a) => a.id === id && a.ok);

export const randomPolicy: Policy = (b, coin) => {
  const ok = heroActions(b).filter((a) => a.ok && a.id !== 'gentle');
  const a = ok[Math.floor(coin() * ok.length)];
  const parts: PartKey[] = ['head', 'torso', 'larm', 'rarm', 'legs'];
  return [a.id, parts[Math.floor(coin() * parts.length)]];
};

function readTells(b: Battle, feed = false): HeroActId | null {
  const k = b.king;
  if (feed && k.tired > 0 && b.hero.food > 0 && can(b, 'feed')) return 'feed';
  if (!k.intentHidden && KING_MOVES[k.intent].tier === 'heavy' && foeDist(b) === 0) {
    if (b.fighter === FIGHTER_PROFILES.hero && !b.gear && can(b, 'thrust')) return 'thrust';
    if (can(b, 'retreat')) return 'retreat';
    return 'guard';
  }
  if (b.hero.stress >= 70 && can(b, 'breathe')) return 'breathe';
  const h = b.hero;
  if ((h.atDoor || h.parts.torso.hp <= 8) && can(b, 'bandage')) return 'bandage';
  return null;
}

function closeIn(b: Battle): HeroActId {
  const gap = gapOf(b, 'hero', b.target);
  if (gap > 0 && !can(b, 'slash')) return can(b, 'advance') ? 'advance' : can(b, 'lunge') ? 'lunge' : 'guard';
  // 틈(주먹이 박힘·지침)이 보이면 강타를 넣는다
  const k = b.king;
  if ((k.stuck || k.tired > 0) && b.hero.stamina >= 6 && can(b, 'cleave')) return 'cleave';
  return can(b, 'slash') ? 'slash' : can(b, 'punch') ? 'punch' : can(b, 'advance') ? 'advance' : 'guard';
}

function fighterAttack(b: Battle): HeroActId {
  const gap = gapOf(b, 'hero', b.target);
  if (b.gear) {
    if (can(b, 'excalibur')) return 'excalibur';
    if (gap > 0 && b.gear.weapon && can(b, 'slash')) return 'slash';
    if (can(b, 'gearBow')) return 'gearBow';
    if (gap === 0 && !b.gear.weapon && can(b, 'hardenedStrike')) return 'hardenedStrike';
  }
  if (b.fighter === FIGHTER_PROFILES.hero) return closeIn(b);
  if (b.fighter === FIGHTER_PROFILES.protagonist) {
    // 남자 주인공: 오른팔이 몸통을 갉아먹기 전까지만 분사를 쓴다 (멀면 돌진, 틈이 보이면 내려찍기), 나머지는 봉
    const k = b.king;
    if ((b.arm?.hunger ?? ARM.stop) + ARM.perUse < ARM.bite) {
      if (gap > 0 && can(b, 'jetDash')) return 'jetDash';
      if ((k.stuck || k.tired > 0) && can(b, 'jetSlam')) return 'jetSlam';
    }
    return closeIn(b);
  }

  const ready = new Set(heroActions(b).filter((a) => a.ok).map((a) => a.id));
  const k = b.king;
  if (ready.has('wand')) return 'wand';
  if (ready.has('bracelet') && k.tired === 0 && !k.stuck) return 'bracelet';
  const canCharge = !k.intentHidden && (k.intent === 'rest' || k.intent === 'moss' || k.intent === 'approach');
  if (ready.has('frost') && (canCharge || gap > 0)) return 'frost';
  if (ready.has('cleave') && b.hero.stamina >= 6 && (k.stuck || k.tired > 0)) return 'cleave';
  const attacks: HeroActId[] = ['bow', 'spear', 'stoneArm', 'slash', 'punch', 'lunge', 'advance', 'guard'];
  return attacks.find((id) => ready.has(id)) ?? 'guard';
}

export const tellPolicy: Policy = (b) => {
  const target = b.fighter === FIGHTER_PROFILES.hunter && b.king.parts.head.hp > 0 ? 'head' : 'torso';
  return [readTells(b) ?? fighterAttack(b), target];
};

/** 예고를 읽으며 버티다가 지치면 먹이를 던진다 (죽이지 않는 길) */
export const calmPolicy: Policy = (b) => {
  const pre = readTells(b, true);
  if (pre) return [pre, 'torso'];
  // 지칠 때까지 버틴다: 붙어 있으면 막고, 떨어져 있으면 숨을 고른다
  return [foeDist(b) === 0 ? 'guard' : 'breathe', 'torso'];
};

/** 4단계(2026-12-18): 노리고 싶은 적 부위(want)를 치는 쓸 수 있는 기술을 고른다 */
function skillForPart(b: Battle, want: PartKey): HeroActId | null {
  const canArm = (b.arm?.hunger ?? ARM.stop) + ARM.perUse < ARM.bite;
  const hasMates = lineOf(b).filter((w) => w === 'hero' || !(memberOf(b, w) as { down?: boolean }).down).length >= 2;
  const acts = heroActions(b).filter(
    (a) =>
      a.ok &&
      a.targetPart === want &&
      (!ARM_SKILLS.has(a.id) || canArm) &&
      // 근접 동료가 같이 싸울 때 이미 뒤 칸으로 밀린 적을 더 멀리 밀지 않으며, 적 무리에서는 1번 적을 밀어 새 적을 앞으로 끌어내지 않는다
      !(a.id === 'jetShot' && ((hasMates && foeRank(b, b.target) >= 1) || standingFoes(b).length >= 2)) &&
      (a.id !== 'cleave' || b.hero.stamina >= 6),
  );
  if (!acts.length) return null;
  // 기본·상태 기술을 강타보다 안정적으로 우선 (틈이 있으면 강타)
  const k = b.king;
  if (k.stuck || k.tired > 0) return acts.find((a) => a.tier === 'heavy')?.id ?? acts[0].id;
  return acts.find((a) => a.tier === 'basic')?.id ?? acts.find((a) => a.tier !== 'heavy')?.id ?? acts[0].id;
}

export const breakerPolicy: Policy = (b) => {
  const k = b.king;
  const pre = readTells(b);
  const target: PartKey = k.parts.head.hp > 0 ? 'head' : 'torso';
  if (pre) return [pre, target];
  return [skillForPart(b, target) ?? fighterAttack(b), target];
};

/**
 * 부위표를 읽는 사람: 지금 예고된 기술을 막는 적 부위(foes.ts needs, 없으면 KING_MOVES needs)를 친다.
 * 그런 부위가 없거나 다 부서졌으면 머리, 그다음 몸통 (docs/combat.md 8장 2단계 승률 재기용)
 */
export const linkPolicy: Policy = (b) => {
  const k = b.king;
  const need = b.foe.needs?.[k.intent] ?? KING_MOVES[k.intent].needs ?? [];
  const target: PartKey = need.find((p) => k.parts[p].hp > 0) ?? (k.parts.head.hp > 0 ? 'head' : 'torso');
  const pre = readTells(b);
  return [pre ?? skillForPart(b, target) ?? fighterAttack(b), target];
};

/**
 * 예고 없이 플레이어가 볼 수 있는 정보(적 정보판 기술 목록·지난 결과·부위 체력·거리·칸)만 읽는 정책.
 * k.intent / k.intentHidden은 절대 읽지 않는다.
 * - 다친 주인공이 앞 칸 공격 범위 안에 있고 뒤 칸 동료가 건강하면 자리 바꾸기로 빠진다.
 * - 위험한 기술(자르기·무리 기술·강타)의 쓰는 부위를 먼저 부순다.
 * - 붙음 강타가 있는 적에게 붙어 있고 몸통이 낮으면 막기로 대비한다.
 */
export const infoPolicy: Policy = (b) => {
  const h = b.hero;
  const k = b.king;
  if (h.stress >= 70 && can(b, 'breathe')) return ['breathe', 'torso'];
  if ((h.atDoor || h.parts.torso.hp <= 8 || h.parts.head.hp <= 5 || h.disarmed || (h.bleed && h.bleed > 0 && h.parts.torso.hp <= 14)) && can(b, 'bandage')) return ['bandage', 'torso'];
  const catalog = foeMoveCatalog(b, b.target);
  const myRank = rankOf(b, 'hero');
  const line = lineOf(b).filter((w) => w === 'hero' || !(memberOf(b, w) as { down?: boolean }).down);
  // 1번 칸에서 주인공이 많이 다쳤고 앞 칸을 노리는 기술이 살아 있으면, 건강한 2번 칸 동료와 자리를 바꾼다
  if (myRank === 0 && (h.atDoor || h.parts.torso.hp <= 10) && line.length >= 2 && can(b, 'retreat')) {
    const frontThreat = catalog.some((m) => m.usable && m.slots?.includes(1));
    const behind = memberOf(b, line[1]);
    if (frontThreat && !behind.atDoor && behind.parts.torso.hp >= 14) return ['retreat', 'torso'];
  }
  const danger = catalog.find(
    (m) => m.usable && (m.id === 'sever' || (m.crowd && line.length >= m.minParty) || m.tier === 'heavy') && m.uses.some((p) => p !== 'torso' && k.parts[p].hp > 0),
  );
  const target: PartKey = danger?.uses.find((p) => p !== 'torso' && k.parts[p].hp > 0) ?? 'torso';
  const hasCloseHeavy = catalog.some((m) => m.usable && m.ranges.includes(0) && (m.id === 'sever' || m.tier === 'heavy'));
  if (foeDist(b) === 0 && myRank === 0 && hasCloseHeavy && !k.stuck && k.tired === 0 && !h.guard && (h.atDoor || h.parts.torso.hp <= 10) && can(b, 'guard')) {
    return ['guard', target];
  }
  return [skillForPart(b, target) ?? fighterAttack(b), target];
};

/** 예고 없이 배고픈 적을 달래는 정책 (k.intent / k.intentHidden을 읽지 않는다) */
export const infoCalmPolicy: Policy = (b) => {
  const h = b.hero;
  const k = b.king;
  if (k.tired > 0 && h.food > 0 && can(b, 'feed')) return ['feed', 'torso'];
  if ((h.atDoor || h.parts.torso.hp <= 8 || h.parts.head.hp <= 5 || h.disarmed || (h.bleed && h.bleed > 0 && h.parts.torso.hp <= 14)) && can(b, 'bandage')) return ['bandage', 'torso'];
  if (h.stress >= 70 && can(b, 'breathe')) return ['breathe', 'torso'];
  // 붙어 있을 때 강타(머리·큰 피해)가 있는 적은 한 걸음 물러서서 헛치게 하거나 접근을 유도해 허기를 채운다
  if (foeDist(b) === 0 && !h.guard && can(b, 'retreat') && foeMoveCatalog(b).some((m) => m.usable && m.ranges.includes(0) && !m.ranges.includes(1) && m.tier === 'heavy')) {
    return ['retreat', 'torso'];
  }
  return [foeDist(b) === 0 ? 'guard' : 'breathe', 'torso'];
};

/**
 * 동료(2~4번 칸)의 자동 행동 (모든 정책 공통): 다치면 지혈, 긴장이 높으면 숨 고르기,
 * 잘 쓰는 칸이 아니면 뒤로 빠지고, 아니면 닿는 공격(유물 지팡이 → 창 → 활 → 얼음 손톱 → 팔찌), 닿는 게 없으면 막는다.
 */
export function allyMove(b: Battle, w: Who = actor(b)): [HeroActId, PartKey] {
  const acts = heroActions(b, w);
  const ready = new Set(acts.filter((a) => a.ok).map((a) => a.id));
  const a = memberOf(b, w);
  if ((a.atDoor || a.parts.torso.hp <= 8 || a.disarmed || (a.bleed && a.bleed > 0 && a.parts.torso.hp <= 14)) && ready.has('bandage')) return ['bandage', 'torso'];
  if (ready.has('bandageMate')) return ['bandageMate', 'torso'];
  if (a.stress >= 70 && ready.has('breathe')) return ['breathe', 'torso'];
  // 닿는 공격: 쏘는 것 먼저, 그다음 2번 칸에서 닿는 칼·망치·돌손 (docs/combat.md 8장 "무기 길이")
  const attacks: HeroActId[] = ['wand', 'spear', 'bow', 'frost', 'bracelet', 'slash', 'stoneArm', 'punch'];
  const pick = attacks.find((id) => ready.has(id));
  // 1번 칸에 끌려 나온 원거리 동료(명중 감점 중)는 뒤 칸에 건강한 동료가 있으면 뒤로 빠진다
  if (pick && rankOf(b, w) === 0 && ready.has('retreat')) {
    const info = acts.find((x) => x.id === pick);
    const line = lineOf(b).filter((m) => m === 'hero' || !(memberOf(b, m) as { down?: boolean }).down);
    if (info?.slotPenalty && line.length >= 2) {
      const behind = memberOf(b, line[1]);
      if (!behind.atDoor && behind.parts.torso.hp > 10) return ['retreat', 'torso'];
    }
  }
  return [pick ?? 'guard', 'torso'];
}

/** 끝까지 자동으로 싸운다 */
export function playOut(seed: number, policy: Policy, opts: BattleOptions = {}): { outcome: Outcome; rounds: number; clock: number; b: Battle } {
  const b = newBattle({ seed, ...opts });
  let s = (seed * 7919 + 13) | 0;
  const coin = () => {
    s = (Math.imul(s, 1103515245) + 12345) | 0;
    return ((s >>> 8) & 0xffff) / 0x10000;
  };
  for (let i = 0; i < 400 && !b.over; i++) {
    if (!isHeroTurn(b)) break;
    const [id, part] = actor(b) !== 'hero' ? allyMove(b) : policy(b, coin);
    const before = b.events.length + b.round * 1000 + b.order.length;
    act(b, id, part);
    if (b.events.length + b.round * 1000 + b.order.length === before) act(b, 'guard'); // 못 쓰는 행동이었다
  }
  return { outcome: b.over ?? 'lose', rounds: b.round, clock: b.clock, b };
}

export function winRates(policy: Policy, n: number, opts: BattleOptions = {}) {
  const count: Record<Outcome, number> = { win: 0, subdued: 0, calm: 0, fled: 0, lose: 0, twist: 0 };
  let rounds = 0;
  let mins = 0;
  const start = opts.clock ?? 17 * 60 + 30;
  for (let i = 0; i < n; i++) {
    const r = playOut(1000 + i, policy, opts);
    count[r.outcome]++;
    rounds += r.rounds;
    mins += r.clock - start;
  }
  return { count, avgRounds: rounds / n, avgMinutes: mins / n };
}
