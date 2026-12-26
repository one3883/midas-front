// 창문에 켜지는 불.
// 지도 그림에는 창문 자리 표시가 따로 없어서, 건물 그림에서 유리 색만 골라 노란 불빛으로 칠한 조각을 만든다.
// 불은 사람이 있는 건물에만 켜진다 (light.ts litBids). 여기는 어느 픽셀이 유리인지만 정한다.

/** 유리 바탕색 (중세 돌집·서부 상점·마법사 저택·주인공 초가). 지붕·벽에는 쓰이지 않는 색만 골랐다 */
const GLASS = new Set([
  0x8fc3e0, 0x60acd6, 0x4e7dbd, 0x5f8bc8, // 중세 돌집
  0x51aac4, 0x6ac7c7, // 서부 상점 (잡화점·의수상점·정거장 숙소)
  0x71c1d4, 0x95d5d8, 0x4c95bd, 0x84c0cd, // 마법사 저택
  0xb2dcef, // 주인공 집
]);
/** 유리에 비친 흰 줄. 다른 곳에도 있는 색이라, 같은 조각에 유리 바탕색이 있을 때만 유리로 본다 */
const SHINE = new Set([0xdceffa, 0xb8e9dd, 0xb5e9dd, 0x97d6d6, 0xfefefe]);

/** 건물 번호 → 바깥에서 보이는 창문 칸. 지도를 그릴 준비를 할 때 한 번 채운다 (stage.ts findWindows) */
export const windowCells = new Map<number, [number, number][]>();

const DIM = [236, 142, 52];
const WARM = [255, 196, 92];
const BRIGHT = [255, 236, 170];

/** 8×8 조각(RGBA)에서 유리만 불빛 색으로 바꾼 조각을 돌려준다. 유리가 없으면 null */
export function litPixels(src: Uint8ClampedArray): Uint8ClampedArray | null {
  const rgb = (p: number) => (src[p] << 16) | (src[p + 1] << 8) | src[p + 2];
  let found = false;
  for (let p = 0; p < src.length && !found; p += 4) found = src[p + 3] > 127 && GLASS.has(rgb(p));
  if (!found) return null;
  const out = new Uint8ClampedArray(src.length);
  for (let p = 0; p < src.length; p += 4) {
    if (src[p + 3] < 128) continue;
    const c = rgb(p);
    const shine = SHINE.has(c);
    if (!shine && !GLASS.has(c)) continue;
    // 원래 그림의 밝고 어두운 결을 남긴다
    const [r, g, b] = shine ? BRIGHT : src[p] + src[p + 1] + src[p + 2] < 460 ? DIM : WARM;
    out[p] = r;
    out[p + 1] = g;
    out[p + 2] = b;
    out[p + 3] = 255;
  }
  return out;
}
