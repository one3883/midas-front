import { isWet, type Season } from '../core/time';
import { growAt, mergeRipePlants, seasonTurnAt } from '../map/crops';
import { farmSoil, TILLED, WATERED } from '../map/traces';

export function growFarmOvernight(weather: string) {
  const soil = isWet(weather) ? WATERED : TILLED;
  let wilted = 0, died = 0;
  for (let i = 0; i < farmSoil.length; i++) {
    const result = growAt(i, farmSoil[i] === WATERED);
    if (result === 'wilt') wilted++;
    else if (result === 'die') died++;
    if (farmSoil[i]) farmSoil[i] = soil;
  }
  return { wilted, died, merged: mergeRipePlants() };
}

export function endGrowingSeason(newSeason: Season) {
  let ended = 0;
  for (let i = 0; i < farmSoil.length; i++) {
    if (seasonTurnAt(i, newSeason)) ended++;
  }
  return ended;
}
