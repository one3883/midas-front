// 프롤로그 1·2장: 회상 (prologue.md 1장 "전쟁터의 노란 섬광", 2장 "뒷골목과 순례자").
//
// 둘 다 짧은 대본 전투다. 그동안 세계 시계는 멈춘다(flashback: clock.ts, world.ts).
// 주인공의 몸·돈·이름·나이·자리를 잠깐 빌려 쓰고, 장이 끝나면 그대로 되돌린다(borrow / giveBack).
//
//   1장 (P.story 'ch1'): 연방이 서기 전 전쟁터. 플레이어는 노란빛으로 번쩍이는 장군이다.
//        공격 목록이 "완성형 능력자 세트"로 바뀐다(combat/attacks.ts). 숙련자라 쓰는 순간 잠깐 반짝이고 끝난다(58번)
//        적을 다 쓰러뜨리면(마지막은 적장) 화면이 꺼지고 회초리 소리 → 2장
//   2장 (P.story 'ch2'): 열여섯 살 밤 골목. 아직 아무것도 못 바꾼다(18번). 주먹질·돌 던지기뿐
//        죽지 않는 판. 쓰러지든 버티든 달아나든, 지나가던 여행자가 잠깐 번쩍이며 손을 뒤틀린 것의 손으로 바꿔
//        사내들을 날려 버리고, 다시 사람 손으로 돌린다(46·57번). 뒤틀린 것은 사람으로 못 돌아온다는데
//        → P.sawPilgrim = true (3장 첫째 시간에 이 장면이 떠오른다)
//
// 두 번째 플레이부터는 첫 화면에서 1·2장을 건너뛸 수 있다(flashbackSeen).

import { J } from '../core/korean';
import { G, glowers } from '../core/state';
import type { Foe, Npc, PlayerBody, Pos } from '../core/types';
import { type CombatResult, startCombat } from '../combat/combat';
import { startDuel } from '../combat/duel';
import { unitAt } from '../combat/grid';
import { burst } from '../combat/effects';
import { EXIT_W, epass, houses, pass } from '../map/map';
import { D8 } from '../map/path';
import { P } from '../player/player';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { friendOf } from './ch4';

/** 회상 장면인지 (이때는 세계 시계가 멈춘다) */
export const flashback = () => P.story === 'ch1' || P.story === 'ch2' || P.story === 'ch3';

// ───────── 두 번째 플레이 ─────────

const SEEN_KEY = 'midas.flashbackSeen';
/** 1·2장을 한 번 끝까지 본 적이 있는지 (이 브라우저에서) */
export function flashbackSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}
function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* 저장이 막힌 브라우저: 다음에도 처음부터 본다 */
  }
}

// ───────── 몸 빌리기 ─────────

interface Borrowed {
  x: number;
  y: number;
  name: string;
  age: number;
  body: PlayerBody;
  stress: number;
  affl: string | null;
  money: number;
  friend?: { n: Npc; x: number; y: number };
}
let kept: Borrowed | null = null;
/** 이 장에서 세운 적 (끝나면 지도에서 치운다) */
let actors: Foe[] = [];

function borrow() {
  const f = friendOf();
  kept = {
    x: P.x, y: P.y, name: P.name, age: P.age, body: structuredClone(P.body),
    stress: P.stress, affl: P.affl, money: G.money,
    friend: f ? { n: f, x: f.x, y: f.y } : undefined,
  };
}

function giveBack() {
  clearActors();
  if (!kept) return;
  const k = kept;
  P.x = k.x;
  P.y = k.y;
  P.name = k.name;
  P.age = k.age;
  P.body = k.body;
  P.stress = k.stress;
  P.affl = k.affl;
  G.money = k.money;
  if (k.friend) {
    k.friend.n.x = k.friend.x;
    k.friend.n.y = k.friend.y;
    k.friend.n.path = [];
  }
  kept = null;
}

function clearActors() {
  G.foes = G.foes.filter((f) => !actors.includes(f));
  actors = [];
}

/** (x, y) 둘레에서 가장 가까운 빈 칸 */
function spot(x: number, y: number): Pos | null {
  if (pass(x, y) && !unitAt(x, y)) return [x, y];
  for (let d = 1; d <= 3; d++) {
    for (const [dx, dy] of D8) {
      const sx = x + dx * d;
      const sy = y + dy * d;
      if (pass(sx, sy) && !unitAt(sx, sy)) return [sx, sy];
    }
  }
  return null;
}

