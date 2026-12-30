// 의뢰 나온 일행(토벌대·철의 기사 일행·주민 파티·라그나)의 싸움 구경 화면을 여닫는다. 대열 전투 화면(battle-dd/view.ts)을 보기 전용으로 띄우고 그동안 세계를 멈춘다.
// 싸움(duelOpen)이 아니므로 전투 기록·전리품·주인공의 몸과는 상관없다.
import { mountBattle, type WatchFight } from '../battle-dd/view';
import type { Outcome } from '../battle-dd/engine';
import { CB } from '../combat/combat';
import { canJoinFieldDuel, duelOpen, joinFieldDuel } from '../combat/duel';
import { fieldBattleOf, fieldFootage, fieldHasRoom } from '../combat/fieldRow';
import { duelBackdrop, duelNight } from '../combat/duelBackdrop';
import { G } from '../core/state';
import { finishTurn } from '../core/turn';
import { J } from '../core/korean';
import type { Foe, Npc } from '../core/types';
import type { FieldTrip } from '../units/questFight';
import { who } from '../units/people';
import { I } from '../map/map';
import { POSTS } from '../map/southwestPosts';
import { P } from '../player/player';
import { awareOf } from '../village/awareness';
import { fightArea, watchFields, watchShow, watchableTrip } from '../village/questWatch';
import { dialogOpen } from './choice';
import { panelOpen } from './panels';
import { partyPortraitUrl, portraitUrl } from './portrait';

/** 다 본 뒤의 한 줄. 혼자면 이름으로, 여럿이면 몇 사람인지로 적는다 */
function endLine(end: Outcome, crew: readonly (Npc | undefined)[]): string {
  const [one] = crew, solo = crew.length === 1 && one;
  const them = solo ? J(who(one), '이', '가') : `${['한', '두', '세', '네'][crew.length - 1]} 사람이`;
  return `${them} ${end === 'win' ? '이겼다' : end === 'fled' ? '물러섰다' : solo ? '쓰러졌다' : '모두 쓰러졌다'}`;
}
/** 판의 hero0…에 선 사람 */
const crewOf = (trip: FieldTrip) => ('crew' in trip ? trip.fight!.crew.map((c) => G.npcs.find((n) => n.id === c.id)) : trip.fight!.crew.map((c) => G.npcs.find((n) => n.partyRole === c.role)));

type WatchView = (watch: WatchFight, backdrop: string, night: number) => { destroy: () => void };
const domView: WatchView = (watch, backdrop, night) => {
  const el = document.createElement('div');
  el.className = 'dd-overlay';
  document.body.appendChild(el);
  const h = mountBattle(el, { backdrop, watch, night });
  return { destroy() { h.destroy(); el.remove(); } };
};
let view = domView;
/** 테스트용: 구경 화면 대신 쓸 것 (null이면 게임 화면) */
export function setWatchView(v: WatchView | null) { view = v ?? domView; }

let open: { paused: boolean; handle: { destroy: () => void } } | null = null;
export const fightWatchOpen = () => !!open;

/** 마지막으로 본 싸움과 거기서 본 라운드. 새로 벌어진 일이 없으면 다시 들어서도 저절로 열지 않는다 */
let last: { fight: object; rounds: number } | null = null;
/** 지금 서 있는 싸움 자리. 밖에서 안으로 들어선 때에만 연다 */
let inside: FieldTrip | null = null;
const canOpen = () => !(open || G.paused || G.dead || G.monthRun || CB || duelOpen() || dialogOpen() || panelOpen());

/** 매 장면 (main.ts): 싸움 자리에 들어서면 구경을 연다. 보기 싫으면 [그만 본다]로 닫고 그 안을 걸어 다닐 수 있다 */
export function fightWatchTick() {
  if (open) return;
  const now = watchFields().find((trip) => fightArea(trip).has(I(P.x, P.y))) ?? null;
  if (now === inside) return;
  if (now && !canOpen()) return; // 대화가 끝난 뒤에 연다
  inside = now;
  if (now && (!last || last.fight !== now.fight || watchShow(now)!.rounds > last.rounds)) show(() => now);
}

/** 고른 상대의 [구경한다] (ui/hud.ts) */
const watchableField = (u: Npc | Foe) =>
  !P.gone && !P.spectator && awareOf(u.x, u.y, 'sight') === 'seen' && fieldBattleOf(u);
export const canWatchFight = (u: Npc | Foe) => !!watchableField(u) || !!watchableTrip(u);
export const canJoinFight = (u: Npc | Foe) => {
  const field = fieldBattleOf(u);
  return !!field && canJoinFieldDuel(field);
};
export function joinFight(u: Npc | Foe) {
  const field = fieldBattleOf(u);
  if (field) joinFieldDuel(field);
}

export function openFightWatch(u: Npc | Foe) {
  const field = watchableField(u);
  if (!field) { show(() => watchableTrip(u)); return; }
  if (!canOpen()) return;
  mountWatch({
    events: fieldFootage(field),
    end: '아직 싸우는 중이다',
    face: (id) => {
      const member = field.members.find((m) => m.unit === id);
      const n = member && G.npcs.find((n) => n.id === member.ref);
      return n && portraitUrl(n);
    },
    onClose: closeFightWatch,
    onJoin: fieldHasRoom(field) && canJoinFieldDuel(field) ? () => {
      closeFightWatch();
      joinFieldDuel(field);
    } : undefined,
  }, duelBackdrop(u.x, u.y) ?? 'plateau', duelNight(u.y));
}

function show(find: () => FieldTrip | null) {
  if (!canOpen()) return;
  finishTurn(); // 나눠 돌던 턴을 끝내고 연다 (core/turn.ts)
  if (G.paused) return;
  const trip = find(), seen = trip && watchShow(trip);
  if (!seen) return;
  last = { fight: trip.fight!, rounds: seen.rounds };
  const crew = crewOf(trip);
  mountWatch({
    events: seen.events,
    end: seen.end ? endLine(seen.end, crew) : '아직 싸우는 중이다',
    face: (id) => { const n = crew[Number(id.replace('hero', ''))]; return n && (n.partyRole ? partyPortraitUrl(n.partyRole) : portraitUrl(n)); },
    onClose: closeFightWatch,
  }, POSTS.find((p) => p.id === trip.id)?.backdrop ?? 'plateau', duelNight(P.y)); // 숲의 왕은 산꼭대기 (combat/duelBackdrop.ts)
}

function mountWatch(watch: WatchFight, backdrop: string, night: number) {
  open = { paused: G.paused, handle: { destroy() {} } };
  G.paused = true;
  open.handle = view(watch, backdrop, night);
}

export function closeFightWatch() {
  if (!open) return;
  const { paused, handle } = open;
  open = null;
  handle.destroy();
  G.paused = paused;
}
