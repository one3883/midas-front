// 여관 의뢰 게시판의 [파티 모집] (ui/questPanel.ts가 나무판 안에 그린다, 2027-01-01 사용자 요청).
// 오른쪽에 마을 사람들이 줄지어 있고, 한 번 누르면 그 사람의 몸·마음·기술이 왼쪽에 펼쳐진다. 좁은 화면에서는 목록 위를 덮는다.
// 수치는 combat/recruitSheet.ts, 부르는 규칙은 village/classmateCompanion.ts에 있다. 여기서는 보여 주고 누른 것만 넘긴다.
import { idleUrl, tintOf } from '../battle-dd/art';
import { icon, skillIcon } from '../battle-dd/icons';
import { T, gearText, skillCard } from '../battle-dd/words';
import { fightJobName, heldForge, recruitHp, recruitSheet, type Worn } from '../combat/recruitSheet';
import { mateTension } from '../combat/mateTension';
import { levelOf, mateProfile, resetRowOrder, rowSeats, swapRow } from '../combat/rowDuel';
import { CB } from '../combat/combat';
import { duelOpen } from '../combat/duel';
import { G } from '../core/state';
import type { Npc } from '../core/types';
import { parentsH } from '../map/map';
import { P } from '../player/player';
import { COPING_TEXT, copingOf, griefLabel, mindWord } from '../units/coping';
import { moodLine } from '../units/mood';
import { traitText } from '../units/relations';
import { MATE_MAX, canDismiss, matesNow, promisedMates, recruit, recruitState, type RecruitState } from '../village/classmateCompanion';
import { knownTasteFacts } from '../village/gifts';
import { quirkRecordLines } from '../village/quirks';
import { equipMate, inParty, matePicks, mateWorn, type MateSlot } from '../village/relicTrade';
import { gameRelic, WORN_SLOTS } from '../rules/gameRelics';
import { armsOf, relicArmLine } from '../rules/relicArms';
import { company } from './skillPanel';
import { paintItem } from './itemIcons';
import { portraitUrl } from './portrait';
import { npcBodyLines } from './recordPanel';
import { playSfx } from './sfx';
import './recruitPanel.css';

const ORDER = ['with', 'promised', 'today', 'tomorrow', 'no'] as const;
const TAG = { with: '함께 다님', promised: '약속함', today: '오늘 가능', tomorrow: '내일 가능' };
const ASK = { with: '오늘은 여기까지 하자고 한다', promised: '약속을 무른다', today: '오늘 같이 다니자고 한다', tomorrow: '내일 같이 외곽에 가자고 한다' };
const tagOf = (s: RecruitState) => (s.kind === 'no' ? s.why : TAG[s.kind]);

/** 게시판에 보이는 마을 사람: 외지인과 숨은 사람, 오른팔이 된 친구, 주인공 식구는 뺀다 */
export const recruitList = (): Npc[] => G.npcs
  .filter((n) => !n.outsider && (!n.home.visitor || n.common) && !n.watch && !(n.fugitive && !n.met) && n !== G.students[0] && n.home !== P.home && n.home !== parentsH)
  .map((n) => ({ n, rank: ORDER.indexOf(recruitState(n).kind) }))
  .sort((a, b) => a.rank - b.rank || (b.n.bond ?? 0) - (a.n.bond ?? 0) || a.n.name.localeCompare(b.n.name))
  .map(({ n }) => n);

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** 열 칸짜리 마음 눈금. 가득 차면 무너진다 */
const pips = (v: number) => `<span class="pips" role="img" aria-label="마음 ${v}/100">${Array.from({ length: 10 }, (_, i) => `<i class="${v >= (i + 1) * 10 ? 'on' : ''}"></i>`).join('')}</span>`;
const bar = (hp: number, max: number) => `<span class="hp"><i style="width:${(hp / max) * 100}%"></i><u>${hp}/${max}</u></span>`;
const grades = (forge: readonly [number, number] = [1, 1]) => `<span class="forge">${icon('blade')}${forge[0]} ${icon('shield')}${forge[1]}</span>`;
const lights = (counts: number[], cls: string) => { const top = Math.max(1, ...counts); return counts.map((c) => `<i class="${cls}" style="--on:${(c / top).toFixed(2)}"></i>`).join(''); };
const block = (title: string, body: string, cls = '') => `<div class="block ${cls}"><h3>${title}</h3>${body}</div>`;

