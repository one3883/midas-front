// [내 정보]의 싸움 기술 창: 지금 무기의 일곱 기술 가운데 대열 전투에 들고 나갈 넷과,
// 함께 다니는 사람들이 서는 순서를 고른다 (docs/skill-choice-plan.md).
// 고르는 규칙과 저장(P.rowSkills·P.rowOrder)은 combat/rowDuel.ts에 있고, 여기는 그리기와 누르기만 한다.
// 적의 기술은 원작처럼 알려 주지 않는다. 누르면 바로 넣고 빼며, 마우스를 올려야 보이는 정보는 없다.

import { ARM_SKILL_COST } from '../battle-dd/roster';
import { T, skillCard } from '../battle-dd/words';
import { CB, canFight, isCompanion } from '../combat/combat';
import { MAX_MATES, duelOpen } from '../combat/duel';
import { ROW_SKILLS, resetRowOrder, resetRowSkills, rowLoadout, rowParty, swapRow, toggleRowSkill } from '../combat/rowDuel';
import { G } from '../core/state';
import { P } from '../player/player';
import { ARM_JOB, expLine, jobGrowth } from '../rules/experience';
import { gearItemName } from '../rules/gearStages';
import { readyWeapon } from '../rules/weapons';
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

/** 함께 싸울 동료. 우연히 곁에 있던 주민은 주인공이 자리를 정하지 못한다 */
export const company = () => G.npcs.filter((n) => isCompanion(n) && canFight(n)).slice(0, MAX_MATES);

/** 서는 순서. 싸움 화면처럼 적이 오른쪽이라, 맨 앞(1번 칸)을 오른쪽 끝에 둔다 */
function orderRow(): string {
  const party = rowParty(company());
  if (party.length < 2) return '';
  const cells = party.map((x, i) => `${i + 1 < party.length ? `<button data-swap="${i}" aria-label="${T(party[i + 1].name)}, ${T(x.name)} 자리 바꾸기">⇄</button>` : ''}<span class="stand"><i>${i + 1}</i>${T(x.name)}<small>경험 ${x.level}</small></span>`).reverse().join('');
  return `<div class="skill-order"><b>서는 순서</b><div>${cells}<em>앞 →</em></div>${P.rowOrder ? '<button data-do="order">자동으로 서기</button>' : '<small>자동</small>'}</div>`;
}

function draw(box: HTMLDialogElement) {
  const { jobName, profile, picked, auto, locked } = rowLoadout(company());
  const weapon = readyWeapon(P);
  const full = picked.length >= ROW_SKILLS;
  const top = box.querySelector('.skill-list')?.scrollTop ?? 0;
  box.innerHTML = `<header><h2 id="skill-panel-title">싸움 기술</h2><p>${T(weapon ? gearItemName(P, weapon) : '빈손')} · ${T(jobName)}</p><button data-do="close">닫기</button></header>${orderRow()}
    <div class="skill-list">${profile.skills.map((s) => {
      const on = picked.includes(s.id), at = locked[s.id];
      return `<button data-skill="${s.id}" class="${on ? 'on' : ''}" aria-pressed="${on}" ${(at || (on ? picked.length <= 1 : full)) ? 'disabled' : ''}>${at ? `<em class="lock">경험 ${at}단계에 배운다</em>` : ''}${skillCard(s)}</button>`;
    }).join('')}</div>
    <footer><b>${picked.length}/${ROW_SKILLS}</b>${auto ? '<span>자동</span>' : ''}${P.arm ? `<span>오른팔 경험 ${expLine(jobGrowth(P, ARM_JOB))} · 기술마다 배부름 ${ARM_SKILL_COST}</span>` : ''}<button data-do="auto" ${auto ? 'disabled' : ''}>자동으로 되돌리기</button></footer>`;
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
    const { skill, swap, do: what } = btn.dataset;
    if (what === 'close') { closeSkillPanel(); return; }
    if (what === 'auto') resetRowSkills();
    else if (what === 'order') resetRowOrder();
    else if (swap) swapRow(company(), Number(swap));
    else if (!skill || !toggleRowSkill(skill, company())) return;
    playSfx('click');
    draw(box);
    // 다시 그려도 글쇠로 고르던 자리를 잃지 않는다
    box.querySelector<HTMLElement>(skill ? `[data-skill="${skill}"]` : swap ? `[data-swap="${swap}"]` : '[data-do="close"]')?.focus();
  });
  box.addEventListener('cancel', (ev) => { ev.preventDefault(); closeSkillPanel(); });
  // 게임의 전역 키 입력으로 넘어가지 않게 한다
  box.addEventListener('keydown', (ev) => ev.stopPropagation());
  panel = box;
  document.body.append(box);
  box.showModal();
}
