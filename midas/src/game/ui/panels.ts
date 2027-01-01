// 휴대폰으로도 모든 기능을 쓸 수 있게 하는 창들.
//   메뉴: 변환, 이슬, 모습 바꾸기, 시간 흐르기, 소지품, 내 정보, 기록, 저장, 불러오기
//   소지품: 가진 것을 아이콘 칸으로 (ui/bagPanel.ts)
//   잡화점 진열대: 계산대에서 열린다 (ui/storePanel.ts)
//   내 정보: 장비 칸(ui/gearPanel.ts) · 능력·몸·소지품·집 (예전 "내 정보" 창의 내용)
//   인연: 마을 사람 모두와 반 친구를 초상화 카드로 (ui/socialPanel.ts)
//   기록: 지나간 글 다시 읽기
// 창이 떠 있는 동안에는 지도를 누를 수 없다.

import { openTownMap } from './townMap';
import { CB } from '../combat/combat';
import { G } from '../core/state';
import { dayOf } from '../core/time';
import { fullBand } from '../player/hunger';
import { ITEM_NAMES } from '../player/inventory';
import { onRumorLogViewed } from '../prologue/ch4';
import { foodMenu, showFoodMenu } from '../prologue/ch6';
import { P, pMonster, pname } from '../player/player';
import { relicMenu } from '../player/relics';
import { toggleForm, transformChance, transformMenu } from '../player/transform';
import { BASE_H, BASE_W, ctx, zoomEnlarged, toggleZoom } from '../render/screen';
import { loadGame, saveGame } from '../save';
import { PARTS, lostParts } from '../units/body';
import { limbLossLines } from '../units/limbStory';
import { family } from '../units/people';
import { means } from '../village/economy';
import { houseEconomySummary } from '../village/farmEconomy';
import { chronicleLines } from '../village/chronicle';
import { lifeLines } from '../village/playerLife';
import { type SpriteName, corners, nine, sprite } from './assets';
import { bagView, drawBag, closeRelicCard } from './bagPanel';
import { dialogOpen } from './choice';
import { endingOpen } from './endings';
import { closeStore, drawStore, storeOpen } from './storePanel';
import { closeLimbShop, drawLimbShop, limbShopOpen } from './limbShop';
import { closeFurnace, drawFurnace, furnaceOpen } from './furnacePanel';
import { placePortraitOverlay, portraitOf } from './portrait';
import { closeRecord, drawRecordPanel, recordOpen } from './recordPanel';
import { drawObjectivePanel, type ObjectiveView } from './objectivePanel';
import { addHit } from './hits';
import { type GrimTab, dimBehindPanel, drawGrimTabs } from './grimTabs';
import { drawSocial, hideSocialPortraits } from './socialPanel';
import { drawGearStrip } from './gearPanel';
import { closeRelicBook, openRelicBook, relicBookOpen } from './relicBook';
import { closePartyPanel, partyPanelOpen } from './recruitPanel';
import { closeSkillPanel, skillPanelOpen } from './skillPanel';
import { logLines } from './log';
import { joystickOn, toggleJoystick } from './joystick';
import { MUSIC_CREDIT } from './music';
import { observing, toggleObserve } from './observe';
import { DIM, GOLD, INK, clip, clipRect, lineH, text, textWidth, wrap } from './text';
import { watching } from './watchMode';
import { BTN_H, button } from './widgets';
import { isSfxMuted, playSfx, toggleSfx } from './sfx';

export const panel = { kind: null as null | 'menu' | 'stats' | 'social' | 'log' | 'notes' | 'bag' | 'chronicle' | 'objectives' | 'text' | 'life', page: 0 };
/** 그때그때 만든 글을 읽는 창의 제목과 글 (개발자 보기 ui/devView.ts, 관전 모드의 얽힌 일) */
const textView = { title: '', lines: [] as string[] };
const objectiveView: ObjectiveView = { selection: null, listPage: 0, detailPage: 0 };
let logFilter: 'all' | 'rumor' = 'all';
/** [연대기] 탭에서 보는 쪽: 마을 / 내 인생 (village/playerLife.ts) */
let chronicleView: 'village' | 'life' = 'village';
/** 엔딩에서 연 인생 연대기가 떠 있나 */
export const lifeOpen = () => panel.kind === 'life';
/** 엔딩의 [살아온 날들]: 처음부터 읽는다. 닫으면 엔딩으로 돌아간다 (ui/endings.ts) */
export function openLife() {
  panel.kind = 'life';
  panel.page = 0;
  playSfx('panel_open');
}
/** 창이 떠 있나 (잡화점 진열대·인물 기록 창도 친다) */
export const panelOpen = () => panel.kind !== null || storeOpen() || recordOpen() || limbShopOpen() || furnaceOpen() || relicBookOpen() || skillPanelOpen() || partyPanelOpen();

