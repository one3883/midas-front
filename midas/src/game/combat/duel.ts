// 대치 전투로 넘기기: 마을에서 싸움이 나면 지도 위 칸 전투 대신 다키스트 던전식 대치 화면(battle/)을 연다.
//
// 넘기는 싸움: 숲의 왕(1단계), 끼어드는 이(8칸 안 같은 편 적·우리 편·경비) 없는 곰·도적 일대일(2단계).
// 다른 적은 대치 전투 엔진이 아직 모르므로 지도 전투 그대로다.
// 적 종류를 엔진(battle/foes.ts)에 하나씩 넣으며 duelTarget이 넘기는 범위를 넓힌다 (docs/combat.md "마을에서 넘어오는 대치 전투").
//
// 흐름
//   startCombat(combat.ts) 맨 앞에서 duelTarget이 고르면 startDuel이 대신 판을 연다
//   → 세계의 몸·기력·긴장·오른팔 굶주림·물건을 엔진 옵션으로 바꿔 넣고, 게임 화면 위에 대치 화면을 덮는다(G.paused)
//   → 끝 카드의 [돌아가기]에서 finishDuel이 다친 몸·쓴 물건·흐른 시간·결과(핵·쓰러진 날·달아난 자리)를 세계로 돌려준다
//
// 결정성: 대치 전투는 판 안의 시드 난수만 쓴다. 시드는 세계 시각으로 정하고 세계 난수(chance·rpick)를 부르지 않는다.
// 다만 끝난 뒤의 전리품(도적의 돈 10+R(20))과 생포 처분은 지도 전투와 같은 함수(claimKills·handleCapturedEnemies)를 써서
// 지도 전투가 부르던 세계 난수를 그대로 부른다 (주인공이 싸운 판에서만).
// 몸 바꾸기(부위 변환)는 대치 전투에 아직 없다. 굳은 부위·의수는 다치지 않은 것으로 둔다.

import '../battle/battle.css';
import { J } from '../core/korean';
import { G } from '../core/state';
import type { Foe, PartName } from '../core/types';
import { pass } from '../map/map';
import { D8, cheb } from '../map/path';
import { dropCarriedCorpse } from '../map/corpses';
import { addStoryItem, countItem, removeItem } from '../player/inventory';
import { P, pMonster, pname } from '../player/player';
import { MAX_STAMINA } from '../player/stamina';
import { render } from '../render/render';
import { armorBonus } from '../rules/weapons';
import { die } from '../ui/endings';
import { log } from '../ui/log';
import { stopObserve } from '../ui/observe';
import { playSfx } from '../ui/sfx';
import { FOREST_KING_CORE, forestKingFell } from '../units/forestKing';
import type { Unit } from '../units/awareness';
import { isFoeUnit } from '../units/awareness';
import { recordCombatEncounter } from '../village/lifeStories';
import { combatClock } from '../world';
import { mountBattle, type BattleHandle } from '../battle/view';
import { ARM_SKILLS, type Battle, type BattleOptions, type HeroActId, type PartKey } from '../battle/engine';
import type { FoeId } from '../battle/foes';
import { sheetFoeArt } from '../battle/foeArt';
import { foeSprite } from '../render/sprites';
import { armAfterCombat } from './rightArm';
import { unitAt } from './grid';
import { baitInBag, banditSurrendered, handleCapturedEnemies, wildlifeFed } from './pacify';
import { claimKills, type Fighter } from './combat';

/** 지금 열린 대치 전투 (없으면 null) */
let DUEL: { foe: Foe; handle: BattleHandle; clock0: number; start: DuelStart } | null = null;

