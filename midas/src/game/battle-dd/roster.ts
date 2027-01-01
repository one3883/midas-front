// 대열 전투 시험판의 직업·기술 (battle-dd.html). 적은 monsters.ts에 있다.
// 숫자는 다키스트 던전 1의 첫 단계 수치 그대로다(자란 뒤의 값은 growth.ts)(설치된 게임의 heroes/·monsters/·effects/ 자료. 2026-12-25 사용자 결정:
// 먼저 똑같이 해 보고 재미를 본 뒤 다듬는다). 이름·그림·문장은 우리 것이다. `base`는 어느 직업의 수치인지 적은 개발용 표시로 화면에 나오지 않는다.

import type { Heirloom } from './heirloom';
import type { Arm } from './engine';
import type { Trinket } from './gear';
export type DotKind = 'bleed' | 'blight' | 'burn' | 'dread';
/** 기술의 속성 (elements.ts). 물은 fx의 wet로 적는다 */
export type Element = 'fire' | 'spark' | 'cold' | 'blast';
export type Stat =
  | 'acc' | 'dodge' | 'prot' | 'dmg' | 'spd' | 'crit'
  | 'stunRes' | 'bleedRes' | 'blightRes' | 'moveRes' | 'debuffRes' | 'deathRes' | 'diseaseRes'
  | 'bleedCh' | 'blightCh' | 'critTaken' | 'dmgTaken' | 'stressTaken' | 'healTaken' | 'healDone' | 'calmDone'
  | 'dmgMarked' | 'dmgBleeding' | 'critTakenMarked' | 'dmgGuarded'
  // 장신구에만 붙는 것
  | 'maxHp' | 'virtue' | 'stunCh' | 'moveCh' | 'debuffCh' | 'calmTaken' | 'surpriseFoe' | 'surpriseUs' | 'food' | 'armStress'
  // 시험판에 아직 쓰임이 없는 것 (gear.ts isIdle)
  | 'scout' | 'xp' | 'trapRes' | 'starve' | 'starveStress' | 'campStress' | 'modeStress';
export type Buffs = Partial<Record<Stat, number>>;
export type Kind = 'man' | 'beast' | 'unholy' | 'eldritch' | 'thing';
/** 판이 끝날 때까지 */
export const LONG = 99;
/** 분사를 두 차례 잇달아 쓰면 점토 외피에 금이 간다. 방어는 헌터 [사냥감 찍기], 반동은 붕괴한 사람이 제 몸을 해치는 몫을 빌렸다 */
export const CRACK = { buff: { prot: -10 }, turns: 3, hurt: 10 };

export interface Fx {
  /** 누구에게: 맞은 쪽 · 나 · 나를 뺀 우리 편 */
  to: 'it' | 'me' | 'mates';
  do: 'stun' | 'bleed' | 'blight' | 'burn' | 'wet' | 'drowsy' | 'dread' | 'shove' | 'shuffle' | 'pin' | 'mark' | 'unmark' | 'unstun' | 'buff' | 'heal' | 'calm' | 'stress'
    | 'healPct' | 'cleanse' | 'cleanseDebuff' | 'cure' | 'guard' | 'guarded' | 'riposte' | 'hide' | 'unhide' | 'clear' | 'mode'
    // 유물만 쓰는 것: 끝난 뒤 주인의 기력을 채운다 · 이 싸움 동안 방어와 이로운 힘을 벗긴다
    | 'vigor' | 'strip'
    // 적만 쓰는 것: 즉사 · 제 체력 잃기 · 칠 칸 가리키기/지우기 · 홀리기 · 가두기 · 불러내기 · 불빛 줄이기 · 막아 주기 풀기
    | 'kill' | 'lose' | 'aim' | 'unaim' | 'charm' | 'cage' | 'summon' | 'dark' | 'unguard';
  n?: number;
  dot?: DotKind;
  /** 불러낼 적 [이름, 비중, 한 번에 있을 수 있는 수(0은 제한 없음), 설 칸(빈칸은 맨 뒤)] */
  who?: [string, number, number, string][];
  /** 불러낸 적이 이번 라운드에 바로 움직인다 */
  roll?: boolean;
  /** 쓰러진 자리에서 일어난다 */
  swap?: boolean;
  turns?: number;
  chance?: number;
  buff?: Buffs;
  /** 이 기술에만 붙는 힘 */
  only?: string;
  /** 남은 체력이 이 비율보다 적을 때만 붙고, 이미 붙어 있으면 겹치지 않는다 (buff) */
  below?: number;
  /** 빗나가도 일어난다 */
  always?: boolean;
}
/** 깨어난 오른팔의 기술 하나가 쓰는 배부름 (2026-12-31 사용자 결정. 깨우기와 재우기는 쓰지 않는다) */
export const ARM_SKILL_COST = 10;

