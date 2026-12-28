// 프롤로그 3장: 학교와 철의 기사 (prologue.md 3장).
//
// 심판까지 열 달 남은 새해 첫날, 마지막 해 반. 게임에서 가장 중요한 규칙인 "변환과 단계"를 가르친다.
//
// 흐름 (P.story === 'ch3' 동안 세계 시계는 멈춘다: clock.ts, world.ts)
//   들어가기: 교실에 앉는다. 철의 기사의 첫마디
//   철의 기사에게 말을 걸 때마다 한 시간씩 (ch3Talk):
//     첫째 시간 변환이란 → 둘째 시간 재질(견본 병 감정 창) → 셋째 시간 단계(1 → 3 → 2) → 넷째 시간 뒤틀림
//     → 쪽지시험 세 문제 → 방과 후 {친구}와 태그 고르기 → 열 달을 건너뛰어 심판 날 아침 (4장)
//   배운 것은 수첩 '변환' 쪽에 한 줄씩 적힌다 (P.notes, 메뉴 → 수첩)
//   수업 중에는 교실 밖으로 나가지 못한다 (ch3Blocks)

import { J } from '../core/korean';
import { G, glowers } from '../core/state';
import type { Foe, Npc, Pos } from '../core/types';
import { I, bidA, school, offset } from '../map/map';
import { P } from '../player/player';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { isFoeUnit } from '../units/awareness';
import { MAT_COLOR } from '../units/people';
import { addBond } from '../units/relations';
import { friendOf, knightOf } from './ch4';

// ───────── 심판 날 아침 (모든 시작이 여기로 모인다) ─────────

export function judgmentMorning() {
  log(`너는 ${P.name}, 열아홉 살. 풍차 농장의 집에서 눈을 뜬다. 오늘은 심판 날이다.`);
  log('열다섯 살에 미다스를 맞고 4년 동안 손끝 감각만 익혔다. 오늘 처음으로 머리카락 한 올을 바꾼다. 8시까지 학교 앞으로 가자. 너는 맨 마지막 차례다.');
  log('지난겨울, 등잔주에 흙을 대던 마법사가 자기 집에서 칼에 찔려 죽었다. 깔아둔 흙은 남았지만 더는 늘지 않는다. 범인은 아직 잡히지 않았다.');
  log('사람을 누르면 지금 하는 일이, 머리 위 그림으로도 보인다. 밤의 황무지엔 들개가 내려온다.');
  say('나레이션', `나는 ${P.name}, 열아홉 살. 오늘은 심판 날이다. 4년 동안 손끝 감각만 익혔다. 오늘 처음으로 머리카락 한 올을 바꾼다. 흙을 만들던 마법사가 죽은 뒤 첫 심판이라, 주 사람이 다 학교 앞에 모일 거다. 흙을 만들 사람이 다시 나오기를 바라면서. 나는 맨 마지막 차례다.`);
  say('조작', '왼쪽 아래 십자 버튼을 누르거나, 빈 땅을 누르면 걸어간다. 사람을 누르면 고르고, 아래 버튼으로 말을 걸거나 공격한다. 메뉴에 몸 바꾸기·저장·기록·십자 버튼 끄기가 있다. 빨간 점은 적대, 노란 점은 경계하는 것이 바라보는 쪽이다.');
}

// ───────── 수첩 ─────────

/** 수첩 '변환' 쪽에 한 줄 적는다 (같은 줄은 한 번만) */
export function note(line: string) {
  P.notes ??= [];
  if (P.notes.includes(line)) return;
  P.notes.push(line);
  log(`수첩에 적었다: ${line}`);
}

