// 프롤로그 6장 사건: 같은 반 친구가 뒤틀린다.
//
// 숨어 지낸 지 사흘째 저녁(19:30), 같은 반 아이 하나가 제 집 마당에서 뒤틀린다.
//   - 까닭은 심판 판정을 따른다
//       금      → 빈민층 부모가 목돈을 바라고 손을 내놓으라 했다 (41번). 주인공이 도망친 바로 그 일이다
//       쓸모없음 → 정말 아무것도 아닌지 손가락 하나를 바꿔 보다가
//       그 밖   → 강꾼 일자리를 얻으려고 손을 오므린 돌손으로 굳히다가 (강꾼은 1단계로 굳힌 돌손으로 강물을 떠낸다)
//   - 1단계 변환을 하다 신경을 놓쳐 뒤틀린다. 뒤틀리는 순간에는 온몸이 빛난다 (57번)
//   - 곁에서 팔을 붙잡고 있던 어른 하나가 터져 나온 갑옷에 짓눌려 죽는다. 그 시신은 마당에 남는다 (map/corpses.ts)
//     뒤틀린 아이가 곁에 웅크리고 있는 동안은 아무도 시신을 거두러 오지 못한다
//   - 뒤틀린 아이는 사납지 않다 (28번). 마당을 떠나지 않고 웅크려 있다 (Foe.anchor)
// 다음 날 아침 7시, 남은 식구가 집까지 찾아와 매달린다. "너는 그걸 팔에 달고도 사람으로 살잖아."
//   [먹을 것을 들고 가 본다] → 곁에서 [말 걸기]로 작물을 내밀면 따라온다. 황무지 경계 너머로 데려가면 숨어 산다 (units/foes.ts follow)
//   [헌터를 부르라고 한다]  → 헌터·경비가 사냥한다. 핵을 뽑힌 몸은 갑옷째 남는다
//   [대답하지 않는다]       → 하루 뒤부터 헌터가 찾아낸다
// 뒤틀린 아이 곁에서 이름을 불러 봐도 아무 일도 없다. 아직 먹을 것과 위협밖에 모르는 생존 단계다 (44번: 이름은 4단계부터)

import { J } from '../core/korean';
import { rpick } from '../core/random';
import { G, glowers } from '../core/state';
import { dayOf } from '../core/time';
import type { Foe, Npc } from '../core/types';
import { CB, startCombat } from '../combat/combat';
import { CROP_IDS, CROPS } from '../map/crops';
import { epass } from '../map/map';
import { cheb } from '../map/path';
import { countItem } from '../player/inventory';
import { P, pMonster } from '../player/player';
import { seen } from '../render/screen';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { MAT_COLOR, family, npcDie, removeNpc } from '../units/people';
import { addBond } from '../units/relations';
import { rumor } from '../village/rumor';
import { transferLifeToTwisted } from '../village/lifeStories';
import { friendOf } from './ch4';
import { onCh6VisitEnded } from './ch6';

/** 이 사건이 일어날 날: 숨어 지내기 시작한 날에서 사흘 뒤 (prologue/ch6.ts startHiding이 정한다) */
export function planClassmate() {
  if (G.cmStage === 0) {
    G.cmDay = dayOf() + 3;
    pendingClassmate();
  }
}

/** 숨어 지내기 시작할 때 한 명을 정한다. 옛 저장이거나 친구가 마을을 떠났으면 다시 고른다. */
export function pendingClassmate(): Npc | undefined {
  if (P.story !== 'ch6' || G.cmStage !== 0) return;
  const friend = friendOf();
  const kids = G.students.filter((k) => k !== friend && G.npcs.includes(k) && !k.fugitive && !k.transforming && k.home && !k.home.visitor);
  if (!kids.length) return;
  const kid = kids.find((k) => k.plannedClassmate) ?? kids.find((k) => k.res?.kind === 'gold') ?? rpick(kids);
  kid.plannedClassmate = true;
  return kid;
}

