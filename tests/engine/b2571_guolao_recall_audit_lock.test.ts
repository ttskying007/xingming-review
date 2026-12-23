/**
 * B2571 锁：果老 21 条核心观测真值召回审计（A 方向·FN 登记）
 *
 * 方法：3 小样本盘（1990 上海/1985 北京/2001 成都）+ 20 盘大样本（1970-2008 跨年跨城跨性别）
 * 探针统计 evaluatePatterns 对 XMSY_GL_001-021 的触发——大样本下 21 条全部触发，
 * GL_010（朝拱判定：≥2 星 ±8° 或合相）/GL_014（漏截判定：紫气月孛 ≤3°）为低概率
 * 天文条件，小样本未命中属正常非 FN。
 *
 * 锁（防未来执行链回退导致召回丢失）：①21 条在 CORE_RULES 且 verified_paraphrase+canScore；
 * ②executor 两低频 case（朝拱/漏截）实装不回退；③evaluatePatterns 接线 ALL_SCORABLE_RULES。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2571 果老 21 条真值召回审计锁', () => {
  it('21 条在 CORE_RULES 且诚实标注 verified_paraphrase+canScore', () => {
    const src = read('src/engine/core_rules.ts');
    const ids = Array.from({ length: 21 }, (_, i) => `XMSY_GL_${String(i + 1).padStart(3, '0')}`);
    for (const id of ids) expect(src).toContain(`ruleId: "${id}"`);
    expect((src.match(/sourceVerification: "verified_paraphrase"/g) || []).length).toBe(21);
    expect((src.match(/canScore: true/g) || []).length).toBe(21);
  });

  it('executor 低频 case 实装不回退（朝拱判定/漏截判定）', () => {
    const src = read('src/engine/rule_executor.ts');
    expect((src.match(/case "朝拱判定"/g) || []).length).toBe(2);
    expect((src.match(/case "漏截判定"/g) || []).length).toBe(2);
    expect(src).toContain('众星朝拱太阳');
    expect(src).toContain('被紫气截漏');
  });

  it('evaluatePatterns 接线 ALL_SCORABLE_RULES（召回入口）', () => {
    const src = read('src/engine/processor.ts');
    expect(src).toContain('for (const r of ALL_SCORABLE_RULES)');
    expect(src).toContain('executeRule(r, { chart, layer: "natal" })');
  });
});
