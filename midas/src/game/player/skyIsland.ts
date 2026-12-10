// 하늘줄기와 하늘섬.
// 잡화점에서 1만 닢에 파는 하늘줄기 씨앗은 한 해(120일) 동안 자라 구름 위 하늘섬까지 닿는다 (data/crops.json skyStalk).
// 다 자란 줄기 곁에서 살피기(말 걸기) 키를 누르면 타고 오르고, 섬 위에서 누르면 내려온다.
// 하늘섬이 어떤 곳인지는 아직 정하지 않았다. 그래서 섬은 비어 있다 (지도: scripts/build-walled-town.mjs 하늘섬).

import type { Player, Pos } from '../core/types';
import { cropAt, isRipe } from '../map/crops';
import { H, I, SKY_LAND, W, onSky } from '../map/map';
import { trySpendStamina } from '../rules/stamina';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { P } from './player';

/** 오르는 데 드는 세계 턴(2분) 수와 기력. 내려오는 길은 반쯤 미끄러져 내려오니 덜 든다 */
export const CLIMB_UP_TURNS = 30;
export const CLIMB_UP_STAMINA = 10;
export const CLIMB_DOWN_TURNS = 15;

export const onSkyIsland = (a: Player = P) => onSky(a.x, a.y);

/** 곁(한 칸 안)에 다 자란 하늘줄기가 있으면 그 칸 번호, 없으면 -1 */
export function ripeStalkNear(a: Player = P): number {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = a.x + dx, y = a.y + dy;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = I(x, y);
      if (cropAt(i)?.sky && isRipe(i)) return i;
    }
  }
  return -1;
}

/**
 * 하늘줄기를 타고 오른다. 못 오르면 이유를 돌려준다.
 * act(n)은 세계를 n턴 돌리는 함수다 (player/actions.ts). 여기서 actions.ts를 부르면 import가 돌아서 받아 쓴다.
 * 오르는 동안 아래 세계가 먼저 흐르고, 다 오른 뒤에 섬으로 옮긴다
 */
export function climbUp(act: (n: number) => void): string | null {
  if (!SKY_LAND) return '하늘섬이 지도에 없다.';
  if (ripeStalkNear() < 0) return '곁에 다 자란 하늘줄기가 없다.';
  const pay = trySpendStamina(P, CLIMB_UP_STAMINA, '줄기 타기');
  if (!pay.ok) return pay.message || '기력이 모자라 줄기를 오를 수 없다.';
  P.skyFrom = [P.x, P.y];
  act(CLIMB_UP_TURNS);
  [P.x, P.y] = SKY_LAND;
  log('잎을 디딤판 삼아 한 시간을 올랐다. 구름을 뚫자 발밑에 풀밭이 펼쳐진다. 섬에는 아무것도 없다. 바람 소리뿐이다.');
  if (pay.message) log(pay.message);
  return null;
}

/** 타고 올라온 자리로 내려간다. 자리를 잃었으면 집 문 앞으로 */
export function climbDown(act: (n: number) => void) {
  const back: Pos | null = P.skyFrom ?? (P.home ? [P.home.door[0], P.home.door[1] + 1] : null);
  if (!back) return;
  act(CLIMB_DOWN_TURNS);
  [P.x, P.y] = back;
  P.skyFrom = null;
  log('줄기를 끌어안고 미끄러지듯 내려왔다. 구름 아래로 마을 지붕들이 다시 보인다.');
}

/** 살피기 키: 섬 위면 내려갈지, 다 자란 줄기 곁이면 오를지 묻는다. 물었으면 true */
export function skyTalk(act: (n: number) => void): boolean {
  if (onSkyIsland()) {
    choose('구름 위 풀밭이다. 아무것도 없다. 하늘줄기 꼭대기가 섬 가장자리에 걸려 있다.', [
      { label: '하늘줄기를 타고 내려간다 (30분)', fn: () => climbDown(act) },
      { label: '섬에 더 머문다', fn: () => {} },
    ]);
    return true;
  }
  if (ripeStalkNear() < 0) return false;
  choose('하늘줄기가 구름 속까지 뻗어 있다. 꼭대기는 보이지 않는다.', [
    {
      label: `하늘줄기를 타고 오른다 (1시간 · 기력 ${CLIMB_UP_STAMINA})`,
      fn: () => {
        const why = climbUp(act);
        if (why) log(why);
      },
    },
    { label: '그만둔다', fn: () => {} },
  ]);
  return true;
}
