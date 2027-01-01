// 지도 위 싸움: NPC(헌터, 경비병, 기사)와 적이 지도 위에서 바로 주고받는 공격.
// 플레이어가 끼면 전투 모드(combat.ts)로 넘어간다.

import { J } from '../core/korean';
import { eventRandom, chance } from '../core/random';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Foe, Npc, Person } from '../core/types';
import { addDecal, type DecalKind } from '../map/traces';
import { forestKingFell } from '../units/forestKing';
import { plainMat } from '../rules/materials';
import { resolveSupplyCrisis } from '../rules/trade';
import { seen } from '../render/screen';
import { log } from '../ui/log';
import { playSfx } from '../ui/sfx';
import { takeSpoilsAs } from '../village/bodySpoils';
import { noteRecent } from '../village/recent';
import { rumor, rumorOf } from '../village/rumor';
import { armDmg, hurt } from '../units/body';
import { IRON_KNIGHT } from '../units/dialogue';
import { npcDie, who } from '../units/people';
import { startCombat } from './combat';
import { impact, startFieldSwing, startSwing } from './effects';
import { awareOf } from '../village/awareness';

/** 숲 사냥꾼과 헌터가 잡은 짐승의 값 (주인공 몫은 combat.ts claimKills) */
const HUNTER_BOUNTY: Partial<Record<Foe['kind'], number>> = {
  bear: 4, moose: 3, beast: 2, sixleg: 2, fox: 1, badger: 1, squirrel: 1, snake: 2, dog: 1,
};

/** 보이지 않고 소리만 닿은 싸움은 적 하나에 한 번만 기록한다. */
export function reportFightSound(f: Foe, at: { x: number; y: number }) {
  if (f.reported || awareOf(at.x, at.y, 'sound') !== 'heard') return;
  f.reported = true;
  log(
    f.kind === 'dog' ? '서쪽 어딘가에서 개 짖는 소리와 비명이 들린다.'
    : f.kind === 'bear' ? '숲 가장자리에서 곰의 포효와 비명이 울린다.'
    : f.kind in HUNTER_BOUNTY ? '마을 외곽 풀숲에서 사나운 짐승 소리가 들린다.'
    : f.kind === 'bandit' || f.kind === 'wandbandit' ? '서쪽 길목에서 칼 부딪는 소리가 울린다.'
    : '어딘가에서 무언가 부서지는 소리가 울린다.',
  );
}

/**
 * 주민 a가 지도에서 적 f를 공격한다. 대열(fieldRow.ts)이 열리지 않는 상대에게만 온다:
 * 잠들었거나 달아나는 적, 오소리·다람쥐, 자리가 꽉 찬 판, 종류가 다른 적.
 */
export function humanAttack(a: Npc, f: Foe) {
  const { job, item } = a;
  const isKnightTier = job === '기사' || a.name === IRON_KNIGHT;
  const useBow = job === '숲 사냥꾼' || (job === '헌터' && (item !== '바람통 팔찌' || f.kind !== 'tw'));
  let base = isKnightTier
    ? 8
    : useBow
      ? 4 + Math.max(0, armDmg(a.body))
      : Math.max(1, (job === '경비병' || job === '상단 호위' || job === '경비대장' ? 5 : 3) + armDmg(a.body));
  const sleeping = f.sleep > 0;
  let hitP = sleeping ? 1 : isKnightTier ? 0.88 : useBow ? 0.82 : 0.7;
  let ignore = chance(0.3) || isKnightTier; // 갑옷 무시 (틈을 노림)
  let txt: string;
  if (!useBow && item === '바람통 팔찌') {
    base = 3;
    hitP = 0.55;
    ignore = true;
  }
  const landed = chance(hitP);
  if (useBow && !G.monthRun && (seen(a.x, a.y) || seen(f.x, f.y))) {
    playSfx('bow', a);
    startSwing('bow', a, f, '활 쏘기');
    impact(a, f, landed ? 'hit' : 'miss');
  }
  if (!useBow && !G.monthRun && seen(a.x, a.y)) startFieldSwing(a, f, job === '경비대장' ? 'sword' : undefined);
  if (!landed) {
    if (seen(f.x, f.y)) {
      log(useBow ? `${who(a)}의 화살이 빗나간다.` : `${who(a)}의 공격이 빗나간다.`);
    }
    return;
  }
  let dmg = sleeping ? base * 2 : base; // 잠든 적에겐 두 배
  if (f.armor && !ignore) dmg -= f.armor;
  if (dmg <= 0) {
    if (seen(f.x, f.y)) log(`${who(a)}의 일격이 ${f.mat}의 갑옷에 튕긴다.`);
    return;
  }
  f.hp -= dmg;
  addDecal(f.x, f.y, 'blood', 2880);
  if (!G.monthRun && seen(f.x, f.y)) {
    if (!useBow) playSfx(job === '기사' || job === '경비대장' ? 'hit_slash' : 'hit_blunt', f);
    if (f.hp <= 0) playSfx('hurt', f);
  }
  if (seen(f.x, f.y)) {
    if (useBow) txt = `${J(who(a), '이', '가')} 활을 당겨 ${J(f.name, '을', '를')} 쏜다.`;
    else if (f.kind === 'dog') txt = `${J(who(a), '이', '가')} 들개를 내리친다.`;
    else if (f.kind === 'bandit') txt = `${J(who(a), '이', '가')} 도적을 벤다.`;
    else if (job === '기사') txt = `${J(who(a), '이', '가')} ${J(plainMat(a.mat ?? ''), '으로', '로')} 바꾼 팔을 휘둘러 ${J(f.name, '을', '를')} 갈라놓는다.`;
    else if (a.name === IRON_KNIGHT) txt = `${J(who(a), '이', '가')} 단련한 철권으로 ${J(f.name, '을', '를')} 후려친다.`;
    else
      txt =
        item === '바람통 팔찌' ? `${who(a)}의 팔찌에서 공기가 대포처럼 터져 뒤틀린 자를 때린다.`
        : `${J(who(a), '이', '가')} 갑옷 틈을 노려 찌른다.`;
    log(txt);
  }
  if (sleeping && f.hp > 0 && chance(0.35)) {
    f.sleep = 0;
    if (seen(f.x, f.y)) log(`${J(f.name, '이', '가')} 잠에서 깨어난다.`);
  }
  if (f.hp <= 0) killFoe(f, a);
}

