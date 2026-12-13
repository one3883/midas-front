// 대치 전투 화면 (DOM). 규칙은 engine.ts가 정하고, 여기서는 보여 주고 누른 것을 넘길 뿐이다.
//
// 다키스트 던전식 연출 (장르 방식만 따르고 그림·이름은 우리 것):
// - 인물은 가만히 서 있는 동안 숨을 쉰다: 발을 붙인 채 몸이 천천히 부풀었다 가라앉는다(.bt-body, CSS).
// - 발밑에 체력 줄·긴장 마름모·상태 표시가 붙고, 지금 차례인 쪽 발밑이 밝아진다. 노릴 수 있으면 적 발밑에 붉은 표적.
// - 행동하면 위에 기술 이름 띠가 뜨고, 치는 순간 화면이 당겨지며(배경 어둡게·흐리게) 두 인물이 가운데로 모인다.
// - 고르는 동안 시간은 멈춘다. 행동을 고르면 engine이 다음 내 차례까지 한꺼번에 진행하고,
//   쌓인 사건(BattleEvent)을 여기서 차례로 연출한다: 기술 이름 → 돌진 → 멈칫 → 흔들림 → 피해 숫자 → 큰 알림.
// - 연출 중의 체력·긴장은 사건에 실린 값으로 한 칸씩 바꿔 보여 주고, 연출이 끝나면 실제 상태로 다시 그린다.
// - 기술은 한 번 눌러 고르고, 다시 누르거나 "실행"을 눌러 쓴다. 노리는 부위는 오른쪽 부위 단추로 고른다
//   (고른 기술이 부위를 노리는 공격이면 부위를 누르는 순간 바로 쓴다). 마우스 올리기 정보창은 쓰지 않는다.
import heroIdle from '../../../art/combat/heroine-idle.png';
import heroAttack from '../../../art/combat/heroine-attack.png';
import kingIdle from '../../../art/combat/forest-king-idle.png';
import kingAttack from '../../../art/combat/forest-king-attack.png';
import musicUrl from '../../../art/audio/sunlit-town-square.mp3';
import {
  DIST_NAME,
  HERO_SKILLS,
  KING,
  MENU_GROUPS,
  PART_KEYS,
  TIERS,
  act,
  clockText,
  drainEvents,
  heroActions,
  hitChance,
  isHeroTurn,
  kingTell,
  newBattle,
  skyOf,
  type Battle,
  type BattleEvent,
  type HeroActId,
  type MenuGroup,
  type Outcome,
  type Part,
  type PartKey,
  type Side,
  type Tier,
} from './engine';
import { castById } from './cast';
import { castUrl } from './castArt';
import { FIGHTER_PROFILES } from './fighters';
import { skillIcon } from './icons';

export interface ViewOptions {
  seed: number;
  stamina: number;
  clock: number;
  weather: 'clear' | 'rain' | 'snow';
  /** 주인공 자리에 세울 출연진 id (cast.json). 없으면 주인공 그림. 공격 그림이 없어 대기 그림으로 돌진한다 */
  heroCast?: string;
}

/** 기술 성격 한 글자 (칸 모서리·예고판) */
const TIER_SHORT: Record<Tier, string> = { basic: '기본', status: '상태', heavy: '강타', support: '지원' };

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const FIG = (cls: string, alt: string) => `
      <div class="bt-fig ${cls}">
        <div class="bt-ground"></div>
        <div class="bt-body"><img alt="${alt}" draggable="false"></div>
        <div class="bt-plate"></div>
        <div class="bt-floats"></div>
      </div>`;

/** 칸 가운데 위치 (화면 너비 %). 주인공 쪽은 가운데에서 왼쪽으로, 적 쪽은 오른쪽으로 1~4번 */
const SLOT_X = { hero: [41, 31, 21, 11], foe: [59, 69, 79, 89] };
const SLOTS = (['hero', 'foe'] as const)
  .flatMap((side) =>
    SLOT_X[side].map((x, i) => `<div class="bt-slot ${side}" data-side="${side}" data-n="${i + 1}" style="left:${x}cqw"><b>${i + 1}번</b></div>`),
  )
  .join('');
/** 주인공이 서는 칸: 붙음 1번, 한 걸음 2번, 멀리 3번 (4번은 나중에 동료 자리). 숲의 왕은 덩치가 커서 늘 1·2번 */
const heroSlot = (dist: number) => dist + 1;

