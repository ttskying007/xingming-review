// B1894 锁：阳宅热力图模式实机复检（B1854 后隔 20 批）
// 实机证据（2026-09-30 22:0x，一室一厅 preset，探针配方=identifier 登录+气场模拟+热力图 toggle）：
//  - canvas 456x342（B1870/B1888 CFD 基线同尺寸族）
//  - colored=1406（step-6 采样 4332 中 32%，连续热区渐变在投）
//  - 四角浅底 [229,236,227]/[237,239,233]/[239,239,234]/[241,241,235]≈#f2f1ec 浅底族（4/4 亮角）
//  - 截图 docs/_b1894_qi_live.png
import { describe, it, expect } from 'vitest';
import { existsSync, statSync, readFileSync } from 'fs';

const view = readFileSync('src/components/panels/yang/QiFieldSimView.tsx', 'utf-8');

describe('B1894 热力图复检锁', () => {
  it('1.1 实机截图在盘且非空', () => {
    const p = 'docs/_b1894_qi_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(50_000);
  });

  it('1.2 B1848/B1854 参数不回退：浅底 #f2f1ec + heatmap 默认 false + 饱和度 0.62/0.95', () => {
    expect(view).toContain("'#f2f1ec'");
    expect(view).toMatch(/heatmap:\s*false/);
    expect(view).toMatch(/0\.62/);
    expect(view).toMatch(/0\.95/);
  });

  it('1.3 热力图独占守卫 + toggle 词面不回退', () => {
    expect(view).toMatch(/!layers\.heatmap/);
    for (const w of ['热力图', '速度场', '信息素', '水流']) expect(view).toContain(w);
  });
});
