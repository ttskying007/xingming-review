/**
 * B5605 —— **"默认未勾选"必须说出来**（用户："所有内容都要导出"）
 *
 * 现状：`ml_events`（事件应期）与 `ml_liuyue`（流月细断）在 registry 里 `defaultEnabled:false`
 * （事件要等 8.4s 聚合模块，B5283 的成本决定），而 ExportPanel 此前**没有任何提示** ——
 * 用户点"导出"会以为已经导出全部内容。
 *
 * 处理：只**如实告知 + 指向全选**（不改默认值：默认值是产品/成本决定，不是本轮能拍的）；
 * 本锁钉三件事：①提示存在且列出来两个默认关闭章；②未勾选时才出现（勾上就消失）；
 * ③"全选"仍然覆盖全部章节（不能因为加了提示反而少导）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const SRC = 'src/components/panels/ExportPanel.tsx';

describe('B5605 导出面板「默认未勾选」提示', () => {
  it('① 默认关闭的章节只有两个，且提示把它们点出来', () => {
    const off = getSectionsByCategory('mingli').filter((s) => !s.defaultEnabled);
    expect(off.map((s) => s.id).sort()).toEqual(['ml_events', 'ml_liuyue']);
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('data-testid="export_default_off_hint"');
    expect(src).toContain('默认未包含');
    // 只列出"未勾选"的默认关闭章（勾上就消失）
    expect(src).toContain('!s.defaultEnabled && !checked.includes(s.id)');
  });

  it('② 提示指向「全选」且全选仍是全章节（不改行为）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('点右上「全选」可导出完整内容');
    // toggleAll 的行为：未全选则设成 catSections 全 id
    expect(src).toContain('catSections.map((s) => s.id)');
  });

  it('③ 默认值不许被偷偷改成全部勾选（成本口径 B5283 仍有效）', () => {
    const off = getSectionsByCategory('mingli').filter((s) => !s.defaultEnabled).map((s) => s.id);
    expect(off).toContain('ml_events');
  });
});
