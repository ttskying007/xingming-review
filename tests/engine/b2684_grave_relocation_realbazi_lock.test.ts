import { describe, it, expect, vi } from 'vitest';

// B3487：calculateRelocation 走 DEM/地理推算（单测 3–8s），并行分片下默认 30s 会假超时；describe 级 timeout 在本版本不生效 → 文件级配置
vi.setConfig({ testTimeout: 120000 });
import { calculateRelocation } from '../../src/engine/fengshui/yin/grave_relocation.ts';

/**
 * B2684 — 迁坟择日真四柱参合锁（台账 549）
 * B2683 诚实差距收口：面板补「去世日期时间」datetime-local 输入（ownerBirth 遗留空 state 复用），
 * 引擎 opts.deathDateTime → calculateBazi（天文口径真太阳时）真四柱替代：
 *   ①deathYear 近似年柱 ②ownerElement 映射日干 ③固定丙寅月/甲子时假柱。
 * note 明示「已按去世真四柱……参合择日（天文口径）」；引擎失败回退近似链。
 * calculateRelocation 变 async（面板 await 接线）。
 */

const mkReport = (dragon: number) => ({
  overallScore: dragon,
  results: [{ details: { bestPoints: [{ scores: { dragon, sand: 60, water: 60, xue: 60, facing: 60 }, score: dragon }] } }],
  shaDetected: [],
  pitfalls: [],
} as any);

describe('B2684 迁坟择日真四柱参合', () => {
  // B3256：显式 90s——calculateRelocation 真四柱链（天文历算+择日 15 模块）在全量并发下偶触 30s 默认阈（单独跑 30s 内稳过），同 B166 先例降噪不掩盖
  it('锁1：deathDateTime=2015-06-01T08:00 → 真四柱乙未辛巳戊申丙辰参合', { timeout: 90_000 }, async () => {
    const r = await calculateRelocation([30, 120], '子', '午', [30.01, 120.01], mkReport(70), mkReport(50), { deathDateTime: '2015-06-01T08:00', relocateYear: 2026 });
    expect(r).toBeTruthy();
    for (const d of r!.dates) {
      expect(d.note).toContain('乙未辛巳戊申');
      expect(d.note).toContain('丙辰时');
      expect(d.note).toContain('真四柱');
      expect(d.note).toContain('天文口径');
    }
  });

  it('锁2：近似链回退——仅 deathYear（无 deathDateTime）仍走近似年柱乙未+人工复核注记', async () => {
    const r = await calculateRelocation([30, 120], '子', '午', [30.01, 120.01], mkReport(70), mkReport(50), { deathYear: 2015, relocateYear: 2026 });
    expect(r!.dates[0].note).toContain('乙未（立春近似）');
    expect(r!.dates[0].note).toContain('人工复核');
  });

  it('锁3：真四柱覆盖假柱——月柱应为辛巳（非占位丙寅）', async () => {
    const r = await calculateRelocation([30, 120], '子', '午', [30.01, 120.01], mkReport(70), mkReport(50), { deathDateTime: '2015-06-01T08:00', relocateYear: 2026 });
    expect(r!.dates[0].note).toContain('辛巳');
    expect(r!.dates[0].note).not.toContain('undefined');
  });
});
