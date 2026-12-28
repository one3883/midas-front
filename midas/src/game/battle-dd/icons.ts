// 대열 전투 아래 창의 작은 그림. 기술마다 따로 그린 그림이 없어, 하는 일로 갈래를 나눠 같은 그림을 쓴다.
import type { Skill } from './roster';

const PATH = {
  blade: '<path d="M20 3 9.5 13.5l1.5 1.5L21.5 4.5zM8 13l3 3-1.5 1.5L8.3 16.3 4.5 20 3 18.5l3.7-3.8L5.5 13.5 7 12z"/>',
  sweep: '<path d="M3 17C4 8 11 3 21 4 13 6 9 10 8 17zM11 19c1-5 4-9 10-10-4 3-6 6-6 10z"/>',
  shot: '<path d="M21 3l-8 2 2.3 2.3L4 18.6 5.4 20 16.7 8.7 19 11zM3 15l3 3-3 3zM7 18h3l-3 3z"/>',
  stun: '<path d="M12 2l2.2 6L20 5l-3 5.8 6 2.2-6 1.5L20 20l-5.8-3L12 23l-2.2-6L4 20l3-5.5L1 13l6-2.2L4 5l5.8 3z"/>',
  bleed: '<path d="M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13zM9 14a4 4 0 0 0 4 4.5c-1.5-1-2.5-2.5-2.5-4.5z" fill-rule="evenodd"/>',
  blight: '<path d="M9 2h6v2h-1v5l6 10a2 2 0 0 1-2 3H6a2 2 0 0 1-2-3l6-10V4H9zM9 14l-2.5 5h11L15 14z" fill-rule="evenodd"/>',
  mark: '<path d="M11 1h2v4.1A7 7 0 0 1 18.9 11H23v2h-4.1A7 7 0 0 1 13 18.9V23h-2v-4.1A7 7 0 0 1 5.1 13H1v-2h4.1A7 7 0 0 1 11 5.1zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" fill-rule="evenodd"/>',
  eye: '<path d="M1 12C5 6 8.5 4.5 12 4.5S19 6 23 12c-4 6-7.5 7.5-11 7.5S5 18 1 12zm11-4.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zm0 2.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" fill-rule="evenodd"/>',
  heal: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  voice: '<path d="M3 9h4l7-5v16l-7-5H3zM16 8c2 2 2 6 0 8zM18.5 5c4 4 4 10 0 14 2-5 2-9 0-14z"/>',
  shield: '<path d="M12 2l9 3c0 8-3 14-9 17C6 19 3 13 3 5zm0 3v14c4-3 6-7 6.3-12z" fill-rule="evenodd"/>',
  arm: '<path d="M6 21l2-8-2-3 1-6 2 .5V9l1-6h2l.2 6L14 4l2 .5-1 6 2.5-2L19 10l-4 5-1 6z"/>',
  up: '<path d="M12 3l8 8h-4v4H8v-4H4zM8 17h8v3H8z"/>',
  move: '<path d="M4 11C4 6 9 3 14 5l1.5-3L20 9l-8 1 1.3-2.5C10 6.5 7 8 7 11zM20 13c0 5-5 8-10 6l-1.5 3L4 15l8-1-1.3 2.5C14 17.5 17 16 17 13z"/>',
  pass: '<path d="M5 3l7 7 7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7z"/>',
  heart: '<path d="M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13z"/>',
  bag: '<path d="M8 2h8l-2 4h-4zM9 7h6c4 3 6 7 6 11 0 3-2 4-4 4H7c-2 0-4-1-4-4 0-4 2-8 6-11z"/>',
  acts: '<path d="M2 4h14v9H9l-4 4v-4H2zM18 8h4v9h-3v4l-4-4h-4l2-2h5z"/>',
} as const;
export type Icon = keyof typeof PATH;
export const icon = (k: Icon) => `<svg class="dd-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${PATH[k]}</svg>`;

/** 기술이 하는 일 가운데 가장 눈에 띄는 것 */
export function skillIcon(s: Skill): Icon {
  const does = (...k: string[]) => s.fx.some((f) => k.includes(f.do));
  if (does('mode')) return 'arm';
  if (s.side === 'enemy') return does('stun', 'drowsy') ? 'stun' : does('bleed') ? 'bleed' : does('blight', 'burn') ? 'blight' : s.dmg <= -100 ? (does('mark') ? 'mark' : 'eye') : s.ranged ? 'shot' : s.all ? 'sweep' : 'blade';
  return s.heal || does('heal', 'cure') ? 'heal' : does('calm') ? 'voice' : does('guard', 'riposte') || s.fx.some((f) => (f.buff?.prot ?? 0) > 0) ? 'shield' : does('hide') ? 'eye' : 'up';
}
