// 주인공 기술마다 동작 그림 미드저니 프롬프트를 만든다 → art/combat/prompts-hero-skills.md
//
// 주인공 기술 목록(battle/fighters.ts FIGHTER_PROFILES.hero)에 맞춘다: 공격 넷(베기·내려베기·찌르고 빠지기·파고들기),
// 유물 바람통 팔찌, 먹이 투척, 응급 지혈, 말 걸기, 막기, 숨 고르기, 물러서기, 도망치기.
// 힘 조절은 차례를 쓰지 않는 켜고 끄기라 그림이 없다. 다가가기는 파고들기 그림을 빌려 쓴다.
// 사람은 둘이다: 게임 기본 여주인공(art/combat/heroine-idle.png, 칼), 남자 주인공(hero-m-01, idle/주인공.png, 나무 막대 + 오른팔).
//
// 남자 주인공의 오른팔은 잘린 자리에 묶인 뒤틀린 친구다(prologue.md 5장, combat/rightArm.ts). 재질은 제트점토:
// 세포를 바꾸면 점토가 생기는 순간 거세게 뿜어지고, 그 분사가 추진력이다. 분사 자체가 하늘빛을 낸다(재질 자체의 빛).
// 그래서 팔 기술 그림에는 하늘빛 분사가 들어가고, --no 에서 glow를 뺀다. 팔 기술: 분사 돌진·내려찍기(있는 기술),
// 분사 비행·분사 쏘기(2026-12-13 사용자 요청, 손바닥에서 곧은 분사 줄기를 쏜다, 규칙은 아직 엔진에 없다).
//
//   node scripts/gen-hero-skill-prompts.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = join(dirname(fileURLToPath(import.meta.url)), '..');

const INK = 'heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16';
const STYLE = `${INK} --no pixel art, glow, ground shadow, motion blur`;
/** 제트점토 분사는 하늘빛이 맞으므로 glow를 막지 않는다 */
const JET_STYLE = `${INK} --no pixel art, ground shadow, motion blur, fire, flames`;
/** 오른팔 생김새 (남자 주인공 대기 그림과 맞춘다) */
const ARM = 'the right arm is a twisted armored limb of dark grey clay plates with exposed red muscle fibers and cords, small vents along the forearm';
/** 분사 한 줄: 어디서 어느 쪽으로 뿜는지 */
const JET = (from) => `a violent jet of faintly glowing sky-blue clay spray bursting ${from}`;

/** 무기마다 동작 문장. w: 무기 이름 */
const POSES = {
  sword: {
    attack: 'lunging forward to the right with a long diagonal sword slash, sword arm fully extended, dynamic action pose, weight on the front foot',
    cleave: 'sword raised high overhead in both hands, bringing it down in a heavy vertical cleave toward the right, whole body committed to the blow, front knee bent deep',
    thrust: 'a quick straight sword thrust to the right at a gap in armor, arm and blade in one line, weight already shifting back onto the rear foot to step away',
    lunge: 'dashing forward low to the right, body leaning far forward, sword sweeping up in a rising slash, cloak streaming behind',
    held: 'sword',
  },
  staff: {
    attack: 'lunging forward to the right swinging the long wooden staff in a wide diagonal strike with both hands, dynamic action pose, weight on the front foot',
    cleave: 'long wooden staff raised high overhead in both hands, bringing it down in a heavy vertical blow toward the right, whole body committed, front knee bent deep',
    thrust: 'a quick straight jab to the right with the end of the long wooden staff, both hands on the shaft, weight already shifting back onto the rear foot to step away',
    lunge: 'dashing forward low to the right, body leaning far forward, the long wooden staff sweeping up in a rising strike',
    held: 'long wooden staff',
  },
};

