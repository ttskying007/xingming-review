/**
 * B1141 永久测试：inferAnnualEvents 双提升（transitChart/ruleCtx 循环外提 + 规则过滤按类型 memoize）
 *
 * B1139 探针遗留观察项：inferAnnualEvents 1.8-2.4s。剖析发现两个纯冗余：
 * ① calculateAnnualTransitChart(year, chart, config) 在 16 事件类型循环内被调用，
 *    但只依赖 (year, chart, config)——每年 16 次全等星历+四余解算（浪费 15/16）；
 * ② ALL_SCORABLE_RULES 过滤在每事件类型内重建 mapping 全量过滤，仅依赖 item.type。
 * 实测：1.8-2.4s → 1.15s（约 -45%），事件链黄金测试 8 文件 86 用例全绿（行为零变化）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const src = readFileSync('src/engine/event_inference_engine.ts', 'utf8');

describe('B1141 inferAnnualEvents 双提升', () => {
  it('① transitChart/ruleCtx 在事件类型循环外（每次推断仅解算一次）', () => {
    const fn = src.split('public static inferAnnualEvents(')[1]?.split('public static')[0] ?? '';
    // 提取 transitChart 声明与 eventTypes 循环的相对位置
    const loopIdx = fn.indexOf('for (const item of eventTypes)');
    const transitIdx = fn.indexOf('const transitChart = calculateAnnualTransitChart(year, chart, config)');
    expect(loopIdx).toBeGreaterThan(-1);
    expect(transitIdx).toBeGreaterThan(-1);
    expect(transitIdx).toBeLessThan(loopIdx); // 声明在循环之前
    // 循环体内不再重复声明
    const loopBody = fn.slice(loopIdx);
    expect(loopBody.split('const transitChart =').length - 1).toBe(0);
  });

  it('② 规则过滤 memoize：模块级映射常量 + 按类型缓存（原循环内重建 mapping 消失）', () => {
    expect(src).toContain('const RULE_DOMAIN_MAPPING');
    expect(src).toContain('function getApplicableRulesForType(type: EventType)');
    expect(src).toContain('applicableRulesCache.set(type, filtered)');
    // 原「每个事件类型循环内重建 mapping + 全量 filter」形态已移除
    expect(src).not.toContain('const mapping: Record<string, string[]> = {');
    // 判据原样保留（行为等价锁）
    expect(src).toContain('isDomainMatch && r.canScore && SCORABLE_VERIFICATIONS.has(r.sourceVerification)');
  });
});