/** 장면 인물 하나를 세운다 (도적 모양을 빌린다) */
function put(x: number, y: number, o: Partial<Foe> & { name: string; hp: number }): Foe | null {
  const s = spot(x, y);
  if (!s) return null;
  const f: Foe = {
    kind: 'bandit', x: s[0], y: s[1], max: o.hp, armor: 0, dmg: 3, hit: 0.6, sleep: 0, aggr: true, sight: 12, facing: [0, 1], desc: '',
    ...o,
  };
  G.foes.push(f);
  actors.push(f);
  return f;
}

// ───────── 1장: 전쟁터의 노란 섬광 ─────────

/** origin에서 가장 가까운, offsets 칸이 모두 바깥 통행 칸인 자리 (장면 배치가 지도에 따라 막히지 않게) */
function openSpot(origin: Pos, offsets: Pos[]): Pos {
  for (let r = 0; r < 40; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = origin[0] + dx, y = origin[1] + dy;
      if (offsets.every(([ox, oy]) => epass(x + ox, y + oy))) return [x, y];
    }
  }
  return origin;
}
/** 1장 싸움에서 장군·창병·적장이 서는 칸 (장군 기준) */
const FIELD_CAST: Pos[] = [[0, 0], [-2, -1], [-2, 1], [-3, 0], [-1, -2], [-1, 2], [-6, 0], [-1, 0], [-4, 0], [-5, 0], [1, 0]];
/** 1장의 들판: 서쪽 교역로 안쪽 사막 (분지 밖이라 넓게 비어 있다) */
const FIELD: Pos = openSpot([EXIT_W[0] + 14, EXIT_W[1]], FIELD_CAST);
/** 2장 여행자(순례자)의 빛: 심판관도 모를 낯선 빛깔 */
const PILGRIM_C = [190, 120, 255];
let onDone1: () => void = () => {};

export function chapter1(done: () => void) {
  onDone1 = done;
  borrow();
  P.story = 'ch1';
  P.name = '노란 장군';
  [P.x, P.y] = FIELD;
  P.facing = [-1, 0];
  say('나레이션', '미다스 50년 무렵. 연방이 서기 전이다. 칼과 창을 든 군대가 들판을 메운다.');
  say('나레이션', '맞은편 수십 명 가운데 하나가 앞으로 걸어 나온다. 노란빛으로 번쩍이는 장군. 네가 그 장군이다.');
  say('조작', '칸을 눌러 걷고, 아래 공격 버튼으로 공격을 고른 뒤 적을 누른다. 이 장의 장군은 붙은 적 모두, 2칸 안 적 모두를 한 번에 친다.');
  choose('창끝들이 너를 향해 기운다.', [{ label: '앞으로 나아간다', fn: fight1 }], '나레이션');
}

function fight1() {
  clearActors();
  const [cx, cy] = FIELD;
  const spear = (dx: number, dy: number) =>
    put(cx + dx, cy + dy, {
      name: '창병', hp: 6, desc: '맞은편 군대의 창병. 미다스가 무엇인지도 모르는 얼굴이다.',
      attacks: [{ n: '창 찌르기', range: 2, dmg: [2, 3], acc: 65 }],
    });
  [[-2, -1], [-2, 1], [-3, 0], [-1, -2], [-1, 2]].forEach(([dx, dy]) => spear(dx, dy));
  put(cx - 6, cy, {
    name: '적장', hp: 14, armor: 1, desc: '맞은편 군대의 장수. 투구에 깃털이 꽂혀 있다.',
    attacks: [{ n: '장검 베기', range: 1, dmg: [3, 5], acc: 75, bleed: 1 }],
  });
  log('장군은 한순간에 몸을 바꿔 버린다. 빛은 쓰는 순간 잠깐 반짝이고 꺼진다. 병사들은 미리 피할 틈이 없다.');
  startCombat([...actors], '대본', { noDeath: true, noFlee: true, noTwist: true, onEnd: after1 });
}

