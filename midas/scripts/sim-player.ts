// 가상의 주인공: 관찰 시뮬에서 평범한 하루(집 → 밭 → 장터 → 밭 → 여관 → 집)를 걷는다.
//
// 측정 전용이다. 게임 코드는 바꾸지 않고, 주인공이 실제로 서는 자리와 카메라만 옮긴다.
// 보는 것(awareOf의 화면 안)과 듣는 것(60칸 안 소리, 2칸 안 엿듣기, 아침 한마디, 여관 주인 이야기)은
// 게임 규칙 그대로 연대기의 playerWitnessed·playerHeard에 남는다.
// 여관에서 저녁마다 주인에게 마을 이야기를 한 번 듣는다.
// --ask any|marked 이면 하루 두 번(장터 11~13시, 여관 17~21시) 화면 안 주민 하나에게 실제 말 걸기(talk)를 한다.
//   any: 아무에게나. marked: 머리 위에 표시(npcBubbleOf)가 뜨거나 붕대(hasBandage)를 감은 사람을 먼저 고른다. 둘의 차이가 "보이게 하기"의 효과다.
//   talkLine이 세계 난수(chance)를 쓰므로 --ask를 켜면 세계 흐름이 달라진다. 기준선은 --ask 판끼리만 비교한다.

import { G } from '../src/game/core/state';
import { hourOf, dayOf } from '../src/game/core/time';
import { B, I, bidA, firstOpenFloor, homePlot, innH, marketT, outsideOf, pass, W, OUTDOOR_H } from '../src/game/map/map';
import { moveParentsOut } from '../src/game/prologue/ch6';
import { roadPath } from '../src/game/map/path';
import { P } from '../src/game/player/player';
import { cam, seen } from '../src/game/render/screen';
import { dialogKey, dialogOpen, frontChoiceLabels, frontSpeakerName, frontText, pickChoice, pickLastChoice } from '../src/game/ui/choice';
import { villageBriefingText } from '../src/game/village/briefing';
import { HEAR } from '../src/game/village/awareness';
import { attitudeOf, sightOf } from '../src/game/units/awareness';
import { PLAYER_ID } from '../src/game/units/thoughts';
import { hash01 } from '../src/game/core/random';
import { talk } from '../src/game/player/actions';
import { momentsOf } from '../src/game/render/moments';
import { npcBubbleOf } from '../src/game/render/sprites';
import { hasBandage } from '../src/game/units/body';
import { closeStore } from '../src/game/ui/storePanel';
import { closeLimbShop } from '../src/game/ui/limbShop';
import { CB } from '../src/game/combat/combat';
import { duelOpen } from '../src/game/combat/duel';
import { fishing } from '../src/game/player/fishingMini';
import { storeOpen } from '../src/game/ui/storePanel';
import type { Building, ChronicleEntry, Pos } from '../src/game/core/types';

/** 한 턴(2분)에 걷는 칸 수 */
const STEPS_PER_TURN = 6;

interface Spot { name: string; building?: Building; outside: Pos; inside?: Pos }

const home = (): Spot => ({ name: '집', building: P.home, outside: outsideOf(P.home), inside: firstOpenFloor(P.home) });
const field = (): Spot => ({ name: '밭', outside: [homePlot[0], homePlot[1] + 1] });
const market = (): Spot => ({ name: '장터', outside: marketT[Math.floor(marketT.length / 2)] });
const inn = (): Spot => ({ name: '여관', building: innH, outside: outsideOf(innH), inside: firstOpenFloor(innH) });

/** 시각별 자리. 7시 전과 21시 뒤는 집, 낮에는 밭과 장터, 저녁은 여관(17~21시) */
function spotAt(h: number): Spot {
  if (h < 7 || h >= 21) return home();
  if (h < 11) return field();
  if (h < 13) return market();
  if (h < 17) return field();
  return inn();
}

