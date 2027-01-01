// 대열 전투 시험판 규칙 테스트 (battle-dd.html). 세계와 떨어져 있어 따로 돈다.
import assert from 'node:assert/strict';
import {
  act, actor, afterFight, autoAct, canEat, canFlee, critChance, damageRange, defaultSkills, drain, eat, hitChance, moveTargets, newBattle, newTrip, rankOf, ranksIn, skillsOf, startFight, stat, targetsOf, unitOf, whyNot,
  skillWeights, targetWeights, type Battle, type Pick, type Unit,
} from '../src/game/battle-dd/engine';
import { LIGHT_PICKS, RANKS, TRINKETS, gearBlock, isIdle, trinketOf } from '../src/game/battle-dd/gear';
import { FOES, LOOKS, PLACES, leaderOf, mashesOf, planOf, soloable, type Course, type FightKind } from '../src/game/battle-dd/monsters';
import { GROWTH, capOf, fullTier, grown, levelFor } from '../src/game/battle-dd/growth';
import { BETRAY, HEROES, LONG, MINDS } from '../src/game/battle-dd/roster';
import { gearText, lightText, skillText } from '../src/game/battle-dd/words';

const all = (...keys: string[]): Pick[] => keys.map((key) => ({ key, skills: HEROES.find((h) => h.key === key)!.skills.map((s) => s.id) }));
const party = (...keys: string[]): Unit[] => newTrip(1, all(...keys)).party;
const PLAIN = ['cutter', 'cutter', 'bowman', 'bowman'];
/** 기습 없는 판. 첫 사람(1번 칸)의 차례로 맞춘다 */
function fight(seed: number, heroes: string[], foes = PLAIN, turn = 'hero0'): Battle {
  const b = newBattle(seed, party(...heroes), foes, { surprise: false });
  for (const u of b.heroes) Object.assign(u, { hp: u.max, stress: 0, door: false, mind: null, dots: [], buffs: [], stunned: false });
  b.foes = newBattle(seed, party(...heroes), foes, { surprise: false }).foes;
  b.outcome = null;
  b.turn = turn;
  b.queue = [{ id: 'foe0', v: 0 }];
  drain(b);
  return b;
}
const skill = (u: Unit, id: string) => u.profile.skills.find((s) => s.id === id)!;

// 같은 기술이라도 비교 조건은 해당 줄에만 적용된다.
{
  const b = fight(11, ['herbalist', 'hunter', 'tailor']);
  const [a, c, t] = b.heroes;
  const weights = (key: string, attack: string) => [...targetWeights(b, b.heroes,
    FOES[key].foe!.brain.aim.filter((d) => !d.s || d.s === attack)).values()];
  assert.deepEqual(b.heroes.map((u) => stat(u, 'diseaseRes')), [50, 20, 30]);
  assert.deepEqual(weights('swine_wretch_B', 'vomit'), [1, 2, 1]);
  assert.deepEqual(weights('snail_urchin_C', 'snail_slime'), [1, 3, 1]);
  a.stunned = true;
  a.stress = 80;
  c.stress = 60;
  assert.deepEqual(weights('ghoul_A', 'skull_toss'), [-999, 2, 1]);
  a.door = true;
  assert.equal(weights('siren_A', 'siren_song')[0], 0);
  c.guard = { by: t.id, turns: 2 };
  const guard = FOES.skeleton_defender_B.foe!.brain.aim.filter((d) => d.s === 'shield_defend');
  assert.deepEqual([...targetWeights(b, b.heroes, guard).values()], [1, 0, 0]);
  const tailor = grown(t.profile, fullTier(5));
  const fade = tailor.skills.find((s) => s.id === 'fade')!;
  assert.deepEqual([fade.acc, fade.dmg, fade.noCrit, tailor.res.disease], [115, -100, true, 80]);
  assert.deepEqual(FOES.fishman_shaman_C.skills.find((s) => s.id === 'call_of_the_deep')!.range, [1, 3]);
}
const use = (b: Battle, id: string, target: string) => { assert.ok(act(b, { kind: 'skill', skill: id, target }), id); const list = drain(b); return { list, hit: list.find((e) => e.t === 'strike')! }; };
/** 맞을 때까지 시드를 바꿔 본다 */
function landed(heroes: string[], id: string, target: string, foes = PLAIN, turn = 'hero0', ok: (r: ReturnType<typeof use>, b: Battle) => boolean = () => true) {
  for (let s = 1; s < 500; s++) {
    const b = fight(s, heroes, foes, turn);
    const r = use(b, id, target);
    if (r.hit.t === 'strike' && !r.hit.hits[0].miss && ok(r, b)) return { ...r, b };
  }
  throw Error(`맞은 판이 없다: ${id}`);
}
const FOUR = ['knight', 'guard', 'archer', 'physician'];

// 등장 은신에는 자기 차례 보정이 없다. 은신 해제 기술은 전원이 숨었어도 쓸 수 있다.
{
  const start = newBattle(1, party(...FOUR), ['crone_B'], { surprise: false });
  assert.equal(drain(start)[0].snap.foes[0].hide, 2);
  for (const [key, id] of [['scout', 'aim'], ['physician', 'expose'], ['archer', 'flare'], ['smith', 'scowl'], ['merchant', 'flash']]) {
    const b = fight(1, [key]);
    for (const t of b.foes) t.hide = 2;
    const u = b.heroes[0];
    const t = targetsOf(b, u, skill(u, id))[0];
    assert.ok(t, id);
    u.buffs.push({ buff: { acc: 200 }, turns: 1, from: 'skill' });
    const hit = use(b, id, t.id).hit;
    assert.equal(hit.snap.foes.find((f) => f.id === t.id)?.hide, 0, id);
  }
  const b = fight(1, ['guard']);
  b.heroes[0].dots = [{ kind: 'bleed', n: 1, turns: 2 }, { kind: 'blight', n: 2, turns: 3 }, { kind: 'dread', n: 4, turns: 3 }];
  assert.deepEqual(use(b, 'fire', 'hero0').hit.snap.heroes[0].dots.map((d) => d.kind), ['dread']);
  const smith = fight(1, ['smith']);
  smith.heroes[0].buffs.push({ buff: { acc: -200 }, turns: 1, from: 'skill' });
  const miss = use(smith, 'scowl', 'foe0').hit;
  assert.ok(miss.t === 'strike' && miss.hits[0].miss);
  assert.equal(miss.snap.heroes[0].mark, 0);
  assert.equal(stat(miss.snap.heroes[0], 'spd'), smith.heroes[0].profile.spd + 2);
  for (const [job, action, statKey, delta] of [['physician', 'resolve', 'dmg', 25], ['hunter', 'prey', 'spd', 0]] as const) {
    const x = fight(1, [job]);
    const before = stat(x.heroes[0], statKey);
    x.heroes[0].buffs.push({ buff: { acc: -200 }, turns: 1, from: 'skill' });
    const result = use(x, action, 'foe0').hit;
    assert.ok(result.t === 'strike' && result.hits[0].miss);
    assert.equal(stat(result.snap.heroes[0], statKey), before + delta);
  }
  const blocked = fight(1, ['scout']);
  blocked.heroes[0].buffs.push({ buff: { acc: 200, crit: 100 }, turns: 1, from: 'skill' });
  blocked.foes[0].buffs.push({ buff: { dmgTaken: -100 }, turns: 1, from: 'skill' });
  const crit = use(blocked, 'slice', 'foe0').hit;
  assert.ok(crit.t === 'strike' && crit.hits[0].crit && crit.hits[0].dmg === 0);
}

