// 장신구와 불빛. 자료 줄(trinkets.ts)을 읽어 두고, 지금 조건이 맞는 효과만 더해 준다. 규칙(engine.ts)과 화면이 함께 쓴다.
import type { Kind, Stat } from './roster';
import { TRINKET_ROWS } from './trinkets';

export type CondKind = 'light>' | 'light<' | 'hp<' | 'hp>' | 'rank' | 'first' | 'later' | 'door' | 'ranged' | 'melee'
  | 'vs' | 'foes' | 'vsMark' | 'vsBlight' | 'vsBig' | 'marked' | 'arm' | 'camp' | 'gaze';
export interface Cond { k: CondKind; n: number; kind?: Kind }
export interface GearFx { stat: Stat; n: number; if?: Cond }
export interface Trinket { id: string; name: string; rank: string; who: string; limit: number; fx: GearFx[] }
/** 한 사람이 끼울 수 있는 수 */
export const SLOTS = 2;
/** 등급: [자료 이름, 화면 이름] */
export const RANKS: readonly (readonly [string, string])[] = [
  ['very_common', '[임시] 아주 흔함'], ['common', '[임시] 흔함'], ['uncommon', '[임시] 드묾'], ['rare', '[임시] 귀함'], ['very_rare', '[임시] 아주 귀함'],
  ['ancestral', '[임시] 옛 주인'], ['trophy', '[임시] 전리품'], ['special', '[임시] 별난 것'], ['kickstarter', '[임시] 기념품'],
];

function readFx(s: string): GearFx {
  const m = /^([a-zA-Z]+)([+-][\d.]+)(?:@(.+))?$/.exec(s);
  if (!m) throw Error(`장신구 효과를 읽지 못함: ${s}`);
  const [, stat, n, c] = m;
  const fx: GearFx = { stat: stat as Stat, n: Number(n) };
  if (!c) return fx;
  const [, k, v] = /^(light[<>]|hp[<>]|[a-zA-Z]+)=?(.*)$/.exec(c)!;
  fx.if = /^\d+$/.test(v) ? { k: k as CondKind, n: Number(v) } : { k: k as CondKind, n: 0, ...(v ? { kind: v as Kind } : {}) };
  return fx;
}
/** 원작에서 갈래가 하나뿐인 등급은 한데 모아 보인다 */
const RANK: Record<string, string> = { ancestral_shambler: 'ancestral', crow: 'special', madman: 'special', collector: 'special', darkest_dungeon: 'special', courtier: 'special' };
export const TRINKETS: Trinket[] = TRINKET_ROWS.trim().split('\n').map((row) => {
  const [id, name, rank, who, limit, fx] = row.split('|');
  return { id, name: `[임시] ${name}`, rank: RANK[rank] ?? rank, who, limit: Number(limit), fx: fx.split(' ').map(readFx) };
});
export const trinketOf = (id: string) => TRINKETS.find((t) => t.id === id);

/** 시험판에 그 규칙이 없어 하는 일이 없는 효과 (길 살피기·함정·병·굶주림·경험·야영) */
const IDLE = new Set<Stat>(['scout', 'xp', 'trapRes', 'diseaseRes', 'starve', 'starveStress', 'campStress', 'modeStress']);
export const isIdle = (f: GearFx) => IDLE.has(f.stat) || f.if?.k === 'camp' || f.if?.k === 'gaze';

/** 네 사람의 장신구 [칸][자리] 가운데 who가 id를 더 끼울 수 있나. 못 하면 까닭 */
export function gearBlock(worn: readonly (readonly string[])[], mine: readonly string[], who: string, t: Trinket): string | null {
  if (t.who && t.who !== who) return '[임시] 다른 사람 것';
  if (mine.includes(t.id)) return '[임시] 이미 끼웠다';
  if (t.limit && worn.flat().filter((id) => id === t.id).length >= t.limit) return '[임시] 다른 사람이 끼고 있다';
  if (mine.length >= SLOTS) return '[임시] 두 개까지만 끼운다';
  return null;
}

// ── 불빛: 원작 shared/rules.json의 darkness 표 ──
export interface Light { over: number; stress: number; foeAcc: number; foeDmg: number; foeCrit: number; crit: number; dodge: number; foeSurprised: number; usSurprised: number }
const LIGHTS: Light[] = [
  { over: 75, stress: 0, foeAcc: 0, foeDmg: 0, foeCrit: 0, crit: 0, dodge: 4, foeSurprised: 25, usSurprised: 0 },
  { over: 50, stress: 10, foeAcc: 0, foeDmg: 0, foeCrit: 1, crit: 0, dodge: 2.5, foeSurprised: 15, usSurprised: 0 },
  { over: 25, stress: 20, foeAcc: 5, foeDmg: 10, foeCrit: 2, crit: 1, dodge: 0, foeSurprised: 10, usSurprised: 15 },
  { over: 0, stress: 30, foeAcc: 10, foeDmg: 15, foeCrit: 3, crit: 2, dodge: 0, foeSurprised: 5, usSurprised: 25 },
  { over: -1, stress: 40, foeAcc: 12.5, foeDmg: 25, foeCrit: 5, crit: 3, dodge: 0, foeSurprised: 0, usSurprised: 40 },
];
export const lightOf = (light: number) => LIGHTS.find((x) => light > x.over)!;
/** 편성 화면에서 고르는 밝기 */
export const LIGHT_PICKS: readonly (readonly [number, string])[] = [[100, '[임시] 환함'], [60, '[임시] 흐릿함'], [40, '[임시] 어둑함'], [20, '[임시] 어두움'], [0, '[임시] 캄캄함']];
