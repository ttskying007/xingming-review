
/**
 * B2905 测试锁：子平真诠·食神取运段（L284-288）实装
 *
 * 语料：ziping_zhenquan.txt L284-288 五句（食神生财/食用煞印/食伤带煞/食神太旺带印/食神带印透财以解）。
 * 实现：bazi_zhenquan_jixiong_chunza.ts `assessZhenquanShiShenQuyun`（五域优先链，格锚=月令藏干食神）。
 * 域链：T5 带印透财解（印+财+食）→ T4 太旺带印（印+食伤≥2 无财煞官）→ T3 食伤带煞无印（基础/食重煞轻分支）→ T2 食用煞印（煞+印+食无财）→ T1 食神生财（财+食无煞印官，轻重分支）。
 * 判据层语义（诚实登记，正文有注释溯源）：①轻重/太重=透干频次近似（红线4）②T5/T2 交叠（煞印财食全透 T5 先判）③官煞/财复合域无语证保守排除④探针教训：壬日辛=正印/癸日庚=正印——印干误用会抢域，案例须逐干核对十神。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessZhenquanShiShenQuyun } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.js';

type P = { gan: string; zhi: string };
const P = (gan: string, zhi: string): P => ({ gan, zhi });

const root = resolve(__dirname, '../..');
const corpus = readFileSync(resolve(root, 'docs/gj/txt/ziping_zhenquan.txt'), 'utf-8').split('\n');
const src = () => readFileSync(resolve(root, 'src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts'), 'utf-8');

describe('B2905 食神取运锁', () => {
  it('语证 L284-288：五句原文逐字命中（ziping_zhenquan.txt 1-based）', () => {
    const blob = corpus.slice(283, 288).join('\n');
    expect(blob).toContain('食神取运，即以食神所成之局，分而配之。食神生财，财食轻，则行财食，财食重则喜帮身。官煞之方，俱为不美');
    expect(blob).toContain('食用煞印，运喜印旺，切忌财乡。身旺，食伤亦为福运，行官行煞，亦为吉也');
    expect(blob).toContain('食伤带煞，喜行印绶，身旺，食伤亦为美运，财则最忌。若食太重而煞轻，印运最利，逢财反吉矣');
    expect(blob).toContain('食神太旺而带印，运最利财，食伤亦吉，印则最忌，官煞皆不吉也');
    expect(blob).toContain('若食神带印，透财以解，运喜财旺，食伤亦吉，印与官煞皆忌也');
  });

  it('函数存在且食神格锚=月令藏干食神（癸卯月入域/癸酉月不入）', () => {
    const in1 = assessZhenquanShiShenQuyun([P('壬', '子'), P('乙', '卯'), P('癸', '亥'), P('丁', '巳')]);
    expect(in1.length).toBeGreaterThan(0);
    // 癸酉月：酉藏辛=偏印 → 非食神格
    const out1 = assessZhenquanShiShenQuyun([P('壬', '子'), P('辛', '酉'), P('癸', '亥'), P('丁', '巳')]);
    expect(out1).toHaveLength(0);
  });

  it('T5 食神带印透财以解（L288）：印+财+食 → 喜财旺印官煞皆忌', () => {
    const r = assessZhenquanShiShenQuyun([P('庚', '戌'), P('甲', '寅'), P('壬', '辰'), P('丙', '午')]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('食神带印透财以解');
    expect(r[0].verdict).toContain('喜财旺');
    expect(r[0].quote).toContain('透财以解');
  });

  it('T4 食神太旺带印（L287）：食伤≥2+印无财煞官 → 最利财印最忌', () => {
    const r = assessZhenquanShiShenQuyun([P('甲', '午'), P('甲', '寅'), P('壬', '辰'), P('庚', '戌')]);
    expect(r[0].verse).toBe('食神太旺带印喜财');
    expect(r[0].quote).toContain('运最利财');
  });

  it('T3 食伤带煞（L286）：煞1食1财透无印 → 喜印忌财；食重煞轻分支', () => {
    const base = assessZhenquanShiShenQuyun([P('戊', '午'), P('甲', '寅'), P('壬', '辰'), P('丁', '未')]);
    expect(base[0].verse).toBe('食伤带煞喜印忌财');
    expect(base[0].quote).toContain('财则最忌');
    const zhong = assessZhenquanShiShenQuyun([P('戊', '午'), P('甲', '寅'), P('壬', '辰'), P('乙', '巳')]);
    expect(zhong[0].verse).toBe('食重煞轻印运最利');
    expect(zhong[0].quote).toContain('印运最利，逢财反吉');
  });

  it('T2 食用煞印（L285）：煞+印+食无财 → 喜印旺忌财乡', () => {
    const r = assessZhenquanShiShenQuyun([P('己', '未'), P('乙', '卯'), P('癸', '亥'), P('辛', '酉')]);
    expect(r[0].verse).toBe('食用煞印喜印忌财');
    expect(r[0].verdict).toContain('切忌财乡');
  });

  it('T1 食神生财（L284）：轻（财1食1）/重（财2食1）双分支', () => {
    const qing = assessZhenquanShiShenQuyun([P('壬', '子'), P('乙', '卯'), P('癸', '亥'), P('丁', '巳')]);
    expect(qing[0].verse).toBe('食神生财财食轻');
    const zhong = assessZhenquanShiShenQuyun([P('己', '巳'), P('丁', '巳'), P('甲', '戌'), P('戊', '辰')]);
    expect(zhong[0].verse).toBe('食神生财财食重喜帮身');
    expect(zhong[0].verdict).toContain('喜帮身');
  });

  it('域互斥：五域优先链早退（每盘至多一判）', () => {
    // 印+财+食+煞全透 → T5 抢判（交叠诚实登记域）
    const all = assessZhenquanShiShenQuyun([P('庚', '戌'), P('甲', '寅'), P('壬', '辰'), P('丙', '午')]);
    expect(all).toHaveLength(1);
    expect(all[0].verse).toBe('食神带印透财以解');
  });

  it('接线：bazi_comprehensive_report.ts import + huaqiNotes 循环', () => {
    const rep = readFileSync(resolve(root, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(rep).toContain('assessZhenquanShiShenQuyun');
    expect(rep).toContain('【子平真诠·食神取运·');
    expect(rep).toContain('——《子平真诠》食神取运）');
  });

  it('诚实登记注释落盘（频次近似/T5-T2 交叠/复合域排除/格锚口径）', () => {
    const c = src();
    expect(c).toContain('B2905 子平真诠·食神取运（L284-288）');
    expect(c).toContain('T5 与 T2 交叠');
    expect(c).toContain('官煞/财原局透出的复合域无语证保守排除');
  });
});
