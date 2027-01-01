// 옛 저장의 장신구를 지금 규칙으로 옮긴다. 불러올 때 한 번만 부른다 (save.ts, docs/gear-village-plan.md 4단계).
import { fightKey } from '../combat/rowDuel';
import { lot01 } from '../core/lot';
import { G } from '../core/state';
import { P } from '../player/player';
import type { RelicArm, RelicWhy } from '../core/types';
import { PLATE } from '../rules/relicArms';
import { RELIC_WEAPON_RANK } from '../rules/experience';
import { fitsJob, GAME_RELICS, gameRelic, receiveGameRelic, RELIC_SHEET, SCYTHE, WORN_SLOTS } from '../rules/gameRelics';

/**
 * 게임에서 뺀 장신구를 같은 등급의, 누구나 쓰는 다른 장신구로 바꾼다. 세상에 아직 없는 것부터 고른다.
 * 같은 번호는 어디에 적혀 있든 같은 것으로 바뀌므로 가방·낀 것·내력이 어긋나지 않는다.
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
  }
  // 도감에서 본 것 가운데 바꿀 짝이 없는 것은 지운다
  if (P.seenRelics) P.seenRelics = list(P.seenRelics).filter((id) => gameRelic(id) || !RELIC_SHEET.some((r) => r.id === id));
  for (const r of items) if (r.relicId) r.relicId = now(r.relicId);
  if (swap.size) G.relicOrigins = Object.fromEntries(Object.entries(G.relicOrigins).map(([id, why]) => [now(id), why]));
}

/**
 * 온몸 유물이 모양(검·활·낫·방패)과 장신구를 함께 갖던 저장: 모양이 무기 하나가 된다. 싸우던 세기(4등급)와 내구도, 버릇은 그대로다.
 * 방패는 platesToTrinkets가 장신구로 옮긴다. 함께 있던 장신구는 지닌 사람의 가방에 따로 남는다. 말리지 않은 식구와 고마운 식구를 가리던 규칙은 없앴으므로 원한만 옮긴다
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
    const jobs = [fightKey(n)], was = n.wornRelics;
    if (!was?.some((id) => id && !fitsJob(id, jobs))) continue;
    const worn = was.map((id) => (fitsJob(id, jobs) ? id : ''));
    n.wornRelics = worn;
    worn.forEach((id, i) => { if (!id) worn[i] = n.relicBag?.find((x) => gameRelic(x)?.gear && fitsJob(x, jobs) && !worn.includes(x)) ?? ''; });
  }
}

/**
 * 유물 갑옷이 있던 저장 (2027-01-01 사용자 결정으로 없앰): 같은 등급의, 누구나 쓰는 장신구 하나가 된다. 세상에 아직 없는 것부터 고른다.
 * 누구였는지와 누구 것인지는 그대로다. 주민은 빈 칸에 바로 끼우고 주인공은 가방에 받는다. 갑옷에 끼웠던 장신구는 본래 가방에 있던 것이라 빈 칸으로 옮긴다
 */
export function platesToTrinkets() {
  const folk = [P, ...G.npcs], store = G.storeRelics ?? [];
  const taken = new Set([...folk.flatMap((c) => c.relicBag ?? []), ...[...G.familyRelics, ...store].flatMap((r) => r.relicId ?? [])]);
  let salt = 0;
  const turn = (a: RelicArm, why?: RelicWhy) => {
    const all = GAME_RELICS.filter((r) => r.grade === a.grade && r.gear?.who === '');
    const free = all.filter((r) => !taken.has(r.id)), pool = free.length ? free : all;
    const { id } = pool[Math.floor(lot01(salt++, 0, 1789) * pool.length)];
    taken.add(id);
    if (why) G.relicOrigins[id] = why;
    return id;
  };
  const wear = (c: (typeof folk)[number], id: string | undefined) => {
    const worn = c.wornRelics ?? [], slot = Array.from({ length: WORN_SLOTS }, (_, i) => i).find((i) => !worn[i]);
    if (!id || slot === undefined || worn.includes(id) || !c.relicBag?.includes(id)) return;
    worn[slot] = id;
    c.wornRelics = worn;
  };
  /** 지닌 사람에게 준다. 주인공이 선물한 것이었으면 그 표시도 옮긴다 */
  const give = (c: (typeof folk)[number], a: RelicArm, id: string) => {
    wear(c, a.trinket);
    receiveGameRelic(c, id);
    if (c === P) return;
    wear(c, id);
    if ('giftRelics' in c && c.giftRelics) c.giftRelics = c.giftRelics.map((key) => (key === a.key ? id : key));
  };
  for (const r of G.familyRelics) {
    if (r.order === PLATE) r.order = 'trinket';
    if (r.gear?.of !== PLATE) continue;
    const a = r.gear, { state } = r;
    delete r.gear;
    r.relicId = turn(a);
    const holder = state.kind === 'held' && (state.holderId === -1 ? P : G.npcs.find((n) => n.id === state.holderId));
    if (holder) give(holder, a, r.relicId);
  }
  for (const r of store) {
    if (r.gear?.of !== PLATE) continue;
    r.relicId = turn(r.gear, r.gear.why ?? r.why);
    delete r.gear;
  }
  for (const c of folk) {
    for (const a of c.relicArms?.filter((x) => x.of === PLATE) ?? []) give(c, a, turn(a, a.why));
    if (c.relicArms) c.relicArms = c.relicArms.filter((a) => a.of !== PLATE);
  }
  delete (P.relicWorn as { body?: string } | undefined)?.body;
}

/** 보통 장비와 장신구도 닳던 저장 (2027-01-01 사용자 결정으로 유물 무기에만 남김): 남은 내구도를 지운다. 힘이 다해 잠들었던 것도 모두 깬다 */
export function forgetWear() {
  delete (P as { gearDur?: unknown }).gearDur;
  const scythe = P.relicDur?.[SCYTHE];
  P.relicDur = scythe === undefined ? undefined : { [SCYTHE]: scythe };
  for (const n of G.npcs) delete (n as { relicDur?: unknown }).relicDur;
}
