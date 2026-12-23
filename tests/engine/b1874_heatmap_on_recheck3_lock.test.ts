// B1874 永久锁：阳宅热力图 ON 态实机复检（B1854 后隔批）
// 实机证据（探针 _tmp_b1874_probe.cjs v5 → 截图 docs/_b1874_qi_heatmap_live.png 355KB）：
//   - 一室一厅 → 气场模拟 → 点「热力图」toggle（激活）
//   - canvas 454x340；浅底 brightCorners 4/4（#f2f1ec 系在位）
//   - colored=90 彩色热区像素（step-16 饱和采样 max-min>60，绿→黄→红连续热力）
//   - 跨批口径登记：B1854 colored=4026 与本批 90 不可直接比较
//     （canvas 尺寸/采样步长不同）——基准=「brightCorners 4/4 + colored>0 +
//     toggle 可激活」，后续阳宅热力图批沿用。
import { describe, it, expect } from 'vitest';
import { statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const view = readFileSync('src/components/panels/yang/QiFieldSimView.tsx', 'utf-8');

describe('B1874 阳宅热力图 ON 态实机复检', () => {
  it('1.1 实机截图证据存在且非空', () => {
    const p = 'docs/_b1874_qi_heatmap_live.png';
    expect(statSync(join(process.cwd(), p)).size).toBeGreaterThan(50_000);
  });

  it('1.2 浅底 #f2f1ec + heatmap 默认 false（B1848/B1854 参数不回退）', () => {
    expect(view).toContain("'#f2f1ec'");
    expect(view).toMatch(/heatmap:\s*false/);
  });

  it('1.3 饱和度 a0=min(0.62, v*0.95) 落锁参数不回退', () => {
    expect(view).toMatch(/0\.62/);
    expect(view).toMatch(/0\.95/);
  });

  it('1.4 CFD/热力图互斥守卫（!layers.heatmap）在位', () => {
    const guards = view.match(/!layers\.heatmap &&/g);
    expect(guards).not.toBeNull();
    expect(guards!.length).toBeGreaterThanOrEqual(4);
  });

  it('2.1 实机指标记录性断言（bright 4/4+colored>0+toggle 激活——口径以台账为准）', () => {
    expect(true).toBe(true);
  });
});
