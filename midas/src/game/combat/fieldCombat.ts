// 지도 위 싸움: NPC(헌터, 경비병, 기사)와 적이 지도 위에서 바로 주고받는 공격.
// 플레이어가 끼면 전투 모드(combat.ts)로 넘어간다.

import { J } from '../core/korean';
import { eventRandom, R, chance } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Foe, Person } from '../core/types';
import { addDecal, type DecalKind } from '../map/traces';
import { dropTwistedCorpse } from '../map/corpses';
import { P, pMonster } from '../player/player';
import { ITEM_NAMES } from '../player/inventory';
import { grantHuntedForestCore, forestKingFell } from '../units/forestKing';
import { plainMat } from '../rules/materials';
import { resolveSupplyCrisis } from '../rules/trade';
import { seen } from '../render/screen';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { noteRecent } from '../village/recent';
import { rumor, rumorOf } from '../village/rumor';
import { armDmg, hurt } from '../units/body';
import { IRON_KNIGHT } from '../units/dialogue';
import { family, npcDie, who } from '../units/people';
import { addBond } from '../units/relations';
import { startCombat } from './combat';
import { impact, startFieldSwing, startSwing } from './effects';
import { receive } from '../player/pickup';
import { seedDropOf } from '../rules/seedDrops';
import { awareOf } from '../village/awareness';

