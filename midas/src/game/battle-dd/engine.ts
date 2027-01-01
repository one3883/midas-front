// 대열 전투 규칙 (시험판). 화면·세계·저장을 모른다. 우연은 모두 판 안의 시드 난수로 굴린다.
//
// 다키스트 던전 1의 규칙과 숫자를 따른다 (자세한 표: docs/combat.md 9장):
// - 배열 순서가 곧 칸이다(앞이 1번). 큰 적은 두 칸에서 네 칸까지 차지한다. 죽어 빠지면 뒤가 저절로 당겨진다.
// - 라운드마다 속도 + d8로 차례를 정한다. 첫 라운드에는 어느 한쪽이 기습당할 수 있다.
// - 우리 편은 체력이 0이 되면 죽음의 문턱에 서고, 그 뒤 다칠 때마다 버티기 판정을 한다.
// - 긴장 100이면 붕괴(75%)나 각성(25%), 200이면 심장이 멎는다. 주인공을 따라나선 주민은 그 자리에서 온몸을 바쳐 적을 치거나(giveSelf) 뒤틀려 적이 된다(crossOver).
// - 적은 죽으면 시체로 남아 칸을 막는다(치명타로 죽거나 시체가 없는 적이면 남지 않는다).
// - 적이 기술과 상대를 고르는 법은 자료의 두뇌 줄(roster.ts Want)을 읽어 정한다. 두목마다 따로 짠 코드는 없다.
import { GUARD_USES, wearAfter } from '../rules/relicWear';
import { shockOf, trialOf } from './elements';
import { lightOf, trinketOf, type Cond, type Trinket } from './gear';
import { forgeOf, fullTier, grown, type Tier } from './growth';
import { FOES, HOME, RUSHED, mashesOf, planOf, type Course } from './monsters';
import { heirloomHates, heirloomPrey, heirloomScare, heirloomWilling, QUIRK_SAY } from './heirloom';
import { buffSign } from './words';
import { ARM_SKILL_COST, BETRAY, CRACK, HEROES, LONG, MINDS, type Buffs, type DotKind, type Fx, type Kind, type Mind, type Profile, type Skill, type Stat, type Want } from './roster';

export type Side = 'hero' | 'foe';
export interface Buff { buff: Buffs; turns: number; only?: string; from: 'skill' | 'mind' | 'wound' | 'miss' | 'stun' | 'gentle' }
export interface Unit {
  id: string;
  /** 지금 선 쪽. 홀린 우리 편은 잠시 'foe'가 된다 */
  side: Side;
  /** 본디 우리 편이다 */
  hero: boolean;
  profile: Profile;
  /** 들고 나온 기술 */
  skills: Skill[];
  hp: number;
  max: number;
  stress: number;
  door: boolean;
  /** 마지막으로 문턱에서 나를 치료해 일으킨 우리 편. 끝난 뒤 세계의 기억이 읽는다 */
  savedBy?: string;
  dots: { kind: DotKind; n: number; turns: number }[];
  buffs: Buff[];
  stunned: boolean;
  mark: number;
  /** 젖어 있는 차례 수. 표식처럼 센다 */
  wet: number;
  /** 잠들기까지 남은 차례 수. 다 지나면 잠들어 한 차례를 놓친다 */
  drowsy: number;
  /** 지금 기절이 잠든 것인가 (보이는 말만 다르다) */
  asleep: boolean;
  hide: number;
  riposte: number;
  /** 나를 막아 주는 사람 */
  guard: { by: string; turns: number } | null;
  mind: Mind | null;
  /** 오른팔이 깨어 있다 */
  awake: boolean;
  attackMul?: number; // 세계에서 들어온 전투원의 현재 공격력 배수
  full?: number; // 마을 주인공이 이 싸움에서 쓸 수 있는 배부름
  /** 시체로 남은 라운드. 0이면 산 몸 */
  corpse: number;
  used: Record<string, number>;
  /** 이번 차례에 차례를 쓰지 않는 기술을 이미 썼다 */
  freed: boolean;
  /** 곳의 단계에 의지가 몇 단계 모자라나 */
  short: number;
  /** 심장이 멎어 문턱에 섰다 */
  heart: boolean;
  /** 긴장이 200에 닿으면 심장이 멎는 대신 이 몸으로 뒤틀려 적이 된다. 주인공을 따라나선 주민만 있다 (combat/rowDuel.ts) */
  into?: Profile;
  /** 그때 뒤틀리지 않고 온몸을 바쳐 적을 칠 확률(%). 주인공과의 인연이 정한다 (combat/rowDuel.ts) */
  devote?: number;
  /** 이길 수 없는 적: 무엇에 맞아도 1만 다치고 쓰러지지 않는다 (대본 싸움) */
  tough: boolean;
  gear: Trinket[];
  /** 고를 수 있는 무기와 지금 쥔 것의 차례. 마을 주인공과 유물 무기를 지닌 주민만 있다 (combat/rowDuel.ts) */
  arms?: Arm[];
  arm?: number;
  /** 장신구 조건이 보는 둘레. settle()이 바꿔 준다 */
  at: Around;
  /** 이번 싸움에서 움직인 횟수, 이번 라운드에 움직인 횟수, 기술마다 다시 쓰기까지 남은 차례 */
  acts: number;
  now: number;
  cd: Record<string, number>;
  /** 홀렸다: 홀린 적, 남은 차례, 돌아갈 자리 */
  charm: { by: string; turns: number; at: number } | null;
  /** 이 적에게 붙들려 자리를 못 옮긴다 */
  stuck: string | null;
  /** 못 박혀 제자리에 묶인 차례 수. 스스로도 남이 밀어도 움직이지 않는다 */
  pinned?: number;
  /** 마지막으로 오른팔을 분사한 차례 (acts) */
  jetAt?: number;
  /** 이 적이 가두고 있는 우리 편 (대열에서 빠져 있다) */
  held: Unit | null;
  /** 쥔 유물의 기벽: 다음 차례에 일어난다(due) · 이 싸움에서는 끝났다(done) (heirloom.ts) */
  quirk?: 'due' | 'done';
  /** 첫 번째 사다리에 맞았다: 싸움이 끝날 때까지 방어도 이로운 힘도 붙지 않는다 */
  bare?: true;
  /** 싸움이 끝나면 세계에서 채울 기력. drank면 갈증의 낫이 피를 마셨다 (combat/rowDuel.ts) */
  vigor?: number;
  drank?: true;
}
/** 싸움 중에 골라 쥐는 무기 하나. 쓴 횟수는 Unit.used['arm:<id>']에 있어 되돌리기(retry)도 따라간다. uses를 다 쓰면 그 무기는 더 쥐지 못한다 (2027-01-02 사용자 결정). backup은 나머지를 다 못 쓸 때만 쥔다 */
export interface Arm { id: string; item: string; name: string; dur: number; wear: number; halfWear?: true; rank?: number; uses: number; backup?: true; fresh: ArmForm }
export interface ArmForm { profile: Profile; skills: Skill[] }
const armKey = (a: Arm) => `arm:${a.id}`;
export const armUsed = (u: Unit, a: Arm) => u.used[armKey(a)] ?? 0;
export const armLeft = (u: Unit, a: Arm) => wearAfter(a.dur, armUsed(u, a), a.wear, a.halfWear);
const armGone = (u: Unit, a: Arm) => armUsed(u, a) >= a.uses;
/** 지금 쥘 수 있는 무기들의 순번 */
export const armsReady = (u: Unit): number[] => {
  const ready = (u.arms ?? []).flatMap((a, i) => (armGone(u, a) ? [] : [i])), main = ready.filter((i) => !u.arms![i].backup);
  return main.length ? main : ready;
};
/** 그 무기를 쥔다. 체력·상처·힘은 그대로이고 때리는 값과 기술만 바뀐다 */
export function grip(u: Unit, i: number) {
  u.arm = i;
  ({ profile: u.profile, skills: u.skills } = u.arms![i].fresh);
}
/** 이로운 값을 뺀 나머지. 벗겨진 사람에게는 해로운 것만 붙는다 */
const harmOnly = (buff: Buffs): Buffs => Object.fromEntries(Object.entries(buff).filter(([key, value]) => buffSign({ [key]: value }) < 0));
export interface Around { light: number; round: number; ranks: number[]; foes: Kind[]; cheer: Buffs[]; noHeal: boolean }
export interface Hit { id: string; miss?: boolean; crit?: boolean; dmg?: number; heal?: number; notes: string[]; reflected?: true }
export interface Snap { heroes: Unit[]; foes: Unit[]; round: number; turn: string | null; order: string[]; light: number; aims: number[] }
type EventBody =
  | { t: 'round' }
  | { t: 'surprise'; side: Side }
  | { t: 'turn'; id: string }
  | { t: 'strike'; actor: string; skill?: string; name: string; hostile: boolean; hits: Hit[]; flash?: true }
  | { t: 'dot'; id: string; dmg: number; kind: DotKind }
  | { t: 'heal'; id: string; n: number }
  | { t: 'stress'; list: { id: string; n: number }[] }
  | { t: 'mind'; id: string; good: boolean; name: string }
  | { t: 'say'; id: string; text: string }
  | { t: 'door'; id: string }
  | { t: 'plead'; id: string; text: string }
  | { t: 'speak'; id: string; text: string }
  | { t: 'glow'; id: string }
  | { t: 'devote'; id: string; hits: { id: string; dmg: number }[] }
  | { t: 'twist'; id: string; name: string; /** 적 줄로 넘어갔으면 우리 편이던 때의 번호 */ from?: string }
  | { t: 'rescue'; id: string; say: string[] }
  | { t: 'endure'; id: string }
  | { t: 'death'; id: string }
  | { t: 'change'; id: string }
  | { t: 'ask'; id: string; name: string }
  | { t: 'leave'; id: string; end: PeaceEnd }
  | { t: 'end'; outcome: Outcome };
export type BattleEvent = EventBody & { snap: Snap };
export type Outcome = 'win' | 'lose' | 'fled';
/** 죽지 않고 판에서 빠진 적: 물러났거나(calm) 사로잡혔거나(subdued) 대본에서 달아났다(ran) */
export type PeaceEnd = 'calm' | 'subdued' | 'ran';
/** 말 걸기로 할 수 있는 일 하나. chance는 0~1, why가 있으면 지금은 못 한다 */
export interface Offer { id: string; name: string; note?: string; chance: number; why?: string; end: PeaceEnd; /** 물건을 써서 한다. 화면은 행동 칸이 아니라 아이템 칸에 둔다 */ item?: true }
/** 싸움에 들고 온 물건 한 칸. uses가 비면 지니기만 하는 것 */
export interface BagItem { id: string; name: string; n: number; relic?: true; /** 이 물건으로 하는 일 (Offer.id) */ uses: string[] }
/** 세계에서 넘어온 싸움의 말 걸기. 무엇을 내밀 수 있는지는 세계가 정하고(combat/rowDuel.ts), 판은 주사위만 굴린다 */
export interface Talk {
  who: string;
  /** item을 주면 그 물건을 건네는 것으로 본다. 없으면 알아서 하나 고른다 */
  offers: (b: Battle, t: Unit, item?: string) => Offer[];
  used: (t: Unit, id: string, ok: boolean, item?: string) => void;
  bag: () => BagItem[];
}
/** 대본 싸움 (프롤로그). 평소 싸움에는 없다 */
export interface Script {
  /** 이 사람이 쓰러지면 동료가 남아 있어도 거기서 진다 */
  lead: string;
  /** 이 라운드까지 버티면 끝난다. 이긴 것으로 치고, 이길 수 없는 판이면 진 것으로 친다 */
  rounds?: number;
  unbeatable?: boolean;
  noFlee?: boolean;
  /** 적은 이 사람만 노린다 */
  prey?: string;
  /**
   * 이 사람은 긴장이 200에 닿으면 뒤틀린다. 체력이 0이 되거나 마지막 적이 쓰러지려 해도 긴장이 200까지 차오르며 뒤틀린다.
   * 문턱에 서지 않고, 긴장 100의 붕괴와 각성도 없다 (각성하면 긴장이 45로 내려가 뒤틀릴 까닭이 사라진다).
   * 뒤틀린 몸으로 남은 적과 싸우다가(breakDown), 적이 다 죽거나 제가 쓰러지기 직전이면 lead에게 달려든다(turnOnLead)
   */
  breaks?: { who: string; say: string; into: Profile; /** 적들이 하는 말 */ cries?: Cries; /** 그때 끼어들어 lead 대신 맞고 함께 싸울 사람. 없으면 거기서 진다 */ rescue?: Rescue };
}
/** 적이 하는 말: 그 원작 적이 있으면 그 입으로, 없으면 아직 말하지 않은 다른 적이 한다. 한 사람이 한 번에 두 마디를 하지 않는다 */
export type Cry = [base: string, text: string];
/** 동료가 뒤틀렸을 때, 적이 처음 쓰러졌을 때, 구하러 온 사람을 보고 달아날 때 */
export interface Cries { twist: Cry[]; fall: Cry[]; run: Cry[] }
export interface Rescue { unit: Unit; /** 남은 체력의 몫 */ ratio: number; /** 설 자리 (0부터) */ at: number; say: string[] }
/** 구하러 온 순간의 판. 지면 여기서 다시 싸운다 (retry) */
interface Checkpoint { heroes: [Unit, Unit][]; foe: [Unit, Unit]; light: number }
export interface Battle {
  /** 세계 턴이 다음 라운드를 열 때까지 기다린다. */
  worldRounds?: true;
  rng: number;
  heroes: Unit[];
  foes: Unit[];
  round: number;
  queue: { id: string; v: number }[];
  turn: string | null;
  outcome: Outcome | null;
  retreats: number;
  /** 물러날 수 없는 판 */
  noRetreat?: true;
  /** 시간 끌기: 적이 얼마 안 남았는데 때리지 않고 보낸 라운드 */
  stall: number;
  /** 지난 라운드에도 벌이 빠른 적만 남아 있었다 */
  rushed: boolean;
  /** 이번 라운드에 우리가 쓴, 피해를 주는 기술 */
  attacks: number;
  course: Course | null;
  /** 방금 무너진 사람이 일을 냈다. 다음 우리 차례는 조용하다 */
  uproar: boolean;
  surprised: Side | null;
  light: number;
  events: BattleEvent[];
  hold: EventBody[] | null;
  /** 다음에 나올 적의 번호 */
  next: number;
  /** 이 싸움에 나온 적 이름. 두목이 죽으면 함께 죽는 적이 본다 */
  seen: string[];
  /** 적이 칠 자리로 가리킨 우리 칸 */
  aims: number[];
  /** 마지막에 쓴 기술과 마지막에 다친 적 (덤 차례가 본다) */
  last: string;
  lastHurt: string;
  /** 이번 라운드 끝의 덤 차례를 마쳤다 */
  closed: boolean;
  /** 누가 맞을지 우리가 골라야 한다 */
  ask: { by: string; skill: string } | null;
  talk: Talk | null;
  /** 죽지 않고 빠진 적 */
  left: Record<string, PeaceEnd>;
  /** 죽은 적을 쓰러뜨린 사람. 피와 독으로 죽었으면 null */
  slain: Record<string, string | null>;
  script: Script | null;
  /** 대본의 그 사람이 방금 무너졌다. 하던 일이 끝나는 대로 뒤틀린다 */
  breaking?: true;
  /** 뒤틀린 그 사람이 아직 우리 줄에서 적과 싸운다. 스스로 움직이고, 그동안 다른 우리 편은 차례가 없다 */
  rampage?: string;
  /** 뒤틀린 그 사람에게 적이 처음 쓰러졌을 때의 말을 했다 */
  cried?: true;
  /** 그 사람이 뒤틀려 적으로 선 번호 */
  broke?: string;
  /** 긴장이 200에 닿은 사람들. 하던 일이 끝나는 대로 몸을 바치거나 뒤틀린다 (settleSnap) */
  snapping?: string[];
  /** 긴장 200에서 온몸을 바치고 굳은 우리 편의 번호 */
  devoted?: string[];
  /** 뒤틀려 적이 된 우리 편: 우리 편이던 때의 번호 → 적으로 선 몸 */
  turned?: Record<string, Unit>;
  /** 구하러 온 사람이 있으면 그 순간 */
  save?: Checkpoint;
  /** 대본이 정한 라운드를 다 채워 끝났다 */
  ranOut: boolean;
}

