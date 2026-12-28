// 프롤로그 4장: 심판 날과 도주 (prologue.md 4장).
//
// 흐름 (P.story)
//   'ch4'      : 심판 날. {친구}가 먼저 하늘빛을 내고 "점토"로 적힌다(진짜는 제트점토, 11번).
//                주인공 차례엔 [머리카락을 바꾼다]를 직접 누른다. 판정은 금으로 고정 (village/judgment.ts)
//   19:00 밤 장면: 빚쟁이와 사내 둘, 문간을 막은 이웃, 도끼를 든 아버지. 선택 둘 → 팔을 베인다 → {친구}가 창문을 깬다
//   'ch4chase' : 밤 골목 추격. 목표는 철의 기사(담임)의 집.
//                {친구}는 곁을 따라오고, 아버지는 뒤쫓는다. 골목엔 말없는 풍경 셋.
//                경비병 눈에 띄거나 도와 달라고 하면 아버지가 외친다. "잡아 주면 금 손가락 하나를 주겠소!" → 싸움
//   철의 기사 집 문 앞에 닿으면 → 따뜻한 물, 잠 → 쇠사슬 → 5장 (prologue/ch5.ts)
//
// 자유 시작(P.story === 'free')이면 이 파일은 아무것도 하지 않고, 예전 무작위 심판·금광인 밤(goldEvening)이 돈다.

import { J } from '../core/korean';
import { chance, hash01 } from '../core/random';
import { G } from '../core/state';
import { hourOf, dayOf } from '../core/time';
import type { JudgeResult, Npc } from '../core/types';
import { CB, type CombatResult } from '../combat/combat';
import { startDuel } from '../combat/duel';
import { unitAt } from '../combat/grid';
import { doorsOut, epass, firstOpenFloor, houses } from '../map/map';
import { cheb } from '../map/path';
import { P, PROLOGUE_NAME } from '../player/player';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { canSee } from '../units/awareness';
import { FEMALE_NAMES, KNIGHT_MAT, family, removeNpc, settleGender, syncFighterBody, usedNames, who } from '../units/people';
import { addBond } from '../units/relations';
import { IRON_KNIGHT } from '../units/dialogue';
import { plan } from '../units/schedule';
import { globalRumorSelection, notePlayerHeard, rumor, rumors } from '../village/rumor';
import { stepWorld } from '../world';
import { CLASSMATE_NAME, FRIEND_NAME } from './appearance';
import { chapter5 } from './ch5';

/** 프롤로그로 시작한 인생인가 (프롤로그를 마친 본편 'main'도 포함. 자유 시작·옛 저장이면 아니다) */
export const storyMode = () => P.story !== undefined && P.story !== 'free';
/** 프롤로그 중인가 (본편이 열리기 전) */
export const inPrologue = () => storyMode() && P.story !== 'main';

/** {친구}: 같은 반 첫째 아이. 심판을 가장 먼저 받는다 */
export const friendOf = (): Npc | undefined => G.students[0];

/** 프롤로그의 {친구} 이름. 오른팔에 묶이는 아이 (prologue.md 6~10장) */
export { FRIEND_NAME };

/** 철의 기사: 한쪽 다리가 없는 전직 기사, 마지막 해 담임 (집 h4) */
export const knightOf = (): Npc | undefined => G.npcs.find((n) => n.job === '교사');
const knightHome = () => houses[3];

/** 아버지: 남자 식구 가운데 가장 나이 든 어른 (setupPrologue가 부모를 옛 세대로 정해 둔다) */
export function fatherOf(): Npc | undefined {
  return family(P.home)
    .sort((a, b) => Number(b.gender === 'M') - Number(a.gender === 'M') || b.age - a.age || a.id - b.id)[0];
}

/** 연방이 서기 전(미다스 52년 전)에 이미 예순 살이던 옛 세대. 지금은 미다스 412년이다 */
const ELDER_AGE = 424;
/** 미카의 부모는 둘 다 옛 세대라 늙은 몸이다 (CLAUDE.md 핵심 규칙 63·67). 초상화·전투 그림은 나이를 보고 노인 것을 쓴다 */
function setupParents() {
  const fa = fatherOf();
  const ma = family(P.home).find((n) => n !== fa);
  // 식구의 성별은 무작위라 둘 다 같은 성별일 수 있다. 한 사람은 아버지, 한 사람은 어머니로 정한다
  for (const [n, gender] of [[fa, 'M'], [ma, 'F']] as const) {
    if (!n) continue;
    settleGender(n, gender);
    n.age = ELDER_AGE;
    n.hair = [170, 166, 160]; // units/people.ts dress의 옛 세대 흰머리
  }
}

