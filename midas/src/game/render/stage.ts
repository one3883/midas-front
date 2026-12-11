import type Phaser from 'phaser';
import { dayOf, seasonOf, type Season } from '../core/time';
import { I, OUTDOOR_H, structBid } from '../map/map';
import { W, H, tileSize, layers, tilesets } from '../map/town';
import { buildOverheadMap, type OverheadMap } from './overhead';
import { recolorSeason } from './seasons';
import { LAKE_SHEET, LAKE_SHEET_URL, lakeTileIds, lakeTileset, secondFrame } from './lakeTiles';
import { BASE_W, BASE_H, cam, uiCanvas } from './screen';

const SEASONAL_SETS = new Set([
  'Minifantasy_ForgottenPlainsTiles',
  'Minifantasy_ForgottenPlainsProps',
  '숲과 꽃밭',
  'Minifantasy_FarmTileset',
  LAKE_SHEET,
]);
const SEASONAL_FULL_ENV = new Set(['Minifantasy_ForgottenPlainsTiles', LAKE_SHEET]);
const WATER_LAYER = '미다스 강과 강기슭';
/** 생성기가 계절마다 따로 그려 둔 아틀라스(남서 구릉·남동 숲·고원 나무집). 원본 파일이 가을이고, 나머지 계절은 같은 폴더의 -spring/-summer/-winter 파일이다 */
const SWAP_PREFIX = '계절 ';
const SWAP_SUFFIX: Record<Season, string> = { 봄: '-spring', 여름: '-summer', 가을: '', 겨울: '-winter' };
const swapKey = (name: string, season: Season) => SWAP_SUFFIX[season] ? name + SWAP_SUFFIX[season] : name;
const LAKE_WAVE_MS = 400; // 호수 물결 두 장을 번갈아 보이는 간격

export function preloadTown(scene: Phaser.Scene) {
  for (const set of tilesets) {
    const url = import.meta.env.BASE_URL + 'assets/minifantasy/plaza/' + set.image.replace('../Minifantasy-as/', '');
    scene.load.image(set.name, url);
    if (!set.name.startsWith(SWAP_PREFIX)) continue;
    for (const season of ['봄', '여름', '겨울'] as Season[]) scene.load.image(swapKey(set.name, season), url.replace(/\.png$/, SWAP_SUFFIX[season] + '.png'));
  }
  scene.load.image(LAKE_SHEET, import.meta.env.BASE_URL + LAKE_SHEET_URL); // 호수 바닥 (render/lakeTiles.ts)
}

type Source = HTMLCanvasElement | HTMLImageElement;
type CachedTexture = { texture: Phaser.Textures.Texture; used: number };

/** 등잔주 한 장면의 타일맵, 움직이는 그림, 화면에 고정된 픽셀 UI. */
class VillageStage {
  private readonly tiles: Phaser.Tilemaps.TilemapLayer[];
  private readonly pictures: Phaser.GameObjects.Image[] = [];
  private readonly textures = new Map<Source, CachedTexture>();
  private textureId = 0;
  private frame = 0;
  private used = 0;
  private readonly colors = new Map<number, HTMLCanvasElement>();
  private readonly hud: Phaser.Textures.CanvasTexture;
  private readonly hudImage: Phaser.GameObjects.Image;
  private readonly scene: Phaser.Scene;

  private readonly blends: typeof Phaser.BlendModes;
  private readonly map: Phaser.Tilemaps.Tilemap;
  private readonly seasonTextures = new Map<string, Phaser.Textures.Texture>();
  private appliedSeason: Season | null = null;
  private readonly lakeCells: [number, number, number][] = []; // 호수 칸 (x, y, 첫째 물결 장 gid)
  private readonly waterLayer: Phaser.Tilemaps.TilemapLayer | null;
  private lakeWave = 0;
  private readonly overhead: OverheadMap;
  private readonly tsByGid: Phaser.Tilemaps.Tileset[];
  private curDepth = 0.01;

