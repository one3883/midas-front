// 지금 뽑을 초상화와 컷씬의 미드저니 프롬프트를 만든다 → art/prompts-now.md
//
// 상자 하나를 통째로 붙이면 되게, 스타일 그림(--sref)과 인물 참고 그림(--edit)의 주소를 글 끝에 함께 적는다.
// 적는 법과 까닭은 art/midjourney-guide.md.
//
// 고른 초상화는 미드저니가 준 이름 앞에 부르는 말만 붙여 art/portraits/src/new/에 둔다. 예: 폭발-sdf_young_woman_…_<작업번호>_2.png
// 그 뒤 이 스크립트를 다시 돌리면, 이름 속 작업 번호로 그림 주소를 만들어 그 사람이 나오는 컷씬에 넣는다.
//
//   node scripts/gen-story-prompts.mjs
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = join(dirname(fileURLToPath(import.meta.url)), '..');
const PICKED = join(HERE, 'art/portraits/src/new');
const REPO = 'https://raw.githubusercontent.com/one3883/midas-front/main/midas/art';

/** 화풍 그림. 초상화는 샤를로트 초상화(사용자가 초상화를 뽑을 때 늘 쓰던 그림, 2026-12-28 결정), 컷씬은 먹선 */
const FACE_STYLE = 'https://s.mj.run/Yuqep8B2IXE';
const INK_STYLE = 'https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk';
/** 잘 나온 오프닝 그림. 장면의 빛과 장소가 비슷한 것을 화풍 그림의 첫째로 넣는다 (2026-12-28 사용자 요청) */
const mj = (id, n) => `https://cdn.midjourney.com/${id}/0_${n}.png`;
const OPENING = {
  cheer: mj('67f15277-ea99-4a85-9e93-477227915b7e', 2), // 따뜻한 등불 아래 식탁
  cup: mj('922ddc3e-c7bd-481e-a625-ca591b7a0623', 0), // 돌방의 등불 하나
  market: mj('0140a23b-e003-4ad8-8599-41103f47a285', 1), // 붐비는 가게
  judgment: mj('6c1e3b40-53ea-4cff-8a01-ae16580658ad', 1), // 낮의 마당과 사람들
  flight: mj('3483cd12-27b0-4ad3-afdf-baaa7cfed3ec', 0), // 달밤, 크게 움직이는 몸
  river: mj('0985a774-c64e-4949-86e3-45d4650fcda8', 2), // 아주 넓은 풍경
  arm: mj('dbce78ce-3a5f-4f56-aae9-677e1e418309', 0), // 비 오는 밤의 싸움
  house: mj('ca162779-1f5e-4ce8-a9c7-c0a7985da120', 0), // 고요한 새벽
};
/** 새로 그릴 때와, 참고 그림을 넣어 고칠 때의 버전 */
const DRAW = '--v 9', EDIT = '--v 8.2';

const FACE = 'anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery';
const FACE_NO = '--no glow, sparkles, butterflies, text, frame, scenery';
// 오프닝 그림을 뽑을 때 쓴 말 그대로 (받은 PNG 속에 적혀 있다)
const INK = 'thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching';
const INK_NO = '--no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs';

/** 고른 초상화의 주소. 아직 없으면 undefined */
const files = existsSync(PICKED) ? readdirSync(PICKED) : [];
const picked = (name) => urlOf(files.find((f) => f.normalize('NFC').startsWith(`${name}-`)));
function urlOf(file) {
  if (!file) return undefined;
  const m = file.match(/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})_(\d)(?: \(\d+\))?\.\w+$/);
  if (!m) throw new Error(`${file}: 이름에 미드저니 작업 번호가 없다. 받은 이름을 지우지 말고 앞에만 부르는 말을 붙인다`);
  return `https://cdn.midjourney.com/${m[1]}/0_${m[2]}.png`;
}

/** 주인공 얼굴의 기준: 오프닝 "찻잔과 선생님" */
const OPENING_FACE = `${REPO}/story/intro-cup.webp`;
/** 새 주인공 초상화의 바탕이 된 옛 초상화. 파일은 새 그림으로 바뀌었으므로 옛 커밋의 주소를 쓴다 */
const HERO_NOW = 'https://raw.githubusercontent.com/one3883/midas-front/e645494d/midas/art/portraits/src/player.png';
/** 새로 뽑는 초상화에 모두 붙인다. 화풍 그림을 따라 도트가 굵어서 눈과 입이 뭉개지지 않게 따로 적는다 */
const CLEAR = 'coarse chunky pixels, big clean fully open matching anime eyes looking at the viewer, no shadow over the eyes';
const ARM_BODY = 'https://cdn.midjourney.com/4b600625-bd4f-4fd8-8756-edb4938e5c86/0_2.png';

