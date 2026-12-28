// 19세 가을 머리카락 심판, 그리고 심판 뒤의 갈래 (금광인, 엘리트 코스, 2단계 교육).
//
// 심판 날(JDAY) 오전에 아이 넷이 차례로 머리카락을 변환하고, 플레이어가 맨 마지막이다.
// 심판관은 정확하지 않다: 처음 보는 재질은 "쓸모없음"으로 찍힌다.

import { noteLimbLoss } from '../units/limbStory';
import { judgmentSpot } from '../map/map';
import { J } from '../core/korean';
import { eventRandom, rpick } from '../core/random';
import { G } from '../core/state';
import { JDAY, dayOf, hourOf, pickWeather } from '../core/time';
import type { JudgeResult, Npc } from '../core/types';
import { B, EXIT_W } from '../map/map';
import { cheb } from '../map/path';
import { P } from '../player/player';
import { transformPart } from '../player/transform';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { EARTH, MAT_COLOR, SELLABLE, family } from '../units/people';
import { addBond } from '../units/relations';
import { residentMat } from '../units/residentMats';
import { FRIEND_RES, GOLD_RES, friendJudged, friendOf, goldNight, inPrologue, playerTurn, startRumorTutorial } from '../prologue/ch4';
import { FRIEND_NAME } from '../prologue/appearance';
import { awareOf } from './awareness';
import { emitWitnessedRumor, rumor } from './rumor';

const JMATS: [string, number[]][] = [['모래', [230, 210, 150]], ['진흙', [160, 110, 70]], ['석회석', [225, 225, 210]], ['화강암', [175, 170, 165]], ['잿가루', [150, 150, 150]], ['기름', [110, 95, 60]], ['점토', [200, 140, 100]]];
/** 전쟁 재질 (기사 후보) */
export const WAR: [string, number[]][] = [['불', [255, 120, 40]], ['강철', [180, 200, 220]], ['전기', [240, 245, 170]], ['폭약', [205, 130, 60]]];
/** 심판관이 못 알아본 진짜 재질 후보 */
const RARE = ['바람을 머금는 수정', '생각을 하는 금속', '무게를 바꾸는 쇠'];

/** 같은 반 아이의 판정: 금 15%, 알 수 없음 20%, 나머지 흔한 재질 */
export function judge(): JudgeResult {
  const r = eventRandom();
  if (r < 0.15) return { mat: '금', c: [255, 210, 80], kind: 'gold' };
  if (r < 0.35) return { mat: '알 수 없음', c: [170, 140, 255], kind: 'unknown' };
  const [m, c] = rpick(JMATS);
  return { mat: m, c, kind: 'common' };
}

const warMat = (mat: string | undefined) => WAR.find(([m]) => m === mat);

/** 주민 재질표(units/residentMats.ts)에서 전쟁 재질을 받은 반 친구 (docs/classmate-paths.md). 클라라(G.students[0])는 뺀다 */
export const warKid = (): Npc | undefined => G.students.slice(1).find((k) => warMat(residentMat(k.name)?.mat));

/**
 * 같은 반 아이 한 명의 판정. 주민 재질표의 재질이 나온다. 표에 없는 아이는 전처럼 뽑는다.
 * 표에 있어도 judge()를 똑같이 불러 버린다. 그래야 난수를 부르는 수와 순서가 예전과 같다 (체크리스트 1).
 */
export function judgeKid(kid: Npc): JudgeResult {
  const r = judge();
  const mat = residentMat(kid.name)?.mat;
  if (!mat) return r;
  return { mat, c: warMat(mat)?.[1] ?? MAT_COLOR[mat], kind: mat === '금' ? 'gold' : warMat(mat) ? 'war' : 'common' };
}

/**
 * 심판이 끝난 뒤로 시작하는 판(본편 prologue/ch6.ts, 관전 ui/watchMode.ts)의 반 친구: 재질이 정해져 있고 모두 스무 살이다.
 * 갈 길(직업)은 시작한 뒤 첫 정시에 정해진다 (village/comingOfAge.ts)
 */