const twistedKid = () => G.foes.find((f) => f.classmate);
const pleader = () => G.npcs.find((n) => n.plead && !n.seekKid && !n.scholar); // seekKid는 클라라의 부모 (claraParents.ts)

/** 매 턴 (world.ts) */
export function classmateTurn(d: number, t: number) {
  if (P.story !== 'ch6' || G.cmDay < 0 || CB || G.paused || P.gone) return;
  if (G.cmStage === 0 && d === G.cmDay && t === 19 * 60 + 30) twist();
  else if (G.cmStage === 1 && d === G.cmDay + 1 && t === 7 * 60) comePlead();
  else if (G.cmStage === 2) {
    const n = pleader();
    if (!n) G.cmStage = 3;
    else if (cheb(n, P) <= 1) plead(n);
    else if (t === 12 * 60) {
      // 한나절 동안 찾지 못하면 돌아간다
      n.plead = false;
      n.key = null;
      G.cmStage = 3;
    }
  }
}

// ───────── 뒤틀림 ─────────

function twist() {
  const kid = pendingClassmate();
  G.cmStage = 3; // 아래에서 일이 성립하면 1로 바꾼다
  if (!kid) return;
  const h = kid.home;
  const kind = kid.res?.kind ?? 'common';
  const mat = kind === 'gold' ? '금' : kind === 'unknown' ? '심판관도 몰랐다는 무언가' : kid.mat || '화강암';
  const col = MAT_COLOR[mat] || [200, 200, 200];
  // 집 문 앞 마당
  const yard: [number, number] = epass(h.door[0], h.door[1] + 1) ? [h.door[0], h.door[1] + 1] : [kid.x, kid.y];
  const adults = family(h).filter((n) => n !== kid && n.job !== '아이' && n.job !== '학생');
  const victim = adults[0];
  const name = kid.name;

  // 까닭
  const why =
    kind === 'gold'
      ? `${victim ? `${J(victim.met ? victim.name : `${name}네 ${victim.job}`, '이', '가')} ${name}의 손목을 붙잡고 손 하나를 금으로 바꾸게 했다` : `${J(name, '이', '가')} 혼자 손 하나를 금으로 바꾸려 했다`}. 손 하나면 빚이 끝난다고 했다.`
      : kind === 'unknown'
        ? `“쓸모없음”이라 적힌 재질이 정말 아무것도 아닌지, ${J(name, '이', '가')} 손가락 하나를 바꿔 보았다.`
        : `${J(name, '이', '가')} 강꾼 일을 얻으려고 손을 오므린 채 돌손으로 굳히려 했다. 강꾼은 그 돌손으로 강물을 떠낸다.`;

  removeNpc(kid);
  const f: Foe = {
    kind: 'tw', name: '뒤틀린 자', mat, x: yard[0], y: yard[1], hp: 30, max: 30, armor: 2, dmg: 4, hit: 0.5, color: col, sleep: 0,
    aggr: false, sight: 5, slow: true, origin: name, originHome: h, born: G.mins, classmate: true, anchor: yard, facing: [0, 1],
    desc: `사흘 전까지 같은 반이던 ${name}. ${J(mat, '이', '가')} 손끝에서부터 뒤틀려 온몸을 덮었다. 마당에 웅크린 채 움직이지 않는다.`,
  };
  G.foes.push(f);
  transferLifeToTwisted(kid, f, why);
  // 뒤틀리는 그 순간에는 온몸이 빛난다 (57번). 건물 밖에서도 보일 만큼
  glowers.push({ n: f, c: col, until: G.mins + 6 });
  G.cmStage = 1;

  // 곁에서 붙잡던 어른이 터져 나온 갑옷에 짓눌린다. 시신은 마당에 남는다
  if (victim) {
    // 뒤틀린 아이 그림(32픽셀)에 가리지 않게 한 칸 아래 (막혔으면 옆)
    const spots: [number, number][] = [[yard[0], yard[1] + 1], [yard[0] + 1, yard[1] + 1], [yard[0] - 1, yard[1] + 1], [yard[0] + 1, yard[1]]];
    [victim.x, victim.y] = spots.find(([x, y]) => epass(x, y)) ?? [yard[0], yard[1]];
    npcDie(victim, `뒤틀리는 ${name}의 갑옷에 짓눌려`);
  }

  const near = seen(f.x, f.y) || cheb(P, f) <= 12;
  say('나레이션', near
    ? `${name}네 마당에서 ${mat === '금' ? '금빛' : '빛'}이 솟는다. 손끝이 아니다. 온몸이다. 비명이 한 번 나고 끊긴다.`
    : `마을 쪽 하늘이 한순간 ${mat === '금' ? '금빛' : '낯선 빛'}으로 물들었다가 꺼진다. 손가락 하나를 바꾸는 빛이 아니다. 온몸이 빛날 때의 빛이다.`);
  say('나레이션', why);
  const vName = victim ? (victim.met ? victim.name : `${name}네 ${victim.job}`) : '';
  say('나레이션', `빛이 꺼진 자리에 ${mat} 갑옷을 두른 것이 웅크려 있다. 같은 반이던 ${name}이다.${victim ? ` 그 발치에 ${J(vName, '이', '가')} 쓰러져 움직이지 않는다.` : ''}`);
  if (P.arm) say('나레이션', `오른팔의 ${J(P.arm.name, '이', '가')} 그쪽으로 머리를 튼다. 같은 것끼리는 안다.`);
  rumor(`${J(name, '이', '가')} 뒤틀렸대. ${kind === 'gold' ? '부모가 손을 내놓으라 했다나.' : kind === 'unknown' ? '쓸모없음이 진짜인지 해 보다가.' : '강꾼 돌손 만들다가.'}${victim ? ` 곁에 있던 ${J(vName, '은', '는')} 그 자리에서 죽었고.` : ''}`);
}

