// [내 정보]의 싸움 기술 창: 지금 무기의 일곱 기술 가운데 대열 전투에 들고 나갈 넷을 고른다 (docs/skill-choice-plan.md).
// 고르는 규칙과 저장(P.rowSkills)은 combat/rowDuel.ts에 있고, 여기는 그리기와 누르기만 한다.
// 적의 기술은 원작처럼 알려 주지 않는다. 누르면 바로 넣고 빼며, 마우스를 올려야 보이는 정보는 없다.

import { ARM_WAKE_COST } from '../battle-dd/roster';
import { T, skillCard } from '../battle-dd/words';
import { CB } from '../combat/combat';
import { duelOpen } from '../combat/duel';
import { ROW_SKILLS, resetRowSkills, rowLoadout, toggleRowSkill } from '../combat/rowDuel';
import { ITEM_NAMES } from '../player/inventory';
import { P } from '../player/player';
import { equippedIn } from '../rules/weapons';
import { playSfx } from './sfx';
import './skillPanel.css';

let panel: HTMLDialogElement | null = null;
export const skillPanelOpen = () => panel !== null;
export function closeSkillPanel() {
  const node = panel;
  panel = null;
  if (!node) return;
  node.close();
  node.remove();
}

function draw(box: HTMLDialogElement) {
  const { jobName, profile, picked, auto } = rowLoadout();
  const weapon = equippedIn(P, 'weapon');
  const full = picked.length >= ROW_SKILLS;
  const top = box.querySelector('.skill-list')?.scrollTop ?? 0;
  box.innerHTML = `<header><h2 id="skill-panel-title">싸움 기술</h2><p>${T(weapon ? ITEM_NAMES[weapon] ?? weapon : '빈손')} · ${T(jobName)}</p><button data-do="close">닫기</button></header>
    <div class="skill-list">${profile.skills.map((s) => {
      const on = picked.includes(s.id);
      return `<button data-skill="${s.id}" class="${on ? 'on' : ''}" aria-pressed="${on}" ${(on ? picked.length <= 1 : full) ? 'disabled' : ''}>${skillCard(s)}</button>`;
    }).join('')}</div>
    <footer><b>${picked.length}/${ROW_SKILLS}</b>${auto ? '<span>자동</span>' : ''}${P.arm ? `<span>오른팔 깨우기 · 배부름 ${ARM_WAKE_COST}</span>` : ''}<button data-do="auto" ${auto ? 'disabled' : ''}>자동으로 되돌리기</button></footer>`;
  box.querySelector('.skill-list')!.scrollTop = top;
}

export function openSkillPanel() {
  if (panel || CB || duelOpen() || typeof document === 'undefined') return;
  const box = document.createElement('dialog');
  box.className = 'skill-panel';
  box.setAttribute('aria-labelledby', 'skill-panel-title');
  draw(box);
  box.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest('button');
    if (!btn || btn.disabled) return;
    const { skill, do: what } = btn.dataset;
    if (what === 'close') { closeSkillPanel(); return; }
    if (what === 'auto') resetRowSkills();
    else if (!skill || !toggleRowSkill(skill)) return;
    playSfx('click');
    draw(box);
    // 다시 그려도 글쇠로 고르던 자리를 잃지 않는다
    box.querySelector<HTMLElement>(skill ? `[data-skill="${skill}"]` : '[data-do="close"]')?.focus();
  });
  box.addEventListener('cancel', (ev) => { ev.preventDefault(); closeSkillPanel(); });
  // 게임의 전역 키 입력으로 넘어가지 않게 한다
  box.addEventListener('keydown', (ev) => ev.stopPropagation());
  panel = box;
  document.body.append(box);
  box.showModal();
}
