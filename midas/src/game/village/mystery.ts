// 기둥 살해 사건. 등잔주의 하나뿐인 기둥은 심판 몇 달 전 자기 집에서 칼에 찔려 죽었다.
//
// 흐름 (단서는 순서대로 하나씩 열린다):
//   start   심판 날 오후, 영주의 방이 나붙는다 (범인을 아는 자는 알려라)
//   scene   기둥 손자에게 그날 밤 이야기를 듣고 방을 본다 → 보온석 궤짝
//   grudge  오래 산 마을 사람에게 기둥 가문의 옛일을 듣는다 → 보온석 관리인의 딸
//   chisel  장터 상인에게 보온석 관리인이 산 것을 듣는다 → 좁고 긴 정
//   결말    보온석 관리인과 마주한다: 경비대장에게 / 손자에게 / 아무에게도
//   그다음날 아침, 중앙주가 이 일을 "없던 일"로 만든다.
//
// 진실: 보온석 관리인이 저녁에 들이는 보온석 궤짝 안에 숨어 기둥의 방에 들어갔다.
//       궤짝을 방 안까지 들인 것은 기둥 손자 자신이었다. 손자는 몇 해 전 관리인의 딸을 마차로 깔아 죽였고,
//       기둥은 그 일을 돈으로 덮었다.

import { J } from '../core/korean';
import { G } from '../core/state';
import { JDAY, dayOf } from '../core/time';
import type { Npc } from '../core/types';
import { P, pMonster } from '../player/player';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { npcDie, removeNpc, who } from '../units/people';
import { addBond } from '../units/relations';
import { rumor } from './rumor';

const has = (c: string) => G.clues.includes(c);
const alive = (n: Npc | null | undefined) => !!n && G.npcs.includes(n);
const add = (c: string) => {
  if (!has(c)) G.clues.push(c);
};
/** 사건이 열려 있다 (방이 붙었고 아직 결말이 나지 않았다) */
const open = () => has('start') && !G.mysteryEnd;

/** 매 턴 world.ts에서 부른다. d = 며칠째, t = 그날 몇 분째 */
export function mysteryEvents(d: number, t: number) {
  // 심판 날 오후: 영주의 방
  if (d === JDAY && t === 13 * 60 && !has('start')) {
    add('start');
    log('장터 기둥에 영주의 방이 새로 나붙는다. “기둥을 해친 자를 아는 자는 경비대장에게 알려라. 상금 500냥.” 겨울에 붙었던 방 위에 또 한 장이다.');
    rumor('영주가 방을 또 붙였대. 겨울 내내 아무도 못 잡았으면서.');
    rumor('이웃 주 자객 짓이래. 기둥 하나 쓰러뜨리면 그 주는 끝이니까.');
    rumor('교단 짓이라는 사람도 있어. 근데 교단이 기둥을 죽여서 뭘 얻어?');
    rumor('기둥 가문한테 당한 사람이 이 분지에 한둘이야? 범인은 아직 여기 있을지도 몰라.');
    if (!P.gone && !pMonster() && !P.registered)
      say('나레이션', '기둥 어르신이 죽은 지 몇 달이 지났다. 흙은 더 늘지 않는다. 누가 그랬는지 아무도 모른다. 기둥의 집에는 아직 손자가 산다. 거기서부터 물어보자.');
  }
  // 결말 다음 날 아침: 중앙주가 지운다
  if (G.eraseDay >= 0 && d >= G.eraseDay && t === 8 * 60) {
    G.eraseDay = -1;
    add('erased');
    log('중앙주에서 전령이 다녀갔다. 경비대장이 영주의 방을 떼고 새 방을 붙인다. “등잔주 기둥은 병으로 죽었다. 이와 다른 말을 퍼뜨리는 자는 중앙주로 보낸다.”');
    if (G.mysteryEnd === 'told') log('끌려간 보온석 관리인이 어디로 갔는지는 어느 장부에도 없다. 상금 이야기는 아무도 꺼내지 않는다.');
    log('범인이 누구였든, 위에서는 그런 일이 처음부터 없었던 것으로 하고 싶어 한다.');
    rumor('이상하지. 어제랑 똑같은 아침인데, 뭔가 하나가 지워진 것 같아.');
    rumor('기둥은 병으로 죽은 거래. 장부에 그렇게 적혔대. 칼 맞은 걸 본 사람이 몇인데.');
  }
}

