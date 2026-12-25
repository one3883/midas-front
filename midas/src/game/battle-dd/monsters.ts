// 적과 편성. 자료 줄(monsterRows.ts)에 이름·그림(bestiary.ts)을 입혀 기술표로 읽는다.
import { BEASTS } from './bestiary';
import { MASH_ROWS, MONSTER_ROWS } from './monsterRows';
import type { FoeRules, Kind, Profile, Skill } from './roster';

type Raw = Omit<FoeRules, 'brain'> & { size: Profile['size']; hp: number; dodge: number; prot: number; spd: number; res: number[]; kinds: Kind[]; ai: FoeRules['brain']; skills: (Partial<Skill> & Pick<Skill, 'id' | 'launch' | 'side' | 'ranks' | 'acc' | 'fx'>)[] };
export interface Look { name: string; art: string; tint: number; skills: Record<string, string> }
export const LOOKS = new Map<string, Look>(BEASTS.trim().split('\n').map((row) => {
  const [base, name, art, skills] = row.split('|');
  const [file, tint] = art.split('~');
  return [base, { name: `[임시] ${name}`, art: file, tint: Number(tint ?? 0), skills: Object.fromEntries(skills.split(',').filter(Boolean).map((x) => x.split('='))) }];
}));

function readFoe(base: string, stage: string, text: string): Profile {
  const { size, hp, dodge, prot, spd, res, kinds, ai, skills, ...rules } = JSON.parse(text) as Raw;
  const look = LOOKS.get(base)!;
  const [stun, blight, bleed, move, debuff] = res;
  return {
    key: `${base}_${stage}`, base, name: look.name, art: look.art, size, kinds, hp, dodge, prot, spd, crit: 0, dmg: [0, 0], move: [1, 1],
    res: { stun, blight, bleed, move, debuff }, foe: { ...rules, brain: ai },
    skills: skills.map((s) => ({ dmg: 0, crit: 0, ...s, name: `[임시] ${look.skills[s.id]}` })),
  };
}
/** 열쇠는 `원작 이름_단계`. 단계 A·B·C는 1·3·5단계, D는 6단계, E는 끝없는 어둠에서 나오는 것 */
export const FOES: Record<string, Profile> = {};
for (const row of MONSTER_ROWS.trim().split('\n')) {
  const [base, stages, text] = row.split('|');
  [...stages].forEach((stage, i) => {
    const one = text.replace(/<([^<>]*)>/g, (_, v: string) => v.split('~')[i]).replaceAll('_*"', `_${stage}"`);
    FOES[`${base}_${stage}`] = readFoe(base, stage, one);
  });
}
/** 이들만 남으면 시간 끌기를 훨씬 빨리 벌한다 (원작 accelerate_stall_penalty) */
export const RUSHED = new Set('carrion_eater collector_protect collector_shaman crone fishman_shaman fungal_artillery madman maggot octotank skeleton_arbalist skeleton_common skeleton_courtier skeleton_militia spider_webber swine_drummer swine_skiver'.split(' '));
/** 짧은 이름 (첫 단계) */
const SHORT = { cutter: 'brigand_cutthroat', bowman: 'brigand_fusilier', chief: 'brigand_blood', dog: 'rabid_dog', zealot: 'madman', brawler: 'cultist_brawler', acolyte: 'cultist_witch', coiler: 'spider_webber', viper: 'spider_spitter' };
for (const [k, base] of Object.entries(SHORT)) FOES[k] = FOES[`${base}_A`];

// ── 싸울 곳과 편성 ──
/** stall은 싸움을 오래 끌 때 오는 지원군 */
export type FightKind = 'hall' | 'room' | 'boss' | 'stall';
export interface Mash { w: number; foes: string[] }
export interface Place { id: string; name: string; backdrop: string; levels: number[] }
export const PLACES: Place[] = [
  { id: 'weald', name: '[임시] 숲', backdrop: 'forest', levels: [1, 3, 5] },
  { id: 'crypts', name: '[임시] 묻힌 방들', backdrop: 'prison', levels: [1, 3, 5] },
  { id: 'warrens', name: '[임시] 땅굴', backdrop: 'sewer', levels: [1, 3, 5] },
  { id: 'cove', name: '[임시] 물가 굴', backdrop: 'lake', levels: [1, 3, 5] },
  { id: 'town', name: '[임시] 불타는 마을', backdrop: 'plaza', levels: [6] },
  { id: 'deep1', name: '[임시] 끝의 굴 첫째', backdrop: 'mine', levels: [6] },
  { id: 'deep2', name: '[임시] 끝의 굴 둘째', backdrop: 'quarry', levels: [6] },
  { id: 'deep3', name: '[임시] 끝의 굴 셋째', backdrop: 'moat', levels: [6] },
  { id: 'deep4', name: '[임시] 끝의 굴 바닥', backdrop: 'plateau', levels: [6] },
];
const STAGE: Record<number, string> = { 1: 'A', 3: 'B', 5: 'C', 6: 'D' };
const TABLE = new Map<string, Mash[]>();
const put = (place: string, lv: number, kind: string, mash: Mash) => { const k = `${place}.${lv}.${kind}`; TABLE.set(k, [...TABLE.get(k) ?? [], mash]); };
for (const row of MASH_ROWS.trim().split('\n')) {
  const [place, lv, kind, w, foes] = row.split('|');
  put(place, Number(lv), kind, { w: Number(w), foes: foes.split(' ') });
}
// 어디에나 드물게 나타나는 둘. 원작에서는 짐이 찼을 때와 제단에 불빛을 바쳤을 때 나온다
for (const p of PLACES) for (const lv of p.levels) if (lv < 6) for (const x of ['collector', 'shambler']) put(p.id, lv, 'boss', { w: 1, foes: [`${x}_${STAGE[lv]}`] });
export const mashesOf = (place: string, lv: number, kind: FightKind): readonly Mash[] => TABLE.get(`${place}.${lv}.${kind}`) ?? [];

/** 어디로 나서나. boss는 그곳 두목 가운데 몇째인지(없으면 두목 없이), solo는 한 가지 적하고만 붙어 보기 */
export interface Course { place: string; level: number; boss?: number; solo?: string }
export const HOME: Course = { place: 'weald', level: 1 };
export const placeOf = (c: Course) => PLACES.find((p) => p.id === c.place)!;
/** 한 번 나서면 치르는 싸움 */
export function planOf(c: Course): FightKind[] {
  const small = (['hall', 'hall', 'room', 'hall', 'room'] as const).map((k): FightKind => (mashesOf(c.place, c.level, k).length ? k : 'room')).filter((k) => mashesOf(c.place, c.level, k).length);
  return c.boss === undefined ? small : [...small.slice(0, 4), 'boss'];
}
/** 두목 무리의 이름: 이름표가 될 만한 적 (가장 체력이 많은, 스스로 움직이는 적) */
export function leaderOf(foes: readonly string[]): Profile {
  return foes.map((k) => FOES[k]).sort((a, b) => Number(b.foe!.brain.extra !== undefined || b.foe!.turns !== 0) - Number(a.foe!.brain.extra !== undefined || a.foe!.turns !== 0) || b.hp - a.hp)[0];
}
/** 혼자 세워도 싸움이 되는 적 */
export const soloable = (p: Profile) => p.foe!.turns !== 0 && p.skills.length > 0 && !p.foe!.caged;
