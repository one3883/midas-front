// 전투 좌표는 그대로 두고, 화면에 그릴 때만 칸 단위로 몸을 움직인다.
type Point = { x: number; y: number };
export type AttackMotion = 'strike' | 'throw' | 'sweep' | 'spikes';
type Outcome = 'hit' | 'miss' | 'block';
type Weapon = 'sword' | 'dagger' | 'longsword' | 'spear' | 'shield';
// 저장된 대본 적의 공격에도 같은 이름이 들어 있다.
const weapons: Readonly<Partial<Record<string, Weapon>>> = {
  '베기': 'sword', '칼 베기': 'sword', '장검 베기': 'longsword',
  '단검': 'dagger', '단검 찌르기': 'dagger', '갑옷 틈 찌르기': 'dagger', '빛나는 부위 베기': 'dagger',
  '창 찌르기': 'spear', '방패 밀기': 'shield',
};
const TAU = Math.PI * 2;

interface Swing {
  kind: AttackMotion;
  actor: Point;
  origin: Point;
  aim: Point;
  angle: number;
  at: number;
  weapon?: Weapon;
}
interface Impact {
  target: Point;
  spot: Point;
  angle: number;
  outcome: Outcome;
  at: number;
}
let swing: Swing | undefined;
let impacts: Impact[] = [];

export function clearCombatEffects() {
  swing = undefined;
  impacts = [];
}

export function startSwing(kind: AttackMotion, actor: Point, aim: Point, attackName?: string) {
  const origin = { x: actor.x, y: actor.y };
  const angle = Math.atan2(aim.y - actor.y, aim.x - actor.x);
  const weapon = weapons[attackName ?? ''];
  swing = { kind, actor, origin, aim: { x: aim.x, y: aim.y }, angle, at: performance.now(), weapon };
  // 궤적이 그 칸에 닿을 때 판정한다. 휩쓸기는 고른 적부터 한 바퀴 돈다.
  return (target: Point) => {
    const dx = target.x - origin.x;
    const dy = target.y - origin.y;
    if (kind === 'sweep') return 90 + 180 * ((Math.atan2(dy, dx) - angle + TAU) % TAU) / TAU;
    if (kind === 'spikes') return 80 + 70 * Math.max(Math.abs(dx), Math.abs(dy));
    return kind === 'throw' ? 190 : 110;
  };
}

/** 무기를 쥔 손이 닿는 프레임을 기본 공격의 명중 시점(110ms)에 맞춘다. */
export function attackPose(actor: Point, now: number) {
  if (swing?.actor !== actor) return;
  const { weapon, origin, aim, at } = swing;
  const age = now - at;
  if (age >= 285) return;
  const frames = weapon === 'longsword' ? 6 : weapon === 'spear' ? 3 : 4;
  const contact = weapon === 'longsword' ? 3 : 2;
  const frame = age < 110 ? Math.floor(age / 110 * contact) : contact + Math.floor((age - 110) / 175 * (frames - contact));
  const dx = aim.x - origin.x, dy = aim.y - origin.y;
  const row = (dy < 0 ? 2 : 0) + (dx < 0 ? 1 : 0);
  // 창 시트만 오른쪽·왼쪽·아래·위 순서다.
  const weaponRow = weapon === 'spear' ? (Math.abs(dx) >= Math.abs(dy) ? Number(dx < 0) : dy > 0 ? 2 : 3) : row;
  return { weapon, frame, row, weaponRow, progress: age / 285 };
}

export function impact(actor: Point, target: Point, outcome: Outcome) {
  impacts.push({ target, spot: { x: target.x, y: target.y }, angle: Math.atan2(target.y - actor.y, target.x - actor.x), outcome, at: performance.now() });
}

export function combatPose(unit: Point, pos: Point, now: number): Point {
  let x = pos.x, y = pos.y;
  if (swing?.actor === unit) {
    const t = now - swing.at;
    // 살짝 몸을 당겼다가 내딛고 제자리로 돌아온다.
    const reach = swing.kind === 'strike' ? 0.42 : 0.16;
    const step = t < 55 ? -0.10 * t / 55 : t < 110 ? -0.10 + (reach + 0.10) * (t - 55) / 55 : reach * Math.max(0, 1 - (t - 110) / 145);
    x += Math.cos(swing.angle) * step;
    y += Math.sin(swing.angle) * step;
  }
  for (const fx of impacts) {
    const age = (now - fx.at) / 160;
    if (fx.target !== unit || age >= 1) continue;
    const angle = fx.angle + (fx.outcome === 'miss' ? Math.PI / 2 : 0);
    const amount = fx.outcome === 'miss' ? 0.35 : fx.outcome === 'block' ? 0.08 : 0.24;
    const kick = Math.sin(Math.PI * age) * amount;
    x += Math.cos(angle) * kick;
    y += Math.sin(angle) * kick;
  }
  return { x, y };
}

export function drawCombatEffects(g: CanvasRenderingContext2D, camX: number, camY: number, cell: number, now: number) {
  g.save();
  g.scale(cell, cell);
  g.translate(0.5 - camX, 0.4 - camY);
  if (swing) {
    const { kind, origin, aim, angle, at } = swing;
    const age = now - at;
    g.strokeStyle = '#ffe394';
    g.lineWidth = 0.14;
    if (kind === 'sweep' && age >= 90 && age < 310) {
      const head = Math.min(1, (age - 90) / 180) * TAU + angle;
      const tail = Math.max(0, (age - 135) / 180) * TAU + angle;
      g.beginPath();
      g.arc(origin.x, origin.y, 1.24, tail, head);
      g.lineTo(origin.x + 0.38 * Math.cos(head), origin.y + 0.38 * Math.sin(head));
      g.stroke();
    } else if (kind === 'spikes' && age >= 80 && age < 275) {
      const reach = Math.min(2, (age - 80) / 70);
      g.globalAlpha = Math.min(1, (275 - age) / 55);
      g.beginPath();
      // 반경 두 칸의 네모 테두리까지, 가시를 바깥으로 뻗는다.
      for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== 2) continue;
        g.moveTo(origin.x + dx * reach * 0.2, origin.y + dy * reach * 0.2);
        g.lineTo(origin.x + dx * reach / 2, origin.y + dy * reach / 2);
      }
      g.stroke();
    } else if (kind === 'throw' && age >= 55 && age < 190) {
      const t = (age - 55) / 135;
      const x = origin.x + (aim.x - origin.x) * t;
      const y = origin.y + (aim.y - origin.y) * t - 0.35 * Math.sin(Math.PI * t);
      g.fillStyle = '#dbccad';
      g.fillRect(x - 0.11, y - 0.11, 0.22, 0.22);
    }
    if (age >= 310) swing = undefined;
  }
  g.globalAlpha = 1;
  impacts = impacts.filter(fx => now - fx.at < 175);
  for (const fx of impacts) {
    if (fx.outcome === 'miss') continue;
    const t = (now - fx.at) / 175;
    g.fillStyle = fx.outcome === 'block' ? '#b6d8ec' : '#ffd8ac';
    g.globalAlpha = 1 - t;
    for (let i = 0; i < 4; i++) {
      const a = fx.angle + (i - 1.5) * 0.85;
      const r = 0.14 + 0.48 * t;
      g.fillRect(fx.spot.x + r * Math.cos(a), fx.spot.y + r * Math.sin(a), fx.outcome === 'block' ? 0.23 : 0.13, 0.12);
    }
  }
  g.restore();
}
