// 개발자 보기 창을 연다 (개발 서버에서만). 고른 주민이 있으면 그 사람의 속, 없으면 연대기 전체.
// 글은 dev/inspect.ts가 만든다. 열 때 한 번 만들고, 그리는 동안에는 상태를 읽지도 바꾸지도 않는다.

import { G } from '../core/state';
import { inspectChronicle, inspectNpc } from '../dev/inspect';
import { isFoeUnit } from '../units/awareness';
import { openTextPanel } from './panels';

export const devViewEnabled = () => import.meta.env.DEV;

export function openDevView() {
  if (!devViewEnabled()) return;
  const u = G.sel;
  if (u && !isFoeUnit(u)) openTextPanel(`개발자 보기 · ${u.name}`, inspectNpc(u)); else openTextPanel('개발자 보기 · 연대기', inspectChronicle(120));
}
