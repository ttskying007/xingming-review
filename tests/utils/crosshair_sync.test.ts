import { describe, it, expect } from 'vitest';
import {
  computeCrosshairSync, applyCrosshairSync,
  type CrosshairMarkerLike,
} from '../../src/utils/crosshair_sync';

function makeMarker(): CrosshairMarkerLike & { el: { style: { visibility: string } }; lngLat?: [number, number] } {
  const el = { style: { visibility: 'hidden' } };
  return {
    el,
    getElement() { return el; },
    setLngLat(ll: [number, number]) { this.lngLat = ll; },
  } as never;
}

describe('computeCrosshairSync（门店选址十字标时序）', () => {
  it('未点击过：隐藏', () => {
    const r = computeCrosshairSync(false, 34.29, 117.19);
    expect(r.state).toBe('hidden');
    expect(r.lngLat).toBeUndefined();
  });

  it('点击后：显示并定位到点击点', () => {
    const r = computeCrosshairSync(true, 34.2919, 117.1962);
    expect(r.state).toBe('visible');
    expect(r.lngLat).toEqual([117.1962, 34.2919]);
  });

  it('地图 load 前的缺省坐标 (0,0)：不显示（防 NaN 定位）', () => {
    const r = computeCrosshairSync(true, 0, 0);
    expect(r.state).toBe('hidden');
  });

  it('无效坐标：不显示', () => {
    expect(computeCrosshairSync(true, NaN, 117).state).toBe('hidden');
    expect(computeCrosshairSync(true, Infinity, 117).state).toBe('hidden');
  });

  it('applyCrosshairSync：marker 未创建时不崩（load 前点击窗口）', () => {
    expect(() => applyCrosshairSync(null, { state: 'visible', lngLat: [117, 34] })).not.toThrow();
  });

  it('applyCrosshairSync：可见意图写入 style + 定位', () => {
    const m = makeMarker();
    applyCrosshairSync(m, { state: 'visible', lngLat: [117.1962, 34.2919] });
    expect(m.el.style.visibility).toBe('visible');
    expect(m.lngLat).toEqual([117.1962, 34.2919]);
  });

  it('applyCrosshairSync：隐藏意图只改可见性不动定位', () => {
    const m = makeMarker();
    applyCrosshairSync(m, { state: 'hidden' });
    expect(m.el.style.visibility).toBe('hidden');
    expect(m.lngLat).toBeUndefined();
  });
});