let path: number[] = [];
let pathTo = '';
let briefedDay = -1;
export const virtualPlayerStats = {
  dialogs: 0, briefings: 0, unreachable: 0, hid: 0, choices: {} as Record<string, number>,
  /** 숨은 턴을 '누구 때문에 · 그때 가려던 자리 · 주인공이 이미 집 안이었나'로 센다 */
  hidBy: {} as Record<string, number>,
  /** 숨은 턴이 있던 날별 턴 수 */
  hidDays: {} as Record<number, number>,
  /** 집 안 일(집 난동·돌손·팔 팔기) 연대기 줄 가운데 문 밖 소문(chronicleId)이 생긴 수와 안 생긴 수 */
  doorstep: {} as Record<string, { rumor: number; none: number }>,
  /** 말 걸기(--ask): 건 횟수, 표시가 뜬 사람에게 건 횟수, 고를 사람이 없던 횟수, 말 걸기로 새로 알게 된 연대기 줄 수 */
  asks: 0, asksMarked: 0, askNoOne: 0, askHeard: 0, askStuck: 0,
  /** 세계 턴 직전에 게임이 멈춰 있던 까닭 (측정 도구가 풀지 못한 창) */
  pausedBy: {} as Record<string, number>,
  /** 말을 건 사람의 머리 위 표시 (없으면 '표시 없음') */
  askMarks: {} as Record<string, number>,
};

type AskMode = '' | 'any' | 'marked';
let askMode: AskMode = '';
const askedSlot = new Set<string>();

export function setupVirtualPlayer(mode = '', story = 'free') {
  askMode = mode === 'any' || mode === 'marked' ? mode : '';
  P.gone = false;
  P.story = story === 'main' ? 'main' : 'free';
  if (story === 'main') {
    P.fugitive = true;
    moveParentsOut(P.home);
  }
  [P.x, P.y] = firstOpenFloor(P.home);
}

const buildingAt = (x: number, y: number) => {
  const b = B[bidA[I(x, y)]];
  return b?.warp ? b : undefined;
};

function placeCamera() {
  const room = buildingAt(P.x, P.y)?.warp;
  const fit = (p: number, lo: number, size: number, span: number) => Math.max(lo, Math.min(lo + Math.max(0, size - span), p - Math.floor(span / 2)));
  cam.camX = room ? fit(P.x, room.x, room.w, cam.cols) : fit(P.x, 0, W, cam.cols);
  cam.camY = room ? fit(P.y, room.y, room.h, cam.rows) : fit(P.y, 0, OUTDOOR_H, cam.rows);
}

/** 떠 있는 대화창을 닫는다. 말은 넘기고, 선택지는 마지막 것(대개 그냥 둔다·거절)을 고른다. Enter는 첫 선택지(돈을 쓰거나 일을 떠맡는 쪽)를 고르므로 쓰지 않는다 */
function closeDialogs() {
  for (let guard = 0; dialogOpen() && guard < 50; guard++) {
    virtualPlayerStats.dialogs++;
    const labels = frontChoiceLabels();
    if (!labels.length) { dialogKey('Escape'); continue; }
    // 마지막 선택지를 고른다. 선택지가 다섯 개를 넘어 쪽이 나뉘면 "위로 가기"로는 마지막에 닿지 못해 대화창이 남았다
    const picked = pickLastChoice();
    virtualPlayerStats.choices[picked] = (virtualPlayerStats.choices[picked] ?? 0) + 1;
  }
}

/**
 * 화면 안 가까운 주민 하나 곁에 서서 실제 말 걸기(talk)를 한다. 하루 자리(slot)마다 한 번.
 * 고르기는 hash01이라 세계 난수를 쓰지 않는다(말 걸기 안의 talkLine은 쓴다).
 */
