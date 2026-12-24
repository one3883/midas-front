// 출연진의 시작 능력치와 소지품. 전투 중 바뀌는 값은 엔진이 따로 가진다.
import type { HeroActId, PartKey } from './engine';
import type { FoeId } from './foes';

export interface FavoredFoes {
  readonly foes: readonly FoeId[];
  /** 정보판·기술 설명에 보이는 짧은 묶음 이름 */
  readonly label: string;
  /** 명중 가산 (%) */
  readonly acc: number;
  /** 피해 가산 */
  readonly dmg: number;
}

export interface FighterProfile {
  readonly name: string;
  readonly speed: number;
  readonly acc: number;
  readonly dodge: number;
  readonly crit: number;
  readonly parts: Readonly<Record<PartKey, readonly [max: number, armor: number]>>;
  readonly staminaMax: number;
  readonly items: Readonly<{ food: number; bracelet: number; bandage: number; wand: number; nails: number }>;
  readonly skills: readonly HeroActId[];
  readonly labels?: Readonly<Partial<Record<HeroActId, { name?: string; desc?: string }>>>;
  /**
   * 휘두르는 근접 무기의 길이 (docs/combat.md 8장 "무기 길이"). 0 = 주먹·단검(1번 칸에서 붙은 맨 앞 적만),
   * 1 = 칼·망치·막대·괭이·삽(붙었을 때 1번 칸에서 적 1·2번, 2번 칸에서 적 1번). 없으면 0
   */
  readonly reach?: number;
  /** 이 직업이 잘 잡는 적 묶음: 주인공·동료 자리 모두 그 적을 칠 때 명중·피해 보너스 */
  readonly favored?: FavoredFoes;
}

export const HERO = { speed: 6, acc: 85, dodge: 10, crit: 8 };

const body = (
  [head, torso, larm, rarm, legs]: [number, number, number, number, number],
  armor: Partial<Record<PartKey, number>> = {},
): FighterProfile['parts'] => ({
  head: [head, armor.head ?? 0],
  torso: [torso, armor.torso ?? 0],
  larm: [larm, armor.larm ?? 0],
  rarm: [rarm, armor.rarm ?? 0],
  legs: [legs, armor.legs ?? 0],
});

const support = ['feed', 'bandage', 'talk', 'gentle', 'guard', 'breathe', 'advance', 'retreat', 'flee'] as const;
const sword = ['slash', 'cleave', 'thrust', 'lunge'] as const;
const knife = {
  slash: { name: '단검 긋기', desc: '붙어서 휴대 단검으로 노린 부위를 긋는다.' },
};

function profile(
  name: string,
  [speed, acc, dodge, crit]: [number, number, number, number],
  parts: FighterProfile['parts'],
  skills: readonly HeroActId[],
  options: { staminaMax?: number; items?: Partial<FighterProfile['items']>; labels?: FighterProfile['labels']; reach?: number; favored?: FavoredFoes } = {},
): FighterProfile {
  return {
    name, speed, acc, dodge, crit, parts,
    staminaMax: options.staminaMax ?? 100,
    items: { food: 2, bracelet: 0, bandage: 2, wand: 0, nails: 0, ...options.items },
    skills: [...skills, ...support],
    labels: skills.includes('thrust') ? options.labels : { guard: { name: '막기' }, ...options.labels },
    reach: options.reach,
    favored: options.favored,
  };
}

