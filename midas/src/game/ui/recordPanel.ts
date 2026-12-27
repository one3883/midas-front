// 인물 기록 창: 마을 주민과 전투 중인 적의 사연·관계·날짜순 사건·부상 상태를 보여 준다.
// 플레이어가 세계를 들여다보는 메타 창이므로 열고 닫아도 행동·턴·대화 기억을 건드리지 않는다.

import { CB } from '../combat/combat';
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
import { COPING_TEXT, copingOf, griefLabel } from '../units/coping';
import { isConfidant } from '../village/confidants';
import { knownTasteLine } from '../village/gifts';
import { knownSecretLines } from '../village/innerLayers';
import { quirkRecordLines } from '../village/quirks';
import { houseName } from '../village/economy';
import { watching } from './watchMode';
import { ensureLifeRecords } from '../village/lifeStories';
import { npcHistoryLines } from '../village/chronicle';
import { onClassCardOpened } from '../prologue/ch3';
import { onCh6BondViewed } from '../prologue/ch6';
import { corners, nine } from './assets';
import { dialogOpen } from './choice';
import { endingOpen } from './endings';
import { addHit } from './hits';
import { placePortraitOverlay, portraitOf } from './portrait';
import { DIM, GOLD, INK, clip, clipRect, lineH, text, textWidth, wrap } from './text';
import { button } from './widgets';
import { playSfx } from './sfx';

let target: Npc | Foe | null = null;
let page = 0;

export const recordOpen = () => target !== null;

export function openRecord(who: Npc | Foe) {
  if (!watching()) ensureLifeRecords(); // 관전은 보기만 한다. 여기서 기록을 만들면 마을의 일이 달라진다
  target = who;
  page = 0;
  playSfx('panel_open');
  onClassCardOpened(who);
  onCh6BondViewed(who);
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
    else if (tr[part]) hurt.push(`${part}(${n.mat} 굳음 ${Math.max(0, p.hp)}/${p.max})`);
    else if (p.hp < p.max) hurt.push(`${part}(${Math.max(0, p.hp)}/${p.max})`);
  }
  if (!hurt.length) return ['[몸 상태] 상처 없이 멀쩡하다.'];
  return [`[몸 상태] ${hurt.join(', ')}`, ...limbLossLines(n.body, n.name === IRON_KNIGHT ? ['왼다리'] : []).map((l) => `· ${l}`)];
}

function foeStatusLines(f: Foe): string[] {
  const fi = CB?.fighters.find((x) => x.ref === f);
  const conds = [
    `체력 ${Math.max(0, f.hp)}/${f.max}`,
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
  const y = 4;
  const W = BASE_W - 12;
  const H = BASE_H - 8;
  addHit('rp-bg', 0, 0, BASE_W, BASE_H, () => {});
  nine('panel', x, y, W, H);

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
    if (target.kind === 'tw') {
      const hName = life?.humanName ?? target.origin ?? target.name;
      title = `${hName} · ${target.nameless ? '이름 없는 자' : '뒤틀린 자'}`;
      sub = life ? `사람이었을 때  ${life.homeName} ${life.humanJob}` : target.desc;
      note = `체력 ${Math.max(0, target.hp)}/${target.max} · 방어 ${target.armor}${target.mat ? ` · ${target.mat}` : ''}`;
    } else {
      title = life ? `${life.humanName} · ${life.humanJob}` : target.name;
      sub = life ? `${life.homeName} · ${target.name}` : target.desc;
      note = `체력 ${Math.max(0, target.hp)}/${target.max} · 방어 ${target.armor}`;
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
      text(l, x + 11, bodyY + i * lineH(9), 9, INK);
    });
  });

  // 바닥 버튼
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
