// 인물 기록 창: 마을 주민과 전투 중인 적의 사연·관계·날짜순 사건·부상 상태를 보여 준다.
// 위쪽 탭으로 [정보]·[재질]·[유물]을 오간다. 재질과 유물 글은 data/lore/, 그림은 art/materials·art/relics.
// 플레이어가 세계를 들여다보는 메타 창이므로 열고 닫아도 행동·턴·대화 기억을 건드리지 않는다.

import { expLine } from '../rules/experience';
import { noteRelic } from '../rules/gameRelics';
import { CB } from '../combat/combat';
import { duelFighter } from '../combat/duel';
import { G } from '../core/state';
import { dayLabel, dayOf } from '../core/time';
import type { Foe, LifeRecord, Npc } from '../core/types';
import { P } from '../player/player';
import { BASE_H, BASE_W, ctx } from '../render/screen';
import { foeSprite } from '../render/sprites';
import { PARTS, lostParts } from '../units/body';
import { IRON_KNIGHT } from '../units/dialogue';
import { limbLossLines } from '../units/limbStory';
import { attitudeOf, canSee, isFoeUnit, sightOf } from '../units/awareness';
import { moodLine, recentMemoryLine } from '../units/mood';
import { threatLine } from '../units/perception';
import { activeSpeech } from '../units/speech';
import { awareOf } from '../village/awareness';
import { npcWorkSummary } from '../village/farmEconomy';
import { traitText } from '../units/relations';
import { MAT_COLOR } from '../units/people';
import { materialLines, materialLore, plainMat } from '../rules/materials';
import { relicLines, relicsOf } from '../rules/relicLore';
import { COPING_TEXT, copingOf, griefLabel } from '../units/coping';
import { isConfidant } from '../village/confidants';
import { knownTasteLine } from '../village/gifts';
import { knownSecretLines } from '../village/innerLayers';
import { quirkRecordLines } from '../village/quirks';
import { houseName } from '../village/economy';
import { watching } from './watchMode';
import { ensureLifeRecords } from '../village/lifeStories';
import { LONER_RUMOR } from '../village/loner';
import { npcHistoryLines } from '../village/chronicle';
import { onClassCardOpened } from '../prologue/ch3';
import { corners, nine } from './assets';
import { dialogOpen } from './choice';
import { endingOpen } from './endings';
import { type TabDef, dimBehindPanel, drawTabRow } from './grimTabs';
import { addHit } from './hits';
import { drawItemIcon } from './itemIcons';
import { materialArtImage, relicArtImage } from './relicArt';
import { placePortraitOverlay, portraitOf } from './portrait';
import { DIM, GOLD, INK, clip, clipRect, lineH, text, textWidth, wrap } from './text';
import { button } from './widgets';
import { playSfx } from './sfx';

let target: Npc | Foe | null = null;
let page = 0;
export type RecordTab = 'info' | 'mat' | 'relic';
let tab: RecordTab = 'info';
const TABS: TabDef<RecordTab>[] = [
  { id: 'info', label: '정보', icon: 'iconBody' },
  { id: 'mat', label: '재질', icon: 'iconSpark' },
  { id: 'relic', label: '유물', icon: 'iconShield' },
];
/** 짐승처럼 재질도 유물도 없는 상대에게는 그 탭을 내지 않는다. 주민에게는 늘 셋 다 있다 */
export const recordTabs = (who: Npc | Foe) => TABS.filter((t) => t.id === 'info' || !isFoeUnit(who) || (t.id === 'mat' ? !!who.mat : relicsOf(who).length > 0));
export function setRecordTab(to: RecordTab) {
  tab = to;
  page = 0;
  if (to !== 'relic' || !target || watching()) return;
  for (const r of relicsOf(target)) if (!['greatsword', 'plateShield', 'bow', 'sickle'].includes(r.id)) noteRelic(P, r.id);
  const holder = target;
  if (!isFoeUnit(holder)) {
    const family = G.familyRelics.find((r) => r.state.kind === 'held' && r.state.holderId === holder.id);
    if (family) noteRelic(P, 'family:' + family.form);
    if (family?.relicId) noteRelic(P, family.relicId);
  }
}

export const recordOpen = () => target !== null;

export function openRecord(who: Npc | Foe) {
  if (!watching()) ensureLifeRecords(); // 관전은 보기만 한다. 여기서 기록을 만들면 마을의 일이 달라진다
  target = who;
  setRecordTab('info');
  playSfx('panel_open');
  onClassCardOpened(who);
}

