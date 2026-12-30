// 새 보스의 대열 전투 대기 그림 프롬프트를 만든다: node scripts/gen-boss-prompts.mjs → art/combat/prompts-bosses.md
import { writeFileSync } from 'node:fs';

const HEAD = '2D RPG boss enemy sprite, colossal monster';
const TWISTED = 'the only human part left is one complete calm human face, looks about 20, everything else fully covered by the material, elegant and grotesque at the same time';
const TAIL = 'one single creature, full body, nothing cropped, wide empty margin, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow';
const NO = 'pixel art, cute, chibi, cartoon, text, cast shadow, second character, rider, glowing eyes, glowing body, nudity, frame';
const STYLE = 'https://s.mj.run/_szD6LsqEug';

const BOSSES = [
  { file: 'bone-hunter', name: '뼈 사냥꾼', seat: '남서 바위 무더기', mat: '뼈', start: '등뼈', was: '이름난 사냥꾼', habit: '바닥의 발자국을 손끝으로 더듬는다', ar: '5:4', look: 'pale ivory bone',
    body: 'a former hunter whose spine grew into an enormous centipede body of ivory bone, the long segmented spine rises in a high S-curve and trails far behind on the ground, dozens of curved rib bones serve as legs, at the raised front end a slim human torso sealed in smooth bone plates, two very long thin arms with bone hook hands reaching low, short messy black hair, sharp open grey eyes looking down, a torn dark green hunter hood around the neck' },
  { file: 'ochre-mason', name: '황토 석공', seat: '남서 황토 바위밭', mat: '황토', start: '두 어깨', was: '성벽을 쌓던 석공', habit: '돌을 하나씩 집어 벽처럼 쌓는다', ar: '1:1', look: 'rusty ochre clay',
    body: 'a former mason buried in his own shoulders, a mountain of cracked rusty ochre clay and embedded wall bricks, four gigantic arms like stone pillars grow from the shoulders and carry the whole weight, each hand as big as a wagon, the small human torso hangs high in the middle between the arms with its thin legs dangling above the ground, short brown hair caked with clay, tired half open brown eyes' },
  { file: 'glass-weaver', name: '유리 직조공', seat: '이터널 던전 위층', mat: '유리', start: '열 손가락', was: '베 짜던 사람', habit: '없는 실을 끝없이 뽑아 감는다', ar: '5:4', look: 'dark bottle-green glass',
    body: 'a former weaver whose ten fingers grew into ten enormous needle legs of dark bottle-green glass, she walks on them like a giant spider, the legs are very long, thin, jointed and taller than her body, two sleeves of cracked glass open into the bundle of legs, slender torso and long narrow skirt completely made of layered glass plates hang in the middle, long straight black hair falling to the hem, empty wide open pale eyes' },
  { file: 'wax-chandler', name: '밀랍 초장이', seat: '이터널 던전 깊은 층', mat: '밀랍', start: '심장', was: '초 만들던 사람', habit: '제 몸에 식은 심지를 하나씩 꽂는다', ar: '1:1', look: 'dark crimson wax',
    body: 'a former candle maker drowned in his own body, a huge sagging mound of dark crimson wax hanging in thick melted layers like a heavy royal robe, dozens of wax human hands of different sizes push out from under the folds and drag the mass forward, burnt out black candle stubs with no flame stand all over the back and shoulders, one small pale human face near the top between the folds, short ash blond hair stuck down by wax, eyes closed, a faint polite smile' },
  { file: 'silver-general', name: '은빛 기사단장', seat: '이터널 던전 맨 안쪽 (최종 보스)', mat: '은', start: '왼쪽 가슴', was: '연방에서 가장 강했던 기사단장', habit: '아무도 없는 앞줄을 향해 손을 들어 멈추라고 한다', ar: '1:1', look: 'tarnished silver with black stains',
    body: 'the strongest knight commander who ever lived, now a towering godlike monster of tarnished silver with black stains, the lower body is one gigantic coiled serpent tail covered in shield-shaped silver scales, the upright human upper body rises high above the coils, six long arms, two folded over the chest, one raised with an open palm, three ending in broad silver blades, a wide broken ring of silver spears grows out of the back like a shattered crown, long dark red hair in a loose braid, cold open golden brown eyes looking down at the viewer side, dignified' },
  { file: 'tree-tortoise', name: '나무를 진 거북', seat: '숲의 왕 자리', mat: null, was: '알둥지 마법사가 빚은 생물이 야생이 된 것', habit: '한자리에서 오래 졸다가 가지에 앉은 새가 날면 눈을 뜬다', ar: '1:1', look: 'mossy green shell, burnt orange leaves',
    body: 'a gigantic ancient tortoise with a whole autumn tree growing out of its cracked mossy shell, thick roots grip the shell plates and hang down the sides, dense crown of burnt orange leaves above, heavy wrinkled dark green legs like tree trunks, broad blunt head stretched forward and low, wide mouth with uneven worn teeth, small round staring eyes, slightly wrong and unsettling, a real animal and not a statue' },
];