/** 현재 목표 한 줄 (사건이 열려 있지 않으면 null) */
export function mysteryObjective(): string | null {
  if (!open()) return null;
  if (!has('scene')) return alive(G.heir) ? '기둥을 죽인 자를 찾아라 (기둥의 집, 기둥 손자에게 묻기)' : '기둥을 죽인 자를 찾아라 (경비대장에게 그날 밤을 묻기)';
  if (!has('grudge')) return '오래 산 마을 어른에게 기둥 가문의 옛일을 물어라';
  if (!has('chisel')) return '장터 상인에게 보온석 관리인이 겨울에 산 것을 물어라';
  return '보온석 관리인을 찾아가 따져 물어라';
}

/** 사건 단서를 줄 사람에게 말을 걸었을 때. 이 함수가 대화를 맡았으면 true */
export function mysteryTalk(n: Npc): boolean {
  if (!open() || P.gone || pMonster()) return false;

  // ── 1. 그날 밤 (기둥 손자. 손자가 없으면 경비대장) ──
  if (!has('scene') && (n === G.heir || (!alive(G.heir) && n.job === '경비대장'))) {
    n.met = true;
    const isHeir = n === G.heir;
    choose(
      isHeir
        ? '“할아버지 일? 너도 상금이 탐나냐.” 기둥 손자가 너를 위아래로 훑는다. “…좋아. 영주 놈들은 방 한 장 붙이고 끝이었으니까.”'
        : '“그날 밤 일을 묻는 거냐.” 경비대장이 장부를 덮는다. “손자도 없으니 내가 말해주지.”',
      [
        {
          label: '그날 밤 일을 묻는다',
          fn: () => {
            add('scene');
            say(n, '“저녁에 보온석 관리인이 궤짝을 가져왔어. 늘 그랬듯 내가 할아버지 방까지 들였지. 할아버지는 안에서 빗장을 걸고 주무셨어. 아침에 보니 빗장이 풀려 있었고, 할아버지는… 목에 좁고 깊은 구멍이 하나. 영주 사람들은 송곳 같은 칼이라더군.”');
            say('기둥의 방', '침대 머리맡 벽에 검게 마른 피. 창은 사람이 드나들 수 없을 만큼 좁다. 화로 옆 보온석 궤짝은 사람 하나가 웅크려 들어갈 만큼 크다. 궤짝 안쪽 바닥에 흙이 아닌 무언가가 말라붙어 있다.');
            log('단서: 그날 밤 기둥의 방에 들어간 것은 보온석 궤짝뿐이었다. 궤짝은 사람이 들어갈 만큼 크다.');
            if (isHeir) addBond(n, 5);
          },
        },
        { label: '그만둔다', fn: () => {} },
      ],
      n,
    );
    return true;
  }

  // ── 2. 옛일 (오래 산 마을 어른) ──
  const elder = !n.outsider && n.age >= 30 && n !== G.culprit && n !== G.heir && ['농부', '흙꾼', '교사', '상인', '경비병', '헌터'].includes(n.job);
  if (has('scene') && !has('grudge') && elder) {
    n.met = true;
    choose(`${who(n)}에게 보온석 궤짝 이야기를 꺼낸다. ${J(n.name, '이', '가')} 주위를 한 번 둘러본다.`, [
      {
        label: '기둥 가문의 옛일을 묻는다',
        fn: () => {
          add('grudge');
          const k = G.culprit;
          say(n, `“몇 해 전 일이야. 기둥 손자가 마차를 몰다 장터에서 아이 하나를 깔았어. 그 아이가 죽었지. ${k ? k.name : '보온석 관리인'}네 딸이었어. 어르신이 돈으로 덮었고, 경비대장은 장부에 사고라고 적었어. 기둥 가문이 저지른 일은 다 그렇게 덮여. 그 뒤로도 ${k ? k.name : '그 사람'}은 매일 저녁 그 집에 돌을 넣었어. 한 번도 안 빠지고.”`);
          log('단서: 기둥 손자가 몇 해 전 보온석 관리인의 딸을 마차로 깔아 죽였다. 기둥은 그 일을 덮었다.');
          addBond(n, 3);
        },
      },
      { label: '그만둔다', fn: () => {} },
    ], n);
    return true;
  }

  // ── 3. 정 (장터 상인) ──
  if (has('grudge') && !has('chisel') && (n.job === '상인' || n.job === '무역주 상인')) {
    n.met = true;
    add('chisel');
    say(n, '“보온석 관리인? 겨울에 정을 새로 사 갔어. 보온석 쪼개는 거, 폭 좁고 길쭉한 거. 쓰던 건 강에 빠뜨렸다더군. 강에 빠진 건 아무도 못 건지지.”');
    log('단서: 보온석 관리인이 겨울에 쓰던 정을 강에 버리고 새로 샀다. 정은 좁고 길다. 송곳 같은 칼처럼.');
    if (!alive(G.culprit)) culpritGone();
    return true;
  }

  // ── 4. 범인과 마주한다 ──
  if (has('chisel') && n === G.culprit) {
    n.met = true;
    confront(n);
    return true;
  }
  return false;
}

