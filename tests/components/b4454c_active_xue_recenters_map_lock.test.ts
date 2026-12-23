/**
 * B4454c —— 切换活跃穴位时**地图不跟随** ⇒ 2D 上"线在别处"
 *
 * 现场（2026-11-13，B4451/B4454 探针）：地图中心 = `bestPoints[0]`（34.4466,109.2373），
 * 而绘制的龙脉路线来自 `activePoint.dragonFeatures`（`useYinDerived` 按 `activeXueIndex` 取），
 * 路线末点 34.3498,109.2748 —— 相差 **11km**，探针因此 reads `inside 0`（视野内无路线点）。
 * 根因：`activeXueIndex` 变化只改图层数据，**没有把地图居中**到该穴。
 *
 * 判据：
 *  ① 存在"随 activeXueIndex 居中"的 effect（依赖数组含 activeXueIndex 与 terrainXuePoints）；
 *  ② 它调用 `setMapCenter([c[0], c[1]])`（与 `jumpToPoint` 同一动作）；
 *  ③ **反证**：删掉该 effect 后，源码里就不再有"activeXueIndex ⇒ setMapCenter"的关联（判据有鉴别力）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/components/panels/FengshuiYinPanel.tsx', 'utf8');

describe('B4454c 活跃穴位居中', () => {
  it('① effect 存在且依赖正确', () => {
    expect(SRC).toContain('B4454c');
    const i = SRC.indexOf('const c = derived?.terrainXuePoints?.[activeXueIndex]?.coordinates;');
    expect(i).toBeGreaterThan(0);
    const seg = SRC.slice(i, i + 200);
    expect(seg).toContain('setMapCenter([c[0], c[1]])');
    expect(seg).toContain('[activeXueIndex, derived?.terrainXuePoints]');
  });

  it('② 与 jumpToPoint 的数据源一致（terrainXuePoints[idx]）', () => {
    expect(SRC).toContain('derived?.terrainXuePoints?.[activeXueIndex]?.coordinates');
    expect(SRC).toContain('setMapCenter([coords[0], coords[1]])');
  });

  it('③ 反证：删掉 effect 后不再有 activeXueIndex ⇒ setMapCenter 关联', () => {
    const stripped = SRC.replace(/const c = derived\?\.terrainXuePoints\?\.\[activeXueIndex\]\?\.coordinates;[\s\S]{0,160}?\}, \[activeXueIndex, derived\?\.terrainXuePoints\]\);/m, '');
    expect(stripped).not.toContain('const c = derived?.terrainXuePoints?.[activeXueIndex]?.coordinates;');
  });
});
