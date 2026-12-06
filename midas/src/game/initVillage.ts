import './map/map';
import './map/traces';
import './map/furniture';
import { hourOf } from './core/time';
import { initPlayer } from './player/player';
import { deathHook, dress, initPeople } from './units/people';
import { dropCorpse } from './map/corpses';
import { G } from './core/state';
import { initNpcPlans } from './units/schedule';
import { spawnWildlife } from './units/foes';
import { initEconomy } from './village/farmEconomy';

export function initVillage() {
  G.doorHp = {};
  G.shortage = {};
  G.crisis = null;
  G.lastCrisisDay = -99;
  G.artisanMood = null;
  G.lastMoodDay = -99;
  G.craftedRelics = {};
  G.secrets = [];
  G.nextSecretId = 1;
  G.smuggleFavor = 0;
  initPeople();
  initPlayer();
  initEconomy();
  spawnWildlife(true);
  for (const n of G.npcs) dress(n);

  // 모두 지금 시각의 일과와 목표·경로로 시작
  initNpcPlans(hourOf());
  deathHook.drop = dropCorpse;
}
