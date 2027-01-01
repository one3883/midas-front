import {
  act, actor, autoAct, battleSnapshot, canFlee, drain, joinWorldBattle, leaveWorldBattle,
  mkUnit, newBattle, roll, RULES, startWorldRound, type Battle, type BattleEvent,
} from '../battle-dd/engine';
import { FOES as ROW_FOES } from '../battle-dd/monsters';
import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { Foe, Npc } from '../core/types';
import { apart } from '../map/doors';
import { indoor } from '../map/map';
import { clearLine } from '../map/path';
import { addDecal } from '../map/traces';
import { RELIC_WEAR } from '../rules/relicWear';
import { relicReady } from '../player/relicUse';
import { isDowned, lostParts } from '../units/body';
import { IRON_KNIGHT } from '../units/dialogue';
import { FIGHTERS, npcDie } from '../units/people';
import { WILDLIFE_KINDS } from '../units/unnoticed';
import { awareOf } from '../village/awareness';
import { isSpent } from '../village/questCarry';
import { onTrip } from '../village/questParty';
import { thankSaver } from '../village/traces';
import { startFieldSwing, startSwing } from './effects';
import { armUses, wearHeld } from './familyArms';
import { killFoe, reportFightSound } from './fieldCombat';
import { bodyRatio, fightKey, foeOf, joiningRank, makeJoinedRow, mateProfile, pickSkills, hurtBody, type FoeSlot, type Mate } from './rowDuel';

interface Member {
  unit: string;
  /** 주민의 id 또는 적에게 붙인 싸움 안의 열쇠 */
  ref: number | string;
  from: number;
  applied: number;
  worldHp: number;
  /** 유물 무기로 친 횟수와 유물 갑옷이 맞은 횟수 가운데 이미 닳은 몫 */
  relic?: number;
  knocks?: number;
  hitBy?: string;
}

export interface FieldBattle {
  key: string;
  engine: Battle;
  members: Member[];
  lastTick?: number;
  nextHero: number;
}

// 저장에는 라운드 사이의 엔진과 참가자만 넣는다. 방금 끝난 라운드의 그림은 그 판에서만 보관한다.
const footage = new WeakMap<FieldBattle, BattleEvent[]>();
const bandit = (f: Foe) => f.kind === 'bandit' || f.kind === 'wandbandit';
const rowAnimal = (f: Foe) => WILDLIFE_KINDS.has(f.kind) && f.kind !== 'badger' && f.kind !== 'squirrel';
const rowFoe = (f: Foe) => (f.kind === 'tw' || bandit(f) || rowAnimal(f)) && !f.sleep && !f.fleeing && !f.aquatic &&
  !f.post && !f.forestKing && f.dungeon === undefined && !f.outing && !f.follow && !f.nameless &&
  (!f.leaveAt || G.mins < f.leaveAt);
const fit = (n: Npc) => n.body.몸통.hp > 4 && n.body.머리.hp > 1 && lostParts(n.body).length < 2 &&
  n.key !== 'hide' && n.key !== 'flee2' && !n.fieldRetreat && !n.transforming && n.carriedBy === undefined &&
  (n.jailedUntil ?? 0) <= G.mins && !onTrip(n) && !isSpent(n);
const fighter = (n: Npc) => n.name === IRON_KNIGHT || FIGHTERS.includes(n.job);
const archer = (n: Npc) => n.job === '헌터' || n.job === '숲 사냥꾼';
export const fieldBowReaches = (n: Npc, f: Foe, d: number) =>
  archer(n) && d <= 4 && !indoor(n.x, n.y) && !indoor(f.x, f.y) && clearLine(n.x, n.y, f.x, f.y);
const sameFoeSide = (a: Foe, b: Foe) => a.kind === b.kind || (bandit(a) && bandit(b));

