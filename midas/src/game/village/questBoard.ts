// 중앙 여관 의뢰 게시판의 규칙 (화면 ui/questPanel.ts, 계획 docs/quest-board-party.md).
//
//   - 의뢰는 지어내지 않는다. 남서 구역의 적(map/southwestPosts.ts)과 이터널 던전의 보스 가운데 오늘 정말 나와 있는 것만 붙는다.
//   - 심부름(배달·재료)은 마을 곳간을 읽어 자정에 고른다 (village/questErrands.ts). 재료는 맡지 않고, 구해 온 것을 게시판에서 바로 넘긴다.
//   - 고르는 것은 날짜로 정한다(hash01). 마을의 난수(chance·rpick)를 건드리지 않고, 그날 안에는 바뀌지 않는다.
//   - 품삯은 영주 금고에서 나온다. 맡을 때 떼어 두므로 돌아와서 못 받는 일이 없고, 놓거나 기한이 지나면 금고로 돌아간다.
//   - 한 번에 한 장만 맡는다. 주인공이 이긴 것만 친다. 토벌대 네 사람이 들고 나간 종이는 돌아설 때까지 맡지 못한다.
import { hash01 } from '../core/random';
import { LONER_CLAIM } from './loner';
import { fieldTrips } from './fieldTrips';
import { questHash } from './questHash';
import { payShare } from './questRewards';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Npc, Pos } from '../core/types';
import { ETERNAL_POSTS } from '../map/eternalPosts';
import { B, lordH } from '../map/map';
import { POSTS, type Post } from '../map/southwestPosts';
import { ARM_JOB, gainExp } from '../rules/experience';
import { jobNow } from '../rules/relicArms';
import { STORY } from '../rules/storySwitch';
import { P } from '../player/player';
import { TUTORIAL_POST, endTutorial, tutorialOn, tutorialQuest } from '../prologue/tutorial';
import { log } from '../ui/log';
import { FOREST_KING_ANCHOR, FOREST_KING_NAME, forestKingOf, makeForestKing } from '../units/forestKing';
import { bossBeaten, finalAwake } from './eternal';
import { FOOD_PAY, foodStands, foodText, giveGoods, goodsPay, goodsHeld, goodsStand, goodsText, acceptedItems, handFood, packFood, pinErrands, receivesFood, returnFood, type FoodErrand, type GoodsErrand } from './questErrands';
import { postManned } from './southwestPosts';

/** 저장에 남는 것. 지금 맡은 의뢰 한 장 (until = 이 날까지, won = 끝냈고 품삯을 아직 안 받았다, food = 나르는 꾸러미) */
export interface QuestBoard { taken?: { id: string; pay: number; until: number; /** 이길 때 쥔 무기의 직업. 경험은 이 직업에 쌓인다 */ job?: string; /** 오른팔을 깨워 이겼다. 오른팔도 함께 배운다 */ arm?: true; won?: true; /** 함께 싸워 몫을 나눌 사람과 그 집 번호 */ with?: { id: number; home: number }[]; food?: FoodErrand } }
export interface Quest {
  id: string; name: string; where: string;
  /** 난이도 1~5. 심부름은 0 */
  skulls: number;
  pay: number;
  /** 기한: 오늘부터 며칠째까지 (1 = 오늘 안) */
  days: number;
  at: Pos;
  /** 대열 전투 그림을 고를 원작 자료 이름과 우리 그림 */
  art: { row?: string; art?: string; tint?: number; /** 심부름: 물건 그림 */ item?: string };
  food?: FoodErrand; goods?: GoodsErrand;
  /** 쓰러뜨릴 것 한 줄과 가장 센 것의 설명 */
  foes: string; desc: string;
}

const KING = 'forestKing', ORDINARY = 3, BOSSES = 2, DAYS = 3;
/** 이만큼은 금고에 남긴다 (숙소 이주민의 품삯과 원정 호위 품삯도 같은 금고에서 나온다) */
export const LORD_RESERVE = 30;
/** 자리마다 [어디, 난이도, 품삯] */
export const TERMS: Readonly<Record<string, readonly [where: string, skulls: number, pay: number]>> = {
  pitTop: ['산 동쪽 위', 1, 12], yard: ['유적 남동쪽', 1, 12],
  pitMiddle: ['산 동쪽 가운데', 2, 20], shortcut: ['서쪽 출구 지름길', 2, 20],
  pitBottom: ['산 동쪽 아래', 3, 35], altar: ['유적 한가운데', 3, 35],
  rocks: ['돌문 너머', 4, 70], ochre: ['돌문 너머', 4, 70], [KING]: ['큰길 위 바위산', 4, 60],
  crater: ['돌문 너머', 5, 120],
};

