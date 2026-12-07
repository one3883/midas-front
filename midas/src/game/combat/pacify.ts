// 전투 중 비살상 해결 루트:
//   ② 생포(기절·포박·수면) 후 처분 선택 (돈만 챙기기 / 경비 초소 인계 / 그대로 떠나기)
//   ③ 대화·설득·거래 (Foe.tr / Npc.tr 6성향과 체력·인연·닢·음식 협상)
//   ④ 야생동물 먹이 투척 & 위협 추방 (횃불·바람통 팔찌 공기포)

import { J } from '../core/korean';
import { R, chance } from '../core/random';
import { G } from '../core/state';
import type { ChoiceOption, Foe, Npc, Person, Traits } from '../core/types';
import { CROP_IDS } from '../map/crops';
import { D8 } from '../map/path';
import { ITEM_NAMES, countItem, removeItem } from '../player/inventory';
import { P } from '../player/player';
import { equipped, equipRelic } from '../player/relics';
import { resolveSupplyCrisis } from '../rules/trade';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { addBond } from '../units/relations';
import { who } from '../units/people';
import { GOODS } from '../village/goods';
import { noteMinorCrime } from '../village/federation';
import { noteRecent } from '../village/recent';
import { rumor, rumorOf } from '../village/rumor';
import { takePocketCash } from '../village/storage';
import { addChronicle } from '../village/chronicle';
import { rescueHalfTwisted } from '../village/artisanMood';
import { CB, addStress, blog, checkEnd, endTurn, hpRatio, opponents, type Fighter } from './combat';
import { unitAt, walkable } from './grid';

export const mysteryCombatHook: { onResolved?: (n: Npc) => void } = {};

const WILDLIFE_KINDS = new Set<Foe['kind']>([
  'bear', 'snake', 'dog', 'moose', 'fox', 'badger', 'squirrel', 'beast', 'sixleg',
  'shark', 'kraken', 'tentacle', 'frogfolk', 'dolphin', 'otter', // 호수 짐승 (알둥지 출신)
]);

/** 인간(도적·경비·주민) 적 여부 */
export function isHumanEnemy(f: Fighter): boolean {
  if (!f.isFoe) return true;
  const k = (f.ref as Foe).kind;
  return k === 'bandit' || k === 'wandbandit';
}

/** 인간 시절 이름·사연이 남아 있는 뒤틀린 자 여부 (옛 이름 부르기 대상) */
export function isNamedTwistedEnemy(f: Fighter): boolean {
  if (!f.isFoe) return false;
  const r = f.ref as Foe;
  return r.kind === 'tw' && !!(r.rescueNpc || r.origin || r.life?.humanName);
}

/** 야생동물 적 여부 */
export function isWildlifeEnemy(f: Fighter): boolean {
  return f.isFoe && WILDLIFE_KINDS.has((f.ref as Foe).kind);
}

/** 적의 6성향 조회 (도적은 Foe.tr, 마을 사람은 Npc.tr) */
export function foeTraitsOf(f: Fighter): Traits {
  if (!f.isFoe) return (f.ref as Npc).tr;
  const r = f.ref as Foe;
  return (
    r.tr ?? {
      연방신뢰: 15,
      인정: 30,
      자기보호: 65,
      야망: 65,
      의리: 40,
      사교성: 35,
    }
  );
}

function pushUnitAway(u: Person | Foe, steps: number) {
  for (let s = 0; s < steps; s++) {
    let best: [number, number] | null = null;
    let bd = -1;
    for (const [dx, dy] of D8) {
      const nx = u.x + dx;
      const ny = u.y + dy;
      if (!walkable(u, nx, ny) || unitAt(nx, ny, u)) continue; // walkable이 땅·호수를 가린다 (호수 생물은 물에서만)
      const d = Math.hypot(nx - P.x, ny - P.y);
      if (d > bd) {
        bd = d;
        best = [nx, ny];
      }
    }
    if (!best) break;
    u.x = best[0];
    u.y = best[1];
  }
}

function banditSurrenderCleanup(r: Foe) {
  r.calmUntil = G.mins + 240;
  r.sleep = Math.max(r.sleep || 0, 20);
  r.fleeing = true;
  r.leaveAt = Math.min(r.leaveAt ?? Infinity, G.mins + 20);
}

