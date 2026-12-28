// 전투 좌표는 그대로 두고, 화면에 그릴 때만 칸 단위로 몸을 움직인다.
type Point = { x: number; y: number };
export type AttackMotion = 'strike' | 'throw' | 'sweep' | 'spikes' | 'bow' | 'bolt' | 'cannon';
type Outcome = 'hit' | 'miss' | 'block';
type Weapon = 'sword' | 'dagger' | 'longsword' | 'spear' | 'shield' | 'bow';
// 저장된 대본 적의 공격에도 같은 이름이 들어 있다.
const weapons: Readonly<Partial<Record<string, Weapon>>> = {
  '베기': 'sword', '칼 베기': 'sword', '장검 베기': 'longsword',
  '단검': 'dagger', '단검 찌르기': 'dagger', '갑옷 틈 찌르기': 'dagger', '빛나는 부위 베기': 'dagger',
  '창 찌르기': 'spear', '방패 밀기': 'shield', '방패 치기': 'shield', '활 쏘기': 'bow',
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
    if (kind === 'bow') return 295;
    if (kind === 'bolt') return 170; // 석궁 의수: 곧고 빠른 쇠살
    if (kind === 'cannon') return 215; // 대포 의수: 쇠공이 닿는 순간 터진다
    return kind === 'throw' ? 190 : 110;
  };
}

/** 무기를 쥔 손이 닿는 프레임을 기본 공격의 명중 시점에 맞춘다. field = 전투 모드 밖의 휘두름도 본다 (옛 그림의 도적과 짐승) */
export function attackPose(actor: Point, now: number, field = false) {
  const hit = field ? fieldSwings.get(actor) : undefined;
  const shown = swing?.actor === actor ? swing : hit && { weapon: hit.weapon, origin: { x: 0, y: 0 }, aim: { x: hit.dx, y: hit.dy }, at: hit.at };
  if (!shown) return;
  const { weapon, origin, aim, at } = shown;
  const age = now - at;
  const dur = weapon === 'bow' ? 320 : 285;
  if (age >= dur) return;
  const dx = aim.x - origin.x, dy = aim.y - origin.y;
  const row = (dy < 0 ? 2 : 0) + (dx < 0 ? 1 : 0);
  if (weapon === 'bow') {
    const frame = age < 175 ? Math.floor((age / 175) * 5) : 5 + Math.floor(((age - 175) / 145) * 3);
    const weaponRow = Math.abs(dx) >= Math.abs(dy) ? Number(dx < 0) : dy > 0 ? 2 : 3;
    return { weapon, frame: Math.min(7, frame), row, weaponRow, progress: age / dur };
  }
  const frames = weapon === 'longsword' ? 6 : weapon === 'spear' ? 3 : 4;
  const contact = weapon === 'longsword' ? 3 : 2;
  const frame = age < 110 ? Math.floor(age / 110 * contact) : contact + Math.floor((age - 110) / 175 * (frames - contact));
  // 창 시트만 오른쪽·왼쪽·아래·위 순서다.
  const weaponRow = weapon === 'spear' ? (Math.abs(dx) >= Math.abs(dy) ? Number(dx < 0) : dy > 0 ? 2 : 3) : row;
  return { weapon, frame, row, weaponRow, progress: age / dur };
}

// ───────── 지도 위 싸움 (전투 모드 밖): 주민과 도적이 한 번 휘두른다 ─────────
/** 한 번 휘두르는 데 걸리는 시간 (ms). 다음 턴(1초) 전에 끝난다 */
const FIELD_SWING_MS = 640;
const fieldSwings = new WeakMap<object, { at: number; dx: number; dy: number; weapon?: Weapon }>();
/** actor가 방금 target을 쳤다. 화면에 그리려고 적어 둘 뿐이라 저장하지 않고 규칙도 읽지 않는다 */
export function startFieldSwing(actor: Point, target: Point, weapon?: Weapon) {
  fieldSwings.set(actor, { at: performance.now(), dx: target.x - actor.x, dy: target.y - actor.y, weapon });
}
/** 지금 휘두르는 중이면 얼마나 나아갔고(0~1) 어느 쪽인지 */
export function fieldSwingOf(actor: object, now: number): { phase: number; dx: number; dy: number } | undefined {
  const hit = fieldSwings.get(actor), age = hit ? now - hit.at : -1;
  return hit && age >= 0 && age < FIELD_SWING_MS ? { phase: age / FIELD_SWING_MS, dx: hit.dx, dy: hit.dy } : undefined;
}