/** {친구}의 심판 결과: 하늘빛이 번지지만 심판관은 흔한 "점토"로 적는다 */
export const FRIEND_RES: JudgeResult = { mat: '점토', c: [120, 200, 255], kind: 'common' };
/** 주인공의 심판 결과: 프롤로그는 금으로 고정 */
export const GOLD_RES: JudgeResult = { mat: '금', c: [255, 210, 80], kind: 'gold' };

/** 고정 이름을 붙이고, 같은 이름의 다른 주민은 겹치지 않는 이름으로 바꾼다 (난수 대신 hash01이라 다른 난수 순서를 밀지 않는다) */
function fixName(f: Npc, name: string) {
  f.name = name;
  f.gender = 'F';
  const used = new Set([...G.npcs, ...G.students].map((n) => n.name));
  for (const n of [...G.npcs, ...G.students]) {
    if (n === f || n.name !== name) continue;
    const free = FEMALE_NAMES.filter((x) => !used.has(x));
    n.name = free[Math.floor(hash01(n.id, 7, 11) * free.length)] ?? n.name;
    used.add(n.name);
  }
}

/** 새 게임에서 프롤로그를 고르면 한 번: 담임을 철의 기사로, {친구}와의 인연을 깊게 */
export function setupPrologue() {
  P.name = PROLOGUE_NAME;
  P.gender = 'M';
  P.story = 'ch4';
  setupParents();
  const k = knightOf();
  if (k) {
    // 사람 소개는 옛 이름으로 이미 지어져 있다
    if (k.life) k.life.backstory = k.life.backstory.replaceAll(J(k.name, '은', '는'), J(IRON_KNIGHT, '은', '는')).replaceAll(k.name, IRON_KNIGHT);
    k.name = IRON_KNIGHT; // 마을 사람 이름 대신 늘 "철의 기사"
    k.gender = 'M';
    k.mat = KNIGHT_MAT;
    syncFighterBody(k);
    k.body['왼다리'].hp = 0; // 한쪽 다리가 없다
    k.met = true;
  }
  const f = friendOf();
  if (f) {
    fixName(f, FRIEND_NAME);
    f.bond = 60;
    f.met = true;
    f.attitude = '우호';
  }
  // 새 5장부터 따라다닐 반 친구. 학교에서부터 같은 이름·얼굴로 만나게 처음부터 정해 둔다
  const rest = G.students.filter((k) => k !== f && G.npcs.includes(k));
  const c = rest.find((k) => k.name === CLASSMATE_NAME) ?? rest.find((k) => k.gender === 'F') ?? rest[0];
  if (c) {
    fixName(c, CLASSMATE_NAME);
    usedNames.add(CLASSMATE_NAME); // 나중에 들어오는 사람이 같은 이름을 쓰지 않게
    for (const k of rest) k.plannedClassmate = k === c || undefined;
  }
}

// ───────── 심판 (judgment.ts가 부른다) ─────────

/** {친구}의 머리카락이 잘린 뒤의 한 줄 */
export function friendJudged(kid: Npc) {
  kid.mat = '점토';
  log(`심판관이 잘라낸 머리카락을 손끝으로 비벼 본다. “점토.” 흔한 흙 재질이다. ${kid.name}의 하늘빛이 이상하다고 말하는 사람은 없다.`);
}

/** 주인공 차례: 생애 첫 변환을 직접 누른다. 누르면 빛이 번지기 시작한다 */
export function playerTurn(glow: () => void) {
  choose('심판관이 네 이름을 부른다. 학교 앞이 조용해진다. 4년 동안 손끝으로만 더듬던 감각이 머리카락 한 올 끝에 걸려 있다.', [
    { label: '머리카락을 바꾼다', fn: glow },
  ], '나레이션');
}

/**
 * 새 3장(코드 4장) 소문·기록창 튜토리얼 (village/judgment.ts에서 금광인 등록 직후 부른다).
 * 심판 직후 구경꾼의 수군거림을 소문으로 듣고, 기록창 [소문] 필터에서 다시 찾아보게 한다.
 * 난수를 쓰지 않는다. 옛 저장(P.ch4RumorTut 없음)이나 19:00 밤 장면 진행을 막지 않는다.
 */
