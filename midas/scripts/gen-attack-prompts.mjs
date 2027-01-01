// 전투 출연진(cast.json)마다 공격·피격 그림 미드저니 프롬프트를 만든다 → art/combat/prompts-attack.md, prompts-hit.md
//
// 대기 그림을 뽑을 때(gen-battle-prompts.mjs)와 같은 v9 방식이다: 편집 칸에 그 사람의 대기 원본, 스타일 칸에 여주 공격 그림 한 장, raw.
// 글은 "머리부터 신발까지 전신 → 공격 동작 한 줄 → 화풍"으로 짧게 둔다. 생김새·옷은 편집 칸의 대기 그림이 맡는다.
// 공격 동작은 게임에서 그 직업이 쓰는 기술(옛 대치 전투 기준)과 맞춘다. 예: 재봉사·의원·상인은 '단검 긋기'라 단검을 든다.
//
//   node scripts/gen-attack-prompts.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = join(dirname(fileURLToPath(import.meta.url)), '..');
const cast = JSON.parse(readFileSync(join(HERE, 'src/game/battle/cast.json'), 'utf8'));

/** 직업마다: 한국어 이름, 신발(구도를 발끝까지 잡게), 공격 동작 한 줄, 게임 기술 이름 */
const JOB = {
  hero: ['주인공', 'simple boots', 'lunging forward to the right with a long diagonal sword slash, sword arm fully extended', '베기'],
  lord: ['영주', 'black boots', 'drawing the sword from the hip in one fast horizontal slash to the right, robe and mantle swept by the motion, calm face', '베기'],
  elder: ['옛 세대', 'worn leather shoes', 'swinging the gnarled walking stick down toward the right with both hands, bent back, gritted teeth', '지팡이 휘두르기'],
  blacksmith: ['대장장이', 'heavy work boots', 'swinging the heavy forging hammer down from high overhead toward the right with both hands, whole body twisting into the blow', '망치 내려치기'],
  tailor: ['재봉사', 'soft cloth shoes', 'slashing forward to the right with a short belt knife held low, other arm back for balance, nervous determined face', '단검 긋기'],
  innkeeper: ['여관 주인', 'wooden clogs', 'slashing forward to the right with a short kitchen knife, apron flaring, other arm back for balance', '단검 긋기'],
  teacherKnight: ['기사 출신 교사', 'worn riding boots', 'stepping in with a clean trained sword thrust to the right, robe flaring over the old gambeson, steady eyes', '베기'],
  knight: ['기사', 'armored steel boots', 'swinging the longsword in a huge two-handed diagonal slash toward the right, tabard flaring, armored weight on the front foot', '베기·내려베기'],
  physician: ['의원', 'neat leather boots', 'slashing forward to the right with a small sharp knife held low, coat swinging, cold careful face', '단검 긋기'],
  miller: ['방앗간', 'heavy wooden clogs', 'swinging a long heavy wooden mill pole toward the right with both hands like a club, flour dust shaking off the clothes', '방앗간 막대 휘두르기'],
  guard: ['경비병', 'plain leather boots', 'thrusting the short spear straight forward to the right, round wooden shield raised on the other arm, braced stance', '창 찌르기'],
  stoneKeeper: ['보온석 관리인', 'thick-soled work shoes', 'slashing forward to the right with a short work knife held in a heavy fireproof glove, other arm back', '단검 긋기'],
  official: ['교사·징세관', 'polished shoes', 'slashing forward to the right with a short knife, awkward untrained stance, other hand clutching the ledger', '단검 긋기'],
  forestHunter: ['숲 사냥꾼', 'fur-trimmed boots', 'drawing the curved yew bow to full draw aiming to the right, arrow nocked, string at the cheek, feet planted', '활 쏘기'],
  scout: ['길잡이', 'soft wrapped boots', 'shooting the short recurve bow to the right at full draw, leaning forward on the front foot, arrow nocked', '활 쏘기'],
  merchant: ['상인', 'buckled shoes', 'slashing forward to the right with a small ornate knife, untrained stance, coin pouch swinging', '단검 긋기'],
  hunter: ['헌터', 'soft leather boots', 'slashing low and fast to the right with the serrated short blade, cloak whipping behind, hard eyes', '톱니 칼 베기'],
  braceletMage: ['마법사 · 유물 팔찌', 'sandals', 'punching forward to the right with the arm wearing the relic bracelet, a ring of rippling compressed air bursting from the fist, the bracelet does not glow', '바람통 팔찌'],
  wandMage: ['마법사 · 유물 지팡이', 'soft boots', 'thrusting the carved relic staff forward to the right with both hands, robe blown back by the force, the staff does not glow', '유물 지팡이'],
  frostMage: ['마법사 · 냉기', 'long boots', 'flicking a small sharp shard of ice from one fingertip toward the right, arm snapped forward, coat flaring, no glow on the hand', '얼음 손톱'],
  youth: ['같은 반 친구', 'simple shoes', 'swinging the wooden practice staff toward the right with both hands, clumsy but fierce, satchel swinging', '막대 휘두르기'],
  riverWorker: ['강꾼', 'tall wading boots', 'swinging the stone forearm down toward the right like a club, the stone hand keeps its fixed cupped shape and holds nothing, the flesh hand empty and pulled back', '돌 팔뚝 내려치기'],
  earthWorker: ['흙꾼', 'straw sandals', 'swinging the square spade down from overhead toward the right with both hands, sweat flying, whole body in the blow', '삽 내려치기'],
  farmer: ['농부', 'worn cloth shoes', 'bringing the long iron hoe down from over the shoulder toward the right with both hands, chopping hard into the ground like breaking stiff soil, rolled-up trousers, back bent into the swing', '괭이 내려찍기'],
};

