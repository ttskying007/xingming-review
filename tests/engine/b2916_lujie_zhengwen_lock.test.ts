/**
 * B2916 锁：子平真诠·建禄月劫正文段 L332-344 assessZhenquanLuJieZhengwen（B2903 已装取运 L345-351）
 * 域链（结构特异→通用，全早退）：J7 官煞竞出取清（合煞留官/制煞留官/两官竞出）→J6 官伤并透合去伤存官→
 * J5 用煞制伏（劫合财去党+支会局克煞）→J4 合煞存财→J3 用官三型（三奇/印护/财助/孤官）→
 * J2 化劫为财（支藏劫+财局）/化劫为生（劫透+食伤局）→J1 用财带伤食/伤食泄秀兜底。
 * 古例真锚 13 全过：金丞相（印护）/李知府（财助）/王少师（三奇）/张都统（财带伤食）/己未例（化劫为财）/
 * 高尚书（化劫为生）/娄参政（用煞制伏）/袁内阁（合煞存财）/张状元+金水相涵（伤食泄秀）/平章（合煞留官）/
 * 制煞留官例/王总兵（官伤合去存官）。
 * 探针复验修正记录：①真诠「合去」不限相邻（平章乙隔日主合庚煞/王总兵庚隔日主合乙伤明例）②化劫为财=支藏劫+三合财局（己未例巳藏丙劫+丑巳会金）非劫透干③化劫为生=劫透+三合食伤局（高尚书申子会水化劫金）非食伤透干④娄参政制伏=支会局克煞（卯未木局克己土）非食伤透干。
 * 诚实登记 defer：①L343「干头透一位而不杂地支根多亦可取富但不贵」量化线（与贵格判语冲突）②L344「官煞重无制伏运行制伏亦可发财」运层句（B2903 取运域已覆盖制伏逻辑）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { assessZhenquanLuJieZhengwen } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts';
import { getTenGod } from '../../src/engine/bazi/bazi_engine.ts';

const root = resolve(__dirname, '../..');

describe('B2916 建禄月劫正文域链', () => {
  it('2.1 J3a 金丞相用官印护（庚戌戊子癸酉癸亥）', () => {
    const r = assessZhenquanLuJieZhengwen([
      { gan: '庚', zhi: '戌' }, { gan: '戊', zhi: '子' }, { gan: '癸', zhi: '酉' }, { gan: '癸', zhi: '亥' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('禄劫用官印护');
    expect(r[0].verdict).toContain('金丞相');
    expect(getTenGod('癸', '戊')).toBe('正官');
  });

  it('2.2 J3c 李知府用官财助（丁酉丙午丁巳壬寅）', () => {
    const r = assessZhenquanLuJieZhengwen([
      { gan: '丁', zhi: '酉' }, { gan: '丙', zhi: '午' }, { gan: '丁', zhi: '巳' }, { gan: '壬', zhi: '寅' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('禄劫用官财助');
    expect(r[0].verdict).toContain('李知府');
  });

  it('2.3 J3b 王少师财官印三奇（庚午戊子癸卯丁巳）官隔财印', () => {
    const r = assessZhenquanLuJieZhengwen([
      { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '子' }, { gan: '癸', zhi: '卯' }, { gan: '丁', zhi: '巳' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('禄劫用官财印三奇');
    expect(r[0].verdict).toContain('王少师');
  });

  it('2.4 J1 张都统用财带伤食（甲子丙子癸丑壬辰）', () => {
    const r = assessZhenquanLuJieZhengwen([
      { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '子' }, { gan: '癸', zhi: '丑' }, { gan: '壬', zhi: '辰' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('禄劫用财带伤食');
    expect(getTenGod('癸', '甲')).toBe('伤官');
    expect(getTenGod('癸', '丙')).toBe('正财');
  });

  it('2.5 J2a 己未例化劫为财（巳藏丙劫+丑巳会金局）', () => {
    const r = assessZhenquanLuJieZhengwen([
      { gan: '己', zhi: '未' }, { gan: '己', zhi: '巳' }, { gan: '丁', zhi: '未' }, { gan: '辛', zhi: '丑' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('禄劫化劫为财');
    expect(r[0].verdict).toContain('丑与巳会');
  });

  it('2.6 J2b 高尚书化劫为生（庚劫比透+申子会水局）', () => {
    const r = assessZhenquanLuJieZhengwen([
      { gan: '庚', zhi: '子' }, { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '子' }, { gan: '甲', zhi: '申' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('禄劫化劫为生');
    expect(r[0].verdict).toContain('高尚书');
  });

  it('2.7 J5 娄参政用煞制伏（壬合丁财去党+卯未木局克己土煞）', () => {
    const r = assessZhenquanLuJieZhengwen([
      { gan: '丁', zhi: '巳' }, { gan: '壬', zhi: '子' }, { gan: '癸', zhi: '卯' }, { gan: '己', zhi: '未' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('禄劫用煞制伏去财党');
    expect(r[0].verdict).toContain('娄参政');
    expect(getTenGod('癸', '己')).toBe('七杀');
  });

  it('2.8 J4 袁内阁合煞存财（戊癸合煞存丙财）', () => {
    const r = assessZhenquanLuJieZhengwen([
      { gan: '戊', zhi: '辰' }, { gan: '癸', zhi: '亥' }, { gan: '壬', zhi: '午' }, { gan: '丙', zhi: '午' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('禄劫合煞存财贵格');
    expect(r[0].verdict).toContain('袁内阁');
  });

  it('2.9 J1b 张状元+金水相涵伤食泄秀（春木秋金唯贵）', () => {
    const a = assessZhenquanLuJieZhengwen([
      { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' },
    ]);
    expect(a[0].verse).toBe('禄劫用伤食泄秀');
    expect(a[0].verdict).toContain('木火通明');
    const b = assessZhenquanLuJieZhengwen([
      { gan: '癸', zhi: '卯' }, { gan: '庚', zhi: '申' }, { gan: '庚', zhi: '子' }, { gan: '庚', zhi: '辰' },
    ]);
    expect(b[0].verse).toBe('禄劫用伤食泄秀');
    expect(b[0].verdict).toContain('金水相涵');
  });

  it('2.10 J7 平章合煞留官+制煞留官（乙隔位合庚煞/丙食制庚煞）', () => {
    const a = assessZhenquanLuJieZhengwen([
      { gan: '辛', zhi: '丑' }, { gan: '庚', zhi: '寅' }, { gan: '甲', zhi: '辰' }, { gan: '乙', zhi: '亥' },
    ]);
    expect(a[0].verse).toBe('禄劫官煞竞出合煞留官');
    expect(a[0].verdict).toContain('一平章');
    const b = assessZhenquanLuJieZhengwen([
      { gan: '辛', zhi: '亥' }, { gan: '庚', zhi: '寅' }, { gan: '甲', zhi: '申' }, { gan: '丙', zhi: '寅' },
    ]);
    expect(b[0].verse).toBe('禄劫官煞竞出制煞留官');
  });

  it('2.11 J6 王总兵官伤并透合去伤存官（庚隔位合乙伤）', () => {
    const r = assessZhenquanLuJieZhengwen([
      { gan: '己', zhi: '酉' }, { gan: '乙', zhi: '亥' }, { gan: '壬', zhi: '戌' }, { gan: '庚', zhi: '子' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('禄劫官伤并透合去伤存官');
    expect(r[0].verdict).toContain('王总兵');
  });

  it('2.12 非禄劫盘 0 判（月令无比劫：癸日卯月=食神局/三柱短盘）', () => {
    expect(assessZhenquanLuJieZhengwen([
      { gan: '辛', zhi: '丑' }, { gan: '乙', zhi: '卯' }, { gan: '癸', zhi: '卯' }, { gan: '己', zhi: '未' },
    ])).toHaveLength(0);
    expect(assessZhenquanLuJieZhengwen([
      { gan: '庚', zhi: '戌' }, { gan: '戊', zhi: '子' }, { gan: '癸', zhi: '酉' },
    ])).toHaveLength(0);
  });

  it('2.13 接线：comprehensive_report import + huaqiNotes 循环在位', () => {
    const s = readFileSync(resolve(root, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(s).toContain('assessZhenquanLuJieZhengwen');
    expect(s).toContain('【子平真诠·建禄月劫·');
    expect(s).toContain('——《子平真诠》论建禄月劫）');
  });

  it('2.14 语证行号核实（L332-344 建禄月劫正文原文在位，1-indexed）', () => {
    const src = readFileSync(resolve(root, 'docs/gj/txt/ziping_zhenquan.txt'), 'utf-8');
    const lines = src.split('\n');
    expect(lines[331]).toContain('建禄者，月建逢禄堂也，禄即是劫');
    expect(lines[332]).toContain('禄格用官，干头透出为奇，又要财印相随，不可孤官无辅');
    expect(lines[333]).toContain('有官而兼带财印者，所谓身强值三奇');
    expect(lines[334]).toContain('禄劫用财，须带食伤');
    expect(lines[335]).toContain('至于化劫为财，与化劫为生，尤为秀气');
    expect(lines[336]).toContain('禄劫用煞，必须制伏');
    expect(lines[337]).toContain('至用煞而又逢财，本为不美，然能去煞存财');
    expect(lines[338]).toContain('其禄劫之格，无财官而用伤食');
    expect(lines[339]).toContain('更有禄劫而官煞竞出，必取清方为贵格');
    expect(lines[340]).toContain('倘或两官竞出，亦须制伏，所谓争正官不可无伤也');
    expect(lines[341]).toContain('若夫用官而孤官无辅，格局更小');
    expect(lines[342]).toContain('用财而不透伤食，便难于发端');
    expect(lines[343]).toContain('用官煞重而无制伏，运行制伏，亦可发财');
  });
});
