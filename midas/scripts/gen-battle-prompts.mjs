// 초상화 하나마다 전투 대기 그림 미드저니 프롬프트 한 줄을 만든다 → art/combat/prompts-all.md
// 분류는 ui/portrait.ts classifyPortrait와 같게 둔다 (그쪽을 고치면 여기도 고친다). 실행: node scripts/gen-battle-prompts.mjs
import { readdirSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const HERE = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const ROOT = join(HERE, 'art/portraits');
const OUT = join(HERE, 'art/combat/prompts-all.md');

function walk(dir, rel = '') {
  const out = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    const r = rel ? `${rel}/${f}` : f;
    if (statSync(p).isDirectory()) {
      if (r === 'out' || r === 'src') continue;
      out.push(...walk(p, r));
    } else if (f.endsWith('.png') && !f.endsWith(' (1).png')) out.push(r);
  }
  return out;
}
function gender(file) {
  if (file.includes('young_woman') || file.includes('old_woman')) return 'F';
  if (file.includes('young_man') || file.includes('old_man') || file.includes('마을 영주 남작')) return 'M';
  return null;
}
function classify(rel) {
  const slash = rel.indexOf('/');
  const folder = slash >= 0 ? rel.slice(0, slash) : '';
  const file = slash >= 0 ? rel.slice(slash + 1) : rel;
  if (!folder) {
    if (file.includes('마을 영주 남작')) return 'lord';
    if (file.includes('blacksmith')) return 'blacksmith';
    if (file.includes('village_tailor')) return 'tailor';
    if (file.includes('innkeeper')) return 'innkeeper';
    if (file.includes('knight_turned_schoolteacher')) return 'teacherKnight';
    if (file.includes('knight')) return 'knight';
    if (file.includes('village_physician')) return 'physician';
    if (file.includes('miller')) return 'miller';
    return null;
  }
  if (folder === '경비병') return 'guard';
  if (folder === '궁수,성 벽파수꾼') return 'sentry';
  if (folder === '교사·보온석 관리인·징세관') return file.includes('_orange_') ? 'stoneKeeper' : 'official';
  if (folder === '궁수.숲 사냥꾼') return 'forestHunter';
  if (folder === '궁수,길잡이') return 'scout';
  if (folder === '상인,행상') return 'merchant';
  if (folder === '헌터,호위') return 'hunter';
  if (folder === '마법사,유물팔찌') return 'braceletMage';
  if (folder === '마법사,유물지팡이') return 'wandMage';
  if (folder === '마법사 · 냉기 변환') return 'frostMage';
  if (folder.startsWith('미형 캐릭터')) return 'youth';
  if (folder.startsWith('옛 세대')) return 'elder';
  if (folder === 'npc') {
    if (file.includes('one_forearm_and_hand_tu')) return 'riverWorker';
    if (file.includes('bbdf89ed') || file.includes('d3bba67f')) return 'scholar';
    if (file.includes('58bc7d13') || file.includes('afb9b1c2') || file.includes('3e02dfa3-c106-4fb2-bf6d-f8ef0ab420bc_1') || file.includes('53aa4ec4-c3cc-426f-b0bd-85f2da412259_3')) return 'earthWorker';
    if (file.includes('bcd94e88') || file.includes('7922401f-7bef-48d0-8e85-fcfa0fad7e16_3') || file.includes('62ed4a3f-f4bd-4c93-a986-cf800026fbf6_1') || file.includes('b92f79aa-bfda-4625-9f56-daa54e106bcd_2')) return 'carrier';
    if (file.includes('cdbf0b0a')) return 'hunter';
    if (file.includes('25829fb4') || file.includes('b92f79aa-bfda-4625-9f56-daa54e106bcd_3') || file.includes('a1e1c93f')) return 'merchant';
    if (['3e02dfa3-c106-4fb2-bf6d-f8ef0ab420bc_0', '3e02dfa3-c106-4fb2-bf6d-f8ef0ab420bc_2', '0ec967f4', 'b805e5fa', '58e55043', '53aa4ec4-c3cc-426f-b0bd-85f2da412259_1', '8f9f5501', '15e79c67', 'ae65abe5'].some((k) => file.includes(k))) return 'artisan';
    return 'farmer';
  }
  return null;
}
const PLAYER = ['cece1e86-33aa-4a03-a4dd-1a0f988ea67b_0.png', 'ec43d765-8e91-44de-b563-e3a455d6b505_0.png'];

