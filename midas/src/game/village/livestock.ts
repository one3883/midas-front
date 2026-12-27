// 가구별 마굿간·닭장 배치, 실제 가축(소·양·닭) 생성·배회·번식,
// 시장 매매 및 주인공의 우유 짜기·양털 깎기·달걀 줍기·돌보기.

import { J } from '../core/korean';
import { awareOf } from './awareness';
import { emitWitnessedRumor } from './rumor';
import { chance, R } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { BarnSite, Building, FarmAnimal, LivestockKind } from '../core/types';
import { B, BARN_LOTS, BARN_ROOM, BARN_ROOM_R, I, OUTDOOR_H, VILLAGE_BARN_ROOMS, VILLAGE_BARN_SPOTS, W, bidA, crematorium, dynamicGround, dynamicWarps, houses, indoor, pass, tile, underArt, warpIn, warpOut } from '../map/map';
import type { BarnRoom } from '../map/map';
import { cheb } from '../map/path';
import { DOOR, FLOOR, SOIL, WALL, WILD } from '../map/tiles';
import { fieldOwner } from '../map/traces';
import { P, pMonster } from '../player/player';
import { spendStamina } from '../player/stamina';
import { WORK_COST } from '../rules/stamina';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { canSee } from '../units/awareness';
import { family, who } from '../units/people';
import { addBond } from '../units/relations';
import { addStock, ensureHouseFields } from './farmEconomy';
import { noteMinorCrime } from './federation';
import { LIVESTOCK_LABELS } from './households';
import { receive } from '../player/pickup';
import { BAG_FULL_MSG, hasRoom } from '../player/inventory';

/** 시장에서 가축을 사고팔 때의 기준 값 (닢) */
export const LIVESTOCK_PRICES: Record<LivestockKind, number> = {
  chicken: 22,
  sheep: 55,
  cow: 110,
};

/** 가구 마굿간/닭장 한 종류당 최대 수용 마릿수 */
export const LIVESTOCK_CAP: Record<LivestockKind, number> = {
  chicken: 6,
  sheep: 4,
  cow: 4,
};

/** 목수에게 주인공 왼쪽 외양간을 맡기는 값 (닢)과 공사 기간 (10일). 공사 표는 village/homeWorks.ts HOME_WORKS */
export const PLAYER_BARN_COST = 50;
export const PLAYER_BARN_MINS = 10 * 1440;

/** 집 homeIdx의 side 쪽 축사. 주민 집 축사와 옛 저장의 주인공 축사는 쪽이 없어 왼쪽으로 본다 */
export const homeBarn = (homeIdx: number, side: 'L' | 'R' = 'L'): BarnSite | undefined =>
  G.barns.find((b) => b.homeIdx === homeIdx && (b.side ?? 'L') === side);

/** 가축 a가 사는 축사: 제 쪽(barnSide) 축사. 그 쪽이 없으면 집의 아무 축사 */
export function barnOfAnimal(a: FarmAnimal): BarnSite | undefined {
  return homeBarn(a.homeIdx, a.barnSide ?? 'L') ?? G.barns.find((b) => b.homeIdx === a.homeIdx);
}

/** 집 h의 보유 가축 수를 실제 G.animals 개체 수에 맞춘다 */
export function syncHouseLivestock(h: Building) {
  const counts: Partial<Record<LivestockKind, number>> = {};
  for (const a of G.animals) {
    if (a.homeIdx !== h.id) continue;
    counts[a.kind] = (counts[a.kind] ?? 0) + 1;
  }
  h.livestock = counts;
  const barn = homeBarn(h.id);
  if (barn) barn.big = (counts.cow ?? 0) > 0 || (counts.sheep ?? 0) > 0;
}