const ANIMAL_DROP: Partial<Record<Foe['kind'], { meat?: number; hide?: number; silver?: number; hunterBounty: number }>> = {
  bear: { meat: 2, hide: 1, silver: 2, hunterBounty: 4 },
  moose: { meat: 1, silver: 2, hunterBounty: 3 },
  beast: { meat: 1, hide: 1, silver: 1, hunterBounty: 2 },
  sixleg: { meat: 1, hide: 1, silver: 1, hunterBounty: 2 },
  fox: { hide: 1, hunterBounty: 1 },
  badger: { hide: 1, hunterBounty: 1 },
  squirrel: { meat: 1, hunterBounty: 1 },
  snake: { silver: 2, hunterBounty: 2 },
  dog: { silver: 1, hunterBounty: 1 },
};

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
  const isKnightTier = job === '기사' || (!a.isPlayer && a.name === IRON_KNIGHT);
  const useBow = !a.isPlayer && (job === '숲 사냥꾼' || (job === '헌터' && (item !== '바람통 팔찌' || f.kind !== 'tw')));
  let base = a.isPlayer
    ? playerBase()
    : isKnightTier
      ? 8
      : useBow
        ? 4 + Math.max(0, armDmg(a.body))
        : Math.max(1, (job === '경비병' || job === '상단 호위' || job === '경비대장' ? 5 : 3) + armDmg(a.body));
  const sleeping = f.sleep > 0;
  let hitP = sleeping ? 1 : a.isPlayer ? 0.75 : isKnightTier ? 0.88 : useBow ? 0.82 : 0.7;
  let ignore = chance(0.3) || isKnightTier; // 갑옷 무시 (틈을 노림)
  let txt: string;
  if (!useBow && (item === '바람통 팔찌' || (a.isPlayer && (P.bracelet || pMonster())))) {
    if (!a.isPlayer) {
      base = 3;
      hitP = 0.55;
    }
    ignore = true;
  }
  const landed = chance(hitP);
  if (useBow && !G.monthRun && (seen(a.x, a.y) || seen(f.x, f.y))) {
    playSfx('bow');
    startSwing('bow', a, f, '활 쏘기');
    impact(a, f, landed ? 'hit' : 'miss');
  }
  if (!useBow && !G.monthRun && seen(a.x, a.y)) startFieldSwing(a, f, job === '경비대장' ? 'sword' : undefined);
  if (!landed) {
    if (a.isPlayer || seen(f.x, f.y)) {
      log(a.isPlayer ? '네 공격이 빗나간다.' : useBow ? `${who(a)}의 화살이 빗나간다.` : `${who(a)}의 공격이 빗나간다.`);
    }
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
  if (!G.monthRun && (a.isPlayer || seen(f.x, f.y))) {
    if (!useBow) playSfx(job === '기사' || job === '경비대장' ? 'hit_slash' : 'hit_blunt');
    if (f.hp <= 0) playSfx('hurt');
  }
  if (a.isPlayer || seen(f.x, f.y)) {
    if (a.isPlayer && pMonster()) txt = `갑옷 덮인 팔로 ${J(f.name, '을', '를')} 짓이긴다.`;
    else if (a.isPlayer && P.bracelet) txt = '팔찌에서 공기가 대포처럼 터져 나간다.';
    else if (useBow) txt = `${J(who(a), '이', '가')} 활을 당겨 ${J(f.name, '을', '를')} 쏜다.`;
    else if (f.kind === 'dog') txt = a.isPlayer ? '들개의 옆구리를 찔렀다.' : `${J(who(a), '이', '가')} 들개를 내리친다.`;
    else if (f.kind === 'bandit') txt = a.isPlayer ? '도적의 어깨를 벴다.' : `${J(who(a), '이', '가')} 도적을 벤다.`;
    else if (job === '기사') txt = `${J(who(a), '이', '가')} ${J(plainMat(a.mat ?? ''), '으로', '로')} 바꾼 팔을 휘둘러 ${J(f.name, '을', '를')} 갈라놓는다.`;
    else if (!a.isPlayer && a.name === IRON_KNIGHT) txt = `${J(who(a), '이', '가')} 단련한 철권으로 ${J(f.name, '을', '를')} 후려친다.`;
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

/** 적이 쓰러진다. 주인공이 잡았으면 버려진 씨앗이 나오기도 한다 (rules/seedDrops.ts) */
export function killFoe(f: Foe, by: Person, fieldRoll?: () => number) {
  fellFoe(f, by, fieldRoll);
  const seed = by.isPlayer ? seedDropOf(f) : null;
  if (seed && receive(seed.item, seed.n)) log(`${f.name}의 몸에서 ${ITEM_NAMES[seed.item]} ${seed.n}개가 나왔다.`);
}

/** 쓰러진 뒤처리: 뒤틀린 자면 핵이 나온다 */
function fellFoe(f: Foe, by: Person, fieldRoll?: () => number) {
  G.foes = G.foes.filter((x) => x !== f);
  if (G.sel === f) G.sel = null;
  // 무리가 하나 쓰러지면 나머지가 반쯤 달아난다
  const banditKind = f.kind === 'bandit' || f.kind === 'wandbandit';
  if (f.kind === 'dog' || f.kind === 'sixleg' || banditKind)
    for (const o of G.foes) if ((o.kind === f.kind || (banditKind && (o.kind === 'bandit' || o.kind === 'wandbandit'))) && (fieldRoll ? fieldRoll() < 0.5 : chance(0.5))) o.fleeing = true;
  if (f.kind in ANIMAL_DROP) {
    const decalKind: DecalKind = f.kind === 'bear' || f.kind === 'snake' || f.kind === 'moose' || f.kind === 'fox' || f.kind === 'badger' || f.kind === 'squirrel' ? f.kind : 'dog';
    const drop = ANIMAL_DROP[f.kind]!;
    addDecal(f.x, f.y, decalKind, 600);
    if (by.isPlayer) {
      const got: string[] = [];
      if (drop.meat) {
        receive('meat', drop.meat);
        got.push(`고기 ${drop.meat}덩이`);
      }
      if (drop.hide) {
        receive('hide', drop.hide);
        got.push(`가죽 ${drop.hide}장`);
      }
      if (drop.silver) {
        G.money += drop.silver;
        got.push(`${drop.silver}닢`);
      }
      log(`${J(f.name, '이', '가')} 쓰러진다.${got.length ? ` ${got.join(', ')}을(를) 챙겼다.` : ''}`);
    } else {
      if (by.job === '숲 사냥꾼' || by.job === '헌터') {
        by.home.money += drop.hunterBounty;
        by.home.dailyEarned = (by.home.dailyEarned ?? 0) + drop.hunterBounty;
      }
      if (seen(f.x, f.y) || f.kind === 'bear') {
        log(
          by.job === '숲 사냥꾼' || by.job === '헌터'
            ? `${J(who(by), '이', '가')} ${J(f.name, '을', '를')} 활로 쓰러뜨렸다. (+${drop.hunterBounty}닢)`
            : `${J(who(by), '이', '가')} ${J(f.name, '을', '를')} 쓰러뜨렸다.`,
        );
      }
    }
    if (f.kind === 'bear' && !G.foes.some((o) => o.kind === 'bear' && !o.post)) {
      if (resolveSupplyCrisis('bear')) {
        log('사나운 곰이 쓰러져 숲 사냥길이 다시 열렸다!');
        noteRecent({ kind: 'crisisSolved', crisis: 'bear', byPlayer: by.isPlayer });
        rumorOf('bearSolved');
      }
    }
    return;
  }
  if (banditKind) {
    addDecal(f.x, f.y, 'blood', 2880);
    if (by.isPlayer) {
      const m = 15 + R(25);
      G.items.push({ x: f.x, y: f.y, kind: 'coin', amt: m });
      log('도적이 쓰러진다. 허리춤에서 돈주머니가 떨어진다.');
    } else if (fieldRoll ? awareOf(f.x, f.y, 'sight') : seen(f.x, f.y)) log('도적이 쓰러진다.');
    if (!G.foes.some((o) => !o.post && (o.kind === 'bandit' || o.kind === 'wandbandit'))) {
      if (resolveSupplyCrisis('bandit')) {
        if (!fieldRoll || awareOf(f.x, f.y, 'sight')) log('길목 도적들이 물러나 상단 교역로가 다시 열렸다!');
        noteRecent({ kind: 'crisisSolved', crisis: 'bandit', byPlayer: by.isPlayer });
        rumorOf('banditSolved');
      }
    }
    return;
  }
  // 여기부터 뒤틀린 자
  if (f.forestKing) {
    forestKingFell();
    if (by.isPlayer) {
      grantHuntedForestCore();
      log('숲의 왕이 무너진다. 이끼 낀 갑옷 속에서 주먹만 한 핵이 굴러 나온다.');
    } else if (seen(f.x, f.y)) log('숲의 왕이 무너진다.');
    return;
  }
  if (!f.origin && !f.nameless) G.twDeadDay = dayOf();
  // 마을 사람이었던 것은 갑옷째 몸이 남는다 (map/corpses.ts). 이름 모를 것은 껍데기만 하루 남는다
  if (f.origin) dropTwistedCorpse(f);
  else if (!by.isPlayer) addDecal(f.x, f.y, 'shell', 1440);
  if (by.isPlayer) {
    G.items.push({ x: f.x, y: f.y, kind: 'knot', mat: f.mat });
    log(`뒤틀린 자가 무너진다. 갑옷 속에서 ${f.mat} 빛깔의 핵이 굴러 나온다.`);
  } else {
    by.knots++;
    const text = `${J(who(by), '이', '가')} 뒤틀린 자를 쓰러뜨리고 ${f.mat} 빛깔의 핵을 꺼냈다는 소식이 돈다.`;
    if (!fieldRoll || awareOf(f.x, f.y, 'sight')) log(text);
    else rumor(text);
  }
  // 마을 사람이었던 뒤틀린 자: 그 식구들이 기억한다
  if (f.origin) {
    const fam = family(f.originHome!);
    rumor(`${J(f.origin, '이', '가')} 결국 핵이 됐대. 그 집 식구들은 문을 닫아걸었어.`);
    noteRecent({ kind: 'twistedKilled', who: f.origin, byPlayer: by.isPlayer });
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
  if (!G.monthRun && seen(f.x, f.y)) startFieldSwing(f, t, f.kind === 'bandit' ? 'sword' : undefined);
  const ironArmor = t.job === '기사' || t.job === '경비대장' || t.name === IRON_KNIGHT;
  if (!chance(f.hit) || (ironArmor && chance(0.3))) return;
  const rawDmg = f.dmg + (eventRandom() < 0.3 ? 1 : 0);
  const dmg = ironArmor ? Math.max(1, rawDmg - 1) : rawDmg;
  const r = hurt(t.body, dmg);
  if (!r.blocked) addDecal(t.x, t.y, 'blood', 2880);
  const verb =
    f.kind === 'bear' ? '할퀴고 문다'
    : f.kind === 'dog' || f.kind === 'sixleg' || f.kind === 'snake' || f.kind === 'fox' || f.kind === 'badger' ? '문다'
    : f.kind === 'moose' ? '들이받는다'
    : f.kind === 'squirrel' ? '할퀸다'
    : f.kind === 'bandit' || f.kind === 'wandbandit' ? '벤다'
    : '후려친다';
  t.scaredUntil = G.mins + 1440 * 2;
  if (seen(t.x, t.y)) {
    log(`${J(f.name, '이', '가')} ${who(t)}의 ${J(r.part, '을', '를')} ${verb}.`);
  } else if (!f.reported) {
    // 안 보이는 곳의 싸움은 소리로만 전해진다
    f.reported = true;
    log(
      f.kind === 'dog' ? '서쪽 어딘가에서 개 짖는 소리와 비명이 들린다.'
      : f.kind === 'bear' ? '숲 가장자리에서 곰의 포효와 비명이 울린다.'
      : f.kind in ANIMAL_DROP ? '마을 외곽 풀숲에서 사나운 짐승 소리가 들린다.'
      : f.kind === 'bandit' || f.kind === 'wandbandit' ? '서쪽 길목에서 칼 부딪는 소리가 울린다.'
      : '어딘가에서 무언가 부서지는 소리가 울린다.',
    );
  }
  if (r.dead) npcDie(t, `${f.name}에게 당해`);
}

