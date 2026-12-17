// 대치 전투에서 쓰러진 뒤 의원(또는 5장 자기 집) 깨어남 · 의족 · 빚 (docs/combat.md 8장 "자르기와 쓰러진 뒤").
// - 쓰러진 사람을 일으키는 것은 의원뿐이다(village/downedHelp.ts).
// - 숨어 지내는 5장(P.story === 'ch6')에는 의원이 아니라 자기 집에서 깨어나며 의족은 달지 않는다.
// - 그 외에는 의원 1층에서 깨어나고, 잃은 다리가 있으면 기본 의족(woodLeg)을 달아 주며 그 값만큼 의수 장인에게 빚이 생긴다.
// - 팔은 잃었더라도 의수를 달아 주지 않는다.
// - 잠잘 때와 같은 길(sleepUntilMorning → sleepRun)로 아침 6시까지 세계 턴을 실제로 돌린다.

import { J } from '../core/korean';
import { G } from '../core/state';
import type { Npc, PartName } from '../core/types';
import { dropCarriedCorpse } from '../map/corpses';
import { render } from '../render/render';
import { clinicBed } from '../village/downedHelp';
import { addHouseLog } from '../village/farmEconomy';
import { say } from '../ui/choice';
import { log } from '../ui/log';
import { LEG_PARTS, LIMBS, gainLimb, wornOn, type LimbId } from './limbs';
import { P } from './player';
import { sleepUntilMorning } from './stamina';

/** 쓰러진 뒤 잃은 다리에 달아 주는 기본 의족과 그 값 (상수 하나로 바꾼다) */
export const RESCUE_LEG_LIMB: LimbId = 'woodLeg';
export const RESCUE_LEG_PRICE = LIMBS[RESCUE_LEG_LIMB].price;

/** 의수상점 주인 (의수 장인) */
export const prostheticMaker = (): Npc | undefined => G.npcs.find((n) => n.job === '의수 장인');

/** 지금 빚을 진 상대 NPC */
export const debtCreditor = (): Npc | undefined => {
  if (!P.debt || P.debt.amount <= 0) return undefined;
  return G.npcs.find((n) => n.id === P.debt!.to) ?? prostheticMaker();
};

/** 빚을 더한다 (이미 빚이 있으면 합산한다) */
export function addDebt(to: number, amount: number, reason = '[임시] 의족 값') {
  if (amount <= 0) return;
  if (P.debt && P.debt.amount > 0) {
    P.debt.amount += amount;
    if (to >= 0) P.debt.to = to;
  } else {
    P.debt = { to, amount, reason };
  }
}

/** 빚을 가진 돈만큼 갚는다 */
export function payDebt(keeper: Npc): { paid: number; left: number } {
  if (!P.debt || P.debt.amount <= 0) return { paid: 0, left: 0 };
  const paid = Math.min(G.money, P.debt.amount);
  if (paid <= 0) {
    say(keeper, '[임시] “빈손이군. 닢을 모아 오면 그때 받겠다.”');
    return { paid: 0, left: P.debt.amount };
  }
  G.money -= paid;
  keeper.home.money += paid;
  P.debt.amount -= paid;
  const left = P.debt.amount;
  if (left <= 0) P.debt = undefined;
  addHouseLog(keeper.home, `${keeper.name}: ${P.name}에게 빚 상환 +${paid}닢`);
  if (left <= 0) {
    log(`[임시] ${keeper.name}에게 ${paid}닢을 치러 빚을 다 갚았다.`);
    say(keeper, '[임시] “다 받았네. 이제 우리 사이에 빚은 없다.”');
  } else {
    log(`[임시] ${keeper.name}에게 ${paid}닢을 갚았다. (남은 빚 ${left}닢)`);
    say(keeper, `[임시] “${paid}닢 받았다. 앞으로 ${left}닢 남았군.”`);
  }
  return { paid, left };
}

/** NPC 대화에 붙는 빚 갚기 선택지 */
export function debtOptions(n: Npc): { label: string; fn: () => void }[] {
  if (!P.debt || P.debt.amount <= 0) return [];
  const match = P.debt.to === n.id || (P.debt.to < 0 && n.job === '의수 장인');
  if (!match) return [];
  return [{ label: `[임시] 빚을 갚는다 (남은 ${P.debt.amount}닢)`, fn: () => { payDebt(n); } }];
}

export interface WakeResult {
  place: 'clinic' | 'home';
  fittedLegs: PartName[];
  debtAdded: number;
  interrupted: boolean;
}

/**
 * 대치 전투에서 쓰러졌을 때:
 * - 5장(숨어 지내는 동안, P.story === 'ch6')이면 자기 집 침상에서 깨어난다(의족·빚 없음).
 * - 그 외에는 의원 1층에서 깨어나며, 잃은 다리가 있으면 기본 의족을 달아 주고 의수 장인에게 빚을 남긴다(팔은 달지 않는다).
 * - 잠잘 때와 같은 길(sleepUntilMorning)로 아침 6시까지 세계 턴을 실제로 돌린 뒤 깨어나는 장면을 띄운다.
 * - 도중에 싸움·대화로 멈춘 경우: 죽지 않았으면 의족·빚·기록은 반영하되, 이미 다른 대화/전투가 열려 있으면(G.paused) 깨어남 대화는 생략해 겹침을 막는다.
 */
