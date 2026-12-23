
/**
 * B2903 测试锁：子平真诠·禄劫取运段（L345-351）实装
 *
 * 语料：ziping_zhenquan.txt L345-351 七句（禄劫取运总起+用官印护/财生喜印/用财带伤食/用煞食制/用煞带财合存/用伤食/官煞并出）。
 * 实现：bazi_zhenquan_jixiong_chunza.ts `assessZhenquanLuJieQuyun`（七域优先链，判据与 B2899/B2901 同构）。
 * 判据层语义（诚实登记，正文有注释溯源）：
 *   ①财食重/轻、食重煞轻/食轻煞重、伤食太重=透干频次近似（无量级数值表，红线4简化）；
 *   ②合煞存财/合财存煞=劫干邻煞干或财干相邻五合（全日主扫描：财煞直合不可达，仅劫合财/劫合煞可达）；
 *   ③L6 伤食域排除财透（财透伤食属 L3 财带伤食域，防跨域抢判）；
 *   ④乙日合煞存财不可达（乙合庚而庚=正官非煞），仅甲日劫乙合煞庚可达。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessZhenquanLuJieQuyun } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.js';

type P = { gan: string; zhi: string };
const P = (gan: string, zhi: string): P => ({ gan, zhi });

const root = resolve(__dirname, '../..');
const corpus = readFileSync(resolve(root, 'docs/gj/txt/ziping_zhenquan.txt'), 'utf-8').split('\n');
const src = () => readFileSync(resolve(root, 'src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts'), 'utf-8');

describe('B2903 禄劫取运锁', () => {
  it('语证 L345-351：七句原文逐字命中（ziping_zhenquan.txt 1-based）', () => {
    const blob = corpus.slice(344, 351).join('\n');
    expect(blob).toContain('禄劫取运，即以禄劫所成之局，分而配之');
    expect(blob).toContain('禄劫用官，印护者喜财，怕官星之逢合，畏七煞之相乘。伤食不能为害，劫比未即为凶');
    expect(blob).toContain('财生喜印，宜官星之植根，畏伤食之相侮，逢财愈见其功，杂煞岂能无碍');
    expect(blob).toContain('禄劫用财而带伤食，财食重则喜印绶，而不忌比肩；财食轻则宜助财，而不喜印比。逢煞无伤，遇官非福');
    expect(blob).toContain('禄劫用煞食制，食重煞轻，则运宜助煞；食轻煞重，则运喜助食');
    expect(blob).toContain('若用煞而带财，命中合煞存财，则伤食为宜，财运不忌，透官无虑，身旺亦亨');
    expect(blob).toContain('禄劫而用伤食，财运最宜，煞亦不忌，行印非吉，透官不美');
    expect(blob).toContain('禄劫而官煞并出，不论合煞留官，存官制煞，运喜伤食，比肩亦宜，印绶未为良图，财官亦非福运');
  });

  it('函数存在且禄劫格锚=月令藏干比劫（甲寅月入域/甲午月不入）', () => {
    // 甲寅月：寅藏甲=比肩 → 禄劫格
    const in1 = assessZhenquanLuJieQuyun([P('丁', '卯'), P('丙', '寅'), P('甲', '戌'), P('癸', '酉')]);
    expect(in1.length).toBeGreaterThan(0);
    // 甲午月：午藏丁己=伤官正财 → 非禄劫 → 0 判
    const out1 = assessZhenquanLuJieQuyun([P('丁', '卯'), P('庚', '午'), P('甲', '辰'), P('庚', '午')]);
    expect(out1).toHaveLength(0);
  });

  it('L1 禄劫用官印护（L345）：官印双透 → 喜财忌合官煞乘', () => {
    const r = assessZhenquanLuJieQuyun([P('辛', '酉'), P('丙', '寅'), P('甲', '子'), P('癸', '酉')]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('禄劫用官印护');
    expect(r[0].quote).toContain('印护者喜财');
    expect(r[0].verdict).toContain('喜财');
  });

  it('L2 财生喜印（L346）：官透财透无印 → 喜印畏伤食', () => {
    const r = assessZhenquanLuJieQuyun([P('己', '巳'), P('丙', '寅'), P('甲', '戌'), P('辛', '未')]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('禄劫财生喜印');
    expect(r[0].quote).toContain('财生喜印');
  });

  it('L3 禄劫用财带伤食（L347）：重=重复透喜印 / 轻=各一透助财（频次近似①）', () => {
    const zhong = assessZhenquanLuJieQuyun([P('己', '巳'), P('丁', '寅'), P('甲', '戌'), P('丁', '卯')]);
    expect(zhong[0].verse).toBe('禄劫用财食重喜印');
    const qing = assessZhenquanLuJieQuyun([P('己', '巳'), P('丁', '寅'), P('甲', '戌'), P('癸', '酉')]);
    expect(qing[0].verse).toBe('禄劫用财食轻助财');
    expect(qing[0].verdict).toContain('宜助财');
  });

  it('L4 禄劫用煞食制（L348）：食重助煞 / 食轻助食', () => {
    const zhong = assessZhenquanLuJieQuyun([P('丙', '午'), P('庚', '寅'), P('甲', '戌'), P('丁', '卯')]);
    expect(zhong[0].verse).toBe('禄劫用煞食重助煞');
    const qing = assessZhenquanLuJieQuyun([P('丙', '午'), P('庚', '寅'), P('甲', '戌'), P('庚', '午')]);
    expect(qing[0].verse).toBe('禄劫用煞食轻助食');
  });

  it('L5a 合煞存财（L349）：劫干邻煞干五合（甲日乙劫合庚煞）', () => {
    const r = assessZhenquanLuJieQuyun([P('乙', '亥'), P('庚', '卯'), P('甲', '辰'), P('己', '巳')]);
    expect(r[0].verse).toBe('禄劫合煞存财');
    expect(r[0].verdict).toContain('财运不忌，透官无虑');
  });

  it('L5b 合财存煞（L349 后支）：劫干邻财干五合（乙日甲劫合己财）', () => {
    const r = assessZhenquanLuJieQuyun([P('甲', '戌'), P('己', '寅'), P('乙', '亥'), P('辛', '巳')]);
    expect(r[0].verse).toBe('禄劫合财存煞');
  });

  it('L6 禄劫用伤食（L350）：无官煞财；伤食太重印亦不忌', () => {
    const dan = assessZhenquanLuJieQuyun([P('丁', '卯'), P('丙', '寅'), P('甲', '戌'), P('癸', '酉')]);
    expect(dan[0].verse).toBe('禄劫伤食重印亦不忌'); // 丁伤+丙食=2 → 太重
    const taiZhong = assessZhenquanLuJieQuyun([P('丁', '卯'), P('丁', '寅'), P('甲', '戌'), P('丙', '子')]);
    expect(taiZhong[0].verse).toBe('禄劫伤食重印亦不忌');
    // 单透伤官（丁）+ 壬寅月印干 → shangshi=1 → 「用伤食」基础判
    const jiChu = assessZhenquanLuJieQuyun([P('丁', '卯'), P('壬', '寅'), P('甲', '辰'), P('癸', '酉')]);
    expect(jiChu[0].verse).toBe('禄劫用伤食');
  });

  it('L7 官煞并出（L351）：运喜伤食，印绶非良图', () => {
    const r = assessZhenquanLuJieQuyun([P('辛', '酉'), P('庚', '寅'), P('甲', '辰'), P('庚', '午')]);
    expect(r[0].verse).toBe('禄劫官煞并出');
    expect(r[0].verdict).toContain('运喜伤食');
    expect(r[0].quote).toContain('印绶未为良图');
  });

  it('域互斥：七域优先链早退（每盘至多一判）+ L3 财带伤食不吃 L6 域', () => {
    // 财透+伤食透 → L3 域（非 L6）
    const r = assessZhenquanLuJieQuyun([P('己', '巳'), P('丁', '寅'), P('甲', '戌'), P('癸', '酉')]);
    expect(r[0].verse).toContain('禄劫用财');
    // 官煞并出时官印双透例不吃 L1（L1 无煞 → L7 优先级在 L1 之后但官印例无煞 → L1）
    const l1 = assessZhenquanLuJieQuyun([P('辛', '酉'), P('丙', '寅'), P('甲', '子'), P('癸', '酉')]);
    expect(l1[0].verse).toBe('禄劫用官印护');
  });

  it('接线：bazi_comprehensive_report.ts import + huaqiNotes 循环', () => {
    const rep = readFileSync(resolve(root, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(rep).toContain('assessZhenquanLuJieQuyun');
    expect(rep).toContain('【子平真诠·禄劫取运·');
    expect(rep).toContain('——《子平真诠》禄劫取运）');
  });

  it('诚实登记注释落盘（频次近似/劫合财判据/L6 排财）', () => {
    const c = src();
    expect(c).toContain('B2903 子平真诠·禄劫取运（L345-351）');
    expect(c).toContain('全日主扫描仅劫合财可达');
    expect(c).toContain('财透伤食属 L3 财带伤食域');
  });
});