/** 원작 shared/rules.json의 숫자. 밝기에 따라 달라지는 것은 gear.ts의 표에 있다 */
export const RULES = {
  hitCap: 95, hidden: 5, healCrit: 12, healCritAll: 5, critMult: 1.5, corpseRounds: 4, ranks: 4,
  foeCrit: { self: 10, other: 5, otherChance: 50 },
  heroCrit: { self: 3, other: 3, otherChance: 25 },
  killCalm: { n: 3, chance: 50 },
  door: { self: 8, selfAgain: 4, other: 4, otherAgain: 2, otherChance: 25, resist: 67, resistMax: 87 },
  heroDeath: { n: 12, chance: 50 }, passStress: 5, retreat: 70, retreatStep: 5, retreatStress: 20,
  virtue: 25, devote: [15, 25], virtueMin: 1, virtueMax: 95, calmTo: 45, talk: 20, critFx: 20, stunGuard: 50, bark: 6, missAcc: 4,
  surprise: 10, surpriseMax: 65, gentle: -30,
  stall: { heroes: 3, foes: 2, acts: 2, rounds: 3, call: 4, stress: 5 },
  food: 12, foodMax: 4, foodHeal: 5,
} as const;
const DOOR: Buffs = { acc: -10, dmg: -25, spd: -5, stressTaken: 33 };
/** 의지가 곳의 단계보다 모자란 만큼: 나설 때의 긴장, 받는 긴장 %, 붕괴할 확률 % (원작 effectiveDifficulty 표) */
const SHORT = { start: [0, 20, 30, 40, 50, 60, 70], stress: [0, 25, 50, 75, 100, 125, 150], fall: [0, 5, 10, 15, 20, 25, 33] };
/** 심장이 멎었다 살아난 뒤. 원작 자료에 받는 긴장이 줄어드는 것으로 적혀 있어 그대로 둔다 */
const HEART: Buffs = { acc: -3, dmg: -10, spd: -2, stressTaken: -15 };
const WOUND: Buffs = { acc: -2, dmg: -5, spd: -1, stressTaken: 10 };

