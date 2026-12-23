import { describe, it, expect } from 'vitest';
import { assessKongZhongKong, assessTaiSuiChong } from '../../src/engine/qizheng/qizheng_xianlun_shensha';

/**
 * B3358 — 果老《观星要诀》限运层两法:「空中空」「太岁冲」
 *
 * 语证 L1142：「六甲空了身命，再限行流空与宫度主者，最宜忌之，的死无疑矣。」
 * 语证 L1140：「太岁者，至尊之煞……如当生太岁冲，犯大限、流太岁、犯小限，以凶断之。」
 *
 * 口径：纯函数（命/身/限宫 + 原年柱 + 流年干支）三输入，由调用方提供限宫与流年。
 * 诚实登记：天空煞/蓦越杀未单列；「三主星与限度临之」未逐星校验；太岁坐命不计凶。
 */

describe('B3358 空中空', () => {
  it('锁1：原空 ∧ 流空 俱犯命/身 → 合断「空中空·的死无疑」', () => {
    // 甲子年 → 空戌亥；庚午年 → 空戌亥（甲子旬同空）；命宫亥、身宫戌 俱犯
    const r = assessKongZhongKong({ mingGong: '亥', shenGong: '戌', natalGanzhi: '甲子', liunianGanzhi: '庚午' });
    expect(r).toHaveLength(1);
    expect(r[0].rule).toBe('空中空');
    expect(r[0].verdict).toContain('原空');
    expect(r[0].verdict).toContain('流空');
    expect(r[0].quote).toContain('的死无疑矣');
  });

  it('锁2：仅一侧犯空 → 单侧提示，不作合断', () => {
    // 甲子年空戌亥；流年丙寅（甲子旬? 丙寅属甲子旬→空戌亥）两旬相同…
    // 改用流年甲戌（甲戌旬空申酉）→ 流空不含戌亥
    const r = assessKongZhongKong({ mingGong: '亥', shenGong: '子', natalGanzhi: '甲子', liunianGanzhi: '甲戌' });
    expect(r).toHaveLength(1);
    expect(r[0].verdict).toContain('单侧犯空');
    expect(r[0].verdict).not.toContain('原流俱空');
  });

  it('锁3：俱不犯空 → 不注', () => {
    const r = assessKongZhongKong({ mingGong: '子', shenGong: '丑', natalGanzhi: '甲子', liunianGanzhi: '甲戌' });
    expect(r).toHaveLength(0);
  });

  it('锁4：限宫亦纳入命中面', () => {
    const r = assessKongZhongKong({ mingGong: '子', shenGong: '丑', limitGong: '亥', natalGanzhi: '甲子', liunianGanzhi: '庚午' });
    expect(r[0].verdict).toContain('限宫亥');
  });
});

describe('B3358 太岁冲', () => {
  it('锁5：流太岁冲限宫 → 凶注', () => {
    const r = assessTaiSuiChong({ natalYearZhi: '寅', liunianZhi: '午', limitGong: '子', mingGong: '寅' });
    expect(r).toHaveLength(1);
    expect(r[0].rule).toBe('太岁冲');
    expect(r[0].verdict).toContain('流太岁午冲限宫子');
  });

  it('锁6：原/流太岁俱冲 → 加重注「相冲二限相干」', () => {
    const r = assessTaiSuiChong({ natalYearZhi: '午', liunianZhi: '午', limitGong: '子', mingGong: '寅' });
    expect(r[0].verdict).toContain('相冲二限相干');
  });

  it('锁7：太岁坐命不计凶（原文「命坐人君，在家不能为祸」）', () => {
    const r = assessTaiSuiChong({ natalYearZhi: '午', liunianZhi: '午', limitGong: '子', mingGong: '子' });
    expect(r).toHaveLength(0);
  });

  it('锁8：不冲 → 不注', () => {
    const r = assessTaiSuiChong({ natalYearZhi: '寅', liunianZhi: '丑', limitGong: '午', mingGong: '未' });
    expect(r).toHaveLength(0);
  });
});
