// 미카의 대열 전투 그림을 고른 초상화에 맞춰 새로 뽑는 프롬프트 → art/combat/prompts-mika.md (적는 법: art/midjourney-guide.md)
//
// 대기(1번)와 깨어난 팔(2번)은 골랐다(2026-12-29, art/combat/hero/src/미카대기-고른그림.png·미카깨어남-고른그림.png).
// 주소가 없는 그림이라 나머지 상자는 첨부 칸에 직접 넣고 뽑는다. 그림은 한 장만 넣는다(둘이면 자세를 베낀다).
//
//   node scripts/gen-mika-prompts.mjs
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FACE = `https://raw.githubusercontent.com/one3883/midas-front/main/midas/art/portraits/src/new/${encodeURIComponent('미카-sdf_Edit_the_first_image._Keep_its_front-facing_pose_clean_fa_e267a821-7665-43db-992f-3f98e8965d46_0.png')}`;
/** 고른 두 그림에서 입고 있는 옷 */
const PICKED = 'the same person as in the image with the same face, messy black hair, black cloak wrapped over the shoulders, long black buttoned coat with torn short sleeves, navy high-collared shirt, dark trousers, tall dark boots, body proportions and drawing style, in a completely new pose';

const WHO = 'young man, looks about 20, thick messy black hair with wavy uneven bangs falling between and over his eyes, heavy-lidded tired black eyes with faint shadows underneath, straight black eyebrows, pale skin, slim face';
const WEAR = 'a black hooded cloak with the hood down, thrown back over his right shoulder, a dark navy high-collared buttoned coat, the right sleeve torn off at the shoulder, a plain dark leather belt, loose charcoal trousers, worn dark leather boots';
const ASLEEP = 'his right arm from the shoulder down is covered in cracked dark slate-black clay plates over red muscle fibers and tan cords, the same size and shape as a normal arm, his left arm is a normal human arm';
const ARM = 'his right arm from the shoulder down is an oversized monstrous limb of cracked dark slate-black clay plates over red muscle fibers and tan cords, with small vents along the forearm and a hand of exactly four thick black claws, three fingers and one thumb, his left arm is a normal human arm';
const JET = (from) => `a violent jet of sky-blue clay spray and white steam bursting ${from}`;
const NO = 'pixel art, teal background, ground shadow, motion blur, text, chibi, childish face, extra arms, second person, enemy, blood, scenery, facing left, cropped feet, cropped jet, second monstrous arm, robot arm, metal arm, hood over the head, bag, staff, stick, pole, weapon';

function box({ act, awake = false, ref = '', no = '', ar = '1:1', light = false, sword = false, arm: armText }) {
  const arm = armText ?? (awake ? `Only his right arm is monstrous: ${ARM}` : `Only his right arm is strange: ${ASLEEP}`);
  const tail = `heavy black ink outlines, hand-drawn hatching, large black shadows, gritty dark fantasy anime art style, one flat uniform ${light ? 'medium grey' : 'pure white'} background --no ${ref ? 'same pose as the image, relaxed standing, back view, ' : ''}${sword ? NO.replace(', weapon', '') : NO}${no ? `, ${no}` : ''} --ar ${ar} --raw --sref https://s.mj.run/_szD6LsqEug`;
  if (ref) return `${PICKED}, side view facing right: ${act}. ${arm}. Seven heads tall, drawn small in the middle of the frame, the whole figure, both boots and the whole effect inside the frame with wide empty space on every side, ${tail} --v 8.2`;
  const from = 'take only the face, hair, black cloak and navy collar from the image, do not copy its pose, framing, pixel texture or background, redraw the whole person in ink from head to boots';
  return `full body illustration from head to boots, three-quarter side view facing right, ${from}. ${WHO}. He wears ${WEAR}. ${arm}. He is ${act}. Adult body proportions, seven heads tall, lean build, the whole figure and both boots inside the frame with empty space on every side, ${tail} --edit ${FACE} --v 8.2`;
}