/** 직업마다: 한국어 이름, 신발(구도를 발끝까지 잡게 콕 집는다), 자세·연장 한 줄 */
const JOB = {
  lord: ['영주', 'black boots', 'calm still pose with one hand resting on a sheathed sword at his hip, old bald village lord with crossed scars on the forehead and a long white beard, black robe under a dark plum mantle'],
  elder: ['옛 세대', 'worn leather shoes', 'slightly bent back, a gnarled walking stick in one hand, faded wool coat'],
  blacksmith: ['대장장이', 'heavy work boots', 'a heavy forging hammer hanging from one hand, scorched leather apron, muscular forearms'],
  tailor: ['재봉사', 'soft cloth shoes', 'large iron shears held open in one hand, measuring tape around the neck, tidy vest'],
  innkeeper: ['여관 주인', 'wooden clogs', 'a meat cleaver in one hand and a wooden tray in the other, long stained apron, rolled sleeves'],
  teacherKnight: ['기사 출신 교사', 'worn riding boots', 'a book in one hand, an old sheathed sword at the hip, plain teacher robe over an old padded gambeson'],
  knight: ['기사', 'armored steel boots', 'longsword held point-down in front with both hands on the pommel, battered steel breastplate and slate blue tabard'],
  physician: ['의원', 'neat leather boots', 'rolled bandage in one hand, medicine satchel at the hip, long dark coat'],
  miller: ['방앗간', 'heavy wooden clogs', 'a sack of grain slung over one shoulder, flour-dusted work clothes'],
  guard: ['경비병', 'plain leather boots', 'short spear held upright, round wooden shield on the other arm, grey padded clothes'],
  sentry: ['성벽 파수꾼', 'plain leather boots', 'longbow held at the side, leather bracer, quilted jacket'],
  stoneKeeper: ['보온석 관리인', 'thick-soled work shoes', 'long iron tongs held at the side, heavy fireproof gloves, soot on the cheek'],
  official: ['교사·징세관', 'polished shoes', 'a ledger held against the chest, long robe or official doublet'],
  forestHunter: ['숲 사냥꾼', 'fur-trimmed boots', 'curved yew bow held loosely in the left hand, quiver of arrows, quilted vest'],
  scout: ['길잡이', 'soft wrapped boots', 'short recurve bow in hand, arrows over one shoulder, light leather jerkin'],
  merchant: ['상인', 'buckled shoes', 'a brass hand scale in one hand, coin pouch on a strap'],
  hunter: ['헌터', 'soft leather boots', 'a serrated short blade held low, worn leather armor, hooded travel cloak thrown back'],
  braceletMage: ['마법사 · 유물 팔찌', 'sandals', 'broad engraved relic bracelet on the right wrist, not glowing, layered travel robes'],
  wandMage: ['마법사 · 유물 지팡이', 'soft boots', 'a carved relic staff held upright, not glowing, faded mantle over a long tunic'],
  frostMage: ['마법사 · 냉기', 'long boots', 'one fingertip turned to cloudy ice, not glowing, long coat'],
  youth: ['같은 반 친구', 'simple shoes', 'school satchel on one shoulder, a wooden practice staff held loosely'],
  riverWorker: ['강꾼', 'tall wading boots', 'only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat'],
  scholar: ['학자', 'cloth shoes', 'a book and a quill in hand, satchel full of papers'],
  earthWorker: ['흙꾼', 'straw sandals', 'a square spade planted in front with both hands on the handle, sweat-stained shirt with rolled sleeves'],
  carrier: ['운반꾼', 'sturdy short boots', 'wooden carrying pole across the shoulders, thick padded leather gloves'],
  artisan: ['공방 장인', 'work shoes', 'a wooden mallet in one hand and a chisel in the other, stained workshop apron'],
  farmer: ['농부', 'worn cloth shoes', 'a long iron hoe resting on one shoulder, rolled-up trousers, relaxed stance'],
};
const ORDER = Object.keys(JOB);

const STYLE = 'heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art';
const STOP = new Set(['a', 'an', 'and', 'with', 'over', 'of', 'the', 'in', 'on', 'one', 'to', 'turned', 'by', 'at', 'coin', 'three', 'looks', 'hazel', 'wool', 'warm']);

