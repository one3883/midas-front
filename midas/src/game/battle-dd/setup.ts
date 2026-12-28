// 네 사람과 기술·장신구·단계와 강화, 불빛, 갈 곳을 고르는 화면. 고른 것은 다시 할 때까지 이 페이지 안에만 남는다.
import { idleUrl, tintOf } from './art';
import { defaultSkills, type Pick } from './engine';
import { LIGHT_PICKS, RANKS, SLOTS, TRINKETS, gearBlock, trinketOf, type Trinket } from './gear';
import { TOP_LEVEL, capOf, fullTier, grown, levelFor, type Forge, type Tier } from './growth';
import { FOES, HOME, PLACES, leaderOf, mashesOf, placeOf, planOf, soloable, type Course } from './monsters';
import { HEROES, type Profile } from './roster';
import { trialOf } from './elements';
import { T, dots, gearText, lightText, skillText } from './words';

const FIRST = ['knight', 'scout', 'herbalist', 'physician'];
/** 칸 순서(1번이 맨 앞)대로. 빈칸은 null */
const party: (string | null)[] = [...FIRST];
let shown = FIRST[0];
const picked: Record<string, string[]> = Object.fromEntries(HEROES.map((h) => [h.key, defaultSkills(h)]));
const MAX = 4;
/** 사람마다 끼운 장신구 */
const worn: Record<string, string[]> = Object.fromEntries(HEROES.map((h) => [h.key, []]));
/** 사람마다 의지 단계와 강화. 갈 곳의 단계를 바꾸면 모두 거기에 맞춘다 */
const tiers: Record<string, Tier> = Object.fromEntries(HEROES.map((h) => [h.key, fullTier(0)]));
const raiseAll = (level: number) => { for (const h of HEROES) tiers[h.key] = fullTier(level); };
const FORGES: [Forge, string][] = [['weapon', '무기'], ['armor', '갑옷'], ['skill', '기술']];
let light = 100;
/** 속성 시험: 의원은 물, 약초 의원은 불, 길잡이는 번개를 쓴다 (elements.ts) */
let trial = false;
let course: Course = { ...HOME };
/** 갈 곳 목록에서 두목 대신 적을 하나씩 보인다 */
let solo = false;
const STAGE_KEY: Record<number, string> = { 1: '_A', 3: '_B', 5: '_C', 6: '_D' };
/** 위에 펼친 목록 */
let open: 'gear' | 'light' | 'place' | null = null;
let tab = 'mine';

const fxLine = (t: Trinket) => t.fx.map((f) => { const g = gearText(f); return `<i class="${g.tone}">${g.text}</i>`; }).join('');

