// Mana Seed 사람 그림의 동작표와 조각 목록. 순수 자료만 둔다 (import 없음).
// 묶음 스크립트(scripts/pack-mana.mjs)와 게임(render/manaPeople.ts)이 같은 표를 읽어서, 칸 번호가 서로 어긋나지 않는다.
// 칸 번호 = Farmer Sprite System 시트(64점 칸, 16칸씩)의 줄 × 16 + 열. 동작 안내 그림(farmer base animation guide)의 번호 그대로다.

/** 도구·효과 그림 한 장: 어느 시트의 어디를 (뒤집고 돌려) 몸 칸의 어디에 놓는가. rot = 시계 방향 90도 몇 번 */
export interface FxPiece { sheet: string; at: readonly [x: number, y: number, w: number, h: number]; x: number; y: number; flip?: boolean; rot?: number; /** 낚싯대만 있는 판이 시트에서 이만큼 떨어져 있고, 줄은 찌가 뜨는 float까지 새로 긋는다 (몸 칸 좌표). 원본 줄은 네 칸 넘게 나가 개울 건너편 기슭에서 끊긴다 */ line?: { bare: readonly [number, number]; float: readonly [number, number]; sag: number; /** 까딱이는 찌와 물결 그림(Fishing Gear)의 몇째 장 */ wave: number }; /** 이 그림 밑에 먼저 까는 그림 (칼이 지나간 자국) */ under?: FxPiece }
/** 묶은 효과 시트의 한 칸. 몸 칸(64)보다 넓고, 몸 칸의 왼쪽 위가 (ox, oy)에 온다 */
export const FX_CELL = { w: 144, h: 128, ox: 24, oy: 32, cols: 8 } as const;
export const FX: FxPiece[] = [];
const fx = (p: FxPiece) => FX.push(p) - 1;
const tool = (n: 1 | 2 | 3, frame: number, x: number, y: number, flip = false, rot = 0) => fx({ sheet: `farmer tool 00${n} v00`, at: [frame * 32, 0, 32, 32], x, y, flip, rot });
const small = (row: number, frame: number, x: number, y: number) => fx({ sheet: 'farmer animations 32x32 v00', at: [frame * 32, (row - 1) * 32, 32, 32], x, y });
const big = (row: number, frame: number) => fx({ sheet: 'farmer animations 64x64 v00', at: [frame * 64, row * 64, 64, 64], x: 0, y: 0 });
const prop = (row: number, col: number) => fx({ sheet: 'farmer props 32x32 v00', at: [col * 32, row * 32, 32, 32], x: 16, y: 16 });
const notes = (frame: number) => small(10, frame, 16, 6);
/** 줄이 물에 든 장면(3 기다림, 4·5 입질)에만 찌를 띄운다. 기다릴 때는 줄이 처진다. 몸이 선 칸은 (24~40, 30~46)이라 찌는 물 쪽으로 한 칸 반쯤 앞이다 */
const afloat = (k: number, wave: number, bare: readonly [number, number], float: readonly [number, number]) => (k >= 3 && k <= 5 ? { bare, float, sag: k === 3 ? 6 : 0, wave } : undefined);
/** 찌와 물결 그림의 장 수 */
export const WAVES = 4;
const lineSide = (k: number, wave = 0) => fx({ sheet: 'fishing effects (right, left) 112x64 v00', at: [0, k * 64, 112, 64], x: k === 5 ? 4 : 0, y: 0, line: afloat(k, wave, [112, 0], [66, 42]) });
const lineDown = (k: number, wave = 0) => fx({ sheet: 'fishing effects (up, down) 64x96 v00', at: [k * 64, 96, 64, 96], x: 0, y: 0, line: afloat(k, wave, [0, 192], [34, 58]) });
const lineUp = (k: number, wave = 0) => fx({ sheet: 'fishing effects (up, down) 64x96 v00', at: [k * 64, 0, 64, 96], x: 0, y: -32, line: afloat(k, wave, [0, 192], [22, -3]) });