// 표식이 실제 사거리 안에 있을 때만 가중치를 더한다. 0인 상한도 조건이다.
{
  const weight = (b: Battle, id: string) => skillWeights(b, b.foes[0]).get(skill(b.foes[0], id)) ?? 0;
  const dog = fight(1, FOUR, ['errant_flesh_dog_D']);
  dog.heroes[3].mark = 2;
  assert.equal(weight(dog, 'errant_bite'), 2);
  dog.heroes[0].mark = 2;
  assert.equal(weight(dog, 'errant_bite'), 12);
  const octo = fight(1, FOUR, ['octotank_A', 'rabid_dog_A']);
  assert.ok(weight(octo, 'octo_guard') > 0);
  octo.foes[1].guard = { by: octo.foes[0].id, turns: 2 };
  assert.equal(weight(octo, 'octo_guard'), 0);
  const mark = fight(1, FOUR, ['ancestor_flawed_D']);
  mark.heroes[0].mark = 1;
  assert.equal(weight(mark, 'flawed_mark'), 0);
  const siren = fight(1, FOUR, ['siren_A', 'rabid_dog_A']);
  siren.foes[1].charm = { by: 'foe0', turns: 2, at: 1 };
  assert.equal(weight(siren, 'siren_song'), 0);
  for (const [key, id] of [['skeleton_bearer_A', 'unholy_rally'], ['virago_hateful_A', 'from_death_comes_life']]) {
    const brain = FOES[key].foe!.brain;
    assert.ok(!brain.pick.some((d) => d.s === id) && brain.extra?.some((d) => d.s === id));
  }
  for (const [foe, id] of [['hag_A', 'hag_grab'], ['siren_A', 'siren_song']]) {
    const b = fight(1, FOUR, [foe]);
    const u = b.foes[0];
    b.heroes[0].door = true;
    b.heroes[1].stuck = 'foe1';
    assert.deepEqual(targetsOf(b, u, skill(u, id)), b.heroes.slice(2));
    b.heroes = b.heroes.slice(-1);
    assert.deepEqual(targetsOf(b, u, skill(u, id)), []);
  }
}

// 자료: 직업 15개에 기술 일곱(미카는 열), 원작 수치 몇 개를 짚어 본다. 화면 낱말에 [임시]가 남아 있지 않다
assert.equal(HEROES.length, 15);
assert.equal(new Set(HEROES.map((h) => h.base)).size, 15);
for (const h of HEROES) {
  assert.equal(h.skills.length, h.key === 'mika' ? 10 : 7, h.key);
  assert.equal(new Set(h.skills.map((s) => s.id)).size, h.skills.length);
  for (const s of [h, ...h.skills]) assert.ok((/[가-힣]/.test(s.name) && !s.name.includes('[임시]')) && !s.name.includes('변환'));
}
const base = (b: string) => HEROES.find((h) => h.base === b)!;
assert.deepEqual([base('leper').hp, base('leper').dmg, base('hellion').dmg, base('vestal').skills[0].heal], [35, [8, 16], [6, 12], [4, 5]]);
assert.deepEqual([FOES.cutter.hp, FOES.chief.hp, FOES.bowman.skills[0].range], [12, 35, [1, 3]]);
const PLOTS = PLACES.flatMap((p) => p.levels.flatMap((lv) => (['hall', 'room', 'boss'] as FightKind[]).flatMap((k) => mashesOf(p.id, lv, k).map((m) => ({ at: `${p.id}.${lv}.${k}`, ...m })))));
for (const m of PLOTS) assert.ok(m.w > 0 && m.foes.reduce((n, k) => n + FOES[k].size, 0) <= 4, m.at);

// 같은 시드면 같은 길
const DEFAULT = ['knight', 'scout', 'herbalist', 'physician'];
const picks = (keys: string[]): Pick[] => keys.map((key) => ({ key, skills: defaultSkills(HEROES.find((h) => h.key === key)!) }));
function walk(seed: number, keys: string[], see: (b: Battle, list: ReturnType<typeof drain>) => void = () => {}) {
  const t = newTrip(seed, picks(keys));
  let b: Battle;
  do {
    b = startFight(t);
    for (let i = 0; i < 600 && !b.outcome; i++) autoAct(b);
    assert.ok(b.outcome, `끝나지 않는 판: ${seed} ${keys}`);
    see(b, drain(b));
    if (b.outcome !== 'win') return { won: false, at: t.at, left: b.heroes.length };
    afterFight(t, b);
    for (let i = 0; i < 12; i++) { const u = t.party.filter((x) => canEat(t, x)).sort((x, y) => x.hp / x.max - y.hp / y.max)[0]; if (u) eat(t, u); }
  } while (t.at < t.fights.length);
  return { won: true, at: t.at, left: t.party.length };
}
const record = (seed: number) => { const out: unknown[] = []; walk(seed, DEFAULT, (_, l) => out.push(l.map((e) => [e.t, e.snap.heroes.map((u) => [u.id, u.hp, u.stress]), e.snap.foes.map((u) => u.hp)]))); return JSON.stringify(out); };
assert.equal(record(7), record(7));
assert.notEqual(record(7), record(8));

