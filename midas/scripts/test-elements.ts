// 대열 전투의 속성: 젖음과 불붙음, 주민 재질 기술 (docs/combat.md 11장)
import assert from 'node:assert/strict';
import { act, damageRange, drain, newBattle, newTrip, type Battle, type Unit } from '../src/game/battle-dd/engine';
import { elementNote, fiery, trialOf, watery } from '../src/game/battle-dd/elements';
import { HEROES, type Skill } from '../src/game/battle-dd/roster';
import { fullTier } from '../src/game/battle-dd/growth';
import { withCraft } from '../src/game/combat/materialSkills';
import { heroOf } from '../src/game/combat/rowDuel';
import type { Npc } from '../src/game/core/types';

const of = (job: string, id: string) => HEROES.find((h) => h.key === job)!.skills.find((s) => s.id === id)!;
/** 1번 칸 사람이 기술 하나를 들고 맞서는 판. 저항 때문에 결과가 갈리지 않게 저항을 0으로 둔다 */
function fight(seed: number, s: Skill): Battle {
  const party = newTrip(1, ['guard', 'guard'].map((key) => ({ key, skills: HEROES.find((h) => h.key === key)!.skills.map((x) => x.id) }))).party;
  const b = newBattle(seed, party, ['cutter', 'cutter'], { surprise: false });
  for (const u of [...b.heroes, ...b.foes]) Object.assign(u, { hp: 90, max: 90, stress: 0, dots: [], buffs: [], stunned: false, profile: { ...u.profile, res: { stun: 0, blight: 0, bleed: 0, move: 0, debuff: 0 } } });
  const me = b.heroes[0];
  me.skills = [{ ...s, launch: [1, 2, 3, 4], ranks: [1, 2, 3, 4], acc: 500, crit: -100 }];
  b.outcome = null; b.turn = me.id; b.queue = [{ id: 'foe0', v: 0 }];
  drain(b);
  return b;
}
function use(s: Skill, set: (it: Unit) => void, seed = 7) {
  const b = fight(seed, s), it = s.side === 'enemy' ? b.foes[0] : b.heroes[0];
  set(it);
  const range = damageRange(b.heroes[0], it, b.heroes[0].skills[0]);
  assert.ok(act(b, { kind: 'skill', skill: s.id, target: it.id }));
  const e = drain(b).find((x) => x.t === 'strike');
  assert.ok(e?.t === 'strike');
  return { b, it, range, hit: e.hits.find((h) => h.id === it.id)! };
}
const wet = (u: Unit) => { u.wet = 3; }, dry = () => {};
const burning = (u: Unit) => { u.dots.push({ kind: 'burn', n: 5, turns: 3 } as Unit['dots'][number]); };