export function fieldFightLabel(f: Foe): string {
  if (f.kind === 'bear') return '곰을 사냥한다';
  if (f.kind === 'snake') return '독사를 잡는다';
  if (f.kind === 'dog') return '들개와 싸운다';
  if (rowAnimal(f)) return `${J(f.name, '을', '를')} 사냥한다`;
  if (bandit(f)) return '도적과 싸운다';
  return f.origin ? `${J(f.origin, '이었던', '였던')} 것을 사냥한다` : '뒤틀린 자를 사냥한다';
}
/** 오늘 뿌릴 사흘 이슬이 있으면 대열을 열지 않고 지도에서 다가가 재운다 (units/npcAI.ts) */
const savesDew = (n: Npc, f: Foe) => !!n.dew && f.kind === 'tw' && relicReady(n, 'dew');
const refOf = (m: Member) => typeof m.ref === 'number' ? G.npcs.find((n) => n.id === m.ref) : G.foes.find((f) => f.fieldBattleKey === m.ref);
const hpRatio = (u: Foe | Npc) => 'kind' in u ? u.hp / u.max : bodyRatio(u.body);
const findFight = (ref: number | string | undefined) => ref === undefined ? undefined : G.fieldBattles?.find((b) => b.members.some((m) => m.ref === ref));
export const npcFieldBattle = (n: Npc) => findFight(n.id);
export const foeFieldBattle = (f: Foe) => findFight(f.fieldBattleKey);
export const fieldBattleOf = (u: Npc | Foe) => 'kind' in u ? foeFieldBattle(u) : npcFieldBattle(u);
export const fieldParticipants = (b: FieldBattle) => b.members.flatMap((m) => refOf(m) ?? []);
export const fieldHasRoom = (b: FieldBattle) => b.members.filter((m) => typeof m.ref === 'number').length < RULES.ranks;
export const fieldFootage = (b: FieldBattle): BattleEvent[] => footage.get(b) ?? [{ t: 'round', snap: battleSnapshot(b.engine) }];

/** 옛 저장에 라운드 사이의 재질 갑옷과 무기 판 자료가 남아 있을 수 있다. */
export function restoreFieldGear() {
  for (const { engine, members } of G.fieldBattles ?? []) {
    for (const u of engine.foes) {
      const rules = u.profile.foe;
      if (!rules || !('shell' in rules) || !rules.shell) continue;
      const base = ROW_FOES[u.profile.key];
      if (base) u.profile = { ...u.profile, prot: base.prot };
      delete rules.shell;
    }
    for (const u of engine.heroes) {
      if (!u.arms?.some((a) => a.id !== 'own' && a.wear === RELIC_WEAR)) continue;
      const member = members.find((m) => m.unit === u.id);
      const npc = member && refOf(member);
      if (!member || !npc || 'kind' in npc) continue;
      // 세계에는 지난 라운드에 닳은 값이 이미 적혀 있다. 남은 내구도에서 새로 센다.
      const current = mkUnit(mateProfile(npc), 'hero', 0, u.skills);
      for (const arm of u.arms) delete u.used[`arm:${arm.id}`];
      u.arms = current.arms;
      u.arm = current.arm;
      u.profile = current.profile;
      u.skills = current.skills;
      delete member.relic;
    }
  }
}

function addHero(b: FieldBattle, n: Npc, foe: Foe) {
  const profile = mateProfile(n);
  const rank = joiningRank(b.engine, profile);
  const worldHp = hpRatio(n);
  const u = joinWorldBattle(b.engine, mkUnit(profile, 'hero', b.nextHero++, pickSkills(profile, rank)), worldHp, rank - 1);
  b.members.push({ unit: u.id, ref: n.id, from: u.hp / u.max, applied: 0, worldHp });
  n.path = [];
  n.key = 'fight';
  n.label = fieldFightLabel(foe);
}

function addFoe(b: FieldBattle, f: Foe) {
  const line = b.engine.foes;
  const raw = foeOf(f, undefined, 0, line.filter((u) => u.profile.foe?.job).length);
  let profile = raw.foe?.job ? { ...raw, skills: pickSkills(raw, line.length + 1) } : raw;
  if (profile.size + line.reduce((slots, u) => slots + u.profile.size, 0) > RULES.ranks) {
    for (const u of line) u.profile = { ...u.profile, size: 1 };
    profile = { ...profile, size: 1 };
  }
  const worldHp = hpRatio(f);
  const u = joinWorldBattle(b.engine, mkUnit(profile, 'foe', 0), worldHp);
  const ref = f.fieldBattleKey = `${b.key}:${u.id}`;
  b.members.push({ unit: u.id, ref, from: u.hp / u.max, applied: 0, worldHp });
  f.path = [];
  f.provoked = true;
  f.targetKey = undefined;
  f.targetPos = undefined;
  f.chaseUntil = undefined;
}

/** 지도 공격이 일어날 자리에서만 호출한다. 꽉 찬 판에는 손을 대지 않는다. */
export function fieldEngage(n: Npc, f: Foe): boolean {
  const home = npcFieldBattle(n), away = foeFieldBattle(f);
  if (!rowFoe(f) || (!home && (!fighter(n) || !fit(n) || savesDew(n, f)))) return false;
  const d = apart(n, f);
  if (d > 1 && !fieldBowReaches(n, f, d)) return false;
  if (home) {
    const first = home.members.map(refOf).find((u): u is Foe => !!u && 'kind' in u);
    if (!first || !sameFoeSide(first, f)) return false;
    if (!away && home.engine.foes.length < RULES.ranks) addFoe(home, f);
    return true;
  }
  if (away) {
    if (away.engine.heroes.length < RULES.ranks) addHero(away, n, f);
    return true;
  }
  const key = `${G.mins}:${G.tick}:${n.id}:${f.kind}:${f.x}:${f.y}`;
  const salt = [...key].reduce((h, c) => Math.imul(h, 31) + c.charCodeAt(0) | 0, G.gameSeed ?? 0);
  const seed = Math.floor(hash01(dayOf(), G.mins, salt) * 2 ** 32);
  const h = hourOf();
  const light = h >= 6 && h < 18 ? 100 : indoor(f.x, f.y) || (h >= 5 && h < 20) ? 75 : 40;
  const battle: FieldBattle = { key, engine: newBattle(seed, [], [], { light, surprise: false, worldRounds: true }), members: [], nextHero: 1 };
  addHero(battle, n, f);
  addFoe(battle, f);
  (G.fieldBattles ??= []).push(battle);
  reportFightSound(f, f); // 뒤에 붙는 무리는 같은 소리라 다시 알리지 않는다
  return true;
}

