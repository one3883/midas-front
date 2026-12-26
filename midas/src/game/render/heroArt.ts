// 시험판: 외부 에셋 없이 코드로 찍은 주인공 (한 칸 16픽셀 기준, 키 28픽셀).
// 글자 하나가 점 하나다. 머리·몸통·팔·다리를 따로 찍어 두고, 걸을 때는 자리만 옮겨 겹친다.
// 화면 라이브러리를 부르지 않는다: 점 배열만 돌려주고 캔버스에 옮기는 일은 sprites.ts가 한다.

/** 한 장면의 폭·높이 */
export const HERO_CELL = 64;
export const HERO_IDLE_N = 24;
export const HERO_WALK_N = 4;
/** 장면 안에서 몸의 왼쪽 위 자리 */
export const HERO_X = 24;
export const HERO_Y = 22;
export const HERO_TALL = 28;

const PAL: Record<string, number> = {
  k: 0x17141d, // 테두리
  h: 0x262634, H: 0x394058, j: 0x64749a, // 머리카락
  s: 0xf2c6a2, S: 0xcc8f74, e: 0x1c1a26, // 얼굴
  T: 0x2f3342, t: 0x454b5f, U: 0x626b85, // 윗옷
  a: 0x59658f, A: 0xa9b6d8, r: 0xc4503c, // 쇠 팔
  b: 0xa07a4a, B: 0xd3bd8e, c: 0x9c8559, y: 0xe2c25c, // 끈·가방·버클
  l: 0x6d4a30, p: 0x343a50, P: 0x23273a, // 허리띠·바지
  o: 0xc4b89c, O: 0x857a66, // 신발
};

const HEAD_FRONT = [
  '..k..kkkkkk.....',
  '..hkkhHHHHhkkh..',
  '..khHHjjjHHhhk..',
  '.khHHjjHHHHHhhk.',
  '.khHHHHHHHHHHhk.',
  'khhHHhHHHhHHHhhk',
  'khhHhhHHhhHHhhhk',
  '.khhshhHshhHshk.',
  '.khSsessssesShk.',
  '.kkSsessssesSkk.',
  '..kSssssssssSk..',
  '...kSssSSssSk...',
  '....kkSssSkk....',
];
const HEAD_BACK = [
  '.....kkkkkk..k..',
  '..hkkhHHHHhkkh..',
  '..khhHHjjjHHhk..',
  '.khhHHHHjjHHHhk.',
  '.khHHHHHHHHHHhk.',
  'khhHHHHhHHHHHhhk',
  'khhHHhHHHhHHHhhk',
  'khhhHhHHHhHHhhhk',
  '.khhHHhHHhHhhhk.',
  '.khhhHhhHhhHhhk.',
  '..khhhhhhhhhhk..',
  '...khkhhhhkhk...',
  '....kkSssSkk....',
];
const HEAD_SIDE = [
  '..k..kkkkkk.....',
  '..hkkhHHHHhkk...',
  '..khHHjjjHHHhk..',
  '.khHHjjjHHHHhhk.',
  '.khHHHHHHHHHHhk.',
  'khhHHHHHhHHhHhk.',
  'khhHHhHHhhHhhhk.',
  '.khhhHhhshhshsk.',
  '.khhhhsSsssessk.',
  '..khhhSssssessk.',
  '..kkhhssssssssk.',
  '...kkkSsssssSk..',
  '.....kkSssSkk...',
];

const TORSO_FRONT = ['kttUssUtbk', 'ktUUttUbbk', 'ktUttttbtk', 'ktttttbbtk', 'kTttbbttTk', 'kTtbbtttTk', 'kllllyyllk', 'kppppppppk'];
const TORSO_BACK = ['kbtUUUUttk', 'kbbtUUtUtk', 'ktbttttttk', 'ktbbtttttk', 'kTttbbttTk', 'kTtttbbtTk', 'kllllllllk', 'kppppppppk'];
const TORSO_SIDE = ['.kttUtk.', 'ktttUUtk', 'kttttUtk', 'kTtttttk', 'kTtttttk', 'kTTttttk', 'kllllylk', 'kppppppk'];

const ARM_METAL = ['.kUk', 'ktTk', 'krrk', 'kAak', 'kaak', 'kAak', 'kAAk', '.kk.'];
const ARM_SKIN = ['kUk.', 'kTtk', 'kssk', 'kssk', 'ksSk', 'kssk', 'kSsk', '.kk.'];
const BAG = ['kkkkk', 'kBBck', 'kbbbk', 'kBBck', 'kBcck', 'kkkkk'];

