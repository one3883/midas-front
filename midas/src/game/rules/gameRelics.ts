import entries from '../../../data/codex/relics.json';
import materials from '../../../data/codex/materials.json';
import { isIdle, TRINKETS, type GearFx, type Trinket } from '../battle-dd/gear';
import { HEROES, type Fx, type Skill } from '../battle-dd/roster';
import { gearText, skillText } from '../battle-dd/words';
import { relicAwake, type RelicOwner } from './relicWear';

export const RELIC_ICON_COLS = 32;
const ranks = [1, 2, 3, 4];
const effects: Readonly<Partial<Record<string, Fx>>> = {
  provision: { to: 'it', do: 'healPct', n: 5 },
  bandage: { to: 'it', do: 'cleanse', dot: 'bleed' },
  antivenom: { to: 'it', do: 'cleanse', dot: 'blight' },
  medicinal_herbs: { to: 'it', do: 'cleanseDebuff' },
  torch: { to: 'me', do: 'dark', n: -25 },
  holy_water: { to: 'it', do: 'buff', turns: 3, buff: { bleedRes: 33, blightRes: 33, diseaseRes: 33, debuffRes: 33 } },
  laudanum: { to: 'it', do: 'cleanse', dot: 'dread' },
};

export interface GameRelic {
  id: string;
  name: string;
  grade: string;
  icon: string;
  desc: string;
  lines: { text: string; idle?: boolean }[];
  gear?: Trinket;
  skill?: Skill;
  /** 싸움 밖에서 하루 한 번 쓴다 (player/fieldRelics.ts) */
  daily?: true;
  /** 무기 칸에 든다 (rules/weapons.ts RELIC_WEAPONS). 주민은 지니지 않는다 */
  weapon?: true;
}

