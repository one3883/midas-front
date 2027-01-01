// 무기와 갑옷의 다섯 단계 이름과 그림 (2027-01-01 사용자 결정). 단계는 새 상태가 아니라 벼린 등급(P.weaponTier 0~4) 그대로다.
//   무기  나무 → 구리 → 청동 → 철 → 강철
//   갑옷  가죽 → 구리 흉갑 → 청동 흉갑 → 철 판금 갑옷 → 강철 판금 갑옷. 물건이 아니라 사람마다 붙은 단계다 (village/armorer.ts)
// 나무 무기는 작업대에서 만들거나(rules/recipes.ts) 산다. 다음 단계는 가진 것을 대장간에 맡겨 만든다(rules/experience.ts TEMPER).
// 물건 id는 단계가 올라도 그대로다. 그림 id만 'longsword@1'처럼 단계가 붙는다 (ui/manaUi.ts ICONS).
import type { Player } from '../core/types';
import { ITEM_NAMES } from '../player/inventory';
import { weaponRank } from './experience';
import { GEAR } from './weapons';

const METALS = ['나무', '구리', '청동', '철', '강철'] as const;
/** 누구나 가죽 갑옷에서 시작한다 */
const ARMORS = ['가죽 갑옷', '구리 흉갑', '청동 흉갑', '철 판금 갑옷', '강철 판금 갑옷'] as const;
/** 물건 이름에 이미 재질이 들어 있는 것 */
const BASE: Record<string, string> = { staff: '봉', flail: '도리깨' };

/** 그 단계의 이름. 예: 구리 롱소드 */
export const stageName = (id: string, rank: number) => `${METALS[rank]} ${BASE[id] ?? ITEM_NAMES[id]}`;
export const armorName = (rank: number) => ARMORS[rank];
export const stageIcon = (id: string, rank: number) => `${id}@${rank}`;
export const armorIcon = (rank: number) => stageIcon('plateArmor', rank);
/** 지금 가진 그 물건의 이름과 그림. 파는 장비가 아니면 그대로 */
export const gearItemName = (p: Player, id: string) => (GEAR[id] ? stageName(id, weaponRank(p, id)) : ITEM_NAMES[id] ?? id);
export const gearIcon = (p: Player, id: string) => (GEAR[id] ? stageIcon(id, weaponRank(p, id)) : id);