export function settleClassmates(kids: Npc[]) {
  for (const kid of kids) {
    const r = kid.name === FRIEND_NAME && kid === friendOf() ? FRIEND_RES : judgeKid(kid);
    kid.res = r;
    kid.age = 20;
    kid.met = true;
    kid.mat = r.kind === 'gold' ? '금 (금광인 등록)' : r.kind === 'unknown' ? '알 수 없음 (쓸모없음으로 기록)' : r.mat;
  }
}

/** 심판 다음 날 아침 6시로 맞춘다. 본편과 관전이 같은 때 시작한다 */
export function startMorningAfter() {
  G.mins = (JDAY + 1) * 1440 + 6 * 60;
  G.lastHour = Math.floor(hourOf());
  G.weather = pickWeather(dayOf(), eventRandom());
}

/** 플레이어의 판정: 전쟁 10%, 금 8%, 알 수 없음 18%, 팔 수 있는 재질 14%, 토석 50% */
function judgePlayer(): JudgeResult {
  const r = eventRandom();
  if (r < 0.1) {
    const [m, c] = rpick(WAR);
    return { mat: m, c, kind: 'war' };
  }
  if (r < 0.18) return { mat: '금', c: [255, 210, 80], kind: 'gold' };
  if (r < 0.36) return { mat: '알 수 없음', c: [170, 140, 255], kind: 'unknown' };
  if (r < 0.5) {
    const m = rpick(SELLABLE);
    return { mat: m, c: MAT_COLOR[m], kind: 'sell' };
  }
  const m = rpick(EARTH);
  return { mat: m, c: MAT_COLOR[m], kind: 'earth' };
}

/** 학생 한 명당 심판 시각 (분). 오전 8:20부터 차례로 부른다 */
function judgeTimeFor(index: number, total: number): number {
  const span = 120; // 08:20 ~ 10:20 사이 (PTIME 10:40 전까지 마침)
  const step = Math.max(2, Math.floor(span / Math.max(1, total) / 2) * 2);
  return 8 * 60 + 20 + index * step;
}
/** 플레이어 차례 */
const PTIME = 10 * 60 + 40;

