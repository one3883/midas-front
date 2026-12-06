// 한국어 조사 붙이기.
// J('알릭', '이', '가') → '알릭이',  J('엘라', '이', '가') → '엘라가'
// 마지막 글자에 받침이 있으면 a, 없으면 b를 붙인다. 한글이 아니면 a를 붙인다.
export function J(w: string, a: string, b: string): string {
  const c = w.charCodeAt(w.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return w + a;
  const hasBatchim = (c - 0xac00) % 28 !== 0;
  return w + (hasBatchim ? a : b);
}