function spotFitsBarn(bx: number, by: number, w: number, h: number): boolean {
  // 지도의 축사 터는 주인공 축사 자리다. 다른 집 축사는 그 둘레에 세우지 않는다
  if (BARN_LOTS.some((l) => bx < l.x + l.w + 1 && bx + w + 1 > l.x && by < l.y + l.h + 1 && by + h + 1 > l.y)) return false;
  // 주인공 집(houses[5]) 둘레 20칸 안에도 세우지 않는다. 주인공 집 곁에 남의 외양간이 서면 제 것처럼 보인다
  const [hx, hy] = houses[5].door;
  if (bx - 20 < hx && bx + w + 20 > hx && by - 20 < hy && by + h + 20 > hy) return false;
  if (bx < 2 || by < 2 || bx + w >= W - 2 || by + h >= OUTDOOR_H - 3) return false;
  if (Math.max(Math.abs(bx + w / 2 - crematorium[0]), Math.abs(by + h / 2 - crematorium[1])) <= 4) return false;
  for (const other of G.barns) {
    if (bx < other.x + other.w + 1 && bx + w + 1 > other.x && by < other.y + other.h + 1 && by + h + 1 > other.y) return false;
  }
  for (const c of G.constructions) {
    if (bx < c.x + c.w + 1 && bx + w + 1 > c.x && by < c.y + c.h + 1 && by + h + 1 > c.y) return false;
  }
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const x = bx + dx;
      const y = by + dy;
      const i = I(x, y);
      if (!pass(x, y) || indoor(x, y)) return false;
      const t = tile[i];
      if ((t !== SOIL && t !== WILD) || underArt.has(i)) return false;
      if (fieldOwner[i] >= 0) return false;
      if (B.some((b) => Math.max(Math.abs(b.door[0] - x), Math.abs(b.door[1] - y)) <= 1)) return false;
    }
  }
  // 축사 문 앞 칸은 걸어서 드나들 수 있어야 한다
  const [fx, fy] = [bx + barnDoorX(w), by + h];
  return pass(fx, fy) && !indoor(fx, fy);
}

/** 축사 크기 후보 (벽 포함). 안쪽 바닥은 가로·세로 2칸씩 작다 */
const BARN_SIZES: readonly [number, number][] = [
  [7, 5],
  [5, 6],
];

/** 축사 문 칸: 아래 벽 가운데. 좁은 닭장은 그림의 문이 왼쪽에서 둘째 칸이다 (render/manaTown.ts BARN_ART) */
const barnDoorX = (w: number) => (w === 5 ? 1 : w >> 1);
export const barnDoor = (s: BarnSite): [number, number] => [s.x + barnDoorX(s.w), s.y + s.h - 1];

/** 축사 부지를 벽·문·바닥이 있는 실제 건물로 세운다 (새로 지을 때 & 저장 불러오기 때) */
export function applyBarnBuilding(site: BarnSite): Building {
  if (site.bid !== undefined && B[site.bid]?.barnFor === site.homeIdx) return B[site.bid];
  const ownRoom = site.side === 'R' ? BARN_ROOM_R : BARN_ROOM;
  if (site.warp && ownRoom) return applyWarpBarn(site, ownRoom);
  const room = villageBarnRoom(site);
  if (room) return applyWarpBarn(site, room);
  // 헛간 방이 모자라면 예전처럼 터 안에 바닥이 열린 벽 상자로 세운다
  const bid = B.length;
  const [doorX, doorY] = barnDoor(site);
  const floors: [number, number][] = [];
  for (let dy = 0; dy < site.h; dy++) {
    for (let dx = 0; dx < site.w; dx++) {
      const x = site.x + dx;
      const y = site.y + dy;
      const i = I(x, y);
      if (!dynamicGround.has(i)) dynamicGround.set(i, tile[i]);
      bidA[i] = bid;
      const edge = dx === 0 || dy === 0 || dx === site.w - 1 || dy === site.h - 1;
      if (x === doorX && y === doorY) tile[i] = DOOR;
      else if (edge) tile[i] = WALL;
      else {
        tile[i] = FLOOR;
        floors.push([x, y]);
      }
    }
  }
  const owner = B[site.homeIdx];
  const b: Building = { id: bid, name: (owner?.name ?? '농가') + ' 축사', door: [doorX, doorY], floors, money: 0, hunger: 0, barnFor: site.homeIdx };
  B.push(b);
  site.bid = bid;
  return b;
}

