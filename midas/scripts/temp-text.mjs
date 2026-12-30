// [임시] 자리표시 문장을 제미나이에게 한꺼번에 맡기는 도구 (docs/text-todo.md).
//
//   node scripts/temp-text.mjs extract   → tmp-text/묶음-*.md (제미나이에 붙여 넣을 목록) + tmp-text/items.json
//   node scripts/temp-text.mjs apply      → tmp-text/답-*.txt 의 "번호 | 문장" 줄을 코드에 되돌려 넣는다
//   node scripts/temp-text.mjs apply --dry  → 바꾸지 않고 검사만 한다
//
// 같은 원문이 여러 곳에 있으면 번호 하나로 묶어 모두 함께 바꾼다.
// 되돌려 넣을 때 ${…}·{…} 빈칸이 원문과 같은지 검사하고, 다르면 그 줄은 넣지 않는다.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const OUT = path.join(ROOT, 'tmp-text');
const DIRS = ['src/game', 'data'];
const LIT = /(['"`])((?:\\.|(?!\1)[^\\])*?\[임시\](?:\\.|(?!\1)[^\\])*?)\1/g;

/** HTML 틀(`<b>${T('[임시] …')}</b>`) 안에 따옴표로 든 문장이면 틀이 아니라 안쪽 문장만 고른다 */
function inner(m) {
  const deep = [...m[2].matchAll(LIT)];
  return deep.length ? deep.flatMap(inner) : [m];
}

function walk(dir, files = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, files);
    else if (/\.(ts|json)$/.test(e.name)) files.push(p);
  }
  return files;
}

