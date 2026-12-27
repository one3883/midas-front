// Mana Seed 사람 그림. 거의 모두 농부 그림(동작이 많다)으로 그린다. 맞는 몸과 얼굴이 없는 영주·아이·옛 세대와, 무역주 상인(고양이 탈)·점술사만 NPC 팩(걷기와 제 일 하는 그림만 있다)이다 (2026-12-28 사용자 결정).
// 누가 무엇을 입는지는 번호·직업·타고난 색으로만 정한다. 세계 난수를 쓰지 않고 게임 상태를 바꾸지 않는다.
// 그림은 scripts/pack-mana.mjs가 묶은 midas/mana-seed/people/에서 온다. 동작표와 조각 목록은 render/manaCells.ts.

import { hash01 } from '../core/random';
import type { PartName as BodyPart, QuestPartyRole, RGB } from '../core/types';
import type { FieldDeed } from '../village/fieldDeeds';
import { ACTS, BOX, CELLS, DYES, FOLK, FOLK_ACT_LIST, FOLK_ACTS, FOLK_COLS, FOLK_LIST, FX_CELL, PACK_COLS, PARTS, PEOPLE_FILES, RAMPS, sheetCells, type Act, type ActName, type FolkName, type PartName, type Shot } from './manaCells';
import type { Anim } from './sprites';
import { nearLut, packRgb } from './colorLut';
import { canvas } from './world';

// ───────── 누가 무엇을 입나 ─────────
/** 옷 조각 하나: 조각 이름, 색줄 번호, (색이 둘인 조각의) 둘째 색줄 번호, 망토 앞자락을 등 뒤로 넘기는가(openCloak) */
export type Piece = readonly [part: PartName, tone: number, tone2?: number, drape?: 'open'];
export type Look = { folk: FolkName; v: number } | { wear: readonly Piece[] };
export interface Who { id: number; gender?: 'M' | 'F'; job: string; age?: number; hair?: RGB; skin?: RGB; role?: 'hero' | 'clara' | 'classmate' | 'knight'; partyRole?: QuestPartyRole; /** 굳은 팔·다리의 재질 색줄 */ hard?: { arms?: number; legs?: number } }

