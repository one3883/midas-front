// 보통 뒤틀린 자(보스 아님)의 새 대기 그림 프롬프트를 만든다: node scripts/gen-twisted-prompts.mjs → art/combat/prompts-twisted.md
import { writeFileSync } from 'node:fs';

const HEAD = 'grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves';
const ARMOR = 'the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight';
const TAIL = 'one single figure, full body, nothing cropped, wide empty margin, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow';
const NO = 'pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame';
// 쇠를 뽑아 보니 끈·버클·사슬 때문에 만든 갑옷을 입은 기사로 보였다. 쇠는 그대로 쓰기로 해서(worn) 나머지에만 붙인다 (2027-01-01)
const GROWN = 'the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings';
const ROOM = 'the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible';
const NO_WORN = 'leather straps, belts, buckles, rivets, laces, chainmail';
const STYLE = 'https://s.mj.run/_szD6LsqEug';

const FOES = [
  { file: 'iron', worn: true, job: 'b4f98c0d-d34c-4ab2-8376-85057df1bd4e', pick: 0,
    attack: 'lunging low with the front knee bent, both jagged forearm blades crossing in a wide scissor slash in front of the body, the vertical toothed mouth of the helmet torn wide open',
    name: '이빨 투구 기사', helm: '세로로 찢어져 벌어진 투구', arm: '두 팔뚝에서 자란 톱니 칼날', wrong: '투구가 세로로 갈라져 그 틈이 이빨 난 입이다', ar: '1:1',
    body: 'a lean hunched knight in dark rusty iron plate, the helmet is split open vertically from top to chin like a huge mouth lined with jagged iron teeth, long notched iron blades grow straight out of both forearms and reach the floor, the back is bent and bristles with broken sword blades, torn chainmail hanging in strips' },
  { file: 'bone', job: 'a0b6f08e-7bb2-444a-b8d5-94db73b0f13a', pick: 2,
    attack: 'a very long stretched thrust, the whole long body and long neck leaning far forward to the left, the bone lance driven straight out to the left at chest height, the grey cape blown back to the right',
    name: '긴 목 기사', helm: '눈구멍 없는 긴 투구', arm: '손 없이 팔뚝에서 이어진 뼈 창', wrong: '목과 팔이 사람의 두 배로 길다', ar: '11:16',
    body: 'an unnaturally tall starved knight in ivory bone plate, the neck is twice too long and bent forward, the narrow bone helmet has no eye holes at all, the breastplate opens like a rib cage over empty darkness, arms so long that the hands hang below the knees, the right forearm has no hand and tapers directly into a very long bone lance, a tattered grey cape' },
  { file: 'chest-head', job: 'dc937c44-c46c-4a8c-a6a0-5a5784cbf55d', pick: 1,
    attack: 'charging shoulder first to the left, the gigantic shell-like arm swung forward as a battering ram, the other horn-shaped arm pulled back, heavy back leg pushing off the ground',
    name: '가슴 머리 기사', helm: '가슴속으로 가라앉은 투구', arm: '왼팔이 통째로 큰 방패', wrong: '머리가 어깨가 아니라 가슴 한가운데에 박혀 있다', ar: '1:1',
    body: 'a hulking broad knight in weathered pale grey plate, the closed helmet has sunk down into the middle of the breastplate and stares out from the chest, nothing but an empty broken collar between the giant pauldrons, the left arm has become one massive cracked tower shield, the right gauntlet drags a blunt mace on the floor' },
  { file: 'belly-maw', job: '8ad50a7d-7b8f-4dd3-8779-c74972cca3f4', pick: 2,
    attack: 'the whole round body thrown forward to the left, the huge belly mouth gaping twice as wide with every metal tooth showing as if biting, the heavy axe raised high behind the head in one hand',
    name: '배 입 기사', helm: '작고 둥근 투구', arm: '커다란 도끼', wrong: '터질 듯 부푼 배의 갑옷이 이빨 난 입으로 벌어졌다', ar: '1:1',
    body: 'a bloated wide knight in dull brown bronze plate, the enormous round belly plate has torn open sideways into a huge grinning mouth full of bent metal teeth, a tiny round helmet almost lost between fat stacked shoulder plates, short thick legs, one hand rests on the belly, the other holds a heavy chipped axe' },
  { file: 'many-hands', job: 'c55fe04e-cad2-4248-a1c4-187461704a80', pick: 1,
    attack: 'a fast stabbing lunge to the left with the long thin greatsword, while all the long thin hands from under the cape shoot forward over the shoulders and grab toward the left with spread fingers',
    name: '손 망토 기사', helm: '여러 손이 가린 투구', arm: '길고 가는 대검', wrong: '망토 속에서 나온 긴 손들이 투구와 몸을 붙잡고 있다', ar: '1:1',
    body: 'a tall gaunt knight in black plate under a heavy torn black cape, many long thin armored hands reach out from inside the cape and clutch the body, two of the hands cover the visor of the helmet like a blindfold, a very long thin greatsword held low in front, narrow silhouette, head bowed' },
  { file: 'bloom-helm', job: 'af820a0b-08c9-4ca8-a86d-dda0facab58c', pick: 2,
    attack: 'a fencer leap to the left on one pointed foot, one long needle blade thrust straight out to the left, the other raised behind, the petals of the helmet spread fully open, the bladed skirt whirling',
    name: '꽃 투구 여기사', helm: '꽃처럼 벌어진 투구', arm: '두 손의 긴 찌르기 검', wrong: '투구가 꽃잎처럼 벌어졌는데 속에 아무것도 없다', ar: '1:1',
    body: 'a slender female knight in dark green tarnished plate, the helmet has peeled open into large curved sharp petals like a metal flower with nothing but black emptiness inside, very narrow waist, a long skirt of thin overlapping blades, long needle-like rapier blades in both hands, standing on the tips of pointed greaves like a dancer' },
  { file: 'face-crown', job: '68ce4c83-77f4-4ad7-8c06-1f56424874b4', pick: 0,
    attack: 'rearing up and hammering down to the left with both gigantic arms together, the red cape flying up behind, the metal faces on the armor still with closed eyes',
    name: '얼굴 갑옷 기사', helm: '눈을 덮은 비뚤어진 왕관 투구', arm: '너무 커진 두 건틀릿', wrong: '갑옷 곳곳에 눈 감은 얼굴이 떠올라 있다', ar: '1:1',
    body: 'a proud ornate knight in dull tarnished brass plate, silent metal faces with closed eyes push out of the breastplate, the knees and the pauldrons, the helmet has overgrown into a tall crooked crown that covers the eyes, two gigantic swollen gauntlets drag on the floor, a torn dark red cape' },
  { file: 'own-helm', job: '4d28093e-61cc-4fde-8ccd-e86ff2bcd8ad', pick: 0,
    attack: 'a wide two-step executioner swing, the long blunt sword sweeping horizontally to the left at waist height in the right hand, the left hand holding its own closed helmet high up and back like a lantern, the ragged skirt whirling',
    name: '제 투구를 든 기사', helm: '손에 들린 투구', arm: '무딘 처형 검', wrong: '목 위가 비었고 제 투구를 등불처럼 앞으로 내밀어 길을 본다', ar: '1:1',
    body: 'a headless executioner knight in rusty dark red plate, nothing above the empty neck collar but a high ring of bent spikes, the left arm stretches forward to the left holding its own closed helmet out like a lantern as if the helmet is looking around, the right hand drags a wide blunt executioner sword behind, long ragged tabard, cautious searching step' },
  // ── 둘째 묶음: 아직 뽑지 않았다 (2027-01-01 사용자 요청 "더 뽑아보자")
  { file: 'big-helm', name: '큰 투구 기사', helm: '몸통만 한 투구', arm: '눈구멍에서 나온 두 팔', wrong: '투구가 너무 커져 윗몸을 통째로 삼켰고, 팔이 눈구멍 밖으로 나와 있다', ar: '1:1',
    body: 'a short squat knight in dull copper brown plate, one colossal closed great helm has swallowed the entire upper body down to the hips, two strong armored arms stick out through the torn visor slit, one hand drags a short broken lance, only thick short armored legs below the helm, a small ragged plume on top' },
  { file: 'bent-back', name: '꺾인 허리 기사', helm: '거꾸로 매달린 투구', arm: '머리 위로 넘어간 두 갈고리 검', wrong: '허리가 뒤로 완전히 꺾여 머리가 거꾸로 매달린 채 걷는다', ar: '1:1',
    body: 'a thin knight in chalk white plate with black gaps between the plates, the spine is snapped so far backward that the torso hangs upside down behind the hips like an arch, the closed helmet dangles upside down near the back of the knees, both arms bend back over the body and point two hooked swords to the left, the long armored legs walk forward to the left normally, a torn black waist cloth' },
  { file: 'shears', name: '가위 팔 기사', helm: '좁은 외눈 투구', arm: '두 팔이 합쳐진 큰 가위', wrong: '두 팔이 팔꿈치에서 하나로 붙어 사람만 한 가위가 되었다', ar: '1:1',
    body: 'a tall angular knight in blackened steel plate with a torn mustard yellow surcoat, both arms have merged together at the elbows into one single enormous pair of iron shears as long as the whole body, held open and pointing down to the left, narrow tall helmet with one round eye hole, shoulders pulled forward by the weight, wide braced legs' },
  { file: 'whip-arm', name: '늘어난 팔 기사', helm: '매끈한 물방울꼴 투구', arm: '채찍처럼 늘어난 팔과 주먹', wrong: '한 팔이 팔 갑옷 수십 마디로 늘어나 바닥에 똬리를 튼다', ar: '1:1',
    body: 'a lopsided knight in dark teal plate, the left arm has grown endlessly long, made of dozens of repeating elbow plates like a segmented whip, it loops and coils beside the feet and ends in one large armored fist lying to the left, the other arm is a short shrivelled stump under a big round pauldron, smooth teardrop helmet with a thin slit, the body leans away from the heavy arm' },
  { file: 'helm-tower', name: '투구 탑 기사', helm: '층층이 쌓인 투구 여섯', arm: '아주 긴 미늘창', wrong: '투구 위에 투구가 또 자라 휘청이는 탑이 되었다', ar: '11:16',
    body: 'a narrow stooping knight in dull moss olive plate with a dirty white tabard, six different closed helmets grow out of each other in one tall crooked swaying stack where the head should be, every visor slit is black and empty, one hand steadies the stack, the other hand leans on a very tall rusty halberd' },
  { file: 'praying', name: '기도하는 기사', helm: '푹 숙인 두건 투구', arm: '맞잡은 채 굳은 두 손', wrong: '기도하던 두 손이 하나로 붙어 몸보다 큰 쇠망치가 되었다', ar: '1:1',
    body: 'a kneeling knight in ash grey plate with a torn ochre tabard, both hands are clasped in prayer and have fused together into one gigantic knot of armored fingers bigger than the torso, resting on the floor to the left like a hammer head, the hooded helmet is bowed so low that it touches the fused hands, long plates trail behind the knees like a robe' },
  { file: 'cage-chest', name: '새장 가슴 기사', helm: '자물쇠 모양 투구', arm: '갈고리 달린 긴 봉', wrong: '가슴이 쇠창살 새장이고, 안에서 누군가의 두 손이 창살을 붙잡고 있다', ar: '1:1',
    body: 'a broad upright knight in rusty orange brown plate, the whole torso has become a large round empty cage of bent iron bars, two thin armored hands reach from the black inside of the cage and grip the bars, a heavy padlock-shaped helmet sits on top, thick shoulders, one arm holds a long pole with a jailer hook pointing left, the other arm is wrapped around the cage to hold it shut' },
  { file: 'hair-visor', name: '머리카락 여기사', helm: '눈구멍에서 머리카락이 쏟아지는 투구', arm: '머리카락을 꼬아 만든 창', wrong: '투구 틈에서 쇠 머리카락이 끝없이 흘러나와 몸을 감고 창이 되었다', ar: '1:1',
    body: 'a tall elegant female knight in pale violet grey plate, endless long strands of dark wire-like hair pour out of the visor slit of her closed helmet down to the floor, the hair wraps around her waist and right arm and twists together into one long sharp spear pointing to the left, more hair drags far behind her like a train, the left hand holds the helmet as if it hurts' },
];
const box = (f) => `${HEAD}, ${f.body}, ${ARMOR}, ${f.worn ? '' : `${GROWN}, `}${f.worn ? TAIL : TAIL.replace('wide empty margin', ROOM)} --no ${NO}${f.worn ? '' : `, ${NO_WORN}`} --ar ${f.ar} --raw --sref ${STYLE} --v 9`;
/** 공격 그림: 고른 대기 그림을 --edit으로 넣어 같은 몸으로 뽑는다 */
const hit = (f) => `the exact same grotesque knight as in the image with the same helmet, armor, weapon, colors, body proportions and drawing style, in a completely new action pose, side view facing left and attacking toward the left: ${f.attack}. The whole body, both feet and the whole weapon stay inside the frame with wide empty space on every side, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background --no same pose as the image, relaxed standing, facing right, cropped weapon, cropped feet, extra arms, second character, enemy, motion blur, slash effect, glow, sparks, blood, ground, cast shadow, text, pixel art, chibi --ar 3:2 --raw --sref ${STYLE} --edit https://cdn.midjourney.com/${f.job}/0_${f.pick}.png --v 8.2`;
const done = FOES.filter((f) => f.job), next = FOES.filter((f) => !f.job);
const head = (f, kind, tail) => `### ${FOES.indexOf(f) + 1}. ${f.name}${kind} → 받은 이름 앞에 \`${f.file}-${tail}\``;