export function startRumorTutorial() {
  if (P.story !== 'ch4' || !P.registered || P.ch4RumorTut) return;
  const latest = rumors[rumors.length - 1];
  if (latest) {
    const f = friendOf();
    const k = knightOf();
    const speaker = G.npcs
      .filter((n) => n.home !== P.home && n !== f && n !== k)
      .sort((a, b) => cheb(a, P) - cheb(b, P) || a.id - b.id)[0];
    notePlayerHeard(globalRumorSelection(latest), speaker);
    if (speaker) say(speaker.name, latest.t);
  }
  say('나레이션', '방금 들은 수군거림이 기록으로 남았다. 메뉴의 [기록]을 열고 위쪽 [소문]을 누르면 들은 소문만 따로 모아 볼 수 있다.');
  choose('기록창에서 방금 들은 소문을 찾아볼까.', [
    { label: '기록창에서 찾아본다', fn: () => { P.ch4RumorTut = 'active'; } },
    { label: '건너뛴다', fn: () => { P.ch4RumorTut = 'done'; } },
  ], '나레이션');
}

/** 기록창에서 [소문] 필터를 눌렀을 때(ui/panels.ts setLogFilter). 튜토리얼을 마쳤으면 true */
export function onRumorLogViewed(): boolean {
  if (P.story !== 'ch4' || P.ch4RumorTut !== 'active') return false;
  P.ch4RumorTut = 'done';
  say('나레이션', '들은 소문은 이렇게 기록창의 [소문]에 모인다. 저녁 일곱 시 전까지 마을을 둘러보거나 집으로 돌아가면 된다.');
  return true;
}

// ───────── 밤 장면 (world.ts 19:00) ─────────

/** 플레이어 집 근처 빈 바깥 칸 (가까운 칸부터) */
function freeOutside(x: number, y: number, r = 4): [number, number] {
  for (let d = 0; d <= r; d++) {
    for (let dy = -d; dy <= d; dy++) {
      for (let dx = -d; dx <= d; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
        const sx = x + dx;
        const sy = y + dy;
        if (epass(sx, sy) && !unitAt(sx, sy)) return [sx, sy];
      }
    }
  }
  return [x, y];
}

export function goldNight() {
  if (P.ch4RumorTut === 'active') P.ch4RumorTut = 'done';
  const fa = fatherOf();
  const f = friendOf();
  // 집 안으로 (어디 있었든 저녁에는 집에 돌아왔다)
  const bed = P.home.beds?.[1] ?? P.home.floors[0];
  [P.x, P.y] = bed;
  say('나레이션', '집에 돌아오니 아버지에게 돈을 빌려준 빚쟁이가 사내 둘을 데리고 앉아 있다. 소문을 들은 이웃들이 문간을 막고 섰다.');
  if (fa) say('나레이션', `${fa.name}의 손에 도끼가 들려 있다.`);
  say(fa ?? '아버지', '“바꿔. 바꾸기만 하면 돼. 자르는 건 내가 한다.”');
  say('나레이션', '살로 된 팔은 잘라 봐야 값이 없다. 그래서 아무도 먼저 자르지 못한다. 다들 바꾸라고 윽박지를 뿐이다. 학교에서 배운 그대로다.');
  choose('빚쟁이가 탁자를 두드린다. 사내 둘이 일어선다.', [
    { label: '바꾸는 척 틈을 노린다', fn: () => breakOut('feign', fa, f) },
    { label: '바로 뿌리친다', fn: () => breakOut('shove', fa, f) },
  ], '나레이션');
}

