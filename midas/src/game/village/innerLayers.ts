// 속사정 세 겹 (설계: docs/npc-ai.md "속사정 세 겹").
// 깊이 아는 이웃(village/confidants.ts)만 갖는다. 인연 25·45·70을 넘고 둘만 있을 때 말을 걸면 한 겹씩 털어놓는다.
//   1겹 버릇 → 2겹 상처 → 3겹 비밀(주인공이 이 사람을 해칠 수 있는 것). 3겹 뒤에 [지켜 준다]·[돕는다]·[발설한다]를 고른다.
// 누구에게 어떤 틀이 붙는지는 저장하지 않고 id로 계산한다 (hash01). 진행 상태만 life.rels[-1]에 남는다.
// 대사는 data/dialogue/secrets.json (Gemini 담당, docs/gemini-dialogue-handoff.md 2장 B).

import secretData from '../../../data/dialogue/secrets.json';
import { fill, J } from '../core/korean';
import { chance, hash01, rpick } from '../core/random';
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { Npc, NpcRel } from '../core/types';
import { B, bidA, I } from '../map/map';
import { cheb } from '../map/path';
import { P } from '../player/player';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { plainMat } from '../rules/materials';
import { family, MATS } from '../units/people';
import { addBond } from '../units/relations';
import { isConfidant } from './confidants';
import { ensureNpcRel, recordPlayerBond } from './lifeStories';
import { rumor } from './rumor';
import { secretForHouse } from './secrets';

interface SceneLine {
  who: 'npc' | 'player' | '나레이션';
  text: string;
}
interface LayerEntry {
  id: string;
  tags: string[];
  scene: SceneLine[];
  label: string;
}
type SecretKindName = 'hiddenTest' | 'runawayGold' | 'illegalStage2' | 'pillarFamilyWrong' | 'kinHidden';
interface SecretEntry extends LayerEntry {
  kind: SecretKindName;
  after: {
    keep: { scene: SceneLine[]; laterLines: string[] };
    help: { choice: string; scene: SceneLine[]; laterLines: string[] };
    betray: { scene: SceneLine[]; rumor: string };
  };
}
const DATA = secretData as unknown as { habits: LayerEntry[]; wounds: LayerEntry[]; secrets: SecretEntry[] };

/** 겹마다 열리는 인연 */
export const LAYER_BOND = [0, 25, 45, 70] as const;
/** 둘만 있다고 보는 거리: 이 안에 깨어 있는 다른 사람이 없어야 한다 */
const PRIVATE_RANGE = 5;

const STONE = ['화강암', '모래', '진흙', '석회석', '이끼 낀 돌', '점토', '소금'];
const UNKNOWN_MAT = '심판관도 몰랐다는 무언가';

/**
 * 틀의 tags가 이 사람에게 맞는가 (목록: docs/gemini-dialogue-handoff.md 2장 B).
 * outsiderBorn(다른 주 출신)은 따로 기록이 없어서 id로 정한다: 다섯에 한 명꼴, 판마다 같다.
 */
function hasTag(n: Npc, tag: string): boolean {
  if (tag.startsWith('job:')) return n.job === tag.slice(4);
  const kids = n.home ? family(n.home).filter((m) => m !== n && (m.job === '학생')) : [];
  switch (tag) {
    case 'male': return n.gender === 'M';
    case 'female': return n.gender === 'F';
    case 'matPrecious': return /^(금|은)/.test(n.mat);
    case 'matUnknown': return plainMat(n.mat) === UNKNOWN_MAT;
    case 'matStone': return STONE.includes(plainMat(n.mat));
    case 'matUseless': return MATS.includes(plainMat(n.mat)) && plainMat(n.mat) !== UNKNOWN_MAT;
    case 'poor': return n.home?.tier === '중하' || n.home?.tier === '하';
    case 'rich': return n.home?.tier === '최상' || n.home?.tier === '상';
    case 'student': return n.job === '학생';
    case 'parent': return n.job !== '학생' && kids.length > 0;
    case 'outsiderBorn': return hash01(n.id, 8, 89) < 0.2;
    default: return false;
  }
}
const fits = (n: Npc, e: LayerEntry) => e.tags.every((t) => hasTag(n, t));

