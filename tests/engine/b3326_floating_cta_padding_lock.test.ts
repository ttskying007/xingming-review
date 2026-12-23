import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B3326 — 门店 3D「人气」模式复检 + 浮动 CTA 遮挡图例修复
 *
 * 实机复检：效果图 → 人气 tab 可切换、场景继续渲染（双画布 780）、pageerror 0。
 * 同时发现真实遮挡：浮动按钮「🏪 生成门店布局方案」压住底部「图例说明」卡
 * （实测 legend 731-814 / CTA 824-866 修复前重叠，风场峰值文案被盖住）。
 * 修复：ThreePaneLayout 在存在 floatingAction 时给中央滚动区预留 `pb-16`。
 */

describe('B3326 浮动 CTA 不遮挡内容', () => {
  it('锁1：有 floatingAction 时中央区预留底部空间', () => {
    const src = readFileSync(join(__dirname, '../../src/components/layout/ThreePaneLayout.tsx'), 'utf-8');
    expect(src).toContain("${floatingAction ? 'pb-16' : ''}");
    expect(src).toContain('避免 CTA 遮挡最后一块内容');
  });

  it('锁2：浮动层仍为居中绝对定位（布局契约不变）', () => {
    const src = readFileSync(join(__dirname, '../../src/components/layout/ThreePaneLayout.tsx'), 'utf-8');
    expect(src).toContain('absolute bottom-3 left-1/2 -translate-x-1/2 z-20');
  });
});