function breakOut(kind: 'feign' | 'shove', fa: Npc | undefined, f: Npc | undefined) {
  if (kind === 'feign') {
    say('나레이션', '손끝에 감각을 모으는 척한다. 사내들이 숨을 죽인다. 그 틈에 등잔을 걷어찬다. 기름이 번지고, 빚쟁이가 비명을 지른다.');
    for (const m of family(P.home)) addBond(m, -10);
    rumor('금 나온 애가 바꾸는 척하더니 등잔을 걷어찼대. 빚쟁이 바지에 불이 붙었다나.');
  } else {
    say('나레이션', '도끼 자루를 붙잡고 밀친다. 아버지가 탁자 위로 넘어지고, 사내 하나가 등 뒤에서 팔을 꺾는다.');
    for (const m of family(P.home)) addBond(m, -25);
    rumor('금 나온 애가 제 아비를 밀쳐 넘어뜨렸대. 이웃들이 다 봤대.');
  }
  // 도끼가 팔을 깊게 벤다. 자르지는 못한다 (5장에서 철의 기사가 자른다)
  const arm = P.body['오른팔'];
  arm.hp = Math.max(1, arm.hp - 4);
  say('나레이션', '도끼가 오른팔을 깊게 파고든다. 뼈에서 멈춘다. 아버지의 얼굴이 하얗게 질린다. 살로 된 팔은 아직 값이 없다.');
  say('나레이션', `뒤꼍에서 보온석 더미가 무너진다. 다들 그쪽을 돌아보는 사이 창문이 깨진다. ${f ? J(f.name, '이', '가') : '누군가'} 손을 뻗는다.`);
  if (f) say(f, '“이리 와! 빨리!”');
  choose('피가 소매를 타고 흐른다.', [{ label: '창문으로 뛰어든다', fn: () => startChase(fa, f) }], '나레이션');
}

function startChase(fa: Npc | undefined, f: Npc | undefined) {
  P.fugitive = true;
  P.registered = false;
  P.story = 'ch4chase';
  P.chaseTurn = 0;
  // 창문 밖: 집 문 옆 바깥 칸
  const [ox, oy] = doorsOut[houses.indexOf(P.home)] ?? [P.x, P.y + 1];
  [P.x, P.y] = freeOutside(ox + 2, oy);
  if (f) {
    f.follow = true;
    f.path = [];
    [f.x, f.y] = freeOutside(P.x, P.y + 1);
  }
  // 아버지는 집 안에서 잠깐 머뭇거리다 뛰쳐나온다 (chaseTurn FATHER_OUT)
  if (fa) {
    fa.path = [];
    [fa.x, fa.y] = firstOpenFloor(P.home);
  }
  log('스무 살 전에는 주 경계를 넘을 수 없다. 갈 곳은 하나뿐이다. 철의 기사, 담임의 집. 학교 앞 공터 바로 옆이다.');
  rumor(`${J(P.name, '이', '가')} 도망쳤대. 등록도 안 된 금이래.`);
}

// ───────── 추격 (world.ts가 세계 턴마다) ─────────

/** 아버지가 집에서 뛰쳐나오는 턴 (그 전에 멀어질 틈을 준다) */
const FATHER_OUT = 3;

/** 골목의 말없는 풍경 (대사로 설명하지 않는다). [몇 번째 턴, 글] */
const SCENES: [number, string][] = [
  [4, '골목 어귀에 아이 하나가 쪼그려 앉아 있다. 금으로 굳은 손을 다른 손으로 감싸 쥐고 운다. 손가락이 펴지지 않는다.'],
  [11, '수레 한 대가 덜컹이며 지나간다. 덮은 거적 밑으로 발끝이 비친다. 살빛이 아니다. 수레는 공방 쪽으로 간다.'],
  [18, '헌터 둘이 쇠창살 우리를 끌고 간다. 우리 안에서 바위 긁는 소리가 난다. 사람 손 모양의 갈퀴가 창살을 붙잡고 있다.'],
];

export function chaseTurn() {
  if (P.story !== 'ch4chase' || CB || G.paused) return;
  P.chaseTurn = (P.chaseTurn ?? 0) + 1;
  for (const [turn, text] of SCENES) if (P.chaseTurn === turn) log(text);
  if (P.chaseTurn === FATHER_OUT) {
    const fa = fatherOf();
    if (fa) {
      fa.chaseP = true;
      log(`등 뒤에서 문이 벌컥 열린다. ${J(fa.name, '이', '가')} 뛰쳐나온다.`);
    }
  }

  // 철의 기사 집 문 앞
  const kh = knightHome();
  const atDoor = cheb(P, { x: kh.door[0], y: kh.door[1] }) <= 1 || kh.floors.some(([x, y]) => x === P.x && y === P.y);
  if (atDoor) return knightDoor();

  // 아버지가 따라잡았다
  const fa = G.npcs.find((n) => n.chaseP);
  if (fa && cheb(fa, P) <= 1) return fatherGrab(fa);

  // 일하는 경비병 눈에 띄었다
  const h = hourOf();
  const g = G.npcs.find((n) => ['경비병', '경비대장'].includes(n.job) && !n.bribed && plan(n, h).duty && cheb(n, P) <= 4 && canSee(n, P));
  if (g) guardBribe(g, false);
}