/** 인물: look = 글로 쓰는 생김새, ref = 참고 그림(새로 고른 초상화가 먼저), was = 지금 게임에 있는 그림 */
const cast = (ko, look, was) => ({ ko, look, ref: picked(ko) ?? was });
const WHO = {
  // 미카는 오른팔을 잃기 전, mikaArm은 돌 팔이 달린 뒤. 초상화를 고르면 둘 다 그 얼굴을 쓰고, 초상화에 없는 팔(arm)은 전투 그림에서 가져온다
  mika: cast('미카', 'a nineteen-year-old young man with messy black hair and plain dark clothes', OPENING_FACE),
  mikaArm: { ko: '미카(돌 팔)', look: 'a nineteen-year-old young man with messy black hair and a torn dark shirt whose right arm is a huge living limb of cracked dark slate-grey clay plates over raw red muscle with thick clay claws', ref: picked('미카') ?? ARM_BODY, arm: picked('미카') && ARM_BODY },
  clara: cast('클라라', 'a nineteen-year-old young woman with short messy pink hair tied in two small bunches with dark grey ribbons and a red hooded shawl', `${REPO}/portraits/src/clara.png`),
  charlotte: cast('샤를로트', 'a young woman with very long straight navy blue hair and a white hooded cloak with blue trim', `${REPO}/combat/heroine-idle.png`),
  blast: cast('폭발', 'a slim young woman wizard in a big floppy black pointed hat with an orange band, short dark brown hair with two long side locks, a black cloak with a gold edge over a short red dress and black boots'),
  squire: cast('견습', 'a tall young woman knight with a long golden ponytail and battered white and gold armor'),
  water: cast('물', 'a young woman with very long sky-blue hair tied into one loop on top, a blue and white dress with detached sleeves'),
  trick: cast('꾀', 'a young man with messy brown hair and a short dark green cloak over a white shirt'),
  // 막 떨어진 날의 차림. 원작 1화처럼 운동복이다
  trickNew: { ko: '꾀', look: 'a skinny young man with messy brown hair in a muddy dark green zip-up tracksuit' },
  // 돌 팔을 망토로 가린 미카
  mikaCloak: { ko: '미카', look: 'a young man with messy black hair and a torn black hooded cloak that completely hides his right arm' },
  seer: cast('점술사', 'a young woman fortune teller in a deep rose pink hood over teal hair with a green and violet shawl'),
  cat: cast('고양이탈', 'a stout traveling merchant wearing a large carved wooden cat mask tied with a cord, a red vest over a cream shirt, human hands'),
};
/** 옛 담임 철의 기사는 참고할 얼굴 그림이 없어 글로만 맞춘다 */
const KNIGHT = 'a tall stern man with short black hair in a long dark blue coat';