writeFileSync(new URL('../art/combat/prompts-twisted.md', import.meta.url), `# 뒤틀린 자 새 그림 · 새 대기 ${next.length}장과 공격 ${done.length}장

이 파일은 \`node scripts/gen-twisted-prompts.mjs\`가 만든다. 손으로 고치지 말고 스크립트를 고친다. 적는 법은 [미드저니 프롬프트 적는 법](../midjourney-guide.md)에 있다. 보스는 [따로](prompts-bosses.md) 있다.

방향은 **기괴한 기사**다. 판금 갑옷 기사인데 어딘가 하나가 끔찍하게 잘못되었다. **그림을 재질과 짝짓지 않는다.** 여러 뒤틀린 자가 돌려 쓰므로 생김새만 서로 다르면 된다(2027-01-01 사용자 결정). 살이 뭉개진 괴물과 짐승 체형으로 그린 안은 버렸다. 생김새와 무기는 제안이다.

대기 그림을 다 뽑은 것: ${done.map((f, i) => `${i + 1} ${f.name}`).join(' · ')}. 오려서 게임에 넣었다(\`scripts/build-twisted-art.mjs\`).

## 모두 지키는 것

- 투구와 판금 갑옷을 갖춘 기사 형상이다. 기괴한 점은 기사마다 하나씩 크게 넣는다.
- 특정 재질(기름·진흙·수정 등)로 보이는 표현을 넣지 않는다. 색만 저마다 다르게 한다.
- 덩치와 자세, 투구, 무기가 된 부위가 모두 다르다. 검게 칠해도 누군지 알아본다.
- 살아 있는 사람 얼굴은 보이지 않는다. 얼굴은 보스에게만 남긴다.
- 만든 갑옷을 입은 것이 아니라 몸이 갑옷이 되었다. 끈·버클·못·사슬이 크게 보이면 버린다(1번은 예외).
- 빛나지 않는다(핵심 규칙 47).

## 쓰는 법

1. 상자 하나를 통째로 붙여 넣는다. 스타일 칸과 편집 칸은 비워 둔다. 화풍과 참고 그림 주소가 글 끝에 있다.
2. 고를 때 볼 것: 왼쪽을 본다, 몸이 잘리지 않았다, 바닥과 그림자가 없다, 작게 줄여도 윤곽으로 알아본다, 빛나지 않는다. 공격 그림은 대기 그림과 같은 기사인지도 본다.
3. 받은 이름 그대로 \`art/combat/twisted/src/\`에 넣는다. 앞말은 붙이지 않아도 된다. 이름 속 작업 번호로 그림을 찾으므로 뒤쪽을 지우지 않는다.

## 새 대기 그림

${next.map((f) => `${head(f, '', '')}

투구: ${f.helm} · 무기: ${f.arm}

기괴한 점: ${f.wrong}

\`\`\`text
${box(f)}
\`\`\`
`).join('\n')}
## 공격 그림

${done.map((f) => `${head(f, ' 공격', 'attack-')}

\`\`\`text
${hit(f)}
\`\`\`
`).join('\n')}`);