/** 대치 화면을 띄우는 곳. 게임은 화면 위에 덮고, 테스트는 화면 없이 바꿔 끼운다 (setDuelView) */
type DuelView = (battle: BattleOptions, weather: 'clear' | 'rain' | 'snow', onDone: (b: Battle) => void, heroine?: boolean, foe?: Foe) => BattleHandle;
const domView: DuelView = (battle, weather, onDone, heroine, foe) => {
  const el = document.createElement('div');
  el.className = 'bt-overlay';
  document.body.appendChild(el);
  const h = mountBattle(el, {
    seed: battle.seed!,
    stamina: battle.stamina!,
    clock: battle.clock!,
    weather,
    heroCast: heroine ? 'heroine' : undefined,
    foeArt: foe && duelFoeId(foe) === 'bear' ? mapFoeArt(foe) : undefined,
    world: { battle, onDone },
  });
  return {
    destroy() {
      h.destroy();
      el.remove();
    },
  };
};
let view: DuelView = domView;

/**
 * 곰의 대치 화면 그림: 아직 큰 그림이 없어 지도 그림(왼쪽 아래를 보는 줄 첫 칸, 마을 곰 색)을 크게 키워 임시로 쓴다.
 * 도적은 시험장과 같은 출연진 임시 그림을 view.ts가 고른다.
 * 지도 그림은 유료 에셋에서 그 자리에서 그리므로 파일로 남기지 않는다
 */
function mapFoeArt(foe: Foe): { idle: string; attack?: string; pixel?: boolean } | undefined {
  const a = foeSprite(foe);
  return a ? sheetFoeArt(a.idle, a.attack) : undefined;
}
/** 테스트용: 대치 화면 대신 쓸 것 (null이면 게임 화면) */
export function setDuelView(v: DuelView | null) {
  view = v ?? domView;
}

/** 대치 전투 화면이 떠 있다 (세계 시계·입력이 멈춘다) */
export const duelOpen = () => !!DUEL;

/** 세계 몸과 대치 전투 부위: 머리·몸통·두 팔은 두 배로 늘려 넣고(대치 전투는 큰 숫자로 맞춰 두었다), 두 다리는 합쳐 한 부위로 */
const SCALE = 2;
const ONE: [PartKey, PartName][] = [
  ['head', '머리'],
  ['torso', '몸통'],
  ['larm', '왼팔'],
  ['rarm', '오른팔'],
];
const LEGS: PartName[] = ['왼다리', '오른다리'];

/** 판을 열 때의 값 (끝난 뒤 차이만큼 세계에 돌려준다) */
export interface DuelStart {
  food: number;
  bandage: number;
  bracelet: number;
  wand: number;
  stress: number;
  /** 오른팔 자리가 묶인 친구라서 대치 전투의 오른팔 피해를 몸에 돌려주지 않는다 */
  friendArm: boolean;
}

/** 대치 전투로 넘기는 적 종류 */
const ALL_DUEL_KINDS: readonly FoeId[] = ['forestKing', 'bear', 'bandit'];
let duelKinds: readonly FoeId[] = ALL_DUEL_KINDS;
/** 테스트용: 대치 전투로 넘길 적 종류를 좁힌다 (지도 전투의 협상·포박을 시험할 때). null이면 모두 */
export function setDuelKinds(kinds: readonly FoeId[] | null) {
  duelKinds = kinds ?? ALL_DUEL_KINDS;
}

/** 대치 전투 엔진의 적 종류 (넘기지 않는 적이면 null) */
export function duelFoeId(foe: Foe): FoeId | null {
  if (foe.forestKing) return 'forestKing';
  if (foe.aquatic) return null;
  if (foe.kind === 'bear') return 'bear';
  if (foe.kind === 'bandit') return 'bandit';
  return null;
}

/**
 * 이 싸움을 대치 전투로 넘길지. 넘기면 상대 하나를 돌려준다.
 * 주인공이 사람 모습이고 대본 판이 아닐 때, 숲의 왕(바위산 꼭대기라 늘 혼자다)이거나,
 * 곰·도적인데 끼어드는 이가 없을 때(sides: combat.ts combatSides. 같은 편 적이 더 붙거나 우리 편·경비가 끼면 지도 전투)
 */