export function openMenu() {
  panel.kind = panel.kind === 'menu' ? null : 'menu';
  playSfx('panel_open');
}
export function openStats() {
  panel.kind = 'stats';
  panel.page = 0;
  playSfx('panel_open');
}
/** [인연] 창: 마을 사람 모두와 반 친구의 초상화 카드 (ui/socialPanel.ts) */
export function openSocial() {
  panel.kind = 'social';
  panel.page = 0;
  playSfx('panel_open');
}
export function openObjectives() {
  if (G.dead) return;
  panel.kind = 'objectives';
  objectiveView.selection = null;
  objectiveView.listPage = 0;
  objectiveView.detailPage = 0;
  playSfx('panel_open');
}
export function openBag() {
  panel.kind = panel.kind === 'bag' ? null : 'bag';
  bagView.craft = bagView.gear = false;
  playSfx('panel_open');
}
/** [C]·톱니 메뉴 '제작 (C)': 소지품 창을 [제작] 탭으로 연다 */
export function openCraft() {
  panel.kind = 'bag';
  bagView.craft = true;
  bagView.craftPage = 0;
  playSfx('panel_open');
}
/** 글 창을 연다. 글은 열 때 한 번 만들어 둔다 */
export function openTextPanel(title: string, lines: string[]) {
  panel.kind = 'text';
  panel.page = 0;
  textView.title = title;
  textView.lines = lines;
  playSfx('panel_open');
}
/** 기록 창 (지나간 글 다시 읽기, 마지막 쪽부터) */
export function openLog() {
  panel.kind = 'log';
  panel.page = -1;
  logFilter = 'all';
  playSfx('panel_open');
}
/** 기록 창의 전체·소문 필터 전환 */
export function setLogFilter(next: 'all' | 'rumor') {
  if (logFilter === next) return;
  logFilter = next;
  panel.page = -1;
  if (next === 'rumor') onRumorLogViewed();
}
export function closePanel() {
  closeRelicBook();
  closeSkillPanel();
  closePartyPanel();
  if (panel.kind !== null || storeOpen() || recordOpen()) playSfx('panel_open');
  panel.kind = null;
  placePortraitOverlay('menu', null, 0, 0, 0, 0);
  closeRelicCard();
  hideSocialPortraits();
  closeStore();
  closeLimbShop();
  closeFurnace();
  closeRecord();
}

/** 메뉴 항목을 고르면 메뉴를 닫고 실행 */
const run = (fn: () => void) => () => {
  panel.kind = null;
  fn();
};

function playerStatusLabel(): string {
  return P.gone ? '이야기 끝'
    : P.nameless ? '4단계 뒤틀린 것'
    : P.pilgrim ? `순례자 (${P.form === 'twisted' ? '뒤틀림' : '사람'})`
    : P.fugitive ? '도망친 금광인'
    : P.registered ? '금광인'
    : P.title || (P.mat ? `${P.stage}단계 능력자` : '심판 전');
}

function drawPlayerPortraitBox(px: number, py: number, size: number) {
  nine('grimOrnate', px, py, size, size);
  const img = portraitOf(P);
  const overlaid = !dialogOpen() && !endingOpen() && placePortraitOverlay('menu', img, px + 3, py + 3, size - 6, size - 6, 6);
  if (!overlaid) {
    if (img) ctx.drawImage(img, px + 3, py + 3, size - 6, size - 6);
    else sprite('iconBody', px + Math.floor((size - 8) / 2), py + Math.floor((size - 8) / 2));
  }
  corners('White', px + 2, py + 2, size - 4, size - 4);
}