/** 범인이 사건이 풀리기 전에 죽거나 떠났다 */
function culpritGone() {
  G.mysteryEnd = 'gone';
  G.eraseDay = dayOf() + 1;
  log('보온석 관리인은 이미 등잔주에 없다. 물어볼 사람이 사라졌다. 진실은 그 사람과 함께 묻혔다.');
}

/** 매 턴: 마지막 단서를 쥔 뒤 범인이 사라졌는지 */
export function checkCulprit() {
  if (open() && has('chisel') && !alive(G.culprit)) culpritGone();
}

function confront(k: Npc) {
  say(k, `${J(k.name, '이', '가')} 보온석 바구니를 내려놓는다. 오래 너를 본다. “…정 얘기까지 들었구나.”`);
  say(k, '“궤짝엔 내가 들어가 있었다. 들인 건 그 손자 놈이야. 제 손으로. 내 딸을 깔아 죽인 그 손으로.” 손이 떨리지 않는다. “어르신이 죽으면 등잔주가 끝난다는 거, 나도 알았다. 흙은 남아도 더는 늘지 않지. 그래도 했다. 그 집은 매일 저녁 따뜻했거든.”');
  choose('“날 넘길 거냐.”', [
    {
      label: '경비대장에게 넘긴다 (영주의 상금)',
      fn: () => {
        G.mysteryEnd = 'told';
        G.eraseDay = dayOf() + 1;
        G.money += 100;
        removeNpc(k);
        log(`경비병들이 ${J(k.name, '을', '를')} 초소로 끌고 간다. ${J(k.name, '은', '는')} 저항하지 않는다.`);
        log('경비대장이 100냥을 내민다. “나머지는 중앙주에서 확인이 내려오면 준다.”');
        rumor(`${J(k.name, '이', '가')} 기둥을 죽였대. ${J(P.name, '이', '가')} 알아냈다나.`);
      },
    },
    {
      label: '기둥 손자에게 알린다',
      fn: () => {
        G.mysteryEnd = 'revenge';
        G.eraseDay = dayOf() + 1;
        G.money += 200;
        if (alive(G.heir)) {
          addBond(G.heir, 30);
          log(`기둥 손자가 말없이 200냥을 쥐여준다. 그날 밤, ${J(k.name, '이', '가')} 보온석 창고 앞에서 칼에 찔린 채 발견된다.`);
          npcDie(k, '기둥 가문의 칼에');
          rumor('보온석 관리인이 죽었대. 누가 그랬는지는 다들 알아. 아무도 말을 안 할 뿐이지.');
          rumor('기둥이 죽어도 기둥 가문은 법 위에 있어. 경비대장은 장부도 안 펴더라.');
        } else {
          log('손자는 이미 없다. 들어줄 사람이 없는 말이 목에 걸린다.');
          G.money -= 200;
          G.mysteryEnd = 'silent';
        }
      },
    },
    {
      label: '아무에게도 말하지 않는다',
      fn: () => {
        G.mysteryEnd = 'silent';
        G.eraseDay = dayOf() + 1;
        addBond(k, 40);
        log(`${J(k.name, '이', '가')} 고개를 끄덕이고 바구니를 다시 든다. “고맙다는 말은 안 하마.” 오늘 저녁에도 집집마다 돌이 들어갈 것이다.`);
      },
    },
  ], k);
}