/** 초상화 한 장 */
const faces = {
  hero: [
    // 얼굴 기준은 오프닝이고 팔은 보이지 않아도 된다 (2026-12-28 사용자 결정).
    // 옆얼굴 먹선 그림만 주고 정면 도트로 바꾸게 했더니 얼굴이 무너졌다. 그래서 정면 도트인 지금 초상화를 바탕으로 고친다
    { ko: '주인공', name: '미카', edit: [HERO_NOW, OPENING_FACE], text: 'Edit the first image. Keep its front-facing pose, clean face proportions, pixel art style and plain teal background. Change only these things: his hair becomes the messy tousled layered black hair of the black-haired young man in the second image, his clothes become that man\'s black hooded cloak over a dark blue high-collared shirt, the cloak covers both shoulders so the mechanical arm is completely gone, remove the sweat, calm tired eyes, relaxed closed mouth. Only one person, do not add the pink-haired girl' },
  ],
  party: [
    // 사용자가 잘 나왔다고 고른 글이다 (2026-12-28). 고른 그림을 --edit으로 다듬는 글은 결과가 나빠서 버렸다
    { ko: '폭발 (마법사 부부의 딸)', name: '폭발', clear: false, text: 'petite adult woman wizard, looks about 20, dark brown bob with two longer side locks framing the face, big crimson eyes, large black pointed wizard hat with an orange-gold band, black cloak with gold trim over a red dress, black choker, long wooden staff with a red orb beside her, small black cat on her shoulder, dramatic overconfident grin' },
    { ko: '견습 (영주의 딸)', name: '견습', text: 'tall young woman knight, looks about 20, long golden blonde hair in a high ponytail tied with a black ribbon, long side-swept bangs, a thin braid at one side, clear blue eyes, white and gold plate armor with large rounded shoulder plates over a black high-necked outfit, greatsword hilt behind one shoulder, dignified face with flushed cheeks and a small closed-mouth smile' },
    { ko: '물 (제 재질이 대단하다고 믿는 사람)', name: '물', text: 'cheerful young woman, looks about 20, very long bright sky-blue hair with one looped ring of hair on top held by a blue ball ornament, bright blue eyes, blue and white sleeveless outfit with a yellow-green ribbon and a round green gem at the chest, detached blue and white sleeves, floating pale pink sash behind the shoulders, holding a staff with a pink flower bud tip, proud closed-mouth smile' },
    { ko: '꾀 (보잘것없는 재질로 찍힌 젊은이)', name: '꾀', text: 'ordinary young man, looks about 20, short messy brown hair, green eyes, short dark green cloak over a white collared shirt and a black vest with gold trim, small sword hilt at his side, bow across his back, dry sly half smile' },
  ],
  fresh: [
    { ko: '점술사 (게임에 있음)', name: '점술사', text: 'young woman fortune teller, looks about 20, long teal hair under a deep rose pink hood with thin gold trim, violet eyes, green and violet layered shawl, thin gold bracelets, both hands around a clear crystal ball in front of her chest, knowing closed-mouth smile' },
    { ko: '고양이 탈 상인 (게임에 있음)', name: '고양이탈', clear: false, text: 'traveling merchant wearing a large painted wooden cat mask that covers the whole face, clearly a crafted mask with visible carved seams and a tied cord, human neck and human hands visible, stout build, red vest over a cream shirt, gold earrings hanging from the mask, one hand raised in greeting' },
    { ko: '음유시인 (아직 안 만듦)', name: '음유시인', text: 'cheerful young man bard, looks about 20, wavy auburn hair, hazel eyes, wide purple hat with a long white feather, green doublet with gold buttons, wooden lute held against his chest, playful closed-mouth smile' },
    { ko: '무희 (아직 안 만듦)', name: '무희', text: 'lively young woman dancer, looks about 20, long golden hair pinned with a red ribbon and a small red flower, amber eyes, modest red bodice over a cream blouse, violet sash, thin bronze bracelets, one hand raised beside her cheek, warm closed-mouth smile' },
    { ko: '수녀 (아직 안 만듦)', name: '수녀', text: 'gentle young woman nun, looks about 20, pale ash blonde hair under a plain pale grey veil, soft grey eyes, cream habit with a plain rope belt, no symbols, no jewelry, hands folded below her chin, quiet closed-mouth smile' },
  ],
};