// ───────── 다음 날 아침: 식구가 찾아온다 ─────────

function comePlead() {
  const f = twistedKid();
  if (!f || !f.originHome) {
    G.cmStage = 3;
    return;
  }
  const fam = family(f.originHome);
  const n = fam.find((m) => m.job !== '아이' && m.job !== '학생') ?? fam[0];
  if (!n) {
    G.cmStage = 3;
    return;
  }
  n.plead = true;
  n.met = true;
  n.label = '너를 찾아 집 쪽으로 온다';
  G.cmStage = 2;
  log(`${J(n.name, '이', '가')} 집 쪽으로 걸어온다. ${f.origin}의 식구다. 너를 피하지 않는 사람은 오랜만이다.`);
}

function plead(n: Npc) {
  n.plead = false;
  n.key = null;
  G.cmStage = 3;
  const f = twistedKid();
  if (!f) return;
  const kidName = f.origin!;
  say(n, `“너는 그걸 팔에 달고도 사람처럼 살잖아.”`);
  say(n, `“${J(kidName, '이', '가')}… 마당에서 안 움직여. 밤새 그 자리야. 가까이 가면 고개만 들어. 헌터들이 아직 모르는데, 해 지기 전엔 알 거야.”`);
  choose(`${J(n.name, '이', '가')} 네 소매를 놓지 않는다.`, [
    {
      label: '먹을 것을 들고 가 본다',
      fn: () => {
        addBond(n, 20);
        say('나레이션', `${kidName}네 마당으로 간다. 곁에 서서 [말 걸기]를 하면 거둔 작물을 내밀 수 있다. 먹이를 받으면 따라온다. 서쪽 황무지 경계 너머까지 데려가면 숨어 살 수 있다.`);
        onCh6VisitEnded();
      },
    },
    {
      label: '헌터를 부르라고 한다',
      fn: () => {
        f.hunted = true;
        addBond(n, -10);
        say(n, '“……그래야 마당에 누운 사람을 묻을 수 있겠지.”');
        log(`${J(n.name, '이', '가')} 초소 쪽으로 걸어간다. 돌아보지 않는다.`);
        onCh6VisitEnded();
      },
    },
    {
      label: '대답하지 않는다',
      fn: () => {
        addBond(n, -5);
        log('너는 문을 닫는다. 문 너머에서 한참 동안 발소리가 나지 않는다.');
        onCh6VisitEnded();
      },
    },
  ], n);
}