/** 마을 집 축사가 쓸 헛간 방. 저장에 적힌 방이 있으면 그 방, 없으면 다른 축사가 안 쓰는 첫 방을 골라 적는다 */
function villageBarnRoom(site: BarnSite): BarnRoom | null {
  if (site.room !== undefined && VILLAGE_BARN_ROOMS[site.room]) return VILLAGE_BARN_ROOMS[site.room];
  const k = VILLAGE_BARN_ROOMS.findIndex((_, k) => !G.barns.some((b) => b !== site && b.room === k));
  if (k < 0) return null;
  site.room = k;
  return VILLAGE_BARN_ROOMS[k];
}

/** 축사 터는 벽과 문만 두고(바깥 그림은 render.ts), 문을 Farm 헛간 워프 방과 잇는다 (주인공 축사·마을 집 축사 모두) */
function applyWarpBarn(site: BarnSite, room: BarnRoom): Building {
  const bid = B.length;
  const [doorX, doorY] = barnDoor(site);
  for (let dy = 0; dy < site.h; dy++) {
    for (let dx = 0; dx < site.w; dx++) {
      const i = I(site.x + dx, site.y + dy);
      if (!dynamicGround.has(i)) dynamicGround.set(i, tile[i]);
      bidA[i] = bid;
      tile[i] = site.x + dx === doorX && site.y + dy === doorY ? DOOR : WALL;
    }
  }
  for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) bidA[I(x, y)] = bid;
  const [ex, ey] = room.exit;
  warpIn.set(I(doorX, doorY), [ex, ey]);
  warpOut.set(I(ex, ey), [doorX, doorY]);
  dynamicWarps.add(I(doorX, doorY));
  dynamicWarps.add(I(ex, ey));
  const owner = B[site.homeIdx];
  const b: Building = {
    id: bid,
    name: (owner?.name ?? '농가') + (site.side === 'R' ? ' 오른쪽 축사' : ' 축사'),
    door: [doorX, doorY],
    floors: room.floors.map(([x, y]): [number, number] => [x, y]),
    money: 0,
    hunger: 0,
    barnFor: site.homeIdx,
    warp: { x: room.x, y: room.y, w: room.w, h: room.h, exit: [ex, ey] },
  };
  B.push(b);
  site.bid = bid;
  return b;
}

/** 옛 저장의 축사를 지금 지도의 자리로 옮긴다: 주인공 외양간은 제 쪽 터로, 옛 표식 자리에 선 마을 축사는 새 표식 자리로 (save.ts, 건물을 다시 세우기 전).
 *  가축은 축사 방 안에 있어 그대로 둔다 */
export function resiteBarns(barns: BarnSite[]) {
  const spot = VILLAGE_BARN_SPOTS[0];
  for (const b of barns) {
    const over = spot && b.x < spot.x + spot.w && b.x + b.w > spot.x && b.y < spot.y + spot.h && b.y + b.h > spot.y;
    const at = b.warp ? BARN_LOTS[b.side === 'R' ? 1 : 0] : over ? spot : undefined;
    if (at) [b.x, b.y, b.w, b.h] = [at.x, at.y, at.w, at.h];
  }
}

/** 축사 건물 (없으면 undefined) */
export const barnBuilding = (site: BarnSite): Building | undefined =>
  site.bid !== undefined && B[site.bid]?.barnFor === site.homeIdx ? B[site.bid] : undefined;