export function roll(b: { rng: number }): number {
  b.rng = (b.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(b.rng ^ (b.rng >>> 15), 1 | b.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
type Dice = { rng: number };
const pct = (b: Dice, p: number) => roll(b) * 100 < p;
const between = (b: Dice, lo: number, hi: number) => lo + Math.floor(roll(b) * (hi - lo + 1));
const pick = <T>(b: Dice, list: readonly T[]): T => list[Math.floor(roll(b) * list.length)];
/** 비중대로 하나 고른다 */
function weighted<T>(b: Dice, list: readonly T[], weight: (x: T) => number): T {
  let r = roll(b) * list.reduce((n, x) => n + weight(x), 0);
  return list.find((x) => (r -= weight(x)) < 0) ?? list[list.length - 1];
}
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export function mkUnit(profile: Profile, side: Side, i: number, skills = profile.skills): Unit {
  const u = bareUnit(profile, side, i, skills);
  if (profile.arms) {
    const fit = (p: Profile): ArmForm => ({ profile: { ...profile, ...p, arms: undefined }, skills: skills.map((s) => p.skills.find((x) => x.id === s.id) ?? s) });
    u.arms = profile.arms.map((a) => ({ ...a, fresh: fit(a.fresh) }));
    grip(u, bestArm(u));
  }
  return u;
}
const bareUnit = (profile: Profile, side: Side, i: number, skills: Skill[]): Unit => ({
  id: `${side}${i}`, side, hero: side === 'hero', profile, skills, hp: profile.hp, max: profile.hp, stress: 0, door: false, dots: [], buffs: [], stunned: false,
  mark: 0, wet: 0, drowsy: 0, asleep: false, hide: 0, riposte: 0, guard: null, mind: null, awake: false, corpse: 0, used: {}, freed: false,
  short: 0, heart: false, tough: false, gear: profile.worldGear ?? [], at: { light: 100, round: 0, ranks: [i + 1], foes: [], cheer: [], noHeal: false },
  acts: 0, now: 0, cd: {}, charm: null, stuck: null, held: null,
});

export const lineOf = (b: Battle, side: Side) => (side === 'hero' ? b.heroes : b.foes);
export const unitOf = (b: Battle, id: string | null) => [...b.heroes, ...b.foes].find((u) => u.id === id);
/** 그 사람이 선 칸. 큰 적은 여러 칸 */
export function ranksIn(line: readonly Unit[], u: Unit): number[] {
  const start = 1 + line.slice(0, line.indexOf(u)).reduce((n, x) => n + x.profile.size, 0);
  return Array.from({ length: u.profile.size }, (_, i) => start + i);
}
export const rankOf = (b: Battle, u: Unit) => ranksIn(lineOf(b, u.side), u)[0];
const living = (b: Battle, side: Side) => lineOf(b, side).filter((u) => !u.corpse);
/** 적의 이름. 시체는 시체로 친다 */
const baseOf = (u: Unit) => (u.corpse ? (u.profile.size > 1 ? 'corpse_large' : 'corpse') : u.profile.base);
const sizeOf = (line: readonly Unit[]) => line.reduce((n, u) => n + u.profile.size, 0);
const here = (b: Battle, u: Unit) => lineOf(b, u.side).includes(u);
const others = (b: Battle, u: Unit) => lineOf(b, u.side).filter((x) => x !== u && !x.corpse);
export const actor = (b: Battle): Unit | null => {
  const u = b.outcome ? undefined : unitOf(b, b.turn);
  return u?.side === 'hero' ? u : null;
};
/** 지금 고를 수 있는 기술 (오른팔이 깨어 있으면 달라진다) */
export const skillsOf = (u: Unit) => u.skills.filter((s) => !s.mode || (s.mode === 'awake') === u.awake);
/** 기술과 상대를 주면 거기에 걸린 장신구 효과까지 센다 */
export function stat(u: Unit, s: Stat, skill?: Skill, other?: Unit): number {
  if (u.corpse) return s === 'dodge' ? u.profile.foe?.corpse?.[1] ?? -20 : 0;
  const p = u.profile;
  const l = lightOf(u.at.light);
  const hero = u.hero;
  const base = s === 'dodge' ? p.dodge + (hero ? l.dodge : 0) : s === 'prot' ? p.prot : s === 'spd' ? p.spd : s === 'crit' ? p.crit + (hero ? l.crit : l.foeCrit)
    : s === 'acc' ? (hero ? 0 : l.foeAcc) : s === 'dmg' ? (hero ? 0 : l.foeDmg) : s === 'stressTaken' ? (hero ? l.stress : 0)
    : s === 'stunRes' ? p.res.stun : s === 'bleedRes' ? p.res.bleed : s === 'blightRes' ? p.res.blight : s === 'moveRes' ? p.res.move : s === 'debuffRes' ? p.res.debuff : s === 'diseaseRes' ? p.res.disease ?? 0 : 0;
  const sum = base + u.buffs.reduce((n, x) => n + (!x.only || x.only === skill?.id ? x.buff[s] ?? 0 : 0), 0) + (u.door ? DOOR[s] ?? 0 : 0) + u.at.cheer.reduce((n, x) => n + ((u.bare ? harmOnly(x) : x)[s] ?? 0), 0) + gearStat(u, s, skill, other);
  return u.bare && s === 'prot' ? Math.min(0, sum) : sum;
}
function gearStat(u: Unit, s: Stat, skill?: Skill, other?: Unit): number {
  let n = 0;
  // 최대 체력을 정할 때는 제 몸의 체력을 잣대로 삼아 오르내리지 않게 한다
  const part = (u.hp / (s === 'maxHp' ? u.profile.hp : u.max)) * 100;
  for (const t of u.gear) for (const f of t.fx) if (f.stat === s && (!f.if || holds(u, f.if, part, skill, other))) n += f.n;
  return n;
}
function holds(u: Unit, c: Cond, part: number, skill?: Skill, other?: Unit): boolean {
  const foe = other && other.side !== u.side && !other.corpse ? other : undefined;
  switch (c.k) {
    case 'light>': return u.at.light > c.n;
    case 'light<': return u.at.light < c.n;
    case 'hp<': return part < c.n;
    case 'hp>': return part > c.n;
    case 'rank': return u.at.ranks.includes(c.n);
    case 'first': return u.at.round === 1;
    case 'later': return u.at.round > 1;
    case 'door': return u.door;
    case 'ranged': return skill?.side === 'enemy' && !!skill.ranged;
    case 'melee': return skill?.side === 'enemy' && !skill.ranged;
    case 'vs': return !!foe && foe.profile.kinds.includes(c.kind!);
    case 'foes': return u.at.foes.includes(c.kind!);
    case 'vsMark': return !!foe && foe.mark > 0;
    case 'vsBlight': return !!foe && foe.dots.some((d) => d.kind === 'blight');
    case 'vsBig': return (foe?.profile.size ?? 1) > 1;
    case 'marked': return u.mark > 0;
    case 'arm': return true;
    case 'camp': case 'gaze': return false;
  }
}
function setMax(u: Unit) {
  if (!u.hero && !u.profile.worldGear?.length) return;
  u.max = Math.max(1, Math.round(u.profile.hp * (1 + ((u.mind && !u.mind.good ? -10 : 0) + gearStat(u, 'maxHp')) / 100)));
  u.hp = Math.min(u.hp, u.max);
}
/** 칸·라운드·남은 적이 바뀔 때마다 장신구와 적의 북돋움이 보는 둘레를 맞춘다 */
function settle(line: readonly Unit[], foes: readonly Unit[], light: number, round: number) {
  const alive = foes.filter((x) => !x.corpse);
  const kinds = alive.flatMap((x) => x.profile.kinds);
  const noHeal = alive.some((x) => x.profile.foe?.noHeal);
  const mates = line.filter((x) => !x.corpse);
  for (const u of line) {
    const cheer = mates.flatMap((x) => (x !== u && x.profile.foe?.cheer ? [x.profile.foe.cheer] : []));
    const pal = u.profile.foe?.pal;
    if (pal && mates.some((x) => x.profile.base === pal.who)) cheer.push(pal.buff);
    u.at = { light, round, ranks: ranksIn(line, u), foes: kinds, cheer, noHeal };
    setMax(u);
  }
}
function settleAll(b: Battle, round = b.round) {
  settle(b.heroes, b.foes, b.light, round);
  settle(b.foes, [], b.light, round);
}

export function battleSnapshot(b: Battle): Snap {
  // 기술표는 바뀌지 않으므로 함께 쓰고, 나머지만 떠 놓는다
  const copy = (u: Unit): Unit => ({ ...u, dots: u.dots.map((d) => ({ ...d })), buffs: u.buffs.map((x) => ({ ...x })), used: { ...u.used }, held: u.held && { ...u.held } });
  return { heroes: b.heroes.map(copy), foes: b.foes.map(copy), round: b.round, turn: b.turn, order: b.queue.map((x) => x.id), light: b.light, aims: [...b.aims] };
}
function emit(b: Battle, e: EventBody) {
  if (b.hold) b.hold.push(e);
  else b.events.push({ ...e, snap: battleSnapshot(b) });
}
export const drain = (b: Battle) => b.events.splice(0);

export function newBattle(seed: number, party: Unit[], foes: readonly (string | Profile)[], opts: { surprise?: boolean; light?: number; heroHp?: Readonly<Record<string, number>>; course?: Course; talk?: Talk; script?: Script; /** 적마다 남은 체력 비율 */ foeHp?: number[]; worldRounds?: true; noRetreat?: true } = {}): Battle {
  const b: Battle = {
    rng: seed | 0, heroes: party, foes: [], round: 0, queue: [], turn: null, outcome: null,
    retreats: 0, stall: 0, rushed: false, attacks: 0, course: opts.course ?? null, uproar: false, surprised: null, light: opts.light ?? 100, events: [], hold: null,
    next: 0, seen: [], aims: [], last: '', lastHurt: '', closed: true, ask: null,
    talk: opts.talk ?? null, left: {}, slain: {}, script: opts.script ?? null, ranOut: false,
  };
  if (opts.worldRounds) b.worldRounds = true;
  if (opts.noRetreat) b.noRetreat = true;
  for (const u of party) Object.assign(u, { acts: 0, now: 0, charm: null, stuck: null, pinned: 0, jetAt: undefined } satisfies Partial<Unit>);
  for (const k of foes) enlist(b, typeof k === 'string' ? FOES[k] : k, b.foes.length);
  // 체력을 함께 쓰는 적은 모두의 체력을 합쳐 하나로 쓴다
  for (const u of b.foes) if (u.profile.foe!.share) u.max = b.foes.filter((x) => x.profile.foe!.share === u.profile.foe!.share).reduce((n, x) => n + x.profile.hp, 0);
  b.foes.forEach((u, i) => { u.hp = Math.max(1, Math.round(u.max * (opts.foeHp?.[i] ?? 1))); });
  if (b.script?.unbeatable) for (const u of b.foes) u.tough = true;
  if (b.foes.some((u) => u.profile.foe!.dark)) b.light = 0;
  const restoreGearHealth = () => {
    for (const u of b.heroes) {
      const ratio = opts.heroHp?.[u.id];
      if (u.profile.worldGear?.length && ratio !== undefined) u.hp = Math.max(1, Math.round(u.max * ratio));
    }
    b.foes.forEach((u, i) => {
      if (u.profile.worldGear?.length) u.hp = Math.max(1, Math.round(u.max * (opts.foeHp?.[i] ?? 1)));
    });
  };
  settleAll(b, 1);
  restoreGearHealth();
  if (opts.surprise !== false) {
    const l = lightOf(b.light);
    const all = (s: Stat) => b.heroes.reduce((n, u) => n + stat(u, s), 0);
    const some = (k: 'alert' | 'ambush' | 'noAmbush') => b.foes.some((u) => u.profile.foe![k]);
    const cap = (n: number) => Math.min(RULES.surpriseMax, n);
    // 끝의 굴에서는 누구도 기습하지 못한다
    if (some('ambush')) b.surprised = 'hero';
    else if (b.course?.place.startsWith('deep')) b.surprised = null;
    else if (!some('alert') && pct(b, cap(RULES.surprise + l.foeSurprised + all('surpriseFoe')))) b.surprised = 'foe';
    else if (!some('noAmbush') && pct(b, cap(RULES.surprise + l.usSurprised + all('surpriseUs')))) b.surprised = 'hero';
    if (b.surprised) {
      if (b.surprised === 'hero') for (let i = b.heroes.length - 1; i > 0; i--) {
        const j = Math.floor(roll(b) * (i + 1));
        [b.heroes[i], b.heroes[j]] = [b.heroes[j], b.heroes[i]];
      }
      settleAll(b, 1);
      restoreGearHealth();
      emit(b, { t: 'surprise', side: b.surprised });
    }
  }
  if (!b.worldRounds) advance(b);
  return b;
}

/** 라운드 사이에서만 부른다. 새 사람의 체력에는 기존 부상과 장비를 반영한다. */
export function joinWorldBattle(b: Battle, unit: Unit, ratio: number, at = b.foes.length) {
  const u = unit.side === 'foe' ? enlist(b, unit.profile, b.foes.length) : unit;
  if (u.side === 'hero') b.heroes.splice(at, 0, u);
  settleAll(b, Math.max(1, b.round));
  u.hp = Math.max(1, Math.round(u.max * ratio));
  return u;
}

export function leaveWorldBattle(b: Battle, u: Unit) {
  removeUnit(b, u);
}

export function startWorldRound(b: Battle) {
  if (!b.worldRounds || b.outcome || !b.closed || b.turn || checkEnd(b)) return;
  startRound(b);
  bonus(b, 'start');
  advance(b);
}

/** 지도에서 이어받은 판을 다음 선택 차례까지 진행한다. */
export function resumeBattle(b: Battle) {
  advance(b);
}

// ── 긴장·붕괴 ─────────────────────────────────────────────
function addStress(b: Battle, list: { u: Unit; n: number }[]) {
  const real = list.filter(({ u }) => u.hero && u.id !== b.rampage && here(b, u))
    .map(({ u, n }) => ({ u, n: n > 0 ? Math.round(n * Math.max(0.2, 1 + (stat(u, 'stressTaken') + SHORT.stress[u.short]) / 100)) : -Math.min(u.stress, Math.round(-n * Math.max(0, 1 + stat(u, 'calmTaken') / 100))) })).filter((x) => x.n !== 0);
  if (!real.length) return;
  for (const { u, n } of real) u.stress = clamp(u.stress + n, 0, 200);
  emit(b, { t: 'stress', list: real.map(({ u, n }) => ({ id: u.id, n })) });
  for (const { u } of real) {
    if (!here(b, u)) continue;
    if (b.script?.breaks?.who === u.id) { if (u.stress >= 200) b.breaking = true; continue; }
    // 긴장이 0까지 가라앉으면 붕괴에서 벗어난다
    if (u.stress === 0 && u.mind && !u.mind.good) { setMind(u, null); emit(b, { t: 'say', id: u.id, text: '제정신으로 돌아온다' }); continue; }
    if (u.stress >= 200) {
      if (u.mind?.good) { u.stress = 0; setMind(u, null); continue; }
      if (u.into) { if (!b.snapping?.includes(u.id)) (b.snapping ??= []).push(u.id); continue; }
      emit(b, { t: 'say', id: u.id, text: '심장이 멎는다' });
      if (u.door) heroDies(b, u);
      else { u.hp = 0; u.stress = 170; u.heart = true; enterDoor(b, u); }
    } else if (u.stress >= 100 && !u.mind) {
      const good = pct(b, clamp(RULES.virtue - SHORT.fall[u.short] + stat(u, 'virtue'), RULES.virtueMin, RULES.virtueMax));
      const m = pick(b, MINDS.filter((x) => x.good === good));
      setMind(u, m);
      if (good) u.stress = RULES.calmTo;
      emit(b, { t: 'mind', id: u.id, good, name: m.name });
    }
  }
}
function setMind(u: Unit, mind: Mind | null) {
  u.buffs = u.buffs.filter((x) => x.from !== 'mind');
  u.mind = mind;
  if (mind) u.buffs.push({ buff: mind.buff, turns: LONG, from: 'mind' });
  setMax(u);
}
const refuses = (b: Battle, u: Unit, what: NonNullable<Mind['refuse']>[number]) => !!u.mind?.refuse?.includes(what) && pct(b, 33);

// ── 다치고 죽기 ───────────────────────────────────────────
function enterDoor(b: Battle, u: Unit) {
  if (b.script?.breaks?.who === u.id) { b.breaking = true; return; }
  u.door = true;
  emit(b, { t: 'door', id: u.id });
  addStress(b, [{ u, n: RULES.door.self }, ...others(b, u).filter(() => pct(b, RULES.door.otherChance)).map((x) => ({ u: x, n: RULES.door.other }))]);
}
function clearGuard(b: Battle, u: Unit) {
  u.guard = null;
  for (const x of lineOf(b, u.side)) if (x.guard?.by === u.id) x.guard = null;
}
function removeUnit(b: Battle, u: Unit) {
  clearGuard(b, u);
  const line = lineOf(b, u.side);
  const i = line.indexOf(u);
  if (i >= 0) line.splice(i, 1);
  b.queue = b.queue.filter((x) => x.id !== u.id);
  settleAll(b);
}
/** 새 적을 줄에 세운다 */
function enlist(b: Battle, p: Profile, at: number): Unit {
  const u = mkUnit(p, 'foe', b.next++);
  b.foes.splice(at, 0, u);
  b.seen.push(p.base);
  settleAll(b, Math.max(1, b.round));
  for (const f of p.foe!.spawn ?? []) apply(b, u, u, f, { id: '', notes: [] });
  return u;
}
/** 그 자리에서 다른 적으로 바뀐다. keep은 남기는 체력 % (없으면 가득) */
function become(b: Battle, u: Unit, key: string, keep = 100, clean = true) {
  const p = FOES[key];
  if (clean) clearGuard(b, u);
  Object.assign(u, { profile: p, skills: p.skills, cd: {} } satisfies Partial<Unit>);
  if (clean) Object.assign(u, { max: p.hp, hp: Math.max(1, Math.round((p.hp * keep) / 100)), dots: [], buffs: [], stunned: false, mark: 0, wet: 0, drowsy: 0, asleep: false, pinned: 0, guard: null, held: null, acts: 0 } satisfies Partial<Unit>);
  b.seen.push(p.base);
  settleAll(b);
}
/** 가둔 사람을 놓아준다 */
function release(b: Battle, pot: Unit) {
  if (pot.held) { b.heroes.push(pot.held); pot.held = null; }
  for (const h of b.heroes) if (h.stuck === pot.id) h.stuck = null;
  settleAll(b);
}
function uncharm(b: Battle, u: Unit) {
  if (!u.charm) return;
  clearGuard(b, u);
  b.foes.splice(b.foes.indexOf(u), 1);
  b.heroes.splice(Math.min(u.charm.at, b.heroes.length), 0, u);
  Object.assign(u, { side: 'hero', charm: null, guard: null } satisfies Partial<Unit>);
  settleAll(b);
}
/** 두목이 사라지면 딸린 적도 함께 죽고, 홀린 사람은 돌아온다 */
function unlink(b: Battle) {
  for (const u of [...b.foes]) {
    if (u.charm && !living(b, 'foe').some((x) => x.id === u.charm!.by)) { uncharm(b, u); continue; }
    const boss = u.profile.foe?.link;
    if (!boss || u.hero || u.corpse || !b.seen.includes(boss) || living(b, 'foe').some((x) => x.profile.base === boss)) continue;
    release(b, u);
    removeUnit(b, u);
    emit(b, { t: 'death', id: u.id });
  }
}
/** 적 하나가 쓰러진다. clean이면 시체가 남지 않는다 */
function fall(b: Battle, u: Unit, clean: boolean) {
  const f = u.profile.foe!;
  if (b.talk && b.turn === b.talk.who && isGentle(unitOf(b, b.turn)!)) { leave(b, u, 'subdued'); return; }
  b.slain[u.id] = b.turn === u.id ? null : b.turn;
  const by = f.killHeal ? unitOf(b, b.turn) : undefined;
  if (by && by.side !== u.side) { const got = mend(by, f.killHeal!); if (got) emit(b, { t: 'heal', id: by.id, n: got }); }
  if (f.morph) {
    become(b, u, f.morph.to, f.morph.keep ? Math.max(f.morph.keep, (u.hp / u.max) * 100) : 100);
    emit(b, { t: 'change', id: u.id });
    unlink(b);
    for (const x of f.morph.fx ?? []) apply(b, u, u, x, { id: '', notes: [] });
    return;
  }
  if (f.caged) {
    release(b, u);
    if (!f.caged.dies) { become(b, u, f.caged.empty); emit(b, { t: 'change', id: u.id }); return; }
  }
  if (f.share) for (const x of [...b.foes]) if (x !== u && x.profile.foe?.share === f.share) { removeUnit(b, x); emit(b, { t: 'death', id: x.id }); }
  if (f.corpse && !clean) {
    clearGuard(b, u);
    const hp = f.corpse[0];
    Object.assign(u, { corpse: RULES.corpseRounds, hp, max: hp, dots: [], buffs: [], mark: 0, wet: 0, drowsy: 0, asleep: false, stunned: false, pinned: 0, guard: null } satisfies Partial<Unit>);
    b.queue = b.queue.filter((x) => x.id !== u.id);
    settleAll(b);
  } else removeUnit(b, u);
  emit(b, { t: 'death', id: u.id });
  if (f.whenDead) b.aims = [];
  const prey = f.spite && living(b, 'foe').find((x) => x.profile.base === f.spite![0]);
  if (prey) hurt(b, prey, f.spite![1]);
  unlink(b);
}
/** 힘을 조절하는 사람은 덜 다치게 하고, 쓰러뜨린 적을 죽이지 않는다 */
export const isGentle = (u: Unit) => u.buffs.some((x) => x.from === 'gentle');
/** 적이 죽지 않고 판에서 빠진다 */
function leave(b: Battle, u: Unit, end: PeaceEnd) {
  b.left[u.id] = end;
  removeUnit(b, u);
  emit(b, { t: 'leave', id: u.id, end });
  unlink(b);
}
/** 체력을 함께 쓰는 적끼리 맞춘다 */
function share(b: Battle, u: Unit) {
  const name = u.profile.foe?.share;
  if (name) for (const x of b.foes) if (x.profile.foe?.share === name) x.hp = u.hp;
}
function heroDies(b: Battle, u: Unit) {
  removeUnit(b, u);
  emit(b, { t: 'death', id: u.id });
  grieve(b);
}
/** 곁의 사람을 잃었다 */
function grieve(b: Battle) {
  addStress(b, b.heroes.filter(() => pct(b, RULES.heroDeath.chance)).map((x) => ({ u: x, n: RULES.heroDeath.n })));
}
const deathResist = (u: Unit, by?: Unit) => Math.min(RULES.door.resistMax, RULES.door.resist + stat(u, 'deathRes', undefined, by));
/** 다치게 한다. 이번에 적이 죽었으면 true */
function hurt(b: Battle, u: Unit, n: number, crit = false, by?: Unit): boolean {
  if (n <= 0 || !here(b, u)) return false;
  if (u.id === b.rampage) { // 뒤틀린 동료는 적에게 쓰러지지 않는다. 쓰러지기 직전에 돌아선다
    u.hp = Math.max(1, u.hp - n);
    if (u.hp === 1) b.breaking = true;
    return false;
  }
  if (u.hero) {
    if (u.door) {
      if (pct(b, deathResist(u, by))) {
        emit(b, { t: 'endure', id: u.id });
        addStress(b, [{ u, n: RULES.door.selfAgain }, ...others(b, u).filter(() => pct(b, RULES.door.otherChance)).map((x) => ({ u: x, n: RULES.door.otherAgain }))]);
      } else heroDies(b, u);
      return false;
    }
    u.hp = Math.max(0, u.hp - n);
    setMax(u);
    if (u.hp === 0) enterDoor(b, u);
    return false;
  }
  u.hp = u.tough ? Math.max(1, u.hp - 1) : Math.max(0, u.hp - n);
  // 뒤틀리는 대본: 마지막 적은 이 한 대에 쓰러지지 않고 1로 버틴다. 그 앞에서 동료가 먼저 무너진다
  const br = b.script?.breaks, doomed = br && unitOf(b, br.who);
  if (br && doomed && doomed.profile !== br.into && u.hp <= 0 && !u.corpse && living(b, 'foe').length === 1) { u.hp = 1; b.breaking = true; }
  share(b, u);
  if (!u.corpse) b.lastHurt = u.profile.base;
  if (u.hp > 0) return false;
  if (u.corpse) { removeUnit(b, u); return false; }
  fall(b, u, crit);
  return true;
}
/** 회복한 만큼 돌려준다. 문턱에서 돌아와도 나선 길이 끝날 때까지 후유증이 남는다 */
function mend(u: Unit, amount: number, by?: Unit): number {
  if (u.at.noHeal) return 0;
  const n = Math.round(amount * Math.max(0, 1 + stat(u, 'healTaken') / 100));
  const got = Math.min(n, u.max - u.hp);
  u.hp += got;
  if (u.door && got > 0) {
    u.door = false;
    if (by && by !== u && by.hero && u.hero) u.savedBy = by.id;
    if (!u.buffs.some((x) => x.from === 'wound')) u.buffs.push({ buff: u.heart ? HEART : WOUND, turns: LONG, from: 'wound' });
    u.heart = false;
  }
  setMax(u);
  return got;
}
/** 뒤로(+) 앞으로(-) 옮긴다. 사이에 있던 사람은 한 칸씩 밀린다 */
function shift(b: Battle, u: Unit, by: number) {
  const line = lineOf(b, u.side);
  const i = line.indexOf(u);
  if (i < 0 || u.stuck || u.pinned) return;
  line.splice(i, 1);
  line.splice(clamp(i + by, 0, line.length), 0, u);
  settleAll(b);
}

// ── 기술 ──────────────────────────────────────────────────
export function targetsOf(b: Battle, u: Unit, s: Skill): Unit[] {
  if (s.side === 'self') return [u];
  if (s.side === 'ally') return lineOf(b, u.side).filter((x) => !x.corpse && !(s.notSelf && x === u));
  const line = lineOf(b, u.side === 'hero' ? 'foe' : 'hero');
  let list = line.filter((x) => ranksIn(line, x).some((r) => s.ranks.includes(r)));
  // 홀림·솥에 가두기는 마지막 한 사람과 문턱에 선 사람을 잡지 못한다. 닻은 대열에 남긴다.
  if (s.fx.some((f) => f.do === 'charm' || (f.do === 'cage' && f.n === 1))) {
    if (line.length < 2) return [];
    list = list.filter((x) => !x.door && !x.stuck);
  }
  if (s.rung) list = list.filter((x) => !x.profile.spared);
  const prey = u.side === 'foe' ? b.script?.prey : undefined;
  if (prey && line.some((x) => x.id === prey)) list = list.filter((x) => x.id === prey);
  // 숨은 사람은 콕 집어 노릴 수 없다
  return s.sees || (s.all && list.some((x) => !x.hide)) ? list : list.filter((x) => !x.hide);
}
/** 오른팔 기술은 쓸 때마다 배부름을 먹는다. 한 번도 못 쓸 배부름이면 깨우지도 못한다 */
export const skillFullIssue = (u: Unit, s: Skill) =>
  u.full !== undefined && u.full <= (s.id === 'wake' ? ARM_SKILL_COST : s.fullCost ?? -1) ? '배부름이 모자라 오른팔을 쓸 수 없다' : null;

/** 못 쓰는 까닭. 쓸 수 있으면 null */
export function whyNot(b: Battle, u: Unit, s: Skill): string | null {
  if (!ranksIn(lineOf(b, u.side), u).some((r) => s.launch.includes(r))) return '이 칸에서는 못 쓴다';
  if (s.limit && (u.used[s.id] ?? 0) >= s.limit) return '이번 싸움에서는 더 쓸 수 없다';
  const fullIssue = skillFullIssue(u, s);
  if (fullIssue) return fullIssue;
  if (s.free && u.freed) return '이번 차례에는 더 쓸 수 없다';
  if (!targetsOf(b, u, s).length) return '닿는 상대가 없다';
  return null;
}
const has = (t: Unit, on: 'mark' | 'stun' | 'blight' | 'bleed') => (on === 'mark' ? t.mark > 0 : on === 'stun' ? t.stunned : t.dots.some((d) => d.kind === on));
export const hitChance = (u: Unit, t: Unit, s: Skill) => (s.sure ? 100 : clamp(s.acc + stat(u, 'acc', s, t) - stat(t, 'dodge', undefined, u), 0, RULES.hitCap));
/** 화면의 확률 뒤에 원작처럼 5가 숨어 있고, 95로 보이면 꼭 맞는다 */
const realHit = (shown: number) => (shown >= RULES.hitCap ? 100 : shown + RULES.hidden);
/** 다치게 하려는 공격인가 (약화만 거는 기술이 아닌가) */
const bites = (s: Skill) => s.side === 'enemy' && s.dmg > -100 && (!s.range || s.range[1] > 0);
export function critChance(u: Unit, t: Unit, s: Skill): number {
  if (s.noCrit) return 0;
  if (s.side !== 'enemy') return s.all ? RULES.healCritAll : RULES.healCrit;
  if (s.el === 'blast' && t.wet > 0) return 0;
  const extra = stat(t, 'critTaken') + (t.mark > 0 ? stat(t, 'critTakenMarked') : 0) + (s.vs && has(t, s.vs.on) ? s.vs.crit ?? 0 : 0);
  return clamp(stat(u, 'crit', s, t) + s.crit + extra, 0, 100);
}
/** 쥔 무기로 치는 기술인가. 아이템과 의수, 깨운 오른팔은 무기를 쓰지 않는다 */
const weaponBlow = (s: Skill) => bites(s) && !s.item && !s.id.startsWith('use:') && s.mode !== 'awake';
/** 쥔 무기를 n번 쓴 만큼 닳게 한다. 힘이 다하면 그 자리에서 남은 무기로 바꿔 쥔다 */
function wearArm(b: Battle, u: Unit, n = 1) {
  const arm = u.arms?.[u.arm ?? 0];
  if (!arm) return;
  u.used[armKey(arm)] = armUsed(u, arm) + n;
  if (!armGone(u, arm)) return;
  emit(b, { t: 'say', id: u.id, text: '[임시] 유물 무기가 잠잠해져 다른 무기를 쥔다' });
  grip(u, bestArm(u));
}
/** 재질 갑옷에 막히는 보통 무기인가. 방어가 벗겨진(strip) 몸은 막지 못한다 */
export const shelled = (u: Unit, t: Unit, s: Skill) => !!t.profile.foe?.shell && !t.bare && !s.power && !u.profile.power;
/** 재질 갑옷을 입힌다: 보통 무기는 다섯에 하나만 들어간다 (원작 방어의 상한). 재질 능력과 유물은 그대로 들어간다 (2027-01-02 사용자 결정으로 되살림) */
export const shellUp = (p: Profile): Profile => ({ ...p, prot: 80, foe: { ...p.foe!, shell: true } });
/** 갑옷에 막힌 무기는 피도 독도 남기지 못한다 */
const soaked = (u: Unit, t: Unit, s: Skill, f: Fx) => (f.do === 'bleed' || f.do === 'blight' || f.do === 'burn') && shelled(u, t, s);
export function damageRange(u: Unit, t: Unit, s: Skill): [number, number] {
  if (s.dmg <= -100 || t.profile.foe?.ghost || (s.el === 'blast' && t.wet > 0)) return [0, 0]; // 젖은 폭약은 터지지 않는다
  if (t.tough) return [1, 1];
  const [lo, hi] = s.range ?? u.profile.dmg;
  const up = s.dmg + stat(u, 'dmg', s, t) + (s.vs && has(t, s.vs.on) ? s.vs.dmg : t.wet > 0 ? shockOf(s) : 0) + (s.also && has(t, s.also.on) ? s.also.dmg : 0) + (s.vsKind && !t.corpse && t.profile.kinds.includes(s.vsKind.kind) ? s.vsKind.dmg : 0) + (s.rung && !t.corpse ? t.profile.rung ?? 0 : 0)
    + (t.mark > 0 ? stat(u, 'dmgMarked') : 0) + (has(t, 'bleed') ? stat(u, 'dmgBleeding') : 0) + (u.guard ? stat(u, 'dmgGuarded') : 0);
  const k = Math.max(0, 1 + up / 100) * (1 + stat(t, 'dmgTaken') / 100) * ((t.profile.foe?.shell ? !shelled(u, t, s) : s.pierce) ? 1 : 1 - clamp(stat(t, 'prot', undefined, u), 0, 80) / 100);
  const mul = k * (u.attackMul ?? 1);
  return [Math.round(lo * mul), Math.round(hi * mul)];
}
function strike(b: Battle, u: Unit, t: Unit, s: Skill, struck?: readonly Unit[]): Hit {
  const h: Hit = { id: t.id, notes: [] };
  if (!pct(b, realHit(hitChance(u, t, s)))) {
    // 잇달아 빗나가면 둘째부터 조금씩 잘 맞는다
    if (u.hero) u.buffs.push({ buff: u.buffs.some((x) => x.from === 'miss') ? { acc: RULES.missAcc } : {}, turns: LONG, from: 'miss' });
    for (const f of s.fx) if (f.to === 'it' && f.always && here(b, t) && !soaked(u, t, s, f)) apply(b, u, t, f, h);
    return { ...h, miss: true };
  }
  u.buffs = u.buffs.filter((x) => x.from !== 'miss');
  const crit = pct(b, critChance(u, t, s));
  const damageDice = { rng: b.rng };
  const dmg = attackDamage(b, u, t, s, crit);
  if (struck && u.side !== t.side && t.hero && t.door && dmg > 0 && bites(s) && !s.noBack && !pct({ rng: b.rng }, deathResist(t, u))) {
    const protector = b.heroes.find((g) => g !== t && g.profile.lethalGuard && g.side === t.side && !g.stuck && !g.charm);
    const g = guardTarget(t, protector, struck);
    if (g !== t) {
      const taken = attackDamage(damageDice, u, g, s, crit);
      // 대신 받으면 자신이 죽는지도 같은 피해·긴장·덤 효과 규칙으로 확인한다.
      const trial: Battle = { ...b, ...structuredClone({ heroes: b.heroes, foes: b.foes }), rng: damageDice.rng, events: [], hold: [], seen: [...b.seen], aims: [...b.aims] };
      const guardian = unitOf(trial, g.id)!;
      landStrike(trial, unitOf(trial, u.id)!, guardian, s, taken, crit, { id: g.id, notes: [] });
      if (here(trial, guardian)) {
        b.rng = damageDice.rng;
        if (g.profile.guardSay) emit(b, { t: 'say', id: g.id, text: g.profile.guardSay });
        return landStrike(b, u, g, s, taken, crit, { id: g.id, notes: ['막아 줌'], reflected: true });
      }
    }
  }
  if (struck && u.side !== t.side && dmg > 0 && bites(s) && !t.tough && !t.corpse && (t.door ? !pct({ rng: b.rng }, deathResist(t, u)) : dmg >= t.hp)) {
    // 헌신이 남은 유물은 쥔 사람을 동료 앞으로 던진다. 막은 사람이 쓰러지는지는 따지지 않는다
    const g = guardTarget(t, lineOf(b, t.side).find((x) => x !== t && heirloomWilling(x) && !x.stuck && !x.charm), struck);
    if (g !== t) {
      g.quirk = 'done';
      wearArm(b, g, GUARD_USES);
      b.rng = damageDice.rng;
      emit(b, { t: 'say', id: g.id, text: QUIRK_SAY.loyal });
      const taken = attackDamage(b, u, g, s, crit);
      return landStrike(b, u, g, s, taken, crit, { id: g.id, notes: ['막아 줌'] });
    }
  }
  return landStrike(b, u, t, s, dmg, crit, h);
}

function attackDamage(dice: Dice, u: Unit, t: Unit, s: Skill, crit: boolean) {
  const [lo, hi] = damageRange(u, t, s);
  return crit && !t.tough ? Math.round(hi * RULES.critMult) : between(dice, lo, hi);
}

function landStrike(b: Battle, u: Unit, t: Unit, s: Skill, dmg: number, crit: boolean, h: Hit): Hit {
  h.dmg = dmg;
  h.crit = crit;
  const wasCorpse = t.corpse > 0;
  if (u.profile.thirst && !s.item && !wasCorpse && u.side !== t.side) {
    const drunk = Math.min(dmg, t.tough ? 1 : t.hp);
    if (drunk > 0) { u.vigor = (u.vigor ?? 0) + drunk; u.drank = true; h.notes.push(`기력 +${drunk}`); }
  }
  const killed = hurt(b, t, dmg, crit, u);
  const list: { u: Unit; n: number }[] = [];
  if (u.side === 'hero') {
    if (crit && !wasCorpse) list.push({ u, n: -RULES.heroCrit.self }, ...others(b, u).filter(() => pct(b, RULES.heroCrit.otherChance)).map((x) => ({ u: x, n: -RULES.heroCrit.other })));
    if (killed && pct(b, RULES.killCalm.chance)) list.push({ u, n: -RULES.killCalm.n });
  } else if (crit) list.push({ u: t, n: RULES.foeCrit.self }, ...others(b, t).filter(() => pct(b, RULES.foeCrit.otherChance)).map((x) => ({ u: x, n: RULES.foeCrit.other })));
  addStress(b, list);
  if (crit && u.profile.onCrit) addBuff(b, u, u.profile.onCrit.buff, u.profile.onCrit.turns);
  if (s.el === 'blast' && t.wet > 0) { h.notes.push('안 터짐'); return h; }
  const freezes = s.el === 'cold' && t.wet > 0 && !s.fx.some((f) => f.to === 'it' && f.do === 'stun');
  if (!killed && here(b, t)) for (const f of s.fx) if (f.to === 'it') { if (!t.corpse && soaked(u, t, s, f)) h.notes.push(`${WORD[f.do]} 버팀`); else apply(b, u, t, f, h, crit); }
  if (freezes && !killed && here(b, t)) apply(b, u, t, { to: 'it', do: 'stun' }, h, crit);
  // 아랫사람에게서 깎인 절반은 주인에게 돌아온다
  if (s.rung && !wasCorpse && t.profile.rung === -50 && dmg > 0) {
    emit(b, { t: 'say', id: u.id, text: `칼이 주인도 벤다 (-${dmg})` });
    hurt(b, u, dmg);
  }
  if (weaponBlow(s) && !killed && here(b, t) && heirloomHates(u, t)) apply(b, u, t, u.profile.heirloom!.wound, h, crit);
  return h;
}
/** 제 차례에 스스로 붙인 힘은 이번 차례를 세지 않는다 */
function addBuff(b: Battle, u: Unit, given: Buffs, turns: number, only?: string) {
  const buff = u.bare ? harmOnly(given) : given;
  if (u.bare && !Object.keys(buff).length) return;
  u.buffs.push({ buff, turns: turns < LONG && b.turn === u.id && u.now < 2 ? turns + 1 : turns, only, from: 'skill' });
}
const WORD: Partial<Record<Fx['do'], string>> = { stun: '기절', bleed: '출혈', blight: '중독', burn: '불붙음', shove: '자리', shuffle: '자리', pin: '자리', buff: '약해짐', charm: '홀림' };
/** 기절하면 막아 주던 일도 끝난다 */
function knockOut(b: Battle, t: Unit) {
  t.stunned = true;
  for (const x of lineOf(b, t.side)) if (x.guard?.by === t.id) x.guard = null;
}
/** 덤 효과 하나. 적에게 거는 것은 저항을 굴린다 */
function apply(b: Battle, u: Unit, t: Unit, f: Fx, h: Hit, crit = false, foe = u.side !== t.side) {
  const note = (s: string) => { if (t.id === h.id) h.notes.push(s); };
  if (f.do === 'clear') { for (const x of [...b.foes]) if (x.corpse) removeUnit(b, x); return; }
  if (t.corpse) return;
  if (f.do === 'burn' && t.wet > 0) { note('안 붙음'); return; }
  const poison = f.do === 'blight' || f.do === 'burn'; // 불붙음은 중독의 저항을 함께 쓴다
  const resist = f.do === 'stun' ? stat(t, 'stunRes') : f.do === 'bleed' ? stat(t, 'bleedRes') : poison ? stat(t, 'blightRes')
    : f.do === 'shove' || f.do === 'shuffle' || f.do === 'pin' ? stat(t, 'moveRes') : (f.do === 'buff' || f.do === 'charm') && foe ? stat(t, 'debuffRes') : 0;
  const more = f.do === 'bleed' ? stat(u, 'bleedCh') : poison ? stat(u, 'blightCh') : !foe ? 0 : f.do === 'stun' ? stat(u, 'stunCh')
    : f.do === 'shove' || f.do === 'shuffle' || f.do === 'pin' ? stat(u, 'moveCh') : f.do === 'buff' ? stat(u, 'debuffCh') : 0;
  if (!pct(b, (f.chance ?? 100) + more + (crit && foe ? RULES.critFx : 0) - (foe || f.do === 'bleed' ? resist : 0))) {
    if (foe && WORD[f.do]) note(`${WORD[f.do]} 버팀`);
    return;
  }
  if (t.bare && (f.do === 'riposte' || f.do === 'hide' || f.do === 'guard')) return;
  const n = f.n ?? 0;
  const turns = f.turns ?? 3;
  switch (f.do) {
    case 'stun':
      knockOut(b, t);
      note('기절');
      break;
    case 'bleed': case 'blight': case 'burn': case 'dread':
      t.dots.push({ kind: f.do, n, turns: crit && foe ? Math.ceil(turns * 1.5) : turns });
      note(f.do === 'bleed' ? '출혈' : f.do === 'blight' ? '중독' : f.do === 'burn' ? '불붙음' : '불안');
      break;
    case 'pin': t.pinned = Math.max(t.pinned ?? 0, b.turn === t.id ? turns + 1 : turns); note('붙잡힘'); break;
    case 'shove': if (t.pinned) { note('자리 버팀'); break; } shift(b, t, n); note(n > 0 ? '밀려남' : '끌려나옴'); break;
    case 'shuffle': { if (t.pinned) { note('자리 버팀'); break; } const line = lineOf(b, t.side); shift(b, t, Math.floor(roll(b) * line.length) - line.indexOf(t)); note('자리 뒤섞임'); break; }
    case 'mark': t.mark = Math.max(t.mark, turns < LONG && b.turn === t.id ? turns + 1 : turns); note('표식'); break;
    case 'wet':
      t.wet = Math.max(t.wet, b.turn === t.id ? turns + 1 : turns);
      note(t.dots.some((d) => d.kind === 'burn') ? '불 꺼짐' : '젖음');
      t.dots = t.dots.filter((d) => d.kind !== 'burn');
      break;
    // 이미 졸린 사람에게 또 걸어도 잠드는 때가 밀리지 않는다
    case 'drowsy': t.drowsy ||= b.turn === t.id ? turns + 1 : turns; note('졸음'); break;
    case 'unmark': t.mark = 0; break;
    case 'unstun': t.stunned = t.asleep = false; break;
    case 'buff':
      if (f.below && (t.hp / t.max >= f.below || t.buffs.some((x) => x.turns >= LONG && JSON.stringify(x.buff) === JSON.stringify(f.buff)))) break;
      addBuff(b, t, f.buff ?? {}, turns, f.only);
      break;
    case 'heal': { const got = mend(t, n * (1 + stat(u, 'healDone') / 100), u); share(b, t); if (got) emit(b, { t: 'heal', id: t.id, n: got }); break; }
    case 'calm': addStress(b, [{ u: t, n: -n * (1 + stat(u, 'calmDone') / 100) }]); break;
    case 'stress': addStress(b, [{ u: t, n: n * (foe ? 1 : 1 + stat(u, 'armStress') / 100) }]); break;
    case 'healPct': {
      const got = mend(t, Math.max(1, Math.round(t.max * n / 100)), u);
      if (got) emit(b, { t: 'heal', id: t.id, n: got });
      break;
    }
    case 'cleanse': t.dots = t.dots.filter((d) => d.kind !== f.dot); break;
    case 'cleanseDebuff':
      t.buffs = t.buffs.map((x) => x.from === 'skill' ? {
        ...x, buff: Object.fromEntries(Object.entries(x.buff).filter(([key, value]) => buffSign({ [key]: value }) >= 0)),
      } : x).filter((x) => Object.keys(x.buff).length);
      break;
    case 'cure':
      if (t.dots.some((d) => d.kind !== 'dread')) {
        t.dots = t.dots.filter((d) => d.kind === 'dread');
        note('피와 독이 멎음');
      }
      break;
    case 'guard': protect(b, u, t, turns); note('막아 줌'); break;
    case 'guarded': protect(b, t, u, turns); note('막아 줌'); break;
    case 'riposte': t.riposte = turns + 1; note('맞받을 채비'); break;
    case 'hide': t.hide = turns + (b.turn === t.id && t.now < 2 ? 1 : 0); note('숨음'); break;
    case 'unhide': t.hide = 0; break;
    case 'mode': t.awake = n === 1; break;
    case 'kill': if (t.tough) break; if (t.hero) heroDies(b, t); else fall(b, t, true); break;
    case 'lose': hurt(b, t, n); break;
    case 'aim': heirloomScare(t, u, true); b.aims.push(ranksIn(lineOf(b, t.side), t)[0]); note('자리가 찍힘'); break;
    case 'unaim': b.aims = []; break;
    case 'dark': b.light = clamp(b.light - n, 0, 100); settleAll(b); break;
    case 'unguard': clearGuard(b, t); break;
    case 'vigor': t.vigor = (t.vigor ?? 0) + n; emit(b, { t: 'say', id: t.id, text: `기력 +${n}` }); break;
    case 'strip':
      t.bare = true;
      t.buffs = t.buffs.map((x) => (x.from === 'skill' ? { ...x, buff: harmOnly(x.buff) } : x)).filter((x) => x.from !== 'skill' || Object.keys(x.buff).length);
      t.riposte = t.hide = 0;
      t.guard = null;
      note('벗겨짐');
      break;
    case 'charm': charm(b, u, t, turns, note); break;
    case 'cage': cage(b, u, t, n === 1, note); break;
    case 'summon': summon(b, u, f); break;
  }
}
/** 시체를 걷어 내서라도 자리를 낸다. 산 적으로 꽉 찼으면 false */
function makeRoom(b: Battle, size: number): boolean {
  if (sizeOf(living(b, 'foe')) + size > RULES.ranks) return false;
  while (sizeOf(b.foes) + size > RULES.ranks) removeUnit(b, b.foes.find((x) => x.corpse)!);
  return true;
}
function charm(b: Battle, u: Unit, t: Unit, turns: number, note: (s: string) => void) {
  if (!t.hero || t.side !== 'hero' || t.stuck || b.heroes.length < 2 || !makeRoom(b, 1)) return;
  clearGuard(b, t);
  const at = b.heroes.indexOf(t);
  b.heroes.splice(at, 1);
  b.foes.push(t);
  Object.assign(t, { side: 'foe', charm: { by: u.id, turns, at }, guard: null } satisfies Partial<Unit>);
  settleAll(b);
  note('홀림');
}
/** 가두는 적: 스스로 붙들거나, 곁의 빈 솥에 넣는다 */
const potOf = (b: Battle, u: Unit) => (u.profile.foe?.cage?.by === u.profile.base ? u : living(b, 'foe').find((x) => x.profile.foe?.cage?.by === u.profile.base));
function cage(b: Battle, u: Unit, t: Unit, out: boolean, note: (s: string) => void) {
  const pot = potOf(b, u);
  if (!pot || !t.hero || t.side !== 'hero' || t.stuck || (out && b.heroes.length < 2)) return;
  // 각성한 사람은 닻에 붙들리지 않는다
  if (!out && t.mind?.good) { note('뿌리침'); return; }
  if (out) removeUnit(b, t);
  become(b, pot, pot.profile.foe!.cage!.full);
  if (out) pot.held = t; else t.stuck = pot.id;
  note('붙잡힘');
}
type Called = NonNullable<Fx['who']>[number];
const callable = (b: Battle, who: readonly Called[], side: Side) => {
  const alive = living(b, side);
  const room = RULES.ranks - sizeOf(alive);
  return who.filter(([k, , limit]) => FOES[k].size <= room && (!limit || alive.filter((x) => x.profile.base === FOES[k].base).length < limit));
};
/** 불러낸 이가 제 부하의 겉모습을 정해 두었으면 이름과 그림만 갈아입힌다 */
const dressed = (p: Profile, by: Profile): Profile => {
  const look = named(p, by.brood);
  // 뒤틀린 자가 불러낸 뒤틀린 자(그림이 twisted/)도 재질 갑옷이다. 물짐승이나 사람은 아니다
  return by.foe?.shell && look.art.startsWith('twisted/') ? shellUp(look) : look;
};
const named = (p: Profile, brood: Profile['brood']): Profile => (brood
  ? { ...p, name: brood.name, art: brood.art, tint: brood.tint, skills: p.skills.map((s) => ({ ...s, name: brood.skills[s.id] ?? s.name })) } : p);
function summon(b: Battle, by: Unit, f: Fx) {
  for (let i = 0; i < (f.n ?? 1); i++) {
    const list = callable(b, f.who!, by.side);
    if (!list.length) return;
    const [key, , , ranks] = weighted(b, list, (x) => x[1]);
    const p = FOES[key];
    if (by.side === 'hero') { // 뒤틀린 동료가 아직 우리 줄에서 싸운다. 불러낸 것도 그 뒤에 선다
      const u = Object.assign(mkUnit(dressed(p, by.profile), 'foe', b.next++), { side: 'hero' as const });
      b.heroes.push(u);
      settleAll(b);
      if (f.roll) addInitiative(b, [u]);
      continue;
    }
    const body = f.swap ? b.foes.findIndex((x) => x.corpse && x.profile.size >= p.size) : -1;
    if (body >= 0) removeUnit(b, b.foes[body]);
    if (!makeRoom(b, p.size)) return;
    const look = dressed(p, by.profile);
    const u = enlist(b, look, body >= 0 ? body : ranks && ranks !== '4' ? Number(ranks[0]) - 1 : b.foes.length);
    if (f.roll) addInitiative(b, [u]);
  }
}
function protect(b: Battle, by: Unit, who: Unit, turns: number) {
  // 막아 주는 사이는 한 겹뿐이다
  for (const x of lineOf(b, by.side)) if (x.guard?.by === by.id || x.guard?.by === who.id) x.guard = null;
  by.guard = null;
  // 잡화상은 자기 차례에 보호를 받기 시작하므로 이번 차례 끝에 깎이는 한 번을 보전한다.
  who.guard = { by: by.id, turns: turns + (b.turn === who.id && who.now < 2 ? 1 : 0) };
}
/** 공격 범위에 함께 든 사람은 대신 맞을 수 없다 */
function guardTarget(t: Unit, guard: Unit | undefined | null, struck: readonly Unit[]): Unit {
  return guard && !guard.corpse && !guard.stunned && !struck.includes(guard) ? guard : t;
}
/** 욕심쟁이가 뛰쳐나갈 한 방: 지금 쓸 수 있는 무기 기술 가운데 다 죽어 가는 적에게 닿고 가장 세게 치는 것 */
function lungeOf(b: Battle, u: Unit): { s: Skill; t: Unit } | undefined {
  return skillsOf(u).filter((s) => weaponBlow(s) && !whyNot(b, u, s))
    .flatMap((s) => heirloomPrey(u, targetsOf(b, u, s)).slice(0, 1).map((t) => ({ s, t, v: damageRange(u, t, s)[1] })))
    .sort((x, y) => x.t.hp - y.t.hp || y.v - x.v)[0];
}
function runSkill(b: Battle, u: Unit, s: Skill, target: Unit, pool = targetsOf(b, u, s)) {
  let list = s.all ? pool : [s.random ? pick(b, pool) : target];
  b.last = s.id;
  if (s.extra && !s.all && pct(b, s.extra)) {
    const more = pool.filter((x) => !list.includes(x));
    if (more.length) list.push(pick(b, more));
  }
  if (s.side === 'enemy') {
    // 막아 주는 사람이 있으면 대신 맞는다. 둘 다 맞는 기술이면 저마다 맞는다
    const struck = list;
    list = struck.map((t) => guardTarget(t, t.guard && unitOf(b, t.guard.by), struck));
    if (u.side === 'hero' && bites(s)) b.attacks++;
    for (const t of list) heirloomScare(t, u);
  }
  u.used[s.id] = (u.used[s.id] ?? 0) + 1;
  if (s.fullCost && u.full !== undefined) u.full -= s.fullCost;
  if (s.rung) emit(b, { t: 'say', id: u.id, text: '칼등에서 쉰 숨소리가 난다' });
  // 때린 장면을 먼저 보이고, 그 결과로 생긴 일(문턱·긴장·죽음)을 뒤에 잇는다
  b.hold = [];
  const hits = list.filter((t) => here(b, t)).map((t) => (s.side === 'enemy' ? strike(b, u, t, s, list) : help(b, u, t, s)));
  const arm = u.arms?.[u.arm ?? 0];
  if (arm && weaponBlow(s)) {
    wearArm(b, u);
  }
  const landed = s.side !== 'enemy' || hits.some((h) => !h.miss);
  for (const f of s.fx) {
    if (f.to === 'it' || (!landed && !f.always) || !here(b, u)) continue;
    for (const t of f.to === 'me' ? [u] : others(b, u)) if (here(b, t)) apply(b, u, t, f, hits.find((h) => h.id === t.id) ?? { id: '', notes: [] });
  }
  if (s.step && here(b, u)) shift(b, u, s.step);
  if (s.jet && here(b, u)) crack(b, u);
  const held = b.hold;
  b.hold = null;
  emit(b, { t: 'strike', actor: u.id, skill: s.id, name: s.name, hostile: s.side === 'enemy', hits });
  for (const e of held) emit(b, e);
  if (s.side !== 'enemy') return;
  for (const h of hits) {
    const t = unitOf(b, h.id);
    if (!t || t.corpse) continue;
    if (!h.miss && u.hero) for (const f of t.profile.foe?.whenHit ?? []) if (here(b, u)) apply(b, t, u, f, { id: '', notes: [] });
    if (bites(s) && (h.reflected || (t.riposte > 0 && !t.stunned)) && !s.noBack && t.side !== u.side && (t.profile.riposte || t.profile.foe?.back) && here(b, u) && !u.corpse) counter(b, t, u, h.reflected);
  }
  chatter(b, u, hits);
}
/** 분사를 두 차례 잇달아 쓰면 점토 외피가 갈라진다. 증기가 빠지므로 셈은 처음부터 다시 한다 */
function crack(b: Battle, u: Unit) {
  if (u.jetAt === undefined || u.jetAt !== u.acts - 1) { u.jetAt = u.acts; return; }
  u.jetAt = undefined;
  emit(b, { t: 'say', id: u.id, text: '점토가 갈라지고 틈으로 증기가 샌다' });
  addBuff(b, u, CRACK.buff, CRACK.turns);
  hurt(b, u, Math.round((u.max * CRACK.hurt) / 100 * Math.max(0, 1 + stat(u, 'dmgTaken') / 100)));
}
/** 무너진 사람은 누가 맞거나 빗나갈 때 한마디 해서 긴장을 준다 */
function chatter(b: Battle, by: Unit, hits: Hit[]) {
  if (b.uproar) return;
  for (const h of hits) for (const u of [...b.heroes]) {
    if (!u.mind?.talk || u.stunned) continue;
    const t = b.heroes.find((x) => x.id === h.id);
    const when = by.side === 'hero' ? (u === by ? '' : h.miss ? 'X' : 'A') : !t ? '' : u === t ? (h.miss ? 'm' : 'h') : h.miss ? 'M' : 'H';
    if (!when || !u.mind.talk.includes(when) || !pct(b, RULES.talk)) continue;
    b.uproar = true;
    emit(b, { t: 'say', id: u.id, text: '모진 말을 내뱉는다' });
    // 제 일이면 모두에게, 남의 일이면 그 사람에게
    addStress(b, (u === t ? others(b, u) : [t ?? by]).map((x) => ({ u: x, n: RULES.bark })));
    return;
  }
}
/** 무너진 사람이 동료를 친다 */
function betray(b: Battle, u: Unit) {
  const list = others(b, u);
  if (!list.length) return;
  const t = pick(b, list);
  const [part, fx] = BETRAY[u.profile.base];
  const h: Hit = { id: t.id, dmg: Math.max(1, Math.round((t.max * part) / 100)), notes: [] };
  b.hold = [];
  hurt(b, t, h.dmg!, false, u);
  if (fx && here(b, t)) apply(b, u, t, fx, h, false, true);
  const held: EventBody[] = b.hold;
  b.hold = null;
  emit(b, { t: 'strike', actor: u.id, name: '동료를 때린다', hostile: true, hits: [h] });
  for (const e of held) emit(b, e);
}
function counter(b: Battle, u: Unit, t: Unit, flash?: true) {
  const [r, back] = [u.profile.riposte, u.profile.foe?.back];
  const s: Skill = { id: 'riposte', name: '맞받아침', launch: [], side: 'enemy', ranks: [], fx: [],
    ...(back ? { acc: back[0], dmg: 0, range: [back[1], back[2]] as [number, number], crit: back[3] } : r!) };
  b.hold = [];
  const hit = strike(b, u, t, s);
  const held = b.hold;
  b.hold = null;
  emit(b, { t: 'strike', actor: u.id, name: s.name, hostile: true, hits: [hit], ...(flash && { flash }) });
  for (const e of held) emit(b, e);
}
function help(b: Battle, u: Unit, t: Unit, s: Skill): Hit {
  const h: Hit = { id: t.id, notes: [] };
  if (t !== u && refuses(b, t, s.heal ? 'heal' : 'buff')) { h.notes.push('손길을 뿌리친다'); return h; }
  if (s.heal) {
    const crit = pct(b, critChance(u, t, s));
    h.crit = crit;
    h.heal = mend(t, between(b, ...s.heal) * (crit ? 2 : 1) * (1 + stat(u, 'healDone') / 100), u);
    share(b, t);
    if (crit) {
      addStress(b, [{ u: t, n: -4 }]);
      if (u.profile.onCrit) addBuff(b, u, u.profile.onCrit.buff, u.profile.onCrit.turns);
    }
  }
  for (const f of s.fx) if (f.to === 'it') apply(b, u, t, f, h);
  return h;
}

// ── 차례 ──────────────────────────────────────────────────
function checkEnd(b: Battle): boolean {
  if (b.outcome) return true;
  if (b.snapping?.length) return false; // 이 사람이 몸을 바칠지 뒤틀릴지 정해져야 판이 끝난다
  const won = !living(b, 'foe').some((u) => !u.hero);
  if ((b.breaking || (b.rampage && won)) && !b.hold) {
    if (b.rampage) turnOnLead(b); else breakDown(b);
    return !!b.outcome;
  }
  // 남은 사람이 모두 홀리거나 갇혔으면 풀려난다
  if (won || !b.heroes.length) for (const u of [...b.foes]) {
    if (u.charm) uncharm(b, u);
    else if (u.held) { release(b, u); if (!won) become(b, u, u.profile.foe!.caged!.empty); }
  }
  const lead = b.script?.lead;
  const o: Outcome | null = !b.heroes.length || (lead && !unitOf(b, lead)) ? 'lose' : won ? 'win' : null;
  if (o) finish(b, o);
  return !!o;
}
/**
 * 긴장이 200에 닿은 사람이 온몸을 바꾸다 뒤틀려 적의 맨 앞에 선다 (2027-01-01 사용자 결정). 다음 라운드부터 움직인다.
 * 그새 숨이 끊어졌으면 그대로 죽은 것이다. 적이 이미 네 칸을 채웠으면 시체부터 치우고, 그래도 좁으면 한 칸만 차지하며 뒤의 적이 밀려난다
 */
function crossOver(b: Battle, id: string) {
  const u = unitOf(b, id);
  if (!u?.into) return;
  if (u.charm) uncharm(b, u);
  const was = b.turn;
  removeUnit(b, u);
  const fits = makeRoom(b, u.into.size);
  if (!fits) for (const x of [...b.foes]) if (x.corpse) removeUnit(b, x);
  const foe = enlist(b, fits ? u.into : { ...u.into, size: 1 }, 0);
  (b.turned ??= {})[id] = foe;
  b.turn = was === id ? null : was;
  emit(b, { t: 'twist', id: foe.id, name: foe.profile.name, from: id });
  grieve(b);
}
/**
 * 긴장이 200에 닿은 사람이 온몸을 바쳐 적을 친다 (2027-01-02 사용자 결정). 적 모두가 다치고, 방어와 재질 갑옷은 막지 못한다.
 * 그 사람은 죽어 대열에서 빠진다. 형체가 없어 아무것도 닿지 않는 적(ghost)은 다치지 않는다
 */
function giveSelf(b: Battle, id: string) {
  const u = unitOf(b, id);
  if (!u) return;
  if (u.charm) uncharm(b, u);
  const was = b.turn;
  removeUnit(b, u);
  (b.devoted ??= []).push(id);
  b.turn = null; // 쓰러뜨린 사람은 이미 세상에 없다
  b.hold = [];
  const hits = living(b, 'foe').filter((t) => !t.hero && !t.profile.foe?.ghost).flatMap((t) => {
    if (!here(b, t)) return []; // 먼저 쓰러진 두목을 따라 사라졌다
    const dmg = t.tough ? 1 : between(b, ...RULES.devote);
    hurt(b, t, dmg);
    return [{ id: t.id, dmg }];
  });
  const held: EventBody[] = b.hold;
  b.hold = null;
  emit(b, { t: 'devote', id, hits });
  for (const e of held) emit(b, e);
  b.turn = was === id ? null : was;
  grieve(b);
}
/** 긴장이 200에 닿은 사람을 차례로 본다. 온몸을 바칠지 뒤틀릴지는 판의 주사위가 정한다 */
function settleSnap(b: Battle) {
  while (b.snapping?.length) {
    const u = unitOf(b, b.snapping.shift()!);
    if (!u?.into) continue;
    emit(b, { t: 'glow', id: u.id });
    if (pct(b, u.devote ?? 0)) giveSelf(b, u.id); else crossOver(b, u.id);
  }
}
/** 살아 있는 적들이 한 마디씩 한다 */
function speak(b: Battle, cries: readonly Cry[] = []) {
  const done = new Set<string>();
  for (const [base, text] of cries) {
    const list = living(b, 'foe').filter((u) => u.id !== b.broke && !done.has(u.id));
    const u = list.find((x) => x.profile.base === base) ?? list[0];
    if (!u) return;
    done.add(u.id);
    emit(b, { t: 'speak', id: u.id, text });
  }
}
/**
 * 대본의 그 사람이 견디다 못해 온몸을 바꾸다 뒤틀린다 (prologue/schoolmate.ts).
 * 우리 줄 그 자리에서 뒤틀린 몸으로 일어나, 다음 라운드부터 남은 적과 여느 규칙대로 싸운다. 적은 전처럼 그 사람만 노린다.
 */
function breakDown(b: Battle) {
  const { who, say, into, cries } = b.script!.breaks!;
  const u = unitOf(b, who)!;
  delete b.breaking;
  b.turn = who;
  const rest = 200 - u.stress;
  if (rest > 0) { u.stress = 200; emit(b, { t: 'stress', list: [{ id: who, n: rest }] }); } // 맞아 쓰러지거나 마지막 적 앞에서도 긴장이 끝까지 차서 무너진다
  emit(b, { t: 'plead', id: who, text: say });
  clearGuard(b, u);
  b.heroes = [Object.assign(mkUnit(into, 'hero', 0), { id: who }), ...b.heroes.filter((x) => x !== u)]; // 뒤로 밀려나 있었어도 적에게 덤비려고 맨 앞에 선다
  b.rampage = who;
  settleAll(b);
  emit(b, { t: 'twist', id: who, name: into.name });
  speak(b, cries?.twist);
  newRound(b);
}
/** 뒤틀린 그 사람이 lead에게 달려든다. 구하러 온 사람이 있으면 대신 맞고, 남은 적은 달아나며, 같은 판이 이어진다 */
function turnOnLead(b: Battle) {
  const { into, cries, rescue: help } = b.script!.breaks!;
  const wild = unitOf(b, b.rampage!)!, lead = unitOf(b, b.script!.lead);
  delete b.breaking;
  delete b.rampage;
  for (const u of [...b.heroes]) if (!u.hero) removeUnit(b, u); // 불러낸 것은 함께 넘어가지 않고 부서진다
  for (const u of [...b.foes]) if (u.corpse) removeUnit(b, u); // 쓰러진 시체는 치운다. 그 자리에 뒤틀린 몸이 선다
  removeUnit(b, wild);
  const turned = enlist(b, into, 0);
  Object.assign(turned, { hp: wild.hp, dots: wild.dots, buffs: wild.buffs, mark: wild.mark, wet: wild.wet } satisfies Partial<Unit>); // 적에게 입은 상처는 그대로다
  b.broke = turned.id;
  b.turn = turned.id;
  emit(b, { t: 'change', id: turned.id });
  const claw = into.skills.find((s) => bites(s) && !s.all)!;
  const blow = (then: () => Hit) => {
    b.hold = [];
    const hit = then();
    const held: EventBody[] = b.hold;
    b.hold = null;
    emit(b, { t: 'strike', actor: turned.id, skill: claw.id, name: claw.name, hostile: true, hits: [hit] });
    for (const e of held) emit(b, e);
  };
  const scatter = () => { for (const u of living(b, 'foe')) if (u !== turned) leave(b, u, 'ran'); };
  if (!help || !lead) {
    scatter();
    if (lead) blow(() => {
      const dmg = Math.max(1, lead.hp);
      lead.hp = 0;
      if (!lead.door) { lead.door = true; emit(b, { t: 'door', id: lead.id }); }
      return { id: lead.id, dmg, notes: [] };
    });
    finish(b, 'lose');
    return;
  }
  b.script!.prey = undefined;
  joinWorldBattle(b, help.unit, help.ratio, help.at);
  emit(b, { t: 'rescue', id: help.unit.id, say: help.say });
  speak(b, cries?.run);
  scatter();
  blow(() => landStrike(b, turned, help.unit, claw, attackDamage(b, turned, help.unit, claw, false), false, { id: help.unit.id, notes: ['막아 줌'] }));
  b.save = { heroes: b.heroes.map((x) => [x, copyOf(x)]), foe: [turned, copyOf(turned)], light: b.light };
  newRound(b);
}
/** 하던 라운드를 거두고 다음 라운드부터 시작한다 */
function newRound(b: Battle) {
  Object.assign(b, { queue: [], turn: null, closed: true, stall: 0, rushed: false, aims: [], ask: null } satisfies Partial<Battle>);
}
function copyOf(u: Unit): Unit {
  const c = { ...u, dots: u.dots.map((d) => ({ ...d })), buffs: u.buffs.map((x) => ({ ...x })), used: { ...u.used }, cd: { ...u.cd } };
  delete c.attackMul; // 세계의 몸을 보고 그때그때 나오는 값이라 적어 두지 않는다
  return c;
}
/** 졌지만 구하러 온 순간부터 다시 싸울 수 있다 */
export const canRetry = (b: Battle) => b.outcome === 'lose' && !!b.save;
/** 구하러 온 순간으로 되돌려 다시 싸운다. 그동안 다친 것과 쓴 것은 없던 일이 되고, 주사위는 이어서 굴린다 */
export function retry(b: Battle): boolean {
  if (!canRetry(b)) return false;
  const back = ([u, was]: [Unit, Unit]) => {
    for (const k of Object.keys(u) as (keyof Unit)[]) if (k !== 'attackMul' && !(k in was)) delete (u as Partial<Unit>)[k];
    return Object.assign(u, copyOf(was));
  };
  const { heroes, foe, light } = b.save!;
  b.heroes.splice(0, b.heroes.length, ...heroes.map(back));
  b.foes.splice(0, b.foes.length, back(foe));
  delete b.slain[foe[0].id];
  Object.assign(b, { outcome: null, light, events: [] } satisfies Partial<Battle>);
  newRound(b);
  settleAll(b);
  advance(b);
  return true;
}
function finish(b: Battle, outcome: Outcome) {
  for (const u of [...b.foes]) { if (u.charm) uncharm(b, u); else if (u.held) release(b, u); }
  const lead = b.script?.lead;
  if (outcome === 'fled' && (!b.heroes.length || (lead && !b.heroes.some((u) => u.id === lead)))) outcome = 'lose';
  b.outcome = outcome;
  b.turn = null;
  b.queue = [];
  emit(b, { t: 'end', outcome });
}
/** 소환된 적도 남은 차례 사이에 끼어든다. 이미 굴린 값은 유지한다. */
function addInitiative(b: Battle, units: Unit[]) {
  const late = b.round === 1 && b.surprised === 'foe' ? 'foe' : null;
  for (const u of units) {
    for (let n = u.profile.turns ?? u.profile.foe?.turns ?? 1; n > 0; n--) {
      b.queue.push({ id: u.id, v: stat(u, 'spd') + between(b, 1, 8) - (u.side === late ? 100 : 0) });
    }
  }
  b.queue.sort((x, y) => y.v - x.v);
}
function startRound(b: Battle) {
  const left = living(b, 'foe');
  const slow = b.round > 0 && !b.rampage && b.heroes.length >= RULES.stall.heroes && left.length <= RULES.stall.foes && b.attacks < RULES.stall.acts && !left.some((u) => u.profile.foe?.noStall || u.profile.size > 1);
  const rushed = slow && left.every((u) => RUSHED.has(u.profile.base));
  b.stall = slow ? b.stall + (rushed && b.rushed ? RULES.stall.call : 1) : 0;
  b.rushed = rushed;
  b.attacks = 0;
  b.round++;
  b.closed = false;
  settleAll(b);
  for (const u of [...b.foes]) if (u.corpse && --u.corpse <= 0) removeUnit(b, u);
  for (const u of [...b.heroes, ...b.foes]) u.now = 0;
  if (b.round > 1) for (const u of living(b, 'foe')) {
    const shapes = u.profile.foe?.shapes?.filter(([, , on]) => ranksIn(b.foes, u).some((r) => on.includes(String(r))));
    if (shapes?.length) become(b, u, weighted(b, shapes, (x) => x[1])[0], 100, false);
  }
  const call = b.stall >= RULES.stall.call;
  if (call) { b.stall = 0; b.rushed = false; reinforce(b); }
  // 기습당한 적은 맨 나중에 움직인다. 우리가 당하면 자리만 뒤섞인다
  addInitiative(b, [...b.heroes.filter((u) => !b.rampage || u.id === b.rampage || !u.hero), ...living(b, 'foe')]);
  emit(b, { t: 'round' });
  if (b.stall === RULES.stall.rounds) addStress(b, b.heroes.map((u) => ({ u, n: RULES.stall.stress })));
  for (const u of [...b.foes]) if (here(b, u) && !u.corpse) {
    squeeze(b, u);
    // 움직이지 않는 적은 라운드가 바뀔 때 상처와 힘의 날수를 센다
    if (u.profile.foe?.turns === 0 && here(b, u)) { ache(b, u); if (here(b, u) && !u.corpse) fade(b, u); }
  }
}
/** 시간을 끌면 그곳의 적이 더 온다 */
function reinforce(b: Battle) {
  const list = b.course ? mashesOf(b.course.place, b.course.level, 'stall') : [];
  if (!list.length) return;
  for (const k of weighted(b, list, (m) => m.w).foes) {
    if (!makeRoom(b, FOES[k].size)) break;
    const u = enlist(b, FOES[k], b.foes.length);
    emit(b, { t: 'say', id: u.id, text: '지원군이 온다' });
  }
}
/** 갇히거나 붙들린 사람이 라운드마다 겪는 일 */
function squeeze(b: Battle, pot: Unit) {
  const c = pot.profile.foe?.caged;
  const h = pot.held ?? b.heroes.find((x) => x.stuck === pot.id);
  if (!c || !h) return;
  const n = Math.round((h.max * c.hurt) / 100);
  if (n) { h.hp = Math.max(0, h.hp - n); emit(b, { t: 'say', id: pot.id, text: `갇힌 사람이 다친다 (-${n})` }); }
  if (c.stress) addStress(b, [{ u: h, n: c.stress }]);
  const door = c.door && h.hp <= 0;
  if (!door && !(c.mind && h.mind && !h.mind.good) && (pot.held || h.stuck)) return;
  release(b, pot);
  become(b, pot, c.empty);
  emit(b, { t: 'change', id: pot.id });
  if (door && !h.door) enterDoor(b, h);
}
function endTurn(b: Battle, u: Unit) {
  // 한 라운드에 여러 번 움직이면 첫 차례에만 날수를 센다
  if (u.now < 2) fade(b, u);
  u.freed = false;
  b.turn = null;
  if (u.charm && --u.charm.turns <= 0 && here(b, u)) uncharm(b, u);
  if (!checkEnd(b)) bonus(b, 'turn');
}
function fade(b: Battle, u: Unit) {
  u.buffs = u.buffs.filter((x) => x.turns >= LONG || --x.turns > 0);
  if (u.mark > 0 && u.mark < LONG) u.mark--;
  if (u.wet > 0) u.wet--;
  if (u.pinned) u.pinned--;
  if (u.drowsy > 0 && !--u.drowsy) { u.asleep = true; knockOut(b, u); }
  if (u.hide > 0) u.hide--;
  if (u.riposte > 0) u.riposte--;
  if (u.guard && --u.guard.turns <= 0) u.guard = null;
}
/** 피와 독, 불안이 한 번 돈다 */
function ache(b: Battle, u: Unit) {
  for (const kind of ['bleed', 'blight', 'burn', 'dread'] as const) {
    const sum = u.dots.filter((d) => d.kind === kind).reduce((all, d) => all + d.n, 0);
    const n = u.tough ? Math.min(1, sum) : sum;
    if (!n || !here(b, u) || u.corpse) continue;
    if (kind === 'dread') { addStress(b, [{ u, n }]); continue; }
    b.hold = [];
    // 피와 독으로 죽은 적은 시체를 남기지 않는다
    hurt(b, u, n, true);
    const held: EventBody[] = b.hold;
    b.hold = null;
    emit(b, { t: 'dot', id: u.id, dmg: n, kind });
    for (const e of held) emit(b, e);
  }
  u.dots = u.dots.filter((d) => --d.turns > 0);
}
/** 다음에 플레이어가 고를 차례나 판이 끝날 때까지 돌린다 */
function advance(b: Battle) {
  for (settleSnap(b); !checkEnd(b); settleSnap(b)) {
    if (b.ask) return;
    if (!b.queue.length) {
      if (b.closed && b.script?.rounds && b.round >= b.script.rounds) { b.ranOut = true; finish(b, b.script.unbeatable ? 'lose' : 'win'); return; }
      if (b.closed && b.worldRounds) return;
      if (b.closed) { startRound(b); bonus(b, 'start'); } else { b.closed = true; bonus(b, 'end'); }
      continue;
    }
    const u = unitOf(b, b.queue.shift()!.id);
    if (!u || u.corpse) continue;
    b.turn = u.id;
    u.acts++;
    u.now++;
    for (const k of Object.keys(u.cd)) u.cd[k]--;
    const pal = u.profile.foe?.pal;
    if (pal?.heal && living(b, 'foe').some((x) => x.profile.base === pal.who)) { const got = mend(u, (u.max * pal.heal) / 100); if (got) emit(b, { t: 'heal', id: u.id, n: got }); }
    if (u.now < 2) ache(b, u);
    if (!here(b, u) || u.corpse || b.breaking || b.snapping?.includes(u.id)) { b.turn = null; continue; }
    if (u.stunned) {
      const text = u.asleep ? '잠들어 차례를 놓친다' : '기절해서 차례를 놓친다';
      u.stunned = u.asleep = false;
      u.buffs.push({ buff: { stunRes: RULES.stunGuard }, turns: 2, from: 'stun' });
      emit(b, { t: 'say', id: u.id, text });
      endTurn(b, u);
      continue;
    }
    emit(b, { t: 'turn', id: u.id });
    if (!u.charm && u.quirk === 'due') { // 겁쟁이: 차례를 써서 한 칸 물러나 막는다
      u.quirk = 'done';
      emit(b, { t: 'say', id: u.id, text: QUIRK_SAY.cautious });
      shift(b, u, 1);
      apply(b, u, u, u.profile.heirloom!.brace, { id: '', notes: [] });
      endTurn(b, u);
      continue;
    }
    const lunge = u.charm ? undefined : lungeOf(b, u);
    if (lunge) { // 욕심쟁이: 차례를 쓰지 않고 먼저 친다
      u.quirk = 'done';
      emit(b, { t: 'say', id: u.id, text: QUIRK_SAY.ambitious });
      runSkill(b, u, lunge.s, lunge.t);
      settleSnap(b);
      if (checkEnd(b)) return;
      if (!here(b, u) || u.corpse || !b.turn) { b.turn = null; continue; }
    }
    if (u.charm) { charmTurn(b, u); endTurn(b, u); continue; }
    if (u.id === b.rampage) {
      const before = living(b, 'foe').length;
      foeTurn(b, u);
      const left = living(b, 'foe').length;
      if (!b.cried && left && left < before) { b.cried = true; speak(b, b.script!.breaks!.cries?.fall); }
      endTurn(b, u);
      continue;
    }
    if (u.side === 'foe' || !u.hero) { foeTurn(b, u); endTurn(b, u); continue; }
    const quiet = b.uproar;
    b.uproar = false;
    if (mindTurn(b, u, quiet)) { endTurn(b, u); continue; }
    if (!here(b, u)) { b.turn = null; continue; }
    return;
  }
}
/** 무너지거나 각성한 사람이 제멋대로 하는 짓. 차례를 써 버렸으면 true */
function mindTurn(b: Battle, u: Unit, quiet: boolean): boolean {
  // 붕괴한 사람이 잇달아 일을 내지는 않는다
  if (!u.mind || (quiet && !u.mind.good)) return false;
  const acts = Object.entries(u.mind.acts) as [keyof Mind['acts'], number][];
  let r = roll(b) * acts.reduce((n, [, w]) => n + w, 0);
  const what = acts.find(([, w]) => (r -= w) < 0)?.[0] ?? 'none';
  const say = (text: string) => emit(b, { t: 'say', id: u.id, text });
  if (what !== 'none' && !u.mind.good) b.uproar = true;
  switch (what) {
    case 'turn': betray(b, u); return false;
    case 'bark': say('동료를 괴롭힌다'); addStress(b, others(b, u).map((x) => ({ u: x, n: RULES.bark }))); return false;
    case 'step': shift(b, u, u.mind.step ?? (pct(b, 50) ? 1 : -1)); say('멋대로 자리를 옮긴다'); return false;
    case 'skip': say('꼼짝하지 않는다'); return true;
    case 'hurt': say('제 몸을 해친다'); hurt(b, u, Math.max(1, Math.round(u.max * 0.1))); return !here(b, u);
    case 'mark': u.mark = 3; say('차라리 나를 치라고 외친다'); return false;
    case 'wild': {
      const ready = skillsOf(u).filter((x) => !x.free && !whyNot(b, u, x));
      if (!ready.length) return false;
      const s = pick(b, ready);
      say('제멋대로 움직인다');
      runSkill(b, u, s, pick(b, targetsOf(b, u, s)));
      return true;
    }
    case 'calmMe': say('숨을 고른다'); addStress(b, [{ u, n: -15 }]); return false;
    case 'calmAll': say('모두를 다잡는다'); addStress(b, others(b, u).map((x) => ({ u: x, n: -4 }))); return false;
    case 'aidOne': { const x = pick(b, others(b, u).length ? others(b, u) : [u]); addBuff(b, x, { acc: 10, crit: 10 }, 3); emit(b, { t: 'say', id: x.id, text: '눈이 밝아진다' }); return false; }
    case 'aidAll': say('모두의 힘을 끌어낸다'); for (const x of others(b, u)) addBuff(b, x, { dmg: 15 }, 3); return false;
    case 'heal': { const got = mend(u, u.max * 0.1); if (got) emit(b, { t: 'heal', id: u.id, n: got }); return false; }
    default: return false;
  }
}
/** 홀린 사람은 제 동료를 친다 */
function charmTurn(b: Battle, u: Unit) {
  const by = unitOf(b, u.charm!.by);
  addStress(b, [{ u, n: by?.profile.foe?.charmStress ?? 0 }]);
  if (!here(b, u) || !b.heroes.length) return;
  const ready = skillsOf(u).filter((s) => s.side === 'enemy' && !s.free && !whyNot(b, u, s));
  if (!ready.length) { emit(b, { t: 'say', id: u.id, text: '홀린 채 서 있다' }); return; }
  const s = pick(b, ready);
  runSkill(b, u, s, pick(b, targetsOf(b, u, s)));
}

// ── 적의 두뇌: 자료 줄(Want)을 그대로 읽는다 ───────────────
/** 그 줄의 조건이 지금 맞나 */
function wants(b: Battle, u: Unit, d: Want): boolean {
  const foes = living(b, 'foe').filter((x) => !x.hero);
  const count = (list: readonly Unit[], ok: (x: Unit) => boolean) => list.filter(ok).length;
  const within = (n: number, lo = 0, hi = Infinity) => n >= lo && n <= hi;
  const kin = d.ally ? count(b.foes, (x) => !x.hero && baseOf(x) === d.ally) : 0;
  if (d.k === 'ally_alive_skill' && !kin) return false;
  if (d.k === 'ally_dead_skill' && kin) return false;
  if (d.k === 'ally_last_damaged' && b.lastHurt !== d.ally) return false;
  if (d.k === 'last_skill' && b.last !== d.last) return false;
  if (d.k === 'hp_ratio_threshold') { if (u.hp / u.max > d.hp!) return false; }
  else if (d.hp && !foes.some((x) => x.hp / x.max < d.hp!)) return false;
  return within(kin, d.allyMin, d.allyMax) && within(foes.length, d.nMin, d.nMax) && within(sizeOf(living(b, 'foe')), d.sizeMin, d.sizeMax) && within(b.heroes.length, d.heroMin, d.heroMax)
    && !(d.first && u.now !== 1) && !(d.turn && u.acts !== d.turn) && u.acts >= (d.turnMin ?? 0)
    && count(b.heroes, (x) => x.mark > 0) <= (d.markedMax ?? 9) && count(b.heroes, (x) => !x.mark) >= (d.unmarkedMin ?? 0) && count(b.heroes, (x) => !x.stunned) >= (d.freshMin ?? 0)
    && count(b.heroes, (x) => !x.door) >= (d.safeMin ?? 0) && count(b.heroes, (x) => !!x.mind?.good) <= (d.goodMax ?? 9) && count(foes, (x) => !!x.guard) <= (d.guardedMax ?? 9)
    && count(b.foes, (x) => !!x.charm) <= (d.charmMax ?? 9);
}
/** 지금 써도 헛일이 아닌 기술인가 */
function sensible(b: Battle, u: Unit, s: Skill): boolean {
  if (whyNot(b, u, s) || (u.cd[s.id] ?? 0) > 0) return false;
  if (s.fx.some((f) => f.do === 'cage')) { const pot = potOf(b, u); if (!pot || (pot !== u && b.heroes.length < 2)) return false; }
  const calls = s.side === 'self' ? s.fx.filter((f) => f.do === 'summon') : [];
  return !calls.length || calls.some((f) => callable(b, f.who!, u.side).length > 0);
}
export function skillWeights(b: Battle, u: Unit) {
  const ready = u.skills.filter((s) => sensible(b, u, s));
  const score = new Map<Skill, number>();
  for (const d of u.profile.foe!.brain.pick) {
    if (!wants(b, u, d)) continue;
    const list = ready.filter((s) => {
      if (d.s && s.id !== d.s) return false;
      if (d.k === 'heal_skill') return !!s.heal;
      if (d.k === 'effect_key_status_skill') return s.vs?.on === 'mark' && targetsOf(b, u, s).some((t) => t.mark > 0);
      if (d.k === 'fill_ally_captor_empty_skill') return s.fx.some((f) => f.do === 'cage');
      return true;
    });
    for (const s of list) score.set(s, (score.get(s) ?? 0) + (d.w + (d.perRound ?? 0) * (b.round - 1)) / list.length);
  }
  return score;
}
function chooseSkill(b: Battle, u: Unit): Skill | null {
  const good = [...skillWeights(b, u)].filter(([, n]) => n > 0);
  return good.length ? weighted(b, good, (x) => x[1])[0] : null;
}
/** 누구를 노리나: 줄마다 맞는 상대에게 비중을 더하고, 그 비중대로 고른다. 칠 수 있는 무리도 함께 준다 */
function chooseTarget(b: Battle, u: Unit, s: Skill): { t: Unit; pool: Unit[] } | null {
  let pool = targetsOf(b, u, s);
  if (s.side === 'self') return { t: u, pool };
  const mine = s.side === 'ally' ? 'a' : 'e';
  let list = u.profile.foe!.brain.aim.filter((d) => (!d.s || d.s === s.id) && d.to?.includes(mine));
  if (list.some((d) => d.only)) list = list.filter((d) => d.only);
  if (list.some((d) => d.k === 'rank_target')) pool = pool.filter((t) => ranksIn(lineOf(b, t.side), t).some((r) => b.aims.includes(r)));
  if (!pool.length) return null;
  const score = targetWeights(b, pool, list);
  const good = pool.filter((t) => score.get(t)! > 0);
  const rest = pool.filter((t) => score.get(t)! >= 0);
  return { t: good.length ? weighted(b, good, (t) => score.get(t)!) : pick(b, rest.length ? rest : pool), pool };
}

/** 조건은 각 가중치 줄에만 적용한다. 비교에서 빠진 상대도 다른 줄에서는 점수를 받을 수 있다. */
export function targetWeights(b: Battle, pool: Unit[], list: Want[]) {
  const score = new Map(pool.map((t) => [t, 0]));
  /** 그 값이 가장 크거나(most) 작은 상대들 */
  const edge = (of: readonly Unit[], value: (t: Unit) => number, most?: number) => {
    const best = of.reduce((n, t) => (most ? Math.max(n, value(t)) : Math.min(n, value(t))), most ? -Infinity : Infinity);
    return of.filter((t) => value(t) === best);
  };
  for (const d of list) {
    const some = pool.filter((t) => (!d.ally || t.profile.base === d.ally)
      && !(d.skipStunned && t.stunned) && !(d.skipDoor && t.door)
      && !(d.skipGuard && (t.guard || lineOf(b, t.side).some((x) => x.guard?.by === t.id))));
    const to = d.k === 'marked_target' ? some.filter((t) => t.mark > 0) : d.k === 'stunned_target' ? some.filter((t) => t.stunned)
      : d.k === 'stress_target' ? edge(some, (t) => t.stress, d.most) : d.k === 'health_target' ? edge(some, (t) => t.hp / t.max)
      : d.k === 'resistance_target' ? edge(some.filter((t) => d.door || !t.door), (t) => stat(t, d.res!), d.most)
      : d.k === 'fill_ally_captor_empty_target' ? some.filter((t) => !t.door && !t.stuck) : some;
    for (const t of to) score.set(t, score.get(t)! + d.w);
  }
  return score;
}
/** 자료에 쉬는 라운드가 적힌 기술은 쓰고 나면 그만큼 기다린다 */
function rest(u: Unit, s: Skill) {
  const wait = u.profile.foe?.brain.cd?.[s.id];
  if (wait) u.cd[s.id] = wait + 1;
}
/** 그 기술을 쓴다. 맞을 상대가 없으면 false */
function foeUse(b: Battle, u: Unit, s: Skill): boolean {
  const aim = chooseTarget(b, u, s);
  if (!aim) return false;
  rest(u, s);
  runSkill(b, u, s, aim.t, aim.pool);
  return true;
}
function foeTurn(b: Battle, u: Unit) {
  if (u.profile.foe!.job || u.profile.foe!.wise) { jobTurn(b, u); return; }
  const s = chooseSkill(b, u);
  if (s && foeUse(b, u, s)) return;
  const stuck = u.skills.some((x) => x.launch.length && !ranksIn(b.foes, u).some((r) => x.launch.includes(r)));
  if (stuck) shift(b, u, -1);
  emit(b, { t: 'say', id: u.id, text: stuck ? '자리를 옮긴다' : '때를 기다린다' });
}

// ── 직업으로 싸우는 적의 두뇌 ─────────────────────────────
/** 그 공격이 상대 하나에게 얼마나 값지나: 깎을 체력 × 맞을 확률. 쓰러뜨릴 수 있으면 더 친다 */
function worth(u: Unit, x: Unit, s: Skill): number {
  if (x.corpse) return 0.1;
  if (s.el === 'blast' && x.wet > 0) return 0;
  const [lo, hi] = damageRange(u, x, s);
  const dot = s.fx.reduce((n, f) => n + (f.to === 'it' && !soaked(u, x, s, f) && (f.do === 'bleed' || f.do === 'blight' || (f.do === 'burn' && !x.wet)) ? (f.n ?? 0) * 2 : 0), 0);
  const stunning = (s.fx.some((f) => f.do === 'stun') || (s.el === 'cold' && x.wet > 0)) && !x.stunned && stat(x, 'stunRes') < 60 ? 3.5 : 0;
  // 졸음은 저항을 굴리지 않으니 기절만큼 값지다
  const lulling = s.fx.some((f) => f.do === 'drowsy') && !x.drowsy && !x.stunned ? 3.5 : 0;
  return (hitChance(u, x, s) / 100) * (Math.min(x.hp, (lo + hi) / 2 + dot) + stunning + lulling) * (lo >= x.hp ? 1.6 : 1);
}
/** 다치게 하는 것 말고 그 기술이 주는 이득. 이미 걸린 것과 쓸 곳 없는 것은 세지 않는다 */
function bonusWorth(b: Battle, u: Unit, t: Unit, s: Skill): number {
  if (s.el === 'blast' && t.wet > 0) return 0;
  const mates = others(b, u);
  let n = 0;
  for (const f of s.fx) {
    const to = f.to === 'it' ? t : u;
    if (to.corpse || (f.to === 'mates' && !mates.length)) continue;
    // 표식은 그 표식을 노리는 기술이 우리에게 있을 때만 쓸모가 있다
    if (f.do === 'mark' && to.side !== u.side && !to.mark && [u, ...mates].some((x) => x.skills.some((k) => k.vs?.on === 'mark'))) n += 4;
    // 적시는 것도 같다: 젖은 상대를 노리는 기술이 우리에게 있을 때만. 우리 편에게는 붙은 불을 끄는 만큼 값지다
    else if (f.do === 'wet' && to.side !== u.side && !to.wet && [u, ...mates].some((x) => x.skills.some((k) => k.el === 'cold' || shockOf(k)))) n += 4;
    else if (f.do === 'wet' && to.side === u.side) n += Math.min(4, to.dots.reduce((all, d) => all + (d.kind === 'burn' ? d.n : 0), 0));
    else if (f.do === 'riposte' && !u.riposte) n += 2;
    else if (f.do === 'hide' && !to.hide) n += 3;
    else if (f.do === 'cure') n += Math.min(4, to.dots.reduce((all, d) => all + (d.kind === 'dread' ? 0 : d.n), 0));
    else if (f.do === 'guard' && !to.guard && to.hp < to.max * 0.6) n += 5;
    else if (f.do === 'heal') n += Math.min(f.n ?? 0, to.max - to.hp);
    else if (f.do === 'unstun' && mates.some((x) => x.stunned)) n += 4;
    // 힘을 돋우는 기술은 한 번이면 된다. 적에게 거는 약화는 덤으로만 친다
    else if (f.do === 'buff' && f.buff && (s.side === 'enemy' ? f.to === 'it' : !u.used[s.id])) n += s.side === 'enemy' ? 0.8 : Object.entries(f.buff).some(([k, v]) => (k === 'dmg' || k === 'prot' || k === 'dodge' || k === 'acc') && v > 0) ? (f.turns ?? 3) >= LONG ? 4 : 2.5 : 0;
  }
  if (s.heal && t.hp < t.max * 0.6) n += Math.min((s.heal[0] + s.heal[1]) / 2, t.max - t.hp) * 1.2;
  return n;
}
/** 기술과 상대를 하나씩 짝지어 값을 매기고, 값진 것이 자주 나오게 고른다. 늘 최선만 두지는 않아 사람처럼 흔들린다 */
function jobTurn(b: Battle, u: Unit) {
  chooseArm(b, u);
  const list: { s: Skill; t: Unit; v: number }[] = [];
  for (const s of skillsOf(u)) {
    if (s.free || !sensible(b, u, s)) continue;
    const pool = targetsOf(b, u, s);
    // 문턱에 선 사람은 체력이 0이라 한 대 값으로만 친다. 일부러 거기만 노리지는 않는다
    const value = (t: Unit) => (s.side === 'enemy' ? (t.door ? (bites(s) ? 4 * hitChance(u, t, s) / 100 : 0) : worth(u, t, s)) : 0) + bonusWorth(b, u, t, s);
    if (s.all) list.push({ s, t: pool[0], v: pool.reduce((n, t) => n + value(t), 0) });
    else for (const t of pool) list.push({ s, t, v: value(t) });
  }
  const good = list.filter((x) => x.v >= 1);
  if (good.length) { const best = weighted(b, good, (x) => x.v ** 2); rest(u, best.s); runSkill(b, u, best.s, best.t); return; }
  // 할 만한 것이 없는 칸이면 공격할 수 있는 칸 쪽으로 간다
  const line = lineOf(b, u.side), at = ranksIn(line, u)[0];
  const spots = u.skills.filter((s) => bites(s)).flatMap((s) => s.launch).filter((r) => r <= line.length);
  const to = spots.sort((x, y) => Math.abs(x - at) - Math.abs(y - at)).find((r) => r !== at);
  if (to) shift(b, u, Math.sign(to - at) * Math.min(u.profile.move[to < at ? 0 : 1], Math.abs(to - at)));
  emit(b, { t: 'say', id: u.id, text: to ? '자리를 옮긴다' : '때를 기다린다' });
}
/** 덤 차례: 라운드가 시작하거나 끝날 때, 또는 누군가의 차례가 끝날 때 정해진 기술을 쓴다 */
function bonus(b: Battle, at: NonNullable<Want['at']>) {
  const wild = b.rampage ? unitOf(b, b.rampage) : undefined; // 우리 줄에서 날뛰는 뒤틀린 동료도 덤 차례를 쓴다
  for (const u of [...b.foes, ...(wild ? [wild] : [])]) {
    if (b.ask || checkEnd(b)) return;
    const list = u.profile.foe?.brain.extra;
    if (!list || !here(b, u) || u.corpse) continue;
    const d = list.find((x) => x.at === at && wants(b, u, x) && !(x.fit && u.stunned) && !(x.cool && (u.cd[x.s!] ?? 0) > 0));
    const s = d?.s ? u.skills.find((x) => x.id === d.s)! : null;
    if (!d || (s && (whyNot(b, u, s) || (s.side === 'self' && !sensible(b, u, { ...s, id: '' })) || !chooseTarget({ ...b }, u, s)))) continue;
    b.turn = u.id;
    b.last = b.lastHurt = '';
    if (s?.ask) { b.ask = { by: u.id, skill: s.id }; emit(b, { t: 'ask', id: u.id, name: s.name }); b.turn = null; return; }
    emit(b, { t: 'turn', id: u.id });
    if (s) foeUse(b, u, s); else foeTurn(b, u);
    b.turn = null;
  }
  if (at === 'turn') b.last = b.lastHurt = '';
  checkEnd(b);
}

/** 후퇴가 금지된 판과 기습당한 첫 라운드에는 물러날 수 없다 */
export const canFlee = (b: Battle) => !b.noRetreat && !b.script?.noFlee && !(b.round === 1 && b.surprised === 'hero');

// ── 플레이어 행동 ─────────────────────────────────────────
export function moveTargets(b: Battle, u: Unit): Unit[] {
  const r = b.heroes.indexOf(u);
  if (u.stuck || u.pinned) return [];
  const [fwd, back] = u.profile.move;
  return b.heroes.filter((x, i) => x !== u && i >= r - fwd && i <= r + back);
}
/** 규칙에 맞지 않으면 아무것도 하지 않고 false */
export function act(b: Battle, a: { kind: 'arm'; arm: number } | { kind: 'skill'; skill: string; target: string } | { kind: 'move'; target: string } | { kind: 'pass' } | { kind: 'retreat' } | { kind: 'offer'; target: string } | { kind: 'talk'; offer: string; target: string; item?: string } | { kind: 'gentle' }): boolean {
  if (a.kind === 'offer') {
    const t = b.heroes.find((x) => x.id === a.target);
    const by = b.ask && unitOf(b, b.ask.by);
    if (!t || !by) return false;
    const s = by.skills.find((x) => x.id === b.ask!.skill)!;
    b.ask = null;
    runSkill(b, by, s, t);
    advance(b);
    return true;
  }
  const u = actor(b);
  if (!u) return false;
  if (a.kind === 'retreat' && !canFlee(b)) return false;
  if (a.kind === 'gentle') {
    if (b.talk?.who !== u.id) return false;
    if (isGentle(u)) u.buffs = u.buffs.filter((x) => x.from !== 'gentle');
    else u.buffs.push({ buff: { dmg: RULES.gentle }, turns: LONG, from: 'gentle' });
    return true;
  }
  // 무기를 바꿔 쥐는 데는 차례가 들지 않는다
  if (a.kind === 'arm') {
    if (!armsReady(u).includes(a.arm) || u.awake) return false;
    grip(u, a.arm);
    return true;
  }
  const say = (text: string) => emit(b, { t: 'say', id: u.id, text });
  if (a.kind === 'skill') {
    const s = skillsOf(u).find((x) => x.id === a.skill);
    const t = unitOf(b, a.target);
    if (!s || !t || whyNot(b, u, s) || !targetsOf(b, u, s).includes(t)) return false;
    runSkill(b, u, s, t);
    if (s.free && here(b, u)) { u.freed = true; settleSnap(b); if (!checkEnd(b) && !b.turn) advance(b); return true; }
  } else if (a.kind === 'move') {
    const t = moveTargets(b, u).find((x) => x.id === a.target);
    if (!t) return false;
    u.used.move = (u.used.move ?? 0) + 1;
    if (refuses(b, u, 'move')) say('움직이지 않겠다고 버틴다');
    else { shift(b, u, b.heroes.indexOf(t) - b.heroes.indexOf(u)); say('자리를 옮긴다'); }
  } else if (a.kind === 'talk') {
    const t = living(b, 'foe').find((x) => x.id === a.target);
    const o = t && b.talk?.who === u.id ? b.talk.offers(b, t, a.item).find((x) => x.id === a.offer) : undefined;
    if (!t || !o || o.why) return false;
    u.used.talk = (u.used.talk ?? 0) + 1;
    say(o.name);
    const ok = pct(b, o.chance * 100);
    b.talk!.used(t, o.id, ok, a.item);
    if (o.id === 'bracelet') u.used['item:bracelet'] = 1;
    if (ok) leave(b, t, o.end);
    else emit(b, { t: 'say', id: t.id, text: '통하지 않는다' });
  } else if (a.kind === 'pass') {
    say('차례를 넘긴다');
    addStress(b, [{ u, n: RULES.passStress }]);
  } else if (!refuses(b, u, 'retreat') && pct(b, RULES.retreat + RULES.retreatStep * b.retreats)) {
    addStress(b, [...b.heroes].map((x) => ({ u: x, n: RULES.retreatStress })));
    settleSnap(b);
    if (!checkEnd(b)) finish(b, 'fled'); // 물러나던 참에 바친 몸이 남은 적을 모두 쓰러뜨렸으면 이긴 것이다
    return true;
  } else { b.retreats++; say('빠져나가지 못한다'); }
  endTurn(b, u);
  advance(b);
  return true;
}

// ── 나선 길: 싸움 다섯을 잇달아 치른다 ─────────────────────
export interface Pick { key: string; skills: string[]; gear?: string[]; /** 의지 단계와 강화. 없으면 갓 나선 사람 */ tier?: Tier; /** 시험판의 속성 시험 */ trial?: boolean }
export interface Trip extends Dice { party: Unit[]; fights: string[][]; at: number; food: number; eaten: Record<string, number>; light: number; course: Course }
/** 고르지 않았을 때 들고 나가는 기술 넷 (미카는 모두) */
export const defaultSkills = (p: Profile) => (p.key === 'mika' ? p.skills : p.skills.slice(0, 4)).map((s) => s.id);
export function newTrip(seed: number, picks: readonly Pick[], light = 100, course: Course = HOME): Trip {
  const t: Trip = { rng: seed | 0, party: [], fights: [], at: 0, food: RULES.food, eaten: {}, light, course };
  t.party = picks.map((x, i) => {
    const tier = x.tier ?? fullTier(0);
    const base = grown(HEROES.find((h) => h.key === x.key)!, tier);
    const p = { ...(x.trial ? trialOf(base) : base), forge: forgeOf(tier) };
    const u = mkUnit(p, 'hero', i, p.skills.filter((s) => x.skills.includes(s.id)));
    u.gear = (x.gear ?? []).map((id) => trinketOf(id)!);
    // 1단계 곳은 갓 나선 사람(0단계)도 제자리로 친다
    u.short = clamp(course.level - Math.max(1, x.tier?.level ?? 0), 0, 6);
    u.stress = SHORT.start[u.short];
    return u;
  });
  settle(t.party, [], light, 0);
  for (const u of t.party) u.hp = u.max;
  if (course.solo) t.fights.push([course.solo]);
  else for (const k of planOf(course)) {
    const all = mashesOf(course.place, course.level, k);
    if (k === 'boss') { t.fights.push(all[course.boss!].foes); continue; }
    const fresh = all.filter((m) => !t.fights.some((f) => f.join() === m.foes.join()));
    t.fights.push(weighted(t, fresh.length ? fresh : all, (m) => m.w).foes);
  }
  return t;
}
export const startFight = (t: Trip) => newBattle(Math.floor(roll(t) * 2 ** 31), t.party, t.fights[t.at], { light: t.light, course: t.course });
/** 이긴 뒤 숨을 돌린다. 체력·긴장·붕괴·후유증은 그대로 남고 싸움 중의 힘과 상태만 걷힌다 */
export function afterFight(t: Trip, b: Battle) {
  t.party = b.heroes;
  t.at++;
  t.eaten = {};
  for (const u of t.party) {
    u.buffs = u.buffs.filter((x) => x.from === 'mind' || x.from === 'wound');
    Object.assign(u, { dots: [], stunned: false, mark: 0, wet: 0, drowsy: 0, asleep: false, hide: 0, riposte: 0, guard: null, awake: false, used: {}, freed: false, stuck: null, pinned: 0, jetAt: undefined, charm: null, quirk: undefined } satisfies Partial<Unit>);
  }
  settle(t.party, [], t.light, 0);
}
/** 한 입에 드는 먹을 것. 덜 먹거나 더 먹게 하는 장신구가 있다 */
export const biteOf = (u: Unit) => Math.max(0, 1 + stat(u, 'food') / 100);
export const canEat = (t: Trip, u: Unit) => t.food >= biteOf(u) - 1e-9 && u.hp < u.max && (t.eaten[u.id] ?? 0) < RULES.foodMax;
export function eat(t: Trip, u: Unit): boolean {
  if (!canEat(t, u)) return false;
  t.food = Math.round((t.food - biteOf(u)) * 10) / 10;
  t.eaten[u.id] = (t.eaten[u.id] ?? 0) + 1;
  mend(u, Math.max(1, u.max * RULES.foodHeal / 100));
  return true;
}

/** 재질 갑옷 앞에서는 뚫는 무기부터, 아니면 등급이 높은 무기부터 고른다. 등급이 같으면 닳지 않는 무기다 */
function bestArm(u: Unit, shell = false) {
  const rank = (a: Arm) => (shell && a.fresh.profile.power ? 100 : 0) + (a.rank ?? a.fresh.profile.forge?.[0] ?? 0);
  return armsReady(u).reduce((top, i) => {
    const arm = u.arms![i], previous = u.arms![top], higher = rank(arm) - rank(previous);
    return higher > 0 || (higher === 0 && !arm.wear && previous.wear) ? i : top;
  });
}

export function chooseArm(b: Battle, u: Unit) {
  if (!u.arms || u.arms.length < 2 || u.awake) return;
  const best = bestArm(u, living(b, u.side === 'hero' ? 'foe' : 'hero').some((x) => x.profile.foe?.shell && !x.bare));
  if (best !== u.arm) grip(u, best);
}

/** 자동 플레이 한 수 (균형 확인용): 위험한 사람을 돌보고, 아니면 가장 많이 깎는 공격을 고른다 */
export function autoAct(b: Battle) {
  if (b.ask) { act(b, { kind: 'offer', target: [...b.heroes].sort((x, y) => x.hp - y.hp)[0].id }); return; }
  const u = actor(b);
  if (!u) return;
  chooseArm(b, u);
  const ready = skillsOf(u).filter((s) => !whyNot(b, u, s));
  const go = (s: Skill, t: Unit) => act(b, { kind: 'skill', skill: s.id, target: t.id });
  const wake = ready.find((s) => s.id === 'wake');
  if (wake) { go(wake, u); return; }
  // 배부름이 떨어지면 오른팔을 재우고 무기로 싸운다
  const rest = u.awake && skillsOf(u).some((s) => s.jet && skillFullIssue(u, s)) && ready.find((s) => s.id === 'sleep');
  if (rest) { go(rest, u); return; }
  const weak = b.heroes.filter((x) => x.hp < x.max * 0.4).sort((x, y) => x.hp - y.hp)[0];
  const heal = ready.filter((s) => s.heal && !s.all).sort((x, y) => y.heal![1] - x.heal![1])[0];
  if (weak && heal && heal.heal![1] > 1) { go(heal, weak); return; }
  let best: { s: Skill; t: Unit; v: number } | null = null;
  for (const s of ready.filter((x) => x.side === 'enemy')) for (const t of targetsOf(b, u, s)) {
    const v = s.all ? targetsOf(b, u, s).reduce((n, x) => n + worth(u, x, s), 0) : worth(u, t, s);
    if (!best || v > best.v) best = { s, t, v };
  }
  if (best) { go(best.s, best.t); return; }
  const aid = ready.find((s) => s.side !== 'enemy' && !s.free);
  if (aid) { go(aid, targetsOf(b, u, aid)[0]); return; }
  const to = moveTargets(b, u)[0];
  act(b, to ? { kind: 'move', target: to.id } : { kind: 'pass' });
}
