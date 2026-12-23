// B2911 锁：子平真诠·印格贵局+取运（L257-273）
// 七局域链（结构特异→通用）：Y7 官煞竞透→Y5 煞+伤食→Y4 七煞→Y2 官+伤食→Y6 财→Y3 伤食→Y1 官兜底
// 古例真锚 9 例全过：张参政/朱尚书/临淮侯/李状元/茅状元/马参政/印多用财/合煞留官/官煞有制
// 诚实登记：①身强身轻/印轻印重=透干+藏支频次近似 ②Y7 合煞留官=煞干五合劫干（乙庚）③变格 defer：
//   化印为劫弃就财官（L266 赵知府丙午庚寅丙午癸巳）/劫存煞印（L266 庚戌戊子甲戌乙亥——原书自注「此格毕竟难看宜细详之」）
import { describe, it, expect } from 'vitest';
import { assessZhenquanYinGeQuyun } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const root = resolve(__dirname, '../..');

describe('B2911 真诠印格贵局+取运锁', () => {
  it('1.1 Y1 印透官：张参政丙寅戊戌辛酉戊子→财运反吉', () => {
    const r = assessZhenquanYinGeQuyun([
      { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '戌' }, { gan: '辛', zhi: '酉' }, { gan: '戊', zhi: '子' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('印格用官财运反吉');
    expect(r[0].verdict).toContain('官星清纯');
  });

  it('1.2 Y2 官带伤食：朱尚书丙戌戊戌辛未壬辰→制护官', () => {
    const r = assessZhenquanYinGeQuyun([
      { gan: '丙', zhi: '戌' }, { gan: '戊', zhi: '戌' }, { gan: '辛', zhi: '未' }, { gan: '壬', zhi: '辰' },
    ]);
    expect(r.map((x) => x.verse)).toEqual(['印格官带伤食制护官']);
    expect(r[0].verdict).toContain('逢煞不忌');
  });

  it('1.3 Y2b 临淮侯乙亥己卯丁酉壬寅（己食被乙印制不碍壬官）→同域', () => {
    const r = assessZhenquanYinGeQuyun([
      { gan: '乙', zhi: '亥' }, { gan: '己', zhi: '卯' }, { gan: '丁', zhi: '酉' }, { gan: '壬', zhi: '寅' },
    ]);
    expect(r.map((x) => x.verse)).toEqual(['印格官带伤食制护官']);
  });

  it('1.4 Y3 用伤食泄秀：李状元戊戌乙卯丙午乙亥→官运反见灾煞运反福', () => {
    const r = assessZhenquanYinGeQuyun([
      { gan: '戊', zhi: '戌' }, { gan: '乙', zhi: '卯' }, { gan: '丙', zhi: '午' }, { gan: '乙', zhi: '亥' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('印格用伤食泄秀');
    expect(r[0].verdict).toContain('煞运则反能为福');
  });

  it('1.5 Y4 用偏官：茅状元己巳癸酉癸未庚申（身轻印重分支）→喜伤食忌财乡', () => {
    const r = assessZhenquanYinGeQuyun([
      { gan: '己', zhi: '巳' }, { gan: '癸', zhi: '酉' }, { gan: '癸', zhi: '未' }, { gan: '庚', zhi: '申' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('印格用煞喜伤食忌财乡');
    expect(r[0].verdict).toContain('身轻印重');
  });

  it('1.6 Y4b 马参政壬寅戊申壬辰壬寅（身重印轻分支）→同域异注', () => {
    const r = assessZhenquanYinGeQuyun([
      { gan: '壬', zhi: '寅' }, { gan: '戊', zhi: '申' }, { gan: '壬', zhi: '辰' }, { gan: '壬', zhi: '寅' },
    ]);
    expect(r[0].verse).toBe('印格用煞喜伤食忌财乡');
    expect(r[0].verdict).toContain('身重印轻');
  });

  it('1.7 Y6 印多用财：癸亥癸亥甲辰戊辰→喜劫地忌财乡', () => {
    const r = assessZhenquanYinGeQuyun([
      { gan: '癸', zhi: '亥' }, { gan: '癸', zhi: '亥' }, { gan: '甲', zhi: '辰' }, { gan: '戊', zhi: '辰' },
    ]);
    expect(r.map((x) => x.verse)).toEqual(['印格用财喜劫地忌财乡']);
    expect(r[0].verdict).toContain('财乡则忌');
  });

  it('1.8 Y7a 合煞留官：辛亥庚子甲辰乙亥（乙庚合）→官煞竞透喜食伤', () => {
    const r = assessZhenquanYinGeQuyun([
      { gan: '辛', zhi: '亥' }, { gan: '庚', zhi: '子' }, { gan: '甲', zhi: '辰' }, { gan: '乙', zhi: '亥' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('印格官煞竞透喜食伤');
    expect(r[0].verdict).toContain('合煞留官');
  });

  it('1.9 Y7b 官煞有制：壬子癸卯丙子己亥→同域异注', () => {
    const r = assessZhenquanYinGeQuyun([
      { gan: '壬', zhi: '子' }, { gan: '癸', zhi: '卯' }, { gan: '丙', zhi: '子' }, { gan: '己', zhi: '亥' },
    ]);
    expect(r[0].verse).toBe('印格官煞竞透喜食伤');
    expect(r[0].verdict).toContain('官煞有制');
  });

  it('1.10 非印格盘不误判（月令无藏印 0 判）', () => {
    const r = assessZhenquanYinGeQuyun([
      { gan: '壬', zhi: '申' }, { gan: '壬', zhi: '子' }, { gan: '戊', zhi: '午' }, { gan: '乙', zhi: '卯' },
    ]);
    expect(r).toHaveLength(0);
  });

  it('1.11 综合报告接线（import+印格取运块）', () => {
    const s = readFileSync(resolve(root, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(s).toContain('assessZhenquanYinGeQuyun');
    expect(s).toContain('【子平真诠·印格取运·${zyg.verse}】');
    expect(s).toContain('——《子平真诠》论印格）');
  });

  it('1.12 语证行号核实（L258-273 印格贵局+取运原文在位）', () => {
    const src = readFileSync(resolve(root, 'docs/gj/txt/ziping_zhenquan.txt'), 'utf-8');
    const lines = src.split('\n');
    expect(lines[256]).toContain('有印而透官者，正官不独取其生印');
    expect(lines[258]).toContain('有印而用伤食者，身强印旺');
    expect(lines[263]).toContain('又有印而兼透官煞者，或合煞，或有制');
    expect(lines[266]).toContain('印格取运，即以印格所成之局');
    expect(lines[269]).toContain('印用七煞，运喜伤食');
    expect(lines[271]).toContain('印绶遇财，运喜劫地');
  });
});
