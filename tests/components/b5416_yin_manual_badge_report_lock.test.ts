/**
 * B5416 —— 手动修正徽标只读本地 store，加载历史报告后消失
 *
 * 现场：导出「手动干预记录」读 `details.manualOverrides`；
 * 面板徽标 `manualOverrideKeys = Object.keys(overrides)` 只读本地 store。
 * 换浏览器/清缓存后打开历史报告，报告有覆盖记录但徽标显示 0。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5416 手动修正徽标来源', () => {
  it('① 徽标键合并 store 与 details.manualOverrides', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('details as { manualOverrides?: unknown }');
    expect(src).toContain('reportKeys');
    expect(src).toContain('new Set([...Object.keys(overrides), ...reportKeys])');
  });
});