const HIT_NO = 'glow, wounds, front view, bust shot';
const LIST = [
  ['기준 두 장 (고름)'],
  ['대기', '대기-', 'standing still and tired but alert, weight on the back leg, empty-handed, right clay arm slightly bent in front of him with the fingers half curled, left arm hanging loose, looking to the right, closed mouth', { ar: '11:16', no: 'glow, bust shot, front view' }],
  ['오른팔이 깨어난 대기', '깨어남-', 'standing with knees slightly bent, the huge clay arm hanging heavy at his side with its claws half open near his knee, a thin sky-blue light showing in the cracks at the elbow, small clay chips floating around it, shoulders pulled down by the weight, head lowered, eyes open and looking to the right, holding no weapon', { awake: true, ar: '11:16', light: true, no: 'sword, fire, flames, lightning, bust shot, front view' }],
  ['오른팔이 잠들었을 때'],
  // 왼손·오른손으로 적으면 네 장 모두 점토 손에 칼을 쥐었다(2026-12-29). 두 팔이 화면 어느 쪽에 있는지로 적는다
  ['기본 공격', '공격-', 'a one-handed sword strike with his chest turned toward the viewer and his face turned to the right. On the right side of the frame: his bare skin-colored human arm reaches far out to the right, and its human fingers hold the handle of one plain straight iron longsword, the blade pointing right and slightly down at the end of a heavy chop. On the left side of the frame: his cracked black clay arm is swung back behind him to the left for balance, its clay hand open and completely empty, far away from the sword. He lunges to the right with his front knee bent, cloak flying back to the left, cold focused eyes, the whole sword from pommel to tip inside the frame', { idle: true, sword: true, arm: 'He has one human arm and one clay arm, as in the image: the clay arm is cracked dark slate-black clay plates over red muscle fibers and tan cords, the same size as a normal arm', no: 'clay hand holding the sword, clay hand near the sword, two-handed grip, two clay arms, second sword, broken sword, curved sword, giant sword, scabbard, slash effect, glow, bust shot' }],
  ['피격', '피격-', 'thrown off balance by a heavy blow that came from the right. His face still points to the right, his hips and upper body are knocked back toward the left, back boot braced on the left side of the frame, front boot lifted off the ground on the right side of the frame. His cracked black clay arm, nearest to the viewer, is pressed across his stomach, his bare skin-colored human arm is flung out toward the right with open fingers. Eyes squeezed shut, teeth gritted, hair and cloak thrown forward to the right, both hands empty', { idle: true, arm: 'He has one human arm and one clay arm, as in the image: the clay arm is cracked dark slate-black clay plates over red muscle fibers and tan cords, the same size as a normal arm', no: `${HIT_NO}, two clay arms, two human arms, attacking, punching, running, falling flat, lying down, impact effect` }],
  ['깨어난 오른팔의 기술'],
  ['제트 정권', '정권-', `throwing a straight full-body punch to the right with the monstrous clay fist, arm locked out, ${JET('backward to the left from the elbow and forearm vents')} to drive the blow, front knee bent, cloak and hair blown back, teeth gritted`, {}],
  ['역분사 돌진', '돌진-', `rocketing forward to the right just above the ground, body stretched long and low, head and left shoulder leading to the right, the monstrous clay arm stretched straight back behind him to the left with its palm open, ${JET('to the left from the palm')} to push him, left fist pulled in, cloak streaming back, cold focused eyes`, { ar: '3:2' }],
  ['역분사 회피', '', '돌진 그림(미카돌진-고른그림.png)을 함께 쓴다(2026-12-29 사용자 결정). 따로 뽑지 않는다.'],
  ['과열 휩쓸기', '휩쓸기-', `swinging the monstrous clay arm in a wide low horizontal sweep toward the right, cracks between the clay plates heated to dull orange, ${JET('sideways in a broad fan from the forearm vents')}, scalding white steam rolling ahead of the arm, feet planted wide, knees bent low, body twisted at the waist, cloak swirling around him`, { ar: '3:2' }],
  ['억눌린 발톱', '', '휩쓸기 그림(미카휩쓸기-고른그림.png)을 함께 쓴다(2026-12-29 사용자 결정). 따로 뽑지 않는다.'],
];

