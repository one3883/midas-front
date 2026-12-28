// 토벌대 네 사람의 대열 전투 그림 프롬프트를 만든다 → art/combat/prompts-party.md (적는 법: art/midjourney-guide.md)
//
// 대기 그림은 고른 초상화(art/portraits/src/new/<역할>-…)를 --edit으로 넣는다. 마을 사람의 전투 그림과 같은 방식이다(gen-battle-prompts.mjs).
// 고른 대기 그림을 이름 앞에 역할만 붙여 art/combat/idle/에 넣고 다시 돌리면, 그 그림을 넣은 공격 프롬프트가 나온다.
//
//   node scripts/gen-party-prompts.mjs
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const HERE = join(import.meta.dirname, '..');
const FACES = join(HERE, 'art/portraits/src/new'), IDLE = join(HERE, 'art/combat/idle');
const PARTY = [
  {
    role: '폭발', name: '메이브',
    who: 'petite adult woman wizard, looks about 20, dark brown bob with two longer side locks framing the face, big crimson eyes, large black pointed wizard hat with an orange-gold band, black cloak with gold trim over a knee-length red dress, black choker, dark stockings, brown leather boots, long wooden staff with a dull red orb, small black cat on her shoulder',
    idle: 'planting the staff upright on the ground with one hand, the other hand holding the edge of her cloak, chin raised, overconfident closed-mouth grin',
    attack: 'swinging the long wooden staff like a club with both hands in a clumsy full-body whack toward the right, the heavy orb end of the staff leading the blow, stepping hard onto the front foot, cloak and hat brim swinging behind her with the motion, gritted teeth, fierce open eyes',
    hit: 'her two-handed grip on the staff slipping, one hand still clutching it and the other flung up, wizard hat knocked askew but still on her head, the small black cat clinging to her shoulder with its claws',
    ar: '1:1', no: 'magic circle, sparks, dust, particles, magic effects, extra arms, second staff',
  },
  {
    role: '견습', name: '다프네',
    who: 'tall young woman knight, looks about 20, long golden blonde hair in a high ponytail tied with a black ribbon, long side-swept bangs, a thin braid at one side, clear blue eyes, white and gold plate armor with large rounded shoulder plates over a black high-necked outfit, armored skirt plates, armored steel boots, a large plain greatsword',
    idle: 'standing tall in front like a wall, greatsword held low in both hands with the tip near the ground, feet planted wide, calm dignified face',
    attack: 'swinging the greatsword in a huge stiff two-handed diagonal slash toward the right, slightly off balance, armored weight on the front foot, ponytail whipping behind her, fierce open eyes',
    hit: 'the greatsword still gripped in one hand but swung wide, the other armored forearm raised to guard, ponytail whipping forward',
    ar: '1:1', no: 'extra arms, second sword',
  },
  {
    role: '물', name: '아리아',
    who: 'cheerful young woman, looks about 20, very long bright sky-blue hair with one looped ring of hair on top held by a blue ball ornament, bright blue eyes, blue and white sleeveless outfit with a knee-length skirt, a yellow-green ribbon and a round green gem at the chest, detached blue and white sleeves, floating pale pink sash behind the shoulders, tall blue boots, a staff with a pink flower bud tip',
    idle: 'standing proudly with one hand on her hip and the staff held upright in the other, proud closed-mouth smile',
    attack: 'sweeping the staff toward the right, a wide splash of clear plain water flying from the staff to the right, long hair swinging behind her, confident open eyes',
    hit: 'the staff still gripped in one hand but swung wide, the free hand flung up, mouth open in a yelp, sash and long hair thrown back',
    ar: '1:1', no: 'extra arms, blue light',
  },
  {
    role: '꾀', name: '카스퍼',
    who: 'ordinary young man, looks about 20, short messy brown hair, green eyes, short dark green cloak over a white collared shirt and a black vest with gold trim, dark trousers, brown leather boots, a short plain sword, a bow across his back',
    idle: 'standing slightly hunched and wary, short sword held low in one hand, the other hand hidden behind his back, dry sly half smile',
    attack: 'darting in low to the right with a quick one-handed sword thrust, the other hand flinging a handful of sand toward the right, green cloak trailing behind him, focused open eyes',
    hit: 'the short sword still gripped in one hand but swung wide, the free hand flung up, bow still on his back, green cloak thrown back',
    ar: '1:1', no: 'extra arms, second sword',
  },
];

const STYLE = 'heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements';
const pick = (dir, role) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.startsWith(`${role}-`) && f.endsWith('.png')).at(-1) : undefined);
/** 받은 이름 속 작업 번호와 몇째 그림인지로 미드저니 주소를 만든다 */
const url = (file) => {
  const m = file.match(/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})_(\d)/);
  if (!m) throw new Error(`작업 번호가 없다: ${file}`);
  return `https://cdn.midjourney.com/${m[1]}/0_${m[2]}.png`;
};
const tail = (ar, no, light, ref) => `${STYLE} --no pixel art, teal background, ground shadow, motion blur, text, chibi${light ? '' : ', glow'}, ${no} --ar ${ar} --raw --sref https://s.mj.run/_szD6LsqEug --edit ${ref} --v 8.2`;
const box = (s) => `\`\`\`text\n${s}\n\`\`\`\n`;