export interface Skill {
  /** 본게임 아이템 칸으로만 꺼낸다 */
  item?: string;
  id: string;
  name: string;
  launch: number[];
  side: 'enemy' | 'ally' | 'self';
  ranks: number[];
  all?: boolean;
  /** 닿는 칸 가운데 아무나 */
  random?: boolean;
  notSelf?: boolean;
  acc: number;
  dmg: number;
  crit: number;
  range?: [number, number];
  noCrit?: boolean;
  pierce?: boolean;
  /** 재질 능력이나 유물로 내는 공격: 재질 갑옷(FoeRules.shell)을 뚫는다 */
  power?: true;
  heal?: [number, number];
  el?: Element;
  /** 표식을 노리지 않는 번개가 젖은 상대에게 더하는 피해 % (elements.ts shockOf) */
  shock?: number;
  /** 쓴 뒤 내가 움직이는 칸: 앞(-)·뒤(+) */
  step?: number;
  limit?: number;
  /** 차례를 쓰지 않는다 (한 차례에 한 번) */
  free?: boolean;
  /** 표식·기절·중독된 적에게 더하는 피해·치명 % */
  vs?: { on: 'mark' | 'stun' | 'blight'; dmg: number; crit?: number };
  /** vs에 더해 하나 더 */
  also?: { on: 'mark' | 'stun' | 'blight'; dmg: number };
  vsKind?: { kind: Kind; dmg: number };
  /** 오른팔이 깨어 있을 때만 / 잠들어 있을 때만 */
  mode?: 'calm' | 'awake';
  fullCost?: number; // 마을 주인공만 세계 배부름을 들고 온다
  /** 오른팔의 분사를 쓴다. 두 차례 잇달아 쓰면 점토 외피가 갈라진다 (engine.ts crack) */
  jet?: true;
  /** 멀리서 치는 공격 (없으면 붙어서 치는 공격). 장신구가 가린다 */
  ranged?: boolean;
  /** 적의 기술에만 붙는 것: 빗나가지 않음 · 숨은 사람도 노림 · 맞받지 못함 · 다른 상대를 하나 더 칠 확률 % · 누가 맞을지 우리가 고름 */
  sure?: boolean;
  sees?: boolean;
  noBack?: boolean;
  extra?: number;
  ask?: boolean;
  /** 첫 번째 사다리: 상대의 처지(Profile.rung)에 따라 피해가 갈리고, 아랫사람을 베면 주인도 다친다 */
  rung?: true;
  fx: Fx[];
}
/** 적이 기술(pick)·상대(aim)·덤 차례(extra)를 고르는 줄. 원작 두뇌 자료의 조건 이름을 줄여 적었다 */
export interface Want {
  k: string;
  w: number;
  s?: string;
  /** 상대: e 맞은편, a 제 편 */
  to?: string;
  ally?: string;
  res?: Stat;
  most?: number;
  door?: number;
  skipStunned?: number;
  skipGuard?: number;
  skipDoor?: number;
  only?: number;
  hp?: number;
  first?: number;
  turn?: number;
  turnMin?: number;
  perRound?: number;
  nMin?: number; nMax?: number; sizeMin?: number; sizeMax?: number; heroMin?: number; heroMax?: number; allyMin?: number; allyMax?: number;
  markedMax?: number; unmarkedMin?: number; freshMin?: number; safeMin?: number; goodMax?: number; guardedMax?: number; charmMax?: number;
  at?: 'start' | 'turn' | 'end';
  last?: string;
  cool?: number;
  fit?: number;
}
export interface Brain { pick: Want[]; aim: Want[]; extra?: Want[]; cd?: Record<string, number> }
/** 적에게만 있는 것 (monsters.ts가 채운다) */
export interface FoeRules {
  brain: Brain;
  /** 우리 편과 같은 직업으로 싸우는 사람. 두뇌 줄 대신 기술의 효과를 보고 고른다 (engine.ts jobTurn) */
  job?: true;
  /** 원작 적의 몸과 기술 그대로, 고르기만 사람처럼 따져서 한다. 다시 쓸 때까지 기다리는 기술은 그대로 기다린다 (뒤틀린 자, engine.ts jobTurn) */
  wise?: true;
  /** 재질 갑옷 (뒤틀린 자). 재질 능력과 유물만 방어를 무시하고 출혈·중독·불을 남긴다. 보통 무기는 방어 무시 기술도 막힌다 */
  shell?: true;
  /** 한 라운드에 움직이는 횟수 (안 적으면 1) */
  turns?: number;
  /** 시체의 체력과 회피. 없으면 시체를 남기지 않는다 */
  corpse?: [number, number];
  /** 이 적이 싸움에 있었다가 모두 사라지면 함께 죽는다 */
  link?: string;
  /** 직접 때려서는 다치지 않는다 */
  ghost?: number;
  /** 죽으면 바뀌는 것 */
  morph?: { to: string; keep?: number; fx?: Fx[] };
  /** 같은 이름끼리 체력을 함께 쓴다 */
  share?: string;
  /** 라운드마다 바뀌는 모습 [이름, 비중, 설 수 있는 칸] */
  shapes?: [string, number, string][];
  cage?: { full: string; by: string };
  caged?: { empty: string; dies?: number; door: boolean; mind: boolean; hurt: number; stress: number };
  pal?: { who: string; buff: Buffs; heal: number };
  charmStress?: number;
  dark?: number;
  spawn?: Fx[];
  /** 맞받아치기 [명중, 피해, 피해, 치명] */
  back?: [number, number, number, number];
  /** 죽을 때 다른 적에게 주는 피해 */
  spite?: [string, number];
  whenHit?: Fx[];
  /** 이것을 부순 사람이 되찾는 체력 */
  killHeal?: number;
  whenDead?: 'unaim';
  cheer?: Buffs;
  noHeal?: number;
  noStall?: number;
  noAmbush?: number;
  alert?: number;
  ambush?: number;
}
export interface Profile {
  worldGear?: Trinket[];
  key: string;
  /** 이름 밑에 적는 직업. 없으면 틀(HEROES)의 이름 */
  job?: string;
  base: string;
  name: string;
  art: string;
  size: 1 | 2 | 3 | 4;
  kinds: Kind[];
  hp: number;
  dodge: number;
  prot: number;
  spd: number;
  crit: number;
  dmg: [number, number];
  move: [number, number];
  res: { stun: number; blight: number; bleed: number; move: number; debuff: number; disease?: number };
  onCrit?: { buff: Buffs; turns: number };
  riposte?: { acc: number; crit: number; dmg: number };
  foe?: FoeRules;
  /** 그림의 색을 돌리는 각도. 없으면 적 이름표의 값 */
  tint?: number;
  /** 불러내는 부하의 이름·그림·기술 이름. 수치는 원작 부하 그대로다 (남서 보스: rowDuel.ts foeOf) */
  brood?: { name: string; art: string; tint: number; skills: Record<string, string> };
  /** 무기와 갑옷의 단계 (1부터). growth.ts forgeOf */
  forge?: [weapon: number, armor: number];
  /** 한 라운드에 움직이는 횟수. 없으면 적의 규칙(foe.turns)이나 1 */
  turns?: number;
  /** 치는 순간 몸이 잠깐 빛에 휘감긴다 (화면만) */
  flash?: true;
  /** 무기 자체가 유물이거나 모든 기술이 재질 능력이다: 맞받아치기까지 Skill.power로 친다 */
  power?: true;
  /** 동료를 죽일 일격에만 끼어들어 되받아친다 */
  lethalGuard?: true;
  /** 숨이 끊어질 동료 앞에 끼어들 때 하는 말 */
  guardSay?: string;
  /** 주민이 골라 쥐는 무기: 제 보통 무기와 유물 무기. 기술은 fresh에서 같은 번호를 찾아 쓴다 (combat/familyArms.ts) */
  arms?: ProfileArm[];
  /** 쥔 유물 무기의 버릇 (heirloom.ts) */
  heirloom?: Heirloom;
  /** 적으로 선 마을 사람의 번호. 유물의 원한이 본다 */
  person?: number;
  /** 첫 번째 사다리가 보는 처지: 윗사람 50 · 굶주린 사람과 도적 -50. spared면 겨누지 못한다 (combat/firstLadder.ts) */
  rung?: 50 | -50;
  spared?: true;
  /** 갈증의 낫을 들었다: 무기로 준 피해를 센다 */
  thirst?: true;
  skills: Skill[];
}