let n = 0;
const body = LIST.map(([title, file, act, o]) => {
  if (file === undefined) return `## ${title}\n`;
  if (file === '') return `**${++n}. ${title}** · ${act}\n`;
  const first = ++n <= 2, skill = n >= 5;
  const opts = skill ? { ...o, awake: true, light: true, ref: '미카깨어남-고른그림.png', no: `sword, fire, flames, lightning, bust shot${o.no ? `, ${o.no}` : ''}` } : { ...o, ref: first ? '' : '미카대기-고른그림.png' };
  return `**${n}. ${title}**${opts.ref ? ` (첨부: ${opts.ref})` : ' (골랐음)'} → 받은 이름 앞에 \`미카${file}\` · \`art/combat/hero/src/\`\n\n\`\`\`text\n${box({ act, ...opts })}\n\`\`\`\n`;
}).join('\n');

writeFileSync(join(import.meta.dirname, '..', 'art/combat/prompts-mika.md'), `# 미카 · 초상화에 맞춘 대열 전투 그림

이 파일은 \`node scripts/gen-mika-prompts.mjs\`가 만든다. 손으로 고치지 말고 스크립트를 고친다. 적는 법은 [미드저니 프롬프트 적는 법](../midjourney-guide.md).
기준은 고른 초상화(\`art/portraits/src/new/미카-…e267a821…_0.png\`)다. 검은 망토와 남색 깃 옷으로 갈아입으므로 아홉 장을 모두 바꿔야 옷이 어긋나지 않는다.

## 쓰는 법

1. **첨부 칸에 상자 제목에 적힌 그림 한 장만 넣고** 상자를 통째로 붙여 넣는다. 스타일 칸은 비워 둔다.
2. 1·2번은 골랐다. 다시 뽑을 때만 쓰고, 그때는 첨부 칸도 비운다.
3. 받은 이름은 지우지 말고 앞에 적힌 말만 붙인다.

## 잘린 발끝 채우기

기준 두 장은 이 상자로 채웠다(끝). 다른 장에서 발끝이 잘려 나오면 그 그림을 첨부해 이 상자를 쓴다. 배경이 회색인 장은 pure white를 medium grey로 바꾼다.

\`\`\`text
the exact same picture as in the image, zoomed out: the same person, same pose, same face, same clothes, same right arm, same line art and colors, drawn smaller in the middle of the frame, now with both dark boots complete down to the toes and soles, wide empty space above the hair and below the boots, one flat uniform pure white background --no cropped feet, new pose, ground shadow, text, scenery, second person, weapon --ar 2:3 --raw --v 8.2
\`\`\`

## 고를 때

- 초상화와 같은 얼굴인가: 눈 사이로 내려온 앞머리, 졸린 듯 처진 눈, 다문 입. 어린아이처럼 보이면 버린다
- 기본 공격(칼 한 자루) 말고는 손에 막대나 무기를 들지 않았는가
- 오른쪽을 보는가. 오른팔(보는 이에게 가까운 팔)만 점토 팔이고 왼팔은 사람 팔인가. 기계 팔이면 버린다
- 망토가 오른팔을 가리지 않는가. 두건을 쓰지 않았는가
- 괴물 팔의 발톱은 엄지까지 네 개인가(2026-12-29 사용자 결정)
- 발끝·분사가 잘리지 않았는가. 발밑에 그림자가 없는가. 하늘빛 분사가 불꽃처럼 보이면 버린다

${body}`);
