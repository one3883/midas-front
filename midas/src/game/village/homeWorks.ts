// 목수에게 맡기는 주인공 집 공사 (작업 신청 homestead-upgrade-request.md 2번).
// 공사마다 값·재료·조건·기간을 HOME_WORKS 표 하나에 모으고, 맡긴 공사는 G.homeOrder 하나에 적는다.
// 목수는 한 번에 공사 하나만 맡는다. 돈과 재료는 맡길 때 한 번에 내고, 돈은 목수 집으로 간다.

import { J } from '../core/korean';
import { G } from '../core/state';
import type { HomeWorkKind, Npc } from '../core/types';
import { BARN_ROOM, BARN_ROOM_R } from '../map/map';
import { ITEM_NAMES, removeItem } from '../player/inventory';
import { P } from '../player/player';
import { LOG_PRICES } from '../rules/gathering';
import { log } from '../ui/log';
import { who } from '../units/people';
import { ensureHouseFields } from './farmEconomy';
import { PLAYER_BARN_COST, PLAYER_BARN_MINS, buildPlayerBarn, homeBarn, playerBarnLot } from './livestock';
import { addLifeMoment } from './playerLife';
import { rumor } from './rumor';

/** 재료 열쇠 'log'는 통나무 아무 종류 (싼 것부터 쓴다). 나머지는 물건 id */
export type WorkMats = Record<string, number>;

export interface HomeWork {
  kind: HomeWorkKind;
  /** 목록과 기록에 쓰는 공사 이름 */
  name: string;
  cost: number;
  mats: WorkMats;
  mins: number;
  /** 먼저 있어야 하는 것이 없으면 그 이유, 맡길 수 있으면 null */
  needs: () => string | null;
  /** 이미 다 끝난 공사 (목록에서 뺀다) */
  done: () => boolean;
  /** 공사가 끝나는 때 집에 반영한다 */
  finish: () => void;
}

export const HOME_WORKS: readonly HomeWork[] = [
  {
    kind: 'barnLeft',
    name: '왼쪽 외양간',
    cost: PLAYER_BARN_COST,
    mats: {},
    mins: PLAYER_BARN_MINS,
    needs: () => (playerBarnLot('L') && BARN_ROOM ? null : '세울 터가 없다'),
    done: () => !!homeBarn(P.home.id, 'L'),
    finish: () => {
      if (!buildPlayerBarn('L')) return;
      log('목수가 집 옆 축사를 다 지었다. 장터 좌판에서 가축을 사 들일 수 있다.');
      rumor('주인공 집 옆에 빨간 축사가 섰대.');
    },
  },
  {
    kind: 'barnRight',
    name: '오른쪽 외양간',
    cost: 150,
    mats: { wood: 40, stone: 30 },
    mins: 10 * 1440,
    needs: () => (!playerBarnLot('R') || !BARN_ROOM_R ? '세울 터가 없다' : homeBarn(P.home.id, 'L') ? null : '왼쪽 외양간이 먼저 있어야 한다'),
    done: () => !!homeBarn(P.home.id, 'R'),
    finish: () => {
      if (buildPlayerBarn('R')) log('목수가 집 오른쪽 외양간을 다 지었다.');
    },
  },
];

export const homeWork = (kind: HomeWorkKind): HomeWork | undefined => HOME_WORKS.find((w) => w.kind === kind);

/** 통나무 id를 싼 것부터 */
const LOG_IDS = Object.keys(LOG_PRICES).sort((a, b) => LOG_PRICES[a] - LOG_PRICES[b] || a.localeCompare(b, 'en'));

/** 가방과 핫바에 든 물건 id 개수 (여러 칸에 나뉘어 있어도 모두 센다) */
function held(id: string): number {
  return P.inv.reduce((s, it) => s + (it.id === id ? it.n : 0), 0);
}
const heldMat = (key: string) => (key === 'log' ? LOG_IDS.reduce((s, id) => s + held(id), 0) : held(key));
const matName = (key: string) => (key === 'log' ? '통나무' : ITEM_NAMES[key] ?? key);

