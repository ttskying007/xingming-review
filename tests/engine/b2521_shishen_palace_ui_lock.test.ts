
/**
 * B2521 测试锁：十神宫位断语前端展示（B2519 引擎接线的前端补全）
 *
 * 审计（数据完整性⑥「前端显示遗漏」）：B2519 将 40 组合「十神×宫位」断语接进
 * calculateBazi 产出 chart.shishenPalaceReadings，但 UI 零消费——用户看不到该层断语。
 * 本轮修复：BaziPanel「高级信息」段（穷通宝鉴同款容器）渲染宫位断语列表
 * （宫位·十神 + description）。
 *
 * 附带三态闭合（B2519 遗留三幽灵模块定性，无代码改动）：
 * - bazi_minghai_juan8_verses = 设计内纯标注登记（bazi_patterns.MINGHAI_JUAN8_PATTERNS
 *   已把诗断转化为格局参与判定；verses 文件为对拍语料，红线 3/4 纯标注不接线）→「已实现」
 * - bazi_shentou_lu = 纯解释型语料（红线 5 不计分），零消费维持登记 →「诚实说明差距（待展示位）」
 * - bazi_verification = B388 既有孤儿模块登记（生产链为 ai_verification/time_rectification.ts）→「已登记」
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf-8');

describe('B2521 十神宫位断语 UI 展示', () => {
  const panel = read('src/components/panels/BaziPanel.tsx');

  it('BaziPanel 渲染 chart.shishenPalaceReadings（宫位·十神+断语）', () => {
    expect(panel).toContain('chart.shishenPalaceReadings');
    expect(panel).toContain('📜 十神宫位断语');
    expect(panel).toContain('透干×宫位');
    expect(panel).toContain('sp.palace');
    expect(panel).toContain('sp.description');
  });

  it('BaziChart 类型自带字段（bazi_engine 接口，无强转 hack）', () => {
    const engine = read('src/engine/bazi/bazi_engine.ts');
    expect(engine).toContain('shishenPalaceReadings?: ReturnType<typeof analyzeShishenDistribution>');
    expect(panel).not.toContain('(chart as Record<string, unknown>)');
  });

  it('三态闭合证据：minghai 诗断已转化为格局（patterns 引用），verses 供对拍', () => {
    const patterns = read('src/engine/bazi/bazi_patterns.ts');
    expect(patterns).toContain('MINGHAI_JUAN8_PATTERNS');
    const verses = read('src/engine/bazi/bazi_minghai_juan8_verses.ts');
    expect(verses).toContain('纯标注');
  });
});
