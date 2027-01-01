// 가구, 머리 위 아이콘, 사람, 적, 핵 그림.
//
// 사람: Minifantasy "A Myriad of NPCs" 조각을 겹쳐 만든다 (몸 → 바지 → 신발 → 옷 → 장갑 → 머리 → 수염 → 모자).
//       조각 그림은 처음 필요할 때 불러오므로, 다 불러오기 전에는 null을 돌려준다 (그 프레임엔 안 그린다).
// 적:   짐승·괴물 시트를 쓰고, 뒤틀린 자는 재질 색으로 물들인다.
// 사람과 적은 모두 Anim(가만히 + 걷기 시트)으로 만들어 drawUnit()으로 그린다.

import { outOfSight } from '../map/cellars';
import { CB } from '../combat/combat';
import type { Body, CarryBundle, Foe, Item, Npc, PlacedMachine, Player, RGB } from '../core/types';
import prophetUrl from '../../../art/bosses/eye-prophet-idle.png';
import glassUrl from '../../../art/bosses/glass-fingers-idle.png';
import knightUrl from '../../../art/bosses/obsidian-knight-bow-idle.png';
import armorLowUrl from '../../../art/bosses/empty-armor-low-idle.png';
import armorMidUrl from '../../../art/bosses/empty-armor-mid-idle.png';
import armorTallUrl from '../../../art/bosses/empty-armor-tall-idle.png';
import squireUrl from '../../../art/bosses/banner-squire-idle.png';
import houndUrl from '../../../art/bosses/obsidian-hound-idle.png';
import verdictUrl from '../../../art/bosses/verdict-hand-idle.png';
import { BOSS_LOOKS, bossFrame, bossOf, type BossLook, type BossName } from './bossArt';
import { BEAST_LOOKS, BEAST_ROW, beastDyed, beastFrame, beastTone, drawBeast, foeBeast, type BeastLook, type BeastName } from './manaBeast';
import { darkCreatureTone, twistedSheetName } from '../battle/foeArt';
import { roadPackById } from '../map/southwestRoadPacks';
import { PLACEABLES } from '../player/placeables';
import type { attackPose } from '../combat/effects';
import { CROPS } from '../map/crops';
import { B, bidA, vari } from '../map/map';
import { P } from '../player/player';
import { isClara, isClaraFriend, storyAppearance } from '../prologue/appearance';
import { spriteRegion } from '../ui/assets';
import { glowStep, itemSpriteName } from '../ui/itemIcons';
import { HERO_CELL, HERO_IDLE_N, HERO_TALL, HERO_WALK_N, HERO_X, HERO_Y, heroSheet } from './heroArt';
import { hardUp } from '../rules/hardship';
import { chatPartner } from '../units/chat';
import { MAT_COLOR } from '../units/people';
import { activeSpeech, playerRemarkFacing } from '../units/speech';
import { manaArt, manaCarry, manaOn } from './mana';
import { LAKE_LOOKS } from './manaLake';
import { type Doll, type Who, drawDoll, lookOf, lyingPic, manaAnim, nearestTone, type Pose } from './manaPeople';
import { stage } from './stage';
import { type Rect, SHEET, bbox, canvas, cut, darken, loadImg, recolor, tint, toCanvas } from './world';

// ───────── 가구 ─────────
// Minifantasy 소품 시트 { sheet, rect } (칸보다 크면 칸 아래 가운데에 맞춰 세운다)
type FurnSpec = { sheet: string; rect: Rect };
const FURN_R: Record<number, FurnSpec[]> = {
  1: [{ sheet: 'cityProps', rect: [179, 112, 13, 16] }, { sheet: 'cityProps', rect: [224, 112, 13, 16] }], // 침대 (Medieval City, 회갈색 이불을 집마다 물들인다)
  2: [{ sheet: 'townsProps', rect: [162, 133, 12, 10] }], // 화로
  3: [{ sheet: 'cityProps', rect: [371, 171, 10, 11] }], // 식탁 (Medieval City 둥근 나무 탁자)
  4: [{ sheet: 'townsProps', rect: [144, 212, 16, 12] }], // 책상 (학교)
  5: [{ sheet: 'townsProps', rect: [45, 361, 11, 15] }], // 기둥의 큰 침대
  6: [{ sheet: 'townsProps', rect: [113, 125, 15, 14] }], // 무기 걸이 (경비 초소)
  7: [{ sheet: 'townsProps', rect: [8, 347, 16, 8] }], // 간이침대
  8: [
    { sheet: 'townsProps', rect: [34, 244, 11, 15] },
    { sheet: 'townsProps', rect: [50, 244, 11, 15] },
    { sheet: 'townsProps', rect: [66, 244, 11, 15] },
  ], // 찬장
  9: [
    { sheet: 'townsProps', rect: [121, 369, 6, 6] },
    { sheet: 'cityProps', rect: [185, 175, 6, 9] },
  ], // 의자
  10: [
    { sheet: 'townsProps', rect: [36, 51, 9, 12] },
    { sheet: 'townsProps', rect: [49, 52, 7, 11] },
    { sheet: 'townsProps', rect: [58, 54, 5, 9] },
  ], // 꽃 화분
  11: [
    { sheet: 'towns2Props', rect: [10, 11, 27, 9] },
    { sheet: 'towns2Props', rect: [10, 27, 19, 9] },
    { sheet: 'towns2Props', rect: [10, 43, 12, 9] },
  ], // 가죽 소파·안락의자
  12: [
    { sheet: 'cityProps', rect: [216, 21, 16, 16] },
    { sheet: 'cityProps', rect: [240, 21, 16, 16] },
    { sheet: 'cityProps', rect: [264, 21, 16, 16] },
  ], // 옷장
  13: [
    { sheet: 'cityProps', rect: [346, 170, 12, 13] },
    { sheet: 'cityProps', rect: [320, 168, 16, 17] },
  ], // 둥근 식탁
  14: [
    { sheet: 'townsProps', rect: [75, 227, 11, 11] },
    { sheet: 'townsProps', rect: [91, 227, 11, 11] },
    { sheet: 'townsProps', rect: [107, 227, 11, 11] },
    { sheet: 'townsProps', rect: [123, 227, 11, 11] },
  ], // 음식 차려진 식탁
  15: [
    { sheet: 'blacksmithProps', rect: [39, 5, 18, 25] },
    { sheet: 'townsProps', rect: [35, 120, 18, 24] },
  ], // 용광로
  16: [
    { sheet: 'blacksmithProps', rect: [10, 16, 12, 10] },
    { sheet: 'townsProps', rect: [147, 136, 10, 7] },
  ], // 모루
  17: [
    { sheet: 'towns2Props', rect: [232, 39, 6, 9] },
    { sheet: 'towns2Props', rect: [248, 39, 7, 9] },
  ], // 곡식 자루
  18: [
    { sheet: 'towns2Props', rect: [184, 12, 15, 9] },
    { sheet: 'towns2Props', rect: [164, 4, 8, 17] },
  ], // 욕조
  19: [{ sheet: 'cityProps', rect: [321, 6, 22, 34] }], // 석조 벽난로
  20: [
    { sheet: 'townsProps', rect: [128, 340, 16, 15] },
    { sheet: 'townsProps', rect: [200, 340, 16, 15] },
    { sheet: 'townsProps', rect: [104, 343, 16, 12] },
  ], // 책장
  21: [
    { sheet: 'cityProps', rect: [200, 93, 16, 11] },
    { sheet: 'cityProps', rect: [264, 93, 16, 11] },
  ], // 상자
  22: [{ sheet: 'townsProps', rect: [12, 164, 19, 12] }], // 작업대
  23: [
    { sheet: 'cityProps', rect: [17, 64, 14, 8] },
    { sheet: 'cityProps', rect: [33, 64, 14, 8] },
  ], // 꽃 상자
  24: [
    { sheet: 'cityProps', rect: [271, 167, 16, 17] },
    { sheet: 'cityProps', rect: [295, 167, 16, 17] },
  ], // 여관 주점 카운터
  25: [
    { sheet: 'cityProps', rect: [368, 171, 12, 13] },
    { sheet: 'cityProps', rect: [15, 62, 16, 10] },
  ], // 오크통·나무 상자
  26: [{ sheet: 'kitchenProps', rect: [1, 4, 11, 18] }], // 부뚜막 화덕
  27: [{ sheet: 'kitchenProps', rect: [12, 21, 16, 8] }], // 주방 음식 조리대
  28: [{ sheet: 'tailorProps', rect: [36, 6, 24, 18] }], // 베틀
  29: [{ sheet: 'tailorProps', rect: [7, 9, 17, 15] }], // 물레
  30: [{ sheet: 'woodworkProps', rect: [135, 13, 21, 14] }], // 목공 작업대
  31: [{ sheet: 'alcProps', rect: [2, 10, 27, 16] }], // 약초·연금 조제대
  32: [{ sheet: 'blacksmithProps', rect: [70, 16, 7, 10] }], // 담금질 물통
  33: [
    { sheet: 'blacksmithProps', rect: [3, 36, 13, 12] },
    { sheet: 'blacksmithProps', rect: [19, 36, 13, 12] },
  ], // 방패·장비 거치대
  34: [
    { sheet: 'castleProps', rect: [72, 204, 8, 12] },
    { sheet: 'castleProps', rect: [88, 204, 8, 12] },
    { sheet: 'castleProps', rect: [104, 204, 8, 12] },
    { sheet: 'castleProps', rect: [120, 204, 8, 12] },
  ], // 갑옷 받침 (투구 쓴 갑옷 한 벌)
  35: [{ sheet: 'dwarfProps', rect: [384, 179, 16, 13] }], // 톱니·도면 작업대
  36: [{ sheet: 'dwarfEngine', rect: [8, 60, 8, 33] }], // 세로 피스톤 증기 기관 (한 칸 폭, 벽난로만큼 높다)
};
/**
 * 마법사 저택은 바깥 그림과 같은 Wizards Academy 소품으로 갈아입힌다.
 * 자리·종류(막힘 여부)는 그대로, 그림만 바뀐다. 여기 없는 종류는 FURN_R을 쓴다.
 */
