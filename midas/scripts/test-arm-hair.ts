// 주인공의 오른팔(제트)과 샤를로트의 머리카락(뻗어 나가는 강철) 기술 (2026-12-29 사용자 설정, docs/combat.md 16장)
import { setGrowth } from './growth-kit';
import assert from 'node:assert/strict';
import { act, damageRange, drain, mkUnit, moveTargets, newBattle, skillsOf, targetsOf, whyNot, type Battle } from '../src/game/battle-dd/engine';
import { fullTier, grown } from '../src/game/battle-dd/growth';
import { FOES } from '../src/game/battle-dd/monsters';
import { CRACK, HEROES, type Profile, type Skill } from '../src/game/battle-dd/roster';
import { skillText } from '../src/game/battle-dd/words';
import { withCraft } from '../src/game/combat/materialSkills';
import { armHidden } from '../src/game/combat/rightArm';
import { applyRow, heroOf, likes, makeRowDuel, pickSkills } from '../src/game/combat/rowDuel';
import { G } from '../src/game/core/state';
import type { Foe, Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { insideTownWalls } from '../src/game/map/map';
import { P } from '../src/game/player/player';
import { staminaCap } from '../src/game/player/limbLoss';
import { gainStamina } from '../src/game/player/stamina';

const mika = HEROES.find((h) => h.key === 'mika')!;
/** 맞고 버티기만 하는 적: 체력이 넉넉하고 저항이 없다 */
const dummy = (over: Partial<Profile> = {}): Profile => ({ ...FOES.cutter, hp: 900, dodge: 0, prot: 0, dmg: [0, 0], skills: [], res: { stun: 0, blight: 0, bleed: 0, move: 0, debuff: 0 }, ...over });
const SURE = (s: Skill): Skill => ({ ...s, acc: 999, crit: -100, fx: s.fx.map((f) => (f.to === 'it' ? { ...f, chance: 999 } : f)) });
function fight(p: Profile, foes: Profile[], at = 0): { b: Battle; me: Battle['heroes'][number] } {
  const me = mkUnit({ ...p, spd: 99, hp: 200, dmg: [100, 100] }, 'hero', 0, p.skills.map(SURE));
  const mates = [1, 2, 3].map((i) => mkUnit({ ...HEROES[0], hp: 500, spd: -50 }, 'hero', i));
  const party = [...mates]; party.splice(at, 0, me);
  return { b: newBattle(3, party, foes, { surprise: false }), me };
}
const next = (b: Battle) => { for (let i = 0; i < 30 && b.turn !== 'hero0' && !b.outcome; i++) act(b, { kind: 'pass' }); assert.equal(b.turn, 'hero0'); };
const use = (b: Battle, id: string, t: string) => assert.ok(act(b, { kind: 'skill', skill: id, target: t }), id);
const line = (b: Battle) => b.foes.map((u) => u.id);
const four = () => [dummy(), dummy(), dummy(), dummy()];

// 제트 정권: 갑옷을 무시하고 한 칸 밀친다
{
  const { b, me } = fight(mika, [dummy({ prot: 80 }), dummy(), dummy(), dummy()]);
  use(b, 'wake', 'hero0');
  const s = skillsOf(me).find((x) => x.id === 'smash')!;
  assert.deepEqual(damageRange(me, b.foes[0], s), damageRange(me, b.foes[1], s), '방어 80%도 소용없다');
  const [first, second] = line(b);
  use(b, 'smash', first);
  assert.deepEqual(line(b).slice(0, 2), [second, first]);
}
// 역분사: 3번 칸에서 맨 앞으로 파고들고, 맨 앞에서 3번 칸으로 빠지며 피하기 쉬워진다
{
  const { b, me } = fight(mika, four(), 2);
  use(b, 'wake', 'hero0');
  use(b, 'dash', b.foes[0].id);
  assert.equal(b.heroes.indexOf(me), 0);
  next(b);
  use(b, 'back', 'hero0');
  assert.equal(b.heroes.indexOf(me), 2);
  assert.ok(me.buffs.some((x) => x.buff.dodge === 15));
}
// 과열 휩쓸기: 앞 두 적에게 불이 붙고 명중이 떨어진다
{
  const { b } = fight(mika, four());
  use(b, 'wake', 'hero0');
  use(b, 'rake', b.foes[0].id);
  const burnt = b.foes.filter((u) => u.dots.some((d) => d.kind === 'burn') && u.buffs.some((x) => x.buff.acc === -5));
  assert.equal(burnt.length, 2);
}
// 점토 외피: 잇달아 두 번 뿜으면 갈라지고, 한 차례 쉬면 갈라지지 않는다
for (const rest of [false, true]) {
  const { b, me } = fight(mika, four());
  use(b, 'wake', 'hero0');
  use(b, 'smash', b.foes[0].id);
  next(b);
  if (rest) { act(b, { kind: 'pass' }); next(b); }
  const hp = me.hp;
  use(b, 'smash', b.foes[0].id);
  assert.equal(me.buffs.some((x) => x.buff.prot === CRACK.buff.prot), !rest);
  assert.equal(hp - me.hp, rest ? 0 : Math.round(me.max / CRACK.hurt), '반동');
}
// 억눌린 발톱: 한 번뿐이고, 쓴 사람의 긴장이 두 배로 치민다
{
  const { b, me } = fight(mika, four());
  use(b, 'wake', 'hero0');
  use(b, 'claw', b.foes[0].id);
  assert.equal(me.stress, 30);
  next(b);
  assert.ok(whyNot(b, me, skillsOf(me).find((x) => x.id === 'claw')!));
}
assert.ok(skillText(mika.skills.find((s) => s.jet)!).every((x) => !x.includes('[임시]')));

// 샤를로트: 네 기술만 들고, 주인공과 둘이 서도(2번 칸) 넷 다 쓴다. 혼자 선 적에게도 닿는다
const girl = { name: '샤를로트', mat: '뻗어 나가는 강철' } as Npc;
const char = withCraft(heroOf('scout', fullTier(0), '샤를로트', undefined), girl, fullTier(0));
assert.deepEqual(pickSkills(char, 2).map((s) => s.name), ['바늘 화살', '하늘 갈고리', '묶음 창', '못 박기']);
assert.ok(char.skills.every((s) => s.launch.includes(2) && s.ranks.includes(1)) && likes(char) > likes(mika));
assert.notEqual(withCraft(heroOf('scout', fullTier(0), '샤를로트', undefined), { ...girl, mat: '아직 모름 (심판 전)' }, fullTier(0)).skills[0].name, '바늘 화살');
{
  const { b, me } = fight(char, [dummy(), dummy(), dummy(), dummy({ prot: 80 })], 2);
  const arrow = me.skills[0];
  assert.ok(targetsOf(b, me, arrow).includes(b.foes[3]));
  assert.deepEqual(damageRange(me, b.foes[3], arrow), damageRange(me, b.foes[0], arrow), '갑옷 틈을 꿰뚫는다');
  use(b, 'lunge', b.foes[3].id); // 하늘 갈고리: 맨 뒤의 적까지 날아가 맨 앞에 선다
  assert.equal(b.heroes.indexOf(me), 0);
  assert.ok(me.buffs.some((x) => x.buff.dodge));
}
// 묶음 창은 멀리 밀쳐 내고, 못 박힌 적은 밀리지도 않는다
for (const pinned of [false, true]) {
  const { b } = fight(char, four(), 1);
  const [first] = line(b);
  if (pinned) { use(b, 'pin', first); assert.ok(b.foes[0].pinned); next(b); }
  use(b, 'shoveOff', first);
  assert.equal(line(b).indexOf(first), pinned ? 0 : 3);
  if (pinned) { for (let i = 0; i < 3; i++) { next(b); act(b, { kind: 'pass' }); } assert.ok(!b.foes[0].pinned, '두 차례 뒤 풀린다'); }
}
// 우리 편이 못 박혀도 똑같이 자리를 못 옮긴다
{ const { b, me } = fight(char, four(), 1); assert.ok(moveTargets(b, me).length); me.pinned = 1; assert.equal(moveTargets(b, me).length, 0); }

// 깨우기와 재우기는 배부름을 쓰지 않고, 깨어난 팔의 기술은 쓸 때마다 10씩 쓴다. 한 번도 못 쓸 배부름이면 깨우지 못한다.
for (const full of [10, 20, 21]) {
  const { b, me } = fight(mika, four());
  const wake = me.skills.find((s) => s.id === 'wake')!;
  me.full = full;
  next(b);
  if (full === 10) {
    assert.match(whyNot(b, me, wake)!, /배부름/);
    assert.equal(act(b, { kind: 'skill', skill: 'wake', target: me.id }), false);
    assert.equal(me.full, 10);
    continue;
  }
  use(b, 'wake', me.id);
  assert.equal(me.full, full);
  use(b, 'smash', b.foes[0].id);
  assert.equal(me.full, full - 10);
  next(b);
  if (full === 20) assert.match(whyNot(b, me, me.skills.find((s) => s.id === 'smash')!)!, /배부름/);
  use(b, 'sleep', me.id);
  assert.equal(me.full, full - 10);
  act(b, { kind: 'pass' });
  next(b);
  if (full === 20) {
    assert.match(whyNot(b, me, wake)!, /배부름/);
    assert.equal(act(b, { kind: 'skill', skill: 'wake', target: me.id }), false);
  } else {
    use(b, 'wake', me.id);
    use(b, 'back', me.id);
    assert.equal(me.full, 1);
  }
}

// 세계: 성 안에서는 오른팔을 감추고, 성 밖이거나 뒤틀린 자가 끼면 걷는다.
initVillage();
const mk = (kind: Foe['kind'], mat?: string) => ({ kind, name: '적', x: 0, y: 0, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.5, sleep: 0, aggr: true, sight: 9, desc: '', facing: [0, 1], ...(mat && { mat, color: [90, 90, 90] }) }) as Foe;
P.arm = { name: '클라라', hunger: 0 };
const armed = (f: Foe) => makeRowDuel(f, [], [], null).hero.skills.some((s) => s.id === 'wake');
[P.x, P.y] = [137, 130];
assert.ok(insideTownWalls(P.x, P.y) && armHidden([mk('dog')]) && !armHidden([mk('dog'), mk('tw', '점토')]));
assert.ok(!armed(mk('dog')));
assert.ok(armed(mk('tw', '점토')));
assert.equal(makeRowDuel(mk('bandit'), [], [], null, {}).hero.profile.key, 'mika', '대본 싸움은 그대로');
[P.x, P.y] = [137, 200];
assert.ok(armed(mk('dog')));
// 성 밖에서도 무기로 싸운다. 깨우면 무기 기술 대신 오른팔 기술이 나오고, 무기로 쌓은 경험과 상관없이 오른팔로 쌓은 경험의 세기다 (2027-01-02)
for (const level of [0, 3, 6]) {
  setGrowth(6 - level);
  if (level) P.jobGrowth!.mika = { level, have: 0, skill: 0 };
  const row = makeRowDuel(mk('dog'), [], [], null);
  const { battle: b, hero } = row;
  const weaponSkills = () => skillsOf(hero).filter((s) => s.id !== 'wake' && s.id !== 'hold');
  const own = weaponSkills();
  assert.equal(hero.profile.key, 'scout');
  assert.equal(own.length, 4);
  hero.full = 30;
  hero.profile.spd = 99;
  next(b);
  use(b, 'wake', hero.id);
  assert.equal(hero.full, 30);
  assert.deepEqual(skillsOf(hero).map((s) => s.id).sort(), ['back', 'claw', 'dash', 'rake', 'sleep', 'smash']);
  const top = grown(mika, fullTier(level));
  const smash = skillsOf(hero).find((s) => s.id === 'smash')!;
  assert.deepEqual(smash.range, top.dmg);
  assert.equal(smash.crit + hero.profile.crit, top.skills.find((s) => s.id === 'smash')!.crit + top.crit);
  act(b, { kind: 'pass' }); // 깨운 차례에는 바로 재우지 못한다
  next(b);
  use(b, 'sleep', hero.id);
  assert.deepEqual(weaponSkills().map((s) => s.id), own.map((s) => s.id));
  assert.ok(skillsOf(hero).some((s) => s.id === 'hold'), '재우면 다시 달랠 수 있다');
}
// 팔을 달래기: 어느 무기를 들었든 팔이 잠든 동안 쓴다. 제 긴장과 체력만 돌보고 배부름은 쓰지 않는다. 감춘 팔은 달래지 못한다 (2027-01-02)
const gearWas = P.gear;
for (const [weapon, job] of [['longsword', 'knight'], ['bow', 'archer'], ['staff', 'physician']]) {
  P.gear = { weapon };
  const { battle: b, hero } = makeRowDuel(mk('dog'), [], [], null);
  assert.equal(hero.profile.key, job, '직업은 전처럼 쥔 무기가 정한다');
  hero.profile.spd = 99;
  next(b);
  Object.assign(hero, { stress: 60, hp: 1, full: 5 });
  assert.equal(whyNot(b, hero, skillsOf(hero).find((s) => s.id === 'hold')!), null, '배고파도 달랠 수 있다');
  drain(b);
  use(b, 'hold', hero.id);
  const held = drain(b);
  assert.equal(hero.full, 5);
  const top = held.find((e) => e.t === 'stress');
  assert.ok(top?.t === 'stress' && top.list.some((x) => x.id === hero.id && x.n < 0), '긴장이 내린다');
  assert.ok(held.some((e) => (e.t === 'heal' && e.id === hero.id) || (e.t === 'strike' && e.hits.some((h) => h.id === hero.id && h.heal))), '체력을 조금 채운다');
}
P.gear = gearWas;
[P.x, P.y] = [137, 130];
assert.ok(!makeRowDuel(mk('dog'), [], [], null).hero.skills.some((s) => s.id === 'hold'));
[P.x, P.y] = [137, 200];
{
  const row = makeRowDuel(mk('dog'), [], [], null);
  const full = P.full;
  Object.assign(row.hero.used, { wake: 1, smash: 2, back: 1 });
  applyRow(row);
  assert.equal(P.full, full - 30, '깨우기는 공짜이고 기술 셋이 10씩 쓴다');
}
// 배고픈 오른팔도 기력 상한을 깎지 않는다.
P.full = 10;
P.stamina = 50;
gainStamina(999, '');
assert.deepEqual([staminaCap(P), P.stamina], [P.maxStamina, P.maxStamina]);
assert.ok(G.npcs.length);
console.log('오른팔과 머리카락 기술 통과');
