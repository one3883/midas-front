// 보통 뒤틀린 자(보스 아님)의 새 대기 그림 프롬프트를 만든다: node scripts/gen-twisted-prompts.mjs → art/combat/prompts-twisted.md
import { writeFileSync } from 'node:fs';

const HEAD = 'grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves';
const ARMOR = 'the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight';
const TAIL = 'one single figure, full body, nothing cropped, wide empty margin, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow';
const NO = 'pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame';
// 쇠를 뽑아 보니 끈·버클·사슬 때문에 만든 갑옷을 입은 기사로 보였다. 쇠는 그대로 쓰기로 해서(done) 나머지에만 붙인다 (2027-01-01)
const GROWN = 'the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings';
const ROOM = 'the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible';
const NO_WORN = 'leather straps, belts, buckles, rivets, laces, chainmail';
const STYLE = 'https://s.mj.run/_szD6LsqEug';

const FOES = [
  { file: 'iron', done: true, name: '이빨 투구 기사', helm: '세로로 찢어져 벌어진 투구', arm: '두 팔뚝에서 자란 톱니 칼날', wrong: '투구가 세로로 갈라져 그 틈이 이빨 난 입이다', ar: '1:1',
    body: 'a lean hunched knight in dark rusty iron plate, the helmet is split open vertically from top to chin like a huge mouth lined with jagged iron teeth, long notched iron blades grow straight out of both forearms and reach the floor, the back is bent and bristles with broken sword blades, torn chainmail hanging in strips' },
  { file: 'bone', name: '긴 목 기사', helm: '눈구멍 없는 긴 투구', arm: '손 없이 팔뚝에서 이어진 뼈 창', wrong: '목과 팔이 사람의 두 배로 길다', ar: '11:16',
    body: 'an unnaturally tall starved knight in ivory bone plate, the neck is twice too long and bent forward, the narrow bone helmet has no eye holes at all, the breastplate opens like a rib cage over empty darkness, arms so long that the hands hang below the knees, the right forearm has no hand and tapers directly into a very long bone lance, a tattered grey cape' },
  { file: 'chest-head', name: '가슴 머리 기사', helm: '가슴속으로 가라앉은 투구', arm: '왼팔이 통째로 큰 방패', wrong: '머리가 어깨가 아니라 가슴 한가운데에 박혀 있다', ar: '1:1',
    body: 'a hulking broad knight in weathered pale grey plate, the closed helmet has sunk down into the middle of the breastplate and stares out from the chest, nothing but an empty broken collar between the giant pauldrons, the left arm has become one massive cracked tower shield, the right gauntlet drags a blunt mace on the floor' },
  { file: 'belly-maw', name: '배 입 기사', helm: '작고 둥근 투구', arm: '커다란 도끼', wrong: '터질 듯 부푼 배의 갑옷이 이빨 난 입으로 벌어졌다', ar: '1:1',
    body: 'a bloated wide knight in dull brown bronze plate, the enormous round belly plate has torn open sideways into a huge grinning mouth full of bent metal teeth, a tiny round helmet almost lost between fat stacked shoulder plates, short thick legs, one hand rests on the belly, the other holds a heavy chipped axe' },
  { file: 'many-hands', name: '손 망토 기사', helm: '여러 손이 가린 투구', arm: '길고 가는 대검', wrong: '망토 속에서 나온 긴 손들이 투구와 몸을 붙잡고 있다', ar: '1:1',
    body: 'a tall gaunt knight in black plate under a heavy torn black cape, many long thin armored hands reach out from inside the cape and clutch the body, two of the hands cover the visor of the helmet like a blindfold, a very long thin greatsword held low in front, narrow silhouette, head bowed' },
  { file: 'bloom-helm', name: '꽃 투구 여기사', helm: '꽃처럼 벌어진 투구', arm: '두 손의 긴 찌르기 검', wrong: '투구가 꽃잎처럼 벌어졌는데 속에 아무것도 없다', ar: '1:1',
    body: 'a slender female knight in dark green tarnished plate, the helmet has peeled open into large curved sharp petals like a metal flower with nothing but black emptiness inside, very narrow waist, a long skirt of thin overlapping blades, long needle-like rapier blades in both hands, standing on the tips of pointed greaves like a dancer' },
  { file: 'face-crown', name: '얼굴 갑옷 기사', helm: '눈을 덮은 비뚤어진 왕관 투구', arm: '너무 커진 두 건틀릿', wrong: '갑옷 곳곳에 눈 감은 얼굴이 떠올라 있다', ar: '1:1',
    body: 'a proud ornate knight in dull tarnished brass plate, silent metal faces with closed eyes push out of the breastplate, the knees and the pauldrons, the helmet has overgrown into a tall crooked crown that covers the eyes, two gigantic swollen gauntlets drag on the floor, a torn dark red cape' },
  { file: 'own-helm', name: '제 투구를 든 기사', helm: '손에 들린 투구', arm: '무딘 처형 검', wrong: '목 위가 비었고 제 투구를 등불처럼 앞으로 내밀어 길을 본다', ar: '1:1',
    body: 'a headless executioner knight in rusty dark red plate, nothing above the empty neck collar but a high ring of bent spikes, the left arm stretches forward to the left holding its own closed helmet out like a lantern as if the helmet is looking around, the right hand drags a wide blunt executioner sword behind, long ragged tabard, cautious searching step' },
];
const box = (f) => `${HEAD}, ${f.body}, ${ARMOR}, ${f.done ? '' : `${GROWN}, `}${f.done ? TAIL : TAIL.replace('wide empty margin', ROOM)} --no ${NO}${f.done ? '' : `, ${NO_WORN}`} --ar ${f.ar} --raw --sref ${STYLE} --v 9`;

