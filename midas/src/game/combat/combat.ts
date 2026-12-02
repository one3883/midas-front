// 전투 모드 (지도 위 칸 이동, SRPG식).
//
// 전투는 startCombat(참가자, 이유) 하나로 시작한다. 부르는 곳:
//   - 발견: 적대 유닛이 주인공 일행을 봤을 때 (units/awareness.ts checkDiscovery)
//   - 선제공격: 플레이어가 먼저 때렸을 때 (player/actions.ts playerAttack)
//              상대가 플레이어를 못 봤으면(등 뒤, 잠듦) 기습 → 첫 라운드에 행동하지 못한다
//   - 대화: 대화 선택지 결과로 (아직 부르는 곳 없음. 대화에서 startCombat([상대], '대화')만 부르면 된다)
//
// 흐름
//   startCombat: 근처 8칸 안의 같은 편이 합류 → 이니셔티브(속도 + 주사위 1~6) 순서
//   nextTurn: 차례가 오면 이동(최대 move칸) + 행동 1번. 행동하면 차례가 끝난다
//   한쪽이 전멸(또는 달아남)하면 endCombat → 탐험으로 돌아간다
// 전투 중에는 G.paused = true라서 세계 시간이 멈춘다.

import { J } from '../core/korean';
import { R, chance, rint } from '../core/random';
import { G, glowers } from '../core/state';
import { dayOf } from '../core/time';
import type { Body, Foe, Npc, Person } from '../core/types';
import { pass } from '../map/map';
import { D8, cheb } from '../map/path';
import { addDecal } from '../map/traces';
import { P, pMonster, pname } from '../player/player';
import { transformChance, twistPlayer } from '../player/transform';
import { render } from '../render/render';
import { die } from '../ui/endings';
import { log } from '../ui/log';
import { stopObserve } from '../ui/observe';
import { rumor } from '../village/rumor';
import { type Unit, allUnits, attitudeOf, canSee, face, factionOf, isFoeUnit, partyMembers } from '../units/awareness';
import { hurt, legSlow, lostParts } from '../units/body';
import { FIGHTERS, MAT_COLOR, family, npcDie, who } from '../units/people';
import { addBond } from '../units/relations';
import { aiTurn } from './ai';
import { type Attack, defaultMelee } from './attacks';
import { unitAt, walkable } from './grid';

export type CombatReason = '발견' | '선제공격' | '대화';

const JOIN_RANGE = 8; // 이 거리 안의 같은 편이 함께 싸운다
const MAX_ENEMY = 6;
const MAX_ALLY = 4;

/** 전투에 선 한 명 */
export interface Fighter {
  ref: Person | Foe; // 지도 위의 원래 대상 (위치·체력은 여기 그대로 있다)
  side: 'p' | 'e'; // p = 우리 편, e = 적
  isP: boolean;
  isFoe: boolean;
  name: string;
  init: number; // 이니셔티브 (클수록 먼저)
  speed: number;
  moveMax: number; // 한 차례에 걸을 수 있는 칸 수
  dodge: number;
  armor: number;
  status: { bleed: { d: number; n: number }[]; stun: number; sleep: number; guard: number };
  surprised: boolean; // 기습당함 → 첫 라운드 쉰다
  door: boolean; // 죽음의 문턱
  dead: boolean;
  fled: boolean;
  glowed?: boolean;
  killer?: string;
}

interface Combat {
  fighters: Fighter[];
  order: Fighter[]; // 이니셔티브 순서
  idx: number; // order에서 지금 차례 번호
  round: number;
  reason: CombatReason;
  turn: Fighter | null;
  movesLeft: number; // 지금 차례에 남은 걸음
  pending: Attack | null; // 플레이어가 고른 공격 (대상 고르는 중)
  busy: boolean; // 움직이는 그림을 보여주는 중 (입력을 받지 않는다)
  log: string[];
  ended: boolean;
  pc: Fighter; // 플레이어
  kills: Foe[]; // 쓰러뜨린 적 (전리품 계산용)
}

