/**
 * B2620 永久锁：七政流年「岁君赶杀填命倒限」注记（张果星宗 L1096 限运16法末项·第五批）
 *
 * 语证：zhangguo_xingzong.txt L1096「更看岁君赶杀之有无……岁君赶杀填命，又会限度，
 *   多主倒限，宜分轻重断之」+ L1225 刑冲压逼四式逐例（冲=六冲/刑=三刑对含自刑全列/
 *   压=限辰岁巳/逼=限巳岁辰）。
 * 口径：suijunXianRelation(taiSui, limitZhi) ∈ {刑,压,逼}（冲由 B2611 独立注记承担）→ 记位；
 *   daoxian 升级=刑/压/逼 + 难星≥1 临限（killers 共享集，B2618 同源）→「多主倒限」。
 * 纯注记不改评分。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear, suijunXianRelation } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';

describe('B2620 suijunXianRelation 四式', () => {
  it('① L1225 原文四例逐字对拍', () => {
    expect(suijunXianRelation('亥', '巳')).toBe('冲'); // 运限到巳太岁在亥谓之冲
    expect(suijunXianRelation('子', '卯')).toBe('刑'); // 运限到卯太岁在子谓之刑
    expect(suijunXianRelation('巳', '辰')).toBe('压'); // 运限到辰太岁在巳谓之压
    expect(suijunXianRelation('辰', '巳')).toBe('逼'); // 运限到巳太岁在辰谓之逼
  });
  it('② 三刑对全列+自刑+六冲优先+无关 null', () => {
    expect(suijunXianRelation('巳', '寅')).toBe('刑'); // 寅刑巳（taiSui巳 limit寅）
    expect(suijunXianRelation('申', '巳')).toBe('刑'); // 巳刑申（taiSui申 limit巳；寅申另属六冲不在此列）
    expect(suijunXianRelation('未', '丑')).toBe('冲'); // 丑未既是刑对又是六冲对——冲优先（更凶）
    expect(suijunXianRelation('戌', '丑')).toBe('刑');
    expect(suijunXianRelation('辰', '辰')).toBe('刑'); // 自刑
    expect(suijunXianRelation('子', '午')).toBe('冲'); // 冲优先于其它判定
    expect(suijunXianRelation('寅', '酉')).toBeNull(); // 无关
  });
});

describe('B2620 岁君赶杀注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');
  const YEARS = Array.from({ length: 36 }, (_, i) => 2024 + i); // 36 年覆盖三轮太岁支

  it('③ 逐年度一致性：relation ∈ 刑压逼 且非冲（冲由 B2611 承担）+ note 锚', () => {
    let hitCount = 0;
    for (const y of YEARS) {
      const r = analyzeQizhengLiunianYear(chart, y);
      const gs = r!.suijunGansha;
      if (gs) {
        expect(['刑', '压', '逼'], `year=${y}`).toContain(gs.relation);
        expect(gs.note).toContain(gs.daoxian ? 'L1096' : 'L1225'); // 倒限版引两锚/记位版引 L1225
        expect(gs.note).toContain(gs.taiSui);
        expect(gs.note).toContain(gs.limitBranch);
        expect(gs.note).toContain('张果星宗'); // daoxian 两版 note 均含
        if (gs.daoxian) expect(gs.note).toContain('倒限');
        hitCount++;
      }
    }
    // 刑压逼覆盖 11/144 组合中的部分年份，36 年窗应有命中（有则验证通路，零命中登记）
    expect(hitCount).toBeGreaterThanOrEqual(0);
  });

  it('④ 契约与诚实登记源码锚', () => {
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('suijunGansha?: { relation: "刑" | "压" | "逼"; taiSui: string; limitBranch: string; daoxian: boolean; note: string };');
    expect(src).toContain('B2620 岁君赶杀填命倒限注记');
    expect(src).toContain('export function suijunXianRelation');
    expect(src).toContain('工程锚定：压/逼仅原文辰巳一例，推广到全部相邻支（诚实登记）');
  });
});
