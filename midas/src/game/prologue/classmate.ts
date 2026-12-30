// 프롤로그 6장 사건: 클라라의 반 친구가 동료가 되었다가 뒤틀린다 (2026-12-17 사용자 결정으로 다시 짰다).
//
// 지금은 새 게임에서 이 사건이 시작되지 않는다 (2026-12-30 사용자 결정: 튜토리얼을 고쳐 짤 때까지 뺀다. planClassmate).
// 도적도, 찾아오는 반 친구도, 그 자리에서 말을 걸던 학자도 나오지 않는다. 학자는 예전 길(scholar.ts scholarTurn)로 만난다.
// 아래 코드는 이미 동료가 된 저장을 이어 가고, 나중에 다시 쓰려고 남긴다.
//
// 1) 찾아온다: 숨어 지내기 시작한 날 주인공이 처음 집 밖(바깥 지도, 건물 밖)에 나서면 도적이 길을 막고,
//    클라라와 같은 반이던 여자아이 하나가 진 주인공을 구해 함께 싸운다 (prologue/ambush.ts, 2026-12-24 사용자 결정).
//    얼굴·대치 그림·걷는 모습은 고정이다 (prologue/appearance.ts isClaraFriend). 이름은 샤를로트이고, 새 게임을 시작할 때 정해 둔다 (ch4.ts setupPrologue).
//    도적을 쓰러뜨린 자리에서 바로 묻는다. (도적이 없는 옛 저장에서는 예전처럼 걸어서 찾아온다)
//    심판 날 밤 클라라와 함께 날아가는 걸 봤기 때문이다.
//    [모른다고 한다] / [오른팔을 보여 준다] / [대답하지 않는다] 무엇을 골라도 동료가 된다 (그래야 이야기가 이어진다).
//    팔을 보여 주면 주인공이 "클라라를 사람으로 되돌릴 길을 찾고 있다"고 말한다.
//    (예전에는 클라라네 어른이 찾아왔다. 이제 클라라 부모는 나오지 않는다)
// 2) 동료: 아침 7시부터 저녁 8시까지 주인공 바로 뒤를 따라 걷는다 (기차놀이처럼. Npc.follow → units/npcAI.ts pursue).
//    너무 멀어지거나 건물을 드나들면 곁으로 건너온다. 태도는 '우호'라 대열 전투에서 2번 칸 동료로 선다 (combat/duel.ts duelAlly).
//    말을 걸면 [오늘은 집에 가 있으라고 한다]로 그날 하루 떼어 놓을 수 있다 (Npc.companionOff).
// 3) 뒤틀린다: 함께 다닌 뒤 숲의 왕이 쓰러진 다음 날 새벽 4시, 주인공 집 문을 두드린다. 문 앞에 있는 것은 뒤틀린 그 아이다.
//    까닭: 집 어른들이 막돼먹었다. 날마다 시달리던 마음이 끝내 무너졌다 (뒤틀리는 순간의 빛은 제 집에서 났고, 문 앞에서는 이미 꺼졌다. 57번)
//    [집에 숨긴다]           → 주인공 집 안 빈 바닥에 웅크린다 (Foe.settled·homeHidden). 곁에서 [말 걸기]로 작물을 먹인다
//    [죽이고 굳은 몸을 얻는다] → 대열 전투. 쓰러뜨리면 몸을 가져갈지 두고 갈지 고른다 (village/bodySpoils.ts)
//    [아직 정하지 못한다]    → 문 앞에 웅크린 채 남는다. 곁에서 [말 걸기]로 다시 고른다
//    이번에는 숨기는 데까지만 만든다: 숨긴 아이는 굶겨도 날뛰지 않는다.
// 뒤틀린 아이 곁에서 이름을 불러 봐도 아무 일도 없다. 아직 먹을 것과 위협밖에 모르는 생존 단계다 (44번: 이름은 4단계부터)
// 비밀: 숨긴 일은 소문을 만들지 않는다 (AGENTS.md 체크리스트 4).
//
// 진행 상태 (옛 저장 키를 그대로 쓴다)
//   G.claraDay   찾아오기 시작하는 날 → 동료가 된 날
//   G.claraStage 0 아직 · 1 찾아오는 중 · 2 동료 · 3 동료가 끝남(뒤틀림)
//   G.cmDay      숨어 지낸 이튿날
//   G.cmStage    0 아직 · 1 문 앞에 뒤틀려 있음 · 2 집에 숨김 · 3 끝

