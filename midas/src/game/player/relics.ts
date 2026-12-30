// 유물 칸: 가진 유물을 조이스틱 옆 아이템 줄(1~10번 칸 어디든)에 끼워 두고 꺼내 쓴다.
//
//   - 유물을 사거나 주우면 빈 칸에 저절로 끼운다 (equipRelic)
//   - 메뉴 → 유물 칸에서 끼우고 뺀다 (relicMenu)
//   - 칸을 고르고 E(또는 버튼)를 누르면 쓴다 (fireHeldRelic)
//   - 전투에서도 칸에 끼운 유물만 공격으로 나온다 (combat/attacks.ts)
//
// 유물을 얼마나 가졌는지는 예전 자리(G.pdew, P.bracelet, P.wand, P.doll)에 그대로 둔다.
// 여기서는 "어느 칸에 끼웠나"(아이템 줄의 끼운 표시, player/inventory.ts relicMark)만 다룬다. 새 유물을 넣으려면 RELICS에 한 줄, ui/itemIcons.ts에 아이콘 한 줄(Minifantasy 그림이 없으면 ui/pixelIcons.ts에 손그림)을 더한다.

import { HOTBAR_SLOTS, ITEM_NAMES, firstFreeHotbar, padHotbar, putRelicInSlot, relicMark, relicOfSlot, slotEmpty, BAG_FULL_MSG } from './inventory';
import { J } from '../core/korean';
import { G } from '../core/state';
import { attacksOf } from '../combat/attacks';
import { CB, isPlayerTurn } from '../combat/combat';
import { cheb } from '../map/path';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { smallGame } from '../units/unnoticed';
import { type Unit, attitudeOf, isFoeUnit } from '../units/awareness';
import { who } from '../units/people';
import { playerAttack, throwDew } from './actions';
import { P, pMonster } from './player';
import { asleepLine, playerDur } from './relicUse';
import type { Trinket } from '../battle-dd/gear';
import { GAME_RELICS, gameRelic } from '../rules/gameRelics';
import { canSwingLadder, spared } from '../combat/firstLadder';
import { fieldRelic } from './fieldRelics';


interface Relic {
  name: string;
  grade: '일반' | '희귀' | '영웅' | '전설';
  useLabel: string; // 쓰기 버튼 글자 (지니기만 하는 유물은 빈 글자)
  count: () => number; // 가진 수 (병 수, 남은 번개 수)
}

export const RELICS: Record<string, Relic> = {
  dew: { name: '사흘 이슬', grade: '희귀', useLabel: '이슬 뿌리기', count: () => G.pdew },
  soap: { name: '힘 씻는 비누', grade: '일반', useLabel: '비누 씻기', count: () => P.soap ?? 0 },
  rubberBand: { name: '늘어나는 고무줄', grade: '희귀', useLabel: '고무줄 포박', count: () => P.rubberBand ?? 0 },
  bracelet: { name: '바람통 팔찌', grade: '일반', useLabel: '공기포', count: () => (P.bracelet ? 1 : 0) },
  wand: { name: '번개 지팡이', grade: '희귀', useLabel: '번개', count: () => P.wand ?? 0 },
  doll: { name: '대역 인형', grade: '희귀', useLabel: '', count: () => P.doll },
  excalibur: { name: '엑스칼리버', grade: '전설', useLabel: '성검 일격', count: () => P.excalibur ?? 0 },
  skyCloak: { name: '하늘을 나는 옷', grade: '전설', useLabel: '바람 도약', count: () => P.skyCloak ?? 0 },
  firstLadder: { name: '첫 번째 사다리', grade: '전설', useLabel: '휘두르기', count: () => P.firstLadder ?? 0 },
  skeletonKey: { name: '만능 열쇠', grade: '희귀', useLabel: '', count: () => P.skeletonKey ?? 0 },
};
// 싸움 밖에서 하루 한 번 쓰는 유물 (rules/gameRelics.ts daily). 가졌는지는 P.relicBag이 안다
for (const r of GAME_RELICS) if (r.daily) RELICS[r.id] = { name: r.name, grade: r.grade as Relic['grade'], useLabel: '쓰기', count: () => Number(!!P.relicBag?.includes(r.id)) };