// ───────── 뒤틀린 아이 곁에서 [말 걸기] (player/actions.ts talk) ─────────

/** 처리했으면 true */
export function classmateTalk(): boolean {
  if (pMonster()) return false;
  const n = pleader();
  if (n && cheb(n, P) <= 1) {
    plead(n);
    return true;
  }
  const f = twistedKid();
  if (!f || f.follow || cheb(f, P) > 1) return false;
  const kidName = f.origin!;
  const crops = CROP_IDS.filter((id) => countItem(P.inv, id) > 0);
  const alreadyFed = f.settled && f.lastVisitMeal === dayOf();
  const opts = (alreadyFed ? [] : crops).map((id) => ({
    label: `${CROPS[id].name} 한 ${J(CROPS[id].unit, '을', '를')} 내민다 (${countItem(P.inv, id)})`,
    fn: () => feed(f, id),
  }));
  if (f.settled) {
    const scene = alreadyFed ? '바위틈에 먹다 남긴 부스러기가 있다. 아이는 배를 바닥에 붙이고 숨을 고른다.'
      : f.lastVisitMeal === undefined ? '돌에 긁히는 소리가 난다. 틈 안쪽에서 아이가 코를 벌름거린다.'
      : '발소리에 갑옷이 돌을 긁는다. 지난번 먹이를 놓았던 자리에 손끝이 나와 있다.';
    opts.push({ label: '조용히 돌아간다', fn: () => {} });
    choose(scene + (!alreadyFed && !crops.length ? ' 주머니를 뒤져도 건넬 작물이 없다.' : ''), opts, `${kidName}의 은신처`);
    return true;
  }
  opts.push({
    label: `“${kidName}.” 이름을 부른다`,
    fn: () => {
      say('나레이션', `${J(kidName, '은', '는')} 고개를 들지 않는다. 이름은 아무것도 열지 못한다. 지금 이것은 먹을 것과 위협밖에 모른다.`);
      say('나레이션', '사람의 말을 되찾는 것은 한참 뒤의 일이다. 그때가 와도 옛 이름은 그것을 사람으로 되돌리지 못한다.');
    },
  });
  opts.push({ label: '여기서 끝낸다 (전투)', fn: () => startCombat([f], '선제공격') });
  opts.push({ label: '그만둔다', fn: () => {} });
  choose(`${J(kidName, '이었던', '였던')} 것이 마당 흙에 이마를 박고 웅크려 있다. ${f.mat} 갑옷 틈으로 숨이 샌다.${crops.length ? '' : ' 내밀 먹을 것이 없다.'}`, opts, `${J(kidName, '이었던', '였던')} 것`);
  return true;
}

function feed(f: Foe, id: string) {
  const st = P.inv.find((it) => it.id === id);
  if (!st || st.n <= 0 || (f.settled && f.lastVisitMeal === dayOf())) return;
  st.n--;
  if (f.settled) {
    f.lastVisitMeal = dayOf();
    say('나레이션', `${J(CROPS[id].name, '을', '를')} 바위 앞에 놓고 한 걸음 물러선다. 갑옷 사이로 손이 나와 먹이를 끌어간다. 안쪽에서 씹는 소리가 난다.`);
    return;
  }
  f.follow = true;
  f.anchor = undefined;
  f.aggr = false;
  f.provoked = false;
  for (const m of family(f.originHome!)) addBond(m, 25);
  say('나레이션', `${J(CROPS[id].name, '을', '를')} 흙 위에 내려놓는다. 갑옷 틈이 벌어지더니 통째로 삼킨다. 그리고 고개를 들어 너를 본다.`);
  if (P.arm) say('나레이션', `오른팔의 ${J(P.arm.name, '이', '가')} 조용하다. 둘은 서로를 한참 본다.`);
  log(`${J(f.origin!, '이었던', '였던')} 것이 너를 따라온다. 헌터 눈에 띄기 전에 서쪽 황무지 경계 너머까지 데려가야 한다.`);
}
