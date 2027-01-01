// 서쪽 큰길 가을 적(버섯 둘)의 대기 그림 프롬프트를 만든다: node scripts/gen-road-foe-prompts.mjs → art/combat/prompts-road-foes.md
import { writeFileSync } from 'node:fs';

// 생김새는 지도에 서는 Time Fantasy 그림(tf_monsters/monster2.png의 6번, monster3.png의 0번)을 글로만 옮긴 것이다. 산 그림을 미드저니에 올리지 않는다
const TAIL = 'sinister and filthy, not cute, one single creature, whole body visible, nothing cropped, the creature is small in the frame, large empty white space on every side, three-quarter side view facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow';
const NO = 'pixel art, cute, chibi, cartoon, smile, big round eyes, mascot, video game character, human, clothes, weapon, text, cast shadow, second creature, grass, forest, glowing eyes, glowing spots, blood, frame';
const STYLE = 'https://s.mj.run/_szD6LsqEug';

const FOES = [
  { file: 'mushroom-turtle', who: '버섯에 먹힌 자', name: '버섯 난 거북이', ar: '3:2', see: '앞줄. 등딱지 대신 붉은 버섯 갓을 진 초록 거북이. 네 발로 낮게 선다',
    head: 'dark fantasy turtle monster being eaten alive by a giant mushroom', no: 'ordinary turtle shell, sea turtle, flippers, standing on two legs',
    body: 'a heavy slow dark green tortoise-like beast standing low on four thick stubby clawed legs, instead of a shell one huge domed deep red mushroom cap with a few large pale yellow warts has burst out of its back and covers it, pale gills and roots of the fungus spread from under the cap into the flesh, rows of thick overlapping leathery leaf-like scales hang along its flanks and legs, a blunt broad head on a short wrinkled neck stretched to the left, small pale dead eyes, a wide shut beak-like mouth, dull mossy green skin with mud' },
  { file: 'mushroom-purple', who: '홀씨 뿌리는 자', name: '보라 버섯', ar: '1:1', see: '뒷줄. 작고 둥근 보라 갓, 연두 점, 짧은 밑동의 작은 두 눈, 입 없음',
    head: 'dark fantasy mushroom monster, one living mushroom that is itself the whole creature, no arms, no human body', no: 'arms, hands, mushroom cluster',
    body: 'a small squat mushroom with an oversized rounded bell-shaped dusky purple cap much bigger than its body, large pale mint green round spots with yellow-green edges like swollen spore blisters, a very short stubby tan stem almost hidden under the cap, two small dark hollow eyes and no mouth, dark open gills under the brim leaking a thin wisp of pale green spore dust to the left, short thin crawling roots, the body leans back warily to the right' },
];

const box = (f) => `${f.head}, ${f.body}, ${TAIL} --no ${NO}, ${f.no} --ar ${f.ar} --raw --sref ${STYLE} --v 9`;
const md = `# 서쪽 큰길의 가을 적 · 버섯 둘의 대기 그림

이 파일은 \`node scripts/gen-road-foe-prompts.mjs\`가 만든다. 손으로 고치지 말고 스크립트를 고친다. 적는 법은 [미드저니 프롬프트 적는 법](../midjourney-guide.md)에 있다.

남서 큰길 네 무리의 적은 들개·버섯에 먹힌 자·홀씨 뿌리는 자 셋이다([원정 계획](../../docs/expedition-plan.md)). **들개는 대기와 공격 그림이 이미 있어 뺐다**(\`dog-idle.png\`·\`dog-attack.png\`). 버섯 둘은 지금 버섯이 없는 \`twisted/clay.png\` 한 장을 색만 돌려 쓴다.

생김새는 **지도에 서는 몬스터 에셋을 따른다**(2027-01-01 사용자 결정). 버섯에 먹힌 자는 Time Fantasy의 버섯 난 거북이(\`tf/monster2#6\`), 홀씨 뿌리는 자는 보라 버섯(\`tf/monster3\`)이다(\`render/manaBeast.ts ROAD_BEAST\`). 생김새는 글로만 옮겼고, 에셋 그림을 미드저니에 올리지 않는다.

## 쓰는 법

1. 상자 하나를 통째로 붙여 넣는다. 스타일 칸과 편집 칸은 비워 둔다. 1번을 먼저 돌려 화풍이 맞는지 본 뒤 나머지를 뽑는다.
2. 고를 때 볼 것: 왼쪽을 본다, 몸이 잘리지 않았다, 바닥과 그림자가 없다, 작게 줄여도 윤곽으로 알아본다, 빛나지 않는다, 귀엽지 않다.
3. 받은 이름 그대로 \`art/combat/twisted/src/\`에 넣는다. 이름 속 작업 번호로 그림을 찾으므로 뒤쪽을 지우지 않는다.
4. 공격 그림은 고른 대기 그림의 주소가 있어야 적을 수 있다. 대기 그림을 고른 뒤에 만든다.

## 대기 그림

${FOES.map((f, i) => `### ${i + 1}. ${f.who} · ${f.name} → 받은 이름 앞에 \`${f.file}-\` (안 붙여도 된다)

${f.see}

\`\`\`text
${box(f)}
\`\`\`
`).join('\n')}`;
writeFileSync('art/combat/prompts-road-foes.md', md);
