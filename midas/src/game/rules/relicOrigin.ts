// 이 유물이 누구였고 어쩌다 생겼나. 몸을 바꾼 그날의 형편을 굳혀 두었다가 유물 설명에 적는다.
// 온몸은 FamilyRelic.why, 유물 무기는 RelicArm.why, 팔로 만든 장신구는 가공할 때 G.relicOrigins(유물 종류 → 까닭)로 옮겨 둔다. 적힌 것은 모두 실제로 있던 일이다.
import { J } from '../core/korean';
import { G } from '../core/state';
import { dayLabel } from '../core/time';
import type { FamilyRelic, RelicWhy } from '../core/types';
import { B } from '../map/map';
import { shownPlace } from './shownNames';
import { ARM, WHOLE } from './relicPrices';

/** 셋까지는 이름을 모두 적고, 더 많으면 앞사람과 수만 적는다 */
const crowd = (names: string[]) => (names.length > 3 ? `${names[0]} 등 식구 ${names.length}명이` : J(names.join('·'), '이', '가'));

/** 상점 설명 칸은 세 줄이라 중요한 것부터 짧게 적는다 */
export function whyText(w: RelicWhy): string {
  const out = [`${dayLabel(w.day)}, ${w.house ? `${shownPlace(w.house)}의 ` : ''}${w.job ? `${w.job} ` : ''}${J(w.name, '이', '가')} ${w.twisted ? '뒤틀렸다.' : w.arm ? '제 왼팔을 바꿔 잘랐다.' : w.beside ? '너와 함께 싸우다 온몸을 바꿨다.' : '온몸을 바꿨다.'}`];
  if (w.pressers?.length) out.push(`${crowd(w.pressers)} 떠밀었다.`);
  if (w.contract) out.push('철의 기사와 맺은 계약에 묶여 있었다.');
  if (w.after) out.push(`먼저 유물이 된 ${J(w.after, '을', '를')} 뒤따랐다.`);
  if (w.forFee) out.push('식구를 유물로 만들 돈이 모자랐다.');
  if (!w.arm && !w.twisted && !w.beside && out.length === 1) out.push('떠민 사람은 없었다. 2단계를 배울 길도 없었다.');
  if (w.hunger > 0) out.push('집은 굶고 있었다.');
  else if (w.money !== undefined) out.push(`집에 남은 돈은 ${w.money}닢이었다.`);
  if (w.sold === 'raw') out.push(`집은 ${w.arm ? ARM.sell : WHOLE.sell}닢에 영주에게 넘겼다.`);
  if (w.sold === 'made') out.push('집은 유물을 영주에게 팔았다.');
  return out.join(' ');
}

/** 옛 저장과 게임이 시작하기 전의 식구 유물에는 까닭이 적혀 있지 않다 */
const bodyText = (r: FamilyRelic) => (r.why ? whyText(r.why)
  : `${r.origin.day > 0 && B[r.homeId] ? `${dayLabel(r.origin.day)}, ${shownPlace(B[r.homeId].name)}의 ` : ''}${J(r.origin.name, '이', '가')} 온몸을 바꿨다.`);

const UNKNOWN = '이 마을에서 만든 것이 아니다. 누구의 몸이었는지 적혀 있지 않다.';
/** 유물 하나의 내력 */
export function originOf(relicId: string): string {
  const r = G.familyRelics.find((x) => x.relicId === relicId && x.state.kind !== 'spent');
  if (r) return bodyText(r);
  const arm = G.relicOrigins[relicId];
  return arm ? whyText(arm) : UNKNOWN;
}
/** 재료나 유물 무기 하나의 내력 */
export const rawOrigin = (item: FamilyRelic | { why?: RelicWhy }): string => ('origin' in item ? bodyText(item) : item.why ? whyText(item.why) : UNKNOWN);
