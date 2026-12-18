// 대치 전투 기술 그림 (선으로만 그린 작은 SVG). 색은 글자색(currentColor)을 따른다.
import type { HeroActId } from './engine';

const P: Record<HeroActId, string> = {
  slash: '<path d="M7 25 L23 9 M23 9 L26 6 M10 18 L14 22 M7 25 L5 27"/><path d="M9 6 Q21 6 26 17" stroke-dasharray="2 2.5"/>',
  punch: '<path d="M9 24 L8 13 Q8 9 12 9 H21 Q25 9 25 13 V19 Q25 24 20 24 H9 Z M12 9 V15 M16 9 V15 M20 9 V15"/>',
  throwStone: '<circle cx="22" cy="12" r="5"/><path d="M5 24 Q11 16 17 14" stroke-dasharray="2.5 2.5"/>',
  cleave: '<path d="M16 3 V22 M11 18 H21 M16 22 V28"/><path d="M6 6 Q4 16 9 25 M26 6 Q28 16 23 25" stroke-dasharray="2 2.5"/>',
  thrust: '<path d="M4 15 H21 M21 11 L28 15 L21 19 M8 12 V18"/><path d="M14 25 H6 M9 22 L6 25 L9 28"/>',
  lunge: '<path d="M3 9 L9 15 L3 21 M9 9 L15 15 L9 21 M16 15 H28 M25 12 L28 15 L25 18"/>',
  bow: '<path d="M9 4 Q28 16 9 28 L14 16 Z M5 16 H28 M24 12 L28 16 L24 20"/>',
  spear: '<path d="M4 27 L22 9 M20 7 L28 4 L25 12 Z M7 22 L10 25"/>',
  stoneArm: '<path d="M11 28 L6 18 L8 9 L13 5 L17 7 L20 4 L25 8 L26 15 L22 21 L21 28 Z M8 9 L14 13 L12 19 M14 13 L21 12"/>',
  wand: '<path d="M7 26 L20 13 M21 5 L22 9 L26 10 L22 11 L21 15 L20 11 L16 10 L20 9 Z M27 3 V6 M26 17 H29"/>',
  frost: '<path d="M16 4 L22 10 L21 21 L16 28 L11 21 L10 10 Z M16 4 V28 M4 12 L8 16 L4 20 M28 12 L24 16 L28 20"/>',
  bracelet: '<ellipse cx="12" cy="16" rx="5" ry="7"/><path d="M20 16 H29 M19 9 L26 5 M19 23 L26 27"/>',
  feed: '<path d="M8 22 C4 18 8 8 16 7 C24 6 27 13 22 18 C19 21 13 21 11 21 Z"/><path d="M10 21 L5 27 M3 25 L7 29"/>',
  bandage: '<rect x="5" y="9" width="22" height="14" rx="3" transform="rotate(45 16 16)"/><path d="M14 16 H18 M16 14 V18"/>',
  bandageMate: '<rect x="5" y="9" width="22" height="14" rx="3" transform="rotate(45 16 16)"/><path d="M14 16 H18 M16 14 V18 M25 5 H29 M27 3 V7"/>',
  talk: '<path d="M5 7 H27 V21 H14 L8 27 V21 H5 Z"/><path d="M10 13 H22 M10 17 H18"/>',
  gearBow: '<path d="M9 4 Q28 16 9 28 L14 16 Z M5 16 H28 M24 12 L28 16 L24 20"/>',
  hardenedStrike: '<path d="M11 28 L6 18 L8 9 L13 5 L17 7 L20 4 L25 8 L26 15 L22 21 L21 28 Z M8 9 L14 13 L12 19 M14 13 L21 12"/>',
  harden: '<path d="M8 27 V17 L15 10 L22 12 V20 L16 27 Z M23 3 V8 M20 6 H27 M8 4 L10 9 M3 10 L7 13"/>',
  dew: '<path d="M16 4 Q24 15 24 20 A8 8 0 0 1 8 20 Q8 15 16 4Z M13 22 Q14 25 17 25"/>',
  soap: '<rect x="5" y="12" width="22" height="14" rx="5"/><circle cx="11" cy="6" r="2"/><circle cx="20" cy="5" r="3"/>',
  rubberBand: '<ellipse cx="16" cy="16" rx="11" ry="6" transform="rotate(-32 16 16)"/>',
  // 팔 의수: 팔뚝 통에서 화살 / 포신에서 터짐
  limbBolt: '<path d="M3 20 H15 V14 H3 Z M15 17 H28 M24 13 L28 17 L24 21 M8 14 V10 M8 24 V20"/>',
  limbHook: '<path d="M3 21 H13 V13 H3 Z M13 17 H20 M20 17 C27 17 27 8 21 8 M21 8 L19 12"/>',
  limbCannon: '<path d="M3 21 H14 V13 H3 Z M14 15 H18 V19 H14 M23 10 L21 14 M27 17 H22 M23 24 L21 20 M26 12 L22 15 M26 22 L22 19"/>',
  excalibur: '<path d="M7 26 L24 9 L28 4 L23 6 L8 21 M6 19 L13 26 M4 28 L8 24 M12 4 V11 M8 8 H16"/>',
  // 연방에서 돌아온 반 친구의 유물: 금이 간 자 / 세운 유리판 / 날개 신발
  rulerStrike: '<path d="M4 22 L22 4 L28 10 L10 28 Z M9 17 L12 20 M13 13 L15 15 M17 9 L20 12"/><path d="M20 20 L24 24 L22 27" stroke-dasharray="2 2"/>',
  glassWall: '<path d="M8 4 H24 V26 H8 Z M5 28 H27"/><path d="M12 9 L16 13 M14 18 L20 12" stroke-dasharray="2 2"/>',
  farStride: '<path d="M6 22 H20 L26 26 H6 Z M10 22 V15 L17 14 L20 22"/><path d="M3 10 H12 M5 6 H14 M2 14 H8" stroke-dasharray="2 2"/>',
  skyLeap: '<path d="M6 23 Q13 17 14 7 Q22 7 27 12 Q24 20 16 26 Z M2 12 H11 M3 16 H8"/>',
  bribeSilver: '<circle cx="16" cy="16" r="10"/><path d="M16 10 V22 M12 13 H20 M12 19 H20"/>',
  bribeFood: '<path d="M5 17 H27 Q25 27 16 27 Q7 27 5 17 Z M10 12 Q6 8 10 5 M17 12 Q13 8 17 5 M23 12 Q19 8 23 5"/>',
  appeal: '<path d="M16 26 L5 15 Q2 8 8 6 Q13 4 16 10 Q19 4 24 6 Q30 8 27 15 Z"/>',
  scareTorch: '<path d="M13 29 L18 17 M12 16 Q7 12 14 5 Q14 10 17 10 Q20 8 20 3 Q27 10 22 16 Z"/>',
  scareBracelet: '<ellipse cx="12" cy="16" rx="5" ry="7"/><path d="M20 16 H29 M19 9 L26 5 M19 23 L26 27"/>',
  gentle: '<path d="M8 26 C10 14 16 7 26 5 C25 15 19 22 8 26 Z M8 26 L18 14"/>',
  guard: '<path d="M16 4 L26 8 V16 C26 22 21 26 16 28 C11 26 6 22 6 16 V8 Z"/><path d="M16 9 V23"/>',
  swap: '<path d="M5 10 H22 M17 5 L22 10 L17 15 M27 22 H10 M15 17 L10 22 L15 27"/>',
  swapBack: '<path d="M24 16 H8 M13 11 L8 16 L13 21 M26 8 V24"/>',
  breathe: '<path d="M4 12 H19 A4 4 0 1 0 15 8 M4 17 H24 A4 4 0 1 1 20 21 M4 22 H12"/>',
  advance: '<path d="M5 16 H25 M19 9 L26 16 L19 23"/><path d="M5 25 H11"/>',
  retreat: '<path d="M27 16 H7 M13 9 L6 16 L13 23"/><path d="M21 25 H27"/>',
  flee: '<path d="M21 5 V27 H27 V5 Z"/><path d="M4 16 H16 M12 12 L16 16 L12 20"/>',
  // 오른팔 분사: 주먹과 뿜어지는 점토 줄기
  jetDash: '<path d="M18 11 H25 L28 16 L25 21 H18 Z"/><path d="M14 13 H4 M14 16 H2 M14 19 H6" stroke-dasharray="2 2"/>',
  jetSlam: '<path d="M11 14 H21 V22 L16 26 L11 22 Z"/><path d="M13 11 V3 M16 11 V5 M19 11 V3" stroke-dasharray="2 2"/><path d="M5 28 H27"/>',
  jetShot: '<path d="M4 11 H11 V21 H4 Z"/><path d="M11 16 H28 M11 13 L28 10 M11 19 L28 22" stroke-dasharray="3 2"/>',
  jetFly: '<path d="M10 4 C10 10 22 10 22 4 M16 9 V17"/><path d="M12 20 V28 M16 20 V30 M20 20 V28" stroke-dasharray="2 2"/>',
};

export const skillIcon = (id: HeroActId) =>
  `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[id]}</svg>`;