/** 일터 옷. 상의·바지·신발 색은 3색줄, 모자·숄은 4색줄 번호 (mana-seed 원본 palettes) */
interface Wear { top: number; legs: number; feet: number; tee?: boolean; over?: Piece; hat?: Piece; neck?: Piece; extra?: Piece; /** 정해 둔 머리 모양 */ hair?: { M?: PartName; F?: PartName }; /** 여자는 바지 대신 이 색 치마 */ skirt?: number }
const BROWN = 32, DARK = 3, LEATHER = 33, WHITE = 0, TAN = 28;
/** 교사의 보라 겉옷·헌터의 회색 망토와 헷갈리지 않게 고른 색 */
const OFFICIAL = [DARK, 25] as const, WAND = [33, DARK] as const;
const WEAR: Record<string, Wear> = {
  강꾼: { top: 1, legs: 5, feet: LEATHER, extra: ['gloves', 2], hat: ['bandana', 5] },
  흙꾼: { top: TAN, legs: BROWN, feet: LEATHER, tee: true, hat: ['bandana', 39] },
  상인: { top: WHITE, legs: BROWN, feet: LEATHER, over: ['vest', 30], skirt: 29, hair: { M: 'dapper', F: 'bob2' } },
  교사: { top: WHITE, legs: DARK, feet: LEATHER, over: ['robe', 43], extra: ['glasses', 2] },
  학생: { top: WHITE, legs: 5, feet: LEATHER, skirt: 5, neck: ['scarf', 5] },
  헌터: { top: DARK, legs: LEATHER, feet: LEATHER, over: ['vest', 41], extra: ['gloves', LEATHER], neck: ['cloak', 3, 33] },
  도적: { top: DARK, legs: BROWN, feet: LEATHER, over: ['vest', LEATHER], neck: ['scarf', 5], hat: ['bandana', DARK] },
  '지팡이 도적': { top: DARK, legs: DARK, feet: LEATHER, over: ['vest', BROWN], neck: ['cloak', WAND[0], WAND[1]], hat: ['bandana', DARK] },
  '숲 사냥꾼': { top: 19, legs: BROWN, feet: LEATHER, over: ['vest', LEATHER], hat: ['cowboy', 36, 19] },
  '보온석 관리인': { top: 34, legs: BROWN, feet: DARK, extra: ['gloves', LEATHER], over: ['suspenders', LEATHER], hair: { M: 'flattop', F: 'ponytail' } },
  '방앗간 주인': { top: WHITE, legs: BROWN, feet: LEATHER, over: ['vest', 15], skirt: 19 },
  '방앗간 일꾼': { top: WHITE, legs: BROWN, feet: LEATHER, tee: true, hat: ['bandana', 25] },
  '여관 주인': { top: WHITE, legs: DARK, feet: DARK, over: ['vest', 41], skirt: 39 },
  조리사: { top: WHITE, legs: BROWN, feet: LEATHER, over: ['suspenders', BROWN], skirt: 28, hair: { M: 'flattop' } },
  제빵사: { top: WHITE, legs: TAN, feet: LEATHER, over: ['overalls', 28], hair: { M: 'dapper', F: 'longbound' } },
  '농사 품꾼': { top: 21, legs: BROWN, feet: LEATHER, tee: true, over: ['overalls', 5], hat: ['straw', 28, 19] },
  '잡화점 안주인': { top: 25, legs: BROWN, feet: LEATHER, skirt: 28, hat: ['headscarf', 0] },
  대장장이: { top: LEATHER, legs: 2, feet: DARK, tee: true, over: ['overalls', LEATHER], extra: ['gloves', DARK] },
  '의수 장인': { top: 1, legs: LEATHER, feet: DARK, over: ['vest', DARK], extra: ['gloves', 1] },
  '의수상점 안주인': { top: 1, legs: DARK, feet: DARK, over: ['vest', LEATHER], skirt: DARK, hair: { F: 'bob1' } },
  '의수 장인 제자': { top: WHITE, legs: LEATHER, feet: DARK, tee: true, over: ['overalls', DARK], extra: ['gloves', 1] },
  '목수집 안주인': { top: 29, legs: BROWN, feet: LEATHER, skirt: BROWN, hat: ['headscarf', 6] },
  '목수 제자': { top: WHITE, legs: BROWN, feet: LEATHER, tee: true, over: ['overalls', 6], hat: ['bandana', 29] },
  '목수 겸 수레공': { top: 29, legs: BROWN, feet: LEATHER, over: ['overalls', 6], extra: ['gloves', 1] },
  재봉사: { top: WHITE, legs: 5, feet: LEATHER, over: ['vest', 46], skirt: 42, neck: ['scarf', 46] },
  의원: { top: WHITE, legs: DARK, feet: DARK, over: ['robe', 9], neck: ['mantle', 0] },
  약초꾼: { top: 21, legs: BROWN, feet: LEATHER, over: ['robe', 19], neck: ['mantle', 20] },
  운반꾼: { top: 1, legs: BROWN, feet: LEATHER, tee: true, over: ['suspenders', BROWN], extra: ['gloves', 1] },
  낚시꾼: { top: 12, legs: 5, feet: LEATHER, over: ['overalls', 14], hat: ['boater', 27, 39] },
  이주민: { top: 31, legs: BROWN, feet: LEATHER, neck: ['mantle', 26], hair: { M: 'bushy' } },
  '다친 여행자': { top: 31, legs: BROWN, feet: LEATHER, neck: ['mantle', 26] },
  '다친 사냥꾼': { top: 19, legs: BROWN, feet: LEATHER, over: ['vest', LEATHER] },
  '세금 실무자': { top: DARK, legs: DARK, feet: DARK, over: ['robe', 5], extra: ['glasses', 26] },
  징세관: { top: 31, legs: BROWN, feet: LEATHER, neck: ['mantle', 26], skirt: 31, hair: { F: 'longwavy' } },
  '연방 관리': { top: WHITE, legs: DARK, feet: DARK, over: ['robe', OFFICIAL[0]], neck: ['mantle', OFFICIAL[1]], hair: { M: 'dapper' } },
  '외지 행상인': { top: 19, legs: BROWN, feet: LEATHER, neck: ['cloak', 36, 28], hair: { M: 'ponytail', F: 'ponytail' } },
  현자: { top: WHITE, legs: BROWN, feet: LEATHER, over: ['robe', 15], neck: ['mantle', 25] },
  '현자 가문': { top: 26, legs: DARK, feet: DARK, over: ['vest', 15], neck: ['mantle', 20], skirt: 15 },
  마법사: { top: 43, legs: DARK, feet: DARK, over: ['robe', 44], neck: ['cloak', 52, 26], hat: ['wizard', 52, 26] },
  '마법사 제자': { top: WHITE, legs: DARK, feet: LEATHER, over: ['robe', 6], hat: ['wizard', 5, 25] },
  학자: { top: 27, legs: BROWN, feet: LEATHER, over: ['robe', 23], extra: ['glasses', 2], neck: ['cloak', 26, 28] },
  '잡화점 주인': { top: WHITE, legs: BROWN, feet: LEATHER, over: ['vest', 15], hat: ['boater', 36, 19] },
  '잡화점 아들': { top: 34, legs: 5, feet: LEATHER, tee: true, over: ['suspenders', BROWN] },
};
const TOWN_TOPS = [1, 6, 11, 21, 23, 26, 28, 39, 42, 47], FIELD_TOPS = [0, 5, 11, 15, 19, 21, 24, 26, 28, 34, 39, 46], WORK_LEGS = [5, 6, 20, 23, BROWN, LEATHER, 2], FEET = [31, BROWN, LEATHER, 2];
const HAIR_M: PartName[] = ['dapper', 'flattop', 'spiky1', 'spiky2', 'ponytail', 'twists', 'bushy', 'topknot', 'afro'];
const HAIR_F: PartName[] = ['bob1', 'bob2', 'longbound', 'longlush', 'longwavy', 'ponytail', 'twintail', 'afropuffs'];
/** 챙 있는 모자 밑으로 삐져나오지 않는 머리 */
const TUCKED = { M: ['dapper', 'flattop', 'ponytail'], F: ['longbound', 'bob1', 'longwavy'] } as const satisfies Record<string, readonly PartName[]>;

/** 정수 하나에서 여러 선택을 뽑는 섞기 (세계 난수를 쓰지 않는다) */
const pick = <T>(list: readonly T[], id: number, salt: number): T => {
  let h = (id * 2654435761 + salt * 97531) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
  return list[((h ^ (h >>> 13)) >>> 0) % list.length];
};
/** 머리 색줄 번호에 더하면 두 단계 어두워진다. 팩에 새까만 머리가 없어 검은 머리는 이렇게 만든다. 옷 색줄에 더하면 주름은 남기고 검게 누른다 */
const INKY = 100;
/** 타고난 머리색(units/people.ts dress)에 가까운 머리 색줄 가운데 하나 */
export function hairTone(rgb: RGB | undefined, id: number): number {
  const r = rgb?.[0] ?? 60;
  return pick(r < 35 ? [INKY + 2, INKY + 3] : r < 60 ? [37, INKY + 36] : r < 90 ? [37, 36] : r < 140 ? [36, 39, 35] : [1, 0], id, 7);
}
const skinTone = (rgb?: RGB) => { const r = rgb?.[0] ?? 214; return r >= 225 ? 0 : r >= 200 ? 4 : r >= 170 ? 9 : 15; };

