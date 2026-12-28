// [인연] 창: 지금 마을에 있는 사람을 모두 초상화 카드로 보여 준다 (스타듀밸리의 이웃 목록처럼). 반 친구는 반 친구 쪽에만 오른다.
//   카드 하나 = 초상화 + 이름 + 하는 일 + 하트 다섯 칸(인연) + 인연 이름(bondLabel)
//   한 쪽에 6장(2열 × 3줄). 이웃은 볼일로 찾아가는 사람(VISIT_JOBS)이 첫 두 쪽에 오고, 그다음은 아는 사람 먼저, 그 안에서 인연이 깊은 사람부터. 카드를 누르면 그 사람의 인물 카드(recordPanel)가 열린다
//   카드 오른쪽 아래 [찾아가기]를 누르면 주인공이 그 사람이 있는 데로 걸어간다 (ui/input.ts visitNpc)
// 초상화는 픽셀 캔버스에 줄여 찍으면 깨지므로 대화창처럼 DOM 오버레이(placePortraitOverlay)로 올린다.

import { G } from '../core/state';
import type { Npc } from '../core/types';
import { P } from '../player/player';
import { BASE_H, BASE_W, ctx } from '../render/screen';
import { isDowned } from '../units/body';
import { bondLabel } from '../units/relations';
import { canInvite, inviteBlockReason } from '../village/classmateCompanion';
import { corners, nine, sprite } from './assets';
import { dialogOpen } from './choice';
import { endingOpen } from './endings';
import { type GrimTab, drawGrimTabs } from './grimTabs';
import { HEARTS_W, drawHearts } from './hearts';
import { addHit } from './hits';
import { placePortraitOverlay, portraitOf } from './portrait';
import { openRecord } from './recordPanel';
import { playSfx } from './sfx';
import { DIM, GOLD, INK, clip, text, textWidth } from './text';
import { button } from './widgets';

const PER_PAGE = 6;
const SLOTS = Array.from({ length: PER_PAGE }, (_, i) => `social${i}`);

const VISIT = '찾아가기';
let visit: (n: Npc) => void = () => {};
/** [찾아가기]를 눌렀을 때 할 일을 정한다 (걷기는 ui/input.ts가 안다) */
export function onVisit(fn: (n: Npc) => void) {
  visit = fn;
}
const visitWidth = () => textWidth(VISIT, 7) + 10;
/** 카드의 [찾아가기] 버튼. 카드 누르기보다 나중에 그려야 버튼이 먼저 눌린다 */
function visitButton(n: Npc, right: number, y: number) {
  button(`social-visit-${n.id}`, right - visitWidth(), y, VISIT, () => visit(n), { font: 7 }, visitWidth());
}

export type SocialSubTab = 'neighbors' | 'classmates';
let socialSub: SocialSubTab = 'neighbors';

/** 인연 창 안의 하위 탭(이웃 / 반 친구) */
export const socialSubTab = () => socialSub;
export function setSocialSub(tab: SocialSubTab) {
  socialSub = tab;
}

/** 정체를 숨기고 있어 목록에 올리면 들키는 사람: 멀리서 지켜보는 감시꾼, 아직 만나지 못한 도망자 */
const inHiding = (n: Npc) => !!n.watch || (!!n.fugitive && !n.met);

/** 주인공이 볼일로 찾아가는 사람. 이 순서대로 직업마다 한 사람씩 이웃 첫 두 쪽(12장)에 온다 (2026-12-26 사용자 요청) */
export const VISIT_JOBS = [
  '학자', '잡화점 주인', '대장장이', '의원', '목수 겸 수레공', '재봉사',
  '의수 장인', '상인', '제빵사', '여관 주인', '낚시꾼', '숲 사냥꾼',
];

/**
 * 이웃 목록: 반 친구를 뺀 모든 사람(주인공 식구·외지인도).
 * 볼일로 찾아가는 사람 → 아는 사람 → 인연이 깊은 사람 순. 같은 직업이 여럿이면 그 가운데 가장 앞선 한 사람만 앞으로 온다
 */
export function socialList(): Npc[] {
  const all = G.npcs
    .filter((n) => !G.students.includes(n) && !inHiding(n))
    .sort((a, b) => Number(b.met) - Number(a.met) || (b.bond || 0) - (a.bond || 0) || a.name.localeCompare(b.name));
  const first = VISIT_JOBS.map((job) => all.find((n) => n.job === job)).filter((n): n is Npc => !!n);
  return [...first, ...all.filter((n) => !first.includes(n))];
}

