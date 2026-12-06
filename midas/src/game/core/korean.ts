// 한국어 조사 붙이기.
// J('알릭', '이', '가') → '알릭이',  J('엘라', '이', '가') → '엘라가'
// 마지막 글자에 받침이 있으면 a, 없으면 b를 붙인다. 한글이 아니면 a를 붙인다.
export function J(w: string, a: string, b: string): string {
  const c = w.charCodeAt(w.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return w + a;
  const hasBatchim = (c - 0xac00) % 28 !== 0;
  return w + (hasBatchim ? a : b);
}

/**
 * 대사 틀 채우기. data/dialogue/*.json 문장에 쓴다 (docs/gemini-dialogue-handoff.md 1장).
 * {item} → 값 그대로, {item:을/를} → 값 + 받침에 맞는 조사. 없는 빈칸은 빈 문자열이 된다.
 * fill('{who:이/가} 좋아해', { who: '엘라' }) → '엘라가 좋아해'
 */
export function fill(tpl: string, vars: Record<string, string | number | undefined>): string {
  return tpl.replace(/\{(\w+)(?::([^/{}]+)\/([^/{}]+))?\}/g, (_m, key: string, a?: string, b?: string) => {
    const v = vars[key] === undefined ? '' : String(vars[key]);
    return a !== undefined && b !== undefined && v ? J(v, a, b) : v;
  });
}