export function closeRecord() {
  if (target !== null) playSfx('panel_open');
  target = null;
  page = 0;
  placePortraitOverlay('record', null, 0, 0, 0, 0);
}

export function recordKey(k: string): boolean {
  if (!target) return false;
  if (k === 'Escape' || k === 'Backspace') {
    closeRecord();
    return true;
  }
  const picked = /^[1-3]$/.test(k) ? recordTabs(target)[Number(k) - 1] : undefined;
  if (picked) {
    setRecordTab(picked.id);
    playSfx('click');
    return true;
  }
  if (k === 'ArrowLeft' || k === 'a' || k === 'PageUp') {
    page = Math.max(0, page - 1);
    return true;
  }
  if (k === 'ArrowRight' || k === 'd' || k === 'PageDown') {
    page += 1;
    return true;
  }
  return true;
}

function fmtDay(d: number): string {
  return dayLabel(d);
}

/** 몸 상태와, 잃은 팔다리마다 그 까닭 한 줄 */
export function npcBodyLines(n: Npc): string[] {
  const hurt: string[] = [];
  const lost = lostParts(n.body);
  const tr = n.body.trans ?? {};
  for (const [part] of PARTS) {
    const p = n.body[part];
    if (lost.includes(part) && part !== '머리' && part !== '몸통') hurt.push(`${part}(잃음)`);
    else if (tr[part]) hurt.push(`${part}(${plainMat(n.mat)} 굳음 ${Math.max(0, p.hp)}/${p.max})`);
    else if (p.hp < p.max) hurt.push(`${part}(${Math.max(0, p.hp)}/${p.max})`);
  }
  if (!hurt.length) return ['[몸 상태] 상처 없이 멀쩡하다.'];
  return [`[몸 상태] ${hurt.join(', ')}`, ...limbLossLines(n.body, n.name === IRON_KNIGHT ? ['왼다리'] : []).map((l) => `· ${l}`)];
}

export function foeHealthNote(f: Foe): string {
  const body = duelFighter(f) ?? (CB?.fighters.some((x) => x.ref === f) ? f : undefined);
  return body ? `체력 ${Math.max(0, body.hp)}/${body.max}` : '';
}

function foeStatusLines(f: Foe): string[] {
  const fi = CB?.fighters.find((x) => x.ref === f);
  const conds = [
    foeHealthNote(f),
    `방어 ${f.armor}`,
    fi?.status.bleed.length ? '출혈' : '',
    fi && fi.status.stun > 0 ? '기절' : '',
    f.sleep > 0 || (fi?.status.sleep ?? 0) > 0 ? '수면' : '',
  ].filter(Boolean);
  const wounds = f.wounds?.length ? f.wounds.join(', ') : '뚜렷한 새 부상 없음';
  return [`[현재 상태] ${conds.join(' · ')}`, `[부상 부위] ${wounds}`];
}

export function selectionSpeechLine(npc: Pick<Npc, 'speech' | 'x' | 'y'>, now: number, maxWidth: number): string {
  const speech = activeSpeech(npc, now);
  if (!speech || (!watching() && awareOf(npc.x, npc.y, 'sight') !== 'seen')) return '';
  return clip(`방금 한 말: ${speech.text.replace(/\s+/g, ' ').trim()}`, 7, maxWidth);
}

/** 지금의 모습: 기분, 방금 한 말, 알아챈 위험, 최근 겪은 일, 쉬는 일을 고른 까닭, 주인공을 보는 태도. 읽기만 한다 */
function nowLines(who: Npc | Foe): string[] {
  const out: string[] = [];
  if (!isFoeUnit(who)) {
    const mood = moodLine(who), speech = selectionSpeechLine(who, G.mins, BASE_W - 34), threat = threatLine(who), memory = recentMemoryLine(who);
    if (mood) out.push(`기분: ${mood}`);
    if (speech) out.push(speech);
    if (threat) out.push(threat);
    if (memory) out.push(`최근 ${memory}`);
    if (who.why && who.pastime && who.plan === who.pastime.plan) out.push(`왜: ${who.why.split(' → ')[0]}`);
    // 집이 있는 사람은 [사정] 창에 나온다 (ui/hud.ts)
    const work = !who.home || who.home.visitor ? npcWorkSummary(who) : '';
    if (work) out.push(`오늘: ${work}`);
  }
  // 관전에는 주인공을 보는 태도·시야가 없다
  if (!watching()) out.push(`${attitudeOf(who)} · 시야 ${sightOf(who)}칸 · ${canSee(who, P) ? '너를 보고 있다' : '너를 못 봤다'}`);
  return out.length ? [...out, ''] : [];
}

