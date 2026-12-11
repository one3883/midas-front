// 프롤로그 7장: 떠돌이 학자 (prologue.md "6~10장 이어지는 이야기").
//
// 오른팔이 작물로는 허기를 못 채워 주인공의 살을 갉기 시작한다(ch6.ts armDay, P.arm.bites).
// 갉힌 밤이 SCHOLAR_AFTER_BITES번 쌓이면, 먹을 것을 찾아 성 밖을 다니는 주인공 앞에 낯선 사람이 나타난다.
// 스스로 "뒤틀린 것을 들여다보는 학자"라 한다. 팔을 보고도 물러서지 않는다.
// 숲의 왕의 핵을 가져오면 사람 마음을 키우는 약(세계관 62번)을 달여 주겠다고 한다.
//
// 학자의 정체: 십자회의 단 하나뿐인 현자. 이 마을을 영주에게서 되찾으려는 반란자이고, 들키면 죽을 것을 만들어 낸다.
// 재질은 정하지 않았다. 화면과 대사에 정체를 드러내지 않는다(이름도 "떠돌이 학자"로만 쓴다).
// 사는 곳: 영주 소유 빈집 하나를 사서 든다(lodging.ts lordHouseForSale). 그 집 별칭은 "떠돌이 학자의 집".
//   빈집이 없으면 아무도 살지 않는 집, 그것도 없으면 정거장 숙소에 짐을 푼다.
//
// 진행 (G.scholarStage): 0 아직 → 1 다가오는 중 → 2 거래함(숲의 왕의 핵을 구하는 중). 핵을 건네고 약을 받는 것은 다음 단계에서 잇는다.
// NPC 하나를 직접 만든다. mk()는 난수로 생김새·성향을 뽑으므로 쓰지 않는다(체크리스트 1: 난수 순서를 밀지 않는다).

import { J } from '../core/korean';
import { G } from '../core/state';
import type { Building, Npc } from '../core/types';
import { CB } from '../combat/combat';
import { epass, houses, indoor, inWalls, lodgeH, lordH } from '../map/map';
import { cheb } from '../map/path';
import { countItem } from '../player/inventory';
import { P, pMonster } from '../player/player';
import { LORD_HOUSE_PRICE } from '../rules/lodging';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { makeBody } from '../units/body';
import { FOREST_KING_CORE, ensureForestKing } from '../units/forestKing';
import { family } from '../units/people';
import { addBond } from '../units/relations';
import { addHouseLog, ensureHouseFields } from '../village/farmEconomy';
import { lordHouseForSale } from '../village/lodging';
import { rumor } from '../village/rumor';

/** 살을 갉힌 밤이 이만큼 쌓이면 학자를 만난다 */
export const SCHOLAR_AFTER_BITES = 3;
export const SCHOLAR_NAME = '떠돌이 학자';
export const SCHOLAR_HOUSE = '떠돌이 학자의 집';

export const scholarOf = (): Npc | undefined => G.npcs.find((n) => n.scholar);

/** 학자가 살 집: 영주 소유 빈집 → 아무도 안 사는 집 → 정거장 숙소 */
function scholarHome(): { h: Building; bought: boolean } | null {
  const lord = lordHouseForSale();
  if (lord) return { h: lord, bought: true };
  const empty = houses.find((h) => h !== P.home && !h.visitor && !family(h).length);
  if (empty) return { h: empty, bought: false };
  return lodgeH ? { h: lodgeH, bought: false } : null;
}

/** 주인공 둘레에서 학자가 나타날 바깥 칸 (가까운 칸부터, 난수 없이) */
function spawnSpot(): [number, number] | null {
  for (let r = 5; r <= 9; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = P.x + dx, y = P.y + dy;
        if (epass(x, y) && !indoor(x, y) && !G.npcs.some((n) => n.x === x && n.y === y)) return [x, y];
      }
  return null;
}

function makeScholar(home: Building, x: number, y: number): Npc {
  const n: Npc = {
    id: G.nextId++,
    name: SCHOLAR_NAME,
    gender: 'M',
    portraitSeed: 412061,
    job: '학자',
    home,
    age: 47,
    mat: '알 수 없음',
    tr: { 연방신뢰: 4, 인정: 45, 자기보호: 72, 야망: 88, 의리: 55, 사교성: 40 },
    met: true,
    key: null,
    path: [],
    wait: 0,
    anchor: null,
    glow: false,
    body: makeBody('normal'),
    knots: 0,
    x,
    y,
    scholar: true,
  };
  G.npcs.push(n);
  return n;
}

/** 학자가 집을 얻는다. 영주 빈집이면 집값을 치른다 (공개된 일이라 소문이 난다) */
function settle(n: Npc) {
  const got = scholarHome();
  if (!got) return;
  const { h, bought } = got;
  n.home = h;
  if (h === lodgeH) return;
  ensureHouseFields(h);
  h.householdLabel = SCHOLAR_HOUSE;
  if (bought) {
    h.lordOwned = undefined;
    lordH.money += LORD_HOUSE_PRICE;
    addHouseLog(h, `떠돌이 학자가 영주에게 집값 ${LORD_HOUSE_PRICE}닢을 치르고 들어왔다`);
    rumor(`비어 있던 ${h.name}에 떠돌이 학자가 들었대. 영주한테 집값을 치렀다나 봐. 책 보따리만 잔뜩이래.`);
  } else rumor(`비어 있던 ${h.name}에 떠돌이 학자가 짐을 풀었대.`);
}