export function endFieldBattle(b: FieldBattle | undefined) {
  if (!b) return;
  for (const m of b.members) {
    const ref = refOf(m);
    if (ref && 'kind' in ref) delete ref.fieldBattleKey;
  }
  const left = G.fieldBattles?.filter((fight) => fight !== b);
  G.fieldBattles = left?.length ? left : undefined;
}

function removeMember(b: FieldBattle, m: Member) {
  const ref = refOf(m);
  if (ref && 'kind' in ref) delete ref.fieldBattleKey;
  const u = [...b.engine.heroes, ...b.engine.foes].find((u) => u.id === m.unit);
  if (u) leaveWorldBattle(b.engine, u);
  b.members.splice(b.members.indexOf(m), 1);
}

export function leaveNpcFieldBattle(n: Npc) {
  const battle = npcFieldBattle(n);
  const member = battle?.members.find((m) => m.ref === n.id);
  if (!battle || !member) return;
  removeMember(battle, member);
  footage.delete(battle);
  if (!battle.engine.heroes.length) endFieldBattle(battle);
}

/** 빠져나갈 조건은 지도 쪽에 있다. 이미 남긴 부상은 그대로다. */
function removeAbsent(b: FieldBattle) {
  for (const m of [...b.members]) {
    const ref = refOf(m);
    if (ref && ('kind' in ref ? rowFoe(ref) : !isDowned(ref.body) && !ref.transforming && ref.carriedBy === undefined && !onTrip(ref))) continue;
    removeMember(b, m);
  }
}

/** 지도에서 따로 바뀐 체력을 다음 라운드 시작에 읽는다. 이미 옮겨 적은 상처는 두 번 세지 않는다. */
function readMapHealth(b: FieldBattle) {
  const units = [...b.engine.heroes, ...b.engine.foes];
  for (const m of b.members) {
    const ref = refOf(m), u = units.find((u) => u.id === m.unit);
    if (!ref || !u) continue;
    const ratio = hpRatio(ref);
    const before = u.hp;
    if (before > 0) u.hp = Math.max(1, Math.min(u.max, before + Math.round((ratio - m.worldHp) * u.max)));
    m.from += (u.hp - before) / u.max;
    m.worldHp = ratio;
  }
}

export function takeFieldBattle(b: FieldBattle, companions: Npc[]) {
  const engine = b.engine;
  if (!G.fieldBattles?.includes(b) || !fieldHasRoom(b) || !engine.worldRounds || engine.outcome ||
      !engine.closed || engine.turn || engine.ask || engine.queue.length) return null;
  const mates: Mate[] = [], foes: FoeSlot[] = [];
  const units = [...engine.heroes, ...engine.foes, ...engine.foes.flatMap((u) => u.held ?? [])];
  for (const m of b.members) {
    const ref = refOf(m), unit = units.find((u) => u.id === m.unit);
    if (!ref || !unit) return null;
    if ('kind' in ref) foes.push({ ref, unit });
    else mates.push({ ref, unit, from: 0, wornUses: m.relic, wornKnocks: m.knocks });
  }
  if (!foes.length || !mates.length) return null;
  readMapHealth(b);
  for (const m of mates) m.from = Math.max(1, m.unit.hp) / m.unit.max;
  for (const f of foes) f.from = f.unit.hp / f.unit.max;
  const row = makeJoinedRow(engine, mates, foes, companions.slice(0, RULES.ranks - mates.length - 1), b.nextHero);
  endFieldBattle(b);
  return row;
}