/** 지도 위 싸움에서 맞은 사람·짐승의 번쩍임과 타격 그림. 휘두른 손이 닿는 때에 맞춰 조금 늦게 뜬다 */
const fieldHits = new WeakMap<object, number>();
export const startFieldHit = (target: object) => { fieldHits.set(target, performance.now() + 220); };
/** 맞은 뒤 얼마나 지났나 (0~1, 0.3초) */
export function fieldHitOf(u: object, now: number): number | undefined {
  const at = fieldHits.get(u), t = at === undefined ? -1 : (now - at) / 300;
  return t >= 0 && t < 1 ? t : undefined;
}

// ───────── 번쩍임: 숙련자·뒤틀린 자·순례자·오른팔이 한순간에 변환할 때 (58번) ─────────
// 재질 빛깔의 고리가 퍼지고, 빛살 여덟 줄이 튀었다 사라진다 (0.45초). 전투 밖(순례자 모습 바꾸기)에서도 그린다
interface Burst {
  at: number;
  unit: Point; // 따라가며 그린다 (분사 돌진처럼 몸이 옮겨 가도)
  c: number[];
  onlyInView?: boolean;
}
let bursts: Burst[] = [];
const BURST_MS = 450;

export function burst(unit: Point, c: number[], onlyInView?: boolean) {
  bursts.push({ at: performance.now(), unit, c, onlyInView });
}

// ───────── 분사 꼬리: 분사 돌진이 지나간 줄에 하늘빛이 잠깐 남는다 ─────────
// 출발점 쪽부터 먼저 사그라든다 (0.7초)
interface Trail {
  at: number;
  from: Point;
  to: Point;
  c: number[];
}
let trails: Trail[] = [];
const TRAIL_MS = 700;

export function trail(from: Point, to: Point, c: number[]) {
  trails.push({ at: performance.now(), from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, c });
}

function drawTrails(g: CanvasRenderingContext2D, now: number) {
  trails = trails.filter((t) => now - t.at < TRAIL_MS);
  for (const tr of trails) {
    const age = (now - tr.at) / TRAIL_MS;
    const [r, gr, bl] = tr.c.map((v) => v | 0);
    const n = Math.max(Math.abs(tr.to.x - tr.from.x), Math.abs(tr.to.y - tr.from.y));
    for (let k = 0; k <= n; k++) {
      const p = n ? k / n : 1; // 0 = 출발, 1 = 도착
      const a = Math.max(0, 1 - age * 1.6 + p * 0.6); // 출발 쪽이 먼저 꺼진다
      if (a <= 0) continue;
      const x = tr.from.x + ((tr.to.x - tr.from.x) * k) / (n || 1);
      const y = tr.from.y + ((tr.to.y - tr.from.y) * k) / (n || 1);
      const w = 0.25 + 0.35 * p * (1 - age); // 도착 쪽이 굵다
      g.fillStyle = `rgba(${r},${gr},${bl},${0.7 * Math.min(1, a)})`;
      g.fillRect(x - w / 2, y - w / 2, w, w);
      // 흩날리는 하늘빛 알갱이
      g.fillStyle = `rgba(255,255,255,${0.6 * Math.min(1, a)})`;
      const s = Math.sin(k * 12.9898 + tr.at) * 0.3;
      g.fillRect(x + s, y - s * 0.7 - age * 0.4, 0.08, 0.08);
    }
  }
}

export function drawBursts(g: CanvasRenderingContext2D, camX: number, camY: number, cell: number, now: number, visible: (p: Point) => boolean) {
  bursts = bursts.filter((b) => now - b.at < BURST_MS);
  if (!bursts.length && !trails.length) return;
  g.save();
  g.scale(cell, cell);
  g.translate(0.5 - camX, 0.5 - camY);
  g.globalCompositeOperation = 'lighter';
  drawTrails(g, now);
  for (const b of bursts) {
    if (b.onlyInView && !visible(b.unit)) continue;
    const t = (now - b.at) / BURST_MS;
    const [r, gr, bl] = b.c.map((v) => v | 0);
    const { x, y } = b.unit;
    // 몸에 번지는 섬광
    g.fillStyle = `rgba(${r},${gr},${bl},${0.55 * (1 - t)})`;
    g.fillRect(x - 0.5, y - 0.5, 1, 1);
    // 퍼지는 고리
    g.strokeStyle = `rgba(${r},${gr},${bl},${0.9 * (1 - t)})`;
    g.lineWidth = 0.1;
    g.beginPath();
    g.arc(x, y, 0.3 + 1.1 * t, 0, TAU);
    g.stroke();
    // 빛살 여덟 줄
    g.strokeStyle = `rgba(255,255,255,${0.8 * (1 - t)})`;
    g.lineWidth = 0.07;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8 + 0.2;
      g.moveTo(x + Math.cos(a) * (0.35 + 0.5 * t), y + Math.sin(a) * (0.35 + 0.5 * t));
      g.lineTo(x + Math.cos(a) * (0.6 + 0.9 * t), y + Math.sin(a) * (0.6 + 0.9 * t));
    }
    g.stroke();
  }
  g.restore();
}