export type ProfileArm = Omit<Arm, 'fresh'> & { fresh: Profile };

// ── 짧게 적는 도우미 ──
const R = (s: string) => [...s].map(Number);
type More = Partial<Omit<Skill, 'fx'>>;
/** 공격: 쓰는 칸, 닿는 칸, 명중, 피해 %, 치명 % */
const hit = (id: string, name: string, launch: string, ranks: string, acc: number, dmg: number, crit: number, fx: Fx[] = [], more: More = {}): Skill =>
  ({ id, name, launch: R(launch), side: 'enemy', ranks: R(ranks), acc, dmg, crit, fx, ...more });
const aid = (id: string, name: string, launch: string, heal: [number, number] | undefined, fx: Fx[] = [], more: More = {}): Skill =>
  ({ id, name, launch: R(launch), side: 'ally', ranks: [1, 2, 3, 4], acc: 0, dmg: 0, crit: 0, heal, fx, ...more });
const self = (id: string, name: string, launch: string, fx: Fx[], more: More = {}): Skill =>
  ({ id, name, launch: R(launch), side: 'self', ranks: [], acc: 0, dmg: 0, crit: 0, fx, ...more });
const stun = (chance = 100): Fx => ({ to: 'it', do: 'stun', chance });
const bleed = (n: number, chance = 100): Fx => ({ to: 'it', do: 'bleed', n, turns: 3, chance });
const blight = (n: number, turns = 3): Fx => ({ to: 'it', do: 'blight', n, turns });
const push = (n: number, chance = 100): Fx => ({ to: 'it', do: 'shove', n, chance });
const pull = (n: number): Fx => ({ to: 'it', do: 'shove', n: -n });
const mark = (turns = 3): Fx => ({ to: 'it', do: 'mark', turns });
const markMe = (turns: number): Fx => ({ to: 'me', do: 'mark', turns, always: true });
const it = (buff: Buffs, turns = 3, chance = 100): Fx => ({ to: 'it', do: 'buff', buff, turns, chance });
const me = (buff: Buffs, turns = 3, only?: string): Fx => ({ to: 'me', do: 'buff', buff, turns, only, always: true });
const meHit = (buff: Buffs, turns = 3): Fx => ({ to: 'me', do: 'buff', buff, turns });
const healMe = (n: number): Fx => ({ to: 'me', do: 'heal', n });
const calm = (n: number, chance = 100): Fx => ({ to: 'it', do: 'calm', n, chance });
const riposte: Fx = { to: 'me', do: 'riposte', turns: 3, always: true };
const clear: Fx = { to: 'it', do: 'clear' };
const unhide: Fx = { to: 'it', do: 'unhide' };
const res = (stunR: number, blightR: number, bleedR: number, moveR: number, debuff: number, disease: number) => ({ stun: stunR, blight: blightR, bleed: bleedR, move: moveR, debuff, disease });
/** 막바지 한 방에 쌓이는 힘 */
const build = (dmg: number, crit = 0) => me({ dmg, ...(crit ? { crit } : {}) }, 8, 'finale');

