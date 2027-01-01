// 시험용: 주인공의 모든 싸움 직업을 같은 경험·기술 등급으로 맞춘다 (rules/experience.ts jobGrowth)
import { P } from '../src/game/player/player';
import { JOB_ARM } from '../src/game/rules/relicArms';

export function setGrowth(level: number, skill = 0, have = 0) {
  P.jobGrowth = Object.fromEntries(Object.keys(JOB_ARM).map((job) => [job, { level, have, skill }]));
}