function takeItem(id: string, n: number): number {
  let left = n;
  while (left > 0) {
    const have = P.inv.find((it) => it.id === id && it.n > 0)?.n ?? 0;
    if (!have) break;
    const k = Math.min(have, left);
    removeItem(P.inv, id, k);
    left -= k;
  }
  return n - left;
}
function takeMat(key: string, n: number) {
  if (key !== 'log') return void takeItem(key, n);
  let left = n;
  for (const id of LOG_IDS) if (left > 0) left -= takeItem(id, left);
}

/** 재료 글 (예: " · 나무 40 · 돌 30") */
export function matsText(w: HomeWork): string {
  return Object.entries(w.mats).map(([k, n]) => ` · ${matName(k)} ${n}`).join('');
}

/** 공사 w를 지금 맡길 수 없는 까닭. 맡길 수 있으면 null */
export function workBlocker(w: HomeWork): string | null {
  if (w.done()) return '이미 다 지었다';
  if (G.homeOrder) return '목수가 다른 공사를 하는 중이다';
  const need = w.needs();
  if (need) return need;
  if (G.money < w.cost) return `돈 ${w.cost - G.money}닢이 모자란다`;
  for (const [k, n] of Object.entries(w.mats)) {
    const lack = n - heldMat(k);
    if (lack > 0) return `${matName(k)} ${lack}개가 모자란다`;
  }
  return null;
}

/** 목수 메뉴에 보일 공사: 다 끝난 공사는 뺀다 */
export const openHomeWorks = (): HomeWork[] => HOME_WORKS.filter((w) => !w.done());

/** 목수 carp에게 공사 kind를 맡긴다. 모자란 것이 있으면 아무것도 줄지 않는다 */
export function orderHomeWork(carp: Npc, kind: HomeWorkKind): { ok: boolean; msg: string } {
  const w = homeWork(kind);
  if (!w) return { ok: false, msg: '그런 공사는 없다.' };
  const why = workBlocker(w);
  if (why) return { ok: false, msg: `${w.name}: ${why}` };
  G.money -= w.cost;
  for (const [k, n] of Object.entries(w.mats)) takeMat(k, n);
  ensureHouseFields(carp.home);
  carp.home.money += w.cost;
  carp.home.dailyEarned = (carp.home.dailyEarned ?? 0) + w.cost;
  G.homeOrder = { kind, startedAt: G.mins, finishAt: G.mins + w.mins, carpenterId: carp.id };
  if (kind === 'barnLeft') {
    // 예전 축사 맡기기와 같은 기록·소문 (난수를 쓰는 rumor 순서를 바꾸지 않는다)
    log(`${J(who(carp), '에게', '에게')} ${PLAYER_BARN_COST}닢을 치르고 집 옆 축사 터에 축사를 맡겼다. 열흘이면 다 짓는다.`);
    rumor('주인공 집 옆 빈터에 목수가 축사 기둥을 세우기 시작했대.');
  } else {
    log(`${J(who(carp), '에게', '에게')} ${w.name} 공사를 맡겼다 (${w.cost}닢${matsText(w)}). ${Math.round(w.mins / 1440)}일 뒤 끝난다.`);
  }
  return { ok: true, msg: `${w.name} 공사를 맡겼다.` };
}

/** 맡긴 공사의 남은 날 (올림). 공사가 없으면 0 */
export function homeOrderDaysLeft(): number {
  const o = G.homeOrder;
  return o ? Math.max(1, Math.ceil((o.finishAt - G.mins) / 1440)) : 0;
}

/** 맡긴 공사가 끝날 때가 되면 집에 반영한다 (매 턴, world.ts) */
export function stepHomeOrder() {
  const o = G.homeOrder;
  if (!o || G.mins < o.finishAt) return;
  G.homeOrder = null;
  const done = homeWork(o.kind);
  done?.finish();
  if (done) addLifeMoment({ kind: 'home', text: `${J(done.name, '을', '를')} 다 지었다.` });
}

/** 지금 공사하는 터 (목수가 일하는 자리와 공사 그림, units/schedule.ts·render.ts). 외양간 공사만 터가 있다 */
export function homeOrderLot(): { x: number; y: number; w: number; h: number } | undefined {
  const k = G.homeOrder?.kind;
  return k === 'barnLeft' ? playerBarnLot('L') : k === 'barnRight' ? playerBarnLot('R') : undefined;
}