// 필드 도트를 먼저 정한 두 보스. 도트를 편집 칸에 넣고 같은 사람을 전투 화풍으로 다시 그린다 (주소가 없는 우리 파일이라 손으로 넣는다)
const REDRAW = [
  { file: 'obsidian-knight', name: '대검 기사', seat: '남서 크레이터', ref: 'obsidian-knight-ref.png', ar: '1:1',
    keep: 'four-legged horse lower body of dark indigo black obsidian, human upper body, long straight ash white hair, pale calm sleeping face with closed eyes, the whole right arm is one single giant straight greatsword blade of obsidian with no hand and no handle, slanting down with the tip near the ground, normal left arm hanging down, jagged obsidian shoulder spikes, faceted knight armor pattern on chest and belly, one torn crimson cape over the horse back',
    change: 'long powerful horse legs with heavy hooves, armor and body are one piece of cracked volcanic glass with sharp pale violet edge highlights, the obsidian grows straight out of the skin of the neck' },
  { file: 'bronze-bell', name: '청동 종지기', seat: '이터널 던전 가운데층(제안)', ref: 'bronze-bell-ref.png', ar: '1:1',
    keep: 'four arched bronze wings, two large ones spread wide and two smaller ones folded down beside the hips, long flat bronze blades hanging in a row from every wing like wind chimes, teal green patina on the wings, long dark brown hair, pale calm face with half closed eyes and slightly open mouth, small bronze bell hanging on the chest, bell-shaped bronze skirt plate above long hanging bronze strips, hovering with pointed metal feet hanging down',
    change: 'very narrow waist, long thin arms with oversized bony bronze claw hands, the wings are bare curved bronze bones with torn patina scraps, the bronze plates are one closed grown shell without doll joints' },
];
const redraw = (b) => `Redraw the creature in the image as a detailed hand-drawn ink illustration, no longer pixel art. Keep the same character design: ${b.keep}. Change only this: tall natural adult proportions with a small head instead of the big chibi head, ${b.change}, looks about 20, body turned to face left in three-quarter side profile, colossal, elegant and grotesque at the same time. 2D RPG boss enemy sprite, ${TAIL} --no ${NO}, mosaic, blocky pixels, big head --ar ${b.ar} --raw --sref ${STYLE} --v 8.2`;

const box = (b) => `${HEAD}, ${b.body}, main color ${b.look}, ${b.mat ? `${TWISTED}, ` : ''}standing guard in a still idle pose, ${TAIL} --no ${NO}${b.mat ? '' : ', human face, person'} --ar ${b.ar} --raw --sref ${STYLE} --v 9`;
const facts = (b) => (b.mat ? `재질 ${b.mat} · 뒤틀림이 시작된 자리 ${b.start} · 예전에는 ${b.was} · 버릇: ${b.habit}` : `${b.was} · 버릇: ${b.habit}`);

writeFileSync(new URL('../art/combat/prompts-bosses.md', import.meta.url), `# 새 보스 대열 전투 그림 · 대기 ${BOSSES.length}장

이 파일은 \`node scripts/gen-boss-prompts.mjs\`가 만든다. 손으로 고치지 말고 스크립트를 고친다. 적는 법은 [미드저니 프롬프트 적는 법](../midjourney-guide.md), 보스 결정은 [남서 문서](../../docs/southwest.md) "새 보스"에 있다.

보스 이름·재질·예전 일·자리는 **제안**이다(2026-12-30). 그림을 고르면서 바꿔도 된다.

## 쓰는 법

1. 상자 하나를 통째로 붙여 넣는다. 스타일 칸과 편집 칸은 비워 둔다. 화풍 주소가 글 끝에 있다.
2. **1번만 먼저 돌려 본다.** 화풍이 맞으면 나머지를 뽑는다.
3. 고를 때 볼 것: 왼쪽을 본다, 몸이 잘리지 않았다, 바닥과 그림자가 없다, 작게 줄여도 윤곽으로 알아본다, 빛나지 않는다(핵심 규칙 47).
4. 받은 이름을 지우지 말고 앞에 적힌 말만 붙여 \`art/combat/twisted/src/\`에 넣는다. 이름 속 작업 번호로 공격 그림 상자를 만든다.
5. 공격 그림은 대기 그림을 고른 뒤에 만든다. 고른 그림의 주소가 있어야 같은 몸으로 나온다.
6. 필드 도트도 고른 대기 그림을 보고 만든다.

${BOSSES.map((b, i) => `## ${i + 1}. ${b.name} → 받은 이름 앞에 \`${b.file}-\`

${b.seat} · ${facts(b)}

\`\`\`text
${box(b)}
\`\`\`
`).join('\n')}
# 도트를 먼저 정한 두 보스 · 대기 ${REDRAW.length}장

편집 칸에 적힌 파일(\`midas/art/bosses/\`)을 먼저 끌어 넣고 상자를 붙인다. 우리 파일이라 아직 인터넷 주소가 없어 이것만 손으로 넣는다. 스타일 칸은 비워 둔다.

${REDRAW.map((b, i) => `## ${BOSSES.length + i + 1}. ${b.name} → 받은 이름 앞에 \`${b.file}-\`

${b.seat} · 편집 칸: \`${b.ref}\`

\`\`\`text
${redraw(b)}
\`\`\`
`).join('\n')}`);
