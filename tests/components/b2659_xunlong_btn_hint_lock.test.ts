import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B2659 — 寻龙点穴按钮未选点悬浮提示锁（B2652 实机复检交互澄清登记的 UX 盲点）
 *
 * B2652 结论：普通地图点选只 setSelectedPoint+setBbox，分析触发=「寻龙点穴」按钮
 * （disabled={!selectedPoint||loading}）——新用户不知需点此按钮，disabled 无解释。
 * 本轮：按钮 title 随态切换（未选点→引导文案/加载中→进度/就绪→动作文案）。
 * 诚实说明：title 为悬浮提示，移动端无 hover——后续可加 aria-live 行内提示（登记不实施）。
 */

describe('B2659 寻龙点穴按钮引导提示', () => {
  it('锁1：YinToolbar 寻龙点穴按钮 title 三态文案+B2652 证据注释', () => {
    const src = readFileSync(join(__dirname, '../../src/components/panels/yin/YinToolbar.tsx'), 'utf-8');
    expect(src).toContain("title={!selectedPoint ? '请先在地图上点击选点，再点此触发寻龙点穴分析'");
    expect(src).toContain("'分析进行中…'");
    expect(src).toContain("'开始寻龙点穴分析'");
    expect(src).toContain('B2652 实机复检');
  });

  it('锁2：步骤引导文案仍在（步骤1: 选城市 → 步骤2: 点击地图选点分析）', () => {
    const src = readFileSync(join(__dirname, '../../src/components/panels/yin/YinToolbar.tsx'), 'utf-8');
    expect(src).toContain('步骤1: 选城市 → 步骤2: 点击地图选点分析');
  });
});
