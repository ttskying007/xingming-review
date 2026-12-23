/**
 * B3910 — 数字兜底也分方向：未定格不许拿 60 分；安星表查不到不许"编一个宫位"
 *
 * ①八字：B3909 把格局名改成诚实的「未定格」，但 `GEJU_SCORE['未定格'] ?? 60` 仍给它 **60 分**——
 *   "我不知道是什么格"于是又被换算成了"普通格的中性分"，继续参与格局评分。
 * ②紫微：`GUSU_TABLE[zhiIdx] ?? 10` / `BOSHI_START[yearGan] ?? 11` 等把星曜摆到**编出来的宫位**，
 *   报告上看不出异常（与 B3902「星落中宫」同族：位置错了的结论）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { ziweiPlacementSkips, calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

const BAZI = fs.readFileSync('src/engine/bazi/bazi_scoring.ts', 'utf8');
const ZW = fs.readFileSync('src/engine/ziwei/ziwei_engine.ts', 'utf8');

describe('B3910 数字/位置兜底', () => {
  it('锁1：未定格 ⇒ 0 分（不再从 `?? 60` 拿中性分），且源码里两条分支都在', () => {
    expect(BAZI).toContain("if (name === '未定格') return { name, score: 0 };");
    expect(BAZI.includes("GEJU_SCORE[name] ?? 60")).toBe(false);
    expect(BAZI).toContain('GEJU_SCORE[name] ?? 0');
  });

  it('锁2：正常盘的安星跳过名单为空（功能没被顺手关掉）', () => {
    ziweiPlacementSkips.length = 0;
    // 入参形状按既有探针口径：lunarYear/lunarMonth/lunarDay/hour/yearGan/yearZhi/gender
    const chart = calculateZiweiChart({
      lunarYear: 1990,
      lunarMonth: 6,
      lunarDay: 15,
      hour: 10,
      yearGan: '庚',
      yearZhi: '午',
      gender: 'male',
    } as never) as unknown as { palaces: Array<{ mainStars: string[]; miscStars?: string[] }> };
    expect(chart.palaces.length).toBe(12);
    expect(chart.palaces.some((p) => p.mainStars.length > 0)).toBe(true);
    expect(ziweiPlacementSkips).toEqual([]);
  });

  it('锁3：源码里五张安星表都不再有 `?? <数字>` 兜底，且保留了跳过登记', () => {
    for (const t of ['POSUI_TABLE', 'GUSU_TABLE', 'GUCHEN_TABLE', 'FEILIAN_TABLE', 'BOSHI_START']) {
      expect(new RegExp(`${t}\[[^\]]+\] \?\?`).test(ZW), `${t} 仍有 ?? 数字兜底`).toBe(false);
    }
    expect(ZW).toContain('ziweiPlacementSkips');
    expect(ZW).toContain('placeStarIfResolved');
  });
});
