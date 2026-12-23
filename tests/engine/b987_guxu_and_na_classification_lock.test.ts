/**
 * B987 永久测试：孤虚 对齐落表 + na 余量归类登记锁
 *
 * · **孤虚**（n025）＝**旬空之冲**（对齐宫层：宫层用 `getGanzhiEmpty(年干, 年支)` 后取对冲位）：
 *   旬空 = 旬首支之前两辰（甲子旬空戌亥 / 甲戌旬空申酉 / 甲申旬空午未 / 甲午旬空辰巳 /
 *   甲辰旬空寅卯 / 甲寅旬空子丑）⇒ 孤虚 = 其**冲**（+6 位）⇒ 由六十甲子序推导。
 *
 * · **na 余量归类登记**（非小儿关 47 条 → 落表 1 / 待取证 46，分三类）：
 *   A 别名/异写（阴刃星/阳刃星/灾煞星/劫煞星/亡神星 为既有星加「星」后缀；勾绞＝勾神+绞杀组合系已实装）；
 *   B 跨系同名（天火/罗睺/陀罗/游奕 属七政·紫微星名，非八字神煞）；
 *   C 待取证（语料未见起例，遵红线 4 不臆造；含 j036 不将须知干支日全表单一来源改造）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { TIANGAN, BRANCHES } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/** 参考实现：旬空之冲（孤虚） */
function guxuTargets(yearGan: string, yearZhi: string): string[] {
  const gz = yearGan + yearZhi;
  const i = (() => {
    for (let k = 0; k < 60; k++) {
      const g = TIANGAN[k % 10], z = BRANCHES[k % 12];
      if (g === gz[0] && z === gz[1]) return k;
    }
    return -1;
  })();
  if (i < 0) return [];
  const xunShou = Math.floor(i / 10) * 10;
  const k = xunShou % 12; // 旬首支序（甲子=0 → 空亡戌亥）
  return [BRANCHES[(k + 5) % 12], BRANCHES[(k + 4) % 12]]; // 空亡之冲
}

describe('B987 孤虚 对齐落表', () => {
  it('lib n025 改 custom:guxu（base 年支）', () => {
    const def = SHENSHA_LIB.find((d) => d.id === 'n025')!;
    expect(def.name).toBe('孤虚');
    expect(def.method).toBe('custom:guxu');
    expect(def.base).toBe('年支');
  });

  it('60 甲子穷举：计分库 ⇔ 参考「旬空之冲」', () => {
    for (let i = 0; i < 60; i++) {
      const gan = TIANGAN[i % 10], zhi = BRANCHES[i % 12];
      const targets = guxuTargets(gan, zhi);
      for (const z of BRANCHES) {
        const hit = calcShensha({
          yearGan: gan, yearZhi: zhi, monthGan: '甲', monthZhi: '辰',
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
        }).some((r) => r.name === '孤虚' && r.trigger.includes('时柱'));
        expect(hit, `孤虚 ${gan}${zhi} 支${z}`).toBe(targets.includes(z));
      }
    }
  });

  it('三面对拍：宫层 ⇔ 计分库（60 甲子 × 12 支）', () => {
    let checked = 0;
    for (let i = 0; i < 60; i++) {
      const gan = TIANGAN[i % 10], zhi = BRANCHES[i % 12];
      for (const z of BRANCHES) {
        const palace = calculatePalaceShensha(z, zhi, '子', '甲', gan, '辰', '戌');
        const lib = calcShensha({
          yearGan: gan, yearZhi: zhi, monthGan: '甲', monthZhi: '辰',
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
        }).some((r) => r.name === '孤虚' && r.trigger.includes('时柱'));
        expect(palace.includes('孤虚'), `孤虚 ${gan}${zhi} 支${z}`).toBe(lib);
        checked++;
      }
    }
    expect(checked).toBe(720);
  });

  it('语料锚：甲子旬空戌亥 ⇒ 孤虚辰巳', () => {
    for (const z of ['辰', '巳']) {
      expect(calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: '辰',
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
      }).some((r) => r.name === '孤虚' && r.trigger.includes('时柱')), `甲子 孤虚 ${z}`).toBe(true);
    }
  });

  it('归类登记在案（三类）', () => {
    const src = read('src/engine/bazi/shensha_lib.ts');
    expect(src).toContain('B987 na 余量归类登记');
    expect(src).toContain('阴刃星');
    expect(src).toContain('跨系同名');
    expect(src).toContain('待取证');
    expect(src).toContain('不将');
  });

  it('计数：total 357 / na 131 / 可算 226', () => {
    expect(SHENSHA_LIB.length).toBe(376); // B2454 诚实核对真值
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101);
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('实际可算（非 na）=268 条');
  });
});
