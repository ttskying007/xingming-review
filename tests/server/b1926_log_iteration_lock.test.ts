/**
 * B1926 锁：日志批第 13 轮（1001 全日零缺陷轮）
 * 扫描：user_activity-20261001.jsonl 861 行；4xx/5xx 全零；announcement-quad 61 次全 200（B1866 收敛持续）；慢请求 6 条全为 yin 全链计算 200。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');

describe('B1926 日志批第 13 轮锁', () => {
  it('1.1 台账 B1926 条目在盘（零缺陷结论固化）', () => {
    expect(ledger).toContain('B1926（四百八十一');
    expect(ledger).toContain('日志批第 13 轮');
    expect(ledger).toContain('4xx/5xx 全零');
  });

  it('1.2 B1866 收敛口径存续（announcement-quad 61 次全 200）', () => {
    expect(ledger).toContain('announcement-quad 404×306→本轮 61 次全 200');
  });

  it('1.3 B1916 短路源锚在盘（fuseFutileForChain 持续护航夜间批量作业）', () => {
    const dem = readFileSync('src/engine/fengshui/dem_client.ts', 'utf-8');
    expect(dem).toContain('fuseFutileForChain');
    expect(dem).toContain('CORRELATED_SOURCE_PAIRS');
  });

  it('1.4 calc 双口径源锚存续（P3 候选挂账）', () => {
    const panel = readFileSync('src/components/panels/FengshuiYinPanel.tsx', 'utf-8');
    expect(panel).toContain("reportActivity('calc'");
    expect(panel).toContain("engine: 'yin'");
  });

  it('1.5 无新修复项声明（观测批三态对照完整）', () => {
    expect(ledger).toContain('无新修复项');
    expect(ledger).toContain('凌晨 02-05 批量阴宅分析作业第 3 次出现');
  });
});
