// 코드의 열쇠 이름과 화면에 보이는 이름이 다른 것 (2026-12-28 사용자 결정: 인물 호칭은 "마법사").
// job '현자', 방 이름 '현자의 집'은 저택의 '마법사'와 섞이지 않게 코드에서 그대로 쓰고, 화면으로 나갈 때만 여기서 바꾼다.

/** 살해당한 마법사가 혼자 살던 집 (docs/residents.md "살해당한 마법사") */
export const FALLEN_HOUSE = '내려온 마법사의 집';

const PLACES: Readonly<Record<string, string>> = {
  '기둥의 집': FALLEN_HOUSE, '현자의 집': FALLEN_HOUSE, '현자의 집 지하': `${FALLEN_HOUSE} 지하`, '현자 일가 빈집': FALLEN_HOUSE,
};
/** 건물·집 별칭을 화면에 적을 때 */
export const shownPlace = (name: string): string => PLACES[name] ?? name;

/** 옛 저장에 문장으로 남은 옛 호칭. 앞뒤 글자의 받침이 같아 조사는 그대로 맞는다 */
const OLD_WORDS: readonly [string, string][] = [
  ['현자의 집', FALLEN_HOUSE], ['현자의 빈집', '내려온 마법사의 빈집'], ['현자 가문', '저택 마법사들'], ['현자', '마법사'],
];
export const shownText = (text: string): string => OLD_WORDS.reduce((t, [a, b]) => t.split(a).join(b), text);

const KEYS = new Set(['현자', '현자 가문', ...Object.keys(PLACES)]);
/** 옛 저장의 기록·소문·수첩에 남은 옛 호칭을 바꾼다. 통째로 열쇠인 값(직업·집 이름)은 그대로 둔다 */
export function renameSavedText<T>(value: T): T {
  if (typeof value === 'string') return (value.includes('현자') && !KEYS.has(value) ? shownText(value) : value) as T;
  if (Array.isArray(value)) value.forEach((v, i) => { value[i] = renameSavedText(v); });
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) (value as Record<string, unknown>)[k] = renameSavedText(v);
  return value;
}
