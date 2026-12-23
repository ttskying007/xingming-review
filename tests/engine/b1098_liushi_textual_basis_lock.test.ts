/**
 * B1098 永久测试：流日/流时四化层古籍考证标注 + 流时零调用诚实省略
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcLiushiFlyingStar } from '../../src/engine/ziwei/ziwei_flying_star.ts';
import { makeZiweiChart } from './fixtures/ziwei_chart_fixture.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1098 流日/流时层古籍考证', () => {
  it('源码标注：流日=后世飞星派口径（全书正文仅有月值/日值恶杀参详思想）', () => {
    const src = read('src/engine/ziwei/ziwei_flying_star.ts');
    expect(src).toContain('B1098 古籍考证');
    expect(src).toContain('月值恶杀');
    expect(src).toContain('后世飞星派口径');
  });

  it('流时层维持零调用（诚实省略；API 本身可用）', () => {
    // 全 src 无调用（除定义文件自身与测试）
    const ui = read('src/engine/fortune_engine.ts');
    expect(ui).not.toContain('calcLiushiFlyingStar');
    // API 行为正确性（预留）：癸干四化
    const chart = makeZiweiChart();
    const layer = calcLiushiFlyingStar(chart, '癸');
    expect(layer.level).toBe('liushi');
    expect(layer.sihua.lu).toBe('破军');
  });
});
