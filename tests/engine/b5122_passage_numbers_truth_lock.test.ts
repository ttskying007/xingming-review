/**
 * B5122 —— **文档里的“条文总量/覆盖率”是旧的（而且旧得很危险）**
 *
 * 现场（2026-11-26）：AGENTS §三/§九 与 `docs/fengshui_rules_application_audit.md` 都写着
 * 「6925 条 / 6130 可执行 / **88.5%**」。直接跑 `runCoverageAudit()`：
 *
 * ```json
 * { "total": 8075, "withRule": 6346, "ratio": 0.7858,
 *   "byVerification": { "verified_original": 7353, "paraphrased": 650, "inferred": 49, "modern_composition": 23 },
 *   "sources": 78, "rulesConsumed": 6346, "rulesUnconsumed": 0 }
 * ```
 *
 * ⇒ 不是“数字抄错”，而是**分母变了**：条文 **+1,150**、可执行只 **+216**
 * ⇒ 覆盖率从 88.5% 掉到 **78.6%**。**新增的 1,150 条绝大多数还没接规则** —— 这是实质结论，
 * 而旧文档把它盖成了“88.5% 很好”。
 *
 * 本锁：文档里的三个数必须等于**运行时真值**（改条文库必须同步改文档）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit.ts';

const report = runCoverageAudit() as unknown as {
  total: number;
  byVerification: Record<string, number>;
  ruleCoverage: { withRule: number; ratio: number; noRule?: number; noRuleWithKeywords?: number };
  bySources?: unknown;
  wiring?: { rulesConsumed?: number; rulesUnconsumed?: number };
};

const DOC = fs.readFileSync('docs/fengshui_rules_application_audit.md', 'utf8');
const AGENTS = fs.readFileSync('AGENTS.md', 'utf8');

const pct = (n: number) => (n * 100).toFixed(1);

describe('B5122 条文库数字必须与运行时一致', () => {
  it('① 审计报告：总量 / 可执行 / 覆盖率三个数与 `runCoverageAudit()` 相同', () => {
    expect(report.total).toBeGreaterThan(1000); // 前提：真跑到了数据
    expect(DOC, `报告里的条文总量不是 ${report.total}`).toContain(`| 条文总量 | ${report.total} |`);
    expect(DOC, `报告里的可执行数不是 ${report.ruleCoverage.withRule}`)
      .toContain(`${report.ruleCoverage.withRule}（${pct(report.ruleCoverage.ratio)}%）`);
  });

  it('② AGENTS 两处引用也必须是同一组数（§三 条文库 / §九 审计索引）', () => {
    // §三：`passages/`（**N 个来源、M 条**，…）
    expect(AGENTS).toMatch(/条文库 `passages\/`（\*\*\d+ 个来源、[\d,]+ 条\*\*/);
    const srcCount = Array.isArray(report.bySources) ? report.bySources.length : Object.keys(report.bySources ?? {}).length;
    expect(AGENTS).toContain(`${srcCount} 个来源`);
    // §九：审计索引里的三个数
    expect(AGENTS).toContain(`**${report.total.toLocaleString('en-US')} 条条文 / ${report.ruleCoverage.withRule.toLocaleString('en-US')} 条可执行规则 / ${pct(report.ruleCoverage.ratio)}%**`);
  });

  it('③ 表格里的旧数字必须消失（正文可以提“历史对照”，表格不许并存）', () => {
    /** 只看**表格行**：正文里写“旧基线 6925 → 8075”是解释变化，不是残留 */
    const tableRows = DOC.split(String.fromCharCode(10)).filter((l) => l.trim().startsWith('|'));
    const bad = tableRows.filter((l) => /6925|6130|88\.5%/.test(l));
    expect(bad, `表格里仍有旧值：${bad.join(' / ')}`).toEqual([]);
    // AGENTS 不许残留旧条形数（正文说“旧基线”也不行 —— 那份是索引，不是变更说明）
    expect(AGENTS).not.toContain('6925');
  });

  it('④ 反证·不是“把表删空”通过的：验证状态四档齐全且加起来等于总量', () => {
    const v = report.byVerification;
    const sum = v.verified_original + v.paraphrased + v.inferred + v.modern_composition;
    expect(sum).toBe(report.total);
    expect(DOC).toContain(`| 原文核验（verified_original） | ${v.verified_original}（${pct(v.verified_original / report.total)}%） |`);
    // 四个档位名都在表里出现
    for (const k of ['verified_original', 'paraphrased', 'inferred', 'modern_composition']) {
      expect(DOC).toContain(k);
    }
  });

  it('⑤b（B5124）**“无 rule”必须与“死数据”区分**：报出 noRule / noRuleWithKeywords，且两者相等', () => {
    const rc = report.ruleCoverage;
    expect(typeof rc.noRule).toBe('number');
    expect(typeof rc.noRuleWithKeywords).toBe('number');
    // 目前：无 rule 的全部都带 keywords（可被引文检索）
    expect(rc.noRuleWithKeywords).toBe(rc.noRule);
    expect(rc.noRule).toBe(report.total - rc.withRule);
    // 文档也要写清“不是死数据”与三处引文消费方
    expect(DOC).toContain(String(rc.noRule));
    expect(DOC).toContain('不是死数据');
    expect(DOC).toContain('citation_resolver');
  });

  it('⑤ 报告里必须写明“覆盖率下降是因为分母变大”（否则读者会以为退步）', () => {
    expect(DOC).toContain('分母');
    expect(DOC).toContain('+1,150');
    expect(DOC).toContain('还没接上规则');
  });
});
