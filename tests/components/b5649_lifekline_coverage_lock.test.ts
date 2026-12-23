/**
 * B5649 —— 人生 K 线：**有效系统数**上屏（审计 SCORE-07 的可核对部分）。
 *
 * 审计要求「区分真实 50 与回填 50、展示有效权重占比」，同时明确「不在热补丁偷换权重」。
 * 本批口径：
 *   - 权重一个字没改（仍是 20/20/15/12/12/11/10）；
 *   - 每个 YearPoint 带 `coverage = { used, total: 7, backfilled }`；
 *   - 悬停面板显示「有效系统 N/7（回填 M）」，回填 >0 时用琥珀色 + 说明「不代表真实评分」。
 *
 * 说明：`computeLifeScores` 未导出（导出会触发零引用导出棘轮），
 * 所以这里用"源码契约锁 + 七政 detailed 单测"两层证据（见 b5649_qizheng_score_detail_lock）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const PANEL = read('src/components/panels/LifeKlinePanel.tsx');

describe('B5649 · 有效系统数（不回填冒充真实分）', () => {
  it('权重未被改动（审计要求：不偷换权重）', () => {
    expect(PANEL).toContain('huangji: 0.2, bazi: 0.2, ziwei: 0.15, tieban: 0.12, shaozi: 0.12, dading: 0.11, qizheng: 0.1');
    // 反证：出现"归一化到有效系数"这类改动就红
    expect(PANEL).not.toContain('COMPOSITE_WEIGHTS[key] /');
  });

  it('七政走 detailed 版本（能区分回填）', () => {
    expect(PANEL).toContain('computeQizhengYearScoreDetailed');
    expect(PANEL).toContain('qDetail.fallback');
    expect(PANEL).not.toContain('computeQizhengYearScore(astroChart');
  });

  it('七个系统各自有 used 标记，并汇总成 coverage', () => {
    for (const v of ['hUsed', 'bUsed', 'zUsed', 'tUsed', 'sUsed', 'dUsed', 'qUsed']) {
      // bUsed / zUsed 需要先声明后赋值 ⇒ let；其余是 const
      expect(PANEL).toMatch(new RegExp(`(const|let) ${v}`));
    }
    // B5651 起先汇总 systemFlags（带中文标签），再数 used / 列 missing
    expect(PANEL).toMatch(/const usedSystems = systemFlags\.filter\(\(\[, ok\]\) => ok\)\.length/);
    // B5652 起 map 里要按"覆盖上限"加原因 ⇒ 断言开头即可（不锁整行）
    expect(PANEL).toContain('const missingSystems = systemFlags.filter(([, ok]) => !ok)');
    expect(PANEL).toContain('coverage: { used: usedSystems, total: 7, backfilled: 7 - usedSystems, missing: missingSystems }');
  });

  it('悬停面板显示「有效系统 N/7」，回填时有琥珀色与免责说明', () => {
    expect(PANEL).toContain('有效系统');
    expect(PANEL).toContain('data-testid="lifekline-coverage"');
    expect(PANEL).toContain('不代表真实评分');
    expect(PANEL).toContain('backfilled > 0 ? "text-amber-400" : "text-slate-300"');
    // B5651：缺项清单（只说 N/7 读者还得猜缺哪两系）
    expect(PANEL).toContain("missing: missingSystems");
    expect(PANEL).toContain('缺数据：');
    // B5652：超出条文覆盖上限时要说"只到 YYYY"，而不是笼统"缺数据"
    expect(PANEL).toContain('条文只到');
    expect(PANEL).toContain('tiebanMaxYear');
  });

  it('coverage 是可选字段（老快照/测试夹具不带也不崩）', () => {
    expect(PANEL).toContain('coverage?: { used: number; total: number; backfilled: number; missing: string[] }');
    expect(PANEL).toContain('hover.point.coverage && (');
  });
});