/** 지금 진행 중인 전투 (없으면 null) */
export let CB: Combat | null = null;

// ───────── 전투원 만들기 ─────────

/** 적 종류별 [속도, 이동, 회피] */
const FOE_STATS: Record<Foe['kind'], [number, number, number]> = {
  dog: [7, 6, 15],
  bandit: [5, 4, 10],
  wandbandit: [5, 4, 10],
  tw: [3, 3, 5],
  beast: [6, 5, 10],
  sixleg: [8, 6, 15],
};

function mkFighter(ref: Person | Foe, side: 'p' | 'e'): Fighter {
  const isP = ref === P;
  const isFoe = !isP && 'kind' in ref;
  const f: Fighter = {
    ref, side, isP, isFoe, name: '', init: 0, speed: 0, moveMax: 0, dodge: 0, armor: 0,
    status: { bleed: [], stun: 0, sleep: 0, guard: 0 },
    surprised: false, door: false, dead: false, fled: false,
  };
  if (isFoe) {
    const r = ref as Foe;
    const [sp, mv, dg] = FOE_STATS[r.kind];
    f.name = r.origin ? `${J(r.origin, '이었던', '였던')} 것` : r.name;
    f.speed = sp;
    f.moveMax = mv;
    f.dodge = dg;
    f.armor = r.armor || 0;
    if (r.sleep > 0) f.status.sleep = 3;
  } else {
    const p = ref as Person;
    const slow = legSlow(p.body);
    const knight = !isP && (p as Npc).job === '기사';
    f.name = isP ? pname() : who(p);
    f.speed = (isP ? 5 : knight ? 6 : 4) - slow * 2;
    f.moveMax = Math.max(1, (knight ? 5 : 4) - slow);
    f.dodge = Math.max(0, (isP ? 12 : 5) - slow * 6);
    f.armor = isP && pMonster() ? 2 : 0;
  }
  return f;
}

/** 싸울 수 있는 유닛인지 (마을 사람은 싸울 줄 아는 직업이고 크게 다치지 않아야 한다) */
function canFight(u: Unit): boolean {
  if (isFoeUnit(u)) return u.hp > 0;
  return FIGHTERS.includes(u.job) && u.body.몸통.hp > 4 && lostParts(u.body).length < 2 && !u.fugitive && u.key !== 'jail';
}

// ───────── 전투 시작 ─────────

/**
 * 전투를 시작한다.
 * participants: 플레이어와 맞서는 쪽 유닛들 (처음 덤빈 / 처음 맞은 유닛)
 * reason: '발견' | '선제공격' | '대화'
 */
