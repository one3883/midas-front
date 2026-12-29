// 라그나·올리버의 초상화와, 라그나·올리버·샤를로트·주인공의 대열 전투 그림 프롬프트를 만든다 → art/combat/prompts-four.md (적는 법: art/midjourney-guide.md)
//
// 라그나는 고른 대기 그림으로 뽑는다(RAGNA). 올리버의 동작은 고른 대기 그림을 편집 칸에 직접 넣고
// 뽑는다(oliver). 샤를로트와 주인공은 main에 있는 대기 그림을 넣는다.
//
//   node scripts/gen-four-prompts.mjs
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const HERE = join(import.meta.dirname, '..');
const RAW = 'https://raw.githubusercontent.com/one3883/midas-front/main/midas/art/combat';
const SWORD = 'a colossal crude iron greatsword as long as he is tall and as wide as his chest, a thick heavy slab of dark battered iron with one plain cloth-wrapped grip';
const ARM = 'his right arm from the shoulder down is an oversized monstrous limb of cracked dark slate-black clay plates over red muscle fibers and tan cords, with small vents along the forearm and thick black claws, his left arm is a normal human arm';
const JET = (from) => `a violent jet of sky-blue clay spray and white steam bursting ${from}`;
const WHO = {
  라그나: { face: 'dangerous disreputable young drifter, back-alley brawler and gambler, looks about 20, wild unkempt jagged black hair falling unevenly around his face, low angry eyebrows, sharp narrow wolfish dark eyes with small pupils and tired dark circles underneath, gaunt cheeks, hard angular jaw, sun-browned skin, thick neck, heavy broad shoulders',
    wear: 'torn sleeveless dark charcoal shirt hanging open at the collar, worn brown leather harness across the chest, bandage wraps on both forearms, loose dark trousers, heavy scuffed leather boots' },
  올리버: { face: 'handsome battle-hardened young man, looks about 20, short tousled golden blonde hair swept back with a few loose strands over the forehead, straight blonde eyebrows, steady grey-green eyes, defined jaw, lightly tanned skin, broad shoulders',
    wear: 'brown leather armor with stitched shoulder pads, plain steel collar guard, brown leather gloves, dark trousers, brown leather boots, one plain straight longsword' },
  샤를로트: { face: 'young woman, looks about 20, very long straight dark navy blue hair with bangs, blue eyes, pale skin', wear: 'white hooded cape with navy trim and a blue clasp, white belted tunic, dark navy leggings, brown laced boots, sword kept in its scabbard at her hip' },
  주인공: { face: 'young man, looks about 20, messy black hair falling over tired dark eyes', wear: `torn dark grey short-sleeved shirt, brown shoulder strap and canvas bag, rolled dark trousers, worn boots, ${ARM}` },
};
const REF = { 샤를로트: `${RAW}/heroine-idle.png`, 주인공: `${RAW}/hero/hero-m-01-awake.png` };

const FACE_STYLE = 'coarse chunky pixels, big clean fully open matching anime eyes looking at the viewer, no shadow over the eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --no glow, sparkles, butterflies, text, frame, scenery, beard, wrinkles';
const portrait = (who, extra, no) => `${WHO[who].face}, ${extra}, ${FACE_STYLE}, ${no} --ar 1:1 --raw --sref https://s.mj.run/Yuqep8B2IXE --sw 250 --v 9`;