/**
 * 출연진(cast.json)에 아직 없지만 대기 그림을 먼저 뽑아 둔 사람. 공격 그림도 미리 뽑아 둔다.
 * 출연진에 넣으면 여기서 빼고 cast.json으로 옮긴다. dir은 art/combat에서 본 대기 그림 폴더다.
 */
const PENDING = [];

/**
 * 피격 그림에서 손에 든 것. 맞고 휘청여도 놓지 않는다. 문자열이면 "그것을 쥔 채 크게 벌어진다",
 * { pose }면 그 줄을 그대로 쓴다(빈손·돌 팔처럼 쥔 것이 없는 사람).
 */
const HIT_HOLD = {
  hero: 'the sword',
  lord: 'the sword',
  elder: 'the gnarled walking stick',
  blacksmith: 'the heavy forging hammer',
  tailor: 'the short belt knife',
  innkeeper: 'the short kitchen knife',
  teacherKnight: 'the sword',
  knight: 'the longsword',
  physician: 'the small sharp knife',
  miller: 'the long wooden mill pole',
  guard: 'the short spear, the round wooden shield arm knocked aside',
  stoneKeeper: 'the short work knife in the heavy fireproof glove',
  official: 'the short knife, the ledger clutched to the chest',
  forestHunter: 'the curved yew bow',
  scout: 'the short recurve bow',
  merchant: 'the small ornate knife',
  hunter: 'the serrated short blade',
  braceletMage: { pose: 'the arm wearing the relic bracelet flung out to the side, the bracelet does not glow' },
  wandMage: 'the carved relic staff',
  frostMage: { pose: 'both hands empty and flung up, no glow on the hands' },
  youth: 'the wooden practice staff',
  riverWorker: { pose: 'the stone forearm flung out to the side, the stone hand keeps its fixed cupped shape and holds nothing' },
  earthWorker: 'the square spade',
  farmer: 'the long iron hoe',
};
/** 맞는 순간 (주인공 피격 그림 gen-hero-skill-prompts.mjs와 같은 줄) */
const HIT_POSE = 'recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot';
const hitHold = (job) => {
  const h = HIT_HOLD[job];
  if (!h) throw new Error(`HIT_HOLD에 없는 직업: ${job}`);
  return typeof h === 'string' ? `${h} still gripped but swung wide, the free hand flung up` : h.pose;
};
/** 피격 그림은 남자 주인공(hero-m-01)만 이미 있다 (art/combat/hero/hero-m-01-hit.png) */
const HIT_DONE = new Set(['hero-m-01']);

const STYLE = 'dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur';

/** 피격은 앞으로 내딛지 않는다 (STYLE의 dynamic action pose·weight on the front foot을 뺀다) */
const HIT_STYLE = STYLE.replace('dynamic action pose, weight on the front foot, ', '');

