// 첫걸음 목표 사다리: '작물 4개 기르기'(cropGoal.ts) 다음에 이어지는 서브 목표들.
// 이미 있는 시스템(도끼·곡괭이 → 작업대 → 용광로 → 주괴 → 연장 벼리기)을 한 줄로 이어,
// "다 있는데 뭘 해야 할지 모르는" 상태를 없앤다. 새 규칙은 없고, 다음 할 일을 보여 주고 마치면 조금 보탠다.
//
// 진행은 P.firstSteps(지금 단계 번호, 선택 필드)에만 남는다. 없으면 사다리가 아직 열리지 않은 것이다.
// 단계를 다 마쳤는지는 플레이어 상태를 읽어서 정한다(손에 넣은 물건, 놓은 작업대 등).
// 그래서 순서를 건너뛰어 미리 해 둔 단계는 한 번에 넘어간다.
// 난수를 쓰지 않는다. 기록·보상은 세계 턴(world.ts stepWorld)에서만 바뀐다.

import { G } from '../core/state';
import { P } from '../player/player';
import { countItem } from '../player/inventory';
import { TIER_TOOLS, toolTier } from '../rules/tools';
import { log } from '../ui/log';
import type { JournalGoal } from '../ui/objective';

interface Step {
  id: string;
  title: string;
  next: string;
  detail: string;
  /** 마치면 받는 돈 (닢). 다음 단계 밑천이 되게 작게 준다 */
  reward: number;
  /** 마쳤을 때 기록창에 남는 한 줄 (주인공 속마음) */
  doneLine: string;
  /** 이 단계를 마쳤는가 (플레이어 상태만 읽는다) */
  done: () => boolean;
  /** 장부 제목 뒤에 붙는 진행 표시. 없으면 붙이지 않는다 */
  progress?: () => string;
}

/** 연장을 가방에 들고 있거나 대장장이에게 맡겨 두었는가 */
const ownsTool = (id: 'axe' | 'pickaxe') => countItem(P.inv, id) > 0 || P.toolUpgrade?.tool === id;
const placed = (kind: 'workbench' | 'furnace') => G.placedMachines.some((m) => m.kind === kind);
const anyTierUp = () => TIER_TOOLS.some((t) => toolTier(P, t) >= 1);
const INGOT_GOAL = 5;

export const FIRST_STEPS: readonly Step[] = [
  {
    id: 'tools',
    title: '도끼와 곡괭이 장만하기',
    next: '남는 작물을 장터 상인에게 팔아 돈을 모은다. 목수에게 도끼(15닢), 대장장이에게 곡괭이(20닢)를 산다.',
    detail: '맨손으로는 나무도 돌도 얻지 못한다. 연장이 있어야 밭 밖의 것을 내 것으로 만든다.',
    reward: 10,
    doneLine: '도끼와 곡괭이를 갖췄다. 이제 나무를 베고 돌을 깰 수 있다.',
    done: () => ownsTool('axe') && ownsTool('pickaxe'),
    progress: () => `${(ownsTool('axe') ? 1 : 0) + (ownsTool('pickaxe') ? 1 : 0)}/2`,
  },
  {
    id: 'workbench',
    title: '집 곁에 작업대 놓기',
    next: '목수에게 작업대 제작법(40닢)을 배운다. 나무 20·돌 5를 모아 만들고 집 안이나 집 둘레에 놓는다.',
    detail: '집 앞 나무는 도끼로, 큰 바위는 곡괭이로. 버려진 밭 잔해를 걷어내도 나무와 돌이 나온다.',
    reward: 20,
    doneLine: '작업대를 놓았다. 손으로 만들 수 있는 것이 늘었다.',
    done: () => placed('workbench'),
  },
  {
    id: 'furnace',
    title: '용광로 놓기',
    next: '대장장이에게 용광로 제작법(120닢)을 배운다. 돌 25·석탄 5를 모아 작업대 곁에서 만들고 집 둘레 바깥에 놓는다.',
    detail: '석탄은 남동쪽 고대 단풍 숲의 석탄 광맥에서 곡괭이로 캔다. 성 밖은 위험하다.',
    reward: 30,
    doneLine: '용광로를 놓았다. 광석을 쇠로 바꿀 불이 생겼다.',
    done: () => placed('furnace'),
  },
  {
    id: 'ingots',
    title: `구리 주괴 ${INGOT_GOAL}개 녹이기`,
    next: '남서쪽 가을빛 구릉이나 남문 밖 동쪽 광산의 구리 광맥에서 광석을 캔다. 구리 광석 3·석탄 1을 용광로에 넣으면 두 시간 뒤 주괴 하나가 된다.',
    detail: '주괴 다섯이면 대장장이가 연장 하나를 한 단계 벼려 준다. 남는 주괴는 대장장이가 사 준다.',
    reward: 0,
    doneLine: '구리 주괴 다섯 개를 모았다. 대장장이에게 가져가면 연장을 벼려 줄 것이다.',
    done: () => countItem(P.inv, 'ingotCopper') >= INGOT_GOAL || !!P.toolUpgrade || anyTierUp(),
    progress: () => `${Math.min(INGOT_GOAL, countItem(P.inv, 'ingotCopper'))}/${INGOT_GOAL}`,
  },
  {
    id: 'upgrade',
    title: '연장 한 단계 벼리기',
    next: '대장장이에게 말을 걸어 [연장을 벼린다]에서 구리 주괴 5개와 50닢으로 맡긴다. 다음 날 찾아간다.',
    detail: '구리 괭이는 한 번에 세 칸을 간다. 구리 도끼·곡괭이는 덜 쳐도 된다.',
    reward: 0,
    doneLine: '벼린 연장을 손에 쥐었다. 내 밭과 내 손으로 이만큼 왔다.',
    done: () => anyTierUp(),
  },
];

/** 사다리를 연다 (작물 목표를 마친 순간, cropGoal.ts noteHarvest) */
export function startFirstSteps() {
  if (P.firstSteps === undefined) P.firstSteps = 0;
}

/**
 * 세계 턴마다 (world.ts). 지금 단계를 마쳤으면 보상을 주고 다음으로 넘어간다.
 * 이미 해 둔 단계가 이어지면 한 턴에 여러 단계를 넘는다.
 */
export function stepFirstSteps() {
  if (P.firstSteps === undefined || P.gone || G.dead) return;
  while (P.firstSteps < FIRST_STEPS.length) {
    const s = FIRST_STEPS[P.firstSteps];
    if (!s.done()) return;
    G.money += s.reward;
    log(s.reward > 0 ? `${s.doneLine} (목표 보상 ${s.reward}닢)` : s.doneLine);
    P.firstSteps++;
  }
}

/** 목표 장부 서브 목표 (ui/objective.ts). 열리지 않았거나 다 마쳤으면 없다 */
export function firstStepsEntry(): JournalGoal | null {
  if (P.firstSteps === undefined || P.firstSteps >= FIRST_STEPS.length) return null;
  const s = FIRST_STEPS[P.firstSteps];
  const prog = s.progress?.();
  return {
    id: `firstSteps-${s.id}`,
    title: prog ? `${s.title} (${prog})` : s.title,
    next: s.next,
    detail: `${s.detail}${s.reward > 0 ? ` 마치면 ${s.reward}닢.` : ''} (${P.firstSteps + 1}/${FIRST_STEPS.length}단계)`,
  };
}
