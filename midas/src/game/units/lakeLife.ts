// 호수와 해자의 생물: 상어·큰문어(다리 둘)·개구리 짐승·돌고래·수달, 그리고 물 재질 뒤틀린 자.
// 요정의 심연 호수와 영주 성 해자는 따로 떨어진 물이라, 물마다 정해 둔 수만큼 따로 채운다.
//
// 규칙
//   1. 호수 생물은 호수(LAKE) 칸만 다닌다. 뭍으로는 한 칸도 나오지 않는다 (inLake로만 걷는다).
//   2. 주인공이 물에 들어와 헤엄칠 때만 사나운 것들이 덤빈다. 물가에 서 있으면 싸움이 나지 않는다
//      (태도: units/awareness.ts attitudeOf, 싸움 중 뭍으로 올라서면 끝: combat/combat.ts checkEnd).
//   3. 헤엄치면 기력이 든다. 기력이 바닥나면 물살에 떠밀려 가까운 물가로 끌려 나온다 (stepSwim).
//
// 설정: 상어·큰문어·개구리 짐승·돌고래·수달은 알둥지 기둥이 빚어 낸 생물이 달아나 야생이 된 것이다.
// 짐승은 미다스를 받지 않았으므로 빛나지 않는다. 물 재질 뒤틀린 자만 본능으로 잠깐 번쩍인다 (57번).

import { chance, rpick } from '../core/random';
import { G } from '../core/state';
import type { Foe, Pos } from '../core/types';
import { H, I, W, lakeShoreT, moatCells, tile } from '../map/map';
import { LAKE } from '../map/tiles';
import { D8, cheb } from '../map/path';
import { P } from '../player/player';
import { drainStamina } from '../player/stamina';
import { log } from '../ui/log';
import { attachWildTwistedLife } from '../village/lifeStories';
import { face } from './awareness';
import { MAT_COLOR } from './people';
import { foeAttack } from '../combat/fieldCombat';
import { stepToward } from './foes';

/** (x, y)가 호수 물인지 */
export const inLake = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && tile[I(x, y)] === LAKE;

/** 주인공이 지금 호수에서 헤엄치는 중인지 */
export const playerSwimming = () => !P.gone && inLake(P.x, P.y);

/** 호수 생물인지 (뒤틀린 자도 aquatic이면 호수 생물) */
export const AQUATIC_KINDS = new Set<Foe['kind']>(['shark', 'kraken', 'tentacle', 'frogfolk', 'dolphin', 'otter']);

// ───────── 호수 칸 ─────────

/** 물 하나(호수 또는 해자)의 칸과 깊은 칸, 채울 생물 수 */
interface Body {
  name: '호수' | '해자';
  cells: Pos[];
  deep: Pos[];
  set: Set<number>;
  /** 종류별 수 [상어, 개구리 짐승, 돌고래, 수달] */
  counts: [number, number, number, number];
}
let bodies: Body[] | null = null;
/** 물마다 칸을 나눈다 (처음 부를 때 한 번 센다) */
function bodiesT(): Body[] {
  if (!bodies) {
    const lake: Body = { name: '호수', cells: [], deep: [], set: new Set(), counts: [2, 3, 2, 2] };
    const moat: Body = { name: '해자', cells: [], deep: [], set: new Set(), counts: [1, 2, 1, 1] };
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!inLake(x, y)) continue;
        const b = moatCells.has(I(x, y)) ? moat : lake;
        b.cells.push([x, y]);
        b.set.add(I(x, y));
        // 사방 2칸이 다 물이면 깊은 물
        if (inLake(x - 2, y) && inLake(x + 2, y) && inLake(x, y - 2) && inLake(x, y + 2)) b.deep.push([x, y]);
      }
    }
    // 해자는 폭이 좁아 깊은 물이 없다. 둘레 8칸 가운데 물이 가장 많은 칸들(물길이 넓은 모퉁이)을 깊은 물로 본다
    for (const b of [lake, moat]) {
      if (b.deep.length || !b.cells.length) continue;
      const wet = (x: number, y: number) => D8.filter(([dx, dy]) => inLake(x + dx, y + dy)).length;
      const best = Math.max(...b.cells.map(([x, y]) => wet(x, y)));
      b.deep = b.cells.filter(([x, y]) => wet(x, y) >= best);
    }
    bodies = [lake, moat].filter((b) => b.cells.length);
  }
  return bodies;
}

const occupied = (x: number, y: number) => G.foes.some((f) => f.x === x && f.y === y) || (P.x === x && P.y === y);