const idle = PARTY.map((p, i) => {
  const face = pick(FACES, p.role);
  if (!face) throw new Error(`초상화가 없다: ${p.role}`);
  return `**${i + 1}. ${p.name}** → 받은 이름 앞에 \`${p.role}-\`\n\n${box(`full body standing illustration from head to boots, three-quarter side profile facing right, take only the face, hair and clothes from the image and redraw the whole person in ink, adult body proportions, seven heads tall, ${p.who}, ${p.idle}, the whole weapon and both feet inside the frame, ${tail('11:16', p.no, false, url(face))}`)}`;
});
const attack = PARTY.map((p, i) => {
  const src = pick(IDLE, p.role);
  if (!src) return `**${i + 5}. ${p.name}** → 대기 그림을 고른 뒤 나온다\n`;
  return `**${i + 5}. ${p.name}** → 받은 이름 앞에 \`${p.role}공격-\`\n\n${box(`full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair, clothes and weapon, ${p.who}, ${p.attack}, dynamic action pose, the whole weapon and both feet inside the frame, ${tail(p.ar, p.no, p.light, url(src))}`)}`;
});
const HIT_POSE = 'recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot'; // 다른 출연진과 같은 자세 (gen-attack-prompts.mjs)
const hit = PARTY.map((p, i) => {
  const src = pick(IDLE, p.role);
  if (!src) return `**${i + 9}. ${p.name}** → 대기 그림을 고른 뒤 나온다\n`;
  const pose = p.hit.includes('mouth open') ? HIT_POSE.replace(' and teeth gritted', '') : HIT_POSE;
  return `**${i + 9}. ${p.name}** → 받은 이름 앞에 \`${p.role}피격-\`\n\n${box(`full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair, clothes and weapon, ${p.who}, ${pose}, ${p.hit}, the whole weapon and both feet inside the frame, ${tail(p.ar, `${p.no}, blood, wounds, attacker`, false, url(src))}`)}`;
});

/** 기술마다 따로 그리는 그림. same은 대기 그림에서 그대로 둘 것(무기가 바뀌는 동작은 무기를 뺀다) */
const SKILLS = [
  { role: '꾀', name: '카스퍼 · 활쏘기', file: '꾀활', same: 'face, hair and clothes', drop: ', a short plain sword, a bow across his back',
    act: 'standing in a steady side-on archer stance, a plain wooden longbow raised toward the right and drawn to full bow, bowstring pulled back to his cheek, one plain arrow nocked and pointing right, one eye narrowed along the arrow, cool focused face, short sword sheathed at his belt, green cloak swept back', no: 'glow, second bow, extra arrows in hand, extra arms, broken bowstring' },
  { role: '꾀', name: '카스퍼 · 기력 끌어올리기', file: '꾀기력', same: 'face, hair and clothes', drop: ', a short plain sword', light: true,
    act: 'boosting his own strength, feet planted wide, one clenched fist held up in front of his chest, the back of that fist coated in pale yellow-green translucent wax that shines from within and melts into rising light, thin streaks of pale green light spiraling up around his whole body, hair and green cloak lifted by the upward draft, short sword sheathed at his belt, sharp confident half smile', no: 'magic circle, fire, extra arms' },
  { role: '견습', name: '다프네 · 단단해져서 막기', file: '견습막기', same: 'face, hair, clothes and weapon', drop: '', light: true,
    act: 'bracing in a low immovable guard, the greatsword held flat and sideways in front of her as a shield, one hand on the grip and the other palm pressed against the flat of the blade, the skin of her cheek, neck and jaw hardened into dark hammered iron with a dull metal sheen, thin orange light glowing along the edges where skin turns to iron, a burst of small sparks where an unseen blow lands on the blade from the right, thrilled flushed grin with clenched teeth', no: 'extra arms, second sword, shield, helmet, attacker' },
  { role: '물', name: '아리아 · 부채 물놀이 회복', file: '물회복', same: 'face, hair and clothes', drop: ', a staff with a pink flower bud tip', light: true,
    act: 'performing a graceful festival fan dance, standing on one leg with the other knee raised, both arms spread wide, an open white and blue folding fan in each hand, a tall arching fountain of clear sparkling water springing from the top of each fan, soft pale blue light inside the water, ribbons of water curving around her and a fine mist of shining droplets falling, a few pink flower petals drifting in the spray, long hair and pink sash swirling, delighted proud smile', no: 'staff, magic circle, extra arms, third fan' },
  { role: '물', name: '아리아 · 빛나는 주먹', file: '물주먹', same: 'face, hair and clothes', drop: ', a staff with a pink flower bud tip', light: true,
    act: 'lunging far forward to the right with a huge full-body straight punch, the leading fist wrapped in a blinding white and blue flash of light with swirling water trailing back along her arm, sharp rays bursting from the knuckles to the right, the other fist pulled back at her hip, front knee deeply bent, back leg stretched out, long hair and pink sash streaming behind her, shouting with a fierce determined face', no: 'staff, weapon, magic circle, extra arms, boxing gloves' },
  { role: '폭발', name: '메이브 · 빛가루 모으기', file: '폭발모으기', same: 'face, hair, clothes and weapon', drop: '', light: true,
    act: 'gathering all her power, feet planted wide, the staff raised high and slanted toward the right in one hand, the other hand spread open in front of her, her fingers and sleeve edges dissolving into countless burning grains of crimson and gold light, the grains spiraling up around her body and packing into one small blinding sphere at the tip of the staff, cloak and hair whipped upward by the rising wind, hat brim bent back, crimson eyes shining, wild overjoyed grin', no: 'magic circle, runes, extra arms, second staff' },
];
const skill = SKILLS.map((k, i) => {
  const src = pick(IDLE, k.role), p = PARTY.find((x) => x.role === k.role);
  if (!src) return `**${i + 13}. ${k.name}** → 대기 그림을 고른 뒤 나온다\n`;
  if (k.drop && !p.who.includes(k.drop)) throw new Error(`생김새 글에 없다: ${k.drop}`);
  return `**${i + 13}. ${k.name}** → 받은 이름 앞에 \`${k.file}-\`\n\n${box(`full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same ${k.same}, ${p.who.replace(k.drop, '')}, ${k.act}, dynamic action pose, the whole body and both feet inside the frame, ${tail('1:1', k.no, true, url(src))}`)}`;
});

