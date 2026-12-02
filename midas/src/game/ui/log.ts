// 기록. 모든 글을 모아 두고(기록 창에서 다시 읽는다), 최근 것은 화면 왼쪽 아래에 잠깐 띄운다.

export interface LogLine {
  t: string;
  at: number; // 실제 시각 (ms), 잠깐 띄울 때 쓴다
}

/** 최근 300줄 */
export const logLines: LogLine[] = [];

export function log(t: string) {
  logLines.push({ t, at: performance.now() });
  if (logLines.length > 300) logLines.shift();
}