/** 매 턴 불린다. d = 며칠째, t = 그날 몇 분째 */
export function runJudgment(d: number, t: number) {
  if (P.gone || (P.story !== 'ch4' && P.story !== 'free')) return;
  if (d === JDAY - 1 && t === 8 * 60) log('내일이 심판 날이다. 학교 앞 공터를 쓰는 사람들이 보인다. 너도 내일 머리카락 한 올을 바꾼다.');
  if (d !== JDAY) return;
  if (t === 8 * 60) log('오늘은 심판 날이다. 연방 심판관이 도착했다. 너는 맨 마지막 차례다.');

  // ── 같은 반 아이들: 빛이 번지고(start) → 16분 뒤 심판관이 판정 ──
  G.students.forEach((kid, i) => {
    const start = judgeTimeFor(i, G.students.length);
    if (!G.npcs.includes(kid)) return;
    const isFriend = inPrologue() && kid === friendOf(); // 프롤로그의 {친구}: 하늘빛, "점토"로 적힌다
    if (t === start) {
      kid.res = isFriend ? FRIEND_RES : judgeKid(kid);
      kid.glow = true;
      G.glowKid = kid;
      kid.met = true;
      const cdesc = isFriend ? '맑은 하늘빛' : kid.res.kind === 'gold' ? '금빛' : kid.res.kind === 'unknown' ? '본 적 없는 보랏빛' : kid.res.kind === 'war' ? `눈부신 ${kid.res.mat}빛` : '흐린 빛';
      if (kid.home === P.home || awareOf(kid.x, kid.y, 'sight')) {
        log(`심판관이 ${J(kid.name, '을', '를')} 부른다. ${kid.name}의 머리카락 끝에서 ${J(cdesc, '이', '가')} 번진다.`);
      } else if (awareOf(kid.x, kid.y, 'light')) log(`학교 앞에서 ${J(cdesc, '이', '가')} 번진다.`);
    }
    if (t === start + 16) {
      kid.glow = false;
      G.glowKid = null;
      const r = kid.res!;
      const witnessed = kid.home === P.home || awareOf(kid.x, kid.y, 'sight');
      kid.age = 19;
      if (isFriend) friendJudged(kid);
      else if (r.kind === 'common') {
        kid.mat = r.mat;
        if (witnessed) log(`심판관이 머리카락을 자른다. “${r.mat}.” 마법사가 될 빛은 아니다. 한숨이 흩어진다.`);
        else emitWitnessedRumor({
          x: kid.x, y: kid.y, topic: 'other', houseIdx: B.indexOf(kid.home), seedIds: [kid.id],
          t: `심판에서 ${kid.name}의 재질은 ${J(r.mat, '이라고', '라고')} 했대.`,
        });
      } else if (r.kind === 'unknown') {
        kid.mat = '알 수 없음 (쓸모없음으로 기록)';
        if (witnessed) log('심판관이 잘라낸 머리카락을 한참 들여다보다 고개를 젓는다. “쓸모없음.”');
        else emitWitnessedRumor({
          x: kid.x, y: kid.y, topic: 'other', houseIdx: B.indexOf(kid.home), seedIds: [kid.id],
          t: `심판관이 ${kid.name}의 머리카락을 보더니 쓸모없다고 했대.`,
        });
      } else if (r.kind === 'war') {
        // 전쟁 재질: 연방이 2단계 코스로 데려간다. 스무 살이 되는 새해에 떠난다 (village/comingOfAge.ts)
        kid.mat = r.mat;
        if (witnessed) log(`심판관이 ${kid.name}의 머리카락을 들여다보고 “${r.mat}”${J(r.mat, '이라', '라').slice(r.mat.length)} 부른다. 전쟁 재질이다. 연방 모집관이 ${J(kid.name, '을', '를')} 눈여겨본다.`);
        rumor(`${kid.name}에게서 ${J(r.mat, '이', '가')} 나왔대. 철의 기사한테 2단계를 배운다더군.`);
      } else {
        kid.mat = '금 (금광인 등록)'; // 끌려가지 않는다. 연방이 지키고 제 집에서 산다
        if (witnessed) log(`금빛이다. 학교 앞이 술렁인다. ${J(kid.name, '은', '는')} 금광인으로 등록된다.`);
        rumor(`${kid.name}네 집에서 금이 나왔어. 그 집 형편에 그게 복인지 모르겠다.`);
      }
    }
  });

  // ※ 플레이어 재질이 정해진 뒤에는 여기서 끝난다. 그래서 아래 11:20 "심판이 끝났다" 기록은 실제로는 나오지 않는다 (시제품 그대로)
  if (P.gone || P.mat) return;

  // ── 플레이어 차례 ──
  if (t === PTIME - 2 && cheb(P, { x: judgmentSpot[0], y: judgmentSpot[1] }) > 2) {
    // 학교 앞에 없으면 교사가 데려온다
    const jailed = P.jailedUntil > G.mins;
    P.jailedUntil = 0;
    [P.x, P.y] = judgmentSpot;
    log(jailed ? '교사가 경비대장에게 사정해 너를 초소에서 꺼내 학교 앞으로 데려왔다.' : '교사가 너를 찾아 학교 앞으로 데려왔다.');
  }
  if (t === PTIME) {
    P.res = inPrologue() ? GOLD_RES : judgePlayer();
    const glow = () => {
      G.glowKid = P;
      const r = P.res!;
      const cdesc = r.kind === 'gold' ? '금빛' : r.kind === 'war' ? `눈부신 ${r.mat}빛` : r.kind === 'unknown' ? '본 적 없는 보랏빛' : '빛';
      log(`4년 동안 손끝으로만 더듬던 감각을, 처음으로 끝까지 당긴다. 머리카락 끝에서 ${J(cdesc, '이', '가')} 번진다.`);
    };
    // 프롤로그: 생애 첫 변환은 플레이어가 직접 누른다 (누를 때까지 대화창이 시간을 멈춘다)
    if (inPrologue()) playerTurn(glow);
    else {
      log('심판관이 네 이름을 부른다.');
      glow();
    }
  }
  if (t === PTIME + 16) {
    G.glowKid = null;
    const r = P.res!;
    P.age = 19;
    P.matKind = r.kind;
    if (G.monthRun) {
      const bd = P.home.beds![1];
      P.x = bd[0];
      P.y = bd[1];
    }
    if (r.kind === 'unknown') {
      // 심판관은 모른다. 진짜 재질은 숨어 있다가 수련도 6이 되면 드러난다 (world.ts)
      P.mat = '알 수 없음';
      P.hiddenMat = rpick(RARE);
      log('심판관이 네 머리카락을 한참 들여다보다 고개를 젓는다. “쓸모없음.” 사람들이 흩어진다. 하지만 손끝에 남은 감각은 어딘가 낯설다.');
    } else P.mat = r.mat;
    if (r.kind === 'earth' || r.kind === 'sell') {
      log(`심판관이 머리카락을 자른다. “${r.mat}.” 아무도 다시 묻지 않는다. 너는 평범한 시민이 된다.`);
    }
    if (r.kind === 'war') {
      // 현상 재질(불·전기)은 자르는 순간 흩어진다. 심판관은 그 찰나만 보고 판정한다
      const flash = r.mat === '불' ? '심판관이 가위를 대는 순간 머리카락이 불꽃으로 확 타올랐다 꺼진다. ' : r.mat === '전기' ? '심판관이 가위를 대는 순간 머리카락이 튀는 불똥으로 흩어진다. ' : '';
      log(`${flash}“${r.mat}!” 심판관이 장부를 덮고 일어선다. 학교 앞이 술렁인다. 마법사는 아니어도 기사 후보다. 연방 모집관이 너를 본다.`);
      choose(`“전쟁 재질이다. 중앙주 기관에서 2단계를 무료로 가르친다. 2년 뒤 기사 후보로 돌아올 수 있다.”`, [
        { label: '엘리트 코스로 간다 (2년이 흐른다)', fn: () => twoYears('elite') },
        {
          label: '남는다',
          fn: () => {
            log('모집관이 혀를 찬다. “마음이 바뀌면 중앙주로 와라.”');
            for (const m of family(P.home)) addBond(m, -10);
          },
        },
      ], '연방 모집관');
    }
    if (r.kind === 'gold') {
      P.mat = '금';
      P.registered = true;
      if (inPrologue()) {
        log('화면이 금빛으로 물든다. 학교 앞이 조용해졌다가, 한꺼번에 술렁인다. 마법사는 아니다. 그러나 금이다.');
        log('심판관이 장부에 네 이름을 적는다. “금광인으로 등록한다. 이제 연방이 너를 지킨다. 집에서 하던 대로 살면 된다. 머리카락과 손톱은 정해진 날 관리가 거두러 온다.”');
      } else log('금빛이다. 학교 앞이 술렁인다. 심판관이 장부에 네 이름을 적는다. 너는 금광인으로 등록된다. 연방이 지키고, 너는 집에서 그대로 산다.');
      rumor(`${J(P.name, '이', '가')} 금이래. 그 집 형편이 피겠어.`);
      if (inPrologue()) startRumorTutorial();
    }
    for (const m of family(P.home)) if (r.kind !== 'gold') m.met = true;
  }
  if (t === 11 * 60 + 20) log('심판이 끝났다. 올해도 마법사가 될 빛은 없었다. 사람들이 말없이 흩어진다.'); // ※ 위 return 때문에 나오지 않는다
}

