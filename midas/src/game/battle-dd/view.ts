// 대열 전투 시험판 화면 (DOM). 규칙은 engine.ts가 정하고 여기서는 사건을 차례로 보여 준다.
// 사건마다 그때의 모습(snap)이 실려 있어, 연출이 끝난 만큼만 체력·칸이 바뀐다.
import { backdropUrl } from '../battle/backdrops';
import { attackUrl, facesLeft, hitUrl, idleUrl, isBeast, skillUrls, tintOf, usesPose } from './art';
import {
  act, actor, afterFight, canEat, canFlee, critChance, damageRange, drain, eat, hitChance, isGentle, moveTargets, newTrip, ranksIn, skillsOf, startFight, stat, targetsOf, unitOf, whyNot,
  type Battle, type BattleEvent, type Pick, type Snap, type Trip, type Unit,
} from './engine';
import { placeOf, type Course } from './monsters';
import type { Skill } from './roster';
import { mountSetup } from './setup';
import { playSfx, unlockSfx } from '../ui/sfx';
import { castSound, hitSound, swingSound, voiceOf, wakesArm } from './sound';
import { T, buffSign, dots, fallenWord, skillText } from './words';

const wait = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });
const el = (cls: string, html = '', tag = 'div') => {
  const e = document.createElement(tag);
  e.className = cls;
  e.innerHTML = html;
  return e;
};
type Choice = { kind: 'skill'; s: Skill } | { kind: 'move' } | { kind: 'talk' };
/** 마을에서 넘어온 싸움 한 판. 편성과 이어지는 싸움 없이 이 판만 치른다 (combat/rowDuel.ts) */
export interface WorldFight { battle: Battle; onDone: (b: Battle) => void; /** 대본 싸움의 끝 카드. 없으면 보통 끝 카드 */ ending?: (b: Battle) => { title: string; note: string } | null }