const INK = 'heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements';
/** 받아 둔 올리버 초상화 가운데 가장 나중 것 (2026-12-29, art/) */
const OLIVER_FACE = 'https://cdn.midjourney.com/55d7e631-188c-45ca-b8b1-205cbb0f1ceb/0_2.png';
/** 전투 그림 한 장. light면 몸을 바꾸는 순간이라 빛을 막지 않는다 */
function battle({ who, idle, act, no, light }) {
  if (REF[who]) return `the same person as in the image with the same face, hair, clothes, body proportions and drawing style, in a completely new pose, side view facing right: ${act}. ${who === '주인공' ? `Only his right arm is monstrous: ${ARM}. ` : ''}Full body with both boots and the whole effect inside the frame, heavy black ink outlines, hand-drawn hatching, deep shadows, gritty dark fantasy anime art, one flat uniform medium grey background --no relaxed standing, same pose as the image, facing left, cropped feet, extra arms, second person, enemy, ground shadow, scenery, text, pixel art, chibi, blood, ${no} --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit ${REF[who]} --v 8.2`;
  const src = idle && who === '올리버' ? OLIVER_FACE : undefined;
  const head = idle ? 'full body standing illustration from head to boots, three-quarter side profile facing right' : 'full body action illustration from head to boots, three-quarter side profile facing right';
  const same = !src ? '' : idle ? 'take only the face, hair and clothes from the image and redraw the whole person in ink, ' : 'the same person as in the image with the same face, hair and clothes, new pose, ';
  return `${head}, ${same}adult body proportions, seven heads tall, ${WHO[who].face}, ${WHO[who].wear}, ${act}, ${idle ? '' : 'dynamic action pose, '}the whole weapon and both feet inside the frame, ${INK} --no pixel art, teal background, ground shadow, motion blur, text, chibi, extra arms, attacker, blood${light ? '' : ', glow'}, ${no} --ar ${idle ? '11:16' : '1:1'} --raw --sref https://s.mj.run/_szD6LsqEug ${src ? `--edit ${src} --v 8.2` : '--v 9'}`;
}
/**
 * 올리버의 동작 한 장. 고른 대기 그림(art/combat/idle/올리버-고른그림.png)은 미드저니 주소를 몰라 편집 칸에 직접 넣는다(2026-12-29)
 */
const oliver = (act, no, light = false) => `the same man as in the image with the same face, golden blonde hair, brown leather armor, steel collar guard, gloves, boots, the same single straight longsword and the same drawing style, in a completely new pose, side view facing right: ${act}. The empty black scabbard hangs at his hip. Same body proportions as in the image, full body with hair, both boots and the whole sword inside the frame with empty space on every side, thick black ink outlines, large solid black shadows, gritty dark fantasy anime art, one flat uniform ${light ? 'medium grey' : 'white'} background --no relaxed standing, same pose as the image, lowered sword, second sword, sword in scabbard, extra arms, hand on the blade, helmet, shield, cape, facing left, cropped sword, cropped head, cropped feet, second person, enemy, ground shadow, scenery, text, pixel art, chibi, blood, ${no} --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 8.2`;
/**
 * 샤를로트의 기술. 무기는 머리카락이 아니라 손에서 뻗는 하얀 빛이다(2026-12-29 사용자 결정: "흰빛이 갈고리가 되는 거고 머리카락은 빼").
 * 옛 공격 그림(hero/classmate-attack.png)은 머리카락 송곳이 따라올까 봐 넣지 않고, 빛의 생김새만 글로 옮겼다
 */
const charlotte = (act, no, ar = '5:4') => `the same young woman as in the image with the same face, white hooded cape and white coat with navy trim, dark gloves, dark leggings, laced boots and the same drawing style, in a completely new pose, side view facing right: ${act}. The weapon is made only of light: a crisp solid shape of blank pure white with a thin pale yellow edge and a rough black ink outline, small white ink splinters flying off it, brightest at her glove. Her very long dark navy blue hair is ordinary loose hair, only blown back to the left by the force. White light rims her face, glove and cape. Her sword stays sheathed at her hip. Same body proportions as in the image, full body with both boots and the whole weapon of light inside the frame with empty space on every side, heavy black ink outlines, hand-drawn hatching, large black shadows, gritty dark fantasy anime art, one flat uniform dark grey background --no relaxed standing, same pose as the image, hair weapon, hair spikes, twisted hair, glowing hair, drawn sword, metal, extra arms, second person, enemy, facing left, cropped feet, ground shadow, scenery, text, pixel art, chibi, blood, ${no} --ar ${ar} --raw --sref https://s.mj.run/_szD6LsqEug --edit ${REF.샤를로트} --v 8.2`;
/** 사용자가 고른 라그나의 대기 그림 (2026-12-29, art/combat/idle/). 왼쪽을 본다 */
const RAGNA = 'https://cdn.midjourney.com/cc84c3ba-ce86-4f6d-8e56-86de90e7b682/0_3.png';
/**
 * 라그나의 동작 한 장. 대기 그림을 --edit으로 넣어 같은 사람으로 뽑고, 방향도 그 그림대로 왼쪽으로 둔다(게임에 넣을 때 뒤집는다).
 * 양팔이 다 빛난다(사용자 결정). 자세를 과장하는 말(extreme, foreshortened)은 몸 비율을 망가뜨려 쓰지 않는다.
 * 빛나는 팔(사용자가 고른 https://s.mj.run/QAW2P7FDbl4)은 글로만 적는다. 그 그림을 --edit에 넣으면 웅크린 상반신 구도가 따라온다.
 * 흰 배경이면 하얀 팔이 배경과 함께 지워지므로 빛나는 장은 회색 배경이다
 */
