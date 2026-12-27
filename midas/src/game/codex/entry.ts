// 도감 한 항목의 모양과 검사. 화면(main.ts)·저장하는 개발 서버(vite.config.ts)·테스트가 함께 쓴다.
export const GRADES = ['일반', '희귀', '영웅', '전설'] as const;
export const BOOKS = ['materials', 'relics'] as const;
export type Book = (typeof BOOKS)[number];
interface Base { id: string; name: string; icon: string; group: string; effects: string[]; desc: string }
/** 재질. buy·sell이 0이면 사거나 팔지 않는다 */
export interface Material extends Base { kind: string; stack: number; buy: number; sell: number }
/** 유물. who가 비면 누구나, limit이 0이면 몇이든 */
export interface Relic extends Base { grade: string; who: string; limit: number }
export type Entry = Material | Relic;

const SHAPE: Record<Book, Record<string, 'text' | 'count' | 'lines'>> = {
  materials: { id: 'text', name: 'text', icon: 'text', kind: 'text', group: 'text', stack: 'count', buy: 'count', sell: 'count', effects: 'lines', desc: 'text' },
  relics: { id: 'text', name: 'text', icon: 'text', grade: 'text', group: 'text', who: 'text', limit: 'count', effects: 'lines', desc: 'text' },
};
/** 잘못된 까닭. 괜찮으면 null */
export function entryFault(book: Book, e: unknown): string | null {
  if (typeof e !== 'object' || e === null) return '항목이 아니다';
  const it = e as Record<string, unknown>;
  const shape = SHAPE[book];
  for (const k of Object.keys(it)) if (!Object.hasOwn(shape, k)) return `모르는 칸: ${k}`;
  for (const [k, kind] of Object.entries(shape)) {
    const v = it[k];
    const ok = kind === 'text' ? typeof v === 'string'
      : kind === 'count' ? typeof v === 'number' && Number.isFinite(v) && v >= 0
        : Array.isArray(v) && v.every((x) => typeof x === 'string');
    if (!ok) return `${k} 칸이 잘못됐다`;
  }
  if (!it.id || !(it.name as string).trim()) return '이름이 비었다';
  if (book === 'relics' && !GRADES.includes(it.grade as (typeof GRADES)[number])) return '없는 등급이다';
  return null;
}
/** 한 항목을 갈아 끼운다. 그 번호가 없으면 null */
export function swapEntry<T extends { id: string }>(list: readonly T[], e: T): T[] | null {
  const at = list.findIndex((x) => x.id === e.id);
  return at < 0 ? null : list.map((x, i) => (i === at ? e : x));
}
/** 파일 글. 한 항목이 한 줄이라 손으로 고치기 쉽고 git에서 바뀐 줄만 보인다 */
export const bookText = (list: readonly object[]) => `[\n${list.map((x) => JSON.stringify(x)).join(',\n')}\n]\n`;