export function impact(actor: Point, target: Point, outcome: Outcome) {
  impacts.push({ target, spot: { x: target.x, y: target.y }, angle: Math.atan2(target.y - actor.y, target.x - actor.x), outcome, at: performance.now() });
}

export function combatPose(unit: Point, pos: Point, now: number): Point {
  let x = pos.x, y = pos.y;
  if (swing?.actor === unit) {
    const t = now - swing.at;
    // 살짝 몸을 당겼다가 내딛고 제자리로 돌아온다. 활은 당길 때만 살짝 물러선다.
    const reach = swing.kind === 'strike' ? 0.42 : swing.kind === 'bow' ? 0 : 0.16;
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

export function drawCombatEffects(g: CanvasRenderingContext2D, camX: number, camY: number, cell: number, now: number, arrowImg?: HTMLImageElement) {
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
    } else if (kind === 'bolt' && age >= 60 && age < 170) {
      // 석궁 의수: 거의 휘지 않고 곧게 날아가는 쇠살 (짙은 자루 + 밝은 쇠 촉)
      const t = (age - 60) / 110;
      const x = origin.x + (aim.x - origin.x) * t;
      const y = origin.y + (aim.y - origin.y) * t;
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.fillStyle = '#3a2c22';
      g.fillRect(-0.45, -0.045, 0.7, 0.09);
      g.fillStyle = '#d2dae6';
      g.fillRect(0.25, -0.08, 0.2, 0.16);
      g.restore();
    } else if (kind === 'cannon' && age < 330) {
      // 대포 의수: 포구 섬광 → 쇠공 → 맞은 자리 둘레 한 칸까지 번지는 폭발
      if (age < 90) {
        g.globalAlpha = 1 - age / 90;
        g.fillStyle = '#ffd070';
        g.beginPath();
        g.arc(origin.x + Math.cos(angle) * 0.6, origin.y + Math.sin(angle) * 0.6, 0.35 + age / 300, 0, TAU);
        g.fill();
        g.globalAlpha = 1;
      }
      if (age >= 40 && age < 215) {
        const t = (age - 40) / 175;
        const x = origin.x + (aim.x - origin.x) * t;
        const y = origin.y + (aim.y - origin.y) * t - 0.25 * Math.sin(Math.PI * t);
        g.fillStyle = '#26221e';
        g.beginPath();
        g.arc(x, y, 0.16, 0, TAU);
        g.fill();
      }
      if (age >= 215) {
        const t = (age - 215) / 115;
        g.globalAlpha = 1 - t;
        g.fillStyle = '#ff9a3a';
        g.beginPath();
        g.arc(aim.x, aim.y, 0.4 + t * 1.1, 0, TAU);
        g.fill();
        g.strokeStyle = '#fff0b0';
        g.lineWidth = 0.12;
        g.stroke();
        g.globalAlpha = 1;
      }
    } else if (kind === 'bow' && age >= 175 && age < 310) {
      const t = (age - 175) / 135;
      const x = origin.x + (aim.x - origin.x) * t;
      const y = origin.y + (aim.y - origin.y) * t - 0.12 * Math.sin(Math.PI * t);
      if (arrowImg) {
        g.save();
        g.translate(x, y);
        g.rotate(angle);
        g.drawImage(arrowImg, 64, 32, 32, 32, -1.35, -1.94, 4, 4);
        g.restore();
      } else {
        g.save();
        g.translate(x, y);
        g.rotate(angle);
        g.fillStyle = '#ffe394';
        g.fillRect(-0.35, -0.05, 0.7, 0.1);
        g.restore();
      }
    }
    if (age >= (kind === 'bow' ? 320 : kind === 'cannon' ? 330 : 310)) swing = undefined;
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