writeFileSync(new URL('../art/combat/prompts-twisted.md', import.meta.url), `# 뒤틀린 자 새 그림 · 대기 ${FOES.length}장

이 파일은 \`node scripts/gen-twisted-prompts.mjs\`가 만든다. 손으로 고치지 말고 스크립트를 고친다. 적는 법은 [미드저니 프롬프트 적는 법](../midjourney-guide.md)에 있다. 보스는 [따로](prompts-bosses.md) 있다.

방향은 **기괴한 기사**다. 판금 갑옷 기사인데 어딘가 하나가 끔찍하게 잘못되었다. **그림을 재질과 짝짓지 않는다.** 여러 뒤틀린 자가 돌려 쓰므로 생김새만 서로 다르면 된다(2027-01-01 사용자 결정). 하나하나 특색이 있어야 한다(2027-01-01 사용자 요청). 살이 뭉개진 괴물과 짐승 체형으로 그린 안은 버렸다. 생김새와 무기는 제안이다.

## 모두 지키는 것

- 투구와 판금 갑옷을 갖춘 기사 형상이다. 기괴한 점은 기사마다 하나씩 크게 넣는다.
- 특정 재질(기름·진흙·수정 등)로 보이는 표현을 넣지 않는다. 색만 저마다 다르게 한다.
- 덩치와 자세, 투구, 무기가 된 부위가 여덟 모두 다르다. 검게 칠해도 누군지 알아본다.
- 살아 있는 사람 얼굴은 보이지 않는다. 얼굴은 보스에게만 남긴다.
- 만든 갑옷을 입은 것이 아니라 몸이 갑옷이 되었다. 끈·버클·못·사슬이 보이면 버린다(1번은 예외).
- 빛나지 않는다(핵심 규칙 47).

## 쓰는 법

1. 상자 하나를 통째로 붙여 넣는다. 스타일 칸과 편집 칸은 비워 둔다. 화풍 주소가 글 끝에 있다.
2. 1번과 2번은 그림을 골랐다. 3번부터 뽑는다.
3. 고를 때 볼 것: 왼쪽을 본다, 몸이 잘리지 않았다, 바닥과 그림자가 없다, 작게 줄여도 윤곽으로 알아본다, 빛나지 않는다.
4. 받은 이름을 지우지 말고 앞에 적힌 말만 붙여 \`art/combat/twisted/src/\`에 넣는다. 이름 속 작업 번호로 공격 그림 상자를 만든다.

${FOES.map((f, i) => `## ${i + 1}. ${f.name} → 받은 이름 앞에 \`${f.file}-\`

투구: ${f.helm} · 무기: ${f.arm}

기괴한 점: ${f.wrong}

\`\`\`text
${box(f)}
\`\`\`
`).join('\n')}`);