/** 갑옷 한 벌. 투구가 머리를 덮으므로 머리 모양은 넣지 않는다 */
const plate = (tone: number): Piece[] => [['leatherPants', 2], ['shirt', DARK], ['plateBoots', tone], ['plateGloves', tone], ['plateMail', tone], ['plateHelm', tone]];
const leather = (tone: number, cap = tone): Piece[] => [['leatherPants', DARK], ['leatherShirt', tone], ['leatherBoots', LEATHER], ['leatherGloves', LEATHER], ['leatherCap', cap]];
/** 은빛 판금 (팩의 01번) */
const SILVER = 3;
/** 싸우는 일을 하는 사람의 갑옷. 기사는 모두 은빛 판금, 경비대장은 갈색 가죽에 은빛 판금 투구다 (2026-12-28 사용자 결정) */
export const ARMOR: Readonly<Record<string, readonly Piece[]>> = {
  기사: plate(SILVER), '상단 호위': leather(LEATHER, BROWN),
  경비대장: [['leatherPants', LEATHER], ['leatherShirt', LEATHER], ['leatherBoots', LEATHER], ['leatherGloves', LEATHER], ['plateHelm', SILVER]],
};
/** 경비병은 모두 황갈색 가죽 갑옷이고, 투구와 목도리 색만 사람마다 다르다 */
const GUARD_CAPS = [TAN, 7, 23, DARK], GUARD_SCARVES = [5, 41, 20, 26];
const guardSuit = (id: number): Piece[] => {
  const n = Math.abs(id);
  return [...['leatherPants', 'leatherShirt', 'leatherBoots', 'leatherGloves'].map((p) => [p as PartName, TAN] as const),
    ['leatherCap', GUARD_CAPS[n % 4]], ['scarf', GUARD_SCARVES[(n + (n >> 2)) % 4]]];
};
/** 싸울 때 칼을 뽑는 사람. 나머지는 주먹으로 싸운다 (활은 combat/effects.ts가 따로 그린다) */
const SWORDS = new Set([...Object.keys(ARMOR), '경비병', '헌터', '도적']);
/** 싸우는 자세. phase가 있으면 지금 치는 중이고, 없으면 상대를 노려본다 */
export const fightPose = (job: string | undefined, dir: number, phase?: number): Pose =>
  job && SWORDS.has(job) ? (phase === undefined ? { act: 'ready', dir } : { act: 'slash', dir, phase }) : { act: phase === undefined ? 'guard' : 'punch', dir };

/** NPC 팩으로 그리는 사람. 나머지는 모두 농부 그림이다 */
function folkOf({ id, gender, job, age = 0, role }: Who): Look | null {
  const women = gender === 'F';
  const as = (folk: FolkName, v = (Math.abs(id) % FOLK[folk].n) + (FOLK[folk].from ?? 1)): Look => ({ folk, v });
  if (role) return null;
  if (job === '영주') return as(women ? 'queen' : 'king', 2);
  if (job === '아이') return as(women ? 'girl' : 'boy');
  if (job === '무역주 상인') return as('merchantD'); // 고양이 탈과 꼬리를 단 사람
  if (job === '점술사') return as('mysticA', 1);
  if (age > 360 && job !== '현자') return as(women ? pick(['oldWomanA', 'oldWomanB', 'oldWomanC'] as const, id, 3) : pick(['oldManA', 'oldManB'] as const, id, 3)); // 옛 세대만 늙은 몸이다
  return null;
}
/** 토벌대 네 사람의 고정 복장 (docs/quest-board-party.md). 폭발은 검은 모자와 빨간 옷, 등 뒤로 넘긴 검은 망토에 옆머리가 긴 갈색 단발(2026-12-28 사용자 요청), 나머지 셋은 견본에서 확정 */
const PARTY_WEAR: Record<QuestPartyRole, readonly Piece[]> = {
  blast: [['body', 0], ['boots', 3], ['shirtF', 41], ['dressF', 41], ['cloak', INKY + 3, 26, 'open'], ['cloakBack', INKY + 3, 26], ['wizard', INKY + 3, 26], ['bob2', 37]],
  tank: [['body', 0], ['shirtF', 3], ['skirt', 25], ['plateBoots', 0], ['plateGloves', 0], ['plateMail', 0], ['ponytail', 34]],
  water: [['body', 0], ['boots', 13], ['shirtF', 0], ['dressF', 13], ['scarf', 18], ['longlush', 6]],
  wit: [['body', 0], ['boots', 32], ['pants', 33], ['shirt', 0], ['vest', 3], ['cloak', 18, 25], ['cloakBack', 18, 25], ['spiky1', INKY + 37]],
};

