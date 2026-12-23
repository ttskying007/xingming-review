/**
 * B942 永久测试：姓名学显示缺口补建（用户指令③）
 *
 * 审计：解析 `NameAnalysisResult` / `WuGeResult` / `NamingResult` 全字段对拍
 * src/components 消费面 → 前两者 0 缺口 ✓；`NamingResult` 有 2 项未直接展示：
 * `missingElements`（缺失/过弱五行）与 `needElements`（需补五行，命名建议的核心依据）。
 * 原 NamingTab 仅用 `elementCounts` 推导「缺」标记，未展示引擎给出的需补五行。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

function read(p: string): string {
  return readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
}

describe('B942 姓名学取名建议五行显示', () => {
  const s = read('src/components/panels/name/NamingTab.tsx');

  it('missingElements / needElements 已直接渲染', () => {
    expect(s).toContain('result.missingElements');
    expect(s).toContain('result.needElements');
    expect(s).toContain('缺失五行');
    expect(s).toContain('需补五行');
  });

  it('保留原有 elementCounts 五行概览（不替代）', () => {
    expect(s).toContain('result.elementCounts');
    expect(s).toContain('命局五行概览');
  });

  it('引擎侧两字段确为真实产出', () => {
    const eng = read('src/engine/name/bazi_naming_engine.ts');
    expect(eng).toContain('missingElements: string[];');
    expect(eng).toContain('needElements: string[];');
    // 返回对象赋值形态：`missingElements: missing,` 与简写 `needElements,`
    expect(eng).toContain('missingElements: missing');
    expect(eng).toContain('needElements,');
  });
});
