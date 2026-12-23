/**
 * B5444 —— cityForms 全部缺 form 时，面板显示「3 条（）」
 *
 * 引擎正常有 form，但旧/外部数据可能只有 result 其他字段；
 * 空括号应省略，而不是输出「N 条（）」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5444 城墙水空形态', () => {
  it('① 面板只有 formsText 非空才拼括号', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('const formsText = formatCityForms(');
    expect(src).toContain("return formsText ? `（${formsText}）` : '';");
  });
});
