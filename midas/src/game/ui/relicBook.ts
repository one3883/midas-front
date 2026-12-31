import { GRADES } from '../codex/entry';
import { G } from '../core/state';
import { P } from '../player/player';
import { RELICS } from '../player/relics';
import { GAME_RELICS, gameRelic, relicJobName, type GameRelic } from '../rules/gameRelics';
import { originOf } from '../rules/relicOrigin';
import { RELIC_LORE } from '../rules/relicLore';
import { chronicleById } from '../village/chronicleStore';
import { knowsByName } from '../village/chronicleText';
import { drawGameRelicIcon, drawRelicPlaceholder, whenRelicIconsLoad } from './gameRelicIcons';
import { describeItem } from './bagPanel';
import { drawOn } from '../render/screen';
import { hasPixelIcon, pixelIcon } from './pixelIcons';
import { relicArtImage } from './relicArt';
import './relicBook.css';

const FORMS = {
  sword: { name: '검', icon: 'greatsword' },
  shield: { name: '방패', icon: 'plateShield' },
  bow: { name: '활', icon: 'bow' },
  scythe: { name: '낫', icon: 'sickle' },
};
/** 부를 때 만든다. 유물 표(player/relics.ts)가 이 파일보다 늦게 준비될 수 있다 */
const legacy = () => Object.entries(RELICS).filter(([id]) => !gameRelic(id)).map(([id, r]) => {
  const lore = RELIC_LORE.find((x) => x.id === id);
  return { id, name: r.name, icon: id, grade: r.grade, lines: lore?.line ? [{ text: lore.line }] : [],
    get desc() { return lore?.tale ?? describeItem(id); }, owned: r.count };
});
const can = { id: 'endlessCan', name: '마르지 않는 물뿌리개', icon: 'endlessCan', grade: '희귀',
  lines: [], get desc() { return describeItem('endlessCan'); }, owned: () => P.endlessCan ?? 0 };

/** 지금 마을 어딘가에 있는 것만 내력을 적는다 */
const relicInWorld = (id: string) => !!P.relicBag?.includes(id) || G.familyRelics.some((r) => r.relicId === id) || !!G.storeRelics?.some((r) => r.relicId === id) ||
  G.npcs.some((n) => n.relicBag?.includes(id));

type Entry = GameRelic & { known: boolean };
export function relicBookEntries(): Entry[] {
  const hasSeen = (id: string) => !!P.seenRelics?.includes(id);
  const other = RELIC_LORE.filter((r) => !Object.hasOwn(RELICS, r.id))
    .map((r) => ({ ...r, icon: r.id, lines: [{ text: r.line }], desc: r.tale, owned: () => 0 }));
  const special: Entry[] = [...legacy(), can, ...other].map(({ owned, ...r }) => ({ ...r, known: !!(P.tester || owned() || hasSeen(r.id)) }));
  for (const [form, r] of Object.entries(FORMS)) {
    const known = G.familyRelics.some((item) => {
      if (item.form !== form || item.state.kind === 'body' || item.state.kind === 'raw') return false;
      const event = chronicleById(item.deathId ?? item.causeId);
      return !!event && knowsByName(event);
    });
    special.push({ ...r, id: 'family:' + form, grade: '영웅', lines: [], desc: '', known: !!P.tester || known || hasSeen('family:' + form) });
  }
  return [...GAME_RELICS.map((r) => ({ ...r, known: !!(P.tester || P.relicBag?.includes(r.id) || hasSeen(r.id)) })), ...special];
}