const WIZ_R: Record<number, FurnSpec[]> = {
  2: [{ sheet: 'wizProps', rect: [562, 330, 12, 13] }], // 화로 → 초록 물약 솥
  8: [{ sheet: 'wizProps', rect: [536, 421, 16, 25] }, { sheet: 'wizProps', rect: [558, 421, 12, 25] }], // 찬장 → 높은 책장
  10: [
    { sheet: 'wizProps', rect: [536, 334, 8, 10] },
    { sheet: 'wizProps', rect: [536, 349, 8, 11] },
    { sheet: 'wizProps', rect: [537, 366, 7, 10] },
    { sheet: 'wizProps', rect: [536, 380, 7, 12] },
  ], // 화분 → 약초 화분
  12: [{ sheet: 'wizProps', rect: [536, 421, 16, 25] }], // 옷장 → 높은 책장
  20: [{ sheet: 'wizProps', rect: [456, 445, 16, 17] }, { sheet: 'wizProps', rect: [478, 445, 12, 17] }], // 책장
  26: [{ sheet: 'wizProps', rect: [562, 362, 12, 13] }], // 부엌 화덕 → 붉은 물약 솥
  31: [{ sheet: 'wizProps', rect: [562, 346, 12, 13] }, { sheet: 'wizProps', rect: [562, 378, 12, 13] }], // 연금술대 → 솥
};
const furnCache: Record<string, HTMLCanvasElement> = {};

/** 침대 이불(빨간 부분)을 집마다 다른 색으로 */
const blanket = (c: HTMLCanvasElement, col: RGB) =>
  recolor(c, (r, g, b) => (r > 120 && r > g * 1.5 && r > b * 1.3 ? [col[0] * (r / 190), col[1] * (r / 190), col[2] * (r / 190)] : null));

/** 나란히 놓인 침대 두 칸을 한 장으로 그리는 가로 침대 (15×13, 두 칸 16픽셀 안에 들어간다) */
const WIDE_BED: Record<number, FurnSpec> = {
  1: { sheet: 'cityProps', rect: [200, 140, 16, 14] }, // Medieval City 2인 침대
  5: { sheet: 'townsProps', rect: [97, 361, 15, 13] },
};

/** Medieval City 침대의 회갈색 이불(나무 틀·흰 베개 제외)을 집 이불 색으로 */
const cityBlanket = (c: HTMLCanvasElement, col: RGB) =>
  recolor(c, (r, g, b) => (r > 100 && r < 200 && r - b < 60 && g > b ? [col[0] * (r / 135), col[1] * (r / 135), col[2] * (r / 135)] : null));

/**
 * 가구 그림. 침대 이불은 집마다 색이 다르다 (i = 칸 번호로 어느 집인지 찾는다).
 * wide = 침대 두 칸을 가로 침대 하나로 그릴 때
 */
export function furnImg(type: number, i: number, wide = false): HTMLCanvasElement {
  const b = bidA[i];
  const bl = (b >= 0 && B[b].blanket) || [150, 60, 50];
  const wiz = b >= 0 && B[b].name === '마법사 저택' && !!WIZ_R[type];
  const list = wiz ? WIZ_R[type] : FURN_R[type];
  const varIdx = list && !wide ? vari[i] % list.length : 0;
  const key = type + '|' + varIdx + '|' + bl + (wide ? 'w' : '') + (wiz ? 'z' : '');
  if (furnCache[key]) return furnCache[key];
  const spec = wide ? WIDE_BED[type] : list[varIdx];
  let c = cut(spec.sheet, spec.rect);
  if (type === 1 || type === 5) c = spec.sheet === 'cityProps' ? cityBlanket(c, bl as RGB) : blanket(c, bl as RGB);
  return (furnCache[key] = c);
}

// ───────── 머리 위 아이콘 (지금 하는 일) ─────────
const ICON_ROWS: Record<string, string[]> = {
  Z: ['wwww..', '...w..', '..w...', '.w....', 'wwww..', '......'],
  HOE: ['....b.', '...bb.', '..w...', '.w....', 'w.....', '......'],
  COIN: ['.yyy..', 'yyYyy.', 'yYyYy.', 'yyYyy.', '.yyy..', '......'],
  SPEAR: ['.....s', '....s.', '...w..', '..w...', '.w....', 'w.....'],
  BOOK: ['......', 'bbbbb.', 'bwbwb.', 'bwbwb.', 'bbbbb.', '......'],
  CART: ['......', 'bbbbb.', 'bgggb.', 'bbbbb.', '.o.o..', '......'],
  DROP: ['..c...', '.ccc..', 'ccccc.', 'ccwcc.', '.ccc..', '......'],
  FLAME: ['..r...', '.ro...', '.roo..', 'rooor.', '.rrr..', '......'],
  SWORD: ['.....s', '....s.', '...s..', 'h.s...', '.h....', 'h.h...'],
  EXCL: ['..r...', '..r...', '..r...', '......', '..r...', '......'],
  SUN: ['.y.y..', '..y...', 'yyyyy.', '..y...', '.y.y..', '......'],
  BAG: ['..b...', '.b.b..', 'bbbbb.', 'bbbbb.', 'bbbbb.', '......'],
  DOTS: ['......', '......', '......', 'w.w.w.', '......', '......'],
  CROSS: ['..r...', '..r...', 'rrrrr.', '..r...', '..r...', '......'],
  BARS: ['s.s.s.', 's.s.s.', 's.s.s.', 's.s.s.', 's.s.s.', '......'],
  SPARK: ['..g...', 'g.g.g.', '.ggg..', 'g.g.g.', '..g...', '......'],
  CHAT: ['wwwww.', 'w...w.', 'wwwww.', '.w....', '......', '......'],
  EYE: ['......', '.www..', 'wwkww.', '.www..', '......', '......'],
  Q: ['.www..', '....w.', '..ww..', '......', '..w...', '......'],
};
const ICON_PAL: Record<string, string> = { w: '#f2eee4', b: '#8a6a4a', y: '#e8c040', Y: '#fff0a0', s: '#c8c8d0', g: '#90e070', c: '#70b8f0', r: '#e05040', o: '#ffb050', h: '#6a5038', k: '#202020' };

/** 글자 그림(한 줄 = 한 픽셀 줄)을 캔버스로. '.'는 투명 */
function fromRows(rows: string[], pal: Record<string, string>): HTMLCanvasElement {
  const [c, g] = canvas(rows[0].length, rows.length);
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      const col = pal[r[x]];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  });
  return c;
}

/** 6×6 아이콘 그림들 */
export const ICONS: Record<string, HTMLCanvasElement> = {};
export function initIcons() {
  for (const k in ICON_ROWS) ICONS[k] = fromRows(ICON_ROWS[k], ICON_PAL);
}

/** 일과 key → 아이콘 */
const KEY_ICON: Record<string, string> = {
  sleep: 'Z', cvs: 'Z', f1: 'HOE', f2: 'HOE', labor: 'HOE', deliver: 'BAG', carryHome: 'BAG', c1: 'CART', c2: 'CART', w1: 'DROP', w2: 'DROP', sell: 'COIN', cvt: 'COIN',
  sellCrop: 'COIN', buySeed: 'BAG', buyFood: 'BAG', reclaimFood: 'BAG',
  patrol: 'SPEAR', gate: 'SPEAR', rep: 'SPEAR', rep2: 'SPEAR', cv: 'SPEAR', hunt: 'SPEAR', teach: 'BOOK', study: 'BOOK',
  depot: 'FLAME', round: 'FLAME', transform: 'SPARK', idle: 'DOTS', wait: 'DOTS', fight: 'SWORD', flee: 'EXCL', flee2: 'EXCL',
  noon: 'SUN', eve: 'CHAT', judg: 'EYE', jail: 'BARS', hurt: 'CROSS', exitW: 'BAG', leave: 'BAG', heir: 'EYE', porch: 'EYE',
  // 쉬는 시간에 성향으로 고른 일 (units/leisure.ts)과 비상 반응 (units/npcAI.ts)
  visit: 'CHAT', tavern: 'CHAT', care: 'BAG', tell: 'EYE', wary: 'EYE', gaze: 'DOTS', lock: 'BARS', book: 'BOOK', scrounge: 'EXCL', borrow: 'COIN', alarm: 'EXCL',
  mood: 'EXCL',
  withdraw: 'DOTS', // 트라우마로 집에 틀어박혔다 (units/coping.ts)
  corpse: 'CART', // 시신을 거두러 가거나 끌고 간다 (map/corpses.ts)
  peddle: 'CART',
  roadHurt: 'CROSS',
  roadAid: 'BAG',
  feedKin: 'BAG',
  square: 'CHAT', // 광장·여관 앞마당에 나가 사람들과 어울린다 (units/leisure.ts)
};
export function iconFor(n: Npc): string | undefined {
  if (n.transforming) return 'SPARK';
  if (n.fugitive) return 'EXCL';
  const ic = KEY_ICON[n.key ?? ''];
  // 걸어가는 중에는 Z(수면) 말풍선을 띄우지 않는다
  if (ic === 'Z' && n.path.length > 0) return undefined;
  return ic;
}

export type EmotionKey =
  | 'happy' | 'sweat' | 'sleepy' | 'sad' | 'fear'
  | 'shock' | 'angry' | 'ko' | 'cry' | 'love' | 'music' | 'dots';

/** _Emotions.png(가로 9칸 × 세로 6칸)의 8×8 아이콘 [row, col] → (8 + col*16, 8 + row*16) */
export const EMOTION_COORDS: Record<EmotionKey, [number, number]> = {
  happy: [0, 0],
  sweat: [0, 2],
  sleepy: [1, 8],
  sad: [2, 0],
  fear: [2, 3],
  shock: [3, 4],
  angry: [3, 5],
  ko: [4, 2],
  cry: [5, 4],
  love: [5, 6],
  music: [5, 7],
  dots: [5, 8],
};