/** 파일 이름에 남은 초상화 프롬프트 앞부분을 사람 설명으로 쓴다 (잘린 마지막 낱말은 버린다) */
function identity(file, key) {
  if (key === 'lord') return '';
  const m = file.match(/^sdf_(.+?)_[0-9a-f]{8}-[0-9a-f]{4}-/);
  if (!m) return '';
  const words = m[1].split('_').filter(Boolean);
  words.pop(); // 잘린 낱말
  const ADJ = new Set('faded brown red dark light short long neat warm high blue grey gray black white deep pale olive sandy plain worn crooked broad cool calm wavy messy tied small round thick curly ochre moss green rust ash copper indigo yellow orange purple silver chestnut navy straight layered folded hooded heart-shaped elegant sculpted'.split(' '));
  while (words.length && (STOP.has(words[words.length - 1]) || ADJ.has(words[words.length - 1]))) words.pop();
  return words.join(' ').replace(/\bpla$/, '');
}

/** 초상화의 미드저니 주소. 파일 이름의 작업 번호로 만든다. 번호가 없는 그림은 저장소 주소를 쓴다 */
const editRef = (rel) => {
  const m = rel.match(/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})_([0-3])\.png$/);
  return m ? `https://cdn.midjourney.com/${m[1]}/0_${m[2]}.png` : `https://raw.githubusercontent.com/one3883/midas-front/main/midas/art/portraits/${encodeURI(rel)}`;
};
/** 붙여 넣기만 하면 참고 그림이 함께 들어가는 끝부분. 지금 있는 대기 그림을 뽑을 때와 같은 스타일 그림이다 */
const refs = (rel) => `--raw --sref https://s.mj.run/_szD6LsqEug --edit ${editRef(rel)} --v 8.2`;

const rows = [];
for (const rel of walk(ROOT).sort((a, b) => a.localeCompare(b))) {
  const g = gender(rel);
  if (g && PLAYER.some((p) => rel.endsWith(p))) continue;
  const key = classify(rel);
  if (!key || !g) continue;
  const file = rel.slice(rel.lastIndexOf('/') + 1);
  let who = identity(file, key);
  if (key === 'riverWorker') who = who.replace(/ one forearm( and hand)?$/, '');
  const [, shoes, pose] = JOB[key];
  const prompt = [`full body standing illustration from head to ${shoes}`, 'three-quarter side profile facing right', who, pose, STYLE].filter(Boolean).join(', ') + ` ${refs(rel)}`;
  rows.push({ key, g, rel, prompt });
}
rows.sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key) || a.g.localeCompare(b.g) || a.rel.localeCompare(b.rel));

let md = `# 초상화마다 전투 대기 그림 프롬프트 (${rows.length}장)

\`art/portraits/\`의 초상화 하나마다 한 줄이다. 게임이 초상화를 고르는 분류(\`ui/portrait.ts\`)와 같게 나눴다.
구도(머리부터 신발까지)를 맨 앞에 못 박고, 초상화 파일 이름에 남은 생김새 한 줄과 그 직업의 자세·연장, 화풍을 붙였다. 생김새는 편집 칸의 초상화가 맡으므로 글은 짧게 둔다.
이 파일은 \`node scripts/gen-battle-prompts.mjs\`가 만든다. 초상화가 바뀌면 다시 돌린다.

## 쓰는 법 (미드저니 웹)

1. 상자 하나를 통째로 붙여 넣는다. 스타일 그림(\`--sref\`)과 그 초상화(\`--edit\`) 주소가 글 끝에 있으므로 스타일·편집 칸은 비워 둔다.
2. 그림이 안 들어가면 적힌 초상화를 편집 칸에 끌어 넣고 글에서 \`--edit 주소\`만 지운다. 싸울 때 모습이 초상화와 다른 사람만 모은 목록은 [prompts-portrait-match.md](prompts-portrait-match.md)다.
3. 넷 가운데 하나를 골라 \`직업-성별-번호-idle.png\`로 받는다 (예: \`farmer-m-03-idle.png\`). 마음에 드는 게 없으면 같은 줄을 한 번 더 돌린다.
4. 공격·피격은 고른 대기 그림을 편집 칸에 넣고 \`midjourney-prompts.md\` 2장의 자세 문장으로 뽑는다.

`;
let last = '';
let n = 0;
for (const r of rows) {
  const head = `${JOB[r.key][0]}`;
  if (head !== last) {
    const cnt = rows.filter((x) => x.key === r.key);
    md += `\n## ${head} (남 ${cnt.filter((x) => x.g === 'M').length} · 여 ${cnt.filter((x) => x.g === 'F').length})\n\n`;
    last = head;
  }
  n++;
  md += `**${n}. ${r.g === 'M' ? '남' : '여'}** · 초상화 \`${r.rel}\`\n\n\`\`\`\n${r.prompt}\n\`\`\`\n\n`;
}
writeFileSync(OUT, md.replace(/\n/g, '\r\n').replace(/\r\r\n/g, '\r\n'));
const byKey = {};
for (const r of rows) byKey[r.key] = (byKey[r.key] ?? 0) + 1;
console.log(rows.length, JSON.stringify(byKey));
console.log(rows.slice(0, 3).map((r) => r.prompt.slice(0, 200)).join('\n'));
console.log(rows.filter((r) => r.key === 'riverWorker').slice(0, 1).map((r) => r.prompt.slice(0, 260)).join('\n'));

