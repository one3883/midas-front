// 라그나와 올리버는 이터널 던전 최종보스도 혼자 잡는다 (combat/rowDuel.ts withAce)
import assert from 'node:assert/strict';
import { act, actor, autoAct, canFlee, mkUnit, newBattle } from '../src/game/battle-dd/engine';
import { fullTier } from '../src/game/battle-dd/growth';
import { foeOf, heroOf, isAce, mateProfile, pickSkills } from '../src/game/combat/rowDuel';
import { seedEvents } from '../src/game/core/random';
import { G } from '../src/game/core/state';
import type { Npc } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { ETERNAL_POSTS } from '../src/game/map/eternalPosts';
import { hairTone } from '../src/game/render/manaPeople';
import { materialPower } from '../src/game/rules/materials';
import { OLIVER_HAIR, isOliver } from '../src/game/units/people';
import { makePostFoe } from '../src/game/village/southwestPosts';

seedEvents(1); initVillage();
const by = (name: string) => G.npcs.find((n) => n.name === name)!;
const aces = [by('라그나'), by('올리버')];
const runs = 200;
/** 혼자 들어가 문턱에 서면 물러난다. 이긴 비율 */
const alone = (n: Npc, boss: string) => {
  const post = ETERNAL_POSTS.find((p) => p.boss === boss)!, p = mateProfile(n);
  let won = 0;
  for (let i = 0; i < runs; i++) {
    const u = mkUnit(p, 'hero', 0, pickSkills(p, 1));
    const b = newBattle(5000 + i, [u], post.foes.map((_, s) => foeOf(makePostFoe(post, s))), { light: 100 });
    for (let k = 0; !b.outcome && k < 1500; k++) {
      if (!b.ask) { if (!actor(b)) break; if (u.door && canFlee(b)) { act(b, { kind: 'retreat' }); continue; } }
      autoAct(b);
    }
    if (b.outcome === 'win') won++;
  }
  return won / runs;
};
const table = aces.map((n) => ETERNAL_POSTS.map((p) => [p.boss, alone(n, p.boss)] as const));
for (const row of table) for (const [boss, rate] of row) assert.ok(rate > 0.5, `${boss} ${rate}`);

// 두 사람뿐이다. 철의 기사와 토벌대, 자리를 이어받은 경비대장은 전과 같다
assert.deepEqual(G.npcs.filter(isAce).map((n) => n.name).sort(), ['라그나', '올리버']);
assert.equal(mateProfile(G.npcs.find((n) => n.job === '교사')!).turns, undefined);
assert.equal(isAce({ ...by('올리버'), name: '도라' }), false);
// 한 라운드에 두 번 움직인다. 맞서는 쪽에 서도 같은 사람이다
for (const n of aces) {
  const p = mateProfile(n), b = newBattle(1, [mkUnit(p, 'hero', 0, pickSkills(p, 1))], [heroOf('guard', fullTier(0), '맞수', undefined)].map((x) => ({ ...x, foe: { brain: { pick: [], aim: [] }, job: true } })), { light: 100 });
  assert.equal(b.queue.filter((q) => q.id === 'hero0').length + Number(b.turn === 'hero0'), 2);
  const rival = foeOf(n);
  assert.deepEqual([rival.hp, rival.dmg, rival.turns], [p.hp, p.dmg, p.turns]);
}
// 2026-12-29 사용자 설정: 라그나는 대검, 올리버는 금발. 이어받은 대장에게는 옮지 않는다
assert.ok(mateProfile(aces[0]).skills.some((s) => s.name === '대검 내려찍기') && foeOf(aces[0]).skills.some((s) => s.name.startsWith('대검')));
assert.ok(!mateProfile(aces[1]).skills.some((s) => s.name.startsWith('대검')));
assert.deepEqual([aces[1].hair, hairTone(aces[1].hair, 0)], [OLIVER_HAIR, 34]);
assert.ok(mateProfile(aces[1]).guardSay);
// 우리 편이든 맞서는 쪽이든 제 전투 그림으로 선다. 자리를 이어받은 대장은 기사 그림이다
for (const side of [mateProfile, (n: Npc) => foeOf(n)]) {
  assert.deepEqual(aces.map((n) => side(n).art), ['ragna', 'oliver']);
  const name = aces[1].name;
  aces[1].name = '도라';
  assert.equal(side(aces[1]).art, 'knight-m-01');
  aces[1].name = name;
}
assert.equal(isOliver({ ...aces[1], name: '도라' }), false);
assert.equal(materialPower('근육'), '몸이 질긴 근육이 된다');
assert.match(materialPower(aces[0].mat), /찰나/);
console.log('라그나와 올리버 통과', table.map((row, i) => `${aces[i].name} ${row.map(([b, r]) => `${b} ${Math.round(r * 100)}%`).join(' ')}`).join(' / '));
