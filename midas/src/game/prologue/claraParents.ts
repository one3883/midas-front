// 프롤로그 6장 사건: 클라라의 부모가 찾아온다 (prologue.md "6~10장 이어지는 이야기" 6장).
//
// 심판 날 밤 클라라는 창문을 깨고 주인공을 따라 나간 뒤로 집에 돌아오지 않았다. 지금은 주인공의 오른팔에 묶여 있다(5장).
// 부모는 딸이 어디 갔는지 모른다. 그날 밤 둘이 함께 뛰어가는 걸 봤다는 말만 들었다.
// 숨어 지낸 지 닷새째 아침 8시, 클라라네 어른 하나가 주인공을 찾아온다 (같은 반 친구 사건의 사흘째 저녁·나흘째 아침과 겹치지 않게).
//   [모른다고 한다]   → 돌아간다. 딸은 여전히 행방불명이다
//   [오른팔을 보여 준다] → 손목에 감긴 머리끈을 알아본다. 딸 몫이라며 먹을 것을 두고 간다. 아무에게도 말하지 않는다
//   [대답하지 않는다] → 문을 닫는다
// 정오까지 주인공을 찾지 못하면 그냥 돌아간다 (주인공이 보지 못했으니 기록도 없다).
//
// 걸어오는 것은 classmate.ts와 같은 Npc.plead(npcAI.ts pursue)를 쓰고, Npc.seekKid로 그 사건의 식구와 가른다.
// 비밀: 부모가 딸의 일을 알게 되어도 소문을 만들지 않는다 (AGENTS.md 체크리스트 4).

import { J } from '../core/korean';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Npc } from '../core/types';
import { CB } from '../combat/combat';
import { cheb } from '../map/path';
import { receive } from '../player/pickup';
import { P, pMonster } from '../player/player';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { family } from '../units/people';
import { addBond } from '../units/relations';
import { addLifeEvent } from '../village/lifeStories';
import { FRIEND_NAME, friendOf } from './ch4';
import { onCh6VisitEnded } from './ch6';

/** 숨어 지내기 시작한 날로부터 며칠 뒤에 오나 */
const VISIT_AFTER = 5;
const VISIT_AT = 8 * 60;
const GIVE_UP_AT = 12 * 60;

/** 숨어 지내기 시작할 때 한 번 (prologue/ch6.ts startHiding) */
export function planClaraParents() {
  if (G.claraStage === 0) G.claraDay = dayOf() + VISIT_AFTER;
}

/** 찾아오는 어른: 클라라네 집 어른 가운데 첫째 */
function claraParent(): Npc | undefined {
  const home = friendOf()?.home;
  if (!home || home === P.home) return;
  return family(home).find((m) => m.job !== '아이' && m.job !== '학생');
}

const seeker = () => G.npcs.find((n) => n.seekKid);
const kidName = () => P.arm?.name ?? friendOf()?.name ?? FRIEND_NAME;

/** 매 턴 (prologue/ch6.ts hiddenLifeTurn) */
export function claraParentsTurn(d: number, t: number) {
  if (P.story !== 'ch6' || G.claraDay < 0 || CB || G.paused || P.gone) return;
  if (G.claraStage === 0 && d === G.claraDay && t === VISIT_AT) comeLooking();
  else if (G.claraStage === 1) {
    const n = seeker();
    if (!n) G.claraStage = 2;
    else if (cheb(n, P) <= 1 && !pMonster()) ask(n);
    else if (t === GIVE_UP_AT) leave(n);
  }
}

function comeLooking() {
  const n = claraParent();
  if (!n || !P.arm) {
    G.claraStage = 2;
    return;
  }
  n.plead = true;
  n.seekKid = true;
  n.met = true;
  n.label = `${kidName()}를 찾아 너에게 온다`;
  G.claraStage = 1;
}

function leave(n: Npc) {
  n.plead = false;
  n.seekKid = false;
  n.key = null;
  n.label = undefined;
  G.claraStage = 2;
}

/** 처리했으면 true (player/actions.ts talk: 다가온 어른에게 먼저 말을 걸었을 때) */
export function claraParentsTalk(): boolean {
  const n = seeker();
  if (!n || G.claraStage !== 1 || cheb(n, P) > 1 || pMonster()) return false;
  ask(n);
  return true;
}

function ask(n: Npc) {
  leave(n);
  const kid = kidName();
  say(n, `“${J(kid, '을', '를')} 못 봤니? 심판 날 밤에 창문을 깨고 나간 뒤로 안 들어왔어.”`);
  say(n, '“너랑 같이 뛰어가는 걸 봤다는 사람이 있어. 그 뒤로 아무도 못 봤대. 헌터들한테 물어도 모른다고만 하고.”');
  say('나레이션', `소매 속에서 오른팔이 꿈틀댄다. ${J(kid, '이', '가')} 그 목소리 쪽으로 머리를 튼다.`);
  choose(`${J(n.name, '이', '가')} 대답을 기다린다. 눈 밑이 검다.`, [
    {
      label: '모른다고 한다',
      fn: () => {
        addBond(n, -3);
        say(n, '“……그래. 혹시 보면 집에 오라고 해 줘. 혼내지 않는다고.”');
        log(`${J(n.name, '이', '가')} 돌아간다. 오른팔이 한참 동안 그쪽을 향해 있다.`);
        addLifeEvent(n, `${J(kid, '을', '를')} 찾아 ${P.name}에게 물었지만 모른다는 말만 들었다.`, 'missingKid');
        onCh6VisitEnded();
      },
    },
    {
      label: '오른팔을 보여 준다',
      fn: () => {
        addBond(n, 15);
        say('나레이션', `소매를 걷는다. 팔꿈치 아래로 갑옷이 엉겨 있다. 그 손목에 낡은 머리끈 하나가 감겨 있다. ${J(kid, '이', '가')} 늘 하던 것이다.`);
        say(n, '“…….”');
        say(n, `“그 끈, 내가 사 준 거야.” ${J(n.name, '은', '는')} 손을 뻗었다가 거둔다. “먹기는 하니?”`);
        say('나레이션', '날마다 먹인다고 말한다. 모자라면 내 살을 문다는 말은 하지 않는다.');
        say(n, '“아무한테도 말 안 할게. 헌터가 알면 너도, 그 애도 끝이니까.” 품에서 무 두 뿌리를 꺼내 내민다. “그 애 몫이야.”');
        receive('basinRadish', 2);
        log(`분지무 두 뿌리를 받았다. ${J(n.name, '이', '가')} 몇 번이나 돌아보며 간다.`);
        addLifeEvent(n, `${P.name}의 오른팔에서 ${kid}의 머리끈을 보았다. 아무에게도 말하지 않기로 했다.`, 'missingKid');
        onCh6VisitEnded();
      },
    },
    {
      label: '대답하지 않는다',
      fn: () => {
        addBond(n, -6);
        log('너는 문을 닫는다. 문 너머에서 한참 동안 발소리가 나지 않는다. 오른팔이 문 쪽으로 뻗는 것을 왼손으로 누른다.');
        addLifeEvent(n, `${J(kid, '을', '를')} 찾아 ${P.name}에게 갔지만 문이 닫혔다.`, 'missingKid');
        onCh6VisitEnded();
      },
    },
  ], n);
}