/** 집 h 옆 빈 잔디/터에 들어가 볼 수 있는 축사를 세운다 */
export function ensureBarnForHouse(h: Building): BarnSite | null {
  const existing = homeBarn(h.id);
  if (existing) {
    existing.big = (h.livestock?.cow ?? 0) > 0 || (h.livestock?.sheep ?? 0) > 0;
    return existing;
  }
  // 주인공 축사는 저절로 서지 않는다. 목수에게 값을 치르고 지어 달라고 해야 한다 (orderPlayerBarn)
  if (h === P.home) return null;
  const big = (h.livestock?.cow ?? 0) > 0 || (h.livestock?.sheep ?? 0) > 0;
  const spot = VILLAGE_BARN_SPOTS.find((s) => spotFitsBarn(s.x, s.y, s.w, s.h));
  if (spot) {
    const site: BarnSite = { homeIdx: h.id, x: spot.x, y: spot.y, w: spot.w, h: spot.h, big };
    G.barns.push(site);
    applyBarnBuilding(site);
    return site;
  }
  const [dx, dy] = h.door;
  for (const [w, bh] of BARN_SIZES) {
    let bestX = -1;
    let bestY = -1;
    let bestDist = Infinity;
    for (let r = 2; r <= 65; r++) {
      for (let oy = -r; oy <= r; oy++) {
        for (let ox = -r; ox <= r; ox++) {
          if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue;
          const bx = dx + ox;
          const by = dy + oy;
          if (!spotFitsBarn(bx, by, w, bh)) continue;
          const dist = Math.hypot(bx + w / 2 - dx, by + bh / 2 - dy);
          if (dist < bestDist) {
            bestX = bx;
            bestY = by;
            bestDist = dist;
          }
        }
      }
      if (bestX >= 0) break;
    }
    if (bestX < 0) continue;
    const site: BarnSite = { homeIdx: h.id, x: bestX, y: bestY, w, h: bh, big };
    G.barns.push(site);
    applyBarnBuilding(site);
    return site;
  }
  return null;
}

/** 축사 안 바닥 칸 하나 (seed로 고른다) */
function paddockCell(barn: BarnSite, idxSeed: number): [number, number] {
  const floors = barnBuilding(barn)?.floors ?? [];
  if (!floors.length) return [barn.x + 1, barn.y + 1];
  // 다른 가축이 서 있지 않은 칸을 먼저 고른다. 소는 두 칸 반 너비라 잇달아 들어온 가축을 멀찍이 띄운다
  for (let k = 0; k < floors.length; k++) {
    const [x, y] = floors[(idxSeed * 37 + k) % floors.length];
    if (!G.animals.some((a) => a.x === x && a.y === y)) return [x, y];
  }
  const [x, y] = floors[idxSeed % floors.length];
  return [x, y];
}

/** 옛 저장(울타리 우리)을 불러왔을 때: 축사를 새로 세우고 가축을 그 안으로 옮긴다 */
export function rebuildOldBarns() {
  const owners = [...new Set(G.animals.map((a) => a.homeIdx))];
  for (const id of owners) {
    const h = B[id];
    if (!h) continue;
    const barn = ensureBarnForHouse(h);
    if (!barn) continue;
    G.animals
      .filter((a) => a.homeIdx === id)
      .forEach((a, k) => {
        [a.x, a.y] = paddockCell(barn, k);
      });
  }
}

/** 불러오기 뒤: 제 축사 바닥 밖에 선 가축(옛 저장의 벽 상자 축사 자리 등)을 축사 안 바닥으로 옮긴다 */
export function settleBarnAnimals() {
  G.animals.forEach((a, k) => {
    const barn = barnOfAnimal(a);
    if (!barn || barn.bid === undefined) return;
    if (tile[I(a.x, a.y)] === FLOOR && bidA[I(a.x, a.y)] === barn.bid) return;
    [a.x, a.y] = paddockCell(barn, k);
  });
}

