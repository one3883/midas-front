import xml from '../../../../등잔주-Tiled/등잔주-광장마을.tmx?raw';
import type { Pos } from '../core/types';

// 이 지도의 유한 직교 CSV 형식을 게임과 헤드리스 시뮬레이션에서 함께 읽는다.
function attributes(tag: string): Record<string, string> {
  return Object.fromEntries(Array.from(tag.matchAll(/([\w-]+)="([^"]*)"/g), m => [m[1], m[2].replaceAll('&amp;', '&')]));
}
const header = attributes(xml.match(/<map\b[^>]*>/)![0]);
export const W = Number(header.width), H = Number(header.height);
export const tileSize = Number(header.tilewidth);
export const layers = Array.from(xml.matchAll(/<layer\b([^>]*)>\s*<data encoding="csv">([^<]+)<\/data>/g), match => {
  const a = attributes(match[1]);
  const data = match[2].trim().split(',').map(Number);
  if (data.length !== W * H) throw new Error('지도 레이어 크기 확인: ' + a.name);
  return { name: a.name, type: 'tilelayer', width: W, height: H, x: 0, y: 0,
    opacity: Number(a.opacity ?? 1), visible: a.visible !== '0', data };
});
export function layer(name: string) {
  const found = layers.find(l => l.name === name);
  if (!found) throw new Error('지도 레이어 확인: ' + name);
  return found.data;
}
export const tilesets = Array.from(xml.matchAll(/<tileset\b([^>]*)>\s*<image\b([^>]*)/g), match => {
  const a = attributes(match[1]), image = attributes(match[2]);
  return { name: a.name, firstgid: Number(a.firstgid), columns: Number(a.columns), tilecount: Number(a.tilecount),
    tilewidth: tileSize, tileheight: tileSize, margin: 0, spacing: 0, image: image.source,
    imagewidth: Number(image.width), imageheight: Number(image.height) };
});
export const places = Array.from(xml.matchAll(/<object\b([^>]+)/g), match => attributes(match[1]));
export function place(name: string): Pos {
  const entry = places.find(p => p.name === name);
  if (!entry) throw new Error('지도 장소 확인: ' + name);
  return [Math.floor(Number(entry.x) / tileSize), Math.floor(Number(entry.y) / tileSize)];
}
