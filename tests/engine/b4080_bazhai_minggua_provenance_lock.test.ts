/**
 * B4080 — 八宅命卦：缺出生年/性别时**不许把「1990·男」的推定当事实**
 *
 * 命卦是八宅整套游年九星的根：`buildBazhaiChart(sitting, mingGua)` 里
 * 生气/天医/延年/绝命…全部由命卦与宅卦的配对决定。
 *
 * 处置同 B4075：**保留原计算**（不改判据、不打断既有调用），但把推定事实透出，
 * 让「宅盘速览」显示「命卦 坎（推定·缺出生年/性别）」。
 */
import { describe, it, expect } from 'vitest';
import { bazhaiPlugin } from '../../src/engine/fengshui/yang/bazhai';
import { buildYangCoreSummary } from '../../src/components/panels/yang/yang_core_summary';

const run = (input: any) => bazhaiPlugin.analyze({ sitting: '子', facing: '午', ...input } as any) as any;

describe('B4080 八宅命卦来源', () => {
  it('锁1：缺出生年+性别 → source=assumed，两项都标 assumed', () => {
    const r = run({});
    expect(r.details.mingGuaProvenance).toEqual({
      source: 'assumed', assumedBirthYear: true, assumedGender: true,
    });
  });

  it('锁2：只缺性别 → 精确到项（出生年不是推定的）', () => {
    const r = run({ ownerBirthYear: 1985 });
    expect(r.details.mingGuaProvenance).toEqual({
      source: 'assumed', assumedBirthYear: false, assumedGender: true,
    });
  });

  it('锁3：两项齐 → source=input', () => {
    const r = run({ ownerBirthYear: 1985, gender: 'female' });
    expect(r.details.mingGuaProvenance).toEqual({
      source: 'input', assumedBirthYear: false, assumedGender: false,
    });
  });

  it('锁4（消费面）：宅盘速览在推定态显示「（推定·缺…）」，input 态不带后缀', () => {
    const assumed = buildYangCoreSummary({
      sitting: '子', facing: '午',
      results: [{ school: 'bazhai', details: run({}).details }],
    } as any);
    const assumedItem = assumed.find((i: any) => i.key === 'mingGua');
    expect(String(assumedItem?.value)).toContain('（推定');
    expect(String(assumedItem?.value)).toContain('缺出生年/性别');

    const real = buildYangCoreSummary({
      sitting: '子', facing: '午',
      results: [{ school: 'bazhai', details: run({ ownerBirthYear: 1985, gender: 'female' }).details }],
    } as any);
    const realItem = real.find((i: any) => i.key === 'mingGua');
    expect(String(realItem?.value)).not.toContain('推定');
  });

  it('锁5（防误伤）：推定与真实两种命卦算法确实可能不同（不是"反正一样"）', () => {
    const a = run({}).details.mingGua;
    const b = run({ ownerBirthYear: 1985, gender: 'female' }).details.mingGua;
    const c = run({ ownerBirthYear: 1979, gender: 'male' }).details.mingGua;
    expect([b, c].some((g) => g !== a)).toBe(true);
  });
});