export function mountBattle(root: HTMLElement, opts: { seed?: number; backdrop: string | null; world?: WorldFight }): { destroy: () => void } {
  const stage = el('dd-stage');
  stage.innerHTML = `<div class="dd-scene"><div class="dd-bg"></div><div class="dd-shade"></div><div class="dd-field"></div></div>
    <div class="dd-top"><span class="dd-round"></span><span class="dd-light"></span><span class="dd-order"></span></div><div class="dd-banner"></div>
    <div class="dd-panel"><div class="dd-me"></div><div class="dd-acts"><div class="dd-skills"></div><div class="dd-desc"></div></div><div class="dd-it"></div></div>`;
  root.replaceChildren(stage);
  const $ = (s: string) => stage.querySelector<HTMLElement>(s)!;
  const [field, banner, skills, desc] = [$('.dd-field'), $('.dd-banner'), $('.dd-skills'), $('.dd-desc')];
  const paint = (name: string) => { const bg = backdropUrl(name); if (bg) $('.dd-bg').style.backgroundImage = `url("${bg}")`; };
  paint(opts.backdrop ?? 'forest');

  let b: Battle;
  let trip: Trip | null = null;
  let closed = false;
  let figs = new Map<string, HTMLElement>();
  let busy = true;
  let choice: Choice | null = null;
  let looked: string | null = null;
  /** 사람마다 마지막에 고른 기술 */
  let lastSkill: Record<string, string> = {};

  // ── 인물 ──
  function figure(u: Unit): HTMLElement {
    const f = el(`dd-fig ${u.hero ? 'hero' : 'foe'}${facesLeft(u.profile) ? ' left' : ''}${isBeast(u.profile) ? ' beast' : ''}${u.profile.size > 1 ? ` big size${u.profile.size}` : ''}`);
    f.dataset.id = u.id;
    f.dataset.look = u.profile.key;
    f.style.setProperty('--tint', `${tintOf(u.profile)}deg`);
    f.innerHTML = `<div class="dd-body"><img class="idle" src="${idleUrl(u.profile, u.awake)}" alt=""><img class="attack" src="${attackUrl(u.profile)}" alt="">${hitUrl(u.profile) ? `<img class="hit" src="${hitUrl(u.profile)}" alt="">` : ''}</div>
      <div class="dd-corpse"></div><div class="dd-odds"></div>
      <div class="dd-plate"><div class="dd-hp"><i></i><b></b></div><div class="dd-stress"></div><div class="dd-tags"></div></div><div class="dd-floats"></div>`;
    // 기술 그림을 미리 읽어 둔다. 처음 쓸 때 비지 않게
    for (const url of [...Object.values(skillUrls(u.profile)), idleUrl(u.profile, true)]) new Image().src = url;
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
    const seen = new Set<string>();
    for (const side of ['heroes', 'foes'] as const) s[side].forEach((u, i) => {
      seen.add(u.id);
      let f = figs.get(u.id);
      // 다른 적으로 바뀌었으면 그림도 새로 세운다
      if (f && f.dataset.look !== u.profile.key) { f.remove(); f = undefined; }
      if (!f) { f = figure(u); figs.set(u.id, f); }
      const at = ranksIn(s[side], u).reduce((n, r) => n + r, 0) / u.profile.size - 1;
      const x = side === 'heroes' ? 42.5 - at * 11 : 57.5 + at * 11;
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
      f.querySelector('.dd-stress')!.innerHTML = !u.hero ? ''
        : Array.from({ length: 10 }, (_, n) => `<i class="${u.stress >= 110 + n * 10 ? 'over' : u.stress >= 10 + n * 10 ? 'on' : ''}"></i>`).join('');
      f.querySelector('.dd-tags')!.innerHTML = tags(u).map(([c, t]) => `<span class="${c}">${t}</span>`).join('');
    });
    for (const [id, f] of figs) if (!seen.has(id)) { f.classList.add('gone'); figs.delete(id); setTimeout(() => f.remove(), 700); }
    $('.dd-round').textContent = `${trip ? `싸움 ${trip.at + 1}/${trip.fights.length} · ` : ''}${s.round}라운드`;
    const all = [...s.heroes, ...s.foes];
    $('.dd-light').textContent = `불빛 ${s.light}`;
    $('.dd-order').innerHTML = [s.turn, ...s.order].map((id) => all.find((u) => u.id === id)).filter((u) => !!u)
      .map((u) => `<i class="${u.side}${u.id === s.turn ? ' now' : ''}">${T(u.profile.name)}</i>`).join('');
  }
  function tags(u: Unit): [string, string][] {
    if (u.corpse) return [['dim', fallenWord(b)]];
    const sum = (k: string) => u.dots.filter((d) => d.kind === k).reduce((n, d) => n + d.n, 0);
    const list: [string, string][] = [];
    if (u.held) list.push(['bad', `${T(u.held.profile.name)} ${u.held.hp}/${u.held.max}`]);
    if (u.stuck) list.push(['bad', '붙들림']);
    if (u.charm) list.push(['bad', '홀림']);
    if (u.mind) list.push([u.mind.good ? 'good' : 'bad', T(u.mind.name)]);
    if (u.awake) list.push(['bad', '깨어난 팔']);
    if (u.door) list.push(['bad', '문턱']);
    if (u.stunned) list.push(['stun', '기절']);
    if (sum('bleed')) list.push(['bleed', `출혈 ${sum('bleed')}`]);
    if (sum('blight')) list.push(['blight', `중독 ${sum('blight')}`]);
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
    setTimeout(() => n.remove(), 1500);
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
        float(e.id, `${e.kind === 'bleed' ? '출혈' : '중독'} ${e.dmg}`, e.kind);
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
      case 'endure': float(e.id, '버틴다!', 'good'); playSfx('dread'); draw(e.snap); return wait(800);
      case 'death': playSfx('death'); if (e.id.startsWith('hero')) shout(b.script ? '쓰러졌다' : '숨이 끊어졌다', 'bad big'); draw(e.snap); return wait(e.id.startsWith('hero') ? 1500 : 500);
      case 'change': draw(e.snap); shout(e.snap.foes.find((u) => u.id === e.id)?.profile.name ?? '', 'bad'); playSfx('bad'); return wait(900);
      case 'ask': draw(e.snap); shout(e.name, 'bad big'); playSfx('dread'); return wait(1300);
      case 'leave': draw(e.snap); shout(e.end === 'calm' ? '싸움을 거둔다' : '사로잡았다', 'good'); playSfx('good'); return wait(1100);
      case 'end': draw(e.snap); return wait(600);
    }
  }
  async function strike(e: Extract<BattleEvent, { t: 'strike' }>) {
    const me = figs.get(e.actor);
    const hit = e.hits.map((h) => figs.get(h.id)).filter((f) => !!f);
    // 공격 그림이 보이기 전에 이번 기술 그림으로 갈아 둔다
    const actor = [...e.snap.heroes, ...e.snap.foes].find((u) => u.id === e.actor);
    const pose = me?.querySelector<HTMLImageElement>('.attack');
    if (actor && pose) pose.src = skillUrls(actor.profile)[e.skill ?? ''] ?? attackUrl(actor.profile);
    shout(e.name);
    await wait(260);
    stage.classList.add('cine', e.hostile ? 'fight' : 'care');
    me?.classList.add('acting');
    const roar = wakesArm(e.skill);
    const voice = roar ? 'arm_roar' : actor && e.actor.startsWith('foe') ? voiceOf(actor.profile) : null;
    if (voice) playSfx(voice);
    const skill = actor?.skills.find((s) => s.id === e.skill);
    // 노려보기·호통처럼 때리지 않는 기술은 휘두르는 소리가 없다
    const cast = castSound(e.name, actor?.profile, e.hostile);
    if (cast) playSfx(cast);
    else if (e.hostile && e.hits.some((h) => h.dmg || h.miss)) playSfx(swingSound(e.name, skill?.ranged, actor?.profile));
    // 치는 기술만이 아니라 돕는 기술도 전투 그림으로 쓴다
    if (actor && usesPose(actor.profile, e.skill)) me?.classList.add('pose');
    hit.forEach((f) => f.classList.add('target'));
    // 치는 쪽과 맞는 쪽이 가운데로 모인다. 연출 뒤의 draw가 제 칸으로 돌려놓는다
    const left = e.actor.startsWith('hero') && !me?.classList.contains('charmed');
    if (me) me.style.left = left ? '39%' : '61%';
    hit.filter((f) => f !== me).forEach((f, i) => {
      const away = e.hostile ? 1 : -1;
      f.style.left = e.hostile ? `${50 + (left ? away : -away) * (11 + i * 11)}%` : `${54 + i * 11}%`;
    });
    await wait(260);
    if (me && actor && stand(me, actor)) stage.classList.add('quake');
    const crit = e.hits.some((h) => h.crit);
    for (const h of e.hits) {
      if (h.miss) float(h.id, '회피', 'miss');
      else if (h.heal !== undefined) float(h.id, `+${h.heal}`, `heal${h.crit ? ' crit' : ''}`);
      else if (h.dmg) { float(h.id, String(h.dmg), `dmg${h.crit ? ' crit' : ''}`); figs.get(h.id)?.classList.add('hurt'); }
      h.notes.forEach((n, i) => setTimeout(() => float(h.id, n, 'note'), 220 + i * 200));
    }
    const struck = e.hits.find((h) => h.dmg);
    const target = struck && [...e.snap.heroes, ...e.snap.foes].find((u) => u.id === struck.id);
    if (roar) { /* 포효가 이어지는 동안 회복 소리를 겹치지 않는다 */ }
    else if (!e.hostile) playSfx(e.hits.some((h) => h.heal !== undefined) ? 'heal' : 'good');
    else if (struck) playSfx(hitSound(e.name, actor?.profile, target?.profile));
    else playSfx(e.hits.some((h) => h.miss) ? 'miss' : 'bad');
    if (e.hostile && crit) { playSfx('hit_heavy'); shout('치명타!', 'crit'); stage.classList.add('quake'); }
    await wait(crit ? 950 : 700);
    stage.classList.remove('cine', 'fight', 'care', 'quake');
    me?.classList.remove('acting', 'pose');
    hit.forEach((f) => f.classList.remove('target', 'hurt'));
    draw(e.snap);
    await wait(280);
  }

  // ── 고르기 ──
  function validTargets(): Unit[] {
    if (b.ask) return b.heroes;
    const u = actor(b);
    if (!u || !choice) return [];
    if (choice.kind === 'talk') return b.foes.filter((x) => !x.corpse);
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
      f.querySelector('.dd-odds')!.textContent = t && u && choice?.kind === 'skill' && choice.s.side === 'enemy' ? `${Math.round(hitChance(u, t, choice.s))}%` : '';
    }
    if (!u) { skills.innerHTML = ''; desc.textContent = ask ? '한 사람을 내놓아야 한다. 누구를 내줄지 누른다' : ''; return; }
    $('.dd-me').innerHTML = info(u);
    if (choice?.kind === 'talk') { talkMenu(u, valid); return; }
    skills.innerHTML = skillsOf(u).map((s, i) => {
      const no = whyNot(b, u, s);
      const on = choice?.kind === 'skill' && choice.s === s;
      return `<button data-skill="${s.id}" class="${on ? 'on' : ''}" ${no ? 'disabled' : ''}><small>${i + 1}</small><b>${T(s.name)}</b>${dots(s)}</button>`;
    }).join('') + `<div class="dd-side"><button data-do="move" class="${choice?.kind === 'move' ? 'on' : ''}">옮기기</button>${b.talk?.who === u.id ? '<button data-do="talk">말 걸기</button>' : ''}<button data-do="pass">넘기기</button><button data-do="retreat" ${canFlee(b) ? '' : 'disabled'}>후퇴</button></div>`;
    desc.innerHTML = choice?.kind === 'move' ? '바꿀 자리의 동료를 누른다' : choice ? describe(u, choice.s, valid) : '쓸 기술이 없다. 자리를 옮기거나 차례를 넘긴다';
    const it = looked ? unitOf(b, looked) : undefined;
    $('.dd-it').innerHTML = it ? info(it) : '';
  }
  /** 말 걸기: 고른 적에게 할 수 있는 일을 기술 자리에 늘어놓는다. 못 하는 까닭도 단추에 적는다 */
  function talkMenu(u: Unit, valid: Unit[]) {
    const t = valid.find((x) => x.id === looked) ?? valid[0];
    if (!t) return;
    looked = t.id;
    const list = b.talk!.offers(b, t);
    skills.innerHTML = list.map((o) => `<button data-offer="${o.id}" ${o.why ? 'disabled' : ''}><b>${T(o.name)}</b><span class="dd-note">${T(o.why ?? [`${Math.round(o.chance * 100)}%`, o.note].filter(Boolean).join(' · '))}</span></button>`).join('')
      + `<button data-do="gentle" class="${isGentle(u) ? 'on' : ''}"><b>힘 조절</b><span class="dd-note">${isGentle(u) ? '켜짐' : '꺼짐'} · 피해 -30%, 죽이지 않고 사로잡는다</span></button><div class="dd-side"><button data-do="back">돌아가기</button></div>`;
    desc.textContent = `${T(t.profile.name)}에게 ${list.length ? '무엇을 할지 누른다. 다른 적을 누르면 상대가 바뀐다' : '말이 통하지 않는다. 다른 적을 누르거나 돌아간다'}`;
    $('.dd-it').innerHTML = info(t);
  }
  function describe(u: Unit, s: Skill, valid: Unit[]): string {
    const out: string[] = [];
    if (s.side === 'enemy') {
      const t = valid.find((x) => x.id === looked) ?? valid.find((x) => !x.corpse) ?? valid[0];
      if (t) {
        const [lo, hi] = damageRange(u, t, s);
        out.push(`${T(t.profile.name)}: 명중 ${Math.round(hitChance(u, t, s))}%`, hi ? `피해 ${lo}~${hi}` : '피해 없음');
        if (critChance(u, t, s)) out.push(`치명 ${critChance(u, t, s)}%`);
      }
    }
    return [...out, ...skillText(s)].join(' · ');
  }
  function info(u: Unit): string {
    const lo = Math.round(u.profile.dmg[0] * (1 + stat(u, 'dmg') / 100));
    const hi = Math.round(u.profile.dmg[1] * (1 + stat(u, 'dmg') / 100));
    return `<h3>${T(u.profile.name)}${u.corpse ? ` (${fallenWord(b)})` : ''}${u.mind ? ` <em class="${u.mind.good ? 'good' : 'bad'}">${T(u.mind.name)}</em>` : ''}</h3>
      <p>체력 <b>${u.hp}/${u.max}</b>${u.side === 'hero' ? ` · 긴장 <b>${u.stress}</b>` : ''}</p>
      <p>${u.side === 'hero' ? `피해 ${lo}~${hi} · ` : ''}회피 ${stat(u, 'dodge')} · 방어 ${stat(u, 'prot')}% · 속도 ${stat(u, 'spd')}</p>
      <p class="res">저항: 기절 ${stat(u, 'stunRes')} · 출혈 ${stat(u, 'bleedRes')} · 중독 ${stat(u, 'blightRes')} · 이동 ${stat(u, 'moveRes')} · 약화 ${stat(u, 'debuffRes')}</p>${u.gear.length ? `<p class="res">${u.gear.map((t) => T(t.name)).join(' · ')}</p>` : ''}${u.hero || u.corpse ? '' : `<p class="res">${u.skills.map((s) => T(s.name)).join(' · ')}</p>`}`;
  }
  function autoChoose() {
    const u = actor(b);
    choice = null;
    if (!u) return;
    const ready = skillsOf(u).filter((s) => !s.free && !whyNot(b, u, s));
    const s = ready.find((x) => x.id === lastSkill[u.id]) ?? ready[0];
    if (s) choice = { kind: 'skill', s };
  }
  function tapUnit(id: string) {
    if (busy) return;
    looked = id;
    if (b.ask) { void go({ kind: 'offer', target: id }); return; }
    if (!choice || choice.kind === 'talk' || !validTargets().some((x) => x.id === id)) { panel(); return; }
    if (choice.kind === 'move') void go({ kind: 'move', target: id });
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
      const up = b.heroes.some((u) => u.id === 'hero0');
      const calm = won && !Object.keys(b.slain).length;
      const text = !up ? (won ? '동료들이 이겼다' : '쓰러졌다') : calm ? '싸움이 그쳤다' : won ? '이겼다' : '빠져나왔다';
      const own = opts.world.ending?.(b);
      const card = el('dd-end', `<div><h2>${T(own?.title ?? text)}</h2>${own ? `<p>${T(own.note)}</p>` : ''}<button>돌아가기</button></div>`);
      card.querySelector('button')!.addEventListener('click', () => { if (!closed) opts.world!.onDone(b); });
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
    choice = null;
    busy = true;
  }
  function fight(next?: Battle) {
    clear();
    b = next ?? startFight(trip!);
    panel();
    void run();
  }

  function pressSkill(i: number) {
    const u = busy ? null : actor(b);
    const s = u ? skillsOf(u)[i] : undefined;
    if (!u || !s || whyNot(b, u, s)) return;
    unlockSfx();
    // 스스로에게 쓰는 기술은 한 번 더 누르면 쓴다
    if (s.side === 'self' && choice?.kind === 'skill' && choice.s === s) { tapUnit(u.id); return; }
    choice = { kind: 'skill', s };
    panel();
  }
  skills.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest('button');
    const u = busy ? null : actor(b);
    if (!btn || !u) return;
    if (btn.dataset.offer) void go({ kind: 'talk', offer: btn.dataset.offer, target: looked ?? '' });
    else if (btn.dataset.do === 'talk') { choice = { kind: 'talk' }; panel(); }
    else if (btn.dataset.do === 'back') { autoChoose(); panel(); }
    else if (btn.dataset.do === 'gentle') { act(b, { kind: 'gentle' }); panel(); }
    else if (btn.dataset.skill) pressSkill(skillsOf(u).findIndex((s) => s.id === btn.dataset.skill));
    else if (btn.dataset.do === 'move') { choice = { kind: 'move' }; panel(); }
    else if (btn.dataset.do === 'pass') void go({ kind: 'pass' });
    else if (btn.dataset.do === 'retreat') void go({ kind: 'retreat' });
  });
  const onKey = (ev: KeyboardEvent) => { if (/^[1-4]$/.test(ev.key)) pressSkill(Number(ev.key) - 1); };
  window.addEventListener('keydown', onKey);
  if (opts.world) fight(opts.world.battle);
  else setup();
  return { destroy() { closed = true; window.removeEventListener('keydown', onKey); stage.remove(); } };
}