// 칸 제한과 자리 옮기기. 두 칸짜리 적은 두 칸 가운데 하나만 닿아도 맞는다
{
  const b = fight(1, FOUR);
  const archer = b.heroes[2];
  assert.equal(whyNot(b, archer, skill(archer, 'snipe')), null);
  assert.deepEqual(targetsOf(b, archer, skill(archer, 'snipe')).map((u) => rankOf(b, u)), [2, 3, 4]);
  assert.ok(whyNot(b, b.heroes[0], skill(b.heroes[0], 'lance')));
  assert.equal(act(b, { kind: 'skill', skill: 'lance', target: 'foe1' }), false);
  assert.ok(hitChance(archer, b.foes[1], skill(archer, 'snipe')) <= 95);
  b.turn = 'hero2';
  assert.deepEqual(moveTargets(b, archer).map((u) => u.id), ['hero3']);
  act(b, { kind: 'move', target: 'hero3' });
  assert.equal(drain(b)[0].snap.heroes.map((u) => u.id).join(), 'hero0,hero1,hero3,hero2');
  const big = fight(1, FOUR, ['chief', 'cutter', 'bowman']);
  assert.deepEqual(big.foes.map((u) => ranksIn(big.foes, u)), [[1, 2], [3], [4]]);
  assert.deepEqual(targetsOf(big, big.heroes[2], skill(big.heroes[2], 'snipe')).map((u) => u.id), ['foe0', 'foe1', 'foe2']);
}
// 표식: 헌터의 핵 노리기는 90% 더 세다. 방어를 무시하는 송곳
{
  const b = fight(1, ['hunter', 'tailor', 'archer', 'physician']);
  const [h, t] = [b.heroes[0], b.foes[0]];
  const before = damageRange(h, t, skill(h, 'collect'));
  t.mark = 2;
  assert.ok(damageRange(h, t, skill(h, 'collect'))[1] > before[1] * 1.6);
  assert.deepEqual(damageRange(b.heroes[1], t, skill(b.heroes[1], 'awl')), [3, 7]);
}
// 기절한 적은 차례를 놓치고 한동안 기절에 강하다. 밀기·끌기
{
  const r = landed(FOUR, 'bash', 'foe0', PLAIN, 'hero0', (x) => x.hit.snap.foes.find((u) => u.id === 'foe0')?.stunned === true);
  const said = r.list.find((e) => e.t === 'say' && e.id === 'foe0');
  assert.ok(said && stat(said.snap.foes.find((u) => u.id === 'foe0')!, 'stunRes') === 75);
  const p = landed(['hunter', 'knight', 'archer', 'physician'], 'chain', 'foe3', PLAIN, 'hero0', (x) => x.hit.snap.foes[1]?.id === 'foe3');
  assert.ok(p.hit.snap.foes[1].mark > 0);
}
// 막아 주기와 맞받기
{
  const b = fight(1, ['merchant', 'knight']);
  b.queue = [{ id: 'hero1', v: 1 }];
  use(b, 'protect', 'hero1');
  assert.deepEqual(b.heroes[0].guard, { by: 'hero1', turns: 2 });
}
{
  const b = fight(3, ['captain', 'scout', 'archer', 'physician'], ['cutter', 'cutter', 'cutter']);
  use(b, 'guard', 'hero3');
  for (let s = 0; s < 40 && !b.outcome; s++) {
    if (actor(b)) act(b, { kind: 'pass' });
    for (const e of drain(b)) if (e.t === 'strike' && e.actor.startsWith('foe')) {
      const g = e.snap.heroes.find((u) => u.id === 'hero3');
      if (g?.guard && g.guard.turns > 1) assert.ok(!e.hits.some((h) => h.id === 'hero3'));
    }
    if (!b.heroes.find((u) => u.id === 'hero3')?.guard) break;
  }
  let back = 0;
  for (let s = 1; s < 40; s++) { const x = fight(s, ['captain', 'scout', 'archer', 'physician']); back += use(x, 'counter', 'foe0').list.filter((e) => e.t === 'strike' && e.name.includes('맞받아침')).length; }
  assert.ok(back > 5);
}
// 숨으면 콕 집어 노리지 못한다. 막바지 한 방은 쌓은 만큼 세진다
{
  const b = fight(2, ['tailor', 'knight', 'archer', 'physician']);
  const { hit } = use(b, 'fade', 'hero0');
  assert.ok(hit.snap.heroes[2].id === 'hero0' && hit.snap.heroes[2].hide > 0);
  const x = fight(2, ['innkeeper', 'knight', 'archer', 'physician']);
  const u = x.heroes[0];
  const [lo, hi] = damageRange(u, x.foes[1], skill(u, 'finale'));
  u.buffs.push({ buff: { dmg: 75, crit: 8 }, turns: 8, only: 'finale', from: 'skill' });
  const more = damageRange(u, x.foes[1], skill(u, 'finale'));
  assert.ok(more[0] > lo && more[1] > hi && stat(u, 'dmg') === 0);
}
// 미카: 팔을 깨우면 차례를 쓰지 않고 기술이 바뀌며 동료의 긴장이 오른다
{
  const b = fight(4, ['mika', 'knight', 'archer', 'physician']);
  const u = b.heroes[0];
  assert.deepEqual(skillsOf(u).map((s) => s.id), ['wake', 'bind', 'spew', 'hold']);
  use(b, 'wake', 'hero0');
  assert.equal(b.turn, 'hero0');
  // 화면은 이 값으로 서 있는 그림을 바꾼다 (view.ts stand)
  assert.equal(u.awake, true);
  assert.deepEqual(skillsOf(u).map((s) => s.id), ['sleep', 'smash', 'dash', 'back', 'rake', 'claw']);
  assert.deepEqual(b.heroes.slice(1).map((x) => x.stress), [8, 8, 8]);
  assert.equal(act(b, { kind: 'skill', skill: 'sleep', target: 'hero0' }), false, '한 차례에 한 번만');
  // 화면은 이 id로 기술마다 다른 공격 그림을 고른다 (art.ts skillUrls)
  assert.equal(use(b, 'smash', b.foes[0].id).hit.skill, 'smash');
}
// 시체: 그냥 죽으면 칸을 막고 치명타로 죽으면 남지 않는다
{
  let corpse = 0;
  let clean = 0;
  for (let s = 1; s < 300; s++) {
    const b = fight(s, FOUR);
    b.foes[0].hp = 1;
    const { hit } = use(b, 'slash', 'foe0');
    if (hit.t !== 'strike' || hit.hits[0].miss) continue;
    const dead = hit.snap.foes.find((u) => u.id === 'foe0');
    if (hit.hits[0].crit) { assert.equal(dead, undefined); clean++; } else { assert.ok(dead && dead.corpse > 0 && dead.max === 7); corpse++; }
  }
  assert.ok(corpse > 20 && clean > 0);
}
// 문턱에서 치료하면 돌아오고 후유증이 남는다. 후유증은 싸움이 끝나도 간다
{
  const b = fight(5, FOUR, PLAIN, 'hero3');
  Object.assign(b.heroes[0], { hp: 0, door: true });
  const after = use(b, 'mend', 'hero0').hit.snap.heroes[0];
  assert.ok(after.hp > 0 && !after.door && after.buffs.some((x) => x.from === 'wound'));
}
// 긴장 100이면 붕괴나 각성, 200이면 심장이 멎어 문턱에 선다
{
  let bad = 0;
  let good = 0;
  for (let s = 1; s <= 200; s++) {
    const b = fight(s, FOUR);
    b.heroes[0].stress = 96;
    act(b, { kind: 'pass' });
    const m = drain(b).find((e) => e.t === 'mind' && e.id === 'hero0');
    if (m?.t === 'mind') { if (m.good) { good++; assert.equal(m.snap.heroes.find((x) => x.id === 'hero0')!.stress, 45); } else bad++; }
  }
  assert.ok(bad > good && good > 20, `붕괴 ${bad} 각성 ${good}`);
  const b = fight(2, FOUR);
  b.heroes[0].stress = 198;
  b.heroes[0].mind = { id: 'gloom', name: '', good: false, buff: {}, acts: {} };
  act(b, { kind: 'pass' });
  assert.ok(drain(b).some((e) => e.t === 'door' && e.id === 'hero0'));
}
// 장신구: 490개 모두 이름·등급·주인이 맞고 설명이 나온다
{
  assert.equal(TRINKETS.length, 490);
  assert.equal(new Set(TRINKETS.map((t) => t.name)).size, 490);
  for (const t of TRINKETS) {
    assert.ok((/[가-힣]/.test(t.name) && !t.name.includes('[임시]')) && t.fx.length && RANKS.some(([k]) => k === t.rank), t.id);
    assert.ok(!t.who || HEROES.some((h) => h.key === t.who), t.id);
    for (const f of t.fx) assert.ok(Number.isFinite(f.n) && f.n && !gearText(f).text.includes('undefined'), t.id);
  }
  for (const h of HEROES) assert.ok(TRINKETS.filter((t) => t.who === h.key).length >= 5, h.key);
  const sun = trinketOf('ancestors_coat')!;
  assert.equal(gearBlock([[], []], [], 'knight', sun), null);
  assert.ok(gearBlock([[sun.id]], [], 'knight', sun) && gearBlock([], [], 'knight', trinketOf('padlock_1')!) && gearBlock([], ['focus_ring', 'tough_ring'], 'knight', sun));
}
// 조건 붙은 효과는 그 조건에서만 듣는다
{
  const wear = (light: number, ...gear: string[][]) => {
    const t = newTrip(1, all(...FOUR).map((p, i) => ({ ...p, gear: gear[i] })), light);
    return newBattle(1, t.party, PLAIN, { surprise: false, light });
  };
  const at = (b: Battle, i: number) => b.heroes.find((u) => u.id === `hero${i}`)!;
  let b = wear(100, ['health_stone', 'quick_draw_charm']);
  assert.deepEqual([at(b, 0).max, at(b, 0).hp >= 30, stat(at(b, 0), 'spd')], [36, true, 1 - 1 + 8]);
  b = wear(100, [], ['brawlers_gloves'], ['snipers_ring']);
  // 첫째 칸 장갑은 2번 칸에서 듣지 않는다. 4번 칸 반지는 옮겨 가면 듣는다
  assert.deepEqual([stat(at(b, 1), 'dmg'), stat(at(b, 2), 'acc')], [0, 0]);
  b.turn = 'hero2';
  assert.ok(b.heroes[2].id === 'hero2' && act(b, { kind: 'move', target: 'hero3' }));
  const moved = drain(b).find((e) => e.t === 'say' && e.id === 'hero2')!.snap.heroes[3];
  assert.deepEqual([moved.id, stat(moved, 'acc')], ['hero2', 15]);
  // 붙은 공격·먼 공격, 상대의 갈래
  b = wear(100, ['swordsmans_crest', 'man_slayers_ring']);
  const [k, foe] = [at(b, 0), b.foes[0]];
  assert.deepEqual([stat(k, 'dmg'), stat(k, 'dmg', skill(k, 'slash')), stat(k, 'dmg', skill(k, 'slash'), foe), stat(k, 'dmg', skill(k, 'sweep'), foe)], [0, 10, 35, 25]);
  // 불빛: 어두울 때만 듣는 반지, 밝을 때만 듣는 반지. 어두우면 적이 세진다
  for (const [light, moon, sunny] of [[100, 0, 10], [20, 15, 0]]) {
    b = wear(light, ['moon_ring'], ['sun_ring']);
    assert.deepEqual([stat(at(b, 0), 'dmg'), stat(at(b, 1), 'dmg'), stat(b.foes[0], 'dmg')], [moon, sunny, light === 100 ? 0 : 15]);
  }
  for (const [n] of LIGHT_PICKS) assert.ok(!lightText(n).includes('undefined'));
  assert.ok(isIdle(trinketOf('seer_stone')!.fx[0]) && !isIdle(trinketOf('seer_stone')!.fx[1]));
  // 굶는 이의 인장은 먹을 것을 쓰지 않고, 기습·각성 확률도 바꾼다
  const t = newTrip(1, all(...FOUR).map((p, i) => ({ ...p, gear: i ? [] : ['fasting_seal'] })));
  t.party[0].hp = 5;
  assert.ok(eat(t, t.party[0]) && t.food === 12);
  const count = (gear: string[]) => { let n = 0; for (let s = 1; s <= 400; s++) n += newBattle(s, newTrip(1, all(...FOUR).map((p, i) => ({ ...p, gear: i ? [] : gear }))).party, PLAIN).surprised === 'foe' ? 1 : 0; return n; };
  assert.ok(count(['ancestors_lantern']) > count([]) + 40);
}
// 490개를 돌려 가며 모두 끼우고 어느 밝기에서든 판이 끝난다
{
  let i = 0;
  for (let s = 1; i < TRINKETS.length; s++) {
    const gear = TRINKETS.slice(i, i += 2);
    const who = gear.find((t) => t.who)?.who ?? HEROES[s % 15].key;
    const keys = [who, ...HEROES.map((h) => h.key).filter((k) => k !== who).slice(s % 11, s % 11 + 3)];
    const trip = newTrip(s, picks(keys).map((p, n) => (n ? p : { ...p, gear: gear.map((t) => t.id) })), LIGHT_PICKS[s % 5][0]);
    const b = startFight(trip);
    for (let n = 0; n < 600 && !b.outcome; n++) autoAct(b);
    assert.ok(b.outcome, `끝나지 않는 판: ${gear.map((t) => t.id)}`);
    for (const e of drain(b)) for (const u of [...e.snap.heroes, ...e.snap.foes]) assert.ok(u.hp >= 0 && u.hp <= u.max && Number.isInteger(u.hp) && Number.isInteger(u.stress), `${gear.map((t) => t.id)} ${u.id} ${u.hp}/${u.max}`);
  }
}
// 나선 길: 체력·긴장은 이어지고 싸움 중의 상태는 걷힌다. 문턱을 거치지 않고 죽는 사람은 없다
{
  const N = 400;
  const tally = { win: 0, left: 0, at: 0, doors: 0, minds: 0 };
  let anyMind = 0;
  for (let s = 1; s <= N; s++) {
    // 앞의 절반은 처음 편성, 나머지는 직업을 돌려 가며 모두 써 본다
    const keys = s <= N / 2 ? DEFAULT : [0, 4, 8, 12].map((k) => HEROES[(s + k) % 15].key);
    let first = true;
    const stood = new Set<string>();
    const r = walk(s, keys, (_, list) => {
      const start = list[0].snap.heroes;
      if (!first) assert.ok(start.every((u) => u.dots.length === 0 && Object.keys(u.used).length === 0));
      first = false;
      for (const e of list) {
        if (e.t === 'door') { stood.add(e.id); if (s <= N / 2) tally.doors++; }
        if (e.t === 'mind') { anyMind++; if (s <= N / 2) tally.minds++; }
        if (e.t === 'death' && e.id.startsWith('hero')) assert.ok(stood.has(e.id));
        for (const u of e.snap.heroes) assert.ok(u.hp >= 0 && u.hp <= u.max && u.stress >= 0 && u.stress <= 200);
      }
    });
    if (s <= N / 2) { tally.win += r.won ? 1 : 0; tally.left += r.left; tally.at += r.at; }
  }
  const n = N / 2;
  console.log(`대열 전투 자동 ${n}번 (처음 편성, 싸움 다섯): 끝까지 이김 ${(tally.win / n * 100).toFixed(0)}% · 이긴 싸움 ${(tally.at / n).toFixed(1)} · 살아남음 ${(tally.left / n).toFixed(1)}명 · 문턱 ${(tally.doors / n).toFixed(1)} · 붕괴·각성 ${(tally.minds / n).toFixed(1)}`);
  // 난이도는 원작 수치 그대로라 정해 두지 않고, 문턱과 붕괴가 실제 길에서도 일어나는지만 본다
  assert.ok(tally.doors > 20 && anyMind > 5, `문턱 ${tally.doors} 붕괴·각성 ${anyMind}`);
}
// 적 101종(설치된 원작 101종에서 시체 둘을 뺀 99종, 길잡이 동창의 몸과 그 깃): 이름·그림·기술 이름이 있고, 부르고 바뀌는 적이 모두 자료에 있다
const KEYS = Object.keys(FOES).filter((k) => FOES[k].key === k);
{
  assert.equal(LOOKS.size, 101);
  assert.equal(new Set(KEYS.map((k) => FOES[k].base)).size, 101);
  assert.equal(new Set([...LOOKS.values()].map((x) => x.name)).size, 101);
  for (const k of KEYS) {
    const p = FOES[k];
    const f = p.foe!;
    assert.ok(p.hp > 0 && p.size >= 1 && p.size <= 4 && Object.values(p.res).every(Number.isFinite), k);
    const words = [p.name, ...p.skills.map((s) => s.name)];
    assert.ok(words.every((w) => (/[가-힣]/.test(w) && !w.includes('[임시]')) && !/undefined|변환|근원지|기둥이/.test(w)), `${k} ${words}`);
    assert.ok(p.skills.every((s) => !skillText(s).join().includes('undefined')), k);
    const calls = [...p.skills.flatMap((s) => s.fx), ...f.morph?.fx ?? []].flatMap((x) => x.who?.map((w) => w[0]) ?? []);
    for (const to of [...calls, f.morph?.to, f.cage?.full, f.caged?.empty, ...f.shapes?.map((x) => x[0]) ?? []]) if (to) assert.ok(FOES[to], `${k} → ${to}`);
    for (const d of [...f.brain.pick, ...f.brain.aim, ...f.brain.extra ?? []]) if (d.s) assert.ok(p.skills.some((s) => s.id === d.s), `${k} ${d.s}`);
    if (f.link) assert.ok(LOOKS.has(f.link), `${k} ${f.link}`);
  }
  // 원작 수치 몇 개
  assert.deepEqual([FOES.necromancer_A.hp, FOES.necromancer_C.foe!.link, FOES.swine_prince_A.size, FOES.crow_A.foe!.turns, FOES.brigand_cutthroat_C.hp, FOES.skeleton_defender_B.foe!.corpse], [105, undefined, 3, 3, 23, [10, -11.25]]);
}
/** 우리 편은 넘기기만 하고, 원하는 일이 일어날 때까지 시드를 바꿔 본다 */
type Event = ReturnType<typeof drain>[number];
function watch(foes: string[], ok: (e: Event, b: Battle) => boolean, tune: (b: Battle) => void = () => {}, turns = 24): { e: Event; b: Battle; seen: Event[] } {
  for (let s = 1; s < 60; s++) {
    const b = newBattle(s, party(...FOUR), foes, { surprise: false });
    tune(b);
    const seen: Event[] = [];
    for (let i = 0; i < turns; i++) {
      for (const e of drain(b)) { seen.push(e); if (ok(e, b)) return { e, b, seen }; }
      if (b.outcome) break;
      if (b.ask) act(b, { kind: 'offer', target: b.heroes[0].id }); else act(b, { kind: 'pass' });
      for (const u of b.heroes) Object.assign(u, { stress: 0, mind: null });
    }
  }
  throw Error(`일어나지 않았다: ${foes}`);
}
const bases = (e: Event) => e.snap.foes.filter((u) => !u.corpse).map((u) => u.profile.base);
// 수정 날개: 사용자가 준 1단계 수치, 둘째 라운드부터 깃 떨구기, 체력 45% 아래의 버프, 깃의 자폭과 회복
{
  const p = FOES.thing_from_the_stars_A, [VORPAL, , PARA] = p.skills;
  assert.deepEqual([p.size, p.hp, p.dodge, p.prot, p.spd, p.foe!.turns, p.res], [2, 106, 5, 0, 2, 2, { stun: 85, blight: 40, bleed: 33, move: 25, debuff: 40 }]);
  assert.deepEqual([VORPAL.acc, VORPAL.range, VORPAL.crit, PARA.fx[0].chance], [97.5, [6, 9], 10, 115]);
  const again = new Set(['paralysing_shard', 'weakening_shard', 'transfixing_shard']), used = new Set<string>();
  const rage = (u: Unit) => u.buffs.filter((x) => x.buff.prot === 80).length;
  let raged = 0, blown = 0;
  for (let s = 1; s <= 30; s++) {
    const b = newBattle(s, party(...FOUR), ['thing_from_the_stars_A'], { surprise: false });
    if (s % 2) b.foes[0].hp = 60; // 반은 45%를 넘나드는 체력에서 본다
    for (let i = 0; i < 24 && !b.outcome; i++) { act(b, { kind: 'pass' }); for (const u of b.heroes) Object.assign(u, { stress: 0, mind: null }); }
    const seen = drain(b), calls = new Map<number, number>();
    let last: string | undefined;
    for (const e of seen) {
      if (e.t !== 'strike') continue;
      const boss = e.snap.foes.find((u) => u.profile === p);
      if (boss) assert.ok(rage(boss) <= 1, '버프는 겹치지 않는다');
      if (e.skill === 'return_to_the_stars') {
        calls.set(e.snap.round, (calls.get(e.snap.round) ?? 0) + 1);
        assert.equal(boss!.dots.length, 0, '출혈과 중독이 멎는다');
        assert.ok(e.snap.foes.some((u) => u.profile.base === 'crystalline_aberration'));
        if (rage(boss!)) { raged++; assert.ok(boss!.hp / boss!.max < 0.45); assert.deepEqual([stat(boss!, 'prot'), stat(boss!, 'spd')], [80, 8]); }
        else assert.ok(boss!.hp / boss!.max >= 0.45);
      } else if (boss && e.actor === boss.id) {
        assert.ok(!(again.has(e.skill!) && last === e.skill), `${e.skill}: 잇달아 쓰지 않는다`);
        used.add(last = e.skill!);
      } else if (e.skill === 'unstable_resonance' || e.skill === 'explosive_undoing') {
        blown++;
        assert.ok(!e.snap.foes.some((u) => u.id === e.actor), '터지면 사라진다');
      }
    }
    assert.ok(!calls.has(1) && [...calls.values()].every((n) => n === 1) && calls.size >= 2, '첫 라운드는 빼고 라운드마다 한 번');
  }
  assert.equal(used.size, 5);
  assert.ok(raged && blown);
  // 깃을 부순 사람은 2를 되찾고, 날개가 쓰러지면 깃도 부서진다
  let healed = false;
  for (let s = 1; s < 40 && !healed; s++) {
    const b = newBattle(s, party(...FOUR), ['thing_from_the_stars_A', 'crystalline_aberration_A'], { surprise: false });
    const u = actor(b), husk = b.foes.find((x) => x.profile.base === 'crystalline_aberration');
    const hit = u && husk && skillsOf(u).find((k) => k.side === 'enemy' && !whyNot(b, u, k) && targetsOf(b, u, k).includes(husk));
    if (!hit) continue;
    husk.hp = 1; u.hp = 5;
    drain(b);
    act(b, { kind: 'skill', skill: hit.id, target: husk.id });
    const got = drain(b);
    healed = b.slain[husk.id] === u.id && got.some((e) => e.t === 'heal' && e.id === u.id && e.n === 2);
  }
  assert.ok(healed);
  for (const at of ['thing_from_the_stars']) { const { b } = slay(['thing_from_the_stars_A', 'crystalline_aberration_A'], at); assert.equal(b.outcome, 'win'); }
}
/** 적 하나를 체력 1로 만들어 때려 죽인다 */
function slay(foes: string[], base: string, prep: (b: Battle) => void = () => {}): { b: Battle; list: Event[] } {
  for (let s = 1; s < 400; s++) {
    const b = fight(s, FOUR, foes);
    prep(b);
    const t = b.foes.find((u) => u.profile.base === base)!;
    const i = b.foes.indexOf(t);
    [b.foes[0], b.foes[i]] = [b.foes[i], b.foes[0]];
    t.hp = 1;
    t.buffs = [{ buff: { prot: -200, dodge: -200 }, turns: 9, from: 'skill' }];
    const r = use(b, 'slash', t.id);
    if (r.hit.t === 'strike' && !r.hit.hits[0].miss) return { b, list: r.list };
  }
  throw Error(`죽이지 못했다: ${base}`);
}
// 두목이 죽으면 딸린 적도 함께 죽는다. 처음부터 두목이 없으면 상관없다
{
  const { list } = slay(['necromancer_A', 'skeleton_common_A', 'skeleton_militia_A'], 'necromancer');
  assert.ok(list.some((e) => e.t === 'end' && e.outcome === 'win'));
  assert.ok(!slay(['skeleton_common_A', 'skeleton_militia_A'], 'skeleton_common').list.some((e) => e.t === 'end'));
}
// 불러내기, 덤 차례, 찍은 자리 치기
{
  const guarded = slay(['skeleton_defender_A', 'skeleton_common_A'], 'skeleton_defender', (b) => {
    b.foes[1].guard = { by: b.foes[0].id, turns: 3 };
  });
  assert.equal(guarded.list.find((x) => x.t === 'strike')!.snap.foes.find((u) => u.id === 'foe1')!.guard, null);
  // 선장이 부른 닻은 속도로 끼어들고, 이미 정해진 차례의 상대 순서는 그대로다.
  let early = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const events = drain(newBattle(seed, party(...FOUR), ['drowned_captain_A'], { surprise: false }));
    const before = events.find((x) => x.t === 'round')!.snap.order;
    const after = events.find((x) => x.t === 'strike' && x.skill === 'all_hands')!.snap.order;
    assert.deepEqual(after.filter((id) => id !== 'foe1'), before);
    assert.equal(after.length, before.length + 1);
    if (after.at(-1) !== 'foe1') early++;
  }
  assert.ok(early > 0 && early < 40);
  const slap = watch(['shambler_tentacle_A'], (x) => x.t === 'strike' && x.skill === 'tentacle_slap' && !!x.hits[0].miss);
  assert.ok(slap.e.snap.foes[0].buffs.some((x) => x.buff.dmg === 50));
  const { e } = watch(['necromancer_A'], (x) => x.t === 'strike' && bases(x).length > 1);
  assert.ok(bases(e).some((x) => x.startsWith('skeleton_')));
  const r = watch(['pew_small_A', 'pew_medium_A', 'pew_large_A', 'prophet_A'], (x) => x.t === 'strike' && x.name.includes('무너뜨리기'));
  const spot = r.seen.filter((x) => x.t === 'strike' && x.name.includes('가리키기')).pop()!;
  assert.ok(spot.snap.aims.length > 0 && r.e.snap.aims.length === 0);
  const c = watch(['brigand_cutthroat_A', 'brigand_cannon_A', 'brigand_fuseman_A', 'brigand_fusilier_A'], (x) => x.t === 'strike' && /터뜨리기|불발/.test(x.name));
  assert.ok(c.seen.some((x) => x.t === 'strike' && x.name.includes('심지')), '심지에 불이 붙어야 터진다');
}
// 가두기: 솥에 들어가면 대열에서 빠지고, 솥 젓는 노파가 죽으면 돌아온다. 닻에 붙들리면 자리를 못 옮긴다
{
  const { b, e } = watch(['cauldron_empty_A', 'hag_A'], (x) => x.t === 'strike' && x.snap.foes.some((u) => u.held));
  assert.equal(e.snap.heroes.length, 3);
  const pot = b.foes.find((u) => u.profile.base === 'cauldron_full');
  assert.ok(pot);
  const w = slay(['cauldron_empty_A', 'hag_A'], 'hag', (x) => { x.heroes = party(...FOUR); const p = x.foes[0]; p.held = x.heroes.pop()!; p.profile = FOES.cauldron_full_A; });
  assert.ok(w.b.outcome === 'win' && w.b.heroes.length === 4);
  const a = watch(['drowned_anchor_A', 'drowned_captain_A'], (x) => x.snap.heroes.some((u) => u.stuck));
  const h = a.b.heroes.find((u) => u.stuck);
  if (h) assert.deepEqual(moveTargets(a.b, h), []);
}
// 홀리기: 홀린 사람은 저쪽에 섰다가 돌아온다
{
  const { e, seen } = watch(['siren_A'], (x) => x.t === 'round' && x.snap.round > 3 && x.snap.heroes.length === 4);
  assert.ok(seen.some((x) => x.snap.foes.some((u) => u.hero && u.charm)));
  assert.ok(e.snap.heroes.every((u) => u.side === 'hero' && !u.charm));
}
// 죽으면 바뀌는 적: 그림자는 직접 다치지 않고, 넷으로 이어지는 모습을 거친다
{
  const small = fight(1, FOUR, ['ancestor_small_D']);
  assert.deepEqual(damageRange(small.heroes[0], small.foes[0], skill(small.heroes[0], 'slash')), [0, 0]);
  const r = slay(['ancestor_flawed_D', 'ancestor_small_D'], 'ancestor_flawed', (b) => { b.foes[1].hp = 1; });
  const big = r.list.find((e) => e.t === 'change')!;
  assert.ok(bases(big).includes('ancestor_big'));
  assert.equal(bases(r.list[r.list.length - 1]).filter((x) => x === 'ancestor_nebula').length, 3);
  assert.ok(slay(['ancestor_big_D'], 'ancestor_big').list.some((e) => bases(e).includes('ancestor_pod')));
  const heart = slay(['ancestor_pod_D'], 'ancestor_pod').b.foes[0];
  assert.deepEqual([heart.profile.base, heart.max], ['ancestor_heart', 252]);
  // 체력이 내려가면 한 사람을 내놓으라고 한다. 고르기 전에는 아무도 움직이지 않는다
  const b = watch(['ancestor_heart_D'], (x) => x.t === 'ask', (x) => { x.foes[0].hp = 150; }).b;
  assert.ok(b.ask && actor(b) === null);
  const id = b.heroes[2].id;
  assert.ok(act(b, { kind: 'offer', target: id }) && !b.heroes.some((u) => u.id === id));
}
// 살덩이: 체력을 함께 쓰고 라운드마다 모습이 바뀐다
{
  const flesh = ['formless_melee_A', 'formless_guard_A', 'formless_weak_A', 'formless_ranged_A'];
  const { b } = watch(flesh, (x) => x.t === 'round' && x.snap.round === 3 && x.snap.foes.some((u, i) => u.profile.key !== flesh[i]));
  assert.equal(new Set(b.foes.map((u) => `${u.hp}/${u.max}`)).size, 1);
  assert.equal(b.foes[0].max, 100);
  assert.ok(slay(flesh, 'formless_melee').list.some((e) => e.t === 'end' && e.outcome === 'win'));
}
// 문턱에 선 동료를 치료해 일으킨 사람만 적어 둔다 (끝난 뒤 village/traces.ts가 읽는다)
for (const door of [true, false]) {
  const v = fight(1, FOUR, ['rabid_dog_A'], 'hero3'), u = v.heroes[0];
  Object.assign(u, { hp: door ? 0 : 5, door });
  use(v, 'mend', 'hero0');
  assert.equal(u.savedBy, door ? 'hero3' : undefined);
}
// 불빛 밖의 것은 불빛을 끄고 늘 덮친다. 시체 버섯이 있으면 낫지 않는다. 시체가 없는 적은 그냥 사라진다
{
  const b = newBattle(1, party(...FOUR), ['shambler_A'], { light: 100 });
  assert.deepEqual([b.light, b.surprised], [0, 'hero']);
  const v = fight(1, FOUR, ['virago_shroom_A', 'virago_hateful_A'], 'hero3');
  v.heroes[0].hp = 5;
  const before = use(v, 'mend', 'hero0').hit;
  assert.ok(before.t === 'strike' && before.hits[0].heal === 0);
  assert.ok(!slay(['rabid_dog_A', 'rabid_dog_A'], 'rabid_dog').b.foes.some((u) => u.corpse));
}
// 모든 편성과 혼자 세운 모든 적이 끝까지 돈다. 칸은 넷을 넘지 않고, 끝나면 갇히거나 홀린 사람이 없다
{
  let i = 0;
  const met = new Set<string>();
  const run = (foes: string[], at: string) => {
    i++;
    const t = newTrip(i, picks([0, 4, 8, 12].map((k) => HEROES[(i + k) % 15].key)));
    const b = newBattle(i, t.party, foes, { light: 100 });
    for (let n = 0; n < 900 && !b.outcome; n++) autoAct(b);
    assert.ok(b.outcome, `끝나지 않는 판: ${at} ${foes}`);
    for (const e of drain(b)) {
      assert.ok(e.snap.foes.reduce((n, u) => n + u.profile.size, 0) <= 4, `${at} ${e.t} ${e.snap.foes.map((u) => u.profile.key)}`);
      for (const u of [...e.snap.heroes, ...e.snap.foes]) { met.add(u.profile.base); assert.ok(u.hp >= 0 && u.hp <= u.max && Number.isInteger(u.hp), `${at} ${u.profile.key} ${u.hp}/${u.max}`); }
    }
    assert.ok(b.heroes.every((u) => u.side === 'hero' && !u.charm) && !b.foes.some((u) => u.held), at);
  };
  for (const m of PLOTS) run(m.foes, m.at);
  for (const k of KEYS) if (soloable(FOES[k])) run([k], '혼자');
  // 일렁이는 어둠은 커진 그림자가 나온 뒤에만 선다
  run(['ancestor_nebula_D', 'ancestor_nebula_D', 'ancestor_nebula_D', 'ancestor_big_D'], '둘째 모습');
  const missed = [...LOOKS.keys()].filter((x) => !met.has(x));
  assert.deepEqual(missed, [], '한 번도 안 나온 적');
}
// 갈 곳: 어디로 가든 싸움이 있고, 두목은 마지막에 선다
for (const p of PLACES) for (const level of p.levels) for (const boss of [undefined, ...mashesOf(p.id, level, 'boss').keys()]) {
  const course: Course = { place: p.id, level, ...(boss === undefined ? {} : { boss }) };
  const plan = planOf(course);
  if (boss === undefined && !mashesOf(p.id, level, 'room').length) continue;
  const t = newTrip(3, picks(DEFAULT), 100, course);
  assert.equal(t.fights.length, plan.length);
  if (boss !== undefined) assert.ok(t.fights.at(-1)!.includes(leaderOf(mashesOf(p.id, level, 'boss')[boss].foes).key));
}
assert.deepEqual(newTrip(1, picks(DEFAULT), 100, { place: 'weald', level: 1, solo: 'hag_A' }).fights, [['hag_A']]);
// 단계와 강화: 첫 값은 본디 표와 같고, 의지 단계가 강화 한도를 막으며, 저항은 단계마다 10씩 오른다
{
  // 확률을 안 적으면 100이다
  const plain = (p: typeof HEROES[number]) => ({ ...p, skills: p.skills.map((x) => ({ ...x, fx: x.fx.map((f) => ({ ...f, chance: f.chance ?? 100 })) })) });
  for (const h of HEROES) assert.deepEqual(plain(grown(h, fullTier(0))), plain(h), h.key);
  const ids = new Set(HEROES.flatMap((h) => ['weapon', 'armor', ...h.skills.map((s) => s.id)].map((x) => `${h.key}|${x}`)));
  for (const g of GROWTH) { assert.ok(ids.has(`${g.who}|${g.part}`)); for (const x of g.steps) assert.ok(x.values.length === 5 && x.values.every(Number.isFinite), `${g.who} ${g.part} ${x.path}`); }
  for (const h of HEROES) assert.ok(GROWTH.filter((g) => g.who === h.key).length >= 2 + h.skills.length - 1, h.key);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(capOf), [0, 1, 2, 3, 3, 4, 4]);
  const k = grown(base('crusader'), fullTier(6));
  assert.deepEqual([k.hp, k.dodge, k.dmg, k.crit, k.spd, k.res.stun], [61, 25, [10, 19], 7, 3, 100]);
  assert.deepEqual([k.skills[0].acc, k.skills[0].vsKind!.dmg, k.skills[1].fx[0].chance, k.skills[2].heal], [105, 35, 140, [5, 6]]);
  const mid = grown(base('highwayman'), { level: 3, weapon: 4, armor: 0, skill: 3 });
  assert.deepEqual([mid.dmg, mid.hp, mid.riposte], [[8, 15], 23, { acc: 85, crit: 9, dmg: -20 }]);
  const t = newTrip(1, picks(DEFAULT).map((p) => ({ ...p, tier: fullTier(5) })));
  assert.deepEqual([t.party[0].max, t.party[0].hp, t.party[0].profile.crit], [61, 61, 7]);
  assert.equal(base('crusader').hp, 33);
  // 자란 네 사람은 제 단계의 곳에서 갓 나선 네 사람보다 훨씬 오래 버틴다
  const wins = (level: number, own: number) => { let n = 0; for (let s = 1; s <= 30; s++) { const x = newTrip(s, picks(DEFAULT).map((p) => ({ ...p, tier: fullTier(own) })), 100, { place: 'crypts', level }); const b = startFight(x); for (let i = 0; i < 900 && !b.outcome; i++) autoAct(b); if (b.outcome === 'win') n++; } return n; };
  assert.ok(wins(5, levelFor(5)) > wins(5, 0));
}
// ── 원작 규칙 대조 (2026-12-25) ──
{
  const mind = (id: string) => MINDS.find((m) => m.id === id)!;
  const passAll = (b: Battle, n: number, each: (l: ReturnType<typeof drain>) => boolean | void) => { for (let i = 0; i < n && !b.outcome; i++) { if (actor(b)) act(b, { kind: 'pass' }); if (each(drain(b))) return; } };
  // 피로 죽은 적은 시체가 없다
  const bled = fight(1, FOUR);
  Object.assign(bled.foes[0], { hp: 1, dots: [{ kind: 'bleed', n: 3, turns: 3 }] });
  act(bled, { kind: 'pass' });
  assert.ok(drain(bled).some((e) => e.t === 'death' && e.id === 'foe0') && !unitOf(bled, 'foe0'));
  // 95로 보이면 꼭 맞고, 낮게 보여도 5가 숨어 있다
  const rate = (want: number) => { let [hit, n] = [0, 0]; for (let s = 1; s <= 600; s++) { const b = fight(s, FOUR); const me = unitOf(b, 'hero0')!; if (rankOf(b, me) > 2) continue; n++; const foe = unitOf(b, 'foe0')!; const cut = skill(me, 'slash'); foe.buffs.push({ buff: { dodge: 85 + stat(me, 'acc', cut, foe) - stat(foe, 'dodge', undefined, me) - want }, turns: LONG, from: 'skill' }); assert.equal(hitChance(me, foe, cut), want); const r = use(b, 'slash', 'foe0').hit; if (r.t === 'strike' && !r.hits[0].miss) hit++; } assert.ok(n > 400); return hit / n; };
  assert.equal(rate(95), 1);
  assert.ok(Math.abs(rate(50) - 0.55) < 0.06, `${rate(50)}`);
  assert.ok(rate(0) > 0.01 && rate(0) < 0.1, `${rate(0)}`);
  // 치료 치명타는 정해진 확률: 하나 12%, 모두 5%
  const v = fight(1, FOUR).heroes[3];
  assert.deepEqual(v.profile.skills.filter((x) => x.heal).map((x) => [x.all ?? false, critChance(v, v, x)]).sort(), [[false, 12], [true, 5]]);
  // 긴장이 0이면 붕괴가 풀린다
  const calm = fight(2, ['knight', 'guard', 'innkeeper', 'physician'], PLAIN, 'hero2');
  Object.assign(calm.heroes[0], { stress: 5, mind: mind('fear') });
  use(calm, 'tune', 'hero0');
  assert.equal(unitOf(calm, 'hero0')!.mind, null);
  // 무너진 사람은 동료를 때리고, 한마디로 긴장을 준다. 잇달아 일을 내지는 않는다
  for (const h of HEROES) assert.ok(BETRAY[h.base], h.base);
  let [hits, talks] = [0, 0];
  for (let s = 1; s <= 120; s++) {
    const b = fight(s, FOUR);
    for (const u of b.heroes) Object.assign(u, { mind: mind('rave'), stress: 100 });
    passAll(b, 6, (l) => { for (const e of l) { if (e.t === 'strike' && e.name.includes('동료를 때린다')) { hits++; assert.notEqual(e.actor, e.hits[0].id); } if (e.t === 'say' && e.text.includes('모진 말')) talks++; } });
  }
  assert.ok(hits > 5 && talks > 20, `${hits} ${talks}`);
  // 둘 다 맞는 기술은 막아 주는 사람에게 두 번 가지 않는다
  let wide = 0;
  for (let s = 1; s < 60; s++) {
    const b = fight(s, FOUR);
    b.foes[1].guard = { by: 'foe0', turns: 3 };
    for (const e of use(b, 'sweep', 'foe0').list) if (e.t === 'strike' && e.actor === 'hero0') { assert.deepEqual(e.hits.map((h) => h.id), ['foe0', 'foe1']); wide++; }
  }
  assert.ok(wide > 0);
  // 막아 주던 적이 기절하면 막기가 끝난다
  const dazed = landed(FOUR, 'bash', 'foe0', PLAIN, 'hero0', (r) => r.hit.snap.foes[0]?.stunned === true);
  assert.ok(dazed.b);
  // 숨은 적만 있으면 한꺼번에 치는 기술도 못 쓴다
  const dark = fight(1, FOUR);
  dark.foes[0].hide = dark.foes[1].hide = 3;
  assert.ok(whyNot(dark, dark.heroes[0], skill(dark.heroes[0], 'sweep')));
  dark.foes[1].hide = 0;
  assert.equal(targetsOf(dark, dark.heroes[0], skill(dark.heroes[0], 'sweep')).length, 2);
  // 기습: 우리가 당하면 자리가 뒤섞이고 첫 라운드에 못 물러나지만 차례가 밀리지는 않는다. 적이 당하면 맨 나중에 움직인다
  let [first, ours] = [0, 0];
  for (let s = 1; s <= 400; s++) {
    const b = newBattle(s, party(...FOUR), PLAIN, { light: 0 });
    const order = drain(b).find((e) => e.t === 'round')!.snap.order;
    if (b.surprised === 'hero') { ours++; if (order[0].startsWith('hero')) first++; if (b.round === 1 && actor(b)) { assert.equal(canFlee(b), false); assert.equal(act(b, { kind: 'retreat' }), false); } }
    const c = newBattle(s, party(...FOUR), PLAIN, { light: 100 });
    if (c.surprised === 'foe') assert.ok(drain(c).find((e) => e.t === 'round')!.snap.order.slice(0, 4).every((x) => x.startsWith('hero')));
    assert.equal(newBattle(s, party(...FOUR), PLAIN, { light: 0, course: { place: 'deep1', level: 6 } }).surprised, null);
  }
  assert.ok(ours > 100 && first > 20, `${ours} ${first}`);
  // 시간을 끌면 세 라운드 뒤 긴장, 그다음 라운드에 지원군
  for (const p of PLACES) for (const lv of p.levels) for (const m of mashesOf(p.id, lv, 'stall')) for (const k of m.foes) assert.ok(FOES[k], k);
  for (const p of PLACES) for (const lv of p.levels) assert.ok(mashesOf(p.id, lv, 'stall').length, p.id);
  const slow = newBattle(5, party(...FOUR), ['cutter', 'cutter'], { surprise: false, course: { place: 'weald', level: 1 } });
  let came = 0;
  for (let i = 0; i < 60 && !came; i++) {
    for (const u of slow.heroes) Object.assign(u, { hp: u.max, stress: 0 });
    if (actor(slow)) act(slow, { kind: 'pass' });
    if (drain(slow).some((e) => e.t === 'say' && e.text.includes('지원군'))) came = slow.round;
  }
  assert.equal(came, 5);
  // 각성한 사람은 닻에 붙들리지 않는다
  let [free, caught] = [0, 0];
  for (let s = 1; s <= 40; s++) for (const good of [true, false]) {
    const b = newBattle(s, party(...FOUR), ['drowned_anchor_A', 'drowned_captain_A'], { surprise: false });
    if (b.heroes.some((u) => u.stuck)) continue; // 각성을 넣기 전에 이미 붙들린 판
    for (let i = 0; i < 12 && !b.outcome; i++) {
      for (const u of b.heroes) Object.assign(u, { hp: u.max, stress: 0, mind: good ? mind('steady') : null });
      if (actor(b)) act(b, { kind: 'pass' });
      drain(b);
      if (b.heroes.some((u) => u.stuck)) { if (good) free++; else caught++; }
    }
  }
  assert.ok(caught > 0 && free === 0, `${free} ${caught}`);
  // 단계가 모자라면 긴장을 안고 나선다. 1단계 곳의 갓 나선 사람은 제자리다
  const start = (level: number, own: number) => newTrip(1, picks(DEFAULT).map((p) => ({ ...p, tier: fullTier(own) })), 100, { place: 'crypts', level }).party[0].stress;
  assert.deepEqual([start(1, 0), start(3, 3), start(3, 2), start(5, 3), start(5, 6), start(5, 0)], [0, 0, 20, 30, 0, 50]);
}
console.log('대열 전투 시험판 테스트 통과');