/** 한 장면: 몸 칸, 보이는 시간(ms), 효과 그림, 효과가 몸 뒤에 가는가, 좌우로 뒤집나 */
export interface Shot { cell: number; ms: number; fx?: number; back?: boolean; flip?: boolean }
/** 방향별 장면. 왼쪽은 오른쪽을 뒤집는다. 없는 방향은 있는 방향을 대신 쓴다 */
export interface Act { d?: Shot[]; u?: Shot[]; r?: Shot[] }
const s = (cell: number, ms: number, fxIndex?: number, back?: boolean): Shot => ({ cell, ms, fx: fxIndex, back });
const one = (d: number, u: number, r: number): Act => ({ d: [s(d, 1000)], u: [s(u, 1000)], r: [s(r, 1000)] });
/** 세 칸을 걷고 뒤집어 세 칸 더 걷는다 */
const mirrored = (cells: number[], ms: number) => [...cells.map((c) => s(c, ms)), ...cells.map((c) => ({ ...s(c, ms), flip: true }))];
const row = (from: number, n: number, ms: number) => Array.from({ length: n }, (_, k) => s(from + k, ms));
/** 한 칸을 좌우로 번갈아 뒤집기 */
const shake = (cell: number, ms: number): Shot[] => [s(cell, ms), { ...s(cell, ms), flip: true }];
/** 머리 위에서 내려치기 (괭이·곡괭이) */
const strike = (n: 2 | 3): Act => ({
  d: [s(128, 180, tool(n, 0, 3, 4), true), s(129, 80, tool(n, 1, 27, 1)), s(130, 380, tool(n, 2, 16, 29))],
  u: [s(144, 180, tool(n, 1, 24, 7, true, 2), true), s(145, 80, tool(n, 3, 8, -1, true), true), s(146, 380, tool(n, 3, 17, 4), true)],
  r: [s(160, 180, tool(n, 4, 1, 9), true), s(161, 80, tool(n, 5, 39, -3)), s(162, 380, tool(n, 6, 39, 22))],
});
const fish = (cells: [number, number, number], k: number, ms: number): Act => ({ d: [s(cells[0], ms, lineDown(k))], u: [s(cells[1], ms, lineUp(k), true)], r: [s(cells[2], ms, lineSide(k))] });
/** 찌가 물에 뜬 장면: 몸은 그대로이고 찌와 물결만 waves 차례로 넘어간다 */
const bob = (cells: [number, number, number], k: number, waves: number[], ms: number): Act => ({
  d: waves.map((v) => s(cells[0], ms, lineDown(k, v))), u: waves.map((v) => s(cells[1], ms, lineUp(k, v), true)), r: waves.map((v) => s(cells[2], ms, lineSide(k, v))),
});
/** 쪼그려 앉았다가 두 번에 나눠 당긴다 */
const tug = (crouch: number, pull: number) => [s(crouch, 420), s(pull, 300), s(pull + 1, 430)];
const both = (a: Act, b: Act): Act => ({ d: [...a.d!, ...b.d!], u: [...a.u!, ...b.u!], r: [...a.r!, ...b.r!] });

/** 한 손 칼 한 장. angle = 시트의 기울기(0 눕힘, 1 비스듬히), arc = 칼이 지나간 흰 자국을 놓을 곳. under는 칼 밑에 깔린다 */
const blade = (x: number, y: number, rot = 0, flip = false, arc?: Omit<FxPiece, 'sheet' | 'at'>, angle = 1) => fx({
  sheet: 'farmer 1hwpn 001 32x32 v00', at: [angle * 32, 0, 32, 32], x, y, flip, rot,
  under: arc && { sheet: 'farmer slash effects 64x64', at: [448, 256, 64, 64], ...arc },
});

