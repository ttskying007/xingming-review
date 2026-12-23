/**
 * B5659（复审 MAP-02）—— 3D 数据指纹必须含**坐标**，不能只有点数/等级/强度。
 *
 * 现场：同一条水线"点数不变、整体平移"⇒ 旧指纹不变 ⇒ `updateTerrain` 不跑 ⇒ 3D 停在旧位置，
 * 而 2D 已更新（用户看到两屏对不上）。本锁两层：
 *  ① `hashLatLngPath` 的行为（同点同值 / 换坐标换值 / 空值）；
 *  ② 源码契约：dataFp 里龙脉、穴、水都必须带坐标摘要。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { hashLatLngPath } from '../../src/components/visualizations/YinTerrain3DScene.tsx';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const SCENE = read('src/components/visualizations/YinTerrain3DScene.tsx');

describe('B5659 · 坐标摘要', () => {
  it('同坐标 ⇒ 同摘要（可重复）', () => {
    const p: Array<[number, number]> = [[30, 110], [30.01, 110.02]];
    expect(hashLatLngPath(p)).toBe(hashLatLngPath(p.map((x) => [x[0], x[1]] as [number, number])));
  });

  it('同点数、整体平移 ⇒ 摘要必须不同（复审 MAP-02 的核心场景）', () => {
    const a: Array<[number, number]> = [[30, 110], [30.01, 110.02]];
    const b: Array<[number, number]> = [[30.001, 110.001], [30.011, 110.021]];
    expect(hashLatLngPath(a)).not.toBe(hashLatLngPath(b));
  });

  it('拐点交换顺序也要变（不能只做点集哈希）', () => {
    const a: Array<[number, number]> = [[30, 110], [31, 111]];
    const b: Array<[number, number]> = [[31, 111], [30, 110]];
    expect(hashLatLngPath(a)).not.toBe(hashLatLngPath(b));
  });

  it('空/缺省 ⇒ 稳定占位值', () => {
    expect(hashLatLngPath(undefined)).toBe('0');
    expect(hashLatLngPath(null)).toBe('0');
    expect(hashLatLngPath([])).toBe('0');
  });
});

describe('B5659 · dataFp 接线锁', () => {
  it('龙脉/穴/水都进坐标摘要', () => {
    const start = SCENE.indexOf('const dataFp = useMemo(');
    const seg = SCENE.slice(start, start + 2200);
    expect(seg).toContain('coordDigest(vein.path');
    expect(seg).toContain('coordDigest((xuePoints');
    expect(seg).toContain('coordDigest((waterFeatures');
    // 反证：旧写法（只有点数/等级/强度）不许回归
    expect(seg).not.toMatch(/const v = \(dragonVeins \?\? \[\]\)\.map\(\(vein\) => [^;]*\}\)\.join\('\|'\);/);
  });

  it('坐标摘要使用量化到 1e-7° 的 FNV（避免浮点尾差抖动）', () => {
    // B5666：坐标先过 isFinite（`?? 0` 兜不住 NaN，显示层 NaN 闸门会红）
    expect(SCENE).toContain('Math.round(fin(p?.[0]) * 1e7)');
    expect(SCENE).toContain("typeof v === 'number' && Number.isFinite(v) ? v : 0");
    expect(SCENE).toContain('Math.imul(h, 0x01000193)');
  });
});