/** 3장에서 적히는 모든 줄 (건너뛰기를 고르면 한꺼번에 적힌다) */
const N = {
  glow: '몸 바꾸기는 자기 몸을 자기 재질로 바꾸는 것이다. 바꾸는 동안에만 빛이 난다. 서툴면 오래 빛나고, 숙련되면 잠깐 반짝인다.',
  combat: '[전투] 적이 빛나기 시작하면, 다음 차례에 바꾼 몸이 들어온다. 피하거나 먼저 쳐라.',
  nerve: '살아있는 신경이 붙은 곳만 바꿀 수 있다. 잘린 부위와 죽은 몸은 안 된다.',
  self: '몸은 본인만 바꿀 수 있다. 남이 대신 바꿔 줄 수 없다.',
  phenom: '불, 전기 같은 현상 재질은 몸에서 떨어지면 흩어진다. 담아 둘 수 없다.',
  judge: '재질은 수억 가지라 심판은 틀린다. 재질은 사회가 너를 어떻게 대할지만 정한다.',
  s1: '[세 단계] 1단계 바꾸기: 바꾼 곳은 기능을 잃고, 바꾼 순간의 모양으로 굳는다. 처음 바꾸는 날은 심판 날이다.',
  s3: '[세 단계] 3단계 조종: 바꾼 몸의 모양을 마음대로 움직인다. 재능이 없으면 끝내 못 익힌다.',
  s2: '[세 단계] 2단계 되돌리기: 바꾼 곳을 살로 되돌린다. 연방 기관에서만 배운다. 전쟁 재질은 무료, 나머지는 학비, 쓸 만하면 복무 계약.',
  cell: '세포 바꾸기는 2단계부터 할 수 있고, 실수하면 뒤틀린다. 한 번도 실수하지 않는 사람은 거의 없다.',
  twist: '이미 미다스가 있는 몸에 또 들어오면 뒤틀린다. 뒤틀린 자는 겉은 갑옷, 속은 살이라 먹고 숨 쉬어야 산다. 몸이 본능으로 바꿔서 모으지 않고, 쓸 때 잠깐 번쩍인다.',
};

/** 용어를 바꾸기 전(2026-12-07)에 적힌 수첩 줄 → 지금 줄. 옛 저장을 불러오면 save.ts가 고친다 (같은 줄이 두 번 적히지 않게) */
const OLD_NOTE_WORDS: [string, string][] = [
  ['변환은 자기 몸을', '몸 바꾸기는 자기 몸을'],
  ['다음 차례에 변환이 들어온다', '다음 차례에 바꾼 몸이 들어온다'],
  ['변환은 본인만 할 수 있다.', '몸은 본인만 바꿀 수 있다.'],
  ['[변환 사다리]', '[세 단계]'],
  ['첫 변환은 심판 날이다.', '처음 바꾸는 날은 심판 날이다.'],
  ['세포 변환은', '세포 바꾸기는'],
];
export const renameOldNote = (line: string) => OLD_NOTE_WORDS.reduce((l, [a, b]) => l.split(a).join(b), line);

/** 3장을 건너뛸 때: 수첩만 채운다 */
export function skipChapter3() {
  P.notes = Object.values(N);
  cardTut = undefined;
}

// ───────── 장면 준비 ─────────

/** 수업 동안 옮겨 둔 사람들의 원래 자리 (끝나면 돌려놓는다) */
let saved: { n: Npc; x: number; y: number }[] = [];
let savedP: Pos = [0, 0];
/** 다음에 할 시간 (0 = 첫째 시간 전, 4 = 시험, 5 = 방과 후) */
let period = 0;
/** 새 2장(코드 3장) 인물 고르기·인물 카드 튜토리얼 상태 (P.story === 'ch3'에만 쓰므로 SchoolSave에 저장) */
let cardTut: 'active' | 'done' | undefined;
type SchoolSave = {
  period: number;
  savedP: Pos;
  seats: { id: number; x: number; y: number }[];
  cardTut?: 'active' | 'done';
};

export function saveSchool(): SchoolSave | undefined {
  if (P.story === 'ch3') {
    return {
      period,
      savedP,
      seats: saved.map(({ n, x, y }) => ({ id: n.id, x, y })),
      ...(cardTut ? { cardTut } : {}),
    };
  }
}

export function restoreSchool(state?: SchoolSave) {
  saved = [];
  if (P.story !== 'ch3') {
    cardTut = undefined;
    return;
  }
  // 수업 진행을 따로 저장하기 전에는 수첩에서 마지막으로 마친 수업을 찾는다.
  const notes = P.notes ?? [];
  period = state?.period ?? [N.glow, N.judge, N.cell, N.twist].filter((line) => notes.includes(line)).length;
  savedP = state?.savedP ?? P.home.door;
  cardTut = state?.cardTut;
  for (const n of [knightOf(), ...G.students]) {
    if (!n || !G.npcs.includes(n)) continue;
    const seat = state?.seats.find((s) => s.id === n.id);
    const [x, y] = seat ? [seat.x, seat.y] : n.home.door;
    saved.push({ n, x, y });
  }
}

