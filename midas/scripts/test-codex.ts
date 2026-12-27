// 도감 자료와 저장. 수치·효과·이름은 사용자가 마음대로 고치므로 값은 못 박지 않고 모양만 본다.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TRINKETS } from '../src/game/battle-dd/gear';
import { bookText, BOOKS, entryFault, type Entry } from '../src/game/codex/entry';
import { saveEntry } from './codex-save';

const read = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as Entry[];
const pack = 'mana-seed/codex/icons.json'; // 유료 팩을 묶은 PC에만 있다
const icons = existsSync(pack) ? new Set((JSON.parse(readFileSync(pack, 'utf8')) as { icons: [string, string][] }).icons.map((i) => i[0])) : null;
for (const book of BOOKS) {
  const all = read(`data/codex/${book}.json`);
  assert.equal(new Set(all.map((e) => e.id)).size, all.length, `${book}: 번호가 겹치지 않는다`);
  for (const e of all) {
    assert.equal(entryFault(book, e), null, `${book} ${e.id}`);
    assert.ok(!/변환|\[임시\]/.test(e.name + e.desc + e.effects.join()), `${e.name}: 화면에 쓰지 않는 말`);
    if (icons) assert.ok(icons.has(e.icon), `${e.name}: 없는 아이콘 ${e.icon}`);
  }
}
const relics = new Set(read('data/codex/relics.json').map((e) => e.id));
for (const t of TRINKETS) assert.ok(relics.has(t.id), `전투 장신구 ${t.id}이 도감에 있다`);

// 저장: 고른 한 줄만 바뀌고, 틀린 값은 파일에 닿지 않는다
const dir = mkdtempSync(join(tmpdir(), 'midas-codex-'));
try {
  const file = join(dir, 'materials.json');
  const list = read('data/codex/materials.json');
  writeFileSync(file, bookText(list));
  const before = readFileSync(file, 'utf8').split('\n');
  const send = (entry: object, book = 'materials') => saveEntry(dir, JSON.stringify({ book, entry }));
  send({ ...list[1], sell: 77, effects: ['고친 효과'] });
  const after = readFileSync(file, 'utf8').split('\n');
  assert.deepEqual(after.flatMap((l, i) => (l === before[i] ? [] : [i])), [2], '고친 항목의 줄만 바뀐다');
  assert.equal((read(file)[1] as { sell: number }).sell, 77);
  assert.throws(() => send({ ...list[1], sell: null }), /sell/, '숫자가 비면 막는다');
  assert.throws(() => send({ ...list[1], extra: 1 }), /모르는 칸/);
  assert.throws(() => send({ ...list[1], id: 'none' }), /없는 항목/);
  assert.throws(() => send(list[1], '../materials'), /없는 도감/, '다른 파일에는 쓰지 않는다');
  assert.equal(readFileSync(file, 'utf8'), after.join('\n'), '막힌 저장은 파일을 건드리지 않는다');
} finally { rmSync(dir, { recursive: true, force: true }); }

console.log('도감 테스트 통과');