/** 추격 중 말 걸기 (player/actions.ts talk). 처리했으면 true */
export function chaseTalk(n: Npc): boolean {
  if (P.story !== 'ch4chase') return false;
  if (n.follow) {
    say(n, '“멈추지 마. 선생님 집이 코앞이야.”');
    return true;
  }
  if (['경비병', '경비대장'].includes(n.job) && !n.bribed) {
    choose(`${who(n)}의 등잔이 피 묻은 소매를 비춘다.`, [
      { label: '도와 달라고 한다', fn: () => guardBribe(n, true) },
      { label: '그냥 지나간다', fn: () => {} },
    ], '나레이션');
    return true;
  }
  return false;
}

/** 경비병의 태도가 금 손가락 하나에 바뀐다 → 싸움 */
function guardBribe(g: Npc, asked: boolean) {
  g.bribed = true;
  g.met = true;
  const fa = G.npcs.find((n) => n.chaseP) ?? fatherOf();
  if (asked) say(P, `“도와주세요. 쫓기고 있어요.”`);
  else say('나레이션', `${J(who(g), '이', '가')} 등잔을 들어 이쪽을 비춘다.`);
  say(fa ?? '목소리', '“잡아 주면 금 손가락 하나를 주겠소!”');
  say('나레이션', `${who(g)}의 눈빛이 바뀐다. 등록 전 하룻밤이라 법은 애매하다. 금 손가락은 확실하다.`);
  choose(`${J(who(g), '이', '가')} 다가온다.`, [
    { label: '맞선다', fn: () => fightOff(g) },
    {
      label: '달아난다',
      fn: () => {
        if (chance(0.4)) log(`어둠 속으로 몸을 던졌다. ${J(who(g), '은', '는')} 등잔을 휘두르며 엉뚱한 골목을 뒤진다.`);
        else {
          log(`${who(g)}의 손이 뒷덜미를 낚아챈다.`);
          fightOff(g);
        }
      },
    },
  ], '나레이션');
}

/**
 * 추격 중 싸움: 대열 전투 화면으로 넘어간다(combat/duel.ts, 2장 골목 싸움과 같은 대본 판).
 * 주인공은 아직 아무것도 들지 않은 채 주먹·돌·숨 고르기·할퀴기로 싸우고, {친구}가 곁에 있으면 동료로
 * 클라라 그림(칼, art/combat/hero/clara-*.png)으로 선다. 죽지 않고 세계에 흔적을 남기지 않는다(noWriteBack). 쓰러지면 {친구}가 끌어낸다
 */
function scuffle(foe: Npc, after: (res: CombatResult) => void) {
  const f = friendOf();
  foe.attitude = '적대';
  startDuel(foe, f && G.npcs.includes(f) ? f : null, [], undefined, {
    bareHands: true,
    noParley: true,
    noWriteBack: true,
    allyCast: 'clara',
    onEnd: (res) => {
      foe.attitude = '경계';
      if (res === 'down') log(`${f ? J(f.name, '이', '가') : '누군가'} 돌멩이로 상대의 뒤통수를 내리친다. 너를 끌어 일으켜 다시 달린다.`);
      after(res);
    },
  });
}

function fightOff(g: Npc) {
  scuffle(g, (res) => {
    if (res === 'win') log(`${J(who(g), '은', '는')} 진흙탕에 쓰러져 일어나지 못한다.`);
    else if (res === 'flee' || res === 'escape') log('골목 사이로 빠져나왔다.');
  });
}

function fatherGrab(fa: Npc) {
  fa.chaseP = false;
  fa.path = [];
  say(fa, '“어디 가! 바꾸기만 하면 된다니까!”');
  choose('아버지의 손이 옷깃을 움켜쥔다. 도끼는 집에 두고 왔다.', [{ label: '뿌리친다', fn: () => scuffle(fa, fatherAfter(fa)) }], '나레이션');
}

