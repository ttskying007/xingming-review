/**
 * B3919 — 年干缺失不许默认「甲」：七政变曜表与紫微排盘都挂在年干上
 *
 * ①`getBianYaoTable(yearGan)`：旧写法 `GAN_LU_STAR[yearGan] ?? GAN_LU_STAR["甲"]`
 *   ⇒ 未知年干会按**甲年四化**生成整张变曜表（禄/权/科/忌 全落在甲的星上）。
 * ②`ziwei_runner`：`yearGan: baziChart?.year.gan ?? "甲"` / `yearZhi: ... ?? "子"`
 *   ⇒ 八字缺失时用**甲子年**生成一整张"看起来正常"的紫微盘。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { getBianYaoTable } from '../../src/engine/qizheng/qizheng_bianyao.ts';

const BIAN = fs.readFileSync('src/engine/qizheng/qizheng_bianyao.ts', 'utf8');
const RUNNER = fs.readFileSync('src/engine/runners/ziwei_runner.ts', 'utf8');

describe('B3919 年干缺失', () => {
  it('锁1：十干都能排出变曜表（功能没被顺手关掉），且表内无「未判定」', () => {
    for (const g of ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']) {
      const t = getBianYaoTable(g);
      expect(Object.keys(t).length).toBeGreaterThan(0);
      expect(Object.values(t)).not.toContain('未判定');
    }
  });

  it('锁2：未知/空年干 ⇒ 全表「未判定」（不再按甲年排）', () => {
    for (const bad of ['', 'X']) {
      const t = getBianYaoTable(bad);
      expect(Object.values(t).every((v) => v === '未判定')).toBe(true);
    }
  });

  it('锁3：源码里两处默认值消失；runner 缺年干支时**由农历年推导**（不是甲子、也不拒排）', () => {
    expect(BIAN.includes('GAN_LU_STAR[yearGan] ?? GAN_LU_STAR["甲"]')).toBe(false);
    expect(RUNNER.includes('yearGan: baziChart?.year.gan ?? "甲"')).toBe(false);
    // B3919b：原先"直接拒排"会打断"仅传农历年"的合法调用（b597 / ziwei_enhanced_wiring 实测），
    // 改为从农历年推导干支（紫微本以农历年定干支）——比默认值正确，也不拒绝服务。
    expect(RUNNER).toContain('deriveGan(ld.year)');
    expect(RUNNER).toContain('deriveZhi(ld.year)');
    expect(RUNNER).toContain('由农历年推导年干');
  });
});
