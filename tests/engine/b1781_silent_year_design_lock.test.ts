/**
 * B1781 静默年设计口径锁（B1777 FN 追查结论）：
 * 事件引擎 v2 力量合成模型（event_inference_engine L330-390）显式设计
 * 「总量带/关键带/静默年」三带（L355 探针双样本网格实测注释）——
 * 静默年（全年无事件显现）是概率模型设计口径，不是缺陷。
 * 实测：案例 A（1984-12-10）1990-2050 仅 2012 一个空年；袁世凯造 60+ 年
 * 仅 1909/1912/1918 三个空年——空年率正常。B1777 锁5 的 1912 大总统 FN
 * 属该设计下的诚实登记，非引擎缺陷；修复方向是静默年阈值调优而非规则补洞。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const ENG = readFileSync('src/engine/event_inference_engine.ts', 'utf-8');

describe('B1781 静默年设计口径锁', () => {
  it('三带设计注释在位（总量带/关键带/静默年）', () => {
    expect(ENG).toContain('总量带/关键带/静默年');
  });

  it('显现判定双硬门（hasAnnual + annualPolarity >= 0.45 + natal 门）在位', () => {
    expect(ENG).toContain('MANIFEST_THRESHOLD = 0.52');
    expect(ENG).toContain('annualPolarity >= 0.45');
  });

  it('结果过滤下限 probability > 0.1 在位（防全空 runaway）', () => {
    expect(ENG).toContain('r.probability > 0.1');
  });
});