// 한 방은 오려 쓰지 않고 전투 칸을 가득 채우는 장면 한 장이다 (오프닝 화풍의 party-blast는 전투 그림과 먹선이 달라 쓰지 않는다)
const blastSrc = pick(IDLE, '폭발');
const scene = !blastSrc ? '**19. 메이브 · 한 방 장면** → 대기 그림을 고른 뒤 나온다\n' : `**19. 메이브 · 한 방 장면** → 받은 이름 앞에 \`폭발장면-\`\n\n${box(`epic ultra wide side view battle illustration, on the far left the same person as in the image with the same face, hair, clothes and weapon, ${PARTY.find((p) => p.role === '폭발').who}, seen full body from the side facing right, thrusting her staff toward the right with one arm, leaning hard into the wind, cloak and hair torn back to the left, mouth wide open in a triumphant shout, her face lit white and crimson by the blast, on the right two thirds of the picture one colossal explosion of crimson, orange and white-gold light erupting from the ground, a blinding white core, a towering pillar of fire splitting dark clouds into a ring, a shockwave ring tearing up earth and rocks, countless burning grains of light raining down, a few small black monster silhouettes swallowed by the light, dark autumn wasteland, heavy black ink outlines, gritty dark fantasy anime art style, deep black shadows, strong contrast --no pixel art, text, chibi, frame, border, magic circle, runes, mushroom cloud, extra arms, second staff, white background --ar 21:9 --raw --sref https://s.mj.run/_szD6LsqEug --edit ${url(blastSrc)} --v 8.2`)}`;

writeFileSync(join(HERE, 'art/combat/prompts-party.md'), `# 토벌대 네 사람의 전투 그림

이 파일은 \`node scripts/gen-party-prompts.mjs\`가 만든다. 손으로 고치지 말고 스크립트를 고친다.

## 쓰는 법

1. 상자 하나를 통째로 붙여 넣는다. 스타일 그림과 초상화 주소가 글 끝에 있으므로 스타일 칸과 편집 칸은 비워 둔다. 그림이 안 들어가면 그 초상화를 편집 칸에 끌어 넣고 글에서 \`--edit 주소\`만 지운다.
2. **1번 한 장만 먼저 돌려 본다.** 도트 그림이나 청록 배경이 따라오면 같은 상자를 다시 돌린다.
3. 고른 대기 그림은 미드저니가 준 이름을 지우지 말고 앞에 적힌 말만 붙여 \`art/combat/idle/\`에 넣는다. 스크립트를 다시 돌리면 5~8번 공격 상자가 나온다.
4. 공격 그림은 \`art/combat/attack/\`에 이름 앞에 적힌 말을 붙여 넣는다. 왼쪽을 보고 나오면 다시 뽑지 말고 이름 끝에 \`_L\`을 붙인다.

## 고를 때

- 오른쪽을 보는가. 발끝과 무기가 잘리지 않았는가. 발밑에 그림자가 없는가
- 옆 마을 사람 그림과 키와 먹선이 어울리는가. 머리가 크면 버린다
- 대기·공격·피격 그림에 빛나는 데가 없는가

## 대기 그림 (4장)

${idle.join('\n')}
## 공격 그림 (4장)

${attack.join('\n')}
## 피격 그림 (4장)

공격 그림과 같은 폴더에 앞에 적힌 말을 붙여 넣는다.

${hit.join('\n')}
## 기술 그림 (7장)

공격 그림과 같은 폴더에 앞에 적힌 말을 붙여 넣는다. 빛은 몸을 바꾸는 기술이라 난다. 19번만 배경까지 있는 장면이라 오리지 않고 전투 칸을 가득 채운다.

${skill.join('\n')}
${scene}`);
console.log('art/combat/prompts-party.md');
