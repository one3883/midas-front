// 대열 전투 시험판 화면 (DOM). 규칙은 engine.ts가 정하고 여기서는 사건을 차례로 보여 준다.
// 사건마다 그때의 모습(snap)이 실려 있어, 연출이 끝난 만큼만 체력·칸이 바뀐다.
import { backdropUrl } from '../battle/backdrops';
import { statureOf } from '../battle/cast';
import { growOf } from '../battle/castArt';
import { attackUrl, facesLeft, hitUrl, idleUrl, isBeast, sceneUrl, skillUrls, tintOf, usesPose } from './art';
import {
  act, actor, afterFight, armLeft, armsReady, canEat, canFlee, critChance, damageRange, drain, eat, hitChance, isGentle, moveTargets, newTrip, ranksIn, shelled, skillFullIssue, skillsOf, startFight, stat, targetsOf, unitOf, whyNot,
  type BagItem, type Battle, type BattleEvent, type Offer, type Pick, type Snap, type Trip, type Unit,
  canRetry, retry,
} from './engine';
import { icon, skillIcon, type Icon } from './icons';
import { placeOf, type Course } from './monsters';
import { HEROES, type Skill } from './roster';
import { mountSetup } from './setup';
import { playSfx, unlockSfx } from '../ui/sfx';
import { castSound, hitSound, markOf, swingSound, voiceOf, wakesArm, type Mark } from './sound';
import { elementNote } from './elements';
import { T, buffSign, dots, fallenWord, skillText } from './words';
import { fitType } from './type';

const el = (cls: string, html = '', tag = 'div') => {
  const e = document.createElement(tag);
  e.className = cls;
  e.innerHTML = html;
  return e;
};
/** offer: 아이템 칸(item)이나 행동 칸(id)에서 고른 말 걸기 일. 쓸 적을 눌러야 한다 */
type Choice = { kind: 'skill'; s: Skill } | { kind: 'move' } | { kind: 'offer'; id: string; name: string; item?: BagItem };
/** 왼쪽 창에 보일 무기와 방어구 */
export interface Kit { weapon?: { id: string; name: string }; armor?: { id: string; name: string; dur?: number } }
/** 마을에서 넘어온 싸움 한 판. 편성과 이어지는 싸움 없이 이 판만 치른다 (combat/rowDuel.ts) */
export interface WorldFight { battle: Battle; playerId?: string; face?: (id: string) => string | undefined; onDone: (b: Battle) => void; /** 대본 싸움의 끝 카드. 없으면 보통 끝 카드 */ ending?: (b: Battle) => { title: string; note: string } | null; /** 물건 그림을 캔버스에 그린다 */ icon?: (id: string, cv: HTMLCanvasElement) => void; kit?: (id: string) => Kit }

/** 이미 치른 판을 보기만 한다 (ui/fightWatch.ts). 사건은 다 정해져 있고 화면은 아무 수도 두지 않는다 */
export interface WatchFight { events: readonly BattleEvent[]; /** 다 본 뒤 카드의 글 */ end: string; /** 왼쪽 창의 얼굴. 없으면 서 있는 그림 */ face: (id: string) => string | undefined; onClose: () => void; onJoin?: () => void }
/** 때리는 순간의 박자 (ms): 뒤로 당기기 → 내지르기 → 닿은 채 멈추기. 치명타는 더 오래 멈춘다 */
const BLOW = { wind: 100, lunge: 70, stop: 80, critStop: 120, hold: 240 };
/** 구경하는 빠르기. 다시 열어도 고른 대로 둔다 */
let watchSpeed = 1;