export type BubbleContent =
  | { kind: 'emotion'; emotion: EmotionKey; tag?: string }
  | { kind: 'icon'; icon: string; tag?: string };

const EMOTION_TAG: Partial<Record<EmotionKey, string>> = {
  shock: '비상!',
  fear: '겁먹음',
  angry: '다툼!',
  sweat: '긴장',
  cry: '울음',
  ko: '쓰러짐',
  sad: '아픔',
  sleepy: '수면',
  love: '호감',
  music: '여관',
  happy: '기쁨',
};

const EMOTION_ROWS: Record<EmotionKey, string[]> = {
  angry: ['r....r', '.r..r.', '..rr..', '..rr..', '.r..r.', 'r....r'],
  shock: ['..yy..', '..yy..', '..yy..', '......', '..yy..', '......'],
  fear: ['..cc..', '..cc..', '..cc..', '......', '..cc..', '......'],
  sweat: ['...c..', '..cc..', '.cccc.', '.cccc.', '..cc..', '......'],
  cry: ['.c..c.', '.c..c.', 'cc..cc', 'c....c', '......', '......'],
  sad: ['......', '.k..k.', '......', '..kk..', '.k..k.', '......'],
  ko: ['k....k', '.k..k.', '..kk..', '.k..k.', 'k....k', '......'],
  sleepy: ['sssss.', '...s..', '..s...', '.s....', 'sssss.', '......'],
  love: ['.r..r.', 'rrrrrr', 'rrrrrr', '.rrrr.', '..rr..', '......'],
  music: ['..ss..', '..s.s.', '..s...', '.ss...', 'ss....', '......'],
  happy: ['......', '.k..k.', 'k....k', '......', '.kkkk.', '......'],
  dots: ['......', '......', 'k.kk.k', '......', '......', '......'],
};

const emotionFallbackCache: Partial<Record<EmotionKey, HTMLCanvasElement>> = {};
export function emotionFallbackImg(e: EmotionKey): HTMLCanvasElement {
  return (emotionFallbackCache[e] ??= fromRows(EMOTION_ROWS[e], ICON_PAL));
}

const ANIMAL_FOE_KINDS = new Set(['dog', 'beast', 'sixleg', 'bear', 'snake', 'moose', 'fox', 'badger', 'squirrel', 'shark', 'kraken', 'tentacle', 'frogfolk', 'dolphin', 'otter']);
// 불꽃(보온석 관리인 순회 depot·round)은 늘 떠 있어 거슬린다는 사용자 요청으로 뺐다 (2026-12-12)
const URGENT_ICONS = new Set(['SPARK', 'EXCL', 'CROSS', 'BARS', 'SWORD']);

/** 주민이 지금 느끼는 것. 몸짓(render/feelings.ts)은 늘 이것을 따르고, 말풍선은 npcBubbleOf가 고른 것만 뜬다 */
export function npcMoodOf(n: Npc, nowMins = 0, nowMs = 0): BubbleContent | null {
  const e = (emotion: EmotionKey): BubbleContent => ({ kind: 'emotion', emotion, tag: EMOTION_TAG[emotion] });
  if (n.body.몸통.hp <= 0 || n.body.머리.hp <= 0) return e('ko');
  const speech = activeSpeech(n, nowMins);
  if (speech?.kind === 'alarm' || n.alarm === 'foe' || n.alarm === 'tw' || n.key === 'alarm') return e('shock');
  if (n.alarm === 'corpse' || n.key === 'flee' || n.key === 'flee2' || ((n.scaredUntil ?? 0) > nowMins && n.path.length > 0)) {
    return e('fear');
  }
  const drama = n.dramaState && n.dramaState.until > nowMins ? n.dramaState.kind : undefined;
  if ((speech?.kind === 'event' && speech.emotion === 'angry') || drama === 'brawl' || drama === 'quarrel' || drama === 'confront' || drama === 'jealous') return e('angry');
  if (drama === 'sided') return e('shock');
  if (n.attitude === '적대' || n.key === 'fight' || n.chaseP) return e('angry');
  // 마주 서서 하는 사과·화해도 보통 이야기에 묻히지 않는다
  if (drama === 'avoid') return { kind: 'emotion', emotion: 'sweat', tag: '외면' }; // 원한·겁 있는 상대를 피해 비켜섬 (village/socialDrama.ts maybeAvoid)
  if (drama === 'apology' || drama === 'leaked') return e('sweat');
  if (drama === 'reconcile') return e('happy');
  const partner = chatPartner(n);
  if (partner) {
    const firstSpeaker = Math.floor(nowMs / 1000) % 2 === 0;
    return (n.id < partner.id) === firstSpeaker ? e('dots') : null;
  }
  if (speech?.inPassing) return e('dots');
  if (speech?.kind === 'remark' && playerRemarkFacing(n, P, nowMins)) return e('dots');
  if (n.transforming || n.key === 'transform') return { kind: 'emotion', emotion: 'sweat', tag: '몸 바꾸기' };
  if ((n.trauma ?? 0) >= 65 || n.key === 'withdraw') return e('cry');
  if (n.key === 'hurt' || n.body.몸통.hp < n.body.몸통.max * 0.45) return e('sad');
  if ((n.key === 'sleep' || n.key === 'cvs') && n.path.length === 0) return e('sleepy');
  if (!n.outsider && hardUp(n.home)) return e('sad'); // 굶거나 보온석이 없는 집 사람 (units/mood.ts 살림 걱정과 같은 자리)
  if ((n.life?.romance.stage === '연인' && (n.bond ?? 0) >= 35) || n.key === 'care') return e('love');
  if (n.key === 'tavern') return e('music');
  if ((n.key === 'eve' || n.key === 'visit' || n.key === 'square') && (n.bond ?? 0) >= 25) return e('happy');

  const ic = iconFor(n);
  if (ic && URGENT_ICONS.has(ic) && n.key !== 'lock') { // 저녁에 제 집 문을 잠근 사람은 갇힌 것이 아니다
    const tag = ic === 'SPARK' ? '몸 바꾸기' : ic === 'EXCL' ? '주의' : ic === 'CROSS' ? '치료' : ic === 'SWORD' ? '전투' : undefined;
    return { kind: 'icon', icon: ic, tag };
  }
  return null;
}

/** 늘 이어지는 마음. 몸짓만 하고 말풍선은 띄우지 않는다 */
const QUIET_EMOTIONS: ReadonlySet<EmotionKey> = new Set(['cry', 'sad', 'love', 'music', 'happy', 'dots']);
/** 순간의 다툼·사과·화해를 뺀 사람. 그 순간은 render/moments.ts가 잠깐만 띄운다 */
function withoutMoment(n: Npc, nowMins: number): Npc {
  const brawling = n.dramaState?.kind === 'brawl' && n.dramaState.until > nowMins;
  if (brawling || (!n.dramaState && n.speech?.emotion !== 'angry')) return n;
  return { ...n, dramaState: undefined, speech: n.speech?.kind === 'event' && n.speech.emotion === 'angry' ? undefined : n.speech };
}
/**
 * 끝날 때까지 뜨는 말풍선. 뜨면 "저 사람에게 무슨 일이 있다"는 뜻이라, 평소 이야기·여관의 흥·오래 가는 걱정에는 띄우지 않는다 (2026-12-28 사용자 결정).
 * 뜨는 것: 쓰러짐·비상·겁·주먹다짐·적대·몸 바꾸기·수면, 길에서 다친 사람, 주인공에게 먼저 건네는 말. 방금 생긴 일은 render/moments.ts가 잠깐 띄운다.
 */
export function npcBubbleOf(n: Npc, nowMins = 0, nowMs = 0): BubbleContent | null {
  const mood = npcMoodOf(withoutMoment(n, nowMins), nowMins, nowMs);
  if (!mood) return null;
  if (mood.kind === 'icon') return mood.icon === 'BARS' ? null : mood;
  if (!QUIET_EMOTIONS.has(mood.emotion)) return mood;
  return mood.emotion === 'dots' && playerRemarkFacing(n, P, nowMins) ? mood : null;
}

/** 적 머리 위 말풍선 내용 (동물 제외, 인간·뒤틀린 적의 명확한 상태만 표시) */
export function foeBubbleOf(f: Foe, nowMins = 0): BubbleContent | null {
  if (outOfSight(f) || ANIMAL_FOE_KINDS.has(f.kind)) return null;
  const e = (emotion: EmotionKey): BubbleContent => ({ kind: 'emotion', emotion, tag: EMOTION_TAG[emotion] });
  if (f.sleep > 0) return e('sleepy');
  if (f.fleeing) return e('fear');
  if ((f.calmUntil ?? 0) > nowMins || f.follow || (f.needTier ?? 0) >= 3) return e('love');
  if (CB?.fighters.some((fighter) => fighter.ref === f) && f.hp <= f.max * 0.4) return e('sweat');
  if ((f.chaseUntil ?? 0) > nowMins || f.provoked) return e('angry');
  return null;
}

// ───────── 움직이는 그림 (사람·적 공통) ─────────

/** 가만히 있을 때와 걸을 때의 시트. 프레임은 32×32, 4줄(방향) */
export interface Anim {
  attack?: HTMLCanvasElement;
  idle: HTMLCanvasElement;
  walk: HTMLCanvasElement;
  idleN: number; // 가만히 프레임 수
  walkN: number; // 걷기 프레임 수
  foot: number; // 프레임 안에서 발끝 y
  top: number; // 프레임 안에서 머리 꼭대기 y (체력바 높이 계산)
  cx: number; // 프레임 안에서 몸 가운데 x
  icon: HTMLCanvasElement; // 12×12 얼굴 (전투 순서 표시줄)
  /** 고개를 돌려 둘러보는 프레임을 뺀 가만히 프레임 (마주보고 이야기할 때 쓴다) */
  calm: number[];
  /** 네 방향 그림의 한 장면 크기. 있으면 줄이 아래·위·왼쪽·오른쪽이고, 점이 보통 그림의 절반 크기다 (시험판 주인공) */
  cell?: number;
  /** Mana Seed 시험판 사람. 있으면 위 시트 대신 render/manaPeople.ts drawDoll로 그린다 */
  doll?: Doll;
  /** 16점 짐승·뒤틀린 자 (render/manaBeast.ts). idle이 그 한 마리의 시트다 */
  beast?: BeastLook;
  /** 새로 그린 큰 보스 (render/bossArt.ts). 위 줄은 왼쪽, 아래 줄은 오른쪽을 본다 */
  boss?: BossLook;
}