/** 한 사람의 겉모습. 같은 사람은 늘 같은 차림이다 */
export function lookOf(who: Who): Look {
  if (who.partyRole) return { wear: inOrder(PARTY_WEAR[who.partyRole]) };
  const folk = folkOf(who);
  if (folk) return folk;
  const { id, job, role } = who;
  if (role === 'hero') {
    return { wear: inOrder([['body', 0], ['shoes', who.hard?.legs ?? BROWN], ['pants', LEATHER], ['shirt', WHITE], ['vest', 5], ...(who.hard?.arms === undefined ? [] : [['gloves', who.hard.arms] as const]), ['ponytail', INKY + 3]]) };
  }
  if (role === 'clara') return { wear: inOrder([['body', 0], ['shoes', LEATHER], ['shirtF', WHITE], ['skirt', 2], ['mantle', 41], ['twintail', 47]]) };
  if (role === 'classmate') return { wear: inOrder([['body', 0], ['shoes', LEATHER], ['shirtF', WHITE], ['skirt', WHITE], ['mantle', 10], ['longwavy', 5]]) };
  const suit = job === '경비병' ? guardSuit(id) : ARMOR[role === 'knight' ? '기사' : job];
  if (suit) return { wear: inOrder([['body', skinTone(who.skin)], ...suit]) };
  const women = who.gender === 'F';
  // 이주민 여자는 낡은 샌들과 헝클어진 머리다 (사용자 결정: 부자처럼 보이지 않게)
  if (job === '이주민' && women) return { wear: inOrder([['body', skinTone(who.skin)], ['sandals', BROWN], ['teeF', 26], ['skirt', BROWN], ['spiky2', hairTone(who.hair, id)]]) };
  const field = job === '농부';
  const w: Wear = WEAR[job] ?? {
    top: pick(field ? FIELD_TOPS : TOWN_TOPS, id, 17), legs: pick(WORK_LEGS, id, 11), feet: pick(FEET, id, 13), tee: pick([true, false], id, 19),
    over: pick<Piece | undefined>([undefined, ['suspenders', BROWN], ['overalls', pick(WORK_LEGS, id, 11)], ['vest', pick(TOWN_TOPS, id, 23)]], id, 29),
    skirt: pick([undefined, 5, 19, 28, 39, 42], id, 31),
    hat: field ? pick<Piece>([['straw', 28, 19], ['straw', 30, 39], ['straw', 29, 5], ['bandana', 39], ['bandana', 5], ['cowboy', 36, 28]], id, 37) : undefined,
  };
  const dressed = women && w.skirt !== undefined;
  const list: Piece[] = [['body', skinTone(who.skin)], ['shoes', w.feet], [w.tee ? (women ? 'teeF' : 'tee') : women ? 'shirtF' : 'shirt', w.top]];
  list.push(dressed ? ['skirt', w.skirt!] : ['pants', w.legs]);
  if (w.over && !(dressed && w.over[0] === 'overalls')) list.push(w.over[0] === 'overalls' && women ? ['overallsF', w.over[1]] : w.over[0] === 'robe' && women ? ['dressF', w.over[1]] : w.over);
  if (w.neck) list.push(w.neck);
  if (w.neck?.[0] === 'cloak') list.push(['cloakBack', w.neck[1], w.neck[2]]);
  if (w.extra) list.push(w.extra);
  if (w.hat) list.push(w.hat);
  // 두건은 머리를 덮어 숨긴다
  if (w.hat?.[0] !== 'bandana' && w.hat?.[0] !== 'headscarf') {
    const style = w.hair?.[women ? 'F' : 'M'] ?? pick(w.hat ? TUCKED[women ? 'F' : 'M'] : women ? HAIR_F : HAIR_M, id, 5);
    list.push([style, hairTone(who.hair, id), style === 'topknot' ? 38 : undefined]);
  }
  return { wear: inOrder(list) };
}
/** 아래에 입는 것부터 */
const inOrder = (list: readonly Piece[]) => [...list].sort((a, b) => PARTS[a[0]].order - PARTS[b[0]].order);

// ───────── 그림 불러오기와 물들이기 ─────────
const art = new Map<string, HTMLImageElement>();
/** 묶은 그림 한 장. 폰에서 한 장이 끊겨 전부 옛 그림이 되지 않게 한 번 더 받아 본다 */
export async function manaImage(path: string, again = true): Promise<HTMLImageElement> {
  const im = new Image();
  im.src = `/mana-seed/${path}.png${again ? '' : '?again'}`;
  try {
    await im.decode();
    return im;
  } catch (err) {
    if (again) return manaImage(path, false);
    throw err;
  }
}
export async function loadManaPeople() {
  await Promise.all(PEOPLE_FILES.map(async (name) => { art.set(name, await manaImage(`people/${name}`)); }));
}
/** 이모티콘 시트 (render/feelings.ts emojiAt). 새 그림을 받았을 때만 부른다 */
export const manaEmoji = () => art.get('emoji')!;
/** 폭발(메이브)을 따라다니는 검은 고양이 시트 (render/blackCat.ts) */
export const manaBlackCat = () => art.get('black-cat');
const ramps = new Map<string, Uint8ClampedArray>();
/** 색줄에서 색 하나 (색 하나가 2×2점) */
function rampColor(ramp: keyof typeof RAMPS, line: number, k: number): [number, number, number] {
  const im = art.get(`ramp-${ramp}`)!;
  let d = ramps.get(ramp);
  if (!d) {
    const [, g] = canvas(im.width, im.height);
    g.drawImage(im, 0, 0);
    ramps.set(ramp, d = g.getImageData(0, 0, im.width, im.height).data);
  }
  const i = (line * 2 * im.width + k * 2) * 4;
  return [d[i], d[i + 1], d[i + 2]];
}
/** 재질 색에 가장 가까운 3색줄 번호 (굳은 팔다리) */
export function nearestTone([r, g, b]: RGB): number {
  let best = 0, far = Infinity;
  for (let line = 0; line < 48; line++) {
    const c = rampColor('c3', line, 1);
    const d = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2;
    if (d < far) { far = d; best = line; }
  }
  return best;
}
/** 기본 색 → 고른 색줄의 색 */
function dyeOf([part, tone, tone2]: Piece) {
  const map = new Map<number, [number, number, number]>();
  DYES[PARTS[part].dye].forEach(([ramp, base], n) => base.forEach((from, k) => {
    const line = n ? tone2 ?? tone : tone;
    if (line < INKY) map.set(from, rampColor(ramp, line, k));
    else if (ramp === 'hair') map.set(from, rampColor(ramp, line - INKY, Math.min(5, k + 2)));
    else {
      const [r, g, b] = rampColor(ramp, line - INKY, k);
      map.set(from, [Math.round(r * 0.36), Math.round(g * 0.36), Math.round(b * 0.36)]);
    }
  }));
  return nearLut(map);
}
/** 그림의 색을 표대로 바꾼다 */
function repaint(g: CanvasRenderingContext2D, w: number, h: number, dye: ReadonlyMap<number, readonly [number, number, number]>) {
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const to = d[i + 3] ? dye.get(packRgb(d[i], d[i + 1], d[i + 2])) : undefined;
    if (to) [d[i], d[i + 1], d[i + 2]] = to;
  }
  g.putImageData(img, 0, 0);
}
/**
 * 맥주를 마시는 칸은 원본이 계산대 앞 그림이라 무릎 아래가 없다. 의자에 앉은 칸(sit)의 앞다리를 이어 붙이고,
 * 윗몸은 앉은 칸의 엉덩이 높이에 맞춰 옮긴다. 숫자는 BOX 안의 점이다. 옷 조각마다 똑같이 자르므로 바지·치마·신발도 이어진다
 */
