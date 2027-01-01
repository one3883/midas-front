// 초상화: art/portraits/ 아래 미드저니 초상화를 문서(midjourney-prompts.md)와 파일명·성별에 맞춰 배정한다.
// 같은 직업/비슷한 초상화 풀에서는 성별을 구분한 뒤, 시드 기반 무작위(중복 최소화)로 골라 고정한다.
// 1장 회상(노란 장군)만 기존 32×32 픽셀 초상화를 유지한다.

import { R } from '../core/random';
import { G } from '../core/state';
import type { Foe, Gender, Npc, Player, RGB } from '../core/types';
import { P } from '../player/player';
import { isClara, isClaraFriend, storyAppearance } from '../prologue/appearance';
import { BASE_H, BASE_W } from '../render/screen';
import { IRON_KNIGHT } from '../units/dialogue';
import { inferGender, isOliver, oldBody } from '../units/people';
import { lazyImage, portraitCfg as C } from './assets';

const DIR = `${C.out}/`;

type PoolKey =
  | 'lord'
  | 'blacksmith'
  | 'tailor'
  | 'innkeeper'
  | 'teacherKnight'
  | 'knight'
  | 'physician'
  | 'miller'
  | 'guard'
  | 'stoneKeeper'
  | 'official'
  | 'forestHunter'
  | 'scout'
  | 'merchant'
  | 'hunter'
  | 'braceletMage'
  | 'wandMage'
  | 'frostMage'
  | 'youth'
  | 'elder'
  | 'riverWorker'
  | 'scholar'
  | 'earthWorker'
  | 'carrier'
  | 'artisan'
  | 'merchantNpc'
  | 'farmer';

/** 주인공 초상화는 성별과 상관없이 art/portraits/src/player.png 하나로 고정한다 (사용자 결정 2026-12-07, 그림은 2026-12-28에 오프닝 얼굴로 바꿈. 더 예전 그림은 src/10.png) */
import playerPortraitUrl from '../../../art/portraits/src/player.png';
/** 클라라 전용 초상화 (사용자가 고른 그림, 2026-12-24). 주민 그림 묶음에는 넣지 않는다 */
import claraPortraitUrl from '../../../art/portraits/src/clara.png';
/** 클라라의 반 친구(5장부터 따라다니는 동료) 전용 초상화 (사용자가 고른 그림, 2026-12-24) */
import claraFriendPortraitUrl from '../../../art/portraits/src/01.png';
/** 여관 의뢰 게시판 토벌대 네 사람 전용 초상화 (사용자가 고른 그림, 2026-12-28) */
import partyBlastUrl from '../../../art/portraits/src/new/폭발-sdf_petite_adult_woman_wizard_looks_about_20_dark_brown_bob_w_23bd4ef4-cebe-4969-9753-7179f5117d56_2.png';
import partyTankUrl from '../../../art/portraits/src/new/견습-sdf_tall_young_woman_knight_looks_about_20_long_golden_blonde_4dfebcda-871d-4090-b88e-aea182e191aa_0.png';
import partyWaterUrl from '../../../art/portraits/src/new/물-sdf_cheerful_young_woman_looks_about_20_very_long_bright_sky-_1c527a51-f950-45c6-8999-7192cf347c2e_0.png';
import partyWitUrl from '../../../art/portraits/src/new/꾀-sdf_ordinary_young_man_looks_about_20_short_messy_brown_hair__9a557219-e73a-4402-8ab1-94f1e9326f9e_0.png';
/** 직업마다 한 장뿐인 초상화 (사용자가 고른 그림, 2026-12-28) */
import ragnaUrl from '../../../art/portraits/src/new/라그나.png';
import oliverUrl from '../../../art/portraits/src/new/올리버.png';
import tellerUrl from '../../../art/portraits/src/new/점술사-sdf_young_woman_fortune_teller_looks_about_20_long_teal_hair__9b174942-dedb-4cba-82e8-0baec35d4e2b_2.png';
import catTraderUrl from '../../../art/portraits/src/new/고양이상인-sdf_traveling_merchant_wearing_a_large_painted_wooden_cat_mas_1e2b3679-5ca0-4efc-8e7d-561f5b9f9ced_0.png';
import bardUrl from '../../../art/portraits/src/new/음유시인-sdf_cheerful_young_man_bard_looks_about_20_wavy_auburn_hair_h_06b454d4-0ddd-431f-b9a0-e62e1e41e474_3.png';
import dancerUrl from '../../../art/portraits/src/new/무희-sdf_lively_young_woman_dancer_looks_about_20_long_golden_hair_384945b2-c53f-4299-9f02-0157ad432b13_0.png';
import nunUrl from '../../../art/portraits/src/new/수녀-sdf_gentle_young_woman_nun_looks_about_20_pale_ash_blonde_hai_467f7114-f5ab-46b0-a0ed-d10662cbfc67_2.png';
/** 영주의 딸 셀린 · 저택 당주 멜키오르 · 떠돌이 학자 (사용자가 고른 그림, 2027-01-01) */
import wanderingScholarUrl from '../../../art/portraits/src/new/sdf_dangerous_charismatic_old_man_looks_about_65_deep_wrinkle_4882f938-1dab-42c0-8113-31462a69898a_0.png';
import daughterUrl from '../../../art/portraits/src/new/sdf_beautiful_young_woman_looks_about_20_long_straight_silver_4d170e4f-4481-4e6b-9eb9-1900a303a360_0.png';
import masterUrl from '../../../art/portraits/src/new/sdf_handsome_young_man_looks_about_20_long_glossy_black_hair__a0c47041-9406-43c0-822a-f01e4b623fea_0.png';