const move = (act, { ar = '5:4', light = true } = {}) => `the exact same man as in the image with the same face, hair, clothes, ${light ? '' : 'bandages, '}boots and the same colossal battered iron greatsword with a blunt square tip and a long thin dark wrapped handle, blade and handle in one straight line, held only by the handle, in a completely new action pose: ${act}, exactly the same body proportions as in the image: seven heads tall, lean build, same head size, same shoulder width, slim waist, long full-length legs, flat side view facing left at eye level with no perspective distortion, full body from hair to boots with empty space on every side, ${light ? 'both of his arms glow: the left forearm and hand and the right forearm and hand are both solid shapes of pure white light from the elbow to the fingertips, equally bright, with a thin black outline and a soft pale gold halo, the bandages are gone and no lines are drawn inside the light, the light catches his face and chest, the sword and everything else unlit, ' : ''}only one greatsword, heavy black ink outlines, hand-drawn hatching, gritty dark fantasy anime art style, deep shadows, ${light ? 'one flat uniform medium grey background' : 'pure white background'} --no foreshortening, fisheye, wide torso, oversized shoulders, bulky bodybuilder, short legs, small head, flying straps, standing still, sword planted in the ground, hand in pocket, crouching, kneeling, facing right, cropped head, cropped sword, close-up, white outline, ${light ? 'glowing sword, one unlit forearm, bandaged forearm, hand on the blade, textured background' : 'glow'}, second sword, magic circle, lightning, fire, ground shadow, scenery, text, pixel art, chibi, extra arms, attacker, blood --ar ${ar} --raw --sref https://s.mj.run/_szD6LsqEug --edit ${RAGNA} --v 8.2`;
/**
 * 내려찍기: 대기 그림만 넣고 자세는 새로 적는다. 제미나이 내려찍기 그림(GitHub art-refs 브랜치)을 --edit에 함께 넣으면
 * 순서를 어떻게 두어도 그 그림의 자세가 그대로 나왔다(2026-12-29). 빛은 부드러운 말로만 적는다(blazing·jagged는 폭발처럼 삐죽해진다)
 */
const SLASH = `the same man as in the image with the same face, hair, clothes, boots, colossal iron greatsword and the same drawing style, in a completely new pose: the end of a huge two-handed downward slash to the left. Feet planted very wide on the same level, front knee bent deep, back leg stretched straight out to the right, hips low, upper body twisted and leaning forward over the front knee. Both fists closed around the long wrapped handle in front of his stomach, one fist behind the other, both arms straight, the blade continuing from his fists down and to the left with its tip just above boot level. Hair and torn shirt hem swept back to the right, cold eyes looking left along the blade, closed mouth. Both forearms and both fists are flat blank white with a clean thick black outline, no bandages, surrounded by a smooth soft even pale gold halo, the white fading softly into normal skin just below the elbows. Same body proportions as in the image, seven heads tall, slim waist, long legs, side view facing left, whole sword and both boots inside the frame with empty space on every side, very thick rough black outlines, large solid black shadows, flat cel shading, one flat uniform medium grey background --no jumping, feet off the ground, standing upright, hand on the blade, open hand, hand in pocket, sword planted in the ground, bandaged forearm, one glowing arm, glowing sword, spikes, sparks, explosion, starburst, flames, flying straps, headband, fine hatching, bulky bodybuilder, short legs, facing right, cropped sword, cropped feet, second sword, extra arms, ground shadow, scenery, text, pixel art, chibi, blood --ar 5:4 --raw --sref https://s.mj.run/_szD6LsqEug --edit ${RAGNA} --v 8.2`;
/**
 * 받아치기: 미드저니가 뽑은 몸에 대기 그림의 칼날을 붙인 그림(art/combat/attack/라그나받아치기-회색.png)에서 팔 빛만 고친다(2026-12-29).
 * 내려찍기 그림을 함께 넣으면 그 그림이 그대로 나오므로 한 장만 넣는다. 그림은 GitHub art-refs 브랜치에 있다(사용자 승인)
 */
