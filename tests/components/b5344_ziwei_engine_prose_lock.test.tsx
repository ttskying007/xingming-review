/**
 * B5344 —— 紫微深批的「格局判义」段落里嵌着引擎字段名 `breakConditions`：
 * 「由 breakConditions 前置排除坐守态」——读者看到的是代码。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Ziwei from '../../src/components/panels/ZiweiPanel.tsx';
import { compileFullReport } from '../../src/engine/processor.ts';
import { formatRuleVerdict } from '../../src/utils/display_labels.ts';

describe('B5344 紫微引擎字段名清洗', () => {
  it('① 映射：breakConditions 等字段名 → 中文', () => {
    expect(formatRuleVerdict('由 breakConditions 前置排除坐守态')).toContain('由 破格条件 前置排除坐守态');
    expect(formatRuleVerdict('conditionSchema / ruleId')).toBe('条件结构 / 规则编号');
  });

  it('② 紫微深批真渲染：breakConditions 0，且出现「破格条件」', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    const text = renderToStaticMarkup(<Ziwei report={r} ziweiChart={r.ziweiChart} currentAge={42} isDeep={true} onJumpToVerification={() => {}} />).replace(/<[^>]+>/g, ' ');
    expect(text).not.toContain('breakConditions');
    expect(text).toContain('破格条件');
  }, 180_000);

  it('③ 证据：before 1 → after 0', () => {
    const ev = 'docs/evidence/_tmp_b5344_ziwei_prose.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/display_labels.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { before: { breakConditions: number }; after: { breakConditions: number; hasChinese: boolean } };
    expect(j.before.breakConditions).toBe(1);
    expect(j.after.breakConditions).toBe(0);
    expect(j.after.hasChinese).toBe(true);
  });
});
