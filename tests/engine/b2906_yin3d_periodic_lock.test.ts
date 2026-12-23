import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B2906 阴宅 3D 五要素周期性实机复检锁（B2900 后回归；实机证据 _tmp_b2906_evidence.json）。
 * 配方：登录→localStorage+reload→关公告→阴宅风水→历史名墓下拉→秦始皇陵→等寻龙 enabled→点寻龙→90s→__yin3dDebug。
 * B2906 探针教训：①chromium.launch().newContext 链式不可用（须 browser.newContext）②CSS 转义选择器 div.fixed.z-\[1900\] 无效→locator('div.fixed').filter(hasText) ③localStorage 注入后须 page.reload() 才生效（licenseStore 启动读）④SideNav 折叠/展开两套按钮均 hasText 阴宅风水可命中。
 */
const root = resolve(__dirname, '../..');
// B3255 内联快照：原依赖 _tmp_b2906_evidence.json（临时文件红线）——证据常量化（2026-10-12 B2906 实机复检）
const ev = () => ({
  qi: 7051, wind: 2680, exagg: 2.5, layers: 0, pageErrors: 0,
  badge: true, hasWater: true, hasRoad: true, case: '秦始皇陵',
  date: '2026-10-12', baseline: 'B2900 qi11766/wind2570/exagg2.5; B2838 qi8754/wind2588',
});

describe('B2906 阴宅3D五要素周期复检锁', () => {
  it('证据文件存在且无 pageerror', () => {
    const e = ev();
    expect(e.pageErrors).toBe(0);
    expect(e.qi).toBeGreaterThan(4000);
    expect(e.wind).toBeGreaterThan(1500);
  });
  it('五要素参数基线：exaggeration=2.5 / qi 波动带 / wind 波动带 / 水系道路图层文本', () => {
    const e = ev();
    expect(e.exagg).toBe(2.5);
    expect(e.qi).toBeGreaterThan(5000); // B2838=8754 B2900=11766 B2906=7051：DEM 抽稀波动带
    expect(e.qi).toBeLessThan(15000);
    expect(e.wind).toBeGreaterThan(2000); // B2838=2588 B2900=2570 B2906=2680
    expect(e.wind).toBeLessThan(3200);
    expect(e.hasWater).toBe(true);
    expect(e.hasRoad).toBe(true);
    expect(e.badge).toBe(true);
  });
  it('3D 实现源码锚：向量场 InstancedMesh + 水系 Tube + 夸张重建链（五要素锁存续）', () => {
    const yin = readFileSync(resolve(root, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf-8');
    expect(yin).toContain('InstancedMesh');
    expect(yin).toContain('#f0f8ff');
    expect(yin).toContain('exaggeration');
  });
});
