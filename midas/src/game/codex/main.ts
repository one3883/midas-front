// 재질·유물 도감. 개발 서버에서 여는 화면이다(/codex.html). 눌러서 고르고, 그 자리에서 고쳐 data/codex/*.json에 저장한다.
// 게임은 아직 이 자료를 읽지 않는다. 대열 전투의 장신구 효과는 battle-dd/trinkets.ts가 정한다.
import './codex.css';
import { GRADES, type Book, type Entry, type Material, type Relic } from './entry';

const load = async <T>(url: string): Promise<T> => {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw Error(`${url}: ${r.status}`);
  return r.json() as Promise<T>;
};
const books: Record<Book, Entry[]> = { materials: await load('/data/codex/materials.json'), relics: await load('/data/codex/relics.json') };
/** 아이콘 묶음. 없는 PC에서는 빈칸으로 보인다 (npm run codex) */
const pack = await load<{ cols: number; icons: [string, string][] }>('/mana-seed/codex/icons.json').catch(() => ({ cols: 1, icons: [] }));
const iconAt = new Map(pack.icons.map(([name], i) => [name, i]));

type Props = Record<string, unknown>;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k.includes('-')) e.setAttribute(k, String(v)); else Object.assign(e, { [k]: v });
  e.append(...kids);
  return e;
}
function icon(name: string, zoom: number): HTMLElement {
  const i = iconAt.get(name);
  const e = el('span', { className: 'icon' });
  const px = 16 * zoom;
  e.style.cssText = `width:${px}px;height:${px}px`;
  if (i !== undefined) e.style.cssText += `;background:url(/mana-seed/codex/icons.png) ${-(i % pack.cols) * px}px ${-Math.floor(i / pack.cols) * px}px / ${pack.cols * px}px auto`;
  return e;
}

let book: Book = 'materials';
let picked: string | null = null;
/** 고치는 중인 사본. 저장하기 전에는 목록에 닿지 않는다 */
let draft: Entry | null = null;
let dirty = false;
const root = document.getElementById('codex')!;
const list = el('main', { className: 'list' });
const card = el('aside', { className: 'card' });
const search = el('input', { type: 'search', placeholder: '이름·효과·설명 찾기', 'aria-label': '찾기' });
const first = el('select', { 'aria-label': '등급이나 계열' });
const group = el('select', { 'aria-label': '묶음' });
const count = el('span', { className: 'count' });
const tab = (b: Book, name: string) => el('button', { type: 'button', textContent: name, onclick: () => { if (!leave()) return; book = b; openBook(); } });
const tabs: Record<Book, HTMLButtonElement> = { materials: tab('materials', '재질'), relics: tab('relics', '유물') };
root.append(el('header', {}, tabs.materials, tabs.relics, search, first, group, count), list, card);

const kindOf = (e: Entry) => ('grade' in e ? e.grade : e.kind);
/** 고치던 것을 두고 가도 되나 */
const leave = () => !dirty || confirm('저장하지 않은 내용이 있습니다. 버리고 넘어갈까요?');

