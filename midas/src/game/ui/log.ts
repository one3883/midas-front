// 기록 창에는 모든 줄을 모아 두고, 상단 알림에는 최근 알림 대상만 잠깐 띄운다.

export type LogKind = 'info' | 'chatter' | 'rumor';

export interface LogLine {
  t: string;
  at: number; // 실제 시각 (ms), 잠깐 띄울 때 쓴다
  kind?: LogKind;
}

/** 최근 300줄 */
export const logLines: LogLine[] = [];

export function log(t: string, kind: LogKind = 'info') {
  logLines.push({ t, at: performance.now(), kind });
  if (logLines.length > 300) logLines.shift();
}

export function toastLines(lines: readonly LogLine[], now: number): LogLine[] {
  return lines.filter((line) => line.kind !== 'chatter' && now - line.at < 4500).slice(-2);
}
