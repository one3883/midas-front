// 철의 기사의 2단계 수업과 노예계약 (village/knightSchool.ts, docs/knight-school-request.md 2단계)
import assert from 'node:assert/strict';
import { G } from '../src/game/core/state';
import { eventRandom, seedEvents } from '../src/game/core/random';
import type { Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { houses, lordH, school } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { loadGame, saveGame } from '../src/game/save';
import { objectiveJournal } from '../src/game/ui/objective';
import { startWatching } from '../src/game/ui/watchMode';
import { plan } from '../src/game/units/schedule';
import { family, npcDie } from '../src/game/units/people';
import { comingOfAgeTurn } from '../src/game/village/comingOfAge';
import { LESSONS, SCHOOL_FEE, cannotLearn, isLessonDay, payToLearn, schoolTurn, teacherOf } from '../src/game/village/knightSchool';

const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
const SEVEN = 7 * 60;
seedEvents(412);
initVillage();
startWatching();
G.foes = [];
saveGame();
const first = store.get('midas-watch-v16')!;
/** 마을을 다시 만들면 이름이 달라지므로, 처음 만든 판을 저장해 두고 그때마다 불러온다 */
const fresh = () => {
  Object.assign(P, { spectator: true });
  store.set('midas-watch-v16', first);
  loadGame();
};
const named = (name: string) => G.npcs.find((n) => n.name === name)!;
const at = (d: number, t: number) => { G.mins = d * 1440 + t; };
const signUp = (d = 3) => { at(d, SEVEN); schoolTurn(d, SEVEN); };
const seat = (n: { x: number; y: number }, k = 0) => { [n.x, n.y] = school.floors[k]; };
const outside = (n: Npc) => { [n.x, n.y] = school.door; n.y += 1; };
const coins = () => houses.concat(lordH).filter((h, i, a) => a.indexOf(h) === i).reduce((s, h) => s + h.money, 0) + G.money;

// 1) 새 판: 가르치는 사람은 하나, 기사 재질은 가난해도 무료, 계산이 선 다섯은 계약, 난수는 그대로
fresh();
assert.equal(G.npcs.filter((n) => n.job === '교사').length, 1);
assert.equal(teacherOf()!.name, '철의 기사');
const melanie = named('멜라니');
melanie.home.money = 0;
const total = coins();
seedEvents(5); const want = eventRandom();
seedEvents(5);
comingOfAgeTurn(3, 6 * 60);
signUp();
assert.equal(eventRandom(), want, '누가 배우는지 정할 때 난수를 쓰지 않는다');
assert.equal(melanie.school?.kind, 'war');
assert.equal(melanie.job, '학생', '배우는 동안은 직업을 받지 않는다');
const bonded = () => G.npcs.filter((n) => n.school?.kind === 'bond').map((n) => n.name).sort();
assert.deepEqual(bonded(), ['노라', '아리안', '엘로이즈', '이사벨', '타린'], '표에서 계산이 선 사람만 계약한다');
assert.deepEqual(G.npcs.filter((n) => n.school?.kind === 'paid').map((n) => n.name), ['마르코'], '500닢 있는 집은 5000닢으로 시작하는 의원뿐이다');
assert.equal(coins(), total, '무료와 계약에는 돈이 들지 않고, 학비는 철의 기사 집으로 간다');
assert.ok(G.chronicle.some((e) => e.kind === 'bondSigned' && e.who.includes(named('노라').id)), '계약이 연대기에 남는다');

// 2) 계약하지 않는 사람: 기사 재질, 재질이 표와 다른 사람, 굶는 집, 외지인
fresh();
named('노라').mat = '불';
named('아리안').mat = '모래';
named('이사벨').home.hunger = 1;
signUp();
assert.equal(named('노라').school?.kind, 'war', '기사 재질은 계약하지 않고 무료로 배운다');
assert.deepEqual([named('아리안').school, named('이사벨').school], [undefined, undefined]);
assert.ok(G.npcs.every((n) => !n.school || (!n.outsider && !n.partyRole && !n.mat.includes('단계)'))));

// 3) 499닢은 못 배우고 500닢은 배운다. 야망이 가장 큰 어른 하나, 돈의 합은 그대로
fresh();
const h = named('레온').home;
h.money = SCHOOL_FEE - 1;
signUp();
assert.ok(family(h).every((n) => !n.school), '499닢');
h.money = SCHOOL_FEE;
lordH.money = 900;
const knightHome = teacherOf()!.home, had = knightHome.money, sum = coins();
signUp(4);
const payer = family(h).filter((n) => n.school);
assert.equal(payer.length, 1);
const others = family(h).filter((n) => n.age >= 20 && !n.mat.includes('단계)'));
assert.ok(payer[0].school!.kind === 'paid' && others.every((n) => n.tr.야망 <= payer[0].tr.야망), '야망이 가장 큰 어른');
assert.deepEqual([h.money, knightHome.money, coins()], [0, had + SCHOOL_FEE, sum]);
assert.ok(family(lordH).every((n) => !n.school), '마을 회관 금고로는 배우지 못한다');
h.money = SCHOOL_FEE;
signUp(5);
assert.equal(family(h).filter((n) => n.school).length, 1, '한 집에서 한 번에 한 사람');

// 4) 수업: 수업 날 낮에 둘 다 학교 안에 있어야 하루 한 번
const pupil = payer[0], knight = teacherOf()!;
const oldJob = pupil.job;
const lesson = (d: number, t = 10 * 60) => { at(d, t); schoolTurn(d, t); };
assert.ok(isLessonDay(5) && !isLessonDay(6));
seat(pupil); outside(knight);
lesson(5);
assert.equal(pupil.school!.n, 0, '철의 기사가 학교에 없으면 세지 않는다');
seat(knight, 1);
lesson(5); lesson(5, 11 * 60);
assert.equal(pupil.school!.n, 1, '하루에 한 번만 센다');
lesson(6);
assert.equal(pupil.school!.n, 1, '쉬는 날에는 수업이 없다');
lesson(7, 15 * 60);
assert.equal(pupil.school!.n, 1, '낮 2시가 지나면 세지 않는다');
G.weather = '맑음';
at(7, 600);
assert.deepEqual([plan(pupil, 10).zone, plan(knight, 10).zone], ['desk', 'tdesk']);
at(8, 600);
assert.notEqual(plan(pupil, 10).label, '무상 학교에서 2단계를 배운다', '수업이 없는 날은 원래 일을 한다');

// 5) 저장하고 불러와도 같다
at(9, 9 * 60);
P.story = 'free'; P.gone = false; P.spectator = false;
P.school = { n: 7, lastDay: 7 };
saveGame();
loadGame();
const again = named(pupil.name);
assert.deepEqual([again.school, P.school], [pupil.school, { n: 7, lastDay: 7 }]);

// 6) 120번째에 2단계. 기사 재질은 기사가 되고 나머지는 하던 일 그대로
const k2 = teacherOf()!, mel = named('멜라니'), bond = named('노라');
seat(k2, 1);
G.npcs.forEach((n) => { if (n.school) { seat(n, 2); n.school.n = LESSONS - 2; } });
lesson(9);
assert.ok(again.school!.n === LESSONS - 1 && !again.mat.includes('2단계'));
lesson(11);
assert.ok(again.mat.endsWith('(2단계)') && !again.school && again.job === oldJob);
assert.ok(mel.mat === '폭약 (2단계)' && mel.job === '기사' && !mel.school && mel.lookJob === '학생');
assert.ok(bond.mat.endsWith('(2단계)') && bond.school?.done && bond.job !== '기사', '계약은 다 배운 뒤에도 계속된다');

// 7) 계약의 끝: 팔다리를 잃거나, 철의 기사가 죽거나
bond.body.왼팔.hp = 0;
at(12, 9 * 60); schoolTurn(12, 9 * 60);
assert.equal(bond.school, undefined);
signUp(13);
assert.equal(bond.school, undefined, '팔다리를 잃은 사람은 다시 계약하지 못한다');
assert.ok(named('타린').school);
P.school = { n: 3 };
npcDie(teacherOf()!, '곰에게 당해');
assert.ok(teacherOf(), '직접 만든 주민은 크게 다칠 뿐 죽지 않는다');
npcDie(teacherOf()!, '너와 싸우다'); // 주인공 손에는 죽는다
at(13, 9 * 60); schoolTurn(13, 9 * 60);
assert.ok(G.npcs.every((n) => !n.school) && !P.school, '철의 기사가 죽으면 모두 끝난다');
signUp(14);
assert.ok(G.npcs.every((n) => !n.school), '다른 교사는 생기지 않는다');

// 8) 철의 기사가 없으면 기사 재질 반 친구도 보통 길로 간다
fresh();
G.npcs = G.npcs.filter((n) => n.job !== '교사');
comingOfAgeTurn(3, 6 * 60);
const m3 = named('멜라니');
assert.ok(!m3.school && m3.backDay === undefined && m3.job !== '학생' && m3.adultPath !== undefined);

// 9) 주인공: 500닢을 내고 똑같이 120번
fresh();
P.gone = false; P.spectator = false; P.story = 'main';
P.mat = '금'; P.stage = 1; G.money = SCHOOL_FEE - 1;
assert.equal(cannotLearn(), '돈이 모자란다');
assert.ok(!payToLearn());
G.money = SCHOOL_FEE;
const purse = coins();
assert.ok(payToLearn());
assert.ok(G.money === 0 && coins() === purse && P.school);
assert.ok(objectiveJournal().side.some((g) => g.id === 'school' && g.next.includes(`${LESSONS}번`)));
G.money = SCHOOL_FEE;
assert.ok(!payToLearn(), '배우는 중에 또 내지 않는다');
seat(teacherOf()!, 1);
[P.x, P.y] = school.door; P.y += 1;
lesson(5);
assert.equal(P.school!.n, 0);
seat(P);
lesson(5); lesson(5, 12 * 60);
assert.equal(P.school!.n, 1);
P.school!.n = LESSONS - 1;
const when = G.mins;
lesson(7);
assert.ok(P.stage === 2 && !P.school && G.mins - when < 3 * 1440, '시간을 넘기지 않고 익힌다');
assert.ok(cannotLearn()?.includes('이미 2단계'));

// 10) 옛 저장의 둘째 교사는 농부가 된다
fresh();
P.story = 'main'; P.gone = false; P.spectator = false;
saveGame();
const KEY = 'midas-deungjan-v16', old = JSON.parse(store.get(KEY)!);
const second = old.npcs.find((n: Npc) => n.name === '오필리아');
second.job = '교사';
store.set(KEY, JSON.stringify(old));
loadGame();
assert.equal(named('오필리아').job, '농부');
assert.equal(G.npcs.filter((n) => n.job === '교사').length, 1);
console.log('철의 기사 학교 통과');