function buildRecordLines(who: Npc | Foe): string[] {
  const lines: string[] = CB ? [] : nowLines(who);
  const life: LifeRecord | undefined = who.life;

  if (isFoeUnit(who)) {
    lines.push(...foeStatusLines(who));
  } else {
    lines.push(...npcBodyLines(who));
    if (who.exp) lines.push(`[싸움] 경험 ${expLine(who)}`);
    if (who.loner) lines.push(`[소문] ${LONER_RUMOR}`);
    if (isConfidant(who)) lines.push('[깊이 아는 사이] 자주 마주치며 마음을 쌓아 온 사람이다');
    const taste = knownTasteLine(who);
    if (taste) lines.push(taste);
    lines.push(...knownSecretLines(who));
    lines.push(...quirkRecordLines(who));
    const hist = npcHistoryLines(who);
    if (hist.length) lines.push('', '[내력]', ...hist);
    if ((who.trauma ?? 0) >= 40) {
      const t = who.trauma!;
      const state = t >= 95 ? '무너지기 직전' : t >= 75 ? '격분 임계' : t >= 50 ? '버티는 중' : '불안 누적';
      const cause = griefLabel(who);
      lines.push(`[심신] ${state} (트라우마 ${t}) · ${COPING_TEXT[copingOf(who)]}${cause ? ` · 원인: ${cause}` : ''}`);
    }
  }

  if (life) {
    const rels: string[] = [];
    if (life.romance.stage !== '없음' && life.romance.partnerName) {
      rels.push(`${life.romance.stage}: ${life.romance.partnerName}`);
    }
    for (const t of life.ties) {
      if (life.romance.partnerName && t.name === life.romance.partnerName && t.kind === '연인') continue;
      rels.push(`${t.name}(${t.kind}${t.note ? ` · ${t.note}` : ''})`);
    }
    if (life.rels) {
      const listed = new Set(life.ties.map((t) => t.targetId));
      for (const r of Object.values(life.rels)) {
        if (listed.has(r.targetId)) continue;
        if (r.score >= 25) rels.push(`${r.name}(친한 사이)`);
        else if (r.score <= -15) rels.push(`${r.name}(서먹함)`);
      }
    }
    if (rels.length) lines.push('', `[가족·인연] ${rels.join(', ')}`);
    if (life.backstory) lines.push('', life.backstory);

    const inCombatNow = !!CB && CB.fighters.some((fi) => fi.ref === who && !fi.dead);
    const today = dayOf();
    const sorted = [...life.events].sort((a, b) => a.day - b.day);
    if (sorted.length) {
      lines.push('');
      sorted.forEach((ev, idx) => {
        const isLiveEncounter = inCombatNow && ev.tag === 'encounter' && ev.day === today && idx === sorted.length - 1;
        const head = isLiveEncounter ? `${fmtDay(ev.day)} · 현재` : fmtDay(ev.day);
        lines.push(`${head}  ${ev.text}`);
      });
    } else if (inCombatNow) {
      const where = who.x < 8 ? '서쪽 황무지' : '엠버리 들판';
      lines.push('', `${fmtDay(today)} · 현재  ${where}에서 ${P.name} 일행과 마주쳤다.`);
    }
  } else if (isFoeUnit(who)) {
    lines.push('', who.desc);
  }

  return lines;
}

export function drawRecordPanel() {
  if (!target) return;
  const x = 6;
  const y = 14;
  const W = BASE_W - 12;
  const H = BASE_H - 18;
  dimBehindPanel();
  addHit('rp-bg', 0, 0, BASE_W, BASE_H, () => {});
  drawTabRow(x, y, recordTabs(target), tab, setRecordTab, 'rp-tab');
  nine('grimPanel', x, y, W, H);
  if (tab === 'info') drawInfo(target, x, y, W, H);
  else drawLore(target, x, y, W, H);
}