const TEMPLATE = `
<div class="bt-stage" data-sky="dusk" data-weather="clear">
  <div class="bt-scene">
    <div class="bt-world">
      <div class="bt-sky"></div><div class="bt-ridge"></div><div class="bt-rock"></div>
      <div class="bt-slots">${SLOTS}</div>
      ${FIG('bt-hero', '주인공')}
      ${FIG('bt-king', '숲의 왕')}
    </div>
    <div class="bt-weather"></div><div class="bt-vignette"></div><div class="bt-door"></div>
    <div class="bt-top">
      <div class="bt-turns"><span class="bt-round"></span><span class="bt-order"></span></div>
      <div class="bt-light"><i></i><span></span></div>
      <div class="bt-intent"></div>
    </div>
    <div class="bt-banner"></div>
    <div class="bt-dist"></div>
    <div class="bt-calls"></div>
    <div class="bt-line"></div>
  </div>
  <div class="bt-hud">
    <section class="bt-me"></section>
    <section class="bt-menu"><div class="bt-skills"></div><div class="bt-desc"></div></section>
    <section class="bt-foe"></section>
  </div>
  <div class="bt-end" hidden></div>
</div>`;

const OUTCOME_TITLE: Record<Outcome, string> = {
  win: '숲의 왕을 쓰러뜨렸다',
  subdued: '숲의 왕을 쓰러뜨렸다 — 숨은 붙어 있다',
  calm: '숲의 왕이 물러났다',
  fled: '바위산에서 도망쳤다',
  lose: '쓰러졌다',
};
const OUTCOME_NOTE: Record<Outcome, string> = {
  win: '숲의 왕의 핵을 얻는다.',
  subdued: '핵은 몸속에 그대로 있다. 묶어 둘지, 끝낼지는 다음 이야기다.',
  calm: '핵은 얻지 못한다. 대신 아무도 죽지 않았다.',
  fled: '핵은 얻지 못한다. 숲의 왕은 바위산 꼭대기에 그대로 있다.',
  lose: '세계에서는 여기서 쓰러진 몸이 업혀 내려간다. 잃은 부위는 그대로 남는다.',
};

/** 해가 남은 정도 (다키스트 던전의 횃불 자리): 17:00이면 가득, 18:40이면 다 졌다 */
const daylight = (clock: number) => Math.max(0, Math.min(1, (18 * 60 + 40 - clock) / 100));

const sumHp = (parts: Record<PartKey, Part>) => {
  let hp = 0;
  let max = 0;
  for (const k of PART_KEYS) {
    hp += Math.max(0, parts[k].hp);
    max += parts[k].max;
  }
  return { hp, max };
};