const WATCH_MENU: ReadonlySet<SpriteName> = new Set(['iconMap', 'iconSound', 'iconBook', 'iconScroll', 'iconSave', 'iconLoad', 'iconCross']);
function drawMenu() {
  const watch = watching(); // 관전 모드: 주인공의 일은 빼고 지도·소리·기록·저장만 둔다
  const zoomItem = run(toggleZoom);
  const all: [string, SpriteName, () => void][] = [
    ['몸 바꾸기', 'iconSpark', run(transformMenu)],
    ['유물 칸', 'iconShield', run(relicMenu)],
    ...(showFoodMenu() ? ([['먹을 것', 'iconFood', run(foodMenu)]] as [string, SpriteName, () => void][]) : []),
    ...(P.pilgrim ? ([['모습 바꾸기', 'iconSpark', run(toggleForm)]] as [string, SpriteName, () => void][]) : []),
    [observing() ? '시간 멈추기' : '시간 흐르기', observing() ? 'iconPause' : 'iconPlay', run(toggleObserve)],
    ['지도', 'iconMap', run(() => openTownMap())],
    [zoomEnlarged() ? '지도 작게' : '지도 크게', 'iconMap', zoomItem],
    [joystickOn() ? '십자 버튼 끄기' : '십자 버튼 켜기', 'iconGamepad', run(toggleJoystick)],
    [isSfxMuted() ? '효과음: 끔' : '효과음: 켜짐', 'iconSound', () => toggleSfx()],
    ['소지품', 'iconBag', () => { playSfx('panel_open'); panel.kind = 'bag'; bagView.craft = bagView.gear = false; }],
    ['유물 도감', 'iconBook', run(openRelicBook)],
    ['제작 (C)', 'iconCraft', openCraft],
    ['내 정보', 'iconBody', openStats],
    ['기록', 'iconBook', openLog],
    ...(watch ? ([['연대기', 'iconScroll', openChronicle]] as [string, SpriteName, () => void][]) : []),
    ...(P.notes?.length ? ([['수첩', 'iconBook', () => { playSfx('panel_open'); panel.kind = 'notes'; panel.page = 0; }]] as [string, SpriteName, () => void][]) : []),
    ['저장', 'iconSave', run(saveGame)],
    ['불러오기', 'iconLoad', run(loadGame)],
    ['닫기', 'iconCross', run(() => {})],
  ];
  const items = watch ? all.filter(([, icon, fn]) => WATCH_MENU.has(icon) && fn !== zoomItem) : all;
  const leftW = watch ? 1 : 72;
  const colW = watch ? 124 : 104; // 카드가 없는 만큼 넓혀 제목과 음악 출처가 겹치지 않게 한다
  const rows = Math.ceil(items.length / 2);
  // 줄이 많으면(순례자·먹을 것·수첩이 다 붙은 때 9줄) 화면 높이 안에 들게 줄 간격을 줄인다
  const rowStep = Math.min(BTN_H + 2, Math.floor((BASE_H - 36) / rows));
  const W = leftW + colW * 2 + 12;
  const H = Math.max(watch ? 0 : 134, 24 + rows * rowStep + 4);
  const x = Math.round((BASE_W - W) / 2);
  const y = Math.round((BASE_H - H) / 2);
  addHit('menu-bg', 0, 0, BASE_W, BASE_H, () => (panel.kind = null)); // 바깥을 누르면 닫힌다
  nine('grimPanel', x, y, W, H);
  addHit('menu-in', x, y, W, H, () => {});
  text('메뉴', x + 10, y + 7, 11, GOLD);
  text(MUSIC_CREDIT, x + W - 10 - textWidth(MUSIC_CREDIT, 7), y + 10, 7, DIM);

  if (!watch) drawMenuCard(x, y, leftW);

  // 오른쪽: 2열 메뉴 버튼
  const gx = x + leftW + 4;
  items.forEach(([label, icon, fn], i) => {
    const bx = gx + (i % 2) * (colW + 2);
    const by = y + 23 + Math.floor(i / 2) * rowStep;
    button(`menu-${i}`, bx, by, label, fn, { icon }, colW);
  });
}