/** 집 h의 마굿간에 실제 가축 한 마리를 추가한다 */
export function addAnimalToHouse(h: Building, kind: LivestockKind, readyNow = false, side: 'L' | 'R' = 'L'): FarmAnimal | null {
  const curCount = G.animals.filter((a) => a.homeIdx === h.id && a.kind === kind).length;
  if (curCount >= LIVESTOCK_CAP[kind]) return null;
  const barn = side === 'R' ? homeBarn(h.id, 'R') : ensureBarnForHouse(h);
  if (!barn) return null;
  const inBarn = G.animals.filter((a) => a.homeIdx === h.id).length;
  const [ax, ay] = paddockCell(barn, inBarn + G.nextAnimalId);
  const d = dayOf();
  const animal: FarmAnimal = {
    id: G.nextAnimalId++,
    homeIdx: h.id,
    kind,
    x: ax,
    y: ay,
    facing: inBarn % 2 === 0 ? 1 : -1,
    bornDay: d,
    readyDay: readyNow ? d : d + 1,
    hasProduct: readyNow,
  };
  if (side === 'R') animal.barnSide = 'R';
  G.animals.push(animal);
  syncHouseLivestock(h);
  return animal;
}

/** 새 게임 시작 시 가축 보유 가구에 마굿간과 실제 소·양·닭을 배치한다 */
export function initLivestock() {
  G.barns = [];
  G.animals = [];
  G.nextAnimalId = 1;
  for (const h of houses) {
    const stock = h.livestock;
    if (!stock) continue;
    const kinds: LivestockKind[] = ['cow', 'sheep', 'chicken'];
    if (!kinds.some((k) => (stock[k] ?? 0) > 0)) continue;
    const saved = { cow: stock.cow ?? 0, sheep: stock.sheep ?? 0, chicken: stock.chicken ?? 0 };
    const barn = ensureBarnForHouse(h);
    if (!barn) continue;
    for (const k of kinds) {
      for (let i = 0; i < saved[k]; i++) {
        // 첫날부터 우유·양털·달걀 상호작용을 바로 볼 수 있도록 개체 절반은 준비된 상태로 시작
        addAnimalToHouse(h, k, i % 2 === 0);
      }
    }
  }
}

export const animalAt = (x: number, y: number): FarmAnimal | undefined =>
  G.animals.find((a) => a.x === x && a.y === y);

export const animalNearP = (): FarmAnimal | undefined =>
  G.animals
    .filter((a) => Math.max(Math.abs(a.x - P.x), Math.abs(a.y - P.y)) <= 1)
    .sort((a, b) => (b.hasProduct ? 1 : 0) - (a.hasProduct ? 1 : 0) || cheb(a, P) - cheb(b, P))[0];

/** 매 몇 턴마다 가축들이 축사 안을 천천히 거닌다 */
export function stepAnimals() {
  if (G.tick % 4 !== 0 || !G.animals.length) return;
  const dirs: [number, number][] = [
    [1, 0], [-1, 0], [0, 1], [0, -1], [0, 0], [0, 0],
  ];
  for (const a of G.animals) {
    if (!chance(0.45)) continue;
    const barn = barnOfAnimal(a);
    if (!barn) continue;
    const [dx, dy] = dirs[R(dirs.length)];
    if (!dx && !dy) continue;
    const nx = a.x + dx;
    const ny = a.y + dy;
    // 축사 안 바닥에서만 거닌다 (문 칸으로는 나가지 않는다)
    if (barn.bid === undefined || tile[I(nx, ny)] !== FLOOR || bidA[I(nx, ny)] !== barn.bid) continue;
    if ((P.x === nx && P.y === ny) || animalAt(nx, ny)) continue;
    a.x = nx;
    a.y = ny;
    if (dx !== 0) a.facing = dx > 0 ? 1 : -1;
  }
}