function after1(res: CombatResult) {
  if (res === 'down') {
    // 장군이 쓰러지는 이야기는 아니다: 다시 일어선다
    P.body = structuredClone(kept!.body);
    choose('무릎이 땅에 닿는다. 장군은 피를 뱉고 다시 일어선다.', [{ label: '다시', fn: fight1 }], '나레이션');
    return;
  }
  clearActors();
  say('나레이션', '팔이 금빛 칼날로 늘어난다. 칼날이 적장의 가슴으로 내리꽂힌다. 등에서 솟았던 가시가 살로 돌아간다.');
  say('나레이션', '그 순간, 모든 것이 꺼진다.');
  say('나레이션', '이 전쟁이 끝나고 2년 뒤, 대하연방이 섰다. 연방은 모든 아이에게 미다스를 주입하기로 했다. 다시는 빛나지 않는 군대가 없도록.');
  choose('어둠 속에서 회초리 소리가 들린다.', [{ label: '눈을 뜬다', fn: () => { giveBack(); chapter2(onDone1); } }], '나레이션');
}

// ───────── 2장: 뒷골목과 순례자 ─────────

/** 2장의 골목: 골목 동쪽 집 곁. 주인공·친구·불량배 둘이 설 칸이 모두 비어 있는 가장 가까운 자리 */
const ALLEY: Pos = openSpot([houses[7].door[0] - 3, houses[7].door[1] + 2], [[0, 0], [1, -3], [0, -2], [1, -2], [0, -1], [1, -1]]);
let onDone2: () => void = () => {};
let thugs: Foe[] = [];

export function chapter2(done: () => void) {
  onDone2 = done;
  borrow();
  P.story = 'ch2';
  P.age = 16;
  [P.x, P.y] = ALLEY;
  P.facing = [0, -1];
  const f = friendOf();
  const fname = f?.name ?? '친구';
  if (f) {
    f.x = ALLEY[0] + 1;
    f.y = ALLEY[1] - 3;
    f.path = [];
  }
  say('나레이션', '열여섯 살. 작년에 미다스를 맞았다. 학교에 다니고, 남는 시간엔 흙을 날라 품삯을 받는다.');
  say('나레이션', '아버지는 빚이 늘 때마다 그 품삯을 가져간다. 이제는 학교를 빠지고 일을 더 하라고 한다. 싫다고 한 날, 회초리를 맞았다.');
  say('나레이션', `집을 뛰쳐나온 밤. 골목 안쪽에서 ${J(fname, '이', '가')} 낯선 사내 둘에게 끌려가고 있다.`);
  if (f) say(f, '“놔! 놓으라고!”');
  say('나레이션', '아직은 아무것도 바꿀 수 없다. 쓸 수 있는 건 주먹질과 돌 던지기, 숨 고르기와 도망치기뿐. 쓰러져도 죽지는 않는다.');
  choose('사내 하나가 고개를 돌린다. “꼬맹이는 꺼져.” 맞서기 전에 대치 화면 보는 법부터 짚어 둘까.', [
    {
      label: '안내 보기',
      fn: () => {
        say('나레이션', '아래 칸에서 [주먹질]이나 [돌 던지기] 같은 기술을 고른 뒤, 발밑에 붉은 고리가 뜬 상대를 누르면 친다. 머리 위 숫자가 맞을 확률이다.');
        say('나레이션', '사내 둘은 앞뒤로 서 있다. 기술마다 닿는 칸이 달라서, 뒤에 선 사내에게는 닿지 않는 것도 있다.');
        say('나레이션', '[후퇴]를 누르면 달아나 볼 수 있다. 다섯 라운드를 버티면 싸움이 끝나고, 쓰러져도 죽지 않는다.');
        choose('사내 둘이 골목을 막고 성큼 다가선다.', [{ label: '달려든다', fn: fight2 }], '나레이션');
      },
    },
    { label: '바로 싸우기', fn: fight2 },
  ], '나레이션');
}

