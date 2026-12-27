// 계절 축제와 품평회.
//
// 각 계절 첫 달(3·6·9·12월) 10일, 11:00~16:00에 '심판과 축제 광장'에서 축제가 열린다.
//   - 전날 20:00: 내일 축제가 열린다는 말이 돈다
//   - 11:00: 광장에 천막과 심사대가 서고(render/festivalProps.ts), 쉬는 사람들이 몰려든다(units/schedule.ts)
//            마을 사람 몇이 제 물건을 낸다. 겨울에는 영주가 돌 살 돈이 모자란 집에 보온석 하룻밤 값을 나눠 준다
//   - 11:00~15:00: 주인공은 심사대(영주·장인) 앞에서 말을 걸어 물건 하나를 낼 수 있다 (player/actions.ts talk)
//   - 15:00: 영주와 장인이 심사해 순위를 부르고 상금을 준다
//   - 16:00: 천막을 걷는다
//
// 점수 = 물건 값 × 그날 물건 상태(0.75~1.35, 날짜·사람·물건으로 정해지는 값) + 제 일에 익은 사람 덤.
// 상태값을 해시로 정해서, 저장했다 불러와도 같은 물건은 같은 점수를 받는다.

import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import { calOf, dayOf } from '../core/time';
import type { ChoiceOption, FestivalEntry, Npc, Plan } from '../core/types';
import { CROPS, ORDINARY_CROP_IDS } from '../map/crops';
import { P } from '../player/player';
import { ITEM_NAMES, countItem, removeItem } from '../player/inventory';
import { baseSellPrice } from '../rules/trade';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { FISH_MAP, FISH_TABLE } from './fishing';
import { rumor } from './rumor';
import { rememberAlone } from '../units/thoughts';

export type FestSeason = '봄' | '여름' | '가을' | '겨울';

export interface FestivalInfo {
  season: FestSeason;
  name: string;
  /** 무엇을 내는 품평회인지 (심사대 대사) */
  what: string;
  /** 낼 수 있는 물건 */
  items: readonly string[];
  /** 제 물건을 내는 마을 사람의 일 (이 일을 하는 사람은 덤 점수) */
  jobs: readonly string[];
}

// 하늘줄기는 거둘 것이 없고 씨앗이 1만 닢이라 품평회에 내지 않는다
const GROWN = ORDINARY_CROP_IDS;
const SEEDS = GROWN.map((id) => CROPS[id].seedItem);
const FISH = FISH_TABLE.map((f) => f.id);
const COOKED = ['stew', 'bread', 'meat', 'milk', 'egg'] as const;

const FESTIVALS: Record<number, FestivalInfo> = {
  1: { season: '봄', name: '꽃씨 축제', what: '봄 씨앗과 첫 소출', items: [...SEEDS, ...GROWN, 'egg', 'milk'], jobs: ['농부', '흙꾼', '농사 품꾼'] },
  2: { season: '여름', name: '강가 낚시 축제', what: '동쪽 강에서 낚은 물고기', items: FISH, jobs: ['낚시꾼'] },
  3: { season: '가을', name: '수확 감사제', what: '올해 거둔 곡식과 잔칫상 음식', items: [...GROWN, 'bread', 'stew', 'meat', 'flour'], jobs: ['농부', '제빵사', '조리사', '방앗간 주인'] },
  4: { season: '겨울', name: '보온석 나눔 잔치', what: '겨울 잔칫상에 올릴 음식', items: [...COOKED, ...FISH], jobs: ['제빵사', '조리사', '여관 주인'] },
};

export const FEST_OPEN = 11 * 60;
export const FEST_JUDGE = 15 * 60;
export const FEST_CLOSE = 16 * 60;
const FEST_DAY = 10;
const PRIZES = [30, 15, 8];
const THANKS = 3; // 순위 밖 참가 사례

/** d일이 축제 날이면 그 축제. 아니면 null */
export function festivalOf(d: number): FestivalInfo | null {
  const c = calOf(d);
  return c.day === FEST_DAY ? (FESTIVALS[c.month] ?? null) : null;
}

/** 지금(분 단위 시각 t) 축제가 열려 있으면 그 축제 */
export function festivalNow(d = dayOf(), t = G.mins % 1440): FestivalInfo | null {
  return t >= FEST_OPEN && t < FEST_CLOSE ? festivalOf(d) : null;
}

/** 물건 하나의 기본 값 (물고기는 낚시표 값, 나머지는 가게 매입가) */
function worth(item: string): number {
  return FISH_MAP.get(item)?.price ?? baseSellPrice(item) ?? 1;
}