/** 06:30 아침: 닭 알 낳기 · 소 우유 차오름 · 양 털 자람 + 한 쌍 이상일 때 번식 */
export function stepAnimalsMorning() {
  const d = dayOf();
  for (const a of G.animals) {
    if (!a.hasProduct && d >= a.readyDay) {
      a.hasProduct = true;
    }
  }

  for (const h of houses) {
    if (!family(h).length && h !== P.home) continue; // 6장부터 주인공은 혼자 산다. 주인공 축사는 그래도 돌아간다
    ensureHouseFields(h);
    const cows = G.animals.filter((a) => a.homeIdx === h.id && a.kind === 'cow');
    const sheep = G.animals.filter((a) => a.homeIdx === h.id && a.kind === 'sheep');
    const chickens = G.animals.filter((a) => a.homeIdx === h.id && a.kind === 'chicken');

    if (h === P.home && !P.gone) {
      const readyMilk = cows.filter((a) => a.hasProduct).length;
      const readyWool = sheep.filter((a) => a.hasProduct).length;
      const readyEggs = chickens.filter((a) => a.hasProduct).length;
      const parts: string[] = [];
      if (readyEggs > 0) parts.push(`달걀 ${readyEggs}개`);
      if (readyMilk > 0) parts.push(`소 젖 ${readyMilk}번`);
      if (readyWool > 0) parts.push(`양털 ${readyWool}마리분`);
      if (parts.length && !G.monthRun) {
        log(`아침 마굿간에 ${parts.join(', ')} 수확 거리가 생겼다.`);
      }
    }

    // 번식: 같은 종류 2마리 이상이고 굶는 집이 아니며 수용 한도 미만일 때 확률적으로 새끼 탄생
    if ((h.hunger ?? 0) === 0) {
      const specs: [LivestockKind, FarmAnimal[], number, string][] = [
        ['chicken', chickens, 0.22, '병아리'],
        ['sheep', sheep, 0.14, '새끼 양'],
        ['cow', cows, 0.1, '송아지'],
      ];
      for (const [kind, list, baseP, babyName] of specs) {
        if (list.length < 2 || list.length >= LIVESTOCK_CAP[kind]) continue;
        const cared = list.some((a) => (a.fedDay ?? -9) >= d - 1);
        if (chance(cared ? Math.min(0.45, baseP * 2) : baseP)) {
          const baby = addAnimalToHouse(h, kind, false);
          if (!baby || G.monthRun) continue;
          if (h === P.home || awareOf(baby.x, baby.y, 'sight')) {
            log(`${h.householdLabel ?? h.name} 마굿간에서 귀여운 ${J(babyName, '이', '가')} 태어나 식구가 늘었다!`);
          } else {
            const t = `${h.householdLabel ?? h.name} 마굿간에서 ${J(babyName, '이', '가')} 태어났대.`;
            if (!G.rumorFeed.some((r) => r.day === d && r.houseIdx === h.id && r.t === t)) {
              emitWitnessedRumor({ x: baby.x, y: baby.y, topic: 'other', houseIdx: h.id, t });
            }
          }
        }
      }
    }
  }
}

