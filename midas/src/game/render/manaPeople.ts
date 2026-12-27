// Mana Seed 사람 그림. 주요 인물·농부·장인·학생과 갑옷 입은 사람은 농부 그림(동작이 많다), 영주·상인·아이·경비병과 들러리 주민은 NPC 팩(걷기만 있다)으로 그린다.
// 누가 무엇을 입는지는 번호·직업·타고난 색으로만 정한다. 세계 난수를 쓰지 않고 게임 상태를 바꾸지 않는다.
// 그림은 scripts/pack-mana.mjs가 묶은 midas/mana-seed/people/에서 온다. 동작표와 조각 목록은 render/manaCells.ts.

import { hash01 } from '../core/random';
import type { RGB } from '../core/types';
import type { FieldDeed } from '../village/fieldDeeds';
import { ACTS, BOX, CELLS, DYES, FOLK, FOLK_COLS, FOLK_DYES, FOLK_LIST, FX_CELL, PACK_COLS, PARTS, PEOPLE_FILES, RAMPS, sheetCells, type Act, type ActName, type FolkName, type PartName, type Shot } from './manaCells';
import type { Anim } from './sprites';
import { nearLut, packRgb } from './colorLut';
import { canvas } from './world';

// ───────── 누가 무엇을 입나 ─────────
/** 옷 조각 하나: 조각 이름, 색줄 번호, (색이 둘인 조각의) 둘째 색줄 번호 */
export type Piece = readonly [part: PartName, tone: number, tone2?: number];
export type Look = { folk: FolkName; v: number; /** 0번 판에 입힐 색줄: 피부, 머리, 옷, 덧옷 */ dye?: readonly [skin: number, hair: number, cloth: number, trim: number] } | { wear: readonly Piece[] };
export interface Who { id: number; gender?: 'M' | 'F'; job: string; age?: number; hair?: RGB; skin?: RGB; role?: 'hero' | 'clara' | 'classmate' | 'knight'; /** 굳은 팔·다리의 재질 색줄 */ hard?: { arms?: number; legs?: number } }

