import type Phaser from 'phaser';
import { dayOf, seasonOf, type Season } from '../core/time';
import { I, OUTDOOR_H, structBid } from '../map/map';
import { W, H, tileSize, layers, tilesets } from '../map/town';
import { manaHides } from './mana';
import { buildOverheadMap, type OverheadMap, drawOrderDepth } from './overhead';
import { recolorSeason } from './seasons';
import { SNOW_SETS, calmGround, snowOver } from './seasonLook';
import { LAKE_SHEET, LAKE_SHEET_URL, lakeTileIds, lakeTileset, secondFrame } from './lakeTiles';
import { BASE_W, BASE_H, DENSITY, cam, uiCanvas } from './screen';
import { litPixels, windowCells } from './windows';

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
/** 그림자를 드리우는 것의 자리 (칸 단위, round면 타원) */
export type StandShadow = { x: number; y: number; w: number; h: number; round: boolean };
type CachedTexture = { texture: Phaser.Textures.Texture; used: number };

/** 등잔주 한 장면의 타일맵, 움직이는 그림, 화면에 고정된 픽셀 UI. */
export class VillageStage {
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
  /** 땅만 색을 낮춘 타일셋의 원래 그림. 나무·지붕(전경)은 이 그림으로 그린다 (seasonLook.ts) */
  private readonly vividSets = new Map<string, Phaser.Textures.Texture>();
  private readonly lakeCells: [number, number, number][] = []; // 호수 칸 (x, y, 첫째 물결 장 gid)
  private readonly waterLayer: Phaser.Tilemaps.TilemapLayer | null;
  private lakeWave = 0;
  private readonly overhead: OverheadMap;
  private readonly tsByGid: Phaser.Tilemaps.Tileset[];
  private curDepth = 0.01;
  /** 이어서 그릴 그림의 색조. 사람을 그리는 동안만 밤빛으로 바꾼다 (render.ts) */
  tint = 0xffffff;
  private readonly litTiles = new Map<number, HTMLCanvasElement | null>();
  private readonly setPixels = new Map<string, ImageData>();
  private readonly lightMaps = new Map<string, { canvas: HTMLCanvasElement; texture: Phaser.Textures.CanvasTexture; image: Phaser.GameObjects.Image; pixels: ImageData; sent: boolean }>();
  private readonly halos = new Map<number, HTMLCanvasElement>();
  private foot?: HTMLCanvasElement;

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
    this.findWindows();
    this.applySeason(seasonOf(dayOf()));
  }

  /** 건물마다 바깥 창문이 어느 칸에 있는지 한 번 찾아 둔다 */
  private findWindows() {
    windowCells.clear();
    for (let i = 0; i < W * OUTDOOR_H; i++) {
      const bid = structBid[i];
      if (bid < 0 || !this.overhead.byCell[i]?.some(t => t.isStruct && this.litTile(t.gid))) continue;
      const cells = windowCells.get(bid) ?? [];
      cells.push([i % W, (i / W) | 0]);
      windowCells.set(bid, cells);
    }
  }

  /** 타일 하나에서 창문 유리만 불빛으로 칠한 조각 (유리가 없으면 null) */
  private litTile(gid: number): HTMLCanvasElement | null {
    const known = this.litTiles.get(gid);
    if (known !== undefined) return known;
    let lit: HTMLCanvasElement | null = null;
    const ts = this.tilesetFor(gid);
    const source = ts && !ts.name.startsWith(SWAP_PREFIX) ? ts.image?.getSourceImage() as Source | undefined : undefined;
    if (ts && source) {
      let pixels = this.setPixels.get(ts.name);
      if (!pixels) {
        const c = document.createElement('canvas');
        c.width = source.width;
        c.height = source.height;
        const g = c.getContext('2d', { willReadFrequently: true })!;
        g.drawImage(source, 0, 0);
        this.setPixels.set(ts.name, pixels = g.getImageData(0, 0, c.width, c.height));
      }
      const local = gid - ts.firstgid;
      const sx = (local % ts.columns) * tileSize, sy = Math.floor(local / ts.columns) * tileSize;
      const cell = new Uint8ClampedArray(tileSize * tileSize * 4);
      for (let y = 0; y < tileSize; y++) {
        const from = ((sy + y) * pixels.width + sx) * 4;
        cell.set(pixels.data.subarray(from, from + tileSize * 4), y * tileSize * 4);
      }
      const out = litPixels(cell);
      if (out) {
        lit = document.createElement('canvas');
        lit.width = lit.height = tileSize;
        const image = new ImageData(tileSize, tileSize);
        image.data.set(out);
        lit.getContext('2d')!.putImageData(image, 0, 0);
      }
    }
    this.litTiles.set(gid, lit);
    return lit;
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
    // 계절 그림이 없는 타일셋은 겨울에만 눈을 덮고, 다른 계절에는 원래 그림으로 되돌린다
    for (const ts of this.map.tilesets) {
      if (!SNOW_SETS.includes(ts.name) || !this.scene.textures.exists(ts.name)) continue;
      const plain = this.scene.textures.get(ts.name);
      const key = `snow|${ts.name}`;
      if (season === '겨울' && !this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, snowOver(plain.getSourceImage() as Source, ts.name, this.indoorPixels(ts)));
      ts.setImage(season === '겨울' ? this.scene.textures.get(key) : plain);
    }
    this.vividSets.clear();
    for (const ts of this.map.tilesets) {
      if (!ts.image || !(ts.name.startsWith(SWAP_PREFIX) || SEASONAL_SETS.has(ts.name))) continue;
      const cached = (kind: string, make: () => HTMLCanvasElement) => {
        const key = `${kind}|${season}|${ts.name}`;
        const tex = this.seasonTextures.get(key) ?? this.scene.textures.addCanvas(key, make()) ?? undefined;
        if (tex) this.seasonTextures.set(key, tex);
        return tex;
      };
      const vivid = ts.image;
      const calm = cached('calm', () => calmGround(vivid.getSourceImage() as Source, season));
      if (!calm) continue;
      this.vividSets.set(ts.name, vivid);
      ts.setImage(calm);
    }
  }

  /** 실내 방(지도 아래쪽)에 깔린 타일의 픽셀인가. 바깥과 같은 타일셋을 쓰므로 방 안에 눈이 쌓이지 않게 가른다 */
  private indoorPixels(ts: Phaser.Tilemaps.Tileset): (x: number, y: number) => boolean {
    const ids = new Set<number>();
    for (const l of layers) for (let i = W * OUTDOOR_H; i < l.data.length; i++) {
      const id = (l.data[i] & 0x1fffffff) - ts.firstgid;
      if (id >= 0 && id < ts.total) ids.add(id);
    }
    return (x, y) => ids.has(Math.floor(y / tileSize) * ts.columns + Math.floor(x / tileSize));
  }

  private readonly solidCells = new Map<number, boolean>();
  /** 전경 칸에 정말 그림이 있는가. 큰 나무 자리에는 칸만 막는 빈 타일이 깔려 있어 그림자를 만들면 안 된다 */
  private castsShadow(i: number, list: readonly { gid: number }[]): boolean {
    let solid = this.solidCells.get(i);
    if (solid === undefined) {
      solid = list.some(t => !this.isBlank(t.gid));
      this.solidCells.set(i, solid);
    }
    return solid;
  }

  private isBlank(gid: number): boolean {
    const ts = this.tilesetFor(gid);
    if (!ts?.image) return true;
    const local = gid - ts.firstgid;
    const c = document.createElement('canvas');
    c.width = c.height = tileSize;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(ts.image.getSourceImage() as Source, (local % ts.columns) * tileSize, Math.floor(local / ts.columns) * tileSize, tileSize, tileSize, 0, 0, tileSize, tileSize);
    const d = g.getImageData(0, 0, tileSize, tileSize).data;
    for (let k = 3; k < d.length; k += 4) if (d[k]) return false;
    return true;
  }

  /** 건물·나무가 땅에 드리우는 그림자. 전경 타일이 있는 칸을 반 칸 단위로 칠해 해 반대쪽으로 밀고 부드럽게 늘린다.
   *  standing = 타일이 아니라 그림으로 세우는 나무·축사의 그림자 자리 */
  castShadows(camX: number, camY: number, cols: number, rows: number, S: number, dx: number, dy: number, alpha: number, standing: readonly StandShadow[]) {
    this.setDepth(0.01); // 그림자는 늘 땅에 깔린다. 앞서 그린 번개·빗방울의 깊이를 물려받으면 건물 위로 올라온다
    if (alpha <= 0.01) return;
    const pad = 4, w = (cols + pad * 2) * 2, h = (rows + pad * 2) * 2;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const cx = camX - pad + (x >> 1), cy = camY - pad + (y >> 1);
      if (cx < 0 || cy < 0 || cx >= W || cy >= OUTDOOR_H) continue;
      const list = this.overhead.byCell[I(cx, cy)];
      if (!list || manaHides(I(cx, cy)) || !this.castsShadow(I(cx, cy), list)) continue;
      const p = (y * w + x) * 4;
      data[p] = 38;
      data[p + 1] = 22;
      data[p + 2] = 48;
      data[p + 3] = Math.round(255 * alpha * (list.some(t => t.isStruct) ? 1 : 0.7));
    }
    for (const { x: tx, y: ty, w: tw, h: th, round } of standing) {
      const cx = (tx + tw / 2 - camX + pad) * 2, cy = (ty + th / 2 - camY + pad) * 2;
      for (let y = Math.max(0, Math.floor(cy - th)); y < Math.min(h, cy + th); y++) for (let x = Math.max(0, Math.floor(cx - tw)); x < Math.min(w, cx + tw); x++) {
        if (round && ((x + 0.5 - cx) / tw) ** 2 + ((y + 0.5 - cy) / th) ** 2 > 1) continue;
        const p = (y * w + x) * 4;
        data[p] = 38;
        data[p + 1] = 22;
        data[p + 2] = 48;
        data[p + 3] = Math.max(data[p + 3], Math.round(255 * alpha * 0.7)); // 새 그림에는 옅은 그늘이 이미 그려져 있어 조금 묽게 덮는다
      }
    }
    this.lightLayer('shadow', data, w, h, Math.round((dx - pad) * S), Math.round((dy - pad) * S), S / 2);
  }

  /** 바깥 화면 전체에 하늘빛을 곱한다 (HUD는 그대로) */
  skyWash(color: number) {
    this.setDepth(0.9);
    this.shade(color, 1, cam.ox, cam.oy, Math.max(BASE_W, BASE_H));
    this.pictures[this.used - 1].setBlendMode(this.blends.MULTIPLY);
  }

  /** 발밑 그늘 */
  footShade(x: number, y: number, w: number, h: number) {
    if (!this.foot) {
      this.foot = document.createElement('canvas');
      this.foot.width = 10;
      this.foot.height = 4;
      const g = this.foot.getContext('2d')!;
      g.fillStyle = '#26162f';
      g.fillRect(2, 0, 6, 4);
      g.fillRect(0, 1, 10, 2);
    }
    this.image(this.foot, x, y, w, h).setTint(0xffffff).setAlpha(0.32);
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

  /** 화면에 보이는 우듬지·건물·울타리 타일을 기준 y(baseY) 깊이로 그린다. cornerOf = 칸 귀퉁이 색조, lit = 창문에 불이 켜진 건물 */
  drawOverhead(camX: number, camY: number, cols: number, rows: number, S: number, inside: number, cornerOf: (x: number, y: number) => number, lit: ReadonlySet<number>, litAlpha: number, skipBid = -1) {
    const startX = Math.max(0, camX - 2);
    const endX = Math.min(W - 1, camX + cols + 2);
    const startY = Math.max(0, camY - 2);
    const endY = Math.min(H - 1, camY + rows + 7);
    for (let y = startY; y <= endY; y++) {
      for (let x = startX; x <= endX; x++) {
        const i = I(x, y);
        const list = this.overhead.byCell[i];
        if (!list) continue;
        const hidden = manaHides(i);
        const tl = cornerOf(x, y), tr = cornerOf(x + 1, y), bl = cornerOf(x, y + 1), br = cornerOf(x + 1, y + 1);
        const windowLit = y < OUTDOOR_H && litAlpha > 0 && lit.has(structBid[i]);
        const wx = x * S;
        const wy = y * S;
        for (const ot of list) {
          if (hidden) continue; // Mana Seed 시험판이 대신 그린 건물과 소품 (render/mana.ts)
          if (ot.isStruct && y < OUTDOOR_H && ((inside >= 0 && structBid[i] === inside) || (skipBid >= 0 && structBid[i] === skipBid))) continue;
          const ts = this.tilesetFor(ot.gid);
          const tex = ts && (this.vividSets.get(ts.name) ?? ts.image);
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
          if (image.texture !== tex || image.frame.name !== frame) image.setTexture(tex.key, frame);
          image.setVisible(true).setOrigin(0).setRotation(0).setFlip(false, false)
            .setPosition(wx, wy).setDisplaySize(S, S)
            .setBlendMode('NORMAL').setAlpha(1).setTint(tl, tr, bl, br)
            .setDepth(drawOrderDepth(0.1 + ot.baseY * 0.001 + ot.layerOrder * 0.00001, this.used));
          const glass = windowLit && ot.isStruct ? this.litTile(ot.gid) : null;
          if (glass) this.image(glass, wx - cam.camX * cam.cell, wy - cam.camY * cam.cell, S, S).setAlpha(litAlpha)
            .setDepth(drawOrderDepth(0.1 + ot.baseY * 0.001 + ot.layerOrder * 0.00001 + 0.000005, this.used));
        }
      }
    }
  }

  begin() {
    this.applySeason(seasonOf(dayOf()));
    this.waveLake();
    this.curDepth = 0.01;
    this.tint = 0xffffff;
    this.lightMaps.forEach(m => m.image.setVisible(false));
    this.used = 0;
    this.frame++;
    this.hud.setSize(BASE_W * DENSITY, BASE_H * DENSITY);
    // 카메라는 캔버스 한가운데를 기준으로 확대한다. 기준 좌표의 왼쪽 위가 그대로 왼쪽 위에 오게 그만큼 당긴다
    const px = DENSITY * cam.fine; // 글씨 캔버스(hud)는 DENSITY, 지도는 관전에서 더 촘촘할 수 있다 (screen.ts watchLayout)
    const pullX = (BASE_W * (px - 1)) / 2, pullY = (BASE_H * (px - 1)) / 2;
    this.hudImage.setSizeToFrame().setScale(1 / DENSITY).setPosition(pullX, pullY);
    this.tiles.forEach(layer => layer.setScale(cam.zoom));
    // 관전에서는 한 칸이 기준 점의 정수가 아닐 수 있다. 그때 Phaser가 자리를 기준 점으로 내리면 칸 사이에 틈이 보인다
    this.scene.cameras.main.setRoundPixels(Number.isInteger(cam.cell));
    this.scene.cameras.main.setZoom(px).setScroll(cam.camX * cam.cell + cam.ox - pullX, cam.camY * cam.cell + cam.oy - pullY);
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
      frame = `${sx},${sy},${sw},${sh}`;
      if (!texture.has(frame)) texture.add(frame, 0, sx, sy, sw, sh);
    }
    let image = this.pictures[this.used++];
    if (!image) this.pictures.push(image = this.scene.add.image(0, 0, texture, frame));
    // 화면이 거의 그대로면 같은 차례에 같은 그림이 온다. 그림을 갈아 끼우는 것이 그리기에서 가장 비싸므로 바뀔 때만 한다
    if (image.texture !== texture || image.frame.name !== frame) image.setTexture(texture.key, frame);
    image.setVisible(true).setOrigin(0).setRotation(0).setFlip(false, false)
      .setPosition(cam.camX * cam.cell + x, cam.camY * cam.cell + y).setDisplaySize(w, h)
      .setBlendMode('NORMAL').setAlpha(1).setTint(this.tint).setDepth(drawOrderDepth(this.curDepth, this.used));
    return image;
  }

  /** 한 칸이 한 픽셀인 빛 그림을 지도 위에 부드럽게 늘려 덮는다 (light.ts drawLightMap) */
  lightLayer(kind: 'dark' | 'add' | 'shadow', data: Uint8ClampedArray, w: number, h: number, x: number, y: number, S: number) {
    const key = `light|${kind}|${w}x${h}`;
    let m = this.lightMaps.get(key);
    if (!m) {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const texture = this.scene.textures.addCanvas(key, canvas)!;
      const image = this.scene.add.image(0, 0, key).setOrigin(0).setBlendMode(kind === 'add' ? this.blends.ADD : this.blends.NORMAL);
      this.lightMaps.set(key, m = { canvas, texture, image, pixels: new ImageData(w, h), sent: false });
    }
    // 카메라가 멈춰 있으면 앞 장면과 같을 때가 많다. 바뀐 점이 있을 때만 그림 카드로 다시 올린다
    const next = new Uint32Array(data.buffer, data.byteOffset, w * h), old = new Uint32Array(m.pixels.data.buffer);
    let same = m.sent;
    for (let i = 0; same && i < next.length; i++) same = next[i] === old[i];
    if (!same) {
      m.sent = true;
      m.pixels.data.set(data);
      m.canvas.getContext('2d')!.putImageData(m.pixels, 0, 0);
      m.texture.refresh();
    }
    m.texture.setFilter(0); // 0 = LINEAR (Phaser.Textures.FilterMode). refresh가 픽셀용으로 되돌리므로 매번 다시 정한다. 이 그림만 부드럽게 늘린다
    m.image.setVisible(true).setPosition(cam.camX * cam.cell + x, cam.camY * cam.cell + y).setDisplaySize(w * S, h * S).setDepth(drawOrderDepth(this.curDepth, this.used));
  }

  /** (x, y)를 가운데로 하는 둥근 빛 하나 */
  glow(color: number, alpha: number, x: number, y: number, size: number) {
    let halo = this.halos.get(color);
    if (!halo) {
      halo = document.createElement('canvas');
      halo.width = halo.height = 32;
      const g = halo.getContext('2d')!;
      const hex = '#' + color.toString(16).padStart(6, '0');
      const fade = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      fade.addColorStop(0, hex);
      fade.addColorStop(1, hex + '00');
      g.fillStyle = fade;
      g.fillRect(0, 0, 32, 32);
      this.halos.set(color, halo);
    }
    this.image(halo, x - size / 2, y - size / 2, size, size).setTint(0xffffff).setAlpha(alpha).setBlendMode(this.blends.ADD);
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
      && Math.abs(previous.depth - this.curDepth) < 5e-8 // 그린 순서만큼의 차이는 같은 깊이로 본다 (drawOrderDepth)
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