/**
 * 금광인으로 등록된 날 밤.
 * 금광인은 어디로 끌려가지 않는다. 연방이 등록해 지키고, 제 집에서 그대로 산다(41번).
 * 다만 형편이 어려운 집은 목돈을 바라고 손을 내놓으라 한다. 빈민층 금광인이 도망치는 까닭이다
 */
export function goldEvening() {
  const fam = family(P.home);
  if (P.home.money >= 25 || !fam.length) {
    log('밤, 연방 관리가 다녀간다. 집 앞에 경비병이 하나 선다. 이제 너를 납치하거나 해치면 연방이 처벌한다. 사는 곳도 하는 일도 그대로다.');
    return;
  }
  {
    // 형편이 어려우면 자기보호·생계 계산이 앞선 식구가 손을 내놓으라고 한다
    const pa = fam.sort((a, b) => b.tr.자기보호 - a.tr.자기보호)[0];
    choose(`밤, ${J(pa.name, '이', '가')} 네 앞에 앉는다. “머리카락이랑 손톱으론 푼돈이야. 손 하나만. 금 손이면 우리 식구가 일 년을 산다.”`, [
      {
        label: '왼손을 금으로 바꿔 내놓는다',
        fn: () => {
          const ok = transformPart('왼팔', true);
          if (ok) {
            P.body.왼팔.hp = 0;
            noteLimbLoss(P.body, '왼팔', { how: 'hungrySale', mat: '금' });
            P.body.trans.왼팔 = false;
            P.home.money += 600;
            P.home.hunger = 0;
            addBond(pa, 10);
            log('금으로 굳은 손을 잘라낸다. 식구들은 울지 않는다. 600닢.');
          }
        },
      },
      {
        label: '거절한다',
        fn: () => {
          addBond(pa, -20);
          log(`${J(pa.name, '은', '는')} 더 말하지 않는다. 내일도, 모레도 같은 말을 할 것이다.`);
        },
      },
      {
        label: '오늘 밤 도망친다',
        fn: () => {
          P.fugitive = true;
          P.registered = false;
          addBond(pa, -30);
          log('식구들이 잠든 사이 집을 빠져나온다. 무역주 쪽 강둑길(동쪽 강가 남쪽 끝)까지 가야 한다. 등록된 금광인의 도주다. 경비병 눈에 띄면 끝이다.');
          rumor(`${J(P.name, '이', '가')} 도망쳤대. 부모가 손을 내놓으라 했다나. 도망친 금광인은 잡히면 헌신 명령이래.`);
        },
      },
    ], pa);
  }
}

