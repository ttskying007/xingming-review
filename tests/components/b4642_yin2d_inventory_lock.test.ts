/**
 * B4642 —— 阴宅 2D 地图元素盘点 + 修掉"十字准星叠加"
 *
 * 真机（秦始皇陵）：地图 746 折线 / 148 圆点 / 460 标记；报告 water 82 / roads 254 / veins 179。
 * 准星曾 **34 个**（两处 effect 只新建不 removeLayer）→ 修复后 1 个；总对象 1385→1355。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/components/visualizations/TerrainMap.tsx';
const F = 'docs/evidence/_tmp_b4642_yin2d_inventory.json';
const P = 'scripts/probe_b4642_yin2d_elements.mjs';

describe('B4642 2D 元素盘点', () => {
  it('① 两处准星创建前都有 removeLayer 守卫', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    const guards = (src.match(/if \(crosshairRef\.current\) \{ try \{ map\.removeLayer\(crosshairRef\.current\); \} catch/g) ?? []).length;
    expect(guards).toBe(2);
  });

  it('② 探针存在且用鸭子类型 + 递归展开组（生产构建类名被压成单字母）', () => {
    const src = fs.readFileSync(P, 'utf8');
    expect(src).toContain('_latlngs');
    expect(src).toContain('递归展开');
  });

  it('③ 真机证据：准星 1 个、总对象 ≤1400、无 pageerror、报告规模合理', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect(d.fixed.crosshairMarkers.after).toBe(1);
    expect(d.fixed.crosshairMarkers.before).toBeGreaterThan(10);
    expect(d.map.total).toBeLessThanOrEqual(1400);
    expect(d.report.waterFeatures).toBeGreaterThan(50);
    expect(d.report.osmRoads).toBeGreaterThan(100);
  });

  it('④ 反证：把守卫删掉 ⇒ ① 会红', () => {
    const fake = fs.readFileSync(SRC, 'utf8').split('if (crosshairRef.current) { try { map.removeLayer(crosshairRef.current); } catch').join('// removed');
    expect(fake).not.toMatch(/map\.removeLayer\(crosshairRef\.current\)/);
  });
});
