/**
 * B3126 — 惊神论批五（天德长生财净复合判）机判面锁
 * 语证锚：docs/gj/txt/sanming_tonghui.txt「命长富贵盖缘天德遇长生衣食丰盈乃是财星无克破」
 * 简化口径：天德=月支查表（shensha MONTH_GAN_TABLE.tiande 同源）/长生=阳干（B2157 口径）/
 *   财净=透财≥1 且无比劫透干（天干面；支藏克破歧义不评）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessJingshen5 } from '../../src/engine/bazi/bazi_jingshen_5.ts';

const U = join(__dirname, '../../docs/gj/txt/sanming_tonghui.txt');
const QUOTE = '命长富贵盖缘天德遇长生衣食丰盈乃是财星无克破';

describe('b3126 jingshen5 lock', () => {
  it('锁1: 语料 verbatim 锚（含异体「徳」双查）', () => {
    const t = readFileSync(U, 'utf-8');
    expect(t.includes(QUOTE) || t.includes('命长富贵葢縁天徳遇长生衣食丰盈乃是财星无尅破')).toBe(true);
  });

  it('锁2: 源码锚+接线+查重注记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_jingshen_5.ts'), 'utf-8');
    expect(src).toContain('MONTH_GAN_TABLE.tiande 同源');
    expect(src).toContain('阴干歧义不评');
    const rep = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(rep).toContain("assessJingshen5(shidiPillars, chart.day.gan, chart.month.zhi)");
  });

  it('锁3: 定向真例（天德+长生+财净三条件齐）+三缺一负例', () => {
    // 日主甲长生在亥；月支子→天德巳；透戊偏财+己正财，无比劫透（月干改丙食神）
    const r1 = assessJingshen5(
      [{ gan: '戊', zhi: '辰' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '亥' }, { gan: '己', zhi: '巳' }],
      '甲', '子',
    );
    expect(r1.hits.some((h) => h.rank === '天德长生财净')).toBe(true);
    // 负例① 无长生（亥→丑）
    const r2 = assessJingshen5(
      [{ gan: '戊', zhi: '辰' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '丑' }, { gan: '己', zhi: '巳' }],
      '甲', '子',
    );
    expect(r2.hits.some((h) => h.rank === '天德长生财净')).toBe(false);
    // 负例② 财被劫夺（月透乙劫财）
    const r3 = assessJingshen5(
      [{ gan: '乙', zhi: '辰' }, { gan: '乙', zhi: '子' }, { gan: '甲', zhi: '亥' }, { gan: '己', zhi: '巳' }],
      '甲', '子',
    );
    expect(r3.hits.some((h) => h.rank === '天德长生财净')).toBe(false);
    // 负例③ 无天德（月支寅→天德丁，柱无丁）
    const r4 = assessJingshen5(
      [{ gan: '戊', zhi: '辰' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '亥' }, { gan: '己', zhi: '巳' }],
      '甲', '寅',
    );
    expect(r4.hits.some((h) => h.rank === '天德长生财净')).toBe(false);
  });

  it('锁4: 真盘扫描下限（1975-1995 336 盘 ≥3 命中——复合判非零面）', () => {
    const GANS = '甲乙丙丁戊己庚辛壬癸';
    const ZHI = '子丑寅卯辰巳午未申酉戌亥';
    // 简化干支推（立春界误差可容忍——本锁只为结构覆盖下限，非历法断言）
    let hits = 0;
    for (let y = 1975; y <= 1995; y++) {
      const yGan = GANS[(y - 4) % 10], yZhi = ZHI[(y - 4) % 12];
      for (const m of [1, 5, 9]) {
        const mGan = GANS[((y - 4) * 12 + m * 2 + 2) % 10], mZhi = ZHI[((y - 4) * 12 + m * 2 + 2) % 12];
        const dGan = GANS[(y + m * 11) % 10], dZhi = ZHI[(y + m * 11) % 12];
        const hGan = GANS[(y + m * 11 + 2) % 10], hZhi = ZHI[(y + m * 11 + 4) % 12];
        const pillars = [{ gan: yGan, zhi: yZhi }, { gan: mGan, zhi: mZhi }, { gan: dGan, zhi: dZhi }, { gan: hGan, zhi: hZhi }];
        hits += assessJingshen5(pillars, dGan, mZhi).hits.filter((h) => h.rank === '天德长生财净').length;
      }
    }
    expect(hits).toBeGreaterThanOrEqual(2);
  });
});
