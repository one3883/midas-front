// 전투 출연진 화면 (battle.html?cast): cast.json의 대기 그림을 직업별로 세워 숨쉬는 모습으로 한눈에 본다.
// 한 사람을 누르면 그 사람이 주인공 자리에 서서 숲의 왕과 싸운다(battle.html?hero=<id>).
import { CAST, type CastEntry } from './cast';
import { castUrl } from './castArt';
import { fighterFor } from './fighters';

const JOBS_WITHOUT_ART: Record<string, string> = {
  sentry: '성벽 파수꾼',
  scholar: '학자',
  carrier: '운반꾼',
  artisan: '공방 장인',
  farmer: '농부',
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function card(c: CastEntry, i: number) {
  const url = castUrl(c.id);
  const tags = [c.gender === 'M' ? '남' : '여', c.flip ? '뒤집음' : '', c.check ?? ''].filter(Boolean);
  const hp = Object.values(fighterFor(c.job).parts).reduce((sum, [max]) => sum + max, 0);
  return `<a class="bt-cast-card" href="?hero=${encodeURIComponent(c.id)}">
      <div class="bt-cast-fig">
        ${url ? `<img alt="${esc(c.id)}" src="${url}" draggable="false" style="height:${Math.round(210 * (c.scale ?? 1))}px;animation-delay:${-((i * 0.37) % 1.9).toFixed(2)}s">` : '<i>그림 없음</i>'}
      </div>
      <b>${esc(c.id)}</b><small${c.check ? ' class="warn"' : ''}>${esc(tags.join(' · '))}</small>
      <small>체력 합 ${hp}</small>
    </a>`;
}

export function mountLineup(root: HTMLElement) {
  const jobs = [...new Set(CAST.map((c) => c.job))];
  let i = 0;
  const rows = jobs
    .map((job) => {
      const people = CAST.filter((c) => c.job === job);
      return `<section><h2>${esc(fighterFor(job).name)} <span>${people.length}</span></h2>
        <div class="bt-cast-row">${people.map((c) => card(c, i++)).join('')}</div></section>`;
    })
    .join('');
  const miss = Object.entries(JOBS_WITHOUT_ART).filter(([j]) => !CAST.some((c) => c.job === j)).map(([, name]) => name);
  root.innerHTML = `<div class="bt-lineup">
    <header><h1>전투 출연진 ${CAST.length}</h1>
      <p>누르면 그 사람이 주인공 자리에서 싸운다. 노란 글씨는 아직 확인하지 않은 것.</p>
      ${miss.length ? `<p class="warn">그림이 없는 직업: ${esc(miss.join(', '))}</p>` : ''}</header>
    ${rows}
  </div>`;
}