/** [파일 꼬리, 한국어 기술 이름, 게임에서 하는 일, 동작(p: 무기 동작 묶음)] */
const SKILLS = [
  ['attack', '기본 공격', '붙어서 노린 부위를 친다', (p) => p.attack],
  ['cleave', '내려치기 (강타)', '크게 들어 온몸으로 내려친다', (p) => p.cleave],
  ['thrust', '찌르고 빠지기 (상태이상)', '갑옷 틈을 찌르고 한 걸음 물러선다', (p) => p.thrust],
  ['lunge', '파고들기 (기본 · 다가가기에도 씀)', '거리를 단숨에 좁히며 친다', (p) => p.lunge],
  ['bracelet', '바람통 팔찌 (유물)', '주먹을 내지르면 공기포가 터진다', (p) => `punching forward hard to the right with the free left hand, a ring of rippling compressed air bursting from the fist and the plain bracelet on the wrist, the bracelet does not glow, ${p.held} held back`],
  ['feed', '먹이 투척', '말린 고기를 던진다', (p) => `tossing a strip of dried meat underhand toward the right, ${p.held} lowered in the other hand, wary half step back`],
  ['bandage', '응급 지혈', '천을 찢어 상처를 동여맨다', (p) => `kneeling on one knee, tying a torn cloth strip tightly around the left forearm with the teeth and one hand, ${p.held} laid beside the knee, pained focused face`],
  ['talk', '말 걸기', '낮은 목소리로 말을 건다', (p) => `${p.held} lowered and pointed at the ground, the empty left hand raised open toward the right, speaking softly, cautious calm face`],
  ['guard', '막기', '다음 피해를 반으로 줄인다', (p) => `bracing defensively, ${p.held} held across the body with both hands to block a blow from the right, crouched, feet planted wide, teeth gritted`],
  ['breathe', '숨 고르기', '긴장을 내려놓는다', (p) => `standing still, ${p.held} lowered loosely at the side, the left hand pressed to the chest, eyes half closed, taking one long slow breath`],
  ['retreat', '물러서기', '한 걸음 물러선다', (p) => `stepping backward to the left, still facing right, ${p.held} held forward toward the right, weight on the back foot, watchful`],
  ['flee', '도망치기', '계단 쪽으로 뛴다', (p) => `turning away and running to the left, looking back over the shoulder toward the right, ${p.held} clutched low, panic on the face`],
];

/** 맞을 때 (기술이 아니다). 화면은 맞는 순간 대기 그림 대신 이 그림을 잠깐 보여 준다 */
const HIT = (p) => `recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, ${p.poses.held} still gripped but swung wide, ${p.arm ? 'the armored right arm flung out to the side' : 'the free hand flung up'}`;

/** 오른팔(뒤틀린 친구) 기술. 남자 주인공만 */
const ARM_SKILLS = [
  ['jetdash', '분사 돌진 (있는 기술)', '분사로 앞으로 곧게 돌진하며 지나간 줄의 적을 모두 친다',
    `shooting forward horizontally to the right just above the ground, body stretched out flat, ${ARM}, the right arm swept back behind the body, ${JET('backward from the palm and forearm vents')}, the left hand gripping the staff forward, hair and clothes torn back by the speed`],
  ['jetslam', '내려찍기 (있는 기술)', '팔째로 내려찍어 둘레 적을 모두 치고 기절시킨다',
    `leaping and smashing the huge armored right fist down into the ground at the right, ${ARM}, ${JET('upward from the elbow vents')} to drive the blow down, cracked earth and dust bursting around the fist, the left hand holding the staff back for balance`],
  ['jetfly', '분사 비행 (새 기술)', '분사로 몸을 띄워 날아오른다',
    `flying in mid-air high above the ground, feet off the ground and legs trailing, ${ARM}, the right arm pointed down and back, ${JET('straight downward from the palm')}, lifting the whole body, the left hand clutching the staff, determined face`],
  ['jetshot', '분사 쏘기 (새 기술)', '손바닥을 겨눠 분사를 곧은 줄기로 쏘아 맞힌다',
    `firing a palm blast, the armored right arm locked straight out toward the right, fingers spread and palm facing the target, ${ARM}, a straight concentrated beam of faintly glowing sky-blue clay spray blasting out of the center of the palm toward the right, recoil shoving the shoulder back, the left hand gripping the right wrist to aim, feet braced, staff slung on the back, cold focused eyes`],
];

const PEOPLE = [
  {
    name: '여주인공 (게임 기본)',
    edit: 'art/combat/heroine-idle.png',
    file: (tail) => `heroine-${tail}.png`,
    note: '칼을 든다. `heroine-attack.png`은 이미 있다. 나머지를 뽑는다. 이 그림의 오른팔은 아직 사람 팔이라 팔 기술은 넣지 않았다.',
    shoes: 'knee-high boots',
    poses: POSES.sword,
    arm: false,
  },
  {
    name: '남자 주인공 (출연진 hero-m-01)',
    edit: 'art/combat/idle/주인공.png',
    file: (tail) => `hero-m-01-${tail}.png`,
    note: '긴 나무 막대를 들고, 오른팔은 뒤틀린 친구(제트점토)다. 기본 공격(`attack`)부터 모두 뽑고, 아래 오른팔 기술 넷도 뽑는다.',
    shoes: 'worn canvas sneakers',
    poses: POSES.staff,
    arm: true,
  },
];

