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
import { heldKind } from '../src/game/rules/relicArms';
import { buyGear, newGear } from '../src/game/rules/weapons';

initVillage();
const smith = G.npcs.find((n) => n.job === '대장장이')!;
const keys = () => bagGear().map((g) => g.key);
const put = (key: string, busy = false) => putOnGear(bagGear().find((g) => g.key === key)!, busy);
const arm = (key: string, of: string): RelicArm => ({ key, of, grade: '영웅', rank: 3 } as RelicArm);
const [a, b, c] = GAME_RELICS.filter((r) => r.gear?.who === '').map((r) => r.id);

// 사고, 만들고, 얻고, 유물로 받아도 저절로 끼워지지 않는다
G.money = 30;
P.inv = P.inv.map(() => ({ id: '', n: 0 }));
P.gear = P.relicWorn = P.wornRelics = undefined;
P.relicBag = [];
assert.ok(buyGear(P, smith, 'longsword').ok);
receiveGameRelic(P, a); receiveGameRelic(P, b); receiveGameRelic(P, c); receiveGameRelic(P, SCYTHE);
P.relicArms = [arm('s', 'longsword')];
assert.deepEqual([wornGear('weapon'), wornGear('body'), wornGear('trinket'), wornGear('trinket2')].map((g) => g?.key ?? null), [null, 'armor', null, null], '갑옷 칸은 늘 지금 단계를 보인다');
assert.deepEqual(keys(), ['gear:longsword', `gear:${SCYTHE}`, 'arm:s', `trinket:${a}`, `trinket:${b}`, `trinket:${c}`]);

// 끼우면 목록에서 빠지고, 맞바꾸면 있던 것이 돌아온다
assert.ok(put('gear:longsword').includes('들었다') && countItem(P.inv, 'longsword') === 0);
assert.ok(!keys().includes('gear:longsword'));
// 장신구는 빈 칸부터 차고, 둘 다 찼으면 앞 칸과 맞바꾼다 (2027-01-01 사용자 결정)
const pair = () => [wornGear('trinket')?.key, wornGear('trinket2')?.key];
put(`trinket:${a}`); put(`trinket:${b}`);
assert.deepEqual(pair(), [`trinket:${a}`, `trinket:${b}`]);
put(`trinket:${c}`);
assert.deepEqual([pair(), keys().includes(`trinket:${a}`)], [[`trinket:${c}`, `trinket:${b}`], true]);
takeOffGear('trinket', false); put(`trinket:${a}`);
assert.deepEqual(pair(), [`trinket:${a}`, `trinket:${b}`], '뺀 칸에 다시 들어간다');

// 유물을 들면 들고 있던 보통 장비가 목록에 남아 잃은 것처럼 보이지 않고, 다시 고를 수 있다
put('arm:s');
assert.deepEqual([wornGear('weapon')?.key, keys()[0]], ['arm:s', 'gear:longsword']);
assert.ok(put('gear:longsword').includes('들었다'));
assert.deepEqual([wornGear('weapon')?.key, heldKind(P)], ['gear:longsword', 'longsword']);
P.armorTier = 1;
// 숫자 등급 대신 싸움에서 내는 수치를 적는다 (2027-01-02 사용자 요청). 보통 장비는 경험이 모자라면 지금 수치와 제 힘을 함께 적는다
assert.deepEqual([wornGear('body')?.name, wornGear('body')?.desc.split('\n')[0]], ['구리 흉갑', '최대 체력 33 · 회피 5 (경험 1단계: 최대 체력 40 · 회피 10)']);
assert.equal(wornGear('weapon')?.desc, '피해 6-12 · 치명타 3% · 속도 1');
assert.deepEqual(bagGear().find((g) => g.key === 'arm:s')!.desc.split('\n').slice(0, 2), ['영웅 · 내구도 100/100', '피해 9-17 · 치명타 6% · 속도 2'], '유물은 경험과 상관없이 제 힘을 낸다');
for (const g of [...bagGear(), wornGear('weapon')!, wornGear('body')!]) assert.ok(!/\d등급/.test(g.desc), g.desc);

// 싸우는 중에는 못 바꾸고, 갑옷은 언제 눌러도 빠지지 않는다
const before = JSON.stringify([P.gear, P.relicWorn, P.wornRelics]);
for (const slot of ['weapon', 'body', 'trinket', 'trinket2'] as const) takeOffGear(slot, true);
put('arm:s', true);
takeOffGear('body', false);
assert.equal(wornGear('body')?.name, '구리 흉갑');
assert.equal(JSON.stringify([P.gear, P.relicWorn, P.wornRelics]), before);

// 빼면 가방으로 돌아온다
takeOffGear('weapon', false); takeOffGear('trinket2', false);
assert.ok(!wornGear('weapon') && !wornGear('trinket2') && wornGear('trinket') && countItem(P.inv, 'longsword') === 1 && keys().includes(`trinket:${b}`));
console.log('gear bag ok');
