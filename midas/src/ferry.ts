import Phaser from 'phaser';

const tile = 8;
const cols = 64;
const rows = 36;
const width = cols * tile;
const height = rows * tile;
const root = import.meta.env.BASE_URL + 'assets/minifantasy/';
const outfit = ['Human_paleskin', 'Trousers_blackleather', 'Shoes_brownleather', 'Shirt_white', 'Doublet_blue', 'HumanHair_PonyTail_black'];
const piers = [17, 42];
const stalls = [8, 23, 35, 51];
const bank = (x: number) => 18 + Math.floor(Math.sin(x / 8) * 1.8);
const onPier = (x: number, y: number) => piers.some(left => x >= left && x < left + 3 && y < 29);
function passable(x: number, y: number) {
  if (x < 0 || x >= cols || y < 0 || y >= rows) return false;
  if (y === 9 && stalls.some(left => x === left || x === left + 1)) return false;
  return y < bank(x) || onPier(x, y);
}

// 길을 누를 때 한 번 탐색한다. 잔교 사이를 오갈 때는 반드시 강둑을 거친다.
function route(start: number, goal: number) {
  const prev = new Int32Array(cols * rows).fill(-1);
  const queue = [start];
  prev[start] = start;
  for (let i = 0; i < queue.length && prev[goal] === -1; i++) {
    const from = queue[i], x = from % cols, y = Math.floor(from / cols);
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const to = ny * cols + nx;
      if (passable(nx, ny) && prev[to] === -1) {
        prev[to] = from;
        queue.push(to);
      }
    }
  }
  const steps: number[] = [];
  if (prev[goal] !== -1) for (let at = goal; at !== start; at = prev[at]) steps.push(at);
  return steps.reverse();
}

class Ferry extends Phaser.Scene {
  private cell = 14 * cols + 19;
  private destination = this.cell;
  private walking = false;
  private steps: number[] = [];
  private hero!: Phaser.GameObjects.Container;
  private layers: Phaser.GameObjects.Image[] = [];
  private marker!: Phaser.GameObjects.Rectangle;
  private row = 0;

  preload() {
    this.load.on('loaderror', () => {
      document.querySelector('#hint')!.textContent = '그림을 불러오지 못했어요. 새로고침해 주세요.';
    });
    for (const sheet of ['plains', 'towns', 'towns_props']) this.load.image(sheet, root + 'world/' + sheet + '.png');
    for (const pose of ['Idle', 'Walk']) {
      for (const part of outfit) this.load.spritesheet(pose + part, root + 'npc/' + pose + '/Minifantasy_NPCs' + pose + '_' + part + '.png', { frameWidth: 32, frameHeight: 32 });
    }
  }