/**
 * 중앙주 연방 기관에서 2단계를 배우고 돌아온다 (2년이 한 번에 흐른다).
 * 자유 시작에서 심판 날 엘리트로 뽑힌 주인공만 쓴다. 본편은 철의 기사에게 배운다 (knightSchool.ts)
 */
export function twoYears(kind: 'elite') {
  const days = 720;
  G.mins += days * 1440;
  P.age += 2;
  P.stage = 2;
  for (const n of G.npcs) n.age += 2;
  if (kind === 'elite') P.title = '기사 후보';
  P.x = EXIT_W[0] + 2;
  P.y = EXIT_W[1];
  for (const n of G.npcs) {
    n.key = null;
    n.path = [];
  }
  log(`2년이 흘렀다. 중앙주 연방 기관에서 2단계를 익혔다. 이제 1단계로 굳힌 부위를 살로 되돌릴 수 있다 (2단계 되돌리기).${P.title === '기사 후보' ? ' 기사 후보 증표를 받았다.' : ''}`);
  log('돌아온 엠버리는 더 가난해졌다. 흙은 한 줌도 늘지 않았다. 사람들은 2년 전과 똑같은 얼굴로 똑같은 일을 한다. 아무도 늙지 않으니까.');
}

export function judgmentEvening(day: number, minute: number) {
  if (day !== JDAY || minute !== 19 * 60 || !P.registered) return;
  if (inPrologue()) goldNight();
  else goldEvening();
}
