/**
 * B4144 — `sanyuansanhe`（三元玄空+三合综合断）**从"未实装占位"变成真插件**
 *
 * 现场：该流派一直在 `FengshuiSchool` 类型与面板列表里，但**从未注册 plugin**，
 * 用户选中只得到"该流派引擎未实装"（B2466 的诚实占位）。
 *
 * 实现边界（本锁要钉住）：**不引入新权重、不发明第三套判据** ——
 * 只做「两派结果并列 + 一致性判定 + 均值（并明示是均值）」。
 */
import { describe, it, expect } from 'vitest';
import { ALL_PLUGINS } from '../../src/engine/fengshui/yang/index';
import { sanyuansanhePlugin } from '../../src/engine/fengshui/yang/sanyuansanhe';

const base = { sitting: '子', facing: '午' } as any;
const run = (input: any = base) => sanyuansanhePlugin.analyze(input) as any;

describe('B4144 三元+三合综合断', () => {
  it('锁1：已注册进 ALL_PLUGINS（不再走"未实装"分支）', () => {
    expect(ALL_PLUGINS.some((p) => p.school === 'sanyuansanhe')).toBe(true);
  });

  it('锁2：综合分 = 两派均值（不引入新权重）', () => {
    const r = run();
    const avg = Math.round((r.details.sanhe.score + r.details.xuankong.score) / 2);
    expect(r.score).toBe(avg);
    expect(r.details.method).toBe('parallel-average');
  });

  it('锁3：明示"这是均值、不是第三套判据"', () => {
    const r = run();
    expect(r.details.note).toContain('均值');
    expect(r.details.note).toContain('不发明第三种判据');
  });

  it('锁4：一致 / 不一致三态都可表达（不强行给单一结论）', () => {
    const r = run();
    expect(['一致（两派皆可取）', '一致（两派皆不佳）', '不一致（需人工取舍）']).toContain(r.details.agreement);
    if (r.details.agreement === '不一致（需人工取舍）') {
      expect(r.recommendations.some((x: string) => x.includes('冲突'))).toBe(true);
    }
  });

  it('锁5：两派的吉凶条目都被带上（去重）', () => {
    const r = run();
    expect(Array.isArray(r.auspicious)).toBe(true);
    expect(Array.isArray(r.inauspicious)).toBe(true);
    expect(new Set(r.auspicious).size).toBe(r.auspicious.length);
  });

  it('锁6：阈值与项目一致（60），不另设', () => {
    expect(run().details.consistentBand).toBe(60);
  });
});

describe('B4144b：流派覆盖完整性（23/23）', () => {
  it('锁7：ALL_PLUGINS 覆盖 FengshuiSchool 的全部取值（notImplemented 分支成为防御性死分支）', async () => {
    const fs = await import('node:fs');
    const t = fs.readFileSync('src/engine/fengshui/types.ts', 'utf8');
    const m = t.match(/export type FengshuiSchool =([\s\S]*?);/);
    expect(m).toBeTruthy();
    const all = [...m![1].matchAll(/'([a-z_0-9]+)'/g)].map((x) => x[1]);
    const registered = new Set(ALL_PLUGINS.map((p) => p.school as string));
    const missing = all.filter((s) => !registered.has(s));
    expect(all.length).toBeGreaterThanOrEqual(23);
    expect(missing, `未实装流派：${missing.join(',')}`).toEqual([]);
  });
});