const GENDER = { M: '남', F: '여' };
const byId = new Map(cast.map((c) => [c.id, c]));
const exists = (f) => existsSync(join(HERE, 'art/combat', f));
/** 제 원본(art/combat/attack/, 이 PC에만 있다) 또는 제 오린 그림(cast-attack·cast-hit, git에 있다)이 있나 */
const own = (id, pose) => exists(`attack/${id}-${pose}.png`) || exists(`attack/${id}-${pose}_L.png`) || exists(`cast-${pose}/${id}.png`);
/** 같은 직업·성별에서 그림을 가진 사람 (게임이 함께 쓴다: battle/cast.ts poseIds) */
const sharedFrom = (id, pose) => {
  const me = byId.get(id) ?? PENDING.find((p) => p.id === id);
  if (!me) return null;
  const mate = [...cast, ...PENDING].find((d) => d.id !== id && d.job === me.job && d.gender === me.gender && own(d.id, pose));
  return mate ? mate.id : null;
};
/** 받은 것으로 치나: 제 그림, 또는 같은 직업·성별 그림을 함께 쓴다 */
const have = (id, pose) => own(id, pose) || !!sharedFrom(id, pose);
/** 다른 성별 그림을 poseFrom으로 빌려 쓰는 중 (제 그림을 뽑아야 한다) */
const borrowed = (id, pose) => {
  const from = byId.get(id)?.poseFrom;
  return !have(id, pose) && from && own(from, pose) ? from : null;
};
const mark = (id, pose) =>
  own(id, pose) ? ' · ✅ 받음' : sharedFrom(id, pose) ? ` · ✅ 같은 직업·성별 \`${sharedFrom(id, pose)}\` 그림을 함께 씀` : borrowed(id, pose) ? ` · 🔁 지금은 \`${borrowed(id, pose)}\` 그림을 빌려 씀` : '';
const missing = new Set();
const rows = [];
for (const c of [...cast, ...PENDING]) {
  if (c.job.startsWith('party') || c.job === 'manorMaster') continue; // 토벌대는 gen-party-prompts.mjs가 따로 만든다
  const job = JOB[c.job];
  if (!job) {
    missing.add(c.job);
    continue;
  }
  const [, shoes, pose] = job;
  const prompt = [`full body action illustration from head to ${shoes}`, 'three-quarter side profile facing right', pose, STYLE].join(', ');
  const hit = [`full body action illustration from head to ${shoes}`, 'three-quarter side profile facing right', HIT_POSE, hitHold(c.job), HIT_STYLE].join(', ');
  rows.push({ c, prompt, hit });
}
if (missing.size) throw new Error(`JOB에 없는 직업: ${[...missing].join(', ')}`);

const order = Object.keys(JOB);
rows.sort((a, b) => order.indexOf(a.c.job) - order.indexOf(b.c.job) || a.c.id.localeCompare(b.c.id));