function askSomeone(slot: number) {
  const key = `${dayOf()}:${slot}`;
  if (!askMode || askedSlot.has(key)) return;
  const near = (n: { x: number; y: number }) => Math.max(Math.abs(n.x - P.x), Math.abs(n.y - P.y));
  const all = G.npcs.filter((n) => near(n) <= 8 && seen(n.x, n.y) && n.key !== 'sleep' && n.home !== P.home
    && attitudeOf(n) !== '적대' && n.body.몸통.hp > 0 && n.body.머리.hp > 0);
  if (!all.length) return; // 아직 아무도 없으면 다음 턴에 다시 본다 (이 자리에 있는 동안)
  askedSlot.add(key);
  const marked = askMode === 'marked' ? all.filter((n) => npcBubbleOf(n, G.mins) || momentsOf(n, G.mins).length || hasBandage(n, G.mins)) : [];
  const pool = marked.length ? marked : all;
  const n = pool[Math.floor(hash01(dayOf(), slot, 7717) * pool.length)];
  const spotNext = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]
    .map(([dx, dy]) => [n.x + dx, n.y + dy] as Pos).find(([x, y]) => pass(x, y) && buildingAt(x, y) === buildingAt(n.x, n.y));
  if (!spotNext) { virtualPlayerStats.askNoOne++; return; }
  [P.x, P.y] = spotNext;
  path = [];
  const mark = npcBubbleOf(n, G.mins);
  const bandaged = hasBandage(n, G.mins);
  const tag = mark ? (mark.kind === 'emotion' ? mark.emotion : mark.kind) : momentsOf(n, G.mins)[0]?.feeling ?? (bandaged ? '붕대' : '표시 없음');
  virtualPlayerStats.askMarks[tag] = (virtualPlayerStats.askMarks[tag] ?? 0) + 1;
  if (mark && bandaged) virtualPlayerStats.askMarks['붕대(표시와 함께)'] = (virtualPlayerStats.askMarks['붕대(표시와 함께)'] ?? 0) + 1;
  virtualPlayerStats.asks++;
  if (mark || bandaged) virtualPlayerStats.asksMarked++;
  const knownBefore = G.chronicle.filter((e) => e.playerHeard || e.playerWitnessed).length;
  G.sel = n;
  talk();
  pickChoice('별일 없는지'); // 궁금해서 물어보는 사람을 흉내 낸다 (village/askNews.ts)
  closeDialogs(); // 대화창이 떠 있으면 세계 턴이 멈추므로 그 자리에서 닫는다
  closeStore(); // 가게 주인에게 말을 걸면 가게 창이 열린다. 사지 않고 닫는다
  closeLimbShop();
  closeDialogs();
  if (G.paused) virtualPlayerStats.askStuck++;
  virtualPlayerStats.askHeard += G.chronicle.filter((e) => e.playerHeard || e.playerWitnessed).length - knownBefore;
}

