// 분지 밖 황무지를 걸을 때 마주치는 것들 (밤에 더 자주, 더 위험하게).
// 적대하는 무리는 튀어나오며 플레이어를 보고 있으므로 바로 전투(발견)가 된다.
// 여섯다리 짐승 무리는 경계라서 전투가 되지 않는다. 지나치든 먼저 덮치든 플레이어 마음이다.

import { J } from '../core/korean';
import { eventRandom, chance, rpick } from '../core/random';
import { G } from '../core/state';
import { hourOf } from '../core/time';
import type { Foe, Pos } from '../core/types';
import { epass, inBasin, indoor } from '../map/map';
import { D8 } from '../map/path';
import { P, pMonster } from '../player/player';
import { log } from '../ui/log';
import { face } from '../units/awareness';
import { TW_MATS, makeBear, makeFox, makeSnake, sixleg, wandBandit } from '../units/foes';
import { CB, startCombat } from './combat';

/** 마주칠 무리 하나 */
function encounterGroup(night: boolean): Foe[] {
  const r = eventRandom();
  const g: Foe[] = [];
  if (r < (night ? 0.38 : 0.2)) {
    const c = 2 + (chance(0.4) ? 1 : 0);
    for (let k = 0; k < c; k++) g.push({ kind: 'dog', name: '들개', x: 0, y: 0, hp: 4, max: 4, armor: 0, dmg: 2, hit: 0.4, sleep: 0, aggr: true, sight: 10, desc: '황무지의 굶주린 들개. 몇 마리가 한 무리로 다닌다.' });
  } else if (r < (night ? 0.52 : 0.34)) {
    g.push(makeBear(0, 0));
  } else if (r < (night ? 0.62 : 0.44)) {
    const c = 1 + (chance(0.4) ? 1 : 0);
    for (let k = 0; k < c; k++) g.push(makeSnake(0, 0));
  } else if (r < (night ? 0.72 : 0.56)) {
    const c = 1 + (chance(0.5) ? 1 : 0);
    for (let k = 0; k < c; k++)
      g.push({ kind: 'beast', name: '가시등 도마뱀', x: 0, y: 0, hp: 10, max: 10, armor: 1, dmg: 3, hit: 0.5, sleep: 0, aggr: true, sight: 8, color: [150, 110, 80], desc: '알둥지 기둥이 빚다 버린 생물이 황무지에서 야생화했다. 대륙 생물 도감에도 없는 모양이다.' });
  } else if (r < (night ? 0.78 : 0.74)) {
    if (chance(0.45)) g.push(makeFox(0, 0));
    else {
      const c = 2 + (chance(0.5) ? 1 : 0);
      for (let k = 0; k < c; k++) g.push(sixleg(0, 0));
    }
  } else if (r < 0.89) {
    g.push({ kind: 'bandit', name: '도적', x: 0, y: 0, hp: 12, max: 12, armor: 0, dmg: 3, hit: 0.55, sleep: 0, aggr: true, sight: 12, desc: '황무지 길목을 지키는 도적. 칼과 돌팔매를 들었다.' });
    g.push(wandBandit(0, 0));
  } else {
    const [m, c, part, desc] = rpick(TW_MATS);
    g.push({ kind: 'tw', name: '뒤틀린 자', mat: m, x: 0, y: 0, hp: 40, max: 40, armor: 2, dmg: 4, hit: 0.55, color: c, sleep: 0, aggr: true, sight: 6, slow: true, desc: `${J(m, '이', '가')} ${part}에서 뒤틀린 자. ${desc}.` });
  }
  return g;
}

/**
 * 황무지에서 한 걸음 걸을 때마다 부른다. force면 반드시 마주친다 (헌터를 따라갈 때).
 * 무리를 플레이어 둘레(1~2칸)에 놓는다.
 */
export function maybeEncounter(force: boolean) {
  if (CB || G.paused || G.dead || P.gone || pMonster() || P.fugitive) return;
  if (indoor(P.x, P.y) || inBasin(P.x, P.y)) return;
  const h = hourOf();
  const night = h >= 21 || h < 5;
  if (!force && (G.mins - (P.lastEnc || -999) < 120 || !chance(night ? 0.05 : 0.025))) return;
  P.lastEnc = G.mins;
  const g = encounterGroup(night);
  const spots: Pos[] = [];
  for (let r = 1; r <= 2; r++) {
    for (const [dx, dy] of D8) {
      const x = P.x + dx * r;
      const y = P.y + dy * r;
      if (epass(x, y) && !G.foes.some((f) => f.x === x && f.y === y) && !spots.some((s) => s[0] === x && s[1] === y)) spots.push([x, y]);
    }
  }
  const hostile = g[0].kind !== 'sixleg' && g[0].kind !== 'fox';
  g.forEach((f, i) => {
    const s = spots[i] || [P.x + 1, P.y];
    f.x = s[0];
    f.y = s[1];
    if (hostile) face(f, P.x - f.x, P.y - f.y); // 튀어나오며 플레이어를 본다
    else f.facing = rpick(D8) as Pos; // 풀을 캐느라 여기저기 본다
    G.foes.push(f);
  });
  if (!hostile) {
    log(
      g[0].kind === 'fox'
        ? '바위 틈에서 붉은 여우가 고개를 내민다. 경계하는 눈치다. 건드리지 않으면 덤비지 않는다.'
        : '바위 너머에서 여섯다리 짐승 무리가 풀뿌리를 캐다 고개를 든다. 경계하는 눈치다. 건드리지 않으면 덤비지 않는다.',
    );
    return;
  }
  log(
    g[0].kind === 'dog' ? '황무지 어둠 속에서 들개들이 이빨을 드러낸다.'
    : g[0].kind === 'bear' ? '덤불을 헤치며 커다란 곰이 앞을 가로막는다!'
    : g[0].kind === 'snake' ? '풀숲에서 독사가 몸을 일으키며 쉬익거린다.'
    : g[0].kind === 'beast' ? `바위 틈에서 ${J(g[0].name, '이', '가')} 튀어나온다.`
    : g[0].kind === 'bandit' ? '바위 뒤에서 도적 둘이 길을 막는다. 하나는 지팡이를 들었다.'
    : '갈라진 땅 저편에서 뒤틀린 자가 몸을 일으킨다.',
  );
  startCombat(g, '발견');
}