const COUNTER = 'keep this image exactly as it is and repaint only the light on his two raised forearms and fists: same pose with both arms above his head holding the greatsword handle, same face, hair, clothes, greatsword, line art, colors and framing. Both forearms and fists are blank pure white with a rough thick black ink outline and thin black finger lines. A warm pale gold light shines out from both arms into the air, dense and bright right next to the outline, fading smoothly and widely into the grey, with soft uneven painted edges. Below each elbow the white melts into normal skin in a few loose brush strokes. A faint warm rim of light touches his hair, cheek, shoulders and the sword handle. Both arms equally bright, the blade does not glow, flat uniform medium grey background --no changed pose, lowered arms, jumping, open hand, hand on the blade, second sword, extra arms, glowing blade, spikes, sparks, starburst, flames, lightning, bandages, dark orange, cropped sword, cropped feet, ground shadow, scenery, text, pixel art --ar 3:2 --raw --edit https://raw.githubusercontent.com/one3883/midas-front/19722a64084069af61e006486d7d3616eeeacc71/ragna-counter-ref.png --v 8.2';
/**
 * 남은 라그나 동작. 미드저니는 대기 그림의 칼을 선 자리에 그대로 두고 몸만 바꾼다(2026-12-29 받아치기에서 겪음: 손에 막대만 따로 생겼다).
 * 그래서 칼이 앞에 서 있어도 말이 되는 자세로 정한다
 */
const planted = (act, light = true) => `the same man as in the image with the same face, hair, clothes, boots, the same single greatsword and the same drawing style, in a completely new pose: ${act}. ${light ? 'Both forearms and both fists are blank pure white light with a rough thick black ink outline, no bandages, soft warm pale gold glow in the air around them, the white melting into normal skin below the elbows. The sword does not glow. ' : ''}Same body proportions as in the image, side view facing left, whole sword and both boots inside the frame with empty space on every side, very thick rough black ink outlines, large solid black shadows, flat cel shading, one flat uniform ${light ? 'medium grey' : 'white'} background --no hand in pocket, relaxed standing, second sword, separate pole, staff, extra arms, ${light ? 'bandaged forearm, one glowing arm, glowing sword, spikes, sparks, light rays, explosion, flames' : 'glow, wounds'}, bulky bodybuilder, facing right, cropped sword, cropped feet, enemy, ground shadow, scenery, text, pixel art, chibi, blood --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit ${RAGNA} --v 8.2`;
/**
 * 라그나의 동작을 제미나이로 그린다 (2026-12-29). 사용자가 고른 내려찍기 그림의 팔 빛이 기준이다.
 * 첫째 그림(대기)에서 사람을, 둘째 그림(내려찍기)에서 팔 빛만 가져온다. 두 팔이 다 보이는 자세로 적어야 한쪽 빛이 빠지지 않는다.
 */