const leftAttack = rows.filter((r) => !have(r.c.id, 'attack') && !(r.c.id === 'hero-m-01')).map((r) => r.c.id);
let md = `# 전투 출연진 공격 그림 프롬프트 (${rows.length}장)

남은 것 ${leftAttack.length}장: ${leftAttack.map((id) => `\`${id}\``).join(', ')}. 받은 줄에는 ✅가 붙는다(남자 주인공 공격 그림은 \`art/combat/hero/\`에 따로 있다). 직업·성별이 같고 얼굴만 다른 사람들은 그림 하나를 함께 쓰므로 한 장만 뽑으면 된다(\`battle/cast.ts poseIds\`). 🔁는 같은 직업의 다른 성별 그림을 빌려 쓰는 중이라는 뜻이다(\`cast.json\`의 \`poseFrom\`). 제 그림을 받으면 그쪽을 쓴다.

전투 출연진(\`src/game/battle/cast.json\`) 한 사람마다 한 줄이다. 공격 동작은 게임에서 그 직업이 쓰는 기술(옛 대치 전투 기준)에 맞췄다.
이 파일은 \`node scripts/gen-attack-prompts.mjs\`가 만든다. 출연진이 늘면 다시 돌린다.
농부처럼 출연진에 아직 없지만 대기 그림을 먼저 뽑아 둔 사람은 맨 끝에 둔다(생성기의 \`PENDING\`). 편집 칸 경로가 \`art/portraits/\` 쪽이다.

## 쓰는 법 (미드저니 웹, 대기 그림 뽑을 때와 같은 v9 방식)

1. 한 번만: **스타일** 칸에 \`art/combat/heroine-attack.png\`(여주 공격 그림 한 장)를 두고, 설정에서 **raw**를 켠다. 대기 그림을 뽑을 때 넣어 둔 여주 대기 그림은 뺀다. 숲 거인 그림은 넣지 않는다.
2. 한 줄마다: 그 사람의 **대기 원본**(\`art/combat/idle/\` 아래 적힌 파일)을 **편집** 칸에 둔다. "영감으로 사용"은 끄고, 앞 사람 그림은 뺀다. 아래 프롬프트를 그대로 붙여 넣는다. \`--iw\`·\`--ow\`는 넣지 않는다.
3. 넷 가운데 하나를 골라 \`<id>-attack.png\`로 받는다(예: \`guard-f-01-attack.png\`). 받은 그림은 \`art/combat/attack/\`에 모은다.
4. 결과가 **왼쪽을 보면 다시 뽑지 말고** 이름 끝에 \`_L\`을 붙인다(\`guard-f-01-attack_L.png\`). 오릴 때 뒤집는다. "왼쪽을 봄"이라고 적힌 사람은 대기 원본이 왼쪽을 보고 있어 공격도 왼쪽으로 나오기 쉽다.

## 고를 때

- 대기 그림과 같은 사람인가: 얼굴, 머리, 옷 색, 키(7등신)
- 연장이 화면 밖으로 잘리지 않았는가. 잘리면 같은 줄을 \`--ar 11:16\` 대신 \`--ar 4:5\`로 한 번 더 돌린다
- 빛나는 데가 없는가. 유물(팔찌·지팡이)은 쓸 때도 빛나지 않는다(규칙 30). 냉기 마법사는 손톱이 이미 얼음으로 바뀐 뒤 튕기는 순간이라 손이 빛나지 않는다(바뀌는 동안의 빛은 게임이 따로 그린다)
- 강꾼은 돌 팔이 한쪽뿐이고 돌 손이 아무것도 쥐지 않는가(규칙 5·42)
- 발끝까지 나왔는가, 발밑에 그림자·먹물이 없는가
`;

let lastJob = null;
let n = 0;
for (const { c, prompt } of rows) {
  if (c.job !== lastJob) {
    const [name, , , skill] = JOB[c.job];
    const count = rows.filter((r) => r.c.job === c.job).length;
    md += `\n\n## ${name} (${count}장 · 기술 ${skill})\n`;
    lastJob = c.job;
  }
  n++;
  const notes = [c.flip ? '왼쪽을 봄' : '', c.check ?? ''].filter(Boolean).join(' · ');
  md += `\n**${n}. \`${c.id}\`** · ${GENDER[c.gender]}${notes ? ` · ${notes}` : ''}${mark(c.id, 'attack')} · 편집 칸 \`${c.dir ?? 'idle/'}${c.src}\`\n\n\`\`\`\n${prompt}\n\`\`\`\n`;
}

writeFileSync(join(HERE, 'art/combat/prompts-attack.md'), md);
console.log(`art/combat/prompts-attack.md: ${rows.length}줄`);

// ───────── 피격 그림 ─────────

/** 사람 전투 그림의 화풍 참고 그림 (미드저니에 이미 올라가 있다) */
const STYLE_REF = 'https://s.mj.run/_gxSDzAdQD8';
/** 대기 원본의 미드저니 주소. 파일 이름의 작업 번호와 몇째 그림인지로 만든다. 번호가 없으면 저장소의 오린 그림을 쓴다 */
const editRef = (c) => {
  const m = c.src.match(/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})_([0-3])(?:_L)?\.png$/);
  return m ? `https://cdn.midjourney.com/${m[1]}/0_${m[2]}.png` : `https://raw.githubusercontent.com/one3883/midas-front/main/midas/art/combat/cast/${c.id}.png`;
};
/** 붙여 넣기만 하면 참고 그림이 함께 들어가는 끝부분 */
const refs = (c) => `--raw --sref ${STYLE_REF} --edit ${editRef(c)} --v 8.2`;