/** 가진 유물들 */
export const ownedRelics = () => Object.keys(RELICS).filter((id) => RELICS[id].count() > 0);

/** 이 유물을 아이템 줄에 끼워 두었나 */
export const equipped = (id: string) => P.inv.some((s, i) => i < HOTBAR_SLOTS && s.id === relicMark(id).id);

/** 지금 손에 든 유물 (물건을 들었거나 빈 칸이면 null) */
export const heldRelic = (): string | null => (P.hand >= 0 && P.hand < HOTBAR_SLOTS ? relicOfSlot(P.inv[P.hand]) : null);

/** 아이템 줄의 빈 칸에 말없이 끼운다 (이미 끼웠거나 빈 칸이 없으면 그대로). 끼운 칸 번호, 못 끼웠으면 -1 */
export function placeRelicQuietly(id: string): number {
  if (equipped(id)) return P.inv.findIndex((s) => s.id === relicMark(id).id);
  const i = firstFreeHotbar(P.inv);
  if (i >= 0) P.inv[i] = relicMark(id);
  return i;
}

/** 아이템 줄의 빈 칸에 끼운다 (이미 끼웠거나 칸이 다 찼으면 그대로) */
export function equipRelic(id: string) {
  if (equipped(id)) return;
  const i = placeRelicQuietly(id);
  if (i < 0) return log(`유물 칸이 다 찼다. ${J(RELICS[id].name, '은', '는')} 가방에 넣어 둔다. (메뉴 → 유물 칸)`);
  log(`${J(RELICS[id].name, '을', '를')} ${i + 1}번 칸에 끼웠다.`);
}

function unequip(id: string) {
  const i = P.inv.findIndex((s, k) => k < HOTBAR_SLOTS && s.id === relicMark(id).id);
  if (i >= 0) P.inv[i] = { id: '', n: 0 };
}

/** 아이템 줄 k번 칸에 든 것의 이름 (빈 칸은 '빈 칸') */
function slotName(k: number): string {
  const s = padHotbar(P.inv)[k];
  const relic = relicOfSlot(s);
  if (relic) return RELICS[relic]?.name ?? relic;
  return slotEmpty(s) ? '빈 칸' : ITEM_NAMES[s!.id] ?? s!.id;
}

/** 메뉴 → 유물 칸: 가진 유물을 끼우거나 뺀다 */
export function relicMenu() {
  const own = ownedRelics();
  if (!own.length) return log('가진 유물이 없다. 유물은 무역주 상단이 올 때 장터에서 살 수 있다.');
  const opts = own.map((id) => {
    const r = RELICS[id];
    const on = equipped(id);
    const crafted = G.craftedRelics[id];
    return {
      label: `${on ? '빼기' : '끼우기'}: ${crafted?.name ?? r.name} (${r.grade}${crafted ? ` · ${crafted.maker} 작` : ''}${r.count() > 1 ? `, ${r.count()}` : ''})`,
      fn: () => {
        if (on) return unequip(id);
        if (firstFreeHotbar(P.inv) >= 0) return equipRelic(id);
        // 칸이 다 찼으면 무엇과 바꿀지 고른다 (물건이 있던 칸이면 그 물건은 가방으로 간다)
        choose('어느 칸과 바꿀까?', [
          ...Array.from({ length: HOTBAR_SLOTS }, (_, k) => ({
            label: `${k + 1}번: ${slotName(k)}`,
            fn: () => {
              if (!putRelicInSlot(P.inv, id, k)) log(BAG_FULL_MSG);
            },
          })),
          { label: '그만둔다', fn: () => {} },
        ]);
      },
    };
  });
  choose('유물 칸 (아이템 줄)', [...opts, { label: '닫기', fn: () => {} }]);
}

/** 아이템 줄에 끼운 전설이 싸울 때 함께 올려 주는 능력치. 새 수치 대신 전설 장신구 하나의 효과를 그대로 빌린다 (2026-12-29 사용자 결정) */
const LENT: Record<string, string> = { excalibur: 'ancestors_pen', skyCloak: 'ancestors_coat', firstLadder: 'ancestors_signet_ring' };
export const lentLines = (id: string): string[] => (LENT[id] ? gameRelic(LENT[id])!.lines.filter((l) => !l.idle).map((l) => l.text) : []);
export const legendGear = (): Trinket[] => Object.keys(LENT).filter((id) => RELICS[id].count() > 0 && equipped(id))
  .map((id) => ({ ...gameRelic(LENT[id])!.gear!, id, name: G.craftedRelics[id]?.name ?? RELICS[id].name }));