/** 바닥의 쪽 넘김과 닫기 */
function drawFooter(x: number, y: number, W: number, H: number, pages: number) {
  const by = y + H - 22;
  text(`${page + 1}/${pages}`, x + 12, by + 4, 7, DIM);
  let bx = x + W - 10;
  const closeTxt = '닫기';
  bx -= textWidth(closeTxt) + 10;
  button('rp-close', bx, by, closeTxt, closeRecord);
  bx -= 46;
  button('rp-next', bx, by, '다음', () => (page = Math.min(pages - 1, page + 1)), { disabled: page >= pages - 1 }, 42);
  bx -= 46;
  button('rp-prev', bx, by, '이전', () => (page = Math.max(0, page - 1)), { disabled: page <= 0 }, 42);
}

/** 글 한 줄. [몸 상태] 같은 머리말은 금빛이다 */
function drawLine(l: string, x: number, y: number) {
  const head = /^\[[^\]]+\]/.exec(l)?.[0] ?? '';
  if (head) text(head, x, y, 9, GOLD);
  text(l.slice(head.length), x + (head ? textWidth(head, 9) : 0), y, 9, INK);
}

interface LoreItem { title: string; lines: string[]; img: HTMLImageElement | null; caption: string; /** 그림이 아직 없을 때 대신 그리는 것 */ blank: (x: number, y: number, size: number) => void }

/** 재질의 빛. 어두운 바탕에서 한가운데가 가장 밝다 */
function drawLight(c: readonly number[], x: number, y: number, size: number) {
  for (let i = 6; i >= 1; i--) {
    const r = (size * i) / 14;
    ctx.fillStyle = `rgba(${c.join(',')},${0.12 + (6 - i) * 0.12})`;
    ctx.beginPath();
    ctx.moveTo(x + size / 2, y + size / 2 - r);
    ctx.lineTo(x + size / 2 + r, y + size / 2);
    ctx.lineTo(x + size / 2, y + size / 2 + r);
    ctx.lineTo(x + size / 2 - r, y + size / 2);
    ctx.fill();
  }
}
function drawBigIcon(id: string, x: number, y: number, size: number) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x + size / 2 - 20, y + size / 2 - 20);
  ctx.scale(5, 5);
  drawItemIcon(id, 0, 0);
  ctx.restore();
}

/** 지금 탭에 실을 것들. 재질은 하나, 유물은 지닌 만큼이고 저마다 새 쪽에서 시작한다 */
function loreItems(who: Npc | Foe): LoreItem[] {
  if (tab === 'relic') {
    return relicsOf(who).map((r) => ({ title: `${r.name} · ${r.grade}`, lines: relicLines(r), img: relicArtImage(r.id), caption: '', blank: (x, y, s) => drawBigIcon(r.id, x, y, s) }));
  }
  const lore = materialLore(who.mat), light = who.mat ? lore?.light ?? MAT_COLOR[plainMat(who.mat)] : undefined;
  const img = lore ? materialArtImage(lore.art) : null;
  return [{ title: who.mat || '아직 모름', lines: materialLines(who.mat), img, caption: !img && light ? '몸을 바꿀 때 나는 빛' : '', blank: (x, y, s) => light && drawLight(light, x, y, s) }];
}

/** [재질]·[유물] 탭: 왼쪽에 큰 그림, 오른쪽에 글 */
function drawLore(who: Npc | Foe, x: number, y: number, W: number, H: number) {
  const px = x + 12, py = y + 24, ps = 96;
  const tx = px + ps + 10, tw = x + W - 12 - tx;
  const per = Math.floor((y + H - 25 - py) / lineH(9));
  const items = loreItems(who);
  const sheets = items.flatMap((item) => {
    const all = item.lines.flatMap((l) => wrap(l, 9, tw));
    return Array.from({ length: Math.max(1, Math.ceil(all.length / per)) }, (_, i) => ({ item, lines: all.slice(i * per, i * per + per) }));
  });
  page = Math.max(0, Math.min(page, sheets.length - 1));
  const sheet = sheets[page];
  const whose = isFoeUnit(who) ? who.name : `${who.name} · ${who.job}`;
  const whoseW = Math.min(110, textWidth(whose, 7));
  text(clip(whose, 7, 110), x + W - 12 - whoseW, y + 9, 7, DIM);
  if (!sheet) {
    placePortraitOverlay('record', null, 0, 0, 0, 0);
    text('지닌 유물이 없다.', px, py, 9, INK);
    return drawFooter(x, y, W, H, 1);
  }
  text(clip(sheet.item.title, 11, W - 30 - whoseW), px, y + 6, 11, GOLD);
  nine('panelOrnate', px, py, ps, ps);
  if (dialogOpen() || endingOpen() || !placePortraitOverlay('record', sheet.item.img, px + 3, py + 3, ps - 6, ps - 6, 6)) {
    placePortraitOverlay('record', null, 0, 0, 0, 0);
    if (sheet.item.img) ctx.drawImage(sheet.item.img, px + 3, py + 3, ps - 6, ps - 6);
    else sheet.item.blank(px, py, ps);
  }
  corners('White', px + 1, py + 1, ps - 2, ps - 2);
  if (sheet.item.caption) text(sheet.item.caption, px + (ps - textWidth(sheet.item.caption, 7)) / 2, py + ps + 3, 7, DIM);
  sheet.lines.forEach((l, i) => {
    drawLine(l, tx, py + i * lineH(9));
  });
  drawFooter(x, y, W, H, sheets.length);
}