export function startCombat(participants: Unit[], reason: CombatReason) {
  if (CB || P.gone || G.dead || !participants.length) return;
  const near = (u: Unit, list: { x: number; y: number }[]) => list.some((m) => cheb(u, m) <= JOIN_RANGE);
  const byDist = allUnits().sort((a, b) => cheb(a, P) - cheb(b, P)); // 가까운 순서로 합류

  // 1) 적 편: 처음 참가자 근처 8칸 안의 같은 편
  const enemies: Unit[] = [...participants];
  const factions = new Set(participants.map(factionOf));
  const villageFight = factions.has('village'); // 마을 사람과 싸우면 마을 경비가 끼어든다
  for (const u of byDist) {
    if (enemies.length >= MAX_ENEMY) break;
    if (enemies.includes(u) || !canFight(u) || !factions.has(factionOf(u))) continue;
    if (!near(u, participants)) continue;
    const a = attitudeOf(u);
    if (a === '우호') continue;
    if (!villageFight && a === '중립') continue;
    enemies.push(u);
  }

  // 2) 우리 편: 플레이어나 처음 참가자 근처 8칸 안의 우호 유닛, 그리고 짐승·도적과 싸울 땐 마을 경비
  const allies: Unit[] = [];
  for (const u of byDist) {
    if (allies.length >= MAX_ALLY) break;
    if (enemies.includes(u) || !canFight(u)) continue;
    if (!near(u, [P, ...participants])) continue;
    const a = attitudeOf(u);
    const guard = !isFoeUnit(u) && !villageFight && !pMonster() && a !== '적대';
    if (a === '우호' || guard) allies.push(u);
  }

  // 3) 기습: 선제공격일 때, 주인공 일행을 못 보고 있던 적은 첫 라운드를 쉰다
  const party = partyMembers();
  const surprised = new Set<Unit>();
  if (reason === '선제공격') for (const u of enemies) if (!party.some((m) => canSee(u, m))) surprised.add(u);

  // 4) 적 편은 이제 적대
  for (const u of enemies) {
    if (isFoeUnit(u)) u.provoked = true;
    else u.attitude = '적대';
  }

  // 5) 전투원과 이니셔티브 순서
  const pc = mkFighter(P, 'p');
  const fighters = [pc, ...allies.map((u) => mkFighter(u, 'p')), ...enemies.map((u) => mkFighter(u, 'e'))];
  for (const f of fighters) {
    f.init = f.speed + rint(1, 6);
    f.surprised = surprised.has(f.ref as Unit);
  }
  const order = fighters.slice().sort((a, b) => b.init - a.init);
  CB = { fighters, order, idx: -1, round: 1, reason, turn: null, movesLeft: 0, pending: null, busy: false, log: [], ended: false, pc, kills: [] };

  G.paused = true;
  stopObserve();
  G.sel = null;
  G.inspected = null;

  const eNames = fighters.filter((f) => f.side === 'e').map((f) => f.name).join(', ');
  if (reason === '발견') blog(`들켰다. ${eNames} — 너를 발견했다. 전투가 시작된다.`);
  else if (reason === '선제공격') blog(`네가 먼저 덤벼든다. 상대: ${eNames}.`);
  else blog(`말이 끊기고 칼이 뽑힌다. 상대: ${eNames}.`);
  if (allies.length) blog(`${allies.map((u) => who(u as Person)).join(', ')} 곁에 선다.`);
  const sur = fighters.filter((f) => f.surprised);
  if (sur.length) blog(`기습이다! ${sur.map((f) => f.name).join(', ')} — 아직 너를 보지 못했다. 첫 라운드에 움직이지 못한다.`);
  blog(`순서: ${order.map((f) => `${f.name}(${f.init})`).join(' → ')}`);

  // 선제공격: 플레이어의 첫 일격은 순서와 상관없이 바로 들어간다
  if (reason === '선제공격') {
    const t = CB.fighters.find((f) => f.ref === participants[0]);
    const atk = defaultMelee(pc);
    if (t && atk && cheb(P, t.ref) <= 1) doAttack(pc, atk, t);
    if (checkEnd()) return;
  }
  render();
  setTimeout(nextTurn, 500);
}

// ───────── 도우미 ─────────

/** 전투 기록 (최근 몇 줄은 전투 칸에, 전부는 아래 기록창에) */
export function blog(t: string) {
  if (CB) {
    CB.log.push(t);
    if (CB.log.length > 4) CB.log.shift();
  }
  log(t);
}

export const aliveOf = (side: 'p' | 'e') => (CB ? CB.fighters.filter((f) => f.side === side && !f.dead && !f.fled) : []);
export const opponents = (f: Fighter) => aliveOf(f.side === 'p' ? 'e' : 'p');
export const fighterAt = (x: number, y: number) => CB?.fighters.find((f) => !f.dead && !f.fled && f.ref.x === x && f.ref.y === y);
export const isPlayerTurn = () => !!CB && !CB.ended && !CB.busy && CB.turn === CB.pc;

/** 체력 비율 (AI가 약한 상대를 고를 때) */
export const hpRatio = (f: Fighter) => {
  if (f.isFoe) {
    const r = f.ref as Foe;
    return r.hp / r.max;
  }
  const b = (f.ref as Person).body;
  return b.몸통.hp / b.몸통.max;
};

/** 시선을 상대 쪽으로 */
const faceTo = (a: Fighter, b: Fighter) => face(a.ref, b.ref.x - a.ref.x, b.ref.y - a.ref.y);

