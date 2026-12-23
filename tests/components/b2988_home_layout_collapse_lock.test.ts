/**
 * B2988 锁：home 面板挂载 Layout 治理
 * 瓶颈（B2986 CDP trace 实测）：home 挂载 Layout 969ms×28、max 636ms 单块
 * 手段：FengshuiHomeLayoutPanel 次要三卡（户型方案库/预设户型模板/风水参数）defaultOpen=false
 * 依据：CollapsibleCard 内部 {open && children}——收起卡挂载时子树完全不渲染
 * 红线：主入口「户型输入」必须保持展开（首屏可操作路径）；三卡标题字符串必须保留（b2673 源码断言）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

const SRC = readFileSync(
  join(__dirname, '../../src/components/panels/FengshuiHomeLayoutPanel.tsx'),
  'utf-8',
);

describe('B2988 home 挂载 Layout 治理锁', () => {
  it('次要三卡 defaultOpen={false}（户型方案库/预设户型模板/风水参数）', () => {
    // 每张次要卡的开卡行都必须带 defaultOpen={false}
    expect(SRC).toMatch(/CollapsibleCard title="户型方案库" defaultOpen=\{false\}/);
    expect(SRC).toMatch(/CollapsibleCard title="预设户型模板" defaultOpen=\{false\}/);
    expect(SRC).toMatch(/defaultOpen=\{false\}\s*\n?\s*>?\s*$/m.test(SRC) ? /Compass[\s\S]{0,80}风水参数[\s\S]{0,120}defaultOpen=\{false\}/ : /风水参数[\s\S]{0,120}defaultOpen=\{false\}/);
  });

  it('主入口「户型输入」保持展开（不得加 defaultOpen={false}）', () => {
    const entry = SRC.match(/CollapsibleCard title="户型输入"[^>]*>/);
    expect(entry).toBeTruthy();
    expect(entry![0]).not.toContain('defaultOpen');
  });

  it('三卡标题字符串保留（b2673 源码断言依赖）', () => {
    expect(SRC).toContain('户型方案库');
    expect(SRC).toContain('预设户型模板');
    expect(SRC).toContain('风水参数');
  });

  it('CollapsibleCard 组件维持条件渲染语义（收起即不渲染子树）', () => {
    const cc = readFileSync(
      join(__dirname, '../../src/components/common/CollapsibleCard.tsx'),
      'utf-8',
    );
    expect(cc).toContain('{open && <div className="mt-2">{children}</div>}');
  });
});
