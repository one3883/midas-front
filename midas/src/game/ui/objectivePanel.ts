import { BASE_H, BASE_W } from '../render/screen';
import { nine } from './assets';
import { addHit } from './hits';
import { objectiveJournal } from './objective';
import { DIM, GOLD, INK, clip, lineH, text, wrap } from './text';
import { button } from './widgets';

export interface ObjectiveView {
  selection: string | null;
  listPage: number;
  detailPage: number;
}

const X = 6;
const Y = 4;
const LEFT = X + 12;
const PER_PAGE = 4;

export function drawObjectivePanel(view: ObjectiveView, close: () => void) {
  const width = BASE_W - 12;
  const height = BASE_H - 8;
  const bodyWidth = width - 24;
  const footer = BASE_H - 26;
  const journal = objectiveJournal();
  const goal = [journal.main, ...journal.side].find((g) => g.id === view.selection);
  const status = view.selection === 'status';
  addHit('goals-bg', 0, 0, BASE_W, BASE_H, () => {});
  nine('grimPanel', X, Y, width, height);

  function navigate(selection: string | null) {
    view.selection = selection;
    view.detailPage = 0;
  }

  function pagination(total: number, pageKey: 'listPage' | 'detailPage') {
    const page = Math.min(view[pageKey], total - 1);
    if (total > 1) {
      text(`${page + 1}/${total}`, LEFT + 58, footer + 4, 7, DIM);
      button('goals-prev', LEFT + 90, footer, '이전', () => { view[pageKey] = page - 1; }, { disabled: page === 0 }, 38);
      button('goals-next', LEFT + 132, footer, '다음', () => { view[pageKey] = page + 1; }, { disabled: page === total - 1 }, 38);
    }
    return page;
  }

  button('goals-close', X + width - 52, footer, '닫기', close, {}, 40);
  if (goal || status) {
    text(clip(goal?.title ?? '내 상황과 마을 소식', 11, bodyWidth), LEFT, Y + 8, 11, GOLD);
    button('goals-list', LEFT, footer, '목록', () => navigate(null), {}, 50);
    const body = goal ? ['다음 행동', goal.next, ...(goal.lines?.length ? ['', ...goal.lines] : []), ...(goal.detail ? ['', goal.detail] : [])] : [
      ...(journal.personal.length ? ['내 상황', ...journal.personal, ''] : []),
      '알고 있는 마을 소식', ...(journal.news.length ? journal.news : ['아직 들은 마을 소식이 없다.']),
    ];
    const lines = body.flatMap((line) => line ? wrap(line, 9, bodyWidth) : ['']);
    const top = Y + 30;
    const per = Math.floor((footer - top - 4) / lineH(9));
    const page = pagination(Math.max(1, Math.ceil(lines.length / per)), 'detailPage');
    lines.slice(page * per, (page + 1) * per).forEach((line, i) => text(line, LEFT, top + i * lineH(9), 9, INK));
    return;
  }

  text('목표', LEFT, Y + 8, 11, GOLD);
  text('메인 목표', LEFT, Y + 25, 7, GOLD);
  button('goals-main', LEFT, Y + 36, journal.main.title, () => navigate(journal.main.id), {}, bodyWidth);
  const preview = wrap(journal.main.next, 7, bodyWidth - 8);
  text(preview[0], LEFT + 4, Y + 53, 7, INK);
  if (preview.length > 1) text(clip(preview.slice(1).join(' '), 7, bodyWidth - 8), LEFT + 4, Y + 53 + lineH(7), 7, INK);

  text('서브 목표', LEFT, Y + 70, 7, GOLD);
  if (!journal.side.length) text('지금 할 수 있는 서브 목표가 없다.', LEFT + 4, Y + 87, 9, DIM);
  const page = pagination(Math.max(1, Math.ceil(journal.side.length / PER_PAGE)), 'listPage');
  journal.side.slice(page * PER_PAGE, (page + 1) * PER_PAGE).forEach((item, i) => {
    const label = item.urgent ? `급함 · ${item.title}` : item.title;
    button(`goals-${item.id}`, LEFT, Y + 81 + i * 17, label, () => navigate(item.id), { on: item.urgent }, bodyWidth);
  });
  button('goals-status', LEFT, footer, '상황', () => navigate('status'), {}, 50);
}
