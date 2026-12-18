// 인연 하트 다섯 칸 (인연 창 카드와 대화창 이름 옆에 쓴다)

import { ctx } from '../render/screen';

const HEART_ON = '#e0475b';
const HEART_HALF = '#9c3a48';
const HEART_OFF = '#4a3428';
const HEART_FOE = '#6e6a66';
// 7×6 픽셀 하트
const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];

function heart(x: number, y: number, color: string) {
  ctx.fillStyle = color;
  HEART.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] === '#') ctx.fillRect(x + i, y + j, 1, 1);
  });
}

/** 인연(-50~100)을 하트 다섯 칸으로 그린다. 20마다 한 칸, 10 넘게 남으면 반 칸. 원수(0 아래)는 잿빛 칸. 그린 폭을 돌려준다 */
export function drawHearts(x: number, y: number, bond = 0): number {
  for (let k = 0; k < 5; k++) {
    const rest = bond - k * 20;
    const color = bond < 0 ? HEART_FOE : rest >= 20 ? HEART_ON : rest >= 10 ? HEART_HALF : HEART_OFF;
    heart(x + k * 8, y, color);
  }
  return 5 * 8 - 1;
}
