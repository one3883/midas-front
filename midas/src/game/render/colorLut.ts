// 그림에서 정해진 색을 찾아 다른 색으로 바꿀 때 쓰는 표.
// 추적을 막는 브라우저(Brave 등)와 확장은 웹페이지가 캔버스에서 색을 읽을 때 점 몇 개의 값을 1씩 흩뜨린다.
// 똑같은 색만 찾으면 그 점들이 원본 색으로 남으므로(옷에 박힌 형광 초록 점) 바로 옆 색도 같은 색으로 본다.

export const packRgb = (r: number, g: number, b: number) => (r << 16) | (g << 8) | b;

/** 채널마다 이만큼 다른 색까지 같은 색으로 본다 */
const SLACK = 1;
/** 색 → 바꿀 값 표를 바로 옆 색까지 넓힌 사본. 표에 적힌 색은 늘 제 값을 갖는다 */
export function nearLut<T>(lut: ReadonlyMap<number, T>): Map<number, T> {
  const wide = new Map<number, T>();
  for (const [color, to] of lut) {
    const r = color >> 16, g = (color >> 8) & 255, b = color & 255;
    for (let x = Math.max(0, r - SLACK); x <= Math.min(255, r + SLACK); x++)
      for (let y = Math.max(0, g - SLACK); y <= Math.min(255, g + SLACK); y++)
        for (let z = Math.max(0, b - SLACK); z <= Math.min(255, b + SLACK); z++) wide.set(packRgb(x, y, z), to);
  }
  for (const [color, to] of lut) wide.set(color, to);
  return wide;
}
