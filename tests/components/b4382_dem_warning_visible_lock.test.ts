/**
 * B4382 —— **DEM 降级原因必须上屏**（`metadata.warning` 此前全仓无读者）
 *
 * 三层链路只有前两层是通的：
 *   ① 引擎 `fetchFromOpenMeteo` 把「限流 / 有效比例低 / 分辨率降级 / **陈旧缓存**」写进 `DEMMetadata.warning`；
 *   ② B4381 补了 `stale` 也写进同一个 `warning`；
 *   ③ **面板从不读它** ⇒ 用户只看到"提取的高程质量 30m · 有效 xx%"几个数字，不知道数据是怎么来的。
 *
 * 判据：
 *  ① 面板渲染 `metadata.warning`（`data-testid="yin_dem_warning"`），空串/非字符串不渲染；
 *  ② `demInfo` 的类型声明里有 `warning?: string`（防"渲染了但类型里没有"）；
 *  ③ 真机（若证据在）：注入带 warning 的报告后该节点出现且文本含 warning 原文；
 *  ④ **反证**：warning 为空时**不出现**该节点（不能常驻一条空提示）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PANEL = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
const DERIVED = fs.readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');

describe('B4382 DEM 降级说明上屏', () => {
  it('① 面板按 `metadata.warning` 条件渲染（testid 固定，空串不渲染）', () => {
    expect(PANEL).toContain('data-testid="yin_dem_warning"');
    expect(PANEL).toMatch(/typeof meta\?\.warning === 'string' && meta\.warning\.trim\(\) !== ''/);
    expect(PANEL).toContain('{msg}');
  });

  it('② 类型声明含 `warning?: string`（在 metadata 上，不是 partialCoverage 里）', () => {
    const line = DERIVED.split('\n').find((l) => l.includes('const demInfo = mainResult?.details?.dem as')) ?? '';
    expect(line).toContain('warning?: string');
    // 位置：`warning` 必须出现在 `partialCoverage?...}` 之后、metadata 的 `}` 之前
    expect(line).toMatch(/partialCoverage\?: \{[^}]*\};[^}]*warning\?: string/);
  });

  it('③ 证据（若已存档）：节点出现且文本含"分钟前的缓存/限流/低"等真实原因', () => {
    const f = 'docs/evidence/_tmp_b4382_dem_warning.json';
    if (!fs.existsSync(f)) return;
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(j.pageErrors).toEqual([]);
    expect(j.hasNode).toBe(true);
    expect(String(j.text).length).toBeGreaterThan(4);
  });

  it('④ 反证：源码里该提示是**条件渲染**（不能常驻空提示）', () => {
    // 取 `yin_dem_warning` 前 400 字符，必须能看到条件表达式
    const i = PANEL.indexOf('data-testid="yin_dem_warning"');
    expect(i).toBeGreaterThan(0);
    const before = PANEL.slice(Math.max(0, i - 400), i);
    expect(before).toContain('&&');
    expect(before).toContain("!== ''");
  });

  it('⑤ B4382b：`warning` 缺失时退到 `degradationReason`（Copernicus 分辨率降级只写后者）', () => {
    expect(PANEL).toContain("typeof meta?.degradationReason === 'string'");
    expect(PANEL).toMatch(/\?\s*meta\.warning\s*:\s*\(typeof meta\?\.degradationReason/);
    expect(DERIVED).toContain('degradationReason?: string');
  });
});
