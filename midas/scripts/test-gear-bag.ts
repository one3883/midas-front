// 받은 장비는 모두 가방에 들어가고 가방에서 끼운다 (player/gearBag.ts)
import assert from 'node:assert/strict';
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
import { G } from '../src/game/core/state';
import type { RelicArm } from '../src/game/core/types';
import { initVillage } from '../src/game/initVillage';
import { gateT } from '../src/game/map/map';
import { bagGear, putOnGear, takeOffGear, wornGear } from '../src/game/player/gearBag';
import { countItem } from '../src/game/player/inventory';
import { P } from '../src/game/player/player';
import { GAME_RELICS, SCYTHE, receiveGameRelic } from '../src/game/rules/gameRelics';
import { PLATE, heldKind, setTrinket } from '../src/game/rules/relicArms';
import { buyGear, newGear } from '../src/game/rules/weapons';

initVillage();
const smith = G.npcs.find((n) => n.job === '대장장이')!;
const keys = () => bagGear().map((g) => g.key);
const put = (key: string, busy = false) => putOnGear(bagGear().find((g) => g.key === key)!, busy);
const arm = (key: string, of: string): RelicArm => ({ key, of, grade: '영웅', rank: 3 } as RelicArm);
const [a, b] = GAME_RELICS.filter((r) => r.gear?.who === '').map((r) => r.id);

// 사고, 만들고, 얻고, 유물로 받아도 저절로 끼워지지 않는다
G.money = 30;
P.inv = P.inv.map(() => ({ id: '', n: 0 }));
P.gear = P.relicWorn = P.wornRelics = undefined;
P.relicBag = [];
assert.ok(buyGear(P, smith, 'longsword').ok);
newGear(P, 'plateArmor');
receiveGameRelic(P, a); receiveGameRelic(P, b); receiveGameRelic(P, SCYTHE);
P.relicArms = [arm('s', 'longsword'), arm('p', PLATE)];
assert.deepEqual([wornGear('weapon'), wornGear('body'), wornGear('trinket')], [null, null, null]);
assert.deepEqual(keys(), ['gear:longsword', `gear:${SCYTHE}`, 'arm:s', 'gear:plateArmor', 'arm:p', `trinket:${a}`, `trinket:${b}`]);

// 끼우면 목록에서 빠지고, 맞바꾸면 있던 것이 돌아온다
assert.ok(put('gear:longsword').includes('들었다') && countItem(P.inv, 'longsword') === 0);
assert.ok(!keys().includes('gear:longsword'));
put(`trinket:${a}`); put(`trinket:${b}`);
assert.equal(wornGear('trinket')?.key, `trinket:${b}`);
assert.ok(keys().includes(`trinket:${a}`));

// 유물을 들면 들고 있던 보통 장비가 목록에 남아 잃은 것처럼 보이지 않고, 다시 고를 수 있다
put('arm:s');
assert.deepEqual([wornGear('weapon')?.key, keys()[0]], ['arm:s', 'gear:longsword']);
assert.ok(put('gear:longsword').includes('들었다'));
assert.deepEqual([wornGear('weapon')?.key, heldKind(P)], ['gear:longsword', 'longsword']);
put('arm:p');
assert.ok(setTrinket(P, P.relicArms[1], a) && !keys().includes(`trinket:${a}`), '갑옷에 끼운 장신구는 가방에 없다');

// 싸우는 중에는 못 바꾸고, 갑옷은 성 밖에서 못 바꾼다
const before = JSON.stringify([P.gear, P.relicWorn, P.wornRelics]);
for (const slot of ['weapon', 'body', 'trinket'] as const) takeOffGear(slot, true);
put('arm:s', true);
[P.x, P.y] = gateT[0];
assert.ok(takeOffGear('body', false).includes('성 안'));
assert.equal(JSON.stringify([P.gear, P.relicWorn, P.wornRelics]), before);

// 빼면 가방으로 돌아온다
takeOffGear('weapon', false); takeOffGear('trinket', false);
assert.ok(!wornGear('weapon') && !wornGear('trinket') && countItem(P.inv, 'longsword') === 1 && keys().includes(`trinket:${b}`));
console.log('gear bag ok');
