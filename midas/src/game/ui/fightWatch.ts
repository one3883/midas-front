// 토벌대의 싸움 구경 화면을 여닫는다. 대열 전투 화면(battle-dd/view.ts)을 보기 전용으로 띄우고 그동안 세계를 멈춘다.
// 싸움(duelOpen)이 아니므로 전투 기록·전리품·주인공의 몸과는 상관없다.
import { mountBattle, type WatchFight } from '../battle-dd/view';
import type { Outcome } from '../battle-dd/engine';
import { CB } from '../combat/combat';
import { duelOpen } from '../combat/duel';
import { G } from '../core/state';
import { finishTurn } from '../core/turn';
import type { Foe, Npc, PartyFight, PartyTrip } from '../core/types';
import { I } from '../map/map';
import { POSTS } from '../map/southwestPosts';
import { P } from '../player/player';
import { fightArea, watchField, watchShow, watchableTrip } from '../village/questWatch';
import { dialogOpen } from './choice';
import { panelOpen } from './panels';
import { partyPortraitUrl } from './portrait';

const END: Record<Outcome, string> = { win: '네 사람이 이겼다', fled: '네 사람이 물러섰다', lose: '네 사람이 모두 쓰러졌다' };

type WatchView = (watch: WatchFight, backdrop: string) => { destroy: () => void };
const domView: WatchView = (watch, backdrop) => {
  const el = document.createElement('div');
  el.className = 'dd-overlay';
  document.body.appendChild(el);
  const h = mountBattle(el, { backdrop, watch });
  return { destroy() { h.destroy(); el.remove(); } };
};
let view = domView;
/** 테스트용: 구경 화면 대신 쓸 것 (null이면 게임 화면) */
export function setWatchView(v: WatchView | null) { view = v ?? domView; }

let open: { paused: boolean; handle: { destroy: () => void } } | null = null;
export const fightWatchOpen = () => !!open;

/** 마지막으로 본 싸움과 거기서 본 라운드. 새로 벌어진 일이 없으면 다시 들어서도 저절로 열지 않는다 */
let last: { fight: PartyFight; rounds: number } | null = null;
/** 지금 싸움 자리 안에 서 있나. 밖에서 안으로 들어선 때에만 연다 */
let inside = false;
const canOpen = () => !(open || G.paused || G.dead || G.monthRun || CB || duelOpen() || dialogOpen() || panelOpen());

/** 매 장면 (main.ts): 싸움 자리에 들어서면 구경을 연다. 보기 싫으면 [그만 본다]로 닫고 그 안을 걸어 다닐 수 있다 */
export function fightWatchTick() {
  if (open) return;
  const trip = watchField(), now = !!trip && fightArea(trip).has(I(P.x, P.y));
  if (now === inside) return;
  if (now && !canOpen()) return; // 대화가 끝난 뒤에 연다
  inside = now;
  if (now && (last?.fight !== trip!.fight || watchShow(trip!)!.rounds > last!.rounds)) show(watchField);
}

/** 고른 상대의 [구경한다] (ui/hud.ts) */
export const openFightWatch = (u: Npc | Foe) => show(() => watchableTrip(u));

function show(find: () => PartyTrip | null) {
  if (!canOpen()) return;
  finishTurn(); // 나눠 돌던 턴을 끝내고 연다 (core/turn.ts)
  if (G.paused) return;
  const trip = find(), seen = trip && watchShow(trip);
  if (!seen) return;
  last = { fight: trip.fight!, rounds: seen.rounds };
  const roles = trip.fight!.crew.map((c) => c.role);
  open = { paused: G.paused, handle: { destroy() {} } };
  G.paused = true;
  open.handle = view({
    events: seen.events,
    end: seen.end ? END[seen.end] : '아직 싸우는 중이다',
    face: (id) => partyPortraitUrl(roles[Number(id.replace('hero', ''))]),
    onClose: closeFightWatch,
  }, POSTS.find((p) => p.id === trip.id)?.backdrop ?? 'plateau'); // 숲의 왕은 산꼭대기 (combat/duelBackdrop.ts)
}

export function closeFightWatch() {
  if (!open) return;
  const { paused, handle } = open;
  open = null;
  handle.destroy();
  G.paused = paused;
}