/** 그 물의 빈 칸 하나. far면 주인공에게서 그만큼 떨어진 칸만 */
function lakeSpot(b: Body, deep: boolean, far = 0): Pos | null {
  const pool = (deep ? b.deep : b.cells).filter(([x, y]) => !occupied(x, y) && (!far || P.gone || cheb({ x, y }, P) >= far));
  return pool.length ? rpick(pool) : null;
}

// ───────── 만들기 ─────────

const facing = () => rpick(D8) as [number, number];

export function makeShark(x: number, y: number): Foe {
  return {
    kind: 'shark', name: '상어', x, y, hp: 14, max: 14, armor: 1, dmg: 4, hit: 0.6, sleep: 0, aggr: false, sight: 7, aquatic: true, facing: facing(),
    desc: '물 위로 등지느러미만 내놓고 도는 상어. 알둥지에서 빚어 낸 것이 달아나 이 호수에 자리를 잡았다고 한다. 물에 들어온 것은 무엇이든 문다.',
  };
}

export function makeKraken(x: number, y: number): Foe {
  return {
    kind: 'kraken', name: '큰문어', x, y, hp: 26, max: 26, armor: 2, dmg: 4, hit: 0.55, sleep: 0, aggr: false, sight: 6, aquatic: true, anchor: [x, y], facing: facing(),
    desc: '호수 깊은 곳에 몸을 묻은 큰문어. 알둥지 현자가 장난삼아 빚었다가 내다 버린 것이라는 말이 있다. 다리 둘이 따로 물을 휘젓는다.',
  };
}

export function makeTentacle(x: number, y: number): Foe {
  return {
    kind: 'tentacle', name: '큰문어 다리', x, y, hp: 8, max: 8, armor: 1, dmg: 3, hit: 0.6, sleep: 0, aggr: false, sight: 5, aquatic: true, anchor: [x, y], move: 0, facing: facing(),
    desc: '물 밖으로 솟은 큰문어의 다리. 몸통이 죽으면 함께 가라앉는다.',
  };
}

export function makeFrogfolk(x: number, y: number): Foe {
  return {
    kind: 'frogfolk', name: '개구리 짐승', x, y, hp: 8, max: 8, armor: 0, dmg: 2, hit: 0.6, sleep: 0, aggr: false, sight: 6, aquatic: true, facing: facing(),
    desc: '사람처럼 두 발로 서는 개구리 모양 짐승. 알둥지 출신이다. 사람 흉내를 내지만 말은 못 하고, 물에 들어온 것에게 혀를 뻗는다.',
  };
}

export function makeDolphin(x: number, y: number): Foe {
  return {
    kind: 'dolphin', name: '돌고래', x, y, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.7, sleep: 0, aggr: false, sight: 8, aquatic: true, attitude: '우호', facing: facing(),
    desc: '사람을 잘 따르는 돌고래. 알둥지에서 짐배를 끌게 빚었다는데 어쩌다 이 호수까지 왔다. 헤엄치는 사람 곁을 따라다니고, 사나운 것이 덤비면 함께 들이받는다.',
  };
}

export function makeOtter(x: number, y: number): Foe {
  return {
    kind: 'otter', name: '수달', x, y, hp: 5, max: 5, armor: 0, dmg: 1, hit: 0.5, sleep: 0, aggr: false, sight: 6, aquatic: true, attitude: '중립', facing: facing(),
    desc: '물 위에 배를 드러내고 떠다니는 수달. 알둥지에서 나온 것이다. 해롭지 않고, 사람이 다가오면 슬쩍 물러난다.',
  };
}

/** 물 재질 뒤틀린 자. 물로 된 갑옷이 몸을 덮었다. 호수 밖으로 나오지 않는다 */
export function makeWaterTwisted(x: number, y: number): Foe {
  const f: Foe = {
    kind: 'tw', name: '뒤틀린 자', mat: '물', color: MAT_COLOR['물'] ?? [90, 160, 220], x, y, hp: 24, max: 24, armor: 2, dmg: 5, hit: 0.55, sleep: 0, aggr: false, sight: 7, aquatic: true, facing: facing(),
    desc: '물 재질로 뒤틀린 자. 온몸이 출렁이는 물 갑옷이라 물속에 서 있으면 어디까지가 몸인지 보이지 않는다. 호수 밖으로는 나오지 않는다.',
    // 본능으로 쓰는 힘이라 모으지 않는다. 쓰는 순간 잠깐 번쩍이고 끝난다 (57번)
    attacks: [
      { n: '물살 후려치기', range: 1, dmg: [4, 6], acc: 80 },
      { n: '물줄기 쏘기', range: 3, dmg: [3, 5], acc: 78 },
      { n: '휘감아 가라앉히기', range: 1, dmg: [3, 5], acc: 75, stun: 0.35 },
    ],
  };
  attachWildTwistedLife(f);
  const ev = f.life?.events[1];
  if (ev) ev.text = '사람 눈을 피해 서쪽 호수로 들어갔다. 그 뒤로 물 밖에 나온 것을 본 사람이 없다.';
  return f;
}

