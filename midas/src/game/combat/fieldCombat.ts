// 지도 위 싸움: NPC(헌터, 경비병, 기사)와 적이 지도 위에서 바로 주고받는 공격.
// 플레이어가 끼면 전투 모드(combat.ts)로 넘어간다.

import { J } from '../core/korean';
import { eventRandom, R, chance } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Foe, Person } from '../core/types';
import { addDecal } from '../map/traces';
import { dropTwistedCorpse } from '../map/corpses';
import { P, pMonster } from '../player/player';
import { seen } from '../render/screen';
import { log } from '../ui/log';
import { rumor } from '../village/rumor';
import { armDmg, hurt } from '../units/body';
import { family, npcDie, who } from '../units/people';
import { addBond } from '../units/relations';
import { startCombat } from './combat';

/** 플레이어의 지도 위 기본 공격력 */
function playerBase(): number {
  if (pMonster()) return 6;
  if (P.bracelet) return 4;
  return Math.max(1, 3 + armDmg(P.body) + (P.stage >= 2 && P.matKind === 'war' ? 2 : 0));
}

/**
 * 사람 a가 적 f를 공격한다.
 * 지금은 NPC만 이 함수를 쓰지만(플레이어는 전투 모드로 싸운다), 플레이어용 문장도 남겨 두었다.
 */
export function humanAttack(a: Person, f: Foe) {
  const job = a.isPlayer ? '' : a.job;
  const item = a.isPlayer ? undefined : a.item;
  let base = a.isPlayer ? playerBase() : job === '기사' ? 8 : Math.max(1, (job === '경비병' || job === '상단 호위' || job === '경비대장' ? 4 : 3) + armDmg(a.body));
  const sleeping = f.sleep > 0;
  let hitP = sleeping ? 1 : a.isPlayer ? 0.75 : job === '기사' ? 0.85 : 0.65;
  let ignore = chance(0.3) || job === '기사'; // 갑옷 무시 (틈을 노림)
  let txt: string;
  if (item === '바람통 팔찌' || (a.isPlayer && (P.bracelet || pMonster()))) {
    if (!a.isPlayer) {
      base = 3;
      hitP = 0.55;
    }
    ignore = true;
  }
  if (!chance(hitP)) {
    if (a.isPlayer || seen(f.x, f.y)) log(a.isPlayer ? '네 공격이 빗나간다.' : `${who(a)}의 공격이 빗나간다.`);
    return;
  }
  let dmg = sleeping ? base * 2 : base; // 잠든 적에겐 두 배
  if (f.armor && !ignore) dmg -= f.armor;
  if (dmg <= 0) {
    if (a.isPlayer || seen(f.x, f.y)) log(`${a.isPlayer ? '칼끝이' : who(a) + '의 일격이'} ${f.mat}의 갑옷에 튕긴다.`);
    return;
  }
  f.hp -= dmg;
  addDecal(f.x, f.y, 'blood', 2880);
  if (a.isPlayer || seen(f.x, f.y)) {
    if (a.isPlayer && pMonster()) txt = `갑옷 덮인 팔로 ${J(f.name, '을', '를')} 짓이긴다.`;
    else if (a.isPlayer && P.bracelet) txt = '팔찌에서 공기가 대포처럼 터져 나간다.';
    else if (f.kind === 'dog') txt = a.isPlayer ? '들개의 옆구리를 찔렀다.' : `${J(who(a), '이', '가')} 들개를 내리친다.`;
    else if (f.kind === 'bandit') txt = a.isPlayer ? '도적의 어깨를 벴다.' : `${J(who(a), '이', '가')} 도적을 벤다.`;
    else if (job === '기사') txt = `${J(who(a), '이', '가')} ${a.mat}으로 바꾼 팔을 휘둘러 ${J(f.name, '을', '를')} 갈라놓는다.`;
    else
      txt =
        item === '바람통 팔찌' ? `${who(a)}의 팔찌에서 공기가 대포처럼 터져 뒤틀린 자를 때린다.`
        : a.isPlayer ? (f.armor && ignore ? '갑옷 틈으로 칼이 들어간다. 속은 살이다.' : '칼이 갑옷을 깎는다.')
        : `${J(who(a), '이', '가')} 갑옷 틈을 노려 찌른다.`;
    log(txt);
  }
  if (sleeping && f.hp > 0 && chance(0.35)) {
    f.sleep = 0;
    if (seen(f.x, f.y)) log(`${J(f.name, '이', '가')} 잠에서 깨어난다.`);
  }
  if (f.hp <= 0) killFoe(f, a);
}