const GLOW = 'both of his forearms and hands, from just below the elbow to the fingertips, are solid pure white light: flat white inside with no drawn lines and no bandages, a thin black outline, and a soft warm pale-gold halo spreading a little into the air around them. The white fades into normal skin just below each elbow. Both arms are equally bright and both are clearly visible';
const gem = (act, { shape = 'landscape 5:4', light = true } = {}) => `Draw a new full-body fighting pose of the man in the ${light ? 'first ' : ''}attached image.

Person: keep exactly the same face, messy black hair, torn dark sleeveless shirt, brown leather chest harness, belt, dark trousers and heavy boots as in the ${light ? 'first ' : ''}image. Keep his body proportions too: seven heads tall, lean and muscular, slim waist, long legs, normal head size. He wears no headband and no loose straps.
${light ? `Light: copy only the look of the glowing arms from the second attached image: ${GLOW}. Do not copy the pose of the second image.\n` : 'Light: nothing glows. His forearms are wrapped in bandages as in the image.\n'}Sword: exactly one colossal dark battered iron greatsword, as long as he is tall and as wide as his chest, the same sword as in the ${light ? 'first ' : ''}image: a blunt square tip, a thick iron collar where the blade begins, and a long thin dark wrapped handle with a strip of pale cloth tied at its end. Blade, collar and handle form one straight line. He holds it only by the handle, never by the blade. The sword does not glow.

Pose: ${act}

View: flat side view at eye level, he faces left. The whole sword, all of his hair and both boots are inside the picture with empty space on every side.
Style: the same heavy black ink outlines, hand-drawn hatching and gritty dark fantasy anime style as the attached image${light ? 's' : ''}.
Background: ${light ? 'one flat, even, medium grey color' : 'plain pure white'}. No ground, no shadow on the ground, no scenery, no motion lines, no text, no enemy, no blood. Picture shape: ${shape}.`;
const HIT = 'recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, off balance on one foot'; // 다른 출연진과 같은 자세