const trinkets = new Map(TRINKETS.map((t) => [t.id, t]));
export const UNUSED_TRINKETS = TRINKETS.filter((t) => t.fx.every(isIdle));
export const PARTLY_IDLE = TRINKETS.filter((t) => t.fx.some(isIdle) && !t.fx.every(isIdle));
// ───────── 게임에서 뺀 장신구 (2026-12-31 사용자 결정, docs/gear-village-plan.md) ─────────
/** 캄캄할 때·경험·음식 효과. 하나라도 붙은 장신구는 통째로 뺀다 */
const cut = (f: GearFx) => (f.if?.k === 'light<' && f.if.n < 40) || ['xp', 'food', 'starve', 'starveStress'].includes(f.stat);
/** 본게임에서 하는 일이 없는 효과: 길 살피기·함정·병 저항과, 야영·응시 자세에서만 나는 것 */
const noUse = (f: GearFx) => isIdle(f) || f.stat === 'diseaseRes' || ['camp', 'gaze'].includes(f.if?.k ?? '');
const helps = (f: GearFx) => (['stressTaken', 'dmgTaken', 'surpriseUs', 'armStress'].includes(f.stat) ? f.n < 0 : f.n > 0);
const retired = (t: Trinket) => t.fx.some(cut) || !t.fx.some((f) => helps(f) && !noUse(f));
export const OMITTED_MATERIALS = materials.filter((e) => e.group === '소모품' && !effects[e.id]);
// ───────── 새 유물 (docs/relic-economy-plan.md 4단계). 아이콘 묶음이 목록 순서라 늘 맨 뒤에 더한다 ─────────
/** 적 하나를 한 차례 쉬게 한다. 명중은 사흘 이슬(95)을 빌린다 */
const daze = (id: string, name: string, icon: string, desc: string, more: Partial<Skill> = {}): GameRelic => {
  const skill: Skill = { id, item: id, name, launch: ranks, ranks, side: 'enemy', acc: 95, crit: 0, dmg: -100, noCrit: true, ranged: true, limit: 1, ...more, fx: [{ to: 'it', do: 'stun' }, ...(more.fx ?? [])] };
  return { id, name, grade: '일반', icon, desc, lines: skillText(skill).map((text) => ({ text })), skill };
};
const daily = (id: string, name: string, grade: string, icon: string, line: string, desc: string): GameRelic => ({ id, name, grade, icon, desc, lines: [{ text: line }], daily: true });
export const SCYTHE = 'thirst_scythe';
/** 뼈조각이 돌려주는 기력은 집 저녁밥(rules/stamina.ts STAMINA_DINNER)과 같다 */
const NEW_RELICS: GameRelic[] = [
  daily('use:wick', '꺼지지 않는 심지', '일반', 't28.15', '하루 한 번, 추운 집을 보온석처럼 하룻밤 데운다', '기름도 심지도 줄지 않는 초. 보온석을 사지 못한 집의 하룻밤을 대신한다.'),
  daily('use:hush_bell', '소리 먹는 방울', '일반', 't28.0', '하루 한 번, 한 시간 동안 발소리가 나지 않는다', '흔들면 둘레의 소리가 사라진다. 등 뒤로 지나가도 기척을 모른다.'),
  daily('use:scent_mask', '냄새 지우는 향', '일반', 't18.8', '하루 한 번, 한 시간 동안 들짐승이 알아채지 못한다', '피우면 사람 냄새가 지워진다. 사람과 뒤틀린 자는 속지 않는다.'),
  daze('use:dazzle', '눈부신 가루', 't62.3', '뿌리면 눈앞이 하얗게 타오른다. 맞은 쪽은 한 차례를 놓친다.'),
  daze('use:cold_bone', '체온을 뺏는 뼈조각', 't58.12', '닿은 몸의 온기를 빨아들여 쥔 사람에게 옮긴다. 빼앗긴 쪽은 한 차례 얼어붙는다.', { el: 'cold', fx: [{ to: 'me', do: 'vigor', n: 10 }] }),
  daily('use:fold_map', '길 접는 지도', '희귀', 't26.1', '하루 한 번, 집으로 돌아간다 (싸움과 던전에서는 못 쓴다)', '접힌 자리를 맞대면 두 곳이 한 곳이 된다. 늘 집 쪽으로만 접힌다.'),
  daily('use:memory_eye', '기억을 비추는 눈알', '희귀', 't58.15', '하루 한 번, 마을이 숨긴 일의 단서 하나를 본다', '오래 들여다보면 남의 밤이 비친다. 얼굴은 끝내 보이지 않는다.'),
  { id: SCYTHE, name: '갈증의 낫', grade: '영웅', icon: 't30.13', weapon: true, desc: '베어 낸 만큼 쥔 사람의 기운을 채운다. 싸움이 끝나면 낫 대신 사람이 굶주린다.',
    lines: [{ text: '양손 무기' }, { text: '준 피해만큼 기력을 채운다' }, { text: '싸움 뒤 크게 배고프다' }] },
];
/** 뺀 장신구까지 모두. 아이콘 묶음의 칸 번호(scripts/pack-game-relics.mjs)와 옛 저장을 옮길 때만 쓴다 */
export const RELIC_SHEET: readonly GameRelic[] = [
  ...entries.flatMap((e): GameRelic[] => {
    const t = trinkets.get(e.id);
    if (!t || t.fx.every(isIdle)) return [];
    return [{ id: e.id, name: e.name, grade: e.grade, icon: e.icon, desc: e.desc,
      lines: t.fx.map((f) => ({ text: gearText(f).text, idle: noUse(f) })),
      gear: { ...t, name: e.name, fx: t.fx.filter((f) => !isIdle(f)) } }];
  }),
  ...materials.flatMap((e): GameRelic[] => {
    const fx = e.group === '소모품' && effects[e.id];
    if (!fx) return [];
    const id = 'use:' + e.id;
    const skill: Skill = {
      id, item: id, name: e.name, launch: ranks, ranks, side: 'self', acc: 0, crit: 0, dmg: 0, limit: 1, fx: [fx],
    };
    return [{ id, name: e.name, grade: '일반', icon: e.icon, desc: e.desc,
      lines: e.effects.slice(0, e.id === 'provision' ? 1 : undefined).map((text) => ({ text })), skill }];
  }),
  ...NEW_RELICS,
];
/** 게임에 나오는 유물. 가공·가게·도감이 모두 이 목록을 읽는다 */
export const GAME_RELICS: readonly GameRelic[] = RELIC_SHEET.filter((r) => !r.gear || !retired(trinkets.get(r.id)!));
const byId = new Map(GAME_RELICS.map((r) => [r.id, r]));
export const gameRelic = (id: string) => byId.get(id);