function fight2() {
  clearActors();
  const thug = (x: number, y: number) =>
    put(x, y, {
      name: '낯선 사내', hp: 14, desc: '자루와 밧줄을 든 사내. 아이를 끌고 가는 데 익숙한 손이다.',
      attacks: [
        { n: '주먹', range: 1, dmg: [1, 2], acc: 65 },
        { n: '몽둥이', range: 1, dmg: [2, 3], acc: 55, stun: 0.15 },
      ],
    });
  thugs = [thug(ALLEY[0], ALLEY[1] - 2), thug(ALLEY[0] + 1, ALLEY[1] - 2)].filter((t): t is Foe => !!t);
  const thugOpt = () => ({ fighter: 'alleyThug', name: '낯선 사내', sub: '뒷골목 사내 · 사람' });
  startDuel(thugs[0], null, thugs.slice(1), undefined, {
    fighter: 'alleyYouth',
    surviveRounds: 5,
    surviveText: '사내들이 거친 숨을 몰아쉰다. 끝까지 버텨 냈다.',
    noParley: true,
    noDeath: true,
    noTwist: true,
    noWriteBack: true,
    foeCast: 'scout-m-01',
    packCasts: thugs.slice(1).map(() => 'scout-m-02'),
    personFoe: thugOpt(),
    personPack: thugs.slice(1).map(() => thugOpt()),
    onEnd: (res, acted, felled) => {
      if (acted) log('첫 대치 전투에서 직접 행동을 골라 한 차례를 치렀다.');
      after2(res, felled);
    },
  });
}

function after2(res: CombatResult, felled = false) {
  const f = friendOf();
  const fname = f?.name ?? '친구';
  if (res === 'down') {
    choose('사내가 네 멱살을 잡아 일으킨다. 입안에 피가 고인다.', [
      { label: '침을 뱉는다', fn: () => knife('사내의 뺨에 피 섞인 침이 흘러내린다. 사내가 칼을 뽑아 치켜든다.') },
      { label: '고개를 떨군다', fn: () => knife('사내가 코웃음을 친다. “얌전하네.” 다른 사내가 칼을 뽑는다. 목격자는 남기지 않는 쪽이다.') },
    ], '나레이션');
    return;
  }
  if (res === 'flee') {
    knife(`골목 어귀까지 달렸다. 등 뒤에서 ${J(fname, '이', '가')} 네 이름을 부른다. 발이 멈춘다. 돌아보니 사내가 칼을 뽑아 들고 걸어온다.`);
    return;
  }
  if (felled) {
    knife('쓰러졌던 사내 하나가 벽을 짚고 일어선다. 더는 웃지 않는다. 허리춤에서 칼을 뽑는다.');
    return;
  }
  knife('사내들이 숨을 몰아쉰다. 꼬맹이 하나를 못 눕힌 것에 화가 난 얼굴이다. 하나가 칼을 뽑는다.');
}

function knife(line: string) {
  say('나레이션', line);
  // 여행자: 사내 곁에 선다
  const t = thugs.find((x) => G.foes.includes(x)) ?? thugs[0];
  const tr = put(t ? t.x : P.x, t ? t.y + 1 : P.y - 1, { name: '여행자', hp: 99, aggr: false, desc: '먼지 묻은 외투. 얼굴은 두건에 가려 있다.' });
  say('나레이션', '칼이 내려오기 전에, 지나가던 여행자가 사내의 손목을 잡는다.');
  // 순례자의 몸 바꾸기: 기사처럼 잠깐 번쩍이고 끝난다 (46·57번). 본 적 없는 빛깔
  if (tr) {
    glowers.push({ n: tr, c: PILGRIM_C, until: G.mins + 2, flash: performance.now() + 700 });
    burst(tr, PILGRIM_C);
  }
  say('나레이션', '빛이 한 번 번쩍인다. 본 적 없는 빛깔이다. 여행자의 손이 사람의 것이 아닌 무언가로 바뀌어 있다. 마디가 늘어나고 겉이 갑옷처럼 갈라졌다. 사내 둘이 골목 끝까지 날아가 처박힌다.');
  choose('또 한 번 번쩍이더니, 손은 다시 사람 손으로 돌아온다. 여행자는 아무 말 없이 골목을 빠져나간다.', [
    {
      label: '……사람 손으로 돌아왔다',
      fn: () => {
        clearActors();
        const fname = friendOf()?.name ?? '친구';
        say('나레이션', `${J(fname, '은', '는')} 아무것도 묻지 않았다. 나도 묻지 않았다. 둘 다 본 것을 말로 꺼내면, 그게 사실이 될 것 같았다.`);
        say('나레이션', '그건 쇠도 돌도 아니었다. 황무지에서 내려오는 뒤틀린 것들의 손 같았다. 뒤틀린 것은 사람으로 돌아오지 못한다. 어른들은 다 그렇게 말한다.');
        P.sawPilgrim = true;
        markSeen();
        giveBack();
        onDone2();
      },
    },
  ], '나레이션');
}
