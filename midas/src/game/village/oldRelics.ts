// 옛 저장의 장신구를 지금 규칙으로 옮긴다. 불러올 때 한 번만 부른다 (save.ts, docs/gear-village-plan.md 4단계).
import { fightKey } from '../combat/rowDuel';
import { lot01 } from '../core/lot';
import { G } from '../core/state';
import { P } from '../player/player';
import { PLATE } from '../rules/relicArms';
import { RELIC_WEAPON_RANK } from '../rules/experience';
import { fitsJob, GAME_RELICS, gameRelic, RELIC_SHEET } from '../rules/gameRelics';

/**
 * 게임에서 뺀 장신구를 같은 등급의, 누구나 쓰는 다른 장신구로 바꾼다. 세상에 아직 없는 것부터 고른다.
 * 같은 번호는 어디에 적혀 있든 같은 것으로 바뀌므로 가방·낀 것·내구도·내력이 어긋나지 않는다.
 */
export function swapRetired() {
  const folk = [P, ...G.npcs], items = [...G.familyRelics, ...(G.storeRelics ?? [])];
  const held = new Set([...folk.flatMap((c) => c.relicBag ?? []), ...items.flatMap((r) => r.relicId ?? [])]);
  const swap = new Map<string, string>(), taken = new Set(held);
  RELIC_SHEET.forEach((old, i) => {
    if (gameRelic(old.id) || !held.has(old.id)) return;
    const all = GAME_RELICS.filter((r) => r.grade === old.grade && r.gear?.who === '');
    const free = all.filter((r) => !taken.has(r.id)), pool = free.length ? free : all;
    const id = pool[Math.floor(lot01(i, 0, 1759) * pool.length)].id;
    swap.set(old.id, id);
    taken.add(id);
  });
  const now = (id: string) => swap.get(id) ?? id;
  const list = (ids: string[]) => [...new Set(ids.map(now))];
  for (const c of folk) {
    if (c.relicBag) c.relicBag = list(c.relicBag);
    if (c.wornRelics) c.wornRelics = c.wornRelics.map(now);
    if (c.relicDur) c.relicDur = Object.fromEntries(Object.entries(c.relicDur).map(([id, n]) => [now(id), n]));
  }
  // 도감에서 본 것 가운데 바꿀 짝이 없는 것은 지운다
  if (P.seenRelics) P.seenRelics = list(P.seenRelics).filter((id) => gameRelic(id) || !RELIC_SHEET.some((r) => r.id === id));
  for (const r of items) if (r.relicId) r.relicId = now(r.relicId);
  if (swap.size) G.relicOrigins = Object.fromEntries(Object.entries(G.relicOrigins).map(([id, why]) => [now(id), why]));
}

/**
 * 온몸 유물이 모양(검·활·낫·방패)과 장신구를 함께 갖던 저장: 모양이 무기나 갑옷 하나가 된다. 싸우던 세기(4등급)와 내구도, 버릇은 그대로다.
 * 함께 있던 장신구는 지닌 사람의 가방에 따로 남는다. 말리지 않은 식구와 고마운 식구를 가리던 규칙은 없앴으므로 원한만 옮긴다
 */
const OLD_FORM = { sword: 'longsword', bow: 'bow', scythe: 'spear', shield: PLATE } as const;
export function formsToGear() {
  for (const r of G.familyRelics) {
    if (r.form && ['home', 'held', 'shelf', 'vault'].includes(r.state.kind)) {
      const of = OLD_FORM[r.form];
      r.gear = {
        key: `arm:body:${r.origin.id}`, of, grade: r.grade, rank: RELIC_WEAPON_RANK, ...(r.dur !== undefined && { dur: r.dur }),
        ...(of !== PLATE && { soul: { habit: r.habit, ...(r.relation?.kind === 'grudge' && { hates: r.relation.targets }), refuses: r.grudges } }),
      };
      if (r.relicId && r.why) G.relicOrigins[r.relicId] = r.why;
      delete r.relicId;
    }
    delete r.form;
    delete r.dur;
  }
}

/** 직업이 맞지 않는 장신구를 낀 주민은 벗어 가방에 둔다. 비운 칸에는 가방 속 쓸 수 있는 것을 낀다. 주인공은 무기를 바꾸면 되므로 그대로 둔다 */
export function restMisfits() {
  for (const n of G.npcs) {
    const [worn] = n.wornRelics ?? [];
    if (!worn || fitsJob(worn, [fightKey(n)])) continue;
    n.wornRelics = [n.relicBag?.find((id) => gameRelic(id)?.gear && fitsJob(id, [fightKey(n)])) ?? ''];
  }
}