const w = WHO;
/** 컷씬. {이름}은 인물의 생김새로 바뀐다. glow: 몸이 바뀌는 장면이라 빛이 나는 것이 맞다 (규칙 47) */
const scenes = {
  redo: [
    ['iron-hand-flesh', '선생님의 손 · 사람 손 (고르면 이름 앞에 `손-`)', ['mika'], `a medieval classroom, close view of a teacher's raised human right hand with only the index finger pointing up, dark blue sleeve, in the right foreground the profile of {mika} as a student watching, dark green chalkboard behind`],
    ['clara-twist-glow', '하늘빛으로 갈라지는 순간', ['clara'], 'a cramped stone cellar at night, {clara} kneeling on the floor, a thin line cut on her palm, intense sky-blue light bursting from cracks spreading over her arm and cheek as they split into dark grey clay plates, head thrown back mid-scream, a tall man in a dark coat stepping back in the shadows', true],
    ['clara-twist-beast', '빛이 꺼진 뒤', ['mika'], 'the same stone cellar gone dark, a twisted beast of overlapping dark slate-grey clay plates crouching low on all fours, a torn red hooded shawl on its shoulders and a dark grey ribbon tangled in a tuft of pink hair, faint vapor from vents on its back, dull blank eyes, {mika} with an empty bandaged right sleeve chained in the foreground seen from behind'],
    ['clara-bind-chains', '쇠사슬로 감는다', ['mikaArm'], `dramatic close shot in a stone cellar, ${KNIGHT} stretching a softened iron chain like hot wax with a brief rusty red glint, winding it around the right shoulder of {mikaArm}, who grits his teeth in pain, a tattered red shawl and a dark grey ribbon caught in the coils`, true],
    ['clara-bind-arm', '묶인 오른팔', ['mikaArm'], 'close-up in a cold dim cellar, {mikaArm}, staring in shock at his new hand as it slowly curls by itself, bands of warped iron chain around the shoulder, a dark grey hair ribbon tied around the clay wrist, behind him the blurred silhouette of a tall man in a long coat walking to the stairs'],
    ['classmate-rescue', '반 친구가 끼어든다', ['charlotte'], 'dusk in a medieval village street, {charlotte} gripping a long lock of her own hair that hardens into a straight white blade with a short white flash, blocking a bandit\'s sword above a fallen young man, wind in her cloak, calm cold eyes', true],
  ],
  // 네 사람을 한 줄로 세우지 않는다: 빛은 한 곳에서만, 앞에 검은 그림자, 사람마다 거리와 보는 쪽을 다르게
  party: [
    ['quest-board', '의뢰 게시판 앞, 아침', ['blast', 'squire', 'water', 'trick'], 'inside a dark timber tavern in the early morning, one hard shaft of pale window light cuts across a huge wooden notice board crowded with crooked blank parchment, {blast} has climbed onto a stool and slaps the highest sheet while looking back with a wild grin, {squire} bends close to the sheet beside her, further back {water} leans on a beam with crossed arms and looks away, in the black foreground {trick} sits slumped on a bench seen from behind, holding his head, a black cat asleep next to an empty mug, heavy beams, barrels, hanging lantern', 'cheer'],
    ['party-gate', '남문을 나서는 네 사람', ['blast', 'squire', 'water', 'trick'], 'extreme wide shot from inside a huge dark gate tunnel, the black arch frames a pale dawn road running toward autumn hills, four small figures walk away from the viewer with long shadows stretching back, far ahead {blast} throws one arm toward the hills with a black cat running beside her, behind her {squire} carries a greatsword on her shoulder, then {water} stretches with a huge yawn, last {trick} looks back over his shoulder, a guard asleep on his spear as a black silhouette in the foreground', 'house'],
    ['party-shield', '맞을수록 단단해지는 견습', ['squire', 'trick'], 'violent low angle shot in an autumn forest, a gigantic brown bear fills the upper half of the frame and slams both paws down, under it {squire} blocks with crossed forearms that have turned into dark hammered iron with a dull red light at the edges, her boots digging trenches in the mud, laughing through clenched teeth, her sword lying far away in the grass, small in the background {trick} shouts with his hands on his head, flying mud and leaves, speed lines, dynamic diagonal composition', 'arm', true],
    ['party-fountain', '머리카락 한 올의 분수', ['water', 'squire', 'trick'], 'wide low angle shot in an autumn forest clearing, {water} stands on a rock with one arm thrust up, a single strand of her hair has become a roaring column of clear water that bursts against the treetops and crashes down everywhere, she laughs proudly, below her {squire} sits soaked in a puddle and stares at her own healed hand, in the dark foreground {trick} stands drenched and motionless with water pouring off his hair, a wet black cat leaping out of the frame, hard sunlight through the falling water', 'judgment'],
    ['party-blast-1', '한 방 1 · 모으는 순간', ['blast'], 'epic extreme wide shot at dusk, {blast} stands small on the black rim of an enormous crater seen from behind, cloak and hat torn upward by the wind, her whole body burning with crimson and gold light, countless grains of light stream from her across the sky into one huge spiraling sphere, a colossal dark beast rises from the crater floor under it, three tiny figures run for their lives along the rim, everything else in solid black shadow', 'flight', true],
    ['party-blast-2', '한 방 2 · 터지는 순간', [], 'epic extreme wide shot, one colossal white and crimson explosion fills an enormous crater at dusk, a pillar of fire and smoke splits the clouds into a ring, the shockwave bends the autumn forest flat, on the black rim the tiny silhouette of a woman in a pointed wizard hat falls backwards with her arms open, three small silhouettes crouch behind a rock, long black shadows racing toward the viewer', 'river', true],
    ['party-carry', '머리 위로 들고 돌아오는 저녁', ['trick', 'blast', 'squire', 'water'], 'wide side view on a ridge road at sunset, figures almost black against a huge orange sky, {trick} trudges with both arms stretched straight up, carrying {blast} who lies flat on her back on his raised palms, limp arms and hair hanging down, smiling with closed eyes, a few steps behind {squire} limps happily covered in bruises and {water} drags her feet, a black cat walks in front, the walls of a medieval town far below', 'house'],
    ['party-inn-night', '여관의 밤', ['blast', 'trick', 'water', 'squire'], 'crowded timber tavern at night lit by one hanging lantern, in the center {blast} is slumped limp in a chair with her hat over one eye while {trick} pushes a spoon of stew into her mouth with a tired face, behind them {water} stands on the table roaring with a raised mug, {squire} rolls up a sleeve to show a bruise to laughing villagers, a black cat runs off with a fish across the dark foreground, big black shadows on the beams', 'cheer'],
  ],
  arrival: [
    ['farm-work', '주인공 밭에서 일하는 두 사람', ['trickNew', 'water', 'mikaCloak'], 'late afternoon in an abandoned field inside a high black city wall, low orange sun from the left, a crumbling thatched cottage with a broken blue door, tree stumps, stones and weeds, an old stone well, in the middle {trickNew} leans his whole weight on a rope tied to a stubborn stump, exhausted and complaining loudly over his shoulder, next to him {water} has dropped to her knees in the mud, wailing with big comic tears and holding up her blistered hands, a hoe lying beside her, her dress splashed with mud, in the black foreground {mikaCloak} sits on the edge of the well seen from behind, watching them in silence, long hard shadows across the field, funny and miserable mood', 'house'],
    ['party-fall', '미다스에 떨어지는 두 사람', ['trickNew', 'water'], 'dynamic high angle shot far above the clouds at dawn, two people tumble out of a round tear of white light in the sky, {trickNew} falls head first with his arms flailing and a face of pure regret, {water} clings to his leg screaming and crying, her long hair and pink sash streaming upward, far below them a small medieval walled town and an endless river as wide as a sea with bands of dull purple, teal and old gold, speed lines, huge sense of height, dramatic diagonal composition', 'flight', true],
  ],
  town: [
    ['fortune-teller', '광장의 점술사', ['seer', 'mikaArm'], 'dusk in an empty stone plaza, a single candle lights the inside of a small dark tent, {seer} leans over a crystal ball with a knowing half smile, across the table in the black foreground {mikaArm}, seen from behind, his tired face reflected upside down in the ball, a dry fountain and dark roofs outside the tent flap', 'cup'],
    ['cat-mask-merchant', '고양이 탈 상인의 짐수레', ['cat'], 'noon in a medieval plaza, a covered wagon throws a hard black shadow, inside the shadow {cat} sits cross-legged on a rug among bottles, bracelets and old blades, both hands spread in welcome, only the carved grin of the mask caught by the sunlight, curious villagers in the bright foreground keep a small distance, seen from behind', 'market'],
    ['carry-to-physician', '쓰러진 이웃을 들고 의원으로', ['mikaArm'], 'rainy night in a narrow medieval street, low angle, {mikaArm}, runs toward the viewer with both arms stretched up, carrying an unconscious villager lying flat on his raised palms, behind him one lit doorway where a figure lifts a lantern, long yellow reflections on wet cobblestones, everything else in solid black', 'arm'],
  ],
};

