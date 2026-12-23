/**
 * B4654 —— 水流箭头按「位置 + 角度」去重（多条水体共享河段时同点同角叠画）。
 * 同时纠正 B4649 的测量假象：`map.eachLayer` 会把 on-map group 的 child 也列在顶层，
 * 递归纳数会**双计**（实测 460 = 228 唯一 × 2），真实重复只有 2 处。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/components/visualizations/TerrainMap.tsx';
const src = () => fs.readFileSync(SRC, 'utf8');

describe('B4654 水流箭头去重', () => {
  it('① 两处箭头绘制都有「位置+角度」守卫（主 effect 与增量路径各一个集合）', () => {
    const s = src();
    expect((s.match(/const waterArrowSeen = new Set<string>\(\);/g) ?? []).length).toBe(2);
    expect((s.match(/waterArrowSeen\.has\(aKey\)/g) ?? []).length + (s.match(/arrowSeen\.has\(aKey\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('② 守卫键含坐标与角度（不是只看坐标）', () => {
    const s = src();
    expect(s).toMatch(/aKey = `\$\{p1\[0\]\.toFixed\(5\)\},\$\{p1\[1\]\.toFixed\(5\)\},\$\{angle\.toFixed\(1\)\}`/);
  });

  it('③ 反证：把角度从键里去掉 ⇒ ② 红（同点不同向会被误并）', () => {
    const s = src();
    const broken = s.split(',${angle.toFixed(1)}`').join('}`');
    expect(broken).not.toMatch(/aKey = `\$\{p1\[0\]\.toFixed\(5\)\},\$\{p1\[1\]\.toFixed\(5\)\},\$\{angle\.toFixed\(1\)\}`/);
  });
});