/** 10:30 NPC 가구는 아직 남아 있는 가축 산물을 집 곳간·상품으로 거둬 마을 경제를 유지한다 */
export function collectNpcLivestockMorning() {
  const d = dayOf();
  for (const h of houses) {
    if (!family(h).length) continue;
    // 플레이어가 직접 집에서 플레이 중일 때는 주인공 집 산물을 NPC가 가로채지 않고 남겨둔다
    if (h === P.home && !P.gone && !G.monthRun) continue;
    ensureHouseFields(h);
    let eggs = 0;
    let milk = 0;
    let wool = 0;
    for (const a of G.animals) {
      if (a.homeIdx !== h.id || !a.hasProduct) continue;
      if (a.kind === 'chicken') {
        eggs++;
        a.hasProduct = false;
        a.readyDay = d + 1;
      } else if (a.kind === 'cow') {
        milk++;
        a.hasProduct = false;
        a.readyDay = d + 1;
      } else if (a.kind === 'sheep') {
        wool++;
        a.hasProduct = false;
        a.readyDay = d + 2;
      }
    }
    const gained: string[] = [];
    if (eggs > 0) {
      addStock(h.goods!, 'egg', eggs);
      G.econStats.craftedGoods += eggs;
      gained.push(`달걀 ${eggs}개`);
    }
    if (milk > 0) {
      addStock(h.goods!, 'milk', milk);
      G.econStats.craftedGoods += milk;
      gained.push(`우유 ${milk}병`);
    }
    if (wool > 0) {
      addStock(h.goods!, 'wool', wool);
      G.econStats.craftedGoods += wool;
      gained.push(`양털 ${wool}뭉치`);
    }
    if (gained.length) {
      h.lastGoodsInfo = `가축 산물: ${gained.join(', ')}`;
      h.todayLog = h.todayLog ?? [];
      h.todayLog.push(h.lastGoodsInfo);
    }
  }
}

/** 주인공이 가축에서 우유 짜기 / 양털 깎기 / 달걀 줍기 */
export function harvestAnimalByPlayer(a: FarmAnimal): boolean {
  if (!a.hasProduct) return false;
  if (!hasRoom(P.inv, a.kind === 'cow' ? 'milk' : a.kind === 'sheep' ? 'wool' : 'egg')) {
    log(BAG_FULL_MSG);
    return false;
  }
  const h = B[a.homeIdx];
  const d = dayOf();
  if (a.kind === 'cow') {
    if (!spendStamina(WORK_COST.livestock, '소 젖 짜기')) return false;
    a.hasProduct = false;
    a.readyDay = d + 1;
    receive('milk', 1);
    playSfx('cow');
    log('암소 젖을 짜서 신선한 우유 1병을 얻었다.');
  } else if (a.kind === 'sheep') {
    if (!spendStamina(WORK_COST.livestock, '양털 깎기')) return false;
    a.hasProduct = false;
    a.readyDay = d + 2;
    receive('wool', 1);
    playSfx('sheep');
    log('복슬복슬한 양의 털을 깎아 양털 1뭉치를 얻었다.');
  } else {
    a.hasProduct = false;
    a.readyDay = d + 1;
    receive('egg', 1);
    playSfx('harvest');
    log('암탉이 낳은 따뜻한 달걀 1개를 주웠다.');
  }

  if (h && h !== P.home && !pMonster()) {
    const witnesses = family(h).filter((m) => (m.bond ?? 0) < 20 && canSee(m, P));
    if (witnesses.length > 0) {
      for (const w of witnesses) {
        addBond(w, -6);
        log(`${who(w)}: “남의 집 가축에서 몰래 챙기면 어떡해!”`);
      }
      noteMinorCrime('남의 집 가축 산물 무단 수거', 12);
    }
  }
  return true;
}

/** 주인공이 가축을 쓰다듬고 먹이를 챙겨 돌본다 */
export function careAnimalByPlayer(a: FarmAnimal): boolean {
  const d = dayOf();
  if (a.fedDay === d) {
    log(`${LIVESTOCK_LABELS[a.kind]}는 오늘 이미 잘 돌보아 주었다.`);
    return false;
  }
  a.fedDay = d;
  const h = B[a.homeIdx];
  if (h && h !== P.home) {
    for (const m of family(h)) if (cheb(m, P) <= 6) addBond(m, 1);
  }
  log(`${LIVESTOCK_LABELS[a.kind]}에게 먹이를 주며 쓰다듬었다. 기분이 좋아 보여 번식에 도움이 될 듯하다.`);
  return true;
}

