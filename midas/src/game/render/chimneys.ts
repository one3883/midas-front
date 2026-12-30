// 굴뚝 연기: 대장간과 빵집은 문을 연 동안 옅은 흰 연기가, 보온석 창고는 지하 소각로가 타는 동안 짙은 연기가 오른다.
// 읽기만 한다: 가게가 열렸는지는 rules/shops.ts와 village/shopClosure.ts가 정하고, 모양은 화면 시각으로만 정한다 (세계 난수를 쓰지 않는다).
import type { Building } from '../core/types';
import { G } from '../core/state';
import { hourOf } from '../core/time';
import { B, depot } from '../map/map';
import { isOpenAt, shopOf } from '../rules/shops';
import { shopShut } from '../village/shopClosure';
import { BIGS, housePlan, MANA_HOUSES } from './manaTown';

export interface Chimney { name: string; /** 굴뚝 구멍 (칸) */ x: number; y: number; dark?: boolean }

/** 통째로 한 장인 건물의 문으로 자리를 찾아, 그림 왼쪽 위에서 (dx, dy)칸 떨어진 굴뚝 구멍을 잡는다 */
const onBig = (b: Building, dx: number, dy: number, dark?: boolean): Chimney => {
  const big = BIGS.find((k) => k.door && k.door[0] === b.door[0] && k.door[1] === b.door[1])!;
  return { name: b.name, x: big.at[0][0] + dx, y: big.at[0][1] + dy, dark };
};
const named = (name: string) => B.find((b) => b.name === name)!;

/** 연기가 오르는 굴뚝. dx·dy는 그림(place/big-*.png, house4.png)의 굴뚝 꼭대기에서 쟀다 */
export const CHIMNEYS: readonly Chimney[] = (() => {
  const smithy = MANA_HOUSES.find((h) => h.name === '대장간')!;
  return [
    onBig(depot, 5, 1, true),
    onBig(named('빵집'), 6.4, 0.8),
    { name: '대장간', x: smithy.x + 8, y: smithy.y + 1 - housePlan(smithy).rows + 1.1 },
  ];
})();

/** 지금 연기가 나는가. 창고는 소각로가 탈 때, 가게는 일손이 있어 문을 연 동안 */
export function smoking(c: Chimney): boolean {
  if (c.dark) return (G.crematorUntil ?? -1) > G.mins;
  const b = named(c.name), shop = shopOf(b);
  return !!shop && isOpenAt(shop, hourOf()) && !shopShut(b);
}

/** 연기 덩이 하나: 굴뚝 구멍에서 (dx, dy)눈금 떨어진 자리, 너비 w눈금, 진하기 a. 한 눈금은 render.ts가 정한다 */
export interface Puff { dx: number; dy: number; w: number; a: number }
export function puffs(c: Chimney, now: number, windy: boolean): Puff[] {
  const count = c.dark ? 6 : 5, lean = windy ? 3 : 1;
  return Array.from({ length: count }, (_, k) => {
    const p = (now / (c.dark ? 3000 : 4200) + k / count) % 1; // 올라가며 퍼지고 옅어진다
    return {
      dx: Math.round(Math.sin(now / 900 + k * 2) * 2 + p * 6 * lean),
      dy: -Math.round(p * 28),
      w: Math.round(c.dark ? 4 + 7 * p : 3 + 6 * p),
      a: (c.dark ? 0.85 : 0.55) * (1 - p) * (c.dark ? 1 : Math.min(1, p * 8)),
    };
  });
}