import { TWISTED_BODY } from '../units/twistedBody';
import { J } from '../core/korean';
import { rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { ChoiceOption, Foe, Npc } from '../core/types';
import { CB, startCombat } from '../combat/combat';
import { CROP_IDS, CROPS } from '../map/crops';
import { OUTDOOR_H, epass, firstOpenFloor, indoor, pass } from '../map/map';
import { D8, cheb } from '../map/path';
import { countItem } from '../player/inventory';
import { P, pMonster } from '../player/player';
import { choose, dialogOpen, say } from '../ui/choice';
import { log } from '../ui/log';
import { MAT_COLOR, family, removeNpc } from '../units/people';
import { addBond } from '../units/relations';
import { addLifeEvent, transferLifeToTwisted } from '../village/lifeStories';
import { startAmbush } from './ambush';
import { friendOf } from './ch4';
import { scholarOverhears } from './scholar';

/** 동료가 곁을 따르는 시각 (아침 7시 ~ 저녁 8시) */
export const COMPANION_FROM = 7 * 60;
export const COMPANION_TO = 20 * 60;
/** 이보다 멀어지면 (건물을 드나들었거나 길이 막혔으면) 곁으로 건너온다 */
const COMPANION_LEASH = 10;
/** 뒤틀린 아이가 문을 두드리는 시각 */
export const KNOCK_AT = 4 * 60;

/** 숨어 지내기 시작할 때 (prologue/ch6.ts startHiding). 반 친구를 정해 두기만 하고 첫날 사건은 열지 않는다 */
export function planClassmate() {
  if (G.cmStage === 0) {
    G.cmDay = dayOf() + 1;
    pendingClassmate(true);
  }
  // 3 = 동료 대본이 끝난 상태. 0으로 두면 집 밖에 나설 때 찾아오고, 다른 반 친구에게 함께 다니자고도 못 한다 (classmateCompanion.ts)
  if (G.claraStage === 0) G.claraStage = 3;
}

/** 클라라의 반 친구 한 명을 정한다 (샤를로트. 옛 저장이거나 마을을 떠났으면 여자아이 가운데 다시 고른다).
 * draw: 정해 둔 아이가 있어도 난수를 한 번 뽑아 버린다. 그래야 난수 순서가 예전과 같다. */
export function pendingClassmate(draw = false): Npc | undefined {
  if (P.story !== 'ch6' || G.cmStage !== 0) return;
  const clara = friendOf();
  const kids = G.students.filter((k) => k !== clara && G.npcs.includes(k) && !k.fugitive && !k.transforming && k.home && !k.home.visitor);
  if (!kids.length) return;
  const girls = kids.filter((k) => k.gender === 'F');
  const pool = girls.length ? girls : kids;
  const planned = kids.find((k) => k.plannedClassmate);
  const drawn = draw || !planned ? rpick(pool) : undefined;
  const kid = planned ?? drawn!;
  kid.plannedClassmate = true;
  return kid;
}

/** 동료가 된 (또는 될) 반 친구. 뒤틀린 뒤에는 없다 */
export const classmateFriend = (): Npc | undefined => G.npcs.find((n) => n.plannedClassmate);
const twistedKid = () => G.foes.find((f) => f.classmate);
const claraName = () => P.arm?.name ?? friendOf()?.name ?? '클라라';

/** 주인공이 바깥 지도의 건물 밖에 서 있나 */
const outdoors = () => P.y < OUTDOOR_H && !indoor(P.x, P.y);

/** 지금 곁을 따라 걷는 동료 (scholar.ts가 숲의 왕 이야기에 끼워 넣는다) */
export function companionNow(): Npc | undefined {
  const n = classmateFriend();
  return n && G.claraStage === 2 && n.follow ? n : undefined;
}

/** 매 턴 (prologue/ch6.ts hiddenLifeTurn) */
export function classmateTurn(d: number, t: number) {
  if (P.story !== 'ch6' || CB || G.paused || P.gone) return;
  if (G.claraStage === 0 || G.claraStage === 1) visitTurn(d, t);
  else if (G.claraStage === 2) companionTurn(d, t);
  if (G.cmStage === 0 && G.claraStage === 2 && t === KNOCK_AT && G.forestKingDeadDay >= G.claraDay && d > G.forestKingDeadDay) knock();
}

// ───────── 1) 찾아온다 ─────────

function visitTurn(d: number, t: number) {
  const n = classmateFriend() ?? pendingClassmate();
  if (!n) return;
  const night = t >= 21 * 60 || t < 6 * 60;
  if (G.claraStage === 0) {
    if (G.claraDay < 0 || d < G.claraDay || night || !outdoors() || dialogOpen() || pMonster()) return;
    if (P.ch6Ambush === 'due') {
      startAmbush(n, () => ask(n)); // 도적에게 지는 주인공을 구하고, 함께 이긴 자리에서 바로 묻는다
      return;
    }
    n.plead = true;
    n.met = true;
    n.label = `${J(claraName(), '을', '를')} 찾아 너에게 온다`;
    G.claraStage = 1;
    return;
  }
  // 찾아오는 중: 곁에 닿으면 묻는다. 밤이 되면 돌아갔다가 다음에 집 밖에 나서면 다시 온다
  if (night) {
    stopWalking(n);
    G.claraStage = 0;
  } else if (cheb(n, P) <= 1 && !pMonster() && !dialogOpen()) ask(n);
}

function stopWalking(n: Npc) {
  n.plead = false;
  n.follow = false;
  n.key = null;
  n.label = undefined;
  n.attitude = undefined;
  n.path = [];
}

/** 처리했으면 true (player/actions.ts talk: 다가온 아이에게 먼저 말을 걸었을 때, 또는 뒤틀린 아이 곁) */
export function classmateTalk(): boolean {
  if (pMonster()) return false;
  const n = classmateFriend();
  if (n && G.claraStage === 1 && cheb(n, P) <= 1) {
    ask(n);
    return true;
  }
  const f = twistedKid();
  if (!f || f.follow || cheb(f, P) > 1) return false;
  if (G.cmStage === 1 && !f.settled) {
    atTheDoor(f);
    return true;
  }
  if (f.settled) {
    feedMenu(f);
    return true;
  }
  return false;
}

function ask(n: Npc) {
  stopWalking(n);
  const kid = claraName();
  say(n, `“너, ${P.name} 맞지? ${J(kid, '이랑', '랑')} 같은 반이었어. 심판 날 밤에 둘이 지붕 위로 날아가는 걸 봤어.”`);
  say(n, `“그 뒤로 ${J(kid, '이', '가')} 안 보여. 그 애네 집에서는 찾지도 않아. 헌터들은 모른다고만 하고.”`);
  say('나레이션', `소매 속에서 오른팔이 꿈틀댄다. ${J(kid, '이', '가')} 그 목소리 쪽으로 머리를 튼다.`);
  choose(`${J(n.name, '이', '가')} 네 소매를 내려다본다. 비켜서지 않는다.`, [
    {
      label: '모른다고 한다',
      fn: () => {
        addBond(n, 2);
        say(n, '“거짓말. 너 방금 팔을 감쌌어.”');
        say(n, '“말 안 해도 돼. 대신 따라다닐 거야. 네가 가는 데 그 애도 있을 테니까.”');
        addLifeEvent(n, `${J(kid, '을', '를')} 찾아 ${P.name}에게 갔다. 모른다고 했지만 믿지 않았다.`, 'missingKid');
        join(n);
      },
    },
    {
      label: '오른팔을 보여 준다',
      fn: () => {
        addBond(n, 15);
        say('나레이션', `소매를 걷는다. 손끝부터 어깨까지 갑옷이 엉겨 있다. 그 손목에 낡은 머리끈 하나가 감겨 있다. ${J(kid, '이', '가')} 늘 하던 것이다.`);
        say(n, '“…….”');
        say(n, `“${kid}…?” ${J(n.name, '은', '는')} 손을 뻗었다가 거둔다.`);
        say(P, `“${J(kid, '을', '를')} 사람으로 되돌릴 길을 찾고 있어. 아직은 먹이는 것밖에 못 해.”`);
        say(n, '“나도 할래. 뭐든.”');
        say(n, '“아무한테도 말 안 해. 헌터가 알면 너도, 그 애도 끝이니까.”');
        addLifeEvent(n, `${P.name}의 오른팔에서 ${kid}의 머리끈을 보았다. 되돌릴 길을 함께 찾기로 했다.`, 'missingKid');
        join(n);
      },
    },
    {
      label: '대답하지 않는다',
      fn: () => {
        say('나레이션', '대답하지 않고 걸음을 옮긴다. 발소리가 뒤에서 따라온다.');
        say(n, '“대답 안 해도 따라갈 거야. 내일도, 모레도.”');
        addLifeEvent(n, `${J(kid, '을', '를')} 찾아 ${P.name}에게 갔다. 대답은 듣지 못했지만 따라다니기로 했다.`, 'missingKid');
        join(n);
      },
    },
  ], n);
}

/** 동료가 된다 (어떤 대답이든) */
function join(n: Npc) {
  G.claraStage = 2;
  G.claraDay = dayOf();
  n.met = true;
  log(`${J(n.name, '이', '가')} 뒤를 따라 걷는다. 아침이면 집 앞에서 기다리고, 저녁 8시가 되면 제 집으로 돌아간다.`);
  follow(n);
  // 곁을 지나던 떠돌이 학자가 둘의 이야기를 엿듣고 말을 건다 (2026-12-17 사용자 결정, prologue/scholar.ts).
  scholarOverhears();
}

// ───────── 2) 동료 ─────────

function follow(n: Npc) {
  n.follow = true;
  n.plead = false;
  n.attitude = '우호';
  n.label = '네 뒤를 따라 걷는다';
  n.key = null;
}

function companionTurn(d: number, t: number) {
  const n = classmateFriend();
  if (!n) return;
  const out = t >= COMPANION_FROM && t < COMPANION_TO && n.companionOff !== d && !pMonster();
  if (!out) {
    if (n.follow) {
      stopWalking(n);
      if (t === COMPANION_TO && cheb(n, P) <= COMPANION_LEASH) log(`${J(n.name, '이', '가')} 해가 진다며 제 집 쪽으로 돌아간다.`);
    }
    return;
  }
  if (!n.follow) {
    follow(n);
    besidePlayer(n);
    if (t === COMPANION_FROM) log(`${J(n.name, '이', '가')} 문 앞에 와 있다. 오늘도 따라다닐 모양이다.`);
    return;
  }
  // 집에 들어가거나 길이 끊겨 멀어지면 곁으로 건너온다
  if (cheb(n, P) > COMPANION_LEASH || indoor(n.x, n.y) !== indoor(P.x, P.y)) besidePlayer(n);
}

/** 주인공 곁 빈 칸으로 옮긴다 (village/classmateCompanion.ts도 쓴다) */
export function besidePlayer(n: Npc) {
  const taken = (x: number, y: number) => G.npcs.some((o) => o !== n && o.x === x && o.y === y) || G.foes.some((f) => f.x === x && f.y === y);
  for (const [dx, dy] of D8) {
    const x = P.x + dx;
    const y = P.y + dy;
    if (pass(x, y) && !taken(x, y)) { // 집 안 바닥도 된다 (epass는 바깥 칸만)
      n.x = x;
      n.y = y;
      n.path = [];
      return;
    }
  }
}

/** 동료에게 말을 걸었을 때 덧붙는 선택지 (player/actions.ts openNormalTalk) */
export function companionOptions(n: Npc): ChoiceOption[] {
  if (n !== classmateFriend() || G.claraStage !== 2 || pMonster()) return [];
  const d = dayOf();
  if (n.follow) {
    return [{
      label: '오늘은 집에 가 있으라고 한다',
      fn: () => {
        n.companionOff = d;
        stopWalking(n);
        say(n, '“알았어. 내일 아침에 또 올게.”');
      },
    }];
  }
  const t = G.mins % 1440;
  if (n.companionOff === d && t >= COMPANION_FROM && t < COMPANION_TO) {
    return [{
      label: '같이 가자고 한다',
      fn: () => {
        n.companionOff = undefined;
        follow(n);
        say(n, '“응.”');
      },
    }];
  }
  return [];
}

// ───────── 3) 새벽, 문 두드리는 소리 ─────────

function knock() {
  const kid = classmateFriend();
  G.cmStage = 3; // 아래에서 일이 성립하면 1로 바꾼다
  if (!kid || !P.home) return;
  const name = kid.name;
  const mat = kid.res?.kind === 'gold' ? '금' : kid.res?.kind === 'unknown' ? '심판관도 몰랐다는 무언가' : kid.mat || '화강암';
  const col = MAT_COLOR[mat] || [200, 200, 200];
  const door = P.home.door;
  const yard: [number, number] = epass(door[0], door[1] + 1) ? [door[0], door[1] + 1] : [door[0], door[1]];
  const adults = family(kid.home).filter((m) => m !== kid && m.job !== '학생');
  const why = adults.length
    ? `${adults.map((m) => m.name).join('·')}. 그 집 어른들은 술이 들어가면 손부터 나갔다. ${J(name, '은', '는')} 그래도 날마다 그 집으로 돌아갔다.`
    : `${name}네 집은 늘 고함이 먼저 났다. ${J(name, '은', '는')} 그래도 날마다 그 집으로 돌아갔다.`;

  stopWalking(kid);
  removeNpc(kid);
  const f: Foe = {
    kind: 'tw', name: '뒤틀린 자', mat, x: yard[0], y: yard[1], ...TWISTED_BODY, hit: 0.5, color: col, sleep: 0,
    aggr: false, sight: 5, slow: true, origin: name, originHome: kid.home, born: G.mins, classmate: true, anchor: yard, facing: [0, -1],
    desc: `어제까지 네 뒤를 따라 걷던 ${name}. ${J(mat, '이', '가')} 온몸을 덮었다. 문 앞에 웅크린 채 움직이지 않는다.`,
  };
  G.foes.push(f);
  transferLifeToTwisted(kid, f, '집 어른들에게 시달리던 마음이 끝내 무너졌다.');
  G.claraStage = 3;
  G.cmStage = 1;

  const atHome = indoor(P.x, P.y) && cheb(P, { x: door[0], y: door[1] }) <= 30;
  say('나레이션', atHome ? '쿵. 쿵. 문 두드리는 소리에 눈이 떠진다. 아직 깜깜하다.' : '집 쪽에서 쿵, 쿵, 문 두드리는 소리가 난다.');
  say('나레이션', `문을 연다. ${J(mat, '이', '가')} 엉겨 붙은 갑옷 하나가 문턱 앞에 웅크려 있다. 갑옷 사이로 낯익은 옷자락이 삐져나와 있다.`);
  say('나레이션', `${J(name, '이다', '다')}. 어제 저녁까지 네 뒤를 따라 걷던.`);
  say('나레이션', why);
  if (P.arm) say('나레이션', `오른팔의 ${J(P.arm.name, '이', '가')} 문 쪽으로 머리를 튼다. 같은 것끼리는 안다.`);
  atTheDoor(f);
}

/** 문 앞의 뒤틀린 아이: 숨길지, 끝낼지 */
function atTheDoor(f: Foe) {
  const name = f.origin!;
  choose(`${J(name, '이었던', '였던')} 것이 문턱에 이마를 박고 있다. ${f.mat} 갑옷 틈으로 숨이 샌다. 날이 밝으면 누군가 본다.`, [
    { label: '집에 숨긴다', fn: () => hideAtHome(f) },
    {
      label: '죽이고 굳은 몸을 얻는다 (전투)',
      fn: () => {
        say('나레이션', '굳은 몸이 있으면 무엇이든 살 수 있다. 오른팔이 먹을 것도.');
        f.anchor = undefined;
        G.cmStage = 3;
        startCombat([f], '선제공격');
      },
    },
    {
      label: `“${name}.” 이름을 부른다`,
      fn: () => {
        say('나레이션', `${J(name, '은', '는')} 고개를 들지 않는다. 이름은 아무것도 열지 못한다. 지금 이것은 먹을 것과 위협밖에 모른다.`);
        atTheDoor(f);
      },
    },
    { label: '아직 정하지 못한다', fn: () => log(`${J(name, '이었던', '였던')} 것이 문 앞에 웅크린 채 남는다. 곁에서 [말 걸기]로 다시 정할 수 있다.`) },
  ], `${J(name, '이었던', '였던')} 것`);
}

function hideAtHome(f: Foe) {
  const home = P.home!;
  const [x, y] = firstOpenFloor(home);
  f.x = x;
  f.y = y;
  f.anchor = [x, y];
  f.settled = true;
  f.homeHidden = true;
  f.aggr = false;
  f.provoked = false;
  G.cmStage = 2;
  f.desc = `${f.origin}의 ${f.mat} 갑옷이 집 안 구석에 웅크려 있다. 숨소리만 난다.`;
  say('나레이션', `갑옷을 끌어 문 안으로 들인다. 무겁다. ${J(f.origin!, '은', '는')} 버티지 않는다. 구석에 닿자 몸을 접는다.`);
  say('나레이션', '문을 걸어 잠근다. 이제 이 집에는 뒤틀린 것이 둘이다.');
  log('곁에서 [말 걸기]로 거둔 작물을 먹일 수 있다.');
}

// ───────── 숨긴 아이 먹이기 ─────────

function feedMenu(f: Foe) {
  const name = f.origin!;
  const crops = CROP_IDS.filter((id) => countItem(P.inv, id) > 0);
  const alreadyFed = f.lastVisitMeal === dayOf();
  const opts: ChoiceOption[] = (alreadyFed ? [] : crops).map((id) => ({
    label: `${CROPS[id].name} 한 ${J(CROPS[id].unit, '을', '를')} 내민다 (${countItem(P.inv, id)})`,
    fn: () => feed(f, id),
  }));
  opts.push({ label: '조용히 돌아선다', fn: () => {} });
  const where = f.homeHidden ? '구석' : '바위틈';
  const scene = alreadyFed ? `${where}에 먹다 남긴 부스러기가 있다. 배를 바닥에 붙이고 숨을 고른다.`
    : f.lastVisitMeal === undefined ? `${where}에서 갑옷이 바닥을 긁는다. 코를 벌름거린다.`
    : '발소리에 갑옷이 바닥을 긁는다. 지난번 먹이를 놓았던 자리에 손끝이 나와 있다.';
  choose(scene + (!alreadyFed && !crops.length ? ' 주머니를 뒤져도 건넬 작물이 없다.' : ''), opts, `${J(name, '이었던', '였던')} 것`);
}

function feed(f: Foe, id: string) {
  const st = P.inv.find((it) => it.id === id);
  if (!st || st.n <= 0 || f.lastVisitMeal === dayOf()) return;
  st.n--;
  f.lastVisitMeal = dayOf();
  say('나레이션', `${J(CROPS[id].name, '을', '를')} 바닥에 놓고 한 걸음 물러선다. 갑옷 사이로 손이 나와 먹이를 끌어간다. 안쪽에서 씹는 소리가 난다.`);
}
