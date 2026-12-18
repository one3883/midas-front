// 뒤틀린 자의 대치 그림 (art/combat/twisted/<그림>.png). 원본 미드저니 그림은 art/combat/twisted/src/ (git에 넣지 않는다)
// 그림은 넷뿐이라 재질을 생김새가 가장 가까운 그림에 묶는다. 표에 없는 재질은 계열(단단함·무름·쏘기)로 고른다.
// 그림은 모두 왼쪽을 본다(적 자리 그대로, 뒤집지 않는다). 오리기: node scripts/cutout-art.mjs <src> <out> --trim --height 900

import type { FoeProfile } from './foes';

const urls = import.meta.glob('../../../art/combat/twisted/*.png', { eager: true, import: 'default' }) as Record<string, string>;

/** 검은 현무암 갑옷 + 주황 불빛(돌·불) / 검은 굳은 점토 + 하늘빛 촉수(무른 것) / 강철·뼈 판갑 + 은청빛(쇠·뼈·전기·냉기) / 초록 수정(보석·수정·독·풀) */
export type TwistedArtKey = 'basalt' | 'clay' | 'steel' | 'crystal';

const BY_MATERIAL: Record<string, TwistedArtKey> = {
  화강암: 'basalt', 석회석: 'basalt', 흑요석: 'basalt', '끓는 용암석': 'basalt', 불: 'basalt', '이끼 낀 돌': 'basalt',
  미끄럼돌: 'basalt', 거울돌: 'basalt', 잿가루: 'basalt', 연기: 'basalt', 모래: 'basalt',
  점토: 'clay', 제트점토: 'clay', 물: 'clay', 진흙: 'clay', 기름: 'clay', 근육: 'clay', 소금: 'clay', 고무: 'clay', '끈끈이 고무': 'clay', 돌풍: 'clay',
  강철: 'steel', 쇠: 'steel', 금: 'steel', 은: 'steel', 백금: 'steel', 뼈: 'steel', 자석쇠: 'steel', '용수철 쇠': 'steel',
  '언 쇠': 'steel', 톱니뼈: 'steel', '독가시 뼈': 'steel', '꽃잎 쇠': 'steel', 전기: 'steel', 냉기: 'steel', 얼음: 'steel',
  금강석: 'crystal', 보석: 'crystal', '녹이는 수정': 'crystal', '녹이는 수정 (산)': 'crystal', '방벽 유리': 'crystal',
  '소금 결정 칼돌': 'crystal', 독: 'crystal', '가시 나무': 'crystal',
};
const BY_FAMILY: Record<NonNullable<FoeProfile['twisted']>['family'], TwistedArtKey> = { hard: 'basalt', soft: 'clay', ranged: 'steel' };

export function twistedArtKey(material: string | undefined, family: NonNullable<FoeProfile['twisted']>['family'] = 'hard'): TwistedArtKey {
  return (material && Object.hasOwn(BY_MATERIAL, material) ? BY_MATERIAL[material] : undefined) ?? BY_FAMILY[family];
}

/** 그 재질 뒤틀린 자의 대치 그림. 파일이 없으면 null (지도 그림을 키워 쓴다) */
export function twistedFoeArt(material: string | undefined, family?: NonNullable<FoeProfile['twisted']>['family']): { idle: string } | null {
  const u = urls[`../../../art/combat/twisted/${twistedArtKey(material, family)}.png`];
  return u ? { idle: u } : null;
}