let book: HTMLDialogElement | null = null;
export const relicBookOpen = () => book !== null;
export function closeRelicBook() {
  const node = book;
  book = null;
  if (!node) return;
  node.close();
  node.remove();
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

export function openRelicBook() {
  if (book || typeof document === 'undefined') return;
  const modal = element('dialog');
  modal.className = 'world-relic-book';
  const header = element('header');
  const heading = element('h2', '유물 도감');
  heading.id = 'world-relic-heading';
  modal.setAttribute('aria-labelledby', heading.id);
  const close = element('button', '닫기');
  close.onclick = closeRelicBook;
  header.append(heading, close);
  const controls = element('div');
  controls.className = 'world-relic-controls';
  const grade = element('select');
  grade.setAttribute('aria-label', '등급');
  for (const label of ['전체', ...GRADES]) grade.add(new Option(label));
  const search = element('input');
  search.type = 'search';
  search.placeholder = '이름으로 찾기';
  search.setAttribute('aria-label', search.placeholder);
  controls.append(grade, search);
  const body = element('div');
  body.className = 'world-relic-body';
  const list = element('div');
  list.className = 'world-relic-list';
  const details = element('section');
  details.className = 'world-relic-detail';
  body.append(list, details);
  modal.append(header, controls, body);

  let selected: string | undefined;
  const entries = relicBookEntries();
  function show(r: Entry | undefined) {
    details.replaceChildren();
    if (!r) return;
    selected = r.id;
    const art = element('canvas');
    art.width = art.height = 64;
    art.setAttribute('aria-hidden', 'true');
    const g = art.getContext('2d')!;
    const paint = () => {
      if (!art.isConnected) return;
      g.clearRect(0, 0, 64, 64);
      g.imageSmoothingEnabled = false;
      if (drawGameRelicIcon(r.id, 0, 0, 64, g)) return;
      const im = relicArtImage(r.icon);
      if (im) g.drawImage(im, 0, 0, 64, 64);
      else if (hasPixelIcon(r.icon)) {
        const mini = element('canvas');
        mini.width = mini.height = 16;
        drawOn(mini.getContext('2d')!, () => pixelIcon(r.icon, 4, 4));
        g.drawImage(mini, 0, 0, 64, 64);
      } else drawRelicPlaceholder(g, 0, 0, 64);
    };
    details.append(art, element('h3', r.name), element('p', r.grade));
    const job = relicJobName(r.id);
    if (job) details.append(element('p', `쓰는 사람: ${job}`));
    paint();
    whenRelicIconsLoad(paint);
    setTimeout(paint, 250);
    const fx = element('ul');
    for (const line of r.lines) {
      const li = element('li', line.text);
      if (line.idle) li.className = 'idle';
      fx.append(li);
    }
    if (r.lines.length) details.append(fx);
    if (r.desc) details.append(element('p', r.desc));
    if (gameRelic(r.id) && relicInWorld(r.id)) details.append(element('p', originOf(r.id)));
  }

  function refresh() {
    const query = search.value.trim().toLocaleLowerCase();
    const inGrade = entries.filter((r) => grade.value === '전체' || r.grade === grade.value);
    const known = inGrade.filter((r) => r.known && r.name.toLocaleLowerCase().includes(query));
    list.replaceChildren();
    for (const r of known) {
      const item = element('button', r.name);
      item.onclick = () => {
        for (const button of list.querySelectorAll('[aria-current]')) button.removeAttribute('aria-current');
        item.setAttribute('aria-current', 'true');
        show(r);
      };
      list.append(item);
    }
    const hidden = inGrade.filter((r) => !r.known).length;
    if (hidden && !query) {
      const unseen = element('div', `◆ × ${hidden}`);
      unseen.className = 'world-relic-hidden';
      list.append(unseen);
    }
    const i = Math.max(0, known.findIndex((r) => r.id === selected));
    list.querySelectorAll('button')[i]?.setAttribute('aria-current', 'true');
    show(known[i]);
  }

  modal.addEventListener('cancel', (ev) => { ev.preventDefault(); closeRelicBook(); });
  // 게임의 전역 키 입력에 검색 글자나 터치 키보드 입력이 넘어가지 않게 한다.
  modal.addEventListener('keydown', (ev) => ev.stopPropagation());
  grade.onchange = refresh;
  search.oninput = refresh;
  book = modal;
  document.body.append(modal);
  modal.showModal();
  close.focus();
  refresh();
}