  constructor(scene: Phaser.Scene, blends: typeof Phaser.BlendModes) {
    this.blends = blends;
    this.scene = scene;
    // 호수 칸은 물 레이어의 밋밋한 물 대신 Aquatic Adventures 물 타일로 바꿔 깐다 (render/lakeTiles.ts)
    const lakeGid = Math.max(...tilesets.map(t => t.firstgid + t.tilecount));
    const lakeIds = lakeTileIds();
    // '경작지' 레이어는 칸 판정(map.ts fields)에만 쓰고 그리지 않는다. 밭은 게임이 Farm 밭 타일로 그린다 (render/ground.ts farmFieldImg)
    const shown = layers.filter(l => l.visible && l.name !== '경작지').map(l => l.name !== WATER_LAYER ? l
      : { ...l, data: l.data.map((g, i) => lakeIds[i] >= 0 ? lakeGid + lakeIds[i] : g) });
    lakeIds.forEach((id, i) => { if (id >= 0) this.lakeCells.push([i % W, (i / W) | 0, lakeGid + id]); });
    const data = { width: W, height: H, tilewidth: tileSize, tileheight: tileSize, orientation: 'orthogonal',
      version: 1.1, renderorder: 'right-down', layers: shown, tilesets: [...tilesets, lakeTileset(lakeGid)] };
    scene.cache.tilemap.add('town', { format: 1, data });
    const map = scene.make.tilemap({ key: 'town', insertNull: true });
    this.map = map;
    const sheets = data.tilesets.map(s => map.addTilesetImage(s.name, s.name)!);
    this.tiles = data.layers.map((l, index) => map.createLayer(l.name, sheets)!.setDepth(index - data.layers.length));
    this.waterLayer = this.tiles[data.layers.findIndex(l => l.name === WATER_LAYER)] ?? null;
    this.tsByGid = [...map.tilesets].sort((a, b) => b.firstgid - a.firstgid);
    this.overhead = buildOverheadMap();
    // 나무 우듬지·건물 지붕·장터 천막은 정적 레이어에서 빼고 Y-정렬 전경으로 그린다
    for (const [layerName, cells] of this.overhead.removedByLayer) {
      const l = this.tiles[data.layers.findIndex((x) => x.name === layerName)];
      if (!l) continue;
      for (const idx of cells) l.removeTileAt(idx % W, (idx / W) | 0, true, false);
    }
    this.hud = scene.textures.addCanvas('village-ui', uiCanvas)!;
    this.hudImage = scene.add.image(0, 0, this.hud).setOrigin(0).setScrollFactor(0).setDepth(1);
    this.applySeason(seasonOf(dayOf()));
  }

  private applySeason(season: Season) {
    if (this.appliedSeason === season) return;
    this.appliedSeason = season;
    for (const ts of this.map.tilesets) {
      if (ts.name.startsWith(SWAP_PREFIX)) {
        const key = swapKey(ts.name, season);
        if (this.scene.textures.exists(key)) ts.setImage(this.scene.textures.get(key));
        continue;
      }
      if (!SEASONAL_SETS.has(ts.name)) continue;
      const cacheKey = `season|${season}|${ts.name}`;
      let tex = this.seasonTextures.get(cacheKey);
      if (!tex) {
        const baseImg = this.scene.textures.get(ts.name)?.getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
        if (!baseImg) continue;
        const recolored = recolorSeason(baseImg, season, SEASONAL_FULL_ENV.has(ts.name));
        tex = this.scene.textures.addCanvas(cacheKey, recolored) ?? undefined;
        if (tex) this.seasonTextures.set(cacheKey, tex);
      }
      if (tex) ts.setImage(tex);
    }
  }

  /** 호수 물결: 두 장을 번갈아 보인다 */
  private waveLake() {
    const wave = Math.floor(performance.now() / LAKE_WAVE_MS) % 2;
    if (wave === this.lakeWave || !this.waterLayer) return;
    this.lakeWave = wave;
    for (const [x, y, gid] of this.lakeCells) {
      const t = this.waterLayer.getTileAt(x, y);
      if (t) t.index = wave ? secondFrame(gid) : gid;
    }
  }