/** 맞는 틀 가운데 하나를 id로 고른다. 조건이 붙은 틀(사연이 더 구체적인 것)을 먼저 본다 */
function pickEntry<T extends LayerEntry>(n: Npc, list: T[], salt: number): T {
  const tagged = list.filter((e) => e.tags.length && fits(n, e));
  const open = list.filter((e) => !e.tags.length);
  const pool = tagged.length && hash01(n.id, salt, 91) < 0.7 ? tagged : open.length ? open : list;
  return pool[Math.floor(hash01(n.id, salt, 89) * pool.length)];
}

/** 3겹 비밀. 뒤틀린 식구를 실제로 숨기고 있는 사람은 그 일을 털어놓는다 (village/secrets.ts) */
function pickSecret(n: Npc): { entry: SecretEntry; who?: string } {
  const hidden = secretForHouse(n.home);
  if (hidden?.kind === 'twistedKin' && hidden.culpritId === n.id && hidden.hiddenName) {
    const kin = DATA.secrets.filter((e) => e.kind === 'kinHidden');
    if (kin.length) return { entry: kin[Math.floor(hash01(n.id, 3, 89) * kin.length)], who: hidden.hiddenName };
  }
  return { entry: pickEntry(n, DATA.secrets.filter((e) => e.kind !== 'kinHidden'), 3) };
}

function relOf(n: Npc): NpcRel | null {
  return ensureNpcRel(n, -1, P.name);
}
const byId = (id?: string) => DATA.secrets.find((e) => e.id === id);

/** 주인공과 이 사람 말고 깨어 있는 사람이 가까이 없고, 그 사람 집 안이거나 밤이다 */
export function isPrivateWith(n: Npc): boolean {
  if (G.npcs.some((m) => m !== n && m.key !== 'sleep' && cheb(m, P) <= PRIVATE_RANGE)) return false;
  const inHome = n.home && bidA[I(P.x, P.y)] === B.indexOf(n.home);
  const h = hourOf();
  return !!inHome || h >= 20 || h < 5;
}

export interface LayerState {
  next: number; // 다음에 털어놓을 겹 (0이면 없음)
  ok: boolean; // 지금 들을 수 있다
  reason?: string; // 못 듣는 까닭 (버튼에 보인다)
}

/** 대화 메뉴에 [속사정을 듣는다]를 띄울지 */
export function layerState(n: Npc): LayerState {
  if (!isConfidant(n) || n.fugitive) return { next: 0, ok: false };
  const rel = relOf(n);
  if (!rel || rel.secretChoice === 'betray') return { next: 0, ok: false };
  const next = (rel.layer ?? 0) + 1;
  if (next > 3 || (n.bond ?? 0) < LAYER_BOND[next]) return { next: 0, ok: false };
  if (rel.layerDay === dayOf()) return { next, ok: false, reason: '오늘은 이미 속 이야기를 했다' };
  if (!isPrivateWith(n)) return { next, ok: false, reason: '여기선 말하기 어려운 눈치다. 둘만 있을 때' };
  return { next, ok: true };
}

function playScene(n: Npc, lines: SceneLine[], vars: Record<string, string>) {
  for (const l of lines) say(l.who === 'npc' ? n : l.who === 'player' ? P : '나레이션', fill(l.text, vars));
}
function varsOf(n: Npc, rel: NpcRel): Record<string, string> {
  return { name: n.name, mat: plainMat(n.mat), job: n.job, player: P.name, who: rel.secretWho ?? '' };
}

/** 다음 겹을 털어놓는다. 3겹이면 끝에 무엇을 할지 고른다 */
export function revealNextLayer(n: Npc) {
  const st = layerState(n);
  const rel = relOf(n);
  if (!st.ok || !rel) return;
  const d = dayOf();
  rel.layerDay = d;
  rel.layer = st.next;
  addBond(n, 3);
  if (st.next === 1 || st.next === 2) {
    const e = st.next === 1 ? pickEntry(n, DATA.habits, 1) : pickEntry(n, DATA.wounds, 2);
    playScene(n, e.scene, varsOf(n, rel));
    recordPlayerBond(n, `${J(P.name, '에게', '에게')} 아무한테도 안 한 이야기를 했다: ${fill(e.label, varsOf(n, rel))}`);
    return;
  }
  const { entry, who } = pickSecret(n);
  rel.secretId = entry.id;
  rel.secretWho = who;
  const vars = varsOf(n, rel);
  playScene(n, entry.scene, vars);
  choose(
    `${J(n.name, '이', '가')} 네 얼굴을 본다. 이 이야기를 들은 사람은 너뿐이다.`,
    [
      { label: '지켜 준다', fn: () => chooseSecret(n, 'keep') },
      { label: entry.after.help.choice, fn: () => chooseSecret(n, 'help') },
      { label: '발설한다', fn: () => chooseSecret(n, 'betray') },
    ],
    n,
  );
}