/** 매 턴 (prologue/ch6.ts hiddenLifeTurn) */
export function scholarTurn(t: number) {
  if (P.story !== 'ch6' || CB || G.paused || P.gone || !P.arm) return;
  const st = G.scholarStage ?? 0;
  if (st === 0) {
    // 먹을 것을 찾아 성 밖을 다니는 낮에 나타난다
    if ((P.arm.bites ?? 0) < SCHOLAR_AFTER_BITES || t < 7 * 60 || t >= 17 * 60) return;
    if (indoor(P.x, P.y) || inWalls(P.x, P.y) || pMonster()) return;
    const at = spawnSpot();
    if (!at) return;
    const n = makeScholar(lordH, at[0], at[1]);
    settle(n);
    n.plead = true; // 주인공 곁까지 걸어온다 (npcAI.ts pursue)
    n.label = '너의 오른팔을 보며 다가온다';
    G.scholarStage = 1;
    G.scholarId = n.id;
  } else if (st === 1) {
    const n = scholarOf();
    if (!n) G.scholarStage = 0;
    else if (cheb(n, P) <= 1) meet(n);
  }
}

/** 처리했으면 true (player/actions.ts talk) */
export function scholarTalk(): boolean {
  const n = scholarOf();
  if (!n || cheb(n, P) > 1 || pMonster()) return false;
  if (G.scholarStage === 1) {
    meet(n);
    return true;
  }
  if (G.scholarStage === 2) {
    say(n, '“숲의 왕의 핵은? 남서 구릉, 나무집 왼쪽에 따로 솟은 작은 바위산 위다. 계단이 하나 있다.”');
    say(n, '“그동안 곡식이라도 먹여 둬라. 배가 덜 고프면 덜 문다.”');
    return true;
  }
  return false;
}

function meet(n: Npc) {
  n.plead = false;
  n.key = null;
  n.label = undefined;
  G.scholarStage = 2;
  ensureForestKing(); // 쓰러진 지 열흘이 안 됐으면 그대로 둔다
  const kid = P.arm?.name ?? '그것';
  say(n, '“그 팔. 소매로 가려도 냄새는 못 가린다.”');
  say('나레이션', '보통 사람이면 소리를 지르고 경비를 불렀을 것이다. 이 사람은 한 걸음도 물러서지 않는다. 오히려 몸을 숙여 들여다본다.');
  say(n, '“놀라지 마라. 나는 뒤틀린 것을 들여다보는 사람이다. 학자라고 해 두지.”');
  say(n, '“곡식을 먹여도 허기가 가시지 않지? 사람 고기를 바라는 거다. 그대로 두면 네 팔부터 다 먹는다.”');
  say(n, '“그 힘을 독으로 누르는 약은 없다. 대신 그 안에 티끌만큼 남은 사람 마음을 키우는 약은 있다. 그러면 스스로 사람을 해치지 못한다.”');
  say(n, '“재료가 하나 모자라. 남서 구릉, 나무집 왼쪽에 따로 솟은 작은 바위산 위에 뒤틀린 자 하나가 산다. 다들 숲의 왕이라 부르지. 그것의 핵을 가져와라. 약을 달여 주마.”');
  choose(`${J(n.name, '이', '가')} 대답을 기다린다. 오른팔의 ${J(kid, '이', '가')} 그 사람 쪽으로 머리를 들고 있다.`, [
    {
      label: '가져오겠다',
      fn: () => {
        addBond(n, 10);
        say(n, `“좋다. 나는 성 안에 머문다. ${J(SCHOLAR_NAME, '을', '를')} 찾으면 된다.”`);
      },
    },
    {
      label: '왜 도와주는지 묻는다',
      fn: () => {
        say(n, '“뒤틀린 것이 사람 곁에서 산 걸 본 적이 없어서다. 너는 좋은 기록이 될 거다.”');
        say('나레이션', '그 말이 전부는 아닌 것 같다. 그래도 지금은 다른 길이 없다.');
        say(n, `“핵을 가져오면 그때 또 묻든가. 나는 성 안에 머문다. ${J(SCHOLAR_NAME, '을', '를')} 찾으면 된다.”`);
      },
    },
  ], n);
  log('숲의 왕의 핵을 구해 떠돌이 학자에게 가져가야 한다. (남서 구릉, 나무집 왼쪽 작은 바위산)');
}

/** [목표]에 띄울 한 줄 (ui/objective.ts). 해당 없으면 null */
export function scholarObjective(): string | null {
  if (P.story !== 'ch6' || !P.arm) return null;
  const st = G.scholarStage ?? 0;
  if (st === 2 && countItem(P.inv, FOREST_KING_CORE) > 0) return `숲의 왕의 핵을 ${SCHOLAR_HOUSE}으로 가져가라`;
  if (st === 2) return '숲의 왕의 핵을 떠돌이 학자에게 가져가라 (남서 구릉, 나무집 왼쪽 작은 바위산)';
  if (st === 0 && (P.arm.bites ?? 0) >= SCHOLAR_AFTER_BITES) return '곡식으로는 오른팔의 허기가 안 찬다. 먹을 것을 찾아 성 밖을 돌아본다';
  return null;
}