export function mountSetup(stage: HTMLElement, go: (picks: Pick[], light: number, course: Course) => void) {
  const box = document.createElement('div');
  box.className = 'dd-setup';
  stage.append(box);
  const of = (key: string) => HEROES.find((h) => h.key === key)!;
  /** 장신구 수는 나서는 네 사람끼리만 나눈다. 빠진 사람이 끼고 있던 것은 세지 않는다 */
  const inUse = () => party.filter((k) => k !== null).filter((k) => k !== shown).map((k) => worn[k]);
  /** 두 칸이 다 찼으면 둘째 것과 바꿔 끼우므로, 첫째 것만 놓고 따진다 */
  const blocked = (t: Trinket) => { const keep = worn[shown].slice(0, SLOTS - 1); return gearBlock([...inUse(), keep], keep, shown, t); };
  function gearSheet(): string {
    const mine = worn[shown];
    const list = TRINKETS.filter((t) => (tab === 'mine' ? t.who === shown : !t.who && t.rank === tab));
    return `<div class="su-sheet"><header><h3>${T(of(shown).name)}의 장신구 ${mine.length}/${SLOTS}</h3>${mine.map((id) => `<button data-gear="${id}" class="on">${T(trinketOf(id)!.name)} ✕</button>`).join('')}<small>${mine.length === SLOTS ? '다른 것을 누르면 둘째 것과 바꾼다' : ''}</small><button data-do="close" class="go">닫기</button></header>
      <nav>${[['mine', '이 사람 것'], ...RANKS].map(([k, n]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${T(n)}</button>`).join('')}</nav>
      <div class="su-cards">${list.map((t) => { const on = mine.includes(t.id); const no = on ? null : blocked(t); return `<button data-gear="${t.id}" class="${on ? 'on' : ''}" ${no ? 'disabled' : ''}><b>${T(t.name)}</b>${fxLine(t)}${no ? `<small>${T(no)}</small>` : ''}</button>`; }).join('')}</div></div>`;
  }
  const lightSheet = () => `<div class="su-sheet"><header><h3>불빛</h3><button data-do="close" class="go">닫기</button></header>
      <div class="su-cards one">${LIGHT_PICKS.map(([n, name]) => `<button data-light="${n}" class="${n === light ? 'on' : ''}"><b>${T(name)} (${n})</b><i>${lightText(n)}</i></button>`).join('')}</div></div>`;
  /** 갈 곳: 곳과 단계를 고르고, 마지막 싸움에 설 두목을 고르거나 한 가지 적하고만 붙는다 */
  function placeSheet(): string {
    const here = placeOf(course);
    const bosses = mashesOf(course.place, course.level, 'boss');
    const small = mashesOf(course.place, course.level, 'room').length > 0;
    const stage = STAGE_KEY[course.level];
    const card = (attr: string, on: boolean, key: string, name: string, note: string) => `<button ${attr} class="foe${on ? ' on' : ''}">${face(FOES[key])}<b>${name}</b><small>${note}</small></button>`;
    const list = solo
      ? Object.entries(FOES).filter(([k, p]) => k === p.key && k.endsWith(stage) && soloable(p)).map(([k, p]) => card(`data-solo="${k}"`, course.solo === k, k, T(p.name), `체력 ${p.hp} · 회피 ${p.dodge} · 속도 ${p.spd}`)).join('')
      : (small ? `<button data-boss="-1" class="${course.boss === undefined && !course.solo ? 'on' : ''}"><b>두목 없이</b><small>싸움 다섯</small></button>` : '')
        + bosses.map((m, i) => { const p = leaderOf(m.foes); return card(`data-boss="${i}"`, course.boss === i, p.key, T(p.name), `${[...new Set(m.foes)].map((k) => T(FOES[k].name)).join(', ')}`); }).join('');
    return `<div class="su-sheet"><header><h3>갈 곳</h3><small>${course.solo ? '싸움 하나' : `싸움 ${planOf(course).length}번, 두목은 마지막`}</small><button data-do="close" class="go">닫기</button></header>
      <nav>${PLACES.map((p) => `<button data-place="${p.id}" class="${p === here ? 'on' : ''}">${T(p.name)}</button>`).join('')}</nav>
      <nav>${here.levels.map((n) => `<button data-level="${n}" class="${n === course.level ? 'on' : ''}">${n}단계</button>`).join('')}<button data-do="solo" class="${solo ? 'on' : ''}">한 가지 적하고만</button></nav>
      <div class="su-cards">${list}</div></div>`;
  }
  const face = (p: Profile) => `<img src="${idleUrl(p)}" alt="" style="--tint:${tintOf(p)}deg">`;
  const where = () => (course.solo ? `${T(FOES[course.solo].name)}` : `${T(placeOf(course).name)} ${course.level}단계${course.boss === undefined ? '' : ` · ${T(leaderOf(mashesOf(course.place, course.level, 'boss')[course.boss].foes).name)}`}`);
  /** 싸움이 하나도 없는 곳이면 첫 두목을 고른다 */
  const goTo = (place: string, level: number) => { course = { place, level, ...(mashesOf(place, level, 'room').length ? {} : { boss: 0 }) }; raiseAll(levelFor(level)); };
  const stepper = (key: keyof Tier, name: string, text: string, n: number, top: number) => `<span class="su-step"><button data-step="${key}" data-by="-1" ${n <= 0 ? 'disabled' : ''} aria-label="${name} 내리기">−</button><b>${name} ${text}</b><button data-step="${key}" data-by="1" ${n >= top ? 'disabled' : ''} aria-label="${name} 올리기">+</button></span>`;
  function draw(keep = 0) {
    const tier = tiers[shown];
    const own = grown(of(shown), tier);
    const h = trial ? trialOf(own) : own;
    const mine = picked[h.key];
    const at = party.indexOf(h.key);
    const fixed = h.key === 'mika';
    const r = h.res;
    box.innerHTML = `<div class="su-list">${HEROES.map((x) => `<button data-hero="${x.key}" class="${x.key === shown ? 'on' : ''}${party.includes(x.key) ? ' in' : ''}"><img src="${idleUrl(x)}" alt=""><b>${T(x.name)}</b></button>`).join('')}</div>
      <div class="su-line">${[3, 2, 1, 0].map((i) => { const x = party[i]; return `<button data-slot="${i}" class="${x === shown ? 'on' : ''}"><small>${i + 1}번 칸${i === 0 ? ' (맨 앞)' : ''}</small>${x ? `<img src="${idleUrl(of(x))}" alt=""><b>${T(of(x).name)}</b>` : '<b>비었음</b>'}</button>`; }).join('')}
        <div class="su-do"><button data-do="toggle">${at >= 0 ? '빼기' : '넣기'}</button><button data-do="back" ${at < 0 || at === 3 ? 'disabled' : ''}>◀ 뒤로</button><button data-do="front" ${at <= 0 ? 'disabled' : ''}>앞으로 ▶</button><button data-do="place" class="wide">갈 곳: ${where()}</button><button data-do="light">불빛<br>${T(LIGHT_PICKS.find(([n]) => n === light)![1])}</button><button data-do="go" class="go" ${party.includes(null) ? 'disabled' : ''}>나선다</button></div></div>
      <div class="su-info"><div class="su-head"><h3>${T(h.name)}</h3>${Array.from({ length: SLOTS }, (_, i) => { const t = trinketOf(worn[h.key][i] ?? ''); return `<button data-do="gear" class="${t ? 'on' : ''}"><b>${t ? T(t.name) : '장신구 없음'}</b>${t ? `<span>${fxLine(t)}</span>` : ''}</button>`; }).join('')}</div><p>체력 <b>${h.hp}</b> · 피해 <b>${h.dmg[0]}~${h.dmg[1]}</b> · 회피 ${h.dodge} · 속도 ${h.spd} · 치명 ${h.crit}% · 이동 앞 ${h.move[0]} 뒤 ${h.move[1]} · 저항: 기절 ${r.stun} 중독 ${r.blight} 출혈 ${r.bleed} 이동 ${r.move} 약화 ${r.debuff}</p>
        <div class="su-skills">${h.skills.map((s) => `<button data-skill="${s.id}" class="${mine.includes(s.id) ? 'on' : ''}" ${fixed ? 'disabled' : ''}><b>${T(s.name)}</b>${dots(s)}<span>${[...(s.side === 'enemy' ? [`명중 ${s.acc}`, s.dmg <= -100 ? '피해 없음' : `피해 ${s.dmg > 0 ? '+' : ''}${s.dmg}%`] : []), ...skillText(s)].join(' · ')}</span></button>`).join('')}</div>
        <div class="su-grow">${stepper('level', '의지', `${tier.level}단계`, tier.level, TOP_LEVEL)}${FORGES.map(([k, n]) => stepper(k, n, `${tier[k] + 1}/${capOf(tier.level) + 1}`, tier[k], capOf(tier.level))).join('')}<button data-do="even">네 사람 모두 의지 ${tier.level}단계로</button><button data-do="trial">속성 시험: ${trial ? '켜짐' : '꺼짐'}</button></div>
        <p class="su-hint">${fixed ? '오른팔이 잠들었을 때와 깨었을 때 쓰는 기술이 다르다. 모두 들고 나간다.' : `기술 ${mine.length}/${MAX}개. 눌러서 바꾼다.`}</p></div>${open === 'gear' ? gearSheet() : open === 'light' ? lightSheet() : open === 'place' ? placeSheet() : ''}`;
    const cards = box.querySelector('.su-cards');
    if (cards) cards.scrollTop = keep;
  }
  box.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest('button');
    if (!btn || btn.disabled) return;
    const { hero, slot, skill, do: what, gear, tab: to } = btn.dataset;
    let keep = box.querySelector('.su-cards')?.scrollTop ?? 0;
    const at = party.indexOf(shown);
    if (gear) {
      const mine = worn[shown];
      if (mine.includes(gear)) worn[shown] = mine.filter((x) => x !== gear);
      else if (!blocked(trinketOf(gear)!)) worn[shown] = [...mine.slice(0, SLOTS - 1), gear];
    } else if (to) { tab = to; keep = 0; } else if (btn.dataset.light) { light = Number(btn.dataset.light); open = null; }
    else if (btn.dataset.place) { goTo(btn.dataset.place, PLACES.find((p) => p.id === btn.dataset.place)!.levels[0]); keep = 0; }
    else if (btn.dataset.level) { goTo(course.place, Number(btn.dataset.level)); keep = 0; }
    else if (btn.dataset.boss) { const n = Number(btn.dataset.boss); course = { place: course.place, level: course.level, ...(n >= 0 ? { boss: n } : {}) }; }
    else if (btn.dataset.solo) course = { place: course.place, level: course.level, solo: btn.dataset.solo };
    else if (btn.dataset.step) {
      const k = btn.dataset.step as keyof Tier;
      const n = tiers[shown][k] + Number(btn.dataset.by);
      // 의지가 바뀌면 그 단계에서 할 수 있는 강화를 모두 한 것으로 본다
      tiers[shown] = k === 'level' ? fullTier(n) : { ...tiers[shown], [k]: n };
    } else if (what === 'even') { for (const k of party) if (k) tiers[k] = fullTier(tiers[shown].level); }
    else if (what === 'trial') trial = !trial;
    else if (what === 'solo') { solo = !solo; keep = 0; }
    else if (what === 'gear' || what === 'light' || what === 'place') { open = what; keep = 0; }
    else if (what === 'close') open = null;
    else if (hero) shown = hero;
    else if (slot) shown = party[Number(slot)] ?? shown;
    else if (skill) {
      const mine = picked[shown];
      if (mine.includes(skill)) { if (mine.length > 1) picked[shown] = mine.filter((x) => x !== skill); }
      else if (mine.length < MAX) mine.push(skill);
    } else if (what === 'toggle') {
      if (at >= 0) party[at] = null;
      else if (party.includes(null)) {
        // 빠져 있는 동안 남이 가져간 하나뿐인 것은 내려놓는다
        worn[shown] = worn[shown].filter((id) => { const t = trinketOf(id)!; return !t.limit || inUse().flat().filter((x) => x === id).length < t.limit; });
        party[party.indexOf(null)] = shown;
      }
    } else if (what === 'back' || what === 'front') {
      const to = at + (what === 'back' ? 1 : -1);
      [party[at], party[to]] = [party[to], party[at]];
    } else if (what === 'go') {
      box.remove();
      go(party.map((key) => ({ key: key!, skills: picked[key!], gear: worn[key!], tier: tiers[key!], trial })), light, course);
      return;
    }
    draw(keep);
  });
  draw();
}