/** 손에 든 유물을 쓴다 (E 키, 아이템 줄 옆 버튼) */
export function fireHeldRelic() {
  const id = heldRelic();
  if (!id || CB || G.dead || G.paused || G.monthRun || P.gone) return;
  const r = RELICS[id];
  if (r.count() <= 0) return log(`${J(r.name, '이', '가')} 다 떨어졌다.`);
  if (playerDur(id) === 0) return log(asleepLine(id));
  if (gameRelic(id)?.daily) return fieldRelic(id);
  if (id === 'dew') return throwDew();
  if (id === 'soap') { playSfx('relic_use'); return aim('비누 씻기', 2, '힘 씻는 비누에서 하얀 거품 기운이 피어오른다.'); }
  if (id === 'rubberBand') { playSfx('relic_use'); return aim('고무줄 포박', 3, '늘어나는 고무줄을 손가락에 팽팽히 걸어 겨눈다.'); }
  if (id === 'doll') return log('대역 인형은 치명상을 하루에 한 번 대신 받는다.');
  if (id === 'skeletonKey') return log('만능 열쇠는 지니고만 있으면 된다. 잠긴 남의 집 금고 곁에서 소모 없이 열 수 있다.');
  if (id === 'bracelet') { playSfx('relic_use'); return aim('공기포', 3, '팔찌를 찬 주먹을 겨눈다.'); }
  if (id === 'wand') { playSfx('relic_use'); return aim('번개 지팡이', 3, '지팡이 끝을 겨눈다.'); }
  if (id === 'excalibur') { playSfx('relic_use'); return aim('엑스칼리버 일격', 1, `${G.craftedRelics.excalibur?.name ?? '엑스칼리버'}을(를) 높이 치켜든다.`); }
  if (id === 'skyCloak') { playSfx('relic_use'); return aim('바람 도약', 3, `${G.craftedRelics.skyCloak?.name ?? '하늘을 나는 옷'}이 바람을 머금고 떠오른다.`); }
  if (id === 'firstLadder') {
    if (!canSwingLadder()) return log('남은 기력으로는 이 칼을 들지 못한다.');
    playSfx('relic_use');
    return aim(RELICS.firstLadder.name, 1, '붉은 금과 어금니를 박은 칼을 든다.', spared);
  }
}

/**
 * 사거리 공격 유물을 겨눈다: 사거리 안의 상대(고른 사람 → 가장 가까운 적)와 싸움을 건다.
 * 내 차례가 먼저 오면 그 유물 공격을 골라 둔 채로 시작한다 (대상을 누르면 바로 쏜다).
 */
function aim(atkName: string, range: number, line: string, barred?: (u: Unit) => boolean) {
  const inRange = (u: Unit) => cheb(u, P) <= range && !smallGame(u);
  const sel = G.sel && inRange(G.sel) ? G.sel : null;
  const target = sel ?? G.foes.filter((f) => inRange(f) && !f.follow && !(f.nameless && pMonster())).sort((a, b) => cheb(a, P) - cheb(b, P))[0];
  if (target && barred?.(target)) return log(`${isFoeUnit(target) ? target.name : who(target)}에게는 이 칼을 들 수 없다.`);
  if (!target) return log(`${range}칸 안에 겨눌 상대가 없다. 마을 사람을 겨누려면 먼저 지도에서 그 사람을 누른다.`);
  const fire = () => {
    log(line);
    playerAttack(target);
    if (CB && isPlayerTurn()) CB.pending = attacksOf(CB.pc).find((a) => a.n.startsWith(atkName)) ?? null;
  };
  if (!isFoeUnit(target) && attitudeOf(target) !== '적대') {
    choose(`${who(target)}에게 정말 겨눌까. 마을 사람을 치면 경비가 끼어들고, 그 식구들이 너를 기억한다.`, [
      { label: '겨눈다', fn: fire },
      { label: '그만둔다', fn: () => {} },
    ], P);
    return;
  }
  fire();
}