const FR = 32;
/** 의자에 앉은 사람의 다리를 자르는 높이(그림 픽셀). 여관 의자 그림(8픽셀 높이)의 앉는 판과 다리가 아래로 보이는 값을 화면 견본으로 골랐다 */
export const SIT_CUT = 3;

/** 시트 두 장으로 Anim을 만든다 (발 위치와 아이콘은 첫 프레임에서 잰다) */
function makeAnim(idle: HTMLCanvasElement, walk: HTMLCanvasElement): Anim {
  const bb = bbox(idle, [0, 0, FR, FR]) ?? [12, 11, 18, 18];
  const cx = Math.round((bb[0] + bb[2]) / 2);
  const cy = Math.round((bb[1] + bb[3]) / 2);
  const [icon, g] = canvas(12, 12);
  g.drawImage(idle, cx - 6, cy - 6, 12, 12, 0, 0, 12, 12);
  const idleN = Math.max(1, idle.width / FR);
  return { idle, walk, idleN, walkN: Math.max(1, walk.width / FR), foot: bb[3], top: bb[1], cx, icon, calm: calmFrames(idle, idleN) };
}

/**
 * 가만히 시트에서 고개를 옆으로 돌리는 프레임을 뺀 번호들.
 * Minifantasy 주민 시트는 16프레임 가운데 8~10번이 고개를 돌려 둘러보는 동작이다(머리가 20칸 넘게 바뀐다).
 * 숨쉬기·눈 깜빡임은 첫 프레임과 몇 칸만 다르므로, 줄마다 첫 프레임과 다른 칸 수가 보통 프레임의 2.5배를 넘는 것을 둘러보기로 본다.
 */
function calmFrames(idle: HTMLCanvasElement, n: number): number[] {
  try {
    const p = idle.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, idle.width, idle.height).data;
    return calmFrameIndices(p, idle.width, idle.height, n);
  } catch {
    return Array.from({ length: n }, (_, k) => k);
  }
}

/** calmFrames의 판정만 (RGBA 픽셀 배열, 시트 너비·높이, 프레임 수). 테스트에서 그림 없이 부른다 */
export function calmFrameIndices(p: ArrayLike<number>, width: number, height: number, n: number): number[] {
  const all = Array.from({ length: n }, (_, k) => k);
  if (n < 4) return all;
  const rows = Math.max(1, Math.floor(height / FR));
  const diff = all.map((k) => {
    let d = 0;
    for (let r = 0; r < rows; r++)
      for (let y = 0; y < FR; y++)
        for (let x = 0; x < FR; x++) {
          const a = ((r * FR + y) * width + x) * 4;
          const b = a + k * FR * 4;
          if (p[a] !== p[b] || p[a + 1] !== p[b + 1] || p[a + 2] !== p[b + 2] || p[a + 3] !== p[b + 3]) d++;
        }
    return d;
  });
  const sorted = diff.slice(1).sort((a, b) => a - b);
  const typical = sorted[Math.floor(sorted.length / 2)];
  const limit = Math.max(6 * rows, typical * 2.5);
  const calm = all.filter((k) => diff[k] <= limit);
  return calm.length ? calm : all;
}

/**
 * 지도 칸 (X, Y, 크기 S) 위에 Anim을 그린다.
 * row: 방향 줄 (0 오른아래, 1 왼아래, 2 오른위, 3 왼위), moving: 걷는 중, seed: 사람마다 숨쉬기 박자를 어긋나게, still: 멈춘 그림
 * sitCut: 의자에 앉은 사람이면 발끝에서 이만큼(그림 픽셀) 다리를 잘라 그린다. 원본에 앉는 동작이 없어 의자 위에 윗몸만 얹어 앉은 것처럼 보이게 한다
 */
export function drawUnit(a: Anim, X: number, Y: number, S: number, row: number, moving: boolean, seed: number, still = false, action?: ReturnType<typeof attackPose>, sitCut = 0, calm = false, dir = 0, pose?: Pose, sunk = false) {
  const z = S / 8;
  const attacking = action && a.attack;
  const sheet = attacking || (moving ? a.walk : a.idle);
  const n = moving ? a.walkN : a.idleN;
  const now = performance.now();
  const beat = Math.floor((now + seed * 137) / (moving ? 110 : 150));
  // 마주보고 이야기하는 사람은 고개를 돌려 둘러보는 프레임을 건너뛰고 숨쉬기만 한다
  const idleFrame = calm && a.calm.length ? a.calm[beat % a.calm.length] : beat % n;
  const f = attacking ? Math.floor(action.progress * sheet.width / FR) : still ? 0 : moving ? beat % n : idleFrame;
  const r = Math.min(action?.row ?? row, sheet.height / FR - 1);
  const dx = Math.round(X + S / 2 - (a.cx + 0.5) * z);
  const dy = Math.round(Y + S - (a.foot + 2) * z);
  const drawWeapon = (side: 'Front' | 'Back') => {
    if (!action?.weapon) return;
    const im = SHEET[action.weapon + side];
    if (im) stage.image(im, dx, dy, FR * z, FR * z, action.frame * FR, action.weaponRow * FR, FR, FR);
  };
  if (action?.weapon) drawWeapon('Back');
  if (a.doll) {
    const swing: Pose | undefined = action && { act: 'guard', dir: action.row & 1 ? 2 : 3, phase: action.progress };
    drawDoll(stage, a.doll, X, Y, S, swing ?? pose ?? { act: moving ? 'walk' : 'idle', dir }, now, seed, sunk);
    if (action?.weapon) drawWeapon('Front');
    return;
  }
  if (a.boss) {
    const { size, cx, foot, frames } = a.boss, p = S / 16, right = dir === 3;
    const bx = X + S / 2 - (right ? size - cx : cx) * p, by = Y + S - (foot + 1) * p;
    stage.image(a.idle, Math.round(bx), Math.round(by), size * p, size * p, (right ? frames - 1 - bossFrame(a.boss, now, still) : bossFrame(a.boss, now, still)) * size, right ? size : 0, size, size);
    return;
  }
  if (a.beast) {
    drawBeast(stage, a.idle, a.beast, a.foot, BEAST_ROW[dir], still ? 1 : beastFrame(moving || !!action || a.beast.hover, now, seed), X, Y, S);
    return;
  }
  if (a.cell) {
    const cell = a.cell;
    stage.image(sheet, dx, dy, FR * z, FR * z, f * cell, dir * cell, cell, cell);
    if (action?.weapon) drawWeapon('Front');
    return;
  }
  const srcH = sitCut > 0 && !attacking ? Math.max(1, a.foot + 1 - sitCut) : FR; // 앉으면 발끝 위 sitCut줄부터 아래를 그리지 않는다
  stage.image(sheet, dx, dy, FR * z, srcH * z, f * FR, r * FR, FR, srcH);
  if (action?.weapon) drawWeapon('Front');
}

// ───────── 사람 ─────────
// 조각 파일: npc/<Idle|Walk>/Minifantasy_NPCs<Idle|Walk>_<조각>.png

/** 직업 → 전용 Premade_NPCs / True Heroes 시트 (갑옷 경비·장인 등) */
const PREMADE_ROLE: Record<string, { key: string; dieFrame: number }> = {
  경비병: { key: 'guardian', dieFrame: 11 }, // True Heroes V - Guardian (방패 중갑)
  경비대장: { key: 'paladin', dieFrame: 6 }, // True Heroes II - Paladin (은빛 갑옷 대장)
  기사: { key: 'paladin', dieFrame: 6 },
  '상단 호위': { key: 'fighter', dieFrame: 7 }, // True Heroes III - Fighter
  헌터: { key: 'ranger', dieFrame: 10 }, // True Heroes III - Ranger
  '숲 사냥꾼': { key: 'ranger', dieFrame: 10 },
  대장장이: { key: 'blacksmith', dieFrame: 6 }, // A Myriad Of NPCs Premade_NPCs
  '목수 겸 수레공': { key: 'carpenter', dieFrame: 6 },
  의원: { key: 'alchemist', dieFrame: 6 },
  약초꾼: { key: 'alchemist', dieFrame: 6 },
  조리사: { key: 'cooker', dieFrame: 6 },
  제빵사: { key: 'cooker', dieFrame: 6 },
  '여관 주인': { key: 'cooker', dieFrame: 6 },
  재봉사: { key: 'tailor', dieFrame: 6 },
  '방앗간 주인': { key: 'butcher', dieFrame: 6 },
  '방앗간 일꾼': { key: 'butcher', dieFrame: 6 },
  '무역주 상인': { key: 'jeweller', dieFrame: 6 },
  '외지 행상인': { key: 'jeweller', dieFrame: 6 },
  '다친 사냥꾼': { key: 'ranger', dieFrame: 10 },
  상인: { key: 'dyer', dieFrame: 6 },
  '보온석 관리인': { key: 'furrier', dieFrame: 6 },
  운반꾼: { key: 'furrier', dieFrame: 6 },
};