const DRINK = { cells: ACTS.barDrink.r!.map((x) => x.cell), sit: ACTS.chair.r![0].cell, dx: 3, dy: -3, waist: 37, hip: 43, leg: { x: 29, y: 32 } } as const;
const packAt = (cell: number): [number, number] => { const k = CELLS.indexOf(cell); return [(k % PACK_COLS) * BOX.w, Math.floor(k / PACK_COLS) * BOX.h]; };
function drinkSeated(part: PartName, cell: number): HTMLCanvasElement {
  const { sit, dx, dy, waist, hip, leg } = DRINK, im = art.get(part)!, [sx, sy] = packAt(cell), [lx, ly] = packAt(sit);
  const [c, g] = canvas(BOX.w, BOX.h), [l, lg] = canvas(BOX.w, BOX.h);
  const w = BOX.w - leg.x, h = BOX.h - leg.y;
  lg.drawImage(im, lx + leg.x, ly + leg.y, w, h, leg.x, leg.y, w, h);
  lg.globalCompositeOperation = 'destination-out'; // 무릎 앞으로 나온 팔은 바지에 가리지 않는다
  lg.drawImage(art.get('body')!, sx, sy, BOX.w, waist, dx, dy, BOX.w, waist);
  g.drawImage(im, sx, sy + waist, BOX.w, hip - waist, dx, waist + dy, BOX.w, hip - waist);
  g.drawImage(l, 0, 0);
  g.drawImage(im, sx, sy, BOX.w, waist, dx, dy, BOX.w, waist);
  return c;
}
const UP_CELLS = new Set(Object.values(ACTS).flatMap((a: Act) => a.u?.map((x) => x.cell) ?? []));
const SIDE_CELLS = new Set(Object.values(ACTS).flatMap((a: Act) => a.r?.map((x) => x.cell) ?? []));
/**
 * 망토 앞자락을 등 뒤로 넘긴다. 팩의 망토는 서 있으면 옷을 다 덮어서, 걸쇠 줄 아래로는 몸에 겹치는 점을 지우고 몸 밖으로 나온 자락만 남긴다.
 * 옆모습은 걸쇠보다 뒤쪽 자락을 남기고, 뒷모습은 그대로 둔다. g에는 아직 물들이지 않은 망토가, body에는 망토 없이 입은 몸이 있다
 */
function openCloak(g: CanvasRenderingContext2D, body: HTMLCanvasElement, cells: readonly number[]) {
  const img = g.getImageData(0, 0, body.width, BOX.h), d = img.data, under = body.getContext('2d')!.getImageData(0, 0, body.width, BOX.h).data;
  const clasp = new Set<number>(DYES.c3[0][1]);
  cells.forEach((cell, n) => {
    if (UP_CELLS.has(cell)) return;
    let low = -1, left: number = BOX.w;
    const each = (fn: (x: number, y: number, i: number) => void) => { for (let y = 0; y < BOX.h; y++) for (let x = 0; x < BOX.w; x++) { const i = (y * body.width + n * BOX.w + x) * 4; if (d[i + 3]) fn(x, y, i); } };
    each((x, y, i) => { if (clasp.has(packRgb(d[i], d[i + 1], d[i + 2]))) { low = Math.max(low, y); left = Math.min(left, x); } });
    if (low < 0) return;
    each((x, y, i) => { if (y > low + 1 && under[i + 3] && !(SIDE_CELLS.has(cell) && x < left - 1)) d[i + 3] = 0; });
  });
  g.putImageData(img, 0, 0);
}
/** 옷 조각들을 겹쳐 칸들을 한 줄로 늘어놓은 그림 */
function compose(wear: readonly Piece[], cells: readonly number[]): HTMLCanvasElement {
  const [c, g] = canvas(cells.length * BOX.w, BOX.h);
  const [t, tg] = canvas(c.width, c.height);
  for (const piece of wear) {
    tg.clearRect(0, 0, t.width, t.height);
    cells.forEach((cell, n) => {
      if (DRINK.cells.includes(cell)) return tg.drawImage(drinkSeated(piece[0], cell), n * BOX.w, 0);
      tg.drawImage(art.get(piece[0])!, ...packAt(cell), BOX.w, BOX.h, n * BOX.w, 0, BOX.w, BOX.h);
    });
    if (piece[3] === 'open') openCloak(tg, compose(wear.filter(([p]) => p !== 'cloakBack' && PARTS[p].order < PARTS.cloak.order), cells), cells);
    repaint(tg, t.width, t.height, dyeOf(piece));
    g.drawImage(t, 0, 0);
  }
  return c;
}

// ───────── 남은 몸 그림 (ui/hud.ts 고른 사람 창) ─────────
/** 몸 그림에서 오려 쓰는 자리: 앞을 보고 선 칸의 사람 둘레 */
export const FIGURE = { x: 17, y: 11, w: 22, h: 33 } as const;
/** 앞을 보고 선 몸의 한 점이 어느 부위인가. 마주 본 사람이라 오른팔이 왼쪽에 있다 */
const partAt = (x: number, y: number): BodyPart => (y < 27 ? '머리'
  : y < 37 && x <= 24 ? '오른팔' : y < 37 && x >= 31 ? '왼팔' : y < 37 ? '몸통' : x <= 27 ? '오른다리' : '왼다리');
const figures = new Map<string, HTMLCanvasElement>();
/**
 * 얇은 속옷만 입은 그 사람의 몸. 피부·머리·모자는 지도의 모습 그대로다.
 * lost = 잃은 부위(빈 자리에 테두리만 남는다), hard = 재질로 굳은 부위(그 재질 색으로 물든다)
 */