export function duelTarget(participants: Unit[], sides: { enemies: Unit[]; allies: Unit[] } = { enemies: participants, allies: [] }): Foe | null {
  if (participants.length !== 1 || pMonster() || P.story === 'ch1') return null;
  const u = participants[0];
  if (!isFoeUnit(u) || u.hp <= 0) return null;
  const id = duelFoeId(u);
  if (!id || !duelKinds.includes(id)) return null;
  if (id !== 'forestKing' && (sides.enemies.length !== 1 || sides.allies.length > 0)) return null;
  return u;
}

/** 세계의 주인공을 대치 전투 옵션으로 */
export function duelOptions(foe?: Foe): { battle: BattleOptions; start: DuelStart; heroine: boolean } {
  const body: BattleOptions['body'] = {};
  const friendArm = !!P.arm;
  for (const [k, n] of ONE) {
    const p = P.body[n];
    // 묶인 친구의 팔: 살의 오른팔은 잃었지만 친구가 그 자리에서 싸운다
    if (k === 'rarm' && friendArm) body[k] = { hp: p.max * SCALE, max: p.max * SCALE };
    else body[k] = { hp: p.hp * SCALE, max: p.max * SCALE };
  }
  body.legs = { hp: LEGS.reduce((s, n) => s + P.body[n].hp, 0), max: LEGS.reduce((s, n) => s + P.body[n].max, 0) };
  const food = Math.min(3, baitInBag().reduce((s, id) => s + countItem(P.inv, id), 0));
  const bandage = Math.min(3, countItem(P.inv, 'cloth'));
  const bracelet = P.bracelet || 0;
  const wand = P.wand || 0;
  // 남자 주인공(프롤로그 주인공은 늘 남자)은 봉과 오른팔 분사, 여자 주인공은 칼(예전 여주인공 그림)에 묶인 친구가 있으면 분사를 더한다
  const heroine = P.gender === 'F';
  const extraSkills: HeroActId[] = [];
  if (bracelet > 0) extraSkills.push('bracelet');
  if (wand > 0) extraSkills.push('wand');
  if (heroine && P.arm) extraSkills.push(...ARM_SKILLS);
  const stress = Math.min(99, P.stress || 0);
  const battle: BattleOptions = {
    // 세계 시각으로 정하는 시드 (세계 난수를 부르지 않는다)
    seed: (Math.imul(G.mins | 0, 2654435761) ^ G.tick) | 0,
    foe: (foe && duelFoeId(foe)) || 'forestKing',
    fighter: heroine ? 'hero' : 'protagonist',
    heroName: pname(),
    stamina: Math.round((P.stamina / MAX_STAMINA) * 100),
    clock: ((G.mins % 1440) + 1440) % 1440,
    dist: 1,
    body,
    armorBonus: armorBonus(P).armor,
    items: { food, bandage, bracelet, wand, nails: 0 },
    extraSkills,
    stress,
    armHunger: P.arm ? P.arm.hunger : null,
  };
  return { battle, start: { food, bandage, bracelet, wand, stress, friendArm }, heroine };
}

const weatherOf = (): 'clear' | 'rain' | 'snow' => (G.weather === '눈' ? 'snow' : G.weather === '비' || G.weather === '폭풍' ? 'rain' : 'clear');

/** 대치 전투를 연다 (combat.ts startCombat이 부른다) */
export function startDuel(foe: Foe) {
  if (DUEL) return;
  dropCarriedCorpse(true);
  foe.provoked = true;
  recordCombatEncounter([foe]);
  G.paused = true;
  stopObserve();
  G.sel = null;
  G.inspected = null;
  const id = duelFoeId(foe);
  log(
    id === 'bear'
      ? `${J(foe.name, '이', '가')} 뒷발로 일어서며 길을 막는다. 숨결이 닿을 만큼 가깝다.`
      : id === 'bandit'
        ? `${J(foe.name, '이', '가')} 칼을 뽑아 들고 앞을 막아선다. 끼어드는 사람은 없다.`
        : `${J(foe.name, '이', '가')} 바위 사이에서 몸을 일으킨다. 물러설 자리가 좁다.`,
  );
  const { battle, start, heroine } = duelOptions(foe);
  const clock0 = battle.clock!;
  DUEL = { foe, handle: { destroy() {} }, clock0, start };
  DUEL.handle = view(battle, weatherOf(), (b) => finishDuel(b), heroine, foe);
}