/** 반 친구 목록: 클라라(G.students[0])를 맨 위에 두고, 나머지는 마을에 있는 사람 우선 → 인연순 */
export function classmateList(): Npc[] {
  if (!G.students.length) return [];
  const [clara, ...rest] = G.students;
  const aliveRank = (n: Npc) => (G.npcs.includes(n) || n.abroad ? 0 : 1);
  const sorted = rest.slice().sort((a, b) => aliveRank(a) - aliveRank(b) || (b.bond || 0) - (a.bond || 0) || a.name.localeCompare(b.name));
  return [clara, ...sorted];
}

export interface ClassmateSummary {
  isClara: boolean;
  status: string;
  path: string;
  invitable: boolean;
  inviteText: string;
}

/** 반 친구 한 명의 요약(생사·뒤틀림, 하는 일, 동료 초대 가능 여부와 까닭) */
export function classmateSummary(n: Npc): ClassmateSummary {
  const isClara = n === G.students[0];
  const twisted = G.foes.some((f) => f.kind === 'tw' && (f.origin === n.name || (f.classmate && n.plannedClassmate)));
  let status: string;
  if (isClara && P.arm) status = '오른팔';
  else if (n.abroad) status = '유학 중';
  else if (G.npcs.includes(n)) status = isDowned(n.body) ? '쓰러짐' : '살아 있음';
  else if (twisted) status = '뒤틀림';
  else status = '숨짐';

  let path: string;
  if (isClara && P.arm) path = '오른팔에 묶임';
  else if (n.abroad) path = '연방 2단계 유학';
  else if (n.school && !n.school.done) path = '무상 학교에서 2단계를 배우는 중';
  else if (n.job === '기사') path = n.backDay === undefined ? '기사' : '기사 (연방 귀환)';
  else path = n.job;

  const invitable = canInvite(n);
  const reason = invitable ? null : inviteBlockReason(n);
  const inviteText = invitable ? '동료 가능' : (reason ?? '부를 수 없다');
  return { isClara, status, path, invitable, inviteText };
}

/** 인연 창의 초상화 오버레이를 모두 숨긴다 (창을 닫거나 다른 창으로 바꿀 때) */
export function hideSocialPortraits() {
  for (const s of SLOTS) placePortraitOverlay(s, null, 0, 0, 0, 0);
}

function drawCard(n: Npc, slot: string, cx: number, cy: number, cw: number, ch: number, overlayOk: boolean) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(cx, cy, cw, ch);
  ctx.strokeStyle = '#7a5638';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1);
  const ps = ch - 6;
  const px = cx + 3;
  const py = cy + 3;
  ctx.fillStyle = '#2b2a2e';
  ctx.fillRect(px, py, ps, ps);
  const img = portraitOf(n);
  const overlaid = overlayOk && placePortraitOverlay(slot, img, px, py, ps, ps, 6);
  if (!overlaid) {
    placePortraitOverlay(slot, null, 0, 0, 0, 0);
    if (img) ctx.drawImage(img, px, py, ps, ps);
    else sprite('iconBody', px + Math.floor((ps - 8) / 2), py + Math.floor((ps - 8) / 2));
  }
  corners('White', px - 1, py - 1, ps + 2, ps + 2);
  const tx = px + ps + 5;
  const tw = cx + cw - tx - 3;
  // 좁은 화면이라 인연 이름 옆에 버튼이 안 들어가면 이름 옆으로 올린다
  const beside = tx + HEARTS_W + 4 + textWidth(bondLabel(n.bond), 7) + 4 + visitWidth() <= cx + cw - 3;
  const nameW = beside ? tw : tw - visitWidth() - 3;
  text(clip(n.name, 9, nameW), tx, cy + 3, 9, GOLD);
  text(clip(n.job, 7, nameW), tx, cy + 14, 7, DIM);
  const hw = drawHearts(tx, cy + ch - 10, n.bond || 0);
  const label = bondLabel(n.bond);
  if (tx + hw + 4 + textWidth(label, 7) <= cx + cw - 3) text(label, tx + hw + 4, cy + ch - 11, 7, n.bond && n.bond < 0 ? '#c9a0a0' : INK);
  addHit(`social-card-${n.id}`, cx, cy, cw, ch, () => {
    playSfx('click');
    hideSocialPortraits();
    openRecord(n);
  });
  visitButton(n, cx + cw - 3, beside ? cy + ch - 19 : cy + 3);
}