/** 이터널 던전 보스의 [어디, 난이도, 품삯]. 차례대로 하나씩 붙는다 */
export const ETERNAL_TERMS: Readonly<Record<string, readonly [where: string, skulls: number, pay: number]>> = {
  eternalUpper: ['석탑 터 땅속, 위층', 5, 100], eternalMiddle: ['석탑 터 땅속, 가운데층', 5, 110],
  eternalDeep: ['석탑 터 땅속, 깊은 층', 5, 130], eternalFinal: ['석탑 터 땅속, 맨 안쪽', 5, 180],
};
/** 던전 의뢰가 붙는 날의 비율과 기한 */
const ETERNAL_ODDS = 0.4, ETERNAL_DAYS = 5;

function ofPost(p: Post): Quest {
  const [where, skulls, pay] = TERMS[p.id] ?? ETERNAL_TERMS[p.id];
  const count = new Map<string, number>();
  for (const f of p.foes) count.set(f.name, (count.get(f.name) ?? 0) + 1);
  const top = p.foes.find((f) => f.boss) ?? p.foes[0];
  return {
    id: p.id, name: p.name, where, skulls, pay, days: p.chance === undefined ? DAYS : 1, at: [top.at[0], top.at[1]],
    art: { row: top.row, art: top.art, tint: top.tint }, foes: [...count].map(([n, k]) => (k > 1 ? `${n} ${k}` : n)).join(', '), desc: top.desc,
  };
}
// 숲의 왕의 설명은 볼 때 읽는다. 파일을 불러오는 차례에 따라 makeForestKing이 쓰는 표가 아직 없을 수 있다
const ALL: readonly Quest[] = [
  ...POSTS.map(ofPost),
  { id: KING, name: FOREST_KING_NAME, where: TERMS[KING][0], skulls: TERMS[KING][1], pay: TERMS[KING][2], days: DAYS, at: FOREST_KING_ANCHOR, art: { art: 'forest-king' }, foes: FOREST_KING_NAME, get desc() { return makeForestKing().desc; } },
];
const ETERNAL: readonly Quest[] = ETERNAL_POSTS.map((p) => ({ ...ofPost(p), days: ETERNAL_DAYS }));
/** 이터널 던전에서 다음에 잡을 보스. 위층부터 하나씩이고, 최종보스는 받침대 셋을 눌러 깨어난 뒤에만 */
const nextBoss = () => {
  const p = ETERNAL_POSTS.find((o) => !bossBeaten(o.boss));
  return p && (p.boss !== 'final' || finalAwake()) ? p.id : undefined;
};
/** 심부름은 남서로 나가는 자리가 없다 */
const NOWHERE: Pos = [0, 0];
const ofFood = (e: FoodErrand): Quest => ({
  id: e.id, name: '먹을 것 배달', where: B[e.to].name, skulls: 0, pay: FOOD_PAY, days: 2, at: NOWHERE, art: { item: e.item }, food: e, foes: foodText(e),
  desc: `${B[e.to].name}에 먹을 것이 떨어졌다. ${B[e.from].name}에서 내놓은 ${foodText(e)} 꾸러미를 게시판 밑에서 받아 그 집 사람에게 건네면 된다.`,
});
const ofGoods = (e: GoodsErrand): Quest => ({
  id: e.id, name: `${goodsText(e)} 구함`, where: B[e.to].name, skulls: 0, pay: goodsPay(e), days: 1, at: NOWHERE, art: { item: acceptedItems(e)[0] }, goods: e, foes: goodsText(e),
  desc: `${B[e.to].name}에 쓸 재료가 떨어졌다. 따로 맡지 않아도 구해 와서 게시판에 넘기면 바로 값을 치른다.`,
});
/** 오늘 붙은 심부름 */
const errands = (): Quest[] => [...(G.questErrands?.food ? [ofFood(G.questErrands.food)] : []), ...(G.questErrands?.goods ? [ofGoods(G.questErrands.goods)] : [])];
export const questOf = (id: string): Quest | undefined => {
  const t = G.questBoard?.taken;
  return ALL.find((q) => q.id === id) ?? ETERNAL.find((q) => q.id === id) ?? (t?.id === id && t.food ? ofFood(t.food) : errands().find((q) => q.id === id));
};

