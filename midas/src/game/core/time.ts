// 시간과 날씨.
// G.mins(흐른 분)에서 지금 몇 시인지, 며칠째인지, 몇 도인지를 계산한다.

import { G } from './state';

/** 심판 날 (게임 시작 날부터 센 날짜) */
export const JDAY = 2;

/** 일반 세계 턴과 전투 라운드가 넘기는 게임 시간(분) */
export const TURN_MINS = 2;

/** 지금 시각 (0 ~ 24, 소수점 포함) */
export const hourOf = () => (G.mins % 1440) / 60;

/** 며칠째인지 */
export const dayOf = () => Math.floor(G.mins / 1440);

// ───────── 계절과 날씨 ─────────
// 사철원 기둥이 연방 전체를 막으로 감싸 계절과 날씨를 다룬다 (CLAUDE.md 53번).
// 하루 안의 폭염·혹한은 없다. 계절마다 기온이 다르고, 날씨는 날마다 하나 정해진다 (world.ts 자정 rollWeather).

export type Season = '봄' | '여름' | '가을' | '겨울';
export type Weather = '맑음' | '비' | '폭풍' | '바람' | '눈';

/** 한 해의 달 순서 = 계절 순서. 한 달(30일)이 곧 한 계절이다 (1달 봄, 2달 여름, 3달 가을, 4달 겨울) */
export const SEASONS: Season[] = ['봄', '여름', '가을', '겨울'];
/** 한 계절(= 한 달)의 날 수, 한 해의 날 수 */
export const SEASON_DAYS = 30;
export const YEAR_DAYS = SEASON_DAYS * SEASONS.length;

/** d일의 계절 */
export function seasonOf(d: number): Season {
  return SEASONS[calOf(d).month - 1];
}

/** 계절마다 날씨가 나올 확률 (나머지는 맑음) */
const WEATHER_CHANCE: Record<Season, [Weather, number][]> = {
  봄: [['비', 0.2], ['폭풍', 0.03], ['바람', 0.12]],
  여름: [['비', 0.12], ['폭풍', 0.08]],
  가을: [['비', 0.18], ['바람', 0.15]],
  겨울: [['눈', 0.3], ['바람', 0.05]],
};

/** d일의 날씨를 하나 뽑는다 (r = 0 이상 1 미만의 난수) */
export function pickWeather(d: number, r: number): Weather {
  for (const [w, p] of WEATHER_CHANCE[seasonOf(d)]) {
    if (r < p) return w;
    r -= p;
  }
  return '맑음';
}

/** 비가 오면 밭에 물을 따로 줄 필요가 없다 (농사), 밖이 어둑하다 (render.ts) */
export const isWet = (w: string) => w === '비' || w === '폭풍';

const SEASON_TEMP: Record<Season, number> = { 봄: 14, 여름: 27, 가을: 13, 겨울: -2 };

/** 시각 h의 기온. 계절이 정하고, 하루 안에서는 오후 2시가 6도쯤 더 따뜻할 뿐이다 */
export function tempAt(h: number): number {
  const w = G.weather;
  const base = SEASON_TEMP[seasonOf(dayOf())] + (isWet(w) ? -3 : w === '눈' ? -2 : 0);
  return Math.round(base + 3 * Math.cos((2 * Math.PI * (h - 14)) / 24));
}

/** 낮의 밝기 0(밤) ~ 1(한낮) */
export function daylight(h: number): number {
  if (h >= 8 && h < 18) return 1;
  if (h >= 5 && h < 8) return (h - 5) / 3;
  if (h >= 18 && h < 21) return 1 - (h - 18) / 3;
  return 0;
}

/** 지금 바깥 하늘의 밝기 0(밤) ~ 1(맑은 한낮). 비 오는 날은 어둑하다. 마을 화면(render.ts)과 전투 화면(combat/duelBackdrop.ts)이 함께 읽는다 */
export const skylight = () => daylight(hourOf()) * (isWet(G.weather) ? 0.7 : G.weather === '눈' ? 0.9 : 1);

/**
 * 달력. 한 해는 네 달이고 한 달(30일)이 곧 한 계절이다: 봄 → 여름 → 가을 → 겨울.
 * 게임 첫날(0일)은 미다스 412년 가을 1일이다 (심판은 가을 JDAY일). 겨울 30일이 지나면 새해 봄 1일(60일째).
 * 해가 바뀌면 모두 함께 한 살 먹는다 (world.ts 자정).
 */
export const START_YEAR = 412;
const START_MONTH = 3; // 가을
export function calOf(d: number) {
  const m = START_MONTH - 1 + Math.floor(d / SEASON_DAYS); // 412년 봄부터 센 달 (0부터)
  const n = SEASONS.length;
  return { year: START_YEAR + Math.floor(m / n), month: (m % n) + 1, day: (d % SEASON_DAYS) + 1, season: SEASONS[m % n] };
}

/** "가을 3일" (해 없이) */
export const dayLabel = (d: number) => {
  const c = calOf(d);
  return `${c.season} ${c.day}일`;
};

export const dayStr = (d: number) => {
  const c = calOf(d);
  return `미다스 ${c.year}년 ${c.season} ${c.day}일`;
};

export function dateStr(): string {
  const h = Math.floor(hourOf());
  const mm = G.mins % 60;
  return `${dayStr(dayOf())} ${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