/** 이 싸움 직업들이 이 장신구를 쓸 수 있나. 직업 전용은 그 직업만 쓴다 (2026-12-31 사용자 결정) */
export const fitsJob = (id: string, jobs: readonly string[]) => {
  const who = gameRelic(id)?.gear?.who;
  return !who || jobs.includes(who);
};
/** 전용 장신구를 쓰는 직업의 이름. 누구나 쓰면 undefined */
export const relicJobName = (id: string) => {
  const who = gameRelic(id)?.gear?.who;
  return who === 'mika' ? '오른팔' : HEROES.find((h) => h.key === who)?.name;
};

/** 장신구를 끼우는 자리. 주민도 같다 (2026-12-31 사용자 결정). 시험판(battle-dd/gear.ts SLOTS)만 원작대로 둘이다 */
export const WORN_SLOTS = 1;

interface Carrier extends RelicOwner {
  relicBag?: string[];
  wornRelics?: string[];
  seenRelics?: string[];
}

export function noteRelic(carrier: Carrier, id: string) {
  const seen = carrier.seenRelics ??= [];
  if (!seen.includes(id)) seen.push(id);
}

export function receiveGameRelic(carrier: Carrier, id: string): boolean {
  if (!gameRelic(id) || carrier.relicBag?.includes(id)) return false;
  (carrier.relicBag ??= []).push(id);
  noteRelic(carrier, id);
  return true;
}

export function wearGameRelic(carrier: Carrier, id: string | null, slot: number): boolean {
  if (!Number.isInteger(slot) || slot < 0 || slot >= WORN_SLOTS) return false;
  const worn = carrier.wornRelics ?? [];
  if (id !== null && (!gameRelic(id)?.gear || !carrier.relicBag?.includes(id) || worn.includes(id))) return false;
  worn[slot] = id ?? '';
  carrier.wornRelics = worn;
  return true;
}

/** 장신구 칸이 둘이던 저장: 앞에 낀 것만 남긴다. 벗은 것은 유물 가방에 그대로 있다 */
export function trimWorn(carrier: Carrier) {
  if ((carrier.wornRelics?.length ?? 0) > WORN_SLOTS) carrier.wornRelics = carrier.wornRelics!.filter(Boolean).slice(0, WORN_SLOTS);
}

/** 싸움에서 힘을 내는 장신구. 직업이 맞지 않으면 낀 채로 쉰다. set = 유물 갑옷에 끼운 것 (rules/relicArms.ts) */
export const battleRelicGear = (carrier: Carrier, jobs: readonly string[], set?: string) => [...new Set([...(carrier.wornRelics?.slice(0, WORN_SLOTS) ?? []), ...(set ? [set] : [])])]
  .flatMap((id) => {
    const gear = carrier.relicBag?.includes(id) && fitsJob(id, jobs) && gameRelic(id)?.gear;
    return gear ? [gear] : [];
  });
export const battleRelicSkills = (carrier: Carrier) => (carrier.relicBag ?? []).flatMap((id) => {
  const skill = relicAwake(carrier, id) ? gameRelic(id)?.skill : undefined;
  return skill ? [skill] : [];
});