/** 오늘 주인공(숲의 왕은 누구든)이 이미 치웠나. 빼 둔 숲의 왕은 늘 치워진 것으로 친다: 옛 저장에서 그리로 나선 일행은 품삯을 돌려주고 빈손으로 온다 */
export const playerCleared = (id: string, day = dayOf()) => (id === KING ? !STORY.forestKing || (!forestKingOf() && G.forestKingDeadDay === day) : G.swPosts?.won[id] === day);
/** 토벌대가 오늘 들고 나간 의뢰인가 (village/questTrip.ts) */
const partyHas = (id: string, day = dayOf()) => G.partyTrip?.day === day && G.partyTrip.id === id && !G.partyTrip.rim;
/** 철의 기사 일행, 주민 파티, 라그나 가운데 오늘 이 의뢰를 들고 나간 쪽 (village/fieldTrips.ts) */
const crewWith = (id: string, day = dayOf()) => fieldTrips(day).filter((t) => t.id === id);
/** 다른 일행(토벌대, 철의 기사 쪽, 주민 파티, 라그나)이 들고 나가 아직 결과가 없다. 돌아서면 이겼을 때는 끝난 일이고, 졌으면 다시 맡을 수 있다 */
export const partyOut = (id: string) => (partyHas(id) && !G.partyTrip!.result) || crewWith(id).some((t) => !t.result);
/** 오늘 이미 치워졌나 */
export const clearedToday = (id: string, day = dayOf()) => playerCleared(id, day) || (partyHas(id, day) && G.partyTrip!.result === 'won') || crewWith(id, day).some((t) => t.result === 'won')
  || (errands().some((q) => q.id === id) && !standing(id, day));
/** 지금 그 자리에 나와 있나. 심부름은 아직 모자란가 */
const standing = (id: string, day: number): boolean => {
  if (id in ETERNAL_TERMS) return nextBoss() === id;
  const { food, goods } = G.questErrands ?? {};
  if (id === food?.id) return foodStands(food);
  if (id === goods?.id) return goodsStand(goods);
  return postStanding(id, day);
};
const postStanding = (id: string, day: number) => (id === KING ? !!forestKingOf() : postManned(POSTS.find((p) => p.id === id)!, day));

/** 오늘 붙은 종이. 오늘 치운 것은 도장이 찍힌 채 남고, 맡은 종이는 날이 바뀌어도 맨 앞에 남는다 */
export function todaysPapers(day = dayOf()): Quest[] {
  const there = ALL.map((q, i) => ({ q, k: questHash(day, i, 7193) })).filter(({ q }) => (q.id !== KING || STORY.forestKing) && (standing(q.id, day) || clearedToday(q.id, day))).sort((a, b) => a.k - b.k).map(({ q }) => q);
  const papers = [...there.filter((q) => q.skulls < 4).slice(0, ORDINARY), ...there.filter((q) => q.skulls >= 4).slice(0, BOSSES)];
  const boss = hash01(day, 977, 7193) < ETERNAL_ODDS && ETERNAL.find((q) => q.id === nextBoss());
  if (boss) papers.push(boss);
  papers.unshift(...errands()); // 종이가 많으면 뒤쪽은 옆으로 밀어야 보인다. 쉬운 심부름을 앞에 둔다
  const mine = G.questBoard?.taken && questOf(G.questBoard.taken.id);
  return mine ? [mine, ...papers.filter((q) => q.id !== mine.id)] : papers;
}

/** 주인공이 보는 게시판. 새 게임 길잡이 동안은 지름길 도적 한 장만 붙는다. 다른 일행은 todaysPapers에서 고른다 */
export const boardPapers = (): Quest[] => (tutorialOn() ? [questOf(TUTORIAL_POST)!] : todaysPapers());
/** 게시판의 갈래: 싸움은 토벌, 배달과 재료는 의뢰 */
export const isHunt = (q: Quest) => !q.food && !q.goods;

/** 맡을 수 없는 까닭. 맡을 수 있으면 null. 재료는 맡지 않으므로 넘길 수 없는 까닭이다 */
export function whyNot(q: Quest): 'taken' | 'cleared' | 'out' | 'poor' | 'short' | null {
  if (G.questBoard?.taken && !q.goods) return 'taken';
  if (tutorialQuest(q.id)) return null;
  if (!standing(q.id, dayOf())) return 'cleared';
  if (partyOut(q.id)) return 'out';
  if (lordH.money < q.pay + (q.food?.cost ?? 0) + LORD_RESERVE) return 'poor';
  return q.goods && goodsHeld(q.goods) < q.goods.n ? 'short' : null;
}