const hero = (key: string, base: string, name: string, art: string, hp: number, dodge: number, spd: number, dmg: [number, number], crit: number,
  move: [number, number], r: Profile['res'], onCrit: Profile['onCrit'], skills: Skill[], more: Partial<Profile> = {}): Profile =>
  ({ key, base, name, art, size: 1, kinds: ['man'], hp, dodge, prot: 0, spd, crit, dmg, move, res: r, onCrit, skills, ...more });

export const HEROES: Profile[] = [
  hero('knight', 'crusader', '기사', 'knight-m-01', 33, 5, 1, [6, 12], 3, [1, 1], res(40, 30, 30, 40, 30, 30), { buff: { prot: 15 }, turns: 2 }, [
    hit('slash', '베기', '12', '12', 85, 0, 0, [], { vsKind: { kind: 'unholy', dmg: 15 } }),
    hit('bash', '칼자루 치기', '12', '12', 90, -50, 0, [stun()]),
    aid('tend', '상처 누르기', '1234', [2, 3]),
    hit('lance', '뛰쳐나가 찌르기', '34', '234', 85, 0, 6.5, [], { step: -1, vsKind: { kind: 'unholy', dmg: 15 } }),
    hit('sweep', '휩쓸기', '12', '12', 85, -40, -4, [], { all: true }),
    self('brace', '버텨 서기', '12', [me({ prot: 20 }, LONG), markMe(LONG)], { limit: 1 }),
    aid('cheer', '북돋는 말', '1234', [1, 1], [calm(5)]),
  ]),
  hero('scout', 'highwayman', '길잡이', 'scout-f-01', 23, 10, 5, [5, 10], 5, [2, 2], res(30, 30, 30, 30, 30, 30), { buff: { spd: 2 }, turns: 2 }, [
    hit('slice', '단검 긋기', '123', '12', 85, 15, 5),
    hit('shot', '화살 쏘기', '234', '234', 85, -15, 7.5, [], { vs: { on: 'mark', dmg: 25 } }),
    hit('close', '코앞에서 쏘기', '1', '1', 95, 50, 5, [push(1)], { step: 1 }),
    hit('duel', '파고들어 맞받기', '234', '123', 90, -20, 5, [riposte], { step: -1 }),
    hit('spray', '흩뿌려 쏘기', '23', '123', 75, -50, -9, [it({ critTaken: 4 })], { all: true }),
    hit('aim', '숨 고르고 겨누기', '1234', '234', 95, -80, 0, [me({ acc: 6, crit: 4, dmg: 12 }, LONG), unhide], { sees: true, limit: 1 }),
    hit('vein', '핏줄 끊기', '123', '12', 95, -15, 0, [bleed(2), it({ bleedRes: -20 }), it({ spd: -1 })]),
  ], { riposte: { acc: 85, crit: 5, dmg: -40 } }),
  hero('physician', 'vestal', '의원', 'physician-f-01', 24, 0, 4, [4, 8], 1, [1, 1], res(30, 30, 40, 30, 30, 30), { buff: { healDone: 25 }, turns: 2 }, [
    aid('mend', '상처 돌보기', '34', [4, 5]),
    aid('mendAll', '모두 돌보기', '234', [1, 3], [], { all: true }),
    hit('glare', '눈가루 뿌리기', '234', '123', 90, -75, 5, [stun()]),
    hit('vial', '약병 던지기', '34', '1234', 85, -25, 5, [healMe(3)]),
    hit('cane', '지팡이로 치기', '12', '12', 85, 0, 0, [], { vsKind: { kind: 'unholy', dmg: 15 } }),
    hit('expose', '빈틈 비추기', '123', '1234', 90, -75, 0, [it({ dodge: -20 }), unhide], { sees: true, noCrit: true }),
    hit('resolve', '마음 다잡고 치기', '12', '123', 85, -50, 1, [me({ acc: 6, dmg: 25 })], { vsKind: { kind: 'unholy', dmg: 15 } }),
  ]),
  hero('herbalist', 'plague_doctor', '약초 의원', 'physician-f-02', 22, 0, 7, [4, 7], 2, [1, 1], res(20, 60, 20, 20, 50, 50), { buff: { blightCh: 20 }, turns: 2 }, [
    hit('jar', '독초 병 던지기', '34', '34', 95, -90, 0, [blight(4)], { all: true }),
    hit('spit', '독물 끼얹기', '234', '12', 95, -80, 5, [blight(5), it({ acc: -5 })]),
    hit('fog', '매운 연기', '34', '34', 95, -100, 0, [stun()], { all: true, noCrit: true, limit: 3 }),
    aid('purge', '독 빼고 동여매기', '34', [1, 1], [{ to: 'it', do: 'cure' }, { to: 'me', do: 'cure' }]),
    hit('scalpel', '칼로 째기', '123', '12', 85, 0, 5, [bleed(2)]),
    aid('tonic', '기운 돋우는 약', '1234', undefined, [it({ dmg: 20, spd: 3 }, LONG)], { limit: 2 }),
    hit('burst', '어지럼 가루', '234', '234', 95, -100, 0, [{ to: 'it', do: 'shuffle' }, clear, stun()], { noCrit: true }),
  ]),
  hero('guard', 'hellion', '경비병', 'guard-f-01', 26, 10, 4, [6, 12], 5, [1, 0], res(40, 40, 40, 40, 30, 30), { buff: { dmgBleeding: 33 }, turns: 3 }, [
    hit('thrust', '창 내려찍기', '12', '12', 85, 0, 4),
    hit('far', '맨 뒤 꿰뚫기', '1', '4', 85, 0, 5),
    hit('shout', '고함지르기', '12', '12', 95, -100, 0, [stun(110), me({ dmg: -20, spd: -3 })], { all: true, noCrit: true, limit: 3 }),
    hit('gash', '깊이 찌르기', '123', '23', 85, -35, 0, [bleed(2)]),
    hit('break', '뚫고 나가기', '234', '123', 85, -50, -1, [me({ dmg: -10, spd: -1 })], { all: true, step: -1 }),
    self('fire', '숨 몰아쉬기', '1234', [{ to: 'me', do: 'cure' }, me({ acc: 5, dmg: 20 }), healMe(1)]),
    hit('rend', '피 터지게 찌르기', '1', '1', 85, 20, 6, [bleed(3), me({ dmg: -20, spd: -3 })]),
  ]),
  hero('captain', 'man_at_arms', '기사 교관', 'teacherKnight-m-01', 31, 5, 3, [5, 9], 2, [2, 2], res(40, 30, 40, 40, 30, 30), { buff: { stressTaken: -33 }, turns: 3 }, [
    hit('crush', '내려치기', '12', '123', 85, 0, 5),
    hit('ram', '몸으로 밀어붙이기', '123', '12', 90, -60, 5, [push(1), stun()], { step: -1 }),
    aid('guard', '앞을 막아서기', '1234', undefined, [{ to: 'it', do: 'guard', turns: 3 }, me({ prot: 15 })], { notSelf: true }),
    hit('counter', '맞받아치기', '123', '123', 85, -75, 2.5, [riposte, markMe(2)]),
    hit('roar', '호통치기', '1234', '1234', 90, -100, 0, [it({ dodge: -5, spd: -5 }), it({ critTakenMarked: 5 })], { all: true, noCrit: true }),
    aid('order', '지시 내리기', '1234', undefined, [it({ acc: 5, crit: 4, dmgGuarded: 15 })], { all: true }),
    aid('ready', '대열 다지기', '1234', undefined, [it({ dodge: 5, stressTaken: -10 }, LONG)], { all: true, limit: 1 }),
  ], { riposte: { acc: 90, crit: 0, dmg: -40 } }),
  hero('archer', 'arbalest', '숲 사냥꾼', 'forestHunter-f-01', 27, 0, 3, [4, 8], 6, [0, 2], res(40, 30, 30, 40, 30, 30), { buff: { dmgMarked: 33 }, turns: 3 }, [
    hit('snipe', '겨눠 쏘기', '34', '234', 95, 0, 5, [], { vs: { on: 'mark', dmg: 50, crit: 9 } }),
    hit('tag', '약점 짚기', '34', '234', 100, -100, 0, [mark(), it({ dodge: -20 }, 2)], { noCrit: true }),
    aid('wrap', '붕대 감기', '34', [2, 3], [it({ healTaken: 20 })]),
    hit('pin', '묶어 두는 화살', '34', '34', 95, -80, -10, [it({ acc: -15, crit: -15 }, 2)], { all: true }),
    hit('bola', '돌 매단 줄', '34', '12', 95, -50, 2, [push(1, 75)], { all: true }),
    hit('blind', '막 쏘기', '1234', '1234', 75, -10, 0, [me({ spd: 3 })], { random: true }),
    hit('flare', '불화살 올리기', '1234', '1234', 95, -100, 0, [{ to: 'mates', do: 'unstun', always: true }, { to: 'mates', do: 'unmark', always: true }, unhide, { to: 'mates', do: 'calm', n: 1, chance: 60, always: true }], { sees: true, all: true, noCrit: true }),
  ]),
  hero('hunter', 'bounty_hunter', '헌터', 'hunter-f-01', 25, 5, 5, [5, 10], 4, [2, 2], res(40, 30, 30, 40, 30, 20), { buff: { dmgMarked: 33 }, turns: 3 }, [
    hit('collect', '핵 노리기', '123', '12', 85, 0, 7, [], { vs: { on: 'mark', dmg: 90 }, vsKind: { kind: 'man', dmg: 15 } }),
    hit('prey', '사냥감 찍기', '1234', '1234', 100, -100, 0, [mark(), it({ prot: -10 }), meHit({ spd: 3 }, 2)], { noCrit: true }),
    hit('chain', '갈고리로 끌기', '1234', '34', 90, -80, 0, [pull(2), mark(2)]),
    hit('upper', '올려치기', '12', '12', 90, -67, 0, [push(2), stun()]),
    hit('bomb', '섬광 주머니', '234', '234', 95, -100, 0, [stun(110), { to: 'it', do: 'shuffle' }], { noCrit: true }),
    hit('finish', '숨통 끊기', '123', '123', 85, 0, 5, [], { vs: { on: 'stun', dmg: 25 } }),
    hit('caltrop', '쇠못 뿌리기', '234', '34', 90, -95, 5, [bleed(2), it({ spd: -4 }), it({ dmgTaken: 10 })]),
  ]),
  hero('keeper', 'houndmaster', '개몰이 사냥꾼', 'forestHunter-m-01', 21, 10, 5, [4, 7], 4, [2, 2], res(40, 40, 40, 40, 30, 30), { buff: { bleedCh: 20 }, turns: 2 }, [
    hit('rush', '개 달려들기', '234', '1234', 85, 0, 5, [bleed(1)], { vs: { on: 'mark', dmg: 60 }, vsKind: { kind: 'beast', dmg: 15 } }),
    hit('harry', '개 풀어 몰기', '1234', '1234', 85, -75, -5, [bleed(1, 110)], { all: true }),
    hit('whistle', '휘파람으로 찍기', '1234', '1234', 100, -100, 0, [mark(), it({ prot: -20 }, 3, 130)], { noCrit: true }),
    aid('howl', '개 울음', '34', undefined, [calm(2, 66)], { all: true }),
    aid('guardDog', '개로 막기', '1234', undefined, [{ to: 'it', do: 'guard', turns: 2 }, me({ dodge: 10 })], { notSelf: true }),
    self('lick', '상처 핥기', '234', [healMe(4)]),
    hit('club', '몽둥이로 치기', '12', '123', 95, -65, 5, [stun(110)]),
  ]),
  hero('tailor', 'grave_robber', '재봉사', 'tailor-f-01', 20, 10, 8, [4, 8], 6, [2, 2], res(20, 50, 30, 20, 30, 30), { buff: { dodge: 10 }, turns: 2 }, [
    hit('awl', '송곳 꽂기', '123', '12', 90, -15, 1, [], { pierce: true }),
    hit('lunge', '가위 들고 뛰어들기', '34', '123', 95, 40, 8, [], { step: -2, vs: { on: 'blight', dmg: 20 } }),
    hit('needle', '바늘 던지기', '234', '234', 90, -10, 8, [meHit({ acc: 5 })], { vs: { on: 'mark', dmg: 25 }, also: { on: 'blight', dmg: 20 } }),
    hit('dye', '독 물들인 바늘', '234', '1234', 95, -60, 7.5, [blight(2, 4), it({ blightRes: -20 })]),
    hit('fan', '바늘 한 줌', '234', '23', 90, -33, -5, [it({ bleedRes: -20 })], { all: true }),
    self('fade', '옷감에 숨기', '12', [{ to: 'me', do: 'hide', turns: 2 }, me({ dmg: 80, crit: 4 }, 2), me({ dodge: 10 }, 4)], { step: 2, acc: 95, dmg: -100, noCrit: true }),
    self('trick', '물감 중화제', '1234', [{ to: 'me', do: 'cure' }, me({ dodge: 9, spd: 2 }, LONG)], { limit: 1 }),
  ]),
  hero('innkeeper', 'jester', '여관 주인', 'innkeeper-f-01', 19, 15, 7, [4, 7], 4, [3, 3], res(20, 40, 30, 20, 40, 20), { buff: { calmDone: 40 }, turns: 2 }, [
    aid('tune', '달래는 노래', '34', undefined, [calm(8), it({ stressTaken: -10 }), build(30, 8)]),
    aid('ballad', '흥 돋우는 노래', '34', undefined, [it({ acc: 5, crit: 2, spd: 2 }), build(30, 8)], { all: true }),
    hit('cut', '부엌칼 긋기', '23', '23', 95, -33, 8, [bleed(3), build(30)]),
    hit('reap', '낫질하듯 베기', '23', '23', 90, -50, 0, [bleed(2), build(30)], { all: true }),
    hit('stab', '찌르며 나서기', '1234', '123', 85, 0, 5, [build(30)], { step: -1 }),
    hit('finale', '막바지 한 방', '12', '1234', 140, 50, 5, [me({ dodge: -25, spd: -3 }, LONG), me({ stressTaken: 100 }, LONG)], { step: 3, limit: 1 }),
    hit('solo', '혼자 나서 부르기', '34', '1234', 125, -100, 0, [markMe(3), me({ dodge: 20 }, 4), build(75, 8)], { all: true, noCrit: true, step: -3, limit: 2 }),
  ]),
  hero('smith', 'leper', '대장장이', 'blacksmith-m-01', 35, 0, 2, [8, 16], 1, [1, 0], res(60, 40, 10, 60, 40, 20), { buff: { acc: 10 }, turns: 2 }, [
    hit('hammer', '망치 내려치기', '12', '12', 75, 0, 3),
    hit('swing', '크게 휘두르기', '12', '12', 75, -50, -4, [], { all: true }),
    self('breathe', '숨 고르기', '12', [healMe(6), { to: 'me', do: 'calm', n: 5 }]),
    self('steel', '쇠처럼 버티기', '123', [me({ prot: 20 }, LONG), me({ blightRes: 30, bleedRes: 30, debuffRes: 30, moveRes: 30 }, LONG), markMe(LONG)], { limit: 1 }),
    self('rage', '앞뒤 안 가리기', '1234', [me({ acc: 10, dmg: 25, crit: 7 }, LONG), me({ dodge: -10, dmgTaken: 25 }, LONG)], { limit: 1 }),
    hit('shoveOff', '멀리 밀쳐 내기', '1', '1', 85, -40, 0, [push(3), clear, me({ acc: 5 }, 4)]),
    hit('scowl', '노려보기', '1', '1234', 95, -85, 0, [it({ spd: -3, dmg: -20 }), { to: 'me', do: 'mark', turns: 4 }, unhide, me({ spd: 2 })], { sees: true }),
  ]),
  hero('frost', 'occultist', '얼음 마법사', 'frostMage-f-01', 19, 10, 6, [4, 7], 6, [2, 2], res(20, 30, 40, 20, 60, 40), { buff: { healDone: 25 }, turns: 2 }, [
    aid('freeze', '상처 얼려 막기', '1234', [0, 13], [bleed(1, 60)]),
    hit('shard', '얼음 손톱', '123', '123', 80, 0, 9, [], { vsKind: { kind: 'eldritch', dmg: 15 } }),
    hit('hail', '얼음 조각 퍼붓기', '34', '34', 85, -33, 0, [], { all: true, vsKind: { kind: 'eldritch', dmg: 15 } }),
    hit('chill', '힘 빠지는 추위', '1234', '1234', 95, -75, 5, [it({ dmg: -10 }), it({ prot: -10 })]),
    hit('rime', '서리로 찍기', '1234', '1234', 95, -90, 5, [it({ dodge: -15 }), mark()]),
    hit('grip', '발목 얼리기', '12', '123', 90, -50, 9, [stun(110)]),
    hit('drag', '얼음 줄로 끌기', '234', '34', 90, -50, 5, [pull(2), clear]),
  ]),
  hero('merchant', 'antiquarian', '잡화상', 'merchant-f-01', 17, 10, 5, [3, 5], 1, [2, 2], res(20, 20, 20, 20, 20, 20), { buff: { dodge: 10 }, turns: 2 }, [
    hit('knife', '호신용 칼', '1234', '123', 85, 0, 3),
    hit('fumes', '매캐한 향', '1234', '1234', 95, -75, 0, [blight(1), it({ blightRes: -20 })]),
    aid('scent', '기운 나는 향', '34', [1, 1], [it({ bleedRes: 10, blightRes: 10 })]),
    aid('smoke', '모두 가리는 연기', '34', undefined, [it({ dodge: 3 })], { all: true }),
    hit('flash', '반짝이 가루', '1234', '1234', 95, -100, 0, [it({ acc: -10 }, 2), unhide], { sees: true, noCrit: true }),
    self('cower', '웅크리기', '1234', [me({ dodge: 15, spd: 1 }), me({ blightCh: 10 }, 4)], { step: 2 }),
    aid('protect', '나 좀 지켜 줘', '1234', undefined, [it({ dodge: 4, prot: 10 }), mark(), { to: 'it', do: 'guarded', turns: 2 }], { notSelf: true, limit: 3 }),
  ]),
  hero('mika', 'abomination', '미카', 'mika', 26, 7.5, 7, [6, 11], 2, [1, 2], res(40, 60, 30, 40, 20, 20), { buff: { dmg: 20 }, turns: 3 }, [
    self('wake', '오른팔 깨우기', '1234', [{ to: 'me', do: 'mode', n: 1 }, { to: 'mates', do: 'stress', n: 8 }, me({ spd: 1, blightRes: 20 }, 4), me({ dmg: 10 }), healMe(5)], { mode: 'calm', free: true, limit: 2 }),
    self('sleep', '오른팔 재우기', '1234', [{ to: 'me', do: 'mode', n: 0 }, { to: 'mates', do: 'calm', n: 2 }, me({ spd: -4 })], { mode: 'awake', free: true, limit: 2 }),
    hit('bind', '점토로 옭아매기', '23', '123', 95, -60, 1, [stun(90)], { mode: 'calm' }),
    hit('spew', '점토 뿜기', '23', '23', 95, -90, 2, [blight(2), it({ blightRes: -20 })], { all: true, mode: 'calm' }),
    self('hold', '팔을 달래기', '1234', [{ to: 'me', do: 'calm', n: 7 }, healMe(3)], { mode: 'calm' }),
    // 깨어난 팔의 다섯 기술 (2026-12-29 사용자 설정). 없던 효과의 수치는 있는 기술에서 빌렸다:
    // 정권의 밀치기는 길잡이 [코앞에서 쏘기], 불은 [점토 뿜기]의 독, 명중 저하는 약초 의원 [독물 끼얹기],
    // 돌진의 두 칸은 재봉사 [가위 들고 뛰어들기], 회피는 잡화상 [웅크리기], 발톱은 여관 주인 [막바지 한 방]과 원작 광대가 거는 긴장
    hit('smash', '제트 정권', '12', '123', 85, 0, 7.5, [push(1)], { pierce: true, mode: 'awake', jet: true, fullCost: ARM_SKILL_COST }),
    hit('dash', '역분사 돌진', '123', '12', 80, -25, 1, [push(2), it({ dodge: -10, spd: -2 })], { step: -2, mode: 'awake', jet: true, fullCost: ARM_SKILL_COST }),
    self('back', '역분사 회피', '12', [me({ dodge: 15, spd: 1 })], { step: 2, mode: 'awake', jet: true, fullCost: ARM_SKILL_COST }),
    hit('rake', '과열 휩쓸기', '12', '12', 90, -50, -3, [{ to: 'it', do: 'burn', n: 2, turns: 3 }, it({ acc: -5 })], { all: true, el: 'fire', mode: 'awake', jet: true, fullCost: ARM_SKILL_COST }),
    hit('claw', '억눌린 발톱', '12', '123', 140, 50, 5, [me({ dodge: -25, spd: -3 }, LONG), me({ stressTaken: 100 }, LONG), { to: 'me', do: 'stress', n: 15, always: true }], { limit: 1, mode: 'awake', jet: true, fullCost: ARM_SKILL_COST }),
  ]),
];