/** 차례를 끝내고 다음 사람에게 */
export function endTurn(delay = 450) {
  if (!CB || CB.ended) return;
  CB.pending = null;
  CB.turn = null;
  render();
  setTimeout(nextTurn, delay);
}

// ───────── 차례 진행 ─────────

function nextTurn() {
  if (!CB || CB.ended) return;
  if (checkEnd()) return;
  CB.idx++;
  if (CB.idx >= CB.order.length) {
    CB.idx = 0;
    CB.round++;
    blog(`— 라운드 ${CB.round} —`);
  }
  const f = CB.order[CB.idx];
  if (f.dead || f.fled) return nextTurn();
  CB.turn = f;
  CB.movesLeft = f.moveMax;
  CB.pending = null;

  // 출혈
  if (f.status.bleed.length) {
    const d = f.status.bleed.reduce((s, b) => s + b.d, 0);
    f.status.bleed = f.status.bleed.map((b) => ({ d: b.d, n: b.n - 1 })).filter((b) => b.n > 0);
    blog(`${J(f.name, '이', '가')} 피를 흘린다.`);
    applyDmg(f, d, null);
    if (checkEnd()) return;
    if (f.dead) return endTurn(400);
  }
  // 기습당한 쪽은 첫 라운드를 쉰다
  if (f.surprised) {
    f.surprised = false;
    if (CB.round === 1) {
      blog(`${J(f.name, '은', '는')} 기습에 놀라 아무것도 하지 못한다.`);
      return endTurn(500);
    }
  }
  if (f.status.sleep > 0) {
    f.status.sleep--;
    blog(`${J(f.name, '은', '는')} 잠들어 있다.`);
    return endTurn(450);
  }
  if (f.status.stun > 0) {
    f.status.stun = 0;
    blog(`${J(f.name, '은', '는')} 휘청이며 차례를 놓친다.`);
    return endTurn(450);
  }
  if (f.isP && P.affl === '흔들림' && chance(0.2)) {
    blog('손이 떨려 아무것도 하지 못한다. (흔들림)');
    return endTurn(500);
  }
  render();
  if (f.isP) return; // 플레이어 차례: 입력을 기다린다 (combatInput.ts)
  setTimeout(() => aiTurn(f), 350);
}

// ───────── 공격 ─────────

/** c가 atk로 t를 공격한다 (범위 공격이면 범위 안 모두) */
export function doAttack(c: Fighter, atk: Attack, t: Fighter) {
  if (!CB) return;
  faceTo(c, t);
  if (atk.glow) {
    const r = c.ref as Npc;
    glowers.push({ n: r, c: MAT_COLOR[r.mat] || [220, 220, 255], until: G.mins + 6 });
    if (!c.glowed) {
      c.glowed = true;
      blog(`${J(c.name, '이', '가')} 변환한다. ${r.mat} 빛이 번진다.`);
    }
  }
  const targets =
    atk.area === 'adjacent' ? opponents(c).filter((o) => cheb(o.ref, c.ref) <= 1)
    : atk.area === 'near2' ? opponents(c).filter((o) => cheb(o.ref, c.ref) <= 2)
    : [t];
  for (const tg of targets) if (!tg.dead) hit(c, atk, tg);
  if (atk.uses === 'dew') G.pdew--;
  if (atk.uses === 'ndew') (c.ref as Npc).dew = 0;
  if (atk.uses === 'wand') P.wand = (P.wand || 1) - 1;
  if (atk.uses === 'charges') (c.ref as Foe).charges = ((c.ref as Foe).charges || 1) - 1;
}

