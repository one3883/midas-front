// 초상화에 맞춰 새로 뽑은 미카의 대열 전투 그림을 오린다 (프롬프트: art/combat/prompts-mika.md).
// 원본(hero/src/미카…-고른그림.png)은 git에 넣지 않고 결과(hero/hero-m-01-….png)만 넣는다.
//   어느 기술에 쓰는지는 src/game/battle-dd/art.ts가 정한다.
//
//   node scripts/build-mika.mjs [동작…]   동작을 적으면 그 결과만 (예: idle attack)
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const HERE = join(import.meta.dirname, '..');
/** [결과, 원본, 배율(머리 크기를 대기 그림에 맞춘다), 더 줄 값(cutout-art.mjs)] */
// --punch는 머리카락 사이와 옷 틈에 갇힌 흰 배경이다. 역분사 회피는 돌진, 억눌린 발톱은 휩쓸기 그림을 함께 쓴다
const LIST = [
  ['idle', '대기', 0.889, '--punch', '463,255;495,268;501,273;389,284;370,313;537,352'],
  ['awake', '깨어남', 0.98, '--punch', '417,289;486,295;491,300;376,334;372,374'],
  ['attack', '공격', 1, '--punch', '505,207;509,211;412,213;396,236;519,296;163,543'],
  ['hit', '피격', 0.87, '--punch', '567,74;544,87;653,102;670,140;670,160;659,190'],
  ['jetslam', '정권', 0.89, '--fade', '70', '--punch', '587,104;455,127;622,150;621,177;488,178'],
  ['jetdash', '돌진', 0.915, '--fade', '50', '--punch', '965,191;1097,245;755,596'],
  ['jetshot', '휩쓸기', 1, '--punch', '558,121;466,123;563,126;435,180;493,437;215,458'],
];
const only = process.argv.slice(2);
for (const [out, src, scale, ...more] of LIST) {
  if (only.length && !only.includes(out)) continue;
  console.log(out, execFileSync(process.execPath, [join(HERE, 'scripts/cutout-art.mjs'), join(HERE, `art/combat/hero/src/미카${src}-고른그림.png`), join(HERE, `art/combat/hero/hero-m-01-${out}.png`), '--trim', '--scale', String(scale), '--canvas', '900', '--hole', '1', ...more], { encoding: 'utf8' }).trim().split('→').pop());
}