// 소리는 화면에 나오는 기술 이름을 따른다 (battle-dd/sound.ts)
{
  const { castSound, hitSound, markOf, swingSound, voiceOf, wakesArm } = await import('../src/game/battle-dd/sound');
  const { SFX_FILES } = await import('../src/game/ui/sfxFiles');
  const bear = { art: 'bear' }, knight = { art: 'knight-m-01' }, thief = { art: 'hunter-m-03' };
  assert.equal(hitSound('할퀴기', bear, thief), 'hit_claw');
  assert.equal(hitSound('달려들어 물기', { art: 'dog' }, thief), 'hit_bite');
  assert.equal(hitSound('단검 긋기', thief, bear), 'hit_slash');
  assert.equal(hitSound('단검 긋기', thief, knight), 'hit_metal', '갑옷에 칼이 닿으면 쇳소리');
  assert.equal(hitSound('망치 내려치기', knight, bear), 'hit_blunt');
  assert.equal(hitSound('번개로 찍기', { art: 'wandMage-m-01' }, thief), 'bolt');
  for (const [name, mark] of [['단검 긋기', 'slash'], ['뛰쳐나가 찌르기', 'stab'], ['겨눠 쏘기', 'stab'], ['망치 내려치기', 'blunt'], ['할퀴기', 'claw'], ['달려들어 물기', 'bite'], ['독초 병 던지기', 'poison']]) assert.equal(markOf(name, thief), mark, `맞은 자국: ${name}`);
  assert.equal(swingSound('겨눠 쏘기', true), 'bow');
  assert.equal(swingSound('몰아 베기', false, thief), 'blade', '칼을 휘두르면 날이 바람을 가른다');
  assert.ok(SFX_FILES.blade.from.every((s) => s.includes('whoosh')), '닿기 전에는 쇳소리가 나지 않는다');
  assert.ok(!SFX_FILES.hit_heavy.from.some((s) => (SFX_FILES.hit_slash.from as readonly string[]).includes(s)), '치명타는 베임과 함께 나므로 같은 파일이 겹치지 않는다');
  assert.equal(swingSound('깊이 꿰기', false, bear), 'swing', '짐승은 칼이 없다');
  assert.equal(swingSound('망치 내려치기', false, knight), 'swing');
  // 몸을 바꿔 쓰는 능력은 마법 소리다. 샤를로트는 빌린 기술 이름이 칼이어도 머리카락 창으로 찌른다
  assert.equal(castSound('단검 긋기', { art: 'classmate' }), 'transform');
  assert.equal(castSound('붕대 감기', { art: 'classmate' }, false), null);
  assert.equal(castSound('단검 긋기', thief), null);
  assert.equal(castSound('얼음 손톱', { art: 'frostMage-f-01' }), 'cast_ice');
  assert.equal(castSound('번개로 찍기', { art: 'wandMage-m-01' }), 'cast_bolt');
  assert.equal(castSound('역분사 돌진', { art: 'mika' }), 'cast_burst');
  for (const s of HEROES.find((h) => h.key === 'mika')!.skills) if (s.jet) assert.equal(castSound(s.name, { art: 'mika' }), 'cast_burst', s.name);
  // 주인공의 오른팔 깨우기는 포효다
  const wake = HEROES.find((h) => h.key === 'mika')!.skills.find((s) => s.name === '오른팔 깨우기')!;
  assert.ok(wakesArm(wake.id) && !wakesArm('sleep'));
  assert.equal(voiceOf({ art: 'twisted/clay' }), 'twisted');
  assert.equal(voiceOf(thief), null, '사람은 짐승 소리를 내지 않는다');
}