export const ACTS = {
  idle: one(0, 16, 32),
  walk: { d: mirrored([48, 49, 50], 135), u: mirrored([52, 53, 54], 135), r: row(64, 6, 135) },
  /** 머리 위로 짐을 들고 걷기 / 서 있기 */
  carry: { d: mirrored([80, 81, 82], 135), u: mirrored([84, 85, 86], 135), r: row(96, 6, 135) },
  hold: one(81, 85, 97),
  hoe: strike(3),
  mine: strike(2),
  chop: {
    d: [s(131, 180, tool(1, 6, 25, -1, false, 3)), s(132, 80, tool(1, 6, 38, 15)), s(133, 380, tool(1, 6, 18, 37, false, 1))],
    u: [s(147, 180, tool(1, 5, -3, 30, false, 2), true), s(148, 80, tool(1, 5, -6, -1, false, 3), true), s(149, 380, tool(1, 6, 16, -13, false, 3), true)],
    r: [s(163, 180, tool(1, 5, 3, 1, true)), s(164, 80, tool(1, 4, 3, 33, true, 1)), s(165, 380, tool(1, 6, 49, 14, true, 2))],
  },
  sickle: {
    d: [s(132, 180, big(0, 1)), s(133, 80, big(0, 2)), s(12, 80, big(0, 3)), s(12, 300, big(0, 4))],
    u: [s(148, 180, big(1, 1), true), s(149, 80, big(1, 2), true), s(28, 80, big(1, 3), true), s(28, 300, big(1, 4), true)],
    r: [s(164, 180, big(2, 1)), s(165, 80, big(2, 2)), s(44, 80, big(2, 3)), s(44, 300, big(2, 4))],
  },
  water: {
    d: [s(131, 250, small(4, 1, 22, 20)), s(133, 100, small(4, 2, 20, 29)), s(133, 100, small(4, 3, 20, 29)), s(133, 100, small(4, 4, 20, 29))],
    u: [s(147, 250, small(5, 1, 10, 17), true), s(149, 100, small(5, 2, 16, -1), true), s(149, 100, small(5, 3, 16, -1), true), s(149, 100, small(5, 4, 16, -1), true)],
    r: [s(163, 250, small(6, 1, 14, 20)), s(165, 100, small(6, 2, 35, 17)), s(165, 100, small(6, 3, 35, 17)), s(165, 100, small(6, 4, 35, 17))],
  },
  seed: {
    d: [s(131, 300), s(12, 100, small(1, 1, 16, 25)), s(12, 100, small(1, 2, 16, 25)), s(12, 100, small(1, 3, 16, 25))],
    u: [s(147, 300), s(28, 100, small(2, 1, 16, 0), true), s(28, 100, small(2, 2, 16, -24), true), s(28, 100, small(2, 3, 16, -26), true)],
    r: [s(163, 300), s(44, 100, small(3, 1, 32, 16)), s(44, 100, small(3, 2, 31, 16)), s(44, 100, small(3, 3, 31, 16))],
  },
  /** 맨손으로 허리를 숙여 뜯기·줍기 */
  pick: one(130, 146, 162),
  cast: fish([128, 144, 160], 0, 1000),
  wait: bob([13, 29, 45], 3, [0, 1, 2, 3], 220),
  /** 입질: 물결이 두 배 넘게 빨리 인다 */
  bite: both(bob([131, 147, 163], 4, [0, 1, 2, 3], 90), bob([129, 145, 161], 5, [0, 1, 2, 3], 90)),
  catch: fish([14, 30, 46], 7, 900),
  /** 망치질. 옆모습만 있다 */
  smith: { r: [s(123, 400, small(9, 1, 13, 10), true), s(124, 400, small(9, 2, 13, 10), true), s(125, 100, small(9, 3, 25, 10)), s(125, 100, small(9, 4, 25, 10)), s(125, 100, small(9, 5, 25, 10))] },
  /** 책상·작업대에 붙어 손을 놀리기. 뒷모습만 있다 */
  desk: { u: [s(126, 200), { ...s(126, 200), flip: true }] },
  chair: one(195, 211, 227),
  floor: one(197, 213, 229),
  sleep: { d: [s(199, 1000)] },
  lie: { d: [s(180, 1000)] },
  punch: { d: [s(133, 1000)], u: [s(149, 1000)], r: [s(43, 1000)] },
  guard: one(131, 147, 163),
  hurt: one(178, 181, 178),
  // 밭에서 쓰는 동작 (render/manaPeople.ts deedPose·tendPose)
  /** 쪼그려 잡초 뽑기 */
  weed: { d: tug(130, 10), u: tug(146, 26), r: tug(162, 42) },
  /** 쪼그려 뽑아 머리 위로 들어 올리기 (손으로 거두는 작물) */
  gather: { d: [...tug(130, 10), s(3, 750)], u: [...tug(146, 26), s(19, 750)], r: [...tug(162, 42), s(35, 750)] },
  /** 두레박 줄 당기기 */
  haul: { d: row(10, 2, 320), u: row(26, 2, 320), r: row(42, 2, 320) },
  /** 서서 물 한 잔 */
  drink: { d: [s(112, 900, small(11, 1, 16, 16)), s(113, 800, small(11, 2, 16, 16))], r: [s(114, 900, small(12, 1, 16, 16)), s(115, 800, small(12, 2, 16, 16))] },
  /** 허리 펴고 좌우 둘러보기. 앞모습만 있다 */
  look: { d: [s(240, 1100), s(241, 1100)] },
  // 감정과 버릇 (render/feelings.ts). 방향이 하나뿐인 것은 어느 쪽을 보던 사람이든 앞을 보고 한다
  wave: { d: row(92, 2, 200) },
  thumbs: { d: [s(243, 1000)] },
  laugh: { d: row(246, 2, 160) },
  shocked: { d: shake(244, 90) },
  /** 화나서 발 구르기 */
  stomp: { d: shake(245, 160) },
  /** 고개를 떨군다 */
  sorry: { d: [s(242, 1000)] },
  /** 팔짱 끼고 발끝 까딱이기 */
  impatient: { d: row(193, 2, 300), u: row(209, 2, 300), r: row(225, 2, 300) },
  /** 허리에 손 */
  hip: one(192, 208, 224),
  /** 손을 뻗어 말하기 (노래 동작에서 음표를 뺐다) */
  call: { d: [s(60, 420), s(61, 260)] },
  sing: { d: [s(60, 300, notes(1)), s(61, 300, notes(2)), s(60, 300, notes(3)), s(61, 300, notes(4))] },
  lute: { d: [s(76, 180, prop(1, 2)), s(77, 180, prop(1, 2))] },
  flute: { d: [s(62, 180, prop(0, 0)), s(63, 180, prop(0, 0))] },
  drum: { d: [s(78, 180, prop(2, 2)), s(79, 180, prop(2, 2))] },
  /** 의자에 앉아 마시기 / 탁자에 엎드리기 */
  barDrink: { r: [s(94, 1500, small(13, 1, 16, 16)), s(95, 800, small(13, 2, 16, 16))] },
  slump: one(196, 212, 228),
  /** 벤치에 앉아 이야기하기: 마시는 칸에서 잔을 빼고 팔만 내밀었다 내린다 / 들으며 다리 흔들기. 옆모습만 있다 */
  seatTalk: { r: [s(94, 450), s(227, 350)] },
  seatListen: { r: [s(121, 400), s(122, 400)] },
  /** 말 위에 앉기 / 달리는 말 위에서 몸 세우기 (말 그림은 render/manaHorse.ts) */
  ride: one(56, 72, 88),
  gallop: one(57, 73, 89),
  /** 칼 휘두르기와 칼을 쥐고 노려보기 (나무 베기와 같은 몸 칸). 효과 시트에서 앞 그림의 자리를 지키도록 맨 뒤에 둔다 */
  slash: {
    d: [s(131, 180, blade(34, 2, 0, true)), s(132, 80, blade(35, 26, 2)), s(133, 380, blade(8, 30, 3, false, { x: 0, y: 8, rot: 1 }))],
    u: [s(147, 180, blade(-2, 25, 3), true), s(148, 80, blade(-2, 0), true), s(149, 380, blade(26, 0, 0, true, { x: 0, y: -10, flip: true, rot: 1 }), true)],
    r: [s(163, 180, blade(5, 5), true), s(164, 80, blade(30, 30, 2)), s(165, 380, blade(46, 4, 0, true, { x: 14, y: 2 }, 0))],
  },
  ready: { d: [s(131, 1000, blade(34, 2, 0, true))], u: [s(147, 1000, blade(-2, 25, 3), true)], r: [s(163, 1000, blade(5, 5), true)] },
} satisfies Record<string, Act>;
export type ActName = keyof typeof ACTS;
const cellsOf = (acts: readonly Act[]) => [...new Set(acts.flatMap((a) => [a.d, a.u, a.r].flatMap((l) => l?.map((x) => x.cell) ?? [])))];
/** 늘 쓰는 서기·걷기는 한 장에, 나머지 동작은 처음 할 때 한 장씩 만든다 */
export const sheetCells = (act: ActName) => cellsOf(act === 'idle' || act === 'walk' ? [ACTS.idle, ACTS.walk] : [ACTS[act]]);