// ───────── 초상화와 전투 그림이 다른 사람만 ─────────

/** 대기 그림이 없어 초상화와 다른 모습으로 싸우는 사람들. [묶음, 초상화 번호, 생김새]. 비슷하게 생긴 초상화는 한 장으로 묶었다 (2026-12-26 눈으로 견줌) */
const MISMATCH = [
  ['A', '2742ca86-9619-4975-ab59-816bb6ab90a0_0', '긴 갈색 머리'],
  ['A', 'a6978730-7db2-4fed-b7d1-fe9067d9419c_2', '긴 검은 머리'],
  ['A', 'c6b323b0-0cab-4425-80b8-ce1c5ef2e2e0_2', '옅은 갈색 곱슬'],
  ['A', 'cece1e86-33aa-4a03-a4dd-1a0f988ea67b_2', '짧은 검은 머리'],
  ['A', '710c6d91-388b-418c-bbe2-29b6b04a2848_1', '검은 곱슬, 두건'],
  ['A', 'ee1e9a51-dc8b-402c-9dc6-31c997fc83f2_2', '흰 곱슬'],
  ['A', '2500946b-d320-430f-98ed-37fdc5f350ae_1', '묶은 갈색 머리'],
  ['A', '87833e61-1f10-4a79-9b8e-cbe076a2fa5e_0', '검은 바가지 머리'],
  ['A', '62289942-2d2d-4540-9a23-3cec6e96cb18_3', '민머리 활잡이'],
  ['A', '2ca705e9-7ba6-4d0e-8fa7-1254765af7de_1', '긴 갈색 머리'],
  ['A', '84d5b970-4fe8-41e8-9649-1371998fd78d_2', '회색빛 곱슬'],
  ['A', '8abe6a9b-577b-4ea7-9655-66ccf1066d5f_2', '땋은 붉은 머리'],
  ['B', '7922401f-7bef-48d0-8e85-fcfa0fad7e16_3', '짧은 갈색 머리'],
  ['B', '62ed4a3f-f4bd-4c93-a986-cf800026fbf6_1', '갈색 단발'],
  ['B', '0ec967f4-ec14-4658-8a10-155c9937e7c3_3', '갈색 바가지 머리'],
  ['B', 'b805e5fa-84bc-4dbd-9869-d67bd3823c33_0', '묶은 검은 머리, 흉터'],
  ['B', '8f9f5501-a006-4dc7-9023-50ffc009baf4_2', '묶은 검은 머리, 흉터'],
  ['C', 'a1e1c93f-8e75-47ef-b160-a9582d4f02d9_0', '머릿수건'],
  ['C', '25829fb4-df9f-4193-9b30-8419b66a57db_0', '짧은 갈색 머리'],
  ['C', '98a1ac89-caba-4586-b46b-d35624019725_2', '은빛 머리'],
  ['C', '40b07945-9756-4437-b2ce-eaa1a7c834e8_2', '주황 곱슬'],
  ['C', 'a8df4b6a-8ab9-4174-9b20-51c67e07ace6_2', '갈색 단발'],
  ['C', '177a6372-ef8d-437e-b3aa-01d77ccb1d84_2', '민머리 활잡이'],
  ['C', 'cdbf0b0a-20f6-4a34-b79f-907d793d9319_0', '묶은 검은 머리, 흰 셔츠'],
  ['C', 'a203cc79-c4a3-479a-929b-1e180e465977_1', '붉은 두건'],
  ['C', '6fa93a32-6a5e-4932-8027-f55ce2284e83_3', '검은 단발, 주황 조끼'],
  ['C', '4eadbdc6-a462-44e1-9844-dd986fc161d7_2', '갈색 단발'],
  ['C', 'ec43d765-8e91-44de-b563-e3a455d6b505_2', '긴 남색 머리, 흰 두건'],
  ['C', '3b713ce0-88a4-4419-bcd8-ea210274bc87_0', '흰 머리, 짙은 피부, 두건'],
  ['C', '9f2a7126-a8a7-48a8-adb6-c950fae9aa58_0', '검은 단발'],
  ['C', '581a9ef3-8f98-48ba-96a0-b2d9941bf4b2_1', '짧게 민 검은 머리'],
  ['C', '656d5f7e-20b8-4de5-be31-965700281bb8_2', '짧게 민 밝은 머리'],
  ['C', 'a2b367e1-02f8-45a8-a48c-d1e89b27c70e_3', '검은 단발'],
  ['C', '0d222c53-0b6a-48e3-bb08-a7fc96ef85f4_2', '짧게 민 검은 머리'],
  ['C', '7a0b45b9-8f76-4397-b10c-7a16f5e0d9cc_0', '검은 앞머리'],
  ['C', '17589a23-7d99-4cc4-869a-e32ef5b1c669_3', '넘긴 회색 머리'],
];

