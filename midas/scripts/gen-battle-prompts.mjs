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
  const prompt = [`full body standing illustration from head to ${shoes}`, 'three-quarter side profile facing right', who, pose, STYLE].filter(Boolean).join(', ');
  rows.push({ key, g, rel, prompt });
}
rows.sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key) || a.g.localeCompare(b.g) || a.rel.localeCompare(b.rel));

let md = `# 초상화마다 전투 대기 그림 프롬프트 (${rows.length}장)

\`art/portraits/\`의 초상화 하나마다 한 줄이다. 게임이 초상화를 고르는 분류(\`ui/portrait.ts\`)와 같게 나눴다.
구도(머리부터 신발까지)를 맨 앞에 못 박고, 초상화 파일 이름에 남은 생김새 한 줄과 그 직업의 자세·연장, 화풍을 붙였다. 생김새는 편집 칸의 초상화가 맡으므로 글은 짧게 둔다.
이 파일은 \`node scripts/gen-battle-prompts.mjs\`가 만든다. 초상화가 바뀌면 다시 돌린다.

## 쓰는 법 (미드저니 웹)

1. 한 번만: 입력창 왼쪽 그림 칸에 \`art/combat/heroine-idle.png\`(여주 대기 그림 한 장)를 **스타일**로 두고, 설정에서 **raw**를 켠다. 숲 거인 그림은 사람을 뽑을 때 넣지 않는다(이끼·돌결이 묻어난다). 지우지 않으면 다음 생성에도 그대로 남는다.
2. 한 줄마다: 그 줄의 **초상화 파일**을 끌어다 **편집** 칸에 두고("영감으로 사용"은 끈다, 앞 사람 초상화는 뺀다), 아래 프롬프트를 그대로 붙여 넣는다. \`--iw\`·\`--ow\`는 넣지 않는다.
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