/** 음유시인·무희·수녀는 아직 마을에 없다. 그 직업의 사람이 생기면 바로 이 그림을 쓴다 */
const JOB_PORTRAITS: Readonly<Record<string, string>> = { 점술사: tellerUrl, '무역주 상인': catTraderUrl, 음유시인: bardUrl, 무희: dancerUrl, 수녀: nunUrl, '영주의 딸': daughterUrl, 당주: masterUrl, 학자: wanderingScholarUrl };
const PARTY_PORTRAITS: Record<NonNullable<Npc['partyRole']>, string> = {
  blast: partyBlastUrl,
  tank: partyTankUrl,
  water: partyWaterUrl,
  wit: partyWitUrl,
};

/** 구경 화면(ui/fightWatch.ts)이 쓰는 토벌대 얼굴 주소 */
export const partyPortraitUrl = (role: NonNullable<Npc['partyRole']>) => PARTY_PORTRAITS[role];
/** 구경 화면에 띄울 주민의 얼굴 주소. 아직 받는 중이면 undefined */
export function portraitUrl(n: Npc): string | undefined {
  const im = portraitOf(n);
  return im ? ('src' in im ? im.src : im.toDataURL()) : undefined;
}

const rawPortraitUrls = import.meta.glob(
  [
    '../../../art/portraits/**/*.png',
    '!../../../art/portraits/out/**',
    '!../../../art/portraits/src/**',
    '!../../../art/portraits/농부 idle/**',
    '!../../../art/portraits/sdf_full_body_action_illustration_*.png',
    '!../../../art/portraits/**/* (1).png',
  ],
  { eager: true, import: 'default' },
) as Record<string, string>;

const POOLS: Record<PoolKey, Record<Gender, string[]>> = {
  lord: { M: [], F: [] },
  blacksmith: { M: [], F: [] },
  tailor: { M: [], F: [] },
  innkeeper: { M: [], F: [] },
  teacherKnight: { M: [], F: [] },
  knight: { M: [], F: [] },
  physician: { M: [], F: [] },
  miller: { M: [], F: [] },
  guard: { M: [], F: [] },
  stoneKeeper: { M: [], F: [] },
  official: { M: [], F: [] },
  forestHunter: { M: [], F: [] },
  scout: { M: [], F: [] },
  merchant: { M: [], F: [] },
  hunter: { M: [], F: [] },
  braceletMage: { M: [], F: [] },
  wandMage: { M: [], F: [] },
  frostMage: { M: [], F: [] },
  youth: { M: [], F: [] },
  elder: { M: [], F: [] },
  riverWorker: { M: [], F: [] },
  scholar: { M: [], F: [] },
  earthWorker: { M: [], F: [] },
  carrier: { M: [], F: [] },
  artisan: { M: [], F: [] },
  merchantNpc: { M: [], F: [] },
  farmer: { M: [], F: [] },
};

function detectGenderFromFile(file: string): Gender | null {
  if (file.includes('young_woman') || file.includes('old_woman')) return 'F';
  if (file.includes('young_man') || file.includes('old_man') || file.includes('마을 영주 남작')) return 'M';
  return null;
}