const PARTS = {
  A: ['그 직업의 남자 그림이 없어 **여자 그림으로 싸우는** 사람', '가장 급하다. 남학생이 가장 많다.'],
  B: ['그 직업의 그림이 없어 **다른 직업 그림으로 싸우는** 사람', '운반꾼은 활 든 길잡이, 목수는 대장장이 그림으로 나온다.'],
  C: ['직업과 성별은 맞지만 **머리 모양이나 머리색이 다른** 사람', ''],
};
let mm = `# 초상화와 전투 그림 맞추기 (${MISMATCH.length}장)

대화창 초상화와 싸울 때 모습이 다른 사람들의 대기 그림이다. 이 파일은 \`node scripts/gen-battle-prompts.mjs\`가 만든다(목록은 그 안의 \`MISMATCH\`). 비슷하게 생긴 초상화는 한 장을 함께 쓴다.

## 쓰는 법

1. 상자 하나를 통째로 붙여 넣는다. 초상화와 스타일 그림의 주소가 글 끝에 있으므로 스타일·편집 칸은 비워 둔다. 그림이 안 들어가면 적힌 초상화를 편집 칸에 끌어 넣고 글에서 \`--edit 주소\`만 지운다.
2. 고른 그림은 **이름을 바꾸지 말고** \`art/combat/idle/\`에 넣는다. 이름 속 번호로 공격·맞는 모습 프롬프트에 그 그림 주소가 저절로 들어간다.
3. 받은 사람을 \`src/game/battle/cast.json\`에 더하고 \`node scripts/gen-attack-prompts.mjs\`를 돌리면 그 사람의 공격·맞는 모습 프롬프트가 나온다(운반꾼·공방 장인은 그 생성기의 \`JOB\`에도 한 줄 더한다).
4. 지금 게임은 초상화와 전투 그림을 따로 고른다(\`ui/portrait.ts\`, \`battle/cast.ts castFor\`). 그림을 다 받아도 둘을 짝짓는 코드가 있어야 맞는다.
`;
let k = 0;
for (const [part, [title, note]] of Object.entries(PARTS)) {
  const list = MISMATCH.filter((m) => m[0] === part);
  mm += `\n## ${part}. ${title} (${list.length}장)\n${note ? `\n${note}\n` : ''}`;
  for (const [, id, look] of list) {
    const r = rows.find((x) => x.rel.endsWith(`${id}.png`));
    if (!r) throw new Error(`초상화를 찾지 못함: ${id}`);
    mm += `\n**${++k}. ${JOB[r.key][0]} ${r.g === 'M' ? '남' : '여'} · ${look}** · 초상화 \`${r.rel}\`\n\n\`\`\`\n${r.prompt}\n\`\`\`\n`;
  }
}
writeFileSync(join(HERE, 'art/combat/prompts-portrait-match.md'), mm);
console.log(`art/combat/prompts-portrait-match.md: ${k}줄`);
