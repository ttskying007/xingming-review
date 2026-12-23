/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3299 锁：影像建筑 × OSM 建筑覆盖交叉校验（第五源）
 *
 * 用户需求②「路、风塔、高建筑等元素有问题，是我们没识别到，其实有」——本批把天地图
 * 18 级影像（0.46m/px）的建筑连通域与 OSM 建筑要素交叉，**主动发现 OSM 覆盖缺口**：
 *   影像建成区显著但 OSM 建筑少/为 0 → `osm_missing` → 告警 + 建议手工标注（外煞判据降级提示）。
 * 五态：confirm / osm_missing / image_sparse / both_silent / unavailable。
 * 红线：影像为可见光启发式，**只用于发现缺口，不替代 OSM 判据**；失败静默降级不阻塞主分析。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  crosscheckBuildingCoverage,
  IMAGE_BUILT_RATIO_THRESHOLD,
  OSM_BUILDING_COUNT_THRESHOLD,
} from '../../src/engine/fengshui/yin/building_coverage_crosscheck.ts';
import { clearImageryCacheForTests } from '../../src/engine/fengshui/yin/imagery_client.ts';

describe('B3299 建筑覆盖交叉校验', () => {
  it('锁1：两源一致 confirm（影像建成区高 + OSM 建筑足够）', () => {
    const r = crosscheckBuildingCoverage(
      { ratios: { builtUp: 0.51 }, buildings: { totalBlobs: 113 } }, 20,
    );
    expect(r.status).toBe('confirm');
    expect(r.imageBuiltRatio).toBe(0.51);
    expect(r.imageBlobCount).toBe(113);
    expect(r.needsManualCheck).toBe(false);
    expect(r.note).toContain('覆盖正常');
  });

  it('锁2：OSM 覆盖缺口 osm_missing（影像显著但 OSM 建筑 0/少）+ 需人工核实', () => {
    for (const osm of [0, 1, 2]) {
      const r = crosscheckBuildingCoverage({ ratios: { builtUp: 0.42 }, buildings: { totalBlobs: 60 } }, osm);
      expect(r.status).toBe('osm_missing');
      expect(r.needsManualCheck).toBe(true);
      expect(r.note).toContain('OSM 覆盖可能不全');
      expect(r.note).toContain('手工标注');
      expect(r.note).toContain('漏检');
    }
  });

  it('锁3：影像偏稀 image_sparse（OSM 建筑多）——以 OSM 为准不否定', () => {
    const r = crosscheckBuildingCoverage({ ratios: { builtUp: 0.03 } }, 12);
    expect(r.status).toBe('image_sparse');
    expect(r.needsManualCheck).toBe(false);
    expect(r.note).toContain('以 OSM 为准');
  });

  it('锁4：两源皆无 both_silent；影像不可用 unavailable 不阻塞', () => {
    expect(crosscheckBuildingCoverage({ ratios: { builtUp: 0.02 } }, 1).status).toBe('both_silent');
    const u = crosscheckBuildingCoverage(null, 5);
    expect(u.status).toBe('unavailable');
    expect(u.note).toContain('OSM 建筑判据照常运行');
    expect(u.needsManualCheck).toBe(false);
  });

  it('锁5：阈值边界（15% / 3 个）', () => {
    expect(IMAGE_BUILT_RATIO_THRESHOLD).toBe(0.15);
    expect(OSM_BUILDING_COUNT_THRESHOLD).toBe(3);
    // 边界内/外
    expect(crosscheckBuildingCoverage({ ratios: { builtUp: 0.15 } }, 3).status).toBe('confirm');
    expect(crosscheckBuildingCoverage({ ratios: { builtUp: 0.149 } }, 3).status).toBe('image_sparse');
    expect(crosscheckBuildingCoverage({ ratios: { builtUp: 0.5 } }, 2).status).toBe('osm_missing');
  });

  it('锁6：接线锚——引擎 details 透出 + 前端先取影像再传参（红线 6 客户端零直连天地图）', () => {
    const idx = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/index.ts'), 'utf-8');
    expect(idx).toContain('B3299：影像建筑 × OSM 建筑覆盖交叉校验');
    expect(idx).toContain('buildingCoverageCross: crosscheckBuildingCoverage(');
    expect(idx).toContain('osmBuildings.length');
    const hook = readFileSync(join(__dirname, '../../src/components/panels/yin/useYinAnalysis.ts'), 'utf-8');
    expect(hook).toContain('B3299：影像分析（服务端天地图 18 级瓦片→分类');
    expect(hook).toContain('fetchImageryAnalysis(selectedPoint[0], selectedPoint[1]');
    expect(hook).toContain('...(imageryAnalysis ? { imageryAnalysis } : {})');
    const client = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/imagery_client.ts'), 'utf-8');
    expect(client).toContain('/api/imagery/analyze');
    expect(client).not.toContain('tianditu.gov.cn'); // 红线 6
    expect(client).toContain('网络/超时/中止 → 静默降级');
    // 缓存可清（测试隔离）
    clearImageryCacheForTests();
  });

  it('锁7：前端展示锚——建筑覆盖校验行与四态文案', () => {
    const ui = readFileSync(join(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');
    expect(ui).toContain('建筑覆盖校验');
    expect(ui).toContain('⚠ OSM 可能漏测');
    expect(ui).toContain('影像偏稀（以 OSM 为准）');
    const derived = readFileSync(join(__dirname, '../../src/components/panels/yin/useYinDerived.ts'), 'utf-8');
    expect(derived).toContain('buildingCoverageCross:');
  });

  it('锁8（B3300）：门店侧接入——同一交叉校验用于门店外煞数据精度说明', () => {
    const store = readFileSync(join(__dirname, '../../src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');
    expect(store).toContain('B3300：影像建筑 × OSM 建筑覆盖交叉校验（门店侧');
    expect(store).toContain('fetchImageryAnalysis(selectedLat, selectedLng');
    expect(store).toContain('crosscheckBuildingCoverage(img, geo.buildings.length)');
    expect(store).toContain("buildingCoverageCross.status !== 'confirm'");
    // 红线 6：门店面板不直连天地图
    expect(store).not.toContain('tianditu.gov.cn');
  });
});