/** 얼굴 그림은 눈에 보일 때 받고, 다 받으면 넣는다 */
function faces(root: HTMLElement) {
  const fill = (im: HTMLImageElement, tries = 0) => {
    const n = G.npcs.find((m) => m.id === Number(im.dataset.face)), url = n && portraitUrl(n);
    if (url) im.src = url;
    else if (n && im.isConnected && tries < 60) setTimeout(() => fill(im, tries + 1), 200);
  };
  const seen = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) { seen.unobserve(e.target); fill(e.target as HTMLImageElement); } });
  root.querySelectorAll<HTMLImageElement>('img[data-face]').forEach((im) => seen.observe(im));
}

function row(n: Npc, on: boolean): string {
  const p = mateProfile(n), { hp, max } = recruitHp(n, p), s = recruitState(n), mind = Math.round(n.trauma ?? 0);
  return `<button class="who ${s.kind}" data-who="${n.id}" aria-pressed="${on}"><img data-face="${n.id}" alt=""><span class="body"><b>${esc(n.name)}</b><small>${esc(T(fightJobName(n, p)))}</small>${bar(hp, max)}${pips(mind)}${grades(heldForge(n, p))}</span>
    <span class="side"><em aria-label="경험 ${levelOf(n)}단계">${levelOf(n)}</em><small>${tagOf(s)}</small></span></button>`;
}

/** 대열에 세울 동료: 지금 데리고 다니는 사람, 없으면 내일 가기로 한 사람 */
const lineMates = (): Npc[] => { const now = company(); return now.length ? now : G.npcs.filter((n) => recruitState(n).kind === 'promised').slice(0, MATE_MAX); };
/** 서는 자리. 싸움 화면처럼 적이 오른쪽이라 1번 칸이 오른쪽 끝이다. 그 칸에서 못 쓰는 기술은 어둡다 */
function lineRow(picked: number | null): string {
  const seats = rowSeats(lineMates());
  const cells = Array.from({ length: MATE_MAX + 1 }, (_, i) => {
    const s = seats[i], rank = i + 1;
    if (!s) return `<span class="seat none"><em>${rank}</em></span>`;
    const skills = s.skills.map((k) => { const ok = k.launch.includes(rank); return `<i class="${ok ? 'on' : ''}" role="img" aria-label="${T(k.name)}${ok ? '' : ' (이 자리에서 못 씀)'}">${icon(skillIcon(k))}</i>`; }).join('');
    return `<button class="seat" data-seat="${i}" aria-pressed="${i === picked}"><em>${rank}</em><img src="${idleUrl(s.profile)}" alt="" style="filter:hue-rotate(${tintOf(s.profile)}deg)"><b>${esc(T(s.name))}</b><span>${skills}</span></button>`;
  }).reverse().join('');
  return `<div class="line"><div>${cells}</div><p>${picked === null ? '[임시] 자리를 바꿀 사람을 누른다' : '[임시] 바꿔 설 사람을 누른다'}${P.rowOrder ? '<button data-do="order">자동으로 서기</button>' : ''}</p></div>`;
}

const SLOTS: readonly MateSlot[] = ['weapon', ...Array.from({ length: WORN_SLOTS }, (_, i) => i)];
/** 파티에 든 사람의 장비 칸: 누르면 그 칸에 끼울 것이 아래에 펼쳐진다 */
function gearSlots(n: Npc, worn: Worn[], open: MateSlot | null): string {
  const line = (key: string, slot: MateSlot) => { if (slot !== 'weapon') return gameRelic(key)!.name; const a = armsOf(n).find((x) => x.key === key); return a ? relicArmLine(a) : ''; };
  const cells = SLOTS.map((slot) => {
    const on = mateWorn(n, slot), own = slot === 'weapon' ? worn[0] : undefined;
    const art = slot === 'weapon' ? own!.icon : on?.key, name = on ? line(on.key, slot) : own?.name ?? '비어 있음';
    return `<button data-slot="${slot}" aria-pressed="${slot === open}">${art ? `<canvas width="16" height="16" data-item="${art}"></canvas>` : ''}<span>${slot === 'weapon' ? `무기 ${own!.grade}등급` : '장신구'}<b>${esc(T(name))}</b></span></button>`;
  }).join('');
  if (open === null) return `<div class="slots">${cells}</div>`;
  const on = mateWorn(n, open), picks = matePicks(n, open);
  const none = on && !on.gift && open !== 'weapon' ? '[임시] 원래 지닌 것이라 바꾸지 못한다.' : '[임시] 가방에 끼워 줄 유물이 없다.';
  return `<div class="slots">${cells}</div><div class="picks">${on?.gift ? '<button data-pick="">도로 뺀다</button>' : ''}${picks.map((p) => `<button data-pick="${esc(p.key)}">${esc(T(p.name))}</button>`).join('')}${picks.length ? '' : `<p class="idle">${none}</p>`}</div>`;
}