const posKey = ([x, y]: Pos) => `${x},${y}`;
/** 학생이 앉을 수 있는 맨 뒷줄 y. 교실이 워프 실내 방이면 출입구 두 줄 위까지, 아니면 옛 바깥 교실의 문 두 줄 위까지 */
const seatRowLimit = () => (school.warp ? school.warp.exit[1] - 2 : school.door[1] - 2);
/** 철의 기사가 서는 교탁 자리: 교실 맨 앞줄에서 책상이 아닌 첫 칸 (워프 실내 교실). 옛 바깥 교실이면 문 위 3칸 */
function knightSpot(): Pos {
  if (!school.warp) return offset(school.door, 1, -3);
  const desks = new Set((school.desks ?? []).map(posKey));
  const front = school.floors.slice().sort((a, c) => a[1] - c[1] || a[0] - c[0]);
  return front.find((p) => !desks.has(posKey(p))) ?? front[0] ?? school.door;
}
// 쇠 빛깔. 모듈을 불러오는 순서에 따라 MAT_COLOR가 아직 비어 있을 수 있어 쓸 때 읽는다
const iron = () => MAT_COLOR['쇠'] ?? [170, 90, 60];

/** 3장을 연다. */
export function chapter3() {
  P.story = 'ch3';
  G.sel = null;
  period = 0;
  cardTut = undefined;
  savedP = [P.x, P.y];
  saved = [];
  const k = knightOf();
  const f = friendOf();
  const desks = school.desks ?? [];
  const seat = (n: Npc, [x, y]: Pos) => {
    saved.push({ n, x: n.x, y: n.y });
    n.x = x;
    n.y = y;
    n.path = [];
    n.facing = [0, -1]; // 앞(칠판)을 본다
  };
  const kSpot = knightSpot();
  if (k) {
    seat(k, kSpot);
    k.facing = [0, 1];
  }
  // 주인공은 뒷줄 왼쪽, {친구}는 그 옆 책상, 나머지 학생은 앞줄 책상과 교실 빈 자리에 나눠 앉는다
  [P.x, P.y] = desks[3] ?? school.door;
  P.facing = [0, -1];
  if (f) seat(f, desks[4] ?? school.door);
  const used = new Set([...desks, kSpot].map(posKey));
  const extraSeats = school.floors.filter((p) => p[1] <= seatRowLimit() && !used.has(posKey(p)));
  const restSeats = desks.filter((_, idx) => idx !== 3 && idx !== 4).concat(extraSeats);
  G.students.filter((s) => s !== f).forEach((s, i) => seat(s, restSeats[i] ?? desks[5] ?? school.door));

  say('나레이션', '열 달 전. 미다스 412년 새해 첫날. 마지막 해 반에 새 담임이 온다.');
  say('나레이션', '한쪽 다리가 없다. 목발 대신 쇠막대 하나를 짚는다. 전직 기사라고 했다. 재질은 쇠. 아이들은 그를 철의 기사라 부른다.');
  say('철의 기사', '“열 달 뒤면 너희 머리카락이 너희 값을 정한다. 그 전까지는 내가 정한다.”');
  say('조작', '교실 앞의 철의 기사를 누르면 곁으로 걸어가 수업을 이어 간다. 아무도 고르지 않았을 때는 아래 [말 걸기]를 눌러도 된다. 배운 것은 메뉴의 [수첩]에 적힌다.');
}

/** 철의 기사가 시연하는 동안 빛난다 (until: Infinity로 붙이고, 끝나면 뗀다) */
function knightGlow(on: boolean) {
  const k = knightOf();
  if (!k) return;
  for (let i = glowers.length - 1; i >= 0; i--) if (glowers[i].n === k) glowers.splice(i, 1);
  if (on) glowers.push({ n: k, c: iron(), until: Infinity });
}

