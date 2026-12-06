// 적: 들개, 뒤틀린 자, 도적, 이름 없는 무리.
// 지도 위에서 움직이고, 사람에게 다가가 공격한다.

import { J } from '../core/korean';
import { eventRandom, chance, rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { Foe, Person } from '../core/types';
import { EXIT_W, epass, wasteT } from '../map/map';
import { D8, cheb } from '../map/path';
import { foeAttack } from '../combat/fieldCombat';
import { P, humans, pMonster } from '../player/player';
import { seen } from '../render/screen';
import { log } from '../ui/log';
import { rumor } from '../village/rumor';
import { face } from './awareness';
import { MAT_COLOR } from './people';
import { attachBanditLife, attachWildTwistedLife } from '../village/lifeStories';
import { dogAtCorpse, rottingCorpse } from '../map/corpses';

/** 뒤틀린 자 종류: [재질, 색, 뒤틀린 부위, 생김새]. 재질과 부위에 따라 모습이 다르다 */
export const TW_MATS: [string, number[], string, string][] = [
  ['화강암', [170, 170, 165], '팔', '바위 팔 하나가 몸통만큼 부풀어 땅에 끌린다'],
  ['기름', [90, 80, 60], '등', '등에서 미끄러운 촉수가 여럿 돋아 꿈틀거린다'],
  ['소금', [235, 235, 225], '다리', '허옇게 갈라진 다리 넷으로 기어 다닌다'],
  ['진흙', [150, 105, 70], '머리', '머리가 진흙 덩어리로 부풀어 얼굴이 없다'],
  ['뼈', [225, 215, 190], '갈비', '갈비뼈가 바깥으로 뻗어 우리처럼 몸을 감쌌다'],
];

// ───────── 나타나기 ─────────

export function spawnDogs() {
  const c = 2 + (eventRandom() < 0.4 ? 1 : 0);
  for (let k = 0; k < c; k++) {
    G.foes.push({ kind: 'dog', name: '들개', x: k % 2, y: EXIT_W[1] - 2 + k * 2, hp: 4, max: 4, armor: 0, dmg: 2, hit: 0.4, sleep: 0, aggr: true, sight: 10, facing: [1, 0], desc: '황무지에서 내려온 굶주린 들개. 몇 마리가 한 무리로 다닌다.' });
  }
}

export function spawnTwisted() {
  const [m, c, part, desc] = rpick(TW_MATS);
  const pos = rpick(wasteT);
  const tw: Foe = { kind: 'tw', name: '뒤틀린 자', mat: m, x: pos[0], y: pos[1], hp: 40, max: 40, armor: 2, dmg: 4, hit: 0.55, color: c, sleep: 0, aggr: chance(0.55), sight: 6, slow: true, facing: rpick(D8) as [number, number], desc: `${J(m, '이', '가')} ${part}에서 뒤틀린 자. ${desc}.` };
  attachWildTwistedLife(tw);
  G.foes.push(tw);
  log('서쪽 황무지에 뒤틀린 자가 어슬렁거린다는 말이 돈다. 헌터들이 채비를 한다.');
}

export function spawnBandits() {
  for (let k = 0; k < 3; k++) {
    const b: Foe = { leaveAt: G.mins + 240, kind: 'bandit', name: '도적', x: 2 + k, y: EXIT_W[1] - 2 + k, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.55, sleep: 0, aggr: true, sight: 12, facing: [1, 0], desc: '상단을 노리고 길목에 숨어 있던 도적. 칼과 돌팔매를 들었다.' };
    attachBanditLife(b);
    G.foes.push(b);
  }
  G.foes.push(wandBandit(2, EXIT_W[1], G.mins + 240));
  log('서쪽 길목 바위 뒤에서 도적들이 뛰쳐나온다. 상단을 노린다.');
}

/**
 * 번개 지팡이 도적 (새 적): 훔친 희귀 유물로 3칸 밖에서 번개를 쏜다. 번개는 세 번뿐이고, 다 쓰면 단검.
 * 유물은 변환이 아니라서 쏘아도 빛이 나지 않는다.
 */
export function wandBandit(x: number, y: number, leaveAt?: number): Foe {
  const b: Foe = { leaveAt, kind: 'wandbandit', name: '번개 지팡이 도적', x, y, hp: 10, max: 10, armor: 0, dmg: 3, hit: 0.5, sleep: 0, aggr: true, sight: 12, facing: [1, 0], charges: 3, desc: '도적 무리의 우두머리. 어디서 훔쳤는지 모를 번개 지팡이(희귀 유물)를 들었다. 거리를 두고 쏜다.' };
  attachBanditLife(b);
  return b;
}

/**
 * 여섯다리 짐승 무리 (새 적): 알둥지 기둥이 빚다 버린 생물. 낮에 서쪽 황무지에서 풀뿌리를 캔다.
 * 경계 태도라 먼저 덤비지 않고 사람을 피한다. 하나를 건드리면 무리가 함께 싸운다. 빠르다.
 */
export function spawnHerd() {
  if (G.foes.some((f) => f.kind === 'sixleg')) return;
  const [cx, cy] = rpick(wasteT);
  const c = 2 + (chance(0.5) ? 1 : 0);
  for (let k = 0; k < c; k++) {
    G.foes.push(sixleg(Math.max(0, Math.min(6, cx + (k % 2))), cy + k));
  }
  log('서쪽 황무지에 여섯다리 짐승 무리가 내려와 풀뿌리를 캔다. 건드리지 않으면 덤비지 않는다고 한다.');
}

export function sixleg(x: number, y: number): Foe {
  return { kind: 'sixleg', name: '여섯다리 짐승', x, y, hp: 14, max: 14, armor: 1, dmg: 3, hit: 0.5, sleep: 0, aggr: false, sight: 5, color: [150, 120, 90], facing: rpick(D8) as [number, number], desc: '알둥지 기둥이 빚다 버린 여섯 다리 짐승. 무리 지어 다니며 사람을 경계한다. 건드리면 무리가 함께 덤빈다.' };
}

/** 이름 없는 무리 (4단계 뒤틀린 자 셋). 플레이어가 뒤틀린 뒤 곁에 있게 된다 */
export function spawnNameless() {
  if (G.foes.some((f) => f.nameless)) return;
  const mats = ['진흙', '뼈', '잿가루'];
  for (let k = 0; k < 3; k++) {
    const m = mats[k];
    const nl: Foe = { kind: 'tw', name: '이름 없는 자', mat: m, x: 1 + k, y: 29 + k, hp: 26, max: 26, armor: 2, dmg: 4, hit: 0.5, color: MAT_COLOR[m], sleep: 0, aggr: false, sight: 0, slow: true, settled: true, hidden: true, nameless: true, desc: `사람의 머리를 되찾은 뒤틀린 자. ${J(m, '이', '가')} 몸을 덮었다. 옛 이름은 묻지 않는다.` };
    attachWildTwistedLife(nl);
    G.foes.push(nl);
  }
}

// ───────── 움직이기 ─────────

/** 8방향 중 (tx, ty)에 가장 가까워지는 칸으로 한 걸음 (다른 적·플레이어 자리는 피한다) */
export function stepToward(o: Foe, tx: number, ty: number, pf: (x: number, y: number) => boolean) {
  let best: [number, number] | null = null;
  let bd = 1e9;
  for (const [dx, dy] of D8) {
    const nx = o.x + dx;
    const ny = o.y + dy;
    if (!pf(nx, ny)) continue;
    if (G.foes.some((f) => f !== o && f.x === nx && f.y === ny)) continue;
    if (nx === P.x && ny === P.y) continue;
    const d = Math.hypot(tx - nx, ty - ny);
    if (d < bd) {
      bd = d;
      best = [nx, ny];
    }
  }
  if (best) {
    face(o, best[0] - o.x, best[1] - o.y);
    o.x = best[0];
    o.y = best[1];
  }
}

const removeFoe = (f: Foe) => {
  G.foes = G.foes.filter((x) => x !== f);
};

/** 적 하나의 한 턴 */
export function updateFoe(f: Foe, tick: number) {
  // 잠든 적
  if (f.sleep > 0) {
    f.sleep--;
    if (f.sleep === 0 && seen(f.x, f.y)) log(`${J(f.name, '이', '가')} 잠에서 깨어난다.`);
    return;
  }
  // 다친 뒤틀린 자는 가끔 황무지로 달아난다
  if (f.kind === 'tw' && !f.origin && !f.nameless && f.hp < f.max * 0.4 && chance(0.04)) {
    removeFoe(f);
    G.twDeadDay = dayOf();
    if (G.sel === f) G.sel = null;
    log('상처 입은 뒤틀린 자가 황무지 깊은 곳으로 달아났다. 헌터들은 빈손으로 돌아온다.');
    return;
  }
  if (f.slow && tick % 2) return; // 느린 적은 두 턴에 한 번 움직인다

  // 플레이어가 먹이를 줘서 따라오는 뒤틀린 자 → 황무지 경계를 넘으면 숨어 산다
  if (f.follow) {
    if (cheb(f, P) > 1) stepToward(f, P.x, P.y, epass);
    if (f.x < 7) {
      f.follow = false;
      f.settled = true;
      f.hidden = true;
      f.aggr = false;
      log(`황무지 경계를 넘자 ${J(f.origin!, '이었던', '였던')} 것이 걸음을 멈춘다. 너를 한 번 돌아보고, 바위 틈으로 기어 들어간다.`);
      if (f.classmate) {
        f.desc = `${f.origin}의 ${f.mat} 갑옷이 바위틈에 보인다. 몸을 접고 숨을 고른다.`;
        log('바위틈 자리를 눈에 담아 둔다. 거둔 작물을 가지고 돌아와 곁에서 [말 걸기]로 먹이를 줄 수 있다.');
      }
      rumor(`${J(f.origin!, '은', '는')} 황무지로 갔대. 누가 데려갔다는데, 모르는 척해.`);
    }
    return;
  }
  // 숨어 사는 것은 황무지 안에서만 조금씩 움직인다
  if (f.settled) {
    if (f.classmate) return; // 데려다준 바위틈에서 다시 만난다
    if (chance(0.3)) {
      const [dx, dy] = rpick(D8);
      if (epass(f.x + dx, f.y + dy) && f.x + dx < 7) {
        face(f, dx, dy);
        f.x += dx;
        f.y += dy;
      }
    }
    return;
  }
  // 아침이 된 들개, 달아나는 적, 떠날 시간이 된 도적 → 서쪽으로 빠져나간다
  const h = hourOf();
  if ((f.kind === 'dog' && h >= 5 && h < 12) || (f.kind === 'sixleg' && (h >= 19 || h < 6)) || f.fleeing || (f.leaveAt && G.mins >= f.leaveAt)) {
    stepToward(f, -3, f.y, epass);
    if (f.x <= 0) removeFoe(f);
    return;
  }
  // 제자리에 웅크린 것 (마당의 뒤틀린 반 친구): 건드리지 않으면 곁(2칸)을 떠나지 않고, 사람을 피하지도 않는다
  if (f.anchor && !f.aggr && !f.provoked) {
    if (chance(0.25)) {
      const [dx, dy] = rpick(D8);
      const [ax, ay] = f.anchor;
      if (epass(f.x + dx, f.y + dy) && Math.max(Math.abs(f.x + dx - ax), Math.abs(f.y + dy - ay)) <= 2 && !(f.x + dx === P.x && f.y + dy === P.y)) {
        face(f, dx, dy);
        f.x += dx;
        f.y += dy;
      }
    }
    return;
  }
  // 시야 안에서 가장 가까운 사람
  let tgt: Person | null = null;
  let bd = 1e9;
  for (const t of humans()) {
    if (t.isPlayer && pMonster() && f.kind === 'tw') continue; // 뒤틀린 자끼리는 건드리지 않는다
    const d = cheb(f, t);
    if (d <= f.sight && d < bd) {
      bd = d;
      tgt = t;
    }
  }
  if (tgt && (f.aggr || f.provoked)) {
    // 사나운 적: 붙어 있으면 공격, 아니면 다가간다
    if (bd <= 1) foeAttack(f, tgt);
    else stepToward(f, tgt.x, tgt.y, epass);
  } else if (tgt && bd <= 3) {
    // 순한 적: 사람이 가까우면 반대쪽으로 피한다
    stepToward(f, f.x * 2 - tgt.x, f.y * 2 - tgt.y, epass);
  } else {
    // 아무도 없으면 어슬렁거린다
    if (f.kind === 'dog') {
      // 썩는 냄새가 나면 그 시체로 간다
      const c = rottingCorpse();
      if (c && dogAtCorpse(f)) return;
      if (c) stepToward(f, c.x, c.y, epass);
      else stepToward(f, 9 + eventRandom() * 10, EXIT_W[1] + (eventRandom() * 8 - 4), epass);
    }
    else if (f.kind === 'bandit' || f.kind === 'wandbandit') stepToward(f, 12, EXIT_W[1], epass);
    else if (chance(0.5)) {
      const [dx, dy] = rpick(D8);
      if (epass(f.x + dx, f.y + dy) && (f.origin || f.x + dx < 9)) {
        face(f, dx, dy);
        f.x += dx;
        f.y += dy;
      }
    }
  }
}
