// 회관 던전 궤짝이 비었는지. 그리기와 [말 걸기]가 함께 읽는다 (여는 일은 village/hallDungeon.ts)
import { G } from '../core/state';

/** 유물 방 궤짝의 번호 (hallDungeon.ts LOOT). 팔지 않는 전설 유물이 여기로 온다. 비운 뒤에도 새로 들어온다 */
export const VAULT = 5;
export const vaultRelics = () => [...G.familyRelics, ...(G.storeRelics ?? [])].filter((r) => r.state.kind === 'vault');
export const crateEmpty = (k: number) => !!G.hallDungeon?.taken.includes(k) && !(k === VAULT && vaultRelics().length);
