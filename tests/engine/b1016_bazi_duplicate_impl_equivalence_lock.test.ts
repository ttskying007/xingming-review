/**
 * B1016 永久测试：八字重复实现「待核 6 组」等价性证明 + 锁（B1015 续）
 *
 * 承接 B1015 扫描出的 11 组重复函数名，本批逐对核验余下 6 组：
 *   | 组 | 关系 | 结论 |
 *   |---|---|---|
 *   | `elementIGenerate`（bingyao ↔ wuxing_utils） | 逐字相同（SHENG_MAP 查表） | **等价** ✓ |
 *   | `elementThatGeneratesMe` / `elementThatOvercomesMe` | 遍历容器不同（`FIVE_ELEMENTS_LIST` vs `Object.keys(MAP)`），但两映射为**双射** ⇒ 唯一原像 ⇒ 顺序无关 | **等价** ✓ |
 *   | `overcomes`（taisui ↔ wuxing_utils） | 逐字相同 | **等价** ✓ |
 *   | `shishenToElement`（dayun_full_report ↔ wuxing_utils） | 仅**非法输入**兜底不同（`getElement||''` vs `||dayGan`） | 有效输入**等价** ✓（差异登记） |
 *   | `getNayinElement`（nayin ↔ taigong_detail） |「取末字」vs「按序首命中」；60 纳音名**无同含两异五行者** ⇒ 有效输入等价 | **等价** ✓（畸形输入差异登记） |
 *   | `findDayunForAge`（year_composite ↔ geju_dayun_interaction） | 逐字相同（非导出私有） | **等价** ✓ |
 *
 * 本测试以**行为不变量**（双射/互逆/全域覆盖）与**源级等价**共同锁定，防止后续单侧改动破坏等价。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  SHENG_MAP, KE_MAP, FIVE_ELEMENTS_LIST,
  elementIGenerate, elementThatGeneratesMe, elementThatOvercomesMe, overcomes, shishenToElement,
} from '../../src/engine/bazi/bazi_wuxing_utils.ts';
import { getNayinElement } from '../../src/engine/bazi/bazi_nayin.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B1016 重复实现等价性（待核 6 组）', () => {
  it('相生/相克映射为双射（顺序无关等价的前提）', () => {
    for (const k of FIVE_ELEMENTS_LIST) {
      expect(SHENG_MAP[k], `生 ${k}`).toBeTruthy();
      expect(KE_MAP[k], `克 ${k}`).toBeTruthy();
    }
    // 值域互异（双射）⇒ 求「原像」时遍历顺序不影响结果
    expect(new Set(Object.values(SHENG_MAP)).size).toBe(5);
    expect(new Set(Object.values(KE_MAP)).size).toBe(5);
    // 键集合与 FIVE_ELEMENTS_LIST 同集合（仅顺序不同）
    expect(new Set(Object.keys(SHENG_MAP))).toEqual(new Set(FIVE_ELEMENTS_LIST));
    expect(new Set(Object.keys(KE_MAP))).toEqual(new Set(FIVE_ELEMENTS_LIST));
  });

  it('生克四函数不变量：我生者/生我者/克我者/我克者互逆且自洽', () => {
    for (const me of FIVE_ELEMENTS_LIST) {
      const child = elementIGenerate(me);
      expect(elementThatGeneratesMe(child), `${child} 的生我者应为 ${me}`).toBe(me);
      const beater = elementThatOvercomesMe(me);
      expect(overcomes(beater, me), `${beater} 应克 ${me}`).toBe(true);
      // 我克者 = KE_MAP[me]
      expect(overcomes(me, KE_MAP[me])).toBe(true);
    }
    // 非法输入回退空串
    expect(elementIGenerate('')).toBe('');
    expect(elementThatGeneratesMe('')).toBe('');
    expect(elementThatOvercomesMe('')).toBe('');
  });

  it('十神→五行：五种关系覆盖完整且与生克函数一致（有效输入）', () => {
    const dayGan = '甲'; // 木
    expect(shishenToElement('比肩', dayGan)).toBe('木');
    expect(shishenToElement('劫财', dayGan)).toBe('木');
    expect(shishenToElement('食神', dayGan)).toBe(elementIGenerate('木'));
    expect(shishenToElement('伤官', dayGan)).toBe(elementIGenerate('木'));
    expect(shishenToElement('偏财', dayGan)).toBe(KE_MAP['木']);
    expect(shishenToElement('正官', dayGan)).toBe(elementThatOvercomesMe('木'));
    expect(shishenToElement('正印', dayGan)).toBe(elementThatGeneratesMe('木'));
    expect(shishenToElement('未知十神', dayGan)).toBe('');
  });

  it('纳音取五行：60 纳音名末字即其五行（两实现等价前提）', () => {
    const NAYIN_NAMES = [
      '海中金', '炉中火', '大林木', '路旁土', '剑锋金', '山头火', '涧下水', '城头土',
      '白蜡金', '杨柳木', '泉中水', '屋上土', '霹雳火', '松柏木', '长流水', '砂石金',
      '山下火', '平地木', '壁上土', '金箔金', '覆灯火', '天河水', '大驿土', '钗钏金',
      '桑柘木', '大溪水', '沙中土', '天上火', '石榴木', '大海水',
    ];
    const ELS = ['金', '木', '水', '火', '土'];
    for (const n of NAYIN_NAMES) {
      const last = n[n.length - 1];
      expect(ELS, `${n} 末字应属五行`).toContain(last);
      expect(getNayinElement(n), `${n} 取五行`).toBe(last);
      // 关键不变量：纳音名中**不得**含两个不同五行字（否则两实现会分叉）
      const chars = [...new Set([...n].filter((c) => ELS.includes(c)))];
      expect(chars, `${n} 应只含一种五行字`).toHaveLength(1);
    }
    expect(getNayinElement('未知')).toBe('');
  });

  it('源级等价锁：三处私有副本逻辑与公共实现一致', () => {
    const bingyao = read('src/engine/bazi/bazi_bingyao.ts');
    expect(bingyao).toContain('return SHENG_MAP[me] || ');
    expect(bingyao).toContain('if (KE_MAP[k] === me) return k;');
    expect(bingyao).toContain('if (SHENG_MAP[k] === me) return k;');

    const taisui = read('src/engine/bazi/bazi_taisui.ts');
    expect(taisui).toContain('return KE_MAP[a] === b;');

    const geju = read('src/engine/bazi/geju_dayun_interaction.ts');
    const comp = read('src/engine/bazi/bazi_year_composite.ts');
    const line = 'return dayuns.find((dy) => age >= dy.startAge && age <= dy.endAge);';
    expect(geju).toContain(line);
    expect(comp).toContain(line);
  });

  it('差异登记：两处仅「非法输入兜底」不同的实现（有意保留）', () => {
    const d = read('src/engine/bazi/bazi_dayun_full_report.ts');
    const w = read('src/engine/bazi/bazi_wuxing_utils.ts');
    expect(d).toContain('const dayEl = getElement(dayGan);');
    expect(w).toContain('const dayElement = getElement(dayGan) || dayGan;');
    // 纳音两实现的差异根源
    const t = read('src/engine/bazi/bazi_taigong_detail.ts');
    expect(t).toContain("nyContains(nayin, '金')");
  });
});