const LEG = ['kpppk', 'kpppk', 'kppPk', 'kpPPk', 'kooOk', 'koOOk', 'kkkkk'];
const LEG_SIDE = ['kpppk.', 'kpppk.', 'kppPk.', 'kpPPk.', 'koook.', 'kooook', 'kkkkkk'];

export interface HeroSheet { w: number; h: number; data: Uint8ClampedArray }

/** 줄 순서: 아래 · 위 · 왼쪽 · 오른쪽 */
export function heroSheet(kind: 'idle' | 'walk'): HeroSheet {
  const n = kind === 'idle' ? HERO_IDLE_N : HERO_WALK_N;
  const w = n * HERO_CELL, h = 4 * HERO_CELL;
  const data = new Uint8ClampedArray(w * h * 4);

  for (let f = 0; f < n; f++) for (let dir = 0; dir < 4; dir++) {
    const flip = dir === 2;
    const dot = (x: number, y: number, rgb: number, alpha = 255) => {
      const px = f * HERO_CELL + HERO_X + (flip ? 15 - x : x);
      const i = ((dir * HERO_CELL + HERO_Y + y) * w + px) * 4;
      data[i] = rgb >> 16; data[i + 1] = (rgb >> 8) & 255; data[i + 2] = rgb & 255; data[i + 3] = alpha;
    };
    const put = (rows: string[], x: number, y: number, mirror = false) => rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        const ch = row[mirror ? row.length - 1 - c : c];
        if (ch !== '.') dot(x + c, y + r, PAL[ch]);
      }
    });

    // 발밑 그늘
    for (let y = 25; y < 30; y++) for (let x = 0; x < 16; x++)
      if (((x - 7.5) / 8) ** 2 + ((y - 27) / 2.6) ** 2 < 1) dot(x, y, 0x1a1420, 80);

    // 걷기: 0 왼발 앞 · 1 모음 · 2 오른발 앞 · 3 모음. 서 있을 때는 천천히 숨을 쉰다
    const step = kind === 'walk' ? [1, 0, -1, 0][f] : 0;
    const bob = kind === 'walk' ? (step ? 0 : -1) : 0;
    const breath = kind === 'idle' && f % 12 >= 6 ? 1 : 0;
    const blink = kind === 'idle' && f === 22;
    const top = 13 + bob;

    if (dir < 2) {
      const lift = (k: number) => (k > 0 ? -2 : 0);
      put(LEG, 3, 21 + lift(step));
      put(LEG, 8, 21 + lift(-step), true);
      // 쇠 팔은 주인공의 오른팔이라 앞에서 보면 화면 왼쪽, 뒤에서 보면 화면 오른쪽이다
      const back = dir === 1;
      if (!back) put(BAG, -1, top + 4);
      put(back ? TORSO_BACK : TORSO_FRONT, 3, top);
      if (bob) put(['kppppppppk'], 3, 20); // 몸이 떠오른 만큼 허리를 잇는다
      put(back ? ARM_SKIN : ARM_METAL, 0, top + breath + (step > 0 ? 1 : step < 0 ? -1 : 0), back);
      put(back ? ARM_METAL : ARM_SKIN, 12, top + breath + (step < 0 ? 1 : step > 0 ? -1 : 0), back);
      if (back) put(BAG, 11, top + 5);
      put(back ? HEAD_BACK : HEAD_FRONT, 0, bob + breath);
      if (blink && !back) for (const x of [5, 10]) { dot(x, 8 + breath, PAL.s); dot(x, 9 + breath, PAL.S); }
    } else {
      const metal = dir === 3; // 오른쪽을 보면 쇠 팔이 이쪽으로 온다
      const swing = step * 3;
      put(metal ? ARM_SKIN : ARM_METAL, 6 + swing, top + breath);
      put(LEG_SIDE, 5 - swing, 21 + (step ? 0 : bob * 2));
      put(LEG_SIDE, 5 + swing, 21);
      put(TORSO_SIDE, 4, top);
      put(['kppppppk', '.pppppp.'].slice(0, step ? 2 : 1), 4, step ? 21 : 20);
      if (metal) put(BAG, 2, top + 4);
      put(metal ? ARM_METAL : ARM_SKIN, 6 - swing, top + breath);
      put(HEAD_SIDE, 0, bob + breath);
      if (blink) { dot(11, 8 + breath, PAL.s); dot(11, 9 + breath, PAL.S); }
    }
  }
  return { w, h, data };
}