const out = [];
const box = (s) => out.push('```text', s, '```', '');
let no = 0;

function face(f) {
  out.push(`**${++no}. ${f.ko}** → 받은 이름 앞에 \`${f.name}-\``, '');
  box(f.edit
    ? `${f.text}${f.bright ? '' : ', cool muted palette'}, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, flat plain muted teal background, no scenery ${FACE_NO} --ar 1:1 --raw --sref ${FACE_STYLE} --sw 150 --edit ${f.edit.join(' ')} ${EDIT}`
    : `${f.text}, ${f.clear === false ? '' : `${CLEAR}, `}${FACE} ${FACE_NO} --ar 1:1 --raw --sref ${FACE_STYLE} --sw 250 ${DRAW}`);
}

/** 지금 있는 컷씬을 바꿀 때 첫째로 넣을 오프닝 그림 (없으면 돌방의 등불) */
const REDO_STYLE = { 'classmate-rescue': 'flight', 'iron-hand-flesh': 'judgment' };

/**
 * 컷씬 한 장. 오프닝처럼 참고 얼굴 없이 글과 화풍 그림만으로 새로 뽑는다.
 * 고른 초상화를 넷씩 --edit으로 넣어 보니 얼굴은 닮지만 종이 인형처럼 한 줄로 서고 화풍이 죽었다 (2026-12-28).
 */