/** 적이 쓰러진다. 뒤틀린 자면 핵이 나온다 */
export function killFoe(f: Foe, by: Person) {
  G.foes = G.foes.filter((x) => x !== f);
  if (G.sel === f) G.sel = null;
  // 무리가 하나 쓰러지면 나머지가 반쯤 달아난다
  const banditKind = f.kind === 'bandit' || f.kind === 'wandbandit';
  if (f.kind === 'dog' || f.kind === 'sixleg' || banditKind)
    for (const o of G.foes) if ((o.kind === f.kind || (banditKind && (o.kind === 'bandit' || o.kind === 'wandbandit'))) && chance(0.5)) o.fleeing = true;
  if (f.kind === 'dog' || f.kind === 'beast' || f.kind === 'sixleg') {
    addDecal(f.x, f.y, 'dog', 600);
    if (by.isPlayer || seen(f.x, f.y)) log(`${J(f.name, '이', '가')} 쓰러져 더는 움직이지 않는다.`);
    return;
  }
  if (banditKind) {
    addDecal(f.x, f.y, 'blood', 2880);
    if (by.isPlayer) {
      const m = 15 + R(25);
      G.items.push({ x: f.x, y: f.y, kind: 'coin', amt: m });
      log('도적이 쓰러진다. 허리춤에서 돈주머니가 떨어진다.');
    } else if (seen(f.x, f.y)) log('도적이 쓰러진다.');
    return;
  }
  // 여기부터 뒤틀린 자
  if (!f.origin && !f.nameless) G.twDeadDay = dayOf();
  // 마을 사람이었던 것은 갑옷째 몸이 남는다 (map/corpses.ts). 이름 모를 것은 껍데기만 하루 남는다
  if (f.origin) dropTwistedCorpse(f);
  else if (!by.isPlayer) addDecal(f.x, f.y, 'shell', 1440);
  if (by.isPlayer) {
    G.items.push({ x: f.x, y: f.y, kind: 'knot', mat: f.mat });
    log(`뒤틀린 자가 무너진다. 갑옷 속에서 ${f.mat} 빛깔의 핵이 굴러 나온다.`);
  } else {
    by.knots++;
    log(`${J(who(by), '이', '가')} 뒤틀린 자를 쓰러뜨리고 ${f.mat} 빛깔의 핵을 꺼냈다는 소식이 돈다.`);
  }
  // 마을 사람이었던 뒤틀린 자: 그 식구들이 기억한다
  if (f.origin) {
    const fam = family(f.originHome!);
    rumor(`${J(f.origin, '이', '가')} 결국 핵이 됐대. 그 집 식구들은 문을 닫아걸었어.`);
    if (by.isPlayer) {
      log(`핵은 ${f.origin}의 것이다. 그 집 창에 불이 꺼진다.`);
      for (const m of fam) addBond(m, -40);
    }
  }
}

/** 적 f가 사람 t를 공격한다. 대상이 플레이어면 전투 모드가 시작된다 */
export function foeAttack(f: Foe, t: Person) {
  if (t.isPlayer) {
    startCombat([f], '발견');
    return;
  }
  // 여기부터 t는 NPC
  if (!chance(f.hit)) return;
  const dmg = f.dmg + (eventRandom() < 0.3 ? 1 : 0);
  const r = hurt(t.body, dmg);
  if (!r.blocked) addDecal(t.x, t.y, 'blood', 2880);
  const verb = f.kind === 'dog' || f.kind === 'sixleg' ? '문다' : f.kind === 'bandit' || f.kind === 'wandbandit' ? '벤다' : '후려친다';
  t.scaredUntil = G.mins + 1440 * 2;
  if (seen(t.x, t.y)) {
    log(`${J(f.name, '이', '가')} ${who(t)}의 ${J(r.part, '을', '를')} ${verb}.`);
    if (r.lost) log(`${who(t)}의 ${J(r.part, '이', '가')} 떨어져 나갔다.`);
  } else if (!f.reported) {
    // 안 보이는 곳의 싸움은 소리로만 전해진다
    f.reported = true;
    log(f.kind === 'dog' ? '서쪽 어딘가에서 개 짖는 소리와 비명이 들린다.' : f.kind === 'bandit' || f.kind === 'wandbandit' ? '서쪽 길목에서 칼 부딪는 소리가 울린다.' : '어딘가에서 무언가 부서지는 소리가 울린다.');
  }
  if (r.lost && !seen(t.x, t.y)) log(`${J(who(t), '이', '가')} ${J(r.part, '을', '를')} 잃었다는 말이 돈다.`);
  if (r.dead) npcDie(t, `${f.name}에게 당해`);
}

