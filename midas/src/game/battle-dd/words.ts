// 기술·상태를 짧은 말로 풀어 쓴다. 전투 화면과 편성 화면이 함께 쓴다.
import { isIdle, lightOf, type Cond, type GearFx } from './gear';
import { shockOf } from './elements';
import { CRACK, LONG, type Buffs, type Element, type Fx, type Kind, type Skill, type Stat } from './roster';

/** 나중에 새로 넣는 임시 문장은 표시를 떼고 보여 준다 */
export const T = (s: string) => s.replace(/\[임시\]\s*/g, '');

/** [이름, % 붙임, 낮을수록 좋음] */
const STAT: Record<Stat, [string, boolean, boolean?]> = {
  acc: ['명중', false], dodge: ['회피', false], prot: ['방어', true], dmg: ['피해', true], spd: ['속도', false], crit: ['치명', true],
  stunRes: ['기절 저항', true], bleedRes: ['출혈 저항', true], blightRes: ['중독 저항', true], moveRes: ['이동 저항', true], debuffRes: ['약화 저항', true], deathRes: ['문턱 버티기', true],
  bleedCh: ['출혈 걸기', true], blightCh: ['중독 걸기', true], critTaken: ['치명 맞을 확률', true, true], dmgTaken: ['받는 피해', true, true], stressTaken: ['받는 긴장', true, true],
  healTaken: ['받는 회복', true], healDone: ['주는 회복', true], calmDone: ['긴장 덜기', true],
  dmgMarked: ['표식에 피해', true], dmgBleeding: ['출혈에 피해', true], critTakenMarked: ['표식일 때 치명 맞을 확률', true, true], dmgGuarded: ['지켜질 때 피해', true],
  maxHp: ['최대 체력', true], virtue: ['각성할 확률', true], stunCh: ['기절 걸기', true], moveCh: ['밀고 끌기', true], debuffCh: ['약화 걸기', true], calmTaken: ['긴장 풀림', true],
  surpriseFoe: ['적을 덮칠 확률', true], surpriseUs: ['기습당할 확률', true, true], food: ['드는 먹을 것', true, true], armStress: ['팔 깨울 때 동료 긴장', true, true],
  scout: ['길 살피기', true], xp: ['경험', true], trapRes: ['함정 저항', true], diseaseRes: ['병 저항', true], starve: ['굶주릴 때 피해', true, true], starveStress: ['굶주릴 때 긴장', true, true],
  campStress: ['야영 끼니 긴장', true, true], modeStress: ['깨어난 팔의 긴장', true, true],
};
const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
export const buffText = (b: Buffs) => (Object.entries(b) as [Stat, number][]).map(([k, n]) => `${STAT[k][0]} ${sign(n)}${STAT[k][1] ? '%' : ''}`).join(', ');
/** 이로우면 +, 해로우면 - */
export const buffSign = (b: Buffs) => Math.sign((Object.entries(b) as [Stat, number][]).reduce((n, [k, v]) => n + Math.sign(v) * (STAT[k][2] ? -1 : 1), 0));