/** 짧게 반짝 (숙련자의 변환) */
function knightFlash() {
  const k = knightOf();
  if (k) glowers.push({ n: k, c: iron(), until: G.mins + 1, flash: performance.now() + 500 });
}

// ───────── 말 걸기 (player/actions.ts talk) ─────────

/** 3장 중 말 걸기. 처리했으면 true */
export function ch3Talk(n: Npc): boolean {
  if (P.story !== 'ch3') return false;
  if (n === knightOf()) {
    [lesson1, lesson2, lesson3, lesson4, quiz, afterSchool][period]?.();
    return true;
  }
  if (n === friendOf()) {
    const lines = [
      '“저 다리, 뒤틀린 자한테 뜯겼대. 아니, 기사단에서 쫓겨나다 잘렸대. 다들 말이 달라.”',
      '“너는 무슨 빛일 것 같아? 난 아무거나 좋아. 쓸모없음만 아니면.”',
      '“심판 끝나면 같이 무역주 가자. 스무 살 되면 주 경계 넘을 수 있잖아.”',
      '“구슬을 두 번 맞으면 뒤틀린다니… 그럼 처음부터 하나만 주는 거네.”',
    ];
    say(n, lines[Math.min(period, lines.length - 1)]);
    return true;
  }
  if (G.students.includes(n)) {
    say(n, ['“조용히 해. 쇠막대 날아온다.”', '“금이면 좋겠다. 우리 집 빚 다 갚게.”', '“난 강철. 무조건 강철. 기사 후보.”'][n.id % 3]);
    return true;
  }
  return false;
}

/** 수업 중에는 교실 밖으로 못 나간다 (player/actions.ts move가 묻는다) */
export function ch3Blocks(x: number, y: number): boolean {
  if (P.story !== 'ch3') return false;
  if (bidA[I(x, y)] === school.id && !(x === school.door[0] && y === school.door[1])) return false;
  log('수업 중이다. 철의 기사가 쇠막대로 문틀을 두드린다.');
  return true;
}

// ───────── 네 시간 ─────────

function lesson1() {
  period = 1;
  say('나레이션', '첫째 시간. 철의 기사가 한 손을 든다. 일부러 천천히 한다.', undefined, 'iron-hand-flesh');
  choose('손끝에서 녹슨 쇳빛이 번지기 시작한다. 살이 마디마디 쇠로 바뀌어 간다.', [
    {
      label: '지켜본다',
      fn: () => {
        knightGlow(true);
        say('철의 기사', '“너희가 하면 이렇게 오래 걸린다. 그동안 빛이 난다. 싸움에서 이건, 지금부터 뭘 하겠다고 상대에게 알려 주는 거다.”');
        choose('다 바뀌자 빛이 꺼진다.', [{ label: '다음', fn: lesson1b }], '나레이션', 'iron-hand-iron');
      },
    },
  ], '나레이션');
}

function lesson1b() {
  knightGlow(false);
  note(N.glow);
  note(N.combat);
  knightFlash();
  say('나레이션', '그가 다른 손을 바꾼다. 이번엔 한순간 반짝이고 끝난다. 아이들은 언제 바뀌었는지도 보지 못했다.');
  say('철의 기사', '“익숙해지면 이렇게 된다. 보였을 땐 이미 끝났다.”');
  // 2장의 여행자를 봤다면: 뒤틀린 것의 손이 되었다가 사람 손으로 돌아오던 그 손이 떠오른다 (설명하지 않는다, 17번)
  if (P.sawPilgrim) say('나레이션', '보였을 땐 이미 끝났다. 세 해 전 그 골목의 손도 그랬다. 그런데 그건 뒤틀린 것의 손이었다. 그리고 사람 손으로 돌아왔다. 손을 들어 물어보려다 그만둔다.');
  say('나레이션', '그가 바지 자락을 걷는다. 무릎 아래가 없다.');
  say('철의 기사', '“잘린 건 끝이다. 신경이 붙어 있지 않은 살은 아무것도 되지 않는다. 죽은 몸도 마찬가지다.”');
  note(N.nerve);
  say('철의 기사', '“그리고 남이 대신 바꿔 줄 수 없다. 자기 몸은 자기만 바꾼다.”');
  note(N.self);
  say('나레이션', '종이 울린다. 쉬는 시간이다. (철의 기사에게 말을 걸면 둘째 시간)');
  startCardTutorial();
}