const FOLDER = { face: 'art/portraits/src/new/', idle: 'art/combat/idle/', act: 'art/combat/attack/', hero: 'art/combat/hero/src/' };
const GROUPS = [
  ['초상화 (2장, 먼저 고른다)', [
    ['라그나', '라그나', FOLDER.face, portrait('라그나', `${WHO.라그나.wear.split(', bandage')[0]}, the wrapped grip and the huge wide dark iron blade of a colossal greatsword rising behind his shoulder, chin tilted up, looking down at the viewer with cold contempt, one corner of the closed mouth pulled into a crooked sneer`, 'scar, armor, second sword, friendly smile, innocent face, neat hair, round eyes').replace('big clean fully open matching anime eyes looking at the viewer', 'clean sharp half-lidded matching anime eyes glaring at the viewer')],
    ['올리버', '올리버', FOLDER.face, portrait('올리버', 'simple worn brown leather armor over a dark high-collared shirt, calm serious expression, relaxed closed mouth, head and shoulders centered and level', 'helmet, metal collar, golden armor, cape, weapon, hands, smile, long hair, feminine face, childish face')],
  ]],
  ['라그나 · 제미나이 (그림을 첨부해서 쓴다)', [
    ['있는 그림의 두 팔만 빛나게 고치기 (그 그림 + 내려찍기 그림)', '라그나…', FOLDER.act, `Edit the first attached image. Change only his forearms and hands so that they look like the glowing arms in the second attached image: ${GLOW}.

Keep everything else in the first image exactly as it is: the pose, face, hair, clothes, body proportions, sword, line art, framing and picture shape. The sword does not glow. Make the background one flat, even, medium grey color with no shadow.`],
    ['내려찍기 다시 뽑기 (대기 그림 + 내려찍기 그림)', '라그나공격', FOLDER.act, gem('leaping through the air to the left and bringing the greatsword down in front of him. Both glowing hands grip the dark handle, one behind the other, both arms stretched forward to the left. The blade continues from his hands down and to the left. The end of the handle with the cloth strip is just behind his rear hand, not behind his head. Both feet are off the ground, the front knee is bent and the back leg is stretched long behind him to the right. Hair and torn shirt blow back to the right. Cold, focused eyes, closed mouth.').replace('Do not copy the pose of the second image.', 'The pose may stay close to the second image, but the hands and the sword must be corrected as described below.')],
    ['맨 뒤 꿰뚫기 (대기 그림 + 내려찍기 그림)', '라그나꿰뚫기', FOLDER.act, gem('a long two-handed thrust to the left. Both glowing hands grip the dark handle in front of his chest, one hand behind the other, both arms stretched forward. The blade points straight to the left, level with the ground. His front knee is deeply bent, his back leg is stretched out straight behind him to the right with the toes pushing off. Hair and torn shirt blow back to the right. Cold, fierce eyes, closed mouth.', { shape: 'wide 16:9' })],
    ['받아치기 (대기 그림 + 내려찍기 그림)', '라그나받아치기', FOLDER.act, gem('the end of a fierce rising slash. He has just swung the greatsword from low on the right up to the left. Both glowing hands grip the dark handle at the height of his forehead, elbows slightly bent, face visible under his arms. The blade points up and to the left. His hips and shoulders are twisted, his front foot is planted and his back heel is lifted. A contemptuous sneer with closed mouth.', { shape: 'square 1:1' })],
    ['밀치기 (대기 그림 + 내려찍기 그림)', '라그나밀치기', FOLDER.act, gem('a brutal shoulder charge to the left at full sprint. His whole body leans forward. His leading arm is bent in front of his chest like a ram, the glowing forearm upright and the fist clenched. His other arm reaches back to the right, its glowing hand gripping the dark handle, and the greatsword trails behind him to the right with the blade just above ground level. One foot pushes off, the other knee drives forward. He glares ahead from under his hair.', { shape: 'wide 16:9' })],
    ['호통치기 (대기 그림 + 내려찍기 그림)', '라그나호통', FOLDER.act, gem('roaring to the left with his mouth wide open. He stands with his legs planted far apart and his upper body thrust forward. His leading arm is held out in front of him, bent at the elbow, the glowing fist clenched hard. His other glowing hand grips the dark handle beside his shoulder, and the flat of the greatsword rests on that shoulder with the blade pointing up and back to the right. Hair and torn shirt blow back to the right.', { shape: 'square 1:1' })],
    ['피격 · 빛 없음 (대기 그림만)', '라그나피격', FOLDER.act, gem('knocked backward to the right by a heavy blow from the left, still facing left. His upper body bends back, his head is snapped aside, his eyes are squeezed shut and his teeth are gritted. He is off balance on one foot. One hand still grips the dark handle and the greatsword swings wide behind him.', { shape: 'square 1:1', light: false })],
  ]],
  ['라그나 · 미드저니', [
    ['공격 · 대검 내려찍기', '라그나공격', FOLDER.act, SLASH],
    ['기술 · 대검으로 맨 뒤 꿰뚫기', '라그나꿰뚫기', FOLDER.act, move('a long two-handed thrust to the left, both glowing hands gripping the dark handle in front of his chest one behind the other, both arms stretched forward and clearly visible, the blade pointing straight to the left and level with the ground, front knee deeply bent, back leg stretched out straight behind to the right with the toes pushing off, hair and torn shirt blown back to the right, cold fierce eyes, closed mouth', { ar: '16:9' })],
    ['기술 · 대검으로 받아치기', '라그나받아치기', FOLDER.act, COUNTER],
    ['기술 · 몸으로 밀어붙이기', '라그나밀치기', FOLDER.act, planted('ramming his whole body to the left against the flat of the greatsword and driving it forward like a shield. The sword stands upright directly in front of him, his shoulder and both fists pressed hard against the flat of the blade, head low behind it, glaring past its edge. Body leaning steeply to the left, front knee bent deep, back leg stretched long and straight to the right with the toes digging in, torn shirt blown back to the right')],
    ['기술 · 호통치기', '라그나호통', FOLDER.act, planted('roaring at the enemy on the left. Mouth wide open with teeth showing, furious narrow eyes, neck stretched forward, chest thrust out, legs planted far apart. The greatsword stays planted in front of him, one fist gripping its handle, the other arm bent at his side with the fist clenched hard, hair and torn shirt blown back to the right')],
    ['피격 (빛 없음)', '라그나피격', FOLDER.act, planted('hit hard from the left and staggering backward to the right. Upper body thrown back, head snapped to the right, eyes squeezed shut, teeth gritted, front foot lifted off the ground, back leg bent to catch his weight. One hand still clings to the handle of the greatsword, which tilts with him, the other arm is flung out behind him. Both forearms wrapped in bandages, no light anywhere', false)],
  ]],
  ['올리버', [
    ['대기', '올리버', FOLDER.idle, battle({ who: '올리버', idle: true, act: 'standing straight and watchful, longsword drawn and held low in one hand, the other arm slightly out as if keeping people behind him, calm serious face', no: 'helmet, shield, cape, second sword' })],
    ['공격 · 칼 베기 (빛 없음)', '올리버공격', FOLDER.act, oliver('the end of a powerful two-handed sword slash to the right. Front knee bent deep, back leg stretched straight behind him to the left, body leaning into the blow, both gloved hands gripping the handle together, both arms stretched out to the right, the blade reaching far out to the right at chest height, hair blown back, focused open eyes, closed mouth', 'glow, slash trail')],
    ['기술 · 빛으로 끼어들어 대신 막기', '올리버막기', FOLDER.act, oliver('bracing to block a heavy blow coming from the right. Knees bent low, feet planted wide, both gloved hands gripping the handle together in front of his chest, the blade raised upright and slightly tilted between him and the enemy, shoulders squared, resolute open eyes. He is arriving as light: his back, his rear leg and the back edge of his armor are blank pure white light with a rough thick black ink outline, dissolving into soft pale gold streaks that trail behind him to the left, while his face, chest, arms and sword are already solid and normal', 'wings, magic circle, lightning, spikes, starburst, flames, glowing sword, glowing face', true)],
    ['피격', '올리버피격', FOLDER.act, oliver('hit hard from the right and staggering backward to the left. Upper body thrown back, head snapped to the left, eyes squeezed shut, teeth gritted, front foot lifted off the ground, back leg bent to catch his weight, one hand still gripping the longsword swung out wide to the right, the other arm flung up behind him, hair and coat hem flying', 'glow, wounds')],
  ]],
  ['샤를로트 · 뻗어 나가는 강철', [
    ['바늘 화살', '샤를로트바늘', FOLDER.hero, charlotte('shooting one single needle of light like an arrow. Standing side-on in a wide stance, front arm stretched straight out to the right with the palm open, the other hand drawn back beside her cheek as if pulling a bowstring. Exactly one long straight needle of white light, as long as her whole body and as thin as two fingers, shoots level from her front palm to the right and tapers to a razor-sharp tip, empty space above and below it, one eye narrowed in aim, cape blown back', 'multiple needles, several beams, parallel lines, branching light, forked light, bow, bowstring, wooden arrow, explosion', '3:2')],
    ['하늘 갈고리', '샤를로트갈고리', FOLDER.hero, charlotte('swinging through the air to the right with both feet off the ground. A taut straight line of white light shoots from her raised gloved fist up to the upper right and ends in one large sharp curved grappling hook, also of white light. Her raised arm is stretched along the line, her body hangs below it leaning back, both legs swung forward to the right for a kick, cape streaming out to the left', 'rope, chain, wings, whip')],
    ['묶음 창', '샤를로트창', FOLDER.hero, charlotte('thrusting one massive lance of white light to the right with her whole body. The lance is as thick as her waist and longer than she is tall, tapering to a sharp point far out to the right, held level at her side with both gloved hands. Front knee bent deep, back leg stretched straight behind her to the left, teeth gritted, eyes fixed on the target, cape blown back', 'wooden spear, thin needle, laser beam, explosion', '3:2')],
    ['못 박기', '샤를로트못', FOLDER.hero, charlotte('crouching low on one knee with one gloved palm slammed flat on the ground in front of her. To the right, five huge nails of white light have come down in a row and stand driven into the ground at slightly different angles, each as tall as her shoulder, thin cracks of light running along the ground from her palm to the nails. Cold calm eyes looking to the right, cape spread behind her to the left', 'chains, crystals, magic circle, lightning', '3:2')],
  ]],
  ['주인공 · 깨어난 오른팔', [
    ['제트 정권', 'jetpunch', FOLDER.hero, battle({ who: '주인공', light: true, act: `throwing a straight full-body punch to the right with the monstrous clay right fist, arm locked out, ${JET('backward to the left from the elbow and forearm vents')} to drive the blow, front knee bent, hair blown back, teeth gritted`, no: 'fire, flames, staff, second monstrous arm, robot arm' })],
    ['역분사 회피', 'jetback', FOLDER.hero, battle({ who: '주인공', light: true, act: `leaping backward to the left while still facing right, feet just off the ground, the monstrous clay right palm thrust out toward the right, ${JET('forward to the right from the palm')} to push him away, body curled and light, wary open eyes`, no: 'fire, flames, staff, second monstrous arm, robot arm' })],
    ['과열 휩쓸기', 'jetsweep', FOLDER.hero, battle({ who: '주인공', light: true, act: `swinging the monstrous clay right arm in a wide low horizontal sweep toward the right, cracks between the clay plates heated to dull orange, ${JET('sideways in a broad fan from the forearm vents')}, scalding white steam rolling ahead of the arm, body twisted at the waist`, no: 'staff, second monstrous arm, robot arm' })],
    ['억눌린 발톱', 'claw', FOLDER.hero, battle({ who: '주인공', light: true, act: `losing control as the monstrous clay right arm grows twice as large and lunges to the right on its own, five huge black claws spread wide, clay plates splitting apart, ${JET('from every crack in the arm')}, his human left hand desperately gripping his own right shoulder to hold it back, face twisted in pain`, no: 'fire, flames, staff, second monstrous arm, robot arm, monster face' })],
  ]],
];
let n = 0;
const body = GROUPS.map(([title, list]) => `## ${title}\n\n${list.map(([name, file, dir, text]) => `**${++n}. ${name}** → 받은 이름 앞에 \`${file}-\` · \`${dir}\`\n\n\`\`\`text\n${text}\n\`\`\`\n`).join('\n')}`).join('\n');

writeFileSync(join(HERE, 'art/combat/prompts-four.md'), `# 라그나·올리버·샤를로트·주인공 그림

