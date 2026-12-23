import { describe, it, expect } from 'vitest';
import { calculateRelocation } from '../../src/engine/fengshui/yin/grave_relocation.ts';
import { readFileSync } from 'node:fs';

/**
 * B2683 — 迁坟择日 deathYear 诚实化锁（台账 548）
 * 审计发现（B2680 迁坟面板实机复检续审计）：buildRelocationDates 的 deathYear
 * 参数完全未使用（签名收了函数体 0 引用），ownerBazi 年柱固定甲子假柱——
 * 择日与墓主无关且未明示（违反诚实化原则⑤）。
 * 修复：deathYear 有值 → 年柱按去世年干支（(year-4)%60，立春近似口径）参合，
 * note 明示「月/日/时柱缺真值，忌日精确回避须人工复核」；无 deathYear → 注明未参合。
 */

describe('B2683 迁坟择日 deathYear 诚实化', () => {
  // B3479：calculateRelocation 走 DEM/地理推算，并行 shard 下默认 30s 会假超时（实测 33.5s 单跑通过）
  // → 显式给 120s 预算；判定仍看断言本身。
  // 最小报告骨架（calculateRelocation 只读 scores/sha 域）
  const mkReport = (dragon: number) => ({
    overallScore: dragon,
    results: [{ details: { bestPoints: [{ scores: { dragon, sand: 60, water: 60, xue: 60, facing: 60 }, score: dragon }] } }],
    shaDetected: [],
    pitfalls: [],
  } as any);

  it('锁1：deathYear=2015 → 年柱乙未（(2015-4)%60=31 乙未）参合，note 明示近似+人工复核', async () => {
    const r = await calculateRelocation([30, 120], '子', '午', [30.01, 120.01], mkReport(70), mkReport(50), { ownerElement: '木', deathYear: 2015, relocateYear: 2026 });
    expect(r).toBeTruthy();
    for (const d of r!.dates) {
      expect(d.note).toContain('乙未');
      expect(d.note).toContain('立春近似');
      expect(d.note).toContain('人工复核');
    }
  }, 120_000);

  it('锁2：无 deathYear → note 明示未参合墓主年柱', async () => {
    const r = await calculateRelocation([30, 120], '子', '午', [30.01, 120.01], mkReport(70), mkReport(50), { ownerElement: '木', relocateYear: 2026 });
    expect(r).toBeTruthy();
    expect(r!.dates[0].note).toContain('未提供去世年');
  }, 120_000);

  it('锁3：cautions 含择日诚实注记（B2683）', async () => {
    const r = await calculateRelocation([30, 120], '子', '午', [30.01, 120.01], mkReport(70), mkReport(50), { relocateYear: 2026 });
    expect(r!.cautions.some((c) => c.includes('本系统吉日未含墓主完整八字'))).toBe(true);
  }, 120_000);

  it('锁4：年柱公式锚——deathYear=1984 → 甲子', async () => {
    const r = await calculateRelocation([30, 120], '子', '午', [30.01, 120.01], mkReport(70), mkReport(50), { deathYear: 1984, relocateYear: 2026 });
    expect(r!.dates[0].note).toContain('甲子');
  }, 120_000);
});