/** 물건 상태: 날짜·낸 사람·물건으로 정해지는 0.75~1.35 */
function condition(d: number, who: number, item: string): number {
  return 0.75 + hash01(d, who, item.length * 31 + item.charCodeAt(0)) * 0.6;
}

function scoreOf(d: number, who: number, item: string, skilled: boolean): number {
  return Math.round((worth(item) * condition(d, who, item) + (skilled ? 3 : 0)) * 10) / 10;
}

const name = (item: string) => ITEM_NAMES[item] ?? item;

/** 심사하는 영주와 장인 (없으면 undefined) */
export function festivalJudges(): { lord?: Npc; artisan?: Npc } {
  const ok = (n: Npc) => !n.fugitive && !n.jailedUntil && !n.transforming;
  return {
    lord: G.npcs.find((n) => n.job === '영주' && ok(n)),
    artisan: G.npcs.find((n) => n.job === '대장장이' && ok(n)) ?? G.npcs.find((n) => n.job === '재봉사' && ok(n)),
  };
}

/** 이 사람이 축제 날 심사대를 지키는가 (units/schedule.ts) */
export function isFestivalJudge(n: Npc): boolean {
  const j = festivalJudges();
  return n === j.lord || n === j.artisan;
}

/** 마을 사람 몇이 제 물건을 낸다 (11:00) */
function npcEntries(d: number, f: FestivalInfo): FestivalEntry[] {
  const judges = festivalJudges();
  const pool = G.npcs.filter((n) => !n.outsider && !n.home.visitor && !n.fugitive && n.job !== '아이' && n !== judges.lord && n !== judges.artisan);
  const skilled = pool.filter((n) => f.jobs.includes(n.job));
  const others = pool.filter((n) => !f.jobs.includes(n.job));
  const byHash = (a: Npc, b: Npc) => hash01(d, a.id, 7) - hash01(d, b.id, 7);
  const chosen = [...skilled.sort(byHash).slice(0, 4), ...others.sort(byHash).slice(0, 2)];
  return chosen.map((n) => {
    const item = f.items[Math.floor(hash01(d, n.id, 13) * f.items.length)];
    return { name: n.name, item, score: scoreOf(d, n.id, item, f.jobs.includes(n.job)) };
  });
}

/** 겨울 잔치: 돌 살 돈이 모자란 집에 영주가 보온석 하룻밤 값을 나눠 준다 */
function shareWarmStones(): number {
  const homes = new Set(G.npcs.filter((n) => !n.outsider && !n.home.visitor).map((n) => n.home));
  let given = 0;
  for (const h of homes) {
    if (h === P.home || (h.money ?? 0) >= G.stonePrice * 2) continue;
    h.money = (h.money ?? 0) + G.stonePrice;
    given++;
  }
  return given;
}

/** 정시 사건 (village/events.ts timedEvents가 매분 부른다) */
export function festivalEvents(d: number, t: number) {
  // 전날 저녁: 소문
  if (t === 20 * 60) {
    const next = festivalOf(d + 1);
    if (next) rumor(`내일 낮에 광장에서 ${next.name}가 열린대. ${next.what}을 내면 영주가 직접 본다지.`);
  }
  const f = festivalOf(d);
  if (!f) return;
  if (t === FEST_OPEN) {
    G.festival = { d, entries: npcEntries(d, f), judged: false };
    log(`광장에 천막이 서고 심사대가 놓였다. ${f.name}다. ${f.what}을 내면 영주와 장인이 15시에 심사한다.`);
    if (f.season === '겨울') {
      const n = shareWarmStones();
      if (n > 0) log(`영주가 돌 살 돈이 모자란 ${n}집에 보온석 하룻밤 값(${G.stonePrice}닢)을 나눠 주었다.`);
    }
  }
  if (t === FEST_JUDGE && G.festival?.d === d && !G.festival.judged) judge(f);
  if (t === FEST_CLOSE && G.festival?.d === d) log('광장의 천막을 걷는다. 축제가 끝났다.');
}

