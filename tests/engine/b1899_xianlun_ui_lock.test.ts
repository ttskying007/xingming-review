// B1899 锁：dayun 面板消费 xianlunNotes/zhushiClauses 的 UI 渲染（B1891 接线消费端）
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const panel = readFileSync('src/components/visualizations/QizhengLiunianPanel.tsx', 'utf-8');

describe('B1899 限说注记 UI 渲染锁', () => {
  it('1.1 大限概要展开区渲染 xianlunNotes（统论限说注记标题+rule/ageRange/verdict）', () => {
    expect(panel).toContain('step.xianlunNotes && step.xianlunNotes.length > 0');
    expect(panel).toContain('统论限说注记');
    expect(panel).toMatch(/n\.rule/);
    expect(panel).toMatch(/n\.ageRange/);
    expect(panel).toMatch(/n\.verdict/);
  });

  it('1.2 渲染 zhushiClauses（诸煞倒限·十忌条文标题+逐条）', () => {
    expect(panel).toContain('step.zhushiClauses && step.zhushiClauses.length > 0');
    expect(panel).toContain('诸煞倒限·十忌条文');
    expect(panel).toMatch(/zhushiClauses\.map/);
  });

  it('1.3 渲染位置在古籍引用之后（classic 块内尾部）+ 展开态守卫', () => {
    const classicIdx = panel.indexOf('{step.classic && (');
    const xianlunIdx = panel.indexOf('step.xianlunNotes && step.xianlunNotes.length > 0');
    expect(classicIdx).toBeGreaterThan(0);
    expect(xianlunIdx).toBeGreaterThan(classicIdx);
    // 展开态块内（isExpanded 守卫之后）
    const expandedIdx = panel.indexOf('{isExpanded && (');
    expect(xianlunIdx).toBeGreaterThan(expandedIdx);
  });

  it('1.4 引擎接线仍在（B1891 双字段导出）', () => {
    const eng = readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8');
    expect(eng).toContain('xianlunNotes');
    expect(eng).toContain('zhushiClauses');
  });
});