/** 한 대상에게 한 번: 명중 → 피해 계산 → 부가 효과 */
function hit(c: Fighter, atk: Attack, t: Fighter) {
  const sleeping = t.status.sleep > 0;
  const accBonus = (c.isP && P.affl === '흔들림' ? -10 : 0) + (c.isP && P.affl === '결의' ? 10 : 0);
  if (!sleeping && !chance((atk.acc - t.dodge + accBonus) / 100)) {
    blog(`${c.name}의 ${atk.n}, 빗나간다.`);
    return;
  }
  if (atk.sleep) {
    t.status.sleep = 3;
    blog(`${J(c.name, '이', '가')} 이슬을 뿌린다. ${J(t.name, '이', '가')} 무릎을 꿇고 잠든다.`);
    return;
  }
  // 피해 없는 기절 공격 (포효)
  if (atk.stun && !atk.dmg[1]) {
    if (chance(atk.stun)) {
      t.status.stun = 1;
      blog(`${J(t.name, '이', '가')} ${c.name}의 ${atk.n}에 얼어붙는다.`);
    } else blog(`${J(t.name, '은', '는')} ${atk.n}에 흔들리지 않는다.`);
    return;
  }
  let d = rint(atk.dmg[0], atk.dmg[1]);
  const crit = !sleeping && chance(0.06);
  if (c.isP && P.affl === '결의') d += 2;
  if (crit) d = Math.ceil(d * 1.5);
  if (sleeping) {
    d *= 2; // 잠든 몸에 두 배
    t.status.sleep = 0;
  }
  if (!atk.ignore && t.armor) d -= t.armor;
  if (t.status.guard > 0) {
    d = Math.ceil(d / 2);
    t.status.guard--;
  }
  if (d <= 0) {
    blog(`${c.name}의 ${atk.n}, ${t.name}의 갑옷에 튕긴다.`);
    return;
  }
  blog(`${c.name}의 ${atk.n}${crit ? ' (급소!)' : ''}${sleeping ? ' (잠든 몸에 두 배)' : ''}, ${t.name}에게 ${d}.`);
  if (crit) {
    if (t.isP) addStress(12);
    if (c.isP) addStress(-8);
  }
  applyDmg(t, d, c);
  if (t.dead) return;
  if (atk.bleed) t.status.bleed.push({ d: atk.bleed, n: 3 });
  if (atk.stun && chance(atk.stun)) {
    t.status.stun = 1;
    blog(`${J(t.name, '이', '가')} 휘청인다.`);
  }
  if (atk.push) pushAway(c, t);
}

/** 맞은 상대를 공격한 쪽 반대로 한 칸 민다 */
function pushAway(c: Fighter, t: Fighter) {
  const x = t.ref.x + Math.sign(t.ref.x - c.ref.x);
  const y = t.ref.y + Math.sign(t.ref.y - c.ref.y);
  if (walkable(t.ref, x, y) && !unitAt(x, y, t.ref)) {
    t.ref.x = x;
    t.ref.y = y;
    blog(`${J(t.name, '이', '가')} 뒤로 밀려난다.`);
  }
}

/**
 * 피해를 준다.
 * 적은 hp가 줄고, 사람은 몸의 한 부위가 다친다. 머리·몸통이 0이 되면 "죽음의 문턱"에 서고,
 * 문턱에서 또 맞으면 1/3 확률로 죽는다.
 */
function applyDmg(t: Fighter, d: number, src: Fighter | null) {
  if (!CB) return;
  if (t.isFoe) {
    const f = t.ref as Foe;
    f.hp = Math.max(0, f.hp - d);
    addDecal(f.x, f.y, 'blood', 2880);
    if (f.hp <= 0) {
      t.dead = true;
      blog(`${J(t.name, '이', '가')} 쓰러진다.`);
      G.foes = G.foes.filter((x) => x !== f); // 지도에서 바로 치운다 (자리가 빈다)
      if (G.sel === f) G.sel = null;
      CB.kills.push(f);
      if (src && src.isP) addStress(-6);
    }
    return;
  }
  if (t.door) {
    if (chance(0.33)) {
      t.dead = true;
      t.killer = src ? src.name : '출혈';
      blog(`${J(t.name, '이', '가')} 죽음의 문턱을 넘는다.`);
      if (!t.isP) {
        personDied(t, src);
        addStress(25);
      }
    } else blog(`${J(t.name, '이', '가')} 죽음의 문턱에서 버틴다.`);
    return;
  }
  const body: Body = (t.ref as Person).body;
  const r = hurt(body, d);
  if (r.blocked) {
    blog(`굳은 ${J(r.part, '이', '가')} 막아낸다.`);
    return;
  }
  if (r.lost) {
    blog(`${t.name}의 ${J(r.part, '이', '가')} 떨어져 나간다. 다시는 돌아오지 않는다.`);
    if (t.isP) addStress(15);
  }
  if (r.dead) {
    t.door = true;
    body[r.part].hp = 0;
    blog(`${J(t.name, '이', '가')} 죽음의 문턱에 섰다. 한 번만 더 맞으면 끝일지 모른다.`);
    if (t.isP) addStress(20);
  }
}