function classifyPortrait(relPath: string): PoolKey | null {
  const slash = relPath.indexOf('/');
  const folder = slash >= 0 ? relPath.slice(0, slash) : '';
  const file = slash >= 0 ? relPath.slice(slash + 1) : relPath;

  if (!folder) {
    if (file.includes('마을 영주 남작')) return 'lord';
    if (file.includes('blacksmith')) return 'blacksmith';
    if (file.includes('village_tailor')) return 'tailor';
    if (file.includes('innkeeper')) return 'innkeeper';
    if (file.includes('knight_turned_schoolteacher')) return 'teacherKnight';
    if (file.includes('knight')) return 'knight';
    if (file.includes('village_physician')) return 'physician';
    if (file.includes('miller')) return 'miller';
    return null;
  }

  if (folder === '경비병' || folder === '궁수,성 벽파수꾼') return 'guard';
  if (folder === '교사·보온석 관리인·징세관') return file.includes('_orange_') ? 'stoneKeeper' : 'official';
  if (folder === '궁수.숲 사냥꾼') return 'forestHunter';
  if (folder === '궁수,길잡이') return 'scout';
  if (folder === '상인,행상') return 'merchant';
  if (folder === '헌터,호위') return 'hunter';
  if (folder === '마법사,유물팔찌') return 'braceletMage';
  if (folder === '마법사,유물지팡이') return 'wandMage';
  if (folder === '마법사 · 냉기 변환') return 'frostMage';
  if (folder.startsWith('미형 캐릭터')) return 'youth';
  if (folder.startsWith('옛 세대')) return 'elder';

  if (folder === 'npc') {
    // 돌 팔뚝 초상화. 미드저니 파일 이름이 여자 쪽은 'one_forearm_and_hand_tu'에서 잘려 'turn'까지 남지 않는다
    if (file.includes('one_forearm_and_hand_tu')) return 'riverWorker';
    if (file.includes('bbdf89ed') || file.includes('d3bba67f')) return 'scholar';
    if (file.includes('58bc7d13') || file.includes('afb9b1c2') || file.includes('3e02dfa3-c106-4fb2-bf6d-f8ef0ab420bc_1') || file.includes('53aa4ec4-c3cc-426f-b0bd-85f2da412259_3')) {
      return 'earthWorker';
    }
    if (file.includes('bcd94e88') || file.includes('7922401f-7bef-48d0-8e85-fcfa0fad7e16_3') || file.includes('62ed4a3f-f4bd-4c93-a986-cf800026fbf6_1') || file.includes('b92f79aa-bfda-4625-9f56-daa54e106bcd_2')) {
      return 'carrier';
    }
    if (file.includes('cdbf0b0a')) return 'hunter';
    if (file.includes('25829fb4') || file.includes('b92f79aa-bfda-4625-9f56-daa54e106bcd_3') || file.includes('a1e1c93f')) return 'merchantNpc';
    if (
      file.includes('3e02dfa3-c106-4fb2-bf6d-f8ef0ab420bc_0') ||
      file.includes('3e02dfa3-c106-4fb2-bf6d-f8ef0ab420bc_2') ||
      file.includes('0ec967f4') ||
      file.includes('b805e5fa') ||
      file.includes('58e55043') ||
      file.includes('53aa4ec4-c3cc-426f-b0bd-85f2da412259_1') ||
      file.includes('8f9f5501') ||
      file.includes('15e79c67') ||
      file.includes('ae65abe5')
    ) {
      return 'artisan';
    }
    return 'farmer';
  }
  return null;
}

/** 예전 주인공 전용 그림. 지금은 쓰지 않지만 주민 그림 묶음에 섞이지 않게 계속 빼 둔다 (넣으면 주민 초상화 배정이 바뀐다) */
const PLAYER_PORTRAIT_FILES: Record<Gender, string> = {
  M: 'cece1e86-33aa-4a03-a4dd-1a0f988ea67b_0.png',
  F: 'ec43d765-8e91-44de-b563-e3a455d6b505_0.png',
};