/** 직업 → 옷 조각들 (아래에서 위 순서) */
const OUTFIT: Record<string, string[]> = {
  기사: ['Trousers_grey', 'Shoes_black', 'Doublet_grey', 'ShoulderPads_grey', 'Gloves_grey'],
  경비대장: ['Trousers_black', 'Shoes_black', 'Doublet_blue', 'ShoulderPads_blackleather'],
  경비병: ['Trousers_blue', 'Shoes_brownleather', 'Doublet_blue', 'ShoulderPads_grey'],
  징세관: ['Shoes_black', 'Shirt_black', 'Toga_purple', 'Hat_LongHat_purple'],
  '연방 관리': ['Trousers_black', 'Shoes_black', 'Shirt_black', 'Toga_blue', 'Hat_LongHat_blue'],
  강꾼: ['Trousers_blue', 'Shoes_brownleather', 'Shirt_grey', 'Gloves_grey', 'Hat_Bandana_blue'],
  '상단 호위': ['Trousers_black', 'Shoes_black', 'Shirt_black', 'Jacket_blackleather', 'Hat_Bandana_black'],
  '무역주 상인': ['Shoes_black', 'Doublet_magenta', 'Toga_magenta', 'Hat_FedoraHat_magenta'],
  점술사: ['Shoes_black', 'Shirt_white', 'Toga_purple'],
  '현자 가문': ['Shoes_black', 'Doublet_green', 'Toga_green'],
  학생: ['Trousers_blue', 'Shoes_brownleather', 'Shirt_white'],
  농부: ['Trousers_brownleather', 'Shoes_brownleather', 'Shirt_green', 'Hat_RangerHat_yellow'],
  흙꾼: ['Trousers_brownleather', 'Shoes_brownleather', 'Shirt_brownleather', 'Hat_Bandana_orange'],
  상인: ['Trousers_brownleather', 'Shoes_brownleather', 'Shirt_white', 'Blouse_yellow'],
  교사: ['Shoes_brownleather', 'Shirt_white', 'Toga_purple'],
  '잡화점 주인': ['Trousers_brownleather', 'Shoes_brownleather', 'Shirt_white', 'Doublet_green', 'Hat_FedoraHat_brownleather'],
  '잡화점 안주인': ['Shoes_brownleather', 'Shirt_white', 'Blouse_yellow', 'Hat_Bandana_white'],
  '잡화점 아들': ['Trousers_blue', 'Shoes_brownleather', 'Shirt_orange'],
  헌터: ['Trousers_blackleather', 'Shoes_blackleather', 'Shirt_blackleather', 'Jacket_red', 'Gloves_blackleather'],
  '숲 사냥꾼': ['Trousers_brownleather', 'Shoes_brownleather', 'Shirt_green', 'Jacket_blackleather', 'Hat_RangerHat_yellow'],
  '보온석 관리인': ['Trousers_brownleather', 'Shoes_black', 'Shirt_orange', 'Gloves_blackleather'],
  '방앗간 주인': ['Trousers_brownleather', 'Shoes_brownleather', 'Shirt_white', 'Doublet_green'],
  '방앗간 일꾼': ['Trousers_brownleather', 'Shoes_brownleather', 'Shirt_white', 'Hat_Bandana_orange'],
  '여관 주인': ['Trousers_black', 'Shoes_black', 'Shirt_white', 'Doublet_blue'],
  조리사: ['Trousers_brownleather', 'Shoes_brownleather', 'Shirt_white', 'Blouse_yellow'],
  제빵사: ['Trousers_brownleather', 'Shoes_brownleather', 'Shirt_white', 'Hat_Bandana_orange'],
  대장장이: ['Trousers_blackleather', 'Shoes_black', 'Shirt_blackleather', 'Gloves_blackleather'],
  '의수 장인': ['Trousers_blackleather', 'Shoes_black', 'Shirt_grey', 'Jacket_blackleather', 'Gloves_grey'],
  '의수상점 안주인': ['Shoes_black', 'Shirt_grey', 'Blouse_yellow'],
  '의수 장인 제자': ['Trousers_blackleather', 'Shoes_black', 'Shirt_white', 'Gloves_grey'],
  '목수집 안주인': ['Shoes_brownleather', 'Shirt_white', 'Blouse_yellow', 'Hat_Bandana_white'],
  '목수 제자': ['Trousers_brownleather', 'Shoes_brownleather', 'Shirt_white', 'Hat_Bandana_orange'],
  '목수 겸 수레공': ['Trousers_brownleather', 'Shoes_brownleather', 'Shirt_brownleather', 'Gloves_grey'],
  재봉사: ['Trousers_blue', 'Shoes_brownleather', 'Shirt_white', 'Blouse_yellow'],
  의원: ['Shoes_black', 'Shirt_white', 'Toga_blue'],
  운반꾼: ['Trousers_brownleather', 'Shoes_brownleather', 'Shirt_grey', 'Gloves_grey'],
  '농사 품꾼': ['Trousers_brownleather', 'Shoes_brownleather', 'Shirt_green'],
  낚시꾼: ['Trousers_blue', 'Shoes_brownleather', 'Doublet_green', 'Hat_TrapperHat_brownleather'],
  이주민: ['Trousers_brownleather', 'Shoes_brownleather', 'Jacket_brownleather', 'Hat_Bandana_brownleather'],
  영주: ['Shoes_black', 'Doublet_magenta', 'Toga_purple', 'ShoulderPads_yellow', 'Gloves_yellow', 'Hat_FedoraHat_magenta'],
  '세금 실무자': ['Trousers_black', 'Shoes_black', 'Shirt_black', 'Toga_blue'],
  현자: ['Shoes_brownleather', 'Shirt_white', 'Toga_green'],
  도적: ['Trousers_black', 'Shoes_black', 'Shirt_blackleather', 'Hat_Hood_black'],
  '지팡이 도적': ['Trousers_black', 'Shoes_black', 'Shirt_black', 'Toga_purple', 'Hat_Hood_purple'],
  '외지 행상인': ['Shoes_black', 'Doublet_magenta', 'Toga_magenta', 'Hat_FedoraHat_magenta'],
  '다친 사냥꾼': ['Trousers_brownleather', 'Shoes_brownleather', 'Shirt_green', 'Jacket_blackleather', 'Hat_RangerHat_yellow'],
  '다친 여행자': ['Trousers_brownleather', 'Shoes_brownleather', 'Jacket_brownleather', 'Hat_Bandana_brownleather'],
};

/** 정수 하나에서 여러 선택을 뽑는 간단한 섞기 (초상화와 같은 방식) */
function hash(n: number, salt: number): number {
  let h = (n * 2654435761 + salt * 97531) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507) >>> 0;
  h ^= h >>> 13;
  return h >>> 0;
}
const pickH = <T>(arr: readonly T[], n: number, salt: number) => arr[hash(n, salt) % arr.length];

/** 농부·농사 품꾼: ID·성별 기준으로 민판타지 Generic_NPCs 모자·상의·바지·신발·장갑 조합을 다르게 입힌다 */
const FARMER_TROUSERS = ['Trousers_brownleather', 'Trousers_blue', 'Trousers_green', 'Trousers_grey', 'Trousers_blackleather', 'Trousers_orange', 'Trousers_whiteleather'] as const;
const FARMER_SHOES = ['Shoes_brownleather', 'Shoes_blackleather', 'Shoes_black', 'Shoes_grey'] as const;
const FARMER_TOPS_M = [
  'Shirt_green', 'Shirt_brownleather', 'Shirt_orange', 'Shirt_blue', 'Shirt_lime',
  'Shirt_yellow', 'Shirt_white', 'Shirt_grey', 'Shirt_turquoise',
  'Doublet_brownleather', 'Doublet_green', 'Doublet_orange', 'Doublet_blue', 'Doublet_grey',
  'Jacket_brownleather', 'Jacket_green', 'Jacket_orange',
] as const;
const FARMER_TOPS_F = [
  'Blouse_green', 'Blouse_yellow', 'Blouse_orange', 'Blouse_blue', 'Blouse_white',
  'Blouse_turquoise', 'Blouse_brownleather', 'Blouse_red', 'Blouse_lime',
  'Shirt_white', 'Shirt_lime', 'Shirt_orange', 'Shirt_blue',
  'Doublet_green', 'Doublet_brownleather',
] as const;
const FARMER_GLOVES = ['Gloves_brownleather', 'Gloves_grey', 'Gloves_whiteleather'] as const;
const FARMER_RANGER_HATS = ['Hat_RangerHat_yellow', 'Hat_RangerHat_brownleather', 'Hat_RangerHat_green', 'Hat_RangerHat_orange', 'Hat_RangerHat_whiteleather'] as const;
const FARMER_BANDANAS = ['Hat_Bandana_orange', 'Hat_Bandana_red', 'Hat_Bandana_blue', 'Hat_Bandana_green', 'Hat_Bandana_white', 'Hat_Bandana_yellow', 'Hat_Bandana_brownleather'] as const;
const FARMER_WORK_HATS = ['Hat_CowboyHat_brownleather', 'Hat_CowboyHat_yellow', 'Hat_CowboyHat_orange', 'Hat_PomPomBeanie_brownleather', 'Hat_PomPomBeanie_green', 'Hat_PomPomBeanie_orange', 'Hat_PomPomBeanie_grey'] as const;

function farmerOutfitOf(id: number, isFemale: boolean): string[] {
  const out: string[] = [
    pickH(FARMER_TROUSERS, id, 11),
    pickH(FARMER_SHOES, id, 13),
    pickH(isFemale ? FARMER_TOPS_F : FARMER_TOPS_M, id, 17),
  ];
  if (hash(id, 19) % 3 === 0) out.push(pickH(FARMER_GLOVES, id, 23));
  const hatKind = hash(id, 29) % 5;
  if (hatKind === 2) out.push(pickH(FARMER_RANGER_HATS, id, 31));
  else if (hatKind === 3) out.push(pickH(FARMER_BANDANAS, id, 37));
  else if (hatKind === 4) out.push(pickH(FARMER_WORK_HATS, id, 41));
  return out;
}

