/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 批2 回归测试：R3 七政四余独立页面。
 * 环境为 node（无 jsdom），React 组件无法真正挂载，
 * 采用源码级断言验证：面板结构、空态分支、路由挂载、神数面板解耦。
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { getSeasonalStrength } from '../../src/engine/processor_natal';

const read = (rel: string) => readFileSync(new URL(`../../src/${rel}`, import.meta.url), "utf8");

describe("R3 七政四余独立页面", () => {
  it("QizhengPanel 提供 astroChart 空态与四 Tab 结构", () => {
    const src = read("components/panels/QizhengPanel.tsx");
    // 空态分支：无数据时显示提示而非崩溃
    expect(src).toContain("暂无七政四余星盘数据");
    // 四 Tab：本命星盘 | 流年详批 | 神煞总览 | 交叉印证
    expect(src).toContain("本命星盘");
    expect(src).toContain("流年详批");
    expect(src).toContain("神煞总览");
    expect(src).toContain("交叉印证");
    // 数据源共用 report.astrometricData（与神数面板同源，无数据丢失）
    expect(src).toContain("report.astrometricData");
    // props 接口完整
    expect(src).toMatch(/astroChart\??:\s*AstroChart/);
  });

  it("NumerologyPanel 已移除七政区块与 import（七政解耦）", () => {
    const src = read("components/panels/NumerologyPanel.tsx");
    expect(src).not.toContain("QizhengChartSVG");
    expect(src).not.toContain("QizhengLiunianPanel");
    expect(src).not.toContain("七政星盘");
    expect(src).not.toContain("astroChart");
    // 神数三系说明保留
    expect(src).toContain("铁板神数");
    expect(src).toContain("邵子神数");
  });

  it("App.tsx 将 huangji 菜单槽位挂载为七政四余页面（key 不变）", () => {
    const src = read("App.tsx");
    // 菜单名已按 menu-fix 修正：皇极 → 果老星宗（七政四余）
    expect(src).toContain('huangji: "果老星宗（七政四余）"');
    // huangji case 渲染 QizhengPanel 且传入 astrometricData
    expect(src).toMatch(/case "huangji"/);
    expect(src).toMatch(/QizhengPanel astroChart=\{report\?\.astrometricData\}/);
    // 神数面板不再接收 astroChart（解耦）
    expect(src).not.toMatch(/NumerologyPanel[\s\S]{0,200}astroChart/);
  });
});

// ── 三系审计批次21：四时旺衰五态「休/胎」修正回归 ──
describe('四时旺衰通行五态（旺相休囚死）', () => {
  it('生我者当季为「休」（原误标「胎」）', () => {
    // 春（寅月）：水生木 → 水=休；火=相；金=囚；土=死
    expect(getSeasonalStrength('寅', '水星')).toBe('休');
    expect(getSeasonalStrength('午', '木星')).toBe('休'); // 夏木生火
    expect(getSeasonalStrength('戌', '土星')).toBe('休'); // 秋土生金
    expect(getSeasonalStrength('子', '金星')).toBe('休'); // 冬金生水
  });
  it('旺相囚死不受影响', () => {
    expect(getSeasonalStrength('卯', '木星')).toBe('旺');
    expect(getSeasonalStrength('巳', '火星')).toBe('旺'); // 夏火当令
    expect(getSeasonalStrength('巳', '土星')).toBe('相'); // 夏火生土
    // 通行五态基准：当令旺、我生相、生我休、克我囚、我克死
    expect(getSeasonalStrength('申', '木星')).toBe('死'); // 秋金当令，木被金所克=死
    expect(getSeasonalStrength('亥', '土星')).toBe('囚'); // 冬水当令，土克水=克我者囚
  });
});