/** 전투 중 NPC가 죽었다 */
function personDied(t: Fighter, src: Fighter | null) {
  const n = t.ref as Npc;
  const byPlayer = !!src?.isP;
  npcDie(n, byPlayer ? (pMonster() ? '뒤틀린 것(너)에게 당해' : '너와 싸우다') : `${src ? src.name : '피를 흘리다'}에게 당해`);
  if (byPlayer && !pMonster()) {
    for (const m of family(n.home)) addBond(m, -60);
    rumor(`${J(P.name, '이', '가')} ${n.name}을(를) 죽였대.`);
  }
}

/** 플레이어 스트레스. 100이 넘으면 결의(25%) 또는 흔들림, 200이면 죽음의 문턱 */
export function addStress(v: number) {
  if (!CB && v > 0) return;
  P.stress = Math.max(0, Math.min(200, (P.stress || 0) + v));
  if (P.stress >= 100 && !P.affl) {
    if (chance(0.25)) {
      P.affl = '결의';
      blog('겁이 바닥까지 내려갔다가 무언가 단단한 것에 닿는다. 결의. (적중과 피해가 오른다)');
    } else {
      P.affl = '흔들림';
      blog('더는 버틸 수 없다. 손이 떨린다. 흔들림. (가끔 차례를 놓치고 빗나간다)');
    }
  }
  if (P.stress >= 200 && CB) {
    P.stress = 150;
    if (!CB.pc.door) {
      CB.pc.door = true;
      blog('심장이 멎을 듯 조여 온다. 죽음의 문턱.');
    }
  }
}

// ───────── 플레이어 전용 행동 ─────────

/** 팔을 굳혀 막기: 1단계면 그 팔은 영영 굳는다. 실수하면 뒤틀린다 */
export function harden() {
  if (!CB) return;
  const L = lostParts(P.body);
  const arm = (['왼팔', '오른팔'] as const).find((a) => !L.includes(a) && !P.body.trans[a]);
  if (!arm) return;
  glowers.push({ n: P, c: MAT_COLOR[P.mat ?? ''] || [200, 200, 200], until: G.mins + 10 });
  if (chance(transformChance() * 1.5)) {
    blog(`${J(arm, '을', '를')} 굳히던 신경이 끊어진다…`);
    endCombat('twist');
    setTimeout(twistPlayer, 50);
    return;
  }
  P.body.trans[arm] = true;
  CB.pc.status.guard = 2;
  blog(`${J(arm, '을', '를')} ${J(P.mat!, '으로', '로')} 굳혀 앞을 가린다. ${P.stage >= 2 ? '' : '이 팔은 다시 움직이지 않는다. '}다음 두 번의 공격을 반으로 막는다.`);
  endTurn();
}

export function breath() {
  P.stress = Math.max(0, (P.stress || 0) - 15);
  if (P.body.몸통.hp > 0 && P.body.몸통.hp < P.body.몸통.max) P.body.몸통.hp++;
  blog('숨을 고른다. 마음이 조금 가라앉는다.');
  endTurn();
}

export function tryFlee() {
  const p = 0.6 - legSlow(P.body) * 0.2;
  if (chance(p)) {
    blog('등을 돌려 달아난다.');
    endCombat('flee');
    return;
  }
  blog('달아나려 했지만 길이 막혔다.');
  endTurn();
}

// ───────── 전투 끝 ─────────

