// 이터널 던전의 네 보스 (순수 자료). 싸움과 움직임은 남서 구역의 적과 같은 틀을 쓴다 (map/southwestPosts.ts Post).
// 나타나고 사라지는 때, 받침대와 문은 village/eternal.ts. 위층은 사용자가 고른 그림이고 나머지 셋의 종류는 Claude가 고른 임시값이다 (docs/southwest.md).
import { ETERNAL_RECTS } from './eternal';
import type { EternalBoss } from './eternalPlan';
import type { Post, PostFoe } from './southwestPosts';

export type EternalPost = Post & { boss: EternalBoss };
/** 던전 보스의 Foe.gate: 먹이도 겁주기도 받지 않고 제자리를 지킨다 */
export const ETERNAL_GATE = 'eternal';

const [upper, middle, deep] = ETERNAL_RECTS;
const bossAt = (boss: EternalBoss): readonly [number, number] => {
  const r = ETERNAL_RECTS.find((f) => f.bosses.some((b) => b.id === boss))!, [x, y] = r.bosses.find((b) => b.id === boss)!.at;
  return [r.x + x, r.y + y];
};
/** 보스가 덤비는 네모 (층 왼쪽 위에서 센 칸). 다른 층으로 내려가는 문과 받침대 앞은 빼서, 싸우지 않고도 지나갈 수 있다 */
const zone = (r: (typeof ETERNAL_RECTS)[number], x0: number, y0: number, x1: number, y1: number) => [r.x + x0, r.y + y0, r.x + x1, r.y + y1] as const;
const near = (boss: EternalBoss, dx: number, dy: number, f: Omit<PostFoe, 'at'>): PostFoe => ({ ...f, at: [bossAt(boss)[0] + dx, bossAt(boss)[1] + dy] });
const base = { days: 30, gate: ETERNAL_GATE } as const;

export const ETERNAL_POSTS: readonly EternalPost[] = [
  {
    ...base, id: 'eternalUpper', boss: 'upper', name: '이터널 던전 위층', rect: zone(upper, 44, 40, 63, 49), backdrop: 'prison', open: '무늬가 새겨진 바닥 한가운데에서 바늘처럼 긴 유리 손가락이 들린다. 벽에 기대 있던 둘이 앞으로 걸어 나온다.',
    foes: [
      near('upper', -1, 1, { kind: 'tw', mat: '강철', name: '굳은 문지기', row: 'skeleton_militia_A', art: 'twisted/steel', tint: 0, hp: 10, desc: '칼팔을 늘어뜨린 채 벽에 기대 있다. 누가 부르기 전에는 움직이지 않는다.', loot: {} }),
      near('upper', 1, 1, { kind: 'tw', mat: '쇠', name: '굳은 방패지기', row: 'skeleton_defender_A', art: 'twisted/steel', tint: 40, hp: 15, desc: '방패로 굳은 팔이 무거워 한쪽 어깨가 내려앉았다.', loot: { items: [['oreIron', 2]] } }),
      near('upper', 0, 0, { kind: 'tw', mat: '유리', name: '손가락으로 부르는 자', row: 'necromancer_A', art: 'twisted/glass-fingers', tint: 0, skills: { unholy_smite: '앞줄 꿰뚫기', unholy_judgement: '뒷줄 꿰뚫기', unholy_curse: '손끝으로 바닥 두드리기' }, hp: 200, boss: true, desc: '손가락이 키보다 길게 자라 거미처럼 딛고 선 뒤틀린 자. 유리 손끝으로 바닥을 두드릴 때마다 누워 있던 것이 하나씩 일어난다.', loot: { core: 1, money: [70, 90], items: [['ingotIron', 3]] } }),
    ],
  },
  {
    ...base, id: 'eternalMiddle', boss: 'middle', name: '이터널 던전 가운데층', rect: zone(middle, 34, 44, 63, 53), backdrop: 'sewer', open: '물 흐르는 벽 쪽에서 노랫소리가 난다. 아는 목소리 같은데 누구인지 떠오르지 않는다.',
    foes: [
      near('middle', 0, 0, { kind: 'tw', mat: '물', name: '물벽에서 노래하는 것', row: 'siren_C', art: 'twisted/clay', tint: 200, skills: { conch_summon: '물길로 부르기', conch_horror: '찢어지는 비명', conch_celldisrupt: '몸속 울리기' }, hp: 112, boss: true, desc: '온몸에서 물이 흘러 바닥에 고인다. 노래를 듣고 있으면 발이 먼저 그쪽으로 간다.', loot: { core: 1, money: [80, 110], items: [['ingotCopper', 5]] } }),
    ],
  },
  {
    ...base, id: 'eternalDeep', boss: 'deep', name: '이터널 던전 깊은 층', rect: zone(deep, 24, 38, 43, 47), backdrop: 'prison', open: '외투 자락 밑에서 여러 사람이 한꺼번에 숨을 들이쉰다. 가운데 선 것은 입을 벌리지 않았다.',
    foes: [
      near('deep', 0, 0, { kind: 'tw', mat: '소금', name: '얼굴을 모으는 자', row: 'collector_C', art: 'twisted/basalt', tint: 60, hp: 115, boss: true, desc: '소금으로 굳힌 얼굴을 외투 안에 매달고 다닌다. 얼굴들은 저마다 다른 말을 한다.', loot: { core: 1, money: [100, 130], items: [['ingotIron', 4]] } }),
    ],
  },
  {
    ...base, id: 'eternalFinal', boss: 'final', name: '이터널 던전 맨 안쪽', rect: zone(deep, 28, 6, 55, 17), backdrop: 'prison', open: '바위가 갈라지고 안에 있던 것이 몸을 편다. 투구 안이 비어 있는데 시선은 느껴진다.',
    foes: [
      near('final', 0, 0, { kind: 'tw', mat: '흑요석', name: '돌 속에 잠든 기사', row: 'templar_melee_mb_D', art: 'twisted/basalt', tint: 330, hp: 120, boss: true, desc: '검은 돌로 덮인 기사. 갑옷과 몸의 경계가 없다. 얼마나 오래 이 자리에 있었는지 어깨 위에 바닥과 같은 먼지가 쌓였다.', loot: { core: 1, money: [220, 280], items: [['ingotIron', 8], ['ingotCopper', 8]] } }),
    ],
  },
];