  create() {
    // 정적인 지형과 배는 처음에 한 장만 그린다.
    const ground = this.textures.createCanvas('shoreline', width, height)!;
    const ctx = ground.context;
    const sheet = (key: string) => this.textures.get(key).getSourceImage() as HTMLImageElement;
    const plains = sheet('plains'), towns = sheet('towns'), props = sheet('towns_props');
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const px = x * tile, py = y * tile;
      const v = (x * 13 + y * 7 + (x ^ y)) % 3;
      if (y < bank(x)) {
        const dirt = y >= bank(x) - 4 || (y >= 9 && y <= 11);
        ctx.drawImage(plains, (dirt ? 56 : 8) + v * 8, 8, 8, 8, px, py, 8, 8);
      } else if (onPier(x, y)) {
        ctx.drawImage(towns, 8 + v * 8, 80, 8, 8, px, py, 8, 8);
      } else {
        ctx.fillStyle = y === bank(x) ? '#517e75' : '#336572';
        ctx.fillRect(px, py, 8, 8);
        if ((x * 7 + y * 11) % 5 === 0) {
          ctx.fillStyle = ['#609290', '#679895', '#558389'][v];
          ctx.fillRect(px + v, py + 3, 4, 1);
        }
      }
    }
    for (const x of stalls) ctx.drawImage(props, 107, 90, 18, 13, x * tile, 10 * tile - 13, 18, 13);
    for (const x of piers) {
      for (let y = 20; y < 29; y += 4) {
        for (const edge of [x * tile, (x + 3) * tile - 2]) {
          ctx.fillStyle = '#473b31'; ctx.fillRect(edge, y * tile, 2, 6);
          ctx.fillStyle = '#ccb77c'; ctx.fillRect(edge, y * tile, 2, 2);
        }
      }
      const bx = (x + 3) * tile + 2, by = 23 * tile;
      for (let i = 0; i < 28; i++) {
        const inset = Math.max(0, 4 - Math.min(i, 27 - i));
        ctx.fillStyle = '#493b32'; ctx.fillRect(bx + inset, by + i, 11 - 2 * inset, 1);
        ctx.fillStyle = '#bf9560'; ctx.fillRect(bx + inset + 1, by + i, 9 - 2 * inset, 1);
      }
      ctx.fillStyle = '#6a4c37';
      for (const seat of [7, 16, 22]) ctx.fillRect(bx + 1, by + seat, 9, 2);
    }
    ground.refresh();
    this.add.image(0, 0, 'shoreline').setOrigin(0);
    this.marker = this.add.rectangle(0, 0, tile - 2, tile - 2).setStrokeStyle(1, 0xffe699).setVisible(false);
    this.layers = outfit.map(part => this.add.image(0, -6, 'Idle' + part, 0));
    this.hero = this.add.container((this.cell % cols + .5) * tile, (Math.floor(this.cell / cols) + .5) * tile, this.layers);
    const camera = this.cameras.main;
    camera.setBounds(0, 0, width, height);
    const zoom = () => camera.setZoom(Math.max(this.scale.width / width, this.scale.height / height, Math.min(this.scale.width, this.scale.height) / 132));
    zoom();
    this.scale.on('resize', zoom);
    camera.startFollow(this.hero, true);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const point = camera.getWorldPoint(p.x, p.y);
      const x = Math.floor(point.x / tile), y = Math.floor(point.y / tile);
      if (!passable(x, y)) return;
      const goal = y * cols + x;
      this.steps = route(this.destination, goal);
      this.marker.setPosition((x + .5) * tile, (y + .5) * tile).setVisible(this.steps.length > 0);
    });
  }

  update(time: number, delta: number) {
    if (!this.walking && this.steps.length) {
      this.destination = this.steps.shift()!;
      const dx = this.destination % cols - this.cell % cols;
      const dy = Math.floor(this.destination / cols) - Math.floor(this.cell / cols);
      this.row = (dx < 0 || (dx === 0 && this.row % 2) ? 1 : 0) + (dy < 0 || (dy === 0 && this.row >= 2) ? 2 : 0);
      this.walking = true;
    }
    if (this.walking) {
      const x = (this.destination % cols + .5) * tile, y = (Math.floor(this.destination / cols) + .5) * tile;
      const dist = Math.hypot(x - this.hero.x, y - this.hero.y);
      const stride = 70 * Math.min(delta, 80) / 1000;
      if (dist <= stride) {
        this.hero.setPosition(x, y);
        this.cell = this.destination;
        this.walking = false;
        if (!this.steps.length) this.marker.setVisible(false);
      } else {
        this.hero.x += (x - this.hero.x) * stride / dist;
        this.hero.y += (y - this.hero.y) * stride / dist;
      }
    }
    const pose = this.walking || this.steps.length ? 'Walk' : 'Idle';
    const frames = this.textures.get(pose + outfit[0]).source[0].width / 32;
    const frame = this.row * frames + Math.floor(time / (pose === 'Walk' ? 95 : 260)) % frames;
    this.layers.forEach((part, i) => part.setTexture(pose + outfit[i], frame));
  }
}

new Phaser.Game({
  type: Phaser.AUTO, parent: 'shore', pixelArt: true, backgroundColor: '#336572',
  scale: { mode: Phaser.Scale.RESIZE }, fps: { target: 30, limit: 30 },
  audio: { noAudio: true }, scene: Ferry,
});