/** 묶은 시트에 담는 칸과 순서 */
/** 2026-12-27에 더한 칸. 뒤에 붙여 앞 칸의 자리를 지킨다 (배포하는 동안 옛 게임이 새 그림을 받아도 깨지지 않게) */
const LATER = [3, 10, 11, 19, 26, 27, 35, 42, 112, 113, 114, 115, 240, 241,
  60, 61, 62, 63, 76, 77, 78, 79, 92, 93, 94, 95, 192, 193, 194, 196, 208, 209, 210, 212, 224, 225, 226, 228, 242, 243, 244, 245, 246, 247,
  56, 57, 72, 73, 88, 89, // 말 타기
  121, 122]; // 벤치에서 이야기 듣기 (2026-12-30)
export const CELLS = [...cellsOf(Object.values(ACTS)).filter((c) => !LATER.includes(c)).sort((a, b) => a - b), ...LATER];
export const PACK_COLS = 12;
/** 64점 칸에서 그림이 있는 부분만 남긴다 */
export const BOX = { x: 4, y: 0, w: 56, h: 52 } as const;
/** 뱀 꼬리는 발밑으로 더 내려온다. 이 조각의 시트만 칸이 이만큼 높다 (다른 시트의 자리는 그대로다) */
export const TALL = 62;
export const cellHigh = (name: string): number => (name === 'tail' ? TALL : BOX.h);