export function mountBattle(root: HTMLElement, opts: { seed?: number; backdrop: string | null; /** 어둠 0(낮) ~ 1(밤). 그림만 어두워지고 규칙은 판의 불빛이 정한다 */ night?: number; /** 밤에 우리 편 곁을 비추는 횃불 */ torch?: boolean; world?: WorldFight; watch?: WatchFight }): { destroy: () => void } {
  const stage = el(`dd-stage${opts.torch ? ' torch' : ''}`);
  stage.style.setProperty('--night', String(opts.night ?? 0));
  stage.innerHTML = `<div class="dd-scene"><div class="dd-bg"></div><div class="dd-night"></div><div class="dd-shade"></div><div class="dd-field"></div></div>
    <div class="dd-top"><span class="dd-round"></span><span class="dd-light"></span><span class="dd-order"></span></div><div class="dd-banner"></div>
    <div class="dd-panel"><div class="dd-left"><div class="dd-head"><div class="dd-face"></div><div class="dd-name"></div><div class="dd-skills"></div></div>
      <div class="dd-low"><div class="dd-stats"></div><div class="dd-kit"></div><div class="dd-desc"></div></div></div>
      <div class="dd-right"><div class="dd-it"></div><div class="dd-box"></div></div>
      <div class="dd-tabs"><button data-tab="bag" aria-label="아이템">${icon('bag')}<b>아이템</b></button><button data-tab="act" aria-label="행동">${icon('acts')}<b>행동</b></button></div></div>`;
  root.replaceChildren(stage);
  const unfit = fitType(root, stage);
  const $ = (s: string) => stage.querySelector<HTMLElement>(s)!;
  const [field, banner, skills, desc] = [$('.dd-field'), $('.dd-banner'), $('.dd-skills'), $('.dd-desc')];
  const paint = (name: string) => { const bg = backdropUrl(name); if (bg) $('.dd-bg').style.backgroundImage = `url("${bg}")`; };
  paint(opts.backdrop ?? 'forest');

  const watch = opts.watch;
  const playerId = opts.world?.playerId ?? 'hero0';
  let b: Battle;
  let trip: Trip | null = null;
  let closed = false;
  // 닫힌 뒤에는 끝나지 않는다: 남은 연출과 소리가 뒤늦게 튀어나오지 않게
  const wait = (ms: number, speed = watch ? watchSpeed : 1) =>
    new Promise<void>((r) => { setTimeout(() => { if (!closed) r(); }, ms / speed); });
  /** 구경: 마지막으로 보인 모습, 눌러 고른 우리 편, 방금 쓴 기술 */
  let now: Snap | null = null;
  let picked: string | null = null;
  let using: { id: string; skill?: string } | null = null;
  let figs = new Map<string, HTMLElement>();
  let busy = true;
  let choice: Choice | null = null;
  let looked: string | null = null;
  /** 지금 화면에 그려진 모습 */
  let drawn: Snap | null = null;
  /** 오른쪽 창에 펼친 것. 판이 끝날 때까지 고른 대로 둔다 */
  let tab: 'bag' | 'act' = 'bag';
  /** 왼쪽 창에 보이는 사람 */
  let shown: string | null = null;
  /** 아래 창에 뜬 사람의 번호. shown에는 쥔 무기까지 붙어 있다 (left) */
  const shownId = () => shown?.split(',')[0] ?? null;
  /** 사람마다 마지막에 고른 기술 */
  let lastSkill: Record<string, string> = {};

  // ── 인물 ──
  /** 공격 그림을 갈아 끼우고, 대기 그림과 사람 크기가 같게 그 그림의 배율을 건다 */
  function setPose(f: HTMLElement, url: string) {
    const img = f.querySelector<HTMLImageElement>('.attack')!;
    img.src = url;
    img.style.setProperty('--grow', String(growOf(url)));
  }
  /** 가운데로 모인 두 사람 사이에서, 내지른 그림의 앞 끝이 상대 몸에 닿으려면 얼마나 파고들어야 하는지 (px). 그림은 둘레를 잘라 두어 앞 끝이 곧 무기 끝이다 */
  function reachOf(me: HTMLElement, to: HTMLElement, posed: boolean): number {
    const wide = (f: HTMLElement, sel: string) => (f.querySelector<HTMLElement>(sel)?.offsetWidth ?? 0) / 2;
    const gap = Math.abs(parseFloat(to.style.left) - parseFloat(me.style.left)) / 100 * field.offsetWidth;
    return gap - wide(me, posed ? '.attack' : '.idle') * 1.1 + wide(to, '.idle') * (to.matches('.beast') ? .35 : -.5); // 낮은 짐승에게는 칼이 머리 위로 지나가므로 더 깊이 든다
  }
  /** 맞은 자리에 자국을 남긴다. 낮은 짐승은 제 입이 닿는 높이를 친다. side는 때린 사람이 있는 쪽(-1 왼쪽, 1 오른쪽) */
  function leaveMark(f: HTMLElement, from: HTMLElement | undefined, mark: Mark, side: number, crit: boolean, speed: number) {
    const img = f.querySelector<HTMLElement>('.idle')!;
    const m = el(`dd-mark ${mark}${crit ? ' crit' : ''}`);
    m.style.left = `${f.offsetWidth / 2 + side * img.offsetWidth * .2}px`;
    m.style.bottom = `${Math.min(img.offsetHeight * .58, from?.matches('.beast') ? from.querySelector<HTMLElement>('.idle')!.offsetHeight * .75 : Infinity)}px`;
    m.style.setProperty('--side', String(-side));
    f.append(m);
    setTimeout(() => m.remove(), 700 / speed);
  }
  function figure(u: Unit): HTMLElement {
    const ours = u.hero || u.side === 'hero'; // 뒤틀린 동료가 우리 줄에 불러낸 것도 우리 쪽에 선다
    const f = el(`dd-fig ${ours ? 'hero' : 'foe'}${facesLeft(u.profile) ? ' left' : ''}${ours && u.profile.art.startsWith('twisted/') ? ' turned' : ''}${isBeast(u.profile) ? ' beast' : ''}${u.profile.size > 1 ? ` big size${u.profile.size}` : ''}`);
    f.dataset.id = u.id;
    f.dataset.look = u.profile.key;
    f.style.setProperty('--tint', `${tintOf(u.profile)}deg`);
    f.style.setProperty('--stature', String(statureOf(u.profile.art)));
    f.innerHTML = `<div class="dd-body"><i class="dd-shadow"></i><img class="idle" src="${idleUrl(u.profile, u.awake)}" alt=""><img class="attack" alt="">${hitUrl(u.profile) ? `<img class="hit" src="${hitUrl(u.profile)}" alt="">` : ''}</div>
      <div class="dd-corpse"></div><div class="dd-el"></div>
      <div class="dd-plate"><div class="dd-hp"><i></i><b></b></div><div class="dd-stress"></div><div class="dd-tags"></div></div><div class="dd-floats"></div>`;
    setPose(f, attackUrl(u.profile));
    // 큰 적은 몸 너비가 저마다 달라, 그림을 읽은 뒤 그림자를 그 너비에 맞춘다
    if (u.profile.size > 1) f.querySelector('.idle')!.addEventListener('load', (ev) => {
      const img = ev.currentTarget as HTMLImageElement;
      if (img.offsetWidth) f.style.setProperty('--shadow-w', `${(img.offsetWidth / img.parentElement!.offsetWidth) * 100}%`);
    }, { once: true });
    // 기술 그림을 미리 읽어 둔다. 처음 쓸 때 비지 않게
    for (const url of [...Object.values(skillUrls(u.profile)), idleUrl(u.profile, true), ...u.skills.flatMap((s) => sceneUrl(u.profile, s.id) ?? [])]) new Image().src = url;
    f.addEventListener('click', () => tapUnit(u.id));
    field.append(f);
    return f;
  }
  /** 오른팔이 깨거나 잠들었으면 서 있는 그림을 갈아 끼운다. 깨는 순간이면 true */
  function stand(f: HTMLElement, u: Unit): boolean {
    const was = f.classList.contains('awake');
    if (was === u.awake) return false;
    f.classList.toggle('awake', u.awake);
    f.querySelector<HTMLImageElement>('.idle')!.src = idleUrl(u.profile, u.awake);
    return u.awake;
  }
  function draw(s: Snap) {
    drawn = s;
    const seen = new Set<string>();
    for (const side of ['heroes', 'foes'] as const) s[side].forEach((u, i) => {
      seen.add(u.id);
      let f = figs.get(u.id);
      // 다른 적으로 바뀌었으면 그림도 새로 세운다
      if (f && f.dataset.look !== u.profile.key) { f.remove(); f = undefined; }
      if (!f) { f = figure(u); figs.set(u.id, f); }
      const at = ranksIn(s[side], u).reduce((n, r) => n + r, 0) / u.profile.size - 1;
      // 동료가 뒤틀려 넘어가면 적이 네 칸을 넘기도 한다. 화면 밖으로 나가지 않게 촘촘히 세운다
      const gap = Math.min(11, 33 / Math.max(1, s[side].reduce((n, v) => n + v.profile.size, 0) - 1));
      const x = side === 'heroes' ? 42.5 - at * 11 : 57.5 + at * gap;
      f.style.left = `${x}%`;
      f.style.zIndex = String(10 - i);
      stand(f, u);
      f.classList.toggle('corpse', u.corpse > 0);
      f.classList.toggle('door', u.door);
      f.classList.toggle('stunned', u.stunned);
      f.classList.toggle('now', s.turn === u.id);
      f.classList.toggle('hiding', u.hide > 0);
      f.classList.toggle('charmed', !!u.charm);
      f.classList.toggle('aimed', side === 'heroes' && ranksIn(s.heroes, u).some((r) => s.aims.includes(r)));
      const hp = f.querySelector<HTMLElement>('.dd-hp')!;
      hp.querySelector('i')!.style.width = `${(u.hp / u.max) * 100}%`;
      hp.querySelector('b')!.textContent = `${u.hp}/${u.max}`;
      f.querySelector('.dd-stress')!.innerHTML = !u.hero || u.profile.foe ? ''
        : Array.from({ length: 10 }, (_, n) => `<i class="${u.stress >= 110 + n * 10 ? 'over' : u.stress >= 10 + n * 10 ? 'on' : ''}"></i>`).join('');
      f.querySelector('.dd-tags')!.innerHTML = tags(u).map(([c, t]) => `<span class="${c}">${t}</span>`).join('');
    });
    for (const [id, f] of figs) if (!seen.has(id)) { f.classList.add('gone'); figs.delete(id); setTimeout(() => f.remove(), 700); }
    $('.dd-round').textContent = `${trip ? `싸움 ${trip.at + 1}/${trip.fights.length} · ` : ''}${s.round}라운드`;
    const all = [...s.heroes, ...s.foes];
    const me = s.heroes.find((u) => u.id === shownId());
    if (me && !me.profile.foe) $('.dd-stats').innerHTML = stats(me);
    $('.dd-light').textContent = `불빛 ${s.light}`;
    $('.dd-order').innerHTML = [s.turn, ...s.order].map((id) => all.find((u) => u.id === id)).filter((u) => !!u)
      .map((u) => `<i class="${u.side}${u.id === s.turn ? ' now' : ''}">${T(u.profile.name)}</i>`).join('');
    if (watch) { now = s; watchPanel(); }
  }
  const fallen = () => fallenWord(watch ? { script: null } : b);
  function tags(u: Unit): [string, string][] {
    if (u.corpse) return [['dim', fallen()]];
    const sum = (k: string) => u.dots.filter((d) => d.kind === k).reduce((n, d) => n + d.n, 0);
    const list: [string, string][] = [];
    if (u.held) list.push(['bad', `${T(u.held.profile.name)} ${u.held.hp}/${u.held.max}`]);
    if (u.stuck || u.pinned) list.push(['bad', '붙들림']);
    if (u.charm) list.push(['bad', '홀림']);
    if (u.mind) list.push([u.mind.good ? 'good' : 'bad', T(u.mind.name)]);
    if (u.awake) list.push(['bad', '깨어난 팔']);
    if (u.door) list.push(['bad', '문턱']);
    if (u.stunned) list.push(['stun', u.asleep ? '잠듦' : '기절']);
    if (u.drowsy > 0) list.push(['stun', `졸음 ${u.drowsy}`]);
    if (sum('bleed')) list.push(['bleed', `출혈 ${sum('bleed')}`]);
    if (sum('blight')) list.push(['blight', `중독 ${sum('blight')}`]);
    if (sum('burn')) list.push(['burn', `불붙음 ${sum('burn')}`]);
    if (u.wet > 0) list.push(['wet', '젖음']);
    if (sum('dread')) list.push(['dim', '불안']);
    if (u.mark > 0) list.push(['mark', '표식']);
    if (u.guard) list.push(['good', '지켜짐']);
    if (u.riposte > 0) list.push(['good', '맞받기']);
    if (u.hide > 0) list.push(['dim', '숨음']);
    const signs = u.buffs.filter((x) => x.from === 'skill').map((x) => buffSign(x.buff));
    if (signs.includes(1)) list.push(['good', '▲']);
    if (signs.includes(-1)) list.push(['dim', '▼']);
    return list;
  }
  function float(id: string, text: string, cls: string) {
    const box = figs.get(id)?.querySelector('.dd-floats');
    if (!box) return;
    const n = el(`dd-float ${cls}`);
    n.textContent = T(text);
    box.append(n);
    n.addEventListener('animationend', () => n.remove(), { once: true });
  }
  function shout(text: string, cls = '') {
    banner.className = 'dd-banner';
    banner.textContent = T(text);
    void banner.offsetWidth;
    banner.className = `dd-banner show ${cls}`;
  }

  // ── 사건 보여 주기 ──
  async function play(e: BattleEvent) {
    switch (e.t) {
      case 'surprise':
        draw(e.snap);
        shout(e.side === 'hero' ? '기습당했다!' : '적을 덮쳤다!', e.side === 'hero' ? 'bad' : 'good');
        return wait(1300);
      case 'round': draw(e.snap); return wait(250);
      case 'turn': draw(e.snap); return wait(e.id.startsWith('foe') ? 450 : 120);
      case 'strike': return strike(e);
      case 'dot':
        float(e.id, `${e.kind === 'bleed' ? '출혈' : e.kind === 'burn' ? '불붙음' : '중독'} ${e.dmg}`, e.kind);
        playSfx(e.kind === 'blight' ? 'poison' : 'hurt');
        draw(e.snap);
        return wait(700);
      case 'heal': float(e.id, `+${e.n}`, 'heal'); draw(e.snap); return wait(500);
      case 'stress':
        for (const x of e.list) float(x.id, x.n > 0 ? `긴장 +${x.n}` : `긴장 ${x.n}`, x.n > 0 ? 'stress' : 'calm');
        draw(e.snap);
        return wait(550);
      case 'mind':
        shout(e.name, e.good ? 'good big' : 'bad big');
        playSfx(e.good ? 'good' : 'bad');
        draw(e.snap);
        figs.get(e.id)?.classList.add('focus');
        await wait(1700);
        figs.get(e.id)?.classList.remove('focus');
        return;
      case 'say': float(e.id, e.text, 'say'); draw(e.snap); return wait(800);
      case 'door': shout('죽음의 문턱', 'bad big'); playSfx('dread'); draw(e.snap); return wait(1300);
      // 견디다 못한 사람: 머리 위 말풍선을 띄운 채 온몸에서 빛이 번지다가 뒤틀린다
      case 'plead': {
        draw(e.snap);
        const f = figs.get(e.id);
        const bubble = el('dd-bubble');
        bubble.textContent = T(e.text);
        f?.append(bubble);
        await wait(1500);
        f?.classList.add('breaking');
        playSfx('transform');
        await wait(2200);
        bubble.remove();
        return;
      }
      case 'speak': {
        draw(e.snap);
        const bubble = el('dd-bubble');
        bubble.textContent = T(e.text);
        figs.get(e.id)?.append(bubble);
        await wait(1700);
        bubble.remove();
        return;
      }
      // 긴장을 못 이긴 동료: 말없이 온몸에서 빛이 번진다. 이어서 몸을 바치거나(devote) 뒤틀린다(twist)
      case 'glow':
        draw(e.snap);
        figs.get(e.id)?.classList.add('breaking');
        playSfx('transform');
        return wait(2200);
      case 'devote': {
        const flash = el('dd-devote');
        stage.append(flash);
        flash.addEventListener('animationend', () => flash.remove(), { once: true });
        playSfx('hit_heavy');
        shout('온몸을 바꿨다', 'good big');
        await wait(350); // 화면이 하얘진 사이에 그 사람이 빠진다
        if (shownId() === e.id) { const lead = e.snap.heroes.find((x) => x.id === playerId); if (lead) left(lead, false); }
        draw(e.snap);
        stage.classList.add('quake');
        for (const h of e.hits) float(h.id, String(h.dmg), 'dmg');
        await wait(1500);
        stage.classList.remove('quake');
        return;
      }
      case 'twist': playSfx('twist_roar'); stage.classList.add('quake'); if (shownId() === (e.from ?? e.id)) { const lead = e.snap.heroes.find((x) => x.id === playerId); if (lead) left(lead, false); } /* 뒤틀린 사람은 아래 창에서 내린다 */ draw(e.snap); figs.get(e.id)?.classList.add('flash'); shout(e.name, 'bad big'); await wait(1500); stage.classList.remove('quake'); return;
      // 구하러 온 사람: 그림과 말을 띄우고, 누르면 싸움이 이어진다
      case 'rescue': {
        // 싸우던 자리의 배경 위에 구하러 온 사람이 막아서는 그림을 겹친다
        const helper = b.heroes.find((u) => u.id === e.id);
        const card = el('dd-rescue', `<img src="${helper ? skillUrls(helper.profile).guard ?? attackUrl(helper.profile) : ''}" alt=""><div>${e.say.map((t) => `<p>${T(t)}</p>`).join('')}<button>${T('함께 싸운다')}</button></div>`);
        card.style.backgroundImage = $('.dd-bg').style.backgroundImage;
        stage.append(card);
        playSfx('transform');
        const btn = card.querySelector('button')!;
        btn.focus();
        await new Promise<void>((r) => btn.addEventListener('click', () => r(), { once: true }));
        card.remove();
        draw(e.snap);
        figs.get(e.id)?.classList.add('flash');
        return wait(700);
      }
      case 'endure': float(e.id, '버틴다!', 'good'); playSfx('dread'); draw(e.snap); return wait(800);
      case 'death': playSfx('death'); if (e.id.startsWith('hero')) shout(watch || b.script ? '쓰러졌다' : '숨이 끊어졌다', 'bad big'); draw(e.snap); return wait(e.id.startsWith('hero') ? 1500 : 500);
      case 'change': draw(e.snap); shout(e.snap.foes.find((u) => u.id === e.id)?.profile.name ?? '', 'bad'); playSfx('bad'); return wait(900);
      case 'ask': draw(e.snap); shout(e.name, 'bad big'); playSfx('dread'); return wait(1300);
      case 'leave': draw(e.snap); shout(e.end === 'calm' ? '싸움을 거둔다' : e.end === 'ran' ? '달아난다' : '사로잡았다', 'good'); playSfx('good'); return wait(1100);
      case 'end': draw(e.snap); return wait(600);
    }
  }
  async function strike(e: Extract<BattleEvent, { t: 'strike' }>) {
    // 배속을 바꿔도 이미 시작한 기술의 대기와 CSS 박자는 함께 간다
    const speed = watch ? watchSpeed : 1;
    const beat = (ms: number) => wait(ms, speed);
    stage.style.setProperty('--dd-beat', String(1 / speed));
    const me = figs.get(e.actor);
    const hit = e.hits.map((h) => figs.get(h.id)).filter((f) => !!f);
    // 동료 앞에 끼어들어 대신 맞는 사람은 막는 그림으로 맞는다. 맞받아치기에는 기술 이름표가 없다
    for (const h of e.hits) {
      const u = [...e.snap.heroes, ...e.snap.foes].find((x) => x.id === h.id);
      const img = figs.get(h.id)?.querySelector<HTMLImageElement>('.hit');
      if (u && img) img.src = (h.notes.includes('막아 줌') ? skillUrls(u.profile).guard : undefined) ?? hitUrl(u.profile)!;
    }
    // 공격 그림이 보이기 전에 이번 기술 그림으로 갈아 둔다
    const actor = [...e.snap.heroes, ...e.snap.foes].find((u) => u.id === e.actor);
    if (actor && me) setPose(me, skillUrls(actor.profile)[e.skill ?? 'counter'] ?? attackUrl(actor.profile));
    if (watch) { using = { id: e.actor, skill: e.skill }; watchPanel(); }
    shout(e.name);
    await beat(260);
    stage.classList.add('cine', e.hostile ? 'fight' : 'care');
    me?.classList.add('acting');
    const roar = wakesArm(e.skill);
    const voice = roar ? 'arm_roar' : actor && e.actor.startsWith('foe') ? voiceOf(actor.profile) : null;
    if (voice) playSfx(voice);
    const skill = actor?.skills.find((s) => s.id === e.skill);
    const swings = e.hostile && e.hits.some((h) => h.dmg || h.miss);
    // 노려보기·호통처럼 때리지 않는 기술은 휘두르는 소리가 없다
    const cast = castSound(e.name, actor?.profile, e.hostile);
    if (cast) playSfx(cast);
    // 장면이 따로 있는 기술은 전투 칸을 가득 채웠다가, 걷히면서 맞는 모습이 나온다
    const scene = actor && sceneUrl(actor.profile, e.skill);
    if (scene) {
      const cut = el('dd-cut');
      cut.style.backgroundImage = `url("${scene}")`;
      field.after(cut);
      stage.classList.add('quake');
      await beat(1500);
      stage.classList.remove('quake');
      cut.classList.add('out');
      setTimeout(() => cut.remove(), 450 / speed);
    }
    // 치는 기술만이 아니라 돕는 기술도 전투 그림으로 쓴다
    const posed = !!actor && usesPose(actor.profile, e.skill);
    // 때리는 기술은 맞은편에 다가선 뒤 당겼다가 내지르며 공격 그림으로 바뀐다
    if (posed && !swings) me?.classList.add('pose');
    hit.forEach((f) => f.classList.add('target'));
    // 치는 쪽과 맞는 쪽이 가운데로 모인다. 연출 뒤의 draw가 제 칸으로 돌려놓는다
    const left = me?.matches('.hero:not(.charmed)') ?? e.actor.startsWith('hero');
    if (me) me.style.left = left ? '39%' : '61%';
    hit.filter((f) => f !== me).forEach((f, i) => {
      const away = e.hostile ? 1 : -1;
      f.style.left = e.hostile ? `${50 + (left ? away : -away) * (11 + i * 11)}%` : `${54 + i * 11}%`;
    });
    await beat(swings ? 200 : 260);
    if (swings && me) {
      const body = me.querySelector<HTMLElement>('.dd-body')!;
      const motion = (ms: number) => Promise.all([
        beat(ms),
        ...body.getAnimations().filter((a) => a instanceof CSSTransition && a.transitionProperty === 'transform')
          .map((a) => a.finished.catch(() => undefined)),
      ]);
      me.style.setProperty('--dd-swing-dir', left ? '1' : '-1');
      // 붙어 싸우는 기술은 무기 끝이 가장 앞의 상대에게 닿을 때까지 파고들고, 먼 기술은 제자리에서 몸만 싣는다
      const first = hit.find((f) => f !== me), step = field.offsetWidth * .01;
      me.style.setProperty('--dd-reach', `${skill?.ranged || !first ? step : Math.max(step, reachOf(me, first, posed))}px`);
      me.style.setProperty('--dd-wind', `${BLOW.wind / speed}ms`);
      me.style.setProperty('--dd-lunge', `${BLOW.lunge / speed}ms`);
      me.classList.add('wind');
      await motion(BLOW.wind);
      me.classList.replace('wind', 'lunge');
      if (posed) me.classList.add('pose');
      if (!cast) playSfx(swingSound(e.name, skill?.ranged, actor?.profile));
      await motion(BLOW.lunge);
    }
    if (e.flash || (actor?.profile.flash && e.hostile)) me?.classList.add('flash');
    if (e.flash) me?.classList.add('reflect');
    if (me && actor && stand(me, actor)) stage.classList.add('quake');
    const crit = e.hits.some((h) => h.crit);
    for (const h of e.hits) {
      if (h.miss) float(h.id, '회피', 'miss');
      else if (h.heal !== undefined) float(h.id, `+${h.heal}`, `heal${h.crit ? ' crit' : ''}`);
      else if (h.dmg) { float(h.id, String(h.dmg), `dmg${h.crit ? ' crit' : ''}`); const f = figs.get(h.id); if (f) {
        // 때린 쪽에서 먼 쪽으로 밀려난다. 큰 적은 조금만, 치명타는 더 밀린다
        const size = [...e.snap.heroes, ...e.snap.foes].find((u) => u.id === h.id)?.profile.size ?? 1;
        f.style.setProperty('--dd-away', String(f === me || !e.hostile ? 0 : (left ? 1 : -1) * (size > 1 ? .4 : 1) * (h.crit ? 1.5 : 1)));
        f.classList.add('hurt');
        if (f !== me && e.hostile) leaveMark(f, me, markOf(e.name, actor?.profile), left ? -1 : 1, !!h.crit, speed);
      } }
    }
    const struck = e.hits.find((h) => h.dmg);
    const target = struck && [...e.snap.heroes, ...e.snap.foes].find((u) => u.id === struck.id);
    if (roar) { /* 포효가 이어지는 동안 회복 소리를 겹치지 않는다 */ }
    else if (!e.hostile) playSfx(e.hits.some((h) => h.heal !== undefined) ? 'heal' : 'good');
    else if (struck) playSfx(hitSound(e.name, actor?.profile, target?.profile));
    else playSfx(e.hits.some((h) => h.miss) ? 'miss' : 'bad');
    if (e.hostile && crit) { playSfx('hit_heavy'); shout('치명타!', 'crit'); stage.classList.add('quake'); }
    // 히트스톱: 하얗게 번쩍인 그대로 모든 움직임을 잠깐 세운다. 빗나가면 멈추지 않는다
    if (e.hostile && struck) {
      stage.classList.add('hitstop');
      await beat(crit ? BLOW.critStop : BLOW.stop);
      stage.classList.remove('hitstop');
    }
    for (const h of e.hits) {
      h.notes.forEach((n, i) => setTimeout(() => {
        if (!closed) float(h.id, n, 'note');
      }, (220 + i * 200) / speed));
    }
    // 멈췄다 풀리면 화면이 천천히 다가가고, 때린 사람은 잠깐 버티다 자세를 거둔다
    if (swings) stage.classList.add('close');
    const rest = crit ? 950 : 700;
    if (swings && me) {
      await beat(BLOW.hold);
      me.classList.remove('pose', 'lunge');
      me.classList.add('settle');
    }
    await beat(swings && me ? rest - BLOW.hold : rest);
    stage.classList.remove('cine', 'fight', 'care', 'quake', 'close');
    me?.classList.remove('acting', 'pose', 'wind', 'lunge', 'settle', 'flash', 'reflect');
    hit.forEach((f) => f.classList.remove('target', 'hurt'));
    draw(e.snap);
    await beat(280);
  }

  // ── 고르기 ──
  const living = () => b.foes.filter((x) => !x.corpse);
  /** 말 걸기와 물건은 주인공 차례에만 쓴다 */
  const canOffer = () => !busy && !!b.talk && actor(b)?.id === b.talk.who;
  /** 고른 일(또는 물건)을 그 적에게 하면 어떻게 되는지. 할 수 없는 상대면 없다 */
  function offerOn(t: Unit, c = choice): Offer | undefined {
    if (c?.kind !== 'offer') return undefined;
    return b.talk?.offers(b, t, c.item?.id).find((o) => (c.item ? c.item.uses.includes(o.id) : o.id === c.id));
  }
  function validTargets(): Unit[] {
    if (b.ask) return b.heroes;
    const u = actor(b);
    if (!u || !choice) return [];
    if (choice.kind === 'offer') return living().filter((t) => { const o = offerOn(t); return !!o && !o.why; });
    return choice.kind === 'move' ? moveTargets(b, u) : targetsOf(b, u, choice.s);
  }
  function panel() {
    const u = busy ? null : actor(b);
    const ask = !busy && !!b.ask;
    stage.classList.toggle('busy', !u && !ask);
    const valid = validTargets();
    for (const [id, f] of figs) {
      const t = u || ask ? valid.find((x) => x.id === id) : undefined;
      f.classList.toggle('can', !!t);
      f.classList.toggle('foe-can', t?.side === 'foe');
      // 젖음·불붙음 때문에 달라지는 일을 그 상대 곁에 미리 적는다
      f.querySelector('.dd-el')!.textContent = T((t && choice?.kind === 'skill' && elementNote(t, choice.s)) || '');
    }
    // 연출 중에는 마지막 모습을 흐리게 남겨 둔다. 체력과 긴장은 draw가 따라 바꾼다
    const me = u ?? (shown ? null : b.heroes.find((x) => x.id === playerId) ?? b.heroes[0]);
    if (me) left(me, !!u);
    if (ask) desc.textContent = '한 사람을 내놓아야 한다. 누구를 내줄지 누른다';
    else if (u) {
      const entry = choice?.kind === 'move' ? '바꿀 자리의 동료를 누른다'
        : choice?.kind === 'skill' ? `<b>${T(choice.s.name)}</b>${describe(u, choice.s, valid)}`
        : choice ? offerText(choice, valid) : '쓸 기술이 없다. 자리를 옮기거나 차례를 넘긴다';
      const fullIssue = skillsOf(u).map((s) => skillFullIssue(u, s)).find(Boolean);
      desc.innerHTML = fullIssue ? `<b>${T(fullIssue)}</b>${entry}` : entry;
    }
    right();
  }
  /** 구경할 때의 아래 창. 누른 사람, 없으면 차례인 사람을 보인다 */
  function watchPanel() {
    if (!now) return;
    const s = now, of = (id: string | null) => s.heroes.find((u) => u.id === id);
    const me = of(picked) ?? of(s.turn) ?? of(shownId()) ?? s.heroes[0];
    if (me) left(me, false);
    const it = [...s.foes, ...s.heroes].find((u) => u.id === looked) ?? s.foes.find((u) => !u.corpse);
    $('.dd-it').innerHTML = it ? info(it) : '';
  }
  /** 왼쪽 창: 얼굴·이름·기술 줄, 체력·긴장·능력치, 무기와 방어구 */
  function left(u: Unit, live: boolean) {
    // 무기를 바꿔 쥐거나 닳으면 카드를 다시 그린다
    const key = [u.id, u.arm, u.awake, ...(u.arms ?? []).map((a) => armLeft(u, a))].join();
    if (shown !== key) {
      shown = key;
      const bust = watch?.face(u.id) ?? opts.world?.face?.(u.id);
      $('.dd-face').innerHTML = bust ? `<img class="bust" src="${bust}" alt="">` : `<img src="${idleUrl(u.profile)}" alt="">`;
      const job = watch ? undefined : u.profile.job ?? HEROES.find((h) => h.key === u.profile.key)?.name;
      $('.dd-name').innerHTML = `<b>${T(u.profile.name)}</b>${job && job !== u.profile.name ? `<span>${T(job)}</span>` : ''}<em></em>`;
      $('.dd-kit').innerHTML = kit(u);
      paintIcons($('.dd-kit'));
    }
    const mind = $('.dd-name em');
    mind.className = u.mind ? (u.mind.good ? 'good' : 'bad') : '';
    mind.textContent = u.mind ? T(u.mind.name) : '';
    $('.dd-stats').innerHTML = stats(u);
    const list = skillsOf(u).filter((s) => !s.item);
    skills.classList.toggle('many', list.length > 5);
    if (watch) {
      skills.innerHTML = list.map((s) => `<span class="k-${s.side}${using?.id === u.id && using.skill === s.id ? ' on' : ''}">${icon(skillIcon(s))}<b>${T(s.name)}</b></span>`).join('');
      return;
    }
    skills.innerHTML = list.map((s, i) => {
      const on = live && choice?.kind === 'skill' && choice.s === s;
      return `<button data-skill="${s.id}" class="k-${s.side}${on ? ' on' : ''}" ${whyNot(b, u, s) ? 'disabled' : ''}>${icon(skillIcon(s))}<b>${T(s.name)}</b>${dots(s)}<small>${i + 1}</small></button>`;
    }).join('') + `<button data-do="move" class="k-move${live && choice?.kind === 'move' ? ' on' : ''}">${icon('move')}<b>옮기기</b></button><button data-do="pass" class="k-pass">${icon('pass')}<b>넘기기</b></button>`;
  }
  function stats(u: Unit): string {
    const p = u.profile;
    const dmg = (1 + stat(u, 'dmg') / 100) * (u.attackMul ?? 1);
    const crit = stat(u, 'crit');
    // 제 몸의 값보다 오르면 금빛, 내리면 붉게
    const row = (name: string, text: string | number, diff: number) => `<p class="${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}"><span>${name}</span><b>${text}</b></p>`;
    const bar = (cls: string, k: Icon | null, name: string, n: number, max: number) => `<div class="dd-bar ${cls}" title="${name}"><i style="width:${Math.min(100, (n / max) * 100)}%"></i>${k ? icon(k) : ''}<span>${name}</span><b>${n} / ${max}</b></div>`;
    return bar('hp', 'heart', '체력', u.hp, u.max) + bar('st', null, '긴장', u.stress, 200)
      + (u.full === undefined ? '' : row('배부름', Math.max(0, Math.floor(u.full)), 0)) // 오른팔 기술이 쓰는 만큼 준다
      + row('명중', stat(u, 'acc'), stat(u, 'acc')) + row('치명타', `${Math.round(crit * 10) / 10}%`, crit - p.crit)
      + row('피해', `${Math.round(p.dmg[0] * dmg)}~${Math.round(p.dmg[1] * dmg)}`, dmg - 1) + row('회피', stat(u, 'dodge'), stat(u, 'dodge') - p.dodge)
      + row('방어', `${stat(u, 'prot')}%`, stat(u, 'prot') - p.prot) + row('속도', stat(u, 'spd'), stat(u, 'spd') - p.spd);
  }
  /** 지금 쥔 것 다음으로 쥘 수 있는 무기 */
  const nextArm = (u: Unit) => { const on = armsReady(u); return on[(on.indexOf(u.arm ?? 0) + 1) % on.length]; };
  function kit(u: Unit): string {
    const k = opts.world?.kit?.(u.id) ?? {};
    const card = (g: Icon, name: string, rank: number | undefined, it?: { id: string; name: string; dur?: number }, tag = 'div') => `<${tag}><small>${icon(g)}${rank ?? ''}</small><span>${it && opts.world?.icon ? cell(it.id) : icon(g)}<b>${T(it?.name ?? name)}</b>${it?.dur === undefined ? '' : `<em class="${it.dur ? '' : 'out'}">${it.dur}/100</em>`}</span></${tag.split(' ')[0]}>`;
    const arm = u.arms?.[u.arm ?? 0];
    return card('blade', '무기', u.profile.forge?.[0], arm ? { id: arm.item, name: arm.name, dur: arm.wear ? armLeft(u, arm) : undefined } : k.weapon, armsReady(u).length > 1 && !u.awake ? 'button data-do="arm"' : 'div') + card('shield', '갑옷', u.profile.forge?.[1], k.armor) + (u.gear.length ? `<ul>${u.gear.map((t) => `<li>${T(t.name)}</li>`).join('')}</ul>` : '');
  }
  const cell = (id: string) => `<canvas width="16" height="16" data-icon="${id}"></canvas>`;
  function paintIcons(box: HTMLElement) {
    for (const cv of box.querySelectorAll('canvas')) opts.world?.icon?.(cv.dataset.icon!, cv);
  }

  /** 오른쪽 창: 위에는 누른 상대, 아래에는 아이템이나 행동 */
  function right() {
    for (const btn of stage.querySelectorAll<HTMLElement>('.dd-tabs button')) btn.classList.toggle('on', btn.dataset.tab === tab);
    // 동료가 뒤틀리거나 몸을 바치면 판이 화면보다 먼저 간다. 보여 주는 동안에는 화면에 선 적의 정보를 둔다
    const all = busy && (b.broke || b.turned || b.devoted) && drawn ? [...drawn.foes, ...drawn.heroes] : null;
    const it = all ? all.find((u) => u.id === looked) ?? all.find((u) => !u.corpse) : (looked && unitOf(b, looked)) || living()[0];
    $('.dd-it').innerHTML = it ? info(it) : '';
    const box = $('.dd-box');
    const top = box.scrollTop;
    box.className = `dd-box ${tab}`;
    box.innerHTML = tab === 'bag' ? bagCells() : actButtons();
    box.scrollTop = top;
    paintIcons(box);
  }
  function bagCells(): string {
    const user = b.heroes.find((u) => u.id === playerId);
    const u = busy ? null : actor(b);
    const itemSkills = user ? skillsOf(user).filter((s) => s.item) : [];
    const list = (b.talk?.bag() ?? []).filter((x) => x.id === 'bracelet' || !itemSkills.some((s) => s.item === x.id));
    const gear = itemSkills.map((s) => {
      const ok = u === user && !!u && !whyNot(b, u, s) && targetsOf(b, u, s).length > 0;
      const on = choice?.kind === 'skill' && choice.s === s;
      return `<button data-item-skill="${s.id}" class="relic${ok ? '' : ' off'}${on ? ' on' : ''}"><small>${user?.used[s.id] ? 0 : 1}</small>${cell(s.item!)}<b>${T(s.name)}</b></button>`;
    });
    const cells = list.map((x) => {
      const c: Choice = { kind: 'offer', id: x.id, name: x.name, item: x };
      const ok = canOffer() && living().some((t) => { const o = offerOn(t, c); return !!o && !o.why; });
      const on = choice?.kind === 'offer' && choice.item?.id === x.id;
      return `<button data-item="${x.id}" class="${x.relic ? 'relic' : ''}${ok ? '' : ' off'}${on ? ' on' : ''}"><small>${x.n}</small>${cell(x.id)}<b>${T(x.name)}</b></button>`;
    });
    // 빈칸도 그려 칸이 보이게 한다. 두 줄이 넘으면 한 줄씩 늘리고 밀어 본다
    const all = [...gear, ...cells];
    const size = Math.max(14, Math.ceil(all.length / 7) * 7);
    return all.join('') + '<i></i>'.repeat(size - all.length);
  }
  /** 물건 없이 하는 일을 적마다 모은다. 누른 적의 것을 앞세우고, 되는 상대가 있으면 그쪽을 보인다 */
  function deeds(): Offer[] {
    const out = new Map<string, Offer>();
    if (!canOffer()) return [];
    for (const t of living().sort((x, y) => Number(y.id === looked) - Number(x.id === looked)))
      for (const o of b.talk!.offers(b, t)) if (!o.item && (!out.has(o.id) || (out.get(o.id)!.why && !o.why))) out.set(o.id, o);
    return [...out.values()];
  }
  function actButtons(): string {
    const u = busy ? null : actor(b);
    const btn = (attr: string, name: string, note: string, cls = '') => `<button ${attr} class="${cls}"><b>${T(name)}</b><span>${T(note)}</span></button>`;
    const list = deeds().map((o) => btn(`data-offer="${o.id}"`, o.name, o.why ?? [`${Math.round(o.chance * 100)}%`, o.note].filter(Boolean).join(' · '), `${o.why ? 'off' : ''}${choice?.kind === 'offer' && !choice.item && choice.id === o.id ? ' on' : ''}`));
    if (u && canOffer()) list.push(btn('data-do="gentle"', '힘 조절', `${isGentle(u) ? '켜짐' : '꺼짐'} · 피해 -30%, 죽이지 않고 사로잡는다`, isGentle(u) ? 'on' : ''));
    if (!b.noRetreat && !b.script?.noFlee) list.push(btn(`data-do="retreat" ${u && canFlee(b) ? '' : 'disabled'}`, '후퇴', canFlee(b) ? '싸움을 버리고 달아난다' : '지금은 물러설 틈이 없다'));
    return list.join('');
  }
  function offerText(c: Extract<Choice, { kind: 'offer' }>, valid: Unit[]): string {
    const t = valid.find((x) => x.id === looked) ?? valid[0];
    const near = living().find((x) => x.id === looked) ?? living()[0];
    const o = t ?? near ? offerOn(t ?? near, c) : undefined;
    const why = c.item && !c.item.uses.length ? '이 싸움에서는 쓸 데가 없다' : !canOffer() ? '지금은 꺼낼 틈이 없다' : o?.why ?? '이 상대에게는 소용없다';
    return `<b>${T(c.name)}</b>${T(t && o ? `${t.profile.name}: ${[o.item && o.name, `${Math.round(o.chance * 100)}%`, c.item ? '' : o.note].filter(Boolean).join(' · ')}<br>쓸 상대를 누른다` : why)}`;
  }
  function describe(u: Unit, s: Skill, valid: Unit[]): string {
    const out: string[] = [];
    if (s.side === 'enemy') {
      const t = valid.find((x) => x.id === looked) ?? valid.find((x) => !x.corpse) ?? valid[0];
      if (t) {
        const [lo, hi] = damageRange(u, t, s);
        out.push(`${T(t.profile.name)}: 명중 ${Math.round(hitChance(u, t, s))}%`, hi ? `피해 ${lo}~${hi}` : '피해 없음');
        if (!t.corpse && shelled(u, t, s)) out.push('재질 갑옷에 막힘');
        if (critChance(u, t, s)) out.push(`치명 ${critChance(u, t, s)}%`);
      }
    }
    return [...out, ...skillText(s)].join(' · ');
  }
  /** 누른 상대를 오른쪽 창 위 두 줄에 줄여 적는다 */
  function info(u: Unit): string {
    return `<h3>${T(u.profile.name)}${u.corpse ? ` (${fallen()})` : ''}${u.mind ? ` <em class="${u.mind.good ? 'good' : 'bad'}">${T(u.mind.name)}</em>` : ''}</h3>
      <p>체력 <b>${u.hp}/${u.max}</b>${u.hero ? ` · 긴장 <b>${u.stress}</b>` : ''} · 회피 ${stat(u, 'dodge')} · 방어 ${stat(u, 'prot')}% · 속도 ${stat(u, 'spd')}</p>
      <p class="res">저항: 기절 ${stat(u, 'stunRes')} · 출혈 ${stat(u, 'bleedRes')} · 중독 ${stat(u, 'blightRes')} · 이동 ${stat(u, 'moveRes')} · 약화 ${stat(u, 'debuffRes')}</p>${u.hero || u.corpse ? '' : `<p class="res">${u.skills.map((s) => T(s.name)).join(' · ')}</p>`}`;
  }
  function autoChoose() {
    const u = actor(b);
    choice = null;
    if (!u) return;
    const ready = skillsOf(u).filter((s) => !s.item && !s.free && !whyNot(b, u, s));
    const s = ready.find((x) => x.id === lastSkill[u.id]) ?? ready[0];
    if (s) choice = { kind: 'skill', s };
  }
  function tapUnit(id: string) {
    if (watch) {
      if (id.startsWith('hero')) picked = id;
      looked = id;
      watchPanel();
      return;
    }
    if (busy) return;
    looked = id;
    if (b.ask) { void go({ kind: 'offer', target: id }); return; }
    if (!choice || !validTargets().some((x) => x.id === id)) { panel(); return; }
    if (choice.kind === 'move') void go({ kind: 'move', target: id });
    else if (choice.kind === 'offer') void go({ kind: 'talk', offer: offerOn(unitOf(b, id)!)!.id, target: id, item: choice.item?.id });
    else {
      lastSkill[b.turn!] = choice.s.id;
      void go({ kind: 'skill', skill: choice.s.id, target: id });
    }
  }
  async function go(a: Parameters<typeof act>[1]) {
    if (busy) return;
    unlockSfx();
    busy = true;
    if (!act(b, a)) { busy = false; return; }
    panel();
    await run();
  }
  const mine = (battle: Battle) => !closed && battle === b;
  async function run() {
    const now = b;
    for (const e of drain(b)) {
      await play(e);
      if (!mine(now)) return;
    }
    busy = false;
    if (looked && !unitOf(b, looked)) looked = null;
    autoChoose();
    panel();
    if (b.outcome) ending();
  }
  function ending() {
    const won = b.outcome === 'win';
    if (opts.world) {
      const up = b.heroes.some((u) => u.id === playerId);
      const calm = won && !Object.keys(b.slain).length;
      const text = !up ? (won ? '동료들이 이겼다' : '쓰러졌다') : calm ? '싸움이 그쳤다' : won ? '이겼다' : '빠져나왔다';
      const own = opts.world.ending?.(b);
      const card = el('dd-end', `<div><h2>${T(own?.title ?? text)}</h2>${own ? `<p>${T(own.note)}</p>` : ''}<button>${canRetry(b) ? T('다시 일어선다') : '돌아가기'}</button></div>`);
      card.querySelector('button')!.addEventListener('click', () => {
        if (closed) return;
        if (!retry(b)) { opts.world!.onDone(b); return; }
        card.remove();
        fight(b);
      }, { once: true });
      stage.append(card);
      return;
    }
    if (!trip) return;
    if (won) afterFight(trip, b);
    if (won && trip.at < trip.fights.length) { rest(); return; }
    const text = won ? '모두 이기고 돌아왔다' : b.outcome === 'fled' ? '빠져나왔다' : '모두 쓰러졌다';
    const card = el('dd-end', `<div><h2>${text}</h2><p>이긴 싸움 ${trip.at}/${trip.fights.length} · 살아남은 사람 ${b.heroes.length}/4</p><button>다시 고르기</button></div>`);
    card.querySelector('button')!.addEventListener('click', () => { unlockSfx(); card.remove(); setup(); });
    stage.append(card);
  }
  /** 싸움 사이: 체력과 긴장은 그대로 이어지고, 먹을 것으로만 조금 메운다 */
  function rest() {
    if (!trip) return;
    const t = trip;
    const card = el('dd-end');
    const fill = () => {
      card.innerHTML = `<div><h2>이겼다</h2><p>남은 싸움 ${t.fights.length - t.at} · 먹을 것 ${t.food}</p><div class="dd-rest">${[...t.party].reverse().map((u) => `<div><img src="${idleUrl(u.profile)}" alt=""><b>${T(u.profile.name)}</b>
        <span>체력 ${u.hp}/${u.max}</span><span>긴장 ${u.stress}</span>${u.mind ? `<em class="${u.mind.good ? 'good' : 'bad'}">${T(u.mind.name)}</em>` : u.door ? '<em class="bad">문턱</em>' : ''}<button data-eat="${u.id}" ${canEat(t, u) ? '' : 'disabled'}>먹인다</button></div>`).join('')}</div><button data-next>다음 싸움으로</button></div>`;
    };
    card.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement).closest('button');
      if (!btn) return;
      const u = t.party.find((x) => x.id === btn.dataset.eat);
      if (u) { eat(t, u); fill(); } else { unlockSfx(); card.remove(); fight(); }
    });
    fill();
    stage.append(card);
  }
  function setup() {
    clear();
    mountSetup(stage, (picks: Pick[], light: number, course: Course) => {
      unlockSfx();
      trip = newTrip(opts.seed ?? Date.now() % 1000000, picks, light, course);
      paint(opts.backdrop ?? placeOf(course).backdrop);
      lastSkill = {};
      fight();
    });
  }
  function clear() {
    figs.forEach((f) => f.remove());
    figs = new Map();
    looked = null;
    shown = null;
    choice = null;
    busy = true;
  }
  function fight(next?: Battle) {
    clear();
    b = next ?? startFight(trip!);
    panel();
    void run();
  }

  // ── 구경 ──
  const joinButton = (w: WatchFight) => w.onJoin ? '<button data-watch="join">끼어든다</button>' : '';
  /** 처음부터 지금까지 벌어진 만큼 보여 준다 */
  async function replay(w: WatchFight) {
    clear();
    picked = using = null;
    for (const e of w.events) await play(e);
    await wait(700);
    const card = el('dd-watch-end', `<div><h2>${w.end}</h2><button data-watch="again">처음부터 다시</button><button data-watch="close">돌아가기</button>${joinButton(w)}</div>`);
    card.addEventListener('click', (ev) => {
      const what = (ev.target as HTMLElement).closest('button')?.dataset.watch;
      if (what === 'close') w.onClose();
      else if (what === 'join') w.onJoin?.();
      else if (what) { card.remove(); void replay(w); }
    });
    root.append(card);
  }
  function mountWatch(w: WatchFight) {
    stage.classList.add('watch');
    const bar = el('dd-watch-bar', `<button data-speed="1">1배</button><button data-speed="2">2배</button><button data-watch="close">그만 본다</button>${joinButton(w)}`);
    const mark = () => bar.querySelectorAll<HTMLElement>('[data-speed]').forEach((x) => x.classList.toggle('on', Number(x.dataset.speed) === watchSpeed));
    bar.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement).closest('button');
      if (btn?.dataset.speed) { watchSpeed = Number(btn.dataset.speed); mark(); }
      else if (btn?.dataset.watch === 'join') w.onJoin?.();
      else if (btn?.dataset.watch === 'close') w.onClose();
    });
    mark();
    root.append(bar);
    // Esc를 여기서 삼켜, 닫은 바로 그 키로 게임 메뉴까지 열리지 않게 한다
    const onEsc = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      ev.stopPropagation();
      ev.preventDefault();
      w.onClose();
    };
    window.addEventListener('keydown', onEsc, true);
    unlockSfx();
    void replay(w);
    return { destroy() { closed = true; unfit(); window.removeEventListener('keydown', onEsc, true); root.replaceChildren(); } };
  }
  if (watch) return mountWatch(watch);

  function pressSkill(i: number) {
    const u = busy ? null : actor(b);
    const s = u ? skillsOf(u).filter((s) => !s.item)[i] : undefined;
    if (!u || !s || whyNot(b, u, s)) return;
    unlockSfx();
    // 스스로에게 쓰는 기술은 한 번 더 누르면 쓴다
    if (s.side === 'self' && choice?.kind === 'skill' && choice.s === s) { tapUnit(u.id); return; }
    choice = { kind: 'skill', s };
    panel();
  }
  $('.dd-panel').addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest('button');
    if (!btn) return;
    // 연출 중에도 칸은 바꿔 볼 수 있다
    if (btn.dataset.tab) { tab = btn.dataset.tab as typeof tab; right(); return; }
    const u = busy ? null : actor(b);
    if (!u) return;
    const { skill, offer, item, itemSkill, do: what } = btn.dataset;
    if (itemSkill) {
      const s = skillsOf(u).find((s) => s.id === itemSkill && s.item);
      if (!s || whyNot(b, u, s)) return;
      if (s.side === 'self' && choice?.kind === 'skill' && choice.s === s) return tapUnit(u.id);
      choice = { kind: 'skill', s };
      panel();
      return;
    }
    const x = item ? b.talk?.bag().find((i) => i.id === item) : undefined;
    if (x) { choice = { kind: 'offer', id: x.id, name: x.name, item: x }; panel(); }
    else if (offer) { choice = { kind: 'offer', id: offer, name: btn.querySelector('b')!.textContent! }; panel(); }
    else if (skill) pressSkill(skillsOf(u).filter((s) => !s.item).findIndex((s) => s.id === skill));
    else if (what === 'gentle') { act(b, { kind: 'gentle' }); panel(); }
    else if (what === 'arm') {
      if (!act(b, { kind: 'arm', arm: nextArm(u) })) return;
      // 고른 기술은 그대로 두고 새 무기의 값으로 바꾼다. 예상 피해가 바로 바뀐다
      const was = choice?.kind === 'skill' ? choice.s.id : undefined, s = skillsOf(u).find((x) => x.id === was);
      if (was) choice = s ? { kind: 'skill', s } : null;
      panel();
    }
    else if (what === 'move') { choice = { kind: 'move' }; panel(); }
    else if (what === 'pass') void go({ kind: 'pass' });
    else if (what === 'retreat') void go({ kind: 'retreat' });
  });
  const onKey = (ev: KeyboardEvent) => {
    if (/^[1-9]$/.test(ev.key)) pressSkill(Number(ev.key) - 1);
  };
  window.addEventListener('keydown', onKey);
  if (opts.world) fight(opts.world.battle);
  else setup();
  return { destroy() { closed = true; unfit(); window.removeEventListener('keydown', onKey); stage.remove(); } };
}