/** 피부색 → 조각 이름 */
function skinOf(rgb?: RGB): string {
  const r = rgb ? rgb[0] : 214;
  return r >= 225 ? 'whiteskin' : r >= 200 ? 'paleskin' : r >= 170 ? 'brownskin' : 'blackskin';
}
/** 머리색 → 조각 색 이름 */
function hairOf(rgb?: RGB): string {
  if (!rgb) return 'brown';
  const [r, g, b] = rgb;
  if (r > 180 && g > 140 && b < 110) return 'blonde';
  if (r > 140 && g > 140) return 'white';
  if (r >= 100 && g < 70) return 'red';
  if (r < 35) return 'black';
  return 'brown';
}

/** 사람 그림에 필요한 정보 (NPC, 또는 도적처럼 즉석에서 만든 사람) */
export interface SpriteSubject {
  id: number | string;
  gender?: 'M' | 'F';
  body?: Body;
  layers?: readonly string[];
  odd?: Npc['odd'];
  plannedClassmate?: boolean;
  partyRole?: Npc['partyRole'];
  job: string;
  /** 그림만 이 직업으로 그린다 (반 친구는 직업이 바뀌어도 학생 그림 그대로, village/comingOfAge.ts) */
  lookJob?: string;
  age?: number;
  cloth?: RGB;
  hair?: RGB;
  skin?: RGB;
}

/** 한 사람의 조각 목록. tinted = 재질 색으로 물들일 조각 */
export function layersOf(o: SpriteSubject | Player, look: ReturnType<typeof storyAppearance>): { list: string[]; tinted: Set<string>; tintCol?: RGB } {
  const tinted = new Set<string>();
  if (look === 'general') {
    return { list: ['Human_brownskin', 'Trousers_black', 'Shoes_black', 'Doublet_yellow', 'Toga_red', 'ShoulderPads_yellow', 'Gloves_yellow', 'HumanHair_Mane_blonde', 'FacialHair_Moustache_blonde'], tinted };
  }
  if (look === 'ironKnight') {
    return { list: ['Human_paleskin', 'Trousers_black', 'Shoes_black', 'Doublet_black', 'ShoulderPads_grey', 'Gloves_grey', 'HumanHair_Short_black', 'FacialHair_ChinStrap_black'], tinted };
  }
  if (look === 'hero') {
    const tr = P.body.trans || {};
    const list = ['Human_paleskin', 'Trousers_blackleather', 'Shoes_brownleather', 'Shirt_white', 'Doublet_blue'];
    // 굳은 팔다리: 장갑·신발 자리를 재질 색으로 물들인다
    if (tr.왼팔 || tr.오른팔) {
      list.push('Gloves_grey');
      tinted.add('Gloves_grey');
    }
    if (tr.왼다리 || tr.오른다리) tinted.add('Shoes_brownleather');
    list.push('HumanHair_PonyTail_black');
    return { list, tinted, tintCol: (MAT_COLOR[P.mat ?? ''] as RGB) || [200, 200, 200] };
  }
  const s = o as SpriteSubject;
  if (s.layers) return { list: ['Human_paleskin', 'Trousers_black', 'Shoes_brownleather', ...s.layers], tinted };
  if (isClaraFriend(s)) return { list: ['Human_paleskin', 'Trousers_black', 'Shoes_brownleather', 'Shirt_white', 'Toga_white', 'HumanHair_Long_blue'], tinted };
  const job = s.lookJob ?? s.job;
  const id = typeof s.id === 'number' ? s.id : [...s.id].reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const isFemale = s.gender === 'F';
  const hc = hairOf(s.hair);
  const list = [`Human_${skinOf(s.skin)}`];
  if (job === '농부' || job === '농사 품꾼') list.push(...farmerOutfitOf(id, isFemale));
  else list.push(...(OUTFIT[job] ?? ['Trousers_brownleather', 'Shoes_brownleather', 'Shirt_grey']));
  // 머리 모양: 모자를 쓰면 모자 테두리에 맞게 단정한 머리로
  const anyHat = list.some((l) => l.startsWith('Hat_'));
  const tightHat = list.some((l) => l.startsWith('Hat_Hood') || l.startsWith('Hat_LongHat') || l.startsWith('Hat_PomPomBeanie'));
  const styles = tightHat
      ? ['Short']
      : anyHat
        ? isFemale ? ['Long', 'PonyTail', 'Short'] : ['Short', 'Long', 'PonyTail']
        : isFemale
          ? ['Long', 'PonyTail', 'Bubble', 'Mane', 'Short']
          : ['Short', 'Short', 'Long', 'PonyTail', 'Mane', 'Toupee', 'Bold'];
  const style = job === '현자' ? 'Bold' : pickH(styles, id, 3);
  const hairLayer = `HumanHair_${style}_${hc}`;
  // 모자는 머리 위에 와야 하므로 잠깐 빼 두었다가 마지막에
  const hats = list.filter((l) => l.startsWith('Hat_'));
  const body = list.filter((l) => !l.startsWith('Hat_'));
  body.push(hairLayer);
  if (job === '현자') body.push('FacialHair_LongBeard_white');
  else if (job === '의수 장인') body.push(`FacialHair_LongBeard_${hc}`); // 의수상점 주인은 늘 수염이 덥수룩하다
  else if (!isFemale && job !== '잡화점 주인' && (s.age ?? 30) > 22 && hash(id, 7) % 10 < 3) body.push(`FacialHair_${pickH(['Moustache', 'Goatee', 'ChinStrap', 'LongBeard'], id, 9)}_${hc}`);
  return { list: [...body, ...hats], tinted };
}

/** 새 주인공 그림을 켜 두었나. 시험판이라 주소에 ?hero=new를 붙였을 때만 켠다 */
const newHero = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('hero') === 'new';
let heroAnim: Anim | undefined;
function drawnHero(): Anim {
  if (heroAnim) return heroAnim;
  const sheet = (kind: 'idle' | 'walk') => {
    const { w, h, data } = heroSheet(kind);
    const [c, g] = canvas(w, h);
    const pixels = g.createImageData(w, h);
    pixels.data.set(data);
    g.putImageData(pixels, 0, 0);
    return c;
  };
  const idle = sheet('idle');
  const [icon, g] = canvas(12, 12);
  g.drawImage(idle, HERO_X + 2, HERO_Y + 1, 12, 12, 0, 0, 12, 12);
  // foot·top·cx는 보통 그림(한 칸 8픽셀) 기준이라 절반으로 적는다
  heroAnim = {
    idle, walk: sheet('walk'), idleN: HERO_IDLE_N, walkN: HERO_WALK_N, icon, cell: HERO_CELL,
    foot: (HERO_Y + HERO_TALL) / 2 - 1, top: HERO_Y / 2, cx: HERO_X / 2 + 3.5, calm: Array.from({ length: HERO_IDLE_N }, (_, i) => i),
  };
  return heroAnim;
}

// 시험판 사람 그림: 매 프레임 옷을 다시 고르지 않게 사람마다 기억한다. 겉모습이 바뀌는 값(직업·굳은 팔다리)이 달라지면 다시 고른다
const manaPeople = new WeakMap<object, { key: string; anim: Anim }>();
function manaPerson(o: SpriteSubject | Player, isPlayer: boolean, job: string | undefined, look: ReturnType<typeof storyAppearance>): Anim | null {
  if (!manaOn || look === 'general') return null;
  const s = o as SpriteSubject;
  const tr = isPlayer ? P.body.trans || {} : {};
  const arms = !!(tr.왼팔 || tr.오른팔), legs = !!(tr.왼다리 || tr.오른다리);
  const key = `${job}|${arms}|${legs}|${P.mat ?? ''}|${look ?? ''}|${s.partyRole ?? ''}`;
  const known = manaPeople.get(o);
  if (known?.key === key) return known.anim;
  const tone = arms || legs ? nearestTone((MAT_COLOR[P.mat ?? ''] as RGB) || [200, 200, 200]) : undefined;
  const anim = manaAnim(lookOf(whoOf(s, isPlayer, job, look, { arms: arms ? tone : undefined, legs: legs ? tone : undefined })));
  manaPeople.set(o, { key, anim });
  return anim;
}
/** 겉모습을 고를 때 보는 것들 */
function whoOf(s: SpriteSubject, isPlayer: boolean, job: string | undefined, look: ReturnType<typeof storyAppearance>, hard?: Who['hard']): Who {
  return {
    id: isPlayer ? 0 : typeof s.id === 'number' ? s.id : [...String(s.id)].reduce((a, ch) => a + ch.charCodeAt(0), 0),
    gender: s.gender ?? (s.layers?.some((l) => /Hair_(Long|Bubble|PonyTail)/.test(l)) ? 'F' : 'M'), // 광장 가족은 성별 대신 옷 조각만 적혀 있다
    job: job ?? '', age: s.age, hair: s.hair, skin: s.skin, hard,
    role: isPlayer ? 'hero' : look === 'ironKnight' ? 'knight' : isClara(s as Npc) ? 'clara' : isClaraFriend(s) ? 'classmate' : undefined,
    partyRole: isPlayer ? undefined : s.partyRole, odd: isPlayer ? undefined : s.odd,
  };
}
const personCache = new Map<string, Anim | null>();
/** 불러오기 뒤에는 그림을 새로 그려야 한다 */
export function clearPersonCache() {
  personCache.clear();
}

const layerPath = (anim: string, layer: string) => `npc/${anim}/Minifantasy_NPCs${anim}_${layer}.png`;

/** 조각들을 순서대로 겹쳐 한 장의 시트로 */
async function composite(anim: 'Idle' | 'Walk' | 'Die', list: string[], tinted: Set<string>, col?: RGB): Promise<HTMLCanvasElement> {
  const ims = await Promise.all(list.map((l) => loadImg(layerPath(anim, l))));
  const first = ims.find((x) => x)!;
  const [c, g] = canvas(first?.width ?? FR, first?.height ?? FR * 4);
  ims.forEach((im, k) => {
    if (!im) return;
    g.drawImage(tinted.has(list[k]) && col ? tint(im, col, false) : im, 0, 0);
  });
  return c;
}