  setDepth(depth: number) {
    this.curDepth = depth;
  }

  private tilesetFor(gid: number): Phaser.Tilemaps.Tileset | undefined {
    for (const ts of this.tsByGid) if (gid >= ts.firstgid) return ts;
    return undefined;
  }

  /** 화면에 보이는 우듬지·건물·울타리 타일을 기준 y(baseY) 깊이로 그린다 */
  drawOverhead(camX: number, camY: number, cols: number, rows: number, S: number, inside: number, tintOf: (i: number) => number, skipBid = -1) {
    const startX = Math.max(0, camX - 2);
    const endX = Math.min(W - 1, camX + cols + 2);
    const startY = Math.max(0, camY - 2);
    const endY = Math.min(H - 1, camY + rows + 7);
    for (let y = startY; y <= endY; y++) {
      for (let x = startX; x <= endX; x++) {
        const i = I(x, y);
        const list = this.overhead.byCell[i];
        if (!list) continue;
        const tint = tintOf(i);
        const wx = x * S;
        const wy = y * S;
        for (const ot of list) {
          if (ot.isStruct && y < OUTDOOR_H && ((inside >= 0 && structBid[i] === inside) || (skipBid >= 0 && structBid[i] === skipBid))) continue;
          const ts = this.tilesetFor(ot.gid);
          const tex = ts?.image;
          if (!ts || !tex) continue;
          const local = ot.gid - ts.firstgid;
          const frame = String(local);
          if (!tex.has(frame)) {
            const imgW = tex.source[0]?.width ?? 0;
            const colsTs = Math.max(1, ts.columns || Math.floor(imgW / tileSize));
            tex.add(frame, 0, (local % colsTs) * tileSize, Math.floor(local / colsTs) * tileSize, tileSize, tileSize);
          }
          let image = this.pictures[this.used++];
          if (!image) this.pictures.push(image = this.scene.add.image(0, 0, tex.key, frame));
          image.setTexture(tex.key, frame).setVisible(true).setOrigin(0).setRotation(0).setFlip(false, false)
            .setPosition(wx, wy).setDisplaySize(S, S)
            .setBlendMode('NORMAL').setAlpha(1).setTint(tint)
            .setDepth(0.1 + ot.baseY * 0.001 + ot.layerOrder * 0.00001);
        }
      }
    }
  }

  begin() {
    this.applySeason(seasonOf(dayOf()));
    this.waveLake();
    this.curDepth = 0.01;
    this.used = 0;
    this.frame++;
    this.hud.setSize(BASE_W, BASE_H);
    this.hudImage.setSizeToFrame();
    this.tiles.forEach(layer => layer.setScale(cam.zoom));
    this.scene.cameras.main.setScroll(cam.camX * cam.cell + cam.ox, cam.camY * cam.cell + cam.oy);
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
      .setBlendMode('NORMAL').setAlpha(1).setTint(0xffffff).setDepth(this.curDepth);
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
    const blend = add ? this.blends.ADD : this.blends.NORMAL;
    const previous = this.pictures[this.used - 1];
    // 가로로 붙은 같은 농도의 밤 그림자는 한 장으로 늘린다.
    if (previous && previous.texture.getSourceImage() === pixel && previous.alpha === alpha && previous.blendMode === blend
      && previous.depth === this.curDepth
      && previous.y === cam.camY * cam.cell + y && previous.x + previous.displayWidth === cam.camX * cam.cell + x) {
      previous.displayWidth += size;
      return;
    }
    this.image(pixel, x, y, size, size).setAlpha(alpha).setBlendMode(blend);
  }

  finish() {
    for (let i = this.used; i < this.pictures.length && this.pictures[i].visible; i++) this.pictures[i].setVisible(false);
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
export function createStage(scene: Phaser.Scene, blends: typeof Phaser.BlendModes) {
  stage = new VillageStage(scene, blends);
}
