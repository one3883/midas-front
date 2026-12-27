// 감정 카드의 조합 문장(data/dialogue/moods.json)을 검사하고, 실제로 이어 붙인 견본을 찍는다 (docs/gemini-mood-lines-handoff.md).
//   node scripts/check-moods.mjs [파일]
import fs from 'node:fs';

const file = process.argv[2] ?? 'data/dialogue/moods.json';
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const bad = [];
const FEELS = ['anger', 'fear', 'sorrow', 'joy', 'thanks', 'sorry', 'hurt', 'relief'];
/** 일의 종류 → 그 일에 붙을 수 있는 마음 */
const EVENTS = {
  brawl: ['anger', 'fear'], injury: ['anger', 'fear'], kinBrawl: ['anger', 'fear'], robbed: ['anger', 'fear'], oldGrudge: ['anger'], fear: ['fear'],
  apology: ['relief'], reconcile: ['relief'], revengeDone: ['relief'], remorse: ['sorry'], apologyRejected: ['hurt'], refused: ['hurt'], helped: ['thanks'],
  hunger: ['sorrow'], grief: ['sorrow'], cold: ['sorrow'], festive: ['joy'], shaken: ['fear'],
};
const ALONE = ['hunger', 'grief', 'cold', 'festive', 'shaken'];
const TEMPER = {
  anger: ['의리', '자기보호_낮음'], fear: ['자기보호', '사교성_낮음'], sorrow: ['인정', '사교성_낮음'], joy: ['사교성', '야망'],
  thanks: ['의리', '인정'], sorry: ['인정', '의리'], hurt: ['야망', '사교성_낮음'], relief: ['인정', '자기보호'],
};
const NOW = ['quarrel', 'brawl', 'confront', 'jealous', 'sided', 'leaked', 'apology', 'reconcile', 'avoid'];
const TALK = ['news', 'refusal', 'gift', 'romance'];
const JOSA = new Set(['과/와', '이/가', '을/를', '은/는']);

function lines(where, list, count, max, { who = 'no', event = false, tail } = {}) {
  if (!Array.isArray(list)) return void bad.push(`${where}: 없다`);
  if (list.length !== count) bad.push(`${where}: ${count}줄이어야 하는데 ${list.length}줄`);
  if (new Set(list).size !== list.length) bad.push(`${where}: 같은 문장이 있다`);
  for (const t of list) {
    const say = (m) => bad.push(`${where}: ${m} → ${t}`);
    const holes = [...t.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]);
    for (const h of holes) {
      const [key, josa] = h.split(':');
      if (key !== 'who' && key !== 'event') say(`모르는 빈칸 {${h}}`);
      if (key === 'event' && h !== 'event') say('{event}에는 조사 표시를 붙이지 않는다');
      if (josa && !JOSA.has(josa)) say(`모르는 조사 {${h}}`);
    }
    const n = holes.filter((h) => h.startsWith('who')).length;
    if (who === 'yes' ? n !== 1 : n !== 0) say(who === 'yes' ? '{who}가 한 번 있어야 한다' : '{who}를 쓸 수 없다');
    if (/\{who\}(이|가|을|를|은|는|과|와)(?![가-힣])/.test(t)) say('조사는 {who:이/가}처럼 쓴다');
    if (event !== (holes.filter((h) => h === 'event').length === 1)) say(event ? '{event}가 한 번 있어야 한다' : '{event}를 쓸 수 없다');
    if (event && !/^\{event\}(이|을|은|로|에|만|도| )/.test(t)) say('{event}로 시작하고 받침 있는 조사를 붙인다');
    if (tail && !t.endsWith(tail)) say(`"${tail}"로 끝나야 한다`);
    if (t.replace(/\{[^}]*\}/g, '').length > max) say(`빈칸 빼고 ${max}자까지`);
    if (/변환|기둥|\[임시\]|!|—|아직|여태/.test(t)) say('쓰지 않는 말');
  }
}
for (const k of Object.keys(EVENTS)) lines(`event.${k}`, data.event?.[k], 3, 18, { who: ALONE.includes(k) ? 'no' : 'yes', tail: '일' });
for (const f of FEELS) {
  lines(`feel.${f}`, data.feel?.[f], 4, 18, { event: true, tail: '다.' });
  for (const t of TEMPER[f]) lines(`temper.${f}.${t}`, data.temper?.[f]?.[t], 2, 20, { tail: '다.' });
  lines(`look.${f}`, data.look?.[f], 3, 22, { tail: '다.' });
}
for (const k of NOW) { lines(`now.${k}.named`, data.now?.[k]?.named, 2, 22, { who: 'yes', tail: '다.' }); lines(`now.${k}.unknown`, data.now?.[k]?.unknown, 2, 22, { tail: '다.' }); }
for (const k of NOW) lines(`after.${k}`, data.after?.[k], 2, 18, { who: 'yes', tail: '일' });
for (const k of TALK) lines(`talk.${k}`, data.talk?.[k], 2, 22, { who: 'yes', tail: '다.' });

const fill = (t, vars) => t.replace(/\{(\w+)(?::([^/{}]+)\/([^/{}]+))?\}/g, (_m, k, a, b) => {
  const v = vars[k], c = v.charCodeAt(v.length - 1);
  return a ? v + ((c - 0xac00) % 28 ? a : b) : v;
});
if (bad.length) { console.log(bad.join('\n')); console.log(`\n고칠 것 ${bad.length}개`); process.exit(1); }
const WHO = ['바렛', '엘라', '너', '누군가'], WHEN = ['오늘', '어제', '며칠 전'];
let i = 0;
for (const [k, feels] of Object.entries(EVENTS)) for (const f of feels) for (const ev of data.event[k]) {
  const event = `${WHEN[i % 3]} ${fill(ev, { who: WHO[i % 4] })}`;
  const temper = data.temper[f][TEMPER[f][i % 2]][(i >> 1) % 2];
  console.log(`${k}/${f}: ${fill(data.feel[f][i++ % 4], { event })} ${temper}`);
}
for (const k of NOW) for (const t of data.now[k].named) console.log(`지금/${k}: ${fill(t, { who: WHO[i++ % 4] })}`);
for (const k of TALK) for (const t of data.talk[k]) console.log(`이야기/${k}: ${fill(t, { who: WHO[i++ % 4] })}`);
console.log('\n형식 검사 통과. 위 견본을 소리 내어 읽어 어색한 것을 고친다.');
