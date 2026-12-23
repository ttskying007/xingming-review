/**
 * 铁板考刻法二（六亲反推）引擎回归测试
 *
 * 需求⑨：六亲时辰反推/推算逆向确认
 * 覆盖 kaoKeMethod2：有六亲时返回合法结果、完全不匹配时回退合理、多次调用幂等。
 * 注：kaoKeMethod1（查八刻数表/太玄数配柱法）已有既有覆盖，此处不重复。
 */

import { describe, it, expect, vi } from 'vitest';
import type { KnownKinship } from '../../src/engine/tieban/tieban_engine.ts';

vi.setConfig({ testTimeout: 30000 });

/** 完整四柱 pillars（考刻法二需要年/月/日/时干支） */
const PILLARS_A = {
  yearGan: '甲', yearZhi: '子',
  monthGan: '丙', monthZhi: '寅',
  dayGan: '丁', dayZhi: '酉',
  hourGan: '丙', hourZhi: '午',
};

// ═══════════════════════════════════════════
//  考刻法二：六亲反推
// ═══════════════════════════════════════════

describe('铁板考刻法二 - 六亲反推', () => {
  it('给定六亲属相（父鼠/母蛇/配偶虎），返回合法考刻结果', async () => {
    const { kaoKeMethod2 } = await import('../../src/engine/tieban/tieban_engine.ts');
    const result = kaoKeMethod2(PILLARS_A, {
      fatherZodiac: '鼠',
      motherZodiac: '蛇',
      spouseZodiac: '虎',
    });

    // 刻数必须为 [0,95] 的整数
    expect(Number.isInteger(result.keNumber)).toBe(true);
    expect(result.keNumber).toBeGreaterThanOrEqual(0);
    expect(result.keNumber).toBeLessThanOrEqual(95);

    // 六亲反推必须实际命中（防 clauseContainsZodiac 恒 false / 增强匹配被删时套件仍全绿）
    expect(result.kinshipMatch).toEqual({ father: true, mother: true, spouse: true });

    // verified 为 boolean
    expect(typeof result.verified).toBe('boolean');

    // method 必须为六亲反推法（不允许回退到太玄数配柱法）
    expect(result.method).toBe('六亲反推法');
  });

  it('六亲完全不匹配（不可能生肖）时不抛异常且回退到太玄数配柱法', async () => {
    const { kaoKeMethod2 } = await import('../../src/engine/tieban/tieban_engine.ts');
    const result = kaoKeMethod2(PILLARS_A, {
      fatherZodiac: '麒麟',
      motherZodiac: '凤凰',
      spouseZodiac: '貔貅',
    });

    expect(Number.isInteger(result.keNumber)).toBe(true);
    expect(result.keNumber).toBeGreaterThanOrEqual(0);
    expect(result.keNumber).toBeLessThanOrEqual(95);

    // 完全不匹配应回退：method 为太玄数配柱法，三项均未匹配
    expect(result.method).toBe('太玄数配柱法(回退)');
    expect(result.kinshipMatch.father).toBe(false);
    expect(result.kinshipMatch.mother).toBe(false);
    expect(result.kinshipMatch.spouse).toBe(false);
  });

  it('空 knownKinship 不抛异常且回退合理', async () => {
    const { kaoKeMethod2 } = await import('../../src/engine/tieban/tieban_engine.ts');
    const result = kaoKeMethod2(PILLARS_A, {});

    expect(Number.isInteger(result.keNumber)).toBe(true);
    expect(result.keNumber).toBeGreaterThanOrEqual(0);
    expect(result.keNumber).toBeLessThanOrEqual(95);
    expect(typeof result.verified).toBe('boolean');
    expect(result.method).toBe('太玄数配柱法(回退)');
  });

  it('相同输入多次调用结果一致（幂等）', async () => {
    const { kaoKeMethod2 } = await import('../../src/engine/tieban/tieban_engine.ts');
    const kinship: KnownKinship = { fatherZodiac: '鼠', motherZodiac: '蛇', spouseZodiac: '虎' };
    const r1 = kaoKeMethod2(PILLARS_A, kinship);
    const r2 = kaoKeMethod2(PILLARS_A, kinship);

    expect(r1.keNumber).toBe(r2.keNumber);
    expect(r1.method).toBe(r2.method);
    expect(r1.verified).toBe(r2.verified);
    expect(r1.kinshipMatch).toEqual(r2.kinshipMatch);
    expect(r1.bakeClauseId).toBe(r2.bakeClauseId);
  });
});