/** 고른 장면에서 고칠 곳만 손보는 글. 오프닝도 장면을 v9로 뽑고 이렇게 다듬었다 */
const FIX = {
  'farm-work': [mj('1c85e8c6-112c-4bce-9316-84510e14e6b1', 3), 'Edit this image. Change only these things. 1. Remove the crumpled green paper with scribbles at the bottom edge and fill the spot with bare dirt and grass. 2. The ring of stones the cloaked man sits on in the foreground becomes a low straight broken stone wall, not a well. Only the well with the wooden crank in the background remains. Keep everything else exactly the same: the composition, all poses, faces, clothes, the light, thick black ink outlines, flat hard-edged colors, solid black shadows'],
  'party-gate': [mj('e5ebdcbd-fb5f-4327-84b1-9c5ffadd799d', 3), 'Edit this image. Change only these things. 1. Remove the pale transparent smudges over the right side of the stone arch and at the foot of the arch on both sides, and draw clean dark stone blocks and dry grass there. 2. The woman with long blue hair has normal round human ears hidden under her hair, no pointed ears. Keep everything else exactly the same: the composition, all poses, faces, clothes, the light, thick black ink outlines, flat hard-edged colors, solid black shadows'],
  'party-fall': [mj('5897d2dc-f650-45fe-adc0-bd2649bacc8d', 2), 'Edit this image. Change only these things. 1. The woman has exactly two legs and two feet in blue boots, and the man has exactly two legs and two feet in sneakers. Remove every extra shoe and foot at the upper right. 2. The man wears a plain dark green zip-up tracksuit with two thin white stripes on the sleeves and legs, no belt and no bag. 3. The woman is crying with big tears flying off her cheeks. Keep everything else exactly the same: the composition, all poses, the light, thick black ink outlines, flat hard-edged colors, solid black shadows'],
  'quest-board': [mj('cd8d14b2-7ab4-438f-b220-511e06c33d54', 0), 'Edit this image. Change only these things. 1. Every sheet of paper on the wall is completely blank old parchment, no writing and no lines. 2. The woman in the pointed hat: a wild confident grin instead of the scared face, eyes on the sheet under her hand, two long dark brown side locks hanging down past her chin. 3. Her clothes: a short bright red dress with a gold trimmed collar instead of the red trousers, black stockings and brown boots, a black cloak with a thin gold edge. Keep everything else exactly the same: the composition, her pose on the stool, the hat, the other three people, the sleeping cat, the tavern, the light, thick black ink outlines, flat hard-edged colors, solid black shadows'],
};

function scene([id, ko, who, text, style, light]) {
  if (style === true) [style, light] = [undefined, true];
  const like = OPENING[style ?? REDO_STYLE[id] ?? 'cup'];
  const body = text.replace(/\{(\w+)\}/g, (_, k) => {
    if (!w[k] || !who.includes(k)) throw new Error(`${id}: 인물 ${k}가 목록에 없다`);
    return w[k].look;
  });
  out.push(`**${++no}. ${ko}** → \`${id}.webp\``, '');
  const people = who.length > 1 ? 'natural adult proportions, relaxed natural poses, faces turned in different directions, nobody looks at the viewer, ' : '';
  box(`dark fantasy comic book illustration, ${body}, ${people}${INK} ${light ? INK_NO : `${INK_NO}, glowing eyes, glowing body`} --ar 16:9 --raw --sref ${like} ${INK_STYLE} ${DRAW}`);
  if (FIX[id]) {
    out.push(`**${no}-1. ${ko} · 고른 그림 다듬기**`, '');
    box(`${FIX[id][1]} ${INK_NO} --ar 16:9 --raw --sref ${INK_STYLE} --edit ${FIX[id][0]} ${EDIT}`);
  }
}

