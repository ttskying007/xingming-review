
/**
 * B2519 测试锁：十神宫位断语接线（幽灵模块 bazi_shishen_distribution 激活）
 *
 * 审计发现（A 方向批算准确性）：40 组合「十神×宫位」断语库（bazi_shishen_distribution.ts
 * 19KB）实装后仅被自身测试引用，从未进入批算主流程——批算报告不产出该层断语，
 * 属「语料实装但未接线」数据完整性缺口。
 *
 * 本轮修复：bazi_engine.ts calculateBazi 在穷通宝鉴用神段前调用 analyzeShishenDistribution，
 * 四柱天干十神（tenDeityGan，日主跳过）逐柱匹配，结果挂 baseChart.shishenPalaceReadings；
 * 异常降级不阻塞（与 ancientReadings 同款）。藏干不参与（宫位断语以透干为纲，诚实不扩写）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { SHISHEN_PALACE_READINGS, analyzeShishenDistribution } from '../../src/engine/bazi/bazi_shishen_distribution';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf-8');

describe('B2519 十神宫位断语接线', () => {
  it('断语库完整性：10 十神 × 4 宫位 = 40 组合', () => {
    expect(SHISHEN_PALACE_READINGS.length).toBe(40);
    const combo = new Set(SHISHEN_PALACE_READINGS.map((r) => `${r.shishen}|${r.palace}`));
    expect(combo.size).toBe(40);
  });

  it('analyzeShishenDistribution 匹配与未命中', () => {
    expect(analyzeShishenDistribution([{ shishen: '正官', palace: '年柱' }])).toHaveLength(1);
    // 不存在组合（误输入）返回空
    expect(analyzeShishenDistribution([{ shishen: '不存在', palace: '年柱' }])).toHaveLength(0);
  });

  it('calculateBazi 产出 shishenPalaceReadings（1984-02-05 甲子年丙寅月甲辰日，日主甲木）', () => {
    const bazi = calculateBazi('1984-02-05 14:30', 116.4, 39.9, 'Asia/Shanghai', '男', false) as Record<string, unknown>;
    const r = bazi.shishenPalaceReadings as Array<{ shishen: string; palace: string; description: string }>;
    expect(Array.isArray(r)).toBe(true);
    expect(r.length).toBeGreaterThan(0);
    // 年柱有断语（甲子年干甲=比肩）
    expect(r.some((x) => x.palace === '年柱')).toBe(true);
    // 每条断语含非空 description（语料真实性）
    for (const x of r) expect(x.description.length).toBeGreaterThan(6);
    // 日主自身（日柱天干=甲）不出现在断语输入（tenDeityGan='日主' 被跳过）
    // 注意：日柱断语可能出现——若日支藏干透出?否——本接线只取 tenDeityGan（天干），
    // 日柱天干恒为日主→跳过→r 中不应有 palace==='日柱'
    expect(r.some((x) => x.palace === '日柱')).toBe(false);
  });

  it('engine 接线代码存在（import+调用+字段+降级）', () => {
    const engine = read('src/engine/bazi/bazi_engine.ts');
    expect(engine).toContain('analyzeShishenDistribution } from "./bazi_shishen_distribution.ts"');
    expect(engine).toContain('baseChart.shishenPalaceReadings = shishenPalace');
    expect(engine).toContain("p.tenDeityGan !== '日主'");
  });
});