/**
 * 새 2장(코드 3장) 인물 고르기·인물 카드 튜토리얼 (첫째 시간 끝 쉬는 시간에 뜬다).
 * 철의 기사에게 말을 걸면 끝나지 않았어도 둘째 시간으로 넘어가며 정리된다.
 */
function startCardTutorial() {
  if (P.story !== 'ch3' || cardTut) return;
  say('나레이션', '쉬는 시간이다. 교실 안 반 친구를 한 번 눌러 고른 뒤 왼쪽 위 정보 상자의 [정보]를 누르면 인물 카드를 볼 수 있다.');
  choose('반 친구의 인물 카드를 한 번 열어 볼까.', [
    { label: '열어 본다', fn: () => { if (period < 2) cardTut = 'active'; } },
    { label: '건너뛴다', fn: () => { cardTut = 'done'; } },
  ], '나레이션');
}

/** 2장 인물 카드 튜토리얼이 진행 중이면 [목표] 한 줄 반환 (ui/objective.ts) */
export const ch3CardTutActive = () => P.story === 'ch3' && cardTut === 'active';

/** 인물 카드를 열었을 때(ui/recordPanel.ts openRecord). 교실 반 친구(클라라 포함) 카드면 튜토리얼을 끝낸다 */
export function onClassCardOpened(who: Npc | Foe): boolean {
  if (P.story !== 'ch3' || cardTut !== 'active') return false;
  if (isFoeUnit(who) || !G.students.includes(who)) return false;
  cardTut = 'done';
  say('나레이션', '카드에는 그 사람의 재질과 사이, 겪은 일이 적힌다. 교실 앞 철의 기사에게 말을 걸면 둘째 시간이 시작된다.');
  return true;
}

/** 둘째 시간의 견본 병: [이름, 감정 글, 수첩 줄] */
const JARS: [string, string, string?][] = [
  ['금', '“몸이 곧 재산이다. 연방이 금광인으로 등록한다. 머리카락 한 올도 값이 붙는다.”'],
  ['강철', '“기사 후보다. 중앙주 기관에서 2단계를 공짜로 가르친다.”'],
  ['화강암', '“아무도 관심 없다. 알아서 산다. 강꾼 돌손이 되거나 흙을 나른다.”'],
  ['모래', '“마찬가지다. 아무도 다시 묻지 않는다.”'],
  ['물', '“쓰임새에 따라 갈린다. 거울호에선 왕이고, 여기선 우물 하나만 못하다.”'],
  ['불', '병이 비어 있다. “불은 머리에서 떨어지는 순간 흩어진다. 그래서 담아 둘 수 없다.”', 'phenom'],
  ['알 수 없음', '본 적 없는 빛깔의 머리카락이 들어 있다. “심판관도 모르는 재질은 쓸모없음으로 찍힌다. 그게 진짜 쓸모없는지는 아무도 모른다.”', 'judge'],
];
let seenJars = new Set<string>();

function lesson2() {
  if (cardTut === 'active') cardTut = 'done';
  period = 2;
  seenJars = new Set();
  say('나레이션', '둘째 시간. 책상 위에 병 일곱 개가 놓인다. 역대 심판에서 잘라 낸 머리카락 견본이다.');
  jarMenu();
}

function jarMenu() {
  const opts = JARS.map(([name, text, key]) => ({
    label: `${seenJars.has(name) ? '✓ ' : ''}“${name}” 병`,
    fn: () => {
      seenJars.add(name);
      say('철의 기사', text);
      if (key) note(N[key as keyof typeof N]);
      jarMenu();
    },
  }));
  const done = seenJars.has('불') && seenJars.has('알 수 없음');
  opts.push({ label: done ? '다 봤다' : '(“불”과 “알 수 없음” 병은 꼭 봐야 한다)', fn: done ? lesson2end : jarMenu });
  choose('어느 병을 들여다볼까?', opts, '감정');
}

function lesson2end() {
  say('나레이션', '종이 울린다. (철의 기사에게 말을 걸면 셋째 시간)');
}