/** [정보] 탭: 초상화와 요약, 그 아래 지금 모습·몸 상태·인연·내력 */
function drawInfo(target: Npc | Foe, x: number, y: number, W: number, H: number) {

  // 왼쪽 위 초상화 (고해상도 이미지는 DOM 오버레이로 선명하게 표시)
  const px = x + 8;
  const py = y + 7;
  const ps = 38;
  nine('panelOrnate', px, py, ps, ps);
  const img = portraitOf(target);
  const overlaid = !dialogOpen() && !endingOpen() && placePortraitOverlay('record', img, px + 2, py + 2, ps - 4, ps - 4, 6);
  if (!overlaid) {
    if (img) ctx.drawImage(img, px + 2, py + 2, ps - 4, ps - 4);
    else if (isFoeUnit(target)) {
      const ic = foeSprite(target)?.icon;
      if (ic) ctx.drawImage(ic, px + 3, py + 3, ps - 6, ps - 6);
    }
  }
  corners('White', px + 1, py + 1, ps - 2, ps - 2);

  // 오른쪽 위 제목·요약
  const hx = px + ps + 6;
  const hw = x + W - hx - 8;
  const life = target.life;
  let title: string;
  let sub: string;
  let note: string;

  if (isFoeUnit(target)) {
    note = [foeHealthNote(target), `방어 ${target.armor}`, target.kind === 'tw' ? target.mat : undefined].filter(Boolean).join(' · ');
    if (target.kind === 'tw') {
      const hName = life?.humanName ?? target.origin ?? target.name;
      title = `${hName} · ${target.nameless ? '이름 없는 자' : '뒤틀린 자'}`;
      sub = life ? `사람이었을 때  ${life.homeName} ${life.humanJob}` : target.desc;
    } else {
      title = life ? `${life.humanName} · ${life.humanJob}` : target.name;
      sub = life ? `${life.homeName} · ${target.name}` : target.desc;
    }
  } else {
    title = `${target.name} · ${target.job}`;
    const homeLabel = target.home && !target.home.visitor ? houseName(target.home) : '외지인';
    sub = `${homeLabel} · ${traitText(target)}`;
    const rom = life?.romance.stage && life.romance.stage !== '없음' ? ` · ${life.romance.stage}(${life.romance.partnerName})` : '';
    const bond = target.bond ?? 0;
    note = `${target.mat && !target.mat.startsWith('아직') ? `${target.mat} · ` : ''}호감 ${bond >= 0 ? `+${bond}` : bond}${rom}`;
    if (watching()) note = [target.mat && !target.mat.startsWith('아직') ? target.mat : '', rom.replace(/^ · /, '')].filter(Boolean).join(' · '); // 호감은 주인공과의 사이다
  }

  text(clip(title, 11, hw), hx, y + 7, 11, GOLD);
  text(clip(sub, 7, hw), hx, y + 21, 7, INK);
  text(clip(note, 7, hw), hx, y + 32, 7, DIM);

  // 본문 (사연 + 사건 연표)
  const bodyY = py + ps + 5;
  const bodyH = y + H - 26 - bodyY;
  const wrapped = buildRecordLines(target).flatMap((l) => (l ? wrap(l, 9, W - 22) : ['']));
  const per = Math.max(1, Math.floor(bodyH / lineH(9)));
  const pages = Math.max(1, Math.ceil(wrapped.length / per));
  if (page >= pages) page = pages - 1;
  if (page < 0) page = 0;

  clipRect(x + 8, bodyY - 1, W - 16, bodyH + 1, () => {
    wrapped.slice(page * per, page * per + per).forEach((l, i) => {
      drawLine(l, x + 11, bodyY + i * lineH(9));
    });
  });

  drawFooter(x, y, W, H, pages);
}
