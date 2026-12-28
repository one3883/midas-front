// 주민 재질표 (units/residentMats.ts): 문서 표(docs/residents.md)·코드·새 마을이 서로 맞는지, 난수와 옛 저장이 그대로인지 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { G } from '../src/game/core/state';
import { eventRandom, seedEvents } from '../src/game/core/random';
import { initVillage } from '../src/game/initVillage';
import { setupPrologue } from '../src/game/prologue/ch4';
import { startChapter6 } from '../src/game/prologue/ch6';
import { isPrecious, materialLore, plainMat } from '../src/game/rules/materials';
import { loadGame, saveGame } from '../src/game/save';
import { EARTH, MAT_COLOR } from '../src/game/units/people';
import { RESIDENT_MATS, matLabel } from '../src/game/units/residentMats';
import { matPartPrice } from '../src/game/village/artisanMood';
import { beginTransform, finishTransform } from '../src/game/village/economy';
import { judge, judgeKid, warKid } from '../src/game/village/judgment';

const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
};

seedEvents(412);
initVillage(); // 첫 마을이라야 이름이 실제 게임과 같다 (씨앗 412)
const spot = (name: string) => { const n = G.npcs.find((m) => m.name === name)!; return [n.x, n.y]; };
assert.deepEqual([spot('마리아'), spot('엘로이즈')], [[271, 301], [45, 323]], '첫 사람과 마지막 사람의 자리가 표를 넣기 전과 같다');
assert.equal(G.culprit.name, '아리안', '같은 사건 씨앗이면 범인도 전과 같다: 표는 범인을 고른 뒤에 덮어쓴다');
setupPrologue();

// 1) 문서 표 = 코드 표 = 마을. 이름·성별·직업·성향은 문서에 적힌 그대로다
const doc = readFileSync('docs/residents.md', 'utf8').split(/\r?\n/)
  .map((l) => ({ who: /^\| (.+?) \((남|여), (.+?)\) \|/.exec(l), c: l.split('|').map((s) => s.trim()) }))
  .filter((r) => r.who && r.who[1] !== '클라라'); // 클라라는 프롤로그를 따른다
const TELLS: Record<string, boolean | undefined> = { 선다: true, '안 선다': false };
for (const { who, c } of doc) {
  const [, name, sex, job] = who!;
  const n = G.npcs.find((m) => m.name === name);
  assert.ok(n, `문서에 있는데 마을에 없다: ${name}`);
  assert.deepEqual([n.gender, n.job], [sex === '남' ? 'M' : 'F', job], name);
  assert.equal([n.tr.야망, n.tr.자기보호, n.tr.의리].join('/'), c[2], `${name}: 성향`);
  const spec = RESIDENT_MATS[name];
  assert.ok(spec, `문서에 있는데 코드 표에 없다: ${name}`);
  assert.equal(spec.mat, c[4] === '그대로' ? plainMat(c[3]) : c[4], `${name}: 재질`);
  if (name !== '철의 기사') assert.equal(spec.stage, Number(c[8][0]), `${name}: 단계`);
  assert.equal(spec.plan, TELLS[c[9]], `${name}: 계산`);
}
assert.deepEqual(Object.keys(RESIDENT_MATS).sort(), doc.map((r) => r.who![1]).sort(), '코드 표에만 있는 사람이 없다');

// 2) 마을 사람은 빠짐없이 표에 있고, 어른의 재질은 표와 같다
const residents = G.npcs.filter((n) => !n.outsider && !n.partyRole && n !== G.students[0]);
assert.deepEqual(residents.map((n) => n.name).sort(), Object.keys(RESIDENT_MATS).sort(), '표와 마을 사람이 빠짐없이 맞는다');
for (const n of residents) assert.equal(n.mat, n.job === '학생' ? '아직 모름 (심판 전)' : matLabel(RESIDENT_MATS[n.name]), n.name);
for (const { mat } of Object.values(RESIDENT_MATS)) assert.ok(materialLore(mat) && MAT_COLOR[mat], `설명과 빛 색이 있다: ${mat}`);
assert.equal(G.npcs.find((n) => n.name === '철의 기사')!.mat, '쇠 (2단계)');

// 3) 심판: 표의 재질이 나오고, 난수는 judge()와 똑같이 쓴다
seedEvents(77);
judge();
const next = eventRandom();
for (const k of G.students.slice(1)) {
  seedEvents(77);
  const r = judgeKid(k);
  assert.equal(eventRandom(), next, `${k.name}: 난수 흐름`);
  assert.equal(r.mat, RESIDENT_MATS[k.name].mat, k.name);
  assert.equal(r.kind, r.mat === '금' ? 'gold' : r.mat === '폭약' ? 'war' : 'common', k.name);
}
assert.equal(warKid()?.name, '멜라니');

// 4) 소금은 귀금속이 아니다
for (const m of ['금', '은', '금 (금광인 등록)', '금 (도망친 금광인)']) assert.ok(isPrecious(m), m);
for (const m of ['소금', '바람을 머금는 수정', '생각을 하는 금속', undefined]) assert.ok(!isPrecious(m), String(m));
assert.deepEqual(['소금', '금', '강철 (2단계)'].map(matPartPrice), [300, 600, 600]);

// 5) 단계 꼬리말이 붙어도 재질로 알아본다: 브루노는 토석 재질이고, 팔을 팔아도 기록에 꼬리말이 남지 않는다
{
  const n = G.npcs.find((m) => m.name === '브루노')!;
  assert.ok(EARTH.includes(plainMat(n.mat)) && !EARTH.includes(n.mat));
  beginTransform(n, false, false);
  finishTransform(n);
  assert.ok(!JSON.stringify([G.chronicle, G.rumorFeed]).includes('(2단계)'), '기록과 소문에 꼬리말이 새지 않는다');
}

// 6) 옛 저장: 하던 판의 재질과 성향은 그대로 두고, 이름을 바꾼 재질만 잇는다
{
  const by = (name: string) => G.npcs.find((n) => n.name === name)!;
  by('마리아').mat = '심판관도 몰랐다는 무언가';
  by('올리버').mat = '강철 (2단계)';
  by('올리버').tr.의리 = 5;
  for (const old of ['기력', '기력을 품는 밀랍']) {
    by('카스퍼').mat = old;
    saveGame();
    loadGame();
    assert.equal(by('카스퍼').mat, '잔재주를 부리는 가루');
  }
  assert.deepEqual([by('마리아').mat, by('올리버').mat, by('올리버').tr.의리], ['심판관도 몰랐다는 무언가', '강철 (2단계)', 5]);
}

// 7) 본편은 심판이 끝난 날에 시작한다: 학생의 재질이 표와 같다
startChapter6();
for (const k of G.students) {
  const spec = RESIDENT_MATS[k.name];
  if (spec) assert.equal(k.mat, spec.mat === '금' ? '금 (금광인 등록)' : spec.mat, k.name);
}
console.log('주민 재질표 통과');