export function takeQuest(id: string): boolean {
  const q = questOf(id);
  if (!q || q.goods || !boardPapers().some((o) => o.id === id) || whyNot(q)) return false;
  lordH.money -= q.pay + (q.food?.cost ?? 0);
  if (q.food) packFood(q.food);
  G.questBoard = { taken: { id, pay: q.pay, until: dayOf() + q.days - 1, ...(q.food && { food: { ...q.food } }) } };
  return true;
}

/** 구해 온 재료를 게시판에서 넘기고 그 자리에서 값을 받는다. 받은 닢을 돌려준다 */
export function turnInGoods(id: string): number {
  const q = boardPapers().find((o) => o.id === id);
  if (!q?.goods || whyNot(q) || !giveGoods(q.goods)) return 0;
  lordH.money -= q.pay;
  lordH.dailySpent = (lordH.dailySpent ?? 0) + q.pay;
  G.money += q.pay;
  return q.pay;
}

/** 이 사람에게 건넬 꾸러미를 들고 있으면 그 이름 (player/actions.ts 말 걸기) */
export function parcelFor(n: Npc): string | null {
  const t = G.questBoard?.taken;
  return t?.food && !t.won && receivesFood(t.food, n) ? foodText(t.food) : null;
}
export function handParcel(n: Npc): boolean {
  const t = G.questBoard?.taken;
  if (!t?.food || !parcelFor(n)) return false;
  handFood(t.food, n);
  if (G.questErrands?.food?.id === t.id) G.questErrands.food = undefined; // 이미 나른 종이는 다시 붙지 않는다
  questWon(t.id);
  return true;
}

type Taken = NonNullable<QuestBoard['taken']>;
const mateShare = (t: Taken) => Math.floor(t.pay / ((t.with?.length ?? 0) + 1));
/** 주인공 몫: 나간 사람 수로 똑같이 나누고 남은 닢까지 */
export const playerShare = (t: Taken) => t.pay - mateShare(t) * (t.with?.length ?? 0);

/** 품삯을 받을 때 난이도만큼 경험이 쌓인다 (rules/experience.ts) */
function learn(id: string, job?: string, arm?: boolean) {
  for (const as of arm ? [job, ARM_JOB] : [job]) {
    const got = gainExp(P, questOf(id)?.skulls ?? 0, as);
    if (got) log(got);
  }
}

/** 이긴 의뢰의 품삯을 받는다. 제 몫으로 받은 닢을 돌려준다 */
export function collectPay(): number {
  const t = G.questBoard?.taken;
  if (!t?.won) return 0;
  const mine = playerShare(t), share = mateShare(t);
  G.money += mine;
  for (const m of t.with ?? []) payShare(m.id, m.home, share);
  lordH.dailySpent = (lordH.dailySpent ?? 0) + t.pay;
  if (tutorialQuest(t.id)) endTutorial();
  learn(t.id, t.job, t.arm);
  G.questBoard = null;
  return mine;
}

/** 맡은 의뢰를 놓는다. 떼어 둔 품삯은 금고로 돌아간다. 이긴 뒤에는 놓지 못한다 */
export function dropQuest(): boolean {
  const t = G.questBoard?.taken;
  if (!t || t.won) return false;
  lordH.money += t.pay + (t.food?.cost ?? 0);
  if (t.food) returnFood(t.food);
  G.questBoard = null;
  return true;
}

