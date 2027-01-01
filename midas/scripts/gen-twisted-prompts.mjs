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
  // 등에서 포식 기관이 돋은 기사 둘 (2027-01-01 사용자 요청 "도쿄구울같은 기사")
  { file: 'back-claws', name: '등 촉수 기사', helm: '한쪽 눈구멍만 뚫린, 이를 드러낸 투구', arm: '등에서 돋은 검붉은 촉수 넷', wrong: '허리 뒤에서 비늘 덮인 굵은 촉수 넷이 갑옷을 찢고 나왔다', ar: '1:1',
    body: 'a slim agile knight in black plate, crouching low like a predator about to pounce, four huge muscular tentacles covered in dark crimson scales burst out of the lower back through the torn backplate, they arch high over the shoulders and all four sharp tips point to the left, the closed helmet has only one eye hole and a visor shaped like bare clenched teeth, clawed gauntlets spread open, short torn black cape' },
  { file: 'blade-wing', name: '외날개 기사', helm: '부리처럼 뾰족한 가면 투구', arm: '한 팔을 감싼 검붉은 큰 칼날', wrong: '한쪽 어깨에서만 칼날 깃이 날개처럼 돋고, 그 줄기가 팔을 감아 칼이 되었다', ar: '1:1',
    body: 'a tall lean asymmetric knight in dark charcoal plate, from the right shoulder blade only grows one huge ragged wing made of jagged dark crimson shards like broken blades, thick sinewy strands from the same shoulder wrap around the left arm and harden into one massive curved organic blade longer than the leg, pointing to the left, smooth pointed mask-like helmet with a single narrow eye slit, the other arm hangs thin and limp, leaning forward in a hunting stride' },
  { file: 'tail-blade', name: '꼬리 칼 기사', helm: '턱이 갈라진 매끈한 투구', arm: '세 갈래로 갈라진 거대한 꼬리', wrong: '꼬리뼈에서 몸보다 긴 꼬리가 자라 머리 위로 넘어온다', ar: '1:1',
    body: 'a lean knight in dark slate blue plate, one single enormous thick armored tail grows from the base of the spine, longer than the whole body, it curls up behind the back and over the head like a scorpion tail and splits at the end into three heavy dark crimson cleaver blades pointing to the left, smooth helmet with a split lower jaw, both clawed gauntlets hang loose, low wide fighting stance' },
  { file: 'shoulder-drill', name: '어깨 송곳 기사', helm: '어깨에 파묻힌 낮은 투구', arm: '한 팔을 삼킨 나선 송곳', wrong: '어깨뼈 밑에서 나온 덩어리가 한 팔은 송곳, 한 팔은 방패로 삼켰다', ar: '1:1',
    body: 'a heavy stocky knight in dark iron plate, a massive dark wine red growth pours out from under the shoulder blades and swallows both arms, the left arm has become one gigantic spiral drill lance twisted like a horn and pointing to the left, the right arm is buried inside a thick layered slab like a shield of hardened muscle, low flat helmet sunk between the shoulders with a row of small slits, feet planted wide' },
  { file: 'centipede', name: '지네 기사', helm: '얼굴 반쪽만 덮은 부리 가면 투구', arm: '등에서 나온 지네 두 마리', wrong: '등에서 마디마다 갈고리 다리가 달린 지네 몸통 둘이 나와 몸을 감는다', ar: '1:1',
    body: 'a thin hunched knight in bone white and black plate, two very long segmented centipede bodies with rows of hooked blade legs grow out of the lower back, one coils around the torso and the other rears up high above the head with its pincers pointing to the left, a long beaked mask helmet covers the face, black empty eye hole, long thin arms with claws nearly touching the floor, insane twisted posture' },
  { file: 'twin-wings', name: '쌍날개 여기사', helm: '토끼 귀처럼 긴 깃이 선 가면 투구', arm: '두 어깨의 칼날 깃', wrong: '두 어깨에서 찢어진 불꽃 모양의 칼날 날개가 돋아 깃을 화살처럼 세운다', ar: '1:1',
    body: 'a small agile female knight in dark plum plate, two large ragged wings burst out of both shoulder blades, made of hundreds of sharp dull violet and crimson crystal shards swept back like torn flames, the front rows of shards bristle and aim to the left like arrows ready to fire, smooth mask helmet with two long upright crests, short torn coat tails, one knee raised, about to spring' },
  { file: 'owl-grin', name: '부엉이 기사', helm: '크게 웃는 둥근 투구', arm: '두 팔 끝의 넓은 칼', wrong: '등과 어깨가 깃 같은 가시로 뒤덮였고 투구가 귀까지 찢어져 웃는다', ar: '1:1',
    body: 'a towering hulking knight, the whole body is covered by a second overgrown armor of dark grey and dull crimson spikes layered like owl feathers, a huge mane of long spikes rises from the back and shoulders, big round helmet with two wide empty eye holes and a grin of long metal teeth torn from ear to ear, both forearms end in broad heavy curved blades, slim waist, bent knees, head tilted to the side' },
  { file: 'half-eaten', name: '반쯤 먹힌 기사', helm: '반은 멀쩡하고 반은 이빨 난 투구', arm: '멀쩡한 손의 장검과 부푼 괴물 팔', wrong: '몸 반쪽은 반듯한 기사인데 나머지 반쪽은 검붉은 갑주가 집어삼켰다', ar: '1:1',
    body: 'a knight split down the middle into two halves, the right half is a neat dignified knight in pale silver grey plate holding a straight longsword lowered, the left half has been devoured by a bulging dark crimson organic armor with spikes, teeth and a hugely swollen clawed arm reaching out to the left, the helmet is half clean visor and half snarling fanged mask, the clean hand tries to hold the monstrous arm back, torn half cape' },
  // ── 넷째 묶음: 보스 일곱과 졸병 하나 (2027-01-01 사용자 요청 "다키스트 던전 보스로 만들 거니까 뭐 하는 보스인지 알 수 있게"). 싸움 방식만 따오고 생김새는 베끼지 않는다.
  // 대포는 사용자가 거대 석궁으로 바꿨고, 투구를 모으는 보스는 새로 뽑지 않고 8번 own-helm 그림을 쓴다
  { file: 'grave-caller', name: '무덤 부르는 기사', helm: '높은 뿔 관을 쓴 해골꼴 투구', arm: '묘비로 된 긴 지팡이', wrong: '끌리는 망토 자락이 통째로 무덤이 되어 쇠 손들이 기어 나온다', plays: '졸개를 불러낸다', ar: '1:1',
    body: 'an imposing tall boss knight in black and dull violet plate, a necromancer commander, one arm raised high with open clawed fingers as if pulling something up from the ground, the other hand holds a long staff topped with a cracked tombstone, the long heavy cape spreads behind on the floor and turns into a mound of broken coffin lids, many armored dead hands and half-buried empty helmets climb out of it, tall crowned helmet shaped like a skull' },
  { file: 'cauldron-belly', name: '가마솥 기사', helm: '솥뚜껑처럼 넓적한 투구', arm: '긴 쇠 국자 갈고리', wrong: '배가 사람이 들어갈 만한 가마솥이 되었고 안에서 손 하나가 나와 있다', plays: '한 사람을 솥에 가두고 안에서 서서히 다치게 한다', ar: '1:1',
    body: 'an imposing huge hunched boss knight in sooty black iron and dirty green plate, the whole belly has grown into one gigantic open iron cauldron big enough to hold a person, thick dark stew spills over the rim, one desperate armored hand reaches out of the cauldron from inside, the knight holds a heavy round lid ready to slam it shut in one hand and a very long iron ladle with a hook pointing left in the other, wide flat lid-shaped helmet' },
  { file: 'siege-bow', name: '거대 석궁 기사', helm: '좁은 조준 틈 하나뿐인 투구', arm: '몸보다 큰 공성 석궁', wrong: '한 팔이 통째로 석궁의 몸통이 되었고 등에는 말뚝만 한 화살이 꽂혀 있다', plays: '한 차례 시위를 감고 다음에 여럿을 꿰뚫는다', ar: '1:1',
    body: 'an imposing massive boss knight in dark gunmetal and dull bronze plate, carrying one absurdly gigantic medieval siege crossbow in both arms at hip height, the crossbow is wider than the knight is tall, a heavy wooden and iron stock, thick curved steel bow limbs, a taut thick rope string pulled back, one huge iron bolt as thick as a fence post loaded and pointing straight to the left, the front arm has grown into the stock and become one piece with it, the other hand turns a big iron winch crank, three more giant bolts stick out of the back like spines, wide braced stance leaning back against the weight, closed helmet with one single narrow aiming slit' },
  { file: 'verdict-hand', name: '지목하는 기사', helm: '저울처럼 양쪽으로 벌어진 투구', arm: '집채만 한 철퇴가 된 팔', wrong: '한 팔은 가늘고 긴 손가락질, 다른 팔은 몸보다 큰 철퇴다', plays: '한 사람을 지목하고 그 사람을 철퇴로 크게 친다', ar: '1:1',
    body: 'an imposing broad boss knight in dark crimson and blackened gold plate, a cruel judge, the left arm is very long and thin and points straight at a victim to the left with one enormous accusing finger, the right arm has swollen into one colossal spiked mace bigger than the torso, raised high behind the head and ready to fall, helmet with two wide side plates like a pair of scales, torn long black judge robe under the armor' },
  { file: 'eye-prophet', name: '눈을 든 예언자', helm: '눈구멍이 없는 매끈한 투구', arm: '손끝에 받쳐 든 커다란 눈 하나', wrong: '투구에는 눈구멍이 없고, 뽑아낸 커다란 눈 하나를 보석처럼 받쳐 들어 앞을 본다', plays: '차례 첫머리에 한 자리를 눈으로 찍고, 끝에 그 자리로 돌무더기를 무너뜨린다', ar: '1:1',
    body: 'an imposing tall slender boss knight in refined ivory white and dark antique gold plate with fine engraved lines, an aristocratic prophet with calm noble posture, the smooth closed helmet has no eye holes at all, one arm stretches forward to the left and presents one single huge eyeball as big as a human head, balanced elegantly on the fingertips like a precious jewel, the large dark iris stares to the left, thin gold claws and root-like nerves hold the eye and run back into the gauntlet, the other hand points one finger down at the ground to the left like a verdict, a broken ring of cracked cathedral stones has grown out of the shoulders behind the head, a long heavy white and gold robe of overlapping plates' },
  { file: 'siren-throat', name: '홀리는 여기사', helm: '커다란 나팔꽃 모양으로 벌어진 투구', arm: '갈비뼈로 된 하프', wrong: '목과 투구가 거대한 나팔이 되었고 가슴은 줄이 걸린 하프다', plays: '노래로 한 사람을 홀려 제 편으로 만든다', ar: '1:1',
    body: 'an imposing elegant female boss knight in deep sea teal and tarnished silver plate, a cursed singer, her helmet and throat have opened into one huge curved war horn facing left like a giant flower, her open rib cage has become a harp with tight metal strings, she plays the strings with long thin armored fingers of one hand, the other hand beckons to the left with an inviting gesture, a long flowing skirt of overlapping plates like waves' },
  { file: 'captain', name: '대장 기사', helm: '높은 깃털 장식이 선 대장 투구', arm: '갈고리 창날이 달린 군기', wrong: '등뼈가 군기 깃대로 자라 찢어진 깃발을 달고 있고, 한 팔은 그 갈고리 창과 하나가 되었다', plays: '뒤에 선 사람을 맨 앞으로 끌어낸 뒤 쫄병 기사를 불러 붙들게 한다', ar: '1:1',
    body: 'an imposing tall broad boss knight, a cruel army commander in blackened steel plate with dark blood red trim, a tall crest of ragged dark red feathers on the closed helmet, huge layered pauldrons, one arm is raised high giving the order to charge, the other arm has grown into one very long war banner pole with a big curved hook blade at the tip pointing to the left, a second broken banner pole grows out of the spine and carries a large torn dark red flag with a simple black cross, heavy ragged dark red cape, proud commanding stance with one foot forward' },
  { file: 'foot-soldier', name: '쫄병 기사', helm: '한쪽이 깨진 싸구려 투구', arm: '사람을 붙드는 두 팔', wrong: '썩어 마른 몸이 부서진 갑옷 속에서 좀비처럼 비틀거리며 명령만 따른다', plays: '대장 기사가 부른다. 맨 앞 사람을 붙들고 놓지 않는다', ar: '1:1',
    body: 'a shambling undead zombie foot soldier knight, a lowly expendable minion, thin withered body in cheap dented blackened steel plate with faded dark red trim, half of the plates are missing or broken, a plain simple closed helmet cracked on one side and hanging crooked, a dirty torn dark red tabard with a simple black cross, two broken arrows stuck in the back, both arms reach out to the left with open clawed hands to grab and hold a victim, hunched back, one leg dragging behind, no weapon' },
  // 흑요석 활 기사의 사냥개. 짐승이 아니라 네발로 뛰게 된 사람이라 앞발이 사람 손이다 (짐승에게는 미다스가 정착하지 않는다고 알려져 있다, 핵심 규칙 21)
  { file: 'obsidian-hound', name: '흑요석 사냥개', helm: '주둥이처럼 길게 자란 투구', arm: '이빨 난 투구 턱과 손가락 갈고리', wrong: '사람이 네발로 뛰게 굳어 앞발이 사람 손이다', plays: '흑요석 활 기사 앞 1·2번 칸을 막는다. 물고, 할퀴고, 사람을 물어 끌어당긴다', ar: '3:2',
    full: 'dark fantasy armored war hound, a lean fast hunting hound standing on four legs, side profile facing left, its whole body is covered in overlapping jagged black obsidian plates with a dull deep indigo sheen, sharp chipped edges like broken volcanic glass, layered like ragged feathers along the ribs and haunches, the head is a closed medieval knight helmet stretched forward into a long hound muzzle, the visor splits open as jaws full of long black glass fangs, narrow empty black eye slits, swept back spikes for ears, a row of tall obsidian shards along the spine, the two front paws are long human hands in black plate gauntlets with claw fingers pressed on the ground, slim plated hind legs, a short torn dark red cloth around the neck, a thin ragged pale ash blond tail, head lowered and shoulders raised, about to lunge and bite, the plates grew out of the body as one continuous natural surface, one single hound, full body, nothing cropped, the hound is small in the frame, large empty white space on every side, all four feet and the whole tail fully visible, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, puppy, fluffy fur, wolf fur, rider, human face, standing upright, extra legs, extra heads, robot, machine, leather straps, buckles, chains, text, cast shadow, second animal, glowing eyes, glowing cracks, lava, purple crystals, blood, frame' },
  // 눈을 든 예언자 앞을 막는 빈 갑옷 셋 (원작의 교회 의자). 공격하지 않으므로 무기 없이 기도하는 자세다 (2027-01-01 사용자 결정: 살짝 떠 있는 초자연적인 갑옷)
  ...[
    { file: 'empty-armor-low', name: '낮은 빈 갑옷', helm: '고개 숙인 빈 투구', wrong: '무릎 꿇은 모양 그대로 떠 있다', ar: '1:1',
      body: 'a low wide squat suit of armor floating in a kneeling prayer pose, both empty gauntlets clasped together in front of the chest, the empty helmet bowed down, short broad pauldrons, heavy knee plates folded under the body and hanging in the air' },
    { file: 'empty-armor-mid', name: '빈 갑옷', helm: '얼굴판이 열린 빈 투구', wrong: '몸통이 벌어져 속이 빈 것이 다 보인다', ar: '1:1',
      body: 'a medium height broad suit of armor floating upright, both empty gauntlets crossed flat over the chest like a burial statue, the breastplate split open down the middle showing only black emptiness inside, the visor open on an empty black helmet, legs hanging loosely straight down' },
    { file: 'empty-armor-tall', name: '높은 빈 갑옷', helm: '뾰족하게 솟은 빈 투구', wrong: '조각들이 위아래로 벌어져 탑처럼 길다', ar: '2:3',
      body: 'a very tall narrow suit of armor floating upright like a tower, the plates are stacked with wide gaps of empty air between them so the body is stretched far too long, a tall pointed empty helmet hovering high above the collar, both long arms spread slightly to the sides with open empty gauntlets to block the way' },
  ].map(({ body, ...f }) => ({ ...f, arm: '없음 (앞을 막기만 한다)', plays: '눈을 든 예언자 앞에 줄지어 떠 있다. 공격하지 않는다',
    full: `supernatural haunted empty suit of medieval plate armor, completely hollow with no body inside, ${body}, every armor piece is separate and hovers in the air held together by nothing, thin gaps of empty space between helmet, pauldrons, breastplate, gauntlets and greaves, the whole armor levitates above the ground with the pointed sabatons dangling downward, aged ivory white plates with tarnished dull gold edges, cracked like old stone, small patches of moss on the shoulders, a few torn ivory cloth strips drifting weightlessly upward, silent and eerie, no weapon, one single suit of armor, full body, nothing cropped, the armor is small in the frame, large empty white space above the head, below the feet and on both sides, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, person inside, face, skin, skeleton, skull, hair, weapon, sword, shield, robot, machine, strings, wires, chains, display stand, standing on ground, text, cast shadow, second figure, glowing eyes, glowing cracks, aura, flames, smoke, ghost, lava, frame` })),
  // 원작의 윌버(깃발 든 새끼 돼지) 자리. 실제로 있던 돼지 주둥이 투구를 빌린다
  { file: 'banner-squire', name: '깃발 든 종자', helm: '돼지 주둥이처럼 튀어나온 투구', arm: '등에서 자란 깃대와 가리키는 손가락', wrong: '주둥이 투구가 나팔처럼 벌어져 고함을 지른다', plays: '지목하는 기사 뒤에서 칠 사람을 가리키고, 고함으로 기절시킨다. 건드리면 기사가 성낸다', ar: '1:1',
    full: 'grotesque dark fantasy squire knight, a short stocky hunched adult servant in medieval full plate armor, much smaller and weaker than a knight, dull crimson red plates with blackened gold edges, a round pig-faced bascinet helmet with a long protruding snout visor, the end of the snout flares open like a war horn to scream orders, two small ear-like plates on the helmet, one thin arm stretches far out to the left with a very long armored index finger pointing at a victim, the other arm hugs a tall crooked banner pole that has grown out of the back, a large torn black cloth banner with a simple crimson pointing hand symbol hangs from it, ragged black waist cloth, short bent legs, leaning forward eagerly like a cowardly tattletale, no sword, the plates grew out of the body as one continuous natural surface like shell or horn, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the banner, below the feet and on both sides, both feet and the whole banner fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, child, real pig, animal, fur, handsome face, human face, clean heroic knight, giant body, sword, robot, text, letters, cast shadow, second character, glowing eyes, glowing cracks, lava, blood, frame, leather straps, belts, buckles, chainmail' },
];
const box = (f) => f.full ? `${f.full} --ar ${f.ar} --raw --sref ${STYLE} --v 9` : `${HEAD}, ${f.body}, ${ARMOR}, ${f.worn ? '' : `${GROWN}, `}${f.worn ? TAIL : TAIL.replace('wide empty margin', ROOM)} --no ${NO}${f.worn ? '' : `, ${NO_WORN}`} --ar ${f.ar} --raw --sref ${STYLE} --v 9`;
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

17~24번은 2027-01-01에 뽑아 게임에 넣었다. 남은 것은 9~16번과 26번(가마솥)이다. 25·27~32번은 2027-01-01에 뽑아 오렸다. 25~31번은 보스이고 32번은 대장 기사가 부르는 쫄병이다. 33번은 흑요석 활 기사의 사냥개, 34~36번은 눈을 든 예언자 앞의 빈 갑옷 셋, 37번은 지목하는 기사의 깃발 든 종자이고 모두 뽑아 게임에 세웠다. 보스는 몸의 가장 큰 부분이 그 보스가 하는 일을 보여 준다.

${next.map((f) => `${head(f, '', '')}

투구: ${f.helm} · 무기: ${f.arm}

기괴한 점: ${f.wrong}
${f.plays ? `
싸움: ${f.plays}
` : ''}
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