// 물은 적시고, 붙은 불을 끈다. 우리 편을 낫게 하는 물도 같다
const water = watery(of('physician', 'glare')), balm = watery(of('physician', 'mend'));
assert.ok(use(water, dry).it.wet > 0);
for (const s of [water, balm]) {
  const r = use(s, burning);
  assert.ok(r.it.wet > 0 && !r.it.dots.some((d) => d.kind === 'burn'), s.name);
}
// 불: 마른 상대에게는 빌린 중독 수치 그대로 붙고, 젖은 상대에게는 붙지 않는다
const fire = fiery(of('herbalist', 'spit'));
const lit = use(fire, dry);
assert.deepEqual(fire.fx.filter((f) => f.do === 'burn').map((f) => [f.n, f.turns]), of('herbalist', 'spit').fx.filter((f) => f.do === 'blight').map((f) => [f.n, f.turns]));
assert.ok(!fire.fx.some((f) => f.do === 'blight') && lit.hit.notes.includes('불붙음'));
const damp = use(fire, wet);
assert.ok(damp.hit.notes.includes('안 붙음') && !damp.it.dots.some((d) => d.kind === 'burn'));
// 전기: 젖은 상대에게는 그 기술이 표식에 더하는 만큼. 표식과 겹쳐도 두 번 더하지 않고, 젖음은 남는다
const spark: Skill = { ...of('scout', 'shot'), el: 'spark' };
const [base, shocked, marked, both] = [dry, wet, (u: Unit) => { u.mark = 3; }, (u: Unit) => { u.wet = u.mark = 3; }].map((f) => use(spark, f));
assert.ok(shocked.range[1] > base.range[1]);
assert.deepEqual(shocked.range, marked.range);
assert.deepEqual(both.range, marked.range);
assert.ok(shocked.it.wet > 0);
assert.deepEqual(use({ ...of('scout', 'shot') }, wet).range, base.range, '전기가 아니면 젖어도 같다');
// 냉기: 젖은 상대만 기절한다
const cold = of('frost', 'shard');
assert.equal(cold.el, 'cold');
assert.ok(!use(cold, dry).hit.notes.includes('기절'));
assert.ok(use(cold, wet).hit.notes.includes('기절'));
// 저항이 높으면 버틴다: 정해진 결과가 아니라 있던 저항을 굴린다
assert.ok(use(cold, (u) => { wet(u); u.profile = { ...u.profile, res: { ...u.profile.res, stun: 300 } }; }).hit.notes.includes('기절 버팀'));
// 우리 편이 젖어도 같은 규칙이다
{
  const b = fight(3, cold), foe = b.foes[0], me = b.heroes[0];
  const big: Skill = { ...spark, range: [50, 100] }; // 작은 피해는 반올림에 묻힌다
  assert.ok(damageRange(foe, { ...me, wet: 3 }, big)[1] > damageRange(foe, me, big)[1]);
}
// 지팡이 도적의 번개는 표식을 노리지 않아도 젖은 상대에게 25% 더 아프다
{
  const wand: Skill = { ...of('frost', 'shard'), el: 'spark', shock: 25, dmg: 0, range: [100, 100] };
  assert.equal(use(wand, wet).range[1], Math.round(use(wand, dry).range[1] * 1.25));
  assert.ok(elementNote({ wet: 1, corpse: 0, dots: [] }, wand)?.includes('25%'));
}
// 사이러스의 가시: 저항이 아무리 높아도 맞으면 세 차례 뒤에 잠들고, 한 차례만 잔다
{
  const thorn = withCraft(heroOf('archer', fullTier(1), '사이러스', undefined), { name: '사이러스', mat: '졸음이 오는 가시' } as Npc, fullTier(1)).skills[0];
  const { b, it, hit } = use(thorn, (u) => { u.profile = { ...u.profile, res: { ...u.profile.res, stun: 300, debuff: 300 } }; });
  assert.ok(hit.notes.includes('졸음') && !it.stunned);
  const mine: string[] = [];
  for (let k = 0; k < 40 && mine.length < 5 && !b.outcome; k++) {
    for (const u of [...b.heroes, ...b.foes]) u.hp = u.max;
    act(b, { kind: 'pass' });
    for (const e of drain(b)) if ('id' in e && e.id === it.id) { if (e.t === 'turn') mine.push('차례'); else if (e.t === 'say' && e.text.includes('잠들어')) mine.push('잠'); }
  }
  assert.deepEqual(mine.slice(0, 5), ['차례', '차례', '차례', '잠', '차례']);
  assert.ok(!it.asleep && !it.drowsy);
}
// 폭약은 젖은 상대에게 터지지 않는다
const melanie = withCraft(heroOf('scout', fullTier(0), '멜라니', undefined), { name: '멜라니', mat: '폭약' } as Npc, fullTier(0)).skills[0];
assert.equal(melanie.el, 'blast');
assert.ok(use(melanie, dry).range[1] > 0);
const dud = use(melanie, wet);
assert.deepEqual([dud.range, dud.hit.notes, dud.it.hp], [[0, 0], ['안 터짐'], 90]);
// 재질을 모르는 동안에는 제 기술이 없고, 심판관의 설명이 붙어도 재질은 같다
assert.notEqual(withCraft(heroOf('scout', fullTier(0), '멜라니', undefined), { name: '멜라니', mat: null } as unknown as Npc, fullTier(0)).skills[0].el, 'blast');
assert.equal(withCraft(heroOf('hunter', fullTier(2), '칼렙', undefined), { name: '칼렙', mat: '불 (2단계)' } as Npc, fullTier(2)).skills[0].el, 'fire');
// 같은 시드는 같은 결과
assert.deepEqual(use(cold, wet, 41).hit, use(cold, wet, 41).hit);
// 고르는 화면에 미리 적는 말
const at = (over: object) => ({ wet: 0, corpse: 0, dots: [], ...over });
assert.equal(elementNote(at({ wet: 2 }), fire), '젖어 있어 불이 붙지 않는다');
assert.equal(elementNote(at({}), fire), null);
assert.ok(elementNote(at({ wet: 1 }), melanie) && elementNote(at({ dots: [{ kind: 'burn' }] }), water));
assert.equal(elementNote(at({ wet: 1 }), of('guard', 'thrust')), null);
assert.equal(trialOf(HEROES.find((h) => h.key === 'scout')!).skills.find((s) => s.id === 'shot')!.el, 'spark');
console.log('속성: 물·불·전기·냉기·폭약과 주민 재질 기술 확인');
