// 뒤틀린 자의 세기와, 바로 앞에서 집에 숨은 사람을 쫓아 문을 부수는 추격 (units/foes.ts, map/doors.ts)
import assert from 'node:assert/strict';
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { Foe, Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { DOOR_MAX_HP, apart, damageDoor, doorHpAt, foePass, isDoorBroken } from '../src/game/map/doors';
import { I, bidA, houses, indoor, warpIn } from '../src/game/map/map';
import { bfs, cheb } from '../src/game/map/path';
import { act, damageRange, mkUnit, newBattle } from '../src/game/battle-dd/engine';
import { HEROES, type Profile, type Skill } from '../src/game/battle-dd/roster';
import { foeOf, mateProfile } from '../src/game/combat/rowDuel';
import { P } from '../src/game/player/player';
import { loadGame, saveGame } from '../src/game/save';
import { updateFoe } from '../src/game/units/foes';
import { stepNpc } from '../src/game/units/npcAI';
import { TWISTED_BODY } from '../src/game/units/twistedBody';
import { family } from '../src/game/units/people';
import { stepWorld } from '../src/game/world';

const memory = new Map<string, string>();
Object.assign(globalThis, { localStorage: {
  getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => memory.set(k, v), removeItem: (k: string) => memory.delete(k),
} });
seedEvents(412);
initVillage();
P.story = 'free';
P.gone = true;
G.mins = 3 * 1440 + 12 * 60;
const everyone = [...G.npcs];
const h = houses.find((b) => b.name === '창고지기의 집')!;
const door = { x: h.door[0], y: h.door[1] }, front = { x: door.x, y: door.y + 3 };
const resident = structuredClone({ ...family(h)[0], home: undefined }) as unknown as Npc;
const inHouse = (t: { x: number; y: number }) => indoor(t.x, t.y) && bidA[I(t.x, t.y)] === h.id;

function setup(aggr = true, over: Partial<Foe> = {}): { f: Foe; n: Npc } {
  seedEvents(7);
  G.doorHp = {};
  const n = structuredClone(resident);
  n.home = h;
  delete n.enteredAt;
  G.npcs = [n];
  const f = { kind: 'tw', name: '뒤틀린 자', mat: '화강암', ...front, ...TWISTED_BODY, hit: 0, color: [1, 1, 1], sleep: 0, aggr, sight: 6, desc: '', ...over } as Foe;
  G.foes = [f];
  return { f, n };
}
/** 문 안으로 막 들어선 사람 */
const hide = (n: Npc) => {
  [n.x, n.y] = warpIn.get(I(door.x, door.y))!;
  n.enteredAt = G.mins;
};
const run = (f: Foe, turns: number, each: (i: number) => boolean | void) => {
  for (let i = 0; i < turns; i++) { updateFoe(f, i); G.mins += 2; if (each(i)) return i; }
  return -1;
};

{ // 집 안팎의 거리는 문에서 잰다
  const { f, n } = setup();
  hide(n);
  assert.ok(cheb(f, n) > 50);
  assert.equal(apart(f, n), cheb(f, door) + 2);
}
{ // 바로 앞에서 숨으면 문을 부수고 들어와 곁까지 온다
  const { f, n } = setup();
  hide(n);
  assert.ok(!foePass(n.x, n.y));
  assert.ok(run(f, 20, () => isDoorBroken(door.x, door.y)) >= 0, '문을 부순다');
  assert.ok(!inHouse(f));
  const deep = h.floors.filter(([x, y]) => bfs(n.x, n.y, x, y)?.length === 6)[0];
  [n.x, n.y] = deep;
  assert.ok(run(f, 30, () => inHouse(f) && cheb(f, n) <= 1) >= 0, '안으로 따라 들어온다');
  // 쫓을 사람이 없어지면 도로 나온다
  G.npcs = [];
  assert.ok(run(f, 60, () => !indoor(f.x, f.y)) >= 0, '빈집에 갇히지 않는다');
}
for (const [name, aggr, enter] of [['숨는 것을 못 봤다', true, -30], ['얌전하다', false, 0]] as const) {
  const { f, n } = setup(aggr);
  hide(n);
  n.enteredAt = G.mins + enter;
  run(f, 25, () => { f.x = front.x; f.y = front.y; });
  assert.equal(doorHpAt(door.x, door.y), DOOR_MAX_HP, `${name}: 문을 건드리지 않는다`);
}
{ // 쫓던 사람이면 들어선 지 조금 지났어도 문까지 간다. 시드가 같으면 결과도 같다
  const play = () => {
    G.mins = 3 * 1440 + 12 * 60;
    const { f, n } = setup();
    Object.assign(n, { x: door.x, y: door.y + 1 });
    updateFoe(f, 0);
    hide(n);
    n.enteredAt = G.mins - 6;
    const at = run(f, 20, () => isDoorBroken(door.x, door.y));
    return [at, f.x, f.y];
  };
  const a = play();
  assert.ok(a[0] >= 0);
  assert.deepEqual(play(), a);
}
{ // 제 집 안에서 뒤틀린 사나운 자: 문이 멀쩡해도 같은 방 사람에게 다가가 친다
  const [ex, ey] = warpIn.get(I(door.x, door.y))!;
  const spots = h.floors.filter(([x, y]) => bfs(ex, ey, x, y)?.length === 5);
  for (const aggr of [true, false]) {
    const { f, n } = setup(aggr, { hit: 1 });
    [f.x, f.y] = spots[0];
    [n.x, n.y] = [ex, ey - 1];
    const body = JSON.stringify(n.body);
    const hurtAt = run(f, 20, () => JSON.stringify(n.body) !== body);
    assert.equal(hurtAt >= 0, aggr, `${aggr}: 사나운 자만 식구를 친다`);
    assert.equal(doorHpAt(door.x, door.y), DOOR_MAX_HP);
    assert.ok(inHouse(f));
  }
  // 쫓던 사람이 밖으로 달아나면 문을 부수고 나온다. 아무도 쫓지 않으면 안에 머문다
  const { f, n } = setup();
  [f.x, f.y] = spots[0];
  [n.x, n.y] = [ex, ey - 1];
  updateFoe(f, 0);
  assert.equal(f.targetKey, `N:${n.id}`);
  [n.x, n.y] = [door.x + 20, door.y + 5];
  assert.ok(run(f, 30, () => !indoor(f.x, f.y)) >= 0, '문을 부수고 나온다');
  assert.ok(isDoorBroken(door.x, door.y));
  const calm = setup().f;
  [calm.x, calm.y] = spots[0];
  G.npcs = [];
  run(calm, 30, () => {});
  assert.equal(doorHpAt(door.x, door.y), DOOR_MAX_HP);
  assert.ok(inHouse(calm));
}
{ // 안에 있던 사람은 들어온 것을 피해 문밖으로 나갈 수 있다
  const { f, n } = setup();
  damageDoor(door.x, door.y, DOOR_MAX_HP);
  const [ex, ey] = warpIn.get(I(door.x, door.y))!;
  const far = h.floors.filter(([x, y]) => bfs(ex, ey, x, y)).sort((a, b) => cheb({ x: ex, y: ey }, { x: b[0], y: b[1] }) - cheb({ x: ex, y: ey }, { x: a[0], y: a[1] }))[0];
  [f.x, f.y] = far;
  [n.x, n.y] = [ex, ey];
  n.job = '빵집 주인';
  stepNpc(n, 12);
  assert.ok(!inHouse(n) || (n.x === door.x && n.y === door.y), '문으로 달아난다');
}
{ // 부서진 문은 저장에 남고, 아침 7시에 고친다. 안에 뒤틀린 자가 있으면 고치지 않는다
  const { f } = setup();
  damageDoor(door.x, door.y, DOOR_MAX_HP);
  [f.x, f.y] = h.floors[0];
  saveGame();
  loadGame();
  assert.ok(isDoorBroken(door.x, door.y));
  const morning = () => { G.mins = 5 * 1440 + 7 * 60 - 2; stepWorld(); };
  G.npcs = [];
  morning();
  assert.ok(isDoorBroken(door.x, door.y));
  G.foes = [];
  morning();
  assert.equal(doorHpAt(door.x, door.y), DOOR_MAX_HP);
}
{ // 세기: 단단한 것·무른 것·쏘는 것이 모두 같은 몸이고 그림만 다르다 (2026-12-31 사용자 결정)
  const [hard, soft, ranged] = ['화강암', '기름', '냉기'].map((mat) => foeOf({ ...setup().f, mat }));
  for (const p of [hard, soft, ranged]) assert.deepEqual([p.key, p.hp, p.size, p.skills.map((s) => s.name)], ['unclean_giant_B', 98, 2, ['굳은 팔로 내려찍기', '찢어지는 비명', '갑옷 가루 뿌리기', '굳은 팔로 휩쓸기']]);
  assert.equal(new Set([hard.art, soft.art, ranged.art]).size, 3);
}
{ // 재질 갑옷: 보통 무기는 다섯에 하나만 들어가고 피도 독도 못 낸다. 재질 능력과 유물은 그대로 들어간다 (2027-01-02 사용자 결정으로 되살림)
  const guard = HEROES.find((h) => h.key === 'guard')!, tailor = HEROES.find((h) => h.key === 'tailor')!;
  const skill = (p: Profile, id: string): Skill => ({ ...p.skills.find((s) => s.id === id)!, launch: [1, 2, 3, 4], ranks: [1, 2, 3, 4], acc: 999, crit: 0, noCrit: true, range: [20, 20], dmg: 0 });
  const armor = foeOf(setup().f), plain: Profile = { ...armor, prot: 0, foe: { ...armor.foe!, shell: undefined } };
  const still = (p: Profile): Profile => ({ ...p, spd: -50, dodge: 0, hp: 900, res: { ...p.res, bleed: -200, blight: -200 } });
  const hurtBy = (user: Profile, s: Skill, foe: Profile, bare = false) => {
    const b = newBattle(3, [mkUnit(user, 'hero', 0, [s])], [still(foe)], { surprise: false }), t = b.foes[0];
    if (bare) t.bare = true;
    const range = damageRange(b.heroes[0], t, s);
    act(b, { kind: 'skill', skill: s.id, target: t.id });
    return { range, kinds: t.dots.map((d) => d.kind) };
  };
  const gash = skill(guard, 'gash'), dye = skill(tailor, 'dye'), awl = skill(tailor, 'awl');
  assert.deepEqual(hurtBy(guard, gash, plain), { range: [20, 20], kinds: ['bleed'] });
  assert.deepEqual(hurtBy(guard, gash, armor), { range: [4, 4], kinds: [] }, '칼은 거의 안 박히고 피도 안 난다');
  assert.deepEqual(hurtBy(tailor, dye, armor), { range: [4, 4], kinds: [] }, '무기에 바른 독도 안 듣는다');
  assert.deepEqual(hurtBy(tailor, awl, armor).range, [4, 4], '보통 송곳은 갑옷을 뚫지 못한다');
  assert.deepEqual(hurtBy(guard, { ...gash, power: true }, armor), { range: [20, 20], kinds: ['bleed'] }, '유물과 재질 능력은 그대로');
  assert.deepEqual(hurtBy({ ...tailor, power: true }, dye, armor), { range: [20, 20], kinds: ['blight'] });
  assert.deepEqual(hurtBy(guard, gash, armor, true), { range: [20, 20], kinds: ['bleed'] }, '방어가 벗겨지면 보통 무기도 듣는다');
  // 누가 뚫나: 고정 주민은 기본 유물 무기라 모든 기술이, 서민은 아무것도 (2027-01-02 사용자 결정)
  const by = (name: string) => mateProfile(everyone.find((n) => n.name === name)!);
  assert.ok(by('올리버').power && by('벨라').power && by('라그나').power && by('칼렙').power);
  assert.ok(everyone.filter((n) => n.common).every((n) => !mateProfile(n).power));
  assert.deepEqual(by('칼렙').skills.filter((s) => s.power).map((s) => s.name), ['불붙은 손으로 움켜쥐기']);
}
console.log('문 부수는 추격: 거리·목격·부수기·들어가기·나오기·도망·저장·아침 수리·세기 확인');
