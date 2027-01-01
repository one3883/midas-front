// 가축과 들짐승, 뒤틀린 자의 16점 그림 (Time Fantasy Animals·Monsters·Wolfpack). 묶은 시트 beasts.png 한 장을 읽는다.
// 묶는 스크립트(scripts/pack-mana.mjs)와 함께 쓰는 순수 자료다. 모두 가로 세 장면(가운데가 서 있는 모습), 세로 아래·왼쪽·오른쪽·위.
import { twistedFoe } from '../battle/foes.ts';
import type { RGB } from '../core/types';

/** 원본 파일, 한 칸 크기, 원본에서 네모 하나(세 장면 × 네 방향)의 왼쪽 위. hover = 떠 있거나 일렁여서 서 있을 때도 움직인다.
 *  late = 시트 맨 뒤에 붙인다. 가축 아이콘(ui/manaUi.ts '@beasts')이 점 자리를 적어 쓰므로 나중에 더하는 그림은 앞자리를 밀지 않는다 */
interface Source { file: string; w: number; h: number; x: number; y: number; hover?: true; late?: true }
/** 한 시트에 가로 넷, 세로 둘로 든 여덟 마리 가운데 k번째 */
const eighth = (file: string, w: number, h: number, k: number, hover?: true): Source => ({ file, w, h, x: (k % 4) * w * 3, y: k < 4 ? 0 : h * 4, hover });
const farm = (n: number, k: number) => eighth(`tf_animals/sheets/animals${n}`, n === 5 ? 50 : 42, n === 5 ? 46 : 36, k);
const monster = (n: number, k: number, hover?: true) => eighth(`tf_monsters/monster${n}`, 60, 64, k, hover);
const spirit = (k: number) => eighth('tf_monsters/elemental', 60, 64, k, true);
const large = (name: string): Source => ({ file: `tf_monsters/monster_${name}`, w: 47, h: 50, x: 0, y: 0 });
const wolf = (coat: string): Source => ({ file: `tf_wolfpack/tf_color/wolf_${coat}_tf`, w: 32, h: 32, x: 0, y: 0 });

const SOURCES = {
  cow: farm(3, 0), sheep: farm(4, 0), chicken: eighth('tf_animals/sheets/birds1', 42, 36, 0), egg: eighth('tf_animals/sheets/birds1', 42, 36, 3),
  dog: wolf('brown'), beast: wolf('gray'), bear: farm(5, 5), moose: farm(5, 3), fox: farm(2, 7), badger: farm(2, 5), squirrel: farm(2, 1),
  snake: monster(1, 5), sixleg: monster(1, 2), kraken: monster(2, 2), frogfolk: monster(2, 4), otter: farm(2, 6),
  twWater: spirit(0), twFire: spirit(1), twAir: spirit(2), twEarth: spirit(3), twStone: large('golem1'), twWood: large('golem2'), twBone: monster(4, 3), twShade: monster(4, 1, true),
  mushroomTurtle: { ...monster(2, 6), late: true }, purpleMushroom: { ...monster(3, 0), late: true },
} as const satisfies Record<string, Source>;
export type BeastName = keyof typeof SOURCES;
export interface BeastLook { at: readonly [number, number]; w: number; h: number; hover: boolean }

/** 묶은 시트의 자리: 왼쪽에서 오른쪽으로 채운다. 원본에서 옮기는 조각은 [파일, 원본의 x·y·너비·높이, 시트의 자리] */
export const BEAST_LOOKS = {} as Record<BeastName, BeastLook>;
export const BEAST_CUTS: (readonly [string, readonly [number, number, number, number], readonly [number, number]])[] = [];
export const BEAST_SHEET = (() => {
  const width = 1024;
  let x = 0, y = 0, tall = 0;
  for (const [name, s] of Object.entries<Source>(SOURCES).sort((a, b) => Number(!!a[1].late) - Number(!!b[1].late) || b[1].h - a[1].h)) {
    const w = s.w * 3, h = s.h * 4;
    if (x + w > width) { x = 0; y += tall; tall = 0; }
    BEAST_LOOKS[name as BeastName] = { at: [x, y], w: s.w, h: s.h, hover: !!s.hover };
    BEAST_CUTS.push([s.file, [s.x, s.y, w, h], [x, y]]);
    x += w;
    tall = Math.max(tall, h);
  }
  return { w: width, h: y + tall };
})();

