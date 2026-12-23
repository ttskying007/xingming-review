/**
 * B3098 锁：择日域阴阳不将吉日接线 + BUJIANG_DAY_TABLE 架构迁移（bazi/shensha_lib → common/bujiang_table）
 * 迁移动因：date-selection chunk 外向边须单向轻边（B3004）——shensha_lib 归 engine-bazi 大 chunk，
 * 跨引将拉择日面板进 bazi+tieban 全链；表体迁 engine-common（轻组），shensha_lib re-export 保 B988 单源。
 * 判据：B988 BUJIANG_DAY_TABLE 逐月干支组合（厌前干配厌后枝）；择日域 isBuJiang 同表 +8 分「阴阳不将日」
 * （天宝历「堪舆家之吉辰百事可用」）；LUCKY_STARS 补「阴阳不将日」→ zr_xj_017/zr_yx_007 嫁娶条文触达。
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { isBuJiang, zhengwuxingMethod } from '../../src/engine/date_selection/zhengwuxing';
import { solarMonthJianOf } from '../../src/engine/date_selection/jianchu';
import type { DateSelectionContext } from '../../src/engine/date_selection/types';

const read = (p: string) => readFileSync(p, 'utf-8');

describe('b3098 阴阳不将择日接线锁', () => {
  it('isBuJiang 表正反例（寅月辛亥∈/甲寅∉；酉月甲辰∈；戌月庚午∈）', () => {
    expect(isBuJiang('寅', { stem: '辛', branch: '亥' })).toBe(true);
    expect(isBuJiang('寅', { stem: '甲', branch: '寅' })).toBe(false);
    expect(isBuJiang('酉', { stem: '甲', branch: '辰' })).toBe(true);
    expect(isBuJiang('戌', { stem: '庚', branch: '午' })).toBe(true);
  });

  it('全链：正五行择日产「阴阳不将日」+8 分且 auspicious 含名（2026-02-06 辛亥日建寅）', () => {
    const ctx = {
      ownerBazi: {
        year: { stem: '甲', branch: '辰' }, month: { stem: '庚', branch: '午' },
        day: { stem: '癸', branch: '亥' }, hour: { stem: '壬', branch: '子' },
      },
      sitting: '子' as const, facing: '午' as const, eventType: '嫁娶' as const,
      yearRange: [2026, 2026] as [number, number], monthRange: [1, 12] as [number, number],
    } as unknown as DateSelectionContext;
    const cand = zhengwuxingMethod.score(ctx, 2026, 2, 6);
    expect(cand.auspiciousFactors).toContain('阴阳不将日');
    expect(cand.score).toBeGreaterThanOrEqual(8);
  });

  it('B988 单源迁移：shensha_lib re-export 与 common 表同一引用值', async () => {
    const { BUJIANG_DAY_TABLE: t1 } = await import('../../src/engine/bazi/shensha_lib');
    const { BUJIANG_DAY_TABLE: t2 } = await import('../../src/engine/common/bujiang_table');
    expect(t1).toBe(t2);
    expect(Object.keys(t2)).toHaveLength(12);
    expect(t2['寅']).toContain('辛亥');
    expect(t2['寅']).toContain('辛亥');
  });

  it('特征链：LUCKY_STARS 含「阴阳不将日」→ zr_xj_017 嫁娶条文在桶', () => {
    expect(read('src/engine/date_selection/zeri_classic_link.ts')).toContain("'阴阳不将日'");
    const passages = read('src/engine/classics/zeri_passages.ts');
    expect(passages).toContain('zr_xj_017');
    expect(passages).toContain('不将吉日为上');
    expect(passages).toContain('zr_yx_007');
  });
});