const fatherAfter = (fa: Npc) => (res: CombatResult) => {
  fa.key = null; // 일과대로 집에 돌아간다
  if (res === 'win') log(`${J(fa.name, '이', '가')} 길바닥에 주저앉는다. 더는 따라오지 않는다. 등 뒤에서 욕설인지 울음인지 모를 소리가 들린다.`);
  else log(`${J(fa.name, '이', '가')} 숨을 헐떡이며 멈춰 선다. 더는 따라오지 않는다.`);
};

// ───────── 철의 기사의 집 → 5장 ─────────

function knightDoor() {
  P.story = 'ch5'; // 추격은 끝났다 (다시 불리지 않게 먼저 바꾼다)
  const f = friendOf();
  for (const n of G.npcs) if (n.chaseP) n.chaseP = false;
  // 집 안으로
  const kh = knightHome();
  [P.x, P.y] = firstOpenFloor(kh);
  if (f && G.npcs.includes(f)) {
    const open = kh.floors.filter(([x, y]) => epass(x, y) && (x !== P.x || y !== P.y));
    [f.x, f.y] = open[0] ?? [P.x, P.y];
  }
  say('나레이션', '문을 두드리기도 전에 문이 열린다. 철의 기사가 한쪽 다리로 문틀을 짚고 서 있다. 피 묻은 소매를 한 번 보고, 길 쪽을 한 번 본다.');
  say('철의 기사', '“들어와라. 피부터 닦자.”');
  say('나레이션', `따뜻한 물이 나온다. 그가 팔의 상처를 감아 준다. ${f ? J(f.name, '은', '는') : '친구는'} 물그릇을 쥔 채 꾸벅 존다. 철의 기사는 등잔 심지를 낮추고 말없이 앉아 있다.`);
  choose('눈꺼풀이 무겁다.', [{ label: '잠든다', fn: sleepAtKnight }], '나레이션');
}

function sleepAtKnight() {
  const f = friendOf();
  const name = f?.name ?? '친구';
  // 새벽 두 시까지 세계를 돌린다 (그동안 마을은 제 할 일을 한다).
  // 주인공은 철의 기사 집 안에서 잠들어 있다. 이 밤은 이야기로 정해져 있으므로
  // 그동안 들개 같은 것이 주인공을 발견해 싸움이 걸리지 않게 잠시 세계 밖에 둔다 (P.gone이면 싸움이 시작되지 않는다)
  G.sleeping = true;
  P.gone = true;
  const wakeDay = hourOf() < 2 ? dayOf() : dayOf() + 1;
  for (let i = 0; i < 1000 && !G.dead && !G.paused; i++) {
    if (dayOf() >= wakeDay && hourOf() >= 2) break;
    stepWorld();
  }
  P.gone = false;
  G.sleeping = false;
  if (G.dead) return;

  say('나레이션', '쇠사슬 소리에 눈을 뜬다. 손목과 발목이 기둥에 묶여 있다. 옆에서 친구도 묶인 채 몸부림친다.');
  say('철의 기사', '“기사단을 그만둔 게 아니다. 쫓겨났지. 요즘은 금을 빼돌리는 사람들과 일한다.”');
  say('철의 기사', '“너를 죽이지는 못한다. 죽은 몸은 바꿀 수 없으니까. 네 손으로 바꾸게 만들어야지.”');
  say('나레이션', '그가 본보기로 오른팔을 자른다. 도끼가 파고든 바로 그 자리다. 그래도 나는 바꾸지 않는다.');
  say('나레이션', '창밖에서 빛이 세 번 깜빡인다. 철의 기사가 미다스 구슬 하나를 손에 쥐어 녹인다. 그리고 친구의 손바닥을 긋는다.');
  say('나레이션', `${name}의 살갗이 하늘빛으로 번쩍이며 점토로 갈라진다. 빛이 꺼진다. 비명이 짐승 소리로 바뀐다.`);
  choose('철의 기사가 쇠사슬을 녹여 늘인다.', [{ label: '……', fn: () => toChapter5(name) }], '나레이션');
}

function toChapter5(name: string) {
  const f = friendOf();
  if (f) {
    f.follow = false;
    removeNpc(f); // 이제 오른팔에 묶여 있다 (combat/rightArm.ts bindFriend)
  }
  // 무너진 벽 밖: 탈출 전투는 넓은 곳에서 (5장 findExit)
  const kh = knightHome();
  const [ox, oy] = doorsOut[3] ?? kh.door;
  [P.x, P.y] = freeOutside(ox, oy + 1);
  chapter5(name);
}