/** 옷 조각 → 원본 파일. 색을 바꾸는 방식(기본 색줄이 무엇인가)도 함께 적는다 */
export type Dye = 'skin' | 'hair' | 'c3' | 'c4' | 'c43' | 'hair4';
const part = (dir: string, file: string, dye: Dye, order: number) => ({ file: `${dir}/fbas_${dir}_${file}`, dye, order, armor: false });
/** 갑옷은 따로 산 팩(packs/Farmer Armor)에 있다. 농부 그림의 모든 칸에 그려져 있어 무엇이든 할 수 있다 */
const armor = (dir: string, file: string, dye: Dye, order: number) => ({ ...part(dir, file, dye, order), armor: true });
export const PARTS = {
  cloakBack: part('00undr', 'cloakplain_00d', 'c43', 0),
  body: part('01body', 'human_00', 'skin', 1),
  noLegs: { ...part('01body', 'humannolegs_00', 'skin', 1), dir: 'Mana Seed Farmer Sprite System v1.81/farmer_base_sheets/_OPTIONAL' },
  tail: { ...part('02sock', 'lamia_00d', 'c43', 2), dir: 'Lamia Body Asset' }, // 약초꾼의 집 (따로 산 팩)
  boots: part('03fot1', 'boots_00a', 'c3', 3),
  shoes: part('03fot1', 'shoes_00a', 'c3', 3),
  sandals: part('03fot1', 'sandals_00a', 'c3', 3),
  pants: part('04lwr1', 'longpants_00a', 'c3', 4),
  shorts: part('04lwr1', 'shorts_00a', 'c3', 4),
  shirt: part('05shrt', 'longshirt_00a', 'c3', 5),
  shirtF: part('05shrt', 'longshirtboobs_00a', 'c3', 5),
  tee: part('05shrt', 'shortshirt_00a', 'c3', 5),
  teeF: part('05shrt', 'shortshirtboobs_00a', 'c3', 5),
  overalls: part('06lwr2', 'overalls_00a', 'c3', 6),
  overallsF: part('06lwr2', 'overallsboobs_00a', 'c3', 6),
  dressF: part('08lwr3', 'longdressboobs_00a', 'c3', 8),
  robe: part('08lwr3', 'longdress_00a', 'c3', 8),
  skirt: part('08lwr3', 'longskirt_00a', 'c3', 8),
  gloves: part('09hand', 'gloves_00a', 'c3', 9),
  suspenders: part('10outr', 'suspenders_00a', 'c3', 10),
  vest: part('10outr', 'vest_00a', 'c3', 10),
  cloak: part('11neck', 'cloakplain_00d', 'c43', 11),
  mantle: part('11neck', 'mantleplain_00b', 'c4', 11),
  scarf: part('11neck', 'scarf_00b', 'c4', 11),
  glasses: part('12face', 'glasses_00a', 'c3', 12),
  afro: part('13hair', 'afro_00', 'hair', 13),
  afropuffs: part('13hair', 'afropuffs_00', 'hair', 13),
  bob1: part('13hair', 'bob1_00', 'hair', 13),
  bob2: part('13hair', 'bob2_00', 'hair', 13),
  bushy: part('13hair', 'bushy_00', 'hair', 13),
  dapper: part('13hair', 'dapper_00', 'hair', 13),
  flattop: part('13hair', 'flattop_00', 'hair', 13),
  longbound: part('13hair', 'longbound_00', 'hair', 13),
  longlush: part('13hair', 'longlush_00', 'hair', 13),
  longwavy: part('13hair', 'longwavy_00', 'hair', 13),
  ponytail: part('13hair', 'ponytail1_00', 'hair', 13),
  spiky1: part('13hair', 'spiky1_00', 'hair', 13),
  spiky2: part('13hair', 'spiky2_00', 'hair', 13),
  topknot: part('13hair', 'topknot_00f', 'hair4', 13),
  twintail: part('13hair', 'twintail_00', 'hair', 13),
  twists: part('13hair', 'twists_00', 'hair', 13),
  bandana: part('14head', 'bandana_00b_e', 'c4', 14),
  headscarf: part('14head', 'headscarf_00b_e', 'c4', 14),
  boater: part('14head', 'boaterhat_00d', 'c43', 14),
  cowboy: part('14head', 'cowboyhat_00d', 'c43', 14),
  wizard: part('14head', 'floppyhat_00d', 'c43', 14),
  mushroom: part('14head', 'mushroom1_00d', 'c43', 14),
  straw: part('14head', 'strawhat_00d', 'c43', 14),
  leatherPants: armor('04lwr1', 'leatherpants_00a', 'c3', 4),
  leatherShirt: armor('05shrt', 'leathershirt_00a', 'c3', 5),
  leatherBoots: armor('07fot2', 'leatherboots_00a', 'c3', 7),
  leatherGloves: armor('09hand', 'leathergloves_00a', 'c3', 9),
  leatherCap: armor('14head', 'leatherhelmet_00a_e', 'c3', 14),
  plateBoots: armor('07fot2', 'plateboots_00b', 'c4', 7),
  plateGloves: armor('09hand', 'plategauntlets_00b', 'c4', 9),
  plateMail: armor('10outr', 'platearmor_00b', 'c4', 10),
  plateHelm: armor('14head', 'platehelmet_00b_e', 'c4', 14),
} as const;
export type PartName = keyof typeof PARTS;