function lesson3() {
  period = 3;
  say('나레이션', '셋째 시간. 철의 기사가 한 손으로 세 단계를 차례로 보여 준다. 수첩에 세 단계를 사다리로 그린다.', undefined, 'iron-hand-flesh');
  knightFlash();
  say('나레이션', '1단계. 손이 쇠로 바뀐다. 그가 주먹을 쥐어 보이려 하지만 쇠가 된 손은 검지를 세운 그대로다.', undefined, 'iron-hand-iron');
  say('철의 기사', '“1단계로 바꾼 곳은 영영 못 쓴다. 바꾼 순간의 모양 그대로 굳는다. 너희가 4년 동안 배우는 게 이거다. 한 번도 바꿔 보지 않고, 신경을 더듬는 법만.”', undefined, 'iron-hand-iron');
  note(N.s1);
  // 그림(iron-hand-blade)에 맞춰 갈고리 → 손끝 칼날로 바꾼다. 문장은 제미나이 목록(docs/text-todo.md)
  say('나레이션', '셋째 단계. 굳은 쇠 손의 검지 끝이 날 선 칼날로 길게 벼려졌다가 다시 손가락 모양으로 돌아온다.', undefined, 'iron-hand-blade');
  note(N.s3);
  knightFlash();
  say('나레이션', '2단계. 쇠 손이 살로 돌아온다.', undefined, 'iron-hand-revert');
  // 살로 되돌릴 때 가장 아프다(세계관 3장 발생 메커니즘). 문장은 제미나이 목록(docs/text-todo.md)
  say('나레이션', '쇠 껍질이 갈라져 떨어지고 그 밑에서 살과 뼈가 다시 차오른다. 철의 기사가 이를 악무는 사이, 턱에 굵은 힘줄이 선다.', undefined, 'iron-hand-revert');
  say('나레이션', '그가 손가락을 구부려 보인다.', undefined, 'iron-hand-flesh');
  say('철의 기사', '“2단계는 살로 되돌리는 거다. 연방 기관에서만 가르친다. 밖에서 배우면 가르친 놈도 배운 놈도 끝이다. 쓸 만한 재질이면 공짜로 뽑혀 가고, 아니면 학비를 내야 한다. 너희 집 형편으로는 못 낸다.”');
  note(N.s2);
  say('철의 기사', '“2단계부터는 세포를 바꿀 수 있다. 몸을 깎지 않고 계속 만들어 낸다. 대신 한 번 실수하면 뒤틀린다. 한 번도 실수하지 않는 놈은 거의 없다.”');
  note(N.cell);
  say('나레이션', '1단계만으로는 돌아갈 길이 없다. 종이 울린다. (철의 기사에게 말을 걸면 넷째 시간)');
}

function lesson4() {
  period = 4;
  say('나레이션', '넷째 시간. 철의 기사가 책상 위에 미다스 구슬 하나를 올려놓는다. 등잔 불빛에 형형색색으로 일렁인다.');
  say('철의 기사', '“너희 몸엔 이미 이게 하나 들어 있다. 두 번째가 들어오면 몸이 거부한다. 그게 뒤틀림이다. 겉은 재질 갑옷이 되고, 속은 그대로 살이라 먹어야 산다. 사람 말은 못 알아듣는다.”');
  note(N.twist);
  say('철의 기사', '“뒤틀린 것은 배워서 바꾸지 않는다. 몸이 바꾼다. 모으는 틈이 없다. 기사처럼 한 번 번쩍이면 끝이다. 그래서 무섭다.”');
  say('나레이션', '그는 구슬을 다시 품에 넣는다. 아무도 그 구슬이 어디서 났는지 묻지 않는다.');
  say('철의 기사', '“시험지 받아라.” (철의 기사에게 말을 걸면 쪽지시험)');
}

// ───────── 쪽지시험 ─────────

