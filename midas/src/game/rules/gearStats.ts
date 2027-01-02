// 무기와 갑옷이 싸움에서 내는 수치를 화면에 적는 글 (2027-01-02 사용자 요청: "4등급" 같은 숫자 대신 수치를 보인다).
// 새 숫자는 없다. 대열 전투가 쓰는 표(battle-dd/growth.ts)를 그대로 읽는다. rank는 코드의 0~4다.
// 직업마다 타고난 수치가 달라서 그 장비를 쓰는 싸움 직업(job)을 함께 받는다.
import { GROWTH } from '../battle-dd/growth';

const at = (job: string, part: 'weapon' | 'armor', path: string, rank: number) =>
  GROWTH.find((g) => g.who === job && g.part === part)!.steps.find((s) => s.path.join('.') === path)!.values[rank];

/** 예: 피해 9-17 · 치명타 8% · 속도 6 */
export const weaponStats = (job: string, rank: number) =>
  `피해 ${at(job, 'weapon', 'dmg.0', rank)}-${at(job, 'weapon', 'dmg.1', rank)} · 치명타 ${at(job, 'weapon', 'crit', rank)}% · 속도 ${at(job, 'weapon', 'spd', rank)}`;
/** 예: 최대 체력 47 · 회피 15 */
export const armorStats = (job: string, rank: number) => `최대 체력 ${at(job, 'armor', 'hp', rank)} · 회피 ${at(job, 'armor', 'dodge', rank)}`;