이 파일은 \`node scripts/gen-four-prompts.mjs\`가 만든다. 손으로 고치지 말고 스크립트를 고친다. 적는 법은 [미드저니 프롬프트 적는 법](../midjourney-guide.md).

## 쓰는 법

1. 상자 하나를 통째로 붙여 넣는다. 그림 주소가 글 끝에 있으므로 스타일 칸과 편집 칸은 비워 둔다.
2. 받은 이름은 지우지 말고 앞에 적힌 말만 붙여 적힌 폴더에 넣는다.
3. 라그나는 고른 대기 그림의 주소가 상자마다 들어 있다. 모두 왼쪽을 보게 뽑고, 게임에 넣을 때 뒤집는다. **올리버의 동작 세 장(17~19번)만** 편집 칸에 고른 대기 그림을 직접 넣는다.
   **라그나는 제미나이 상자와 미드저니 상자가 같은 자세다(2026-12-29).** 미드저니 상자는 그대로 붙이면 된다. 제미나이 상자는 괄호에 적힌 그림을 그 순서로 첨부하고 상자를 붙인다. 대기 그림은 \`art/combat/idle/\`의 \`cc84c3ba…_3.png\`, 내려찍기 그림은 사용자가 고른 팔 빛의 기준이다. 자세는 좋은데 팔 빛만 틀렸으면 3번으로 고친다. 상자마다 새 대화에서 돌린다.
4. 샤를로트와 주인공은 게임에 있는 대기 그림이 이미 들어 있어 아무 때나 뽑는다. 역분사 돌진은 있는 그림(\`hero-m-01-jetdash.png\`)을 쓴다. 샤를로트의 피격은 [prompts-next.md](prompts-next.md) 12번에 있다.

## 고를 때

- 오른쪽을 보는가(왼쪽이면 이름 끝에 \`_L\`. 라그나는 모두 왼쪽이 맞다). 발끝과 무기가 잘리지 않았는가. 발밑에 그림자가 없는가
- 라그나의 칼은 한 자루이고 키만큼 큰가. 몸이 부풀어 오르지 않았는가. 공격과 기술은 두 팔 모두 팔꿈치 아래가 하얗게 빛나고 칼은 빛나지 않는가. 배경이 회색인가(빛이 없는 피격만 흰 배경이다. 흰 배경이면 배경을 지울 때 하얀 팔까지 지워진다)
- 올리버는 동작 세 장을 뽑을 때 편집 칸에 대기 그림(\`art/combat/idle/올리버-고른그림.png\`)을 넣었는가. 금발이고, 막기 그림에서만 빛나는가
- 샤를로트의 무기(바늘·갈고리·창·못)는 모두 하얀 빛인가. 머리카락은 그냥 날리기만 하는가. 칼은 칼집에 있는가
- 주인공은 오른팔만 괴물 팔이고 왼팔은 사람 팔인가. 푸른 분사가 불꽃처럼 보이면 버린다

${body}`);
console.log(`art/combat/prompts-four.md: ${n}장`);