let md = `# 주인공 기술 동작 그림 프롬프트

대치 전투에서 주인공이 쓰는 기술마다 한 장이다. 기술 목록은 \`battle/fighters.ts\` 주인공과 같다. 힘 조절은 켜고 끄기라 그림이 없고, 다가가기는 파고들기 그림을 빌려 쓴다.
남자 주인공은 오른팔(뒤틀린 친구, 제트점토) 기술 넷을 더 뽑는다. 분사 돌진·내려찍기는 지도 전투(\`combat/rightArm.ts\`)에 있는 기술이고, 분사 비행·분사 쏘기(손바닥에서 곧은 분사 줄기)는 새로 넣을 기술이다.
이 파일은 \`node scripts/gen-hero-skill-prompts.mjs\`가 만든다.

## 쓰는 법 (미드저니 웹 v9, 출연진 공격 그림과 같은 방식)

1. 한 번만: **스타일** 칸에 \`art/combat/heroine-attack.png\`를 두고 **raw**를 켠다. 숲 거인 그림은 넣지 않는다.
2. **편집** 칸에 아래 적힌 그 사람의 대기 그림을 둔다("영감으로 사용"은 끈다). 한 사람의 기술을 다 뽑을 때까지 바꾸지 않는다.
3. 기술마다 프롬프트를 붙여 넣고, 넷 가운데 하나를 적힌 파일 이름으로 받는다. 왼쪽을 보고 나오면 다시 뽑지 말고 이름 끝에 \`_L\`을 붙인다(도망치기는 원래 왼쪽으로 뛰므로 그대로 둔다).
4. 받은 그림은 \`art/combat/hero/\`에 모은다.

## 고를 때

- 대기 그림과 같은 사람인가: 얼굴, 머리, 옷 색, 무기(여주는 칼, 남주는 긴 나무 막대)
- 무기가 화면 밖으로 잘리지 않았는가. 잘리면 \`--ar 4:5\`로 한 번 더 돌린다(비행·돌진은 \`--ar 4:5\`나 \`1:1\`이 나을 수 있다)
- 바람통 팔찌는 유물이라 쓸 때도 빛나지 않는다(규칙 30). 공기포는 빛이 아니라 일렁이는 공기 고리로만 보인다
- **오른팔 기술**: 오른팔만 갑옷 팔이고 왼팔은 사람 팔인가. 하늘빛은 분사(점토 줄기)에만 있고 몸 전체가 빛나지 않는가(쓰는 순간 잠깐 번쩍이는 본능의 바꾸기, 규칙 57). 불꽃처럼 보이면 다시 뽑는다(불이 아니라 점토다)
- 피격은 몸이 왼쪽으로 밀리되 얼굴·몸은 오른쪽(적)을 향하는가. 피·상처는 그리지 않는다(맞은 부위는 게임마다 달라 피격 그림 하나로 모두 쓴다)
- 응급 지혈은 잃은 팔다리를 되돌리지 않는다. 천만 감는다
- 발끝까지 나왔는가(지혈은 무릎 꿇은 자세, 비행은 발이 떠 있다), 발밑에 그림자·먹물이 없는가
`;

const line = (title, file, what, prompt) => `\n**${title}** → \`${file}\` · ${what}\n\n\`\`\`\n${prompt}\n\`\`\`\n`;

for (const p of PEOPLE) {
  md += `\n\n## ${p.name}\n\n편집 칸: \`${p.edit}\` · ${p.note}\n`;
  SKILLS.forEach(([tail, name, what, pose], i) => {
    const head = tail === 'flee' ? `full body running illustration from head to ${p.shoes}, ` : `full body action illustration from head to ${p.shoes}, three-quarter side profile facing right, `;
    md += line(`${i + 1}. ${name}`, p.file(tail), what, `${head}${pose(p.poses)}, ${STYLE}`);
  });
  md += `\n### 맞을 때\n`;
  md += line(`${SKILLS.length + 1}. 피격`, p.file('hit'), '숲의 왕에게 맞는 순간 (대기 그림 대신 잠깐 보인다)', `full body action illustration from head to ${p.shoes}, three-quarter side profile facing right, ${HIT(p)}, ${STYLE}`);
  if (!p.arm) continue;
  md += `\n### 오른팔 기술 (뒤틀린 친구 · 제트점토)\n`;
  ARM_SKILLS.forEach(([tail, name, what, pose], i) => {
    md += line(`${SKILLS.length + i + 2}. ${name}`, p.file(tail), what, `full body action illustration from head to ${p.shoes}, three-quarter side profile facing right, ${pose}, ${JET_STYLE}`);
  });
}

writeFileSync(join(HERE, 'art/combat/prompts-hero-skills.md'), md);
console.log(`art/combat/prompts-hero-skills.md: 여 ${SKILLS.length + 1}장, 남 ${SKILLS.length + 1 + ARM_SKILLS.length}장`);