/** 이 문장이 화면 어디에 나오는지 짐작 */
function kindOf(line, quote) {
  if (/say\(\s*'나레이션'/.test(line)) return '나레이션(주인공 속마음·상황)';
  if (/say\(\s*'조작'/.test(line)) return '조작 안내';
  if (/say\(/.test(line)) return '인물 대사';
  if (/label\s*:/.test(line)) return '선택지 단추(짧게)';
  if (/choose\(/.test(line)) return '선택지 질문';
  if (/\blog\(/.test(line)) return '기록창 한 줄';
  if (/title\s*:/.test(line)) return '[목표] 제목(짧게)';
  if (/next\s*:/.test(line)) return '[목표] 다음 할 일';
  if (/detail\s*:/.test(line)) return '[목표] 설명';
  if (/name\s*:/.test(line)) return '이름(짧게)';
  if (/desc\s*:/.test(line)) return '설명';
  if (/sub\s*:/.test(line)) return '부제(짧게)';
  if (quote === '"') return '대사 자료';
  return '화면 문장';
}

/** 둘러싼 함수 이름 */
function fnOf(lines, i) {
  for (let k = i; k >= 0 && k > i - 120; k--) {
    const m = lines[k].match(/(?:function\s+(\w+))|(?:^(?:export\s+)?const\s+(\w+)\s*=)|(?:^\s{0,2}(\w+)\s*:\s*\{)/);
    if (m) return m[1] ?? m[2] ?? m[3];
  }
  return '';
}

const area = (file) =>
  /prologue\/|ui\/objective|player\/actions/.test(file) ? '프롤로그·튜토리얼'
    : /battle\/|combat\//.test(file) ? '전투'
      : '마을';

const holes = (t) => [...t.matchAll(/\$\{[^}]*\}|\{\w+\}/g)].map((m) => m[0]).sort().join(' ');
const brackets = (t) => [...t.matchAll(/\[[^\]]+\]/g)].map((m) => m[0]).filter((b) => b !== '[임시]').sort().join(' ');

function extract() {
  const byText = new Map();
  for (const dir of DIRS) {
    for (const f of walk(path.join(ROOT, dir))) {
      const rel = path.relative(ROOT, f).replaceAll('\\', '/');
      const lines = fs.readFileSync(f, 'utf8').split('\n');
      lines.forEach((line, i) => {
        if (/^\s*\/\//.test(line)) return;
        for (const m of [...line.matchAll(LIT)].flatMap((x) => inner(x))) {
          const text = m[2];
          const key = `${m[1]}${text}`;
          const at = `${rel}:${i + 1}${fnOf(lines, i) ? ` ${fnOf(lines, i)}` : ''}`;
          const it = byText.get(key) ?? { quote: m[1], text, kind: kindOf(line, m[1]), area: area(rel), at: [] };
          it.at.push(at);
          byText.set(key, it);
        }
      });
    }
  }
  const items = [...byText.values()].sort((a, b) => a.area.localeCompare(b.area) || a.at[0].localeCompare(b.at[0], 'en', { numeric: true }));
  items.forEach((it, i) => (it.id = i + 1));
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'items.json'), JSON.stringify(items, null, 2));

  const todo = fs.readFileSync(path.join(ROOT, 'docs/text-todo.md'), 'utf8');
  const head = todo.match(/## 제미나이에 붙여 넣을 머리말\s*```\s*([\s\S]*?)```/)?.[1].trim() ?? '';
  // "남은 문장"의 항목(맨 앞 "- "로 시작해 들여쓴 줄까지)을 배경 설명으로 쓴다
  const remain = todo.split(/^## 남은 문장\s*$/m)[1]?.split(/^## /m)[0] ?? '';
  const entries = remain.split(/\n(?=- )/).map((e) => e.trim()).filter((e) => e.startsWith('- '));
  const areas = [...new Set(items.map((it) => it.area))];
  areas.forEach((a, n) => {
    const list = items.filter((it) => it.area === a);
    const files = new Set(list.flatMap((it) => it.at.map((at) => path.basename(at.split(':')[0]).replace(/\.\w+$/, ''))));
    const notes = entries.filter((e) => [...files].some((f) => e.includes(`${f}.ts`) || e.includes(`${f}.json`) || e.includes(`/${f} `)));
    const body = [
      head.replace('항목마다 후보 3개씩.', '항목마다 한 문장씩.'),
      '',
      '아래 목록의 "[임시]" 문장을 게임에 실제로 나갈 문장으로 다시 써 줘.',
      '- 지금 문장은 AI가 뜻만 적어 둔 자리표시다. 뜻(무엇을 알려 주는지)은 지키고 말투만 다듬어라.',
      '- [주먹질]·[연대기]·[E]처럼 대괄호로 묶은 단추·키 이름은 글자 그대로 남겨라. "[임시]"는 빼라.',
      '- ${...}나 {name} 같은 빈칸은 글자 하나 바꾸지 말고 그대로 남겨라.',
      '- "선택지 단추", "이름", "부제", "[목표] 제목"은 짧게(12자 안팎).',
      '- 나레이션은 주인공의 속마음·상황이다. 주인공이 소리 내 하는 말이 아니다.',
      '- 줄바꿈 없이 한 줄로.',
      '',
      '답은 설명 없이 아래 꼴로만, 번호 순서대로 한 줄에 하나씩:',
      '번호 | 문장',
      '',
      ...(notes.length ? ['## 배경 설명 (어떤 장면에서 무엇을 알려 주는 문장인지)', '', ...notes, ''] : []),
      `## ${a} (${list.length}개)`,
      '',
      ...list.map((it) => `${it.id}. (${it.kind} · ${it.at[0]}${it.at.length > 1 ? ` 외 ${it.at.length - 1}곳` : ''})\n   ${it.text}`),
      '',
    ].join('\n');
    fs.writeFileSync(path.join(OUT, `묶음-${n + 1}-${a.replace(/[·]/g, '')}.md`), body);
  });
  console.log(`[임시] 문장 ${items.reduce((s, it) => s + it.at.length, 0)}곳, 서로 다른 문장 ${items.length}개`);
  areas.forEach((a, n) => console.log(`  묶음-${n + 1}: ${a} ${items.filter((it) => it.area === a).length}개`));
  console.log(`→ ${path.relative(process.cwd(), OUT)}`);
}

function apply(dry) {
  const items = JSON.parse(fs.readFileSync(path.join(OUT, 'items.json'), 'utf8'));
  const byId = new Map(items.map((it) => [it.id, it]));
  const answers = new Map();
  for (const f of fs.readdirSync(OUT).filter((f) => /^답.*\.txt$/.test(f))) {
    for (const raw of fs.readFileSync(path.join(OUT, f), 'utf8').split('\n')) {
      const m = raw.trim().replace(/^\*+|\*+$/g, '').match(/^(\d+)\s*[|｜.)]\s*(.+)$/);
      if (m) answers.set(Number(m[1]), m[2].trim());
    }
  }
  const edits = new Map(); // file → [{from,to}]
  let ok = 0;
  const bad = [];
  for (const [id, text] of answers) {
    const it = byId.get(id);
    if (!it) { bad.push(`${id}: 목록에 없는 번호`); continue; }
    // 원문 앞뒤 공백(앞 문장에 이어 붙는 " [임시] …" 등)은 그대로 살린다
    let t = it.text.match(/^\s*/)[0] + text.replace(/^\[임시\]\s*/, '') + it.text.match(/\s*$/)[0];
    if (holes(t) !== holes(it.text)) { bad.push(`${id}: 빈칸이 다르다 (원문 "${holes(it.text)}", 답 "${holes(t)}")`); continue; }
    if (brackets(t) !== brackets(it.text)) bad.push(`${id}: 대괄호 단추 이름이 다르다 — 넣기는 한다 (원문 "${brackets(it.text)}", 답 "${brackets(t)}")`);
    if (it.quote === "'") t = t.replace(/(?<!\\)'/g, "\\'");
    if (it.quote === '"') t = t.replace(/(?<!\\)"/g, '\\"');
    if (it.quote === '`') t = t.replace(/(?<!\\)`/g, '\\`');
    for (const at of it.at) {
      const file = at.split(':')[0];
      const list = edits.get(file) ?? [];
      if (!list.some((e) => e.from === it.quote + it.text + it.quote)) list.push({ from: it.quote + it.text + it.quote, to: it.quote + t + it.quote, id });
      edits.set(file, list);
    }
    ok++;
  }
  for (const [file, list] of edits) {
    const p = path.join(ROOT, file);
    let src = fs.readFileSync(p, 'utf8');
    for (const e of list) {
      if (!src.includes(e.from)) { bad.push(`${e.id}: ${file}에서 원문을 못 찾음 (이미 바뀌었나?)`); continue; }
      src = src.split(e.from).join(e.to);
    }
    if (!dry) fs.writeFileSync(p, src);
  }
  const missing = items.filter((it) => !answers.has(it.id)).map((it) => it.id);
  console.log(`${dry ? '[검사만] ' : ''}넣은 문장 ${ok}개 / 전체 ${items.length}개`);
  if (missing.length) console.log(`답이 없는 번호 ${missing.length}개: ${missing.join(', ')}`);
  if (bad.length) console.log(`문제:\n  ${bad.join('\n  ')}`);
}

const cmd = process.argv[2];
if (cmd === 'extract') extract();
else if (cmd === 'apply') apply(process.argv.includes('--dry'));
else console.log('node scripts/temp-text.mjs extract | apply [--dry]');