/** 메뉴 왼쪽: 주인공 초상화 카드 + 핵심 상태 */
function drawMenuCard(x: number, y: number, leftW: number) {
  const cardX = x + 8;
  const cardY = y + 23;
  const cardW = leftW - 6;
  const pSize = 48;
  const px = cardX + Math.floor((cardW - pSize) / 2);
  drawPlayerPortraitBox(px, cardY, pSize);
  const nameTxt = clip(pname(), 9, cardW);
  text(nameTxt, cardX + Math.floor((cardW - textWidth(nameTxt, 9)) / 2), cardY + pSize + 4, 9, GOLD);
  const stTxt = clip(playerStatusLabel(), 7, cardW);
  text(stTxt, cardX + Math.floor((cardW - textWidth(stTxt, 7)) / 2), cardY + pSize + 15, 7, INK);
  const matTxt = clip(P.mat ? `${P.mat} ${P.stage}단계` : `${P.age}세`, 7, cardW);
  text(matTxt, cardX + Math.floor((cardW - textWidth(matTxt, 7)) / 2), cardY + pSize + 24, 7, DIM);
  const moneyTxt = `${G.money}닢`;
  const mw = 18 + textWidth(moneyTxt, 7);
  const mx = cardX + Math.floor((cardW - mw) / 2);
  sprite('iconPurse', mx + 4, cardY + pSize + 34);
  text(moneyTxt, mx + 18, cardY + pSize + 33, 7, GOLD);
}

/** 마법사 살해 사건에서 알아낸 것 */
function clueText(): string {
  const c = G.clues;
  const m = G.mystery;
  const a: string[] = [];
  if (m?.inspectedScene || c.includes('scene')) a.push('마법사의 방에서 빛을 반사하지 않는 기이한 칼자국과 붉은 흙 보온석 그을음을 발견했다');
  if (m?.askedSmithOrDepot) a.push('사건 당일 밤 중앙 여관 뒷문으로 그림자가 드나들었다는 증언을 얻었다');
  if (m?.askedInn || c.includes('grudge')) a.push('저녁 여관 탐문으로 알리바이가 빈 용의자 후보를 좁혔다');
  if (m?.slanderSourceId !== undefined) {
    const src = G.npcs.find((n) => n.id === m.slanderSourceId);
    a.push(`누명 소문을 거슬러 올라가 처음 퍼뜨린 사람이 ${src?.name ?? '이제 마을에 없는 사람'}임을 알아냈다`);
  }
  if (m?.evidenceName || c.includes('chisel')) a.push(`결정적 물증 [${m?.evidenceName ?? '증거'}]을(를) 손에 넣었다`);
  const end: Record<string, string> = {
    told: '진범을 경비대장에게 고발해 구금했다',
    revenge: '범인을 경비대가 아닌 사람에게 알렸다',
    silent: '진범의 잿빛 하류 도주를 눈감아 주었다',
    blackmail: '약점 거래로 이웃 주 밀정 배후 단서를 확보했다',
    gone: '범인은 물어보기 전에 사라졌다',
  };
  if (G.mysteryEnd) a.push(end[G.mysteryEnd] ?? '사건이 마무리되었다');
  if (c.includes('erased')) a.push('중앙주는 마법사가 병으로 죽었다고 적었다');
  return a.length ? a.join('. ') + '.' : '아직 아는 것이 없다.';
}