for (const [rawPath, url] of Object.entries(rawPortraitUrls).sort(([a], [b]) => a.localeCompare(b))) {
  const rel = rawPath.replace(/^.*\/art\/portraits\//, '');
  const gender = detectGenderFromFile(rel);
  if (gender && rel.endsWith(PLAYER_PORTRAIT_FILES[gender])) continue; // 예전 주인공 그림은 학생·주민 풀에 넣지 않는다
  const key = classifyPortrait(rel);
  if (key && gender) POOLS[key][gender].push(url);
}

/** 정수 하나에서 여러 선택을 뽑는 간단한 섞기 */
function hash(n: number, salt: number): number {
  let h = (n * 2654435761 + salt * 97531) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507) >>> 0;
  h ^= h >>> 13;
  return h >>> 0;
}

const JOB_POOLS: Record<string, PoolKey[]> = {
  '영주': ['lord', 'elder', 'official'],
  '대장장이': ['blacksmith', 'artisan'],
  '의수 장인': ['blacksmith', 'artisan'],
  '의수상점 안주인': ['artisan', 'merchantNpc'],
  '의수 장인 제자': ['blacksmith', 'artisan'],
  '목수집 안주인': ['artisan', 'merchantNpc'],
  '목수 제자': ['artisan', 'farmer'],
  '재봉사': ['tailor', 'artisan'],
  '의원': ['physician', 'scholar'],
  '방앗간 주인': ['miller', 'artisan'],
  '방앗간 일꾼': ['miller', 'artisan', 'farmer'],
  '여관 주인': ['innkeeper', 'merchant', 'merchantNpc'],
  '조리사': ['innkeeper', 'artisan', 'merchantNpc'],
  '제빵사': ['innkeeper', 'artisan', 'merchantNpc'],
  '목수 겸 수레공': ['artisan', 'blacksmith', 'farmer'],
  '운반꾼': ['carrier', 'scout', 'farmer'],
  '흙꾼': ['earthWorker', 'farmer'],
  '농부': ['farmer', 'artisan'],
  '농사 품꾼': ['farmer', 'artisan'],
  '강꾼': ['riverWorker'],
  '숲 사냥꾼': ['forestHunter', 'scout'],
  '헌터': ['hunter', 'scout'],
  '상단 호위': ['hunter', 'guard'],
  '도적': ['hunter'],
  '지팡이 도적': ['wandMage', 'hunter'],
  '경비병': ['guard'],
  '경비대장': ['guard'],
  '기사': ['knight'],
  '교사': ['teacherKnight', 'official', 'scholar'],
  '영주의 딸': ['youth'],
  '당주': ['youth'],
  '학자': ['scholar'],
  '세금 실무자': ['official', 'scholar'],
  '징세관': ['official', 'scholar'],
  '연방 관리': ['official', 'scholar'],
  '보온석 관리인': ['stoneKeeper'],
  '상인': ['merchant', 'merchantNpc'],
  '잡화점 주인': ['merchant', 'merchantNpc'],
  '잡화점 안주인': ['merchant', 'merchantNpc'],
  '외지 행상인': ['merchant', 'merchantNpc'],
  '다친 사냥꾼': ['forestHunter', 'scout'],
  '다친 여행자': ['scout', 'farmer'],
  '학생': ['youth'],
  '잡화점 아들': ['youth'],
  '현자 가문': ['youth'],
  '현자': ['scholar', 'official'],
};

/** 직업에 맞는 초상화 후보. 앞 묶음(기본 역할)부터 쓰고, 그 묶음이 다 배정됐을 때만 뒤 묶음(보조 역할)으로 넘어간다 */
function candidatesForJob(job: string, gender: Gender, opt?: { isPlayer?: boolean; item?: string; mat?: string; old?: boolean; name?: string }): string[][] {
  const keys: PoolKey[] = [];
  if (opt?.isPlayer) {
    keys.push('youth');
  } else if (opt?.name === IRON_KNIGHT) {
    keys.push('knight', 'teacherKnight');
  } else {
    if (opt?.item === '바람통 팔찌') keys.push('braceletMage');
    if (opt?.mat?.includes('냉기') || opt?.mat?.includes('얼음')) keys.push('frostMage');
    if (opt?.old) keys.push('elder');
    keys.push(...(JOB_POOLS[job] ?? ['farmer', 'artisan']));
  }

  // 기본 역할 풀을 우선 사용하고, 인원이 많아 부족하면 다음 보조 풀로 넘어간다
  const tiers: string[][] = [];
  const seen = new Set<string>();
  const addTier = (k: PoolKey) => {
    const tier = POOLS[k][gender].filter((u) => !seen.has(u));
    for (const u of tier) seen.add(u);
    if (tier.length) tiers.push(tier);
  };
  keys.forEach(addTier);
  if (!tiers.length) (['farmer', 'youth', 'merchant'] as PoolKey[]).forEach(addTier);
  return tiers;
}