type Q = { q: string; opts: string[]; right: number; fix: string };
const QUIZ: Q[] = [
  { q: '첫째 문제. 잘린 팔을 금으로 바꿀 수 있는가?', opts: ['바꿀 수 있다', '바꿀 수 없다', '심판관이라면 바꿀 수 있다'], right: 1, fix: '“잘린 건 끝이다. 신경이 붙어 있지 않다. 남이 대신 바꿔 주지도 못한다.”' },
  { q: '둘째 문제. 1단계로 바꾼 손을 다시 쓰려면?', opts: ['3단계로 조종한다', '2단계로 살로 되돌린다', '한 번 더 바꾼다'], right: 1, fix: '“조종은 모양을 움직이는 거다. 손으로 쓰려면 살로 돌려야 한다. 2단계다.”' },
  { q: '셋째 문제. 미다스 구슬을 두 번 맞으면?', opts: ['두 배로 강해진다', '뒤틀린다', '아무 일도 없다'], right: 1, fix: '“몸이 거부한다. 뒤틀린다. 강해지는 게 아니라 사람이 아니게 되는 거다.”' },
];
let score = 0;

function quiz() {
  period = 5;
  score = 0;
  ask(0);
}

function ask(i: number) {
  if (i >= QUIZ.length) return quizEnd();
  const q = QUIZ[i];
  choose(q.q, q.opts.map((o, k) => ({
    label: o,
    fn: () => {
      if (k === q.right) score++;
      else say('철의 기사', q.fix);
      ask(i + 1);
    },
  })), '쪽지시험');
}

function quizEnd() {
  const f = friendOf();
  const fname = f?.name ?? '친구';
  // {친구}는 늘 두 문제 이상 맞힌다. 다 맞혀야 1등
  const first = score === 3;
  say('철의 기사', `“${score}개.” 그가 시험지를 돌려준다. ${first ? `“이 반 1등이다. ${J(fname, '이', '가')} 2등.”` : `“${J(fname, '이', '가')} 1등, 네가 2등이다.”`}`);
  if (f) addBond(f, 10);
  say('나레이션', `${J(fname, '이', '가')} ${first ? '어깨를 툭 친다. 분하다는 얼굴로 웃는다' : '시험지를 흔들며 웃는다'}. 반에서 둘이 늘 1·2등이다.`);
  say('나레이션', '방과 후. (철의 기사에게 말을 걸면 수업이 끝난다. 아니면 교실을 둘러봐도 된다)');
}

// ───────── 방과 후: 태그 ─────────

function afterSchool() {
  period = 6;
  const f = friendOf();
  say('나레이션', '해가 기운다. 다들 돌아간 교실에 둘만 남았다. 책상 위에 수첩 두 권.');
  if (f) say(f, '“심판까지 열 달. 뭐부터 파 볼까?”');
  choose('무엇에 집중할까? (고른 것이 나중에 실제로 느껴진다)', [
    {
      label: '몸 바꾸기 이론 공부 (#이론숙지: 바꾸다 실수하는 일이 줄어든다)',
      fn: () => endChapter('이론숙지', '신경이 끊어지는 자리, 살이 끼어 남는 자리. 둘은 밤마다 그 그림을 그렸다 지웠다 한다.'),
    },
    {
      label: '실전 전투 사례 분석 (#전투감각: 싸움에서 먼저 움직이고 더 잘 맞힌다)',
      fn: () => endChapter('전투감각', '빛이 번지고 나서 칼이 닿기까지 몇 걸음인지. 둘은 헌터들의 무용담을 받아 적으며 걸음을 센다.'),
    },
  ], '나레이션');
}

function endChapter(tag: string, line: string) {
  P.tags ??= [];
  if (!P.tags.includes(tag)) P.tags.push(tag);
  say('나레이션', `${line} (#${tag})`);
  say('나레이션', '그렇게 열 달이 지나간다. 봄에 씨를 뿌리고, 여름에 김을 매고, 가을이 깊어진다. 책상 위 수첩만 두꺼워진다.');
  // 옮겨 둔 사람들을 제자리로
  knightGlow(false);
  for (const s of saved) {
    s.n.x = s.x;
    s.n.y = s.y;
    s.n.key = null;
    s.n.path = [];
  }
  saved = [];
  // 심판 날 아침, 집 침대
  const bed = P.home.beds?.[1] ?? savedP;
  [P.x, P.y] = bed;
  cardTut = undefined;
  P.story = 'ch4';
  judgmentMorning();
}
