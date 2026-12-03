import Phaser from 'phaser';
import { G } from '../core/state';
import { W, H, tile } from '../map/map';
import { RIVER } from '../map/tiles';
import { groundImg } from './ground';
import { hsl, rgb } from './pixels';
import { BASE_W, BASE_H, TILE, cam, uiCanvas } from './screen';

type Source = HTMLCanvasElement | HTMLImageElement;
type CachedTexture = { texture: Phaser.Textures.Texture; used: number };

/** 등잔주 한 장면의 타일맵, 움직이는 그림, 화면에 고정된 픽셀 UI. */
class VillageStage {
  private readonly terrain: Phaser.Textures.CanvasTexture;
  private readonly tiles: Phaser.Tilemaps.TilemapLayer;
  private readonly previous: (Source | number | undefined)[] = [];
  private terrainChanged = false;
  private readonly pictures: Phaser.GameObjects.Image[] = [];
  private readonly textures = new Map<Source, CachedTexture>();
  private textureId = 0;
  private frame = 0;
  private used = 0;
  private readonly colors = new Map<number, HTMLCanvasElement>();
  private readonly hud: Phaser.Textures.CanvasTexture;
  private readonly hudImage: Phaser.GameObjects.Image;
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.terrain = scene.textures.createCanvas('village-ground', W * TILE, H * TILE)!;
    const data = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => y * W + x));
    const map = scene.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
    const tileset = map.addTilesetImage('ground', this.terrain.key, TILE, TILE, 0, 0, 0)!;
    this.tiles = map.createLayer(0, tileset)!.setDepth(-1);
    this.hud = scene.textures.addCanvas('village-ui', uiCanvas)!;
    this.hudImage = scene.add.image(0, 0, this.hud).setOrigin(0).setScrollFactor(0).setDepth(1);
  }

  begin() {
    this.used = 0;
    this.frame++;
    this.hud.setSize(BASE_W, BASE_H);
    this.hudImage.setSizeToFrame();
    this.tiles.setScale(cam.zoom);
    this.scene.cameras.main.setScroll(cam.camX * cam.cell + cam.ox, cam.camY * cam.cell + cam.oy);
  }

  ground(x: number, y: number, i: number) {
    const surface = tile[i] === RIVER ? G.tick : groundImg(i);
    if (surface === this.previous[i]) return;
    this.previous[i] = surface;
    this.terrainChanged = true;
    const g = this.terrain.context;
    const px = x * TILE, py = y * TILE;
    if (typeof surface !== 'number') {
      g.clearRect(px, py, TILE, TILE);
      g.drawImage(surface, px, py, TILE, TILE);
      return;
    }
    g.fillStyle = rgb(hsl((x * 23 + y * 17 + G.tick * 9) % 360, 72, 52));
    g.fillRect(px, py, TILE, TILE);
    const o = (G.tick + x * 5 + y * 3) % 10;
    g.fillStyle = 'rgba(255,255,255,.28)';
    g.fillRect(px + o % 6, py + (y * 5 + x * 3) % 6 + 1, 2, 1);
    g.fillStyle = 'rgba(0,0,0,.18)';
    g.fillRect(px + (o + 4) % 7, py + (y * 7 + x) % 6 + 1, 2, 1);
  }

  image(source: Source, x: number, y: number, w: number, h: number, sx = 0, sy = 0, sw = source.width, sh = source.height) {
    let cached = this.textures.get(source);
    if (!cached) {
      const key = 'village-' + this.textureId++;
      const texture = source instanceof HTMLCanvasElement
        ? this.scene.textures.addCanvas(key, source)!
        : this.scene.textures.addImage(key, source)!;
      this.textures.set(source, cached = { texture, used: this.frame });
    }
    cached.used = this.frame;
    const texture = cached.texture;
    let frame = '__BASE';
    if (sx || sy || sw !== source.width || sh !== source.height) {
      frame = [sx, sy, sw, sh].join(',');
      if (!texture.has(frame)) texture.add(frame, 0, sx, sy, sw, sh);
    }
    let image = this.pictures[this.used++];
    if (!image) this.pictures.push(image = this.scene.add.image(0, 0, texture, frame));
    image.setTexture(texture.key, frame).setVisible(true).setOrigin(0).setRotation(0).setFlip(false, false)
      .setPosition(cam.camX * cam.cell + x, cam.camY * cam.cell + y).setDisplaySize(w, h)
      .setBlendMode(Phaser.BlendModes.NORMAL).setAlpha(1);
    return image;
  }

  shade(color: number, alpha: number, x: number, y: number, size: number, add = false) {
    let pixel = this.colors.get(color);
    if (!pixel) {
      pixel = document.createElement('canvas');
      pixel.width = pixel.height = 1;
      const g = pixel.getContext('2d')!;
      g.fillStyle = '#' + color.toString(16).padStart(6, '0');
      g.fillRect(0, 0, 1, 1);
      this.colors.set(color, pixel);
    }
    const blend = add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL;
    const previous = this.pictures[this.used - 1];
    // 가로로 붙은 같은 농도의 밤 그림자는 한 장으로 늘린다.
    if (previous && previous.texture.getSourceImage() === pixel && previous.alpha === alpha && previous.blendMode === blend
      && previous.y === cam.camY * cam.cell + y && previous.x + previous.displayWidth === cam.camX * cam.cell + x) {
      previous.displayWidth += size;
      return;
    }
    this.image(pixel, x, y, size, size).setAlpha(alpha).setBlendMode(blend);
  }

  finish() {
    for (let i = this.used; i < this.pictures.length && this.pictures[i].visible; i++) this.pictures[i].setVisible(false);
    if (this.terrainChanged) this.terrain.refresh();
    this.terrainChanged = false;
    this.hud.refresh();
    // 옛 저장을 불러오거나 주민이 떠난 뒤에도 시트가 GPU에 계속 쌓이지 않게 한다.
    if (this.frame % 900 === 0) {
      for (const [source, entry] of this.textures) {
        if (this.frame - entry.used < 900) continue;
        this.scene.textures.remove(entry.texture.key);
        this.textures.delete(source);
      }
    }
  }
}

export let stage: VillageStage;
export function createStage(scene: Phaser.Scene) {
  stage = new VillageStage(scene);
}