function openBook() {
  picked = draft = null;
  dirty = false;
  search.value = '';
  for (const b of Object.keys(tabs) as Book[]) tabs[b].setAttribute('aria-pressed', String(b === book));
  const fill = (s: HTMLSelectElement, all: string, vals: string[]) => s.replaceChildren(el('option', { value: '', textContent: all }), ...[...new Set(vals)].map((v) => el('option', { value: v, textContent: v })));
  fill(first, book === 'relics' ? '모든 등급' : '모든 계열', book === 'relics' ? [...GRADES] : books[book].map(kindOf));
  fill(group, '모든 묶음', books[book].map((e) => e.group));
  drawList();
  drawCard();
}
function drawList() {
  const q = search.value.trim();
  const seen = books[book].filter((e) => (!first.value || kindOf(e) === first.value) && (!group.value || e.group === group.value)
    && (!q || [e.name, e.desc, 'who' in e ? e.who : '', ...e.effects].some((t) => t.includes(q))));
  count.textContent = `${seen.length}개`;
  list.replaceChildren(...seen.map((e) => {
    const g = 'grade' in e ? GRADES.indexOf(e.grade as (typeof GRADES)[number]) : 0;
    return el('button', { type: 'button', className: `cell g${g}${e.id === picked ? ' on' : ''}`, 'data-id': e.id, onclick: () => pick(e.id) }, icon(e.icon, 3), e.name);
  }));
}
function pick(id: string) {
  if (!leave()) return;
  picked = id;
  draft = structuredClone(books[book].find((e) => e.id === id)!);
  dirty = false;
  for (const c of list.children) c.classList.toggle('on', (c as HTMLElement).dataset.id === id);
  drawCard();
  card.scrollTop = 0;
}
function drawCard() {
  root.classList.toggle('open', !!draft);
  if (!draft) { card.replaceChildren(el('p', { className: 'say', textContent: '왼쪽에서 하나를 고르면 여기서 보고 고칩니다.' })); return; }
  const d = draft;
  const say = el('span', { className: 'say', role: 'status' });
  const save = el('button', { type: 'submit', className: 'save', textContent: '저장', disabled: !dirty });
  const touch = () => { dirty = true; save.disabled = false; say.textContent = ''; };
  const text = (name: string, key: string, rows = 0, empty = '') => {
    const it = d as unknown as Record<string, string>;
    const input = rows ? el('textarea', { rows, value: it[key] }) : el('input', { value: it[key], placeholder: empty });
    input.oninput = () => { it[key] = input.value; touch(); };
    return el('label', {}, name, input);
  };
  const count = (name: string, key: string) => {
    const it = d as unknown as Record<string, number>;
    const input = el('input', { type: 'number', min: '0', step: 'any', required: true, value: String(it[key]) });
    input.oninput = () => { it[key] = input.valueAsNumber; touch(); };
    return el('label', {}, name, input);
  };
  const fx = el('textarea', { rows: Math.max(4, d.effects.length + 2), value: d.effects.join('\n') });
  fx.oninput = () => { d.effects = fx.value.split('\n').map((l) => l.trim()).filter(Boolean); touch(); };
  const face = el('button', { type: 'button', 'aria-label': '아이콘 바꾸기', onclick: () => pickIcon((name) => { d.icon = name; face.replaceChildren(icon(name, 4)); touch(); }) }, icon(d.icon, 4));
  const own = 'grade' in d ? relicFields(d, touch, count, text) : materialFields(count, text);
  const form = el('form', {},
    el('button', { type: 'button', className: 'back', textContent: '목록으로', onclick: () => { if (leave()) { picked = draft = null; dirty = false; drawList(); drawCard(); } } }),
    el('div', { className: 'top' }, face, text('이름', 'name')), ...own,
    el('label', {}, '효과 (한 줄에 하나)', fx), text('설명', 'desc', 4),
    el('div', { className: 'foot' }, save, say));
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const sent = structuredClone(d);
    save.disabled = true;
    say.className = 'say';
    say.textContent = '저장하는 중';
    const from = book;
    const why = await fetch('/__codex/save', { method: 'POST', body: JSON.stringify({ book: from, entry: sent }) })
      .then(async (r) => (r.ok ? null : r.text()), () => '개발 서버에 닿지 않습니다');
    if (why) { save.disabled = false; say.className = 'say bad'; say.textContent = `저장하지 못했습니다: ${why}`; return; }
    books[from] = books[from].map((e) => (e.id === sent.id ? sent : e));
    if (draft === d) dirty = JSON.stringify(d) !== JSON.stringify(sent); // 저장하는 사이에 더 고쳤으면 남겨 둔다
    save.disabled = !dirty;
    say.textContent = '저장했습니다';
    if (from === book) drawList();
  };
  card.replaceChildren(form);
}
type Field = (name: string, key: string) => HTMLElement;
function relicFields(d: Relic, touch: () => void, count: Field, text: (name: string, key: string, rows?: number, empty?: string) => HTMLElement): HTMLElement[] {
  const grade = el('select', {}, ...GRADES.map((g) => el('option', { textContent: g, selected: g === d.grade })));
  grade.onchange = () => { d.grade = grade.value; touch(); };
  return [el('div', { className: 'pair' }, el('label', {}, '등급', grade), text('묶음', 'group')), el('div', { className: 'pair' }, text('쓰는 사람', 'who', 0, '누구나'), count('개수 (0은 무제한)', 'limit'))];
}
const materialFields = (count: Field, text: (name: string, key: keyof Material) => HTMLElement): HTMLElement[] =>
  [el('div', { className: 'pair' }, text('계열', 'kind'), text('묶음', 'group')), el('div', { className: 'pair' }, count('한 칸에', 'stack'), count('사는 값', 'buy'), count('파는 값', 'sell'))];

function pickIcon(done: (name: string) => void) {
  const q = el('input', { type: 'search', placeholder: '영어 이름으로 찾기 (ring, sword, potion)', 'aria-label': '아이콘 찾기' });
  const kind = el('select', { 'aria-label': '아이콘 갈래' }, el('option', { value: '', textContent: '모든 갈래' }), ...[...new Set(pack.icons.map((i) => i[1]))].map((g) => el('option', { textContent: g, value: g })));
  const grid = el('div', { className: 'icons' });
  const box = el('dialog', { onclose: () => box.remove() }, el('div', { className: 'find' }, q, kind, el('button', { type: 'button', textContent: '닫기', onclick: () => box.close() })), grid);
  const draw = () => {
    const hit = pack.icons.filter(([n, g]) => (!kind.value || g === kind.value) && `${n} ${g}`.includes(q.value.trim().toLowerCase()));
    grid.replaceChildren(...(hit.length ? hit.map(([n]) => el('button', { type: 'button', 'aria-label': n, onclick: () => { done(n); box.close(); } }, icon(n, 2))) : [el('p', { textContent: pack.icons.length ? '맞는 아이콘이 없습니다.' : '아이콘 묶음이 없습니다. npm run codex로 만듭니다.' })]));
  };
  q.oninput = kind.onchange = draw;
  document.body.append(box);
  box.showModal();
  draw();
}

search.oninput = first.onchange = group.onchange = drawList;
addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });
openBook();
