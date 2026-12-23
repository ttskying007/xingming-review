/**
 * B2913 锁：子平真诠·阳刃格（L323-331）assessZhenquanYangRenGe
 * 域链（结构特异→通用）：R4 化刃为印→R3 伤食印护/裁损/留煞→R2 官透/煞露制刃→R2c 官煞藏支→R5 用财→R1 刃伏兜底。
 * 古例真锚：丞相己酉丙子壬寅丙午（官透）/丞相辛酉甲午丙申壬辰（煞露根浅）/穆同知甲午癸酉庚寅戊寅（印护 戊癸合）
 *          /贾平章甲寅庚午戊申甲寅（裁损）/丙戌丁酉庚申壬午（留煞 取清）。
 * B2913 探针复验修正记录：①R5 用财域原排在 R2 前——丞相例财透官透被误抢判「财搏」→域链回正（官煞制刃为主格）
 * ②R3 印护门原为「印透即入」过宽+官藏支不透的穆同知例撞 R5→改印干五合伤干（戊癸合）+官煞藏支档 R2c。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { assessZhenquanYangRenGe } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts';
import { getTenGod } from '../../src/engine/bazi/bazi_engine.ts';

const root = resolve(__dirname, '../..');

describe('B2913 阳刃格域链', () => {
  it('2.1 R2a 丞相官透例（己酉丙子壬寅丙午）→ 阳刃用官喜助官', () => {
    const r = assessZhenquanYangRenGe([
      { gan: '己', zhi: '酉' }, { gan: '丙', zhi: '子' }, { gan: '壬', zhi: '寅' }, { gan: '丙', zhi: '午' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('阳刃用官喜助官');
    expect(r[0].verdict).toContain('透刃不虑');
    expect(r[0].verdict).toContain('官透有力旺财生之');
  });

  it('2.2 R2b 丞相煞露例（辛酉甲午丙申壬辰）→ 阳刃用煞喜身旺印绶', () => {
    const r = assessZhenquanYangRenGe([
      { gan: '辛', zhi: '酉' }, { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '申' }, { gan: '壬', zhi: '辰' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('阳刃用煞喜身旺印绶');
    expect(r[0].verdict).toContain('透刃无成');
    expect(r[0].verdict).toContain('透煞根浅');
  });

  it('2.3 R3a 穆同知印护例（甲午癸酉庚寅戊寅）→ 阳刃制刃带伤食印护（官藏支不透干路径）', () => {
    const r = assessZhenquanYangRenGe([
      { gan: '甲', zhi: '午' }, { gan: '癸', zhi: '酉' }, { gan: '庚', zhi: '寅' }, { gan: '戊', zhi: '寅' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('阳刃制刃带伤食印护');
    expect(r[0].verdict).toContain('印护');
    // 判据核查：庚日主，癸=伤官（五合戊=偏印），官火藏午/寅支不透干
    expect(getTenGod('庚', '癸')).toBe('伤官');
    expect(getTenGod('庚', '戊')).toBe('偏印');
  });

  it('2.4 R3b 贾平章裁损例（甲寅庚午戊申甲寅）→ 煞两透+食制', () => {
    const r = assessZhenquanYangRenGe([
      { gan: '甲', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '申' }, { gan: '甲', zhi: '寅' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verdict).toContain('裁损');
    expect(getTenGod('戊', '甲')).toBe('七杀');
    expect(getTenGod('戊', '庚')).toBe('食神');
  });

  it('2.5 R3c 丙戌留煞例（丙戌丁酉庚申壬午）→ 官煞并透取清', () => {
    const r = assessZhenquanYangRenGe([
      { gan: '丙', zhi: '戌' }, { gan: '丁', zhi: '酉' }, { gan: '庚', zhi: '申' }, { gan: '壬', zhi: '午' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('阳刃制刃带伤食印护');
    expect(r[0].verdict).toContain('留煞');
  });

  it('2.6 R4 化刃为印（戊生午月透丙支会火局）+财煞并透反例', () => {
    const clean = assessZhenquanYangRenGe([
      { gan: '丙', zhi: '戌' }, { gan: '丙', zhi: '午' }, { gan: '戊', zhi: '寅' }, { gan: '庚', zhi: '申' },
    ]);
    expect(clean[0].verse).toBe('阳刃化刃为印格愈清');
    // 财煞并透（甲=七杀透+丙财? 丙=印——需财透：换乙正官? 用 甲(杀) + 辛(伤官) 反例锚构造：财=癸透）
    const bad = assessZhenquanYangRenGe([
      { gan: '癸', zhi: '戌' }, { gan: '丙', zhi: '午' }, { gan: '戊', zhi: '寅' }, { gan: '甲', zhi: '寅' },
    ]);
    expect(bad[0].verse).toBe('阳刃化刃为印犯去印存煞');
    expect(bad[0].verdict).toContain('富贵两空');
  });

  it('2.7 R2c 官煞藏支不透（戊戌壬戌庚酉己丑——戌藏辛=劫、丑藏辛=劫? 核对后官煞皆藏）', () => {
    const r = assessZhenquanYangRenGe([
      { gan: '戊', zhi: '戌' }, { gan: '壬', zhi: '戌' }, { gan: '庚', zhi: '酉' }, { gan: '己', zhi: '丑' },
    ]);
    // 庚日主：戊=偏印 壬=食神 己=正印；官煞藏支：戌藏丁=正官 → R2c 域
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('阳刃官煞藏支贵小');
    expect(r[0].verdict).toContain('贵也小');
  });

  it('2.8 R5 用财伤食转生（壬子己卯庚酉甲申——庚日主 己=正印? 核对：己=正印 甲=偏财 申藏庚壬戊）', () => {
    const r = assessZhenquanYangRenGe([
      { gan: '壬', zhi: '子' }, { gan: '己', zhi: '卯' }, { gan: '庚', zhi: '酉' }, { gan: '甲', zhi: '申' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('阳刃用财伤食转生');
    expect(r[0].verdict).toContain('转刃生财');
  });

  it('2.9 R1 刃伏无制兜底（庚子壬卯壬子辛亥——庚日主 官煞全无）', () => {
    const r = assessZhenquanYangRenGe([
      { gan: '庚', zhi: '子' }, { gan: '壬', zhi: '卯' }, { gan: '壬', zhi: '子' }, { gan: '辛', zhi: '亥' },
    ]);
    // 壬日主非庚！pillars[2].gan=壬 → 阳刃=子（壬刃在子）✓；官煞藏支：亥藏戊=七杀? 亥藏壬甲→甲=食神；无官煞
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('阳刃宜伏制待运');
    expect(r[0].verdict).toContain('刃宜伏制');
  });

  it('2.10 非阳刃盘 0 判（阴日主/无刃支双路径）', () => {
    // 阴日主：乙日无阳刃
    expect(assessZhenquanYangRenGe([
      { gan: '壬', zhi: '申' }, { gan: '壬', zhi: '子' }, { gan: '乙', zhi: '卯' }, { gan: '己', zhi: '丑' },
    ])).toHaveLength(0);
    // 阳日主但无刃支：庚日局中无酉
    expect(assessZhenquanYangRenGe([
      { gan: '戊', zhi: '戌' }, { gan: '壬', zhi: '戌' }, { gan: '庚', zhi: '申' }, { gan: '己', zhi: '丑' },
    ])).toHaveLength(0);
  });

  it('2.11 接线：comprehensive_report import + huaqiNotes 循环在位', () => {
    const s = readFileSync(resolve(root, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(s).toContain('assessZhenquanYangRenGe');
    expect(s).toContain('【子平真诠·阳刃格·');
    expect(s).toContain('——《子平真诠》论阳刃）');
  });

  it('2.12 语证行号核实（L323-331 阳刃格原文在位，1-indexed）', () => {
    const src = readFileSync(resolve(root, 'docs/gj/txt/ziping_zhenquan.txt'), 'utf-8');
    const lines = src.split('\n');
    expect(lines[322]).toContain('阳刃者，劫我正财之神');
    expect(lines[323]).toContain('阳刃用官，透刃不虑');
    expect(lines[324]).toContain('官煞露而根深');
    expect(lines[325]).toContain('官煞制刃带伤食而贵者');
    expect(lines[326]).toContain('若戊生午月');
    expect(lines[327]).toContain('阳刃用财，格所不喜');
    expect(lines[328]).toContain('阳刃用官，则运喜助官');
    expect(lines[329]).toContain('阳刃用煞，煞不甚旺');
    expect(lines[330]).toContain('阳刃而官煞并出');
  });
});
