/**
 * B5411 —— 面板「砂水·形家要素」漏掉 cityForms / xiaxuHejin
 *
 * 导出 B5392 已显示城墙水与峡序合襟；面板卡只读 sands/tianmen/waterJu/jiuqu，
 * 引擎产出的 `cityForms`（3 条）与 `xiaxuHejin` 在面板不可见。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5411 阴宅面板砂水扩展', () => {
  it('① 面板渲染 cityForms 与 xiaxuHejin', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('waterExtendedData.cityForms');
    expect(src).toContain('waterExtendedData.xiaxuHejin');
    expect(src).toContain('城墙水:');
    expect(src).toContain('峡序合襟:');
  });

  it('② useYinDerived 类型包含 result.form，不再用 unknown[]', () => {
    const src = fs.readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');
    expect(src).toContain('cityForms: Array<{ result?: { form?: string');
    expect(src).toContain('xiaxuHejin: { description?: string }');
  });
});