// 직업·성별이 같은 사람은 피격 그림 한 장을 함께 쓰므로 묶음마다 한 사람만 줄을 둔다(공격 그림을 가진 사람, 없으면 첫 사람)
const groupKey = (c) => `${c.job}-${c.gender}`;
const hitRep = new Map();
for (const r of rows) {
  if (HIT_DONE.has(r.c.id)) continue;
  const k = groupKey(r.c);
  const cur = hitRep.get(k);
  if (!cur || (!own(cur.c.id, 'attack') && own(r.c.id, 'attack'))) hitRep.set(k, r);
}
/** 같은 직업·성별이라도 머리색이나 모양이 달라 남의 맞는 그림을 쓰면 딴사람이 되는 사람은 따로 뽑는다 (2026-12-26) */
const HIT_OWN = new Set(['knight-f-03', 'physician-f-02', 'stoneKeeper-m-02', 'hunter-f-03', 'hunter-m-01', 'youth-f-02', 'youth-f-03', 'farmer-f-02']);
const hitRows = rows.filter((r) => hitRep.get(groupKey(r.c)) === r || HIT_OWN.has(r.c.id));
let hmd = `# 전투 출연진 피격 그림 프롬프트 (${hitRows.length}장)

전투에서 맞는 순간 잠깐 보이는 그림이다. 출연진(\`src/game/battle/cast.json\`)과 농부(생성기의 \`PENDING\`)의 직업·성별마다 한 줄이다. 직업·성별이 같고 얼굴만 다른 사람들은 이 한 장을 함께 쓰고(\`battle/cast.ts poseIds\`), 머리색이나 머리 모양이 다른 사람은 따로 뽑는다.
이 파일은 \`node scripts/gen-attack-prompts.mjs\`가 공격 프롬프트와 함께 만든다. 남자 주인공 피격 그림은 이미 있어서(\`art/combat/hero/hero-m-01-hit.png\`) 뺐다.
맞는 자세는 남자 주인공 피격 그림과 같다: 오른쪽에서 크게 맞아 왼쪽 뒤로 휘청이고, 얼굴은 여전히 오른쪽(적)을 본다. 손에 든 것은 놓지 않는다.

## 쓰는 법

1. 상자 하나를 통째로 복사해 미드저니에 붙여 넣는다. 글 끝의 \`--sref\`(스타일)와 \`--edit\`(그 사람의 대기 그림) 주소로 참고 그림이 함께 들어가므로 스타일·편집 칸은 비워 둔다.
2. 처음에는 한 장만 돌려 본다. 그림이 들어가지 않으면 적힌 대기 원본을 편집 칸에 끌어 넣고 글에서 \`--edit 주소\`만 지운다.
3. 넷 가운데 하나를 골라 \`<id>-hit.png\`로 받아 \`art/combat/attack/\`에 둔다(공격 원본과 같은 폴더. 예: \`guard-f-01-hit.png\`). 왼쪽을 보면 다시 뽑지 말고 이름 끝에 \`_L\`을 붙인다.
4. \`node scripts/build-cast.mjs\`를 돌리면 \`art/combat/cast-hit/<id>.png\`가 생긴다. 지금의 대열 전투는 미카의 맞는 그림만 읽으므로, 받은 뒤 \`battle-dd/art.ts hitUrl\`에 이어야 보인다.

## 고를 때

- 대기 그림과 같은 사람인가: 얼굴, 머리, 옷 색, 키
- 얼굴이 오른쪽을 보는가(몸은 뒤로 젖혀도 시선은 적 쪽). 등을 보이면 다시 뽑는다
- 피·상처를 그리지 않았는가. 맞는 순간만이고, 다친 정도는 게임이 숫자로 보여 준다
- 빛나는 데가 없는가, 발끝까지 나왔는가, 발밑에 그림자·먹물이 없는가
- 강꾼은 돌 팔이 한쪽뿐이고 돌 손이 아무것도 쥐지 않는가(규칙 5·42)
`;
lastJob = null;
n = 0;
for (const { c, hit } of hitRows) {
  if (c.job !== lastJob) {
    const [name] = JOB[c.job];
    const count = hitRows.filter((r) => r.c.job === c.job).length;
    hmd += `\n\n## ${name} (${count}장)\n`;
    lastJob = c.job;
  }
  n++;
  const notes = [c.flip ? '왼쪽을 봄' : '', c.check ?? ''].filter(Boolean).join(' · ');
  hmd += `\n**${n}. \`${c.id}\`** · ${GENDER[c.gender]}${notes ? ` · ${notes}` : ''}${mark(c.id, 'hit')} · 편집 칸 \`${c.dir ?? 'idle/'}${c.src}\`\n\n\`\`\`\n${hit} ${refs(c)}\n\`\`\`\n`;
}
writeFileSync(join(HERE, 'art/combat/prompts-hit.md'), hmd);
console.log(`art/combat/prompts-hit.md: ${hitRows.length}줄`);
