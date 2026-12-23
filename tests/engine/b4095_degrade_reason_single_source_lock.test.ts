/**
 * B4095 — 降级原因**三处单一真源**：`xueQingDegradedReason` / `veinStandardDegradedReason` / `extendedDegradedSections`
 *
 * 这三处都是"try/catch 里的输出字段"（B4091 普查发现），此前 catch 只 `console.warn`
 * ⇒ 面板对应块静默消失。现统一：**失败原因进 details**，面板/导出可明说"这块为什么没有"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const IDX = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
const EXT = fs.readFileSync('src/engine/fengshui/yin/extended_analysis.ts', 'utf8');

describe('B4095 降级原因透出', () => {
  it('锁1：veinStandard 失败有 reason 并在 details 透出', () => {
    expect(IDX).toContain('let veinStandardDegradedReason: string | undefined;');
    expect(IDX).toContain('veinStandardDegradedReason = String((e as Error)?.message ?? e).slice(0, 100);');
    const dIdx = IDX.indexOf('const details: Record<string, unknown> = {');
    expect(IDX.indexOf('veinStandardDegradedReason,', dIdx)).toBeGreaterThan(dIdx);
  });

  it('锁2：xueQing 同样（B4094）', () => {
    expect(IDX).toContain('xueQingDegradedReason,');
  });

  it('锁3：extended 六处子分析都有 degradedSections（B4091）', () => {
    const warns = (EXT.match(/console\.warn\('\[扩展分析\]/g) || []).length;
    const marks = (EXT.match(/markDegraded\('/g) || []).length;
    expect(marks).toBe(warns);
    expect(IDX).toContain('extendedDegradedSections: extendedAnalysis?.degradedSections');
  });

  it('锁3b（B4095b）：xueQing 缺失的**两种原因**都要有 reason（异常 / 无主穴候选）', () => {
    expect(IDX).toContain("xueQingDegradedReason = '无主穴候选（bestPoints 为空），穴情四件套未计算';");
  });

  it('锁4：三者都是"可选字段"（成功路径不产生/为 undefined，不加噪）', () => {
    // xueQing / veinStandard 用 let + undefined 初值
    expect(IDX).toMatch(/let xueQingDegradedReason: string \| undefined;/);
    expect(IDX).toMatch(/let veinStandardDegradedReason: string \| undefined;/);
    // extended 用条件展开
    expect(EXT).toContain('...(degradedSections.length > 0 ? { degradedSections } : {})');
  });
});