function sheet(n: Npc, skillId: string | null, reply: string, slot: MateSlot | null, only: boolean): string {
  const s = recruitSheet(n), state = recruitState(n), { stats: st } = s;
  const shown = s.skills.find((x) => x.skill.id === skillId) ?? s.skills.find((x) => x.picked) ?? s.skills[0];
  const grief = (n.trauma ?? 0) >= 40 ? griefLabel(n) : null, mood = moodLine(n);
  const pct = (v: number) => `${v}%`;
  const facts: [string, string | number][] = [['최대 체력', s.max], ['명중 보정', st.acc >= 0 ? `+${st.acc}` : st.acc], ['회피', st.dodge], ['치명타', pct(st.crit)], ['방어', pct(st.prot)], ['피해', st.dmg.join('-')], ['속도', st.spd]];
  const ask = state.kind === 'no' ? `<button disabled>${state.why}</button>` : state.kind === 'with' && !canDismiss(n) ? `<button disabled>${TAG.with}</button>` : `<button data-do="ask">${ASK[state.kind]}</button>`;
  return `<div class="top"><img data-face="${n.id}" alt=""><div><h2>${esc(n.name)}</h2><p>${esc(T(s.job))} · 경험 ${s.level}단계</p></div><button class="shut" data-do="shut" aria-label="상세 정보 닫기">✕</button></div>
  <div class="cols"><div class="col">
    <div class="stage"><img src="${idleUrl(s.profile)}" alt="" style="filter:hue-rotate(${tintOf(s.profile)}deg)"><div>
      ${block('몸', `${bar(s.hp, s.max)}${npcBodyLines(n).map((l) => `<p>${esc(l.replace('[몸 상태] ', ''))}</p>`).join('')}`)}
      ${block('마음', `${pips(s.mind)}<p><b>${mindWord(s.mind)}</b> ${s.mind}/100</p><p>싸움에 안고 가는 긴장 ${mateTension(n)}${n.tension ? ` (지난 싸움에서 ${Math.round(n.tension)})` : ''}</p>${mood ? `<p>${esc(T(mood))}</p>` : ''}${grief ? `<p>원인: ${esc(grief)}</p>` : ''}`, 'mind')}</div></div>
    ${block('기벽', `<p>${esc(traitText(n))}</p><p class="bad">${COPING_TEXT[copingOf(n)]}</p>${quirkRecordLines(n).map((l) => `<p>${esc(T(l))}</p>`).join('')}`)}
    ${block('취향', knownTasteFacts(n).map(([k, v]) => `<p>${k}: <b>${esc(T(v))}</b></p>`).join(''))}
    ${block('기본 능력치', `<dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`)}
  </div><div class="col">
    ${block('전투 기술', `<div class="aim"><span>추천 위치<b>${lights([...s.stands].reverse(), 'us')}</b></span><span><b>${lights(s.reaches, 'them')}</b>추천 목표</span></div>
      <div class="skills">${s.skills.map(({ skill, picked }) => `<button data-skill="${skill.id}" class="${picked ? 'on' : ''}" aria-pressed="${skill === shown.skill}" aria-label="${T(skill.name)}">${icon(skillIcon(skill))}</button>`).join('')}</div>
      <div class="say">${skillCard(shown.skill)}</div>`, 'red')}
    ${block('장비', `${inParty(n) ? gearSlots(n, s.worn, slot) : ''}<ul>${s.worn.filter((w) => !inParty(n) || w.slot === '갑옷').map((w) => `<li>${w.icon ? `<canvas width="16" height="16" data-item="${w.icon}"></canvas>` : ''}<span>${w.slot}${w.grade ? ` ${w.grade}등급` : ''}${w.name ? `<b>${esc(T(w.name))}</b>` : ''}</span></li>`).join('')}</ul>
      ${(s.profile.worldGear ?? []).flatMap((t) => t.fx).map(gearText).map((g) => `<p class="${g.tone}">${g.text}</p>`).join('')}`)}
    ${block('저항력', `<dl>${s.res.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}%</dd></div>`).join('')}</dl>`)}
  </div></div>
  ${only ? '' : `<div class="ask">${reply ? `<p>${reply}</p>` : ''}${ask}</div>`}`;
}

/** 나무판 안을 모집 목록으로 채운다. only면 파티에 든 사람만 보이고, 새로 부르거나 돌려보내지 못한다 */
export function drawRecruits(wood: HTMLElement, only = false) {
  const box = document.createElement('div');
  box.className = 'recruit';
  wood.replaceChildren(box);
  // 부르고 나서 줄이 자리를 옮기지 않게, 차례는 펼칠 때 한 번만 정한다
  const people = only ? G.npcs.filter(inParty) : recruitList();
  let who: Npc | null = null, skill: string | null = null, reply = '', seat: number | null = null, slot: MateSlot | null = null;
  const draw = () => {
    const top = box.querySelector('.roster ol')?.scrollTop ?? 0, down = box.querySelector('.sheet')?.scrollTop ?? 0;
    box.classList.toggle('open', !!who);
    box.innerHTML = `${lineRow(seat)}<div class="main">${who ? `<div class="sheet">${sheet(who, skill, reply, slot, only)}</div>` : ''}<div class="roster"><p>오늘 ${matesNow().length}/${MATE_MAX} · 내일 약속 ${promisedMates().length}/${MATE_MAX}</p><ol>${people.map((n) => `<li>${row(n, n === who)}</li>`).join('')}</ol>${people.length ? '' : '<p class="idle">[임시] 함께 다니는 사람이 없다.</p>'}</div></div>`;
    box.querySelector('.roster ol')!.scrollTop = top;
    const open = box.querySelector('.sheet');
    if (open) open.scrollTop = down;
    box.querySelectorAll<HTMLCanvasElement>('canvas[data-item]').forEach((cv) => paintItem(cv.dataset.item!, cv));
    faces(box);
  };
  box.onclick = (ev) => {
    const b = (ev.target as HTMLElement).closest('button');
    if (!b || b.disabled) return;
    const { who: id, skill: s, do: what, seat: at, slot: gear, pick } = b.dataset;
    let back = '';
    if (id) { const n = people.find((m) => m.id === Number(id))!; who = n === who ? null : n; skill = null; slot = null; reply = ''; back = `[data-who="${id}"]`; box.querySelector('.sheet')?.scrollTo(0, 0); }
    else if (s) { skill = s; back = `[data-skill="${s}"]`; }
    else if (at !== undefined) {
      const to = Number(at);
      if (seat === null) seat = to;
      else { swapRow(lineMates(), seat, to); seat = null; }
      back = `[data-seat="${at}"]`;
    }
    else if (what === 'order') { resetRowOrder(); seat = null; back = '[data-seat="0"]'; }
    else if (gear !== undefined) { const next = gear === 'weapon' ? gear : Number(gear); slot = next === slot ? null : next; back = `[data-slot="${gear}"]`; }
    else if (pick !== undefined && who && slot !== null) {
      back = `[data-slot="${slot}"]`;
      if (equipMate(who, slot, pick || null)) { slot = null; playSfx('equip'); }
    }
    else if (what === 'shut') { back = `[data-who="${who!.id}"]`; who = null; }
    else if (what === 'ask' && who) { reply = recruit(who) ?? ''; seat = slot = null; back = '[data-do="ask"]'; }
    playSfx('click');
    draw();
    box.querySelector<HTMLElement>(back)?.focus({ preventScroll: true });
  };
  draw();
}

// ───────── [내 정보]에서 여는 파티 창: 원정 중에도 장비와 자리를 고친다 ─────────
let panel: HTMLDialogElement | null = null;
export const partyPanelOpen = () => panel !== null;
export function closePartyPanel() {
  const node = panel;
  panel = null;
  node?.close();
  node?.remove();
}
export function openPartyPanel() {
  if (panel || CB || duelOpen() || typeof document === 'undefined') return;
  const box = document.createElement('dialog');
  box.className = 'quest-board';
  box.setAttribute('aria-label', '파티');
  box.innerHTML = '<header><b>파티</b><button>닫기</button></header><div class="wood crew"></div>';
  box.querySelector('button')!.onclick = closePartyPanel;
  box.addEventListener('cancel', (ev) => { ev.preventDefault(); closePartyPanel(); });
  // 게임의 전역 키 입력으로 넘어가지 않게 한다
  box.addEventListener('keydown', (ev) => ev.stopPropagation());
  panel = box;
  document.body.append(box);
  drawRecruits(box.querySelector('.wood')!, true);
  box.showModal();
}
