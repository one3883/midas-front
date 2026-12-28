// 대열 전투의 속성: 묻히고 터뜨린다 (docs/combat.md 11장). 지금은 젖음과 불붙음만 있다.
// 새 숫자를 두지 않는다. 불붙음은 그 기술의 중독 수치를, 젖음은 표식의 차례 수를, 감전은 그 기술이 표식에 더하는 피해를 빌린다.
// 규칙은 engine.ts가 굴리고, 여기서는 기술에 속성을 붙이고 결과를 미리 읽는 말만 맡는다.
import type { Fx, Profile, Skill } from './roster';

const WET: Fx = { to: 'it', do: 'wet', turns: 3 };
/** 물: 맞은 이를, 우리 편을 돕는 기술이면 그 사람을 적신다 */
export const watery = (s: Skill): Skill => ({ ...s, fx: [...s.fx, WET] });
/** 불: 독 대신 불이 붙는다. 피해와 차례 수, 저항은 중독 그대로다 */
export const fiery = (s: Skill): Skill => ({ ...s, el: 'fire', fx: s.fx.map((f) => (f.do === 'blight' ? { ...f, do: 'burn' } : f)) });
/** 번개가 젖은 상대에게 더하는 피해 %. 따로 적지 않았으면 그 기술이 표식에 더하는 만큼 */
export const shockOf = (s: Skill): number => (s.el !== 'spark' ? 0 : s.shock ?? (s.vs?.on === 'mark' ? s.vs.dmg : 0));
export const plain = (s: Skill): Skill => ({ ...s, el: undefined });

/** 기술을 고른 뒤 그 상대에게 일어날 일. 속성이 얽히지 않으면 null */
export function elementNote(t: { wet: number; corpse: number; dots: readonly { kind: string }[] }, s: Skill): string | null {
  if (t.corpse) return null;
  if (s.fx.some((f) => f.do === 'wet') && t.dots.some((d) => d.kind === 'burn')) return '[임시] 젖으면 붙은 불이 꺼진다';
  if (!t.wet) return null;
  if (s.el === 'fire') return '젖어 있어 불이 붙지 않는다';
  if (shockOf(s)) return `[임시] 젖어 있어 크게 감전된다 (피해 +${shockOf(s)}%)`;
  if (s.el === 'cold') return '[임시] 젖어 있어 얼어붙는다 (기절)';
  if (s.el === 'blast') return '[임시] 젖어 있어 터지지 않는다';
  return null;
}

/** 시험판(battle-dd.html)의 "속성 시험": 의원은 물, 약초 의원은 불, 길잡이는 번개를 쓴다. 얼음 마법사는 본디 냉기다. 게임에서는 쓰지 않는다 */
const TRIAL: Record<string, Record<string, [string, (s: Skill) => Skill]>> = {
  physician: { mend: ['낫는 물 끼얹기', watery], mendAll: ['다 같이 젖기', watery], glare: ['눈에 물 뿌리기', watery], vial: ['물벼락 쏟기', watery] },
  herbalist: { spit: ['[임시] 불 옮겨붙이기', fiery], jar: ['[임시] 불씨 병 던지기', fiery] },
  scout: { shot: ['[임시] 번개 쏘기', (s) => ({ ...s, el: 'spark' })] },
};
export const trialOf = (p: Profile): Profile => ({ ...p, skills: p.skills.map((s) => { const t = TRIAL[p.key]?.[s.id]; return t ? { ...t[1](s), name: t[0] } : s; }) });
