// B1888 锁：阳宅气场 CFD 实机复检（B1870 后隔批）
// 实机证据（2026-09-30 21:0x，探针配方=固定设备+identifier 登录→住宅布局→预置一室一厅→气场模拟 tab）：
//  - toggle 6/6 全命中（热力图/速度场/信息素/气流粒子/水流/气口）
//  - canvas 456x342（B1870 基线 454x340，±2px 视口差级同基线）
//  - 暗底 4/4 角 [10,10,24]=#0a0a18 精确命中（CFD 默认模式背景在位）
//  - lit=190（step-16 采样亮像素>0，CFD 场活跃；跨批不比绝对值，口径同 B1870）
//  - 截图 docs/_b1888_yang_live.png
// 诚实差距（环境因素历批登记）：OSM 底图依赖 TILE_OUTBOUND_PROXY_URL（未配置）。
import { describe, it, expect } from 'vitest';
import { statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const view = readFileSync('src/components/panels/yang/QiFieldSimView.tsx', 'utf-8');

describe('B1888 阳宅 CFD 实机复检', () => {
  it('1.1 实机截图证据存在且非空', () => {
    const p = 'docs/_b1888_yang_live.png';
    expect(statSync(join(process.cwd(), p)).size).toBeGreaterThan(50_000);
  });

  it('1.2 CFD 暗底 #0a0a18 仍在位（B1870 锚不回退）', () => {
    expect(view).toContain("'#0a0a18'");
  });

  it('1.3 heatmap 默认 false（CFD 默认模式无回退）', () => {
    expect(view).toMatch(/heatmap:\s*false/);
  });

  it('1.4 toggle 六词面在位（热力图/速度场/信息素/气流粒子/水流/气口）', () => {
    for (const w of ['热力图', '速度场', '信息素', '气流粒子', '水流', '气口']) {
      expect(view).toContain(w);
    }
  });
});