out.push('# 지금 뽑을 그림 · 초상화와 컷씬', '',
  '이 파일은 `node scripts/gen-story-prompts.mjs`가 만든다. 손으로 고치지 말고 스크립트를 고친다. 적는 법은 [미드저니 프롬프트 적는 법](midjourney-guide.md).', '',
  '## 쓰는 법', '',
  '1. 상자 하나를 통째로 붙여 넣는다. 스타일 그림과 인물 참고 그림의 주소가 글 끝에 들어 있으므로 스타일 칸과 편집 칸은 **비워 둔다**.',
  '2. **토벌대 2~5번은 사용자가 잘 나왔다고 고른 글이다.** 마음에 드는 얼굴이 없으면 글을 고치지 말고 같은 상자를 다시 돌린다. 그림이 안 들어가면 주소를 새 탭에서 열어 그 칸에 끌어 넣고, 글에서 그 주소만 지운다.',
  '3. **초상화를 먼저 고른다.** 고른 그림은 미드저니가 준 이름을 지우지 말고 앞에 적힌 말만 붙여(`폭발-sdf_…_2.png`) `art/portraits/src/new/`에 넣는다.',
  '4. 컷씬은 얼굴 참고 없이 뽑는다. 장면이 마음에 드는 것을 먼저 고르고, 얼굴이 많이 다르면 그때 고른 초상화로 얼굴만 맞춘다.',
  '5. 컷씬 원본은 `art/story/src/`(git 밖), 게임용은 `art/story/<이름>.webp`로 줄인다. 이미 있는 이름이면 파일만 바꾸면 게임에 바로 나온다. 새 이름은 `src/game/ui/storyArt.ts`에 더해야 나온다.', '',
  '# 초상화', '', '## 주인공', '',
  '얼굴은 오프닝에 나오는 주인공이고 한 장만 고른다(2026-12-28 사용자 결정). 옛 초상화(정면)를 바탕으로 머리와 옷을 오프닝 "찻잔과 선생님"에 맞춘 것이다. **2026-12-28에 고른 그림을 게임에 넣었다**(`art/portraits/src/player.png`). 다른 얼굴을 원할 때만 다시 뽑는다.', '');
faces.hero.forEach(face);
out.push('## 토벌대 네 사람', ''); faces.party.forEach(face);
out.push('## 새로 들어온 사람', ''); faces.fresh.forEach(face);
out.push('# 컷씬', '', '## 토벌대 (새 그림)', '');
scenes.party.forEach(scene);
out.push('## 마을 (새 그림)', ''); scenes.town.forEach(scene);
out.push('## 꾀와 물이 온 사연 (새 그림)', ''); scenes.arrival.forEach(scene);
out.push('## 지금 있는 컷씬 바꾸기', '',
  '오프닝 12장은 잘 나온 그림이고 새 컷씬의 화풍 기준이므로 다시 뽑지 않는다. 아래는 그 밖의 장면이다. 급하지 않다.', '');
scenes.redo.forEach(scene);

// 선생님의 손 나머지 셋: 구도가 똑같아야 하므로 첫 손 그림을 고쳐서 만든다
const hand = picked('손') ?? `${REPO}/story/iron-hand-flesh.webp`;
out.push('**선생님의 손 나머지 셋.** 네 장의 구도가 똑같아야 하므로 "사람 손" 그림을 고쳐서 만든다. 새로 고른 사람 손 그림을 `손-`을 붙여 같은 폴더에 넣고 스크립트를 다시 돌리면 그 그림을 고친다. 지금 주소는 게임에 있는 그림이다.', '');
for (const [id, ko, text] of [
  ['iron-hand-iron', '쇠 손', 'Replace only the raised hand with the same hand in the same pose turned into solid dark iron, dull metal surface, no light'],
  ['iron-hand-blade', '칼날이 된 손끝', 'Replace only the raised hand with the same hand in solid dark iron whose index finger has stretched into a slim straight blade, dull metal surface, no light'],
  ['iron-hand-revert', '살로 돌아오는 손', 'Replace only the raised hand with the same hand in the same pose, half covered by a cracked dark iron shell that is flaking off, normal human skin showing underneath, thin pale light along the cracks'],
]) {
  out.push(`**${++no}. ${ko}** → \`${id}.webp\``, '');
  box(`Edit this image. ${text}. Keep everything else exactly the same: the sleeve, the student, the chalkboard, the framing and the ink style ${INK_NO} --ar 16:9 --raw --edit ${hand} ${EDIT}`);
}

writeFileSync(join(HERE, 'art/prompts-now.md'), `${out.join('\n').trimEnd()}\n`);
console.log(`art/prompts-now.md: ${no}장, 고른 얼굴 ${files.filter((f) => /^[^-]+-sdf_/.test(f)).length}장`);