/** 15:00 심사: 순위를 부르고 상금을 준다 */
function judge(f: FestivalInfo) {
  const fs = G.festival!;
  fs.judged = true;
  const ranked = [...fs.entries].sort((a, b) => b.score - a.score);
  const { lord, artisan } = festivalJudges();
  if (!ranked.length) {
    log(`${f.name} 심사대에 아무것도 오르지 않았다.`);
    return;
  }
  const top = ranked.slice(0, 3).map((e, k) => `${k + 1}등 ${e.name}(${name(e.item)})`).join(', ');
  log(`${f.name} 품평회 결과: ${top}.`);
  rumor(`${f.name}에서 ${J(ranked[0].name, '이', '가')} ${name(ranked[0].item)}로 1등을 했대.`);
  // 상을 받은 주민은 며칠 들떠 있다 (상대 없는 기억, 감정 넓히기)
  for (const e of ranked.slice(0, 3)) {
    const winner = e.player ? undefined : G.npcs.find((n) => n.name === e.name);
    if (winner) rememberAlone(winner, 'festive', dayOf());
  }

  const me = ranked.findIndex((e) => e.player);
  if (me < 0) return;
  const prize = PRIZES[me] ?? THANKS;
  G.money += prize;
  const judgeName = lord?.name ?? '영주';
  const judgeLine = me === 0
    ? `“${name(ranked[me].item)}, 올해 이만한 건 없었다. 1등이다.”`
    : me < 3
      ? `“${me + 1}등. 나쁘지 않다. 다음에는 더 가져와라.”`
      : '“순위에는 들지 못했다. 그래도 내줘서 고맙다.”';
  say(lord ?? judgeName, `${judgeLine} 상금 ${prize}닢을 받았다.`);
  if (artisan && me < 3) log(`${J(artisan.name, '이', '가')} 고개를 끄덕인다.`);
  if (f.season === '가을' || f.season === '겨울') log('심사가 끝난 음식은 잔칫상에 올라 마을 사람들이 나눠 먹는다.');
}

/**
 * 주인공이 심사대 앞에서 말을 걸었을 때. 축제 시간이 아니거나 심사대 곁이 아니면 false
 * (player/actions.ts talk가 맨 앞에서 부른다)
 */
export function festivalTalk(near: (n: Npc) => boolean): boolean {
  const d = dayOf();
  const t = G.mins % 1440;
  const f = festivalNow(d, t);
  if (!f || G.festival?.d !== d) return false;
  const { lord, artisan } = festivalJudges();
  const judgeNpc = [lord, artisan].find((n) => n && near(n));
  if (!judgeNpc) return false;
  const speaker = judgeNpc;
  if (G.festival.judged) {
    say(speaker, '“심사는 끝났다. 내년 이맘때 다시 와라.”');
    return true;
  }
  const mine = G.festival.entries.find((e) => e.player);
  if (mine) {
    say(speaker, `“네 ${name(mine.item)}는 받아 두었다. 15시에 부른다.”`);
    return true;
  }
  const have = f.items.filter((id) => countItem(P.inv, id) > 0);
  if (!have.length) {
    say(speaker, `“${f.name}다. ${f.what}을 가져오면 심사대에 올려 주지. 15시 전까지.”`);
    return true;
  }
  const opts: ChoiceOption[] = have
    .sort((a, b) => worth(b) - worth(a))
    .slice(0, 6)
    .map((id) => ({
      label: `${name(id)} 1개를 낸다 (가진 것 ${countItem(P.inv, id)})`,
      fn: () => {
        if (!removeItem(P.inv, id, 1)) return;
        G.festival!.entries.push({ name: P.name, item: id, score: scoreOf(d, -1, id, false), player: true });
        log(`심사대에 ${name(id)}를 올렸다. 15시에 순위를 부른다.`);
      },
    }));
  opts.push({ label: '그만둔다', fn: () => {} });
  choose(`“${f.name} 품평회다. ${f.what} 하나를 올려라. 1등 ${PRIZES[0]}닢, 2등 ${PRIZES[1]}닢, 3등 ${PRIZES[2]}닢.”`, opts, speaker);
  return true;
}

/**
 * 축제 시간의 일과 (units/schedule.ts plan이 직업표 다음에 부른다).
 * 영주와 장인은 심사대를 지키고, 쉬는 사람 열에 일곱은 광장에 나온다. 여름에는 강가에서 낚싯줄을 드리우는 사람도 있다.
 * 경비·사냥처럼 맡은 일이 있는 사람과 외지인은 오지 않는다.
 */
export function festivalPlanFor(n: Npc, d: number, h: number, base: Plan): Plan | null {
  if (base.key === 'sleep') return null;
  const f = festivalNow(d, Math.floor(h * 60));
  if (!f) return null;
  if (isFestivalJudge(n)) return { key: 'festJudge', label: `${f.name} 심사대를 지킨다`, zone: 'festJudge' };
  if (base.duty || n.outsider || (n.home.visitor && !n.partyRole)) return null; // 숙소에 묵는 토벌대는 마을 사람으로 친다
  if (hash01(d, n.id, 41) >= 0.7) return null;
  if (f.season === '여름' && (n.job === '낚시꾼' || hash01(d, n.id, 43) < 0.25)) {
    return { key: 'festFish', label: `${f.name}에 나가 강가에서 낚싯줄을 드리운다`, zone: 'lakeShore', wander: 1 };
  }
  return { key: 'festival', label: `${f.name}를 구경한다`, zone: 'square', wander: 1 };
}
