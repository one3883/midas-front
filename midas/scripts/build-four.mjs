// 라그나·올리버·샤를로트의 대열 전투 그림을 오린다. 원본(…-고른그림.png)은 git에 넣지 않고 결과만 넣는다.
//   결과: art/combat/cast/<id>.png(대기), cast-attack/(공격), cast-hit/(피격), cast-skill/<id>-<동작>.png
//   어느 기술에 쓰는지는 src/game/battle-dd/art.ts가 정한다.
//
//   node scripts/build-four.mjs [이름…]   이름을 적으면 그 결과만 (예: ragna oliver-guard)
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const HERE = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const A = 'art/combat/attack/', I = 'art/combat/idle/', S = 'art/combat/hero/src/샤를로트';
/** [결과, 원본, 배율(사람 키를 대기 그림에 맞춘다), 더 줄 값(cutout-art.mjs)] */
const LIST = [
  ['cast/ragna', `${I}sdf_Full_body_standing_illustration_head_to_boots_three_quart_cc84c3ba-ce86-4f6d-8e56-86de90e7b682_3.png`, 0.69, '--flip', '--hole', '0.0001'],
  ['cast-attack/ragna', `${A}Gemini_Generated_Image_5b3bf61dc7d65e94.png`, 0.47, '--flip', '--lit', '34', '--glow', '1000,300 1900,300 1900,800 1300,1050 750,1050', '--punch', '1568,270'],
  ['cast-skill/ragna-far', `${A}Gemini_Generated_Image_1fda0c7f0f8abe95.png`, 0.5, '--flip', '--lit', '14', '--keep', '2525,1400 2572,1355 2601,1410 2601,1450 2530,1445', '--hole', '0.0003', '--glow', '1150,400 1750,400 1750,900 1150,900'],
  ['cast-skill/ragna-counter', `${A}라그나받아치기-고른그림.png`, 1, '--flip', '--lit', '14', '--hole', '0.0003'],
  ['cast-hit/ragna', `${A}라그나피격-고른그림.png`, 0.98, '--flip', '--hole', '0.0001'],
  ['cast/oliver', `${I}올리버-고른그림.png`, 0.69, '--hole', '1', '--punch', '353,472'],
  ['cast-attack/oliver', `${A}올리버공격-고른그림.png`, 0.8, '--hole', '0.0001'],
  ['cast-skill/oliver-guard', `${A}올리버막기-고른그림.png`, 0.77, '--lit', '14', '--hole', '0.0003', '--glow', '0,180 400,180 400,480 340,760 0,760', '--fade', '110'],
  ['cast-hit/oliver', `${A}올리버피격-고른그림.png`, 0.8, '--hole', '0.0001', '--punch', '200,74'],
  ['cast-skill/charlotte-needle', `${S}바늘-고른그림.png`, 1, '--hole', '0.0001', '--keep', '690,165 1285,163 1343,179 1285,198 690,212'],
  ['cast-skill/charlotte-hook', `${S}갈고리-고른그림.png`, 0.85, '--hole', '0.0001', '--keep', '340,0 392,0 505,28 502,41|568,49 900,138 960,150 995,142 1028,150 1100,152 1145,180 1170,230 1175,280 1160,325 1125,355 1070,368 1015,348 965,310 990,320 1050,320 1095,305 1110,270 1095,225 1065,198 1000,195 955,168 900,152 750,115 568,59'],
  ['cast-skill/charlotte-lance', `${S}창-고른그림.png`, 1, '--lit', '14', '--hole', '1'],
  ['cast-skill/charlotte-nails', `${S}못-고른그림.png`, 0.9, '--hole', '0.0001', '--keep', '765,407 815,382 857,403 847,430 873,607 887,700 877,797 847,740 810,590 780,433|870,405 927,380 967,403 953,427 980,640 980,700 965,798 927,717 882,437|973,402 1030,375 1077,403 1060,427 1073,673 1057,788 1020,707 988,430|1097,393 1158,368 1203,400 1183,427 1165,707 1133,792 1102,713 1108,423|1227,400 1293,378 1335,410 1330,440 1310,443 1260,717 1212,803 1198,707 1237,427', '--erase', '873,805 1200,805 1227,807 1247,785 1344,785 1344,840 1033,860 907,833|0,775 45,790 60,835 230,838 300,848 370,845 450,838 640,842 690,852 690,868 600,880 0,896'],
];
const only = process.argv.slice(2);
for (const [out, src, scale, ...more] of LIST) {
  if (only.length && !only.includes(out.split('/')[1])) continue;
  console.log(execFileSync(process.execPath, [join(HERE, 'scripts/cutout-art.mjs'), join(HERE, src), join(HERE, `art/combat/${out}.png`), '--trim', '--scale', String(scale), '--canvas', '900', ...more], { encoding: 'utf8' }).trim().split('→').pop());
}