function drawClassmateCard(n: Npc, slot: string, cx: number, cy: number, cw: number, ch: number, overlayOk: boolean) {
  const info = classmateSummary(n);
  ctx.fillStyle = info.isClara ? 'rgba(60, 42, 24, 0.42)' : 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(cx, cy, cw, ch);
  ctx.strokeStyle = info.isClara ? '#b88a4a' : '#7a5638';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1);
  const ps = ch - 6;
  const px = cx + 3;
  const py = cy + 3;
  ctx.fillStyle = '#2b2a2e';
  ctx.fillRect(px, py, ps, ps);
  const img = portraitOf(n);
  const overlaid = overlayOk && placePortraitOverlay(slot, img, px, py, ps, ps, 6);
  if (!overlaid) {
    placePortraitOverlay(slot, null, 0, 0, 0, 0);
    if (img) ctx.drawImage(img, px, py, ps, ps);
    else sprite('iconBody', px + Math.floor((ps - 8) / 2), py + Math.floor((ps - 8) / 2));
  }
  corners('White', px - 1, py - 1, ps + 2, ps + 2);
  const tx = px + ps + 5;
  const tw = cx + cw - tx - 3;
  const stW = textWidth(info.status, 7);
  const nameW = Math.max(24, tw - stW - 4);
  text(clip(n.name, 9, nameW), tx, cy + 1, 9, GOLD);
  text(info.status, cx + cw - 3 - stW, cy + 3, 7, info.isClara ? '#d4b27a' : DIM);
  const here = G.npcs.includes(n);
  const lineW = here ? tw - visitWidth() - 3 : tw;
  // 이름 → 하는 일 → 하트(이웃 카드와 같은 인연 표시) → 동료 가능 여부, 네 줄
  text(clip(info.path, 7, lineW), tx, cy + 11, 7, INK);
  drawHearts(tx, cy + 20, n.bond ?? 0);
  text(clip(info.inviteText, 7, lineW), tx, cy + 26, 7, info.invitable ? '#8fd18f' : DIM);
  if (here) {
    addHit(`social-card-${n.id}`, cx, cy, cw, ch, () => {
      playSfx('click');
      hideSocialPortraits();
      openRecord(n);
    });
    visitButton(n, cx + cw - 3, cy + ch - 19);
  }
}

/** 인연 창 그리기. page는 panels.ts의 panel.page를 그대로 쓴다 */
export function drawSocial(view: { page: number }, close: () => void, onTab: (tab: GrimTab) => void) {
  const x = 6;
  const y = 14;
  const W = BASE_W - 12;
  const H = BASE_H - 18;
  addHit('social-bg', 0, 0, BASE_W, BASE_H, () => {});
  drawGrimTabs(x, y, 'social', onTab);
  nine('grimPanel', x, y, W, H);
  text('인연', x + 12, y + 6, 11, GOLD);

  // 이웃 / 반 친구 전환 버튼 (한 번 클릭·터치로 전환)
  const subY = y + 5;
  button('social-sub-neighbors', x + 44, subY, '이웃', () => {
    socialSub = 'neighbors';
    view.page = 0;
  }, { on: socialSub === 'neighbors', font: 7 }, 32);
  button('social-sub-classmates', x + 79, subY, '반 친구', () => {
    socialSub = 'classmates';
    view.page = 0;
  }, { on: socialSub === 'classmates', font: 7 }, 66);

  const list = socialSub === 'classmates' ? classmateList() : socialList();
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  if (view.page < 0 || view.page >= pages) view.page = 0;
  const shown = list.slice(view.page * PER_PAGE, view.page * PER_PAGE + PER_PAGE);
  const countTxt = `${list.length}명`;
  text(countTxt, x + W - 12 - textWidth(countTxt, 7), y + 9, 7, DIM);

  const top = y + 24;
  const gap = 3;
  const cw = Math.floor((W - 24 - gap) / 2);
  const ch = 35;
  const overlayOk = !dialogOpen() && !endingOpen();
  SLOTS.forEach((slot, i) => {
    const n = shown[i];
    if (!n) {
      placePortraitOverlay(slot, null, 0, 0, 0, 0);
      return;
    }
    const col = i % 2;
    const row = Math.floor(i / 2);
    if (socialSub === 'classmates') drawClassmateCard(n, slot, x + 12 + col * (cw + gap), top + row * (ch + gap), cw, ch, overlayOk);
    else drawCard(n, slot, x + 12 + col * (cw + gap), top + row * (ch + gap), cw, ch, overlayOk);
  });
  if (!list.length) text(socialSub === 'classmates' ? '같은 반 친구가 없다' : '아직 아는 사람이 없다', x + 12, top + 4, 9, DIM);

  const by = y + H - 22;
  text(`${view.page + 1}/${pages}`, x + 12, by + 4, 7, DIM);
  let bx = x + W - 10;
  const closeLabel = '닫기';
  bx -= textWidth(closeLabel) + 10;
  button('social-close', bx, by, closeLabel, close);
  bx -= 46;
  button('social-next', bx, by, '다음', () => (view.page = Math.min(pages - 1, view.page + 1)), { disabled: view.page >= pages - 1 }, 42);
  bx -= 46;
  button('social-prev', bx, by, '이전', () => (view.page = Math.max(0, view.page - 1)), { disabled: view.page <= 0 }, 42);
}