/** 내 정보 글 */
function statsLines(): string[] {
  const pbody = P.body;
  const st = P.gone ? '이야기가 끝났다'
    : P.nameless ? '4단계 뒤틀린 것 (옛 이름을 모른다)'
    : P.pilgrim ? `순례자 (${P.form === 'twisted' ? '뒤틀린 모습' : '사람 모습'})`
    : P.fugitive ? '도망친 금광인'
    : P.registered ? '금광인'
    : P.title || (P.mat ? `${P.stage}단계 능력자` : '심판 전');
  const L = lostParts(pbody);
  const T = pbody.trans || {};
  const items = [`${G.money}닢`, G.pknots ? `핵 ${G.pknots}개` : '', G.pdew ? `사흘 이슬 ${G.pdew}병` : '', P.bracelet ? '바람통 팔찌' : '', P.doll ? '대역 인형' : '', P.hair ? `바꾼 머리카락 ${P.hair}줄` : '', P.wand ? '번개 지팡이' : '']
    .filter(Boolean)
    .join(', ');
  const fam = family(P.home);
  const homeSum = P.home && !P.home.visitor ? houseEconomySummary(P.home) : null;
  const cbPc = CB?.pc;
  const cbTags = cbPc
    ? [
        cbPc.door ? '죽음의 문턱' : '',
        cbPc.status.bleed.length ? `출혈(${cbPc.status.bleed.reduce((s, b) => s + b.d, 0)})` : '',
        cbPc.status.stun > 0 ? '기절' : '',
        cbPc.status.sleep > 0 ? '수면' : '',
        cbPc.status.guard > 0 ? `방어막(${cbPc.status.guard})` : '',
        cbPc.charge ? `변환 중(${cbPc.charge.arm ?? cbPc.charge.atk?.n ?? ''})` : '',
      ].filter(Boolean)
    : [];
  const cbLine = cbPc
    ? `[전투 상태] 방어 ${cbPc.armor} · 회피 ${cbPc.dodge}% · 속도 ${cbPc.speed} · 남은 이동 ${CB?.turn === cbPc ? CB.movesLeft : cbPc.moveMax}${cbTags.length ? ` · ${cbTags.join(', ')}` : ''}`
    : '';
  const out = [
    ...(cbLine ? [cbLine, ''] : []),
    `${pname()} · ${P.age}세 · ${st}`,
    `재질 ${P.mat || '아직 모름'}${P.matKind === 'unknown' && !P.revealed ? ' (심판관은 쓸모없다 했다)' : ''} · ${P.stage}단계 · 수련도 ${P.skill.toFixed(1)}/10`,
    P.mat && !pMonster() ? `바꾸다 실수할 위험 약 ${Math.round(transformChance() * 100)}%` : '',
    `스트레스 ${P.stress || 0}/200${P.affl ? ` (${P.affl})` : ''} · 배부름 ${Math.ceil(P.full)} (${fullBand()})${P.hunger ? ` · ${P.hunger}일째 굶었다` : ''}`,
    ...((P.wantedLevel ?? 0) > 0 || P.offenses > 0 || (P.murders ?? 0) > 0
      ? [
          `[치안·전과] ${(P.wantedLevel ?? 0) >= 2 ? '중범죄 지명수배' : (P.wantedLevel ?? 0) === 1 ? '수배 중' : '경범죄 누적'} · 현상금 ${P.bounty ?? 0}닢 · 전과 ${P.offenses}회${(P.murders ?? 0) ? ` · 살인 ${P.murders}건` : ''}`,
        ]
      : []),
    '',
    '[몸]',
    ...PARTS.map(([k]) => {
      const p = pbody[k];
      const s = L.includes(k) && k !== '몸통' && k !== '머리' ? '잃음' : T[k] ? `${P.mat}으로 굳음` : p.hp < p.max ? '다침' : '멀쩡하다';
      return `  ${k} ${Math.max(0, p.hp)}/${p.max} ${s}`;
    }),
    ...limbLossLines(pbody).map((l) => `  · ${l}`),
    '',
    `[소지품] ${items}`,
    `[농사] ${P.inv.filter((item) => item.n > 0).map((item) => `${ITEM_NAMES[item.id] ?? item.id} ×${item.n}`).join(', ')}`,
    `[집] ${fam.length ? fam.map((n) => `${n.name}(${n.job})`).join(', ') : '식구가 없다'}. 형편: ${means(P.home) || '-'}`,
    ...(homeSum ? homeSum.lines.map((l) => `  ${l}`) : []),
    G.clues.includes('start') || (G.mystery && G.mystery.stage > 0) ? `[마법사 살해 사건] ${clueText()}` : '',
    G.mystery?.foreignPlotClue ? '[외부 배후] 이웃 주 밀정이 등잔주 마법사 암살 흉기를 댔다는 단서를 추적 중이다' : '',
  ];
  return out.filter((l, i) => l !== '' || out[i - 1] !== '');
}

/** [연대기] 탭의 마을·내 인생 전환. 마을은 최근 것부터, 내 인생은 오래된 순서의 마지막 쪽(지금)부터 */
export function setChronicleView(next: 'village' | 'life') {
  if (chronicleView === next) return;
  chronicleView = next;
  panel.page = next === 'life' ? -1 : 0;
}

export function openChronicle() {
  chronicleView = 'village';
  panel.kind = 'chronicle';
  panel.page = 0;
  playSfx('panel_open');
}