/** 비밀을 들은 뒤 고른 것. 발설하면 인연이 크게 깎이고 식구도 등을 돌린다 */
export function chooseSecret(n: Npc, choice: 'keep' | 'help' | 'betray') {
  const rel = relOf(n);
  const e = byId(rel?.secretId);
  if (!rel || !e) return;
  rel.secretChoice = choice;
  const vars = varsOf(n, rel);
  const label = fill(e.label, vars);
  if (choice === 'keep') {
    addBond(n, 5);
    playScene(n, e.after.keep.scene, vars);
    recordPlayerBond(n, `${J(P.name, '이', '가')} 내 비밀을 지켜 주기로 했다: ${label}`);
  } else if (choice === 'help') {
    addBond(n, 10);
    playScene(n, e.after.help.scene, vars);
    recordPlayerBond(n, `${J(P.name, '이', '가')} 내 비밀을 함께 짊어졌다: ${label}`, undefined, true);
  } else {
    addBond(n, -40);
    if (n.home) for (const m of family(n.home)) if (m !== n) addBond(m, -20);
    rumor(fill(e.after.betray.rumor, vars));
    // 숨긴 뒤틀린 식구 이야기가 퍼지면 여관 소문 단서가 된다 (village/secrets.ts 수사)
    const hidden = e.kind === 'kinHidden' ? secretForHouse(n.home) : undefined;
    if (hidden && !hidden.clues.includes('inn')) hidden.clues.push('inn');
    recordPlayerBond(n, `${J(P.name, '이', '가')} 내 비밀을 마을에 퍼뜨렸다: ${label}`);
    log(`${n.name}의 비밀이 여관에서 돌기 시작한다.`);
  }
}

/** 발설한 뒤 처음 마주쳤을 때 장면 (한 번만). 보여 줬으면 true */
export function playBetrayScene(n: Npc): boolean {
  const rel = n.life?.rels?.[-1];
  if (rel?.secretChoice !== 'betray' || rel.betrayShown) return false;
  const e = byId(rel.secretId);
  rel.betrayShown = true;
  if (!e) return false;
  playScene(n, e.after.betray.scene, varsOf(n, rel));
  return true;
}

/** 비밀을 지켜 준 사이에서, 둘만 있을 때 가끔 은근히 건드리는 말 (units/dialogue.ts talkLine) */
export function secretLaterLine(n: Npc): string | null {
  const rel = n.life?.rels?.[-1];
  if (!rel || (rel.secretChoice !== 'keep' && rel.secretChoice !== 'help')) return null;
  const e = byId(rel.secretId);
  if (!e || !chance(0.3) || !isPrivateWith(n)) return null;
  return fill(rpick(e.after[rel.secretChoice].laterLines), varsOf(n, rel));
}

/** 인물 기록 [나만 아는 것] 줄들. 소문에는 없는, 주인공만 들은 것 */
export function knownSecretLines(n: Npc): string[] {
  const rel = n.life?.rels?.[-1];
  const layer = rel?.layer ?? 0;
  if (!rel || !layer) return [];
  const vars = varsOf(n, rel);
  const out = [fill(pickEntry(n, DATA.habits, 1).label, vars)];
  if (layer >= 2) out.push(fill(pickEntry(n, DATA.wounds, 2).label, vars));
  const e = layer >= 3 ? byId(rel.secretId) : undefined;
  if (e) out.push(fill(e.label, vars) + (rel.secretChoice === 'betray' ? ' (내가 퍼뜨렸다)' : rel.secretChoice === 'help' ? ' (돕기로 했다)' : ''));
  return out.map((t) => `[나만 아는 것] ${t}`);
}
