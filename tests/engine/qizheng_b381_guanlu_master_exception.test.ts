/**
 * B381 七政官禄主例外锁（果老琅玕经语证修复，2026-09-10）
 *
 * 修复内容（qizheng_monthly_transit.getQizhengMonthlyEventWindows）：
 * 凶星本性但为年干化禄星（B173 十干变曜「禄」曜，变曜所属「凡当年星变为天禄者，
 * 即其星管官禄也」）过官禄宫时，不再作凶照翻转（CAREER_RISE→CAREER_BLOCK），
 * 按吉照输出 CAREER_RISE（官禄主例外）。
 *
 * 语证（《张果星宗》琅玕经官禄诀 + 枢要歌，docs/gj/txt/zhangguo_xingzong.txt）：
 * - 火官禄：「火星凶焰入官宫，仕列铨曹少始终。若是变为官禄主，会看附凤与扳龙」
 * - 水午（枢要歌）：「设若变为官禄主，名高位显众人尊」
 * - 孛卯（枢要歌）：「那更化为官禄曜，少年金榜定标名」
 * - 金官禄（琅玕经）：「若为禄主居强位，文武双全佐圣明」
 * - 佐证（同诀同构）：土官禄「若在庙方为禄主」、计官禄「若在庙方须贵重」、
 *   孛官禄「庙方若作天元主」——五凶星官禄诀同构：凶星入官禄，为禄主则转贵。
 *   土/罗/计的「庙方」合判路径为后续批次评估范围，本批仅实装变曜路径。
 *
 * 关联登记：B183（CB 域语料缺口=变曜判别，本批闭合变曜半边；限度半边维持登记）。
 * B173（十干变曜表 getBianYaoTable/GAN_LU_STAR 建表，本批首次接线消费）。
 *
 * 行为影响面（24 盘 80 年扫频）：CB 窗 426→303，137 窗禄主凶照转吉
 * （甲/乙/戊/壬/癸年盘；辛年禄=紫气为吉星不受影响）。真值案 A（甲年，CB 全月孛）
 * 与 B（辛年）融合层输出不变。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { compileFullReport } from '../../src/engine/processor';
import { getQizhengMonthlyEventWindowsRange, rollupQizhengYearlyWindows } from '../../src/engine/qizheng/qizheng_monthly_transit';
import { GAN_LU_STAR } from '../../src/engine/qizheng/qizheng_bianyao';

const CORPUS = 'docs/gj/txt/zhangguo_xingzong.txt';

describe('B381 官禄主例外·语证锚定', () => {
  const text = readFileSync(CORPUS, 'utf-8');
  it('琅玕经火官禄诀在位', () => {
    expect(text).toContain('火星凶焰入官宫，仕列铨曹少始终。若是变为官禄主，会看附凤与扳龙');
  });
  it('水午「变为官禄主」在位', () => {
    expect(text).toContain('设若变为官禄主，名高位显众人尊');
  });
  it('孛卯「化为官禄曜」在位', () => {
    expect(text).toContain('那更化为官禄曜，少年金榜定标名');
  });
  it('金官禄「若为禄主居强位」在位', () => {
    expect(text).toContain('若为禄主居强位，文武双全佐圣明');
  });
  it('变曜所属「凡当年星变为天禄者即其星管官禄」在位', () => {
    expect(text).toContain('凡当年星变为天禄者，即其星管官禄也');
  });
});

describe('B381 官禄主例外·行为钉子', () => {
  // 甲年盘（禄=火星）：1984-05-20 10:00，116.4/39.9（标准盘，扫频 CB 41 窗全火星过官禄）
  const reportJia: any = compileFullReport('1984-05-20 10:00:00', 116.4, 39.9, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
  const yearlyJia = rollupQizhengYearlyWindows(getQizhengMonthlyEventWindowsRange(reportJia.astrometricData, 1984, 1984, 2064));

  it('甲年盘禄主（火星）过官禄不再输出 CAREER_BLOCK', { timeout: 120_000 }, () => {
    const cbMars = yearlyJia.filter(w => w.eventType === 'CAREER_BLOCK'
      && (w.systemDetails?.[0]?.basis?.[0] ?? '').startsWith('火星过官禄'));
    expect(cbMars.length, '禄主凶照过官禄不应再翻转为 CB').toBe(0);
  });

  it('B381 官禄主例外转正窗在场（CAREER_RISE + 语证 basis）', { timeout: 120_000 }, () => {
    // ★B405 重锚：升度修复后官禄宫移位，年层 rollup 只保留组内概率峰值窗 basis
    // （B187 设计），B381 例外窗不再总是峰值——行为锁改锚月层（行为发生地），
    // 新基线：月层 B381 例外窗 107（旧年层锚 27 为降度命宫产物）
    const flipped = getQizhengMonthlyEventWindowsRange(reportJia.astrometricData, 1984, 1984, 2064)
      .filter(w => w.eventType === 'CAREER_RISE'
        && (w.systemDetails?.[0]?.basis ?? []).some((b: string) => b.includes('B381 官禄主例外')));
    expect(flipped.length, '甲年盘月层应有火星官禄主例外转正窗（B405 重锚基线 107）').toBeGreaterThanOrEqual(20);
    const sample = flipped[0];
    expect(sample.systemDetails[0].detail).toContain('官禄主例外');
  });

  it('非禄主凶星（月孛）过官禄仍翻转 CB（例外不外溢，真值案 A 盘钉子）', { timeout: 120_000 }, () => {
    // 真值案 A（1984-12-10 甲子盘，禄=火星）：CB 窗全为月孛过官禄（扫频基线 11）——
    // 月孛非甲年禄主，凶照官禄照旧翻转
    const reportA: any = compileFullReport('1984-12-10 10:00:00', 114.3, 30.6, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
    const yearlyA = rollupQizhengYearlyWindows(getQizhengMonthlyEventWindowsRange(reportA.astrometricData, 1984, 1984, 2064));
    const cbBor = yearlyA.filter(w => w.eventType === 'CAREER_BLOCK'
      && (w.systemDetails?.[0]?.basis?.[0] ?? '').startsWith('月孛过官禄'));
    expect(cbBor.length, '非禄主凶星过官禄仍应翻转为 CB（基线 11）').toBeGreaterThanOrEqual(8);
    // 且 A 盘无火星过官禄 CB（火星为其禄主）
    const cbMarsA = yearlyA.filter(w => w.eventType === 'CAREER_BLOCK'
      && (w.systemDetails?.[0]?.basis?.[0] ?? '').startsWith('火星过官禄'));
    expect(cbMarsA.length).toBe(0);
  });

  it('禄主转正窗概率走吉照乘数（不衰减 0.85）', () => {
    const flipped = yearlyJia.filter(w => w.eventType === 'CAREER_RISE'
      && (w.systemDetails?.[0]?.basis ?? []).some((b: string) => b.includes('B381 官禄主例外')));
    expect(flipped.length).toBeGreaterThan(0);
    // 吉照乘数 1.05（非 0.85）：星权×1.05（扫频实测 0.399），凶照路径同星权仅 0.85×
    expect(flipped[0].probability).toBeGreaterThanOrEqual(0.35);
  });
});

describe('B381 官禄主例外·不变量', () => {
  it('无年干 fail-safe：GAN_LU_STAR 覆盖十干全表', () => {
    const gans = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    for (const g of gans) expect(GAN_LU_STAR[g], `${g} 干禄星必须在表`).toBeTruthy();
  });

  it('乙年盘（禄=月孛）禄主 CB 归零、例外窗在场', { timeout: 120_000 }, () => {
    // 1975-11-20 18:00（乙卯年，禄=月孛）：扫频基线 CB=17/例外候选=9
    // ★B405 重锚：例外窗在场断言改锚月层（新基线 92；年层 basis 被同组高概率窗顶替系 rollup 峰值设计，见甲年盘注释）
    const report: any = compileFullReport('1975-11-20 18:00:00', 116.4, 39.9, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
    const monthly = getQizhengMonthlyEventWindowsRange(report.astrometricData, 1975, 1975, 2055);
    const yearly = rollupQizhengYearlyWindows(monthly);
    const cbBor = yearly.filter(w => w.eventType === 'CAREER_BLOCK'
      && (w.systemDetails?.[0]?.basis?.[0] ?? '').startsWith('月孛过官禄'));
    expect(cbBor.length, '乙年盘月孛（禄主）凶照官禄不应再翻转 CB').toBe(0);
    const flipped = monthly.filter(w => w.eventType === 'CAREER_RISE'
      && (w.systemDetails?.[0]?.basis ?? []).some((b: string) => b.includes('B381 官禄主例外')));
    expect(flipped.length, '乙年盘月层应有月孛官禄主例外转正窗（B405 重锚基线 92）').toBeGreaterThanOrEqual(20);
  });
});