/** 끝난 판을 세계로 돌려준다 */
export function finishDuel(b: Battle) {
  if (!DUEL) return;
  const { foe, handle, clock0, start } = DUEL;
  DUEL = null;
  handle.destroy();
  applyDuel(b, foe, start);
  // 싸우는 동안 흐른 시간: 지도 전투처럼 2분씩 세계 시계를 돌린다
  const mins = Math.max(0, b.clock - clock0);
  for (let i = 0; i < Math.round(mins / 2); i++) combatClock();
  G.paused = false;
  if (b.over === 'lose') {
    playSfx('hurt');
    die(`${J(b.foe.name, '와', '과')} 싸우다 쓰러졌다.`);
    return;
  }
  render();
  armAfterCombat(); // 오른팔이 허기로 꿈틀댄다 (지도 전투와 같다)
  // 힘 조절로 쓰러뜨린 도적: 지도 전투의 생포와 같은 처분 창 (돈만 챙기기·경비 초소에 넘기기·두고 떠나기)
  if (b.over === 'subdued' && b.foe.id === 'bandit') handleCapturedEnemies([capturedFighter(foe)]);
}

/** 몸·기력·긴장·오른팔·물건·결과를 세계에 적는다 (화면 없이 테스트에서도 부른다) */
export function applyDuel(b: Battle, foe: Foe, start: DuelStart) {
  const h = b.hero;
  const before = Object.fromEntries([...ONE.map(([, n]) => n), ...LEGS].map((n) => [n, P.body[n].hp])) as Record<PartName, number>;
  // 몸: 대치 전투 숫자를 세계 크기로 되돌린다. 0이 된 팔은 잃은 것이다(지도 전투와 같다). 굳은 부위는 다치지 않는다
  for (const [k, n] of ONE) {
    if (k === 'rarm' && start.friendArm) continue;
    if (P.body.trans[n]) continue;
    const p = h.parts[k];
    P.body[n].hp = p.hp <= 0 ? 0 : Math.min(P.body[n].max, Math.max(1, Math.ceil(p.hp / SCALE)));
  }
  let legDmg = LEGS.reduce((s, n) => s + P.body[n].hp, 0) - Math.max(0, h.parts.legs.hp);
  while (legDmg > 0) {
    // 성한 다리부터 깎는다
    const n = LEGS.filter((l) => P.body[l].hp > 0 && !P.body.trans[l]).sort((a, c) => P.body[c].hp - P.body[a].hp)[0];
    if (!n) break;
    P.body[n].hp--;
    legDmg--;
  }
  for (const n of ['몸통', '머리'] as const) if (P.body[n].hp <= 0 && b.over !== 'lose') P.body[n].hp = 1;
  for (const n of [...ONE.map(([, x]) => x), ...LEGS]) {
    if (n !== '몸통' && n !== '머리' && before[n] > 0 && P.body[n].hp <= 0) log(`${J(n, '이', '가')} 떨어져 나갔다. 다시는 돌아오지 않는다.`);
  }
  // 기력·긴장·오른팔
  P.stamina = Math.max(0, Math.min(MAX_STAMINA, Math.round((h.stamina / 100) * MAX_STAMINA)));
  P.stress = Math.max(0, Math.min(200, (P.stress || 0) + (h.stress - start.stress)));
  if (P.stress < 100) P.affl = null;
  if (P.arm && b.arm) P.arm.hunger = b.arm.hunger;
  // 쓴 물건
  for (let used = start.food - h.food; used > 0; used--) {
    const id = baitInBag()[0];
    if (!id) break;
    removeItem(P.inv, id, 1);
  }
  if (start.bandage > h.bandage) removeItem(P.inv, 'cloth', start.bandage - h.bandage);
  P.bracelet = Math.max(0, (P.bracelet || 0) - (start.bracelet - h.bracelet));
  if (start.wand > h.wand) P.wand = Math.max(0, (P.wand || 0) - (start.wand - h.wand));
  // 결과
  if (b.foe.id === 'forestKing') applyForestKing(b, foe);
  else applyOther(b, foe);
}