/** 시장에서 가축을 사서 가구 마굿간에 들인다 */
export function buyLivestockForHouse(h: Building, kind: LivestockKind, sellerHome?: Building, isPlayerPay = false): boolean {
  const price = LIVESTOCK_PRICES[kind];
  const cur = G.animals.filter((a) => a.homeIdx === h.id && a.kind === kind).length;
  if (cur >= LIVESTOCK_CAP[kind]) return false;
  if (!ensureBarnForHouse(h)) return false; // 들일 축사가 없으면 값도 치르지 않는다
  if (isPlayerPay) {
    if (G.money < price) return false;
    G.money -= price;
  } else {
    if (h.money < price) return false;
    h.money -= price;
    h.dailySpent = (h.dailySpent ?? 0) + price;
  }
  if (sellerHome) {
    ensureHouseFields(sellerHome);
    sellerHome.money += price;
    sellerHome.dailyEarned = (sellerHome.dailyEarned ?? 0) + price;
  }
  const spawned = addAnimalToHouse(h, kind, false);
  if (!spawned) return false;
  if (!G.monthRun) {
    log(`시장에서 ${LIVESTOCK_LABELS[kind]} 1마리를 ${price}닢에 들여와 ${h.householdLabel ?? h.name} 마굿간에 놓았다.`);
  }
  return true;
}

/** 마굿간의 가축 한 마리를 시장에 판다 */
export function sellLivestockFromHouse(h: Building, kind: LivestockKind, buyerHome?: Building, creditPlayer = false): boolean {
  const idx = G.animals.findIndex((a) => a.homeIdx === h.id && a.kind === kind);
  if (idx < 0) return false;
  const refund = Math.round(LIVESTOCK_PRICES[kind] * 0.65);
  G.animals.splice(idx, 1);
  syncHouseLivestock(h);
  if (creditPlayer) G.money += refund;
  else {
    h.money += refund;
    h.dailyEarned = (h.dailyEarned ?? 0) + refund;
  }
  if (buyerHome) {
    ensureHouseFields(buyerHome);
    buyerHome.money = Math.max(0, buyerHome.money - Math.min(buyerHome.money, refund));
  }
  log(`${LIVESTOCK_LABELS[kind]} 1마리를 시장에 넘기고 ${refund}닢을 받았다.`);
  return true;
}

/** 주인공 축사 상태: 없음 / 목수가 짓는 중 / 다 지음. 외양간이 한 채라도 서 있으면 다 지음 */
export function playerBarnState(): 'none' | 'building' | 'done' {
  if (G.barns.some((b) => b.homeIdx === P.home.id)) return 'done';
  return G.homeOrder?.kind === 'barnLeft' ? 'building' : 'none';
}

/** 주인공 외양간 터: 왼쪽 BARN_LOTS[0], 오른쪽 BARN_LOTS[1] */
export const playerBarnLot = (side: 'L' | 'R') => BARN_LOTS[side === 'R' ? 1 : 0];

/** 주인공 외양간 side 쪽을 터에 세운다 (목수 공사가 끝날 때, village/homeWorks.ts). 세웠으면 true */
export function buildPlayerBarn(side: 'L' | 'R'): boolean {
  const lot = playerBarnLot(side);
  const room = side === 'R' ? BARN_ROOM_R : BARN_ROOM;
  if (!lot || !room || homeBarn(P.home.id, side)) return false;
  const site: BarnSite = { homeIdx: P.home.id, x: lot.x, y: lot.y, w: lot.w, h: lot.h, big: true, warp: true };
  if (side === 'R') site.side = 'R';
  G.barns.push(site);
  applyBarnBuilding(site);
  // 터 위에 서 있던 사람은 문 앞으로 비켜 선다
  const [doorX, doorY] = barnDoor(site);
  const onLot = (x: number, y: number) => x >= lot.x && x < lot.x + lot.w && y >= lot.y && y < lot.y + lot.h;
  if (onLot(P.x, P.y)) [P.x, P.y] = [doorX, doorY + 1];
  for (const n of G.npcs) if (onLot(n.x, n.y)) {
    [n.x, n.y] = [doorX, doorY + 1];
    n.path = [];
  }
  return true;
}
