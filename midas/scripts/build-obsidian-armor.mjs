// 흑요석 활 기사의 새 갑옷 그림에 처음 그림의 활과 화살을 그대로 되살린다 (2027-01-01 사용자 결정: 갑옷만 바꾸고 활은 바꾸지 않는다).
//   node scripts/build-obsidian-armor.mjs  →  art/bosses/obsidian-knight-armor-design.png
// 두 그림은 점 단위로 겹친다. 활 자리는 처음 그림, 활을 쥔 팔과 몸은 새 그림이다. 다음에 build-obsidian-knight.mjs를 돌린다.
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const DIR = 'art/bosses/', read = (f) => PNG.sync.read(readFileSync(DIR + f));
const bow = read('obsidian-knight-bow-design.png');
const out = read('obsidian-knight-armor-sdf_A_centaur_facing_left_full_body_pure_white_background._Sa_8ae84a9a-f26d-4237-bbc2-55fda4cc451a_3.png');

/** 활이 든 자리와, 그 안에서 새 그림으로 두는 팔 */
const BOW = [[0, 0], [260, 0], [260, 190], [300, 320], [336, 340], [336, 362], [312, 364], [312, 392], [350, 400], [398, 428], [398, 462], [392, 480], [386, 494], [376, 508], [366, 540], [345, 600], [370, 660], [405, 700], [424, 700], [443, 764], [470, 788], [500, 806], [522, 860], [522, 892], [514, 890], [486, 838], [468, 822], [452, 812], [440, 806], [380, 800], [300, 760], [0, 760]];
const ARM = [[322, 388], [338, 366], [350, 330], [420, 290], [470, 330], [420, 400], [380, 428], [318, 446], [306, 466], [302, 486], [270, 488], [256, 464], [258, 438], [272, 428], [300, 420]];
/** 팔과 몸 앞을 지나는 화살대 셋 (시작, 끝, 반너비) */
const SHAFTS = [[[200, 462], [366, 377], 4], [[200, 497], [528, 331], 5], [[200, 541], [528, 342], 5]];

const inside = (poly, x, y) => { let r = false; for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) { const [xa, ya] = poly[a], [xb, yb] = poly[b]; if (ya > y !== yb > y && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) r = !r; } return r; };
const onShaft = (x, y) => SHAFTS.some(([[x0, y0], [x1, y1], half]) => {
  const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy), t = ((x - x0) * dx + (y - y0) * dy) / n;
  return t >= 0 && t <= n && Math.abs((x - x0) * dy - (y - y0) * dx) / n <= half;
});
for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
  if (!onShaft(x, y) && !(inside(BOW, x, y) && !inside(ARM, x, y))) continue;
  const i = (y * out.width + x) * 4;
  bow.data.copy(out.data, i, i, i + 4);
}
writeFileSync(`${DIR}obsidian-knight-armor-design.png`, PNG.sync.write(out));