// ───────── 채우기 ─────────

/** 호수 생물을 물마다 정해 둔 수까지 채운다. initial이면 한 번에 다, 아니면 물마다 하루 한 마리씩만 */
export function spawnLakeLife(initial = false) {
  for (const b of bodiesT()) spawnBody(b, initial);
}

function spawnBody(b: Body, initial: boolean) {
  const far = initial ? 0 : 10; // 하루 중에 새로 오는 것은 헤엄치는 주인공 눈앞에 갑자기 나타나지 않는다
  const inBody = (f: Foe) => f.aquatic && b.set.has(I(f.x, f.y));
  const count = (k: Foe['kind']) => G.foes.filter((f) => f.kind === k && inBody(f)).length;
  let added = 0;
  const targets: [Foe['kind'], (x: number, y: number) => Foe, number, boolean][] = [
    ['shark', makeShark, b.counts[0], true],
    ['frogfolk', makeFrogfolk, b.counts[1], false],
    ['dolphin', makeDolphin, b.counts[2], false],
    ['otter', makeOtter, b.counts[3], false],
  ];
  for (const [k, mk, n, deep] of targets) {
    while (count(k) < n && (initial || added < 1)) {
      const p = lakeSpot(b, deep, far) ?? (deep ? lakeSpot(b, false, far) : null);
      if (!p) break;
      G.foes.push(mk(p[0], p[1]));
      added++;
    }
  }
  // 큰문어는 깊은 물 한가운데에 하나, 다리 둘은 몸통 곁에
  if (!count('kraken') && (initial || added < 1)) {
    const deep = b.deep.filter(([x, y]) => !occupied(x, y));
    if (deep.length) {
      // 깊은 물의 한가운데에 가장 가까운 칸
      const cx = deep.reduce((s, p) => s + p[0], 0) / deep.length;
      const cy = deep.reduce((s, p) => s + p[1], 0) / deep.length;
      const [kx, ky] = deep.slice().sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy))[0];
      if (initial || P.gone || cheb({ x: kx, y: ky }, P) >= far) {
        G.foes.push(makeKraken(kx, ky));
        added++;
        for (const [dx, dy] of [[-2, 1], [2, -1], [-2, -1], [2, 1], [0, 2], [0, -2]] as const) {
          if (count('tentacle') >= 2) break;
          if (inLake(kx + dx, ky + dy) && !occupied(kx + dx, ky + dy)) G.foes.push(makeTentacle(kx + dx, ky + dy));
        }
      }
    }
  }
  // 물 재질 뒤틀린 자: 처음에 하나. 죽고 나면 드물게 다시 나타난다
  const hasWaterTw = G.foes.some((f) => f.kind === 'tw' && inBody(f));
  if (!hasWaterTw && (initial || (added < 1 && chance(0.1)))) {
    const p = lakeSpot(b, true, far) ?? lakeSpot(b, false, far); // 좁은 해자는 깊은 칸이 차 있으면 아무 칸에
    if (p) {
      G.foes.push(makeWaterTwisted(p[0], p[1]));
      if (!initial) log(b.name === '해자' ? '성 앞 사람들이 해자 물속에서 사람 모양으로 출렁이는 것을 봤다고 수군댄다.' : '호숫가 사람들이 물속에서 사람 모양으로 출렁이는 것을 봤다고 수군댄다.');
    }
  }
}

// ───────── 움직이기 ─────────

/** 호수 안에서만 한 칸 (anchor가 있으면 그 곁 2칸 안에서만) */
function wander(f: Foe, p: number) {
  if (!chance(p)) return;
  const [dx, dy] = rpick(D8);
  const nx = f.x + dx;
  const ny = f.y + dy;
  if (!inLake(nx, ny) || occupied(nx, ny)) return;
  if (f.anchor && Math.max(Math.abs(nx - f.anchor[0]), Math.abs(ny - f.anchor[1])) > 2) return;
  face(f, dx, dy);
  f.x = nx;
  f.y = ny;
}

/** 호수 칸만 밟고 (tx, ty)로 한 걸음. anchor가 있으면 그 곁 2칸 밖으로는 나가지 않는다 */
function swimToward(f: Foe, tx: number, ty: number) {
  const a = f.anchor;
  stepToward(f, tx, ty, (x, y) => inLake(x, y) && (!a || Math.max(Math.abs(x - a[0]), Math.abs(y - a[1])) <= 2));
}