/** 원본에 칠해져 있는 기본 색. 이 색을 색줄(palettes)의 같은 자리 색으로 바꾼다 */
const C3 = [0x58e0a0, 0x289860, 0x205040], C4 = [0xfab6c1, 0xd76ea2, 0xb7437b, 0x5b2a54], HAIR = [0xf8f0e0, 0xc8c8b8, 0x8898a0, 0x686878, 0x503850];
export const DYES: Record<Dye, readonly (readonly [ramp: 'skin' | 'hair' | 'c3' | 'c4', base: readonly number[]])[]> = {
  skin: [['skin', [0xf8f8f8, 0xf8d8b8, 0xd89878, 0x885848]]],
  hair: [['hair', HAIR]], c3: [['c3', C3]], c4: [['c4', C4]],
  c43: [['c4', C4], ['c3', C3]], hair4: [['hair', HAIR], ['c4', C4]],
};
/** 색줄 그림: 색 하나가 2×2점, 줄 하나가 한 벌 */
export const RAMPS = { skin: 'mana seed skin ramps', hair: 'mana seed hair ramps', c3: 'mana seed 3-color ramps', c4: 'mana seed 4-color ramps' } as const;

/** NPC 팩에서 쓰는 사람. 걷기 4장 × 네 방향만 있다. n = 색 판 수, from = 첫 판 번호(없으면 1).
 *  지금 쓰는 것은 영주·옛 세대·아이·무역주 상인(merchantD, 고양이 탈)·점술사(mysticA)뿐이다. merchantA~C와 멋쟁이(dandy)부터 womanB까지는 농부 그림으로 옮겼지만 앞 사람의 자리를 지키려고 남긴다. 새 사람은 뒤에 붙여 앞 사람의 자리를 지킨다 */