/** 세계 한 턴 전에 부른다: 주인공을 오늘 이 시각의 자리로 걸리고, 카메라를 맞추고, 떠 있는 대화창을 닫는다. */
export function stepVirtualPlayer() {
  closeDialogs();
  P.full = Math.max(P.full, 60);
  P.stamina = P.maxStamina;
  // 적대하는 것이 가까이 있으면 그 턴은 집 안으로 피한다. 전투 화면은 브라우저가 있어야 열리므로 측정에서는 싸우지 않는다
  const near = (u: { x: number; y: number }) => Math.max(Math.abs(u.x - P.x), Math.abs(u.y - P.y));
  const foe = G.foes.find((f) => attitudeOf(f) === '적대' && near(f) <= sightOf(f) + STEPS_PER_TURN * 2);
  const npc = foe ? undefined : G.npcs.find((n) => attitudeOf(n) === '적대' && near(n) <= sightOf(n) + STEPS_PER_TURN * 2);
  if (foe || npc) {
    virtualPlayerStats.hid++;
    const who = foe ? `${foe.kind} ${foe.name}` : `주민 ${npc!.name}(${npc!.job})`;
    const inside = buildingAt(P.x, P.y) === P.home ? '집 안' : '밖';
    const key = `${who} · ${spotAt(hourOf()).name} · ${inside} · ${near((foe ?? npc)!)}칸`;
    virtualPlayerStats.hidBy[key] = (virtualPlayerStats.hidBy[key] ?? 0) + 1;
    virtualPlayerStats.hidDays[dayOf()] = (virtualPlayerStats.hidDays[dayOf()] ?? 0) + 1;
    [P.x, P.y] = firstOpenFloor(P.home);
    path = [];
    placeCamera();
    return;
  }
  const spot = spotAt(hourOf());
  const here = buildingAt(P.x, P.y);
  if (spot.building && here === spot.building) {
    if (spot.building === innH && briefedDay !== dayOf()) {
      briefedDay = dayOf();
      villageBriefingText('inn', G.npcs.find((n) => n.home === innH));
      virtualPlayerStats.briefings++;
    }
    if (spot.building === innH) askSomeone(1);
  } else {
    if (here) {
      [P.x, P.y] = outsideOf(here);
      path = [];
    }
    if (pathTo !== spot.name || !path.length) {
      pathTo = spot.name;
      path = roadPath(P.x, P.y, spot.outside[0], spot.outside[1]) ?? [];
      if (!path.length && (P.x !== spot.outside[0] || P.y !== spot.outside[1])) {
        virtualPlayerStats.unreachable++;
        [P.x, P.y] = spot.outside;
      }
    }
    for (let k = 0; k < STEPS_PER_TURN && path.length; k++) {
      const c = path.shift()!;
      P.x = c % W;
      P.y = Math.floor(c / W);
    }
    if (!path.length && spot.inside && P.x === spot.outside[0] && P.y === spot.outside[1]) [P.x, P.y] = spot.inside;
    if (!path.length && spot.name === '장터') askSomeone(0);
  }
  placeCamera();
  closeStore();
  closeLimbShop();
  closeDialogs();
  if (G.paused) {
    const why = `대화창 ${dialogOpen()} · 가게 ${storeOpen()} · 대치 ${duelOpen()} · 지도 전투 ${!!CB} · 낚시 ${fishing.phase}`;
    virtualPlayerStats.pausedBy[why] = (virtualPlayerStats.pausedBy[why] ?? 0) + 1;
    console.error(JSON.stringify({ paused: why, day: dayOf(), hour: hourOf(), P: [P.x, P.y], combat: CB && { reason: CB.reason, fighters: CB.fighters.map((f) => `${f.side}:${f.name}`) }, dialog: dialogOpen() ? `${frontSpeakerName()}: ${frontText()} [${frontChoiceLabels().join('/')}]` : undefined }));
  }
}

// ── 놓친 사건 진단 ──────────────────────────────────────────────
// 연대기 줄이 생긴 그 턴에, 주인공과 얽힌 사람이 어디 있었는지 적어 둔다.
// 끝에서 길이 3 이상 사슬의 고리를 "왜 몰랐나"로 나눠 센다. 측정 전용이며 게임 상태는 읽기만 한다.

interface Snap { kind: string; hour: number; spot: string; reason: string; place: string; dist: number }
const snaps = new Map<number, Snap>();

/** 건물 안이면 건물 이름, 바깥이면 '바깥'. (outerZoneAt은 성 안 장터까지 네 구역으로 나눠 부르므로 성 밖인지 가리는 데 쓰지 않는다) */
function placeName(x: number, y: number) {
  return buildingAt(x, y)?.name ?? '바깥';
}