const FIRE = new Set(['불', '끓는 용암석']), AIR = new Set(['전기', '냉기', '얼음', '돌풍', '독', '제트점토']);
const SHADE = new Set(['기름', '연기', '심판관도 몰랐다는 무언가']), WOOD = new Set(['가시 나무', '꽃잎 쇠', '이끼 낀 돌']);
/** 뒤틀린 자: 재질의 결에 맞는 몸. 나머지는 단단한 재질이면 돌 거인, 무르면 흙 형상이다 */
export const twistedBeast = (mat = ''): BeastName =>
  mat === '물' ? 'twWater' : FIRE.has(mat) ? 'twFire' : AIR.has(mat) ? 'twAir' : SHADE.has(mat) ? 'twShade' : WOOD.has(mat) ? 'twWood' : mat.includes('뼈') ? 'twBone'
    : twistedFoe(mat).twisted!.family === 'hard' ? 'twStone' : 'twEarth';
/** 제 색이 이미 재질의 색이라 물들이지 않는 것 */
const OWN_COLOR = new Set<BeastName>(['twWater', 'twFire', 'twWood']);
/** 서쪽 큰길의 버섯 적: 전투 자료 → 그림 (2027-01-01 사용자 결정). 제 색이 있어 재질 색과 색 돌리기를 하지 않는다 */
const ROAD_BEAST: Readonly<Record<string, BeastName>> = { fungal_bloat_A: 'mushroomTurtle', fungal_artillery_A: 'purpleMushroom' };
/** 적의 종류 → 그림. roadRow = 서쪽 큰길 무리(map/southwestRoadPacks.ts)일 때만 그 적의 전투 자료. 새 그림이 없는 것(이제 나오지 않는 돌고래·큰문어 다리)은 null */
export function foeBeast(kind: string, mat?: string, roadRow = ''): BeastName | null {
  if (ROAD_BEAST[roadRow]) return ROAD_BEAST[roadRow];
  if (kind === 'tw') return twistedBeast(mat);
  return kind in SOURCES && !kind.startsWith('tw') ? kind as BeastName : null;
}
/** 재질 색을 입히나 (곰·여우처럼 제 털빛이 있는 짐승은 그대로 둔다) */
export const beastDyed = (name: BeastName) => (name.startsWith('tw') && !OWN_COLOR.has(name)) || name === 'sixleg' || name === 'beast';
/** 재질 색 입히기: 밝기는 살리고 색만 바꾼다. 테두리와 발밑 그림자(어두운 남색)는 그대로 둔다 */
export function beastTone(r: number, g: number, b: number, [cr, cg, cb]: RGB | readonly number[]): RGB | null {
  const light = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (light < 0.27) return null;
  const k = 0.35 + light;
  return [Math.min(255, cr * k), Math.min(255, cg * k), Math.min(255, cb * k)];
}
/** 방향(0 아래·1 위·2 왼쪽·3 오른쪽) → 그림 줄 */
export const BEAST_ROW = [0, 3, 1, 2] as const;
/** 지금 장면 0~2: 걸을 때는 가운데를 거쳐 오가고, 서 있으면 가운데다 */
export const beastFrame = (moving: boolean, now: number, seed: number) => (moving ? [0, 1, 2, 1][Math.floor((now + seed * 137) / 160) % 4] : 1);

interface Brush { image(src: HTMLCanvasElement | HTMLImageElement, x: number, y: number, w: number, h: number, sx: number, sy: number, sw: number, sh: number): unknown }
/** 칸 (X, Y)에 세운다. 원본 한 점이 화면의 S/16이고, 발밑(foot번째 줄)이 칸 바닥에 온다 */
export function drawBeast(stage: Brush, sheet: HTMLCanvasElement | HTMLImageElement, { at: [ax, ay], w, h }: { at: readonly [number, number]; w: number; h: number }, foot: number, row: number, frame: number, X: number, Y: number, S: number) {
  const p = S / 16;
  stage.image(sheet, Math.round(X + S / 2 - (w / 2) * p), Math.round(Y + S - (foot + 1) * p), w * p, h * p, ax + frame * w, ay + row * h, w, h);
}