function mapStrikes(b: FieldBattle, events: BattleEvent[]) {
  const lookup = new Map(b.members.map((m) => [m.unit, m]));
  for (const e of events) {
    if (e.t !== 'strike') continue;
    const attacker = lookup.get(e.actor), from = attacker && refOf(attacker);
    if (!from) continue;
    for (const hit of e.hits) {
      const victim = lookup.get(hit.id), to = victim && refOf(victim);
      if (!to || !e.hostile) continue;
      if (hit.dmg && !hit.reflected) victim.hitBy = e.actor;
      if (G.monthRun || (!awareOf(from.x, from.y, 'sight') && !awareOf(to.x, to.y, 'sight'))) continue;
      from.facing = [Math.sign(to.x - from.x), Math.sign(to.y - from.y)];
      if (!('kind' in from) && archer(from)) startSwing('bow', from, to, '활 쏘기');
      else startFieldSwing(from, to, 'kind' in from ? (bandit(from) ? 'sword' : undefined) : from.job === '경비대장' ? 'sword' : undefined);
    }
  }
}

function writeBack(b: FieldBattle, events: BattleEvent[]) {
  const engine = b.engine;
  const firstFoe = b.members.map(refOf).find((u): u is Foe => !!u && 'kind' in u);
  const firstHero = b.members.map(refOf).find((u): u is Npc => !!u && !('kind' in u));
  const refs = new Map(b.members.map((m) => [m.unit, refOf(m)]));
  for (const m of [...b.members]) {
    const ref = refs.get(m.unit);
    if (!ref) continue;
    const u = [...engine.heroes, ...engine.foes].find((u) => u.id === m.unit);
    if ('kind' in ref) {
      if (Object.hasOwn(engine.slain, m.unit)) {
        const killer = refs.get(engine.slain[m.unit] ?? m.hitBy ?? '');
        const by = killer && !('kind' in killer) ? killer : firstHero;
        if (by) killFoe(ref, by, () => roll(engine));
        delete ref.fieldBattleKey;
        delete engine.slain[m.unit];
        if (u) leaveWorldBattle(engine, u);
        b.members.splice(b.members.indexOf(m), 1);
      } else if (u && !u.corpse) {
        const lost = Math.round(Math.max(0, m.from - u.hp / u.max) * ref.max);
        ref.hp = Math.max(1, ref.hp - Math.max(0, lost - m.applied));
        m.applied = Math.max(m.applied, lost);
      }
    } else {
      const lastUnit = u ?? events.findLast((e) => e.snap.heroes.some((u) => u.id === m.unit))?.snap.heroes.find((u) => u.id === m.unit);
      const uses = lastUnit ? armUses(lastUnit) : m.relic ?? 0, knocks = lastUnit?.knocks ?? m.knocks ?? 0;
      wearHeld(ref, fightKey(ref), uses - (m.relic ?? 0), knocks - (m.knocks ?? 0));
      if (uses) m.relic = uses;
      if (knocks) m.knocks = knocks;
      const before = bodyRatio(ref.body);
      hurtBody(ref.body, m.from - (u ? Math.max(1, u.hp) / u.max : 0) - m.applied);
      const lost = before - bodyRatio(ref.body);
      if (lost > 0) {
        m.applied += lost;
        ref.scaredUntil = G.mins + 1440 * 2;
        addDecal(ref.x, ref.y, 'blood', 2880);
      }
      if (!u) {
        const source = refs.get(m.hitBy ?? '');
        const foe = source && 'kind' in source ? source : firstFoe;
        if (foe) npcDie(ref, `${foe.name}에게 당해`, false, true);
        b.members.splice(b.members.indexOf(m), 1);
      } else if (u.savedBy) {
        const saver = refs.get(u.savedBy);
        if (saver && !('kind' in saver)) thankSaver(ref, saver.id);
        delete u.savedBy;
      }
    }
    m.worldHp = hpRatio(ref);
  }
}

/** 세계가 2분 갈 때 판마다 다음 라운드 하나만 처리한다. */
export function stepFieldBattles() {
  for (const b of G.fieldBattles?.slice() ?? []) {
    if (b.lastTick === G.tick) continue;
    b.lastTick = G.tick;
    removeAbsent(b);
    const engine = b.engine;
    if (!engine.heroes.length || !engine.foes.length) { endFieldBattle(b); continue; }
    readMapHealth(b);
    startWorldRound(engine);
    while (!engine.outcome && (actor(engine) || engine.ask)) {
      if (!engine.ask && engine.heroes.some((u) => u.door) && canFlee(engine)) act(engine, { kind: 'retreat' });
      else autoAct(engine);
    }
    const events = drain(engine);
    mapStrikes(b, events);
    writeBack(b, events);
    footage.set(b, events);
    removeAbsent(b);
    if (engine.outcome || !engine.heroes.length || !engine.foes.length) {
      if (engine.outcome === 'fled') {
        for (const m of b.members) {
          const ref = refOf(m);
          if (ref && !('kind' in ref)) {
            ref.key = 'flee2';
            ref.fieldRetreat = true;
          }
        }
      }
      endFieldBattle(b);
    }
  }
}