/** 생포 처분 창에 넘길 최소한의 전투원 (pacify.ts는 isFoe·ref·name·dead·fled만 본다) */
const capturedFighter = (foe: Foe) => ({ isFoe: true, ref: foe, name: foe.name, dead: false, fled: false }) as unknown as Fighter;

/** 곰·도적 판의 결과 */
function applyOther(b: Battle, foe: Foe) {
  const name = b.foe.name;
  switch (b.over) {
    case 'win': {
      G.foes = G.foes.filter((x) => x !== foe);
      if (G.sel === foe) G.sel = null;
      const loot = claimKills([foe]); // 지도 전투와 같은 전리품·길목 위기 풀림
      if (loot.length) playSfx('coin');
      log(`${J(foe.name, '이', '가')} 쓰러졌다.${loot.length ? ` 얻은 것: ${loot.join(', ')}.` : ''}`);
      break;
    }
    case 'subdued':
      foe.hp = 1;
      foe.provoked = false;
      foe.sleep = Math.max(foe.sleep || 0, 120);
      log(`${J(foe.name, '이', '가')} 쓰러져 숨만 쉰다. 죽이지는 않았다.`);
      break;
    case 'calm':
      if (b.foe.id === 'bandit') {
        banditSurrendered(foe);
        log(`${J(foe.name, '이', '가')} 칼을 내려놓고 뒷걸음질한다. 길 밖으로 달아난다.`);
      } else {
        wildlifeFed(foe);
        log(`${J(foe.name, '이', '가')} 먹이를 물고 돌아선다. 덤불 속으로 사라진다.`);
      }
      break;
    case 'fled':
      foe.provoked = false;
      foe.sleep = Math.max(foe.sleep || 0, 20);
      stepAway(foe);
      log(`${name}에게서 달아났다. 더 쫓아오지 않는다.`);
      break;
    default:
      break;
  }
}

/** 숲의 왕 판의 결과 */
function applyForestKing(b: Battle, foe: Foe) {
  switch (b.over) {
    case 'win':
      G.foes = G.foes.filter((x) => x !== foe);
      if (G.sel === foe) G.sel = null;
      addStoryItem(P.inv, FOREST_KING_CORE, 1);
      forestKingFell();
      playSfx('coin');
      log('숲의 왕이 무너진다. 이끼 낀 갑옷 속에서 주먹만 한 핵이 굴러 나온다. 다른 핵보다 무겁고, 아직 따뜻하다.');
      break;
    case 'subdued':
      foe.hp = 1;
      foe.provoked = false;
      foe.sleep = Math.max(foe.sleep || 0, 120);
      log('숲의 왕이 무릎을 꿇고 쓰러진다. 돌 틈으로 숨만 오간다. 핵은 몸속에 그대로 있다.');
      break;
    case 'calm':
      foe.provoked = false;
      foe.sleep = Math.max(foe.sleep || 0, 60);
      log('숲의 왕이 고기를 끌어안고 바위 그늘로 물러난다. 먹는 동안 이쪽을 보지 않는다.');
      break;
    case 'fled':
      foe.provoked = false;
      foe.sleep = Math.max(foe.sleep || 0, 20);
      stepAway(foe);
      log('바위산 계단을 굴러 내려왔다. 위에서 돌 부딪는 소리가 멎는다.');
      break;
    default:
      break;
  }
}

/** 달아난 자리: 숲의 왕에게서 가장 먼 쪽으로 네 걸음 (지도 전투의 달아나기와 같다) */
function stepAway(foe: Foe) {
  for (let k = 0; k < 4; k++) {
    let best: [number, number] | null = null;
    let bd = -1;
    for (const [dx, dy] of D8) {
      const x = P.x + dx;
      const y = P.y + dy;
      if (!pass(x, y) || unitAt(x, y, P)) continue;
      const dd = cheb({ x, y }, foe);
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
