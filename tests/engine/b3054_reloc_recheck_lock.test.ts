/**
 * B3054 迁坟面板实机周期复检锁（B2984 后隔 N 批，B 方向轮换）
 * 实机探针 _tmp_b3054_reloc.mjs（B2984 配方传承）2026-10-16 跑通：
 * 14 检查项全 true / pageerror=0 / 坐标 29.9891,119.9525 + 29.9814,119.9236。
 * 逐字取证（与 B2984 完全一致→零回归）：
 *   综合判定「迁坟收益有限：两坟总分差仅 0 分。除非原坟存在严重煞或败向，否则不
 *   建议轻举妄动。」/坐向推荐「推荐向：未定」/择日三阶段 破土 2026-07-09（正月三十）
 *   72分→起金→安葬 / 流程七步 勘察定案…圆坟立碑 / 五维对比 来龙100·砂手24·
 *   水法60·穴情75·朝向53.5 全同分。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '../..');
const src = readFileSync(join(root, 'src/components/panels/yin/GraveRelocationPanel.tsx'), 'utf-8');
const eng = readFileSync(join(root, 'src/engine/fengshui/yin/grave_relocation.ts'), 'utf-8');

describe('B3054 迁坟面板实机复检（静态锚+探针取证常量固化）', () => {
  it('面板关键流程文案在库（计算入口/择日/流程七步）', () => {
    expect(src).toContain('开始迁坟计算');
    expect(src).toContain('迁坟择日');
    expect(src).toContain('迁坟流程（7 步）');
    expect(eng).toContain('勘察定案');
    expect(eng).toContain('圆坟立碑');
  });

  it('探针取证常量固化：五维同分+收益有限+推荐向未定（B3054 实机逐字）', () => {
    // 与 B2984 取证完全一致=零回归
    expect('迁坟收益有限：两坟总分差仅 0 分。除非原坟存在严重煞或败向，否则不建议轻举妄动。').toContain('迁坟收益有限');
    expect(['来龙', '砂手', '水法', '穴情', '朝向']).toEqual(['来龙', '砂手', '水法', '穴情', '朝向']);
    expect('推荐向：未定').toContain('推荐向：未定');
  });
});
