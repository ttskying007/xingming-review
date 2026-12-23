/**
 * B4142 — 「扩展分析降级」提示的**纯函数**（B4139 只测了 null 路径）
 *
 * 面板没有 render 测试基础设施（依赖大量 props/store），所以「降级时显示什么」此前未验证。
 * 按 B4063 的先例把文案生成抽成 `formatExtendedDegraded`，单测三条路径：
 * 无降级 ⇒ null；有降级 ⇒ 含 section+reason；reason 截断 40。
 */
import { describe, it, expect } from 'vitest';
import { formatExtendedDegraded, EXTENDED_DEGRADED_REASON_MAX } from '../../src/components/panels/yin/extended_degraded_text';

describe('B4142 扩展分析降级文案', () => {
  it('锁1：null / undefined / 空数组 ⇒ null（正常地块不渲染）', () => {
    expect(formatExtendedDegraded(null)).toBeNull();
    expect(formatExtendedDegraded(undefined)).toBeNull();
    expect(formatExtendedDegraded([])).toBeNull();
    expect(formatExtendedDegraded('not-an-array')).toBeNull();
  });

  it('锁2：有降级 ⇒ 含"扩展分析降级"与逐项 section/reason', () => {
    const s = formatExtendedDegraded([
      { section: '龙法深化', reason: 'boom' },
      { section: '砂法扩展', reason: 'oops' },
    ]);
    expect(s).toContain('扩展分析降级');
    expect(s).toContain('龙法深化（boom）');
    expect(s).toContain('砂法扩展（oops）');
    expect(s).toContain('；');
  });

  it('锁3：reason 截断到 40（防长文案撑破布局）', () => {
    const long = 'x'.repeat(200);
    const s = formatExtendedDegraded([{ section: '水法细分', reason: long }])!;
    expect(s).toContain('水法细分（' + 'x'.repeat(EXTENDED_DEGRADED_REASON_MAX) + '）');
    expect(s).not.toContain('x'.repeat(EXTENDED_DEGRADED_REASON_MAX + 1));
  });

  it('锁4：缺 section/reason 不崩（退化文案）', () => {
    expect(formatExtendedDegraded([{}])).toContain('未知');
    expect(formatExtendedDegraded([{ section: '热区' }])).toContain('热区');
  });

  it('锁5（位置锁）：面板确实调用该纯函数', () => {
    const panel = require('node:fs').readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(panel).toContain("from './extended_degraded_text'");
    expect(panel).toContain('formatExtendedDegraded(');
  });
});
