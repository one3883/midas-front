// 기록 창에는 모든 줄을 모아 둔다. 화면 위에 잠깐 스치는 것은 둘뿐이다 (2026-12-28 사용자 결정):
//   1) 누가 주인공에게 건넨 말과 함께 걷는 사람들의 말 (speak)
//   2) 주인공이 방금 한 행동의 결과 ("가방이 가득 찼다"). 싸움 중에는 싸움의 글
// 마을에서 저절로 일어난 일(세계 턴 안에서 적은 줄)은 화면에 띄우지 않고 기록 창과 연대기에만 남긴다.

export type LogKind = 'info' | 'chatter' | 'rumor' | 'talk';

export interface LogLine {
  t: string;
  at: number; // 실제 시각 (ms), 잠깐 띄울 때 쓴다
  kind?: LogKind;
  /** 세계 턴 안에서 적은 줄: 화면에 띄우지 않는다 */
  quiet?: true;
}

/** 최근 300줄 */
export const logLines: LogLine[] = [];
/** 화면에 스치는 말. 아직 뜰 때가 안 된 대답도 들어 있다 */
export const spoken: LogLine[] = [];

/** 화면에 떠 있는 시간 (ms) */
const NOTE_MS = 4500;
export const TALK_MS = 6000;

let hush = 0;
/** 세계가 저절로 흐르는 동안 부른다. 안에서 적은 줄은 화면에 뜨지 않는다 (world.ts) */
export function quietly<T>(fn: () => T): T {
  hush++;
  try {
    return fn();
  } finally {
    hush--;
  }
}

export function log(t: string, kind: LogKind = 'info') {
  logLines.push({ t, at: performance.now(), kind, ...(hush ? { quiet: true as const } : {}) });
  if (logLines.length > 300) logLines.shift();
}

/** 누가 소리 내어 한 말을 화면에 띄운다. wait = 이만큼 뒤에 뜬다(대답). record가 false면 기록 창에는 적지 않는다(소문 줄로 이미 남은 말) */
export function speak(name: string, text: string, wait = 0, record = true) {
  const t = `${name}: “${text}”`;
  if (record) log(t, 'talk');
  spoken.push({ t, at: performance.now() + wait, kind: 'talk' });
  if (spoken.length > 4) spoken.shift();
}

/** 지금 화면에 띄울 줄 (오래된 것부터 둘까지). 말이 있으면 말이 먼저다 */
export function toastLines(lines: readonly LogLine[], now: number, talk: readonly LogLine[] = []): LogLine[] {
  const heard = talk.filter((l) => now >= l.at && now - l.at < TALK_MS).slice(-2);
  const notes = lines.filter((l) => (l.kind ?? 'info') === 'info' && !l.quiet && now - l.at < NOTE_MS).slice(-2);
  return [...notes.slice(heard.length), ...heard].sort((a, b) => a.at - b.at);
}
