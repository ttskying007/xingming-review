import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { executePassageRules, isDimensionScored } from '../../src/engine/fengshui/passage_rule_engine';
import type { PassageRuleContext } from '../../src/engine/fengshui/passage_rule_engine';

/**
 * B4866 —— 导出侧（风水 PDF）也把"本场景不计分"的条文写成「+N 分」（B4864/B4865 的第三面）
 *
 * 面板已按 `isDimensionScored(dimension, scene)` 显示"分数/引据"，但 **PDF 不 import 引擎**
 * （`b3006`：导出面板闭包应零 engine 依赖）⇒ 只能在引擎侧把结论**算好写进字段**。
 *
 * 本批：`PassageEvidence.scored: boolean`（引擎按 `ctx.type` 算），PDF 读它；
 * 旧报告没有该字段 ⇒ **不显示分数徽标**（不编造"计分"，B4424 从严口径）。
 */

const ENGINE = fs.readFileSync('src/engine/fengshui/passage_rule_engine.ts', 'utf8');
const PDF = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');

const CTX: PassageRuleContext = {
  type: 'yin', sitting: '子', facing: '午', schools: [],
  yinFeatures: {}, yangFeatures: [], tokens: new Set(['have_water', 'water_in_front']),
} as unknown as PassageRuleContext;

describe('B4866 导出侧条文分色必须按 scored', () => {
  it('① 类型与填充：`scored` 由 `isDimensionScored(rule.dimension, ctx.type)` 决定', () => {
    expect(ENGINE).toContain('scored: boolean;');
    expect(ENGINE).toContain('scored: isDimensionScored(rule.dimension, ctx.type)');
  });

  it('② **行为**：阴宅报告里五维 scored=true、overall scored=false（且比例非极端）', () => {
    const ev = executePassageRules(CTX);
    expect(ev.length).toBeGreaterThan(20);
    const bad: string[] = [];
    for (const e of ev) {
      if (e.scored !== isDimensionScored(e.dimension, 'yin')) bad.push(`${e.dimension}:scored=${e.scored}`);
    }
    expect(bad, `scored 与矩阵不一致：${bad.slice(0, 5).join(', ')}`).toHaveLength(0);
    const overall = ev.filter((e) => e.dimension === 'overall');
    expect(overall.length, '样例里应有 overall 维度条文（否则本锁没意义）').toBeGreaterThan(0);
    expect(overall.every((e) => e.scored === false)).toBe(true);
    const scoredRatio = ev.filter((e) => e.scored).length / ev.length;
    expect(scoredRatio).toBeGreaterThan(0.2);
    expect(scoredRatio).toBeLessThan(0.99);
  });

  it('③ PDF：只有 `ev.scored === true` 才显示分数，否则写「引据（本场景不计分）」', () => {
    expect(PDF).toContain('const scored = ev.scored === true;');
    expect(PDF).toContain('引据（本场景不计分）');
    /**
     * 反证：不许无条件写"${...}分" —— 断言 `scored` 出现在「分数模板」与「引据」**之间**
     * （不能依赖换行：文件是 CRLF，`\n` 匹配不上，B4864/B4865 已踩过）。
     */
    const iScored = PDF.indexOf('const scored = ev.scored === true;');
    const iRef = PDF.indexOf('引据（本场景不计分）');
    const iScoreTpl = PDF.indexOf('toFixed(1)}分');
    expect(iScored).toBeGreaterThan(-1);
    expect(iRef).toBeGreaterThan(iScored);
    expect(iScoreTpl).toBeGreaterThan(iScored);
  });

  it('④ **反证**：旧报告（无 scored 字段）不得显示分数（`=== true` 严格比较）', () => {
    expect(PDF).toContain('ev.scored === true');
    expect(PDF).not.toContain('const scored = ev.scored;');
    expect(PDF).not.toContain('const scored = ev.scored ?? ');
  });

  it('⑤ 三面同源：面板用 `isDimensionScored`、PDF 读引擎算好的 `scored`（不各写判断）', () => {
    const yin = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    const yang = fs.readFileSync('src/components/panels/yang/YangResultsPanel.tsx', 'utf8');
    expect(yin).toContain('isDimensionScored');
    expect(yang).toContain('isDimensionScored');
    // PDF 侧不许出现矩阵常量（否则又是一份实现）
    expect(PDF).not.toContain('CONSUMED_YIN_DIMENSIONS');
    expect(PDF).not.toContain("'overall'");
  });
});