/**
 * 사람 그림. 처음 부르면 조각을 불러오기 시작하고 null을 돌려준다.
 * 다 만들어지면 같은 Anim을 계속 돌려준다.
 */
export function personSprite(o: SpriteSubject | Player, isPlayer = false): Anim | null {
  const job = 'job' in o ? ((o as SpriteSubject).lookJob ?? o.job) : undefined;
  const look = storyAppearance(P.story, isPlayer, (o as { name?: string }).name);
  if (isPlayer && newHero && look === 'hero') return drawnHero();
  const doll = manaPerson(o, isPlayer, job, look);
  if (doll) return doll;
  const premade = !look && !isPlayer && job ? PREMADE_ROLE[job] : undefined;
  let key: string;
  if (isPlayer) {
    const tr = o.body?.trans || {};
    key = look + '|' + Object.keys(tr).filter((k) => tr[k as keyof typeof tr]).join('') + (P.mat ?? '');
  } else key = look ?? (premade ? `role:${premade.key}` : String((o as SpriteSubject).id) + (isClaraFriend(o as SpriteSubject) ? '|classmate' : ''));
  if (personCache.has(key)) return personCache.get(key)!;
  personCache.set(key, null);
  if (premade) {
    Promise.all([loadImg(`npc_roles/${premade.key}_idle.png`), loadImg(`npc_roles/${premade.key}_walk.png`)]).then(([idle, walk]) => {
      if (idle && walk) personCache.set(key, makeAnim(toCanvas(idle), toCanvas(walk)));
    });
    return null;
  }
  const { list, tinted, tintCol } = layersOf(o, look);
  Promise.all([composite('Idle', list, tinted, tintCol), composite('Walk', list, tinted, tintCol)]).then(([idle, walk]) =>
    personCache.set(key, makeAnim(idle, walk)),
  );
  return null;
}

// ───────── 시체 ─────────
// 사람 조각의 Die 시트(12프레임 한 줄)를 같은 옷·머리로 겹치고, 쓰러져 누운 프레임(7번째) 하나만 쓴다.
// (시트의 뒤쪽 프레임은 몸이 사라져 가는 연출이라 시체로는 쓰지 않는다)
// 썩는 정도(rot): 0 갓 죽음, 1 부풂, 2 썩음, 3 뼈만 남음

const corpseCache = new Map<string, HTMLCanvasElement | null>();
/** Die 시트에서 땅에 누운 프레임 번호 */
const DIE_LYING = 6;

/** 썩는 정도에 맞춰 빛깔을 바꾼다 */
function rotten(src: HTMLCanvasElement, rot: number): HTMLCanvasElement {
  if (rot <= 0) return src;
  if (rot >= 3) {
    // 뼈: 밝은 곳은 상아빛, 어두운 곳은 비워서 앙상하게
    return recolor(src, (r, g, b) => {
      const l = (r + g + b) / 3;
      return l < 70 ? [60, 54, 46] : [200 + l * 0.15, 192 + l * 0.15, 168 + l * 0.12];
    });
  }
  // 부풂·썩음: 잿빛 풀빛이 돈다
  const k = rot === 1 ? 0.3 : 0.6;
  return recolor(src, (r, g, b) => {
    const l = (r + g + b) / 3;
    return [r * (1 - k) + (l * 0.7 + 20) * k, g * (1 - k) + (l * 0.8 + 30) * k, b * (1 - k) + (l * 0.6) * k];
  });
}

/** 쓰러진 사람 그림 (32×32 한 프레임). 조각을 다 불러오기 전에는 null */
export function corpseImg(o: { id: number; name?: string; job: string; lookJob?: string; age: number; gender?: 'M' | 'F'; skin?: RGB; hair?: RGB; cloth?: RGB }, rot: number): HTMLCanvasElement | null {
  const key = `${o.id}|${rot}`;
  if (corpseCache.has(key)) return corpseCache.get(key)!;
  corpseCache.set(key, null);
  const job = o.lookJob ?? o.job;
  const look = storyAppearance(P.story, false, o.name);
  const doll = manaPerson(o, false, job, look)?.doll;
  if (doll) {
    const lying = rotten(lyingPic(doll), rot);
    corpseCache.set(key, lying);
    return lying;
  }
  const premade = !look ? PREMADE_ROLE[job] : undefined;
  if (premade) {
    loadImg(`npc_roles/${premade.key}_die.png`).then((im) => {
      if (!im) return;
      const last = Math.min(premade.dieFrame, Math.floor(im.width / FR) - 1);
      const [c, g] = canvas(FR, FR);
      g.drawImage(im, last * FR, 0, FR, FR, 0, 0, FR, FR);
      corpseCache.set(key, rotten(c, rot));
    });
    return null;
  }
  const { list, tinted, tintCol } = layersOf({ ...o, body: P.body }, look);
  composite('Die', list, tinted, tintCol).then((sheet) => {
    const last = Math.min(DIE_LYING, Math.floor(sheet.width / FR) - 1);
    const [c, g] = canvas(FR, FR);
    g.drawImage(sheet, last * FR, 0, FR, FR, 0, 0, FR, FR);
    corpseCache.set(key, rotten(c, rot));
  });
  return null;
}

const glowSheets = new Map<string, HTMLImageElement>();
/** 굳은 몸 (64×64). 사람 몸 그대로이고, 썩지 않고 천천히 빛난다. w×h 네 칸짜리 그림에서 step째 칸을 (x, y)에 놓는다
 * (scripts/pack-twisted-body.mjs). 불러오기 전에는 null */
function glowBody(file: string, step: number, x: number, y: number, w: number, h: number): HTMLCanvasElement | null {
  const key = `${file}|${step}`;
  const hit = corpseCache.get(key);
  if (hit) return hit;
  let sheet = glowSheets.get(file);
  if (!sheet) {
    sheet = new Image();
    sheet.src = `/${file}.png`;
    glowSheets.set(file, sheet);
  }
  if (!sheet.complete || !sheet.naturalWidth) return null;
  const [c, g] = canvas(64, 64);
  g.drawImage(sheet, step * w, 0, w, h, x, y, w, h);
  corpseCache.set(key, c);
  return c;
}
/** 죽은 뒤틀린 자의 누운 몸. step = 밝기 칸 */
export const twistedCorpseImg = (step = glowStep()) => glowBody('twisted-corpse', step, 10, 20, 44, 28);
/** 스스로 온몸을 바꾼 사람의 웅크린 몸 */
export const devotedBodyImg = (step = glowStep()) => glowBody('devoted-corpse', step, 16, 14, 32, 32);

// ───────── 적 ─────────
/** 적 그림에 필요한 정보 */
type FoeLook = Pick<Foe, 'kind' | 'sleep'> & Partial<Pick<Foe, 'post' | 'slot'>> & { mat?: string; color?: RGB };

const foeCache: Record<string, Anim> = {};

/** Nightmare 팩 괴물은 몸이 거의 까맣다. 이런 시트는 어두운 몸까지 재질 색으로 칠한다 */
const DARK_BODY = new Set(['lobster', 'observer', 'shifted', 'stalker']);
const tintDark = (src: HTMLCanvasElement, col: RGB) =>
  recolor(src, (r, g, b) => darkCreatureTone(r, g, b, col));

/** 시트 이름으로 Anim. col이 있으면 그 색으로 물들인다, k < 1이면 어둡게 */
function hueShift(src: HTMLCanvasElement, hue: number): HTMLCanvasElement {
  const [c, g] = canvas(src.width, src.height);
  g.filter = `hue-rotate(${hue}deg)`;
  g.drawImage(src, 0, 0);
  return c;
}

function creature(name: string, col?: RGB, k = 1, hue = 0): Anim {
  const prep = (im?: HTMLImageElement) => {
    let c = im ? toCanvas(im) : canvas(FR, FR * 4)[0];
    if (col) c = DARK_BODY.has(name) ? tintDark(c, col) : tint(c, col);
    if (hue) c = hueShift(c, hue);
    if (k < 1) c = darken(c, k);
    return c;
  };
  const anim = makeAnim(prep(SHEET[name + '_idle']), prep(SHEET[name + '_walk']));
  if (SHEET[name + '_attack']) anim.attack = prep(SHEET[name + '_attack']);
  return anim;
}

/** 묶은 시트에서 한 마리를 오려 낸 Anim. col이 있으면 재질 색을 입힌다 */
function seedBeast(name: BeastName, col: RGB | undefined, k: number, hue = 0): Anim {
  const look = BEAST_LOOKS[name], { w, h } = look;
  const [cut0, g] = canvas(w * 3, h * 4);
  g.drawImage(manaArt('beasts'), look.at[0], look.at[1], w * 3, h * 4, 0, 0, w * 3, h * 4);
  let c = cut0;
  if (col && beastDyed(name)) c = recolor(c, (r, gg, b) => beastTone(r, gg, b, col));
  if (hue) c = hueShift(c, hue);
  if (k < 1) c = darken(c, k);
  const bb = bbox(c, [w, 0, w, h]) ?? [0, 0, w - 1, h - 1];
  const [icon, ig] = canvas(12, 12);
  ig.drawImage(c, w + Math.round(w / 2) - 9, bb[1], 18, 18, 0, 0, 12, 12);
  // foot·top·cx는 이 그림의 픽셀 좌표다. 짐승에게는 의자 자세를 쓰지 않는다
  return { idle: c, walk: c, idleN: 1, walkN: 3, foot: bb[3], top: bb[1], cx: w / 2, icon, calm: [0], beast: { ...look, at: [0, 0] } };
}
/** 가축 한 마리 (소·양·닭). 새 그림을 쓸 때만 부른다 */
const herdCache: Partial<Record<BeastName, Anim>> = {};
export const livestockSprite = (kind: 'cow' | 'sheep' | 'chicken' | 'egg'): Anim => (herdCache[kind] ??= seedBeast(kind, undefined, 1));