export function switchGrimTab(tab: GrimTab) {
  if (tab === 'stats') openStats();
  else if (tab === 'social') openSocial();
  else if (tab === 'log') openLog();
  else if (tab === 'chronicle') openChronicle();
  else {
    panel.kind = 'bag';
    playSfx('panel_open');
  }
}

/**
 * 연대기 창의 글. 관전에서는 모든 줄이 보여 길다: 새 일이 오르거나 날이 바뀔 때만 다시 만든다.
 * 본편은 같은 줄도 전해 듣는 순간 보이게 되므로 늘 새로 만든다
 */
let watchLines = { key: '', lines: [] as string[] };
function villageLines(): string[] {
  if (!watching()) return chronicleLines();
  const key = `${G.nextChronicleId}|${dayOf()}`;
  if (watchLines.key !== key) watchLines = { key, lines: chronicleLines() };
  return watchLines.lines;
}

/** 줄바꿈한 글. 같은 글(같은 배열)이면 다시 나누지 않는다 */
let wrapped = { raw: [] as string[], w: 0, lines: [] as string[] };
function wrapAll(raw: string[], w: number): string[] {
  if (wrapped.raw !== raw || wrapped.w !== w) wrapped = { raw, w, lines: raw.flatMap((r) => (r ? wrap(r, 9, w) : [''])) };
  return wrapped.lines;
}

/** 글 창 (내 정보, 기록): 쪽 넘김 버튼과 닫기 */
function drawTextPanel(title: string, raw: string[], showPortrait = false, activeTab?: Exclude<GrimTab, 'social' | 'bag'>, fromTop = false, header?: (x: number, y: number) => number) {
  const x = 6;
  const y = activeTab ? 14 : 4;
  const W = BASE_W - 12;
  const H = activeTab ? BASE_H - 18 : BASE_H - 8;
  addHit('tp-bg', 0, 0, BASE_W, BASE_H, () => {});

  if (activeTab) drawGrimTabs(x, y, activeTab, switchGrimTab);

  nine('grimPanel', x, y, W, H);
  const pSize = 36;
  const titleW = showPortrait ? W - 28 - pSize - 6 : W - 24;
  text(clip(title, 11, titleW), x + 12, y + 6, 11, GOLD);
  if (activeTab === 'log') {
    const filters = [['all', '전체'], ['rumor', '소문']] as const;
    filters.forEach(([filter, label], i) => {
      button(`tp-log-${filter}`, x + W - 98 + i * 44, y + 4, label, () => setLogFilter(filter), { on: logFilter === filter }, 42);
    });
  }
  if (activeTab === 'chronicle' && !watching()) {
    const views = [['village', '마을'], ['life', '내 인생']] as const;
    views.forEach(([view, label], i) => {
      button(`tp-chronicle-${view}`, x + W - 98 + i * 44, y + 4, label, () => setChronicleView(view), { on: chronicleView === view }, 42);
    });
  }
  if (showPortrait) drawPlayerPortraitBox(x + W - pSize - 10, y + 7, pSize);
  const textW = showPortrait ? W - 24 - pSize - 6 : W - 24;
  const bodyTop = y + 24 + (header ? header(x + 12, y + 24) + 2 : 0);
  const bodyBottom = y + H - 25;
  const per = Math.max(1, Math.floor((bodyBottom - bodyTop) / lineH(9)));
  // 쪽 나누기: 쪽 맨 위의 빈 줄은 버리고, [몸] 같은 머리말이 쪽 맨 아래에 홀로 남으면 다음 쪽으로 넘긴다
  const lines: string[] = [];
  for (const l of wrapAll(raw, textW)) {
    const row = lines.length % per;
    if (!l && row === 0) continue;
    if (per > 2 && row === per - 1 && /^\[[^\]]+\]$/.test(l)) lines.push('');
    lines.push(l);
  }
  const pages = Math.max(1, Math.ceil(lines.length / per));
  if (panel.page < 0 || panel.page >= pages) panel.page = fromTop ? 0 : pages - 1; // 기록은 마지막 쪽부터, 연대기는 맨 앞(최근)부터
  clipRect(x + 8, bodyTop - 1, textW + 6, bodyBottom - bodyTop + 1, () => {
    lines.slice(panel.page * per, panel.page * per + per).forEach((l, i) => {
      const ly = bodyTop + i * lineH(9);
      // [몸]·[소지품] 같은 머리말은 금빛으로 갈라 보이게 한다
      const head = /^\[[^\]]+\]/.exec(l)?.[0];
      if (!head) return text(l, x + 12, ly, 9, INK);
      text(head, x + 12, ly, 9, GOLD);
      text(l.slice(head.length), x + 12 + textWidth(head, 9), ly, 9, INK);
    });
  });
  const by = y + H - 22;
  const pageTxt = `${panel.page + 1}/${pages}`;
  text(pageTxt, x + 12, by + 4, 7, DIM);
  let bx = x + W - 10;
  const close = '닫기';
  bx -= textWidth(close) + 10;
  button('tp-close', bx, by, close, () => (panel.kind = null));
  bx -= 46;
  button('tp-next', bx, by, '다음', () => (panel.page = Math.min(pages - 1, panel.page + 1)), { disabled: panel.page >= pages - 1 }, 42);
  bx -= 46;
  button('tp-prev', bx, by, '이전', () => (panel.page = Math.max(0, panel.page - 1)), { disabled: panel.page <= 0 }, 42);
}