const chosenUrls = new Map<string, string>();
const urlImages = new Map<string, HTMLImageElement>();

/** 새 게임·불러오기 시 배정 캐시를 비워 인물 간 중복 배정을 초기화한다 */
export function clearPortraitCache() {
  chosenUrls.clear();
}

function loadImageUrl(url: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = urlImages.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    urlImages.set(url, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

const portraitOverlays = new Map<string, HTMLImageElement>();

/**
 * 320×180 픽셀 캔버스에 고해상도 일러스트를 그대로 줄여 찍으면 도트가 깨지므로,
 * 대화창(`choice.ts`)처럼 캔버스 위 정확한 화면 좌표에 DOM `<img>` 오버레이를 올린다.
 */
export function placePortraitOverlay(
  slot: string,
  image: HTMLImageElement | HTMLCanvasElement | null | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  zIndex = 5,
): boolean {
  if (typeof document === 'undefined' || typeof HTMLImageElement === 'undefined') return false;
  let el = portraitOverlays.get(slot);
  const screen = image instanceof HTMLImageElement ? document.querySelector<HTMLCanvasElement>('canvas#screen') : null;
  if (!(image instanceof HTMLImageElement) || !screen) {
    if (el) el.hidden = true;
    return false;
  }
  const bounds = screen.getBoundingClientRect();
  if (!bounds.width || !bounds.height) {
    if (el) el.hidden = true;
    return false;
  }
  const scaleX = bounds.width / BASE_W;
  const scaleY = bounds.height / BASE_H;
  if (!el) {
    el = document.createElement('img');
    el.alt = '';
    Object.assign(el.style, {
      position: 'fixed',
      pointerEvents: 'none',
      imageRendering: 'auto',
      objectFit: 'contain',
      zIndex: String(zIndex),
    });
    document.body.append(el);
    portraitOverlays.set(slot, el);
  }
  if (el.src !== image.src) el.src = image.src;
  Object.assign(el.style, {
    left: `${bounds.left + x * scaleX}px`,
    top: `${bounds.top + y * scaleY}px`,
    width: `${w * scaleX}px`,
    height: `${h * scaleY}px`,
  });
  el.hidden = false;
  return true;
}

function pickPortraitFor(cacheKey: string, tiers: string[][], seed: number): HTMLImageElement | null {
  if (!tiers.length) return null;
  let url = chosenUrls.get(cacheKey);
  if (!url || !tiers.some((t) => t.includes(url!))) {
    const used = new Set(chosenUrls.values());
    // 아직 아무도 쓰지 않은 그림이 남은 첫 묶음에서 고른다. 모두 쓰였으면 기본 묶음에서 겹쳐 쓴다
    const pool = tiers.map((t) => t.filter((u) => !used.has(u))).find((t) => t.length) ?? tiers[0];
    url = pool[hash(seed, 41) % pool.length];
    chosenUrls.set(cacheKey, url);
  }
  return loadImageUrl(url);
}

// ───────── 1장 회상(노란 장군) 및 옛 폴백 32×32 초상화 ─────────

const CLOTHES: Record<string, string> = {
  '농부': 'green_vest', '흙꾼': 'brown_leather_vest', '강꾼': 'grey_vest', '상인': 'yellow_doublet',
  '경비병': 'iron_breastplate', '경비대장': 'silver_breastplate', '기사': 'silver_breastplate', '교사': 'purple_robe',
  '학생': 'grey_vest', '헌터': 'red_brute', '보온석 관리인': 'orange_vest', '현자': 'green_robe',
  '징세관': 'purple_doublet', '잡화점 주인': 'yellow_doublet', '잡화점 안주인': 'orange_vest', '잡화점 아들': 'brown_leather_doublet',
  '상단 호위': 'grey_brute', '무역주 상인': 'pink_doublet', '현자 가문': 'green_robe',
};

const pickH = <T>(arr: readonly T[], n: number, salt: number) => arr[hash(n, salt) % arr.length];

function skinOf(rgb?: RGB): string {
  const r = rgb ? rgb[0] : 214;
  return r >= 225 ? 'white' : r >= 200 ? 'pale' : r >= 170 ? 'brown' : 'black';
}
function hairOf(rgb?: RGB): string {
  if (!rgb) return 'brown';
  const [r, g] = rgb;
  if (r > 140 && g > 140) return 'white';
  if (r >= 100 && g < 70) return 'red';
  if (r < 35) return 'black';
  return 'brown';
}

interface Face {
  skin: string;
  hair: string;
  style: string;
  brows: string;
  beard?: string;
  moustache?: string;
  eyes: string;
  nose: string;
  mouth: string;
  clothes: string;
  hat?: string;
  bg: string;
}

const storyFaces: Record<Exclude<ReturnType<typeof storyAppearance>, 'ironKnight' | undefined>, Face> = {
  hero: { skin: 'pale', hair: 'black', style: 'ponytail', brows: 'normal', eyes: 'round', nose: 'mini', mouth: 'neutral', clothes: 'blue_vest', bg: 'light_khaki' },
  general: { skin: 'brown', hair: 'blonde', style: 'long', brows: 'thick', moustache: 'horseshoe', eyes: 'narrow', nose: 'big', mouth: 'frown', clothes: 'yellow_doublet', bg: 'red' },
};

function faceOf(who: Npc): Face {
  const id = who.id + 1;
  const job = who.lookJob ?? who.job;
  const old = oldBody(who);
  const adult = who.age >= 25;
  return {
    skin: skinOf(who.skin),
    hair: hairOf(who.hair),
    style: old && hash(id, 1) % 3 === 0 ? 'bald' : pickH(C.hairStyles.filter((s) => s !== 'bald'), id, 2),
    brows: pickH(C.brows, id, 3),
    beard: job === '의수 장인' || (adult && hash(id, 4) % 3 === 0) ? pickH(C.beards, id, 5) : undefined,
    moustache: adult && hash(id, 6) % 5 === 1 ? pickH(C.moustaches, id, 7) : undefined,
    eyes: pickH(C.eyes, id, 8),
    nose: pickH(C.noses, id, 9),
    mouth: pickH(C.mouths, id, 10),
    clothes: CLOTHES[job] ?? 'brown_leather_vest',
    hat: job === '헌터' ? 'brown_leather_hood' : undefined,
    bg: who.outsider ? 'marine' : 'khaki',
  };
}

function layers(f: Face): string[] {
  const L = [
    `common_bg_${f.bg}.png`,
    `human_${f.skin}_base.png`,
    `common_clothes_${f.clothes}.png`,
    `human_${f.skin}_ears_normal.png`,
    `human_eyes_${f.skin}_${f.eyes}_1.png`,
    `human_${f.skin}_nose_${f.nose}.png`,
    `human_${f.skin}_mouth_${f.mouth}.png`,
    `common_brows_${f.hair}_${f.brows}.png`,
  ];
  if (f.beard) L.push(`common_beard_${f.hair}_${f.beard}.png`);
  if (f.moustache) L.push(`common_moustache_${f.hair}_${f.moustache}.png`);
  if (f.style !== 'bald') L.push(`common_hair_${f.hair}_${f.style}.png`);
  if (f.hat) L.push(`common_hat_${f.hat}.png`);
  return L;
}

const cache = new Map<string, HTMLCanvasElement>();

const familyUrls = import.meta.glob('./family-portraits/*.png', { eager: true, import: 'default' }) as Record<string, string>;
const familyImages = new Map<string, HTMLImageElement>();
export function familyPortrait(speaker: string) {
  const name = speaker.split(' · ')[0];
  const url = familyUrls['./family-portraits/' + name + '.png'];
  if (!url || !speaker.includes(' · ')) return null;
  let image = familyImages.get(name);
  if (!image) {
    image = new Image();
    image.src = url;
    familyImages.set(name, image);
  }
  return image.complete && image.naturalWidth ? image : null;
}

/**
 * 초상화가 나올 사람인가. 그림을 아직 읽는 중이어도 true다 (portraitOf는 다 읽기 전까지 null).
 * 대화창이 이 값으로 자리를 잡아야, 그림이 뒤늦게 떠도 선택지 단추가 옮겨 가지 않는다
 */
export function hasPortrait(who: Npc | Player | Foe | string): boolean {
  if (typeof who === 'string') return who === '철의 기사' || (who.includes(' · ') && !!familyUrls['./family-portraits/' + who.split(' · ')[0] + '.png']);
  return !('kind' in who) || !!who.life;
}

let ironKnightFallbackSeed: number | null = null;

/** 캐릭터·직업·성별에 맞는 초상화를 돌려준다 (철의 기사는 art/portraits 기사 풀 무작위, 1장 노란 장군은 픽셀 합성, 적은 인간 시절 기록 기준). */
export function portraitOf(who: Npc | Player | Foe | '철의 기사'): HTMLCanvasElement | HTMLImageElement | null {
  if (who === '철의 기사') {
    const npc = G.npcs.find((n) => n.name === IRON_KNIGHT);
    if (npc) return portraitOf(npc);
    ironKnightFallbackSeed ??= R(1000000);
    const cands = candidatesForJob('기사', 'M', { name: IRON_KNIGHT });
    return pickPortraitFor(`n_ik|${ironKnightFallbackSeed}`, cands, ironKnightFallbackSeed);
  }
  if ('kind' in who) {
    if (!who.life) return null;
    if (who.classmate && who.life.gender === 'F') return loadImageUrl(claraFriendPortraitUrl); // 뒤틀린 뒤에도 사람이던 때의 얼굴
    const prefix = `n${who.life.originId}|`;
    for (const [k, u] of chosenUrls) {
      if (k.startsWith(prefix)) return loadImageUrl(u);
    }
    const candidates = candidatesForJob(who.life.humanJob, who.life.gender, { mat: who.mat });
    const cacheKey = `foe|${who.life.originId}|${who.life.humanJob}|${who.life.gender}|${who.life.portraitSeed}`;
    return pickPortraitFor(cacheKey, candidates, who.life.portraitSeed);
  }

  // 반 친구는 직업이 바뀌어도 학생 그림 그대로다 (lookJob, village/comingOfAge.ts)
  const lookJob = 'job' in who ? (who.lookJob ?? who.job) : undefined;
  const look = storyAppearance(P.story, !!who.isPlayer, who.name);
  if (who.isPlayer && look === 'general') {
    const hit = cache.get('general');
    if (hit) return hit;
    const imgs = layers(storyFaces.general).map((f) => lazyImage(DIR + f));
    if (imgs.some((i) => !i)) return null;
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const g = c.getContext('2d')!;
    for (const im of imgs) g.drawImage(im!, 0, 0);
    cache.set('general', c);
    return c;
  }

  const gender: Gender = who.gender ?? inferGender(who.name, who.isPlayer ? 0 : who.id);
  if (who.isPlayer) return loadImageUrl(playerPortraitUrl);
  if ('partyRole' in who && who.partyRole) return loadImageUrl(PARTY_PORTRAITS[who.partyRole]);
  if ('loner' in who && who.loner) return loadImageUrl(ragnaUrl);
  if (isOliver(who)) return loadImageUrl(oliverUrl);
  if (isClara(who)) return loadImageUrl(claraPortraitUrl);
  if (isClaraFriend(who)) return loadImageUrl(claraFriendPortraitUrl);
  if (lookJob && JOB_PORTRAITS[lookJob]) return loadImageUrl(JOB_PORTRAITS[lookJob]);
  const candidates = candidatesForJob(who.isPlayer ? '학생' : lookJob!, gender, {
    isPlayer: who.isPlayer,
    item: who.isPlayer ? undefined : who.item ?? undefined,
    mat: who.mat ?? undefined,
    old: !who.isPlayer && oldBody(who),
    name: who.isPlayer ? undefined : who.name,
  });
  const seed = who.isPlayer ? hash(P.name.charCodeAt(0) || 1, 7) : (who.portraitSeed ?? who.id * 7919);
  const cacheKey = who.isPlayer ? `p|${gender}|${P.name}|${seed}` : `n${who.id}|${lookJob}|${gender}|${who.item ?? ''}|${seed}`;
  const img = pickPortraitFor(cacheKey, candidates, seed);
  if (img || candidates.length) return img;

  const npc = !who.isPlayer ? who : undefined;
  const fallbackKey = npc ? `fb${npc.id}|${lookJob}` : 'hero';
  const hit = cache.get(fallbackKey);
  if (hit) return hit;
  const imgs = layers(npc ? faceOf(npc) : storyFaces.hero).map((f) => lazyImage(DIR + f));
  if (imgs.some((i) => !i)) return null;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const g = c.getContext('2d')!;
  for (const im of imgs) g.drawImage(im!, 0, 0);
  cache.set(fallbackKey, c);
  return c;
}