/** 주민이 적을 쓰러뜨린 뒤처리. 주인공이 이긴 싸움은 combat.ts claimKills가 맡는다. fieldRoll은 마을 대열 전투의 난수다 */
export function killFoe(f: Foe, by: Npc, fieldRoll?: () => number) {
  G.foes = G.foes.filter((x) => x !== f);
  if (G.sel === f) G.sel = null;
  // 무리가 하나 쓰러지면 나머지가 반쯤 달아난다
  const banditKind = f.kind === 'bandit' || f.kind === 'wandbandit';
  if (f.kind === 'dog' || f.kind === 'sixleg' || banditKind)
    for (const o of G.foes) if ((o.kind === f.kind || (banditKind && (o.kind === 'bandit' || o.kind === 'wandbandit'))) && (fieldRoll ? fieldRoll() < 0.5 : chance(0.5))) o.fleeing = true;
  if (f.kind in HUNTER_BOUNTY) {
    const decalKind: DecalKind = f.kind === 'bear' || f.kind === 'snake' || f.kind === 'moose' || f.kind === 'fox' || f.kind === 'badger' || f.kind === 'squirrel' ? f.kind : 'dog';
    const bounty = HUNTER_BOUNTY[f.kind]!;
    addDecal(f.x, f.y, decalKind, 600);
    if (by.job === '숲 사냥꾼' || by.job === '헌터') {
      by.home.money += bounty;
      by.home.dailyEarned = (by.home.dailyEarned ?? 0) + bounty;
    }
    if (fieldRoll ? awareOf(f.x, f.y, 'sight') : seen(f.x, f.y) || f.kind === 'bear') {
      log(
        by.job === '숲 사냥꾼' || by.job === '헌터'
          ? `${J(who(by), '이', '가')} ${J(f.name, '을', '를')} 활로 쓰러뜨렸다. (+${bounty}닢)`
          : `${J(who(by), '이', '가')} ${J(f.name, '을', '를')} 쓰러뜨렸다.`,
      );
    }
    if (f.kind === 'bear' && !G.foes.some((o) => o.kind === 'bear' && !o.post)) {
      if (resolveSupplyCrisis('bear')) {
        if (!fieldRoll || awareOf(f.x, f.y, 'sight')) log('사나운 곰이 쓰러져 숲 사냥길이 다시 열렸다!');
        noteRecent({ kind: 'crisisSolved', crisis: 'bear', byPlayer: false });
        rumorOf('bearSolved');
      }
    }
    return;
  }
  if (banditKind) {
    addDecal(f.x, f.y, 'blood', 2880);
    if (fieldRoll ? awareOf(f.x, f.y, 'sight') : seen(f.x, f.y)) log('도적이 쓰러진다.');
    if (!G.foes.some((o) => !o.post && (o.kind === 'bandit' || o.kind === 'wandbandit'))) {
      if (resolveSupplyCrisis('bandit')) {
        if (!fieldRoll || awareOf(f.x, f.y, 'sight')) log('길목 도적들이 물러나 상단 교역로가 다시 열렸다!');
        noteRecent({ kind: 'crisisSolved', crisis: 'bandit', byPlayer: false });
        rumorOf('banditSolved');
      }
    }
    return;
  }
  // 여기부터 뒤틀린 자
  if (f.forestKing) {
    forestKingFell();
    if (seen(f.x, f.y)) log('숲의 왕이 무너진다.');
    return;
  }
  if (!f.origin && !f.nameless) G.twDeadDay = dayOf();
  // 굳은 몸은 쓰러뜨린 사람 몫이다. 이웃이었던 몸은 두고 가기도 한다 (village/bodySpoils.ts). 이름 모를 것은 껍데기만 하루 남는다
  const took = takeSpoilsAs(f, by);
  if (!f.origin) addDecal(f.x, f.y, 'shell', 1440);
  const text = `${J(who(by), '이', '가')} 뒤틀린 자를 ${took ? `쓰러뜨리고 ${f.mat} 빛깔의 굳은 몸을 가져갔다는` : '쓰러뜨렸다는'} 소식이 돈다.`;
  if (!fieldRoll || awareOf(f.x, f.y, 'sight')) log(text);
  else rumor(text);
  // 마을 사람이었던 뒤틀린 자: 그 식구들이 기억한다
  if (f.origin) {
    rumor(`${J(f.origin, '이', '가')} 결국 뒤틀린 채 죽었대. 그 집 식구들은 문을 닫아걸었어.`);
    noteRecent({ kind: 'twistedKilled', who: f.origin, byPlayer: false });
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
  } else reportFightSound(f, t);
  if (r.dead) npcDie(t, `${f.name}에게 당해`);
}