/** 주인공이 그 자리의 싸움에서 이겼다 (combat/duel.ts, combat/combat.ts). 주인공이나 라그나가 맡은 의뢰였으면 true */
export function questWon(id: string | undefined): boolean {
  const t = G.questBoard?.taken, mine = !!t && !t.won && t.id === id;
  const lone = CLAIM?.loner && G.loneTrip?.day === dayOf() && G.loneTrip.id === id && !G.loneTrip.result ? G.loneTrip : null;
  if (lone) { // 라그나가 맡은 자리에서 함께 싸웠다. 떼어 둔 품삯은 마지막으로 죽인 사람이 받는다
    const coins = lone.pay;
    lone.pay = 0;
    lone.result = 'won';
    lordH.dailySpent = (lordH.dailySpent ?? 0) + coins;
    if (CLAIM!.killer) {
      hand(CLAIM!.killer, coins);
      CLAIM!.teach?.(questOf(lone.id)?.skulls ?? 0, CLAIM!.killer);
    }
    else {
      G.money += coins;
      log(`마지막 숨통을 끊은 것은 이쪽이다. 라그나가 의뢰 품삯 ${coins}닢을 던져 준다.`);
      learn(lone.id, undefined, CLAIM!.arm);
    }
  }
  if (!mine) return !!lone;
  if (CLAIM?.loner && CLAIM.killer) {
    hand(CLAIM.killer, t.pay);
    CLAIM.teach?.(questOf(t.id)?.skulls ?? 0, CLAIM.killer);
    lordH.dailySpent = (lordH.dailySpent ?? 0) + t.pay;
    G.questBoard = null;
    return true;
  }
  t.won = true;
  t.job = jobNow(P); // 이길 때 쥔 무기의 직업이 배운다. 품삯을 받기 전에 바꿔 들어도 같다
  if (CLAIM?.arm) t.arm = true;
  if (CLAIM && !CLAIM.loner && !tutorialQuest(t.id)) CLAIM.teach?.(questOf(t.id)?.skulls ?? 0); // 함께 싸운 주민은 이긴 자리에서 바로 배운다
  if (CLAIM && !CLAIM.loner && CLAIM.mates.length && !tutorialQuest(t.id)) t.with = CLAIM.mates.map((n) => ({ id: n.id, home: B.indexOf(n.home) }));
  log(`맡은 의뢰를 마쳤다. 중앙 여관 게시판에서 품삯 ${playerShare(t)}닢을 받을 수 있다.`);
  return true;
}
function hand(n: Npc, coins: number) {
  payShare(n.id, B.indexOf(n.home), coins);
  log(`마지막 숨통을 끊은 것은 ${n.name}. 의뢰 품삯 ${coins}닢도 그쪽 몫이다.`);
  if (n.loner) log(`${n.name}: “${LONER_CLAIM}”`);
}

/** 지금 정리하는 싸움에 함께 선 사람들. killer = 마지막으로 죽인 사람 (주인공이거나 저절로 죽었으면 null) */
interface Claim {
  mates: Npc[];
  loner: boolean;
  killer: Npc | null;
  /** 주인공이 깨어난 오른팔로 싸웠다 */
  arm?: boolean;
  /** 함께 싸운 주민(only가 있으면 그 사람만)에게 난이도만큼 경험을 쌓아 준다 */
  teach?: (points: number, only?: Npc) => void;
}
let CLAIM: Claim | null = null;
/** 이 싸움의 뒷정리 동안 품삯을 누구와 나눌지 알려 준다 (combat/duel.ts finishRow) */
export function withClaim(claim: Claim, settle: () => void) {
  CLAIM = claim;
  try { settle(); } finally { CLAIM = null; }
}
export const forestKingWon = () => questWon(KING);

/** 숲의 왕을 빼 둔 동안 옛 저장에서 치운다 (save.ts loadGame). 맡은 의뢰는 놓은 것과 같고, 이미 이긴 의뢰의 품삯은 그대로 받는다 */
export function clearForestKing() {
  if (STORY.forestKing) return;
  G.foes = G.foes.filter((f) => !f.forestKing);
  if (G.partyTale?.id === KING) G.partyTale = undefined;
  if (G.questBoard?.taken?.id === KING) dropQuest();
}

/** 자정 (world.ts): 기한이 지난 의뢰는 없던 일이 된다. 이긴 의뢰의 품삯은 언제든 받는다 */
export function questMidnight() {
  const t = G.questBoard?.taken, name = t && questOf(t.id)?.name;
  if (t && tutorialQuest(t.id)) t.until = Math.max(t.until, dayOf()); // 길잡이의 의뢰는 기한이 없다
  if (t && !t.won && dayOf() > t.until && dropQuest()) log(`${name ?? '맡은'} 의뢰의 기한이 지났다.`);
  pinErrands(); // 돌아온 꾸러미까지 센 다음에 고른다
}

/** [목표]의 서브 목표 (ui/objective.ts) */
export function questObjective(): { title: string; next: string; detail?: string } | null {
  const t = G.questBoard?.taken, q = t && questOf(t.id);
  if (!q || P.gone) return null;
  const left = t.until - dayOf(), when = tutorialQuest(t.id) ? '' : left <= 0 ? ' (오늘까지)' : ` (${left}일 남음)`;
  return t.won
    ? { title: `의뢰: ${q.name}`, next: `중앙 여관 게시판에서 품삯 ${playerShare(t)}닢 받기` }
    : { title: `의뢰: ${q.name}`, next: q.food ? `${q.where} 사람에게 ${q.foes} 건네기${when}` : `가을빛 구릉 ${q.where}에서 ${q.foes} 쓰러뜨리기${when}`, detail: q.desc };
}