export const FIGHTER_PROFILES = {
  hero: {
    name: '주인공', ...HERO, parts: body([10, 24, 10, 10, 12]), staminaMax: 100,
    items: { food: 2, bracelet: 1, bandage: 2, wand: 0, nails: 0 },
    skills: [...sword, 'bracelet', ...support],
    reach: 1,
  },
  // 남자 주인공 (출연진 hero-m-01, 전투 그림 art/combat/hero/): 긴 나무 봉을 쥐고, 오른팔은 묶인 뒤틀린 친구(제트점토)다
  protagonist: {
    name: '주인공', ...HERO, parts: body([10, 24, 10, 10, 12]), staminaMax: 100,
    items: { food: 2, bracelet: 0, bandage: 2, wand: 0, nails: 0 },
    skills: [...sword, 'jetDash', 'jetSlam', 'jetShot', 'jetFly', ...support],
    reach: 1,
    labels: {
      slash: { name: '봉 휘두르기', desc: '붙어서 긴 나무 봉으로 노린 부위를 친다. 잘 맞고 기력이 적게 든다.' },
      cleave: { name: '봉 내려치기', desc: '봉을 높이 들어 온몸으로 내려친다. 부위를 부수기 좋지만 잘 빗나가고 기력이 많이 든다.' },
      thrust: { name: '봉 찌르고 빠지기', desc: '봉 끝으로 갑옷 틈을 찔러 그 부위 갑옷을 1 깎고 한 걸음 물러선다.' },
      lunge: { desc: '거리를 단숨에 좁히며 봉을 올려친다. 끝나면 붙음.' },
      guard: { name: '봉 세워 막기' },
    },
  },
  // 프롤로그 새 1장(코드 2장) 열여섯 살 주인공: 아직 아무것도 바꾸지 못해 주먹질·돌 던지기·숨 고르기·도망치기만 쓴다
  alleyYouth: {
    name: '열여섯 살', speed: 6, acc: 80, dodge: 10, crit: 5, parts: body([10, 24, 10, 10, 12]), staminaMax: 100,
    items: { food: 0, bracelet: 0, bandage: 0, wand: 0, nails: 0 },
    skills: ['slash', 'throwStone', 'breathe', 'advance', 'retreat', 'flee'],
    labels: {
      slash: { name: '주먹질', desc: '붙어서 주먹을 내지른다.' },
    },
  },
  // 프롤로그 새 1장(코드 2장) 골목의 낯선 사내: 지도 전투(hp 14, 주먹 1~2·몽둥이 2~3)에 맞춘 약한 사람 적
  alleyThug: profile('낯선 사내', [4, 65, 5, 3], body([6, 14, 6, 6, 8]), ['slash'], {
    staminaMax: 80,
    items: { food: 0, bandage: 0 },
    labels: { slash: { name: '주먹·몽둥이', desc: '주먹과 몽둥이로 거칠게 후려친다.' } },
  }),
  lord: profile('영주', [8, 96, 16, 17], body([13, 30, 12, 12, 15], { head: 1, torso: 2 }), sword, { reach: 1 }),
  elder: profile('옛 세대', [2, 55, 2, 2], body([8, 19, 7, 7, 8]), ['slash'], {
    reach: 1,
    staminaMax: 70,
    labels: { slash: { name: '지팡이 휘두르기', desc: '딛고 다니는 지팡이로 가까운 부위를 친다.' } },
  }),
  blacksmith: profile('대장장이', [4, 69, 7, 8], body([11, 25, 13, 13, 12]), ['slash', 'cleave'], {
    reach: 1,
    labels: {
      slash: { name: '망치 휘두르기', desc: '대장간 망치로 가까운 부위를 친다.' },
      cleave: { name: '망치 내려치기', desc: '대장간 망치를 높이 들어 힘껏 내려친다. 기력이 많이 들고 잘 빗나간다.' },
    },
  }),
  tailor: profile('재봉사', [4, 60, 9, 4], body([9, 20, 8, 8, 10]), ['slash'], {
    staminaMax: 80, items: { bandage: 4 }, labels: knife,
  }),
  innkeeper: profile('여관 주인', [4, 62, 7, 4], body([10, 22, 9, 9, 11]), ['slash'], {
    staminaMax: 85, items: { food: 3 }, labels: knife,
  }),
  teacherKnight: profile('기사 출신 교사', [7, 93, 14, 14], body([12, 28, 11, 11, 14], { torso: 1 }), sword, { reach: 1 }),
  knight: profile('기사', [8, 98, 18, 18], body([14, 32, 13, 13, 16], { head: 1, torso: 2, larm: 1, rarm: 1, legs: 1 }), sword, { reach: 1 }),
  physician: profile('의원', [4, 65, 8, 4], body([10, 22, 9, 9, 11]), ['slash'], {
    items: { bandage: 6 }, labels: knife,
  }),
  miller: profile('방앗간', [4, 65, 6, 7], body([10, 24, 11, 11, 12]), ['slash', 'cleave'], {
    reach: 1,
    labels: {
      slash: { name: '방앗간 막대 휘두르기', desc: '맷돌을 돌리는 막대로 가까운 부위를 친다.' },
      cleave: { name: '방앗간 막대 내려치기', desc: '묵직한 막대를 힘껏 내리친다. 기력이 많이 들고 잘 빗나간다.' },
    },
  }),
  guard: profile('경비병', [5, 85, 10, 9], body([11, 25, 10, 10, 13], { torso: 1, larm: 1 }), ['spear'], {
    labels: { guard: { name: '방패 막기' } },
  }),
  stoneKeeper: profile('보온석 관리인', [4, 65, 7, 4], body([10, 22, 9, 9, 11]), ['slash'], { labels: knife }),
  official: profile('교사·징세관', [4, 58, 6, 3], body([9, 20, 8, 8, 10]), ['slash'], { staminaMax: 80, labels: knife }),
  forestHunter: profile('숲 사냥꾼', [6, 88, 11, 10], body([10, 24, 10, 10, 13]), ['slash', 'bow'], {
    items: { food: 3 },
    labels: knife,
    favored: { foes: ['bear', 'fox', 'moose', 'dog', 'snake'], label: '들짐승', acc: 6, dmg: 2 },
  }),
  scout: profile('길잡이', [8, 86, 15, 9], body([10, 23, 9, 9, 13]), ['slash', 'bow'], { labels: knife }),
  merchant: profile('상인', [4, 59, 7, 4], body([9, 21, 8, 8, 10]), ['slash'], {
    staminaMax: 85, items: { food: 3 }, labels: knife,
  }),
  hunter: profile('헌터', [7, 82, 11, 9], body([11, 24, 10, 11, 13]), sword, {
    reach: 1,
    favored: { foes: ['twisted', 'forestKing', 'sixleg', 'shark', 'kraken', 'tentacle', 'frogfolk'], label: '뒤틀린 자 · 알둥지 짐승', acc: 6, dmg: 2 },
    labels: {
      slash: { name: '톱니 칼 베기', desc: '붙어서 톱니 칼로 노린 부위를 벤다.' },
      cleave: { name: '톱니 칼 내려베기', desc: '톱니 칼을 높이 들어 부위를 내리벤다. 기력이 많이 들고 잘 빗나간다.' },
    },
  }),
  braceletMage: profile('팔찌 마법사', [5, 68, 9, 5], body([10, 22, 9, 9, 11]), ['slash', 'bracelet'], {
    items: { bracelet: 5 }, labels: knife,
  }),
  wandMage: profile('지팡이 마법사', [5, 77, 9, 6], body([10, 22, 9, 9, 11]), ['slash', 'wand'], {
    items: { wand: 1 }, labels: knife,
  }),
  frostMage: profile('냉기 마법사', [5, 81, 10, 7], body([10, 23, 9, 9, 11]), ['slash', 'frost'], {
    items: { nails: 10 }, labels: knife,
  }),
  youth: profile('학생', [5, 58, 8, 3], body([8, 19, 7, 7, 10]), ['slash'], {
    reach: 1,
    staminaMax: 75,
    labels: { slash: { name: '막대 휘두르기', desc: '손에 쥔 막대로 가까운 부위를 친다.' } },
  }),
  // 클라라의 반 친구 (새 5장부터 따라다니는 동료, 그림 art/combat/heroine-idle.png·hero/classmate-attack.png): 머리카락을 굳혀 찌르고 칼을 쓴다
  classmate: profile('학생', [6, 82, 11, 8], body([9, 22, 9, 9, 12]), ['spear', 'slash', 'cleave'], {
    reach: 1,
    labels: {
      spear: { name: '머리카락 굳혀 찌르기', desc: '움켜쥔 머리카락을 당긴 모양 그대로 굳혀 몸통을 찌른다. 한 칸 뒤에서도 닿는다.' },
      slash: { name: '칼 베기', desc: '허리의 칼을 뽑아 몸통을 벤다.' },
      cleave: { name: '칼 내려베기', desc: '칼을 높이 들어 머리를 내려벤다. 기력이 많이 들고 잘 빗나간다.' },
    },
  }),
  riverWorker: profile('강꾼', [4, 83, 9, 9], body([11, 26, 10, 15, 13], { rarm: 2 }), ['stoneArm']),
  earthWorker: profile('흙꾼', [4, 68, 7, 7], body([10, 25, 11, 11, 13]), ['slash', 'cleave'], {
    reach: 1,
    labels: {
      slash: { name: '삽 휘두르기', desc: '삽날로 가까운 부위를 친다.' },
      cleave: { name: '삽 내려치기', desc: '삽을 높이 들어 힘껏 내려친다. 기력이 많이 들고 잘 빗나간다.' },
    },
  }),
  // 농부: 흙꾼과 같은 몸에 괭이를 든다 (마을에 가장 많은 동료)
  // 돌고래 (물속 싸움의 우리 편 짐승, units/lakeLife.ts): 물건·말·붕대 없이 물고 들이받는다. 물속을 휘감아 돌아 2번 칸에서도 맨 앞 적에 닿는다.
  // 부위는 사람 칸 그대로 쓴다(팔 = 앞지느러미, 다리 = 꼬리)
  dolphin: {
    name: '돌고래', speed: 7, acc: 80, dodge: 18, crit: 6, parts: body([7, 18, 5, 5, 9]), staminaMax: 100,
    items: { food: 0, bracelet: 0, bandage: 0, wand: 0, nails: 0 },
    skills: ['slash', 'cleave', 'guard', 'breathe', 'advance', 'retreat'],
    reach: 1,
    labels: { slash: { name: '물어뜯기' }, cleave: { name: '들이받기' }, guard: { name: '막기' } },
  },
  farmer: profile('농부', [4, 68, 7, 7], body([10, 25, 11, 11, 13]), ['slash', 'cleave'], {
    reach: 1,
    labels: {
      slash: { name: '괭이 휘두르기', desc: '괭이날로 가까운 부위를 찍는다.' },
      cleave: { name: '괭이 내려찍기', desc: '괭이를 어깨 위로 들어 힘껏 내려찍는다. 기력이 많이 들고 잘 빗나간다.' },
    },
  }),
} satisfies Record<string, FighterProfile>;

export function fighterFor(job: string | undefined): FighterProfile {
  if (job && Object.hasOwn(FIGHTER_PROFILES, job)) return FIGHTER_PROFILES[job as keyof typeof FIGHTER_PROFILES];
  return FIGHTER_PROFILES.hero;
}
