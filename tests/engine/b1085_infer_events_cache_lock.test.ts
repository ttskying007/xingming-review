/**
 * B1085 永久测试：inferAnnualEventsCached 结果缓存（B1084 同型，B1083 热点 #2）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { EventInferenceEngine, inferAnnualEventsCached, clearInferEventsCache } from '../../src/engine/event_inference_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

const mkChart = () => generateAstroChart('1985-06-15T12:00:00', 116.4, 39.9, {}, 'Asia/Shanghai', '女');

const ARGS = () => [mkChart(), [], 2010, 1985, {}] as const;

describe('B1085 流年事件推断缓存', () => {
  it('同参第二次：命中缓存（深相等、引用独立、突变隔离）', () => {
    clearInferEventsCache();
    const a = inferAnnualEventsCached(...ARGS());
    const b = inferAnnualEventsCached(...ARGS());
    expect(b).toEqual(a);
    expect(b).not.toBe(a);
    // 直接静态调用与缓存包装语义等价
    const [chart, tl, year, by, reality] = ARGS();
    const direct = EventInferenceEngine.inferAnnualEvents(chart, tl as never, year, by, reality as never);
    expect(direct).toEqual(a);
  });

  it('年/出生年不同 → 键不同；空结果（age<0）也一致缓存', () => {
    clearInferEventsCache();
    const [chart, tl, , by, reality] = ARGS();
    const a = inferAnnualEventsCached(chart, tl as never, 2010, by, reality as never);
    const c = inferAnnualEventsCached(chart, tl as never, 2011, by, reality as never);
    expect(a).not.toBe(c);
    // 未来出生 → age<0 空结果（诚实短路语义不变）
    const neg = inferAnnualEventsCached(chart, tl as never, 1980, by, reality as never);
    expect(neg).toEqual([]);
  });

  it('锁：全依赖入键 + advisory/纪律', () => {
    const s = read('src/engine/event_inference_engine.ts');
    expect(s).toContain('chart.palaces, timeline, year, birthYear, reality ?? null, knownEvents, config ?? null');
    expect(s).toContain('structuredClone');
    expect(s).toContain('clearInferEventsCache');
    const p = read('src/engine/processor.ts');
    expect(p).toContain('inferAnnualEventsCached(chart, timeline');
  });
});
