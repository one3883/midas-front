// 쓰러뜨린 뒤틀린 자에게서 얻는 굳은 몸 (2026-12-30 사용자 결정, docs/relic-economy-plan.md "굳은 몸의 등급").
//
//   이름 모를 뒤틀린 자   그 자리에서 바로 든다. 이미 무언가 들고 있으면 쓰러진 자리에 놓인다 (player/bodyCarry.ts)
//   마을 사람이었던 자     몸이 그 자리에 남고(map/corpses.ts), 가져갈지 두고 갈지 고른다. 가져가면 식구가 묻을 몸이 없다
//
//
// 주민도 같은 몸을 얻는다(takeSpoilsAs). 이웃이었던 몸은 야망이 의리보다 큰 사람만 가져간다. 들고 잡화점까지 걸어가 팔아야 돈이 된다(village/bodyHaul.ts).
//
// 고르기 전에는 몸이 땅에 놓여 있는 것으로 친다. 그래서 창이 떠 있는 채로 저장하고 나가도 몸은 두고 간 것이 될 뿐 사라지지 않는다.
// 금·은 몸도 가져갈 수 있다. 두고 가면 전처럼 연방이 거둔다. 숲의 왕은 여기 오지 않는다(핵이 나온다).
import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import { upperFolk } from './familyDevotion';
import type { BodyGrade, Foe, Npc, RelicSoul, RelicWhy } from '../core/types';
import { ETERNAL_POSTS } from '../map/eternalPosts';
import { dropTwistedCorpse, tellCollect } from '../map/corpses';
import { bodyName } from '../player/bodyCarry';
import { pMonster } from '../player/player';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { postSpec } from '../units/postZones';
import { gainBody, stockBody } from './relicTrade';
import { rumor } from './rumor';

/**
 * 마을 사람이었던 몸은 스스로 온몸을 바꾼 몸과 같다: 영웅이고, 가공할 때 쉰에 하나가 전설이 된다 (2027-01-01 사용자 결정, relicTrade.ts forge).
 * 이름 모를 자는 강함 순서다. 대열 전투에서 서는 원작 단계(A~D)를 그대로 읽는다: 자리를 지키는 보통 적은 A, 마을과 던전의 뒤틀린 자는 B(rowDuel.ts TWISTED)
 */
export function bodyGradeOf(f: Foe): BodyGrade {
  if (f.bodyGrade) return f.bodyGrade;
  if (f.origin) return '영웅';
  const spec = postSpec(f);
  if (!spec) return '희귀';
  if (!spec.boss) return '일반';
  return f.post === ETERNAL_POSTS.at(-1)!.id ? '전설' : '영웅'; // 전설은 이터널 던전의 마지막 보스 하나뿐이다. 크레이터도 원작 D단계로 서지만 영웅이다
}

/** 이 몸이 누구였나. 이름을 모르면 없다 */
const whyOf = (f: Foe): RelicWhy | undefined => (f.origin
  ? { name: f.origin, job: f.originJob ?? '', house: f.originHome?.name ?? '', day: Math.floor((f.born ?? G.mins) / 1440), hunger: 0, twisted: true }
  : undefined);

/** 몸에 남은 버릇. 이웃은 뒤틀리던 순간의 것이고, 이름 모를 자는 원한을 뺀 셋 가운데 하나로 윗사람들의 손만 거부한다 */
const soulOf = (f: Foe): RelicSoul | undefined => (f.origin ? f.soul
  : { habit: (['cautious', 'ambitious', 'loyal'] as const)[Math.floor(hash01(G.mins, f.x, f.y) * 3)], refuses: upperFolk() });

/** 몸을 가져가거나 두고 갈 때의 나레이션 */
export interface SpoilSay { take: string; leave: string }
/** 뒤틀린 자의 몸을 챙긴다. 바로 챙긴 것의 이름을 돌려주고, 고르는 창을 띄웠으면 빈 글이다 */
export function takeSpoils(f: Foe, words?: SpoilSay): string {
  const grade = bodyGradeOf(f);
  if (!f.origin) {
    gainBody(grade, undefined, f, soulOf(f));
    return bodyName(grade);
  }
  const corpse = dropTwistedCorpse(f);
  if (!corpse) return '';
  if (pMonster()) { // 뒤틀린 손으로는 거두지 못한다 (map/corpses.ts corpseMenu와 같다)
    tellCollect(corpse);
    return '';
  }
  choose(`${f.origin}의 굳은 몸. 가져가면 식구에게는 묻을 몸이 남지 않는다.`, [
    {
      label: '가져간다',
      fn: () => {
        if (!G.corpses.includes(corpse)) return;
        G.corpses = G.corpses.filter((c) => c !== corpse);
        gainBody(grade, whyOf(f), corpse, soulOf(f));
        log(`얻은 것: ${bodyName(grade)}.`);
        if (words) say('나레이션', words.take);
      },
    },
    { label: '두고 간다', fn: () => { tellCollect(corpse); if (words) say('나레이션', words.leave); } },
  ], '나레이션');
  return '';
}

/**
 * 주민이 쓰러뜨린 뒤틀린 자의 몸. 가져갔으면 true.
 * 이름 모를 몸은 누구나 가져간다. 이웃이었던 몸은 야망이 의리보다 큰 사람만 가져가고(familyDevotion.ts가 식구를 떠미는 사람을 고르는 식과 같다),
 * 제 식구의 몸은 누구도 팔지 않는다. 한 사람은 한 구만 들 수 있어서, 이미 들고 있으면 두고 간다. 두고 가면 식구나 경비병이 묻고, 금·은 몸은 연방이 거둔다.
 */
export function takeSpoilsAs(f: Foe, by: Npc): boolean {
  const corpse = f.origin ? dropTwistedCorpse(f) : undefined, full = !!by.bodies?.length || !!by.haul?.held;
  if (corpse) {
    if (full || by.home === f.originHome || by.tr.야망 <= by.tr.의리) {
      tellCollect(corpse);
      return false;
    }
    G.corpses = G.corpses.filter((c) => c !== corpse);
    rumor(`${f.origin}의 굳은 몸은 ${J(by.name, '이', '가')} 가져갔대. 식구한테는 묻을 몸도 없대`);
  }
  if (full) return false;
  by.bodies = [bodyGradeOf(f)];
  by.bodyWhy = whyOf(f);
  by.bodySoul = soulOf(f);
  return true;
}

/** 이 사람이 가져온 굳은 몸을 모두 잡화점에 넘기고 받은 값. 주인공이 파는 값과 같고, 몸은 잡화점 재고가 된다 (village/bodyHaul.ts) */
export function cashBodies(n: Npc): number {
  const got = (n.bodies ?? []).reduce((sum, grade) => sum + stockBody(grade, n.bodyWhy, n.bodySoul), 0);
  delete n.bodies;
  delete n.bodyWhy;
  delete n.bodySoul;
  return got;
}