export function figurePic(who: Who, lost: readonly BodyPart[], hard: readonly BodyPart[], tint: RGB): HTMLCanvasElement | null {
  if (!art.has('body')) return null;
  const look = lookOf(who), worn = 'wear' in look ? look.wear : [], women = who.gender === 'F';
  const top = worn.filter(([p]) => PARTS[p].order >= 12);
  // 아이·노인처럼 한 장으로 그려진 사람은 조각이 없어 타고난 머리색으로 고른다
  if (!top.length) top.push([pick(women ? HAIR_F : HAIR_M, who.id, 5), hairTone(who.hair, who.id), 38]);
  const base: Piece[] = [worn.find(([p]) => p === 'body') ?? ['body', skinTone(who.skin)], ['shorts', BROWN], [women ? 'teeF' : 'tee', WHITE]];
  const key = JSON.stringify([base, top, lost, hard, hard.length ? tint : 0]);
  const known = figures.get(key);
  if (known) return known;
  const c = compose(base, [0]), g = c.getContext('2d')!, img = g.getImageData(0, 0, c.width, c.height), d = img.data, src = d.slice();
  const solid = (x: number, y: number, part: BodyPart) => src[(y * c.width + x) * 4 + 3] > 0 && partAt(x, y) === part;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = (y * c.width + x) * 4, part = partAt(x, y);
    if (!src[i + 3]) continue;
    if (lost.includes(part)) {
      const edge = !solid(x - 1, y, part) || !solid(x + 1, y, part) || !solid(x, y - 1, part) || !solid(x, y + 1, part);
      [d[i], d[i + 1], d[i + 2], d[i + 3]] = edge ? [150, 84, 72, 255] : [0, 0, 0, 90];
    } else if (hard.includes(part)) {
      const light = Math.min(1.15, (src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11) / 200);
      for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, tint[k] * light);
    }
  }
  g.putImageData(img, 0, 0);
  g.drawImage(compose(top, [0]), 0, 0);
  figures.set(key, c);
  return c;
}

/** 한 벌의 그림. 동작마다 처음 할 때 만들어 둔다 */
export interface Doll { look: Look; sheets: Map<ActName, HTMLCanvasElement> }
const anims = new Map<string, Anim>();
/** 겉모습 한 벌의 Anim. 같은 차림은 함께 쓴다. 칸 그림은 화면에 나올 때 만든다 */
export function manaAnim(look: Look): Anim {
  const key = JSON.stringify(look);
  const known = anims.get(key);
  if (known) return known;
  const doll: Doll = { look, sheets: new Map() };
  let icon: HTMLCanvasElement | undefined;
  const a: Anim = {
    get idle() { return sheetOf(doll, 'idle'); },
    get walk() { return sheetOf(doll, 'idle'); },
    get icon() {
      if (icon) return icon;
      const [c, g] = canvas(12, 12);
      const [im, x, y, w] = frameOf(doll, 'idle', 0);
      g.drawImage(im, x + w / 2 - 8, y + ('folk' in look ? 0 : 14 - BOX.y), 16, 16, 0, 0, 12, 12);
      return icon = c;
    },
    idleN: 1, walkN: 1, foot: 21, top: 7, cx: 15.5, calm: [0], doll,
  };
  anims.set(key, a);
  return a;
}
const folkAt = (look: { folk: FolkName; v: number }) => FOLK_LIST.findIndex((f) => f.name === look.folk && f.v === look.v);
/** 농부 그림은 [동작 시트], NPC 팩은 [묶은 시트에서 오려 낸 128×128] */
function sheetOf(doll: Doll, act: ActName): HTMLCanvasElement {
  const slot = 'folk' in doll.look || act === 'walk' ? 'idle' : act;
  let c = doll.sheets.get(slot);
  if (!c) {
    if ('folk' in doll.look) {
      const k = folkAt(doll.look);
      const [cut, g] = canvas(128, 128);
      g.drawImage(art.get('folk')!, (k % FOLK_COLS) * 128, Math.floor(k / FOLK_COLS) * 128, 128, 128, 0, 0, 128, 128);
      c = cut;
    } else c = compose(doll.look.wear, sheetCells(slot));
    doll.sheets.set(slot, c);
  }
  return c;
}
/** 농부 그림에서 한 칸의 자리 */
function frameOf(doll: Doll, act: ActName, cell: number): [HTMLCanvasElement, number, number, number, number] {
  const im = sheetOf(doll, act);
  return 'folk' in doll.look ? [im, 0, 0, 32, 32] : [im, sheetCells(act).indexOf(cell) * BOX.w, 0, BOX.w, BOX.h];
}

