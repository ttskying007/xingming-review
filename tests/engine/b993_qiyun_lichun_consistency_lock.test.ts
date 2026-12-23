/**
 * B993 永久测试：起运口径自洽锁 + 「年龄轴 ⇔ 交运日期」残差**量化登记**
 *
 * ① **约定（既有裁定，B-note 在案）**：`majorLucks[i].startYear = 公历出生年 + age`，
 *    即 **`startYear − age ≡ 公历出生年`**（`bazi_engine` 行 401-402 注记：旧序列整体早 1 年，
 *    修正后消费端可由 `birthYear = startYear − age` 反推统一周岁口径）。
 *    本测试**锁定该约定**（防止无意识改动）。
 *
 * ② **残差登记（本次量化）**：该「年龄轴」与「**交运日期轴**」（出生时刻 + luckStartAge 年）
 *    在部分盘上会相差 **1 个公历年**（本批抽样 72 例中 **14 例**，约 19%，集中于出生月 8–10 月
 *    且起运小数 ≈9.3–9.4 者）。二者属**不同口径**：前者是清晰的整数年份轴（下游反推用），
 *    后者是真实交运时刻所在年。本测试把该差异**固化为可见事实**（含比例上界），
 *    不擅自改约定（B947 教训：既有裁定不覆盖）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { resolveLiunianGanZhi } from '../../src/engine/ziwei/ziwei_yearly_strength.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const CASES: Array<[string, number]> = [
  ['1990-05-15 08:30', 1990], ['1984-12-10 12:00', 1984], ['2000-02-04 22:00', 2000],
  ['1975-08-08 03:15', 1975], ['2010-11-30 23:40', 2010],
];

describe('B993 起运口径自洽（既有约定锁）', () => {
  it('startYear − age ≡ 公历出生年；age = round(luckStartAge)；步长 10 年', () => {
    for (const [dt, birthYear] of CASES) {
      const b = calculateBazi(dt, 116.4, 39.9, 'Asia/Shanghai', '男', true);
      const first = b.majorLucks[0];
      expect(first, `${dt} 应有大运`).toBeDefined();
      expect(first.age, `${dt} age = round(luckStartAge)`).toBe(Math.round(b.luckStartAge));
      for (const l of b.majorLucks) {
        expect(l.startYear - l.age, `${dt} startYear−age 应恒等出生年`).toBe(birthYear);
      }
      for (let i = 1; i < Math.min(4, b.majorLucks.length); i++) {
        expect(b.majorLucks[i].age - b.majorLucks[i - 1].age, `${dt} 年龄步长`).toBe(10);
        expect(b.majorLucks[i].startYear - b.majorLucks[i - 1].startYear, `${dt} 年份步长`).toBe(10);
      }
    }
  });

  it('顺逆自洽：同盘男女方向相反（阳男阴女顺行律）', () => {
    for (const [dt] of CASES) {
      const male = calculateBazi(dt, 116.4, 39.9, 'Asia/Shanghai', '男', true);
      const female = calculateBazi(dt, 116.4, 39.9, 'Asia/Shanghai', '女', true);
      expect(male.luckDirection === female.luckDirection, `${dt} 男女方向应相反`).toBe(false);
    }
  });
});

describe('B993 年龄轴 ⇔ 交运日期 残差（量化登记，不改约定）', () => {
  it('残差率有界：抽样 72 例中差 1 年者应 <40%（且确实存在 → 事实可见）', () => {
    let n = 0, diff = 0;
    for (let y = 1980; y <= 2000; y += 4) {
      for (let m = 1; m <= 12; m++) {
        const dt = `${y}-${String(m).padStart(2, '0')}-10 12:00`;
        const b = calculateBazi(dt, 116.4, 39.9, 'Asia/Shanghai', '男', true);
        const birth = new Date(dt.replace(' ', 'T') + ':00+08:00');
        const trueYear = new Date(birth.getTime() + b.luckStartAge * 365.2425 * 86400000).getFullYear();
        n++;
        if (b.majorLucks[0].startYear !== trueYear) diff++;
      }
    }
    expect(n).toBe(72);
    expect(diff, '年龄轴与交运日期轴差异应确实存在（登记事实）').toBeGreaterThan(0);
    expect(diff / n, '差异应为少数情形（有界）').toBeLessThan(0.4);
  });

  it('约定出处锁：bazi_engine 注记在案（startYear 口径与旧值勘误）', () => {
    const eng = read('src/engine/bazi/bazi_engine.ts');
    expect(eng).toContain('startYear-age≡公历出生年');
  });
});

describe('B993 立春口径流年干支跨系统一致', () => {
  it('12 年逐年：紫微 resolveLiunianGanZhi ⇔ 八字流年年柱', () => {
    for (let y = 2020; y <= 2031; y++) {
      const ziwei = resolveLiunianGanZhi(y, 6, 1);
      const bazi = calculateBazi(`${y}-06-01 12:00`, 116.4, 39.9, 'Asia/Shanghai', '男', false);
      expect(ziwei.ganZhi, `${y} 年`).toBe(`${bazi.year.gan}${bazi.year.zhi}`);
    }
  });

  it('立春前后分野：2025-02-03 甲辰 / 2025-02-05 乙巳', () => {
    expect(resolveLiunianGanZhi(2025, 2, 3).ganZhi).toBe('甲辰');
    expect(resolveLiunianGanZhi(2025, 2, 5).ganZhi).toBe('乙巳');
  });

  it('单一来源锁：组件侧复用 resolveLiunianGanZhi（立春口径）', () => {
    expect(read('src/components/panels/BaziPanel.tsx')).toContain('resolveLiunianGanZhi');
  });
});