const KIND: Record<Kind, string> = { man: '사람', beast: '짐승', unholy: '산송장', eldritch: '기괴한 것', thing: '물건' };
function condText(c: Cond): string {
  switch (c.k) {
    case 'light>': return `불빛 ${c.n} 넘을 때`;
    case 'light<': return `불빛 ${c.n} 아래`;
    case 'hp<': return `체력 ${c.n}% 아래`;
    case 'hp>': return `체력 ${c.n}% 넘을 때`;
    case 'rank': return `${c.n}번 칸`;
    case 'first': return '첫 라운드';
    case 'later': return '첫 라운드 뒤';
    case 'door': return '문턱에서';
    case 'ranged': return '먼 공격';
    case 'melee': return '붙은 공격';
    case 'vs': return `${KIND[c.kind!]} 상대로`;
    case 'foes': return `${KIND[c.kind!]} 있을 때`;
    case 'vsMark': return '표식 붙은 적에게';
    case 'vsBlight': return '중독된 적에게';
    case 'vsBig': return '큰 적에게';
    case 'marked': return '내게 표식이 있을 때';
    case 'arm': return '';
    case 'camp': return '야영할 때';
    case 'gaze': return '끝의 눈길에만';
  }
}
/** 장신구 효과 한 줄. 이로우면 good, 해로우면 bad, 시험판에서 하는 일이 없으면 idle */
export function gearText(f: GearFx): { text: string; tone: 'good' | 'bad' | 'idle' } {
  const when = f.if ? condText(f.if) : '';
  return { text: buffText({ [f.stat]: f.n }) + (when ? ` (${when})` : ''), tone: isIdle(f) ? 'idle' : buffSign({ [f.stat]: f.n }) > 0 ? 'good' : 'bad' };
}
export function lightText(light: number): string {
  const l = lightOf(light);
  const out: [string, number, string][] = [['우리 회피', l.dodge, ''], ['우리 치명', l.crit, '%'], ['받는 긴장', l.stress, '%'], ['적 명중', l.foeAcc, ''], ['적 피해', l.foeDmg, '%'], ['적 치명', l.foeCrit, '%'],
    ['적을 덮칠 확률', 10 + l.foeSurprised, '%'], ['기습당할 확률', 10 + l.usSurprised, '%']];
  return out.filter(([, n]) => n).map(([k, n, u], i, all) => `${k} ${i < all.length - 2 ? '+' : ''}${n}${u}`).join(' · ');
}
/** 속성 기술의 설명 끝에 붙는 말 */
const EL: Record<Exclude<Element, 'spark'>, string> = { fire: '불', cold: '냉기 (젖은 상대는 기절)', blast: '폭약 (젖은 상대에게는 터지지 않음)' };
const ON = { mark: '표식', stun: '기절', blight: '중독' } as const;
function fxText(f: Fx): string {
  const n = f.n ?? 0;
  const who = f.to === 'me' ? '나: ' : f.to === 'mates' ? '동료들: ' : '';
  const odds = f.chance && f.chance !== 100 ? ` ${f.chance}%` : '';
  const last = f.turns === LONG ? ' (싸움 내내)' : f.turns ? ` (${f.turns}차례)` : '';
  switch (f.do) {
    case 'stun': return `기절 ${f.chance ?? 100}%`;
    case 'bleed': return `출혈 ${n}${last}${odds}`;
    case 'blight': return `중독 ${n}${last}`;
    case 'burn': return `불붙음 ${n}${last}`;
    case 'wet': return `젖음${last}`;
    case 'drowsy': return `${f.turns}차례 뒤 잠듦 (한 차례)`;
    case 'dread': return `불안 ${n}${last}`;
    case 'shove': return `${Math.abs(n)}칸 ${n > 0 ? '밀기' : '끌기'}${odds}`;
    case 'shuffle': return '자리 뒤섞기';
    case 'pin': return `붙잡음${last}`;
    case 'mark': return `${who}표식${last}`;
    case 'unmark': return `${who}표식 지움`;
    case 'unstun': return `${who}기절 깨움`;
    case 'buff': return `${who}${buffText(f.buff ?? {})}${f.only === 'finale' ? ' [막바지 한 방만]' : f.only ? ' [이 기술만]' : ''}${last}`;
    case 'healPct': return `${who}체력 +${n}%`;
    case 'cleanse': return f.dot === 'bleed' ? '출혈을 멎게 한다' : f.dot === 'blight' ? '중독을 멎게 한다' : '이어지는 긴장(불안)을 걷어 낸다';
    case 'cleanseDebuff': return '약화를 걷어 낸다';
    case 'heal': return `${who}체력 +${n}`;
    case 'calm': return `${who}긴장 -${n}${odds}`;
    case 'stress': return `${who}긴장 +${n}${odds}`;
    case 'cure': return `${who}출혈·중독 멎음`;
    case 'guard': return `대신 맞아 줌${last}`;
    case 'guarded': return `나를 대신 맞아 줌${last}`;
    case 'riposte': return `맞으면 되받아침${last}`;
    case 'hide': return `숨음${last}`;
    case 'unhide': return '숨은 적 드러냄';
    case 'clear': return '시체 치움';
    case 'kill': return '목숨을 잃는다';
    case 'lose': return `${who}체력 -${n}`;
    case 'aim': return '선 자리를 찍음';
    case 'unaim': return '찍은 자리 지움';
    case 'charm': return `홀림${last}`;
    case 'cage': return '붙잡음';
    case 'summon': return '불러냄';
    case 'dark': return `불빛 ${sign(-n)}`;
    case 'unguard': return '막아 주기 풀림';
    case 'vigor': return `${who}기력 +${n}`;
    case 'strip': return '이 싸움 동안 방어와 이로운 힘을 벗긴다';
    case 'mode': return n ? '오른팔이 깨어난다' : '오른팔이 잠든다';
  }
}
/** 상대와 상관없는 설명 */
export function skillText(s: Skill): string[] {
  const out: string[] = [];
  if (s.heal) out.push(`회복 ${s.heal[0]}~${s.heal[1]}`);
  if (s.vs) out.push(`${ON[s.vs.on]}에 피해 +${s.vs.dmg}%${s.vs.crit ? `, 치명 +${s.vs.crit}%` : ''}`);
  if (s.also) out.push(`${ON[s.also.on]}에 피해 +${s.also.dmg}%`);
  if (s.vsKind) out.push(`${KIND[s.vsKind.kind]}에 피해 +${s.vsKind.dmg}%`);
  if (s.pierce) out.push('방어 무시');
  if (s.rung) out.push('윗사람에게 피해 +50%', '굶주린 사람과 도적에게 피해 -50%, 나도 벤다');
  if (s.el) out.push(s.el === 'spark' ? `전기${shockOf(s) ? ` (젖은 상대에게 피해 +${shockOf(s)}%)` : ''}` : EL[s.el]);
  out.push(...s.fx.map(fxText));
  if (s.step) out.push(`${Math.abs(s.step)}칸 ${s.step < 0 ? '앞으로' : '뒤로'}`);
  if (s.jet) out.push(T(`두 차례 잇달아 분사하면 점토가 갈라진다 (${buffText(CRACK.buff)}, 체력 -${CRACK.hurt}%)`));
  if (s.all) out.push('한꺼번에');
  if (s.random) out.push('아무에게나');
  if (s.fullCost) out.push(`배부름 ${s.fullCost}`);
  if (s.free) out.push('차례를 쓰지 않음');
  if (s.limit) out.push(`한 싸움에 ${s.limit}번`);
  return out;
}
/** 기술을 고르는 카드 안: 이름, 칸 점, 명중·피해와 하는 일. 시험판 편성(setup.ts)과 본편 싸움 기술 창(ui/skillPanel.ts)이 함께 쓴다 */
export const skillCard = (s: Skill): string => `<b>${T(s.name)}</b>${dots(s)}<span>${[...(s.side === 'enemy' ? [`명중 ${s.acc}`, s.dmg <= -100 ? '피해 없음' : `피해 ${s.dmg > 0 ? '+' : ''}${s.dmg}%`] : []), ...skillText(s)].join(' · ')}</span>`;
/** 쓰는 칸 → 닿는 칸 점 그림 */
export function dots(s: Skill): string {
  const row = (order: number[], on: number[], cls: string, all?: boolean) => order.map((n) => `<i class="${on.includes(n) ? `on ${cls}` : ''}"></i>`).join(all ? '<u></u>' : '');
  return `<span class="dots">${row([4, 3, 2, 1], s.launch, '')}<em>→</em>${s.side === 'self' ? '나' : row(s.side === 'enemy' ? [1, 2, 3, 4] : [4, 3, 2, 1], s.ranks, s.side, s.all)}</span>`;
}

/** 쓰러져 칸을 막고 있는 적을 부르는 말. 대본 싸움(골목 사내·경비병·아버지)에서는 아무도 죽지 않는다 */
export const fallenWord = (b: { script: unknown }) => (b.script ? '쓰러짐' : '시체');