// ───────── 동작 고르기 ─────────
export interface Pose {
  act: ActName;
  /** 0 아래, 1 위, 2 왼쪽, 3 오른쪽 */
  dir: number;
  /** 그림을 옮기는 점 [오른쪽, 위] (말 위에 앉을 때) */
  shift?: readonly [number, number];
  /** 한 번짜리 동작이 얼마나 나아갔나 (0~1). 없으면 되풀이한다 */
  phase?: number;
  /** 자는 침대에 제 이불 그림이 있다 (새 그림 방, mana.ts manaBedShift). 없으면 이불을 따로 덮는다 */
  quilted?: boolean;
  /** 제 일을 하는 장면이 있는 NPC 팩 사람 (manaCells.ts FOLK_ACTS): 앉아서 팔기, 구슬 들여다보기 */
  craft?: boolean;
}
/** 지금 보일 장면. seed = 사람마다 박자를 어긋나게 */
export function shotOf({ act, dir, phase }: Pose, now: number, seed = 0): Shot & { flip: boolean } {
  const a: Act = ACTS[act];
  const side = dir >= 2;
  const list = (side ? a.r : dir === 1 ? a.u : a.d) ?? a.r ?? a.d ?? a.u!;
  const total = list.reduce((sum, x) => sum + x.ms, 0);
  let t = phase === undefined ? (now + seed * 137) % total : Math.min(0.9999, Math.max(0, phase)) * total;
  const shot = list.find((x) => (t -= x.ms) < 0) ?? list[list.length - 1];
  return { ...shot, flip: !!shot.flip !== (dir === 2 && list === a.r) };
}
/** 이 방향에서 동작 한 번이 걸리는 시간 (ms) */
const lengthOf = (act: ActName, dir: number) => {
  const a: Act = ACTS[act];
  return ((dir >= 2 ? a.r : dir === 1 ? a.u : a.d) ?? a.r ?? a.d ?? a.u!).reduce((sum, x) => sum + x.ms, 0);
};
/** 밭일 하나를 보여 주는 시간. 주민은 한 칸을 일하고 두 턴(2초) 그 자리에 머문다 */
const DEED_MS = 1950;
/** 낫으로 베는 작물. 나머지는 손으로 뽑거나 딴다 */
const REAPED = ['lampWheat', 'torchCorn'];
/** 방금 한 밭일 → 동작. 끝났으면 null */
export function deedPose(deed: FieldDeed | undefined, dir: number, now: number): Pose | null {
  const t = deed ? now - deed.at : -1;
  if (!deed || t < 0 || t >= DEED_MS) return null;
  if (deed.act === 'water') return { act: 'water', dir, phase: (t < 250 ? t : 250 + ((t - 250) % 300)) / 550 }; // 물뿌리개를 한 번 들고 죽 붓는다
  const act: ActName = deed.act === 'till' ? 'hoe' : deed.act === 'sow' ? 'seed' : deed.act === 'well' ? 'haul' : deed.act === 'harvest' && !REAPED.includes(deed.cropId ?? '') ? 'gather' : 'sickle';
  const len = lengthOf(act, dir);
  return { act, dir, phase: act === 'gather' ? Math.min(1, t / len) : (t % len) / len };
}
/** 할 일을 마친 농부가 밭을 돌보는 모습. null = 가만히 선다 */
const TEND = {
  crop: ['weed', 'weed', 'look', 'weed', 'drink', null],
  bare: ['hoe', 'weed', 'hoe', 'look', 'drink', null],
} as const satisfies Record<string, readonly (ActName | null)[]>;
const TEND_MS = 4200;
/** 몇 초마다 동작을 바꾼다. 사람마다 때와 차례가 다르다. planted = 작물이 선 자리 (괭이로 찍지 않는다) */
export function tendPose(planted: boolean, dir: number, now: number, seed: number): Pose | null {
  const clock = now + seed * 977, turn = Math.floor(clock / TEND_MS), t = clock - turn * TEND_MS;
  const list = TEND[planted ? 'crop' : 'bare'], act = list[Math.floor(hash01(seed, turn, 931) * list.length)];
  if (!act) return null;
  const len = lengthOf(act, dir), times = act === 'drink' || act === 'look' ? 1 : 3;
  return t < len * times ? { act, dir, phase: (t % len) / len } : null;
}
/** 가만히 선 자리에서 하는 일 → 동작. 일하는 틈틈이 쉰다. 읽기만 한다 */
export function workPose(key: string | null | undefined, dir: number, now: number, seed: number): Pose | null {
  const beat = (now + seed * 217) % 3600;
  switch (key) {
    case 'forge1': case 'forge2': case 'wood1': case 'wood2': case 'build': return beat < 3300 ? { act: 'smith', dir: dir === 2 ? 2 : 3 } : null;
    case 'fish1': case 'fish2': return { act: 'wait', dir };
    case 'study': case 'sew1': case 'sew2': case 'bake': case 'med1': case 'med2': case 'mill1': case 'mill2': case 'inn1': case 'inn2': return dir === 1 ? { act: 'desk', dir } : null;
    case 'hens': return (now + seed * 217) % 5200 < lengthOf('seed', dir) * 2 ? { act: 'seed', dir, phase: (((now + seed * 217) % 5200) / lengthOf('seed', dir)) % 1 } : null;
    case 'porch': case 'roadHurt': return { act: 'floor', dir };
    default: return null;
  }
}