export function mountBattle(root: HTMLElement, opts: ViewOptions) {
  root.innerHTML = TEMPLATE;
  const q = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector(s) as T;
  const stage = q('.bt-stage');
  const heroFig = q('.bt-hero');
  const kingFig = q('.bt-king');
  const heroImg = heroFig.querySelector('img')!;
  const kingImg = kingFig.querySelector('img')!;
  stage.dataset.weather = opts.weather;
  const cast = opts.heroCast ? castById(opts.heroCast) : null;
  const castSrc = cast ? castUrl(cast.id) : null;
  const heroIdleSrc = castSrc ?? heroIdle;
  const heroAttackSrc = castSrc ?? heroAttack;
  const portrait = castSrc
    ? `<div class="bt-portrait hero cast" style="--bt-cast-image:url('${esc(castSrc)}')"></div>`
    : '<div class="bt-portrait hero"></div>';
  // 출연진 그림은 둘레를 잘라 발끝까지 꽉 차므로, 주인공 그림(위아래 여백 4%)과 키를 맞추고 사람마다 키 비율을 곱한다
  if (cast && castSrc) heroFig.style.height = `${73 * (cast.scale ?? 1)}%`;
  for (const src of [heroAttackSrc, kingAttack]) new Image().src = src; // 공격 그림을 미리 받아 둔다

  let seed = opts.seed;
  let stamina = opts.stamina;
  let b: Battle;
  let busy = false;
  let sel: HeroActId | null = 'slash';
  let aim: PartKey = 'torso';
  /** 연출 중 지금 움직이는 쪽 (발밑 밝히기) */
  let acting: Side | null = null;
  let frostCharging = false;
  let shownNails = 0;
  /** 연출 중에 보여 줄 체력·긴장 (사건 값으로 한 칸씩 바꾼다). null이면 실제 상태 */
  let disp: { hero: Record<PartKey, Part>; king: Record<PartKey, Part>; stress: number } | null = null;

  function start(newSeed: number) {
    seed = newSeed;
    b = newBattle({ seed, stamina, clock: opts.clock, fighter: cast?.job });
    sel = 'slash';
    if (b.fighter !== FIGHTER_PROFILES.hero) pickDefault();
    aim = 'torso';
    acting = null;
    frostCharging = false;
    shownNails = b.hero.nails;
    heroImg.alt = b.hero.name;
    heroFig.classList.remove('frost-charging');
    if (cast?.job === 'frostMage') heroFig.dataset.frostCast = cast.gender;
    q('.bt-end').hidden = true;
    heroImg.src = heroIdleSrc;
    kingImg.src = kingIdle;
    renderAll();
    void play(drainEvents(b));
  }

  // ───────── 그리기 ─────────

  const heroParts = () => disp?.hero ?? b.hero.parts;
  const kingParts = () => disp?.king ?? b.king.parts;
  const stress = () => disp?.stress ?? b.hero.stress;
  const selInfo = () => (sel ? heroActions(b).find((a) => a.id === sel) ?? null : null);
  const mine = () => isHeroTurn(b) && !busy;

  function bar(p: { hp: number; max: number }, cls = '') {
    const r = Math.max(0, p.hp / p.max);
    const tone = p.hp <= 0 ? 'dead' : r <= 0.5 ? 'low' : '';
    return `<span class="bt-bar ${tone} ${cls}"><i style="width:${(r * 100).toFixed(1)}%"></i></span>`;
  }

  /** 긴장 마름모 10개 (10마다 하나), 100을 넘기면 붉게 */
  const pips = (st: number) =>
    `<span class="bt-pips ${st >= 100 ? 'full' : ''}">${Array.from({ length: 10 }, (_, i) => `<i class="${st >= (i + 1) * 10 ? 'on' : st > i * 10 ? 'half' : ''}"></i>`).join('')}</span>`;

  function heroStatus(): [string, string, string][] {
    const h = b.hero;
    const s: [string, string, string][] = [];
    if (h.atDoor) s.push(['문', 'bad', '죽음의 문턱']);
    if (h.resolve === 'steeled') s.push(['악', 'good', '이를 악묾']);
    if (h.resolve === 'shaken') s.push(['흔', 'bad', '무너짐']);
    if (h.guard) s.push(['막', 'info', b.fighter.labels?.guard?.name ?? '칼 세움']);
    if (frostCharging) s.push(['빛', 'info', '손끝이 빛난다']);
    if (h.bound > 0) s.push(['묶', 'bad', `묶임 ${h.bound}`]);
    if (h.gentle) s.push(['조', 'calm', '힘 조절']);
    if (h.stamina <= 0) s.push(['탈', 'bad', '기력 바닥']);
    return s;
  }

  function kingStatus(): [string, string, string][] {
    const k = b.king;
    const s: [string, string, string][] = [];
    if (k.tired > 0) s.push(['지', 'calm', '지침 — 먹이 투척 가능']);
    if (k.phase2) s.push(['성', 'bad', '성남 · 두 번 움직임']);
    if (k.enraged > 0) s.push(['날', 'bad', '배가 차 날뜀']);
    if (k.stuck) s.push(['틈', 'good', '주먹이 박힘 — 틈']);
    if (k.soft) s.push(['무', 'good', '갑옷이 무름']);
    if (k.stunned > 0) s.push(['휘', 'good', '휘청임']);
    return s;
  }

  const badges = (list: [string, string, string][]) => list.map(([g, tone]) => `<em class="${tone}">${g}</em>`).join('');
  const chips = (list: [string, string, string][]) => list.map(([, tone, text]) => `<em class="${tone}">${esc(text)}</em>`).join('');

  /** 장면 속 발밑 판: 상태 표시 · 체력 줄 · (주인공) 긴장 마름모 */
  function renderPlates() {
    heroFig.querySelector('.bt-plate')!.innerHTML = `
      <div class="bt-badges">${badges(heroStatus())}</div>${bar(sumHp(heroParts()), 'hp')}${pips(stress())}`;
    kingFig.querySelector('.bt-plate')!.innerHTML = `
      <div class="bt-badges">${badges(kingStatus())}</div>${bar(sumHp(kingParts()), 'hp')}
      <span class="bt-hunger"><i style="width:${Math.min(100, b.king.hunger)}%"></i></span>`;
    const s = selInfo();
    heroFig.classList.toggle('active', acting ? acting === 'hero' : mine());
    kingFig.classList.toggle('active', acting === 'king');
    kingFig.classList.toggle('targeted', mine() && !!s?.aim && s.ok);
    stage.dataset.door = String(b.hero.atDoor);
  }

  function renderTop() {
    q('.bt-round').textContent = `${b.round}라운드`;
    q('.bt-order').innerHTML = b.order
      .map((s, i) => `<b class="${s} ${i === 0 ? 'now' : ''}">${s === 'hero' ? esc(b.hero.name) : '숲의 왕'}</b>`)
      .join('<s>›</s>');
    const sky = skyOf(b.clock);
    stage.dataset.sky = sky;
    const light = daylight(b.clock);
    const lightEl = q('.bt-light');
    lightEl.querySelector('i')!.style.width = `${(light * 100).toFixed(1)}%`;
    lightEl.querySelector('span')!.textContent = `${clockText(b.clock)} · ${sky === 'day' ? '낮' : sky === 'dusk' ? '해 질 녘' : '밤'}`;
    lightEl.classList.toggle('out', light <= 0);
  }

  function renderMe() {
    const h = b.hero;
    const st = stress();
    const all = sumHp(heroParts());
    const items = [
      `먹이 ${h.food}`,
      b.fighter.items.bracelet ? `팔찌 ${h.bracelet}` : '',
      b.fighter.items.wand ? `지팡이 ${h.wand}` : '',
      b.fighter.items.nails ? `손톱 ${shownNails}` : '',
      `천 ${h.bandage}`,
    ].filter(Boolean).join(' · ');
    q('.bt-me').innerHTML = `
      <div class="bt-who">
        ${portrait}
        <div class="bt-id">
          <h3>${esc(h.name)}</h3>
          <small>${items}</small>
          <div class="bt-row"><span>체력</span>${bar(all, 'hp')}<b>${all.hp}/${all.max}</b></div>
          <div class="bt-row"><span>긴장</span>${pips(st)}<b>${st}</b></div>
          <div class="bt-row stamina"><span>기력</span>${bar({ hp: h.stamina, max: h.staminaMax })}<b>${h.stamina}</b></div>
        </div>
      </div>
      <div class="bt-parts">${PART_KEYS.map((k) => {
        const p = heroParts()[k];
        return `<div class="bt-part ${p.hp <= 0 ? 'broken' : ''}"><span>${p.name}</span>${bar(p)}<b>${p.hp}</b></div>`;
      }).join('')}</div>
      <div class="bt-chips">${chips(heroStatus())}</div>`;
  }

  function renderFoe() {
    const k = b.king;
    const s = selInfo();
    const all = sumHp(kingParts());
    q('.bt-foe').innerHTML = `
      <div class="bt-who">
        <div class="bt-portrait king"></div>
        <div class="bt-id">
          <h3>숲의 왕</h3>
          <small>이끼 낀 돌 · 뒤틀린 자 · 속도 ${KING.speed}</small>
          <div class="bt-row"><span>체력</span>${bar(all, 'hp')}<b>${all.hp}/${all.max}</b></div>
          <div class="bt-row hunger"><span>허기</span>${bar({ hp: Math.min(100, k.hunger), max: 100 })}<b>${k.hunger}</b></div>
        </div>
      </div>
      <div class="bt-parts aim">${PART_KEYS.map((key) => {
        const p = kingParts()[key];
        const hit = s?.aim && s.ok ? `<u>${hitChance(b, s.id, key)}%</u>` : '<u></u>';
        return `<button type="button" class="bt-part ${p.hp <= 0 ? 'broken' : ''} ${aim === key ? 'aimed' : ''}" data-part="${key}">
          <span>${p.name}</span>${bar(p)}<b>${p.hp <= 0 ? '부서짐' : `갑옷 ${p.armor}`}</b>${hit}</button>`;
      }).join('')}</div>
      <div class="bt-chips">${chips(kingStatus())}</div>`;
  }

  function renderIntent() {
    const el = q('.bt-intent');
    if (b.over) {
      el.innerHTML = '';
      return;
    }
    const t = kingTell(b);
    el.className = `bt-intent ${t ? '' : 'hidden'}`;
    el.innerHTML = t
      ? `<small>숲의 왕 · 다음</small><b>${esc(t.name)} <i class="bt-tier t-${t.tier}">${TIER_SHORT[t.tier]}</i></b><span>${esc(t.tell)}</span>`
      : '<small>숲의 왕 · 다음</small><b>???</b><span>움직임이 읽히지 않는다</span>';
  }

  function renderDist() {
    const hs = heroSlot(b.dist);
    heroFig.dataset.slot = String(hs);
    kingFig.dataset.heroSlot = String(hs);
    for (const el of root.querySelectorAll<HTMLElement>('.bt-slot')) {
      const n = Number(el.dataset.n);
      el.classList.toggle('on-hero', el.dataset.side === 'hero' && n === hs);
      el.classList.toggle('on-king', el.dataset.side === 'foe' && n <= 2);
    }
    q('.bt-dist').innerHTML = `<span>◀ ${DIST_NAME[b.dist]} ▶</span>`;
  }

  function renderMenu() {
    const acts = heroActions(b);
    const my = mine();
    q('.bt-skills').innerHTML = MENU_GROUPS.map(([g, name], i) => {
      const tiles = acts
        .filter((a) => a.group === g)
        .map(
          (a) => `<button type="button" data-act="${a.id}" class="bt-tile g-${g} ${sel === a.id ? 'sel' : ''} ${a.ok ? '' : 'off'} ${
            a.id === 'gentle' && b.hero.gentle ? 'lit' : ''
          }">${skillIcon(a.id)}<i class="bt-tier t-${a.tier}">${TIER_SHORT[a.tier]}</i><span>${esc(a.name)}</span></button>`,
        )
        .join('');
      if (!tiles) return '';
      return `<div class="bt-grp"><small><kbd>${i + 1}</kbd>${name}</small><div>${tiles}</div></div>`;
    }).join('');

    const s = selInfo();
    const desc = q('.bt-desc');
    if (!s) {
      desc.innerHTML = `<div class="bt-say"><b>기술을 고른다</b></div>${goBtn(false, my ? '고르기' : b.over ? '끝' : '숲의 왕의 차례…')}`;
      return;
    }
    const ranges = HERO_SKILLS[s.id].ranges.map((d) => DIST_NAME[d]).join('·');
    const tier = TIERS[s.tier];
    const power = s.tier === 'support' ? `<i class="bt-tier t-support">${tier.name}</i> 피해 0` : `<i class="bt-tier t-${s.tier}">${tier.name}</i> 피해 ${tier.pct}% (${tier.dmg[0]}~${tier.dmg[1]})`;
    const cost = s.id === 'gentle' ? '차례를 쓰지 않음' : `기력 ${s.stamina} · ${s.mins}분 · ${ranges}`;
    const target = s.aim ? `<em>→ ${b.king.parts[aim].name} · 명중 ${hitChance(b, s.id, aim)}%</em>` : '';
    const why = s.ok ? '' : `<em class="bad">${esc(s.why ?? '')}</em>`;
    desc.innerHTML = `
      <div class="bt-say"><b>${esc(s.name)}</b>${target}${why}<small>${esc(cost)}</small><span class="bt-power">${power}</span><p>${esc(s.desc)}</p>
        <div class="bt-stats"><span>명중 <b>${b.fighter.acc}</b></span><span>치명 <b>${b.fighter.crit}%</b></span><span>회피 <b>${b.fighter.dodge}</b></span><span>속도 <b>${b.fighter.speed}</b></span></div>
      </div>
      ${goBtn(my && s.ok, !my ? (b.over ? '끝' : '숲의 왕의 차례…') : '실행')}`;
  }

  const goBtn = (on: boolean, label: string) => `<button type="button" class="bt-go" ${on ? '' : 'disabled'}>${label}</button>`;

  function renderAll() {
    renderTop();
    renderMe();
    renderFoe();
    renderIntent();
    renderDist();
    renderMenu();
    renderPlates();
    if (!disp) q('.bt-line').textContent = b.log[b.log.length - 1] ?? '';
  }

  // ───────── 연출 ─────────

  const figOf = (who: Side) => (who === 'hero' ? heroFig : kingFig);
  const other = (who: Side): Side => (who === 'hero' ? 'king' : 'hero');

  function float(who: Side, text: string, cls: string) {
    const host = figOf(who).querySelector('.bt-floats')!;
    const el = document.createElement('span');
    el.className = `bt-float ${cls}`;
    el.textContent = text;
    host.appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }

  function callout(text: string, tone: string) {
    if (!text) return;
    const el = document.createElement('div');
    el.className = `bt-call ${tone}`;
    el.textContent = text;
    q('.bt-calls').appendChild(el);
    setTimeout(() => el.remove(), 1700);
  }

  /** 기술 이름 띠 (화면 위 가운데) */
  function banner(who: Side, name: string) {
    const el = q('.bt-banner');
    el.className = `bt-banner ${who}`;
    el.innerHTML = `<span>${esc(name)}</span>`;
    restart(el, 'show');
  }

  function restart(el: HTMLElement, cls: string) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  let striker: Side | null = null;
  async function endStrike() {
    if (!striker) return;
    const who = striker;
    striker = null;
    figOf(who).classList.remove('lunge');
    figOf(other(who)).classList.remove('brace');
    stage.classList.remove('cine');
    await wait(200);
    (who === 'hero' ? heroImg : kingImg).src = who === 'hero' ? heroIdleSrc : kingIdle;
    figOf(who).classList.remove('striking');
  }

  async function playOne(e: BattleEvent) {
    switch (e.t) {
      case 'round':
        await endStrike();
        renderTop();
        callout(`${e.n}라운드`, 'round');
        await wait(250);
        break;
      case 'turn':
        await endStrike();
        acting = e.who;
        renderTop();
        renderIntent();
        renderPlates();
        break;
      case 'act':
        await endStrike();
        q('.bt-line').textContent = e.text;
        banner(e.who, e.name);
        if (e.strike) {
          striker = e.who;
          const fig = figOf(e.who);
          (e.who === 'hero' ? heroImg : kingImg).src = e.who === 'hero' ? heroAttackSrc : kingAttack;
          fig.classList.add('striking', 'lunge');
          figOf(other(e.who)).classList.add('brace');
          stage.classList.add('cine');
          await wait(260);
        } else {
          restart(figOf(e.who), 'nudge');
          await wait(420);
        }
        break;
      case 'hit': {
        if (disp) disp[e.who][e.part].hp = e.hp;
        if (e.dmg < 0) {
          float(e.who, `+${-e.dmg}`, 'heal');
          if (e.who === 'hero') renderMe();
          else renderFoe();
          renderPlates();
          await wait(300);
          break;
        }
        await wait(140); // 멈칫
        restart(stage, e.crit || e.dmg >= 7 ? 'shake-big' : 'shake');
        restart(figOf(e.who), 'hurt');
        const part = (e.who === 'hero' ? heroParts() : kingParts())[e.part].name;
        if (e.crit) float(e.who, '치명타!', 'crit-tag');
        float(e.who, `${part} ${e.dmg}`, e.crit ? 'crit' : 'dmg');
        if (e.who === 'hero') renderMe();
        else renderFoe();
        renderPlates();
        await wait(e.crit ? 480 : 340);
        break;
      }
      case 'miss':
        float(e.who, e.text, 'miss');
        restart(figOf(e.who), 'dodge');
        await wait(300);
        break;
      case 'dist':
        await endStrike();
        renderDist();
        await wait(280);
        break;
      case 'call':
        callout(e.text, e.tone);
        renderFoe();
        renderPlates();
        await wait(e.tone === 'bad' ? 480 : 360);
        break;
      case 'stress':
        if (disp) disp.stress = e.value;
        float('hero', `긴장 ${e.delta > 0 ? '+' : ''}${e.delta}`, e.delta > 0 ? 'stress-up' : 'stress-down');
        renderMe();
        renderPlates();
        await wait(160);
        break;
      case 'frost':
        frostCharging = e.charging;
        shownNails = e.nails;
        heroFig.classList.toggle('frost-charging', frostCharging);
        renderMe();
        renderPlates();
        break;
      case 'log':
        q('.bt-line').textContent = e.text;
        await wait(300);
        break;
      case 'end':
        await endStrike();
        q('.bt-line').textContent = e.text;
        await wait(700);
        showEnd(e.outcome, e.text);
        break;
    }
  }

  async function play(events: BattleEvent[]) {
    busy = true;
    renderMenu();
    renderPlates();
    for (const e of events) await playOne(e);
    await endStrike();
    disp = null;
    acting = null;
    busy = false;
    pickDefault();
    renderAll();
  }

  /** 고른 기술을 지금 거리에서 못 쓰면 쓸 만한 것으로 바꿔 둔다 */
  function pickDefault() {
    const acts = heroActions(b);
    if (sel && acts.find((a) => a.id === sel)?.ok) return;
    const defaults: HeroActId[] = ['slash', 'lunge', 'bow', 'spear', 'stoneArm', 'wand', 'frost', 'advance', 'guard'];
    sel = defaults.find((id) => acts.some((a) => a.id === id && a.ok)) ?? null;
  }

  function snapshot() {
    const copy = (p: Record<PartKey, Part>) =>
      Object.fromEntries(PART_KEYS.map((k) => [k, { ...p[k] }])) as Record<PartKey, Part>;
    disp = { hero: copy(b.hero.parts), king: copy(b.king.parts), stress: b.hero.stress };
  }

  function showEnd(outcome: Outcome, text: string) {
    const el = q('.bt-end');
    const mins = b.clock - opts.clock;
    el.className = `bt-end ${outcome}`;
    el.innerHTML = `
      <div class="bt-end-card">
        <h2>${OUTCOME_TITLE[outcome]}</h2>
        <p>${esc(text)}</p>
        <p class="note">${OUTCOME_NOTE[outcome]}</p>
        <dl><dt>라운드</dt><dd>${b.round}</dd><dt>흐른 시간</dt><dd>${mins}분 (${clockText(opts.clock)} → ${clockText(b.clock)})</dd>
        <dt>남은 기력</dt><dd>${b.hero.stamina}</dd><dt>긴장</dt><dd>${b.hero.stress}</dd></dl>
        <div class="bt-end-btns">
          <button type="button" data-end="same">같은 판 다시</button>
          <button type="button" data-end="new">새 판</button>
          <button type="button" data-end="stamina">${stamina >= 50 ? '지친 몸으로 (기력 25)' : '쉬고 온 몸으로 (기력 70)'}</button>
        </div>
      </div>`;
    el.hidden = false;
  }

  // ───────── 입력 ─────────

  function doAct(id: HeroActId) {
    if (busy || !isHeroTurn(b)) return;
    const info = heroActions(b).find((a) => a.id === id);
    if (!info?.ok) return;
    snapshot();
    act(b, id, aim);
    if (id === 'gentle') {
      disp = null;
      sel = null;
    }
    void play(drainEvents(b));
  }

  function choose(id: HeroActId) {
    sel = id;
    renderMenu();
    renderFoe();
    renderPlates();
  }

  root.addEventListener('click', (ev) => {
    const t = (ev.target as HTMLElement).closest('button');
    if (!t) return;
    if (t.dataset.act) {
      const id = t.dataset.act as HeroActId;
      if (sel === id) doAct(id);
      else choose(id);
      return;
    }
    if (t.dataset.part) {
      aim = t.dataset.part as PartKey;
      const s = selInfo();
      if (s?.aim && s.ok && mine()) doAct(s.id);
      else {
        renderFoe();
        renderMenu();
      }
      return;
    }
    if (t.classList.contains('bt-go') && sel) {
      doAct(sel);
      return;
    }
    if (t.dataset.end === 'same') start(seed);
    else if (t.dataset.end === 'new') start((seed * 31 + 7) % 100000);
    else if (t.dataset.end === 'stamina') {
      stamina = stamina >= 50 ? 25 : 70;
      start(seed);
    }
  });

  // 숫자 1~5: 그 묶음에서 지금 쓸 수 있는 첫 기술을 고른다. Enter: 실행
  window.addEventListener('keydown', (ev) => {
    const n = Number(ev.key);
    if (n >= 1 && n <= MENU_GROUPS.length) {
      const g: MenuGroup = MENU_GROUPS[n - 1][0];
      const acts = heroActions(b).filter((a) => a.group === g);
      const pick = acts.find((a) => a.ok) ?? acts[0];
      if (pick) choose(pick.id);
    } else if (ev.key === 'Enter' && sel) doAct(sel);
  });

  // 배경 음악: 전투 곡을 받기 전까지 마을 곡을 낮게 깐다 (첫 입력에서 시작)
  const music = new Audio(musicUrl);
  music.loop = true;
  music.volume = 0.22;
  const startMusic = () => {
    void music.play().then(() => window.removeEventListener('pointerdown', startMusic, true), () => {});
  };
  window.addEventListener('pointerdown', startMusic, true);

  start(seed);
}