export const FOLK: Record<FolkName, { file: string; n: number; from?: number }> = {
  king: { file: 'NPC Pack #1 3.0/npc king A', n: 4 }, queen: { file: 'NPC Pack #1 3.0/npc queen A', n: 4 },
  merchantA: { file: 'NPC Pack #1 3.0/npc merchant A', n: 3 }, merchantB: { file: 'NPC Pack #1 3.0/npc merchant B', n: 3 }, merchantC: { file: 'NPC Pack #1 3.0/npc merchant C', n: 3 },
  oldManA: { file: 'NPC Pack #1 3.0/npc old man A', n: 4 }, oldManB: { file: 'NPC Pack #1 3.0/npc old man B', n: 4 },
  oldWomanA: { file: 'NPC Pack #1 3.0/npc old woman A', n: 4 }, oldWomanB: { file: 'NPC Pack #1 3.0/npc old woman B', n: 4 }, oldWomanC: { file: 'NPC Pack #1 3.0/npc old woman C', n: 4 },
  boy: { file: 'NPC Pack #2 1.2b/npc boy', n: 4 }, girl: { file: 'NPC Pack #2 1.2b/npc girl', n: 4 },
  dandy: { file: 'NPC Pack #2 1.2b/npc dandy', n: 5 },
  guard: { file: 'NPC Pack #2 1.2b/npc guard', n: 1 }, chef: { file: 'NPC Pack #2 1.2b/npc chef', n: 1, from: 4 },
  manA: { file: 'NPC Pack #2 1.2b/npc man A', n: 1, from: 0 }, manB: { file: 'NPC Pack #2 1.2b/npc man B', n: 1, from: 0 },
  womanA: { file: 'NPC Pack #1 3.0/npc woman A', n: 1, from: 0 }, womanB: { file: 'NPC Pack #1 3.0/npc woman B', n: 1, from: 0 },
  merchantD: { file: 'NPC Pack #1 3.0/npc merchant D', n: 3 }, mysticA: { file: 'NPC Pack #1 3.0/npc mystic A', n: 3 },
};
export type FolkName = 'king' | 'queen' | 'merchantA' | 'merchantB' | 'merchantC' | 'oldManA' | 'oldManB' | 'oldWomanA' | 'oldWomanB' | 'oldWomanC' | 'boy' | 'girl' | 'dandy'
  | 'guard' | 'chef' | 'manA' | 'manB' | 'womanA' | 'womanB' | 'merchantD' | 'mysticA';
/** 묶은 NPC 시트의 차례 (128×128씩, 한 줄에 8벌) */
export const FOLK_LIST = (Object.keys(FOLK) as FolkName[]).flatMap((name) => Array.from({ length: FOLK[name].n }, (_, k) => ({ name, v: (FOLK[name].from ?? 1) + k })));
export const FOLK_COLS = 8;
/** 걷기 말고 제 일을 하는 장면이 있는 NPC: 원본 시트에서의 자리(점, 32×32). 상인은 앉아서 팔고, 점술사는 구슬에 손을 얹는다.
 *  묶은 시트 'folk-act'는 한 벌이 한 줄이다 (줄 차례 = FOLK_ACT_LIST) */
export const FOLK_ACTS: Partial<Record<FolkName, { at: readonly (readonly [x: number, y: number])[]; ms: number }>> = {
  merchantD: { at: [[0, 160], [32, 160]], ms: 900 },
  mysticA: { at: [[0, 160], [32, 160], [0, 192], [32, 192], [64, 192], [96, 192]], ms: 260 },
};
export const FOLK_ACT_LIST = FOLK_LIST.filter((f) => FOLK_ACTS[f.name]);
export const FOLK_ACT_COLS = Math.max(...Object.values(FOLK_ACTS).map((a) => a.at.length));
/** 게임이 불러오는 mana-seed/people/ 그림 이름. 배포 검사(scripts/check-plaza-assets.mjs)도 이 목록을 본다 */
export const PEOPLE_FILES: readonly string[] = [...Object.keys(PARTS), ...Object.keys(RAMPS).map((r) => `ramp-${r}`), 'fx', 'folk', 'folk-act', 'emoji', 'black-cat'];
