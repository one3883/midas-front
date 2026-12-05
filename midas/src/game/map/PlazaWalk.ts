import Phaser from 'phaser';
import townXml from '../../../../등잔주-Tiled/등잔주-광장마을.tmx?raw';
import { P } from '../player/player';
import { resize } from '../render/screen';
import { personSprite } from '../render/sprites';

const number = (element: Element, key: string) => Number(element.getAttribute(key));

/** 편집용 TMX의 CSV 레이어를 Phaser의 Tiled 타일맵으로 읽는다. */
export class PlazaWalk extends Phaser.Scene {
  private readonly xml = new DOMParser().parseFromString(townXml, 'application/xml');
  private readonly spawn = this.xml.querySelector('object[name="주인공 집"]')!;
  private x = number(this.spawn, 'x');
  private y = number(this.spawn, 'y');
  private readonly mapWidth = number(this.xml.documentElement, 'width');
  private readonly mapHeight = number(this.xml.documentElement, 'height');
  private readonly size = number(this.xml.documentElement, 'tilewidth');
  private readonly blocked = new Uint8Array(this.mapWidth * this.mapHeight);
  private actor?: Phaser.GameObjects.Image;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private row = 0;
  private failed = false;

  constructor() { super('광장마을'); }

  preload() {
    this.load.on('loaderror', () => { this.failed = true; });
    for (const set of this.xml.querySelectorAll('tileset')) {
      const source = set.querySelector('image')!.getAttribute('source')!;
      const path = source.replace(/^\.\.\/Minifantasy-as\//, '');
      this.load.image(set.getAttribute('name')!, import.meta.env.BASE_URL + 'assets/minifantasy/plaza/' + path);
    }
  }

  create() {
    this.game.canvas.id = 'screen';
    this.game.canvas.setAttribute('aria-label', '등잔주 광장마을');
    const fit = () => resize(this.scale);
    fit();
    window.addEventListener('resize', fit);
    const hud = document.createElement('aside');
    hud.className = 'plaza-controls';
    const back = document.createElement('a');
    back.href = location.pathname;
    back.textContent = '시작 화면';
    hud.append(back, document.createTextNode(this.failed ? '마을 타일셋을 불러오지 못했어.' : '방향키 · WASD · 화면을 눌러 이동'));
    document.body.append(hud);
    this.events.once('shutdown', () => {
      hud.remove();
      window.removeEventListener('resize', fit);
    });
    if (this.failed) return;

    const tilesets = Array.from(this.xml.querySelectorAll('tileset'), s => ({
      name: s.getAttribute('name')!, firstgid: number(s, 'firstgid'), columns: number(s, 'columns'),
      tilecount: number(s, 'tilecount'), tilewidth: this.size, tileheight: this.size,
      image: s.querySelector('image')!.getAttribute('source'), margin: 0, spacing: 0,
      imagewidth: number(s.querySelector('image')!, 'width'), imageheight: number(s.querySelector('image')!, 'height'),
    }));
    const layers = Array.from(this.xml.querySelectorAll('layer'), l => {
      const name = l.getAttribute('name')!;
      const data = l.querySelector('data')!.textContent!.trim().split(',').map(Number);
      if (['미다스 강과 강기슭', '건물과 풍차', '울타리·우물·장터', '충돌'].includes(name)) {
        data.forEach((gid, i) => { if (gid) this.blocked[i] = 1; });
      }
      return { name, data, type: 'tilelayer', width: this.mapWidth, height: this.mapHeight,
        x: 0, y: 0, opacity: Number(l.getAttribute('opacity') ?? 1), visible: l.getAttribute('visible') !== '0' };
    });
    const data = { orientation: 'orthogonal', version: 1.1, renderorder: 'right-down',
      width: this.mapWidth, height: this.mapHeight, tilewidth: this.size, tileheight: this.size, tilesets, layers };
    this.cache.tilemap.add('plaza', { format: Phaser.Tilemaps.Formats.TILED_JSON, data });
    const map = this.make.tilemap({ key: 'plaza' });
    const sheets = tilesets.map(s => map.addTilesetImage(s.name, s.name)!);
    for (const layer of layers) map.createLayer(layer.name, sheets);
    this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels).setRoundPixels(true);
    this.keys = this.input.keyboard!.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D') as typeof this.keys;
    this.input.keyboard!.on('keydown-ESC', () => back.click());
    this.cameras.main.centerOn(this.x, this.y);
  }

  private canStand(x: number, y: number) {
    const col = Math.floor(x / this.size), row = Math.floor(y / this.size);
    return col >= 0 && row >= 0 && col < this.mapWidth && row < this.mapHeight && !this.blocked[row * this.mapWidth + col];
  }

  update(time: number, delta: number) {
    if (!this.keys) return;
    const k = this.keys;
    let dx = Number(k.RIGHT.isDown || k.D.isDown) - Number(k.LEFT.isDown || k.A.isDown);
    let dy = Number(k.DOWN.isDown || k.S.isDown) - Number(k.UP.isDown || k.W.isDown);
    const pointer = this.input.activePointer;
    if (!dx && !dy && pointer.isDown) {
      const target = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      dx = target.x - this.x;
      dy = target.y - this.y;
      if (Math.hypot(dx, dy) < 3) dx = dy = 0;
    }
    const length = Math.hypot(dx, dy);
    const oldX = this.x, oldY = this.y;
    if (length) {
      const step = Math.min(delta, 48) * 0.056 / length;
      if (this.canStand(this.x + dx * step, this.y)) this.x += dx * step;
      if (this.canStand(this.x, this.y + dy * step)) this.y += dy * step;
      this.row = (dy < 0 ? 2 : dy > 0 ? 0 : this.row & 2) + (dx < 0 ? 1 : dx > 0 ? 0 : this.row & 1);
    }
    this.cameras.main.centerOn(this.x, this.y);

    const anim = personSprite(P, true);
    if (!anim) return;
    if (!this.actor) {
      for (const [key, sheet] of [['idle', anim.idle], ['walk', anim.walk]] as const) {
        const texture = this.textures.addCanvas(key, sheet)!;
        for (let y = 0; y < sheet.height / 32; y++) for (let x = 0; x < sheet.width / 32; x++)
          texture.add(y + '-' + x, 0, x * 32, y * 32, 32, 32);
      }
      this.actor = this.add.image(this.x, this.y, 'idle').setOrigin((anim.cx + 0.5) / 32, (anim.foot + 1) / 32);
    }
    const moving = oldX !== this.x || oldY !== this.y;
    const frame = Math.floor(time / (moving ? 110 : 150)) % (moving ? anim.walkN : anim.idleN);
    this.actor.setTexture(moving ? 'walk' : 'idle', this.row + '-' + frame).setPosition(Math.round(this.x), Math.round(this.y));
  }
}
