/**
 * B4682 —— leaflet 元素计数必须**按对象身份去重**（`eachLayer` 双计已让我们误判三次）。
 *
 * 机制：`L.Marker/Circle/Polyline` 挂在 on-map `LayerGroup` 上时也会注册进 `map._layers`
 * ⇒ 递归 `eachLayer` 把同一对象数两遍。实测 2D 盘点：旧口径 **1415**，去重后 **706**（≈2 倍）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { collectUniqueLayers, countByKind, findRealDuplicates } from '../../scripts/lib/probe_layers.mjs';

function makeStub() {
  const circleA: any = { getRadius: () => 100, getLatLng: () => ({ lat: 1.234567, lng: 2.345678 }) };
  const circleB: any = { getRadius: () => 100, getLatLng: () => ({ lat: 1.234567, lng: 2.345678 }) };
  const group: any = { eachLayer: (cb: any) => cb(circleA) };
  const map: any = { eachLayer: (cb: any) => { cb(group); cb(circleA); cb(circleB); } };
  return { map, circleA, circleB };
}

describe('B4682 探针去重助手', () => {
  it('① 同一对象被组和顶层各注册一次 ⇒ 只算一次', () => {
    const { map } = makeStub();
    expect(collectUniqueLayers(map)).toHaveLength(2); // A（双注册）+ B
    expect(countByKind(collectUniqueLayers(map))).toEqual({ circle: 2 });
  });

  it('② "真重复"按位置+内容判（两个不同对象在同一位置同内容才算）', () => {
    const { map } = makeStub();
    const dups = findRealDuplicates(collectUniqueLayers(map), () => 'same');
    expect(dups).toHaveLength(1);
    expect(dups[0].count).toBe(2);
  });

  it('③ 2D 盘点探针用去重口径（保留旧口径只作对照，不当判据）', () => {
    const s = fs.readFileSync('scripts/probe_b4642_yin2d_elements.mjs', 'utf8');
    expect(s).toContain('walkUnique');
    expect(s).toContain('totalRawDoubleCounted');
    expect(s).toContain('2D 元素总数(去重)');
  });

  it('④ 反证：不去重（旧口径）会把 2 个数成 3 ⇒ 判据能抓到这个差别', () => {
    const { map } = makeStub();
    let raw = 0;
    const walk = (c: any) => c.eachLayer?.((l: any) => { if (l?.eachLayer) { walk(l); return; } raw += 1; });
    walk(map);
    expect(raw).toBe(3);
    expect(collectUniqueLayers(map)).toHaveLength(2);
  });
});