const BOSS_URLS: Record<BossName, string> = { obsidianKnight: knightUrl, eyeProphet: prophetUrl, verdictHand: verdictUrl, armorLow: armorLowUrl, armorMid: armorMidUrl, armorTall: armorTallUrl, bannerSquire: squireUrl, obsidianHound: houndUrl, glassFingers: glassUrl };
const bossImages: Partial<Record<BossName, HTMLImageElement>> = {};
/** 새로 그린 보스. 그림을 다 받기 전에는 null이라 옛 그림이 잠깐 선다 */
function bossSprite(name: BossName): Anim | null {
  const look = BOSS_LOOKS[name], { size, frames } = look, w = size * frames;
  const im = (bossImages[name] ??= Object.assign(new Image(), { src: BOSS_URLS[name] }));
  if (!im.complete || !im.naturalWidth) return null;
  const [c, g] = canvas(w, size * 2);
  g.drawImage(im, 0, 0);
  g.setTransform(-1, 0, 0, 1, w, size); // 오른쪽을 보는 줄: 시트를 통째로 뒤집어 장면 차례도 거꾸로다
  g.drawImage(im, 0, 0);
  const [icon, ig] = canvas(12, 12), [fx, fy, side] = look.face;
  ig.drawImage(im, fx, fy, side, side, 0, 0, 12, 12);
  return { idle: c, walk: c, idleN: frames, walkN: frames, foot: look.foot, top: look.top, cx: look.cx, icon, calm: [0], boss: look };
}

/** 적 그림. 잠들면 어둡게 (그리는 쪽에서 움직임도 멈춘다) */
export function foeSprite(f: FoeLook): Anim | null {
  const boss = manaOn ? bossOf(f) : null;
  if (boss) {
    const a = (foeCache[boss] ??= bossSprite(boss)!);
    if (a) return a;
  }
  const hue = roadPackById(f.post)?.foes[f.slot ?? 0].tint ?? 0;
  const key = f.kind + (f.mat || '') + (f.sleep ? 'z' : '') + (hue ? `:${hue}` : '');
  if (foeCache[key]) return foeCache[key];
  const k = f.sleep ? 0.6 : 1;
  if (f.kind === 'bandit' || f.kind === 'wandbandit') {
    const a = personSprite({ id: f.kind, body: P.body, job: f.kind === 'bandit' ? '도적' : '지팡이 도적', hair: [30, 24, 20], skin: [200, 160, 120] });
    if (!a) return null;
    if (!f.sleep || a.doll) return (foeCache[key] = a);
    return (foeCache[key] = makeAnim(darken(a.idle, k), darken(a.walk, k)));
  }
  const seed = manaOn && f.kind !== 'shark' ? foeBeast(f.kind, f.mat) : null; // 상어는 물 밑 그림자를 render.ts가 따로 그린다
  if (seed) return (foeCache[key] = seedBeast(seed, f.color, k, hue));
  if (f.kind === 'dog') return (foeCache[key] = creature('hyena', undefined, k));
  if (f.kind === 'beast') return (foeCache[key] = creature('wolf', f.color, k));
  if (f.kind === 'sixleg') return (foeCache[key] = creature('lobster', f.color || [150, 120, 90], k));
  if (f.kind === 'bear') return (foeCache[key] = creature('bear', f.color || [145, 95, 58], k));
  // 호수 생물 (Aquatic Adventures). 물 재질 뒤틀린 자는 물 정령 모습
  if (f.kind === 'shark' || f.kind === 'kraken' || f.kind === 'tentacle' || f.kind === 'frogfolk' || f.kind === 'dolphin' || f.kind === 'otter') {
    const a = creature(f.kind, undefined, k);
    if (f.kind === 'shark' && manaOn) { // 얼굴 칸에는 새 그림의 등지느러미를 담는다
      const { at: [x, y], h } = LAKE_LOOKS.shark, [icon, g] = canvas(12, 12);
      g.imageSmoothingEnabled = false;
      g.drawImage(manaArt('lake'), x + 14, y + h + 6, 24, 24, 0, 0, 12, 12);
      a.icon = icon;
    }
    return (foeCache[key] = a);
  }
  if (f.kind === 'tw' && f.mat === '물') return (foeCache[key] = creature('waterTw', undefined, k));
  if (f.kind === 'snake' || f.kind === 'moose' || f.kind === 'fox' || f.kind === 'badger' || f.kind === 'squirrel') {
    return (foeCache[key] = creature(f.kind, f.color, k));
  }
  return (foeCache[key] = creature(twistedSheetName(f.mat), f.color, k, hue));
}

/** 헤엄치는 주인공 그림 (머리만 물 위로 나온다) */
let swimAnim: Anim | null = null;
export const playerSwimSprite = (): Anim | null => (SHEET.humanSwim_idle ? (swimAnim ??= creature('humanSwim')) : null);

/** 뒤틀린 모습의 플레이어 그림 */
export const playerMonsterSprite = () =>
  foeSprite({ kind: 'tw', mat: P.mat || '진흙', color: (MAT_COLOR[P.mat ?? ''] as RGB) || [180, 140, 255], sleep: 0 });

const carryCache: Record<string, HTMLCanvasElement> = {};
/** 주민이 두 팔에 들고 나르는 수확 작물 묶음 그림 (8×8) */
export function carriedCropImg(cropId: string): HTMLCanvasElement | null {
  if (carryCache[cropId]) return carryCache[cropId];
  const c = CROPS[cropId];
  if (!c) return null;
  const s = c.sprite;
  return (carryCache[cropId] = cut(s.sheet, [s.harvestX, s.y + s.height - 8, 8, 8]));
}

const COIN_PIXELS = ['........', '..yyyy..', '.yYYYYy.', '.yYyyYy.', '.yYyyYy.', '.yYYYYy.', '..yyyy..', '........'];
let coinFallback: HTMLCanvasElement | null = null;
function spriteAsCanvas(key: string): HTMLCanvasElement | null {
  if (carryCache[key]) return carryCache[key];
  const sp = itemSpriteName(key);
  const reg = sp ? spriteRegion(sp) : undefined;
  if (!reg) return null;
  const [c, g] = canvas(8, 8);
  const [sx, sy, sw, sh] = reg.rect;
  g.drawImage(reg.image, sx, sy, sw, sh, 0, 0, 8, 8);
  return (carryCache[key] = c);
}
function coinCanvas(): HTMLCanvasElement {
  return spriteAsCanvas('money') ?? (coinFallback ??= fromRows(COIN_PIXELS, { y: '#b4821e', Y: '#f2cf58' }));
}

/** 들고 나르는 물건(작물·가공품·돈) 그림. 새 그림은 16×16, 옛 그림은 8×8이고 그리는 크기는 같다 */
export function carriedImg(carry: Pick<CarryBundle, 'cropId' | 'goodId' | 'cash'>): HTMLCanvasElement | null {
  const cash = !!carry.cash && carry.cash > 0, id = cash ? 'money' : carry.goodId || carry.cropId;
  const icon = id ? manaCarry(id) : null;
  if (icon) return icon;
  if (cash) return coinCanvas();
  if (carry.goodId) return CROPS[carry.goodId] ? carriedCropImg(carry.goodId) : spriteAsCanvas(carry.goodId);
  if (carry.cropId) return carriedCropImg(carry.cropId);
  return null;
}

/** 땅에 떨어진 물건(핵·동전·물품) 그림 */
export function groundItemImg(it: Item): HTMLCanvasElement {
  if (it.kind === 'coin') return manaCarry('money') ?? coinCanvas();
  if (it.kind === 'good' && it.id) {
    const im = manaCarry(it.id) ?? (CROPS[it.id] ? carriedCropImg(it.id) : spriteAsCanvas(it.id));
    if (im) return im;
  }
  return knotImg(it.mat);
}

// ───────── 핵·동전 (땅에 떨어진 것) ─────────
const KNOT = ['........', '...kk...', '..kAAk..', '.kAaAAk.', '.kAAAAk.', '..kAAk..', '...kk...', '........'];
const knotSprite: Record<string, HTMLCanvasElement> = {};
/** 핵 그림 8×8 (재질 빛깔) */
export function knotImg(m?: string): HTMLCanvasElement {
  const key = m ?? '';
  const c = (MAT_COLOR[key] as RGB) || [220, 200, 140];
  const rgb = (v: RGB) => `rgb(${v.map((x) => Math.min(255, x | 0)).join(',')})`;
  return (knotSprite[key] ||= fromRows(KNOT, { A: rgb(c), a: rgb(c.map((v) => v * 1.25 + 30) as RGB), k: rgb(c.map((v) => v * 0.4) as RGB) }));
}

// ───────── 낚시 파문 (CraftingAndProfessions2) ─────────
const fishRippleCache: HTMLCanvasElement[] = [];

/** 물 위 물고기 파문 애니메이션 프레임 (16×8, 12프레임) */
export function fishRippleImg(frame: number): HTMLCanvasElement {
  const f = ((frame % 12) + 12) % 12;
  return (fishRippleCache[f] ||= cut('fishingNode', [f * 16, 0, 16, 8]));
}


// ───────── 주인공이 놓은 작업대·용광로 (player/placeables.ts) ─────────
const machineCache: Record<string, HTMLCanvasElement> = {};
/** 놓인 작업 자리 그림 (그림 자리는 player/placeables.ts PLACEABLES의 art·busyArt). busy면 일하는 그림의 frame번째.
 *  그림이 아직 안 왔으면 캐시하지 않는다 */
export function machineImg(kind: PlacedMachine['kind'], busy = false, frame = 0): HTMLCanvasElement {
  const spec = PLACEABLES[kind];
  const anim = busy ? spec.busyArt : undefined;
  const f = anim ? frame % anim.frames : 0;
  const key = `${kind}|${anim ? f : 'idle'}`;
  if (machineCache[key]) return machineCache[key];
  const [sheet, x, y, w, h] = anim ? [anim.sheet, anim.x + anim.step * f, anim.y, anim.w, anim.h] : spec.art!;
  const c = cut(sheet, [x, y, w, h]);
  if (SHEET[sheet]) machineCache[key] = c;
  return c;
}
