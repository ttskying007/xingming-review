import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

/** B844：七政流年面板 sources（古籍引用）渲染守门（B805 范式：引擎产出→面板消费） */

const panelPath = join(__dirname, '../../src/components/visualizations/QizhengLiunianPanel.tsx');

describe('B844 七政流年 sources 渲染守门', () => {
  const src = readFileSync(panelPath, 'utf-8');

  it('面板渲染 report.sources（此前零消费）', () => {
    expect(src).toMatch(/report\.sources\?\.length/);
    expect(src).toContain('古籍依据');
  });

  it('引用条目渲染 book/chapter/quote 三要素', () => {
    expect(src).toContain('{c.book}·{c.chapter}');
    expect(src).toContain('「{c.quote}」');
  });

  it('引擎侧 sources 键仍为 ClassicCitation[]（防契约漂移）', () => {
    const eng = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_liunian_engine.ts'), 'utf-8');
    expect(eng).toMatch(/sources: ClassicCitation\[\]/);
  });
});