const removeFoe = (f: Foe) => {
  G.foes = G.foes.filter((x) => x !== f);
  if (G.sel === f) G.sel = null;
};

/** 호수 생물 한 마리의 한 턴 (world.ts에서 f.aquatic이면 updateFoe 대신 부른다) */
export function updateAquatic(f: Foe, tick: number) {
  if (f.sleep > 0) {
    f.sleep--;
    return;
  }
  // 몸통 잃은 다리는 가라앉는다
  // 다리는 제 몸통(닻 자리가 3칸 안인 큰문어)이 죽으면 가라앉는다. 호수와 해자에 큰문어가 하나씩 있다
  if (f.kind === 'tentacle' && !G.foes.some((o) => o.kind === 'kraken' && o.aquatic && (!o.anchor || !f.anchor || Math.max(Math.abs(o.anchor[0] - f.anchor[0]), Math.abs(o.anchor[1] - f.anchor[1])) <= 3))) {
    removeFoe(f);
    return;
  }
  // 어쩌다 뭍에 놓였으면(옛 저장 등) 가장 가까운 물로 돌려놓는다
  if (!inLake(f.x, f.y)) {
    const back = bodiesT().flatMap((b) => b.cells).sort((a, b) => Math.hypot(a[0] - f.x, a[1] - f.y) - Math.hypot(b[0] - f.x, b[1] - f.y))[0];
    if (back) [f.x, f.y] = back;
    return;
  }
  const swim = playerSwimming();
  const d = cheb(f, P);

  // 돌고래: 헤엄치는 주인공 곁을 따라다닌다
  if (f.kind === 'dolphin') {
    if (swim && d <= 8) {
      if (d > 2) swimToward(f, P.x, P.y);
      else wander(f, 0.4);
    } else wander(f, 0.35);
    return;
  }
  // 수달: 해롭지 않다. 사람이 가까이 오면 물러난다
  if (f.kind === 'otter') {
    if (swim && d <= 2) swimToward(f, f.x * 2 - P.x, f.y * 2 - P.y);
    else wander(f, 0.3);
    return;
  }

  // 사나운 것들: 주인공이 물 밖에 있으면 상관하지 않는다
  if (!swim) {
    f.provoked = false;
    wander(f, f.kind === 'shark' ? 0.5 : 0.25);
    return;
  }
  if (f.kind === 'tentacle' || f.kind === 'kraken') {
    // 큰문어는 제자리를 지킨다. 닿는 거리에 오면 휘감는다
    if (d <= 1) foeAttack(f, P);
    else if (d <= f.sight) swimToward(f, P.x, P.y);
    return;
  }
  if (d <= 1) {
    foeAttack(f, P); // 주인공이면 전투가 시작된다
    return;
  }
  if (d <= f.sight || f.provoked) {
    if (f.kind === 'frogfolk' && tick % 2) return; // 개구리 짐승은 상어보다 느리다
    swimToward(f, P.x, P.y);
    return;
  }
  wander(f, 0.3);
}

// ───────── 헤엄치기 ─────────

/** 헤엄치는 중이면 턴마다 기력이 든다. 바닥나면 가까운 물가로 끌려 나온다 (world.ts에서 매 턴) */
export function stepSwim() {
  if (!playerSwimming() || G.paused) return;
  const before = P.stamina;
  if (G.tick % 2 === 0) drainStamina(1);
  if (before > 20 && P.stamina <= 20) log('팔다리가 무거워진다. 물가로 돌아가야 한다.');
  if (P.stamina > 0) return;
  const shore = lakeShoreT
    .filter(([x, y]) => !G.foes.some((f) => f.x === x && f.y === y) && !G.npcs.some((n) => n.x === x && n.y === y))
    .sort((a, b) => cheb({ x: a[0], y: a[1] }, P) - cheb({ x: b[0], y: b[1] }, P))[0];
  if (!shore) return;
  P.x = shore[0];
  P.y = shore[1];
  P.stress = Math.min(100, P.stress + 5);
  log(`힘이 다해 물을 몇 모금 들이켰다. 물살에 떠밀리다 겨우 물가로 기어 나온다.`);
}

/** 주인공이 물에 들어가거나 나올 때 한 줄 (player/actions.ts move) */
export function noteWaterEdge(wasIn: boolean, nowIn: boolean) {
  if (!wasIn && nowIn) log('호수에 몸을 담그고 헤엄친다. 헤엄치는 동안 기력이 든다. 물속의 것들은 물에 들어온 것만 노린다.');
  else if (wasIn && !nowIn) log('물에서 올라섰다. 물속의 것들은 뭍으로 따라오지 못한다.');
}
