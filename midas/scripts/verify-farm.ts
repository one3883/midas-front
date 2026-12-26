import assert from 'node:assert/strict';
import type { Player } from '../src/game/core/types';
import { tile, W } from '../src/game/map/map';
import { HOME_FIELD } from '../src/game/map/tiles';
import { farmSoil, BARE } from '../src/game/map/traces';
import { growAt, WHEAT_ID, clearPlant } from '../src/game/map/crops';
import { WORK_COST } from '../src/game/rules/stamina';
import { applyFarm } from '../src/game/rules/farming';
import { countItem } from '../src/game/player/inventory';

export function verifyFarm(player: Player) {
  const i = tile.indexOf(HOME_FIELD);
  assert.ok(i >= 0);
  const actor: Player = { ...player, inv: structuredClone(player.inv), x: i % W - 1,
    y: Math.floor(i / W), facing: [1, 0], hand: 0, stamina: 0 };
  const other: Player = { ...actor, hand: 2, inv: structuredClone(player.inv) };
  assert.equal(applyFarm(actor, i, 'hoe').status, 'failed');
  assert.equal(farmSoil[i], BARE);
  actor.stamina = 100;
  assert.equal(applyFarm(actor, i, 'hoe').status, 'done');
  assert.equal(actor.stamina, 100 - WORK_COST.till);
  actor.hand = 3;
  actor.inv.push({ id: 'overnightSeed', n: 1 });
  assert.equal(applyFarm(actor, i, 'seed').status, 'seeds');
  assert.equal(applyFarm(actor, i, 'seed', 'overnightSeed').status, 'done');
  assert.equal(applyFarm(actor, i, 'seed', 'seed').status, 'failed');
  growAt(i, false);
  actor.hand = 2;
  assert.equal(applyFarm(actor, i + 1, 'sickle').status, 'failed');
  assert.equal(applyFarm(actor, i, 'sickle').status, 'done');
  assert.equal(applyFarm(other, i, 'sickle').status, 'failed');
  assert.equal(countItem(actor.inv, WHEAT_ID), 1);
  assert.equal(countItem(other.inv, WHEAT_ID), 0);
  clearPlant(i);
  farmSoil[i] = BARE;
}
