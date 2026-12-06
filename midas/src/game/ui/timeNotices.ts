import { G } from '../core/state';
import { dayStr, seasonOf } from '../core/time';
import { log } from './log';
import { notifyPlayerRobbedMorning } from '../village/storage';

const WEATHER_MORNING: Record<string, string> = {
  맑음: '동쪽이 희어진다. 맑은 날이다.',
  비: '빗소리에 눈을 뜬다. 오늘은 밭에 물을 줄 필요가 없겠다.',
  폭풍: '바람이 지붕을 두드린다. 폭풍이 온다.',
  바람: '바람이 분다. 마른 잎이 길 위를 구른다.',
  눈: '밤새 눈이 내렸다. 분지가 하얗다.',
};

export function announceHour(h: number, d: number) {
  const hour = Math.floor(h);
  if (hour === G.lastHour) return;
  G.lastHour = hour;
  if (hour === 0) log(dayStr(d) + '.');
  if (G.monthRun) return;
  if (hour === 6) {
    log(WEATHER_MORNING[G.weather] ?? '동쪽이 희어진다.');
    notifyPlayerRobbedMorning();
  }
  if (hour === 19) log(seasonOf(d) === '겨울' ? '해가 진다. 집집마다 보온석이 붉게 달아오른다.' : '해가 진다.');
  if (hour === 22) log('밤이 깊었다. 거리가 빈다.');
}