/** 세계 한 턴 뒤에, 이번 턴에 새로 생긴 연대기 줄을 넘긴다. */
export function noteChronicle(entries: ChronicleEntry[]) {
  const playerRoom = buildingAt(P.x, P.y);
  for (const e of entries) {
    const people = G.npcs.filter((n) => e.who.includes(n.id) && n.id !== PLAYER_ID);
    const mine = e.who.includes(PLAYER_ID) || e.houses.includes(B.indexOf(P.home));
    let reason: string;
    let place = '';
    let dist = Infinity;
    if (mine) reason = '주인공 일';
    else if (!people.length) reason = '자리 없음 (집만·사라진 사람)';
    else {
      for (const n of people) {
        const d = Math.hypot(n.x - P.x, n.y - P.y);
        if (d < dist) { dist = d; place = placeName(n.x, n.y); }
      }
      if (e.kind === 'hunger' || e.kind === 'noStone') reason = '집 형편 점검';
      else {
        const rooms = people.map((n) => buildingAt(n.x, n.y));
        const onScreen = people.some((n, i) => seen(n.x, n.y) && (!rooms[i] || rooms[i] === playerRoom));
        if (onScreen) reason = '화면 안';
        else if (rooms.every((r) => r && r !== playerRoom)) reason = '다른 방 안';
        else if (dist <= HEAR) reason = '바깥 60칸 안 (화면 밖)';
        else reason = '바깥 60칸 밖';
      }
    }
    const doorKind = e.kind === 'rampage' ? (e.text.includes('집에서') ? '집 난동' : '') : e.kind === 'stoneHand' || e.kind === 'armSold' ? e.kind : '';
    if (doorKind) {
      const d = (virtualPlayerStats.doorstep[doorKind] ??= { rumor: 0, none: 0 });
      if (G.rumorFeed.some((f) => f.chronicleId === e.id)) d.rumor++;
      else d.none++;
    }
    snaps.set(e.id, { kind: e.kind, hour: hourOf(), spot: spotAt(hourOf()).name, reason, place, dist: Math.round(dist) });
  }
}

const known = (e: ChronicleEntry) => !!(e.playerWitnessed || e.playerHeard);

/** 끝에서 부른다: 길이 3 이상 사슬 고리 가운데 모른 것을 이유·종류·자리별로 센다. */
export function missReport(entries: ChronicleEntry[], chainOf: (e: ChronicleEntry) => ChronicleEntry[]) {
  const causes = new Set(entries.map((e) => e.causeId));
  const links = new Map<number, ChronicleEntry>();
  for (const e of entries) {
    if (causes.has(e.id)) continue;
    const chain = chainOf(e);
    if (chain.length >= 3) for (const c of chain) links.set(c.id, c);
  }
  const bump = (o: Record<string, number>, k: string) => { o[k] = (o[k] ?? 0) + 1; };
  const byReason: Record<string, { known: number; missed: number }> = {};
  const missedKind: Record<string, number> = {};
  const knownKind: Record<string, number> = {};
  const missedPlace: Record<string, number> = {};
  const missedSpot: Record<string, number> = {};
  const onScreenMissed: string[] = [];
  const reasonKind: Record<string, number> = {};
  const samples: Record<string, string[]> = {};
  for (const e of links.values()) {
    const s = snaps.get(e.id);
    const reason = s?.reason ?? '기록 없음 (시뮬 시작 전)';
    byReason[reason] ??= { known: 0, missed: 0 };
    if (known(e)) { byReason[reason].known++; bump(knownKind, e.kind); continue; }
    byReason[reason].missed++;
    bump(missedKind, e.kind);
    bump(reasonKind, `${reason} · ${e.kind}`);
    if ((samples[reason] ??= []).length < 6) samples[reason].push(`${e.day}일 ${s?.hour.toFixed(1)}시 ${s?.place ?? ''} ${s?.dist ?? ''}칸 [${e.kind}] ${e.text}`);
    if (s?.place) bump(missedPlace, s.place);
    if (s) bump(missedSpot, `${s.spot} ${s.hour}시`);
    if (reason === '화면 안' && onScreenMissed.length < 12) onScreenMissed.push(`${e.day}일 ${s?.hour}시 [${e.kind}] ${e.text}`);
  }
  const top = (o: Record<string, number>, n = 12) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
  return { links: links.size, byReason, missedKind: top(missedKind, 20), knownKind: top(knownKind, 20), missedPlace: top(missedPlace), missedSpot: top(missedSpot), onScreenMissed, reasonKind: top(reasonKind, 30), samples };
}