export function drawPanels() {
  if (!recordOpen()) placePortraitOverlay('record', null, 0, 0, 0, 0);
  if (storeOpen() || recordOpen() || limbShopOpen() || furnaceOpen() || (panel.kind !== 'menu' && panel.kind !== 'stats')) {
    placePortraitOverlay('menu', null, 0, 0, 0, 0);
  }
  if (storeOpen() || recordOpen() || limbShopOpen() || furnaceOpen() || panel.kind !== 'social') hideSocialPortraits();
  if (storeOpen() || recordOpen() || limbShopOpen() || furnaceOpen() || panel.kind !== 'bag') closeRelicCard();
  if (limbShopOpen()) return drawLimbShop();
  if (furnaceOpen()) {
    dimBehindPanel();
    return drawFurnace();
  }
  if (storeOpen()) return drawStore();
  if (recordOpen()) return drawRecordPanel();
  // 탭 달린 큰 창은 뒤 지도·HUD를 어둡게 덮어 글이 또렷하게 읽히게 한다
  if (panel.kind === 'stats' || panel.kind === 'social' || panel.kind === 'log' || panel.kind === 'chronicle' || panel.kind === 'life' || panel.kind === 'text' || panel.kind === 'bag') dimBehindPanel();
  if (panel.kind === 'menu') drawMenu();
  else if (panel.kind === 'objectives') drawObjectivePanel(objectiveView, closePanel);
  else if (panel.kind === 'bag') drawBag(() => (panel.kind = null), switchGrimTab);
  else if (panel.kind === 'social') drawSocial(panel, () => (panel.kind = null), switchGrimTab);
  else if (panel.kind === 'stats') drawTextPanel('내 정보', statsLines(), true, 'stats', false, drawGearStrip);
  else if (panel.kind === 'log') {
    const lines = logFilter === 'rumor' ? logLines.filter((l) => l.kind === 'rumor') : logLines;
    drawTextPanel('기록', lines.map((l) => l.t), false, 'log');
  }
  else if (panel.kind === 'chronicle' && chronicleView === 'life') drawTextPanel('내 인생', lifeLines(), false, 'chronicle');
  else if (panel.kind === 'chronicle') drawTextPanel('마을 연대기', villageLines(), false, 'chronicle', true);
  else if (panel.kind === 'life') drawTextPanel('살아온 날들', lifeLines(), false, undefined, true);
  else if (panel.kind === 'notes') drawTextPanel('수첩: 몸 바꾸기', noteLines());
  else if (panel.kind === 'text') drawTextPanel(textView.title, textView.lines, false, undefined, true);
}

/** 수첩 '변환' 쪽: 3장 수업에서 적은 줄 (prologue/ch3.ts note) + 방과 후에 고른 태그 */
function noteLines(): string[] {
  const lines = (P.notes ?? []).map((l) => `· ${l}`);
  if (P.tags?.length) lines.push('', `태그: ${P.tags.map((t) => `#${t}`).join(' ')}`);
  return lines;
}
