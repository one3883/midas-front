// 뒤틀린 자의 지도 그림: 재질마다 쓰는 시트와 색 입히기 (render/sprites.ts)

const TWISTED_SHEETS: Record<string, string> = {
  기름: 'observer', 뼈: 'observer', 연기: 'observer', '심판관도 몰랐다는 무언가': 'observer',
  소금: 'stalker', 모래: 'stalker', 잿가루: 'stalker',
};

export const twistedSheetName = (material?: string) =>
  material && Object.hasOwn(TWISTED_SHEETS, material) ? TWISTED_SHEETS[material] : 'shifted';

/** 어두운 몸까지 재질 색이 보이도록 명암을 뒤집되 빨간 눈은 그대로 둔다. */
export function darkCreatureTone(r: number, g: number, b: number, color: readonly number[]): [number, number, number] | null {
  if (r > 150 && g < 90 && b < 90) return null;
  const light = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const tint = light < 0.12 ? 0.55 + light * 2 : 0.25 + light * 0.5;
  return [color[0] * tint, color[1] * tint, color[2] * tint];
}