/** 일터 옷. 상의·바지·신발 색은 3색줄, 모자·숄은 4색줄 번호 (mana-seed 원본 palettes) */
interface Wear { top: number; legs: number; feet: number; tee?: boolean; over?: Piece; hat?: Piece; neck?: Piece; extra?: Piece; /** 여자는 바지 대신 이 색 치마 */ skirt?: number }
const BROWN = 32, DARK = 3, LEATHER = 33, WHITE = 0, TAN = 28;
const WEAR: Record<string, Wear> = {
  강꾼: { top: 1, legs: 5, feet: LEATHER, extra: ['gloves', 2], hat: ['bandana', 5] },
  흙꾼: { top: TAN, legs: BROWN, feet: LEATHER, tee: true, hat: ['bandana', 39] },
  상인: { top: WHITE, legs: BROWN, feet: LEATHER, over: ['vest', 30], skirt: 29 },
  교사: { top: WHITE, legs: DARK, feet: LEATHER, over: ['robe', 43], extra: ['glasses', 2] },
  학생: { top: WHITE, legs: 5, feet: LEATHER, skirt: 5, neck: ['scarf', 5] },
  헌터: { top: DARK, legs: LEATHER, feet: LEATHER, over: ['vest', 41], extra: ['gloves', LEATHER], neck: ['cloak', 3, 33] },
  도적: { top: DARK, legs: BROWN, feet: LEATHER, over: ['vest', LEATHER], neck: ['scarf', 5], hat: ['bandana', DARK] },
  '지팡이 도적': { top: DARK, legs: DARK, feet: LEATHER, over: ['vest', BROWN], neck: ['cloak', 3, 33], hat: ['bandana', DARK] },
  '숲 사냥꾼': { top: 19, legs: BROWN, feet: LEATHER, over: ['vest', LEATHER], hat: ['cowboy', 36, 19] },
  '보온석 관리인': { top: 34, legs: BROWN, feet: DARK, extra: ['gloves', LEATHER], over: ['suspenders', LEATHER] },
  '방앗간 주인': { top: WHITE, legs: BROWN, feet: LEATHER, over: ['vest', 15], skirt: 19 },
  '방앗간 일꾼': { top: WHITE, legs: BROWN, feet: LEATHER, tee: true, hat: ['bandana', 25] },
  '여관 주인': { top: WHITE, legs: DARK, feet: DARK, over: ['vest', 41], skirt: 39 },
  조리사: { top: WHITE, legs: BROWN, feet: LEATHER, over: ['suspenders', BROWN], hat: ['bandana', 0], skirt: 28 },
  제빵사: { top: WHITE, legs: TAN, feet: LEATHER, over: ['overalls', 28], hat: ['bandana', 43] },
  대장장이: { top: LEATHER, legs: 2, feet: DARK, tee: true, over: ['overalls', LEATHER], extra: ['gloves', DARK] },
  '의수 장인': { top: 1, legs: LEATHER, feet: DARK, over: ['vest', DARK], extra: ['gloves', 1] },
  '의수상점 안주인': { top: 1, legs: DARK, feet: DARK, over: ['vest', LEATHER], skirt: DARK },
  '의수 장인 제자': { top: WHITE, legs: LEATHER, feet: DARK, tee: true, over: ['overalls', DARK], extra: ['gloves', 1] },
  '목수집 안주인': { top: 29, legs: BROWN, feet: LEATHER, skirt: BROWN, hat: ['headscarf', 6] },
  '목수 제자': { top: WHITE, legs: BROWN, feet: LEATHER, tee: true, over: ['overalls', 6], hat: ['bandana', 29] },
  '목수 겸 수레공': { top: 29, legs: BROWN, feet: LEATHER, over: ['overalls', 6], extra: ['gloves', 1] },
  재봉사: { top: WHITE, legs: 5, feet: LEATHER, over: ['vest', 46], skirt: 42, neck: ['scarf', 46] },
  의원: { top: WHITE, legs: DARK, feet: DARK, over: ['robe', 9], neck: ['mantle', 0] },
  약초꾼: { top: 21, legs: BROWN, feet: LEATHER, over: ['robe', 19], neck: ['mantle', 20] },
  운반꾼: { top: 1, legs: BROWN, feet: LEATHER, tee: true, over: ['suspenders', BROWN], extra: ['gloves', 1] },
  낚시꾼: { top: 12, legs: 5, feet: LEATHER, over: ['overalls', 14], hat: ['boater', 27, 39] },
  이주민: { top: 31, legs: BROWN, feet: LEATHER, neck: ['mantle', 26], skirt: 31 },
  '다친 여행자': { top: 31, legs: BROWN, feet: LEATHER, neck: ['mantle', 26] },
  '다친 사냥꾼': { top: 19, legs: BROWN, feet: LEATHER, over: ['vest', LEATHER] },
  '세금 실무자': { top: DARK, legs: DARK, feet: DARK, over: ['robe', 5], extra: ['glasses', 26] },
  현자: { top: WHITE, legs: BROWN, feet: LEATHER, over: ['robe', 15], neck: ['mantle', 25] },
  '현자 가문': { top: 26, legs: DARK, feet: DARK, over: ['vest', 15], neck: ['mantle', 20], skirt: 15 },
  마법사: { top: 43, legs: DARK, feet: DARK, over: ['robe', 44], neck: ['cloak', 52, 26], hat: ['wizard', 52, 26] },
  '마법사 제자': { top: WHITE, legs: DARK, feet: LEATHER, over: ['robe', 6], hat: ['wizard', 5, 25] },
  학자: { top: 27, legs: BROWN, feet: LEATHER, over: ['robe', 23], extra: ['glasses', 2], neck: ['cloak', 26, 28] },
  '잡화점 주인': { top: WHITE, legs: BROWN, feet: LEATHER, over: ['vest', 15], hat: ['boater', 36, 19] },
  '잡화점 안주인': { top: 25, legs: BROWN, feet: LEATHER, skirt: 28, hat: ['headscarf', 0] },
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
/** 머리 색줄 번호에 더하면 두 단계 어두워진다. 팩에 새까만 머리가 없어 검은 머리는 이렇게 만든다 */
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
/** 싸우는 일을 하는 사람의 갑옷. 한 부대는 모두 같은 옷이고, 대장은 병사들과 한눈에 갈리게 금빛 판금이다 */
export const ARMOR: Readonly<Record<string, readonly Piece[]>> = { 기사: plate(1), 경비대장: plate(33), '상단 호위': leather(LEATHER, BROWN) };
const PROLOGUE_KNIGHT = plate(4);
/** 싸울 때 칼을 뽑는 사람. 나머지는 주먹으로 싸운다 (활은 combat/effects.ts가 따로 그린다) */
const SWORDS = new Set([...Object.keys(ARMOR), '경비병', '헌터', '도적']);
/** 싸우는 자세. phase가 있으면 지금 치는 중이고, 없으면 상대를 노려본다 */
export const fightPose = (job: string | undefined, dir: number, phase?: number): Pose =>
  job && SWORDS.has(job) ? (phase === undefined ? { act: 'ready', dir } : { act: 'slash', dir, phase }) : { act: phase === undefined ? 'guard' : 'punch', dir };

/** 손님이 찾아갈 가게도, 눈에 띄는 일 동작도 없는 들러리 주민. NPC 팩의 마을 사람으로 그려 농부·장인과 몸집부터 갈린다 */
const EXTRAS = new Set(['흙꾼', '방앗간 일꾼', '농사 품꾼', '상인', '보온석 관리인', '이주민', '잡화점 안주인', '의수상점 안주인', '목수집 안주인']);
/** NPC 팩으로 그리는 사람. 나머지는 모두 농부 그림이다 */
function folkOf({ id, gender, job, age = 0, role, hair, skin }: Who): Look | null {
  const women = gender === 'F';
  const as = (folk: FolkName, v = (Math.abs(id) % FOLK[folk].n) + (FOLK[folk].from ?? 1)): Look => ({ folk, v });
  if (role) return null;
  if (job === '영주') return as(women ? 'queen' : 'king', 2);
  if (job === '아이') return as(women ? 'girl' : 'boy');
  if (job === '무역주 상인' || job === '외지 행상인') return as(pick(['merchantA', 'merchantB', 'merchantC'] as const, id, 3));
  if (job === '징세관' || job === '연방 관리') return as('dandy', job === '징세관' ? 2 : 1);
  if (age > 360 && job !== '현자') return as(women ? pick(['oldWomanA', 'oldWomanB', 'oldWomanC'] as const, id, 3) : pick(['oldManA', 'oldManB'] as const, id, 3)); // 옛 세대만 늙은 몸이다
  if (job === '경비병') return as('guard'); // 모두 같은 옷이다
  if (!women && (job === '조리사' || job === '제빵사')) return as('chef');
  if (EXTRAS.has(job)) {
    const folk = women ? pick(['womanA', 'womanB'] as const, id, 3) : pick(['manA', 'manA', 'manB'] as const, id, 3);
    return { folk, v: 0, dye: [skinTone(skin), hairTone(hair, id), pick(TOWN_TOPS, id, 17), pick(TOWN_TOPS, id, 23)] };
  }
  return null;
}
/** 한 사람의 겉모습. 같은 사람은 늘 같은 차림이다 */
export function lookOf(who: Who): Look {
  const folk = folkOf(who);
  if (folk) return folk;
  const { id, job, role } = who;
  if (role === 'hero') {
    return { wear: inOrder([['body', 0], ['shoes', who.hard?.legs ?? BROWN], ['pants', LEATHER], ['shirt', WHITE], ['vest', 5], ...(who.hard?.arms === undefined ? [] : [['gloves', who.hard.arms] as const]), ['ponytail', INKY + 3]]) };
  }
  if (role === 'clara') return { wear: inOrder([['body', 0], ['shoes', LEATHER], ['shirtF', WHITE], ['skirt', 2], ['mantle', 41], ['twintail', 47]]) };
  if (role === 'classmate') return { wear: inOrder([['body', 0], ['shoes', LEATHER], ['shirtF', WHITE], ['skirt', WHITE], ['mantle', 10], ['longwavy', 5]]) };
  const suit = role === 'knight' ? PROLOGUE_KNIGHT : ARMOR[job];
  if (suit) return { wear: inOrder([['body', skinTone(who.skin)], ...suit]) };
  const women = who.gender === 'F';
  const field = job === '농부' || job === '농사 품꾼';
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
    const style = pick(w.hat ? TUCKED[women ? 'F' : 'M'] : women ? HAIR_F : HAIR_M, id, 5);
    list.push([style, hairTone(who.hair, id), style === 'topknot' ? 38 : undefined]);
  }
  return { wear: inOrder(list) };
}
/** 아래에 입는 것부터 */
const inOrder = (list: Piece[]) => [...list].sort((a, b) => PARTS[a[0]].order - PARTS[b[0]].order);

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
  DYES[PARTS[part].dye].forEach(([ramp, base], n) => base.forEach((from, k) => map.set(from, ramp === 'hair' && tone >= INKY ? rampColor(ramp, tone - INKY, Math.min(5, k + 2)) : rampColor(ramp, n ? tone2 ?? tone : tone, k))));
  return nearLut(map);
}
/** NPC 팩 0번 판의 기본 색 → 고른 색줄의 색 */
function folkDye([skin, hair, cloth, trim]: readonly [number, number, number, number]) {
  const map = new Map<number, [number, number, number]>();
  FOLK_DYES.skin.forEach((from, k) => map.set(from, rampColor('skin', skin, k + 1)));
  FOLK_DYES.hair.forEach((from, k) => map.set(from, hair >= INKY ? rampColor('hair', hair - INKY, k + 2) : rampColor('hair', hair, k + 1)));
  FOLK_DYES.cloth.forEach((from, k) => map.set(from, rampColor('c3', cloth, k)));
  FOLK_DYES.trim.forEach((from, k) => map.set(from, rampColor('c3', trim, k)));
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
/** 옷 조각들을 겹쳐 칸들을 한 줄로 늘어놓은 그림 */
function compose(wear: readonly Piece[], cells: readonly number[]): HTMLCanvasElement {
  const [c, g] = canvas(cells.length * BOX.w, BOX.h);
  const [t, tg] = canvas(c.width, c.height);
  for (const piece of wear) {
    tg.clearRect(0, 0, t.width, t.height);
    cells.forEach((cell, n) => {
      const k = CELLS.indexOf(cell);
      tg.drawImage(art.get(piece[0])!, (k % PACK_COLS) * BOX.w, Math.floor(k / PACK_COLS) * BOX.h, BOX.w, BOX.h, n * BOX.w, 0, BOX.w, BOX.h);
    });
    repaint(tg, t.width, t.height, dyeOf(piece));
    g.drawImage(t, 0, 0);
  }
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
      if (doll.look.dye) repaint(g, 128, 128, folkDye(doll.look.dye));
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
  /** 손에 든 도구. dx = 옆으로 옮기는 점 */
  const held = (shot: Shot & { flip: boolean }, dx = 0) => {
    if (shot.fx === undefined) return;
    const { w, h, ox, oy, cols } = FX_CELL;
    const x = shot.flip ? 64 - (w - ox) : -ox;
    (stage.image(art.get('fx')!, left + (x + dx) * p, top - oy * p, w * p, h * p, (shot.fx % cols) * w, Math.floor(shot.fx / cols) * h, w, h) as Placed).setFlipX(shot.flip);
  };
  if ('folk' in doll.look) {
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
    if (!shot.back) held(shot);
  }
  if (pose.act === 'sleep' && !pose.quilted) stage.image(quiltPic(), left + 19 * p, top + 30 * p, 26 * p, 17 * p);
}
/** 땅에 누운 그림 한 장 (시체·업은 사람). 64×64 */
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
