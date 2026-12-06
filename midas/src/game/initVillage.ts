import './map/map';
import './map/traces';
import './map/furniture';
import { hourOf } from './core/time';
import { initPlayer } from './player/player';
import { deathHook, dress, initPeople } from './units/people';
import { dropCorpse } from './map/corpses';
import { G } from './core/state';
import { plan } from './units/schedule';
import { initEconomy } from './village/farmEconomy';

export function initVillage() {
  G.doorHp = {};
  initPeople();
  initPlayer();
  initEconomy();
  for (const n of G.npcs) dress(n);

  // 모두 지금 시각의 일과로 시작
  for (const n of G.npcs) {
    n.plan = plan(n, hourOf());
    n.key = n.plan.key ?? null;
    n.label = n.plan.label;
  }
  deathHook.drop = dropCorpse;
}
