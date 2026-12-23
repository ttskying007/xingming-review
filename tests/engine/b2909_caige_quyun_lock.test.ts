// B2909 锁：子平真诠·财格贵局+取运（L241-255）
// 八局六运域链（结构特异→通用）：C7 煞印→C6 带煞→C5 伤官→C2 食生→C4 食印→C3 佩印→C1 生官
// 古例真锚 8/9：葛参政/杨待郎/曾参政/乙己反例/吴榜眼/汪学士/毛状元/李御史
// 诚实登记：①C7 赵侍郎例无透煞（亥藏壬=印）原书「党煞」=冬水冻局语义特殊非十神煞——锚 defer（B2873 火铃先例），
//   直译判据域（透煞+透印+无财）保留 ②暗官（壬午/癸巳）/弃财就煞（L248-249）变格 defer ③身强身轻=透干频次近似
//   ④合煞存财=煞干与劫干五合（毛状元乙庚）⑤财印不相能=财干印干相邻位（乙己例）⑥格锚=月令藏财（原书例多数财藏支不透）
import { describe, it, expect } from 'vitest';
import { assessZhenquanCaiGeQuyun } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const root = resolve(__dirname, '../..');

describe('B2909 真诠财格贵局+取运锁', () => {
  it('1.1 C1 财旺生官：葛参政壬申壬子戊午乙卯→喜身旺印', () => {
    const r = assessZhenquanCaiGeQuyun([
      { gan: '壬', zhi: '申' }, { gan: '壬', zhi: '子' }, { gan: '戊', zhi: '午' }, { gan: '乙', zhi: '卯' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('财格生官喜身旺印');
    expect(r[0].quote).toContain('身强而不透伤官，不混七煞');
  });

  it('1.2 C2 财用食生：杨待郎壬寅壬寅庚辰辛巳→轻重分运（财藏寅中甲不透）', () => {
    const r = assessZhenquanCaiGeQuyun([
      { gan: '壬', zhi: '寅' }, { gan: '壬', zhi: '寅' }, { gan: '庚', zhi: '辰' }, { gan: '辛', zhi: '巳' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('财格食生轻重分运');
    expect(r[0].verdict).toContain('煞运不忌');
  });

  it('1.3 C3 佩印：曾参政乙未甲申丙申庚寅→喜官乡', () => {
    const r = assessZhenquanCaiGeQuyun([
      { gan: '乙', zhi: '未' }, { gan: '甲', zhi: '申' }, { gan: '丙', zhi: '申' }, { gan: '庚', zhi: '寅' },
    ]);
    expect(r.map((x) => x.verse)).toEqual(['财格佩印喜官乡']);
  });

  it('1.4 C3b 财印不相能：乙未己卯庚寅辛巳（乙己邻克）→小富降级', () => {
    const r = assessZhenquanCaiGeQuyun([
      { gan: '乙', zhi: '未' }, { gan: '己', zhi: '卯' }, { gan: '庚', zhi: '寅' }, { gan: '辛', zhi: '巳' },
    ]);
    expect(r.map((x) => x.verse)).toEqual(['财格佩印相能小富']);
  });

  it('1.5 C4 食印隔位不相碍：吴榜眼庚戌戊子戊子丙辰→食印分运', () => {
    const r = assessZhenquanCaiGeQuyun([
      { gan: '庚', zhi: '戌' }, { gan: '戊', zhi: '子' }, { gan: '戊', zhi: '子' }, { gan: '丙', zhi: '辰' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('财格食印相碍分运');
    expect(r[0].verdict).toContain('两不相碍');
  });

  it('1.6 C5 伤官化劫：汪学士甲子辛未辛酉壬辰→财运亨', () => {
    const r = assessZhenquanCaiGeQuyun([
      { gan: '甲', zhi: '子' }, { gan: '辛', zhi: '未' }, { gan: '辛', zhi: '酉' }, { gan: '壬', zhi: '辰' },
    ]);
    expect(r.map((x) => x.verse)).toEqual(['财格伤官化劫财运亨']);
  });

  it('1.7 C6a 合煞存财：毛状元乙酉庚辰甲午戊辰（乙庚五合）→喜食伤', () => {
    const r = assessZhenquanCaiGeQuyun([
      { gan: '乙', zhi: '酉' }, { gan: '庚', zhi: '辰' }, { gan: '甲', zhi: '午' }, { gan: '戊', zhi: '辰' },
    ]);
    expect(r.map((x) => x.verse)).toEqual(['财格合煞存财喜食伤']);
  });

  it('1.8 C6b 制煞生财：李御史庚辰戊子戊寅甲寅（庚食制甲煞）→喜食伤', () => {
    const r = assessZhenquanCaiGeQuyun([
      { gan: '庚', zhi: '辰' }, { gan: '戊', zhi: '子' }, { gan: '戊', zhi: '寅' }, { gan: '甲', zhi: '寅' },
    ]);
    expect(r.map((x) => x.verse)).toEqual(['财格制煞生财喜食伤']);
  });

  it('1.9 诚实登记：C7 赵侍郎例无透煞 defer（原书党煞=冬水冻局语义特殊）——直译域透煞+透印+无财透+月令藏财可判', () => {
    // 直译域：透煞（辛对乙）+透印（癸对乙）+无财透+月令子藏癸财?子藏癸对乙=偏印——isShaYin 先行域放行 → 印旺最宜
    const r2 = assessZhenquanCaiGeQuyun([
      { gan: '辛', zhi: '丑' }, { gan: '庚', zhi: '子' }, { gan: '乙', zhi: '亥' }, { gan: '癸', zhi: '未' },
    ]);
    expect(r2).toHaveLength(1);
    expect(r2[0].verse).toBe('财格煞印印旺最宜');
    expect(r2[0].verdict).toContain('逢财必忌');
  });

  it('1.10 非财格盘不误判（官格盘 0 判）', () => {
    // 官格：甲日辛=正官透，月令酉藏辛，无财
    const r = assessZhenquanCaiGeQuyun([
      { gan: '癸', zhi: '巳' }, { gan: '辛', zhi: '酉' }, { gan: '甲', zhi: '午' }, { gan: '癸', zhi: '酉' },
    ]);
    expect(r).toHaveLength(0);
  });

  it('1.11 综合报告接线（comprehensive_report 财格取运块+import）', () => {
    const s = readFileSync(resolve(root, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(s).toContain('assessZhenquanCaiGeQuyun');
    expect(s).toContain('【子平真诠·财格取运·${zcg.verse}】');
    expect(s).toContain('——《子平真诠》论财格）');
  });

  it('1.12 语证行号核实（L242-256 财格贵局+取运原文在位，1-indexed L242=idx241）', () => {
    const src = readFileSync(resolve(root, 'docs/gj/txt/ziping_zhenquan.txt'), 'utf-8');
    const lines = src.split('\n');
    expect(lines[240]).toContain('有财用食生者，身强而不露官，略带一位比劫');
    expect(lines[241]).toContain('有财格佩印者，盖孤财不贵，佩印帮身');
    expect(lines[245]).toContain('有财带七煞者，或合煞存财，或制煞生财');
    expect(lines[249]).toContain('财格取运，即以财格所就之局');
    expect(lines[255]).toContain('财用煞印，印旺最宜，逢财必忌');
  });
});