// ───────── 그리기 ─────────
interface Placed { setFlipX(v: boolean): Placed; setOrigin(x: number, y?: number): Placed; setRotation(r: number): Placed }
interface Brush { image(src: HTMLCanvasElement | HTMLImageElement, x: number, y: number, w: number, h: number, sx?: number, sy?: number, sw?: number, sh?: number): unknown }
const FOLK_ROW = [0, 2, 3, 1]; // NPC 팩의 줄은 아래·오른쪽·위·왼쪽이다
let quilt: HTMLCanvasElement | undefined;
/** 잘 때 덮는 이불 (팩에 사람 위에 덮는 이불이 따로 없어 칠한다) */
function quiltPic() {
  if (quilt) return quilt;
  const [c, g] = canvas(26, 17);
  const fill = (color: string, x: number, y: number, w: number, h: number) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  fill('#181818', 1, 0, 24, 17); fill('#181818', 0, 1, 26, 15);
  fill('#5b7f6a', 1, 1, 24, 15); fill('#364a3f', 1, 13, 24, 3); fill('#e8d0b0', 1, 1, 24, 4); fill('#b8a080', 1, 4, 24, 1);
  return quilt = c;
}
/** NPC 팩 사람(아이·노인·상인·영주)은 감정 동작이 없어 제자리에서 들썩인다: [높이(그림 점), 한 번 걸리는 시간(ms)] */
const HOP: Partial<Record<ActName, readonly [number, number]>> = { laugh: [1.5, 320], stomp: [2, 320], shocked: [3, 420], wave: [1.5, 520], thumbs: [1.5, 640], sing: [1.5, 600] };
/** NPC 팩 사람도 손에 드는 칼·연장·음표는 농부 그림의 것을 같은 자리에 겹쳐 그린다 */
const HELD = new Set<ActName>(['slash', 'ready', 'hoe', 'mine', 'chop', 'sickle', 'water', 'seed', 'smith', 'cast', 'wait', 'bite', 'catch', 'sing']);
/** 앉거나 쪼그리는 동작은 다리를 이만큼 감추고 몸을 낮춘다 (그림 점) */
const LOW: Partial<Record<ActName, number>> = { chair: 4, barDrink: 4, slump: 6, floor: 6, weed: 5, gather: 4, pick: 4 };
/** 물에 잠겨 보이지 않는 높이 (그림 점) */
const SINK = 12;
/** 칸 (X, Y) 위에 사람을 그린다. S = 화면에서 한 칸 크기 (그림 16점). sunk = 물속이라 허리 아래를 그리지 않는다 */
export function drawDoll(stage: Brush, doll: Doll, X: number, Y: number, S: number, pose: Pose, now: number, seed: number, sunk = false) {
  const p = S / 16;
  const [ox, oy] = pose.shift ?? [0, 0];
  const left = X + S / 2 - (32 - ox) * p, top = Y + S - (46 + oy) * p; // 64점 칸의 왼쪽 위. 발끝(43째 줄)이 칸 바닥보다 두 점 위에 선다
  /** 손에 든 도구. dx·dy = 옆과 아래로 옮기는 점 */
  const held = (shot: Shot & { flip: boolean }, dx = 0, dy = 0) => {
    if (shot.fx === undefined) return;
    const { w, h, ox, oy, cols } = FX_CELL;
    const x = shot.flip ? 64 - (w - ox) : -ox;
    (stage.image(art.get('fx')!, left + (x + dx) * p, top + (dy - oy) * p, w * p, h * p, (shot.fx % cols) * w, Math.floor(shot.fx / cols) * h, w, h) as Placed).setFlipX(shot.flip);
  };
  if ('folk' in doll.look) {
    const craft = pose.craft && !sunk ? FOLK_ACTS[doll.look.folk] : undefined;
    if (craft) {
      const { folk, v } = doll.look, row = FOLK_ACT_LIST.findIndex((f) => f.name === folk && f.v === v);
      stage.image(art.get('folk-act')!, left + 16 * p, top + 12 * p, 32 * p, 32 * p, (Math.floor(now / craft.ms) % craft.at.length) * 32, row * 32, 32, 32);
      return;
    }
    const im = sheetOf(doll, 'idle');
    const moving = pose.act === 'walk' || pose.act === 'carry';
    const f = moving ? Math.floor((now + seed * 137) / 150) % 4 : 0;
    const low = LOW[pose.act] ?? 0;
    const h = 32 - (sunk ? SINK : low);
    const shot = !sunk && HELD.has(pose.act) ? shotOf(pose, now, seed) : undefined;
    if (pose.act === 'lie') {
      const lying = stage.image(im, X + S / 2, Y + S - 10 * p, 32 * p, 32 * p, 0, 0, 32, 32) as Placed;
      lying.setOrigin(0.5, 0.5).setRotation(Math.PI / 2);
      return;
    }
    const [hop, ms] = HOP[pose.act] ?? [0, 1];
    // 칼이나 연장을 내미는 순간에는 몸도 그쪽으로 나간다. 옆모습은 팔이 짧아 더 나가야 칼이 손에 닿는다
    const push = shot && pose.phase !== undefined && pose.phase > 0.25 ? (pose.dir >= 2 ? 5 : 2) : 0;
    const [px, py] = pose.dir === 0 ? [0, push] : pose.dir === 1 ? [0, -push] : [pose.dir === 2 ? -push : push, 0];
    if (shot?.back) held(shot);
    stage.image(im, left + (16 + px) * p, top + (12 + py + 32 - h - hop * Math.abs(Math.sin((Math.PI * now) / ms))) * p, 32 * p, h * p, f * 32, FOLK_ROW[pose.act === 'sleep' ? 0 : pose.dir] * 32, 32, h);
    if (shot && !shot.back) held(shot, -px); // 팔이 짧은 만큼 도구를 몸 쪽으로 당긴다
  } else {
    const shot = shotOf(pose, now, seed);
    if (shot.back) held(shot);
    const [im, sx, sy, w, full] = frameOf(doll, pose.act, shot.cell);
    const h = sunk ? 44 - SINK - BOX.y : full;
    (stage.image(im, left + (shot.flip ? 64 - BOX.x - BOX.w : BOX.x) * p, top + (BOX.y + (sunk ? SINK : 0)) * p, w * p, h * p, sx, sy, w, h) as Placed).setFlipX(shot.flip);
    if (!shot.back) held(shot, ...(pose.act === 'barDrink' ? [shot.flip ? -DRINK.dx : DRINK.dx, DRINK.dy] as const : []));
  }
  if (pose.act === 'sleep' && !pose.quilted) stage.image(quiltPic(), left + 19 * p, top + 30 * p, 26 * p, 17 * p);
}
/** 사람을 머리 위로 들 때 들린 몸의 맨 아래가 닿는 높이: 칸 바닥에서 위로 (그림 점). 두 팔이 뻗은 끝보다 조금 낮아 손에 얹힌다 */
const LIFT = 27;
const trims = new WeakMap<HTMLCanvasElement, readonly [x: number, y: number, w: number, h: number]>();
/** 그림에서 칠해진 부분만 두른 네모. 그림마다 한 번만 잰다 */
export function trimOf(im: HTMLCanvasElement): readonly [x: number, y: number, w: number, h: number] {
  let box = trims.get(im);
  if (!box) {
    const { width: w, height: h } = im, d = im.getContext('2d')!.getImageData(0, 0, w, h).data;
    let [x0, y0, x1, y1] = [w, h, -1, -1];
    for (let i = 0; i < w * h; i++) {
      if (!d[i * 4 + 3]) continue;
      const x = i % w, y = (i / w) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      y1 = y;
    }
    trims.set(im, box = x1 < 0 ? [0, 0, w, h] : [x0, y0, x1 - x0 + 1, y1 - y0 + 1]);
  }
  return box;
}
/** 들린 몸을 놓을 자리 (화면 점): 드는 사람의 칸 (X, Y) 가운데에, 원래 크기 그대로 머리 위에 가로로 눕힌다 */
export function overheadSpot([, , w, h]: readonly [number, number, number, number], X: number, Y: number, S: number): [x: number, y: number, w: number, h: number] {
  const p = S / 16;
  return [Math.round(X + S / 2 - (w * p) / 2), Math.round(Y + S - (LIFT + h) * p), w * p, h * p];
}
/** 땅에 누운 그림 한 장 (시체·들려 가는 사람). 64×64 */
export function lyingPic(doll: Doll): HTMLCanvasElement {
  const [c, g] = canvas(64, 64);
  if ('folk' in doll.look) {
    g.translate(32, 34);
    g.rotate(Math.PI / 2);
    g.drawImage(sheetOf(doll, 'idle'), 0, 0, 32, 32, -16, -16, 32, 32);
  } else {
    const [im, x, y, w, h] = frameOf(doll, 'lie', ACTS.lie.d[0].cell);
    g.drawImage(im, x, y, w, h, BOX.x, BOX.y, w, h);
  }
  return c;
}