function wildlifeCalmCleanup(r: Foe, mins = 360) {
  r.calmUntil = G.mins + mins;
  r.sleep = Math.max(r.sleep || 0, 15);
  r.fleeing = true;
  r.aggr = false;
  r.provoked = false;
}

// ───────── ② 생포(기절·포박·수면) 후 처분 ─────────

/** 비살상으로 제압된 인간 적을 어떻게 처리할지 고른다 */
export function resolveCapturedChoice(captured: Fighter[], mode: 'loot' | 'bounty' | 'leave') {
  const bandits = captured.filter((c) => c.isFoe).map((c) => c.ref as Foe);
  const villagers = captured.filter((c) => !c.isFoe).map((c) => c.ref as Npc);

  if (mode === 'loot') {
    let silver = 0;
    let wands = 0;
    for (const r of bandits) {
      silver += 10 + R(20);
      if (r.kind === 'wandbandit' && r.charges) {
        P.wand = (P.wand || 0) + r.charges;
        equipRelic('wand');
        wands++;
      }
      G.foes = G.foes.filter((x) => x !== r);
      if (G.sel === r) G.sel = null;
    }
    for (const n of villagers) {
      silver += takePocketCash(n);
      n.attitude = '경계';
      n.key = null;
      n.path = [];
      addBond(n, -15);
      noteMinorCrime('무력 제압 후 금품 탈취', 15);
    }
    G.money += silver;
    if (silver > 0 || wands > 0) playSfx('coin');
    if (bandits.length && !G.foes.some((o) => o.kind === 'bandit' || o.kind === 'wandbandit') && resolveSupplyCrisis('bandit')) {
      noteRecent({ kind: 'crisisSolved', crisis: 'bandit', byPlayer: true });
      rumorOf('banditSolved');
    }
    log(
      `제압한 상대의 돈·소지품만 챙겨 놓아주었다.${silver ? ` (${silver}닢 획득` : ''}${wands ? ', 번개 지팡이 회수' : ''}${silver ? ')' : ''}`,
    );
    return;
  }

  if (mode === 'bounty') {
    let bounty = 0;
    for (const r of bandits) {
      bounty += r.kind === 'wandbandit' ? 45 : 25;
      G.foes = G.foes.filter((x) => x !== r);
      if (G.sel === r) G.sel = null;
    }
    if (bounty > 0) {
      G.money += bounty;
      playSfx('coin');
      for (const g of G.npcs) {
        if (g.job === '경비병' || g.job === '경비대장') addBond(g, 4);
      }
      if ((P.wantedLevel ?? 0) === 1 && (P.bounty ?? 0) > 0) {
        P.bounty = Math.max(0, (P.bounty ?? 0) - 20);
      }
      if (!G.foes.some((o) => o.kind === 'bandit' || o.kind === 'wandbandit') && resolveSupplyCrisis('bandit')) {
        noteRecent({ kind: 'crisisSolved', crisis: 'bandit', byPlayer: true });
        rumorOf('banditSolved');
      }
      rumor(`${P.name}이(가) 서쪽 길목 도적을 산 채로 잡아 경비 초소에 넘겼다.`);
      log(`제압한 도적 ${bandits.length}명을 경비 초소에 인계해 현상금 ${bounty}닢을 받았다.`);
    }
    for (const n of villagers) {
      n.attitude = '경계';
      n.key = null;
      n.path = [];
    }
    if (!bounty) log('마을 사람과의 충돌을 경비 초소에 알린 뒤 물러났다.');
    return;
  }

  // leave: 그대로 두고 떠나기
  for (const r of bandits) {
    r.sleep = Math.max(r.sleep || 0, 40);
    r.calmUntil = G.mins + 180;
    r.fleeing = true;
    pushUnitAway(r, 2);
  }
  for (const n of villagers) {
    n.attitude = '경계';
    n.key = null;
    n.path = [];
  }
  addStress(-5);
  log('피를 보지 않고 묶어 두거나 잠재운 채 조용히 자리를 떠났다.');
}

/** 전투 종료 시 비살상 제압된 인간 적이 있으면 처리 선택 창을 연다 */
export function handleCapturedEnemies(captured: Fighter[]) {
  const valid = captured.filter((e) => !e.dead && !e.fled && isHumanEnemy(e));
  if (!valid.length) return;
  const culpritCap = valid.find(
    (e) => !e.isFoe && G.mystery?.stage === 4 && !G.mysteryEnd && (e.ref as Npc).id === G.mystery.culpritId,
  );
  if (culpritCap) {
    const culpritNpc = culpritCap.ref as Npc;
    culpritNpc.attitude = '중립';
    culpritNpc.key = null;
    culpritNpc.path = [];
    mysteryCombatHook.onResolved?.(culpritNpc);
    return;
  }
  const names = valid.map((e) => e.name).join(', ');
  const hasBandit = valid.some((e) => e.isFoe);
  const expectedBounty = valid.reduce((s, e) => s + (e.isFoe ? ((e.ref as Foe).kind === 'wandbandit' ? 45 : 25) : 0), 0);
  choose(`살생 없이 ${J(names, '을', '를')} 제압했다. 어떻게 할까?`, [
    {
      label: '① 돈·소지품만 챙기고 놓아주기',
      fn: () => resolveCapturedChoice(valid, 'loot'),
    },
    {
      label: hasBandit ? `② 경비 초소에 넘겨 현상금 받기 (+${expectedBounty}닢)` : '② 경비 초소에 사정을 알리고 인계하기',
      fn: () => resolveCapturedChoice(valid, 'bounty'),
    },
    {
      label: '③ 그대로 두고 떠나기 (살생 없음 · 스트레스 완화)',
      fn: () => resolveCapturedChoice(valid, 'leave'),
    },
  ]);
}

// ───────── ③ 대화 · 설득 · 거래 (성향 협상 루트) ─────────

export function surrenderChance(t: Fighter): number {
  const tr = foeTraitsOf(t);
  const ratio = hpRatio(t);
  if (ratio <= 0.5 && tr.자기보호 >= 50) return 1;
  return Math.max(0.1, Math.min(0.88, (1 - ratio) * 0.72 + (tr.자기보호 - 35) * 0.008 + tr.인정 * 0.003));
}

export function bribeSilverCost(t: Fighter): number {
  const tr = foeTraitsOf(t);
  return Math.max(8, Math.round((tr.야망 * 0.32 + 12) * Math.max(0.5, hpRatio(t))));
}

export function bondAppealChance(t: Fighter): number {
  const tr = foeTraitsOf(t);
  if (!t.isFoe) {
    const bond = (t.ref as Npc).bond ?? 0;
    if (bond >= 20) return 1;
    return Math.max(0.12, Math.min(0.92, bond * 0.025 + tr.인정 * 0.006 + tr.의리 * 0.004));
  }
  return Math.max(0.1, Math.min(0.75, tr.인정 * 0.007 + tr.의리 * 0.003));
}

function finishPeacefulExit(t: Fighter, line: string) {
  t.fled = true;
  if (t.isFoe) {
    const r = t.ref as Foe;
    banditSurrenderCleanup(r);
    pushUnitAway(r, 3);
  } else {
    const n = t.ref as Npc;
    n.attitude = '중립';
    n.key = null;
    n.path = [];
    addBond(n, 3);
  }
  blog(line);
  addStress(-3);
  if (!checkEnd()) endTurn();
  else if (!t.isFoe && G.mystery?.stage === 4 && !G.mysteryEnd && (t.ref as Npc).id === G.mystery.culpritId) {
    mysteryCombatHook.onResolved?.(t.ref as Npc);
  }
}

export function negotiateSurrender(t: Fighter): boolean {
  const p = surrenderChance(t);
  if (chance(p)) {
    finishPeacefulExit(t, `${t.name}: “목숨만 살려주면 물러나겠다!” 무기를 거두고 뒤로 빠진다.`);
    return true;
  }
  blog(`${t.name}: “아직 물러설 때가 아니다!” 설득이 통하지 않았다.`);
  endTurn();
  return false;
}

export function negotiateBond(t: Fighter): boolean {
  const p = bondAppealChance(t);
  if (chance(p)) {
    const whoLabel = !t.isFoe ? who(t.ref as Npc) : t.name;
    finishPeacefulExit(t, `${whoLabel}: “우리 사이에 칼까지 겨눌 필요는 없지.” 싸움을 멈춘다.`);
    return true;
  }
  blog(`${t.name}: “지금은 사정을 봐줄 수 없다.” 호소를 뿌리쳤다.`);
  endTurn();
  return false;
}

export function negotiateBribeSilver(t: Fighter): boolean {
  const cost = bribeSilverCost(t);
  if (G.money < cost) return false;
  G.money -= cost;
  finishPeacefulExit(t, `${cost}닢을 건네자 ${J(t.name, '이', '가')} 고개를 끄덕이고 물러난다.`);
  return true;
}

const FOOD_BRIBE_IDS = ['stew', 'bread', 'meat', 'milk', 'egg', 'salmon', 'cod', 'tuna', 'sardine', ...CROP_IDS];

export function negotiateFoodsInBag(): string[] {
  return FOOD_BRIBE_IDS.filter((id) => countItem(P.inv, id) > 0);
}

export function negotiateBribeFood(t: Fighter, foodId: string): boolean {
  if (!removeItem(P.inv, foodId, 1)) return false;
  const name = ITEM_NAMES[foodId] ?? GOODS[foodId]?.name ?? foodId;
  const tr = foeTraitsOf(t);
  if (tr.야망 <= 80 || tr.인정 >= 30 || hpRatio(t) <= 0.75 || chance(0.7)) {
    finishPeacefulExit(t, `${J(name, '을', '를')} 건네자 ${J(t.name, '이', '가')} 배고픔을 달래며 순순히 물러난다.`);
    return true;
  }
  blog(`${J(name, '을', '를')} 던져 주었지만 ${J(t.name, '은', '는')} 여전히 적의를 거두지 않는다.`);
  endTurn();
  return false;
}

function openNegotiateTarget(t: Fighter) {
  const tr = foeTraitsOf(t);
  const ratioPct = Math.round(hpRatio(t) * 100);
  const sPct = Math.round(surrenderChance(t) * 100);
  const bPct = Math.round(bondAppealChance(t) * 100);
  const cost = bribeSilverCost(t);
  const foods = negotiateFoodsInBag();

  const opts: ChoiceOption[] = [
    {
      label: `항복·후퇴를 설득한다 (성공률 ${sPct}% · 자기보호 ${tr.자기보호})`,
      fn: () => negotiateSurrender(t),
    },
    {
      label: `인정과 의리에 호소한다 (성공률 ${bPct}%${!t.isFoe ? ` · 인연 ${(t.ref as Npc).bond ?? 0}` : ''})`,
      fn: () => negotiateBond(t),
    },
    {
      label: `${cost}닢을 건네고 싸움을 멈춘다 (가진 돈 ${G.money}닢)`,
      disabled: G.money < cost,
      fn: () => negotiateBribeSilver(t),
    },
  ];
  if (foods.length > 0) {
    const fId = foods[0]!;
    const fName = ITEM_NAMES[fId] ?? GOODS[fId]?.name ?? fId;
    opts.push({
      label: `음식(${fName})을 나누며 달랜다 (가진 것 ${countItem(P.inv, fId)}개)`,
      fn: () => negotiateBribeFood(t, fId),
    });
  }
  opts.push({ label: '다른 행동 고르기', fn: () => {} });
  choose(`${t.name} (체력 ${ratioPct}% · 야망 ${tr.야망} · 자기보호 ${tr.자기보호})에게 말을 건다.`, opts);
}

/** 전투 턴 [말 걸기]: 인간 적에게 설득·인연·거래 협상을 건다 */
export function openCombatTalkMenu() {
  if (!CB) return;
  const humanTargets = opponents(CB.pc).filter(isHumanEnemy);
  const twTargets = opponents(CB.pc).filter(isNamedTwistedEnemy);
  const targets = [...humanTargets, ...twTargets];
  if (!targets.length) return blog('말이 통할 만한 인간 상대가 없다.');
  const openOne = (t: Fighter) => (isNamedTwistedEnemy(t) ? openTwistedTalkTarget(t) : openNegotiateTarget(t));
  if (targets.length === 1) return openOne(targets[0]!);
  choose('누구에게 말을 걸까?', [
    ...targets.map((t) => ({
      label: isNamedTwistedEnemy(t)
        ? `${(t.ref as Foe).origin ?? (t.ref as Foe).life?.humanName ?? t.name} (뒤틀린 자 · 체력 ${Math.round(hpRatio(t) * 100)}%)`
        : `${t.name} (체력 ${Math.round(hpRatio(t) * 100)}%)`,
      fn: () => openOne(t),
    })),
    { label: '그만둔다', fn: () => {} },
  ]);
}

function openTwistedTalkTarget(t: Fighter) {
  const r = t.ref as Foe;
  const oldName = r.rescueNpc?.name ?? r.origin ?? r.life?.humanName ?? '옛 이름';
  const foods = negotiateFoodsInBag();
  const opts: ChoiceOption[] = [
    {
      label: `옛 이름 ‘${oldName}’을 조심스레 부른다`,
      fn: () => {
        if (r.rescueNpc) {
          rescueHalfTwisted(r);
          t.fled = true;
          blog(`네가 ‘${oldName}’의 이름을 부르자 폭주하던 빛이 잦아들며 사람 모습으로 돌아온다!`);
          addStress(-3);
          if (!checkEnd()) endTurn();
          return;
        }
        const ok = hpRatio(t) <= 0.65 || (r.needTier ?? 0) >= 1 || chance(0.55);
        if (ok) {
          r.calmUntil = G.mins + 360;
          r.aggr = false;
          r.provoked = false;
          r.needTier = Math.min(3, (r.needTier ?? 0) + 1);
          r.fleeing = !r.origin;
          t.fled = true;
          pushUnitAway(r, 3);
          blog(`네가 ‘${oldName}’을 부르자 ${J(r.name, '이', '가')} 멈칫하더니 떨리는 시선으로 뒤로 물러난다.`);
          addChronicle({
            kind: 'rescue',
            text: `${P.name}이(가) 뒤틀린 ${oldName}의 옛 이름을 불러 싸움을 멈췄다.`,
            who: [],
          });
          addStress(-3);
          if (!checkEnd()) endTurn();
        } else {
          t.status.stun = Math.max(t.status.stun, 1);
          blog(`‘${oldName}’이란 부름에 순간 고개를 저었지만 이내 갑옷을 긁으며 포효한다.`);
          endTurn();
        }
      },
    },
  ];
  if (foods.length > 0) {
    const fId = foods[0]!;
    const fName = ITEM_NAMES[fId] ?? GOODS[fId]?.name ?? fId;
    opts.push({
      label: `${fName} 1개를 던져 진정시킨다 (가진 것 ${countItem(P.inv, fId)}개)`,
      fn: () => {
        if (!removeItem(P.inv, fId, 1)) return;
        r.needTier = Math.min(3, (r.needTier ?? 0) + 1);
        r.calmUntil = G.mins + 360;
        r.aggr = false;
        r.provoked = false;
        t.fled = true;
        pushUnitAway(r, 2);
        blog(`${J(fName, '을', '를')} 내밀자 ${J(oldName, '이었던', '였던')} 것이 허겁지겁 받아먹고 발길을 돌린다.`);
        if (!checkEnd()) endTurn();
      },
    });
  }
  opts.push({ label: '다른 행동 고르기', fn: () => {} });
  choose(`${r.mat ?? ''} 갑옷으로 덮인 ${r.name}(옛 이름: ${oldName})에게 어떻게 말을 걸까?`, opts);
}

// ───────── ④ 먹이 투척 & 위협 추방 (야생동물 공존 루트) ─────────

const WILDLIFE_BAIT_IDS = ['meat', ...CROP_IDS, 'bread', 'egg', 'sardine', 'salmon'];

export function baitInBag(): string[] {
  return WILDLIFE_BAIT_IDS.filter((id) => countItem(P.inv, id) > 0);
}

/** 야생동물에게 고기·작물을 던져 시선을 돌리고 전투에서 안전하게 이탈시킨다 */
export function throwFoodAtWildlife(t: Fighter, foodId: string): boolean {
  if (!CB || !isWildlifeEnemy(t)) return false;
  if (!removeItem(P.inv, foodId, 1)) return false;
  const r = t.ref as Foe;
  const fName = ITEM_NAMES[foodId] ?? foodId;
  wildlifeCalmCleanup(r, 360);
  if (r.kind === 'dog' && foodId === 'meat') r.follow = true;
  pushUnitAway(r, 2);
  t.fled = true;
  blog(`${J(fName, '을', '를')} 던져 시선을 돌렸다! ${J(t.name, '이', '가')} 먹이에 정신이 팔려 싸움을 멈춘다.`);
  if (!checkEnd()) endTurn();
  return true;
}

/** 횃불이나 바람통 팔찌(공기포)로 위협해 야생동물을 쫓아낸다 */
export function scareWildlife(t: Fighter, method: 'torch' | 'bracelet'): boolean {
  if (!CB || !isWildlifeEnemy(t)) return false;
  const r = t.ref as Foe;
  r.scares = (r.scares ?? 0) + 1;
  const large = r.kind === 'bear' || r.kind === 'moose' || r.kind === 'beast';
  const base = large ? (method === 'bracelet' ? 0.65 : 0.5) : method === 'bracelet' ? 0.92 : 0.85;
  const p = Math.min(0.96, base + (r.scares - 1) * 0.25 + (1 - hpRatio(t)) * 0.35);
  if (chance(p)) {
    wildlifeCalmCleanup(r, 360);
    pushUnitAway(r, 3);
    t.fled = true;
    const toolLabel = method === 'bracelet' ? '공기포 폭음' : '타오르는 횃불';
    blog(`${toolLabel}에 겁을 먹은 ${J(t.name, '이', '가')} 수풀 속으로 달아난다!`);
    if (!checkEnd()) endTurn();
    return true;
  }
  t.status.stun = Math.max(t.status.stun, 1);
  blog(`${J(t.name, '이', '가')} 흠칫했지만 아직 물러서지 않았다. (위협 ${r.scares}회)`);
  endTurn();
  return false;
}

export function openFeedWildlifeMenu() {
  if (!CB) return;
  const targets = opponents(CB.pc).filter(isWildlifeEnemy);
  const foods = baitInBag();
  if (!targets.length) return blog('먹이를 던져 달랠 야생동물이 없다.');
  if (!foods.length) return blog('던질 고기나 작물이 소지품에 없다.');
  const pickFood = (t: Fighter) => {
    choose(`${t.name}에게 어떤 먹이를 던질까?`, [
      ...foods.slice(0, 5).map((id) => ({
        label: `${ITEM_NAMES[id] ?? id} 1개 던지기 (가진 것 ${countItem(P.inv, id)}개)`,
        fn: () => throwFoodAtWildlife(t, id),
      })),
      { label: '그만둔다', fn: () => {} },
    ]);
  };
  if (targets.length === 1) pickFood(targets[0]!);
  else {
    choose('어느 짐승에게 먹이를 던질까?', [
      ...targets.map((t) => ({ label: t.name, fn: () => pickFood(t) })),
      { label: '그만둔다', fn: () => {} },
    ]);
  }
}

export function openScareWildlifeMenu() {
  if (!CB) return;
  const targets = opponents(CB.pc).filter(isWildlifeEnemy);
  const hasTorch = countItem(P.inv, 'torch') > 0;
  const hasBracelet = !!(P.bracelet && equipped('bracelet'));
  if (!targets.length) return blog('겁을 주어 쫓아낼 야생동물이 없다.');
  if (!hasTorch && !hasBracelet) return blog('위협에 쓸 횃불이나 바람통 팔찌가 없다.');
  const pickMethod = (t: Fighter) => {
    const opts: ChoiceOption[] = [];
    if (hasTorch) opts.push({ label: `횃불을 휘둘러 위협하기 (보유 ${countItem(P.inv, 'torch')}개)`, fn: () => scareWildlife(t, 'torch') });
    if (hasBracelet) opts.push({ label: '바람통 팔찌 공기포로 위협하기', fn: () => scareWildlife(t, 'bracelet') });
    opts.push({ label: '그만둔다', fn: () => {} });
    choose(`${t.name}에게 어떻게 겁을 줄까?`, opts);
  };
  if (targets.length === 1) pickMethod(targets[0]!);
  else {
    choose('어느 짐승을 쫓아낼까?', [
      ...targets.map((t) => ({ label: t.name, fn: () => pickMethod(t) })),
      { label: '그만둔다', fn: () => {} },
    ]);
  }
}