function checkEnd(): boolean {
  if (!CB || CB.ended) return true;
  if (CB.pc.dead) {
    endCombat('defeat');
    return true;
  }
  if (!aliveOf('e').length) {
    endCombat('win');
    return true;
  }
  return false;
}

/** 전투를 끝내고 탐험으로 돌아간다: 전리품, 살아남은 적, 다친 사람 정리 */
export function endCombat(res: 'win' | 'defeat' | 'flee' | 'twist') {
  if (!CB) return;
  const B0 = CB;
  B0.ended = true;
  CB = null;

  // 쓰러뜨린 적에게서 얻은 것
  const loot: string[] = [];
  for (const r of B0.kills) {
    if (r.kind === 'dog') addDecal(r.x, r.y, 'dog', 600);
    else if (r.kind === 'bandit') {
      const m = 10 + R(20);
      G.money += m;
      loot.push(`${m}냥`);
    } else if (r.kind === 'wandbandit') {
      const m = 10 + R(20);
      G.money += m;
      loot.push(`${m}냥`);
      if (r.charges) {
        P.wand = (P.wand || 0) + r.charges;
        loot.push(`번개 지팡이 (남은 번개 ${r.charges}번)`);
      }
    } else if (r.kind === 'beast' || r.kind === 'sixleg') {
      addDecal(r.x, r.y, 'dog', 600);
      G.money += 4;
      loot.push(`${r.name}의 가죽 (4냥에 넘겼다)`);
    } else {
      G.pknots++;
      loot.push(`${r.mat} 빛깔의 핵`);
      if (!r.origin && !r.nameless) G.twDeadDay = dayOf();
      if (r.origin) {
        for (const m of family(r.originHome!)) addBond(m, -40);
        rumor(`${J(r.origin, '이', '가')} 결국 핵이 됐대. ${P.name}의 칼에.`);
      }
    }
  }
  // 살아남은 사람·적
  for (const f of B0.fighters) {
    if (f.isP || f.dead) continue;
    if (f.isFoe) {
      const r = f.ref as Foe;
      if (res === 'flee') r.sleep = Math.max(r.sleep || 0, 20); // 도망치면 잠깐 쫓아오지 않는다
    } else {
      const n = f.ref as Npc;
      for (const k of ['몸통', '머리'] as const) if (n.body[k].hp <= 0) n.body[k].hp = 1;
      n.key = null; // 일과로 돌아가 길을 새로 찾는다
      n.path = [];
      if (res === 'flee' && n.attitude === '적대') n.attitude = '경계'; // 달아나면 쫓지는 않는다
    }
  }
  G.paused = false;
  if (res === 'defeat') {
    die('전투에서 쓰러졌다.');
    return;
  }
  for (const k of ['몸통', '머리'] as const) if (P.body[k].hp <= 0) P.body[k].hp = 1;
  if (res === 'win') log(`전투가 끝났다.${loot.length ? ` 얻은 것: ${loot.join(', ')}.` : ''}${P.stress >= 50 ? ` 마음이 무겁다 (스트레스 ${P.stress}).` : ''}`);
  if (res === 'flee') {
    // 적들 한가운데서 가장 먼 쪽으로 네 걸음
    const es = B0.fighters.filter((f) => f.side === 'e' && !f.dead);
    const n = Math.max(1, es.length);
    const ax = es.reduce((s, f) => s + f.ref.x, 0) / n;
    const ay = es.reduce((s, f) => s + f.ref.y, 0) / n;
    for (let k = 0; k < 4; k++) {
      let best: [number, number] | null = null;
      let bd = -1;
      for (const [dx, dy] of D8) {
        const x = P.x + dx;
        const y = P.y + dy;
        if (!pass(x, y) || unitAt(x, y, P)) continue;
        const dd = Math.hypot(x - ax, y - ay);
        if (dd > bd) {
          bd = dd;
          best = [x, y];
        }
      }
      if (best) {
        P.x = best[0];
        P.y = best[1];
      }
    }
  }
  if (P.stress < 100) P.affl = null;
  render();
}

