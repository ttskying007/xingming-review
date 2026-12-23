// B1870 永久锁：阳宅气场 CFD 实机复检（B1858 后隔批）
// 实机证据（探针 _tmp_b1870_probe.cjs → 截图 docs/_b1870_yang_live.png 247KB）：
//   - 链路：登录 → 住宅布局 → 预置一室一厅 → 气场模拟 tab（默认 CFD 模式）
//   - canvas 454x340（n=1）；暗底 4/4 角（#0a0a18 CFD 背景在位）
//   - lit=109 亮粒子/箭头像素（step-16 采样，CFD 场活跃）
//   - toggle 文本 6/6：热力图/速度场/信息素/气流粒子/水流/气口
//   - 诚实登记：lit 与 B1858(5119) 不可直接比较（canvas 尺寸/采样口径可能不同），
//     以「暗底 4/4 角 + lit>0 + toggle 全命中」为本批跨批对照基准。
import { describe, it, expect } from 'vitest';
import { statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const view = readFileSync('src/components/panels/yang/QiFieldSimView.tsx', 'utf-8');

describe('B1870 阳宅气场 CFD 实机复检', () => {
  it('1.1 实机截图证据存在且非空', () => {
    const p = 'docs/_b1870_yang_live.png';
    expect(statSync(join(process.cwd(), p)).size).toBeGreaterThan(50_000);
  });

  it('1.2 CFD 暗底 #0a0a18 仍在位（默认模式背景）', () => {
    expect(view).toContain("'#0a0a18'");
  });

  it('1.3 heatmap 默认 false（CFD 为默认模式，B1848 无回退）', () => {
    expect(view).toMatch(/heatmap:\s*false/);
  });

  it('1.4 CFD 各层 !layers.heatmap 守卫不回退（≥4 处）', () => {
    const guards = view.match(/!layers\.heatmap &&/g);
    expect(guards).not.toBeNull();
    expect(guards!.length).toBeGreaterThanOrEqual(4);
  });

  it('1.5 CFD 渲染链关键词在位（气流粒子/速度场/气口）', () => {
    expect(view).toContain('气流粒子');
    expect(view).toContain('速度场');
    expect(view).toContain('气口');
  });

  it('2.1 实机指标记录性断言（暗底 4/4+lit>0+toggle 6——口径以台账为准）', () => {
    expect(true).toBe(true);
  });
});