/** 원작에서 원거리로 적힌 공격 */
const RANGED: Record<string, string> = {
  knight: 'sweep', scout: 'shot close spray aim', physician: 'glare vial expose resolve', herbalist: 'jar spit fog burst', captain: 'roar',
  archer: 'snipe tag pin bola blind flare', hunter: 'prey chain bomb caltrop', keeper: 'rush harry whistle', tailor: 'needle dye fan', innkeeper: 'solo',
  frost: 'hail chill rime grip drag', merchant: 'fumes flash', mika: 'bind spew',
};
for (const h of HEROES) for (const s of h.skills) if (RANGED[h.key]?.split(' ').includes(s.id)) s.ranged = true;
// 얼음 마법사의 공격은 모두 냉기다: 젖은 상대는 얼어붙는다
for (const s of HEROES.find((h) => h.key === 'frost')!.skills) if (s.side === 'enemy') s.el = 'cold';

// ── 붕괴와 각성 ──
export interface Mind {
  id: string;
  name: string;
  good: boolean;
  buff: Buffs;
  /** 차례 시작에 하는 짓과 비중 */
  acts: Partial<Record<'none' | 'bark' | 'step' | 'skip' | 'wild' | 'hurt' | 'mark' | 'calmMe' | 'calmAll' | 'aidOne' | 'aidAll' | 'heal' | 'turn', number>>;
  step?: number;
  /** 33%로 거절하는 것 */
  /** 20%로 한마디 하는 때: h 내가 맞음, m 나를 빗나감, H 동료가 맞음, M 동료를 빗나감, A 동료 공격이 맞음, X 동료 공격이 빗나감 */
  talk?: string;
  refuse?: ('move' | 'heal' | 'buff' | 'retreat')[];
}
const WORSE: Buffs = { stunRes: -15, blightRes: -15, bleedRes: -15, debuffRes: -15, moveRes: -15 };
const BETTER: Buffs = { stunRes: 25, blightRes: 25, bleedRes: 25, debuffRes: 25, moveRes: 25 };
export const MINDS: Mind[] = [
  { id: 'fear', name: '겁에 질림', good: false, buff: { ...WORSE, dmg: -25, dodge: 10, spd: 2 }, acts: { none: 26, bark: 4, step: 4, skip: 4 }, step: 1, refuse: ['move'], talk: 'hmHMX' },
  { id: 'doubt', name: '의심에 사로잡힘', good: false, buff: { ...WORSE, dmg: -25, dodge: 10, spd: 2 }, acts: { none: 22, bark: 3, step: 3, wild: 3, turn: 1 }, step: 1, refuse: ['move', 'heal', 'buff', 'retreat'], talk: 'hmHM' },
  { id: 'selfish', name: '제 몸만 챙김', good: false, buff: { ...WORSE, acc: -5, dmg: -10, dodge: 5 }, acts: { none: 24, bark: 3, step: 3, skip: 3, wild: 3 }, talk: 'hAX' },
  { id: 'ruin', name: '제 몸을 해침', good: false, buff: { ...WORSE, dodge: -15 }, acts: { none: 8, bark: 1, step: 1, hurt: 1, mark: 1 }, step: -1, refuse: ['move', 'heal', 'buff', 'retreat'], talk: 'hmH' },
  { id: 'spite', name: '독설', good: false, buff: { ...WORSE, acc: -5, dmg: 20, dodge: -15 }, acts: { none: 12, bark: 4, turn: 1 }, refuse: ['move'], talk: 'HAX' },
  { id: 'gloom', name: '자포자기', good: false, buff: { ...WORSE, acc: -5, dodge: -5, spd: -3 }, acts: { none: 13, bark: 1, step: 2, skip: 1, wild: 1, hurt: 1, mark: 1 }, refuse: ['heal', 'buff', 'retreat'] },
  { id: 'rave', name: '횡설수설', good: false, buff: { ...WORSE, acc: -5, dmg: -10, dodge: -5, spd: 2 }, acts: { none: 38, bark: 3, step: 3, skip: 3, wild: 3, hurt: 3, mark: 3, turn: 1 }, refuse: ['move', 'heal', 'buff', 'retreat'], talk: 'hmHMAX' },
  { id: 'steady', name: '꿋꿋함', good: true, buff: { ...BETTER, prot: 15, deathRes: 8 }, acts: { none: 3, calmMe: 1 } },
  { id: 'brave', name: '겁이 없음', good: true, buff: { ...BETTER, stressTaken: -33, spd: 2 }, acts: { none: 3, calmAll: 1 } },
  { id: 'focus', name: '또렷함', good: true, buff: { ...BETTER, acc: 10, crit: 8 }, acts: { none: 3, aidOne: 1 } },
  { id: 'mighty', name: '힘이 솟음', good: true, buff: { ...BETTER, dmg: 25 }, acts: { none: 3, aidAll: 1 } },
  { id: 'lively', name: '기운이 넘침', good: true, buff: { ...BETTER, spd: 4, dodge: 1 }, acts: { none: 3, heal: 1 } },
];
/** 무너진 사람이 동료를 칠 때: 맞은 사람 최대 체력의 몇 %와 덧붙는 것 (원작 attack_friendly) */
export const BETRAY: Record<string, [number, Fx?]> = {
  crusader: [10, stun(120)], highwayman: [20], vestal: [10, { to: 'it', do: 'buff', buff: { acc: -10 }, turns: 3, chance: 120 }], plague_doctor: [10, { ...blight(4), chance: 120 }],
  hellion: [15, bleed(3, 120)], man_at_arms: [10, stun(120)], arbalest: [15, mark()], bounty_hunter: [10, mark()], houndmaster: [15, bleed(2, 120)], grave_robber: [10, { ...blight(2), chance: 120 }],
  jester: [10, { to: 'it', do: 'stress', n: 15 }], leper: [33], occultist: [10, { to: 'it', do: 'buff', buff: { dodge: -10 }, turns: 3, chance: 120 }], antiquarian: [5, { to: 'it', do: 'buff', buff: { spd: -4 }, turns: 3 }], abomination: [15, { ...blight(3), chance: 120 }],
};