export function wakeInClinic(foeName: string, rescuerName?: string, onWake?: (res: WakeResult) => void) {
  dropCarriedCorpse(true);
  const hideAtHome = P.story === 'ch6';
  const spot = hideAtHome
    ? (() => {
      const bd = P.home.beds?.[1] ?? P.home.floors[0];
      return { x: bd[0], y: bd[1] };
    })()
    : clinicBed(P);
  P.x = spot.x;
  P.y = spot.y;
  // 밤을 흘리는 동안 쓰러진 상태가 되지 않도록 몸통·머리를 깨어날 만큼 미리 되살린다
  for (const vital of ['몸통', '머리'] as const) {
    if (P.body[vital].hp < 2) P.body[vital].hp = Math.min(P.body[vital].max, 2);
  }
  P.stamina = Math.max(P.stamina, 20);
  P.stress = Math.min(P.stress || 0, 80);

  sleepUntilMorning((ok) => {
    if (G.dead) {
      render();
      onWake?.({ place: hideAtHome ? 'home' : 'clinic', fittedLegs: [], debtAdded: 0, interrupted: true });
      return;
    }
    const fittedLegs: PartName[] = [];
    let debtAdded = 0;
    // 숨어 지내는 5장에는 의족을 달지 않는다. 본편 의원 깨어남에서만 잃은 다리에 의족 장착 + 빚
    if (!hideAtHome) {
      for (const pt of LEG_PARTS) {
        if (P.body[pt].hp <= 0 && !P.body.trans?.[pt] && !wornOn(pt)) {
          const limb = gainLimb(RESCUE_LEG_LIMB);
          limb.on = pt;
          fittedLegs.push(pt);
          debtAdded += RESCUE_LEG_PRICE;
        }
      }
      if (debtAdded > 0) addDebt(prostheticMaker()?.id ?? -1, debtAdded, '[임시] 의족 값');
    }

    const interrupted = !ok;
    const canSpeak = ok && !G.paused;
    if (hideAtHome) {
      if (rescuerName) {
        log(`[임시] ${J(foeName, '와', '과')} 싸우다 쓰러졌으나 ${J(rescuerName, '이', '가')} 집까지 업어다 주었다.`);
        if (canSpeak) say('나레이션', `[임시] 눈을 뜨니 익숙한 내 집 천장이다. ${J(rescuerName, '이', '가')} 업어 온 모양이다. 온몸이 욱신거리지만 숨은 붙어 있다.`);
      } else {
        log(`[임시] ${J(foeName, '와', '과')} 싸우다 쓰러졌으나 누군가 집 문 앞에 뉘어 두고 갔다.`);
        if (canSpeak) say('나레이션', '[임시] 눈을 뜨니 내 집 침상이다. 누가 업어 왔는지는 알 수 없다. 온몸이 욱신거리지만 숨은 붙어 있다.');
      }
    } else {
      const doc = G.npcs.find((n) => n.job === '의원');
      const limbName = LIMBS[RESCUE_LEG_LIMB].name;
      if (fittedLegs.length) {
        log(`[임시] ${J(foeName, '와', '과')} 싸우다 쓰러져 의원에서 깨어났다. ${fittedLegs.join('·')}에 ${J(limbName, '을', '를')} 달고 ${debtAdded}닢의 빚을 졌다.`);
        if (canSpeak) {
          say('나레이션', `[임시] 눈을 뜨니 약초 냄새가 난다. 의원 1층 침상이다. ${fittedLegs.join('·')} 자리에 ${J(limbName, '이', '가')} 묶여 있다.`);
          say(doc ?? '의원', `[임시] “누군가 업고 왔더군. 목숨은 건졌어. 다리는 의수 장인이 ${J(limbName, '을', '를')} 맞춰 달아 주었다. 값 ${debtAdded}닢은 나아지면 직접 가서 갚아라.”`);
        }
      } else {
        log(`[임시] ${J(foeName, '와', '과')} 싸우다 쓰러졌으나 누군가 업어 와 의원에서 깨어났다.`);
        if (canSpeak) {
          say('나레이션', '[임시] 눈을 뜨니 약초 냄새가 난다. 의원 1층 침상이다. 온몸이 욱신거리지만 숨은 붙어 있다.');
          say(doc ?? '의원', '[임시] “누군가 너를 업어다 놓았더군. 숨이 붙어 있어 다행이다. 무리하지 말고 천천히 움직여라.”');
        }
      }
    }
    render();
    onWake?.({ place: hideAtHome ? 'home' : 'clinic', fittedLegs, debtAdded, interrupted });
  });
}
